/**
 * bal3-abacus.js
 * Códecs, pisos de potencias y motor físico del Balancín Simétrico de 3 Topes
 * para Trinario Balanceado (bal3: T = ↓ = -1, 0 = • = 0, 1 = ↑ = +1).
 */

import { tokensToDisplayString } from "./numeral-systems.js";

export function normalizeSignedBigInt(value) {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" && Number.isInteger(value)) return BigInt(value);
  throw new TypeError(`Entero inválido para Trinario Balanceado: ${value}`);
}

export function tritValToToken(v) {
  if (v === -1) return "T";
  if (v === 0) return "0";
  if (v === 1) return "1";
  throw new RangeError(`Trit fuera de {-1, 0, +1}: ${v}`);
}

export function tokenToTritVal(tok) {
  const ch = String(tok);
  if (ch === "T" || ch === "t" || ch === "-" || ch === "−" || ch === "↓") return -1;
  if (ch === "0" || ch === "•" || ch === ".") return 0;
  if (ch === "1" || ch === "+" || ch === "↑") return 1;
  return null;
}

export function tritGlyphLabel(v) {
  if (v === -1) return "↓ (−1)";
  if (v === 1) return "↑ (+1)";
  return "• (0)";
}

/**
 * Convierte cualquier entero con signo (BigInt o number) a su cadena canónica en tokens 'T', '0', '1'.
 */
export function formatBal3(value, minDigits = 1) {
  let n = normalizeSignedBigInt(value);
  if (n === 0n) {
    return "0".repeat(Math.max(1, minDigits));
  }

  let out = "";
  while (n !== 0n) {
    const rem = ((n % 3n) + 3n) % 3n;
    if (rem === 0n) {
      out = "0" + out;
      n = n / 3n;
    } else if (rem === 1n) {
      out = "1" + out;
      n = (n - 1n) / 3n;
    } else {
      out = "T" + out;
      n = (n + 1n) / 3n;
    }
  }
  if (out.length < minDigits) {
    out = "0".repeat(minDigits - out.length) + out;
  }
  return out;
}

/**
 * Parsea una cadena en Trinario Balanceado aceptando tokens ASCII (T, 0, 1) o glifos (↓, •, ↑, -, +).
 */
export function parseBal3(rawStr) {
  const clean = String(rawStr ?? "")
    .trim()
    .replace(/[\s_]/g, "");

  if (!clean.length) {
    throw new Error("Escribe al menos un símbolo trinario (↑, • o ↓ / 1, 0, T).");
  }

  let acc = 0n;
  for (let i = 0; i < clean.length; i++) {
    const v = tokenToTritVal(clean[i]);
    if (v === null) {
      throw new Error(
        `El símbolo «${clean[i]}» no existe en Trinario Balanceado (usa ↑/1, •/0 o ↓/T).`
      );
    }
    acc = acc * 3n + BigInt(v);
  }
  return acc;
}

/**
 * Invierte todas las flechas (↑ <-> ↓, es decir 1 <-> T): equivale exactamente a multiplicar por -1.
 */
export function flipBal3Tokens(tokenStr) {
  return String(tokenStr)
    .split("")
    .map((ch) => {
      if (ch === "1") return "T";
      if (ch === "T") return "1";
      return ch;
    })
    .join("");
}

/**
 * Descompone un entero con signo en pisos de potencias de 3 (1, 3, 9, 27...) con contribuciones firmadas.
 */
export function decomposeBal3Floors(value, minFloors = 1) {
  const n = normalizeSignedBigInt(value);
  const str = formatBal3(n, minFloors);
  const len = str.length;
  const floors = [];

  for (let idx = 0; idx < len; idx++) {
    const power = len - 1 - idx;
    const weight = 3n ** BigInt(power);
    const tok = str[idx];
    const digit = tokenToTritVal(tok);
    const contribution = BigInt(digit) * weight;
    floors.push({
      power,
      weight,
      weightDec: weight.toString(10),
      digit,
      digitChar: tok,
      glyph: tokensToDisplayString(tok, "bal3"),
      contribution,
      contributionDec: contribution >= 0n ? `+${contribution.toString(10)}` : contribution.toString(10),
    });
  }
  return floors;
}

/**
 * Escalera de divisiones balanceadas entre 3 con restos en {-1, 0, +1}.
 */
export function balancedDivisionLadder(value) {
  let cur = normalizeSignedBigInt(value);
  const steps = [];

  if (cur === 0n) {
    steps.push({ dividend: 0n, divisor: 3, quotient: 0n, remainder: 0, remainderChar: "0", glyph: "•" });
    return { steps, resultStr: "0", displayStr: "•" };
  }

  while (cur !== 0n) {
    const remMod = ((cur % 3n) + 3n) % 3n;
    let r = 0;
    let q = 0n;
    if (remMod === 0n) {
      r = 0;
      q = cur / 3n;
    } else if (remMod === 1n) {
      r = 1;
      q = (cur - 1n) / 3n;
    } else {
      r = -1;
      q = (cur + 1n) / 3n;
    }
    const tok = tritValToToken(r);
    steps.push({
      dividend: cur,
      divisor: 3,
      quotient: q,
      remainder: r,
      remainderChar: tok,
      glyph: tokensToDisplayString(tok, "bal3"),
    });
    cur = q;
  }

  const resultStr = steps
    .map((s) => s.remainderChar)
    .reverse()
    .join("");
  return {
    steps,
    resultStr,
    displayStr: tokensToDisplayString(resultStr, "bal3"),
  };
}

/* ==========================================================================
   MOTOR FÍSICO: BALANCÍN SIMÉTRICO DE 3 TOPES (↓ = -1, • = 0, ↑ = +1)
   ========================================================================== */

export class BalancedSeesawEngine {
  constructor(wheelCount = 6) {
    this.base = "bal3";
    this.radix = 3;
    this.wheelCount = wheelCount;
    this.reset();
  }

  reset() {
    this.Q = new Array(this.wheelCount).fill(0);
    this.M = new Array(this.wheelCount).fill(0);
    this.A = new Array(this.wheelCount).fill(0);
    this.CF = 0; // +1 o -1 si cae acarreo más allá del último piso
    this.ZF = 1;
    this.DE = 0;
    this.shiftK = 0;
  }

  setRegisterFromBigInt(regName, value) {
    const arr = this[regName];
    arr.fill(0);
    let n = normalizeSignedBigInt(value);
    for (let i = 0; i < this.wheelCount && n !== 0n; i++) {
      const rem = ((n % 3n) + 3n) % 3n;
      if (rem === 0n) {
        arr[i] = 0;
        n = n / 3n;
      } else if (rem === 1n) {
        arr[i] = 1;
        n = (n - 1n) / 3n;
      } else {
        arr[i] = -1;
        n = (n + 1n) / 3n;
      }
    }
    this._updateSensors();
    return n !== 0n;
  }

  getRegisterBigInt(regName) {
    const arr = this[regName];
    let acc = 0n;
    for (let i = this.wheelCount - 1; i >= 0; i--) {
      acc = acc * 3n + BigInt(arr[i]);
    }
    return acc;
  }

  flipRegister(regName = "M") {
    this[regName] = this[regName].map((t) => (t === 0 ? 0 : -t));
    this._updateSensors();
  }

  _updateSensors() {
    this.ZF = this.Q.every((d) => d === 0) ? 1 : 0;
  }

  dropSignedMarble(regName = "A", startLevel = 0, delta = 1) {
    const arr = this[regName];
    const events = [];
    let level = startLevel;
    let curDelta = delta >= 0 ? 1 : -1;

    while (level < this.wheelCount) {
      const before = arr[level];
      const sum = before + curDelta;
      if (sum >= -1 && sum <= 1) {
        arr[level] = sum;
        events.push({
          type: curDelta > 0 ? "absorb" : "absorb-sub",
          reg: regName,
          level,
          from: before,
          to: sum,
          carrySign: curDelta,
        });
        this._updateSensors();
        return { overflow: false, events };
      }

      const nextDigit = sum === 2 ? -1 : 1;
      const carrySign = sum === 2 ? 1 : -1;
      arr[level] = nextDigit;
      events.push({
        type: carrySign > 0 ? "carry-drop" : "borrow-drop",
        reg: regName,
        level,
        from: before,
        to: nextDigit,
        nextLevel: level + 1,
        carrySign,
      });
      curDelta = carrySign;
      level += 1;
    }

    if (regName === "A") this.CF = curDelta;
    this._updateSensors();
    events.push({ type: "sensor-cf", reg: regName, cf: this.CF });
    return { overflow: true, events };
  }

  dropSingleAddMarble(regName = "A", startLevel = 0) {
    return this.dropSignedMarble(regName, startLevel, 1);
  }

  dropSingleSubMarble(regName = "A", startLevel = 0) {
    return this.dropSignedMarble(regName, startLevel, -1);
  }

  injectColumnImpulse(mode, level, amount, regName = "A") {
    const count = Math.abs(amount);
    if (count === 0) return [];
    const baseSign = amount >= 0 ? 1 : -1;
    const finalSign = mode === "sub" ? -baseSign : baseSign;
    const events = [];
    for (let k = 0; k < count; k++) {
      events.push(...this.dropSignedMarble(regName, level, finalSign).events);
    }
    return events;
  }

  applyShiftedM(mode = "add", shiftK = 0, multiplierSign = 1) {
    this.shiftK = shiftK;
    if (multiplierSign === 0) return [];
    const events = [];
    const effectiveMode =
      (mode === "add" && multiplierSign > 0) || (mode === "sub" && multiplierSign < 0)
        ? "add"
        : "sub";
    for (let i = 0; i < this.wheelCount - shiftK; i++) {
      const mTrit = this.M[i];
      if (mTrit !== 0) {
        events.push(...this.injectColumnImpulse(effectiveMode, i + shiftK, mTrit, "A"));
      }
    }
    return events;
  }
}

export function simulateBalancedAbacus(op, aVal, bVal, wheelCount = 10) {
  const A0 = normalizeSignedBigInt(aVal);
  const B0 = normalizeSignedBigInt(bVal);
  const engine = new BalancedSeesawEngine(wheelCount);

  if (op === "add" || op === "sub") {
    engine.setRegisterFromBigInt("A", A0);
    engine.setRegisterFromBigInt("M", B0);
    const events = engine.applyShiftedM(op === "add" ? "add" : "sub", 0, 1);
    return {
      engine,
      resultA: engine.getRegisterBigInt("A"),
      resultQ: engine.getRegisterBigInt("Q"),
      CF: engine.CF,
      ZF: engine.ZF,
      DE: engine.DE,
      events,
    };
  }

  if (op === "mul") {
    engine.setRegisterFromBigInt("A", 0n);
    engine.setRegisterFromBigInt("M", A0);
    engine.setRegisterFromBigInt("Q", B0);
    const events = [];
    for (let k = 0; k < wheelCount; k++) {
      const qk = engine.Q[k];
      if (qk !== 0) {
        events.push(...engine.applyShiftedM("add", k, qk));
        engine.dropSignedMarble("Q", k, -qk);
      }
    }
    return {
      engine,
      resultA: engine.getRegisterBigInt("A"),
      resultQ: engine.getRegisterBigInt("Q"),
      CF: engine.CF,
      ZF: engine.ZF,
      DE: engine.DE,
      events,
    };
  }

  if (op === "div") {
    if (B0 === 0n) {
      engine.DE = 1;
      return { engine, resultA: A0, resultQ: 0n, CF: 0, ZF: 1, DE: 1, events: [{ type: "alarm-de" }] };
    }
    if (A0 < 0n || B0 < 0n) {
      throw new RangeError("En Fase 1 la división en casita usa dividendo ≥ 0 y divisor > 0.");
    }
    engine.setRegisterFromBigInt("A", A0);
    engine.setRegisterFromBigInt("M", B0);
    engine.setRegisterFromBigInt("Q", 0n);

    const qBig = A0 / B0;
    const qTokens = formatBal3(qBig);
    const events = [];
    for (let idx = 0; idx < qTokens.length; idx++) {
      const k = qTokens.length - 1 - idx;
      const qTrit = tokenToTritVal(qTokens[idx]);
      if (qTrit !== 0 && k < wheelCount) {
        events.push(...engine.applyShiftedM("sub", k, qTrit));
        events.push(...engine.dropSignedMarble("Q", k, qTrit).events);
      }
    }
    return {
      engine,
      resultA: engine.getRegisterBigInt("A"),
      resultQ: engine.getRegisterBigInt("Q"),
      CF: engine.CF,
      ZF: engine.ZF,
      DE: engine.DE,
      events,
    };
  }

  throw new Error(`Operación no soportada en bal3: ${op}`);
}
