/**
 * tests/check-labs.js
 * Verificación determinista de remediación P0/P1, paridad Cuaderno == Ábaco,
 * modos lúdicos (Detective, Bachet, Apuesta de Acarreo), Odómetro de Complementos
 * y reglas de calidad del laboratorio (<= 800 LOC, 0 XSS, 127.0.0.1).
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { NUMERAL_SYSTEMS } from "../js/numeral-systems.js";
import {
  GravityAbacusEngine,
  applyAbacusStepAction,
  planSystemOperation,
} from "../js/arithmetic-steps.js";
import { BalancedSeesawEngine, formatBal3 } from "../js/bal3-abacus.js";
import { diagnoseWrongStep } from "../js/diagnostics.js";
import {
  countPlanCarries,
  createBachetChallenge,
  createWheelDetectiveRound,
  evaluateBachetPans,
  evaluateCarryBet,
  evaluateWheelDetectiveGuess,
} from "../js/kids-labs.js";
import {
  buildComplementPlan,
  simulateOdometerComplement,
} from "../js/complement-engine.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;

function ok(name, fn) {
  fn();
  passed += 1;
}

ok("Cero spoilers: todo paso en los 8 sistemas tiene prompt sin respuesta y hint distinto", () => {
  const spoilerRx = /\b(?:escribe|pon)\s+(?:[0-9A-F](?=[\s.,;]|$)|[↑↓•○|=△])/i;
  for (const sysId of Object.keys(NUMERAL_SYSTEMS)) {
    for (const op of ["add", "sub", "mul", "div"]) {
      const a = op === "sub" ? 21n : 19n;
      const b = op === "div" ? 4n : 7n;
      const plan = planSystemOperation(op, a, b, sysId, { mode: "written" });
      assert.ok(plan.steps.length > 0, `${sysId} ${op} sin pasos`);
      for (const st of plan.steps) {
        assert.ok(typeof st.prompt === "string" && st.prompt.length > 5, `Falta prompt en ${sysId} ${op} ${st.id}`);
        assert.ok(typeof st.hint === "string" && st.hint.length > 5, `Falta hint en ${sysId} ${op} ${st.id}`);
        assert.ok(!spoilerRx.test(st.prompt), `Spoiler en prompt (${sysId} ${op}): ${st.prompt}`);
      }
    }
  }

  // Fallback genérico en diagnoseWrongStep no regala step.story
  const addHex = planSystemOperation("add", 5n, 2n, "hex6");
  const st = addHex.steps[0];
  const diag = diagnoseWrongStep(st, "A", "hex6");
  assert.notEqual(diag.message, st.story);
});

ok("Paridad Cuaderno == Ábaco: flip M en bal3 y consumo de Q en mul-shift", () => {
  const seesaw = new BalancedSeesawEngine(6);
  seesaw.setRegisterFromBigInt("M", 5n);
  seesaw.flipRegister("M");
  assert.equal(seesaw.getRegisterBigInt("M"), -5n);

  const mulPlan = planSystemOperation("mul", 11n, 6n, "8");
  const g = new GravityAbacusEngine(8, 6);
  g.setRegisterFromBigInt("A", 0n);
  g.setRegisterFromBigInt("M", mulPlan.aBig);
  g.setRegisterFromBigInt("Q", mulPlan.bBig);
  for (const s of mulPlan.steps) {
    if (s.abacusAction) applyAbacusStepAction(g, s.abacusAction, "8");
  }
  assert.equal(g.getRegisterBigInt("A"), 66n);
  assert.equal(g.getRegisterBigInt("Q"), 0n);
  assert.equal(g.ZF, 1);
});

ok("Laboratorios para niños: Apuesta de Acarreo, Detective de Ruedas y Balanza de Bachet [-40..40]", () => {
  const addCarry = planSystemOperation("add", 9n, 1n, "10"); // 9 + 1 = 10 -> 1 acarreo
  assert.equal(countPlanCarries(addCarry), 1);
  assert.equal(evaluateCarryBet(addCarry, "1").hit, true);
  assert.equal(evaluateCarryBet(addCarry, "0").hit, false);

  const round = createWheelDetectiveRound(["8", "16"], () => 0.0);
  assert.equal(round.secretSysId, "8");
  assert.equal(evaluateWheelDetectiveGuess(round, "16", 1).correct, false);
  assert.equal(evaluateWheelDetectiveGuess(round, "8", 1).correct, true);

  const ch = createBachetChallenge("std", () => 0.25);
  assert.ok(ch.targetBig >= -40n && ch.targetBig <= 40n);

  // Barrido exhaustivo [-40..40]: la forma canónica bal3 siempre equilibra exactamente
  for (let t = -40n; t <= 40n; t++) {
    const canon = formatBal3(t, 4);
    const trits4 = [0, 1, 2, 3].map((i) => {
      const chTok = canon[canon.length - 1 - i];
      return chTok === "1" ? 1 : chTok === "T" ? -1 : 0;
    });
    const ev = evaluateBachetPans(t, trits4);
    assert.equal(ev.balanced, true, `Fallo equilibrio Bachet para ${t}`);
    assert.equal(ev.canonicalVerified, true);
  }
});

ok("Odómetro de Complementos: barrido completo 16x16 (4 bits), 8 bits y Decimal 2 ruedas", () => {
  for (let a = 0n; a < 16n; a++) {
    for (let m = 0n; m < 16n; m++) {
      const plan = buildComplementPlan(a, m, { base: 2, width: 4 });
      const sim = simulateOdometerComplement(a, m, { base: 2, width: 4 });
      assert.equal(sim.finalA, plan.odometerResultBig);
      assert.equal(sim.finalCF, plan.droppedCarryCF);
      if (a >= m) {
        assert.equal(plan.isExactNonNegative, true);
        assert.equal(plan.odometerResultBig, a - m);
        assert.equal(plan.droppedCarryCF, m === 0n ? 0 : 1);
      } else {
        if (a - m >= -8n) {
          assert.equal(plan.decodedSignedBig, a - m);
        }
        assert.equal(plan.droppedCarryCF, 0);
      }
    }
  }

  const p8 = simulateOdometerComplement(200n, 75n, { base: 2, width: 8 });
  assert.equal(p8.finalA, 125n);
  assert.equal(p8.finalCF, 1);

  const pDec = simulateOdometerComplement(42n, 17n, { base: 10, width: 2 });
  assert.equal(pDec.finalA, 25n);
  assert.equal(pDec.finalCF, 1);
});

ok("Gobernanza Factory: <= 800 LOC por archivo, 7 HTML válidos, 0 innerHTML(err), serve.py en 127.0.0.1", () => {
  const dirs = ["", "css", "js", "tests", "scripts"];
  for (const d of dirs) {
    const fullDir = path.join(ROOT, d);
    for (const file of fs.readdirSync(fullDir)) {
      if (!/\.(html|css|js|py)$/.test(file)) continue;
      const p = path.join(fullDir, file);
      const text = fs.readFileSync(p, "utf8");
      const loc = text.split("\n").length;
      assert.ok(loc <= 800, `${path.join(d, file)} excede 800 LOC (${loc})`);
      if (/\.(html|js)$/.test(file)) {
        assert.ok(!/innerHTML\s*=.*err\.message/.test(text), `Posible XSS innerHTML(err.message) en ${file}`);
      }
    }
  }

  for (const page of ["index.html", "abaco.html", "prisma.html", "aritmetica.html", "ciclos.html", "complementos.html", "retos.html"]) {
    const html = fs.readFileSync(path.join(ROOT, page), "utf8");
    assert.ok(html.includes("tokens-and-bench.css"), `Falta CSS en ${page}`);
    assert.ok(html.includes("shell-ui.js"), `Falta shell-ui.js en ${page}`);
    assert.ok(html.includes("<h1"), `Falta h1 en ${page}`);
  }

  const servePy = fs.readFileSync(path.join(ROOT, "scripts/serve.py"), "utf8");
  assert.ok(servePy.includes('"127.0.0.1"'), "serve.py debe escuchar en 127.0.0.1 por defecto");
});

console.log(`OK: ${passed} bloques de auditoría y laboratorios superados.`);
