// Lantern Tide — tiny synthesized soundscape. No audio files: every splash,
// pluck and creak is made with oscillators and filtered noise, so the game
// stays a handful of static files and works with no network at all.

export class CoveAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientOn = false;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startWaves();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  startWaves() {
    // Slow filtered-noise wash: the cove breathing under everything.
    const ctx = this.ctx;
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420;
    const gain = ctx.createGain(); gain.gain.value = 0.10;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain); lfoGain.connect(gain.gain);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(); lfo.start();
    this.ambientOn = true;
  }

  tone(freq, dur, type = "sine", vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noiseBurst(dur, freq, vol = 0.25, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + delay;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass"; filter.frequency.value = freq; filter.Q.value = 0.8;
    const gain = ctx.createGain(); gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t0);
  }

  castWhoosh() { this.noiseBurst(0.35, 900, 0.16); }
  splash(big = false) {
    this.noiseBurst(big ? 0.5 : 0.28, big ? 650 : 1100, big ? 0.4 : 0.22);
    this.tone(big ? 180 : 320, 0.18, "sine", 0.10, 70);
  }
  nibble() { this.tone(740, 0.07, "sine", 0.08, 520); }
  bite() { this.tone(980, 0.12, "triangle", 0.22, 620); this.noiseBurst(0.2, 1400, 0.2); }
  hookSet() { this.tone(520, 0.14, "triangle", 0.2, 880); }
  reelClick() { this.tone(1500 + Math.random() * 500, 0.03, "square", 0.025); }
  creak(tension) { this.tone(90 + tension * 160, 0.16, "sawtooth", 0.03 + tension * 0.05, 70 + tension * 120); }
  snap() { this.noiseBurst(0.12, 2600, 0.3); this.tone(1200, 0.25, "sine", 0.12, 240); }
  escape() { this.splash(true); this.tone(420, 0.4, "sine", 0.12, 160, 0.05); }
  coin() { this.tone(1320, 0.09, "square", 0.07); this.tone(1760, 0.16, "square", 0.07, null, 0.07); }
  buy() { this.coin(); this.tone(880, 0.2, "triangle", 0.14, null, 0.12); }
  catchFanfare(legendary = false) {
    const notes = legendary ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
    notes.forEach((n, i) => this.tone(n, 0.34, "triangle", 0.16, null, i * 0.11));
    this.splash(true);
  }
  gull() { this.tone(1150, 0.22, "sine", 0.035, 760); this.tone(1080, 0.18, "sine", 0.03, 720, 0.26); }
}
