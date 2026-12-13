/**
 * sound.js
 * Audio procedural vía Web Audio API sin archivos externos.
 * Soporta ruedas de escape (2, 4, 8, 10, 16) y timbres diferenciados para
 * el Balancín de 3 Topes en Trinario Balanceado (-1, 0, +1 y volteo de flechas).
 */

const STORAGE_MUTE_KEY = "learning_numerals_muted";

function safeReadMute() {
  if (typeof localStorage === "undefined") return false;
  try {
    return localStorage.getItem(STORAGE_MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

function safeWriteMute(muted) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_MUTE_KEY, muted ? "1" : "0");
  } catch {
    // Silenciar si el perfil restringe almacenamiento local
  }
}

class ProceduralSound {
  constructor() {
    this.ctx = null;
    this.muted = safeReadMute();
  }

  _ensureCtx() {
    if (this.muted || typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    safeWriteMute(this.muted);
    return this.muted;
  }

  tone(freq, durationSec = 0.055, type = "sine", gainPeak = 0.08) {
    try {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.01);
    } catch {
      // Silenciar si el navegador o entorno restringe WebAudio
    }
  }

  playAbacusEvent(kind, digit = 0, base = 10) {
    if (kind === "carry") {
      this.tone(220, 0.095, "triangle", 0.12);
      setTimeout(() => this.tone(165, 0.08, "sine", 0.09), 42);
      return;
    }
    if (kind === "carry-neg") {
      this.tone(295, 0.085, "sine", 0.1);
      setTimeout(() => this.tone(245, 0.08, "triangle", 0.085), 42);
      return;
    }
    if (base === "bal3") {
      const f = digit > 0 ? 587.33 : digit < 0 ? 329.63 : 440.0;
      this.tone(f, 0.055, "triangle", 0.075);
      return;
    }
    const bNum = base === "geo4" ? 4 : base === "hex6" ? 6 : Number(base) || 10;
    const ratio = bNum > 1 ? digit / (bNum - 1) : 0;
    const freq = kind === "step-sub" ? 480 - ratio * 150 : 390 + ratio * 290;
    this.tone(freq, 0.048, "sine", 0.07);
  }

  playKeyOk(digit = 0, base = 10) {
    if (base === "bal3") {
      const f = digit > 0 ? 587.33 : digit < 0 ? 349.23 : 440.0;
      this.tone(f, 0.05, "triangle", 0.075);
      return;
    }
    const bNum = base === "geo4" ? 4 : base === "hex6" ? 6 : Number(base) || 10;
    const ratio = bNum > 1 ? digit / (bNum - 1) : 0;
    this.tone(440 + ratio * 240, 0.05, "triangle", 0.075);
  }

  playFlipSweep() {
    this.tone(392, 0.06, "triangle", 0.08);
    setTimeout(() => this.tone(523.25, 0.075, "triangle", 0.085), 55);
  }

  playSoftAlert() {
    this.tone(175, 0.09, "sawtooth", 0.055);
  }

  playSolvedChord() {
    [523.25, 659.25, 783.99].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.14, "triangle", 0.08), idx * 65);
    });
  }
}

export const sound = new ProceduralSound();
