/**
 * arithmetic-steps.js
 * Planificadores deterministas de cuaderno paso a paso para Suma (+), Resta (−),
 * Multiplicación (×) y División en casita (÷ escrita o directa saltando pasos)
 * con narración sin spoilers (`prompt` → `hint` → `story`).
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
  HEP7_GLYPHS,
  HEX6_GLYPHS,
  getHep7TokenTitle,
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
import {
  GravityAbacusEngine,
  applyAbacusStepAction,
  simulateGravityAbacus,
  syncAbacusToPlanProgress,
} from "./abacus-engine.js";
import { buildMultiplesRadar, planDivision } from "./division-planners.js";

export {
  GravityAbacusEngine,
  applyAbacusStepAction,
  buildMultiplesRadar,
  planDivision,
  simulateGravityAbacus,
  syncAbacusToPlanProgress,
};

let _planHep7Skin = "color";

function digitExplanationLabel(val, base) {
  const ch = valToChar(val);
  if (base === 7 && HEP7_GLYPHS[ch]) return `${getHep7TokenTitle(ch, _planHep7Skin)} (${val})`;
  if (base === 6 && HEX6_GLYPHS[ch]) return `${HEX6_GLYPHS[ch].text} (${val})`;
  if (base === 16 && val >= 10) return `${ch} (${val})`;
  if (base === 4 && GEO4_GLYPHS[ch]) return `[${GEO4_GLYPHS[ch].text}] (${val}₄)`;
  return ch;
}

function strExplanationLabel(str, base) {
  if (base === 7) return `${tokensToDisplayString(str, "hep7", _planHep7Skin)}₇`;
  if (base === 6) return `${tokensToDisplayString(str, "hex6")}₆`;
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
  if (base === 7) return `${tokensToDisplayString(str, "hep7", _planHep7Skin)}₇`;
  if (base === 6) return `${tokensToDisplayString(str, "hex6")}₆`;
  return `${str}${BASE_META[base].sub}`;
}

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

  const width = Math.max(aStrRaw.length, bStrRaw.length) + 1;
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

    const prompt = `Piso ×${floorDec}: suma ${aLbl} + ${bLbl}${carryTxt}. ¿Qué cifra queda en esta rueda?`;
    const hint =
      nextCarry > 0
        ? `Juntas ${raw} unidades en total: la rueda da la vuelta al llegar a ${b} y deja caer acarreo al piso ×${nextFloorDec}.`
        : `Juntas ${raw} unidades: no alcanza ${b}, así que cabe todo en esta sola rueda sin acarreo.`;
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
      prompt,
      hint,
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
          prompt: `Cayó acarreo desde el piso ×${floorDec}: anótalo arriba del piso ×${nextFloorDec}.`,
          hint: `Cuenta cuántos paquetes completos de ${b} se llenaron en el piso anterior.`,
          story: `Anota ${digitExplanationLabel(nextCarry, b)} de acarreo arriba del piso ×${nextFloorDec} (la canica que cayó al siguiente piso).`,
          xray: `1 paquete de ${b}^${p + 1} pasa a la columna izquierda.`,
          abacusAction: null,
        });
      } else {
        const leadFloorDec = (BigInt(b) ** BigInt(maxOperandCols)).toString(10);
        steps.push({
          id: `sum-overflow`,
          kind: "result-digit",
          row: 3,
          col: 0,
          power: maxOperandCols,
          expectedVal: nextCarry,
          expectedChar: valToChar(nextCarry),
          prompt: `El acarreo del último piso abre una columna nueva (×${leadFloorDec}). ¿Qué cifra baja ahí?`,
          hint: `La canica que salió del último piso entra directo al nuevo piso ×${leadFloorDec}.`,
          story: `Baja ${digitExplanationLabel(nextCarry, b)} de acarreo final al nuevo piso ×${leadFloorDec}.`,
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
 * Planifica una Resta (−) columnar por compensación («sumarle +1 al sustraendo») en Base B (A >= M).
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

  const steps = [];
  const subtrahendCarries = [];
  let carrySub = 0;

  for (let p = 0; p < width; p++) {
    const col = width - 1 - p;
    const da = aDigits[col];
    const db = bPadded[col] === " " ? 0 : charToVal(bPadded[col]);
    const subCarryIn = carrySub;
    const effectiveSub = db + subCarryIn;
    const borrowed = da < effectiveSub;
    const effectiveTop = borrowed ? da + b : da;
    const subCarryOut = borrowed ? 1 : 0;

    if (subCarryIn > 0) {
      subtrahendCarries.push({ col, db, effectiveSub });
    }

    const resDigit = effectiveTop - effectiveSub;
    const resCh = valToChar(resDigit);
    const floorDec = (BigInt(b) ** BigInt(p)).toString(10);

    const daLbl = digitExplanationLabel(da, b);
    const dbLbl = digitExplanationLabel(db, b);
    const resLbl = digitExplanationLabel(resDigit, b);
    const plusOneLbl = digitExplanationLabel(1, b);
    const effSubLbl =
      effectiveSub < b
        ? digitExplanationLabel(effectiveSub, b)
        : `${strExplanationLabel("10", b)} (${b})`;

    const prompt =
      subCarryIn > 0
        ? `Piso ×${floorDec}: arriba hay ${daLbl} y abajo ${dbLbl} más +1 al sustraendo. ¿Qué diferencia queda?`
        : `Piso ×${floorDec}: compara arriba ${daLbl} con el sustraendo ${dbLbl} y calcula la diferencia.`;

    const hint = borrowed
      ? `Como ${da} < ${effectiveSub}, suma +${b} arriba (${effectiveTop} − ${effectiveSub}) y recuerda sumarle +1 al sustraendo de la columna izquierda.`
      : subCarryIn > 0
      ? `Con el +1 que llevabas abajo, el sustraendo vale ${effectiveSub}; arriba (${da}) alcanza directo sin llevar +1 a la izquierda.`
      : `Arriba alcanza directo (${da} ≥ ${db}): resta sin llevar +1 al siguiente sustraendo.`;

    let story = "";
    if (subCarryIn === 0 && !borrowed) {
      story = `Piso ×${floorDec}: ${daLbl} − ${dbLbl} = ${resLbl} directo (no sumas +1 al siguiente sustraendo).`;
    } else if (subCarryIn === 0 && borrowed) {
      story = `Piso ×${floorDec}: como ${daLbl} es menor que ${dbLbl}, suma +${b} arriba (${effectiveTop} − ${db} = ${resDigit} → pon ${resLbl}) y súmale +1 (${plusOneLbl}) al sustraendo de la izquierda.`;
    } else if (subCarryIn > 0 && !borrowed) {
      story = `Piso ×${floorDec}: súmale +1 al sustraendo (${dbLbl} + ${plusOneLbl} = ${effSubLbl}) y resta ${daLbl} − ${effSubLbl} = ${resLbl}.`;
    } else {
      story = `Piso ×${floorDec}: súmale +1 al sustraendo (${dbLbl} + ${plusOneLbl} = ${effSubLbl}); como arriba hay ${daLbl}, suma +${b} arriba (${effectiveTop} − ${effectiveSub} = ${resDigit} → pon ${resLbl}) y súmale +1 al sustraendo izquierdo.`;
    }

    const xraySubPart = subCarryIn > 0 ? `(${db} + 1 = ${effectiveSub}₁₀)` : `${db}₁₀`;
    const xray = borrowed
      ? `Compensación Base ${b}: (${da} + ${b} = ${effectiveTop}₁₀) − ${xraySubPart} = ${resDigit}₁₀ (${xrayBaseStr(resCh, b)}) y +1 al sustraendo izquierdo.`
      : `${da}₁₀ − ${xraySubPart} = ${resDigit}₁₀ (${xrayBaseStr(resCh, b)}).`;

    steps.push({
      id: `sub-d-${p}`,
      kind: "result-digit",
      row: 3,
      col,
      power: p,
      expectedVal: resDigit,
      expectedChar: resCh,
      da,
      db,
      subCarryIn,
      subCarryOut,
      effectiveSub,
      borrowed,
      effectiveTop,
      prompt,
      hint,
      story,
      xray,
      abacusAction: { mode: "sub", level: p, amount: db },
    });

    carrySub = subCarryOut;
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
    subtrahendCarries,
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
    steps.push({
      id: `mul-zero`,
      kind: "result-digit",
      row: 3,
      col: width - 1,
      power: 0,
      expectedVal: 0,
      expectedChar: "0",
      prompt: "Uno de los factores vale cero. ¿Qué queda en el acumulador al multiplicar por cero?",
      hint: "Multiplicar cualquier cantidad por cero deja cero unidades.",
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
        prompt: `La cifra multiplicadora en ${b}^${k} vale cero. ¿Qué cifra se anota en esta fila desplazada?`,
        hint: "Multiplicar toda la fila de arriba por cero deja cero en esa posición.",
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

      const prompt = `Multiplica ${digitExplanationLabel(qDigit, b)} × ${digitExplanationLabel(da, b)}${carry ? ` y suma ${carry} que llevas` : ""}. ¿Qué cifra anotas aquí?`;
      const hint =
        nextCarry > 0
          ? `El producto total es ${raw} unidades: agrúpalas de ${b} en ${b} (sobran unidades para la rueda y el resto se lleva).`
          : `El producto vale ${raw} unidades y cabe completo en una sola rueda (< ${b}).`;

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
        prompt,
        hint,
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
        prompt: "Terminaste la fila: baja el acarreo pendiente al frente del producto parcial.",
        hint: `La insignia «llevas» marca cuántas unidades quedaron pendientes al frente de la fila.`,
        story: `Baja el acarreo ${digitExplanationLabel(carry, b)} al frente de este producto parcial.`,
        xray: `Acarreo final del producto parcial = ${xrayBaseStr(valToChar(carry), b)}.`,
        abacusAction: null,
      });
    }
  }

  if (multiRow) {
    const finalRowIdx = 3 + qStr.length + 1;
    const prodPadded = prodStr.padStart(width, " ");
    let sumCarry = 0;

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
        b === 6
          ? addends.map((c) => tokensToDisplayString(c, "hex6"))
          : b === 7
          ? addends.map((c) => tokensToDisplayString(c, "hep7", _planHep7Skin))
          : addends;
      const floorDec = (BigInt(b) ** BigInt(p)).toString(10);
      const isLeadOnly = addends.length === 0 && sumCarry > 0;

      const prompt = isLeadOnly
        ? `Baja el acarreo de la suma al piso ×${floorDec}.`
        : `Suma el piso ×${floorDec} (${addendsDisp.join(" + ")}${sumCarry ? ` + ${sumCarry} que llevas` : ""}).`;
      const hint =
        nextCarry > 0
          ? `La suma da ${colSum} unidades: agrupa de ${b} en ${b} (el residuo queda en la columna y llevas el cociente).`
          : `La suma vale ${colSum} unidades (< ${b}), así que no genera acarreo.`;

      steps.push({
        id: `mul-final-${p}`,
        kind: "result-digit",
        isPartialSum: true,
        isLeadCarry: isLeadOnly,
        addendChars: [...addends],
        carryIn: sumCarry,
        carryOut: nextCarry,
        row: finalRowIdx,
        col,
        power: p,
        rawDecimal: colSum,
        expectedVal: charToVal(expectedCh),
        expectedChar: expectedCh,
        prompt,
        hint,
        story:
          nextCarry > 0
            ? `Suma piso ×${floorDec} (${addendsDisp.join(" + ")}${sumCarry ? ` + ${sumCarry}` : ""} = ${colSum}₁₀): pon ${digitExplanationLabel(dOut, b)} y llevas ${digitExplanationLabel(nextCarry, b)}.`
            : `Suma piso ×${floorDec} (${addendsDisp.join(" + ")}${sumCarry ? ` + ${sumCarry}` : ""} = ${colSum}₁₀): pon ${digitExplanationLabel(dOut, b)}.`,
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
  _planHep7Skin = options.skin || "color";
  let plan;
  try {
    if (op === "add") plan = planAddition(aVal, bVal, numBase);
    else if (op === "sub") plan = planSubtraction(aVal, bVal, numBase);
    else if (op === "mul") plan = planMultiplication(aVal, bVal, numBase);
    else if (op === "div") plan = planDivision(aVal, bVal, numBase, options);
    else throw new Error(`Operación desconocida: ${op}`);
  } finally {
    _planHep7Skin = "color";
  }

  plan.systemId = sysId;
  return plan;
}
