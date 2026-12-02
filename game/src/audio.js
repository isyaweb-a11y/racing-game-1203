// Synthesised sound: engine, tyre squeal, countdown beeps and a finish
// jingle. No audio files; everything is oscillators and filtered noise,
// started on the first click or key press as browsers require.

export class RaceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass.
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 700;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.oscA = ctx.createOscillator();
    this.oscA.type = "sawtooth";
    this.oscB = ctx.createOscillator();
    this.oscB.type = "square";
    this.oscA.connect(this.engineFilter);
    this.oscB.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.oscA.start();
    this.oscB.start();

    // Tyre squeal: looped noise through a bandpass.
    const len = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noise = ctx.createBufferSource();
    this.noise.buffer = buffer;
    this.noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1150;
    band.Q.value = 6;
    this.skidGain = ctx.createGain();
    this.skidGain.gain.value = 0;
    this.noise.connect(band);
    band.connect(this.skidGain);
    this.skidGain.connect(this.master);
    this.noise.start();
  }

  // Called every frame while racing: revs follow speed and throttle.
  updateEngine(speedRatio, throttle, drift, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rev = 55 + speedRatio * 210 + throttle * 26;
    this.oscA.frequency.setTargetAtTime(rev, t, 0.05);
    this.oscB.frequency.setTargetAtTime(rev * 1.494, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(420 + speedRatio * 1900, t, 0.08);
    this.engineGain.gain.setTargetAtTime(
      this.muted || !racing ? 0 : 0.05 + throttle * 0.045, t, 0.09);
    this.skidGain.gain.setTargetAtTime(
      this.muted || !racing ? 0 : drift * 0.11, t, 0.05);
  }

  beep(freq, seconds, gain = 0.16) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(g);
    g.connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  countdownBeep(final) {
    this.beep(final ? 880 : 440, final ? 0.55 : 0.22);
  }

  thud(force) {
    if (!this.ctx || this.muted) return;
    this.beep(72, 0.18, Math.min(0.3, 0.08 + force / 900));
  }

  finishJingle(won) {
    const notes = won ? [523, 659, 784, 1047] : [392, 494, 587, 784];
    notes.forEach((n, i) => {
      setTimeout(() => this.beep(n, 0.42, 0.14), i * 150);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
