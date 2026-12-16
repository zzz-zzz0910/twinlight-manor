// Twinlight Manor — synthesised sound, no audio assets.
//
// Everything is WebAudio oscillators and filtered noise: a soft
// pentatonic chime when a lie is found (climbing with the combo),
// a low thud for a wrong click, a small arpeggio when a night is
// cleared, and a gentle rain bed underneath it all. The context is
// created lazily on the first user gesture, as browsers require.

const CHIME_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export class ManorAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.rainGain = null;
    this.muted = false;
    this.rainOn = false;
  }

  // Call from a click/keypress handler. Safe to call repeatedly.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
  }

  tone(freq, { type = 'sine', gain = 0.16, attack = 0.008, decay = 0.55, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + decay + 0.05);
  }

  // A found lie: bell-like fundamental + quiet octave, pitch
  // climbing the scale as the combo streak grows.
  chime(combo = 1) {
    const step = Math.min(CHIME_SCALE.length - 1, Math.max(0, combo - 1));
    const freq = CHIME_SCALE[step];
    this.tone(freq, { gain: 0.18, decay: 0.7 });
    this.tone(freq * 2, { gain: 0.05, decay: 0.4 });
    this.tone(freq * 3, { gain: 0.018, decay: 0.22 });
  }

  // A wrong click: low, soft, unmistakably a "no".
  thud() {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t0);
    osc.frequency.exponentialRampToValueAtTime(58, t0 + 0.22);
    env.gain.setValueAtTime(0.22, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.32);
  }

  // Night cleared: a small rising arpeggio.
  clearJingle() {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.tone(freq, { gain: 0.15, decay: 0.8, delay: i * 0.11 });
    });
  }

  // Time up: two falling notes, no drama.
  failJingle() {
    this.tone(392.0, { type: 'triangle', gain: 0.14, decay: 0.5 });
    this.tone(311.13, { type: 'triangle', gain: 0.14, decay: 0.8, delay: 0.22 });
  }

  // Victory: the clear arpeggio, finished with a high bell.
  winJingle() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
      this.tone(freq, { gain: 0.15, decay: 1.0, delay: i * 0.13 });
    });
    this.tone(2093.0, { gain: 0.05, decay: 1.2, delay: 0.66 });
  }

  // Hint: a single questioning note.
  hintTone() {
    this.tone(987.77, { gain: 0.1, decay: 0.45 });
    this.tone(739.99, { gain: 0.07, decay: 0.5, delay: 0.09 });
  }

  // Rain bed: looped filtered noise, kept very quiet. Started once
  // the game begins; the mute button governs it with everything else.
  startRain() {
    if (!this.ctx || this.rainOn) return;
    this.rainOn = true;
    const seconds = 2.5;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * seconds, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      // One-pole lowpass baked into the buffer: brownish, soft.
      last = last * 0.72 + white * 0.28;
      data[i] = last * 0.9;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    this.rainGain.gain.setTargetAtTime(0.055, this.ctx.currentTime, 1.2);
    source.connect(filter).connect(this.rainGain).connect(this.master);
    source.start();
  }
}
