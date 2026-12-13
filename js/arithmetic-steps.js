/**
 * arithmetic-steps.js
 * Motores deterministas paso a paso para Suma (+), Resta (−), Multiplicación (×)
 * y División en casita (÷ con resta escrita o directa saltando pasos) en los 7 sistemas
 * ('2', 'bal3', 'geo4', 'hex6', '8', '10', '16'), acoplados al Ábaco de Gravedad.
 */

import {
  assertSupportedBase,
  BASE_META,
  charToVal,
  formatInBase,
  normalizeBigInt,
  valToChar,
} from "./radix-core.js";
import {
  GEO4_GLYPHS,
  HEX6_GLYPHS,
  getSystemSpec,
  resolveSystemId,
  tokensToDisplayString,
} from "./numeral-systems.js";
import {
  planBalancedAddition,
  planBalancedDivision,
  planBalancedMultiplication,
  planBalancedSubtraction,
} from "./balanced-ternary.js";

function digitExplanationLabel(val, base) {
  const ch = valToChar(val);
  if (base === 6 && HEX6_GLYPHS[ch]) return `${HEX6_GLYPHS[ch].text} (${val})`;
  if (base === 16 && val >= 10) return `${ch} (${val})`;
  if (base === 4 && GEO4_GLYPHS[ch]) return `[${GEO4_GLYPHS[ch].text}] (${val}₄)`;
  return ch;
}

function strExplanationLabel(str, base) {
  if (base === 6) {
    return `${tokensToDisplayString(str, "hex6")}₆`;
  }
  if (base === 4) {
    const glyphs = String(str)
      .split("")
      .map((c) => (GEO4_GLYPHS[c] ? GEO4_GLYPHS[c].text : c))
      .join(" ");
    return `[${glyphs}] (${str}₄)`;
  }
  return `${str}${BASE_META[base].sub}`;
}

function xrayBaseStr(str, base) {
  if (base === 6) {
    return `${tokensToDisplayString(str, "hex6")}₆`;
  }
  return `${str}${BASE_META[base].sub}`;
}

/* ==========================================================================
   1. SIMULADOR MECÁNICO: ÁBACO DE GRAVEDAD MULTIBASE (Q, M, A)
   ========================================================================== */

/**
 * Simula físicamente el Ábaco de Gravedad con ruedas de escape de `base` dientes.
 * Nivel 0 (arriba) = B^0 = 1; Nivel i = B^i (gravedad hacia abajo ↓ = potencias mayores).
 */
export class GravityAbacusEngine {
  constructor(base = 10, wheelCount = 6) {
    this.base = assertSupportedBase(base);
    this.wheelCount = wheelCount;
    this.reset();
  }

  reset() {
    this.Q = new Array(this.wheelCount).fill(0);
    this.M = new Array(this.wheelCount).fill(0);
    this.A = new Array(this.wheelCount).fill(0);
    this.CF = 0; // Sensor de desborde / préstamo final bajo la última rueda
    this.ZF = 1; // Sensor NOR físico en Q (1 cuando todas las ruedas Q están en 0)
    this.DE = 0; // Alarma física de división entre cero (M = 0)
    this.shiftK = 0;
    this.totalMarblesDropped = 0;
    this.totalCarryDrops = 0;
  }

  setRegisterFromBigInt(regName, value) {
    const arr = this[regName];
    let n = normalizeBigInt(value);
    const bigB = BigInt(this.base);
    for (let i = 0; i < this.wheelCount; i++) {
      arr[i] = Number(n % bigB);
      n = n / bigB;
    }
    this._updateSensors();
    return n > 0n; // true si excedió la capacidad de ruedas
  }

  getRegisterBigInt(regName) {
    const arr = this[regName];
    const bigB = BigInt(this.base);
    let acc = 0n;
    for (let i = this.wheelCount - 1; i >= 0; i--) {
      acc = acc * bigB + BigInt(arr[i]);
    }
    return acc;
  }

  _updateSensors() {
    this.ZF = this.Q.every((d) => d === 0) ? 1 : 0;
  }

  /**
   * Deja caer 1 canica de suma en el nivel `startLevel` de un registro ('A' o 'Q').
   * Cada cruce (B-1) -> 0 libera 1 canica por gravedad hacia el nivel i + 1 (↓).
   */
  dropSingleAddMarble(regName = "A", startLevel = 0) {
    const arr = this[regName];
    const events = [];
    this.totalMarblesDropped += 1;

    let level = startLevel;
    while (level < this.wheelCount) {
      const before = arr[level];
      if (before < this.base - 1) {
        arr[level] = before + 1;
        events.push({
          type: "absorb",
          reg: regName,
          level,
          from: before,
          to: arr[level],
        });
        this._updateSensors();
        return { overflow: false, events };
      }
      // Cruza la muesca dorada (B-1) -> 0 y suelta canica de acarreo vertical ↓
      arr[level] = 0;
      this.totalCarryDrops += 1;
      events.push({
        type: "carry-drop",
        reg: regName,
        level,
        from: before,
        to: 0,
        nextLevel: level + 1,
      });
      level += 1;
    }

    if (regName === "A") this.CF = 1;
    this._updateSensors();
    events.push({ type: "sensor-cf", reg: regName, cf: 1 });
    return { overflow: true, events };
  }

  /**
   * Deja caer 1 canica de resta (trinquete invertido) en el nivel `startLevel`.
   * Si la rueda está en 0, gira 0 -> (B-1) y suelta 1 canica de préstamo hacia i + 1 (↓).
   */
  dropSingleSubMarble(regName = "A", startLevel = 0) {
    const arr = this[regName];
    const events = [];
    this.totalMarblesDropped += 1;

    let level = startLevel;
    while (level < this.wheelCount) {
      const before = arr[level];
      if (before > 0) {
        arr[level] = before - 1;
        events.push({
          type: "absorb-sub",
          reg: regName,
          level,
          from: before,
          to: arr[level],
        });
        this._updateSensors();
        return { underflow: false, events };
      }
      // Cruza de 0 -> (B-1) y cae canica de préstamo ↓ al piso inferior (mayor potencia)
      arr[level] = this.base - 1;
      this.totalCarryDrops += 1;
      events.push({
        type: "borrow-drop",
        reg: regName,
        level,
        from: 0,
        to: this.base - 1,
        nextLevel: level + 1,
      });
      level += 1;
    }

    if (regName === "A") this.CF = 1;
    this._updateSensors();
    events.push({ type: "sensor-cf", reg: regName, cf: 1 });
    return { underflow: true, events };
  }

  /**
   * Inyecta `amount` unidades en el nivel `level` (impulso de una columna M_i).
   */
  injectColumnImpulse(mode, level, amount, regName = "A") {
    const allEvents = [];
    for (let k = 0; k < amount; k++) {
      const res =
        mode === "sub"
          ? this.dropSingleSubMarble(regName, level)
          : this.dropSingleAddMarble(regName, level);
      allEvents.push(...res.events);
    }
    return allEvents;
  }

  /**
   * Ejecuta M sumado o restado a A con el riel desplazador en offset `shiftK` (× B^shiftK).
   */
  applyShiftedM(mode = "add", shiftK = 0, multiplierCount = 1) {
    this.shiftK = shiftK;
    const events = [];
    for (let rep = 0; rep < multiplierCount; rep++) {
      for (let i = 0; i < this.wheelCount - shiftK; i++) {
        const mDigit = this.M[i];
        if (mDigit > 0) {
          events.push(...this.injectColumnImpulse(mode, i + shiftK, mDigit, "A"));
        }
      }
    }
    return events;
  }
}

export function simulateGravityAbacus(op, aVal, bVal, base = 10, wheelCount = 8) {
  const b = assertSupportedBase(base);
  const A0 = normalizeBigInt(aVal);
  const B0 = normalizeBigInt(bVal);
  const engine = new GravityAbacusEngine(b, wheelCount);

  if (op === "add") {
    engine.setRegisterFromBigInt("A", A0);
    engine.setRegisterFromBigInt("M", B0);
    const events = engine.applyShiftedM("add", 0, 1);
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

  if (op === "sub") {
    engine.setRegisterFromBigInt("A", A0);
    engine.setRegisterFromBigInt("M", B0);
    const events = engine.applyShiftedM("sub", 0, 1);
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
    // Desplazamiento por potencia B^k para cada rueda Q_k
    for (let k = 0; k < wheelCount; k++) {
      const qk = engine.Q[k];
      if (qk > 0) {
        events.push(...engine.applyShiftedM("add", k, qk));
        engine.injectColumnImpulse("sub", k, qk, "Q");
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
    engine.setRegisterFromBigInt("A", A0);
    engine.setRegisterFromBigInt("M", B0);
    engine.setRegisterFromBigInt("Q", 0n);
    if (B0 === 0n) {
      engine.DE = 1;
      return {
        engine,
        resultA: A0,
        resultQ: 0n,
        CF: 0,
        ZF: 1,
        DE: 1,
        events: [{ type: "alarm-de" }],
      };
    }
    const events = [];
    const bigB = BigInt(b);
    // Resta repetida desplazada desde la potencia más alta B^k hasta B^0
    for (let k = wheelCount - 1; k >= 0; k--) {
      const shiftedM = B0 * bigB ** BigInt(k);
      while (engine.getRegisterBigInt("A") >= shiftedM) {
        events.push(...engine.applyShiftedM("sub", k, 1));
        events.push(...engine.dropSingleAddMarble("Q", k).events);
      }
    }
    return {
      engine,
      resultA: engine.getRegisterBigInt("A"), // Resto final en A
      resultQ: engine.getRegisterBigInt("Q"), // Cociente final en Q
      CF: engine.CF,
      ZF: engine.ZF,
      DE: engine.DE,
      events,
    };
  }

  throw new Error(`Operación desconocida: ${op}`);
}

/* ==========================================================================
   2. PLANIFICADORES DE CUADERNO COLUMNAR (+, −, ×, ÷ CASITA)
   ========================================================================== */

/**
 * Planifica una Suma (+) columnar en Base B.
 */
export function planAddition(aVal, bVal, base = 10) {
  const b = assertSupportedBase(base);
  const A = normalizeBigInt(aVal);
  const M = normalizeBigInt(bVal);
  const sum = A + M;

  const aStrRaw = formatInBase(A, b);
  const bStrRaw = formatInBase(M, b);
  const sumStr = formatInBase(sum, b);

  const width = Math.max(aStrRaw.length, bStrRaw.length) + 1; // +1 columna izquierda para posible acarreo final
  const aPadded = aStrRaw.padStart(width, " ");
  const bPadded = bStrRaw.padStart(width, " ");
  const maxOperandCols = Math.max(aStrRaw.length, bStrRaw.length);

  const steps = [];
  let carry = 0;

  for (let p = 0; p < maxOperandCols; p++) {
    const col = width - 1 - p;
    const da = aPadded[col] === " " ? 0 : charToVal(aPadded[col]);
    const db = bPadded[col] === " " ? 0 : charToVal(bPadded[col]);
    const raw = da + db + carry;
    const digit = raw % b;
    const nextCarry = Math.floor(raw / b);
    const digitCh = valToChar(digit);

    const aLbl = digitExplanationLabel(da, b);
    const bLbl = digitExplanationLabel(db, b);
    const carryTxt = carry > 0 ? ` + ${carry} de acarreo` : "";
    const floorDec = (BigInt(b) ** BigInt(p)).toString(10);
    const nextFloorDec = (BigInt(b) ** BigInt(p + 1)).toString(10);

    const story =
      nextCarry > 0
        ? `Piso ×${floorDec}: ${aLbl} + ${bLbl}${carryTxt} = ${raw} canicas. Llenas ${nextCarry} ${BASE_META[b].packNoun} (cae ${nextCarry} acarreo ↓) y sobran ${digitExplanationLabel(digit, b)}.`
        : `Piso ×${floorDec}: ${aLbl} + ${bLbl}${carryTxt} = ${raw} canicas. No llega a ${b}, así que escribe ${digitExplanationLabel(digit, b)} sin acarreo.`;

    const xray = `${da} + ${db}${carry ? ` + ${carry}` : ""} = ${raw}₁₀ = ${nextCarry}×${b} + ${digit} → cifra ${xrayBaseStr(digitCh, b)}, acarreo ${nextCarry}.`;

    steps.push({
      id: `sum-d-${p}`,
      kind: "result-digit",
      row: 3,
      col,
      power: p,
      expectedVal: digit,
      expectedChar: digitCh,
      rawDecimal: raw,
      da,
      db,
      carryIn: carry,
      carryOut: nextCarry,
      story,
      xray,
      abacusAction: { mode: "add", level: p, amount: db },
    });

    if (nextCarry > 0) {
      if (p < maxOperandCols - 1) {
        steps.push({
          id: `sum-c-${p + 1}`,
          kind: "carry-digit",
          row: 0,
          col: col - 1,
          power: p + 1,
          expectedVal: nextCarry,
          expectedChar: valToChar(nextCarry),
          story: `Anota ${digitExplanationLabel(nextCarry, b)} de acarreo arriba del piso ×${nextFloorDec} (la canica que cayó al siguiente piso).`,
          xray: `1 paquete de ${b}^${p + 1} pasa a la columna izquierda.`,
          abacusAction: null,
        });
      } else {
        steps.push({
          id: `sum-overflow`,
          kind: "result-digit",
          row: 3,
          col: 0,
          power: maxOperandCols,
          expectedVal: nextCarry,
          expectedChar: valToChar(nextCarry),
          story: `Baja ${digitExplanationLabel(nextCarry, b)} de acarreo final al nuevo piso ×${(BigInt(b) ** BigInt(maxOperandCols)).toString(10)}.`,
          xray: `El acarreo final abre el piso ${b}^${maxOperandCols}.`,
          abacusAction: null,
        });
      }
    }

    carry = nextCarry;
  }

  return {
    op: "add",
    symbol: "+",
    base: b,
    aBig: A,
    bBig: M,
    resultBig: sum,
    aStr: aStrRaw,
    bStr: bStrRaw,
    resultStr: sumStr,
    width,
    rows: {
      aRow: aPadded.split(""),
      bRow: bPadded.split(""),
    },
    steps,
  };
}

/**
 * Planifica una Resta (−) columnar con préstamo gravitacional en Base B (A >= M).
 */
export function planSubtraction(aVal, bVal, base = 10) {
  const b = assertSupportedBase(base);
  const A = normalizeBigInt(aVal);
  const M = normalizeBigInt(bVal);
  if (A < M) {
    throw new RangeError("En sistemas sin signo el minuendo debe ser mayor o igual al sustraendo.");
  }
  const diff = A - M;

  const aStrRaw = formatInBase(A, b);
  const bStrRaw = formatInBase(M, b);
  const diffStr = formatInBase(diff, b);

  const width = aStrRaw.length;
  const aDigits = aStrRaw.split("").map((ch) => charToVal(ch));
  const bPadded = bStrRaw.padStart(width, " ");
  const working = [...aDigits];

  const steps = [];
  const borrowMarks = []; // Registro visual de préstamos por columna

  for (let p = 0; p < width; p++) {
    const col = width - 1 - p;
    const db = bPadded[col] === " " ? 0 : charToVal(bPadded[col]);
    let top = working[col];
    let borrowed = false;
    let donorCol = -1;

    if (top < db) {
      borrowed = true;
      donorCol = col - 1;
      while (donorCol >= 0 && working[donorCol] === 0) {
        working[donorCol] = b - 1;
        donorCol -= 1;
      }
      working[donorCol] -= 1;
      top += b;
      borrowMarks.push({
        targetCol: col,
        donorCol,
        effectiveTop: top,
        snapshotWorking: [...working],
      });
    }

    const resDigit = top - db;
    const resCh = valToChar(resDigit);
    const floorDec = (BigInt(b) ** BigInt(p)).toString(10);

    const story = borrowed
      ? `Piso ×${floorDec}: como era menor que ${digitExplanationLabel(db, b)}, pides 1 prestada que vale +${b} canicas (${top} − ${db} = ${resDigit} → pon ${digitExplanationLabel(resDigit, b)}).`
      : `Piso ×${floorDec}: ${digitExplanationLabel(top, b)} − ${digitExplanationLabel(db, b)} = ${digitExplanationLabel(resDigit, b)} sin pedir prestado.`;

    const xray = borrowed
      ? `Préstamo en Base ${b}: +1 del piso izquierdo suma +${b} aquí → ${top}₁₀ − ${db}₁₀ = ${resDigit}₁₀ (${xrayBaseStr(resCh, b)}).`
      : `${top}₁₀ − ${db}₁₀ = ${resDigit}₁₀ (${xrayBaseStr(resCh, b)}).`;

    steps.push({
      id: `sub-d-${p}`,
      kind: "result-digit",
      row: 3,
      col,
      power: p,
      expectedVal: resDigit,
      expectedChar: resCh,
      borrowed,
      donorCol,
      effectiveTop: top,
      db,
      workingAfter: [...working],
      story,
      xray,
      abacusAction: { mode: "sub", level: p, amount: db },
    });
  }

  return {
    op: "sub",
    symbol: "−",
    base: b,
    aBig: A,
    bBig: M,
    resultBig: diff,
    aStr: aStrRaw,
    bStr: bStrRaw,
    resultStr: diffStr,
    width,
    rows: {
      aRow: aStrRaw.split(""),
      bRow: bPadded.split(""),
    },
    borrowMarks,
    steps,
  };
}

/**
 * Planifica una Multiplicación (×) en Base B con productos parciales desplazados y suma final.
 */
export function planMultiplication(aVal, bVal, base = 10) {
  const b = assertSupportedBase(base);
  const A = normalizeBigInt(aVal);
  const Q = normalizeBigInt(bVal);
  const product = A * Q;

  const aStr = formatInBase(A, b);
  const qStr = formatInBase(Q, b);
  const prodStr = formatInBase(product, b);

  const width = Math.max(aStr.length + qStr.length, prodStr.length, aStr.length, qStr.length);
  const aPadded = aStr.padStart(width, " ");
  const qPadded = qStr.padStart(width, " ");

  const steps = [];
  const partialRows = [];

  if (Q === 0n || A === 0n) {
    // Multiplicación directa por cero: una sola fila de resultado "0"
    steps.push({
      id: `mul-zero`,
      kind: "result-digit",
      row: 3,
      col: width - 1,
      power: 0,
      expectedVal: 0,
      expectedChar: "0",
      story: `Cualquier número multiplicado por cero deja el acumulador vacío: escribe ${digitExplanationLabel(0, b)}.`,
      xray: `${xrayBaseStr(aStr, b)} × ${xrayBaseStr(qStr, b)} = ${xrayBaseStr("0", b)}.`,
      abacusAction: null,
    });
    return {
      op: "mul",
      symbol: "×",
      base: b,
      aBig: A,
      bBig: Q,
      resultBig: 0n,
      aStr,
      bStr: qStr,
      resultStr: "0",
      width,
      multiRow: false,
      partialRows: [],
      rows: { aRow: aPadded.split(""), bRow: qPadded.split("") },
      steps,
    };
  }

  const multiRow = qStr.length > 1;

  for (let k = 0; k < qStr.length; k++) {
    const qDigitChar = qStr[qStr.length - 1 - k];
    const qDigit = charToVal(qDigitChar);
    const partialVal = A * BigInt(qDigit);
    const partialStr = qDigit === 0 ? "0".repeat(aStr.length) : formatInBase(partialVal, b);
    const rowIdx = 3 + k;

    partialRows.push({
      shift: k,
      qDigit,
      qDigitChar,
      partialVal,
      partialStr,
      rowIdx,
    });

    if (qDigit === 0) {
      const col = width - 1 - k;
      steps.push({
        id: `mul-p${k}-zero`,
        kind: multiRow ? "partial-digit" : "result-digit",
        partialIndex: k,
        row: rowIdx,
        col,
        power: k,
        expectedVal: 0,
        expectedChar: "0",
        story: `La cifra multiplicadora en ${b}^${k} vale cero: escribe ${digitExplanationLabel(0, b)} en la columna desplazada ${k} lugar(es).`,
        xray: `${xrayBaseStr("0", b)} × ${xrayBaseStr(aStr, b)} = ${xrayBaseStr("0", b)}.`,
        abacusAction: null,
      });
      continue;
    }

    let carry = 0;
    const qCol = width - 1 - k;
    for (let i = 0; i < aStr.length; i++) {
      const da = charToVal(aStr[aStr.length - 1 - i]);
      const raw = da * qDigit + carry;
      const dOut = raw % b;
      const nextCarry = Math.floor(raw / b);
      const col = width - 1 - k - i;
      const aCol = width - 1 - i;

      steps.push({
        id: `mul-p${k}-i${i}`,
        kind: multiRow ? "partial-digit" : "result-digit",
        partialIndex: k,
        iIdx: i,
        row: rowIdx,
        col,
        aCol,
        qCol,
        power: i + k,
        rawDecimal: raw,
        da,
        qDigit,
        carryIn: carry,
        carryOut: nextCarry,
        expectedVal: dOut,
        expectedChar: valToChar(dOut),
        story:
          nextCarry > 0
            ? `${digitExplanationLabel(qDigit, b)} × ${digitExplanationLabel(da, b)}${carry ? ` + ${carry}` : ""} = ${raw}₁₀ → son ${nextCarry}×${b} + ${dOut}: pon ${digitExplanationLabel(dOut, b)} y llevas ${digitExplanationLabel(nextCarry, b)}.`
            : `${digitExplanationLabel(qDigit, b)} × ${digitExplanationLabel(da, b)}${carry ? ` + ${carry}` : ""} = ${raw}₁₀ → pon ${digitExplanationLabel(dOut, b)}.`,
        xray: `${qDigit} × ${da}${carry ? ` + ${carry}` : ""} = ${raw}₁₀ = ${nextCarry}×${b} + ${dOut} → ${xrayBaseStr(valToChar(dOut), b)} (acarreo ${nextCarry}).`,
        abacusAction:
          i === aStr.length - 1
            ? { mode: "mul-shift", shiftK: k, count: qDigit }
            : null,
      });

      carry = nextCarry;
    }

    if (carry > 0) {
      const col = width - 1 - k - aStr.length;
      steps.push({
        id: `mul-p${k}-lead`,
        kind: multiRow ? "partial-digit" : "result-digit",
        partialIndex: k,
        isLeadCarry: true,
        carryIn: carry,
        qCol,
        row: rowIdx,
        col,
        power: aStr.length + k,
        expectedVal: carry,
        expectedChar: valToChar(carry),
        story: `Baja el acarreo ${digitExplanationLabel(carry, b)} al frente de este producto parcial.`,
        xray: `Acarreo final del producto parcial = ${xrayBaseStr(valToChar(carry), b)}.`,
        abacusAction: null,
      });
    }
  }

  // Si hay 2 o más cifras en el multiplicador, sumar los productos parciales en Base B
  if (multiRow) {
    const finalRowIdx = 3 + qStr.length + 1;
    const prodPadded = prodStr.padStart(width, " ");
    let sumCarry = 0;

    // Construimos matriz de dígitos de productos parciales alineados
    const alignedPartials = partialRows.map((pr) => {
      const shifted =
        pr.qDigit === 0
          ? "0" + "0".repeat(pr.shift)
          : pr.partialStr + "0".repeat(pr.shift);
      return shifted.padStart(width, " ");
    });

    for (let p = 0; p < prodStr.length; p++) {
      const col = width - 1 - p;
      let colSum = sumCarry;
      const addends = [];
      for (let r = 0; r < alignedPartials.length; r++) {
        const ch = alignedPartials[r][col];
        const v = ch === " " ? 0 : charToVal(ch);
        colSum += v;
        if (ch !== " ") addends.push(valToChar(v));
      }
      const dOut = colSum % b;
      const nextCarry = Math.floor(colSum / b);
      const expectedCh = prodPadded[col];

      const addendsDisp =
        b === 6 ? addends.map((c) => tokensToDisplayString(c, "hex6")) : addends;

      steps.push({
        id: `mul-final-${p}`,
        kind: "result-digit",
        isPartialSum: true,
        isLeadCarry: addends.length === 0 && sumCarry > 0,
        addendChars: [...addends],
        carryIn: sumCarry,
        carryOut: nextCarry,
        row: finalRowIdx,
        col,
        power: p,
        rawDecimal: colSum,
        expectedVal: charToVal(expectedCh),
        expectedChar: expectedCh,
        story:
          nextCarry > 0
            ? `Suma piso ×${(BigInt(b) ** BigInt(p)).toString(10)} (${addendsDisp.join(" + ")}${sumCarry ? ` + ${sumCarry}` : ""} = ${colSum}₁₀): pon ${digitExplanationLabel(dOut, b)} y llevas ${digitExplanationLabel(nextCarry, b)}.`
            : `Suma piso ×${(BigInt(b) ** BigInt(p)).toString(10)} (${addendsDisp.join(" + ")}${sumCarry ? ` + ${sumCarry}` : ""} = ${colSum}₁₀): pon ${digitExplanationLabel(dOut, b)}.`,
        xray: `Suma parcial en Base ${b}: ${colSum}₁₀ = ${nextCarry}×${b} + ${dOut} → ${xrayBaseStr(valToChar(dOut), b)}.`,
        abacusAction: null,
      });

      sumCarry = nextCarry;
    }
  }

  return {
    op: "mul",
    symbol: "×",
    base: b,
    aBig: A,
    bBig: Q,
    resultBig: product,
    aStr,
    bStr: qStr,
    resultStr: prodStr,
    width,
    multiRow,
    partialRows,
    rows: {
      aRow: aPadded.split(""),
      bRow: qPadded.split(""),
    },
    steps,
  };
}

/**
 * Genera el Radar de Múltiplos (1·d .. (B-1)·d) en Base B para apoyar la división en casita.
 */
export function buildMultiplesRadar(divisorVal, base = 10) {
  const b = assertSupportedBase(base);
  const d = normalizeBigInt(divisorVal);
  const list = [];
  for (let k = 1; k < b; k++) {
    const prod = d * BigInt(k);
    list.push({
      factor: k,
      factorChar: valToChar(k),
      productBig: prod,
      productBaseStr: formatInBase(prod, b),
      productDecStr: prod.toString(10),
    });
  }
  return list;
}

/**
 * Planifica una División en Casita (divisor ⟌ dividendo) en Base B.
 * Soporta ambos modos:
 *   - mode = 'written' (Con resta escrita; por defecto en Octal y Hexadecimal)
 *   - mode = 'direct'  (Saltando pasos, estilo learning-arithmetics; toggle en vivo)
 */
export function planDivision(dividendVal, divisorVal, base = 10, options = {}) {
  const b = assertSupportedBase(base);
  const D = normalizeBigInt(dividendVal);
  const d = normalizeBigInt(divisorVal);
  const mode = options.mode === "direct" ? "direct" : "written";

  if (d === 0n) {
    return {
      op: "div",
      symbol: "÷",
      base: b,
      error: "DIV_BY_ZERO",
      dividendBig: D,
      divisorBig: 0n,
      steps: [],
    };
  }

  const quotientBig = D / d;
  const remainderBig = D % d;
  const dividendStr = formatInBase(D, b);
  const divisorStr = formatInBase(d, b);
  const quotientStr = formatInBase(quotientBig, b);
  const remainderStr = formatInBase(remainderBig, b);
  const radar = buildMultiplesRadar(d, b);

  const bigB = BigInt(b);
  const nCols = dividendStr.length;
  const steps = [];
  const visualRows = []; // Filas debajo del dividendo para renderizar el cuaderno

  // Caso especial: dividendo menor que el divisor (ej. 5 ÷ 8 -> cociente 0, resto 5)
  if (D < d) {
    const qCol = nCols - 1;
    const divLbl = strExplanationLabel(dividendStr, b);
    const dvrLbl = strExplanationLabel(divisorStr, b);
    steps.push({
      id: "div-q-0",
      kind: "quotient-digit",
      row: 0,
      col: qCol,
      expectedVal: 0,
      expectedChar: "0",
      partialBig: D,
      partialStr: dividendStr,
      story: `Como ${divLbl} es menor que ${dvrLbl}, cabe 0 veces: escribe ${digitExplanationLabel(0, b)} en el cociente.`,
      xray: `${D.toString(10)}₁₀ < ${d.toString(10)}₁₀ → cociente ${xrayBaseStr("0", b)}, sobran ${xrayBaseStr(dividendStr, b)}.`,
      abacusAction: null,
    });

    const remChars = dividendStr.split("");
    visualRows.push({ type: "remainder-final", workRow: 0, endCol: qCol, chars: remChars });
    for (let i = 0; i < remChars.length; i++) {
      const c = qCol - (remChars.length - 1) + i;
      steps.push({
        id: `div-rem-lt-${i}`,
        kind: "remainder-digit",
        isFinalRemainder: true,
        workRow: 0,
        col: c,
        expectedVal: charToVal(remChars[i]),
        expectedChar: remChars[i],
        story: `El resto final es ${divLbl}.`,
        xray: `Comprobación: ${divisorStr} × 0 + ${dividendStr} = ${dividendStr}.`,
        abacusAction: null,
      });
    }

    return {
      op: "div",
      symbol: "÷",
      base: b,
      mode,
      dividendBig: D,
      divisorBig: d,
      quotientBig,
      remainderBig,
      dividendStr,
      divisorStr,
      quotientStr,
      remainderStr,
      hlEndCol: nCols - 1,
      nCols,
      radar,
      visualRows,
      steps,
    };
  }

  // Agrupamiento inicial sin cero a la izquierda (igual que learning-arithmetics)
  let pos = 0;
  let partial = BigInt(charToVal(dividendStr[0]));
  while (partial < d && pos + 1 < nCols) {
    pos += 1;
    partial = partial * bigB + BigInt(charToVal(dividendStr[pos]));
  }
  const hlEndCol = pos;

  let workRowCounter = 0;
  let pendingDirectRow = null;

  while (pos < nCols) {
    const qDigit = Number(partial / d);
    const qChar = valToChar(qDigit);
    const prod = BigInt(qDigit) * d;
    const rem = partial - prod;
    const partialStr = formatInBase(partial, b);
    const prodStr = formatInBase(prod, b);
    const remStr = formatInBase(rem, b);
    const isLastCol = pos === nCols - 1;
    const shiftPower = nCols - 1 - pos;

    const dDisp = strExplanationLabel(divisorStr, b);
    const partDisp = strExplanationLabel(partialStr, b);
    const prodDisp = strExplanationLabel(prodStr, b);
    const remDisp = strExplanationLabel(remStr, b);

    // 1. Cifra del cociente arriba de `pos`
    const qStepId = `div-q-${pos}`;
    steps.push({
      id: qStepId,
      kind: "quotient-digit",
      row: 0,
      col: pos,
      expectedVal: qDigit,
      expectedChar: qChar,
      partialBig: partial,
      partialStr,
      divisorBig: d,
      story:
        qDigit === 0
          ? `Como ${partDisp} es menor que ${dDisp}, pon ${digitExplanationLabel(0, b)} arriba en el cociente.`
          : `¿Cuántas veces cabe ${dDisp} en ${partDisp}? Cabe ${digitExplanationLabel(qDigit, b)} (${digitExplanationLabel(qDigit, b)} × ${dDisp} da ${prodDisp}).`,
      xray: `${partial.toString(10)}₁₀ ÷ ${d.toString(10)}₁₀ → cabe ${qDigit} (${xrayBaseStr(qChar, b)} × ${xrayBaseStr(divisorStr, b)} = ${xrayBaseStr(prodStr, b)}), sobran ${xrayBaseStr(remStr, b)}.`,
      abacusAction:
        qDigit > 0 ? { mode: "div-step", shiftK: shiftPower, qDigit } : null,
    });

    if (mode === "written") {
      // Si qDigit === 0 tras haber bajado una cifra, no escribimos "- 0" ni una fila huérfana:
      // si quedan columnas bajamos la siguiente cifra tras `qStepId`; si es la última, cerramos el resto final.
      if (qDigit === 0 && visualRows.length > 0) {
        const prevRow = visualRows[visualRows.length - 1];
        if (!isLastCol) {
          const nextDigitChar = dividendStr[pos + 1];
          prevRow.bringDownCols.push({
            col: pos + 1,
            char: nextDigitChar,
            afterStepId: qStepId,
          });
          partial = rem * bigB + BigInt(charToVal(nextDigitChar));
          pos += 1;
          continue;
        } else {
          prevRow.type = "remainder-final";
          prevRow.finalBroughtCol = pos;
          pos += 1;
          continue;
        }
      }

      // Fila del múltiplo restado (- qDigit * d)
      if (qDigit > 0) {
        const prodRowIdx = workRowCounter++;
        const prodWidth = Math.max(prodStr.length, 1);
        const prodPadded = prodStr.padStart(prodWidth, "0");
        visualRows.push({
          type: "subtrahend",
          workRow: prodRowIdx,
          endCol: pos,
          chars: prodPadded.split(""),
        });

        for (let i = 0; i < prodPadded.length; i++) {
          const c = pos - (prodPadded.length - 1) + i;
          steps.push({
            id: `div-prod-${pos}-${i}`,
            kind: "subtrahend-digit",
            workRow: prodRowIdx,
            col: c,
            expectedVal: charToVal(prodPadded[i]),
            expectedChar: prodPadded[i],
            story: `Escribe el producto ${digitExplanationLabel(qDigit, b)} × ${dDisp} → ${prodDisp} debajo para restarlo.`,
            xray: `${qDigit} × ${d.toString(10)} = ${prod.toString(10)}₁₀ = ${xrayBaseStr(prodStr, b)}.`,
            abacusAction: null,
          });
        }
      }

      // Fila del resto parcial + bajada automática de la siguiente cifra (si existe)
      const remRowIdx = workRowCounter++;
      const remChars = remStr.split("");
      const lastRemStepId = `div-rem-${pos}-${remChars.length - 1}`;
      const bringDownCols = [];
      if (!isLastCol) {
        bringDownCols.push({
          col: pos + 1,
          char: dividendStr[pos + 1],
          afterStepId: lastRemStepId,
        });
      }
      visualRows.push({
        type: isLastCol ? "remainder-final" : "remainder-partial",
        workRow: remRowIdx,
        endCol: pos,
        chars: remChars,
        bringDownCols,
      });

      for (let i = 0; i < remChars.length; i++) {
        const c = pos - (remChars.length - 1) + i;
        steps.push({
          id: `div-rem-${pos}-${i}`,
          kind: "remainder-digit",
          isFinalRemainder: isLastCol,
          workRow: remRowIdx,
          col: c,
          expectedVal: charToVal(remChars[i]),
          expectedChar: remChars[i],
          story: isLastCol
            ? `Resta ${partDisp} − ${prodDisp} = ${remDisp}. ¡Ese es el resto final!`
            : `Resta ${partDisp} − ${prodDisp} = ${remDisp}; al terminar baja la siguiente cifra a su derecha.`,
          xray: `${partial.toString(10)}₁₀ − ${prod.toString(10)}₁₀ = ${rem.toString(10)}₁₀ (${xrayBaseStr(remStr, b)}).`,
          abacusAction: null,
        });
      }
    } else {
      // MODO DIRECTO («Saltando Pasos», fiel a learning-arithmetics)
      if (qDigit === 0 && pendingDirectRow !== null) {
        if (!isLastCol) {
          // Cero al cociente en la misma línea: baja la siguiente cifra tras escribir el 0 en el cociente
          pendingDirectRow.bringDownCols.push({
            col: pos + 1,
            char: dividendStr[pos + 1],
            afterStepId: qStepId,
          });
          partial = rem * bigB + BigInt(charToVal(dividendStr[pos + 1]));
          pos += 1;
          continue;
        } else {
          // Cero final al cociente: el resto final ya está bajado en la última fila activa
          pendingDirectRow.type = "remainder-final";
          pendingDirectRow.finalBroughtCol = pos;
          pos += 1;
          continue;
        }
      }

      const remRowIdx = workRowCounter++;
      const remChars = remStr.split("");
      const lastDirectRemId = `div-direct-rem-${pos}-${remChars.length - 1}`;
      const bringDownCols = [];
      if (!isLastCol) {
        bringDownCols.push({
          col: pos + 1,
          char: dividendStr[pos + 1],
          afterStepId: lastDirectRemId,
        });
      }
      const rowObj = {
        type: isLastCol ? "remainder-final" : "remainder-partial",
        workRow: remRowIdx,
        endCol: pos,
        chars: remChars,
        bringDownCols,
      };
      visualRows.push(rowObj);
      pendingDirectRow = rowObj;

      for (let i = 0; i < remChars.length; i++) {
        const c = pos - (remChars.length - 1) + i;
        steps.push({
          id: `div-direct-rem-${pos}-${i}`,
          kind: "remainder-digit",
          isFinalRemainder: isLastCol,
          workRow: remRowIdx,
          col: c,
          expectedVal: charToVal(remChars[i]),
          expectedChar: remChars[i],
          story: isLastCol
            ? `Resta mental: de ${digitExplanationLabel(qDigit, b)} × ${dDisp} (${prodDisp}) hasta ${partDisp} faltan ${remDisp} (resto final).`
            : `Resta mental: ${partDisp} − ${prodDisp} = ${remDisp}; pon la sobra y baja la siguiente cifra.`,
          xray: `Mental: ${xrayBaseStr(partialStr, b)} − ${xrayBaseStr(prodStr, b)} = ${xrayBaseStr(remStr, b)}.`,
          abacusAction: null,
        });
      }
    }

    if (!isLastCol) {
      partial = rem * bigB + BigInt(charToVal(dividendStr[pos + 1]));
    }
    pos += 1;
  }

  return {
    op: "div",
    symbol: "÷",
    base: b,
    mode,
    dividendBig: D,
    divisorBig: d,
    quotientBig,
    remainderBig,
    dividendStr,
    divisorStr,
    quotientStr,
    remainderStr,
    hlEndCol,
    nCols,
    radar,
    visualRows,
    steps,
  };
}

/**
 * Despachador unificado para los 7 sistemas numéricos ('2', 'geo4', 'bal3', 'hex6', '8', '10', '16').
 */
export function planSystemOperation(op, aVal, bVal, sysOrBase = "10", options = {}) {
  const sysId = resolveSystemId(sysOrBase);
  if (sysId === "bal3") {
    if (op === "add") return planBalancedAddition(aVal, bVal);
    if (op === "sub") return planBalancedSubtraction(aVal, bVal);
    if (op === "mul") return planBalancedMultiplication(aVal, bVal);
    if (op === "div") return planBalancedDivision(aVal, bVal, options);
    throw new Error(`Operación desconocida: ${op}`);
  }

  const numBase = getSystemSpec(sysId).radix;
  let plan;
  if (op === "add") plan = planAddition(aVal, bVal, numBase);
  else if (op === "sub") plan = planSubtraction(aVal, bVal, numBase);
  else if (op === "mul") plan = planMultiplication(aVal, bVal, numBase);
  else if (op === "div") plan = planDivision(aVal, bVal, numBase, options);
  else throw new Error(`Operación desconocida: ${op}`);

  plan.systemId = sysId;
  return plan;
}
