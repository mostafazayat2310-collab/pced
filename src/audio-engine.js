/**
 * Real-time Web Audio DSP Engine for ProCut Studio
 * Shared by both Live Recording Studio and Preview Monitor.
 * Uses the EXACT same bundled studio stereo Impulse Response (.wav) files
 * that FFmpeg uses via `afir` during final export.
 */
class ProCutAudioEngine {
  constructor() {
    this.ctx = null;
    this.irCache = new Map();
    this.nodes = null;
    this.sourceNode = null;
    this.monitorGain = null;
    this.destStream = null;
    this.analyser = null;
    this.currentIrKey = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx({ sampleRate: 48000, latencyHint: 'interactive' });
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  async loadIR(irId, customPath = '') {
    const key = customPath || irId || 'mosque_grand_dome';
    if (this.irCache.has(key)) return this.irCache.get(key);
    const ctx = this.ensureContext();
    try {
      const raw = await window.procutAPI.readIrBuffer(irId, customPath);
      if (!raw) return null;
      const decoded = await ctx.decodeAudioData(raw.slice(0));
      this.irCache.set(key, decoded);
      return decoded;
    } catch (e) {
      console.warn('Could not load IR:', key, e);
      return null;
    }
  }

  buildGraph(settings) {
    const ctx = this.ensureContext();
    if (this.nodes) return this.nodes;

    const input = ctx.createGain();
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 20;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 20000;

    // 5-band EQ
    const eq80 = ctx.createBiquadFilter(); eq80.type = 'lowshelf'; eq80.frequency.value = 80;
    const eq250 = ctx.createBiquadFilter(); eq250.type = 'peaking'; eq250.frequency.value = 250; eq250.Q.value = 1.1;
    const eq1000 = ctx.createBiquadFilter(); eq1000.type = 'peaking'; eq1000.frequency.value = 1000; eq1000.Q.value = 1.2;
    const eq3500 = ctx.createBiquadFilter(); eq3500.type = 'peaking'; eq3500.frequency.value = 3500; eq3500.Q.value = 1.1;
    const eq10000 = ctx.createBiquadFilter(); eq10000.type = 'highshelf'; eq10000.frequency.value = 10000;

    // Gentle de-esser notch around 6.8kHz
    const deEss = ctx.createBiquadFilter();
    deEss.type = 'peaking';
    deEss.frequency.value = 6800;
    deEss.Q.value = 2.4;
    deEss.gain.value = 0;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.ratio.value = 3;
    comp.attack.value = 0.012;
    comp.release.value = 0.18;

    const preVol = ctx.createGain();
    preVol.gain.value = 1.0;

    // Reverb send (Pre-delay + real ConvolverNode)
    const dryGain = ctx.createGain();
    dryGain.gain.value = 1.0;

    const preDelay = ctx.createDelay(0.25);
    preDelay.delayTime.value = 0.032;

    const convolver = ctx.createConvolver();
    convolver.normalize = true;

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.0;

    // Stereo Delay send
    const delayNode = ctx.createDelay(1.0);
    delayNode.delayTime.value = 0.32;
    const delayFb = ctx.createGain();
    delayFb.gain.value = 0.25;
    const delayWet = ctx.createGain();
    delayWet.gain.value = 0.0;

    const sumBus = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1.2;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.06;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;

    const output = ctx.createGain();
    output.gain.value = 1.0;

    // Connect serial processing
    input.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(eq80);
    eq80.connect(eq250);
    eq250.connect(eq1000);
    eq1000.connect(eq3500);
    eq3500.connect(eq10000);
    eq10000.connect(deEss);
    deEss.connect(comp);
    comp.connect(preVol);

    // Parallel Dry + Convolution Reverb + Delay
    preVol.connect(dryGain);
    dryGain.connect(sumBus);

    preVol.connect(preDelay);
    preDelay.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(sumBus);

    preVol.connect(delayNode);
    delayNode.connect(delayFb);
    delayFb.connect(delayNode);
    delayNode.connect(delayWet);
    delayWet.connect(sumBus);

    sumBus.connect(limiter);
    limiter.connect(analyser);
    analyser.connect(output);

    this.analyser = analyser;
    this.nodes = {
      input, highpass, lowpass, eq80, eq250, eq1000, eq3500, eq10000,
      deEss, comp, preVol, dryGain, preDelay, convolver, wetGain,
      delayNode, delayFb, delayWet, sumBus, limiter, output
    };

    if (settings) this.applySettings(settings);
    return this.nodes;
  }

  async applySettings(a) {
    if (!a) return;
    const n = this.buildGraph();
    const now = this.ctx.currentTime;

    n.highpass.frequency.setTargetAtTime(a.highPassHz > 15 ? a.highPassHz : 20, now, 0.02);
    n.lowpass.frequency.setTargetAtTime(a.lowPassHz < 19500 ? a.lowPassHz : 20000, now, 0.02);

    n.eq80.gain.setTargetAtTime(Number(a.eq80 || 0), now, 0.02);
    n.eq250.gain.setTargetAtTime(Number(a.eq250 || 0), now, 0.02);
    n.eq1000.gain.setTargetAtTime(Number(a.eq1000 || 0), now, 0.02);
    n.eq3500.gain.setTargetAtTime(Number(a.eq3500 || 0), now, 0.02);
    n.eq10000.gain.setTargetAtTime(Number(a.eq10000 || 0), now, 0.02);

    n.deEss.gain.setTargetAtTime(-(Number(a.deEssAmount || 0) / 100) * 6.5, now, 0.02);

    if (a.compEnabled) {
      n.comp.threshold.setTargetAtTime(Number(a.compThresholdDb ?? -18), now, 0.02);
      n.comp.ratio.setTargetAtTime(Number(a.compRatio ?? 3), now, 0.02);
    } else {
      n.comp.threshold.setTargetAtTime(0, now, 0.02);
      n.comp.ratio.setTargetAtTime(1, now, 0.02);
    }

    const vol = Math.max(0, Math.min(3, Number(a.volume ?? 1)));
    n.preVol.gain.setTargetAtTime(vol, now, 0.02);

    if (a.reverbEnabled && a.reverbMix > 0) {
      const key = a.customIrPath || a.irId || 'mosque_grand_dome';
      if (this.currentIrKey !== key) {
        const buf = await this.loadIR(a.irId, a.customIrPath);
        if (buf) {
          n.convolver.buffer = buf;
          this.currentIrKey = key;
        }
      }
      const wet = Math.min(0.95, Math.max(0, Number(a.reverbMix) / 100));
      const dry = Math.max(0.35, 1.0 - wet * 0.55);
      n.preDelay.delayTime.setTargetAtTime(Math.max(0, Math.min(0.2, (a.reverbPreDelayMs || 0) / 1000)), now, 0.02);
      n.wetGain.gain.setTargetAtTime(wet, now, 0.04);
      n.dryGain.gain.setTargetAtTime(dry, now, 0.04);
    } else {
      n.wetGain.gain.setTargetAtTime(0, now, 0.04);
      n.dryGain.gain.setTargetAtTime(1.0, now, 0.04);
    }

    if (a.delayEnabled && a.delayMix > 0) {
      n.delayNode.delayTime.setTargetAtTime(Math.max(0.05, Math.min(0.9, (a.delayMs || 320) / 1000)), now, 0.02);
      n.delayFb.gain.setTargetAtTime(Math.min(0.72, (a.delayFeedback || 25) / 100), now, 0.02);
      n.delayWet.gain.setTargetAtTime(Math.min(0.55, (a.delayMix || 12) / 100), now, 0.03);
    } else {
      n.delayWet.gain.setTargetAtTime(0, now, 0.03);
    }
  }

  connectMediaElement(el, settings) {
    const ctx = this.ensureContext();
    const n = this.buildGraph(settings);
    if (!this.sourceNode) {
      this.sourceNode = ctx.createMediaElementSource(el);
      this.sourceNode.connect(n.input);
      n.output.connect(ctx.destination);
    }
    return n;
  }

  async connectMicStream(stream, settings, monitorToSpeakers = false) {
    const ctx = this.ensureContext();
    const n = this.buildGraph(settings);
    const micSrc = ctx.createMediaStreamSource(stream);
    micSrc.connect(n.input);

    const dest = ctx.createMediaStreamDestination();
    n.output.connect(dest);

    const monGain = ctx.createGain();
    monGain.gain.value = monitorToSpeakers ? 0.85 : 0.0;
    n.output.connect(monGain);
    monGain.connect(ctx.destination);

    this.monitorGain = monGain;
    this.destStream = dest.stream;
    return {
      processedStream: dest.stream,
      setMonitor: (on) => {
        if (this.monitorGain) {
          this.monitorGain.gain.setTargetAtTime(on ? 0.85 : 0.0, ctx.currentTime, 0.02);
        }
      },
      disconnect: () => {
        try { micSrc.disconnect(); } catch (_) {}
        try { monGain.disconnect(); } catch (_) {}
      }
    };
  }

  getLevel() {
    if (!this.analyser) return 0;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / data.length) * 2.4);
  }
}

window.ProCutAudioEngine = ProCutAudioEngine;
