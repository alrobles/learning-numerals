/**
 * progress.js
 * Persistencia local de rachas, ejercicios resueltos por sistema/operación y
 * expedición graduada de 10 misiones (incluyendo Base 4 Geométrica y Trinario Balanceado).
 */

import { resolveSystemId } from "./numeral-systems.js";

const STORAGE_KEY_V1 = "learning_numerals_progress_v1";
const STORAGE_KEY = "learning_numerals_progress_v2";

export const EXPEDITION_LEVELS = [
  {
    id: "lvl-1",
    title: "1. Tierra Firme (Base 10)",
    base: "10",
    op: "add",
    description: "Comprueba cómo el Ábaco de Gravedad suelta 1 canica al pasar de 9 a 0.",
    exercises: [
      { a: 18n, b: 7n },
      { a: 46n, b: 28n },
      { a: 99n, b: 1n },
    ],
  },
  {
    id: "lvl-2",
    title: "2. Trinquetes Binarios (Base 2 · + y −)",
    base: "2",
    op: "add",
    description: "Con ruedas de 2 dientes (0 y 1), cada par de canicas dispara acarreo en cascada.",
    exercises: [
      { op: "add", a: 5n, b: 3n },
      { op: "add", a: 11n, b: 6n },
      { op: "sub", a: 8n, b: 1n },
    ],
  },
  {
    id: "lvl-3",
    title: "3. Símbolos Geométricos (Base 4 · ○ ∣ ═ △)",
    base: "geo4",
    op: "add",
    description: "Opera sin cifras arábigas: círculo (0), raya (1), dos rayas (2) y triángulo (3).",
    exercises: [
      { op: "add", a: 3n, b: 1n },   // △ + ∣ = ∣○ (4_10)
      { op: "add", a: 11n, b: 6n },  // ═△ + ∣═ = ∣○∣ (17_10)
      { op: "div", a: 15n, b: 3n },  // △△ ÷ △ = ∣∣ (5_10) resto ○
    ],
  },
  {
    id: "lvl-4",
    title: "4. Balanzas de Flechas (Trinario Balanceado · ↓ • ↑)",
    base: "bal3",
    op: "add",
    description: "Suma y resta con flechas arriba (+1), punto (0) y flechas abajo (−1) sin préstamos.",
    exercises: [
      { op: "add", a: 1n, b: 1n },   // ↑ + ↑ = ↑↓ (2_10)
      { op: "sub", a: 3n, b: 5n },   // ↑• − ↑↓↓ = ↓↑ (-2_10)
      { op: "div", a: 14n, b: 3n },  // ↑↑↓ ÷ ↑• = ↑↑ (4_10) resto ↑↓ (2_10)
    ],
  },
  {
    id: "lvl-5",
    title: "5. Rueda Estrella Octal (Base 8 · + y −)",
    base: "8",
    op: "add",
    description: "Aquí el 8 no tiene tecla propia: al llenar 8 unidades nace 10₈.",
    exercises: [
      { op: "add", a: 6n, b: 5n },
      { op: "add", a: 31n, b: 15n },
      { op: "sub", a: 64n, b: 5n },
    ],
  },
  {
    id: "lvl-hex6",
    title: "6. Rueda Hexal Alfabética (Base 6 · A=0 … F=5)",
    base: "hex6",
    op: "add",
    description: "Entrena con las 6 letras A (0) a F (5) antes de sumarles +10 para empatar con Hexadecimal.",
    exercises: [
      { op: "add", a: 2n, b: 3n },   // C + D = F (5_10)
      { op: "add", a: 5n, b: 1n },   // F + B = BA (6_10)
      { op: "sub", a: 35n, b: 12n }, // FF - CA = DF (23_10)
    ],
  },
  {
    id: "lvl-hep7",
    title: "7. Prisma Heptal del Arcoíris (Base 7 · Negro=0 + 6 colores)",
    base: "hep7",
    op: "add",
    description: "Opera con fichas de color puras: sin luz (Negro=0) y Rojo (1) hasta Violeta (6). ¡7 días hacen 1 semana!",
    exercises: [
      { op: "add", a: 4n, b: 0n },   // Verde + Negro = Verde (cero como ausencia de luz)
      { op: "add", a: 6n, b: 1n },   // Violeta + Rojo = [Rojo·Negro] (7_10)
      { op: "sub", a: 16n, b: 4n },  // [Naranja·Naranja] - Verde = [Rojo·Azul] (12_10)
    ],
  },
  {
    id: "lvl-6",
    title: "8. Empalme al Tambor Hexadecimal (Base 16 · A=10 … F=15)",
    base: "16",
    op: "add",
    description: "Las mismas letras A–F de Hexal ahora corren +10 lugares después del 9 (A=10 … F=15).",
    exercises: [
      { op: "add", a: 7n, b: 5n },
      { op: "add", a: 14n, b: 4n },
      { op: "sub", a: 160n, b: 1n },
    ],
  },
  {
    id: "lvl-7",
    title: "9. Multiplicación Geométrica, Hexal y Arcoíris (×)",
    base: "hep7",
    op: "mul",
    description: "Observa cómo el riel desplazador mueve cada producto parcial un piso abajo.",
    exercises: [
      { base: "geo4", op: "mul", a: 7n, b: 3n },  // ∣△ × △ = ∣∣∣ (21_10)
      { base: "hex6", op: "mul", a: 8n, b: 4n },  // BC × E = FC (32_10)
      { base: "hep7", op: "mul", a: 5n, b: 3n },  // Azul × Amarillo = [Naranja·Rojo] (15_10)
    ],
  },
  {
    id: "lvl-8",
    title: "10. Multiplicación Trinario y Hexadecimal (×)",
    base: "16",
    op: "mul",
    description: "Multiplica invirtiendo flechas en Trinario Balanceado y paquetes de 16 en Hex.",
    exercises: [
      { base: "bal3", op: "mul", a: 5n, b: 2n }, // ↑↓↓ × ↑↓ = ↑•↑ (10_10)
      { base: "16", op: "mul", a: 11n, b: 4n },
      { base: "16", op: "mul", a: 26n, b: 3n },
    ],
  },
  {
    id: "lvl-9",
    title: "11. Casita Binaria, Hexal y Arcoíris (÷)",
    base: "hep7",
    op: "div",
    description: "Dividendo adentro y divisor afuera con escalera de múltiplos.",
    exercises: [
      { base: "2", op: "div", a: 14n, b: 3n },
      { base: "hex6", op: "div", a: 23n, b: 4n }, // DF ÷ E = F (5_10) resto D (3_10)
      { base: "hep7", op: "div", a: 23n, b: 4n }, // [Amarillo·Naranja] ÷ Verde = Azul (5_10) resto Amarillo (3_10)
    ],
  },
  {
    id: "lvl-10",
    title: "12. Maestro de Casita Hexadecimal y Trinario (÷)",
    base: "16",
    op: "div",
    description: "El reto cumbre: casita euclidiana exacta en Trinario Balanceado y Base 16.",
    exercises: [
      { base: "bal3", op: "div", a: 10n, b: 2n }, // ↑•↑ ÷ ↑↓ = ↑↓↓ (5_10) resto •
      { base: "16", op: "div", a: 2565n, b: 5n },
      { base: "16", op: "div", a: 439n, b: 11n },
    ],
  },
];

function defaultState() {
  return {
    streak: 0,
    bestStreak: 0,
    totalSolved: 0,
    byBase: {
      "2": { ok: 0, err: 0 },
      geo4: { ok: 0, err: 0 },
      bal3: { ok: 0, err: 0 },
      hex6: { ok: 0, err: 0 },
      hep7: { ok: 0, err: 0 },
      "8": { ok: 0, err: 0 },
      "10": { ok: 0, err: 0 },
      "16": { ok: 0, err: 0 },
    },
    byOp: { add: 0, sub: 0, mul: 0, div: 0 },
    completedLevels: {},
  };
}

export function loadProgress() {
  if (typeof localStorage === "undefined") return defaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY_V1);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const baseMerged = { ...defaultState().byBase, ...(parsed.byBase || {}) };
    return { ...defaultState(), ...parsed, byBase: baseMerged };
  } catch {
    return defaultState();
  }
}

export function saveProgress(state) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota issues
  }
}

export function recordStepAttempt(sysOrBase, isCorrect) {
  const sysId = resolveSystemId(sysOrBase);
  const st = loadProgress();
  if (!st.byBase[sysId]) st.byBase[sysId] = { ok: 0, err: 0 };
  if (isCorrect) {
    st.byBase[sysId].ok += 1;
  } else {
    st.byBase[sysId].err += 1;
    st.streak = 0;
  }
  saveProgress(st);
  return st;
}

export function recordExerciseSolved(sysOrBase, op, levelId = null) {
  const sysId = resolveSystemId(sysOrBase);
  const st = loadProgress();
  st.streak += 1;
  if (st.streak > st.bestStreak) st.bestStreak = st.streak;
  st.totalSolved += 1;
  st.byOp[op] = (st.byOp[op] || 0) + 1;
  if (levelId) {
    st.completedLevels[levelId] = (st.completedLevels[levelId] || 0) + 1;
  }
  saveProgress(st);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("numerals:progress", { detail: st }));
  }
  return st;
}

export function resetProgress() {
  const fresh = defaultState();
  saveProgress(fresh);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("numerals:progress", { detail: fresh }));
  }
  return fresh;
}
