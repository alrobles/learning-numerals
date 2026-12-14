/**
 * diagnostics.js
 * Diagnóstico pedagógico específico para los 7 sistemas numéricos:
 * Binario (2), Base 4 Geométrica (geo4), Trinario Balanceado (bal3),
 * Base 6 Hexal (hex6), Octal (8), Decimal (10) y Hexadecimal (16).
 */

import { BASE_META, charToVal, formatInBase, valToChar } from "./radix-core.js";
import {
  GEO4_GLYPHS,
  HEP7_GLYPHS,
  HEX6_GLYPHS,
  formatHex6,
  getSystemSpec,
  resolveSystemId,
  tokensToDisplayString,
} from "./numeral-systems.js";
import { tokenToTritVal, tritGlyphLabel } from "./balanced-ternary.js";

export function diagnoseOutOfBaseKey(rawKey, sysOrBase) {
  const sysId = resolveSystemId(sysOrBase);
  const ch = String(rawKey).toUpperCase();

  if (sysId === "bal3") {
    return {
      title: `«${ch}» no es una flecha de Trinario Balanceado`,
      message:
        "Aquí cada posición solo usa 3 símbolos: flecha arriba ↑ (tecla ↑ o 1), punto • (Espacio o 0) y flecha abajo ↓ (tecla ↓ o T).",
    };
  }

  if (sysId === "hex6") {
    if (/^[0-5]$/.test(ch)) {
      const g = HEX6_GLYPHS[ch];
      return {
        title: `«${ch}» es cifra arábiga: en Base 6 Hexal usamos letras A–F`,
        message: `En este reloj el valor ${g.val} se escribe con la letra ${g.text} (A=0, B=1, C=2, D=3, E=4, F=5). ¡Pulsa la tecla ${g.text}!`,
      };
    }
    if (/^[6-9]$/.test(ch)) {
      const v = Number(ch);
      const asHex6 = formatHex6(BigInt(v));
      return {
        title: `«${ch}» supera las 6 caras de Base 6 Hexal (A–F)`,
        message: `Las ruedas solo tienen 6 letras (A=0 a F=5). El valor ${v} llena una vuelta de 6 y se escribe ${asHex6}₆.`,
      };
    }
    return {
      title: `«${ch}» no existe en Base 6 Hexal (A–F)`,
      message:
        "Solo existen 6 letras: A (0), B (1), C (2), D (3), E (4) y F (5) —las mismas 6 letras que en Hexadecimal valen 10 a 15.",
    };
  }

  if (sysId === "hep7") {
    const v = charToVal(ch);
    if (v >= 7 && v <= 9) {
      const as7 = tokensToDisplayString(formatInBase(v, 7), "hep7");
      return {
        title: `«${ch}» supera los 7 bloques de Base 7 Arcoíris`,
        message: `Solo existen el bloque Transparente (0) y 6 colores (Rojo=1 … Violeta=6). ${v} unidades forman ${as7}₇.`,
      };
    }
    return {
      title: `«${ch}» no es una tecla de Base 7 Arcoíris`,
      message: "Haz clic en los 7 cuadros grandes, usa la fila Q–W–E–R–T–Y–U (o 0–6) o gira la rueda del ratón.",
    };
  }

  const numBase = getSystemSpec(sysId).radix;
  const v = charToVal(ch);
  if (v < 0 || v < numBase) return null;

  const asInBase = formatInBase(v, numBase);
  const displayStr = sysId === "geo4" ? `${tokensToDisplayString(asInBase, "geo4")} (${asInBase}₄)` : `${asInBase}${BASE_META[numBase].sub}`;
  return {
    title: `La tecla «${ch}» no cabe en una rueda de ${BASE_META[numBase].name}`,
    message: `Las ruedas solo tienen ${numBase} posiciones (0 a ${BASE_META[numBase].maxDigitChar}). El valor ${v} llena una vuelta y se escribe ${displayStr}.`,
  };
}

export function diagnoseWrongStep(step, typedChar, sysOrBase) {
  const sysId = resolveSystemId(sysOrBase);
  const ch = String(typedChar).toUpperCase();

  if (sysId === "bal3") {
    const typedTrit = tokenToTritVal(ch);
    if (typedTrit === null) return diagnoseOutOfBaseKey(ch, "bal3");

    // Signo invertido (puso ↑ en vez de ↓ o viceversa)
    if (step.expectedVal !== 0 && typedTrit === -step.expectedVal) {
      return {
        title: "Pusiste la flecha del lado opuesto",
        message: `Elegiste ${tritGlyphLabel(typedTrit)}, pero aquí toca ${tritGlyphLabel(step.expectedVal)}. ${step.story}`,
      };
    }

    // Diagnóstico con el Termómetro de Cercanía en casita bal3
    if (step.kind === "quotient-digit" && step.thermometer) {
      const cand = step.thermometer.candidates.find((c) => c.q === typedTrit);
      if (cand) {
        return {
          title: "Ese trit deja un resto fuera del alcance de los pisos restantes",
          message: `Con ${tritGlyphLabel(typedTrit)} quedarían ${cand.remAfter}₁₀, fuera del intervalo alcanzable [${step.thermometer.minReach}, ${step.thermometer.maxReachExcl - 1n}].`,
        };
      }
    }

    return {
      title: "Revisa el equilibrio de este piso",
      message: step.hint || step.prompt || step.story,
    };
  }

  const base = getSystemSpec(sysId).radix;
  const typedVal = charToVal(ch);
  const expectedVal = step.expectedVal;

  if (typedVal < 0 || typedVal >= base) {
    return diagnoseOutOfBaseKey(ch, sysId);
  }

  // 1. Reflejo decimal al sumar o multiplicar en bases distintas de 10
  if (
    (step.kind === "result-digit" || step.kind === "partial-digit") &&
    typeof step.rawDecimal === "number"
  ) {
    const decOnes = step.rawDecimal % 10;
    if (base !== 10 && typedVal === decOnes && typedVal !== expectedVal) {
      if (base === 16 && step.rawDecimal >= 10 && step.rawDecimal < 16) {
        return {
          title: "¡Ojo! Calculaste como en Base 10",
          message: `Obtuviste ${step.rawDecimal} canicas: en Base 16 caben hasta 15 en una sola rueda sin acarreo. Usa la letra ${valToChar(step.rawDecimal)}.`,
        };
      }
      const expLabel =
        sysId === "geo4"
          ? `${GEO4_GLYPHS[valToChar(expectedVal)].text} (${expectedVal})`
          : sysId === "hex6"
          ? `${HEX6_GLYPHS[valToChar(expectedVal)].text} (${expectedVal})`
          : sysId === "hep7"
          ? `${HEP7_GLYPHS[valToChar(expectedVal)].text} (${expectedVal})`
          : valToChar(expectedVal);
      return {
        title: `Agrupaste de 10 en 10, pero estás en ${BASE_META[base].name}`,
        message: `Tienes ${step.rawDecimal} canicas: agrúpalas de ${base} en ${base} (${Math.floor(step.rawDecimal / base)}×${base} + ${expectedVal} → pon ${expLabel}).`,
      };
    }
  }

  // 2. Diagnóstico de resta por compensación («sumarle +1 al sustraendo»)
  if (step.subCarryIn === 1 && typeof step.da === "number" && typeof step.db === "number") {
    const withoutPlusOne = (step.da - step.db + base) % base;
    if (typedVal === withoutPlusOne && typedVal !== expectedVal) {
      return {
        title: "¡Faltó sumarle +1 al sustraendo!",
        message: `En la columna anterior sumaste +${base} arriba, así que aquí el sustraendo sube +1 (${step.db} + 1 = ${step.effectiveSub} → calcula ${step.effectiveTop} − ${step.effectiveSub}).`,
      };
    }
  }

  if (step.borrowed && typeof step.da === "number" && typeof step.effectiveSub === "number") {
    const invertedDiff = step.effectiveSub - step.da;
    if (invertedDiff >= 0 && invertedDiff < base && typedVal === invertedDiff && typedVal !== expectedVal) {
      return {
        title: "No restes el de arriba al de abajo",
        message: `Suma +${base} al de arriba (${step.effectiveTop} − ${step.effectiveSub}) y recuerda sumarle +1 al sustraendo de la columna izquierda.`,
      };
    }
  }

  // 3. Diagnóstico específico para cociente en casita (÷)
  if (step.kind === "quotient-digit" && step.divisorBig) {
    if (typedVal > expectedVal) {
      const triedProd = BigInt(typedVal) * step.divisorBig;
      return {
        title: "Te pasaste del dividendo parcial",
        message: `${tokensToDisplayString(ch, sysId)} × ${tokensToDisplayString(formatInBase(step.divisorBig, base), sysId)} da ${tokensToDisplayString(formatInBase(triedProd, base), sysId)}${BASE_META[base].sub}, mayor que ${tokensToDisplayString(step.partialStr, sysId)}${BASE_META[base].sub}.`,
      };
    }
    if (typedVal < expectedVal) {
      return {
        title: "Todavía cabe al menos una vez más",
        message: `Con ${tokensToDisplayString(ch, sysId)} te sobraría demasiado. Busca un múltiplo más cercano sin pasarte.`,
      };
    }
  }

  return {
    title: "Revisa esta celda",
    message: step.hint || step.prompt || step.story,
  };
}
