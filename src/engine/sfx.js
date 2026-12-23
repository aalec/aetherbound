class SfxEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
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
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  tap() { this.tone(520, 0.045, 'sine', 0.07, 640); }
  hit() { this.tone(180, 0.11, 'sawtooth', 0.11, 75); }
  weak() {
    this.tone(420, 0.08, 'triangle', 0.13, 720);
    setTimeout(() => this.tone(680, 0.12, 'triangle', 0.12, 920), 55);
  }
  reaction() {
    this.tone(260, 0.14, 'sawtooth', 0.14, 620);
    setTimeout(() => this.tone(520, 0.18, 'triangle', 0.14, 1040), 70);
  }
  heal() {
    this.tone(480, 0.10, 'sine', 0.10, 640);
    setTimeout(() => this.tone(720, 0.14, 'sine', 0.10, 880), 80);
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
