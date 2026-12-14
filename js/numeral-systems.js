/**
 * numeral-systems.js
 * Registro desacoplado de los 7 sistemas numéricos del laboratorio:
 *  - Estándar y simbólicos sin signo: '2' (Binario), 'geo4' / 4 (Base 4 Geométrica ○ ∣ ═ △),
 *    'hex6' / 6 (Base 6 Hexal Alfabética A=0 … F=5, puente +10 hacia Hexadecimal),
 *    '8' (Octal), '10' (Decimal), '16' (Hexadecimal).
 *  - Con signo intrínseco: 'bal3' (Trinario Balanceado con flechas ↓ = -1, • = 0, ↑ = +1).
 *
 * Separa estrictamente:
 *  (1) valor algebraico, (2) token canónico ASCII (para lógica, URLs y tests),
 *  (3) glifo textual para lectura rápida, y (4) glifo vectorial SVG libre de "tofu".
 */

import { DIGITS, formatInBase, normalizeBigInt } from "./radix-core.js";

export const GEO4_GLYPHS = {
  "0": { val: 0, text: "○", ascii: "0", name: "círculo (vale 0)" },
  "1": { val: 1, text: "|", ascii: "1", name: "raya vertical (vale 1)" },
  "2": { val: 2, text: "=", ascii: "2", name: "dos rayas horizontales (vale 2)" },
  "3": { val: 3, text: "△", ascii: "3", name: "triángulo (vale 3)" },
};

export const HEX6_GLYPHS = {
  "0": { val: 0, text: "A", hexVal: 10, name: "letra A (vale 0; en Hex vale 10)" },
  "1": { val: 1, text: "B", hexVal: 11, name: "letra B (vale 1; en Hex vale 11)" },
  "2": { val: 2, text: "C", hexVal: 12, name: "letra C (vale 2; en Hex vale 12)" },
  "3": { val: 3, text: "D", hexVal: 13, name: "letra D (vale 3; en Hex vale 13)" },
  "4": { val: 4, text: "E", hexVal: 14, name: "letra E (vale 4; en Hex vale 14)" },
  "5": { val: 5, text: "F", hexVal: 15, name: "letra F (vale 5; en Hex vale 15)" },
};

export const HEX6_LETTER_TO_TOKEN = {
  A: "0",
  B: "1",
  C: "2",
  D: "3",
  E: "4",
  F: "5",
};

export const HEP7_SKINS = [
  { id: "color", label: "Bloques" },
  { id: "notes", label: "♪ Notas (Do–Si)" },
  { id: "days_es", label: "Días (ES)" },
  { id: "days_en", label: "Days (EN)" },
];

export function getHep7Skin() {
  return "color";
}

export function setHep7Skin(skinId) {
  if (!HEP7_SKINS.some((s) => s.id === skinId)) return "color";
  return skinId;
}

export const HEP7_GLYPHS = {
  "0": {
    val: 0,
    code: "N",
    qwerty: "Q",
    transparent: true,
    fill: "rgba(15, 23, 42, 0.24)",
    stroke: "#94a3b8",
    ink: "#f2efe6",
    lightInk: "#1e293b",
    text: "Transparente",
    note: "Si",
    hz: 493.88,
    dayEs: "Do",
    dayEs1: "D",
    dayEsFull: "Domingo",
    dayEn: "Su",
    dayEnFull: "Sunday",
    name: "Transparente / Cero (Si con 7 · Dom/Sun = 0)",
  },
  "1": {
    val: 1,
    code: "R",
    qwerty: "W",
    transparent: false,
    fill: "#ef4444",
    stroke: "#fca5a5",
    ink: "#ffffff",
    lightInk: "#ffffff",
    text: "Rojo",
    note: "Do",
    hz: 261.63,
    dayEs: "Lu",
    dayEs1: "L",
    dayEsFull: "Lunes",
    dayEn: "Mo",
    dayEnFull: "Monday",
    name: "1 · Rojo (Do · Lun/Mon)",
  },
  "2": {
    val: 2,
    code: "J",
    qwerty: "E",
    transparent: false,
    fill: "#f97316",
    stroke: "#fdba74",
    ink: "#090d12",
    lightInk: "#090d12",
    text: "Naranja",
    note: "Re",
    hz: 293.66,
    dayEs: "Ma",
    dayEs1: "M",
    dayEsFull: "Martes",
    dayEn: "Tu",
    dayEnFull: "Tuesday",
    name: "2 · Naranja (Re · Mar/Tue)",
  },
  "3": {
    val: 3,
    code: "A",
    qwerty: "R",
    transparent: false,
    fill: "#eab308",
    stroke: "#fde047",
    ink: "#090d12",
    lightInk: "#090d12",
    text: "Amarillo",
    note: "Mi",
    hz: 329.63,
    dayEs: "Mi",
    dayEs1: "X",
    dayEsFull: "Miércoles",
    dayEn: "We",
    dayEnFull: "Wednesday",
    name: "3 · Amarillo (Mi · Mié/Wed)",
  },
  "4": {
    val: 4,
    code: "V",
    qwerty: "T",
    transparent: false,
    fill: "#22c55e",
    stroke: "#86efac",
    ink: "#090d12",
    lightInk: "#090d12",
    text: "Verde",
    note: "Fa",
    hz: 349.23,
    dayEs: "Ju",
    dayEs1: "J",
    dayEsFull: "Jueves",
    dayEn: "Th",
    dayEnFull: "Thursday",
    name: "4 · Verde (Fa · Jue/Thu)",
  },
  "5": {
    val: 5,
    code: "Z",
    qwerty: "Y",
    transparent: false,
    fill: "#0ea5e9",
    stroke: "#7dd3fc",
    ink: "#090d12",
    lightInk: "#090d12",
    text: "Azul Celeste",
    note: "Sol",
    hz: 392.0,
    dayEs: "Vi",
    dayEs1: "V",
    dayEsFull: "Viernes",
    dayEn: "Fr",
    dayEnFull: "Friday",
    name: "5 · Azul Celeste (Sol · Vie/Fri)",
  },
  "6": {
    val: 6,
    code: "L",
    qwerty: "U",
    transparent: false,
    fill: "#9333ea",
    stroke: "#d8b4fe",
    ink: "#ffffff",
    lightInk: "#ffffff",
    text: "Violeta",
    note: "La",
    hz: 440.0,
    dayEs: "Sá",
    dayEs1: "S",
    dayEsFull: "Sábado",
    dayEn: "Sa",
    dayEnFull: "Saturday",
    name: "6 · Violeta (La · Sáb/Sat)",
  },
};

export function getHep7BadgeText(tok, skin = "color") {
  const g = HEP7_GLYPHS[String(tok)];
  if (!g) return "";
  if (skin === "notes") return g.note;
  if (skin === "days_es") return g.dayEs;
  if (skin === "days_en") return g.dayEn;
  return "";
}

export function getHep7TokenTitle(tok, skin = "color") {
  const g = HEP7_GLYPHS[String(tok)];
  if (!g) return String(tok);
  if (skin === "notes") return `♪${g.note}`;
  if (skin === "days_es") return g.dayEsFull;
  if (skin === "days_en") return g.dayEnFull;
  return g.text;
}

export const HEP7_QWERTY_TO_TOKEN = {
  Q: "0",
  W: "1",
  E: "2",
  R: "3",
  T: "4",
  Y: "5",
  U: "6",
};

export const HEP7_CODE_TO_TOKEN = {
  N: "0",
  T: "0",
  R: "1",
  J: "2",
  O: "2",
  A: "3",
  V: "4",
  Z: "5",
  C: "5",
  L: "6",
};

export const BAL3_GLYPHS = {
  T: { val: -1, text: "↓", name: "flecha abajo (menos 1)" },
  "0": { val: 0, text: "•", name: "punto de equilibrio (vale 0)" },
  "1": { val: 1, text: "↑", name: "flecha arriba (más 1)" },
};

export const NUMERAL_SYSTEMS = {
  "2": {
    id: "2",
    baseNum: 2,
    radix: 2,
    kind: "standard",
    signed: false,
    usesCustomGlyphs: false,
    name: "Binario",
    short: "BIN",
    sub: "₂",
    tokens: ["0", "1"],
  },
  geo4: {
    id: "geo4",
    baseNum: 4,
    radix: 4,
    kind: "geometric",
    signed: false,
    usesCustomGlyphs: true,
    name: "Base 4 Geométrica",
    short: "GEO4",
    sub: "₄",
    tokens: ["0", "1", "2", "3"],
  },
  bal3: {
    id: "bal3",
    baseNum: "bal3",
    radix: 3,
    kind: "balanced",
    signed: true,
    usesCustomGlyphs: true,
    name: "Trinario Balanceado",
    short: "BAL3",
    sub: "₃±",
    tokens: ["T", "0", "1"],
  },
  hex6: {
    id: "hex6",
    baseNum: 6,
    radix: 6,
    kind: "alphabetic",
    signed: false,
    usesCustomGlyphs: false,
    name: "Base 6 Hexal (A–F)",
    short: "HEX6",
    sub: "₆",
    tokens: ["0", "1", "2", "3", "4", "5"],
  },
  hep7: {
    id: "hep7",
    baseNum: 7,
    radix: 7,
    kind: "chromatic",
    signed: false,
    usesCustomGlyphs: true,
    name: "Base 7 Arcoíris",
    short: "HEP7",
    sub: "₇",
    tokens: ["0", "1", "2", "3", "4", "5", "6"],
  },
  "8": {
    id: "8",
    baseNum: 8,
    radix: 8,
    kind: "standard",
    signed: false,
    usesCustomGlyphs: false,
    name: "Octal",
    short: "OCT",
    sub: "₈",
    tokens: DIGITS.slice(0, 8).split(""),
  },
  "10": {
    id: "10",
    baseNum: 10,
    radix: 10,
    kind: "standard",
    signed: false,
    usesCustomGlyphs: false,
    name: "Decimal",
    short: "DEC",
    sub: "₁₀",
    tokens: DIGITS.slice(0, 10).split(""),
  },
  "16": {
    id: "16",
    baseNum: 16,
    radix: 16,
    kind: "standard",
    signed: false,
    usesCustomGlyphs: false,
    name: "Hexadecimal",
    short: "HEX",
    sub: "₁₆",
    tokens: DIGITS.slice(0, 16).split(""),
  },
};

export function resolveSystemId(sysOrBase) {
  const s = String(sysOrBase).trim().toLowerCase();
  if (s === "4" || s === "geo4") return "geo4";
  if (s === "6" || s === "hex6" || s === "hexal") return "hex6";
  if (s === "7" || s === "hep7" || s === "heptal" || s === "rainbow") return "hep7";
  if (s === "bal3" || s === "3b" || s === "ternary") return "bal3";
  if (NUMERAL_SYSTEMS[s]) return s;
  throw new Error(`Sistema numérico desconocido: ${sysOrBase}`);
}

export function getSystemSpec(sysOrBase) {
  return NUMERAL_SYSTEMS[resolveSystemId(sysOrBase)];
}

/**
 * Formatea un entero no negativo directamente con las letras de Base 6 Hexal (A=0 … F=5).
 * Ejemplos: 0n -> "A", 5n -> "F", 6n -> "BA", 42n -> "BBA".
 */
export function formatHex6(value, minDigits = 1) {
  const n = normalizeBigInt(value);
  return tokensToDisplayString(formatInBase(n, 6, minDigits), "hex6");
}

/**
 * Parsea estrictamente una cadena en Base 6 Hexal escrita con letras A–F (A=0 … F=5).
 * Si el estudiante escribe cifras arábigas (0–9), explica qué letra(s) A–F usar.
 */
export function parseHex6(rawStr) {
  const clean = String(rawStr ?? "")
    .trim()
    .replace(/^0[hH]/, "")
    .replace(/[\s_]/g, "")
    .toUpperCase();
  if (!clean.length) {
    throw new Error("Escribe al menos una letra entre A y F (A=0 … F=5).");
  }
  if (/^[0-9]+$/.test(clean)) {
    const asBig = BigInt(clean);
    const asHex6 = formatHex6(asBig);
    throw new Error(
      `En Base 6 Hexal usamos letras A–F (A=0, B=1, C=2, D=3, E=4, F=5). Para ${clean}₁₀ escribe «${asHex6}».`
    );
  }
  let acc = 0n;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const tok = HEX6_LETTER_TO_TOKEN[ch];
    if (tok === undefined) {
      throw new Error(
        `La letra o símbolo «${ch}» no existe en Base 6 Hexal (solo se usan A=0, B=1, C=2, D=3, E=4 y F=5).`
      );
    }
    acc = acc * 6n + BigInt(Number(tok));
  }
  return acc;
}

/**
 * Formatea un entero no negativo con códigos de iniciales cromáticas de Base 7 (N, R, J, A, V, Z, L).
 * Ejemplos: 0n -> "N" (Negro), 1n -> "R" (Rojo), 7n -> "RN" ([Rojo][Negro]), 42n -> "LN" ([Violeta][Negro]).
 */
export function formatHep7Codes(value, minDigits = 1) {
  const n = normalizeBigInt(value);
  return formatInBase(n, 7, minDigits)
    .split("")
    .map((ch) => (HEP7_GLYPHS[ch] ? HEP7_GLYPHS[ch].code : ch))
    .join("");
}

/**
 * Parsea una cadena de Base 7 escrita con códigos cromáticos (N,R,J,A,V,Z,L) o dígitos 0–6.
 */
export function parseHep7(rawStr) {
  const clean = String(rawStr ?? "")
    .trim()
    .replace(/^0[rR]/, "")
    .replace(/[\s_·-]/g, "")
    .toUpperCase();
  if (!clean.length) {
    throw new Error("Escribe códigos de color (N, R, J, A, V, Z, L) o cifras 0–6.");
  }
  if (/^[0-6]+$/.test(clean)) {
    return clean.split("").reduce((acc, ch) => acc * 7n + BigInt(Number(ch)), 0n);
  }
  let acc = 0n;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const tok = HEP7_CODE_TO_TOKEN[ch];
    if (tok === undefined) {
      throw new Error(
        `«${ch}» no es un color de Base 7. Usa N (Negro=0), R (Rojo=1), J (Naranja=2), A (Amarillo=3), V (Verde=4), Z (Azul=5) o L (Violeta=6).`
      );
    }
    acc = acc * 7n + BigInt(Number(tok));
  }
  return acc;
}

/**
 * Convierte una cadena de tokens canónicos ('1T0', '312' o '110' en hex6) a glifos legibles ('↑↓•', '△|=' o 'BBA').
 */
export function tokensToDisplayString(tokenStr, sysOrBase, skin = "color") {
  const id = resolveSystemId(sysOrBase);
  const str = String(tokenStr ?? "");
  if (id === "geo4") {
    return str
      .split("")
      .map((ch) => (GEO4_GLYPHS[ch] ? GEO4_GLYPHS[ch].text : ch))
      .join("");
  }
  if (id === "hex6") {
    return str
      .split("")
      .map((ch) => (HEX6_GLYPHS[ch] ? HEX6_GLYPHS[ch].text : ch))
      .join("");
  }
  if (id === "hep7") {
    const parts = str
      .split("")
      .map((ch) => (HEP7_GLYPHS[ch] ? getHep7TokenTitle(ch, skin) : ch));
    return parts.length > 1 ? `[${parts.join("·")}]` : parts.join("");
  }
  if (id === "bal3") {
    return str
      .split("")
      .map((ch) => (BAL3_GLYPHS[ch] ? BAL3_GLYPHS[ch].text : ch))
      .join("");
  }
  return str;
}

export function tokensToInlineHTML(tokenStr, sysOrBase, sizePx = 15, skin = "color") {
  const id = resolveSystemId(sysOrBase);
  const str = String(tokenStr ?? "");
  if (id === "hex6") {
    return `<strong class="mono" style="color:var(--base-6);">${tokensToDisplayString(str, "hex6")}</strong>`;
  }
  if (id !== "geo4" && id !== "bal3" && id !== "hep7") return str;
  const inner = str
    .split("")
    .map((ch) => {
      const svg = renderGlyphSVG(id, ch, sizePx, skin);
      return svg
        ? `<span style="display:inline-flex;vertical-align:-2px;margin:0 1px;">${svg}</span>`
        : ch;
    })
    .join("");
  return `<span style="display:inline-flex;align-items:center;padding:1px 5px;border-radius:6px;background:var(--surface-recess);border:1px solid var(--hairline-strong);">${inner}</span>`;
}

/**
 * Devuelve el SVG vectorial nítido (string HTML) para un token de `geo4` o `bal3`.
 * Evita por completo cuadros rotos ("tofu") en fuentes locales offline.
 */
export function renderGlyphSVG(sysOrBase, token, sizePx = 26, skin = "color") {
  const id = resolveSystemId(sysOrBase);
  const ch = String(token).toUpperCase();

  if (id === "geo4" && GEO4_GLYPHS[ch]) {
    const label = GEO4_GLYPHS[ch].name;
    let inner = "";
    if (ch === "0") {
      inner = `<circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" stroke-width="2.4"/>`;
    } else if (ch === "1") {
      inner = `<line x1="12" y1="4.2" x2="12" y2="19.8" stroke="currentColor" stroke-width="2.9" stroke-linecap="round"/>`;
    } else if (ch === "2") {
      inner = `<line x1="4.2" y1="8.2" x2="19.8" y2="8.2" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><line x1="4.2" y1="15.8" x2="19.8" y2="15.8" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>`;
    } else if (ch === "3") {
      inner = `<polygon points="12,4.4 19.8,18.4 4.2,18.4" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linejoin="round"/>`;
    }
    return `<svg width="${sizePx}" height="${sizePx}" viewBox="0 0 24 24" aria-label="${label}" role="img" style="display:block;">${inner}</svg>`;
  }

  if (id === "bal3" && BAL3_GLYPHS[ch]) {
    const label = BAL3_GLYPHS[ch].name;
    let inner = "";
    if (ch === "1") {
      // Flecha arriba (+1)
      inner = `<path d="M12 19.5V5.2M6.5 10.5L12 4.8L17.5 10.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else if (ch === "T") {
      // Flecha abajo (-1)
      inner = `<path d="M12 4.5V18.8M6.5 13.5L12 19.2L17.5 13.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else {
      // Punto central (0)
      inner = `<circle cx="12" cy="12" r="3.8" fill="currentColor"/>`;
    }
    return `<svg width="${sizePx}" height="${sizePx}" viewBox="0 0 24 24" aria-label="${label}" role="img" style="display:block;">${inner}</svg>`;
  }

  if (id === "hep7" && HEP7_GLYPHS[ch]) {
    const g = HEP7_GLYPHS[ch];
    const badge = getHep7BadgeText(ch, skin);
    const isLight =
      typeof document !== "undefined" &&
      document.documentElement.getAttribute("data-theme") === "light";
    let inner = "";
    if (ch === "0") {
      // Bloque Cero Transparente (estilo Numberblocks 0: cristal transparente con marco doble)
      const frameCol = isLight ? "#475569" : "#cbd5e1";
      const glassFill = isLight ? "rgba(148, 163, 184, 0.14)" : "rgba(15, 23, 42, 0.25)";
      inner = `
        <rect x="2.1" y="2.1" width="19.8" height="19.8" rx="5.2" fill="${glassFill}" stroke="${frameCol}" stroke-width="1.85" stroke-dasharray="${badge ? "none" : "3.2 2"}"/>
        ${
          badge
            ? ""
            : `<rect x="5.4" y="5.4" width="13.2" height="13.2" rx="3" fill="none" stroke="${frameCol}" stroke-opacity="0.45" stroke-width="1.1"/>`
        }
      `;
    } else {
      // Bloque numérico coloreado (1=Rojo .. 6=Violeta) con brillo superior
      inner = `
        <rect x="2.1" y="2.1" width="19.8" height="19.8" rx="5.2" fill="${g.fill}" stroke="${g.stroke}" stroke-width="1.5"/>
        <path d="M5.5 4.8H18.5" stroke="rgba(255,255,255,0.36)" stroke-width="1.5" stroke-linecap="round"/>
      `;
    }
    if (badge) {
      const txtCol = ch === "0" ? (isLight ? g.lightInk : g.ink) : g.ink;
      const fSize = badge.length >= 3 ? "8.2" : "9.8";
      inner += `<text x="12" y="15.3" text-anchor="middle" fill="${txtCol}" font-family="'JetBrains Mono', monospace" font-weight="800" font-size="${fSize}">${badge}</text>`;
    }
    return `<svg width="${sizePx}" height="${sizePx}" viewBox="0 0 24 24" aria-label="${g.name}" role="img" style="display:block;">${inner}</svg>`;
  }

  return null;
}

/**
 * Mapea un KeyboardEvent físico al token canónico del sistema activo, o null si no es tecla de entrada.
 */
export function mapKeyboardEventToToken(ev, sysOrBase) {
  const id = resolveSystemId(sysOrBase);
  const rawKey = ev.key;

  if (id === "bal3") {
    if (rawKey === "ArrowUp" || rawKey === "w" || rawKey === "W" || rawKey === "1" || rawKey === "+") {
      return { token: "1", valid: true };
    }
    if (rawKey === " " || rawKey === "0" || rawKey === "x" || rawKey === "X" || rawKey === ".") {
      return { token: "0", valid: true };
    }
    if (rawKey === "ArrowDown" || rawKey === "s" || rawKey === "S" || rawKey === "-" || rawKey === "t" || rawKey === "T") {
      return { token: "T", valid: true };
    }
    const upBal = rawKey.toUpperCase();
    if (upBal.length === 1 && "23456789ABCDEF".includes(upBal)) {
      return { token: upBal, valid: false };
    }
    return null;
  }

  if (id === "hex6") {
    const upHex6 = rawKey.toUpperCase();
    if (upHex6.length === 1 && HEX6_LETTER_TO_TOKEN[upHex6] !== undefined) {
      return { token: HEX6_LETTER_TO_TOKEN[upHex6], valid: true };
    }
    if (upHex6.length === 1 && /^[0-9G-Z]$/.test(upHex6)) {
      return { token: upHex6, valid: false };
    }
    return null;
  }

  if (id === "hep7") {
    const upHep = rawKey.toUpperCase();
    if (upHep.length === 1 && HEP7_QWERTY_TO_TOKEN[upHep] !== undefined) {
      return { token: HEP7_QWERTY_TO_TOKEN[upHep], valid: true };
    }
    if (upHep.length === 1 && "0123456".includes(upHep)) {
      return { token: upHep, valid: true };
    }
    if (upHep.length === 1 && "789".includes(upHep)) {
      return { token: upHep, valid: false };
    }
    return null;
  }

  const up = rawKey.toUpperCase();
  if (up.length === 1 && DIGITS.includes(up)) {
    const spec = NUMERAL_SYSTEMS[id];
    const isValid = spec.tokens.includes(up);
    return { token: up, valid: isValid };
  }
  return null;
}

export function renderGeo4StripHTML() {
  const items = [
    { tok: "0", desc: "0 (cero)" },
    { tok: "1", desc: "1 (raya)" },
    { tok: "2", desc: "2 (dos rayas)" },
    { tok: "3", desc: "3 (triángulo)" },
  ];
  return `
    <div class="geo4-strip" role="region" aria-label="Regleta de símbolos de Base 4 Geométrica">
      <span style="font-size:0.86rem;font-weight:700;color:var(--ink-ivory);margin-right:4px;">Regleta Base 4 Geométrica (teclas 0–3):</span>
      ${items
        .map(
          (it) => `
        <span class="hex-chip" style="display:inline-flex;align-items:center;gap:7px;">
          <span style="color:var(--base-4);display:inline-flex;">${renderGlyphSVG("geo4", it.tok, 19)}</span>
          <span>= ${it.desc}</span>
        </span>
      `
        )
        .join("")}
    </div>
  `;
}

export function renderBal3StripHTML() {
  const items = [
    { tok: "T", valTxt: "−1", keyHint: "tecla ↓ o T" },
    { tok: "0", valTxt: "0", keyHint: "Espacio o 0" },
    { tok: "1", valTxt: "+1", keyHint: "tecla ↑ o 1" },
  ];
  return `
    <div class="bal3-strip" role="region" aria-label="Regleta de flechas de Trinario Balanceado">
      <span style="font-size:0.86rem;font-weight:700;color:var(--ink-ivory);margin-right:4px;">Regleta Trinario Balanceado:</span>
      ${items
        .map(
          (it) => `
        <span class="hex-chip" style="display:inline-flex;align-items:center;gap:7px;">
          <span style="color:${it.tok === "T" ? "var(--base-8)" : it.tok === "1" ? "var(--marble-gold)" : "var(--ink-ivory)"};display:inline-flex;">
            ${renderGlyphSVG("bal3", it.tok, 19)}
          </span>
          <span>= <strong>${it.valTxt}</strong> <small style="color:var(--ink-muted);">(${it.keyHint})</small></span>
        </span>
      `
        )
        .join("")}
    </div>
  `;
}

export function renderHex6StripHTML() {
  const items = ["0", "1", "2", "3", "4", "5"].map((tok) => HEX6_GLYPHS[tok]);
  return `
    <div class="hex6-strip" role="region" aria-label="Regleta de letras de Base 6 Hexal y puente a Hexadecimal">
      <span style="font-size:0.86rem;font-weight:700;color:var(--ink-ivory);margin-right:4px;">Regleta Base 6 Hexal (teclas A–F):</span>
      ${items
        .map(
          (it) => `
        <span class="hex-chip" style="display:inline-flex;align-items:center;gap:6px;">
          <strong style="color:var(--base-6);">${it.text}</strong>
          <span>= ${it.val} <small style="color:var(--ink-muted);">(Hex +10 → ${it.hexVal})</small></span>
        </span>
      `
        )
        .join("")}
    </div>
  `;
}

export function renderHep7StripHTML() {
  const items = ["0", "1", "2", "3", "4", "5", "6"].map((tok) => ({
    tok,
    ...HEP7_GLYPHS[tok],
  }));
  return `
    <div class="hep7-strip" role="region" aria-label="Regleta cromática de Base 7 Arcoíris">
      <span style="font-size:0.86rem;font-weight:700;color:var(--ink-ivory);margin-right:4px;">
        Bloques Base 7 (teclas Q–U o clic · 7 = arcoíris completo):
      </span>
      ${items
        .map(
          (it) => `
        <span class="hex-chip" style="display:inline-flex;align-items:center;gap:6px;">
          <span style="display:inline-flex;">${renderGlyphSVG("hep7", it.tok, 20, "color")}</span>
          <span><strong>${it.val === 0 ? "Transparente" : it.text}</strong> = ${it.val} <small style="color:var(--ink-muted);">[${it.qwerty}]</small></span>
        </span>
      `
        )
        .join("")}
      <a href="ciclos.html" class="hep7-skin-btn" style="text-decoration:none;margin-left:auto;">
        Ir a Música (Do–Si) y Semana →
      </a>
    </div>
  `;
}
