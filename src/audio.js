// Procedural WebAudio: ambient city, drone music, SFX. No external files.
export class GameAudio {
  constructor() {
    this.ctx = null; this.master = null; this.musicGain = null; this.sfxGain = null;
    this.vol = { master: 0.8, music: 0.5, sfx: 0.85 };
    this.started = false; this.musicTimer = null; this.step = 0;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.vol.master; this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = this.vol.music * 0.5; this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = this.vol.sfx; this.sfxGain.connect(this.master);
    this.started = true;
    this.startAmbient();
    this.startMusic();
  }
  setVolumes(v) {
    Object.assign(this.vol, v || {});
    if (!this.ctx) return;
    this.master.gain.value = this.vol.master;
    this.musicGain.gain.value = this.vol.music * 0.5;
    this.sfxGain.gain.value = this.vol.sfx;
  }
  startAmbient() {
    // soft city noise loop
    const ctx = this.ctx, dur = 4, buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const d = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2 + w * 0.012; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = ctx.createGain(); g.gain.value = 0.10;
    src.connect(f); f.connect(g); g.connect(this.master); src.start();
  }
  startMusic() {
    // tanpura-like drone + sparse plucked pentatonic (Yaman-ish scale), tabla-ish tick
    const ctx = this.ctx;
    const drone = ctx.createOscillator(); drone.type = 'sawtooth'; drone.frequency.value = 73.42; // D2
    const df = ctx.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 220;
    const dg = ctx.createGain(); dg.gain.value = 0.045;
    drone.connect(df); df.connect(dg); dg.connect(this.musicGain); drone.start();
    const drone2 = ctx.createOscillator(); drone2.type = 'sine'; drone2.frequency.value = 146.83;
    const dg2 = ctx.createGain(); dg2.gain.value = 0.05;
    drone2.connect(dg2); dg2.connect(this.musicGain); drone2.start();
    const scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99]; // D major pentatonic-ish
    const playStep = () => {
      if (!this.ctx) return;
      this.step++;
      // tabla tick every 2 steps
      if (this.step % 2 === 0) this.tock(this.step % 8 === 4 ? 900 : 500, 0.015);
      if (Math.random() < 0.55) {
        const n = scale[Math.floor(Math.random() * scale.length)];
        this.pluck(n, 0.05 + Math.random() * 0.04);
        if (Math.random() < 0.25) setTimeout(() => this.pluck(n * 1.5, 0.03), 160);
      }
    };
    this.musicTimer = setInterval(playStep, 430);
  }
  pluck(freq, gain) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2.01;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(gain * 0.35, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g); g.connect(this.musicGain); o2.connect(g2); g2.connect(this.musicGain);
    o.start(t); o.stop(t + 1.2); o2.start(t); o2.stop(t + 0.6);
  }
  tock(freq, gain) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + 0.09);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(g); g.connect(this.musicGain); o.start(t); o.stop(t + 0.12);
  }
  noiseBurst(dur = 0.12, gain = 0.3, freq = 800, type = 'bandpass') {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(this.sfxGain); src.start(t);
  }
  tone(freq, dur = 0.15, gain = 0.2, type = 'sine', slideTo = null, when = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfxGain); o.start(t); o.stop(t + dur + 0.05);
  }
  punch() { this.noiseBurst(0.1, 0.5, 300, 'lowpass'); this.tone(110, 0.1, 0.25, 'sine', 55); }
  webShoot() { this.tone(1400, 0.09, 0.12, 'square', 700); this.noiseBurst(0.06, 0.12, 3000, 'highpass'); }
  webAttach() { this.noiseBurst(0.08, 0.25, 1800, 'bandpass'); this.tone(900, 0.08, 0.1, 'triangle', 500); }
  jump() { this.tone(300, 0.14, 0.08, 'sine', 520); }
  hurt() { this.tone(180, 0.18, 0.3, 'sawtooth', 90); this.noiseBurst(0.12, 0.25, 500); }
  droneDown() { this.noiseBurst(0.5, 0.5, 900); this.tone(400, 0.45, 0.25, 'sawtooth', 60); }
  explosion() { this.noiseBurst(0.8, 0.7, 200, 'lowpass'); this.tone(70, 0.7, 0.5, 'sine', 35); }
  emp() { this.tone(1200, 0.5, 0.25, 'square', 120); this.noiseBurst(0.4, 0.3, 2000, 'highpass'); }
  success() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.35, 0.16, 'triangle', null, i * 0.11)); }
  fail() { [392, 330, 262].forEach((f, i) => this.tone(f, 0.4, 0.16, 'triangle', null, i * 0.16)); }
  pickup() { this.tone(880, 0.12, 0.18, 'sine', 1320); }
  swingWhoosh() { this.noiseBurst(0.18, 0.08, 1200, 'bandpass'); }
}
export const gameAudio = new GameAudio();
