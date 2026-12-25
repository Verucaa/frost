/**
 * Fully synthesized ambient bed + UI blips. No audio files are shipped:
 * wind is filtered noise, the drone is a few detuned sines, and every
 * interaction sound is a short envelope-shaped oscillator. The context
 * is only created after a user gesture (the SOUND button).
 */
export class AmbientAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = false;
    this.built = false;
    this.lastBlip = -1;
    this._suspendTimer = 0;
  }

  async toggle() {
    if (this.enabled) {
      this.disable();
      return false;
    }
    return this.enable();
  }

  async enable() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
      } catch {
        return false;
      }
    }
    if (!this.built) this.build();

    try {
      await this.ctx.resume();
    } catch {
      return false;
    }

    clearTimeout(this._suspendTimer);
    const now = this.ctx.currentTime;
    const g = this.master.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(0.0001, g.value), now);
    g.exponentialRampToValueAtTime(0.55, now + 0.9);
    this.enabled = true;
    return true;
  }

  disable() {
    if (!this.ctx) return;
    this.enabled = false;
    const now = this.ctx.currentTime;
    const g = this.master.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(0.0001, g.value), now);
    g.exponentialRampToValueAtTime(0.0001, now + 0.45);
    clearTimeout(this._suspendTimer);
    this._suspendTimer = setTimeout(() => {
      if (!this.enabled) this.ctx?.suspend().catch(() => {});
    }, 650);
  }

  build() {
    const ctx = this.ctx;
    this.built = true;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    this.master = master;

    // ---- Wind: two band-passed layers of brown-ish noise ----
    const len = Math.floor(ctx.sampleRate * 2.5);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 480;
    windFilter.Q.value = 0.7;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.055;

    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.07;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 0.03;
    windLfo.connect(windLfoGain).connect(windGain.gain);

    const windFreqLfo = ctx.createOscillator();
    windFreqLfo.frequency.value = 0.045;
    const windFreqGain = ctx.createGain();
    windFreqGain.gain.value = 150;
    windFreqLfo.connect(windFreqGain).connect(windFilter.frequency);

    noise.connect(windFilter).connect(windGain).connect(master);

    const air = ctx.createBufferSource();
    air.buffer = buffer;
    air.loop = true;
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.value = 1500;
    airFilter.Q.value = 0.5;
    const airGain = ctx.createGain();
    airGain.gain.value = 0.015;
    air.connect(airFilter).connect(airGain).connect(master);

    // ---- Low drone ----
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 520;
    padFilter.Q.value = 0.4;

    const padGain = ctx.createGain();
    padGain.gain.value = 0.8;
    padFilter.connect(padGain).connect(master);

    const osc = (freq, type, gainValue, detune = 0) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = gainValue;
      o.connect(g).connect(padFilter);
      o.start();
    };
    osc(55, 'sine', 0.045);
    osc(82.41, 'sine', 0.03, 4);
    osc(110, 'sine', 0.03, -3);
    osc(164.81, 'triangle', 0.01, 7);
    osc(329.63, 'sine', 0.004, -6);

    const padLfo = ctx.createOscillator();
    padLfo.frequency.value = 0.05;
    const padLfoGain = ctx.createGain();
    padLfoGain.gain.value = 140;
    padLfo.connect(padLfoGain).connect(padFilter.frequency);

    const padAmpLfo = ctx.createOscillator();
    padAmpLfo.frequency.value = 0.08;
    const padAmpGain = ctx.createGain();
    padAmpGain.gain.value = 0.025;
    padAmpLfo.connect(padAmpGain).connect(padGain.gain);

    noise.start();
    air.start();
    windLfo.start();
    windFreqLfo.start();
    padLfo.start();
    padAmpLfo.start();
  }

  blip(freq = 880, dur = 0.16, vol = 0.05, type = 'sine') {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBlip < 0.045) return;
    this.lastBlip = now;

    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    o.frequency.exponentialRampToValueAtTime(freq * 1.015, now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    o.connect(g).connect(this.master);
    o.start(now);
    o.stop(now + dur + 0.03);
  }
}
