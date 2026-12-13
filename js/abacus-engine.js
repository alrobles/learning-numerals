/**
 * abacus-engine.js
 * Simulador físico del Ábaco de Gravedad Multibase (Q, M, A) con ruedas de escape
 * de B dientes, inversión de ruedas (complemento a B-1) y sincronizador determinista
 * Cuaderno == Ábaco para reproducción de pasos y deshacer (Backspace).
 */

import { assertSupportedBase, normalizeBigInt } from "./radix-core.js";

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
   * Complemento a (B-1) por rueda (NOT bit a bit en Base 2).
   */
  invertAllWheels(regName = "M") {
    const arr = this[regName];
    for (let i = 0; i < this.wheelCount; i++) {
      arr[i] = this.base - 1 - arr[i];
    }
    this._updateSensors();
    return [...arr];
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
    for (let k = wheelCount - 1; k >= 0; k--) {
      const shiftedM = B0 * bigB ** BigInt(k);
      while (engine.getRegisterBigInt("A") >= shiftedM) {
        events.push(...engine.applyShiftedM("sub", k, 1));
        events.push(...engine.dropSingleAddMarble("Q", k).events);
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

  throw new Error(`Operación desconocida: ${op}`);
}

/**
 * Aplica una única `abacusAction` sobre `engine` manteniendo paridad exacta:
 *  - `flip-m`: invierte el registro M en Trinario Balanceado.
 *  - `mul-shift`: suma M desplazado `shiftK` veces y descuenta `count` del piso `shiftK` de Q.
 *  - `div-step`: resta M desplazado y suma `qDigit` en Q.
 */
export function applyAbacusStepAction(engine, action, sysId = "10") {
  if (!action || !engine) return [];
  if (action.mode === "add") {
    return engine.injectColumnImpulse("add", action.level, action.amount, "A");
  }
  if (action.mode === "sub") {
    return engine.injectColumnImpulse("sub", action.level, action.amount, "A");
  }
  if (action.mode === "flip-m" && typeof engine.flipRegister === "function") {
    engine.flipRegister("M");
    return [];
  }
  if (action.mode === "mul-shift") {
    const evs = engine.applyShiftedM("add", action.shiftK, action.count);
    if (sysId === "bal3" && typeof engine.dropSignedMarble === "function") {
      evs.push(...engine.dropSignedMarble("Q", action.shiftK, -action.count).events);
    } else if (action.count > 0) {
      evs.push(...engine.injectColumnImpulse("sub", action.shiftK, action.count, "Q"));
    }
    return evs;
  }
  if (action.mode === "div-step") {
    const evs = engine.applyShiftedM("sub", action.shiftK, action.qDigit);
    if (sysId === "bal3" && typeof engine.dropSignedMarble === "function") {
      evs.push(...engine.dropSignedMarble("Q", action.shiftK, action.qDigit).events);
    } else {
      for (let q = 0; q < action.qDigit; q++) {
        evs.push(...engine.dropSingleAddMarble("Q", action.shiftK).events);
      }
    }
    return evs;
  }
  return [];
}

/**
 * Sincroniza `abacusView` con un `plan` hasta `completedStepCount` pasos completados.
 * Soporta inicio limpio, alarma #DE, deshacer (Backspace) y aviso de desborde CF.
 */
export function syncAbacusToPlanProgress(abacusView, plan, completedStepCount = 0) {
  if (!abacusView || !plan) return false;
  const sysId = plan.systemId || String(plan.base || "10");
  abacusView.setBase(sysId);

  if (plan.error === "DIV_BY_ZERO") {
    abacusView.setValues({ A: plan.dividendBig || 0n, M: 0n, Q: 0n });
    abacusView.engine.DE = 1;
    abacusView.render();
    return false;
  }

  let overflow = false;
  if (plan.op === "add" || plan.op === "sub") {
    overflow = abacusView.setValues({ A: plan.aBig, M: plan.bBig, Q: 0n });
  } else if (plan.op === "mul") {
    overflow = abacusView.setValues({ A: 0n, M: plan.aBig, Q: plan.bBig });
  } else {
    overflow = abacusView.setValues({ A: plan.dividendBig, M: plan.divisorBig, Q: 0n });
  }

  const limit = Math.max(0, Math.min(completedStepCount, (plan.steps || []).length));
  for (let i = 0; i < limit; i++) {
    const step = plan.steps[i];
    if (step && step.abacusAction) {
      applyAbacusStepAction(abacusView.engine, step.abacusAction, sysId);
    }
  }
  abacusView.render();
  return overflow;
}
