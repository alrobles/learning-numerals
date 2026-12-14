/**
 * radix-core.js
 * Motor puro de conversión posicional, pisos de potencias, escalera euclidiana
 * y acoplamiento de bits (tríadas octales 2^3=8 y nibbles hexadecimales 2^4=16).
 * Cero dependencias externas; aritmética exacta sobre BigInt.
 */

export const DIGITS = "0123456789ABCDEF";
export const SUPPORTED_BASES = [2, 4, 6, 7, 8, 10, 16];

export const BASE_META = {
  2: {
    base: 2,
    name: "Binario",
    short: "BIN",
    sub: "₂",
    prefix: "0b",
    maxDigitChar: "1",
    wheelName: "Trinquete T de 2 dientes (0–1)",
    packNoun: "par de 2",
  },
  4: {
    base: 4,
    name: "Base 4 Geométrica",
    short: "GEO4",
    sub: "₄",
    prefix: "0q",
    maxDigitChar: "3",
    wheelName: "Rueda geométrica de 4 caras (○ ∣ ═ △)",
    packNoun: "paquete de 4",
  },
  6: {
    base: 6,
    name: "Base 6 Hexal (A–F)",
    short: "HEX6",
    sub: "₆",
    prefix: "0h",
    maxDigitChar: "F",
    wheelName: "Rueda hexal de 6 letras (A=0 … F=5)",
    packNoun: "vuelta de 6",
  },
  7: {
    base: 7,
    name: "Base 7 Heptal (Arcoíris)",
    short: "HEP7",
    sub: "₇",
    prefix: "0r",
    maxDigitChar: "6",
    wheelName: "Prisma heptal de 7 luces (Negro=0 + 6 colores)",
    packNoun: "semana de 7",
  },
  8: {
    base: 8,
    name: "Octal",
    short: "OCT",
    sub: "₈",
    prefix: "0o",
    maxDigitChar: "7",
    wheelName: "Estrella de 8 dientes (0–7)",
    packNoun: "vuelta de 8",
  },
  10: {
    base: 10,
    name: "Decimal",
    short: "DEC",
    sub: "₁₀",
    prefix: "",
    maxDigitChar: "9",
    wheelName: "Engrane de 10 dientes (0–9)",
    packNoun: "decena de 10",
  },
  16: {
    base: 16,
    name: "Hexadecimal",
    short: "HEX",
    sub: "₁₆",
    prefix: "0x",
    maxDigitChar: "F",
    wheelName: "Tambor de 16 caras (0–9, A–F)",
    packNoun: "vuelta de 16",
  },
};

export function assertSupportedBase(base) {
  const b = Number(base);
  if (!SUPPORTED_BASES.includes(b)) {
    throw new Error(`Base no soportada: ${base}. Usa 2, 4, 6, 7, 8, 10 o 16.`);
  }
  return b;
}

export function charToVal(ch) {
  if (typeof ch !== "string" || ch.length !== 1) return -1;
  const upper = ch.toUpperCase();
  return DIGITS.indexOf(upper);
}

export function valToChar(val) {
  const n = Number(val);
  if (!Number.isInteger(n) || n < 0 || n >= 16) {
    throw new RangeError(`Valor de dígito fuera de rango [0..15]: ${val}`);
  }
  return DIGITS[n];
}

export function isValidDigitChar(ch, base) {
  const b = assertSupportedBase(base);
  const v = charToVal(ch);
  return v >= 0 && v < b;
}

export function normalizeBigInt(value) {
  if (typeof value === "bigint") {
    if (value < 0n) throw new RangeError("Solo se admiten enteros no negativos en sistemas sin signo.");
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < 0) {
      throw new RangeError(`Número inválido: ${value}`);
    }
    return BigInt(value);
  }
  throw new TypeError(`Tipo numérico no válido: ${typeof value}`);
}

export function parseInBase(rawStr, base) {
  const b = assertSupportedBase(base);
  let clean = String(rawStr ?? "").trim().replace(/[\s_]/g, "");

  if (b === 6) {
    clean = clean.replace(/^0[hH]/, "").toUpperCase();
    if (!clean.length) {
      throw new Error("Escribe al menos una letra (A–F).");
    }
    if (/^[A-F]+$/.test(clean)) {
      clean = clean
        .split("")
        .map((ch) => String(ch.charCodeAt(0) - 65))
        .join("");
    } else if (!/^[0-5]+$/.test(clean)) {
      const bad = clean.split("").find((ch) => !/[A-F]/.test(ch)) || clean[0];
      throw new Error(
        `«${bad}» no es válida en Base 6 Hexal (usa las letras A=0, B=1, C=2, D=3, E=4 y F=5).`
      );
    }
  } else if (b === 7) {
    clean = clean.replace(/^0[rR]/, "").toUpperCase();
    if (!clean.length) {
      throw new Error("Escribe al menos un código de color (N, R, J, A, V, Z, L o 0–6).");
    }
    const hepMap = { N: "0", R: "1", J: "2", O: "2", A: "3", V: "4", Z: "5", U: "5", L: "6", M: "6" };
    if (/^[NRJOAVZULM]+$/.test(clean)) {
      clean = clean
        .split("")
        .map((ch) => hepMap[ch])
        .join("");
    } else if (!/^[0-6]+$/.test(clean)) {
      const bad = clean[0];
      throw new Error(
        `«${bad}» no existe en Base 7 Arcoíris (usa N=Negro 0, R=Rojo 1, J=Naranja 2, A=Amarillo 3, V=Verde 4, Z=Azul 5, L=Violeta 6, o 0–6).`
      );
    }
  } else {
    clean = clean.replace(/^0[bBqQoOxX]/, "");
    if (b === 4) {
      clean = clean
        .replace(/○/g, "0")
        .replace(/[∣|]/g, "1")
        .replace(/[═=]/g, "2")
        .replace(/[△▲]/g, "3");
    }
    clean = clean.toUpperCase();
  }

  if (!clean.length) {
    throw new Error("Escribe al menos una cifra.");
  }

  const bigB = BigInt(b);
  let acc = 0n;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const v = charToVal(ch);
    if (v < 0 || v >= b) {
      throw new Error(
        `La cifra «${ch}» no existe en Base ${b} (solo se usan cifras de 0 a ${BASE_META[b].maxDigitChar}).`
      );
    }
    acc = acc * bigB + BigInt(v);
  }
  return acc;
}

export function formatInBase(value, base, minDigits = 1) {
  const b = assertSupportedBase(base);
  let n = normalizeBigInt(value);
  const bigB = BigInt(b);

  if (n === 0n) {
    return "0".repeat(Math.max(1, minDigits));
  }

  let out = "";
  while (n > 0n) {
    const rem = Number(n % bigB);
    out = DIGITS[rem] + out;
    n = n / bigB;
  }
  if (out.length < minDigits) {
    out = "0".repeat(minDigits - out.length) + out;
  }
  return out;
}

/**
 * Convierte un valor entero a sus pisos posicionales concretos (de mayor potencia a B^0 = 1).
 * Ejemplo: 145 en base 8 -> pisos 64, 8 y 1 con cifras 1, 4, 5.
 */
export function decomposeFloors(value, base, minFloors = 1) {
  const b = assertSupportedBase(base);
  const n = normalizeBigInt(value);
  const str = formatInBase(n, b, minFloors);
  const len = str.length;
  const bigB = BigInt(b);

  const floors = [];
  for (let idx = 0; idx < len; idx++) {
    const power = len - 1 - idx;
    const weight = bigB ** BigInt(power);
    const digitChar = str[idx];
    const digit = charToVal(digitChar);
    const contribution = BigInt(digit) * weight;
    floors.push({
      power,
      weight,
      weightDec: weight.toString(10),
      digit,
      digitChar,
      contribution,
      contributionDec: contribution.toString(10),
    });
  }
  return floors;
}

/**
 * Escalera de divisiones sucesivas N ÷ B para convertir desde Decimal hacia Base B.
 * Los restos leídos de abajo hacia arriba forman exactamente el número en Base B.
 */
export function euclideanDivisionLadder(value, targetBase) {
  const b = assertSupportedBase(targetBase);
  let cur = normalizeBigInt(value);
  const bigB = BigInt(b);
  const steps = [];

  if (cur === 0n) {
    steps.push({
      dividend: 0n,
      divisor: b,
      quotient: 0n,
      remainder: 0,
      remainderChar: "0",
    });
    return { steps, resultStr: "0" };
  }

  while (cur > 0n) {
    const q = cur / bigB;
    const r = Number(cur % bigB);
    steps.push({
      dividend: cur,
      divisor: b,
      quotient: q,
      remainder: r,
      remainderChar: DIGITS[r],
    });
    cur = q;
  }

  const resultStr = steps
    .map((s) => s.remainderChar)
    .reverse()
    .join("");

  return { steps, resultStr };
}

/**
 * Agrupa bits binarios en pares (groupSize = 2 -> Base 4), tríadas (3 -> Octal) o nibbles (4 -> Hexadecimal)
 * para visualizar por qué 2^2 = 4, 2^3 = 8 y 2^4 = 16 acoplan ruedas sin acarreos cruzados.
 */
export function groupBits(value, groupSize = 4, minGroups = 1) {
  if (groupSize !== 2 && groupSize !== 3 && groupSize !== 4) {
    throw new Error("El tamaño de grupo de bits debe ser 2 (Base 4), 3 (Octal) o 4 (Hexadecimal).");
  }
  const n = normalizeBigInt(value);
  const rawBin = formatInBase(n, 2, 1);
  const totalGroups = Math.max(minGroups, Math.ceil(rawBin.length / groupSize));
  const paddedLen = totalGroups * groupSize;
  const binStr = rawBin.padStart(paddedLen, "0");

  const weightsTemplate =
    groupSize === 4 ? [8, 4, 2, 1] : groupSize === 3 ? [4, 2, 1] : [2, 1];
  const groups = [];

  for (let g = 0; g < totalGroups; g++) {
    const slice = binStr.slice(g * groupSize, (g + 1) * groupSize);
    let digitVal = 0;
    const activeWeights = [];
    const bits = [];
    for (let k = 0; k < groupSize; k++) {
      const bit = slice[k] === "1" ? 1 : 0;
      const w = weightsTemplate[k];
      bits.push({ bit, weight: w, globalBit: paddedLen - 1 - (g * groupSize + k) });
      if (bit === 1) {
        digitVal += w;
        activeWeights.push(w);
      }
    }
    groups.push({
      groupPower: totalGroups - 1 - g,
      bitsStr: slice,
      bits,
      weightsTemplate,
      activeWeights,
      digitVal,
      digitChar: DIGITS[digitVal],
    });
  }

  return {
    targetBase: groupSize === 4 ? 16 : groupSize === 3 ? 8 : 4,
    groupSize,
    binaryPadded: binStr,
    groups,
    joinedResult: groups.map((g) => g.digitChar).join("").replace(/^0+(?=.)/, ""),
  };
}

/**
 * Tabla completa de conversión instantánea entre las bases sin signo.
 */
export function convertAllBases(value) {
  const n = normalizeBigInt(value);
  return {
    big: n,
    2: formatInBase(n, 2),
    4: formatInBase(n, 4),
    6: formatInBase(n, 6),
    7: formatInBase(n, 7),
    8: formatInBase(n, 8),
    10: formatInBase(n, 10),
    16: formatInBase(n, 16),
  };
}
