/**
 * complement-engine.js
 * Motor puro y simulador físico de odómetro finito (4 bits, 8 bits y Decimal 2 ruedas)
 * para enseñar cómo una computadora resta sumando:
 *   1) Complemento a (B - 1): invertir cada rueda (NOT en Base 2).
 *   2) Complemento a B: sumar +1 canica (Complemento a 2 en Base 2).
 *   3) Sumar A + (~M + 1) y observar el sensor CF (desborde descartado).
 */

import { formatInBase, normalizeBigInt } from "./radix-core.js";
import { GravityAbacusEngine } from "./abacus-engine.js";

function modWrap(val, modBig) {
  return ((val % modBig) + modBig) % modBig;
}

export function buildComplementPlan(aVal, mVal, { base = 2, width = 4 } = {}) {
  if (base !== 2 && base !== 10) {
    throw new RangeError("El odómetro de complementos soporta base 2 (4/8 bits) o base 10.");
  }
  if (!Number.isInteger(width) || width < 2 || width > 8) {
    throw new RangeError(`Ancho de odómetro inválido: ${width}`);
  }

  const bigB = BigInt(base);
  const modBig = bigB ** BigInt(width);
  const A = modWrap(normalizeBigInt(aVal), modBig);
  const M = modWrap(normalizeBigInt(mVal), modBig);

  const aStr = formatInBase(A, base, width);
  const mStr = formatInBase(M, base, width);

  const onesCompBig = (modBig - 1n) - M;
  const onesCompStr = formatInBase(onesCompBig, base, width);

  const radixCompBig = (onesCompBig + 1n) % modBig;
  const radixCompStr = formatInBase(radixCompBig, base, width);

  const rawSumBig = A + radixCompBig;
  const droppedCarryCF = rawSumBig >= modBig ? 1 : 0;
  const odometerResultBig = rawSumBig % modBig;
  const odometerResultStr = formatInBase(odometerResultBig, base, width);

  const signedDiffBig = A - M;
  const signBit = base === 2 ? Number(odometerResultStr[0]) : 0;
  const decodedSignedBig =
    base === 2 && signBit === 1 ? odometerResultBig - modBig : odometerResultBig;

  return {
    base,
    width,
    modBig,
    aBig: A,
    mBig: M,
    aStr,
    mStr,
    onesComplementBig: onesCompBig,
    onesComplementStr: onesCompStr,
    radixComplementBig: radixCompBig,
    radixComplementStr: radixCompStr,
    rawSumBig,
    droppedCarryCF,
    odometerResultBig,
    odometerResultStr,
    signedDiffBig,
    decodedSignedBig,
    isExactNonNegative: A >= M && odometerResultBig === signedDiffBig,
  };
}

/**
 * Simula los 3 actos físicos sobre un GravityAbacusEngine de `width` ruedas.
 */
export function simulateOdometerComplement(aVal, mVal, { base = 2, width = 4 } = {}) {
  const plan = buildComplementPlan(aVal, mVal, { base, width });
  const engine = new GravityAbacusEngine(base, width);
  engine.setRegisterFromBigInt("A", plan.aBig);
  engine.setRegisterFromBigInt("M", plan.mBig);

  // Acto 1: Invertir ruedas de M -> Complemento a (B-1)
  engine.invertAllWheels("M");
  const afterInvertM = engine.getRegisterBigInt("M");

  // Acto 2: Sumar +1 en el piso 0 de M -> Complemento a B
  const plus1Events = engine.dropSingleAddMarble("M", 0).events;
  const afterPlus1M = engine.getRegisterBigInt("M");

  // Acto 3: Sumar M (ya complementado) a A en el acumulador
  const addEvents = engine.applyShiftedM("add", 0, 1);
  const finalA = engine.getRegisterBigInt("A");

  return {
    plan,
    engine,
    afterInvertM,
    afterPlus1M,
    finalA,
    finalCF: engine.CF,
    plus1Events,
    addEvents,
  };
}
