/**
 * Lightweight Web Audio synthesizer for underwater chimes, distillation swells, and pulses.
 */
export class SoundSynth {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  unlock() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  playTone(freq, duration = 0.22, type = 'sine', volume = 0.08, slideTo = null) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  collect(slotIndex) {
    const notes = [392, 493.88, 587.33];
    this.playTone(notes[slotIndex % notes.length], 0.24, 'sine', 0.08, notes[slotIndex % notes.length] * 1.06);
  }

  distill() {
    this.playTone(523.25, 0.38, 'triangle', 0.09, 659.25);
    setTimeout(() => this.playTone(659.25, 0.42, 'sine', 0.08, 783.99), 70);
    setTimeout(() => this.playTone(1046.5, 0.55, 'sine', 0.07), 140);
  }

  pulse() {
    this.playTone(280, 0.45, 'sine', 0.1, 72);
    this.playTone(560, 0.25, 'triangle', 0.04, 180);
  }

  hit() {
    this.playTone(140, 0.28, 'sawtooth', 0.06, 58);
  }
}
