/**
 * balanced-ternary.js
 * Planificadores de cuaderno (+, − con volteo, × sin acarreo parcial y casita ÷)
 * para Trinario Balanceado (bal3: T = ↓ = -1, 0 = • = 0, 1 = ↑ = +1), con
 * narración sin spoilers (`prompt` → `hint` → `story`).
 */

import { tokensToDisplayString } from "./numeral-systems.js";
import {
  BalancedSeesawEngine,
  balancedDivisionLadder,
  decomposeBal3Floors,
  flipBal3Tokens,
  formatBal3,
  normalizeSignedBigInt,
  parseBal3,
  simulateBalancedAbacus,
  tokenToTritVal,
  tritGlyphLabel,
  tritValToToken,
} from "./bal3-abacus.js";

export {
  BalancedSeesawEngine,
  balancedDivisionLadder,
  decomposeBal3Floors,
  flipBal3Tokens,
  formatBal3,
  normalizeSignedBigInt,
  parseBal3,
  simulateBalancedAbacus,
  tokenToTritVal,
  tritGlyphLabel,
  tritValToToken,
};

export function addColBalanced(rawSum) {
  const d = (((rawSum + 1) % 3) + 3) % 3 - 1;
  const carryOut = (rawSum - d) / 3;
  return { digit: d, carryOut };
}

function buildBalancedSumSteps(
  aTokens,
  bTokens,
  width,
  resultRowIdx,
  carryRowIdx,
  stepPrefix = "bal-sum",
  emitAbacus = true
) {
  const aPad = aTokens.padStart(width, " ");
  const bPad = bTokens.padStart(width, " ");
  const maxCols = Math.max(aTokens.length, bTokens.length);
  const steps = [];
  let carry = 0;

  for (let p = 0; p < maxCols; p++) {
    const col = width - 1 - p;
    const weightDec = (3n ** BigInt(p)).toString(10);
    const nextWeightDec = (3n ** BigInt(p + 1)).toString(10);
    const da = aPad[col] === " " ? 0 : tokenToTritVal(aPad[col]);
    const db = bPad[col] === " " ? 0 : tokenToTritVal(bPad[col]);
    const raw = da + db + carry;
    const { digit, carryOut } = addColBalanced(raw);
    const dTok = tritValToToken(digit);

    const carryInTxt = carry !== 0 ? ` + acarreo ${tritGlyphLabel(carry)}` : "";
    const prompt = `Piso ×${weightDec}: combina ${tritGlyphLabel(da)} y ${tritGlyphLabel(db)}${carryInTxt}. ¿Qué flecha queda en este piso?`;
    const hint =
      carryOut !== 0
        ? `La suma vale ${raw} (sale de [−1, +1]): el balancín se voltea al lado opuesto y manda un impulso de 3 unidades al piso ×${nextWeightDec}.`
        : `La suma vale ${raw} y cabe directo en un solo tope del balancín (−1, 0 o +1) sin voltearse.`;
    const story =
      carryOut !== 0
        ? `Piso ×${weightDec}: ${tritGlyphLabel(da)} + ${tritGlyphLabel(db)}${carryInTxt} = ${raw}. Equivale a ${carryOut}×3 + (${digit}): pon ${tritGlyphLabel(digit)} y pasa ${carryOut > 0 ? "+1 ↑" : "−1 ↓"} al piso ×${nextWeightDec}.`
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
      prompt,
      hint,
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
          prompt: `El balancín del piso ×${weightDec} se volteó: anota el acarreo firmado arriba del piso ×${nextWeightDec}.`,
          hint: `Como la suma fue ${raw > 0 ? "positiva (+2)" : "negativa (−2)"}, cae una canica del mismo signo hacia ×${nextWeightDec}.`,
          story: `Anota la pastilla de acarreo ${carryOut > 0 ? "+1 (↑)" : "−1 (↓)"} arriba del piso ×${nextWeightDec}.`,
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
          prompt: `Baja el acarreo que cayó del último piso para abrir el piso ×${(3n ** BigInt(maxCols)).toString(10)}.`,
          hint: `El impulso que salió del piso anterior entra intacto al nuevo piso ×${(3n ** BigInt(maxCols)).toString(10)}.`,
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
    prompt: "En Trinario Balanceado restar es invertir las flechas de abajo (↑ ↔ ↓) para convertir la resta en suma.",
    hint: "Pulsa el botón «¡Voltear flechas de abajo!» (o Enter) para cambiar el signo del sustraendo y del registro M.",
    story: "En Trinario Balanceado restar es girar al revés cada flecha de abajo (↑ ↔ ↓) y luego sumar. Pulsa «¡Voltear flechas!».",
    xray: `${A}₁₀ − (${B}₁₀) = ${A}₁₀ + (${-B}₁₀). Voltear ${tokensToDisplayString(bStr, "bal3")} da ${tokensToDisplayString(negBStr, "bal3")}.`,
    abacusAction: { mode: "flip-m" },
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
          prompt: "Uno de los factores está en equilibrio neutro (•). ¿Qué queda al multiplicar por cero?",
          hint: "Multiplicar por • (0) siempre deja el producto en equilibrio neutro.",
          story: "Multiplicar por • (0) deja todo en equilibrio: escribe •.",
          xray: `${A}₁₀ × ${Q}₁₀ = 0₁₀.`,
          abacusAction: null,
        },
      ],
    };
  }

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
      const origCh = aStr[aStr.length - 1 - i];
      const origV = tokenToTritVal(origCh);
      const col = tempWidth - 1 - sp.shift - i;
      const aCol = tempWidth - 1 - i;
      const qCol = tempWidth - 1 - sp.shift;
      const prompt =
        sp.qTrit === 1
          ? `Multiplica ${tritGlyphLabel(origV)} por ↑ (+1) en esta fila parcial.`
          : `Multiplica ${tritGlyphLabel(origV)} por ↓ (−1) en esta fila parcial.`;
      const hint =
        sp.qTrit === 1
          ? "Multiplicar por ↑ (+1) deja la flecha original tal como está, sin acarreo."
          : "Multiplicar por ↓ (−1) invierte el sentido de la flecha original (↑ ↔ ↓).";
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
        prompt,
        hint,
        story: ruleExplain,
        xray: `(${sp.qTrit}) × piso 3^${i} → ${v}.`,
        abacusAction:
          i === sp.partialStr.length - 1
            ? { mode: "mul-shift", shiftK: sp.shift, count: sp.qTrit }
            : null,
      });
    }
  }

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
        null,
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
      prompt: `Compara el dividendo ${tokensToDisplayString(dividendStr, "bal3")} con el divisor ${tokensToDisplayString(divisorStr, "bal3")}. ¿Cuántas veces cabe?`,
      hint: `Como ${D}₁₀ < ${d}₁₀, ya está dentro del resto final sin quitar nada.`,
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
        prompt: "Anota el resto final de la división.",
        hint: `Como el cociente fue •, sobra el dividendo completo (${tokensToDisplayString(remainderStr, "bal3")}).`,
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
      prompt: `Piso ×${pow3}: restante actual ${dRest}₁₀. Elige ↑, • o ↓ para que el nuevo resto quede dentro de [${minReach}, ${maxReachExcl - 1n}].`,
      hint: `Mira la Balanza de Alcance a la derecha: solo una de las tres opciones deja el restante dentro del rango [${minReach}, ${maxReachExcl - 1n}].`,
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
              prompt: `Anota el ajuste del divisor en este piso (con signo ${qTrit > 0 ? "−" : "+"}).`,
              hint: `Copia aquí la representación de ${d}₁₀ (${tokensToDisplayString(multStr, "bal3")}) alineada al piso ×${pow3}.`,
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
            prompt: "Escribe el resto final euclidiano debajo de la última cuenta.",
            hint: `El sobrante final después de cerrar la columna ×1 es ${nextRest}₁₀.`,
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
