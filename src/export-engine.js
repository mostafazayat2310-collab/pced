const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { IR_LIBRARY, DEFAULT_AUDIO } = require('./audio-presets');
const { resolveBinary, resolveIrFile, resolveRNNoiseModel } = require('./ffmpeg-paths');

function escapeFilterPath(p) {
  // FFmpeg filtergraph escaping for Windows/POSIX paths
  return p.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

function buildAtempoChain(speed) {
  const filters = [];
  let s = Math.max(0.25, Math.min(4.0, Number(speed) ||const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { IR_LIBRARY, DEFAULT_AUDIO } = require('./audio-presets');
const { resolveBinary, resolveIrFile, resolveRNNoiseModel } = require('./ffmpeg-paths');

function escapeFilterPath(p) {
  // FFmpeg filtergraph escaping for Windows/POSIX paths
  return p.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

function buildAtempoChain(speed) {
  const filters = [];
  let s = Math.max(0.25, Math.min(4.0, Number(speed) || 1.0));
  while (s > 2.0) {
    filters.push('atempo=2.0');
    s /= 2.0;
  }
  while (s < 0.5) {
    filters.push('atempo=0.5');
    s /= 0.5;
  }
  if (Math.abs(s - 1.0) > 0.005) {
    filters.push(`atempo=${s.toFixed(4)}`); } return filters; }  function dbToLinear(db) { return Math.pow(10, (Number(db) \vert{}\vert{} 0) / 20); }  /** * Builds an FFmpeg filter chain for one audio source, supporting true * stereo convolution reverb (afir) via an extra input index if needed. * Returns { filters: string[], extraInputs: string[], outLabel: string } */ function buildAudioChain(opts, inLabel, outLabel, nextInputIndex, durationSec, speed = 1.0, options = {}) { const a = { ...DEFAULT_AUDIO, ...(opts \vert{}\vert{} {}) }; const extraInputs = []; const graphParts = []; const stage = [];  // Normalize sample rate & stereo layout first for clean DSP stage.push('aformat=sample_rates=48000:channel_layouts=stereo');  // Speed adjustment if (Math.abs((speed \vert{}\vert{} 1) - 1) > 0.005) { stage.push(...buildAtempoChain(speed)); }  // High-Pass / Low-Pass filters if (a.highPassHz > 15) { stage.push(`highpass=f=${Math.round(a.highPassHz)}:poles=2`);
  }
  if (a.lowPassHz < 19500 && a.lowPassHz > 1000) {
    stage.push(`lowpass=f=${Math.round(a.lowPassHz)}:poles=2`); }  // AI RNNoise (if model file is bundled) + fallback/additive FFT denoise if (a.useRNNoise) { const modelPath = resolveRNNoiseModel(); if (modelPath) { stage.push(`arnndn=m='${escapeFilterPath(modelPath)}'`);
    }
  }
  if (a.denoiseStrength > 0) {
    const nr = Math.min(80, Math.max(6, Math.round(a.denoiseStrength * 0.45)));
    stage.push(`afftdn=nr=${nr}:nf=-30:tn=1`); } if (a.useNLMeans) { stage.push('anlmdn=s=0.001:p=0.004:r=0.01'); }  // Noise Gate if (a.gateEnabled) { const thresh = Math.min(0.9, Math.max(0.0005, dbToLinear(a.gateThresholdDb))); stage.push(`agate=threshold=${thresh.toFixed(5)}:ratio=6:attack=8:release=180:knee=2.5`);
  }

  // De-Esser (tame Arabic sibilants ص / س / ش)
  if (a.deEssAmount > 0) {
    const intensity = Math.min(0.95, Math.max(0.05, a.deEssAmount / 100));
    stage.push(`deesser=i=${intensity.toFixed(2)}:m=0.5:f=0.5:s=o`); }  // 5-Band Parametric EQ const eqBands = [ { f: 80, g: a.eq80, w: 1.0 }, { f: 250, g: a.eq250, w: 1.1 }, { f: 1000, g: a.eq1000, w: 1.2 }, { f: 3500, g: a.eq3500, w: 1.1 }, { f: 10000, g: a.eq10000, w: 1.0 } ]; for (const b of eqBands) { if (Math.abs(Number(b.g) \vert{}\vert{} 0) >= 0.2) { stage.push(`equalizer=f=${b.f}:t=q:w=${b.w}:g=${Number(b.g).toFixed(1)}`);
    }
  }

  // Compressor
  if (a.compEnabled) {
    const th = Math.min(0.9, Math.max(0.001, dbToLinear(a.compThresholdDb)));
    const ratio = Math.min(20, Math.max(1.2, Number(a.compRatio) || 3));
    const makeup = Math.max(1, dbToLinear(a.compMakeupDb));
    stage.push(`acompressor=threshold=${th.toFixed(5)}:ratio=${ratio.toFixed(1)}:attack=12:release=180:makeup=${makeup.toFixed(2)}:knee=3`); }  // Base volume before reverb send if (Math.abs((a.volume ?? 1) - 1) > 0.01) { stage.push(`volume=${Math.max(0, Math.min(4, Number(a.volume))).toFixed(3)}`);
  }

  let currentLabel = `${outLabel}_pre`; graphParts.push(`[${inLabel}]${stage.join(',')}[${currentLabel}]`);

  // True Stereo Convolution Reverb (using bundled IR .wav via FFmpeg afir!)
  let irIndex = null;
  if (a.reverbEnabled && a.reverbMix > 0) {
    const irPath = resolveIrFile(a.irId, a.customIrPath, IR_LIBRARY);
    if (!irPath) {
      throw new Error(`ملف الريفيرب (IR) غير موجود في البرنامج: ${a.irId \vert{}\vert{} 'custom'}`); } if (irPath) { irIndex = nextInputIndex + extraInputs.length / 2; extraInputs.push('-i', irPath); const wet = Math.min(0.92, Math.max(0.02, a.reverbMix / 100)); const dry = Math.max(0.35, 1.0 - wet * 0.55); const preDelay = Math.max(0, Math.min(200, Math.round(a.reverbPreDelayMs \vert{}\vert{} 0))); const dryL = `${outLabel}_dry`;
      const revIn = `${outLabel}_ri`; const revOut = `${outLabel}_ro`;
      const irFmt = `${outLabel}_ir`; const afterRev = `${1.0));
  while (s > 2.0) {
    filters.push('atempo=2.0');
    s /= 2.0;
  }
  while (s < 0.5) {
    filters.push('atempo=0.5');
    s /= 0.5;
  }
  if (Math.abs(s - 1.0) > 0.005) {
    filters.push(`atempo=${s.toFixed(4)}`);
  }
  return filters;
}

function dbToLinear(db) {
  return Math.pow(10, (Number(db) || 0) / 20);
}

/**
 * Builds an FFmpeg filter chain for one audio source, supporting true
 * stereo convolution reverb (afir) via an extra input index if needed.
 * Returns { filters: string[], extraInputs: string[], outLabel: string }
 */
function buildAudioChain(opts, inLabel, outLabel, nextInputIndex, durationSec, speed = 1.0, options = {}) {
  const a = { ...DEFAULT_AUDIO, ...(opts || {}) };
  const extraInputs = [];
  const graphParts = [];
  const stage = [];

  // Normalize sample rate & stereo layout first for clean DSP
  stage.push('aformat=sample_rates=48000:channel_layouts=stereo');

  // Speed adjustment
  if (Math.abs((speed || 1) - 1) > 0.005) {
    stage.push(...buildAtempoChain(speed));
  }

  // High-Pass / Low-Pass filters
  if (a.highPassHz > 15) {
    stage.push(`highpass=f=${Math.round(a.highPassHz)}:poles=2`);
  }
  if (a.lowPassHz < 19500 && a.lowPassHz > 1000) {
    stage.push(`lowpass=f=${Math.round(a.lowPassHz)}:poles=2`);
  }

  // AI RNNoise (if model file is bundled) + fallback/additive FFT denoise
  if (a.useRNNoise) {
    const modelPath = resolveRNNoiseModel();
    if (modelPath) {
      stage.push(`arnndn=m='${escapeFilterPath(modelPath)}'`);
    }
  }
  if (a.denoiseStrength > 0) {
    const nr = Math.min(80, Math.max(6, Math.round(a.denoiseStrength * 0.45)));
    stage.push(`afftdn=nr=${nr}:nf=-30:tn=1`);
  }
  if (a.useNLMeans) {
    stage.push('anlmdn=s=0.001:p=0.004:r=0.01');
  }

  // Noise Gate
  if (a.gateEnabled) {
    const thresh = Math.min(0.9, Math.max(0.0005, dbToLinear(a.gateThresholdDb)));
    stage.push(`agate=threshold=${thresh.toFixed(5)}:ratio=6:attack=8:release=180:knee=2.5`);
  }

  // De-Esser (tame Arabic sibilants ص / س / ش)
  if (a.deEssAmount > 0) {
    const intensity = Math.min(0.95, Math.max(0.05, a.deEssAmount / 100));
    stage.push(`deesser=i=${intensity.toFixed(2)}:m=0.5:f=0.5:s=o`);
  }

  // 5-Band Parametric EQ
  const eqBands = [
    { f: 80, g: a.eq80, w: 1.0 },
    { f: 250, g: a.eq250, w: 1.1 },
    { f: 1000, g: a.eq1000, w: 1.2 },
    { f: 3500, g: a.eq3500, w: 1.1 },
    { f: 10000, g: a.eq10000, w: 1.0 }
  ];
  for (const b of eqBands) {
    if (Math.abs(Number(b.g) || 0) >= 0.2) {
      stage.push(`equalizer=f=${b.f}:t=q:w=${b.w}:g=${Number(b.g).toFixed(1)}`);
    }
  }

  // Compressor
  if (a.compEnabled) {
    const th = Math.min(0.9, Math.max(0.001, dbToLinear(a.compThresholdDb)));
    const ratio = Math.min(20, Math.max(1.2, Number(a.compRatio) || 3));
    const makeup = Math.max(1, dbToLinear(a.compMakeupDb));
    stage.push(`acompressor=threshold=${th.toFixed(5)}:ratio=${ratio.toFixed(1)}:attack=12:release=180:makeup=${makeup.toFixed(2)}:knee=3`);
  }

  // Base volume before reverb send
  if (Math.abs((a.volume ?? 1) - 1) > 0.01) {
    stage.push(`volume=${Math.max(0, Math.min(4, Number(a.volume))).toFixed(3)}`);
  }

  let currentLabel = `${outLabel}_pre`;
  graphParts.push(`[${inLabel}]${stage.join(',')}[${currentLabel}]`);

  // True Stereo Convolution Reverb (using bundled IR .wav via FFmpeg afir!)
  let irIndex = null;
  if (a.reverbEnabled && a.reverbMix > 0) {
    const irPath = resolveIrFile(a.irId, a.customIrPath, IR_LIBRARY);
    if (!irPath) {
      throw new Error(`ملف الريفيرب (IR) غير موجود في البرنامج: ${a.irId || 'custom'}`);
    }
    if (irPath) {
      irIndex = nextInputIndex + extraInputs.length / 2;
      extraInputs.push('-i', irPath);
      const wet = Math.min(0.92, Math.max(0.02, a.reverbMix / 100));
      const dry = Math.max(0.35, 1.0 - wet * 0.55);
      const preDelay = Math.max(0, Math.min(200, Math.round(a.reverbPreDelayMs || 0)));
      const dryL = `${outLabel}_dry`;
      const revIn = `${outLabel}_ri`;
      const revOut = `${outLabel}_ro`;
      const irFmt = `${outLabel}_ir`;
      const afterRev = `${outLabel}_rev`;

      graphParts.push(`[${irIndex}:a]aformat=sample_rates=48000:channel_layouts=stereo[${irFmt}]`);
      graphParts.push(`[${currentLabel}]asplit=2[${dryL}][${revIn}]`);
      const pdFilter = preDelay > 0 ? `adelay=${preDelay}|${preDelay},` : '';
      // afir wet convolution with high-precision FFT
      graphParts.push(`[${revIn}]${pdFilter}aformat=sample_rates=48000:channel_layouts=stereo[tmp_${revIn}]`);
      graphParts.push(`[tmp_${revIn}][${irFmt}]afir=dry=1:wet=1:gtype=gn[${revOut}]`);
      graphParts.push(`[${dryL}][${revOut}]amix=inputs=2:duration=longest:dropout_transition=0:weights='${dry.toFixed(3)} ${(wet * 1.45).toFixed(3)}':normalize=0[${afterRev}]`);
      currentLabel = afterRev;
    }
  }

  // Optional Stereo Delay / Echo (subtle warmth for Inshad/Chanting)
  if (a.delayEnabled && a.delayMix > 0) {
    const dMs = Math.max(60, Math.min(900, Math.round(a.delayMs || 320)));
    const fb = Math.max(0.05, Math.min(0.75, (a.delayFeedback || 25) / 100));
    const mix = Math.max(0.04, Math.min(0.55, (a.delayMix || 12) / 100));
    const afterDelay = `${outLabel}_dly`;
    const d2 = Math.round(dMs * 1.35);
    graphParts.push(`[${currentLabel}]aecho=0.92:${(1 - mix * 0.25).toFixed(2)}:${dMs}|${d2}:${fb.toFixed(2)}|${(fb * 0.6).toFixed(2)}[${afterDelay}]`);
    currentLabel = afterDelay;
  }

  // Post stages: Fade In/Out + Loudnorm + True-Peak Limiter
  const post = [];
  if (a.fadeIn > 0.05) {
    post.push(`afade=t=in:st=0:d=${Number(a.fadeIn).toFixed(2)}`);
  }
  if (a.fadeOut > 0.05 && durationSec && durationSec > a.fadeOut + 0.1) {
    const st = Math.max(0, durationSec - a.fadeOut);
    post.push(`afade=t=out:st=${st.toFixed(2)}:d=${Number(a.fadeOut).toFixed(2)}`);
  }
  if (a.loudnormTarget && Number(a.loudnormTarget) < 0 && !options.skipLoudnorm) {
    post.push(`loudnorm=I=${Number(a.loudnormTarget)}:TP=-1.5:LRA=11`);
  }
  if (a.limiterEnabled) {
    post.push('alimiter=limit=0.94:attack=5:release=60:level=disabled');
  }

  if (post.length > 0) {
    graphParts.push(`[${currentLabel}]${post.join(',')}[${outLabel}]`);
  } else {
    graphParts.push(`[${currentLabel}]anull[${outLabel}]`);
  }

  return {
    filters: graphParts,
    extraInputs,
    outLabel
  };
}

function buildVideoFilters(clip, targetW, targetH, speed = 1.0) {
  const filters = [];
  const w = Math.max(2, targetW % 2 === 0 ? targetW : targetW - 1);
  const h = Math.max(2, targetH % 2 === 0 ? targetH : targetH - 1);

  if (Math.abs((speed || 1) - 1) > 0.005) {
    filters.push(`setpts=${(1 / speed).toFixed(5)}*PTS`);
  }

  // Scale & pad/crop to exact target frame
  const fitMode = clip.fitMode || 'contain';
  if (fitMode === 'cover') {
    filters.push(`scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`);
  } else {
    filters.push(`scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:black`);
  }

  // Flips
  if (clip.flipH) filters.push('hflip');
  if (clip.flipV) filters.push('vflip');

  // Chroma key (green screen)
  if (clip.chromaKeyEnabled && clip.chromaKeyColor) {
    const hex = clip.chromaKeyColor.replace('#', '0x');
    const sim = Math.max(0.01, Math.min(0.8, Number(clip.chromaSimilarity ?? 0.22)));
    const blend = Math.max(0.0, Math.min(0.5, Number(clip.chromaBlend ?? 0.08)));
    filters.push(`chromakey=${hex}:${sim.toFixed(2)}:${blend.toFixed(2)}`);
  }

  // Color grading
  const c = clip.color || {};
  const br = Number(c.brightness || 0);
  const ct = Number(c.contrast ?? 1);
  const sa = Number(c.saturation ?? 1);
  const ga = Number(c.gamma ?? 1);
  if (Math.abs(br) > 0.005 || Math.abs(ct - 1) > 0.005 || Math.abs(sa - 1) > 0.005 || Math.abs(ga - 1) > 0.005) {
    filters.push(`eq=brightness=${br.toFixed(3)}:contrast=${ct.toFixed(3)}:saturation=${sa.toFixed(3)}:gamma=${ga.toFixed(3)}`);
  }

  // Warmth / temperature
  const warmth = Number(c.warmth || 0);
  if (Math.abs(warmth) > 0.01) {
    filters.push(`colorbalance=rm=${warmth.toFixed(2)}:gm=${(warmth * 0.15).toFixed(2)}:bm=${(-warmth).toFixed(2)}`);
  }

  // Vignette
  const vig = Number(c.vignette || 0);
  if (vig > 0.02) {
    const angle = Math.max(0.15, Math.min(1.4, vig * 1.1));
    filters.push(`vignette=angle=${angle.toFixed(2)}`);
  }

  // Sharpen
  const sh = Number(c.sharpen || 0);
  if (sh > 0.02) {
    filters.push(`unsharp=5:5:${(sh * 1.6).toFixed(2)}:5:5:0.0`);
  }

  // Blur effect (useful for hiding sensitive info in tutorials)
  const blurAmt = Number(clip.blur || 0);
  if (blurAmt > 0.5) {
    const r = Math.min(30, Math.max(1, Math.round(blurAmt)));
    filters.push(`boxblur=${r}:2`);
  }

  // Ken Burns slow cinematic zoom (safe integer math)
  if (clip.kenBurns === 'in') {
    filters.push(`zoompan=z='min(zoom+0.0012,1.18)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${w}x${h}:fps=30`);
  } else if (clip.kenBurns === 'out') {
    filters.push(`zoompan=z='if(eq(on,1),1.18,max(1.0,zoom-0.0012))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${w}x${h}:fps=30`);
  }

  filters.push('setsar=1', 'format=yuv420p');
  return filters;
}

function runCommand(bin, args, onLine) {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { windowsHide: true });
    let stderr = '';
    proc.stderr.on('data', (chunk) => {
      const s = chunk.toString();
      stderr += s;
      if (onLine) onLine(s);
    });
    proc.on('error', (err) => reject(err));
    proc.on('close', (code) => {
      if (code === 0) resolve({ code, stderr });
      else reject(new Error(`FFmpeg exited with code ${code}: ${stderr.slice(-1200)}`));
    });
  });
}

async function probeMedia(filePath) {
  const ffprobe = resolveBinary('ffprobe');
  return new Promise((resolve, reject) => {
    const args = ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath];
    const proc = spawn(ffprobe, args, { windowsHide: true });
    let out = '';
    let err = '';
    proc.stdout.on('data', (d) => (out += d.toString()));
    proc.stderr.on('data', (d) => (err += d.toString()));
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code !== 0) return reject(new Error(err || `ffprobe failed (${code})`));
      try {
        const data = JSON.parse(out);
        const v = (data.streams || []).find((s) => s.codec_type === 'video');
        const a = (data.streams || []).find((s) => s.codec_type === 'audio');
        resolve({
          path: filePath,
          name: path.basename(filePath),
          duration: Number(data.format?.duration || v?.duration || a?.duration || 0),
          hasVideo: !!v,
          hasAudio: !!a,
          width: v ? Number(v.width || 0) : 0,
          height: v ? Number(v.height || 0) : 0,
          fps: v && v.r_frame_rate ? evalFps(v.r_frame_rate) : 30,
          sampleRate: a ? Number(a.sample_rate || 48000) : 48000,
          channels: a ? Number(a.channels || 2) : 2,
          size: Number(data.format?.size || 0)
        });
      } catch (e) {
        reject(e);
      }
    });
  });
}

function evalFps(rate) {
  const parts = String(rate).split('/');
  if (parts.length === 2 && Number(parts[1]) > 0) {
    return Math.round((Number(parts[0]) / Number(parts[1])) * 100) / 100;
  }
  return Number(rate) || 30;
}

function testEncoderWorks(ffmpeg, encId) {
  return new Promise((resolve) => {
    const p = spawn(ffmpeg, [
      '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'color=c=black:s=256x256:d=0.1:r=30',
      '-frames:v', '1', '-c:v', encId, '-f', 'null', '-'
    ], { windowsHide: true });
    const timer = setTimeout(() => { try { p.kill(); } catch (_) {} resolve(false); }, 4000);
    p.on('close', (code) => { clearTimeout(timer); resolve(code === 0); });
    p.on('error', () => { clearTimeout(timer); resolve(false); });
  });
}

async function detectHardwareEncoders() {
  const ffmpeg = resolveBinary('ffmpeg');
  const candidates = [
    { id: 'h264_nvenc', label: 'NVIDIA NVENC (GPU)' },
    { id: 'h264_amf', label: 'AMD AMF (GPU)' },
    { id: 'h264_qsv', label: 'Intel QuickSync (GPU)' }
  ];
  const available = [{ id: 'libx264', label: 'CPU (x264 — جودة مضمونة ويعمل على كل الأجهزة)' }];
  for (const c of candidates) {
    try {
      if (await testEncoderWorks(ffmpeg, c.id)) {
        available.push(c);
      }
    } catch (_) {}
  }
  return available;
}

async function detectSilences(filePath, thresholdDb = -35, minDurationSec = 0.5) {
  const ffmpeg = resolveBinary('ffmpeg');
  const args = [
    '-hide_banner', '-i', filePath,
    '-af', `silencedetect=noise=${Number(thresholdDb)}dB:d=${Number(minDurationSec)}`,
    '-f', 'null', '-'
  ];
  const { stderr } = await runCommand(ffmpeg, args);
  const silences = [];
  let start = null;
  for (const line of stderr.split(/\r?\n/)) {
    const mStart = line.match(/silence_start:\s*([0-9.]+)/);
    const mEnd = line.match(/silence_end:\s*([0-9.]+)/);
    if (mStart) start = parseFloat(mStart[1]);
    if (mEnd && start !== null) {
      const end = parseFloat(mEnd[1]);
      silences.push({ start, end, duration: Math.max(0, end - start) });
      start = null;
    }
  }
  return silences;
}

/**
 * Standalone Audio Studio export (WAV 24-bit, MP3 320k, FLAC, AAC)
 */
async function exportAudioOnly({ inputPath, outputPath, audioSettings, format = 'wav', startTime = 0, duration = 0, onProgress }) {
  const ffmpeg = resolveBinary('ffmpeg');
  const args = ['-y', '-hide_banner'];
  if (startTime > 0) args.push('-ss', String(startTime));
  if (duration > 0) args.push('-t', String(duration));
  args.push('-i', inputPath);

  const info = await probeMedia(inputPath);
  const totalDur = duration > 0 ? duration : info.duration;

  const chain = buildAudioChain(audioSettings, '0:a', 'aout', 1, totalDur, 1.0);
  if (chain.extraInputs.length > 0) args.push(...chain.extraInputs);

  args.push('-filter_complex', chain.filters.join(';'));
  args.push('-map', '[aout]');

  const ext = String(format).toLowerCase();
  if (ext === 'wav') {
    args.push('-c:a', 'pcm_s24le', '-ar', '48000');
  } else if (ext === 'flac') {
    args.push('-c:a', 'flac', '-ar', '48000');
  } else if (ext === 'aac' || ext === 'm4a') {
    args.push('-c:a', 'aac', '-b:a', '256k', '-ar', '48000');
  } else {
    args.push('-c:a', 'libmp3lame', '-b:a', '320k', '-ar', '48000');
  }
  args.push(outputPath);

  await runCommand(ffmpeg, args, (chunk) => {
    if (!onProgress || !totalDur) return;
    const m = chunk.match(/time=(\d+):(\d+):(\d+\.\d+)/);
    if (m) {
      const sec = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
      onProgress(Math.min(99, Math.round((sec / totalDur) * 100)));
    }
  });
  if (onProgress) onProgress(100);
  return { outputPath, duration: totalDur };
}

/**
 * Full timeline export: video clips + transitions (xfade) + audio tracks +
 * pure convolution reverb + color grading + subtitles burn-in + GPU encode
 */
async function exportProject({ project, outputPath, settings = {}, onProgress }) {
  const ffmpeg = resolveBinary('ffmpeg');
  const width = Number(settings.width || project.width || 1920);
  const height = Number(settings.height || project.height || 1080);
  const fps = Number(settings.fps || project.fps || 30);
  const encoder = settings.encoder || 'libx264';
  const crf = Number(settings.crf || 20);
  const audioBitrate = settings.audioBitrate || '256k';

  const videoClips = (project.clips || [])
    .filter((c) => c.trackType === 'video' && fs.existsSync(c.path))
    .sort((a, b) => (a.start || 0) - (b.start || 0));

  const audioClips = (project.clips || [])
    .filter((c) => c.trackType === 'audio' && fs.existsSync(c.path) && !c.muted)
    .sort((a, b) => (a.start || 0) - (b.start || 0));

  if (videoClips.length === 0 && audioClips.length === 0) {
    throw new Error('المشروع فارغ — أضف فيديو أو صوت أولاً.');
  }

  // If audio-only clips exist and no video clips, route to audio mix export
  if (videoClips.length === 0) {
    const first = audioClips[0];
    const ext = path.extname(outputPath).replace('.', '') || 'wav';
    return exportAudioOnly({
      inputPath: first.path,
      outputPath,
      audioSettings: first.audio || project.masterAudio || DEFAULT_AUDIO,
      format: ext,
      startTime: first.trimStart || 0,
      duration: first.duration || 0,
      onProgress
    });
  }

  const args = ['-y', '-hide_banner'];
  const graph = [];
  let nextIdx = 0;
  const clipInputIdx = [];

  for (const clip of videoClips) {
    if (clip.trimStart > 0) args.push('-ss', String(clip.trimStart));
    if (clip.duration > 0) args.push('-t', String(clip.duration));
    args.push('-i', clip.path);
    clipInputIdx.push(nextIdx++);
  }

  const audioInputIdx = [];
  for (const ac of audioClips) {
    if (ac.trimStart > 0) args.push('-ss', String(ac.trimStart));
    if (ac.duration > 0) args.push('-t', String(ac.duration));
    args.push('-i', ac.path);
    audioInputIdx.push(nextIdx++);
  }

  // Per-clip video filter chains
  const vLabels = [];
  const vDurations = [];
  const aClipLabels = [];
  const extraInputs = [];
  const countExtraInputs = () => extraInputs.filter((x) => x === '-i').length;

  for (let i = 0; i < videoClips.length; i++) {
    const clip = videoClips[i];
    const idx = clipInputIdx[i];
    const speed = Number(clip.speed || 1.0);
    const dur = Math.max(0.1, (clip.duration || 5) / speed);
    vDurations.push(dur);

    const vFilters = buildVideoFilters(clip, width, height, speed);
    const vl = `v${i}`;
    graph.push(`[${idx}:v]${vFilters.join(',')},fps=${fps}[${vl}]`);
    vLabels.push(vl);

    // Clip's embedded audio (if present and not muted)
    if (clip.hasAudio && !clip.muted) {
      const clipAudio = clip.audio || {};
      const clipIsUntouchedDry = (!clipAudio.presetId || clipAudio.presetId === 'dry') && !clipAudio.reverbEnabled && !(clipAudio.denoiseStrength > 0) && !clipAudio.delayEnabled;
      const masterHasEffects = project.masterAudio && ((project.masterAudio.presetId && project.masterAudio.presetId !== 'dry') || project.masterAudio.reverbEnabled || project.masterAudio.denoiseStrength > 0 || project.masterAudio.delayEnabled);
      const mergedAudio = (clipIsUntouchedDry && masterHasEffects)
        ? { ...DEFAULT_AUDIO, ...project.masterAudio }
        : { ...DEFAULT_AUDIO, ...(project.masterAudio || {}), ...clipAudio };
      const chain = buildAudioChain(mergedAudio, `${idx}:a`, `va${i}`, nextIdx + countExtraInputs(), dur, speed, { skipLoudnorm: true });
      graph.push(...chain.filters);
      extraInputs.push(...chain.extraInputs);
      aClipLabels.push(`va${i}`);
    }
  }

  // Combine video clips with optional xfade transitions
  let finalV = vLabels[0];
  let totalEstDur = vDurations[0];

  for (let i = 1; i < vLabels.length; i++) {
    const prevClip = videoClips[i - 1];
    const tr = prevClip.transition || 'none';
    const trDur = Math.min(Number(prevClip.transitionDuration || 0.6), Math.min(vDurations[i - 1], vDurations[i]) * 0.45);
    const outV = `vjoin${i}`;

    if (tr !== 'none' && trDur >= 0.15) {
      const offset = Math.max(0.05, totalEstDur - trDur);
      graph.push(`[${finalV}][${vLabels[i]}]xfade=transition=${tr}:duration=${trDur.toFixed(2)}:offset=${offset.toFixed(2)}[${outV}]`);
      totalEstDur = offset + vDurations[i];
    } else {
      graph.push(`[${finalV}][${vLabels[i]}]concat=n=2:v=1:a=0[${outV}]`);
      totalEstDur += vDurations[i];
    }
    finalV = outV;
  }

  // Composite Image / Logo / Sticker overlays on top of video
  const overlays = (project.overlays || []).filter((o) => o && o.path && fs.existsSync(o.path));
  for (let i = 0; i < overlays.length; i++) {
    const ov = overlays[i];
    const st = Math.max(0, Number(ov.start ?? 0));
    const en = st + Math.max(0.2, Number(ov.duration ?? 4));
    const ovMaxDur = Math.max(1, Math.min(totalEstDur, en) + 0.5);
    const ovInputIdx = nextIdx + countExtraInputs();
    extraInputs.push('-loop', '1', '-t', ovMaxDur.toFixed(2), '-i', ov.path);
    const scalePct = Math.max(0.05, Math.min(1.5, Number(ov.scale ?? 0.22)));
    const ow = Math.max(16, Math.round(width * scalePct));
    const px = Math.max(0, Math.min(1, Number(ov.x ?? 0.5)));
    const py = Math.max(0, Math.min(1, Number(ov.y ?? 0.5)));
    const opacity = Math.max(0.1, Math.min(1.0, Number(ov.opacity ?? 1.0)));
    const ovScaled = `ov_s${i}`;
    const ovOut = `v_ov${i}`;
    const alphaFilt = opacity < 0.99 ? `,format=rgba,colorchannelmixer=aa=${opacity.toFixed(2)}` : '';
    graph.push(`[${ovInputIdx}:v]scale=${ow}:-1${alphaFilt}[${ovScaled}]`);
    graph.push(`[${finalV}][${ovScaled}]overlay=x=(W-w)*${px.toFixed(3)}:y=(H-h)*${py.toFixed(3)}:eof_action=pass:shortest=0:enable='between(t,${st.toFixed(2)},${en.toFixed(2)})'[${ovOut}]`);
    finalV = ovOut;
  }

  // Burn in SRT/ASS subtitle file if supplied
  if (settings.subtitlePath && fs.existsSync(settings.subtitlePath)) {
    const subOut = 'vsub';
    const escSub = escapeFilterPath(settings.subtitlePath);
    if (settings.subtitlePath.toLowerCase().endsWith('.ass')) {
      graph.push(`[${finalV}]ass='${escSub}'[${subOut}]`);
    } else {
      graph.push(`[${finalV}]subtitles='${escSub}':force_style='FontName=Arial,FontSize=20,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,Outline=2,Alignment=2'[${subOut}]`);
    }
    finalV = subOut;
  }

  // Extra audio tracks
  for (let i = 0; i < audioClips.length; i++) {
    const ac = audioClips[i];
    const idx = audioInputIdx[i];
    const speed = Number(ac.speed || 1.0);
    const dur = Math.max(0.1, (ac.duration || 5) / speed);
    const mergedAudio = { ...DEFAULT_AUDIO, ...(ac.audio || {}) };
    const chain = buildAudioChain(mergedAudio, `${idx}:a`, `ea${i}`, nextIdx + countExtraInputs(), dur, speed, { skipLoudnorm: true });
    graph.push(...chain.filters);
    extraInputs.push(...chain.extraInputs);

    const delayMs = Math.max(0, Math.round((ac.start || 0) * 1000));
    if (delayMs > 0) {
      graph.push(`[ea${i}]adelay=${delayMs}|${delayMs}[ead${i}]`);
      aClipLabels.push(`ead${i}`);
    } else {
      aClipLabels.push(`ea${i}`);
    }
  }

  if (extraInputs.length > 0) args.push(...extraInputs);

  // Mix all audio sources & apply final master loudness + limiter
  let finalA = null;
  if (aClipLabels.length === 1) {
    finalA = 'amaster';
    const targetLufs = Number(project.masterAudio?.loudnormTarget ?? -14);
    const masterFilters = [];
    if (targetLufs < 0) masterFilters.push(`loudnorm=I=${targetLufs}:TP=-1.5:LRA=11`);
    masterFilters.push('alimiter=limit=0.95:attack=5:release=60:level=disabled');
    graph.push(`[${aClipLabels[0]}]${masterFilters.join(',')}[${finalA}]`);
  } else if (aClipLabels.length > 1) {
    finalA = 'amaster';
    const targetLufs = Number(project.masterAudio?.loudnormTarget ?? -14);
    const post = targetLufs < 0 ? `loudnorm=I=${targetLufs}:TP=-1.5:LRA=11,alimiter=limit=0.95:level=disabled` : 'alimiter=limit=0.95:level=disabled';
    graph.push(`${aClipLabels.map((l) => `[${l}]`).join('')}amix=inputs=${aClipLabels.length}:duration=longest:dropout_transition=0:normalize=0,${post}[${finalA}]`);
  }

  args.push('-filter_complex', graph.join(';'));
  args.push('-map', `[${finalV}]`);
  if (finalA) args.push('-map', `[${finalA}]`);

  // Encoder args
  if (encoder === 'h264_nvenc') {
    args.push('-c:v', 'h264_nvenc', '-preset', 'p5', '-cq', String(crf), '-pix_fmt', 'yuv420p');
  } else if (encoder === 'h264_amf') {
    args.push('-c:v', 'h264_amf', '-quality', 'quality', '-rc', 'cqp', '-qp_i', String(crf), '-qp_p', String(crf));
  } else if (encoder === 'h264_qsv') {
    args.push('-c:v', 'h264_qsv', '-global_quality', String(crf), '-pix_fmt', 'nv12');
  } else {
    args.push('-c:v', 'libx264', '-preset', settings.preset || 'fast', '-crf', String(crf), '-pix_fmt', 'yuv420p');
  }

  if (finalA) {
    args.push('-c:a', 'aac', '-b:a', audioBitrate, '-ar', '48000');
    args.push('-shortest');
  }
  args.push('-movflags', '+faststart', outputPath);

  await runCommand(ffmpeg, args, (chunk) => {
    if (!onProgress || !totalEstDur) return;
    const m = chunk.match(/time=(\d+):(\d+):(\d+\.\d+)/);
    if (m) {
      const sec = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
      onProgress(Math.min(99, Math.round((sec / totalEstDur) * 100)));
    }
  });

  if (onProgress) onProgress(100);
  return { outputPath, duration: totalEstDur, encoder };
}


const { resolveWhisperBin } = require('./ffmpeg-paths');

async function generateAutoCaptions({ inputPath, modelPath, language = 'ar', outputDir }) {
  const whisperBin = resolveWhisperBin();
  if (!whisperBin) {
    throw new Error('أداة whisper-cli غير مدمجة في هذه النسخة — يمكنك استيراد أو تعديل ملف SRT يدوياً.');
  }
  if (!modelPath || !fs.existsSync(modelPath)) {
    throw new Error('ملف موديل Whisper (مثل ggml-base.bin) غير موجود — نزّله أولاً من داخل النافذة.');
  }
  const ffmpeg = resolveBinary('ffmpeg');
  const tmpDir = outputDir || path.dirname(inputPath);
  const wavPath = path.join(tmpDir, `_procut_whisper_${Date.now()}.wav`);
  const outBase = path.join(tmpDir, `_procut_subs_${Date.now()}`);
  try {
    await runCommand(ffmpeg, ['-y', '-hide_banner', '-i', inputPath, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', wavPath]);
    await runCommand(whisperBin, ['-m', modelPath, '-f', wavPath, '-l', language || 'ar', '-osrt', '-of', outBase]);
    const srtPath = `${outBase}.srt`;
    if (!fs.existsSync(srtPath)) throw new Error('لم يُنشأ ملف الترجمة SRT.');
    const content = fs.readFileSync(srtPath, 'utf8');
    return { srtPath, content };
  } finally {
    try { if (fs.existsSync(wavPath)) fs.unlinkSync(wavPath); } catch (_) {}
  }
}

module.exports = {
  buildAudioChain,
  buildVideoFilters,
  probeMedia,
  detectHardwareEncoders,
  detectSilences,
  exportAudioOnly,
  exportProject,
  generateAutoCaptions
};
