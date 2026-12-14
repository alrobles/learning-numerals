/**
 * kids-labs.js
 * Motores puros y deterministas (0 dependencias, verificables en Node) para:
 *  1. Apuesta de Acarreo (predecir cuántos acarreos caerán en + y ×).
 *  2. Detective de Ruedas (deducir la base oculta observando cuándo cae la canica).
 *  3. Balanza de Bachet (pesar cualquier masa en [-40..40] con pesas {1, 3, 9, 27}).
 */

import { getSystemSpec, resolveSystemId } from "./numeral-systems.js";
import { formatBal3, tokenToTritVal } from "./bal3-abacus.js";

export const BACHET_WEIGHTS = [1n, 3n, 9n, 27n];
export const CARRY_BET_BUCKETS = ["0", "1", "2", "3+"];

/* ==========================================================================
   1. APUESTA DE ACARREO
   ========================================================================== */

export function countPlanCarries(plan) {
  if (!plan || !Array.isArray(plan.steps)) return 0;
  if (plan.op !== "add" && plan.op !== "mul") return 0;
  let total = 0;
  for (const s of plan.steps) {
    if (s.kind === "result-digit" || s.kind === "partial-digit") {
      if ((s.carryOut || 0) !== 0) total += 1;
    }
  }
  return total;
}

export function carryCountToBucket(count) {
  if (count <= 0) return "0";
  if (count === 1) return "1";
  if (count === 2) return "2";
  return "3+";
}

export function evaluateCarryBet(plan, betBucket) {
  const actual = countPlanCarries(plan);
  const actualBucket = carryCountToBucket(actual);
  const hit = String(betBucket) === actualBucket;
  const noun = actual === 1 ? "acarreo" : "acarreos";
  return {
    hit,
    actual,
    actualBucket,
    betBucket: String(betBucket),
    summary: hit
      ? `¡Predicción exacta! Había ${actual} ${noun} (${actualBucket}) y acertaste.`
      : `Apostaste ${betBucket} y cayeron ${actual} ${noun} (${actualBucket}).`,
  };
}

/* ==========================================================================
   2. DETECTIVE DE RUEDAS
   ========================================================================== */

export function createWheelDetectiveRound(
  allowedSystems = ["2", "geo4", "hex6", "hep7", "8", "10", "16"],
  rng = Math.random
) {
  const candidates = allowedSystems
    .map((s) => resolveSystemId(s))
    .filter((id) => id !== "bal3");
  const pool = candidates.length ? candidates : ["2", "geo4", "8", "10"];
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  const secretSysId = pool[idx];
  const spec = getSystemSpec(secretSysId);
  return {
    secretSysId,
    secretRadix: spec.radix,
    secretName: spec.name,
    candidates: pool,
    attempts: 0,
    solved: false,
  };
}

export function evaluateWheelDetectiveGuess(round, guessedSysId, dropsObserved = 0) {
  const guessId = resolveSystemId(guessedSysId);
  const guessSpec = getSystemSpec(guessId);
  round.attempts += 1;

  if (guessId === round.secretSysId) {
    round.solved = true;
    return {
      correct: true,
      title: `¡Caso resuelto! Era ${round.secretName}`,
      message: `La rueda dio la vuelta completa exactamente al llegar a ${round.secretRadix} unidades y dejó caer la canica al piso 2.`,
    };
  }

  const relation =
    guessSpec.radix < round.secretRadix
      ? `Esta rueda aguanta más de ${guessSpec.radix} canicas antes de caer.`
      : `Esta rueda se llena antes de llegar a ${guessSpec.radix} canicas.`;

  const dropAdvice =
    dropsObserved === 0
      ? "Suelta más canicas +1 arriba hasta que veas caer una canica dorada al piso 2."
      : relation;

  return {
    correct: false,
    title: `No es ${guessSpec.name}`,
    message: dropAdvice,
  };
}

/* ==========================================================================
   3. BALANZA DE BACHET (1 · 3 · 9 · 27 EN DOS PLATILLOS)
   ========================================================================== */

export function createBachetChallenge(difficulty = "easy", rng = Math.random) {
  const poolEasy = [2n, 4n, 5n, 7n, 8n, 11n, -5n, -7n];
  const poolStd = [10n, 14n, 16n, 19n, 22n, 25n, 31n, -11n, -14n, -20n];
  const poolHard = [29n, 34n, 37n, 40n, -23n, -32n, -38n];
  const pool =
    difficulty === "hard" ? poolHard : difficulty === "std" ? poolStd : poolEasy;
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  const targetBig = pool[idx];
  return {
    targetBig,
    canonicalBal3: formatBal3(targetBig, 4),
    weights: BACHET_WEIGHTS,
  };
}

export function evaluateBachetPans(targetBig, trits4 = [0, 0, 0, 0]) {
  const tBig = typeof targetBig === "bigint" ? targetBig : BigInt(targetBig);
  if (tBig < -40n || tBig > 40n) {
    throw new RangeError("La Balanza de Bachet de 4 pesas cubre exactamente de −40 a +40.");
  }
  const normalized = [0, 1, 2, 3].map((i) => {
    const v = Number(trits4[i] ?? 0);
    return v > 0 ? 1 : v < 0 ? -1 : 0;
  });

  let sumBig = 0n;
  const rightSide = []; // +1 (↑)
  const leftSide = [];  // -1 (↓)
  for (let i = 0; i < 4; i++) {
    const w = BACHET_WEIGHTS[i];
    if (normalized[i] === 1) {
      sumBig += w;
      rightSide.push(w);
    } else if (normalized[i] === -1) {
      sumBig -= w;
      leftSide.push(w);
    }
  }

  const deltaBig = tBig - sumBig;
  const balanced = deltaBig === 0n;
  const tokens = normalized
    .slice()
    .reverse()
    .map((v) => (v === 1 ? "1" : v === -1 ? "T" : "0"))
    .join("")
    .replace(/^0+(?=.)/, "");

  const canonical = formatBal3(tBig);
  const canonicalSum = canonical
    .split("")
    .reduce((acc, ch, idx) => {
      const p = canonical.length - 1 - idx;
      return acc + BigInt(tokenToTritVal(ch)) * 3n ** BigInt(p);
    }, 0n);

  return {
    targetBig: tBig,
    sumBig,
    deltaBig,
    balanced,
    rightSide,
    leftSide,
    tokens,
    canonicalTokens: canonical,
    canonicalVerified: canonicalSum === tBig,
  };
}
