/* Every sound is synthesised at runtime. No files, no network. */
(function (VW) {
  'use strict';

  const Audio = {
    ctx: null,
    master: null,
    engineGain: null,
    engineFilter: null,
    engineTarget: 0,
    muted: false,
    ready: false,
    lastBeep: 0,
  };

  function safe(fn) {
    try { fn(); } catch (err) { /* audio must never stop the game */ }
  }

  function unlock() {
    if (Audio.ready) {
      if (Audio.ctx && Audio.ctx.state === 'suspended') Audio.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    safe(function () {
      Audio.ctx = new Ctx();
      Audio.master = Audio.ctx.createGain();
      Audio.master.gain.value = Audio.muted ? 0 : 0.42;
      Audio.master.connect(Audio.ctx.destination);

      const hum = Audio.ctx.createOscillator();
      const sub = Audio.ctx.createOscillator();
      const filter = Audio.ctx.createBiquadFilter();
      const gain = Audio.ctx.createGain();
      hum.type = 'sawtooth';
      hum.frequency.value = 62;
      sub.type = 'sine';
      sub.frequency.value = 31;
      filter.type = 'lowpass';
      filter.frequency.value = 450;
      filter.Q.value = 3.5;
      gain.gain.value = 0;
      hum.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(Audio.master);
      hum.start();
      sub.start();
      Audio.engineGain = gain;
      Audio.engineFilter = filter;
      Audio.ready = true;
    });
  }

  function tone(opts) {
    if (!Audio.ready || Audio.muted) return;
    safe(function () {
      const now = Audio.ctx.currentTime;
      const dur = opts.duration || 0.15;
      const osc = Audio.ctx.createOscillator();
      const gain = Audio.ctx.createGain();
      const filter = Audio.ctx.createBiquadFilter();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(opts.freq || 440, now);
      if (opts.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), now + dur);
      filter.type = 'lowpass';
      filter.frequency.value = opts.filter || 5000;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain || 0.08), now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(Audio.master);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    });
  }

  let noiseBuffer = null;
  function noise(duration, gainValue, cutoff, when) {
    if (!Audio.ready || Audio.muted) return;
    safe(function () {
      const now = when || Audio.ctx.currentTime;
      if (!noiseBuffer) {
        noiseBuffer = Audio.ctx.createBuffer(1, Audio.ctx.sampleRate * 2, Audio.ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      }
      const src = Audio.ctx.createBufferSource();
      const filter = Audio.ctx.createBiquadFilter();
      const gain = Audio.ctx.createGain();
      src.buffer = noiseBuffer;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(cutoff || 1200, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, (cutoff || 1200) * 0.35), now + duration);
      filter.Q.value = 0.7;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainValue || 0.08, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(Audio.master);
      src.start(now);
      src.stop(now + duration + 0.02);
    });
  }

  Audio.init = unlock;

  Audio.setEngine = function (amount) {
    Audio.engineTarget = VW.clamp(amount, 0, 1);
    if (!Audio.ready) return;
    const now = Audio.ctx.currentTime;
    safe(function () {
      Audio.engineGain.gain.setTargetAtTime(Audio.engineTarget * 0.12, now, 0.08);
      Audio.engineFilter.frequency.setTargetAtTime(260 + Audio.engineTarget * 820, now, 0.1);
    });
  };

  Audio.toggle = function () {
    unlock();
    Audio.muted = !Audio.muted;
    if (Audio.master) Audio.master.gain.setTargetAtTime(Audio.muted ? 0 : 0.42, Audio.ctx.currentTime, 0.03);
    return Audio.muted;
  };

  Audio.scan = function () {
    tone({ freq: 560, to: 1420, duration: 0.65, gain: 0.055, type: 'sine' });
    tone({ freq: 840, to: 1880, duration: 0.45, gain: 0.028, type: 'triangle' });
  };

  Audio.salvage = function () {
    noise(0.18, 0.055, 2400);
    tone({ freq: 160, to: 90, duration: 0.18, gain: 0.025, type: 'square', filter: 700 });
  };

  Audio.harvest = function () {
    noise(0.55, 0.12, 1400);
    tone({ freq: 88, to: 44, duration: 0.5, gain: 0.055, type: 'sawtooth', filter: 420 });
  };

  Audio.core = function () {
    [330, 495, 660, 990].forEach(function (freq, i) {
      window.setTimeout(function () { tone({ freq: freq, duration: 0.9, gain: 0.05, type: 'triangle' }); }, i * 90);
    });
  };

  Audio.dock = function () {
    tone({ freq: 110, to: 72, duration: 0.35, gain: 0.08, type: 'sine' });
    window.setTimeout(function () { tone({ freq: 520, duration: 0.18, gain: 0.045, type: 'triangle' }); }, 220);
    window.setTimeout(function () { tone({ freq: 780, duration: 0.45, gain: 0.04, type: 'sine' }); }, 360);
  };

  Audio.undock = function () {
    tone({ freq: 240, to: 520, duration: 0.42, gain: 0.04, type: 'triangle' });
    noise(0.25, 0.035, 800);
  };

  Audio.buy = function () {
    tone({ freq: 760, duration: 0.08, gain: 0.04, type: 'square', filter: 2800 });
    window.setTimeout(function () { tone({ freq: 1040, duration: 0.13, gain: 0.035, type: 'square', filter: 3000 }); }, 75);
  };

  Audio.error = function () {
    tone({ freq: 150, to: 108, duration: 0.17, gain: 0.055, type: 'square', filter: 900 });
  };

  Audio.hull = function () {
    noise(0.35, 0.1, 420);
    tone({ freq: 76, to: 40, duration: 0.32, gain: 0.055, type: 'sawtooth', filter: 300 });
  };

  Audio.warn = function () {
    const now = Date.now();
    if (now - Audio.lastBeep < 1500) return;
    Audio.lastBeep = now;
    tone({ freq: 880, to: 660, duration: 0.22, gain: 0.035, type: 'square', filter: 1800 });
  };

  Audio.tow = function () {
    tone({ freq: 440, to: 140, duration: 1.8, gain: 0.05, type: 'sawtooth', filter: 1000 });
  };

  Audio.win = function () {
    [262, 330, 392, 523, 660, 784].forEach(function (freq, i) {
      window.setTimeout(function () { tone({ freq: freq, duration: 1.8, gain: 0.045, type: 'triangle' }); }, i * 120);
    });
  };

  Audio.lose = function () {
    [220, 196, 165, 110].forEach(function (freq, i) {
      window.setTimeout(function () { tone({ freq: freq, duration: 1.1, gain: 0.05, type: 'sine' }); }, i * 230);
    });
  };

  VW.Audio = Audio;
})(window.VW);
