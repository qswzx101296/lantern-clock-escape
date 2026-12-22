// audio.js — every sound is synthesized with WebAudio; no audio files.
// The context is created lazily on the first user gesture so the page
// never trips autoplay policies, and screenshot staging stays silent.

export class RoomAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.tickTimer = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
    }
  }

  tone(freq, { type = 'sine', dur = 0.15, vol = 0.2, at = 0, slide = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.12, vol = 0.15, at = 0, freq = 1200, q = 0.8 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + at;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 22222;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (seed / 0x40000000 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  click() { this.noise({ dur: 0.05, vol: 0.12, freq: 2400, q: 2 }); }
  hoverTick() { this.tone(1560, { dur: 0.03, vol: 0.015 }); }
  drawer() {
    this.noise({ dur: 0.28, vol: 0.16, freq: 420, q: 0.6 });
    this.tone(96, { type: 'triangle', dur: 0.22, vol: 0.12, slide: -30 });
  }
  paper() { this.noise({ dur: 0.22, vol: 0.1, freq: 3200, q: 0.5 }); }
  keyJingle() {
    [2637, 3136, 2093, 3520].forEach((f, i) =>
      this.tone(f, { type: 'triangle', dur: 0.16, vol: 0.07, at: i * 0.055 }));
  }
  clunk() {
    this.tone(82, { type: 'sine', dur: 0.24, vol: 0.34, slide: -34 });
    this.noise({ dur: 0.09, vol: 0.18, freq: 700, q: 1.2 });
  }
  unlock() {
    this.noise({ dur: 0.06, vol: 0.16, freq: 1800, q: 3 });
    this.tone(1180, { type: 'triangle', dur: 0.1, vol: 0.1, at: 0.07 });
    this.clunkAt(0.16);
  }
  clunkAt(at) {
    this.tone(88, { type: 'sine', dur: 0.22, vol: 0.3, at, slide: -36 });
    this.noise({ dur: 0.08, vol: 0.15, at, freq: 650, q: 1.2 });
  }
  keypadBeep() { this.tone(1245, { type: 'square', dur: 0.07, vol: 0.045 }); }
  error() {
    this.tone(196, { type: 'sawtooth', dur: 0.18, vol: 0.08 });
    this.tone(185, { type: 'sawtooth', dur: 0.22, vol: 0.08, at: 0.16 });
  }
  dialClick() {
    this.noise({ dur: 0.04, vol: 0.14, freq: 1500, q: 4 });
    this.tone(740, { type: 'triangle', dur: 0.05, vol: 0.05 });
  }
  screw() {
    for (let i = 0; i < 4; i++) this.noise({ dur: 0.07, vol: 0.08, at: i * 0.13, freq: 2600, q: 5 });
  }
  chain() {
    for (let i = 0; i < 6; i++) {
      this.tone(1900 + (i % 3) * 420, { type: 'triangle', dur: 0.09, vol: 0.05, at: i * 0.07 });
    }
    this.noise({ dur: 0.4, vol: 0.07, freq: 3400, q: 0.7 });
  }
  creak() {
    this.tone(140, { type: 'sawtooth', dur: 0.9, vol: 0.05, slide: 190 });
    this.tone(213, { type: 'sawtooth', dur: 0.8, vol: 0.03, at: 0.12, slide: 120 });
    this.noise({ dur: 0.8, vol: 0.04, freq: 900, q: 2 });
  }
  chime() {
    [659.25, 783.99, 987.77, 1318.5].forEach((f, i) =>
      this.tone(f, { type: 'sine', dur: 0.85, vol: 0.14, at: i * 0.14 }));
    this.tone(2637, { type: 'sine', dur: 1.1, vol: 0.05, at: 0.56 });
  }
  // Soft clock tick, called from the frame loop roughly once a second.
  maybeTick(nowMs, active) {
    if (!active || !this.ctx || this.muted) return;
    if (nowMs - this.tickTimer < 1000) return;
    this.tickTimer = nowMs;
    this.noise({ dur: 0.03, vol: 0.035, freq: 2000, q: 6 });
  }
}
