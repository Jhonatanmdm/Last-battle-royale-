// Procedural offline Web Audio API synthesizer for full Battle Royale sound design

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.85;
    this.muted = false;
    this.planeGain = null;
    this.planeOsc = null;
    this.windGain = null;
    this.windFilter = null;
    this.lastStepAt = 0;
    this.lastZonePingAt = 0;
    this.noiseCache = new Map();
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
    const key = Math.round(durationSec * 100);
    if (this.noiseCache.has(key)) return this.noiseCache.get(key);
    const sampleRate = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sampleRate * durationSec));
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseCache.set(key, buf);
    return buf;
  }

  playShot(weaponId = "ar_valkyrie", distAtten = 1.0) {
    if (distAtten <= 0.04) return;
    if (distAtten > 0.8) this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;

    let dur = 0.14, freqStart = 185, freqEnd = 42, filtFreq = 1900, gainPeak = 0.52;
    if (weaponId === "smg_pulse") {
      dur = 0.08; freqStart = 250; freqEnd = 78; filtFreq = 2750; gainPeak = 0.34;
    } else if (weaponId === "dmr_solaris") {
      dur = 0.29; freqStart = 150; freqEnd = 28; filtFreq = 1480; gainPeak = 0.68;
    } else if (weaponId === "sg_titan") {
      dur = 0.34; freqStart = 112; freqEnd = 22; filtFreq = 980; gainPeak = 0.8;
    }

    const vol = gainPeak * distAtten;
    const farScale = Math.max(0.28, distAtten);

    // Punchy low-end body
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur * 0.72);
    oGain.gain.setValueAtTime(vol * 0.65, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(oGain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.01);

    // Filtered crack noise (muffled slightly at long distance)
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer(dur);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filtFreq * (0.55 + farScale * 0.55), t);
    filter.Q.value = 0.75;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(vol, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(filter).connect(nGain).connect(this.master);
    noise.start(t);
    noise.stop(t + dur + 0.01);

    // Subtle crisp brass casing ping for local player shots
    if (distAtten > 0.85) {
      const ping = this.ctx.createOscillator();
      const pGain = this.ctx.createGain();
      ping.type = "sine";
      ping.frequency.setValueAtTime(3400 + Math.random() * 500, t + 0.06);
      ping.frequency.exponentialRampToValueAtTime(2400, t + 0.14);
      pGain.gain.setValueAtTime(0.032, t + 0.06);
      pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      ping.connect(pGain).connect(this.master);
      ping.start(t + 0.06);
      ping.stop(t + 0.15);
    }
  }

  playReload(weaponId = "ar_valkyrie") {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const scale = weaponId === "smg_pulse" ? 0.85 : weaponId === "sg_titan" ? 1.2 : 1.0;
    const clicks = [0, 0.34 * scale, 0.82 * scale, 1.05 * scale];
    clicks.forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? "square" : "triangle";
      osc.frequency.setValueAtTime(idx === 3 ? 1120 : (idx % 2 === 0 ? 480 : 760), t + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 3 ? 640 : 210, t + offset + 0.055);
      g.gain.setValueAtTime(idx === 3 ? 0.18 : 0.13, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.07);
      osc.connect(g).connect(this.master);
      osc.start(t + offset);
      osc.stop(t + offset + 0.075);
    });
  }

  playWeaponSwitch() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(680, t + 0.06);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.085);
  }

  playHit(isElim = false, isHeadshot = false) {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    if (isHeadshot) {
      // Crisp signature Free Fire-style headshot chime
      [1960, 2637].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t + i * 0.025);
        g.gain.setValueAtTime(0.28, t + i * 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.025 + 0.19);
        osc.connect(g).connect(this.master);
        osc.start(t + i * 0.025);
        osc.stop(t + i * 0.025 + 0.2);
      });
    } else {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1480, t);
      osc.frequency.exponentialRampToValueAtTime(760, t + 0.055);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.065);
    }

    if (isElim) {
      // Punchy elimination confirmation chord
      [220, 440, 554.37].forEach((freq, idx) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = idx === 0 ? "sawtooth" : "triangle";
        o.frequency.setValueAtTime(freq, t + 0.02);
        o.frequency.exponentialRampToValueAtTime(freq * 1.06, t + 0.28);
        g.gain.setValueAtTime(idx === 0 ? 0.16 : 0.14, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        o.connect(g).connect(this.master);
        o.start(t + 0.02);
        o.stop(t + 0.36);
      });
    }
  }

  playDamage(shieldHit = false) {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = shieldHit ? "triangle" : "sawtooth";
    osc.frequency.setValueAtTime(shieldHit ? 540 : 165, t);
    osc.frequency.exponentialRampToValueAtTime(shieldHit ? 190 : 52, t + 0.13);
    g.gain.setValueAtTime(shieldHit ? 0.22 : 0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playPickup() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t + i * 0.045);
      g.gain.setValueAtTime(0.18, t + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.045 + 0.18);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.045);
      osc.stop(t + i * 0.045 + 0.2);
    });
  }

  playStep(crouching = false, running = false) {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    const interval = crouching ? 490 : (running ? 265 : 350);
    if (now - this.lastStepAt < interval) return;
    this.lastStepAt = now;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer(0.05);
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = (crouching ? 240 : 380) + Math.random() * 140;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(crouching ? 0.055 : (running ? 0.13 : 0.095), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 0.06);
  }

  playJump() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.12);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playLand(intensity = 0.7) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const clamped = Math.max(0.25, Math.min(1.0, intensity));
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer(0.12);
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 220;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26 * clamped, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 0.14);
  }

  playCrouch() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer(0.09);
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 620;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 0.1);
  }

  playJumpPlane() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer(0.9);
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(220, t);
    f.frequency.exponentialRampToValueAtTime(1250, t + 0.65);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 0.92);
  }

  playZoneWarning() {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - this.lastZonePingAt < 1100) return;
    this.lastZonePingAt = now;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.16);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  setWindAmbience(intensity = 0.0) {
    if (intensity <= 0.01) {
      if (this.windGain && this.ctx) {
        this.windGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.2);
      }
      return;
    }
    this.unlock();
    if (!this.ctx) return;
    if (!this.windGain) {
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = "bandpass";
      this.windFilter.frequency.value = 520;
      this.windFilter.Q.value = 0.6;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer(2.0);
      src.loop = true;
      src.connect(this.windFilter).connect(this.windGain).connect(this.master);
      src.start();
    }
    const clamped = Math.min(1.0, intensity);
    this.windFilter.frequency.setTargetAtTime(340 + clamped * 680, this.ctx.currentTime, 0.15);
    this.windGain.gain.setTargetAtTime(clamped * 0.16, this.ctx.currentTime, 0.2);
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

  playVictory() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t + i * 0.11);
      g.gain.setValueAtTime(0.22, t + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.55);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.11);
      osc.stop(t + i * 0.11 + 0.58);
    });
  }

  playDefeat() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [329.63, 277.18, 220].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, t + i * 0.16);
      g.gain.setValueAtTime(0.14, t + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.16 + 0.4);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.16);
      osc.stop(t + i * 0.16 + 0.42);
    });
  }

  playExplosion() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Deep sub-bass boom
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(118, t);
    osc.frequency.exponentialRampToValueAtTime(24, t + 0.55);
    og.gain.setValueAtTime(0.65, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
    osc.connect(og).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.65);

    // Filtered blast roar + debris crackle
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer(0.95);
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(120, t + 0.85);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.55, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.92);
    n.connect(lp).connect(ng).connect(this.master);
    n.start(t);
    n.stop(t + 0.95);
  }

  playThrow() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Pin click
    const click = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    click.type = "square";
    click.frequency.setValueAtTime(1600, t);
    click.frequency.exponentialRampToValueAtTime(900, t + 0.03);
    cg.gain.setValueAtTime(0.11, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    click.connect(cg).connect(this.master);
    click.start(t);
    click.stop(t + 0.04);

    // Whoosh
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer(0.18);
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(360, t + 0.02);
    f.frequency.exponentialRampToValueAtTime(1500, t + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    n.connect(f).connect(g).connect(this.master);
    n.start(t + 0.02);
    n.stop(t + 0.19);
  }

  playHeal() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t + i * 0.08);
      g.gain.setValueAtTime(0.11, t + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.28);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.08);
      osc.stop(t + i * 0.08 + 0.3);
    });
  }

  playKillStreak(streak = 2) {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const base = streak >= 4 ? 659.25 : streak === 3 ? 587.33 : 523.25;
    [base, base * 1.25, base * 1.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t + i * 0.065);
      g.gain.setValueAtTime(0.18, t + i * 0.065);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.065 + 0.32);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.065);
      osc.stop(t + i * 0.065 + 0.35);
    });
  }

  playAirdropHorn() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(196, t + 0.55);
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 620;
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
    osc.connect(lp).connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.65);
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

  playGlooDeploy() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Heavy icy slam thud
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = "triangle";
    sub.frequency.setValueAtTime(160, t);
    sub.frequency.exponentialRampToValueAtTime(48, t + 0.22);
    subG.gain.setValueAtTime(0.32, t);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    sub.connect(subG).connect(this.master);
    sub.start(t);
    sub.stop(t + 0.26);

    // Crisp crystalline freeze burst
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer(0.28);
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2200, t);
    bp.frequency.exponentialRampToValueAtTime(6400, t + 0.2);
    bp.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.24, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    n.connect(bp).connect(ng).connect(this.master);
    n.start(t);
    n.stop(t + 0.28);

    // Shimmering ice chimes
    [987.77, 1318.5, 1760].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t + i * 0.032);
      g.gain.setValueAtTime(0.11, t + i * 0.032);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.032 + 0.24);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.032);
      osc.stop(t + i * 0.032 + 0.26);
    });
  }

  playGlooBreak() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Glassy ice shatter noise
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer(0.32);
    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(2400, t);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.3, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    n.connect(hp).connect(ng).connect(this.master);
    n.start(t);
    n.stop(t + 0.32);

    [2100, 1680, 1320, 880].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, t + i * 0.024);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, t + i * 0.024 + 0.12);
      g.gain.setValueAtTime(0.06, t + i * 0.024);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.024 + 0.13);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.024);
      osc.stop(t + i * 0.024 + 0.14);
    });
  }
}

export const soundEngine = new SoundEngine();
