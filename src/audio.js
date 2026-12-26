// All sound is synthesised, so there are no audio files to ship or license.
const BEAT = 60 / 92 / 2;
/** Notes count steps of the scale; null is a rest. */
const THEMES = {
  space: { scale: [0, 2, 4, 6, 7, 9, 11], root: 130.81, drums: 'D...T...', bass: [0, 4, 1, 4], phrases: [[4, null, 7, null, 6, null, 4, 2], [0, null, 2, 4, null, 7, null, null], [8, null, 7, null, 4, null, 6, null], [2, null, 4, null, 1, null, 0, null], [4, 6, 7, null, 9, null, 7, null]] },
};

export class Sound {
  constructor(muted) { this.muted = muted; this.theme = THEMES.space; }
  setTheme(name) { this.theme = THEMES[name] ?? THEMES.space; this.phrase = null; this.step = 0; }
  /** Browsers only allow audio after a touch, so this runs on the first tap. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.hidden) this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const c = (this.ctx = new C());
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = 0.5; this.music.connect(this.master);
    const echo = c.createDelay(1), fb = c.createGain(), wet = c.createGain();
    echo.delayTime.value = BEAT * 1.5; fb.gain.value = 0.32; wet.gain.value = 0.3;
    this.music.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(this.master);
    const buf = c.createBuffer(1, c.sampleRate * 0.2, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    this.step = 0; this.next = c.currentTime + 0.1;
    this.timer = setInterval(() => this.#schedule(), 60);
  }
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }
  setHidden(h) {
    this.hidden = h;
    if (this.ctx) h ? this.ctx.suspend() : this.ctx.resume();
  }
  #freq(degree, octave = 0) {
    const o = Math.floor(degree / this.theme.scale.length), n = ((degree % this.theme.scale.length) + this.theme.scale.length) % this.theme.scale.length;
    return this.theme.root * 2 ** ((this.theme.scale[n] + 12 * (o + octave)) / 12);
  }
  #pluck(f, t, vol, dur, to, type = 'triangle') {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter();
    o.type = type; o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.04);
    l.type = 'lowpass'; l.frequency.setValueAtTime(f * 7, t); l.frequency.exponentialRampToValueAtTime(f * 1.6, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(l); l.connect(g); g.connect(to); o.start(t); o.stop(t + dur + 0.02);
  }
  #drum(kind, t) {
    const c = this.ctx, g = c.createGain();
    g.connect(this.music);
    if (kind === 'D') {
      const o = c.createOscillator();
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.12);
      g.gain.setValueAtTime(0.42, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      o.connect(g); o.start(t); o.stop(t + 0.26);
    } else {
      const n = c.createBufferSource(), f = c.createBiquadFilter();
      n.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 1.4;
      g.gain.setValueAtTime(0.13, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      n.connect(f); f.connect(g); n.start(t); n.stop(t + 0.1);
    }
  }
  #schedule() {
    if (this.ctx.state !== 'running') return;
    if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + 0.05;
    while (this.next < this.ctx.currentTime + 0.25) {
      const i = this.step % 8, bar = Math.floor(this.step / 8);
      if (i === 0 && (bar % 2 === 0 || !this.phrase)) this.phrase = this.theme.phrases[Math.floor(Math.random() * this.theme.phrases.length)];
      const n = this.phrase[i];
      if (n !== null && bar % 8 !== 7) this.#pluck(this.#freq(n, 1), this.next, 0.26, 0.7, this.music);
      if (i === 0) this.#pluck(this.#freq(this.theme.bass[bar % 4], -1), this.next, 0.34, 1.6, this.music);
      if (bar > 1 && this.theme.drums[i] !== '.') this.#drum(this.theme.drums[i], this.next);
      this.next += BEAT; this.step++;
    }
  }
  star(streak, gold) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, d = 7 + (streak % 8);
    this.#pluck(this.#freq(d, 1), t, 0.22, 0.3, this.master, 'sine');
    if (gold) [2, 4, 7].forEach((k, i) => this.#pluck(this.#freq(7 + k, 1), t + 0.07 * (i + 1), 0.2, 0.4, this.master, 'sine'));
  }
  shimmer() {
    if (!this.ctx) return;
    [4, 7].forEach((d, i) => this.#pluck(this.#freq(d, 2), this.ctx.currentTime + i * 0.11, 0.09, 0.7, this.master, 'sine'));
  }
  chime() {
    if (!this.ctx) return;
    [0, 2, 4, 7].forEach((d, i) => this.#pluck(this.#freq(d, 1), this.ctx.currentTime + i * 0.09, 0.2, 0.9, this.master));
  }
  fanfare() {
    if (!this.ctx) return;
    [0, 2, 4, 7, 4, 7, 9, 11, 14].forEach((d, i) => this.#pluck(this.#freq(d, 1), this.ctx.currentTime + i * 0.12, 0.24, 0.9, this.master));
  }
  pop() { if (this.ctx) [9, 7, 11].forEach((d, i) => this.#pluck(this.#freq(d, 1), this.ctx.currentTime + i * 0.05, 0.16, 0.2, this.master, 'sine')); }
  bump() { if (this.ctx) this.#pluck(110, this.ctx.currentTime, 0.4, 0.35, this.master, 'sine'); }
  tap() { if (this.ctx) this.#pluck(520, this.ctx.currentTime, 0.12, 0.12, this.master, 'sine'); }
}
