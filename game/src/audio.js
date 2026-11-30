// Emberwild — all sound is synthesized with WebAudio. No audio files.
// Short blips and chords for gathering, crafting, eating, getting hurt,
// wolf howls, and a quiet wind bed. Everything is guarded so the game
// keeps running when audio is unavailable (headless screenshots).

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.windNodes = null;
  }

  /** Must be called from a user gesture at least once. Safe to call often. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch (err) {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  tone(freq, duration, type = 'sine', volume = 0.5, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + duration);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.05);
    } catch (err) {
      /* audio is cosmetic; never break the game */
    }
  }

  noiseBurst(duration, volume = 0.3, lowpass = 1200) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = this.ctx.createGain();
      gain.gain.value = volume;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(t0);
    } catch (err) {
      /* cosmetic */
    }
  }

  chop() {
    this.noiseBurst(0.09, 0.5, 900);
    this.tone(140, 0.08, 'triangle', 0.35, 70);
  }

  pick() {
    this.tone(660, 0.09, 'sine', 0.4, 880);
    this.tone(990, 0.12, 'sine', 0.25, 1180, 0.06);
  }

  mine() {
    this.noiseBurst(0.07, 0.45, 2400);
    this.tone(220, 0.07, 'square', 0.18, 160);
  }

  craft() {
    this.tone(392, 0.14, 'triangle', 0.4);
    this.tone(523, 0.14, 'triangle', 0.4, null, 0.1);
    this.tone(659, 0.22, 'triangle', 0.4, null, 0.2);
  }

  eat() {
    this.tone(520, 0.08, 'sine', 0.35, 700);
    this.tone(620, 0.1, 'sine', 0.3, 780, 0.09);
  }

  hurt() {
    this.tone(180, 0.22, 'sawtooth', 0.4, 70);
    this.noiseBurst(0.15, 0.3, 500);
  }

  wolfHit() {
    this.tone(320, 0.12, 'square', 0.3, 140);
    this.noiseBurst(0.1, 0.35, 1600);
  }

  howl() {
    this.tone(420, 1.1, 'sine', 0.16, 640);
    this.tone(630, 0.9, 'sine', 0.1, 520, 0.25);
  }

  dawn() {
    this.tone(523, 0.3, 'sine', 0.3);
    this.tone(659, 0.3, 'sine', 0.3, null, 0.15);
    this.tone(784, 0.5, 'sine', 0.32, null, 0.3);
  }

  win() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.35, null, i * 0.16));
  }

  lose() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.3, null, i * 0.2));
  }

  /** Quiet looping wind, started once audio is unlocked. */
  startWind() {
    if (!this.ctx || this.windNodes || this.muted) return;
    try {
      const len = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.05;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();
      this.windNodes = { src, gain };
    } catch (err) {
      this.windNodes = null;
    }
  }
}
