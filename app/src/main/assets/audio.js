// Procedural offline Web Audio API synthesizer for weapons, aircraft, footsteps, hits, and UI

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.85;
    this.muted = false;
    this.planeGain = null;
    this.planeOsc = null;
    this.planeNoise = null;
    this.lastStepAt = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolume(vol, muted) {
    this.volume = Math.max(0, Math.min(1, vol));
    this.muted = !!muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  _noiseBuffer(durationSec) {
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * durationSec);
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  playShot(weaponId = "ar_valkyrie") {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;

    let dur = 0.14, freqStart = 180, freqEnd = 42, filtFreq = 1800, gainPeak = 0.55;
    if (weaponId === "smg_pulse") {
      dur = 0.08; freqStart = 240; freqEnd = 75; filtFreq = 2600; gainPeak = 0.36;
    } else if (weaponId === "dmr_solaris") {
      dur = 0.28; freqStart = 145; freqEnd = 28; filtFreq = 1400; gainPeak = 0.72;
    } else if (weaponId === "sg_titan") {
      dur = 0.32; freqStart = 110; freqEnd = 22; filtFreq = 950; gainPeak = 0.85;
    }

    // Punchy low-end body
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur * 0.75);
    oGain.gain.setValueAtTime(gainPeak * 0.65, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(oGain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur);

    // Filtered crack noise
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer(dur);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filtFreq, t);
    filter.Q.value = 0.8;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(gainPeak, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(filter).connect(nGain).connect(this.master);
    noise.start(t);
    noise.stop(t + dur);
  }

  playReload() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const clicks = [0, 0.42, 0.92, 1.12];
    clicks.forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(idx % 2 === 0 ? 520 : 880, t + offset);
      osc.frequency.exponentialRampToValueAtTime(220, t + offset + 0.05);
      g.gain.setValueAtTime(0.14, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.06);
      osc.connect(g).connect(this.master);
      osc.start(t + offset);
      osc.stop(t + offset + 0.065);
    });
  }

  playHit(isElim = false) {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isElim ? "sawtooth" : "sine";
    osc.frequency.setValueAtTime(isElim ? 960 : 1480, t);
    osc.frequency.exponentialRampToValueAtTime(isElim ? 320 : 720, t + (isElim ? 0.18 : 0.055));
    g.gain.setValueAtTime(isElim ? 0.35 : 0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (isElim ? 0.22 : 0.06));
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + (isElim ? 0.24 : 0.07));
  }

  playPickup() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t + i * 0.05);
      g.gain.setValueAtTime(0.18, t + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.18);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.05);
      osc.stop(t + i * 0.05 + 0.2);
    });
  }

  playStep() {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - this.lastStepAt < 340) return;
    this.lastStepAt = now;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer(0.045);
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 320 + Math.random() * 140;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 0.05);
  }

  playJumpPlane() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer(0.9);
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(240, t);
    f.frequency.exponentialRampToValueAtTime(1100, t + 0.65);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 0.92);
  }

  setPlaneAmbience(active) {
    if (!active) {
      if (this.planeGain && this.ctx) {
        this.planeGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.25);
      }
      return;
    }
    this.unlock();
    if (!this.ctx) return;
    if (!this.planeGain) {
      this.planeGain = this.ctx.createGain();
      this.planeGain.gain.value = 0;
      this.planeGain.connect(this.master);

      this.planeOsc = this.ctx.createOscillator();
      this.planeOsc.type = "sawtooth";
      this.planeOsc.frequency.value = 58;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 180;
      this.planeOsc.connect(lp).connect(this.planeGain);
      this.planeOsc.start();
    }
    this.planeGain.gain.setTargetAtTime(0.16, this.ctx.currentTime, 0.35);
  }

  playUiClick() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(760, t);
    osc.frequency.exponentialRampToValueAtTime(1020, t + 0.04);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.06);
  }
}

export const soundEngine = new SoundEngine();
