/**
 * balanced-ternary.js
 * Motor algebraico, físico (Balancín Simétrico de 3 Topes) y algorítmico de cuaderno
 * para Trinario Balanceado (bal3: T = ↓ = -1, 0 = • = 0, 1 = ↑ = +1).
 * Soporta enteros con signo (positivos, cero y negativos) sin signo separado.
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
   1. MOTOR FÍSICO: BALANCÍN SIMÉTRICO DE 3 TOPES (↓ = -1, • = 0, ↑ = +1)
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
    return n !== 0n; // true si excedió los pisos disponibles
  }

  getRegisterBigInt(regName) {
    const arr = this[regName];
    let acc = 0n;
    for (let i = this.wheelCount - 1; i >= 0; i--) {
      acc = acc * 3n + BigInt(arr[i]);
    }
    return acc;
  }

  _updateSensors() {
    this.ZF = this.Q.every((d) => d === 0) ? 1 : 0;
  }

  /**
   * Deja caer 1 canica pesada (+1, dorada) o 1 burbuja de contrapeso (-1, cian) en `startLevel`.
   * Si dos del mismo signo chocan (+1+1 o -1-1), el balancín se voltea al signo opuesto
   * y deja caer 1 impulso del mismo signo al piso inferior ×3.
   */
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

      // sum === +2 (-> queda -1, cae +1) o sum === -2 (-> queda +1, cae -1)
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
    // En bal3 `amount` puede ser -1, 0 o +1 (o entero con signo)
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

/* ==========================================================================
   2. PLANIFICADORES DE CUADERNO PARA TRINARIO BALANCEADO (+, −, ×, ÷)
   ========================================================================== */

export function addColBalanced(rawSum) {
  const d = (((rawSum + 1) % 3) + 3) % 3 - 1;
  const carryOut = (rawSum - d) / 3;
  return { digit: d, carryOut };
}

function buildBalancedSumSteps(aTokens, bTokens, width, resultRowIdx, carryRowIdx, stepPrefix = "bal-sum", emitAbacus = true) {
  const aPad = aTokens.padStart(width, " ");
  const bPad = bTokens.padStart(width, " ");
  const maxCols = Math.max(aTokens.length, bTokens.length);
  const steps = [];
  let carry = 0;

  for (let p = 0; p < maxCols; p++) {
    const col = width - 1 - p;
    const weightDec = (3n ** BigInt(p)).toString(10);
    const da = aPad[col] === " " ? 0 : tokenToTritVal(aPad[col]);
    const db = bPad[col] === " " ? 0 : tokenToTritVal(bPad[col]);
    const raw = da + db + carry;
    const { digit, carryOut } = addColBalanced(raw);
    const dTok = tritValToToken(digit);

    const carryInTxt = carry !== 0 ? ` + acarreo ${tritGlyphLabel(carry)}` : "";
    const story =
      carryOut !== 0
        ? `Piso ×${weightDec}: ${tritGlyphLabel(da)} + ${tritGlyphLabel(db)}${carryInTxt} = ${raw}. Equivale a ${carryOut}×3 + (${digit}): pon ${tritGlyphLabel(digit)} y pasa ${carryOut > 0 ? "+1 ↑" : "−1 ↓"} al piso ×${(3n ** BigInt(p + 1)).toString(10)}.`
        : `Piso ×${weightDec}: ${tritGlyphLabel(da)} + ${tritGlyphLabel(db)}${carryInTxt} = ${raw}. Queda en equilibrio directo: pon ${tritGlyphLabel(digit)} sin acarreo.`;

    const xray = `En piso 3^${p}: (${da}) + (${db})${carry ? ` + (${carry})` : ""} = ${raw}₁₀ = (${carryOut})×3 + (${digit}).`;

    steps.push({
      id: `${stepPrefix}-d-${p}`,
      kind: "result-digit",
      row: resultRowIdx,
      col,
      power: p,
      expectedVal: digit,
      expectedChar: dTok,
      rawDecimal: raw,
      da,
      db,
      carryIn: carry,
      carryOut,
      story,
      xray,
      abacusAction: emitAbacus && db !== 0 ? { mode: "add", level: p, amount: db } : null,
    });

    if (carryOut !== 0) {
      const cTok = tritValToToken(carryOut);
      if (p < maxCols - 1 && carryRowIdx !== null) {
        steps.push({
          id: `${stepPrefix}-c-${p + 1}`,
          kind: "carry-digit",
          row: carryRowIdx,
          col: col - 1,
          power: p + 1,
          expectedVal: carryOut,
          expectedChar: cTok,
          story: `Anota la pastilla de acarreo ${carryOut > 0 ? "+1 (↑)" : "−1 (↓)"} arriba del piso ×${(3n ** BigInt(p + 1)).toString(10)}.`,
          xray: `Acarreo firmado ${carryOut > 0 ? "+1" : "−1"} hacia 3^${p + 1}.`,
          abacusAction: null,
        });
      } else if (p === maxCols - 1) {
        steps.push({
          id: `${stepPrefix}-lead`,
          kind: "result-digit",
          row: resultRowIdx,
          col: width - 1 - maxCols,
          power: maxCols,
          expectedVal: carryOut,
          expectedChar: cTok,
          story: `Baja el acarreo final ${tritGlyphLabel(carryOut)} al nuevo piso ×${(3n ** BigInt(maxCols)).toString(10)}.`,
          xray: `Nuevo piso 3^${maxCols} recibe ${carryOut}.`,
          abacusAction: null,
        });
      }
    }

    carry = carryOut;
  }

  return steps;
}

function trimUnusedLeftColumns(tempWidth, steps, rowStringsMap) {
  let minCol = tempWidth - 1;
  for (const s of steps) {
    if (typeof s.col === "number" && s.col < minCol) minCol = s.col;
  }
  for (const str of Object.values(rowStringsMap)) {
    const usedStart = tempWidth - str.length;
    if (usedStart < minCol) minCol = usedStart;
  }
  const shiftLeft = Math.max(0, minCol);
  const finalWidth = tempWidth - shiftLeft;
  for (const s of steps) {
    if (typeof s.col === "number") s.col -= shiftLeft;
    if (typeof s.aCol === "number") s.aCol -= shiftLeft;
    if (typeof s.qCol === "number") s.qCol -= shiftLeft;
  }
  const rows = {};
  for (const [k, str] of Object.entries(rowStringsMap)) {
    rows[k] = str.padStart(finalWidth, " ").split("");
  }
  return { width: finalWidth, rows };
}

export function planBalancedAddition(aVal, bVal) {
  const A = normalizeSignedBigInt(aVal);
  const B = normalizeSignedBigInt(bVal);
  const sum = A + B;

  const aStr = formatBal3(A);
  const bStr = formatBal3(B);
  const resStr = formatBal3(sum);
  const tempWidth = Math.max(aStr.length, bStr.length, resStr.length) + 1;

  const steps = buildBalancedSumSteps(aStr, bStr, tempWidth, 3, 0, "bal-add", true);
  const { width, rows } = trimUnusedLeftColumns(tempWidth, steps, { aRow: aStr, bRow: bStr });

  return {
    op: "add",
    symbol: "+",
    base: "bal3",
    systemId: "bal3",
    aBig: A,
    bBig: B,
    resultBig: sum,
    aStr,
    bStr,
    resultStr: resStr,
    width,
    rows,
    steps,
  };
}

/**
 * Resta en Trinario Balanceado: A − B = A + flip(B).
 * Empieza con 1 meta-paso interactivo «¡Voltear flechas del sustraendo!» y luego suma.
 * Permite A < B produciendo resultados negativos naturales (ej. 3 − 5 = ↓↑ = -2).
 */
export function planBalancedSubtraction(aVal, bVal) {
  const A = normalizeSignedBigInt(aVal);
  const B = normalizeSignedBigInt(bVal);
  const diff = A - B;

  const aStr = formatBal3(A);
  const bStr = formatBal3(B);
  const negBStr = flipBal3Tokens(bStr);
  const resStr = formatBal3(diff);
  const tempWidth = Math.max(aStr.length, bStr.length, resStr.length) + 1;

  const flipStep = {
    id: "bal-sub-flip",
    kind: "flip-subtrahend",
    row: 2,
    col: tempWidth - 1,
    expectedVal: 0,
    expectedChar: "FLIP",
    story: `En Trinario Balanceado restar es girar al revés cada flecha de abajo (↑ ↔ ↓) y luego sumar. Pulsa «¡Voltear flechas!».`,
    xray: `${A}₁₀ − (${B}₁₀) = ${A}₁₀ + (${-B}₁₀). Voltear ${tokensToDisplayString(bStr, "bal3")} da ${tokensToDisplayString(negBStr, "bal3")}.`,
    abacusAction: null,
  };

  const sumSteps = buildBalancedSumSteps(aStr, negBStr, tempWidth, 3, 0, "bal-sub", false).map((st) => {
    if (st.kind === "result-digit" && st.db !== 0 && st.id.startsWith("bal-sub-d-")) {
      return { ...st, abacusAction: { mode: "add", level: st.power, amount: st.db } };
    }
    return st;
  });

  const allSteps = [flipStep, ...sumSteps];
  const { width, rows } = trimUnusedLeftColumns(tempWidth, allSteps, {
    aRow: aStr,
    bRow: bStr,
    flippedBRow: negBStr,
  });

  return {
    op: "sub",
    symbol: "−",
    base: "bal3",
    systemId: "bal3",
    aBig: A,
    bBig: B,
    resultBig: diff,
    aStr,
    bStr,
    flippedBStr: negBStr,
    resultStr: resStr,
    width,
    rows,
    steps: allSteps,
  };
}

/**
 * Multiplicación en Trinario Balanceado:
 *  - Cada trit de Q produce una fila parcial sin acarreo interno (× ↑ = igual, × ↓ = flechas volteadas).
 *  - Si hay 2 o más parciales no nulos, se reducen sumando de dos en dos (acumulador por pares)
 *    garantizando que ningún acarreo supere jamás {-1, 0, +1}.
 */
export function planBalancedMultiplication(aVal, bVal) {
  const A = normalizeSignedBigInt(aVal);
  const Q = normalizeSignedBigInt(bVal);
  const product = A * Q;

  const aStr = formatBal3(A);
  const qStr = formatBal3(Q);
  const prodStr = formatBal3(product);
  const tempWidth = Math.max(aStr.length + qStr.length + 2, prodStr.length + 2);

  if (A === 0n || Q === 0n) {
    const zeroW = Math.max(aStr.length, qStr.length);
    return {
      op: "mul",
      symbol: "×",
      base: "bal3",
      systemId: "bal3",
      aBig: A,
      bBig: Q,
      resultBig: 0n,
      aStr,
      bStr: qStr,
      resultStr: "0",
      width: zeroW,
      multiRow: false,
      partialRows: [],
      reductionRows: [],
      rows: {
        aRow: aStr.padStart(zeroW, " ").split(""),
        bRow: qStr.padStart(zeroW, " ").split(""),
      },
      steps: [
        {
          id: "bal-mul-zero",
          kind: "result-digit",
          row: 3,
          col: zeroW - 1,
          power: 0,
          expectedVal: 0,
          expectedChar: "0",
          story: "Multiplicar por • (0) deja todo en equilibrio: escribe •.",
          xray: `${A}₁₀ × ${Q}₁₀ = 0₁₀.`,
          abacusAction: null,
        },
      ],
    };
  }

  // Recolectamos trits no nulos del multiplicador Q
  const nonZeroSpecs = [];
  for (let k = 0; k < qStr.length; k++) {
    const tok = qStr[qStr.length - 1 - k];
    const qTrit = tokenToTritVal(tok);
    if (qTrit !== 0) {
      const pVal = A * BigInt(qTrit);
      const pStr = qTrit === 1 ? aStr : flipBal3Tokens(aStr);
      nonZeroSpecs.push({
        shift: k,
        qTrit,
        qDigitChar: tok,
        partialVal: pVal,
        partialStr: pStr,
        shiftedTokens: pStr + "0".repeat(k),
      });
    }
  }

  const multiRow = nonZeroSpecs.length > 1;
  const steps = [];
  const partialRows = [];
  let nextRowIdx = 3;

  for (let idx = 0; idx < nonZeroSpecs.length; idx++) {
    const sp = nonZeroSpecs[idx];
    const rowIdx = nextRowIdx++;
    partialRows.push({ ...sp, rowIdx });

    for (let i = 0; i < sp.partialStr.length; i++) {
      const ch = sp.partialStr[sp.partialStr.length - 1 - i];
      const v = tokenToTritVal(ch);
      const col = tempWidth - 1 - sp.shift - i;
      const aCol = tempWidth - 1 - i;
      const qCol = tempWidth - 1 - sp.shift;
      const ruleExplain =
        sp.qTrit === 1
          ? `Multiplicar por ↑ (+1) copia la misma flecha (${tritGlyphLabel(v)}).`
          : `Multiplicar por ↓ (−1) voltea la flecha original al revés → ${tritGlyphLabel(v)}.`;

      steps.push({
        id: `bal-mul-p${idx}-i${i}`,
        kind: multiRow ? "partial-digit" : "result-digit",
        partialIndex: idx,
        row: rowIdx,
        col,
        aCol,
        qCol,
        daTrit: v,
        qTrit: sp.qTrit,
        carryIn: 0,
        carryOut: 0,
        power: i + sp.shift,
        expectedVal: v,
        expectedChar: ch,
        story: ruleExplain,
        xray: `(${sp.qTrit}) × piso 3^${i} → ${v}.`,
        abacusAction:
          i === sp.partialStr.length - 1
            ? { mode: "mul-shift", shiftK: sp.shift, count: sp.qTrit }
            : null,
      });
    }
  }

  // Reducción acumulada de dos en dos para mantener carry ∈ {-1, 0, +1} siempre
  const reductionRows = [];
  if (multiRow) {
    let accStr = nonZeroSpecs[0].shiftedTokens;
    for (let m = 1; m < nonZeroSpecs.length; m++) {
      const nextTermStr = nonZeroSpecs[m].shiftedTokens;
      const isFinalSum = m === nonZeroSpecs.length - 1;
      const accBig = parseBal3(accStr) + parseBal3(nextTermStr);
      const nextAccCanon = formatBal3(accBig);
      const sumRowIdx = ++nextRowIdx;

      const pairSteps = buildBalancedSumSteps(
        accStr,
        nextTermStr,
        tempWidth,
        sumRowIdx,
        null, // Los indicadores visuales de acarreo se pintan sobre la fila de suma activa
        `bal-mul-red${m}`,
        false
      ).map((st) => ({
        ...st,
        kind: isFinalSum ? "result-digit" : "partial-digit",
        isPartialSum: true,
        reductionRowIdx: sumRowIdx,
        isLeadCarry: st.id.endsWith("-lead"),
        carryIn: st.id.endsWith("-lead") ? st.expectedVal : st.carryIn ?? 0,
      }));

      steps.push(...pairSteps);
      reductionRows.push({
        rowIdx: sumRowIdx,
        isFinalSum,
        sumTokens: nextAccCanon,
      });
      accStr = nextAccCanon;
    }
  }

  const { width, rows } = trimUnusedLeftColumns(tempWidth, steps, {
    aRow: aStr,
    bRow: qStr,
  });

  return {
    op: "mul",
    symbol: "×",
    base: "bal3",
    systemId: "bal3",
    aBig: A,
    bBig: Q,
    resultBig: product,
    aStr,
    bStr: qStr,
    resultStr: prodStr,
    width,
    multiRow,
    partialRows,
    reductionRows,
    rows,
    steps,
  };
}

/**
 * División Euclidiana en Casita para Trinario Balanceado (D >= 0, d > 0 -> 0 <= R < d).
 * Usa el teorema exacto del intervalo alcanzable:
 *   R_rem = D_rest - q_k * d * 3^k  ∈  [ -d*(3^k - 1)/2 ,  d*(3^k + 1)/2 )
 * Garantiza solución única sin callejones sin salida para cualquier divisor d >= 1 (par o impar),
 * sin borrar celdas al final y coincidiendo 1:1 con la casita Decimal derecha.
 */
export function planBalancedDivision(dividendVal, divisorVal) {
  const D = normalizeSignedBigInt(dividendVal);
  const d = normalizeSignedBigInt(divisorVal);

  if (d === 0n) {
    return {
      op: "div",
      symbol: "÷",
      base: "bal3",
      systemId: "bal3",
      error: "DIV_BY_ZERO",
      dividendBig: D,
      divisorBig: 0n,
      steps: [],
    };
  }
  if (D < 0n || d < 0n) {
    throw new RangeError("En la casita de Fase 1 usa dividendo ≥ 0 y divisor > 0.");
  }

  const quotientBig = D / d;
  const remainderBig = D % d;
  const dividendStr = formatBal3(D);
  const divisorStr = formatBal3(d);
  const quotientStr = formatBal3(quotientBig);
  const remainderStr = formatBal3(remainderBig);

  // Alineamos columnas sobre max(dividendStr.length, quotientStr.length)
  const nCols = Math.max(dividendStr.length, quotientStr.length);
  const divPadded = dividendStr.padStart(nCols, "0");

  const steps = [];
  const visualRows = [];

  if (quotientBig === 0n) {
    const qCol = nCols - 1;
    steps.push({
      id: "bal-div-q-0",
      kind: "quotient-digit",
      row: 0,
      col: qCol,
      expectedVal: 0,
      expectedChar: "0",
      partialBig: D,
      partialStr: dividendStr,
      divisorBig: d,
      thermometer: {
        power: 0,
        minReach: 0n,
        maxReachExcl: d,
        candidates: [-1, 0, 1].map((cand) => ({
          q: cand,
          tok: tritValToToken(cand),
          remAfter: D - BigInt(cand) * d,
          valid: cand === 0,
        })),
      },
      story: `Como ${D}₁₀ es menor que ${d}₁₀, cabe • (0) veces y sobran ${tokensToDisplayString(remainderStr, "bal3")}.`,
      xray: `${D}₁₀ ÷ ${d}₁₀ = 0₁₀ con resto ${D}₁₀.`,
      abacusAction: null,
    });

    const remChars = remainderStr.split("");
    visualRows.push({ type: "remainder-final", workRow: 0, endCol: qCol, chars: remChars });
    for (let i = 0; i < remChars.length; i++) {
      const c = qCol - (remChars.length - 1) + i;
      steps.push({
        id: `bal-div-rem0-${i}`,
        kind: "remainder-digit",
        isFinalRemainder: true,
        workRow: 0,
        col: c,
        expectedVal: tokenToTritVal(remChars[i]),
        expectedChar: remChars[i],
        story: `Escribe el resto final ${tokensToDisplayString(remainderStr, "bal3")} (${D}₁₀).`,
        xray: `Resto final = ${D}₁₀.`,
        abacusAction: null,
      });
    }

    return {
      op: "div",
      symbol: "÷",
      base: "bal3",
      systemId: "bal3",
      mode: "written",
      dividendBig: D,
      divisorBig: d,
      quotientBig,
      remainderBig,
      dividendStr: divPadded,
      divisorStr,
      quotientStr,
      remainderStr,
      hlEndCol: nCols - 1,
      nCols,
      radar: [],
      visualRows,
      steps,
    };
  }

  const topK = quotientStr.length - 1;
  const startCol = nCols - 1 - topK;
  let dRest = D;
  let workRowCounter = 0;

  for (let k = topK; k >= 0; k--) {
    const col = nCols - 1 - k;
    const pow3 = 3n ** BigInt(k);
    const stepUnit = d * pow3;
    const minReach = (-d * (pow3 - 1n)) / 2n;
    const maxReachExcl = (d * (pow3 + 1n)) / 2n;

    const candidates = [-1, 0, 1].map((cand) => {
      const remAfter = dRest - BigInt(cand) * stepUnit;
      const valid = remAfter >= minReach && remAfter < maxReachExcl;
      return {
        q: cand,
        tok: tritValToToken(cand),
        remAfter,
        valid,
      };
    });

    const chosen = candidates.find((c) => c.valid);
    const qTrit = chosen.q;
    const qTok = chosen.tok;
    const nextRest = chosen.remAfter;
    const isLast = k === 0;

    steps.push({
      id: `bal-div-q-${col}`,
      kind: "quotient-digit",
      row: 0,
      col,
      expectedVal: qTrit,
      expectedChar: qTok,
      partialBig: dRest,
      partialStr: formatBal3(dRest),
      divisorBig: d,
      thermometer: {
        power: k,
        weightDec: pow3.toString(10),
        dRest,
        minReach,
        maxReachExcl,
        candidates,
      },
      story:
        qTrit === 1
          ? `Piso ×${pow3}: pon ↑ (+1) en el cociente; quitas ${stepUnit}₁₀ y quedan ${nextRest}₁₀ dentro del rango alcanzable [${minReach}, ${maxReachExcl - 1n}].`
          : qTrit === -1
          ? `Piso ×${pow3}: como venías debiendo (${dRest}₁₀), pon ↓ (−1) para devolver +${stepUnit}₁₀ y dejar ${nextRest}₁₀.`
          : `Piso ×${pow3}: ${dRest}₁₀ ya está dentro de [${minReach}, ${maxReachExcl - 1n}], así que pon • (0).`,
      xray: `Restante ${dRest}₁₀ − (${qTrit})×${d}×${pow3} = ${nextRest}₁₀ ∈ [${minReach}, ${maxReachExcl - 1n}].`,
      abacusAction: qTrit !== 0 ? { mode: "div-step", shiftK: k, qDigit: qTrit } : null,
    });

    if (qTrit !== 0 || isLast) {
      if (qTrit !== 0) {
        const subRowIdx = workRowCounter++;
        // Magnitud del múltiplo desplazado o local en esta columna
        const multStr = formatBal3(BigInt(Math.abs(qTrit)) * d);
        visualRows.push({
          type: "subtrahend",
          signSymbol: qTrit > 0 ? "−" : "+",
          workRow: subRowIdx,
          endCol: col,
          chars: multStr.split(""),
        });
        for (let i = 0; i < multStr.length; i++) {
          const c = col - (multStr.length - 1) + i;
          if (c >= 0) {
            steps.push({
              id: `bal-div-prod-${col}-${i}`,
              kind: "subtrahend-digit",
              workRow: subRowIdx,
              col: c,
              expectedVal: tokenToTritVal(multStr[i]),
              expectedChar: multStr[i],
              story:
                qTrit > 0
                  ? `Escribe el divisor ${tokensToDisplayString(multStr, "bal3")} para restarlo en este piso.`
                  : `Como el cociente fue ↓ (−1), escribe ${tokensToDisplayString(multStr, "bal3")} con signo + para compensar.`,
              xray: `Paso de ajuste en columna ×${pow3}: ${qTrit > 0 ? "−" : "+"}${d}₁₀.`,
              abacusAction: null,
            });
          }
        }
      }

      if (isLast) {
        const remRowIdx = workRowCounter++;
        const remChars = remainderStr.split("");
        visualRows.push({
          type: "remainder-final",
          workRow: remRowIdx,
          endCol: nCols - 1,
          chars: remChars,
          bringDownCols: [],
        });
        for (let i = 0; i < remChars.length; i++) {
          const c = nCols - 1 - (remChars.length - 1) + i;
          steps.push({
            id: `bal-div-rem-final-${i}`,
            kind: "remainder-digit",
            isFinalRemainder: true,
            workRow: remRowIdx,
            col: c,
            expectedVal: tokenToTritVal(remChars[i]),
            expectedChar: remChars[i],
            story: `Resto final euclidiano: ${tokensToDisplayString(remainderStr, "bal3")} (${nextRest}₁₀), idéntico a la casita Decimal.`,
            xray: `Comprobación: ${d}₁₀ × ${quotientBig}₁₀ + ${nextRest}₁₀ = ${D}₁₀.`,
            abacusAction: null,
          });
        }
      }
    }

    dRest = nextRest;
  }

  return {
    op: "div",
    symbol: "÷",
    base: "bal3",
    systemId: "bal3",
    mode: "written",
    dividendBig: D,
    divisorBig: d,
    quotientBig,
    remainderBig,
    dividendStr: divPadded,
    divisorStr,
    quotientStr,
    remainderStr,
    hlEndCol: startCol,
    nCols,
    radar: [],
    visualRows,
    steps,
  };
}
