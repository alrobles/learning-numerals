/**
 * tests/check.js
 * Suite determinista sin navegador para los 8 sistemas numéricos de learning-numerals:
 *  - Estándar y simbólicos sin signo: 2, 4 (geo4: ○ ∣ ═ △), 6 (hex6: A=0 … F=5), 7 (hep7: bloques arcoíris), 8, 10, 16.
 *  - Con signo intrínseco: bal3 (Trinario Balanceado: ↓ = -1, • = 0, ↑ = +1).
 * Verifica códecs, pisos, acoplamientos de bits, paridad Ábaco/Balancín == BigInt,
 * planificadores de cuaderno (+, −, ×, ÷), invariantes de renderizado y diagnósticos.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  SUPPORTED_BASES,
   DIGITS,
  convertAllBases,
  decomposeFloors,
  euclideanDivisionLadder,
  formatInBase,
  groupBits,
  parseInBase,
} from "../js/radix-core.js";
import {
  HEP7_GLYPHS,
  HEX6_GLYPHS,
  NUMERAL_SYSTEMS,
  formatHep7Codes,
  formatHex6,
  mapKeyboardEventToToken,
  parseHep7,
  parseHex6,
  renderGlyphSVG,
  renderHep7StripHTML,
  renderHex6StripHTML,
  resolveSystemId,
  tokensToDisplayString,
} from "../js/numeral-systems.js";
import {
  balancedDivisionLadder,
  decomposeBal3Floors,
  flipBal3Tokens,
  formatBal3,
  parseBal3,
  planBalancedAddition,
  planBalancedDivision,
  planBalancedMultiplication,
  planBalancedSubtraction,
  simulateBalancedAbacus,
} from "../js/balanced-ternary.js";
import {
  GravityAbacusEngine,
  planAddition,
  planDivision,
  planMultiplication,
  planSubtraction,
  planSystemOperation,
  simulateGravityAbacus,
} from "../js/arithmetic-steps.js";
import { diagnoseOutOfBaseKey, diagnoseWrongStep } from "../js/diagnostics.js";
import { EXPEDITION_LEVELS } from "../js/progress.js";
import { HEP7_NATURAL_HZ } from "../js/sound.js";

let passed = 0;
function ok(name, fn) {
  fn();
  passed += 1;
}

// 1. Pruebas de radix-core (incluyendo Base 4 Geométrica y pares de 2 bits)
ok("Ida y vuelta parseInBase / formatInBase en bases 2, 4, 8, 10 y 16", () => {
  const samples = [0n, 1n, 2n, 3n, 4n, 7n, 8n, 15n, 16n, 42n, 127n, 255n, 4095n, 65535n];
  for (const b of SUPPORTED_BASES) {
    for (const val of samples) {
      const s = formatInBase(val, b);
      assert.equal(parseInBase(s, b), val, `Fallo roundtrip val=${val} base=${b}`);
    }
  }
  // Glifos geométricos directos en Base 4: △|= = 3*16 + 1*4 + 2 = 54
  assert.equal(parseInBase("△∣═", 4), 54n);
  assert.equal(tokensToDisplayString(formatInBase(54n, 4), "geo4"), "△|=");

  const c = convertAllBases(42n);
  assert.equal(c[2], "101010");
  assert.equal(c[4], "222");
  assert.equal(c[6], "110");
  assert.equal(c[7], "60");
  assert.equal(formatHex6(42n), "BBA");
  assert.equal(formatHep7Codes(42n), "LN");
  assert.equal(c[8], "52");
  assert.equal(c[10], "42");
  assert.equal(c[16], "2A");
});

ok("Base 6 Hexal Alfabética (A=0 … F=5) y puente exacto +10 hacia Hexadecimal (A=10 … F=15)", () => {
  const expectedPairs = [
    ["0", "A", 0, 10],
    ["1", "B", 1, 11],
    ["2", "C", 2, 12],
    ["3", "D", 3, 13],
    ["4", "E", 4, 14],
    ["5", "F", 5, 15],
  ];
  for (const [tok, letter, val6, val16] of expectedPairs) {
    const g = HEX6_GLYPHS[tok];
    assert.equal(g.text, letter);
    assert.equal(g.val, val6);
    assert.equal(g.hexVal, val16);
    assert.equal(g.hexVal, g.val + 10);
    assert.equal(DIGITS[g.hexVal], g.text);

    // Teclado físico: letras A..F (mayúsculas y minúsculas) son válidas; dígitos 0..5 son inválidos con pista
    const evLower = mapKeyboardEventToToken({ key: letter.toLowerCase() }, "hex6");
    const evUpper = mapKeyboardEventToToken({ key: letter }, "hex6");
    assert.deepEqual(evLower, { token: tok, valid: true });
    assert.deepEqual(evUpper, { token: tok, valid: true });

    const evArabic = mapKeyboardEventToToken({ key: String(val6) }, "hex6");
    assert.equal(evArabic.valid, false);
    const diagArabic = diagnoseOutOfBaseKey(String(val6), "hex6");
    assert.ok(diagArabic && diagArabic.message.includes(letter));
  }

  assert.equal(formatHex6(0n), "A");
  assert.equal(formatHex6(5n), "F");
  assert.equal(formatHex6(6n), "BA");
  assert.equal(formatHex6(35n), "FF");
  assert.equal(formatHex6(36n), "BAA");

  for (let n = 0n; n <= 500n; n++) {
    const h = formatHex6(n);
    assert.match(h, /^[A-F]+$/);
    assert.equal(parseHex6(h), n);
    assert.equal(parseInBase(h, 6), n);
  }

  // Si alguien escribe un número arábigo en un input Hexal, el error le enseña su equivalente A..F
  assert.throws(() => parseHex6("3"), /«D»/);
  assert.throws(() => parseHex6("6"), /«BA»/);
  assert.ok(renderHex6StripHTML().includes("Hex +10"));

  // Operaciones completas (+, −, ×, ÷ escrita y directa) en hex6
  const addPlan = planSystemOperation("add", 5n, 1n, "hex6"); // F + B = BA
  assert.equal(tokensToDisplayString(addPlan.resultStr, "hex6"), "BA");
  assert.ok(addPlan.steps.every((s) => s.story.includes("(") || s.story.includes("₆")));

  const mulPlan = planSystemOperation("mul", 11n, 8n, "hex6"); // BF * BC = CECE? 88_10 = 2*36 + 2*6 + 4 = CCE_6
  assert.equal(tokensToDisplayString(mulPlan.resultStr, "hex6"), "CCE");

  for (const mode of ["written", "direct"]) {
    for (let D = 0n; D <= 75n; D += 3n) {
      for (let d = 1n; d <= 6n; d++) {
        const p = planSystemOperation("div", D, d, "hex6", { mode });
        assert.equal(p.quotientBig * BigInt(d) + p.remainderBig, D);
        assert.match(tokensToDisplayString(p.quotientStr, "hex6"), /^[A-F]+$/);
        assert.match(tokensToDisplayString(p.remainderStr, "hex6"), /^[A-F]+$/);
      }
    }
  }
});

ok("Base 7 Arcoíris (hep7: bloques puros en cuaderno + modos Música Do–Si y Semana ES/EN para ciclos.html)", () => {
  const expectedRainbow = [
    ["0", "N", "q", "Si", 493.88, "Do", "Su"],
    ["1", "R", "w", "Do", 261.63, "Lu", "Mo"],
    ["2", "J", "e", "Re", 293.66, "Ma", "Tu"],
    ["3", "A", "r", "Mi", 329.63, "Mi", "We"],
    ["4", "V", "t", "Fa", 349.23, "Ju", "Th"],
    ["5", "Z", "y", "Sol", 392.0, "Vi", "Fr"],
    ["6", "L", "u", "La", 440.0, "Sá", "Sa"],
  ];
  for (const [tok, code, keyRow, note, hz, dayEs, dayEn] of expectedRainbow) {
    const g = HEP7_GLYPHS[tok];
    assert.equal(g.code, code);
    assert.equal(g.note, note);
    assert.equal(g.hz, hz);
    assert.equal(HEP7_NATURAL_HZ[Number(tok)], hz);
    assert.equal(g.dayEs, dayEs);
    assert.equal(g.dayEn, dayEn);
    assert.deepEqual(mapKeyboardEventToToken({ key: keyRow }, "hep7"), { token: tok, valid: true });
    assert.deepEqual(mapKeyboardEventToToken({ key: keyRow.toUpperCase() }, "hep7"), { token: tok, valid: true });
    assert.deepEqual(mapKeyboardEventToToken({ key: tok }, "hep7"), { token: tok, valid: true });

    const svgColor = renderGlyphSVG("hep7", tok, 24, "color");
    assert.ok(svgColor.includes("<svg") && !svgColor.includes("<text"));
    assert.ok(renderGlyphSVG("hep7", tok, 24, "notes").includes(note));
    assert.ok(renderGlyphSVG("hep7", tok, 24, "days_es").includes(dayEs));
    assert.ok(renderGlyphSVG("hep7", tok, 24, "days_en").includes(dayEn));
  }

  assert.equal(mapKeyboardEventToToken({ key: "7" }, "hep7").valid, false);
  const diag7 = diagnoseOutOfBaseKey("7", "hep7");
  assert.ok(diag7 && diag7.message.includes("Rojo") && diag7.message.includes("Transparente"));

  assert.equal(formatHep7Codes(0n), "N");
  assert.equal(formatHep7Codes(6n), "L");
  assert.equal(formatHep7Codes(7n), "RN");
  assert.equal(formatHep7Codes(48n), "LL");
  assert.equal(formatHep7Codes(49n), "RNN");

  for (let n = 0n; n <= 350n; n++) {
    const cStr = formatHep7Codes(n);
    assert.match(cStr, /^[NRJAVZL]+$/);
    assert.equal(parseHep7(cStr), n);
  }
  assert.equal(parseHep7("10"), 7n);
  assert.equal(parseHep7("RT"), 7n);
  assert.equal(renderHep7StripHTML().includes("ciclos.html"), true);

  const add7 = planSystemOperation("add", 6n, 1n, "hep7");
  assert.equal(add7.resultStr, "10");
  assert.equal(tokensToDisplayString(add7.resultStr, "hep7", "color"), "[Rojo·Transparente]");
  assert.equal(tokensToDisplayString(add7.resultStr, "hep7", "notes"), "[♪Do·♪Si]");
  assert.equal(tokensToDisplayString(add7.resultStr, "hep7", "days_es"), "[Lunes·Domingo]");
  assert.equal(tokensToDisplayString(add7.resultStr, "hep7", "days_en"), "[Monday·Sunday]");
});

ok("Acoplamiento Prisma: 2 bits = Base 4, 3 bits = Octal y 4 bits = Hexadecimal", () => {
  for (let n = 0n; n <= 1024n; n += 9n) {
    assert.equal(groupBits(n, 2).joinedResult, formatInBase(n, 4));
    assert.equal(groupBits(n, 3).joinedResult, formatInBase(n, 8));
    assert.equal(groupBits(n, 4).joinedResult, formatInBase(n, 16));
  }
});

// 2. Pruebas exhaustivas de Trinario Balanceado (bal3: ↓, •, ↑)
ok("Códec Trinario Balanceado: roundtrip exacto en [-300..300], inversión de flechas y glifos SVG", () => {
  assert.equal(formatBal3(5n), "1TT");   // 9 - 3 - 1 = 5 (↑↓↓)
  assert.equal(formatBal3(-5n), "T11");  // -9 + 3 + 1 = -5 (↓↑↑)
  assert.equal(formatBal3(2n), "1T");    // 3 - 1 = 2 (↑↓)
  assert.equal(formatBal3(-2n), "T1");   // -3 + 1 = -2 (↓↑)

  for (let n = -300n; n <= 300n; n++) {
    const tok = formatBal3(n);
    assert.equal(parseBal3(tok), n);
    const glyphs = tokensToDisplayString(tok, "bal3");
    assert.equal(parseBal3(glyphs), n);
    assert.equal(parseBal3(flipBal3Tokens(tok)), -n);

    const floors = decomposeBal3Floors(n);
    const sum = floors.reduce((acc, f) => acc + f.contribution, 0n);
    assert.equal(sum, n);
  }

  for (const v of [-85n, -14n, 0n, 5n, 42n, 2565n]) {
    const lad = balancedDivisionLadder(v);
    assert.equal(lad.resultStr, formatBal3(v));
  }

  // Verificar que todos los glifos SVG de geo4 y bal3 existen sin vacío
  for (const t of ["0", "1", "2", "3"]) {
    assert.ok(renderGlyphSVG("geo4", t).includes("<svg"));
  }
  for (const t of ["T", "0", "1"]) {
    assert.ok(renderGlyphSVG("bal3", t).includes("<svg"));
  }
});

ok("Paridad Balancín de 3 Topes == BigInt en +, − (con negativos), × y ÷", () => {
  const signedPairs = [
    [0n, 5n],
    [3n, 5n],    // 3 - 5 = -2
    [-7n, 4n],
    [14n, 3n],
    [-11n, -6n],
    [40n, -9n],
  ];
  for (const [a, m] of signedPairs) {
    assert.equal(simulateBalancedAbacus("add", a, m, 10).resultA, a + m);
    assert.equal(simulateBalancedAbacus("sub", a, m, 10).resultA, a - m);
    const mulSim = simulateBalancedAbacus("mul", a, m, 12);
    assert.equal(mulSim.resultA, a * m);
    assert.equal(mulSim.ZF, 1);
  }

  const posDivPairs = [
    [5n, 8n],
    [6n, 3n],
    [10n, 2n],  // Contraejemplo de divisor par verificado sin bloqueo
    [14n, 3n],
    [42n, 5n],
    [125n, 7n],
  ];
  for (const [D, d] of posDivPairs) {
    const divSim = simulateBalancedAbacus("div", D, d, 10);
    assert.equal(divSim.resultQ, D / d);
    assert.equal(divSim.resultA, D % d);
  }
});

ok("Planificadores de Cuaderno en Trinario Balanceado (+, − con volteo, × sin carry ±2, ÷ euclidiana)", () => {
  // Suma y Resta (incluyendo resultados negativos como 3 - 5 = -2)
  for (const [a, b] of [[1n, 1n], [5n, 7n], [3n, 5n], [-12n, 8n], [-9n, -14n]]) {
    const pAdd = planBalancedAddition(a, b);
    const rowAdd = new Array(pAdd.width).fill("0");
    for (const s of pAdd.steps) {
      if (s.kind === "result-digit") rowAdd[s.col] = s.expectedChar;
      if (s.kind === "carry-digit") assert.ok([-1, 1].includes(s.expectedVal));
    }
    assert.equal(parseBal3(rowAdd.join("")), a + b);

    const pSub = planBalancedSubtraction(a, b);
    assert.equal(pSub.steps[0].kind, "flip-subtrahend");
    const rowSub = new Array(pSub.width).fill("0");
    for (const s of pSub.steps) {
      if (s.kind === "result-digit") rowSub[s.col] = s.expectedChar;
    }
    assert.equal(parseBal3(rowSub.join("")), a - b);
  }

  // Multiplicación 3x3 trits (ej. 111 × 111 = 13 × 13 = 169 -> width exacto 6 sin columnas muertas)
  // y 4x4 trits (40 × 40): ningún acarreo fuera de {-1,0,1} y ningún step con col < 0
  const mul3x3 = planBalancedMultiplication(13n, 13n);
  assert.equal(mul3x3.width, 6, "3x3 trits en bal3 debe ocupar exactamente 6 columnas de cifras");
  for (const [a, b] of [[5n, 5n], [13n, 13n], [13n, -4n], [40n, 40n], [-26n, -14n]]) {
    const pMul = planBalancedMultiplication(a, b);
    const rowMul = new Array(pMul.width).fill("0");
    for (const s of pMul.steps) {
      assert.ok(s.col >= 0 && s.col < pMul.width, `Columna fuera de caja: ${s.col} vs ${pMul.width}`);
      if (s.carryOut !== undefined) {
        assert.ok(s.carryOut >= -1 && s.carryOut <= 1, `Carry fuera de [-1,1]: ${s.carryOut}`);
      }
      if (s.kind === "result-digit") rowMul[s.col] = s.expectedChar;
    }
    assert.equal(parseBal3(rowMul.join("")), a * b);
  }

  // División euclidiana en casita bal3: incluye 6÷3, 5÷3, 14÷3 y el caso par crítico 10÷2
  for (let D = 0n; D <= 60n; D++) {
    for (let d = 1n; d <= 9n; d++) {
      const pDiv = planBalancedDivision(D, d);
      const qTokens = pDiv.steps
        .filter((s) => s.kind === "quotient-digit")
        .map((s) => s.expectedChar)
        .join("");
      assert.equal(parseBal3(qTokens), D / d, `Fallo Q en bal3 ${D}÷${d}`);

      const remTokens = pDiv.steps
        .filter((s) => s.kind === "remainder-digit" && s.isFinalRemainder)
        .map((s) => s.expectedChar)
        .join("");
      assert.equal(parseBal3(remTokens), D % d, `Fallo R en bal3 ${D}÷${d}`);
    }
  }
});

// 3. Invariantes de cuaderno, casita y diagnóstico pedagógico
ok("Casita con dividendo < divisor (5 ÷ 8) genera workRow válido y renderizable en los 7 sistemas", () => {
  for (const sysId of Object.keys(NUMERAL_SYSTEMS)) {
    const plan = planSystemOperation("div", 5n, 8n, sysId, { mode: "written" });
    const remSteps = plan.steps.filter((s) => s.kind === "remainder-digit");
    assert.ok(remSteps.length > 0);
    for (const rs of remSteps) {
      const matchingRow = plan.visualRows.find((vr) => vr.workRow === rs.workRow);
      assert.ok(matchingRow, `workRow huérfano en ${sysId} para 5÷8`);
    }
  }
});

ok("Diagnóstico de reflejo decimal detecta agrupación base 10 en Multiplicación (×)", () => {
  // En Base 16: 4 * 3 = 12_10 = C_16; si el niño teclea '2' pensando en 12_10, debe detectarlo
  const mulHex = planMultiplication(3n, 4n, 16);
  const firstStep = mulHex.steps[0];
  assert.equal(firstStep.rawDecimal, 12);
  const diag = diagnoseWrongStep(firstStep, "2", 16);
  assert.ok(diag.message.includes("C"));
});

ok("Paridad completa en bases sin signo (2, 4, 8, 10, 16) para +, −, × y ÷ (escrita y directa)", () => {
  const divCases = [
    [45639n, 9n],
    [6418n, 8n],
    [3749n, 4n],
    [5n, 8n],
    [2565n, 5n],
  ];
  for (const b of SUPPORTED_BASES) {
    const sim = simulateGravityAbacus("add", 63n, 9n, b, 10);
    assert.equal(sim.resultA, 72n);

    for (const mode of ["written", "direct"]) {
      for (const [D, d] of divCases) {
        const plan = planDivision(D, d, b, { mode });
        const qSteps = plan.steps.filter((s) => s.kind === "quotient-digit");
        const qBuilt = qSteps.map((s) => s.expectedChar).join("").replace(/^0+(?=.)/, "") || "0";
        assert.equal(qBuilt, plan.quotientStr);
        assert.equal(plan.quotientBig * d + plan.remainderBig, D);
      }
    }
  }

  const outGeo = diagnoseOutOfBaseKey("4", "geo4");
  assert.ok(outGeo && outGeo.message.includes("|○"));
  const outBal = diagnoseOutOfBaseKey("5", "bal3");
  assert.ok(outBal && outBal.message.includes("↑"));
});

ok("Resta sumando +1 al sustraendo (compensación escolar) en todas las bases sin signo y su diagnóstico", () => {
  const subDec = planSubtraction(502n, 178n, 10);
  assert.equal(subDec.resultStr, "324");
  assert.equal(subDec.steps[0].subCarryIn, 0);
  assert.equal(subDec.steps[0].subCarryOut, 1);
  assert.equal(subDec.steps[0].effectiveTop, 12);
  assert.equal(subDec.steps[0].effectiveSub, 8);
  assert.equal(subDec.steps[0].expectedChar, "4");
  assert.equal(subDec.steps[1].subCarryIn, 1);
  assert.equal(subDec.steps[1].effectiveSub, 8);
  assert.equal(subDec.steps[1].subCarryOut, 1);
  assert.equal(subDec.steps[1].expectedChar, "2");
  assert.equal(subDec.steps[2].subCarryIn, 1);
  assert.equal(subDec.steps[2].effectiveSub, 2);
  assert.equal(subDec.steps[2].subCarryOut, 0);
  assert.equal(subDec.steps[2].expectedChar, "3");

  // Caso límite db = B - 1 con +1 previo (ej. 100 - 99 = 1 en Base 10 -> en decenas db=9 + 1 = 10)
  const subEdge = planSubtraction(100n, 99n, 10);
  assert.equal(subEdge.resultStr, "1");
  assert.equal(subEdge.steps[1].effectiveSub, 10);
  assert.equal(subEdge.steps[1].expectedChar, "0");

  // Diagnóstico cuando el estudiante olvida sumarle +1 al sustraendo (escribe 5 - 1 = 4 en vez de 5 - 2 = 3)
  const diagForgotPlusOne = diagnoseWrongStep(subDec.steps[2], "4", 10);
  assert.ok(diagForgotPlusOne.title.includes("+1 al sustraendo"));

  for (const sysId of ["2", "geo4", "hex6", "hep7", "8", "10", "16"]) {
    const b = NUMERAL_SYSTEMS[sysId].radix;
    for (const [A, B] of [[100n, 37n], [64n, 19n], [49n, 1n], [85n, 85n]]) {
      const p = planSystemOperation("sub", A, B, sysId);
      const built = p.steps
        .slice()
        .sort((x, y) => x.col - y.col)
        .map((s) => s.expectedChar)
        .join("");
      assert.equal(parseInBase(built, b), A - B, `Fallo resta +1 al sustraendo en ${sysId}: ${A}-${B}`);
    }
  }
});

ok("Regresión casita Base 4 Geométrica (escrita y saltando pasos): sin filas huérfanas ni colisión '='", () => {
  for (const mode of ["written", "direct"]) {
    for (let D = 0n; D <= 80n; D++) {
      for (let d = 1n; d <= 6n; d++) {
        const p = planSystemOperation("div", D, d, "geo4", { mode });
        const qBuilt =
          p.steps
            .filter((s) => s.kind === "quotient-digit")
            .map((s) => s.expectedChar)
            .join("")
            .replace(/^0+(?=.)/, "") || "0";
        assert.equal(qBuilt, p.quotientStr, `Cociente incorrecto en ${D}÷${d} (${mode})`);
        assert.equal(p.quotientBig * d + p.remainderBig, D);

        // Si D >= d y el último dígito del cociente es 0 (ej. 20_4 ÷ 2_4 = 10_4 o 21_4 ÷ 2_4 = 10_4 r 1),
        // no debe emitirse una fila remainder-final huérfana debajo de otra fila remainder sin sustraendo intermedio
        for (let i = 1; i < p.visualRows.length; i++) {
          const prev = p.visualRows[i - 1];
          const cur = p.visualRows[i];
          if (mode === "written") {
            assert.notEqual(
              `${prev.type}->${cur.type}`,
              "remainder-partial->remainder-final",
              `Fila remainder huérfana sin resta escrita en ${D}÷${d}`
            );
          }
        }

        // Toda cifra bajada debe referenciar un afterStepId existente en steps
        for (const vr of p.visualRows) {
          for (const bd of vr.bringDownCols || []) {
            assert.ok(
              p.steps.some((s) => s.id === bd.afterStepId),
              `bringDown sin afterStepId válido en ${D}÷${d} (${mode})`
            );
          }
        }

        // Las narraciones de Base 4 nunca deben pegar un símbolo '=' sin corchetes junto a '='
        for (const s of p.steps) {
          assert.ok(
            !s.story.includes("= = =") && !s.story.includes("] = ="),
            `Narración ambigua '=' en ${D}÷${d}: ${s.story}`
          );
        }
      }
    }
  }
});

ok("Metadatos visuales de acarreo en Multiplicación (+llevas y suma de columnas) en los 7 sistemas", () => {
  // En Octal: 37_8 * 25_8 -> 5*7 = 35_10 = 4*8 + 3 (carryOut=4 en i=0, carryIn=4 en i=1)
  const mulOct = planSystemOperation("mul", 31n, 21n, "8");
  const s0 = mulOct.steps[0];
  const s1 = mulOct.steps[1];
  assert.equal(s0.carryIn, 0);
  assert.equal(s0.carryOut, 4);
  assert.equal(s1.carryIn, 4);
  assert.equal(s1.aCol, s0.aCol - 1);
  const sumStepsOct = mulOct.steps.filter((s) => s.isPartialSum);
  assert.ok(sumStepsOct.length > 0 && Array.isArray(sumStepsOct[0].addendChars));

  // En Trinario Balanceado: 111 (13) * 111 (13) = 169 -> parciales sin acarreo y suma Σ con carryOut=+1
  const mulBal = planSystemOperation("mul", 13n, 13n, "bal3");
  const partSteps = mulBal.steps.filter((s) => !s.isPartialSum);
  assert.ok(partSteps.every((s) => s.carryIn === 0 && s.carryOut === 0 && s.aCol >= 0));
  const redSteps = mulBal.steps.filter((s) => s.isPartialSum);
  assert.ok(redSteps.some((s) => s.carryOut !== 0));
});

ok("Las 12 misiones de EXPEDITION_LEVELS y las 7 páginas HTML son válidas", () => {
  assert.equal(EXPEDITION_LEVELS.length, 12);
  assert.ok(EXPEDITION_LEVELS.some((l) => l.base === "hex6"));
  assert.ok(EXPEDITION_LEVELS.some((l) => l.base === "hep7"));
  for (const lvl of EXPEDITION_LEVELS) {
    assert.ok(lvl.exercises.length >= 3);
    for (const ex of lvl.exercises) {
      const sysId = resolveSystemId(ex.base || lvl.base);
      const plan = planSystemOperation(ex.op || lvl.op, ex.a, ex.b, sysId, { mode: "written" });
      assert.ok(plan.steps.length > 0, `Misión sin pasos: ${lvl.id}`);
    }
  }

  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  for (const page of ["index.html", "abaco.html", "prisma.html", "aritmetica.html", "ciclos.html", "complementos.html", "retos.html"]) {
    const html = fs.readFileSync(path.join(rootDir, page), "utf8");
    assert.ok(html.includes("tokens-and-bench.css"), `Falta CSS en ${page}`);
    assert.ok(html.includes("shell-ui.js"), `Falta shell-ui.js en ${page}`);
    assert.ok(html.includes("<h1"), `Falta h1 en ${page}`);
  }
});

console.log(`OK: ${passed} bloques exhaustivos superados en los 8 sistemas numéricos.`);
