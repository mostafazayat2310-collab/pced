(function () {
  const { IR_LIBRARY, DEFAULT_AUDIO, AUDIO_PRESETS, COLOR_LOOKS, TRANSITIONS, ASPECT_RATIOS } = window.PROCUT_PRESETS;
  const audioEngine = new window.ProCutAudioEngine();

  const state = {
    projectPath: null,
    aspectRatio: '16:9',
    subtitlePath: '',
    media: [],
    clips: [],
    selectedClipId: null,
    playhead: 0,
    zoomPxPerSec: 40,
    snap: true,
    muted: false,
    playing: false,
    history: [],
    future: [],
    masterAudio: { ...DEFAULT_AUDIO },
    lastSilences: [],
    overlays: [],
    irLibrary: IR_LIBRARY,
    sfxLibrary: [],
    stickerLibrary: [],
    hasRNNoise: false,
    hasWhisper: false,
    whisperModelPath: null
  };

  let recorderState = {
    mediaRecorder: null,
    chunks: [],
    stream: null,
    micConn: null,
    timerId: null,
    startedAt: 0
  };

  const $ = (id) => document.getElementById(id);
  const videoEl = $('previewVideo');

  function uid() {
    return 'c_' + Math.random().toString(36).slice(2, 10);
  }

  function fmtTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${r.toFixed(1).padStart(4, '0')}`;
  }

  function cloneStateSnapshot() {
    return JSON.stringify({
      clips: state.clips,
      media: state.media,
      aspectRatio: state.aspectRatio,
      subtitlePath: state.subtitlePath,
      masterAudio: state.masterAudio
    });
  }

  function pushHistory() {
    state.history.push(cloneStateSnapshot());
    if (state.history.length > 40) state.history.shift();
    state.future = [];
    autoSave();
  }

  function autoSave() {
    try {
      localStorage.setItem('procut_autosave_v2', cloneStateSnapshot());
    } catch (_) {}
  }

  function getSelectedClip() {
    return state.clips.find((c) => c.id === state.selectedClipId) || null;
  }

  function getCurrentAudioSettings() {
    const clip = getSelectedClip();
    return clip ? (clip.audio || (clip.audio = { ...DEFAULT_AUDIO })) : state.masterAudio;
  }

  function getTotalDuration() {
    let maxEnd = 0;
    for (const c of state.clips) {
      const end = (c.start || 0) + (c.duration || 0) / (c.speed || 1);
      if (end > maxEnd) maxEnd = end;
    }
    return maxEnd;
  }

  function populateSelects() {
    // IR Library dropdown
    const irSel = $('audIrSelect');
    irSel.innerHTML = '';
    for (const ir of state.irLibrary) {
      const opt = document.createElement('option');
      opt.value = ir.id;
      opt.textContent = `${ir.nameAr} (${ir.rt60})`;
      irSel.appendChild(opt);
    }

    // Quick Audio Presets
    const qp = $('quickPresets');
    qp.innerHTML = '';
    for (const p of AUDIO_PRESETS) {
      const btn = document.createElement('button');
      btn.className = 'preset-pill';
      btn.dataset.presetId = p.id;
      btn.innerHTML = `<div class="p-title">${p.icon} ${p.nameAr}</div><div class="p-desc">${p.desc}</div>`;
      btn.onclick = () => applyAudioPreset(p.id);
      qp.appendChild(btn);
    }

    if (!$('btnApplyAudioAll')) {
      const wrap = document.createElement('div');
      wrap.style.marginTop = '8px';
      wrap.innerHTML = `
        <button id="btnApplyAudioAll" class="btn primary" style="width:100%; justify-content:center; font-weight:700;">✅ تطبيق التأثير على الفيديو (كل المقاطع)</button>
        <div id="activeAudioBadge" style="margin-top:6px; font-size:11px; padding:6px 8px; border-radius:6px; background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.35); color:#6ee7b7; text-align:center;">المفعّل للتصدير: الأصلي (بدون تأثير)</div>
      `;
      qp.parentNode.insertBefore(wrap, qp.nextSibling);
      $('btnApplyAudioAll').onclick = applyCurrentAudioToAllClips;
    }

    // Recorder Preset select
    const rSel = $('recPresetSelect');
    rSel.innerHTML = '';
    for (const p of AUDIO_PRESETS) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `${p.icon} ${p.nameAr}`;
      rSel.appendChild(opt);
    }
    rSel.value = 'quran_mosque';

    // Color looks
    const cSel = $('colorLookSelect');
    cSel.innerHTML = '';
    for (const l of COLOR_LOOKS) {
      const opt = document.createElement('option');
      opt.value = l.id;
      opt.textContent = l.nameAr;
      cSel.appendChild(opt);
    }

    // Transitions
    const tSel = $('clipTransition');
    tSel.innerHTML = '';
    for (const t of TRANSITIONS) {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.nameAr;
      tSel.appendChild(opt);
    }
  }

  async function initBackendInfo() {
    try {
      const info = await window.procutAPI.getIrInfo();
      state.irLibrary = info.irLibrary || IR_LIBRARY;
      state.hasRNNoise = !!info.hasRNNoise;
      $('rnnoiseBadge').textContent = state.hasRNNoise ? 'RNNoise AI مفعّل' : 'FFT + IR نقي';
      populateSelects();
    } catch (_) {
      populateSelects();
    }
    try {
      const encs = await window.procutAPI.detectEncoders();
      const sel = $('expEncoder');
      sel.innerHTML = '';
      for (const e of encs) {
        const opt = document.createElement('option');
        opt.value = e.id;
        opt.textContent = e.label;
        sel.appendChild(opt);
      }
    } catch (_) {}
  }

  function updateActiveAudioBadge(a) {
    const badge = $('activeAudioBadge');
    if (!badge) return;
    const p = AUDIO_PRESETS.find((x) => x.id === a?.presetId);
    const label = p ? p.nameAr : (a?.reverbEnabled ? `مخصص (${a.irId || 'IR'})` : 'الأصلي (بدون تأثير)');
    badge.textContent = a?.reverbEnabled || (a?.presetId && a.presetId !== 'dry')
      ? `✅ مُطبّق للتصدير: ${label}`
      : `المفعّل للتصدير: ${label}`;
  }

  function applyAudioPreset(presetId) {
    const preset = AUDIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    pushHistory();
    const nextParams = JSON.parse(JSON.stringify(preset.params));
    Object.assign(state.masterAudio, nextParams);
    const clip = getSelectedClip();
    if (clip) {
      clip.audio = JSON.parse(JSON.stringify(nextParams));
    }
    syncInspectorFromState();
    audioEngine.applySettings(nextParams);
    updateActiveAudioBadge(nextParams);
    renderTimeline();
  }

  function applyCurrentAudioToAllClips() {
    const current = JSON.parse(JSON.stringify(getCurrentAudioSettings()));
    pushHistory();
    state.masterAudio = JSON.parse(JSON.stringify(current));
    let count = 0;
    for (const c of state.clips) {
      if (c.hasAudio) {
        c.audio = JSON.parse(JSON.stringify(current));
        count++;
      }
    }
    audioEngine.applySettings(current);
    syncInspectorFromState();
    updateActiveAudioBadge(current);
    renderTimeline();
    autoSave();
    const badge = $('activeAudioBadge');
    if (badge) {
      const p = AUDIO_PRESETS.find((x) => x.id === current.presetId);
      badge.textContent = `✅ تم التطبيق على ${count} مقطع وجاهز للتصدير: ${p ? p.nameAr : 'تعديل مخصص'}`;
    }
  }

  function syncInspectorFromState() {
    const a = getCurrentAudioSettings();
    $('audReverbEnabled').checked = !!a.reverbEnabled;
    $('audIrSelect').value = a.irId || 'mosque_grand_dome';
    const irEntry = state.irLibrary.find((x) => x.id === a.irId);
    $('irDesc').textContent = a.customIrPath
      ? `ملف مخصص: ${a.customIrPath}`
      : (irEntry ? irEntry.desc : '');
    $('audReverbMix').value = a.reverbMix ?? 30;
    $('valReverbMix').textContent = `${a.reverbMix ?? 30}%`;
    $('audPreDelay').value = a.reverbPreDelayMs ?? 32;
    $('valPreDelay').textContent = `${a.reverbPreDelayMs ?? 32} ms`;

    $('audDelayEnabled').checked = !!a.delayEnabled;
    $('audDelayMs').value = a.delayMs ?? 320;
    $('valDelayMs').textContent = `${a.delayMs ?? 320} ms`;
    $('audDelayMix').value = a.delayMix ?? 14;
    $('valDelayMix').textContent = `${a.delayMix ?? 14}%`;

    $('audRNNoise').checked = !!a.useRNNoise;
    $('audDenoise').value = a.denoiseStrength ?? 0;
    $('valDenoise').textContent = `${a.denoiseStrength ?? 0}%`;
    $('audGateEnabled').checked = !!a.gateEnabled;
    $('audGateDb').value = a.gateThresholdDb ?? -42;
    $('valGateDb').textContent = `${a.gateThresholdDb ?? -42} dB`;
    $('audHpHz').value = a.highPassHz ?? 0;
    $('valHpHz').textContent = `${a.highPassHz ?? 0} Hz`;
    $('audDeEss').value = a.deEssAmount ?? 0;
    $('valDeEss').textContent = `${a.deEssAmount ?? 0}%`;

    ['80', '250', '1000', '3500', '10000'].forEach((f) => {
      const k = `eq${f}`;
      $(k).value = a[k] ?? 0;
      $(`valEq${f}`).textContent = `${a[k] ?? 0}`;
    });

    $('audVolume').value = Math.round((a.volume ?? 1) * 100);
    $('valVolume').textContent = `${Math.round((a.volume ?? 1) * 100)}%`;
    $('audCompEnabled').checked = !!a.compEnabled;
    $('audLoudnorm').value = String(a.loudnormTarget ?? 0);
    $('audLimiterEnabled').checked = a.limiterEnabled !== false;
    $('audFadeIn').value = a.fadeIn ?? 0;
    $('audFadeOut').value = a.fadeOut ?? 0;

    document.querySelectorAll('.preset-pill').forEach((el) => {
      el.classList.toggle('active', el.dataset.presetId === a.presetId);
    });
    updateActiveAudioBadge(a);

    // Video & Motion
    const clip = getSelectedClip();
    if (clip) {
      const c = clip.color || {};
      $('colBrightness').value = c.brightness ?? 0;
      $('valBrightness').textContent = Number(c.brightness ?? 0).toFixed(2);
      $('colContrast').value = c.contrast ?? 1;
      $('valContrast').textContent = Number(c.contrast ?? 1).toFixed(2);
      $('colSaturation').value = c.saturation ?? 1;
      $('valSaturation').textContent = Number(c.saturation ?? 1).toFixed(2);
      $('colWarmth').value = c.warmth ?? 0;
      $('valWarmth').textContent = Number(c.warmth ?? 0).toFixed(2);
      $('colVignette').value = c.vignette ?? 0;
      $('valVignette').textContent = Number(c.vignette ?? 0).toFixed(2);
      $('colSharpen').value = c.sharpen ?? 0;
      $('valSharpen').textContent = Number(c.sharpen ?? 0).toFixed(2);
      $('vidBlur').value = clip.blur ?? 0;
      $('valBlur').textContent = String(clip.blur ?? 0);
      $('vidKenBurns').value = clip.kenBurns || 'none';
      $('vidFitMode').value = clip.fitMode || 'contain';
      $('vidFlipH').checked = !!clip.flipH;
      $('vidFlipV').checked = !!clip.flipV;
      $('vidChromaEnabled').checked = !!clip.chromaKeyEnabled;
      $('vidChromaColor').value = clip.chromaKeyColor || '#00ff00';
      $('vidChromaSim').value = clip.chromaSimilarity ?? 0.22;
      $('clipSpeed').value = clip.speed || 1;
      $('valSpeed').textContent = `${Number(clip.speed || 1).toFixed(2)}x`;
      $('clipTransition').value = clip.transition || 'none';
      $('clipTransDur').value = clip.transitionDuration ?? 0.6;
      $('valTransDur').textContent = `${Number(clip.transitionDuration ?? 0.6).toFixed(1)} s`;
      applyPreviewCssFilter(clip);
    }
    $('aspectSelect').value = state.aspectRatio;
    updateMonitorAspect();
    $('subtitlePathLabel').textContent = state.subtitlePath || 'لا يوجد ملف ترجمة محدد';
  }

  function applyPreviewCssFilter(clip) {
    if (!clip || !clip.color) {
      videoEl.style.filter = 'none';
      videoEl.style.transform = 'none';
      return;
    }
    const c = clip.color;
    const br = Math.max(0.2, 1 + Number(c.brightness || 0));
    const ct = Number(c.contrast ?? 1);
    const sa = Number(c.saturation ?? 1);
    const sepia = Math.max(0, Number(c.warmth || 0) * 1.1);
    const bl = Math.max(0, Number(clip.blur || 0));
    videoEl.style.filter = `brightness(${br}) contrast(${ct}) saturate(${sa}) sepia(${sepia}) blur(${bl * 0.4}px)`;
    const sx = clip.flipH ? -1 : 1;
    const sy = clip.flipV ? -1 : 1;
    videoEl.style.transform = `scale(${sx}, ${sy})`;
  }

  function updateMonitorAspect() {
    const f = $('monitorFrame');
    f.classList.remove('ratio-9-16', 'ratio-1-1', 'ratio-4-5');
    if (state.aspectRatio === '9:16') f.classList.add('ratio-9-16');
    else if (state.aspectRatio === '1:1') f.classList.add('ratio-1-1');
    else if (state.aspectRatio === '4:5') f.classList.add('ratio-4-5');
  }

  function renderMediaBin() {
    const box = $('mediaList');
    $('mediaCount').textContent = String(state.media.length);
    if (state.media.length === 0) {
      box.innerHTML = '<div class="hint">اضغط <strong>استيراد فيديو / صوت</strong> أو <strong>تسجيل مباشر</strong> لبدء المشروع.</div>';
      return;
    }
    box.innerHTML = '';
    for (const m of state.media) {
      const div = document.createElement('div');
      div.className = 'media-item';
      div.innerHTML = `
        <div class="media-meta">
          <div class="media-name">${m.hasVideo ? '🎬' : '🎵'} ${m.name}</div>
          <div class="media-sub">${fmtTime(m.duration)}${m.hasVideo ? ` • ${m.width}×${m.height}` : ' • صوت'}</div>
        </div>
        <button class="btn sm primary">إضافة</button>
      `;
      div.querySelector('button').onclick = (e) => {
        e.stopPropagation();
        addMediaToTimeline(m);
      };
      box.appendChild(div);
    }
  }

  function addMediaToTimeline(mediaInfo) {
    pushHistory();
    const trackType = mediaInfo.hasVideo ? 'video' : 'audio';
    const existingOnTrack = state.clips.filter((c) => c.trackType === trackType);
    const start = existingOnTrack.reduce((acc, c) => Math.max(acc, (c.start || 0) + (c.duration || 0) / (c.speed || 1)), 0);
    const clip = {
      id: uid(),
      path: mediaInfo.path,
      name: mediaInfo.name,
      trackType,
      hasVideo: mediaInfo.hasVideo,
      hasAudio: mediaInfo.hasAudio,
      start,
      trimStart: 0,
      duration: Math.max(0.5, mediaInfo.duration || 5),
      sourceDuration: Math.max(0.5, mediaInfo.duration || 5),
      speed: 1.0,
      fitMode: 'contain',
      flipH: false,
      flipV: false,
      transition: 'none',
      transitionDuration: 0.6,
      color: { brightness: 0, contrast: 1, saturation: 1, gamma: 1, warmth: 0, vignette: 0, sharpen: 0 },
      audio: JSON.parse(JSON.stringify(state.masterAudio || DEFAULT_AUDIO))
    };
    state.clips.push(clip);
    state.selectedClipId = clip.id;
    loadPreviewForClip(clip);
    syncInspectorFromState();
    renderTimeline();
  }

  function loadPreviewForClip(clip) {
    if (!clip) {
      $('previewPlaceholder').style.display = 'flex';
      return;
    }
    $('previewPlaceholder').style.display = 'none';
    const targetSrc = `file://${clip.path.replace(/\\/g, '/')}`;
    if (videoEl.dataset.loadedPath !== clip.path) {
      videoEl.src = targetSrc;
      videoEl.dataset.loadedPath = clip.path;
    }
    videoEl.playbackRate = clip.speed || 1;
    videoEl.muted = state.muted;
    audioEngine.connectMediaElement(videoEl, clip.audio || state.masterAudio);
    audioEngine.applySettings(clip.audio || state.masterAudio);
    applyPreviewCssFilter(clip);
  }

  function renderTimeline() {
    const px = state.zoomPxPerSec;
    const total = Math.max(20, getTotalDuration() + 8);
    const laneWidth = Math.ceil(total * px);
    $('timelineInner').style.width = `${laneWidth + 130}px`;

    // Ruler
    const ruler = $('timeRuler');
    ruler.innerHTML = '';
    const step = px >= 60 ? 1 : px >= 30 ? 2 : 5;
    for (let t = 0; t <= total; t += step) {
      const tick = document.createElement('div');
      tick.className = 'ruler-tick';
      tick.style.right = `${115 + t * px}px`;
      tick.textContent = fmtTime(t).slice(0, 5);
      ruler.appendChild(tick);
    }

    const vLane = $('videoTrack');
    const aLane = $('audioTrack');
    vLane.innerHTML = '';
    aLane.innerHTML = '';

    for (const clip of state.clips) {
      const lane = clip.trackType === 'video' ? vLane : aLane;
      const el = document.createElement('div');
      const dur = (clip.duration || 0) / (clip.speed || 1);
      el.className = `clip-block ${clip.trackType} ${clip.id === state.selectedClipId ? 'selected' : ''}`;
      el.style.right = `${(clip.start || 0) * px}px`;
      el.style.width = `${Math.max(48, dur * px)}px`;
      const badges = [];
      if (clip.audio?.reverbEnabled) badges.push('ريفيرب IR');
      if (clip.audio?.denoiseStrength > 0 || clip.audio?.useRNNoise) badges.push('عزل ضوضاء');
      if (clip.speed && Math.abs(clip.speed - 1) > 0.01) badges.push(`${clip.speed}x`);
      if (clip.transition && clip.transition !== 'none') badges.push(clip.transition);

      el.innerHTML = `
        <div class="clip-title">${clip.name}</div>
        <div class="clip-badges">${badges.map((b) => `<span class="clip-badge">${b}</span>`).join('')}</div>
      `;

      el.onclick = (e) => {
        e.stopPropagation();
        state.selectedClipId = clip.id;
        loadPreviewForClip(clip);
        syncInspectorFromState();
        renderTimeline();
      };

      // Drag to move clip on timeline
      el.onmousedown = (e) => {
        if (e.button !== 0) return;
        const startX = e.clientX;
        const origStart = clip.start || 0;
        const onMove = (ev) => {
          const dx = startX - ev.clientX; // RTL drag direction
          let nextStart = Math.max(0, origStart + dx / px);
          if (state.snap) {
            for (const other of state.clips) {
              if (other.id === clip.id) continue;
              const oEnd = (other.start || 0) + (other.duration || 0) / (other.speed || 1);
              if (Math.abs(nextStart - oEnd) < 0.25) nextStart = oEnd;
            }
          }
          clip.start = nextStart;
          el.style.right = `${nextStart * px}px`;
        };
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          pushHistory();
          renderTimeline();
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      };

      lane.appendChild(el);
    }
    updatePlayheadUI();
  }

  function updatePlayheadUI() {
    $('playhead').style.right = `${115 + state.playhead * state.zoomPxPerSec}px`;
    $('timecode').textContent = `${fmtTime(state.playhead)} / ${fmtTime(getTotalDuration())}`;
  }

  function bindAudioControls() {
    const updateAudio = (fn) => {
      const a = getCurrentAudioSettings();
      fn(a);
      Object.assign(state.masterAudio, JSON.parse(JSON.stringify(a)));
      audioEngine.applySettings(a);
      syncInspectorFromState();
      renderTimeline();
      autoSave();
    };

    $('audReverbEnabled').onchange = (e) => updateAudio((a) => { a.reverbEnabled = e.target.checked; });
    $('audIrSelect').onchange = (e) => updateAudio((a) => { a.irId = e.target.value; a.customIrPath = ''; a.reverbEnabled = true; });
    $('audReverbMix').oninput = (e) => updateAudio((a) => { a.reverbMix = Number(e.target.value); });
    $('audPreDelay').oninput = (e) => updateAudio((a) => { a.reverbPreDelayMs = Number(e.target.value); });
    $('audDelayEnabled').onchange = (e) => updateAudio((a) => { a.delayEnabled = e.target.checked; });
    $('audDelayMs').oninput = (e) => updateAudio((a) => { a.delayMs = Number(e.target.value); });
    $('audDelayMix').oninput = (e) => updateAudio((a) => { a.delayMix = Number(e.target.value); });

    $('audRNNoise').onchange = (e) => updateAudio((a) => { a.useRNNoise = e.target.checked; });
    $('audDenoise').oninput = (e) => updateAudio((a) => { a.denoiseStrength = Number(e.target.value); });
    $('audGateEnabled').onchange = (e) => updateAudio((a) => { a.gateEnabled = e.target.checked; });
    $('audGateDb').oninput = (e) => updateAudio((a) => { a.gateThresholdDb = Number(e.target.value); });
    $('audHpHz').oninput = (e) => updateAudio((a) => { a.highPassHz = Number(e.target.value); });
    $('audDeEss').oninput = (e) => updateAudio((a) => { a.deEssAmount = Number(e.target.value); });

    ['80', '250', '1000', '3500', '10000'].forEach((f) => {
      $(`eq${f}`).oninput = (e) => updateAudio((a) => { a[`eq${f}`] = Number(e.target.value); });
    });

    $('audVolume').oninput = (e) => updateAudio((a) => { a.volume = Number(e.target.value) / 100; });
    $('audCompEnabled').onchange = (e) => updateAudio((a) => { a.compEnabled = e.target.checked; });
    $('audLoudnorm').onchange = (e) => updateAudio((a) => { a.loudnormTarget = Number(e.target.value); });
    $('audLimiterEnabled').onchange = (e) => updateAudio((a) => { a.limiterEnabled = e.target.checked; });
    $('audFadeIn').onchange = (e) => updateAudio((a) => { a.fadeIn = Number(e.target.value); });
    $('audFadeOut').onchange = (e) => updateAudio((a) => { a.fadeOut = Number(e.target.value); });

    $('btnImportIr').onclick = async () => {
      const p = await window.procutAPI.openIrDialog();
      if (p) updateAudio((a) => { a.customIrPath = p; a.reverbEnabled = true; });
    };
  }

  function bindVideoControls() {
    const updateClip = (fn) => {
      const clip = getSelectedClip();
      if (!clip) return;
      fn(clip);
      applyPreviewCssFilter(clip);
      syncInspectorFromState();
      renderTimeline();
      autoSave();
    };

$('colorLookSelect').onchange = (e) => {
      const look = COLOR_LOOKS.find((l) => l.id === e.target.value);
      if (!look) return;
      updateClip((c) => {
        c.color = { brightness: look.brightness, contrast: look.contrast, saturation: look.saturation, gamma: look.gamma, warmth: look.warmth, vignette: look.vignette, sharpen: look.sharpen, skinSmooth: look.skinSmooth ?? 0 };
      });
    };

    ['Brightness', 'Contrast', 'Saturation', 'Warmth', 'Vignette', 'Sharpen'].forEach((k) => {
      $(`col${k}`).oninput = (e) => updateClip((c) => {
        c.color = c.color || {};
        c.color[k.toLowerCase()] = Number(e.target.value);
      });
    });

    $('vidFitMode').onchange = (e) => updateClip((c) => { c.fitMode = e.target.value; });
    $('vidFlipH').onchange = (e) => updateClip((c) => { c.flipH = e.target.checked; });
    $('vidFlipV').onchange = (e) => updateClip((c) => { c.flipV = e.target.checked; });
    $('vidChromaEnabled').onchange = (e) => updateClip((c) => { c.chromaKeyEnabled = e.target.checked; });
    $('vidChromaColor').oninput = (e) => updateClip((c) => { c.chromaKeyColor = e.target.value; });
    $('vidChromaSim').oninput = (e) => updateClip((c) => { c.chromaSimilarity = Number(e.target.value); });

    $('clipSpeed').oninput = (e) => updateClip((c) => {
      c.speed = Number(e.target.value);
      if (videoEl) videoEl.playbackRate = c.speed;
    });
    $('clipTransition').onchange = (e) => updateClip((c) => { c.transition = e.target.value; });
    $('clipTransDur').oninput = (e) => updateClip((c) => { c.transitionDuration = Number(e.target.value); });

    $('previewCaptionInput').oninput = (e) => {
      $('overlayCaption').textContent = e.target.value;
    };
    $('btnPickSubtitle').onclick = async () => {
      const p = await window.procutAPI.openSubtitleDialog();
      if (p) { state.subtitlePath = p; syncInspectorFromState(); }
    };
    $('btnClearSubtitle').onclick = () => { state.subtitlePath = ''; syncInspectorFromState(); };
    $('aspectSelect').onchange = (e) => { state.aspectRatio = e.target.value; updateMonitorAspect(); };
  }

  function splitAtPlayhead() {
    const clip = getSelectedClip();
    if (!clip) return;
    const speed = clip.speed || 1;
    const end = (clip.start || 0) + (clip.duration || 0) / speed;
    if (state.playhead <= clip.start + 0.2 || state.playhead >= end - 0.2) return;
    pushHistory();
    const firstDur = (state.playhead - clip.start) * speed;
    const secondDur = clip.duration - firstDur;
    const copy = JSON.parse(JSON.stringify(clip));
    copy.id = uid();
    copy.start = state.playhead;
    copy.trimStart = (clip.trimStart || 0) + firstDur;
    copy.duration = secondDur;
    clip.duration = firstDur;
    state.clips.push(copy);
    state.selectedClipId = copy.id;
    renderTimeline();
  }

  function bindGlobalActions() {
    // Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach((p) => (p.style.display = 'none'));
        btn.classList.add('active');
        $(`tab-${btn.dataset.tab}`).style.display = 'block';
      };
    });

    // Modal close buttons
    document.querySelectorAll('[data-close]').forEach((b) => {
      b.onclick = () => $(b.dataset.close).classList.remove('open');
    });

    // Import media
    $('btnImportMedia').onclick = async () => {
      const files = await window.procutAPI.openMediaDialog();
      for (const f of files) {
        try {
          const info = await window.procutAPI.probeMedia(f);
          state.media.push(info);
          addMediaToTimeline(info);
        } catch (err) {
          alert(`تعذّر قراءة الملف: ${f}\n${err.message}`);
        }
      }
      renderMediaBin();
    };

    // Project save / open / new
    $('btnNewProject').onclick = () => {
      if (!confirm('هل تريد بدء مشروع جديد؟')) return;
      state.clips = [];
      state.media = [];
      state.selectedClipId = null;
      state.subtitlePath = '';
      state.playhead = 0;
      renderMediaBin();
      renderTimeline();
      syncInspectorFromState();
      videoEl.removeAttribute('src');
      $('previewPlaceholder').style.display = 'flex';
    };

    $('btnSaveProject').onclick = async () => {
      const target = state.projectPath || await window.procutAPI.saveProjectDialog();
      if (!target) return;
      await window.procutAPI.saveProjectFile(target, cloneStateSnapshot());
      state.projectPath = target;
      alert('تم حفظ المشروع بنجاح.');
    };

    $('btnOpenProject').onclick = async () => {
      const p = await window.procutAPI.openProjectDialog();
      if (!p) return;
      const data = await window.procutAPI.loadProjectFile(p);
      Object.assign(state, data);
      state.projectPath = p;
      renderMediaBin();
      renderTimeline();
      syncInspectorFromState();
    };

    // Transport
    $('btnPlayPause').onclick = () => {
      const clip = getSelectedClip();
      if (!clip) return;
      loadPreviewForClip(clip);
      if (videoEl.paused) {
        videoEl.play().catch(() => {});
        state.playing = true;
        $('btnPlayPause').textContent = '⏸ إيقاف مؤقت';
      } else {
        videoEl.pause();
        state.playing = false;
        $('btnPlayPause').textContent = '▶ تشغيل';
      }
    };
    $('btnMuteToggle').onclick = () => {
      state.muted = !state.muted;
      videoEl.muted = state.muted;
      $('btnMuteToggle').textContent = state.muted ? '🔇' : '🔊';
    };
    $('btnStepBack').onclick = () => { videoEl.currentTime = Math.max(0, videoEl.currentTime - 5); };
    $('btnStepFwd').onclick = () => { videoEl.currentTime = videoEl.currentTime + 5; };

    videoEl.ontimeupdate = () => {
      const clip = getSelectedClip();
      if (clip) {
        state.playhead = (clip.start || 0) + (videoEl.currentTime - (clip.trimStart || 0)) / (clip.speed || 1);
        updatePlayheadUI();
      }
    };

    // Timeline ruler seek
    $('timeRuler').onclick = (e) => {
      const rect = $('timeRuler').getBoundingClientRect();
      const offsetFromRight = rect.right - e.clientX - 115;
      state.playhead = Math.max(0, offsetFromRight / state.zoomPxPerSec);
      const clip = getSelectedClip();
      if (clip && videoEl.src) {
        videoEl.currentTime = Math.max(0, (clip.trimStart || 0) + (state.playhead - clip.start) * (clip.speed || 1));
      }
      updatePlayheadUI();
    };

    // Timeline tools
    $('btnSplit').onclick = splitAtPlayhead;
    $('btnDeleteClip').onclick = () => {
      if (!state.selectedClipId) return;
      pushHistory();
      state.clips = state.clips.filter((c) => c.id !== state.selectedClipId);
      state.selectedClipId = state.clips[0]?.id || null;
      renderTimeline();
      syncInspectorFromState();
    };
    $('btnUndo').onclick = () => {
      if (state.history.length === 0) return;
      state.future.push(cloneStateSnapshot());
      const prev = JSON.parse(state.history.pop());
      Object.assign(state, prev);
      renderMediaBin();
      renderTimeline();
      syncInspectorFromState();
    };
    $('btnRedo').onclick = () => {
      if (state.future.length === 0) return;
      state.history.push(cloneStateSnapshot());
      const next = JSON.parse(state.future.pop());
      Object.assign(state, next);
      renderMediaBin();
      renderTimeline();
      syncInspectorFromState();
    };
    $('btnSnap').onclick = () => {
      state.snap = !state.snap;
      $('btnSnap').classList.toggle('active', state.snap);
    };
    $('timelineZoom').oninput = (e) => {
      state.zoomPxPerSec = Number(e.target.value);
      renderTimeline();
    };

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); $('btnPlayPause').click(); }
      if (e.key.toLowerCase() === 's') splitAtPlayhead();
      if (e.ctrlKey && e.key.toLowerCase() === 'z') $('btnUndo').click();
      if (e.ctrlKey && e.key.toLowerCase() === 'y') $('btnRedo').click();
      if (e.key === 'Delete') $('btnDeleteClip').click();
    });

    // Export Audio Only (Studio WAV/MP3)
    $('btnExportAudio').onclick = async () => {
      const clip = getSelectedClip();
      if (!clip) return alert('اختر مقطع فيديو أو صوت أولاً لتصدير الصوت.');
      const out = await window.procutAPI.saveExportDialog('ProCut-Master.wav', [
        { name: 'WAV 24-bit استوديو', extensions: ['wav'] },
        { name: 'MP3 320 kbps', extensions: ['mp3'] },
        { name: 'FLAC بدون فقد', extensions: ['flac'] },
        { name: 'AAC M4A', extensions: ['m4a'] }
      ]);
      if (!out) return;
      $('exportModal').classList.add('open');
      $('exportStatus').textContent = 'جاري تصدير الصوت المعالج بالريفيرب النقي...';
      $('exportProgressFill').style.width = '5%';
      const unsub = window.procutAPI.onExportProgress((pct) => {
        $('exportProgressFill').style.width = `${pct}%`;
        $('exportStatus').textContent = `جاري معالجة الصوت: ${pct}%`;
      });
      try {
        const ext = out.split('.').pop().toLowerCase();
        await window.procutAPI.exportAudioOnly({
          inputPath: clip.path,
          outputPath: out,
          audioSettings: clip.audio || state.masterAudio,
          format: ext,
          startTime: clip.trimStart || 0,
          duration: clip.duration || 0
        });
        $('exportStatus').textContent = 'تم تصدير الصوت بنجاح! ✓';
        window.procutAPI.showInFolder(out);
      } catch (err) {
        $('exportStatus').textContent = `خطأ: ${err.message}`;
      } finally {
        unsub();
      }
    };

    // Export Video Modal
    $('btnOpenExport').onclick = () => {
      const ratio = ASPECT_RATIOS.find((r) => r.id === state.aspectRatio);
      if (ratio) $('expResolution').value = `${ratio.width}x${ratio.height}`;
      $('exportStatus').textContent = '';
      $('exportProgressFill').style.width = '0%';
      $('exportModal').classList.add('open');
    };

    $('btnStartExport').onclick = async () => {
      if (state.clips.length === 0) return alert('أضف مقطعاً إلى التايم لاين أولاً.');
      const out = await window.procutAPI.saveExportDialog('ProCut-Export.mp4');
      if (!out) return;
      const [w, h] = $('expResolution').value.split('x').map(Number);
      $('btnStartExport').disabled = true;
      $('exportStatus').textContent = 'جاري تجهيز التصدير عبر FFmpeg...';
      const unsub = window.procutAPI.onExportProgress((pct) => {
        $('exportProgressFill').style.width = `${pct}%`;
        $('exportStatus').textContent = `جاري التصدير: ${pct}%`;
      });
      try {
        await window.procutAPI.exportProject({
          project: {
            clips: state.clips,
            overlays: state.overlays,
            width: w,
            height: h,
            fps: Number($('expFps').value),
            masterAudio: state.masterAudio
          },
          outputPath: out,
          settings: {
            width: w,
            height: h,
            fps: Number($('expFps').value),
            crf: Number($('expCrf').value),
            encoder: $('expEncoder').value,
            audioBitrate: $('expAudioBr').value,
            subtitlePath: state.subtitlePath
          }
        });
        $('exportStatus').textContent = 'اكتمل التصدير بنجاح! ✓';
        window.procutAPI.showInFolder(out);
      } catch (err) {
        $('exportStatus').textContent = `حدث خطأ: ${err.message}`;
      } finally {
        unsub();
        $('btnStartExport').disabled = false;
      }
    };

    // Silence Detection Modal
    $('btnSilenceModal').onclick = () => $('silenceModal').classList.add('open');
    $('btnDetectSilence').onclick = async () => {
      const clip = getSelectedClip();
      if (!clip) return alert('اختر مقطعاً من التايم لاين أولاً.');
      $('silenceResults').textContent = 'جاري تحليل الصوت عبر FFmpeg...';
      try {
        const res = await window.procutAPI.detectSilences(
          clip.path,
          Number($('silThreshold').value),
          Number($('silMinDur').value)
        );
        state.lastSilences = res;
        if (res.length === 0) {
          $('silenceResults').textContent = 'لم يتم العثور على فترات صمت طويلة في هذا المقطع.';
          $('btnApplySilenceCut').style.display = 'none';
        } else {
          $('silenceResults').innerHTML = `<strong>تم العثور على ${res.length} فترة صمت:</strong><br/>` +
            res.slice(0, 20).map((s) => `• من ${fmtTime(s.start)} إلى ${fmtTime(s.end)} (${s.duration.toFixed(1)}ث)`).join('<br/>');
          $('btnApplySilenceCut').style.display = 'inline-flex';
        }
      } catch (err) {
        $('silenceResults').textContent = `خطأ في التحليل: ${err.message}`;
      }
    };

    $('btnApplySilenceCut').onclick = () => {
      const clip = getSelectedClip();
      if (!clip || !state.lastSilences.length) return;
      pushHistory();
      const kept = [];
      let cursor = clip.trimStart || 0;
      const clipEnd = cursor + (clip.duration || 0);
      for (const s of state.lastSilences) {
        if (s.start > cursor + 0.15 && s.start <= clipEnd) {
          kept.push({ start: cursor, dur: s.start - cursor });
        }
        cursor = Math.max(cursor, s.end);
      }
      if (clipEnd - cursor > 0.15) kept.push({ start: cursor, dur: clipEnd - cursor });
      if (kept.length === 0) return;

      const idx = state.clips.findIndex((c) => c.id === clip.id);
      state.clips.splice(idx, 1);
      let pos = clip.start || 0;
      for (const seg of kept) {
        const nc = JSON.parse(JSON.stringify(clip));
        nc.id = uid();
        nc.start = pos;
        nc.trimStart = seg.start;
        nc.duration = seg.dur;
        state.clips.push(nc);
        pos += seg.dur / (nc.speed || 1);
      }
      state.selectedClipId = state.clips[state.clips.length - 1]?.id || null;
      $('silenceModal').classList.remove('open');
      renderTimeline();
    };

    // Live Recorder Modal
    $('btnOpenRecorder').onclick = () => $('recorderModal').classList.add('open');
    $('recMonitorCheck').onchange = (e) => {
      if (recorderState.micConn) recorderState.micConn.setMonitor(e.target.checked);
    };
    $('btnRecStart').onclick = async () => {
      try {
        const mode = $('recMode').value;
        const preset = AUDIO_PRESETS.find((p) => p.id === $('recPresetSelect').value);
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: mode === 'camera' });
        let combined = micStream;
        if (mode === 'screen') {
          const disp = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
          combined = new MediaStream([...disp.getVideoTracks(), ...micStream.getAudioTracks()]);
        }
        const micConn = await audioEngine.connectMicStream(micStream, preset?.params || DEFAULT_AUDIO, $('recMonitorCheck').checked);
        const finalTracks = [...combined.getVideoTracks(), ...micConn.processedStream.getAudioTracks()];
        const recStream = new MediaStream(finalTracks);
        const mr = new MediaRecorder(recStream, { mimeType: mode === 'audio' ? 'audio/webm' : 'video/webm' });
        recorderState.chunks = [];
        recorderState.stream = combined;
        recorderState.micConn = micConn;
        recorderState.mediaRecorder = mr;
        recorderState.startedAt = Date.now();
        mr.ondataavailable = (ev) => { if (ev.data.size > 0) recorderState.chunks.push(ev.data); };
        mr.start(250);
        $('btnRecStart').style.display = 'none';
        $('btnRecStop').style.display = 'inline-flex';
        recorderState.timerId = setInterval(() => {
          const s = Math.floor((Date.now() - recorderState.startedAt) / 1000);
          $('recTimer').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
          $('recVuFill').style.width = `${Math.round(audioEngine.getLevel() * 100)}%`;
        }, 80);
      } catch (err) {
        alert(`تعذّر بدء التسجيل: ${err.message}`);
      }
    };

    $('btnRecStop').onclick = async () => {
      const mr = recorderState.mediaRecorder;
      if (!mr) return;
      clearInterval(recorderState.timerId);
      mr.onstop = async () => {
        const blob = new Blob(recorderState.chunks, { type: mr.mimeType || 'audio/webm' });
        const out = await window.procutAPI.saveRecordingDialog('webm');
        if (out) {
          const buf = await blob.arrayBuffer();
          await window.procutAPI.saveBufferFile(out, buf);
          try {
            const info = await window.procutAPI.probeMedia(out);
            state.media.push(info);
            addMediaToTimeline(info);
            renderMediaBin();
          } catch (_) {}
        }
        recorderState.micConn?.disconnect();
        recorderState.stream?.getTracks().forEach((t) => t.stop());
        $('btnRecStart').style.display = 'inline-flex';
        $('btnRecStop').style.display = 'none';
        $('recVuFill').style.width = '0%';
        $('recorderModal').classList.remove('open');
      };
      mr.stop();
    };
  }

  // Live VU loop for preview
  function startVuLoop() {
    setInterval(() => {
      const lvl = audioEngine.getLevel();
      $('vuFill').style.width = `${Math.round(lvl * 100)}%`;
    }, 70);
  }


  // --- v3.0: Stickers, Image Overlays, SFX Library, Blur/KenBurns, Auto-Captions ---
  function renderOverlaysPreview() {
    const layer = $('overlayPreviewLayer');
    if (!layer) return;
    layer.innerHTML = '';
    const t = state.playhead || 0;
    for (const ov of state.overlays) {
      if (t >= ov.start && t <= ov.start + ov.duration) {
        const img = document.createElement('img');
        img.className = 'overlay-preview-img';
        img.src = `file://${ov.path.replace(/\\/g, '/')}`;
        img.style.left = `${(ov.x ?? 0.5) * 100}%`;
        img.style.top = `${(ov.y ?? 0.5) * 100}%`;
        img.style.width = `${(ov.scale ?? 0.22) * 100}%`;
        img.style.opacity = String(ov.opacity ?? 1);
        img.draggable = false;
        img.onmousedown = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const rect = layer.getBoundingClientRect();
          const onMove = (ev) => {
            const nx = Math.max(0.03, Math.min(0.97, (ev.clientX - rect.left) / rect.width));
            const ny = Math.max(0.03, Math.min(0.97, (ev.clientY - rect.top) / rect.height));
            ov.x = nx;
            ov.y = ny;
            img.style.left = `${nx * 100}%`;
            img.style.top = `${ny * 100}%`;
          };
          const onUp = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
            renderOverlaysList();
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        };
        layer.appendChild(img);
      }
    }
  }

  function renderOverlaysList() {
    const box = $('overlaysList');
    if (!box) return;
    if (state.overlays.length === 0) {
      box.innerHTML = '<div style="font-size:11px; color:var(--text-2); text-align:center;">لا توجد صور أو ستيكرز مضافة بعد.</div>';
      return;
    }
    box.innerHTML = '<div style="font-size:11px; color:var(--gold); font-weight:700; margin-bottom:5px;">الطبقات المضافة على الفيديو:</div>';
    for (const ov of state.overlays) {
      const row = document.createElement('div');
      row.className = 'section-card';
      row.style.padding = '6px 8px';
      row.style.marginBottom = '6px';
      row.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
          <span style="font-size:11px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:140px;">${ov.name}</span>
          <button class="btn sm danger">حذف</button>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:4px; font-size:10px;">
          <label>X% <input type="range" min="5" max="95" value="${Math.round((ov.x ?? 0.5) * 100)}" class="ov-x" /></label>
          <label>Y% <input type="range" min="5" max="95" value="${Math.round((ov.y ?? 0.5) * 100)}" class="ov-y" /></label>
          <label>الحجم <input type="range" min="6" max="80" value="${Math.round((ov.scale ?? 0.22) * 100)}" class="ov-s" /></label>
          <label>المدة(ث) <input type="number" min="0.5" max="60" step="0.5" value="${ov.duration}" class="ov-d" style="padding:2px 4px;" /></label>
        </div>
      `;
      row.querySelector('button').onclick = () => {
        state.overlays = state.overlays.filter((x) => x.id !== ov.id);
        renderOverlaysList();
        renderOverlaysPreview();
      };
      row.querySelector('.ov-x').oninput = (e) => { ov.x = Number(e.target.value) / 100; renderOverlaysPreview(); };
      row.querySelector('.ov-y').oninput = (e) => { ov.y = Number(e.target.value) / 100; renderOverlaysPreview(); };
      row.querySelector('.ov-s').oninput = (e) => { ov.scale = Number(e.target.value) / 100; renderOverlaysPreview(); };
      row.querySelector('.ov-d').onchange = (e) => { ov.duration = Math.max(0.5, Number(e.target.value)); renderOverlaysPreview(); };
      box.appendChild(row);
    }
  }

  function addOverlayItem(filePath, name) {
    state.overlays.push({
      id: uid(),
      path: filePath,
      name: name || filePath.split(/[\\/]/).pop(),
      x: 0.5,
      y: 0.35,
      scale: 0.22,
      opacity: 1.0,
      start: Math.max(0, state.playhead || 0),
      duration: 4.0
    });
    renderOverlaysList();
    renderOverlaysPreview();
  }

  async function initV3Libraries() {
    if (!window.procutAPI.getAssetLibraries) return;
    try {
      const libs = await window.procutAPI.getAssetLibraries();
      state.sfxLibrary = libs.sfxLibrary || [];
      state.stickerLibrary = libs.stickerLibrary || [];
      state.hasWhisper = !!libs.hasWhisper;
      state.whisperModelPath = libs.whisperModelPath || null;

      // Render stickers grid
      const sg = $('stickerGrid');
      if (sg) {
        sg.innerHTML = '';
        for (const st of state.stickerLibrary) {
          const card = document.createElement('div');
          card.className = 'sticker-card';
          card.innerHTML = `<img src="file://${st.path.replace(/\\/g, '/')}" alt="" /><span>${st.nameAr}</span>`;
          card.onclick = () => addOverlayItem(st.path, st.nameAr);
          sg.appendChild(card);
        }
      }

      // Render SFX list
      const sl = $('sfxList');
      if (sl) {
        sl.innerHTML = '';
        for (const sfx of state.sfxLibrary) {
          const row = document.createElement('div');
          row.className = 'sfx-item';
          row.innerHTML = `
            <div style="min-width:0; flex:1;">
              <div style="font-size:11.5px; font-weight:700;">${sfx.nameAr}</div>
              <div style="font-size:10px; color:var(--text-2);">${sfx.category}</div>
            </div>
            <div style="display:flex; gap:4px;">
              <button class="btn sm btn-sfx-play">▶</button>
              <button class="btn sm primary btn-sfx-add">+</button>
            </div>
          `;
          row.querySelector('.btn-sfx-play').onclick = () => {
            const aud = new Audio(`file://${sfx.path.replace(/\\/g, '/')}`);
            aud.play().catch(() => {});
          };
          row.querySelector('.btn-sfx-add').onclick = async () => {
            try {
              const info = await window.procutAPI.probeMedia(sfx.path);
              info.name = sfx.nameAr;
              pushHistory();
              state.clips.push({
                id: uid(),
                path: info.path,
                name: sfx.nameAr,
                trackType: 'audio',
                hasVideo: false,
                hasAudio: true,
                start: Math.max(0, state.playhead || 0),
                trimStart: 0,
                duration: Math.max(0.2, info.duration || 1.0),
                sourceDuration: Math.max(0.2, info.duration || 1.0),
                speed: 1.0,
                audio: { ...DEFAULT_AUDIO, volume: 0.9 }
              });
              renderTimeline();
            } catch (err) {
              alert('تعذّر إضافة المؤثر الصوتي: ' + err.message);
            }
          };
          sl.appendChild(row);
        }
      }
      renderOverlaysList();
    } catch (_) {}
  }

  function bindV3Events() {
    // Mini tabs inside Media bin
    document.querySelectorAll('.mini-tab').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('.mini-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        ['files', 'stickers', 'sfx'].forEach((t) => {
          const el = $(`mtab-${t}`);
          if (el) el.style.display = t === btn.dataset.mtab ? 'block' : 'none';
        });
      };
    });

    const addImgHandler = async () => {
      const p = await window.procutAPI.openImageDialog();
      if (p) {
        addOverlayItem(p);
        document.querySelector('.mini-tab[data-mtab="stickers"]')?.click();
      }
    };
    if ($('btnAddImage')) $('btnAddImage').onclick = addImgHandler;
    if ($('btnAddImageFromTab')) $('btnAddImageFromTab').onclick = addImgHandler;

    if ($('vidBlur')) {
      $('vidBlur').oninput = (e) => {
        const clip = getSelectedClip();
        if (!clip) return;
        clip.blur = Number(e.target.value);
        $('valBlur').textContent = String(clip.blur);
        applyPreviewCssFilter(clip);
      };
    }
    if ($('vidKenBurns')) {
      $('vidKenBurns').onchange = (e) => {
        const clip = getSelectedClip();
        if (!clip) return;
        clip.kenBurns = e.target.value;
      };
    }

    // Auto-Captions (Whisper) Modal
    if ($('btnCaptionsModal')) {
      $('btnCaptionsModal').onclick = () => {
        $('capStatus').textContent = state.hasWhisper
          ? (state.whisperModelPath ? 'جاهز لتوليد الكابتشن تلقائياً أوفلاين ✓' : 'أداة Whisper جاهزة — اضغط تحميل الموديل أولاً.')
          : 'يمكنك استيراد أو كتابة الترجمة يدوياً في المربع أدناه (whisper-cli غير متوفر في هذه النسخة).';
        $('captionsModal').classList.add('open');
      };
    }

    if ($('btnDownloadWhisperModel')) {
      $('btnDownloadWhisperModel').onclick = async () => {
        const sz = $('capModelSize').value;
        $('capStatus').textContent = `جاري تحميل موديل Whisper (${sz})...`;
        $('capProgressFill').style.width = '2%';
        const unsub = window.procutAPI.onCaptionProgress((d) => {
          if (d?.stage === 'download') {
            $('capProgressFill').style.width = `${d.pct}%`;
            $('capStatus').textContent = `جاري التحميل: ${d.pct}%`;
          }
        });
        try {
          const p = await window.procutAPI.downloadWhisperModel(sz);
          state.whisperModelPath = p;
          $('capProgressFill').style.width = '100%';
          $('capStatus').textContent = 'تم تحميل الموديل بنجاح! اضغط توليد الكابتشن الآن ✓';
        } catch (err) {
          $('capStatus').textContent = `فشل التحميل: ${err.message}`;
        } finally {
          unsub();
        }
      };
    }

    if ($('btnRunWhisper')) {
      $('btnRunWhisper').onclick = async () => {
        const clip = getSelectedClip();
        if (!clip) return alert('اختر مقطع فيديو أو صوت من التايم لاين أولاً.');
        $('capStatus').textContent = 'جاري تفريغ الكلام وتوليد الترجمة التلقائية...';
        try {
          const res = await window.procutAPI.generateAutoCaptions({
            inputPath: clip.path,
            modelPath: state.whisperModelPath,
            language: $('capLang').value
          });
          $('capSrtEditor').value = res.content || '';
          state.subtitlePath = res.srtPath;
          syncInspectorFromState();
          $('capStatus').textContent = 'تم توليد الكابتشن بنجاح! يمكنك تعديله ثم الضغط حفظ ودمج ✓';
        } catch (err) {
          $('capStatus').textContent = `تنبيه: ${err.message}`;
        }
      };
    }

    if ($('btnSaveAndAttachSrt')) {
      $('btnSaveAndAttachSrt').onclick = async () => {
        const text = $('capSrtEditor').value.trim();
        if (!text) return alert('مربع الترجمة فارغ.');
        const out = await window.procutAPI.saveSrtFile(text);
        state.subtitlePath = out;
        syncInspectorFromState();
        $('captionsModal').classList.remove('open');
        alert('تم حفظ الترجمة وربطها بالتصدير بنجاح ✓');
      };
    }

    // Update overlay preview on playhead change
    const origUpdate = updatePlayheadUI;
    updatePlayheadUI = function () {
      origUpdate();
      renderOverlaysPreview();
    };
  }

  // Bootstrap
  bindV3Events();
  initV3Libraries();
  bindAudioControls();
  bindVideoControls();
  bindGlobalActions();
  initBackendInfo();
  renderMediaBin();
  renderTimeline();
  syncInspectorFromState();
  startVuLoop();
})();
