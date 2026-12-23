class SfxEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._lastStepMs = 0;
    this._stepFlip = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  tone(freq, dur = 0.09, type = 'triangle', vol = 0.12, slideTo = null) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freq), now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
      }
      gain.gain.setValueAtTime(Math.max(0.001, vol), now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // Ignore Web Audio scheduling errors on restricted devices
    }
  }

  step() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this._lastStepMs < 160) return;
    this._lastStepMs = nowMs;
    this._stepFlip = !this._stepFlip;
    const base = this._stepFlip ? 124 : 108;
    const jitter = (Math.random() - 0.5) * 14;
    this.tone(base + jitter, 0.032, 'sine', 0.022, 62);
  }

  tap() { this.tone(520, 0.045, 'sine', 0.07, 640); }

  cast() {
    this.tone(440, 0.075, 'sine', 0.075, 740);
    setTimeout(() => this.tone(680, 0.09, 'triangle', 0.055, 980), 32);
  }

  hit() { this.tone(180, 0.11, 'sawtooth', 0.11, 75); }

  weak() {
    this.tone(420, 0.08, 'triangle', 0.13, 720);
    setTimeout(() => this.tone(680, 0.12, 'triangle', 0.12, 920), 55);
  }

  reaction() {
    this.tone(260, 0.14, 'sawtooth', 0.14, 620);
    setTimeout(() => this.tone(520, 0.18, 'triangle', 0.14, 1040), 70);
  }

  interrupt() {
    this.tone(175, 0.14, 'sawtooth', 0.11, 68);
    this.tone(880, 0.11, 'triangle', 0.11, 660);
    setTimeout(() => this.tone(1175, 0.13, 'sine', 0.10, 990), 48);
    setTimeout(() => this.tone(1568, 0.18, 'triangle', 0.10, 1320), 96);
  }

  heal() {
    this.tone(480, 0.10, 'sine', 0.085, 640);
    setTimeout(() => this.tone(660, 0.12, 'sine', 0.085, 840), 75);
    setTimeout(() => this.tone(880, 0.14, 'triangle', 0.06, 1040), 145);
  }

  shield() { this.tone(310, 0.13, 'triangle', 0.10, 420); }

  pickup() {
    this.tone(560, 0.07, 'sine', 0.10, 760);
    setTimeout(() => this.tone(860, 0.11, 'sine', 0.09, 1080), 65);
  }

  rankUp() {
    [440, 554, 659, 880].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.16, 'triangle', 0.13, f * 1.03), i * 85);
    });
  }

  victory() {
    [392, 494, 587, 784].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.18, 'triangle', 0.12), i * 95);
    });
  }

  defeat() {
    [320, 260, 195].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.22, 'sawtooth', 0.10, f * 0.85), i * 130);
    });
  }
}

export const sfx = new SfxEngine();
