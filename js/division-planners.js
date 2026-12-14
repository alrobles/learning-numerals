/**
 * division-planners.js
 * Radar de múltiplos y planificadores de división en casita (divisor ⟌ dividendo)
 * en bases sin signo (2, geo4, hex6, 8, 10, 16) con modos escrita y directa.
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
  tokensToDisplayString,
} from "./numeral-systems.js";

function digitExplanationLabel(val, base, skin = "color") {
  const ch = valToChar(val);
  if (base === 7 && HEP7_GLYPHS[ch]) return `${getHep7TokenTitle(ch, skin)} (${val})`;
  if (base === 6 && HEX6_GLYPHS[ch]) return `${HEX6_GLYPHS[ch].text} (${val})`;
  if (base === 16 && val >= 10) return `${ch} (${val})`;
  if (base === 4 && GEO4_GLYPHS[ch]) return `[${GEO4_GLYPHS[ch].text}] (${val}₄)`;
  return ch;
}

function strExplanationLabel(str, base, skin = "color") {
  if (base === 7) return `${tokensToDisplayString(str, "hep7", skin)}₇`;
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

function xrayBaseStr(str, base, skin = "color") {
  if (base === 7) return `${tokensToDisplayString(str, "hep7", skin)}₇`;
  if (base === 6) return `${tokensToDisplayString(str, "hex6")}₆`;
  return `${str}${BASE_META[base].sub}`;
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
  const visualRows = [];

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
      divisorBig: d,
      prompt: `Compara ${divLbl} con el divisor ${dvrLbl}. ¿Cuántas veces cabe arriba en el cociente?`,
      hint: `Como el dividendo es menor que el divisor (${D}₁₀ < ${d}₁₀), no alcanza ni una sola vez.`,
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
        prompt: "Escribe la cifra del resto final que queda sin repartir.",
        hint: `Como cupo cero veces, sobra todo el dividendo original (${divLbl}).`,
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
      prompt: `¿Cuántas veces cabe ${dDisp} dentro de ${partDisp} sin pasarse?`,
      hint:
        qDigit === 0
          ? `Fíjate que ${partDisp} es menor que ${dDisp}: no cabe ni 1 vez.`
          : `Busca en la Escalera de Múltiplos (a la derecha) el mayor múltiplo de ${dDisp} que sea ≤ ${partDisp}.`,
      story:
        qDigit === 0
          ? `Como ${partDisp} es menor que ${dDisp}, pon ${digitExplanationLabel(0, b)} arriba en el cociente.`
          : `¿Cuántas veces cabe ${dDisp} en ${partDisp}? Cabe ${digitExplanationLabel(qDigit, b)} (${digitExplanationLabel(qDigit, b)} × ${dDisp} da ${prodDisp}).`,
      xray: `${partial.toString(10)}₁₀ ÷ ${d.toString(10)}₁₀ → cabe ${qDigit} (${xrayBaseStr(qChar, b)} × ${xrayBaseStr(divisorStr, b)} = ${xrayBaseStr(prodStr, b)}), sobran ${xrayBaseStr(remStr, b)}.`,
      abacusAction:
        qDigit > 0 ? { mode: "div-step", shiftK: shiftPower, qDigit } : null,
    });

    if (mode === "written") {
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
            prompt: `Anota debajo el múltiplo (${digitExplanationLabel(qDigit, b)} × ${dDisp}) para restarlo.`,
            hint: `Multiplica ${digitExplanationLabel(qDigit, b)} por el divisor ${dDisp} y escribe cada cifra en su columna.`,
            story: `Escribe el producto ${digitExplanationLabel(qDigit, b)} × ${dDisp} → ${prodDisp} debajo para restarlo.`,
            xray: `${qDigit} × ${d.toString(10)} = ${prod.toString(10)}₁₀ = ${xrayBaseStr(prodStr, b)}.`,
            abacusAction: null,
          });
        }
      }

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
          prompt: isLastCol
            ? `Resta ${partDisp} − ${prodDisp} para obtener el resto final.`
            : `Resta ${partDisp} − ${prodDisp} para calcular lo que sobra en este paso.`,
          hint: `Calcula la diferencia en Base ${b} (${partial.toString(10)} − ${prod.toString(10)} en unidades).`,
          story: isLastCol
            ? `Resta ${partDisp} − ${prodDisp} = ${remDisp}. ¡Ese es el resto final!`
            : `Resta ${partDisp} − ${prodDisp} = ${remDisp}; al terminar baja la siguiente cifra a su derecha.`,
          xray: `${partial.toString(10)}₁₀ − ${prod.toString(10)}₁₀ = ${rem.toString(10)}₁₀ (${xrayBaseStr(remStr, b)}).`,
          abacusAction: null,
        });
      }
    } else {
      if (qDigit === 0 && pendingDirectRow !== null) {
        if (!isLastCol) {
          pendingDirectRow.bringDownCols.push({
            col: pos + 1,
            char: dividendStr[pos + 1],
            afterStepId: qStepId,
          });
          partial = rem * bigB + BigInt(charToVal(dividendStr[pos + 1]));
          pos += 1;
          continue;
        } else {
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
          prompt: isLastCol
            ? `Calcula mentalmente cuánto falta de ${prodDisp} hasta ${partDisp} (resto final).`
            : `Resta mentalmente ${partDisp} − ${prodDisp} y anota la sobra.`,
          hint: `Saltando pasos: resta mentalmente ${partial.toString(10)} − ${prod.toString(10)} y exprésalo en Base ${b}.`,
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
