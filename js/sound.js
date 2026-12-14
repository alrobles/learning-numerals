/**
 * sound.js
 * Audio procedural vía Web Audio API sin archivos externos.
 * Soporta ruedas de escape (2, 4, 8, 10, 16) y timbres diferenciados para
 * el Balancín de 3 Topes en Trinario Balanceado (-1, 0, +1 y volteo de flechas).
 */

const STORAGE_MUTE_KEY = "learning_numerals_muted";
// Mapeo musical contando enteros: 1=Do4 (261.63), 2=Re4, 3=Mi4, 4=Fa4, 5=Sol4, 6=La4 y 0=Si4 (493.88, con 7 = 10₇)
export const HEP7_NATURAL_HZ = [493.88, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0];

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

  playNaturalNote(digit = 0, octaveShift = 0, durationSec = 0.24, delayMs = 0) {
    try {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const d = ((Number(digit) % 7) + 7) % 7;
      const freq = HEP7_NATURAL_HZ[d] * 2 ** Math.max(-1, Math.min(2, octaveShift));
      const t0 = ctx.currentTime + Math.max(0, delayMs) / 1000;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      const gain2 = ctx.createGain();
      osc1.type = "triangle";
      osc1.frequency.setValueAtTime(freq, t0);
      gain1.gain.setValueAtTime(0.0008, t0);
      gain1.gain.exponentialRampToValueAtTime(0.11, t0 + 0.012);
      gain1.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(freq * 2, t0);
      gain2.gain.setValueAtTime(0.0005, t0);
      gain2.gain.exponentialRampToValueAtTime(0.032, t0 + 0.01);
      gain2.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec * 0.78);
      osc1.connect(gain1);
      osc2.connect(gain2);
      gain1.connect(ctx.destination);
      gain2.connect(ctx.destination);
      osc1.start(t0);
      osc2.start(t0);
      osc1.stop(t0 + durationSec + 0.02);
      osc2.stop(t0 + durationSec + 0.02);
    } catch {
      // Silenciar si WebAudio está restringido
    }
  }

  playHep7IntegerDegree(valBig, delayMs = 0, durationSec = 0.28) {
    const n = Number(valBig ?? 0);
    const d = ((n % 7) + 7) % 7;
    const octShift = Math.max(-1, Math.min(2, Math.floor((n - 1) / 7)));
    this.playNaturalNote(d, octShift, durationSec, delayMs);
    return delayMs + Math.round(durationSec * 1000);
  }

  playHep7TokenString(tokenStr, startDelayMs = 0, noteGapMs = 190, durationSec = 0.25) {
    const clean = String(tokenStr ?? "").replace(/[^0-6]/g, "");
    if (!clean.length) return startDelayMs;
    const n = clean.split("").reduce((acc, ch) => acc * 7 + Number(ch), 0);
    this.playHep7IntegerDegree(n, startDelayMs, durationSec);
    return startDelayMs + noteGapMs;
  }

  playHep7EquationMelody(plan) {
    if (!plan) return;
    const aVal = plan.op === "div" ? plan.dividendBig : plan.aBig;
    const bVal = plan.op === "div" ? plan.divisorBig : plan.bBig;
    const rVal = plan.op === "div" ? plan.quotientBig : plan.resultBig;
    this.playHep7IntegerDegree(aVal, 0, 0.25);
    this.playHep7IntegerDegree(bVal, 310, 0.25);
    this.playHep7IntegerDegree(rVal, 650, 0.42);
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
    const bNum = base === "geo4" ? 4 : base === "hex6" ? 6 : base === "hep7" ? 7 : Number(base) || 10;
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
    const bNum = base === "geo4" ? 4 : base === "hex6" ? 6 : base === "hep7" ? 7 : Number(base) || 10;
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
