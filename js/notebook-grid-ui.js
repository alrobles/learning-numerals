/**
 * notebook-grid-ui.js
 * Controlador interactivo del Cuaderno Dual Multibase (+, −, × y Casita ÷)
 * para los 7 sistemas ('2', 'geo4', 'bal3', 'hex6', '8', '10', '16'),
 * con glifos vectoriales SVG, cursor CSS libre de colisión con '•' y
 * espejo Decimal (Base 10) autorrellenado a la derecha.
 */

import { DIGITS, charToVal, formatInBase } from "./radix-core.js";
import {
  HEX6_LETTER_TO_TOKEN,
  getSystemSpec,
  mapKeyboardEventToToken,
  renderGlyphSVG,
  resolveSystemId,
  tokensToDisplayString,
  tokensToInlineHTML,
} from "./numeral-systems.js";
import {
  planAddition,
  planDivision,
  planMultiplication,
  planSubtraction,
} from "./arithmetic-steps.js";
import { diagnoseOutOfBaseKey, diagnoseWrongStep } from "./diagnostics.js";
import { recordExerciseSolved, recordStepAttempt } from "./progress.js";
import { sound } from "./sound.js";

function absBig(x) {
  return x < 0n ? -x : x;
}

export class NotebookGridController {
  constructor({ stageEl, keypadEl, storyEl, xrayEl, onStepAbacus, onSolved, onStateChange }) {
    this.stageEl = stageEl;
    this.keypadEl = keypadEl;
    this.storyEl = storyEl;
    this.xrayEl = xrayEl;
    this.onStepAbacus = onStepAbacus || (() => {});
    this.onSolved = onSolved || (() => {});
    this.onStateChange = onStateChange || (() => {});

    this.plan = null;
    this.stepIndex = 0;
    this.enteredByStepId = new Map();
    this.wrongStepId = null;
    this.xrayVisible = false;
    this.levelId = null;

    this._lastStageW = 0;
    this._bindKeyboard();
    if (typeof ResizeObserver !== "undefined" && this.stageEl) {
      this._ro = new ResizeObserver((entries) => {
        const w = Math.round(entries[0]?.contentRect?.width || this.stageEl.clientWidth || 0);
        if (this.plan && w > 0 && Math.abs(w - this._lastStageW) >= 3) {
          this.renderGrid();
        }
      });
      this._ro.observe(this.stageEl);
    }
  }

  getSystemId() {
    if (!this.plan) return "10";
    return resolveSystemId(this.plan.systemId || this.plan.base);
  }

  loadPlan(plan, { levelId = null, xrayVisible = false } = {}) {
    this.plan = plan;
    this.stepIndex = 0;
    this.enteredByStepId.clear();
    this.wrongStepId = null;
    this.levelId = levelId;
    this.xrayVisible = xrayVisible;

    this.renderKeypad();
    this.renderGrid();
    this._announceCurrentStep();
    this.onStateChange(this.getCurrentState());
  }

  setXray(visible) {
    this.xrayVisible = Boolean(visible);
    this._updateXrayBox();
    this.onStateChange(this.getCurrentState());
  }

  getCurrentStep() {
    if (!this.plan || !this.plan.steps) return null;
    return this.plan.steps[this.stepIndex] || null;
  }

  isCompleted() {
    return Boolean(this.plan && this.plan.steps && this.stepIndex >= this.plan.steps.length);
  }

  getCurrentState() {
    return {
      plan: this.plan,
      systemId: this.getSystemId(),
      stepIndex: this.stepIndex,
      currentStep: this.getCurrentStep(),
      completed: this.isCompleted(),
      xrayVisible: this.xrayVisible,
    };
  }

  revealHint() {
    const step = this.getCurrentStep();
    if (!step) return;
    this._setStory("Pista del paso actual", step.story, "normal");
  }

  autoSolveCurrentStep() {
    const step = this.getCurrentStep();
    if (!step) return;
    if (step.kind === "flip-subtrahend") {
      this.executeFlipStep({ fromAuto: true });
      return;
    }
    this.handleDigitInput(step.expectedChar, { fromAuto: true });
  }

  executeFlipStep({ fromAuto = false } = {}) {
    const step = this.getCurrentStep();
    if (!step || step.kind !== "flip-subtrahend") return;
    this.wrongStepId = null;
    sound.playFlipSweep();
    if (!fromAuto) recordStepAttempt("bal3", true);
    this.stepIndex += 1;
    this.renderGrid();
    if (this.isCompleted()) {
      sound.playSolvedChord();
      if (!fromAuto) recordExerciseSolved("bal3", this.plan.op, this.levelId);
      this._announceSolved();
      this.onSolved(this.plan);
    } else {
      this._announceCurrentStep();
    }
    this.onStateChange(this.getCurrentState());
  }

  _bindKeyboard() {
    if (typeof window === "undefined") return;
    window.addEventListener("keydown", (ev) => {
      if (!this.plan || this.isCompleted()) return;
      const tag = (ev.target && ev.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;

      const step = this.getCurrentStep();
      if (step && step.kind === "flip-subtrahend") {
        if (ev.key === "Enter" || ev.key === " " || ev.key.toUpperCase() === "F") {
          ev.preventDefault();
          this.executeFlipStep();
          return;
        }
      }

      if (ev.key.toUpperCase() === "H") {
        ev.preventDefault();
        this.revealHint();
        return;
      }

      const sysId = this.getSystemId();
      const mapped = mapKeyboardEventToToken(ev, sysId);
      if (!mapped) return;

      ev.preventDefault();
      if (!mapped.valid) {
        sound.playSoftAlert();
        const diag = diagnoseOutOfBaseKey(mapped.token, sysId);
        if (diag) this._setStory(diag.title, diag.message, "alert");
        return;
      }
      this.handleDigitInput(mapped.token);
    });
  }

  handleDigitInput(rawToken, { fromAuto = false } = {}) {
    if (!this.plan || this.isCompleted()) return;
    const step = this.getCurrentStep();
    if (!step) return;

    if (step.kind === "flip-subtrahend") {
      this._setStory(
        "Primero voltea las flechas del sustraendo",
        "Pulsa el botón «¡Voltear flechas de abajo!» (o Enter) antes de sumar las columnas.",
        "alert"
      );
      sound.playSoftAlert();
      return;
    }

    const sysId = this.getSystemId();
    const spec = getSystemSpec(sysId);
    let ch = String(rawToken).toUpperCase();
    if (sysId === "hex6" && HEX6_LETTER_TO_TOKEN[ch] !== undefined) {
      ch = HEX6_LETTER_TO_TOKEN[ch];
    }

    if (!spec.tokens.includes(ch)) {
      sound.playSoftAlert();
      const diag = diagnoseOutOfBaseKey(ch, sysId);
      if (diag) this._setStory(diag.title, diag.message, "alert");
      return;
    }

    if (ch === step.expectedChar) {
      this.wrongStepId = null;
      this.enteredByStepId.set(step.id, ch);
      if (!fromAuto) recordStepAttempt(sysId, true);
      sound.playKeyOk(step.expectedVal, sysId === "bal3" ? "bal3" : spec.radix);

      if (step.abacusAction) {
        this.onStepAbacus(step.abacusAction, step);
      }

      this.stepIndex += 1;
      this.renderGrid();

      if (this.isCompleted()) {
        sound.playSolvedChord();
        if (!fromAuto) {
          recordExerciseSolved(sysId, this.plan.op, this.levelId);
        }
        this._announceSolved();
        this.onSolved(this.plan);
      } else {
        this._announceCurrentStep();
      }
      this.onStateChange(this.getCurrentState());
    } else {
      this.wrongStepId = step.id;
      this.enteredByStepId.set(step.id, ch);
      recordStepAttempt(sysId, false);
      sound.playSoftAlert();
      const diag = diagnoseWrongStep(step, ch, sysId);
      this.renderGrid();
      this._setStory(diag.title, diag.message, "alert");
    }
  }

  _announceCurrentStep() {
    if (!this.plan) return;
    if (this.plan.error === "DIV_BY_ZERO") {
      this._setStory(
        "Alarma #DE: División entre cero",
        "No se puede repartir entre 0 porque restar 0 nunca vacía el acumulador.",
        "alert"
      );
      this._updateXrayBox();
      return;
    }
    const step = this.getCurrentStep();
    if (!step) return;
    const spec = getSystemSpec(this.getSystemId());
    const stepNum = `${this.stepIndex + 1}/${this.plan.steps.length}`;
    this._setStory(`Paso ${stepNum} · ${spec.name}`, step.story, "normal");
    this._updateXrayBox();
  }

  _announceSolved() {
    const sysId = this.getSystemId();
    const spec = getSystemSpec(sysId);
    const sub = spec.sub;
    let msg = "";
    if (this.plan.op === "div") {
      const dDisp = tokensToDisplayString(this.plan.dividendStr, sysId);
      const vDisp = tokensToDisplayString(this.plan.divisorStr, sysId);
      const qDisp = tokensToDisplayString(this.plan.quotientStr, sysId);
      const rDisp = tokensToDisplayString(this.plan.remainderStr, sysId);
      msg = `¡Exacto! ${dDisp}${sub} ÷ ${vDisp}${sub} = ${qDisp}${sub} con resto ${rDisp}${sub} (en Decimal: ${this.plan.quotientBig}₁₀ resto ${this.plan.remainderBig}₁₀).`;
    } else {
      const aDisp = tokensToDisplayString(this.plan.aStr, sysId);
      const bDisp = tokensToDisplayString(this.plan.bStr, sysId);
      const rDisp = tokensToDisplayString(this.plan.resultStr, sysId);
      msg = `¡Resuelto! ${aDisp}${sub} ${this.plan.symbol} ${bDisp}${sub} = ${rDisp}${sub} (vale ${this.plan.resultBig.toString(10)}₁₀).`;
    }
    this._setStory("Operación verificada", msg, "verified");
    this._updateXrayBox();
  }

  _setStory(title, text, variant = "normal") {
    if (!this.storyEl) return;
    this.storyEl.className = `story-box${variant === "alert" ? " alert" : variant === "verified" ? " verified" : ""}`;
    this.storyEl.setAttribute("role", variant === "alert" ? "alert" : "status");
    this.storyEl.innerHTML = `
      <div class="story-title">${title}</div>
      <p class="story-text">${text}</p>
    `;
  }

  _updateXrayBox() {
    if (!this.xrayEl) return;
    if (!this.xrayVisible || !this.plan) {
      this.xrayEl.hidden = true;
      return;
    }
    const step = this.getCurrentStep();
    this.xrayEl.hidden = false;
    if (step) {
      this.xrayEl.innerHTML = `<strong>Rayos-X Decimal:</strong> <span class="mono">${step.xray}</span>`;
    } else if (this.plan.op === "div") {
      this.xrayEl.innerHTML = `<strong>Rayos-X Decimal:</strong> <span class="mono">${this.plan.dividendBig}₁₀ ÷ ${this.plan.divisorBig}₁₀ = ${this.plan.quotientBig}₁₀ (resto ${this.plan.remainderBig}₁₀)</span>`;
    } else {
      this.xrayEl.innerHTML = `<strong>Rayos-X Decimal:</strong> <span class="mono">${this.plan.aBig}₁₀ ${this.plan.symbol} ${this.plan.bBig}₁₀ = ${this.plan.resultBig}₁₀</span>`;
    }
  }

  renderKeypad() {
    if (!this.keypadEl || !this.plan) return;
    const sysId = this.getSystemId();
    this.keypadEl.innerHTML = "";

    if (sysId === "bal3") {
      const balKeys = [
        { tok: "T", sub: "−1 · tecla ↓", col: "var(--base-8)" },
        { tok: "0", sub: "0 · Espacio", col: "var(--ink-ivory)" },
        { tok: "1", sub: "+1 · tecla ↑", col: "var(--marble-gold)" },
      ];
      for (const k of balKeys) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "key-btn";
        btn.style.minWidth = "112px";
        btn.style.padding = "8px 14px";
        btn.innerHTML = `<span style="color:${k.col};display:inline-flex;">${renderGlyphSVG("bal3", k.tok, 24)}</span><small>${k.sub}</small>`;
        btn.addEventListener("click", () => this.handleDigitInput(k.tok));
        this.keypadEl.appendChild(btn);
      }
      return;
    }

    if (sysId === "geo4") {
      const geoKeys = [
        { tok: "0", sub: "tecla 0" },
        { tok: "1", sub: "tecla 1" },
        { tok: "2", sub: "tecla 2" },
        { tok: "3", sub: "tecla 3" },
      ];
      for (const k of geoKeys) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "key-btn";
        btn.style.minWidth = "88px";
        btn.style.padding = "8px 14px";
        btn.innerHTML = `<span style="color:var(--base-4);display:inline-flex;">${renderGlyphSVG("geo4", k.tok, 24)}</span><small>${k.sub}</small>`;
        btn.addEventListener("click", () => this.handleDigitInput(k.tok));
        this.keypadEl.appendChild(btn);
      }
      return;
    }

    if (sysId === "hex6") {
      const hex6Keys = [
        { tok: "0", letter: "A", sub: "= 0 · Hex 10" },
        { tok: "1", letter: "B", sub: "= 1 · Hex 11" },
        { tok: "2", letter: "C", sub: "= 2 · Hex 12" },
        { tok: "3", letter: "D", sub: "= 3 · Hex 13" },
        { tok: "4", letter: "E", sub: "= 4 · Hex 14" },
        { tok: "5", letter: "F", sub: "= 5 · Hex 15" },
      ];
      for (const k of hex6Keys) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "key-btn";
        btn.style.minWidth = "92px";
        btn.style.padding = "8px 12px";
        btn.innerHTML = `<span style="color:var(--base-6);">${k.letter}</span><small>${k.sub}</small>`;
        btn.addEventListener("click", () => this.handleDigitInput(k.tok));
        this.keypadEl.appendChild(btn);
      }
      return;
    }

    const b = getSystemSpec(sysId).radix;
    for (let v = 0; v < 16; v++) {
      const ch = DIGITS[v];
      const enabled = v < b;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "key-btn";
      btn.disabled = !enabled;
      btn.innerHTML = v >= 10 ? `<span>${ch}</span><small>${v}</small>` : `<span>${ch}</span>`;
      btn.addEventListener("click", () => this.handleDigitInput(ch));
      this.keypadEl.appendChild(btn);
    }
  }

  /**
   * Construye el espejo en Sistema Decimal (Base 10) para cualquier cuenta activa.
   * Si en `bal3` aparece una resta `A < B` (ej. 3 − 5 = -2) u operandos firmados,
   * muestra la cuenta de magnitudes en Base 10 con el sello explícito del signo negativo.
   */
  _buildDecimalMirrorSpec(p) {
    const sysId = this.getSystemId();
    if (!p || sysId === "10" || p.error) return null;

    if (p.op === "div") {
      return {
        plan: planDivision(p.dividendBig, p.divisorBig, 10, { mode: p.mode }),
        invertedNote: null,
        signedResultLabel: null,
      };
    }

    // Caso estándar no negativo en operandos y resultado
    if (p.aBig >= 0n && p.bBig >= 0n && p.resultBig >= 0n) {
      if (p.op === "add") return { plan: planAddition(p.aBig, p.bBig, 10), invertedNote: null };
      if (p.op === "sub") return { plan: planSubtraction(p.aBig, p.bBig, 10), invertedNote: null };
      if (p.op === "mul") return { plan: planMultiplication(p.aBig, p.bBig, 10), invertedNote: null };
    }

    // Caso pedagógico estrella en bal3: p. ej. 3 − 5 = -2 (A >= 0, B > A)
    if (p.op === "sub" && p.aBig >= 0n && p.bBig > p.aBig) {
      return {
        plan: planSubtraction(p.bBig, p.aBig, 10),
        invertedNote: `En Base 10 restamos ${p.bBig} − ${p.aBig} = ${p.bBig - p.aBig} y ponemos signo menos: ${p.resultBig}₁₀ (en bal3 el negativo sale directo sin voltear el orden).`,
        signedResultLabel: `Resultado con signo: ${p.resultBig.toString(10)}₁₀`,
      };
    }

    // Caso general con algún operando negativo en bal3: operamos magnitudes en Base 10 + ecuación firmada
    const absA = absBig(p.aBig);
    const absB = absBig(p.bBig);
    let magPlan;
    if (p.op === "mul") {
      magPlan = planMultiplication(absA, absB, 10);
    } else if ((p.aBig >= 0n) === (p.op === "add" ? p.bBig >= 0n : p.bBig < 0n)) {
      magPlan = planAddition(absA, absB, 10);
    } else {
      magPlan = absA >= absB ? planSubtraction(absA, absB, 10) : planSubtraction(absB, absA, 10);
    }

    return {
      plan: magPlan,
      invertedNote: `Ecuación con signo en Decimal: (${p.aBig}₁₀) ${p.symbol} (${p.bBig}₁₀) = ${p.resultBig}₁₀.`,
      signedResultLabel: `Resultado en Decimal = ${p.resultBig.toString(10)}₁₀`,
    };
  }

  _paintTokenIntoCell(cellEl, sysId, token, isCarry = false, glyphPx = null) {
    if (!token || token === " ") {
      cellEl.textContent = "";
      return;
    }
    if (sysId === "bal3" && isCarry) {
      const isPos = token === "1";
      cellEl.innerHTML = `<span class="carry-pill ${isPos ? "pos" : "neg"}">${isPos ? "+1↑" : "−1↓"}</span>`;
      return;
    }
    const gSize = glyphPx || this._currentGlyphPx || 24;
    const svg = renderGlyphSVG(sysId, token, isCarry ? 17 : gSize);
    if (svg) {
      cellEl.innerHTML = svg;
    } else {
      cellEl.textContent = tokensToDisplayString(token, sysId);
    }
  }

  _planTotalCols(p) {
    if (!p) return 4;
    return p.op === "div" ? p.divisorStr.length + p.nCols : p.width + 1;
  }

  _configureAdaptiveGridSize(gridEl, totalCols, availInnerPx, isMirror) {
    const gapPx = totalCols >= 7 ? 4 : 5;
    const maxCell = isMirror ? 44 : 50;
    const minCell = 30;
    const fitted = Math.floor((availInnerPx - (totalCols - 1) * gapPx) / Math.max(1, totalCols));
    const cellPx = Math.max(minCell, Math.min(maxCell, fitted));
    const fontRem = Number(Math.max(1.05, Math.min(1.6, cellPx / 30)).toFixed(2));
    const glyphPx = Math.max(17, Math.min(25, Math.round(cellPx * 0.52)));

    gridEl.style.setProperty("--cell-size", `${cellPx}px`);
    gridEl.style.setProperty("--nb-font-size", `${fontRem}rem`);
    gridEl.style.gap = `${gapPx}px`;
    this._currentGlyphPx = glyphPx;
    return { cellPx, fontRem, glyphPx };
  }

  _formatMulCarryBadgeHTML(sysId, carryVal, state = "active") {
    if (!carryVal || carryVal === 0) return "";
    if (sysId === "bal3") {
      const cls = carryVal > 0 ? "pos" : "neg";
      const txt = carryVal > 0 ? "+1↑" : "−1↓";
      return `<span class="mul-carry-badge ${cls} ${state}">${txt}</span>`;
    }
    const ch = DIGITS[carryVal];
    if (sysId === "geo4") {
      return `<span class="mul-carry-badge pos ${state}">+${renderGlyphSVG("geo4", ch, 12)}</span>`;
    }
    if (sysId === "hex6") {
      return `<span class="mul-carry-badge pos ${state}">+${tokensToDisplayString(ch, "hex6")}</span>`;
    }
    return `<span class="mul-carry-badge pos ${state}">+${ch}</span>`;
  }

  _buildMulCarryBanner(p, curStep, sysId) {
    if (!p || p.op !== "mul" || !curStep) return null;
    const tokChip = (tok) =>
      sysId === "geo4" || sysId === "bal3" || sysId === "hex6"
        ? tokensToInlineHTML(tok, sysId, 14)
        : `<strong class="mono">${tok}</strong>`;

    let html = "";
    if (sysId === "bal3") {
      const tritTok = (v) => (v === 1 ? "1" : v === -1 ? "T" : "0");
      if (!curStep.isPartialSum && typeof curStep.qTrit === "number") {
        const qTok = tritTok(curStep.qTrit);
        const aTok = tritTok(curStep.daTrit);
        html = `<span class="mul-banner-lbl">En esta celda:</span> ${tokChip(qTok)} × ${tokChip(aTok)} <span class="mul-banner-muted">(sin acarreo al multiplicar)</span>`;
      } else if (curStep.isPartialSum) {
        if (curStep.isLeadCarry) {
          const bTxt = curStep.carryIn > 0 ? "+1↑" : "−1↓";
          html = `<span class="mul-banner-lbl">Suma parcial:</span> baja el acarreo <span class="mul-banner-carry ${curStep.carryIn < 0 ? "neg" : ""}">${bTxt}</span>`;
        } else {
          const terms = `${tokChip(tritTok(curStep.da))} + ${tokChip(tritTok(curStep.db))}`;
          if (curStep.carryIn) {
            const bTxt = curStep.carryIn > 0 ? "+1↑" : "−1↓";
            html = `<span class="mul-banner-lbl">Suma columna:</span> ${terms} <span class="mul-banner-plus">+</span> <span class="mul-banner-carry ${curStep.carryIn < 0 ? "neg" : ""}">llevas ${bTxt}</span>`;
          } else {
            html = `<span class="mul-banner-lbl">Suma columna:</span> ${terms} <span class="mul-banner-muted">(llevas •)</span>`;
          }
        }
      }
    } else {
      const carryGlyph = (val) => {
        const ch = DIGITS[val];
        if (sysId === "geo4") return `+${renderGlyphSVG("geo4", ch, 13)} (${val})`;
        if (sysId === "hex6") return `+${tokensToDisplayString(ch, "hex6")} (${val})`;
        return `+${ch}`;
      };
      const zeroCarryTxt = sysId === "hex6" ? "(llevas A = 0)" : "(llevas 0)";
      if (!curStep.isPartialSum && typeof curStep.da === "number") {
        const qTok = DIGITS[curStep.qDigit];
        const aTok = DIGITS[curStep.da];
        if (curStep.carryIn > 0) {
          html = `<span class="mul-banner-lbl">En esta celda:</span> ${tokChip(qTok)} × ${tokChip(aTok)} <span class="mul-banner-plus">+</span> <span class="mul-banner-carry">llevas ${carryGlyph(curStep.carryIn)}</span>`;
        } else {
          html = `<span class="mul-banner-lbl">En esta celda:</span> ${tokChip(qTok)} × ${tokChip(aTok)} <span class="mul-banner-muted">${zeroCarryTxt}</span>`;
        }
      } else if (!curStep.isPartialSum && curStep.isLeadCarry) {
        html = `<span class="mul-banner-lbl">Fin de fila:</span> baja directo el acarreo <span class="mul-banner-carry">${carryGlyph(curStep.carryIn)}</span>`;
      } else if (curStep.isPartialSum) {
        if (curStep.isLeadCarry) {
          html = `<span class="mul-banner-lbl">Suma final:</span> baja el acarreo <span class="mul-banner-carry">${carryGlyph(curStep.carryIn)}</span>`;
        } else {
          const terms = (curStep.addendChars || ["0"]).map((c) => tokChip(c)).join(" + ");
          if (curStep.carryIn > 0) {
            html = `<span class="mul-banner-lbl">Suma columna:</span> ${terms} <span class="mul-banner-plus">+</span> <span class="mul-banner-carry">llevas ${carryGlyph(curStep.carryIn)}</span>`;
          } else {
            html = `<span class="mul-banner-lbl">Suma columna:</span> ${terms} <span class="mul-banner-muted">${zeroCarryTxt}</span>`;
          }
        }
      }
    }

    if (!html) return null;
    const bar = document.createElement("div");
    bar.className = "mul-carry-banner";
    bar.innerHTML = html;
    return bar;
  }

  renderGrid() {
    if (!this.stageEl || !this.plan) return;
    const stageW = this.stageEl.clientWidth || 680;
    this._lastStageW = Math.round(stageW);
    this.stageEl.innerHTML = "";
    const sysId = this.getSystemId();
    const spec = getSystemSpec(sysId);

    if (this.plan.error === "DIV_BY_ZERO") {
      const msg = document.createElement("div");
      msg.className = "mono";
      msg.style.color = "var(--crimson)";
      msg.style.fontSize = "1.35rem";
      msg.textContent = `÷ 0 → INDEFINIDO (#DE)`;
      this.stageEl.appendChild(msg);
      return;
    }

    const fullInnerW = Math.max(240, stageW - 56);

    // En Base 10 mostramos directamente la cuenta centrada a ancho completo
    if (sysId === "10") {
      const curStep10 = this.getCurrentStep();
      const mulBar10 = this._buildMulCarryBanner(this.plan, curStep10, "10");
      if (mulBar10) {
        mulBar10.style.alignSelf = "center";
        mulBar10.style.marginBottom = "10px";
        this.stageEl.appendChild(mulBar10);
      }
      const activeGridEl =
        this.plan.op === "div"
          ? this._buildCasitaGrid(this.plan, { mirrorMode: null, sysId, availInnerPx: fullInnerW })
          : this._buildStandardGrid(this.plan, { mirrorMode: null, sysId, availInnerPx: fullInnerW });
      const wrap = document.createElement("div");
      wrap.className = "nb-grid-scroll";
      wrap.appendChild(activeGridEl);
      this.stageEl.appendChild(wrap);
      return;
    }

    const sub = spec.sub;
    const mirrorSpec = this._buildDecimalMirrorSpec(this.plan);
    const decPlan = mirrorSpec.plan;

    const leftCols = this._planTotalCols(this.plan);
    const rightCols = this._planTotalCols(decPlan);

    // Medición real del ancho disponible en la ventana actual del usuario:
    // si al dividir en 2 columnas alguna celda bajaría de 35px, apila automáticamente a ancho completo
    const halfPaneInnerW = Math.floor((stageW - 36 - 14) * 0.5) - 26;
    const minSideBySideCell = Math.min(
      Math.floor((halfPaneInnerW - (leftCols - 1) * 4) / Math.max(1, leftCols)),
      Math.floor((halfPaneInnerW - (rightCols - 1) * 4) / Math.max(1, rightCols))
    );
    const useWideStack = stageW < 560 || minSideBySideCell < 35;
    const leftAvailW = useWideStack ? fullInnerW : Math.floor((stageW - 50) * 0.53) - 26;
    const rightAvailW = useWideStack ? fullInnerW : Math.floor((stageW - 50) * 0.47) - 26;

    const activeGridEl =
      this.plan.op === "div"
        ? this._buildCasitaGrid(this.plan, { mirrorMode: null, sysId, availInnerPx: leftAvailW })
        : this._buildStandardGrid(this.plan, { mirrorMode: null, sysId, availInnerPx: leftAvailW });

    const dual = document.createElement("div");
    dual.className = useWideStack ? "nb-dual-stage wide-stack" : "nb-dual-stage";

    // Panel Izquierdo: Sistema activo
    const leftPane = document.createElement("div");
    leftPane.className = "nb-pane active-base-pane";
    const leftExprHTML =
      this.plan.op === "div"
        ? `${tokensToInlineHTML(this.plan.dividendStr, sysId, 15)}${sub} ÷ ${tokensToInlineHTML(this.plan.divisorStr, sysId, 15)}${sub}`
        : `${tokensToInlineHTML(this.plan.aStr, sysId, 15)}${sub} ${this.plan.symbol} ${tokensToInlineHTML(this.plan.bStr, sysId, 15)}${sub}`;
    leftPane.innerHTML = `
      <div class="nb-pane-head">
        <span class="nb-pane-label">Tu cuenta en ${spec.name}</span>
        <span class="nb-pane-sub">${leftExprHTML}</span>
      </div>
    `;

    const curStep = this.getCurrentStep();
    if (curStep && curStep.kind === "flip-subtrahend") {
      const flipBtn = document.createElement("button");
      flipBtn.type = "button";
      flipBtn.className = "flip-action-btn";
      flipBtn.style.alignSelf = "center";
      flipBtn.textContent = "¡Voltear flechas de abajo (↑ ↔ ↓)!";
      flipBtn.addEventListener("click", () => this.executeFlipStep());
      leftPane.appendChild(flipBtn);
    }

    const mulBanner = this._buildMulCarryBanner(this.plan, curStep, sysId);
    if (mulBanner) {
      leftPane.appendChild(mulBanner);
    }

    const leftBody = document.createElement("div");
    leftBody.className = "nb-grid-scroll";
    leftBody.style.margin = "auto 0";
    leftBody.appendChild(activeGridEl);
    leftPane.appendChild(leftBody);

    const leftFoot = document.createElement("div");
    leftFoot.className = "nb-pane-sub";
    leftFoot.style.textAlign = "center";
    if (this.isCompleted()) {
      leftFoot.style.color = "var(--emerald)";
      leftFoot.style.fontWeight = "700";
      leftFoot.textContent =
        this.plan.op === "div"
          ? `✓ Cociente ${tokensToDisplayString(this.plan.quotientStr, sysId)}${sub} · Resto ${tokensToDisplayString(this.plan.remainderStr, sysId)}${sub}`
          : `✓ Resultado = ${tokensToDisplayString(this.plan.resultStr, sysId)}${sub}`;
    } else {
      leftFoot.textContent = `Resuelve aquí paso a paso`;
    }
    leftPane.appendChild(leftFoot);

    // Panel Derecho: Sistema Decimal (Base 10) autorrellenado
    const rightPane = document.createElement("div");
    rightPane.className = "nb-pane decimal-mirror-pane";

    const rightHead = document.createElement("div");
    rightHead.className = "nb-pane-head";
    const rightMappingHTML =
      this.plan.op === "div"
        ? `${tokensToInlineHTML(this.plan.dividendStr, sysId, 14)}=${this.plan.dividendBig}₁₀ · ${tokensToInlineHTML(this.plan.divisorStr, sysId, 14)}=${this.plan.divisorBig}₁₀`
        : `${tokensToInlineHTML(this.plan.aStr, sysId, 14)}=${this.plan.aBig}₁₀ · ${tokensToInlineHTML(this.plan.bStr, sysId, 14)}=${this.plan.bBig}₁₀`;
    rightHead.innerHTML = `
      <span class="nb-pane-label" style="color:var(--base-10);">Sistema Decimal (automático)</span>
      <span class="nb-pane-sub">${rightMappingHTML}</span>
    `;
    rightPane.appendChild(rightHead);

    if (mirrorSpec.invertedNote) {
      const note = document.createElement("div");
      note.style.fontSize = "0.8rem";
      note.style.color = "var(--ink-ivory)";
      note.style.textAlign = "center";
      note.textContent = mirrorSpec.invertedNote;
      rightPane.appendChild(note);
    }

    const decGridEl =
      decPlan.op === "div"
        ? this._buildCasitaGrid(decPlan, { mirrorMode: "solved", sysId: "10", availInnerPx: rightAvailW })
        : this._buildStandardGrid(decPlan, { mirrorMode: "solved", sysId: "10", availInnerPx: rightAvailW });

    const rightBody = document.createElement("div");
    rightBody.className = "nb-grid-scroll";
    rightBody.style.margin = "auto 0";
    rightBody.appendChild(decGridEl);
    rightPane.appendChild(rightBody);

    const rightFoot = document.createElement("div");
    rightFoot.className = "nb-pane-sub";
    rightFoot.style.textAlign = "center";
    if (this.isCompleted()) {
      rightFoot.style.color = "var(--emerald)";
      rightFoot.style.fontWeight = "700";
      rightFoot.textContent =
        this.plan.op === "div"
          ? `Equivale a ${decPlan.quotientStr}₁₀ (resto ${decPlan.remainderStr}₁₀)`
          : `${tokensToDisplayString(this.plan.resultStr, sysId)}${sub} vale exactamente ${this.plan.resultBig.toString(10)}₁₀`;
    } else if (mirrorSpec.signedResultLabel) {
      rightFoot.style.color = "var(--base-10)";
      rightFoot.style.fontWeight = "700";
      rightFoot.textContent = mirrorSpec.signedResultLabel;
    } else {
      rightFoot.textContent =
        decPlan.op === "div"
          ? `En Decimal: cociente ${decPlan.quotientStr}₁₀, resto ${decPlan.remainderStr}₁₀`
          : `En Decimal da ${this.plan.resultBig.toString(10)}₁₀`;
    }
    rightPane.appendChild(rightFoot);

    dual.appendChild(leftPane);
    dual.appendChild(rightPane);
    this.stageEl.appendChild(dual);
  }

  _makeStepCell(plan, step, mirrorMode = null, sysId = "10") {
    const isCarry = step.kind === "carry-digit";

    // Espejo Decimal (Base 10) de solo lectura
    if (mirrorMode !== null) {
      const cell = document.createElement("div");
      let cls = isCarry ? "nb-cell mirror-carry" : "nb-cell mirror-solved";
      if (step.isFinalRemainder && plan.remainderBig > 0n) {
        cls += " remainder-ring";
      }
      cell.className = cls;
      this._paintTokenIntoCell(cell, "10", step.expectedChar, isCarry);
      return cell;
    }

    // Celda interactiva del sistema activo
    const activeStep = this.getCurrentStep();
    const stepPos = plan.steps.indexOf(step);
    const isDone = stepPos < this.stepIndex;
    const isActive = activeStep && activeStep.id === step.id;
    const isWrong = this.wrongStepId === step.id && isActive;

    const cell = document.createElement("div");
    let cls = "nb-cell editable";
    if (isCarry) cls += " carry-cell";
    if (isActive) cls += " active";
    if (isDone) cls += " done";
    if (isWrong) cls += " wrong";
    if (isDone && step.isFinalRemainder && plan.remainderBig > 0n) {
      cls += " remainder-ring";
    }
    cell.className = cls;

    if (isDone) {
      this._paintTokenIntoCell(cell, sysId, step.expectedChar, isCarry);
    } else if (isWrong) {
      const wrongTok = this.enteredByStepId.get(step.id) || "?";
      this._paintTokenIntoCell(cell, sysId, wrongTok, isCarry);
    } else {
      // Vacía (cuando está activa, el subrayado parpadeante CSS marca el foco sin usar "•")
      cell.textContent = "";
    }
    return cell;
  }

  _buildStandardGrid(p, { mirrorMode = null, sysId = "10", availInnerPx = 320 } = {}) {
    const totalCols = p.width + 1;
    const grid = document.createElement("div");
    grid.className = "nb-grid";
    grid.setAttribute("role", "grid");
    this._configureAdaptiveGridSize(grid, totalCols, availInnerPx, Boolean(mirrorMode));
    grid.style.gridTemplateColumns = `repeat(${totalCols}, var(--cell-size))`;

    const curLeftStep = this.getCurrentStep();

    const appendStaticRow = (chars, symbol = "", borrowOverlay = null, focusCol = -1) => {
      const symCell = document.createElement("div");
      symCell.className = "nb-cell op-symbol";
      symCell.textContent = symbol;
      grid.appendChild(symCell);

      for (let c = 0; c < p.width; c++) {
        const cell = document.createElement("div");
        let cls = "nb-cell";
        if (focusCol === c) cls += " mul-focus-digit";
        cell.className = cls;
        const ch = chars[c] === " " ? "" : chars[c];

        if (borrowOverlay && borrowOverlay[c] !== undefined && borrowOverlay[c] !== ch && ch !== "") {
          const oldTxt = tokensToDisplayString(ch, sysId);
          const newTxt = tokensToDisplayString(borrowOverlay[c], sysId);
          cell.innerHTML = `<span style="opacity:0.35;text-decoration:line-through;margin-right:3px;font-size:1rem;">${oldTxt}</span><span style="color:var(--marble-gold);font-size:1.15rem;">${newTxt}</span>`;
        } else {
          this._paintTokenIntoCell(cell, sysId, ch, false);
        }
        grid.appendChild(cell);
      }
    };

    const appendRule = () => {
      const rule = document.createElement("div");
      rule.className = "nb-rule";
      rule.style.gridColumn = `1 / span ${totalCols}`;
      grid.appendChild(rule);
    };

    const appendMulSumCarryRow = (targetRowIdx) => {
      const hasAnyCarry = p.steps.some(
        (s) => s.row === targetRowIdx && !s.isLeadCarry && (s.carryOut || 0) !== 0
      );
      if (!hasAnyCarry) return;

      const lblCell = document.createElement("div");
      lblCell.className = "nb-cell mul-carry-label";
      lblCell.textContent = "llevas";
      grid.appendChild(lblCell);

      for (let c = 0; c < p.width; c++) {
        const slot = document.createElement("div");
        slot.className = "nb-cell mul-carry-slot";
        const prodStep = p.steps.find(
          (s) => s.row === targetRowIdx && !s.isLeadCarry && (s.carryOut || 0) !== 0 && s.col - 1 === c
        );
        if (prodStep) {
          const isVis =
            mirrorMode === "solved" || p.steps.indexOf(prodStep) < this.stepIndex;
          if (isVis) {
            let st = "mirror";
            if (mirrorMode === null) {
              const isAct = curLeftStep && curLeftStep.row === targetRowIdx && curLeftStep.col === c;
              st = isAct ? "active" : "used";
            }
            slot.innerHTML = this._formatMulCarryBadgeHTML(sysId, prodStep.carryOut, st);
          }
        }
        grid.appendChild(slot);
      }
    };

    // 1. Fila de acarreos superior (en suma, resta bal3 volteada, o multiplicación parcial)
    const hasCarryRow = p.op === "add" || (sysId === "bal3" && p.op === "sub" && this.stepIndex > 0);
    if (hasCarryRow) {
      const blankSym = document.createElement("div");
      blankSym.className = mirrorMode ? "nb-cell mirror-carry" : "nb-cell carry-cell";
      grid.appendChild(blankSym);

      for (let c = 0; c < p.width; c++) {
        const carryStep = p.steps.find((s) => s.kind === "carry-digit" && s.col === c);
        if (carryStep) {
          grid.appendChild(this._makeStepCell(p, carryStep, mirrorMode, sysId));
        } else {
          const empty = document.createElement("div");
          empty.className = mirrorMode ? "nb-cell mirror-carry" : "nb-cell carry-cell";
          grid.appendChild(empty);
        }
      }
    } else if (p.op === "mul" && sysId !== "bal3") {
      let activeK = -1;
      if (mirrorMode === null) {
        if (curLeftStep && typeof curLeftStep.partialIndex === "number") {
          activeK = curLeftStep.partialIndex;
        } else if (!p.multiRow) {
          activeK = 0;
        }
      } else {
        if (!p.multiRow) {
          activeK = 0;
        } else if (curLeftStep && typeof curLeftStep.partialIndex === "number") {
          activeK = Math.min(curLeftStep.partialIndex, Math.max(0, p.partialRows.length - 1));
        } else {
          activeK = Math.max(0, p.partialRows.length - 1);
        }
      }

      const lblCell = document.createElement("div");
      lblCell.className = "nb-cell mul-carry-label";
      lblCell.textContent = "llevas";
      grid.appendChild(lblCell);

      for (let c = 0; c < p.width; c++) {
        const slot = document.createElement("div");
        slot.className = "nb-cell mul-carry-slot";
        const prodStep =
          activeK >= 0
            ? p.steps.find(
                (s) =>
                  s.partialIndex === activeK &&
                  !s.isLeadCarry &&
                  (s.carryOut || 0) > 0 &&
                  s.aCol - 1 === c
              )
            : null;
        if (prodStep) {
          const isVis =
            mirrorMode === "solved" || p.steps.indexOf(prodStep) < this.stepIndex;
          if (isVis) {
            let st = "mirror";
            if (mirrorMode === null) {
              const isAct =
                curLeftStep &&
                curLeftStep.partialIndex === activeK &&
                (curLeftStep.aCol === c ||
                  (curLeftStep.isLeadCarry && c === prodStep.aCol - 1));
              st = isAct ? "active" : "used";
            }
            slot.innerHTML = this._formatMulCarryBadgeHTML(sysId, prodStep.carryOut, st);
          }
        }
        grid.appendChild(slot);
      }
    }

    // Marcas de préstamo en resta sin signo
    let borrowSnapshot = null;
    if (p.op === "sub" && sysId !== "bal3") {
      if (mirrorMode === "solved" && p.steps.length > 0) {
        const finalStep = p.steps[p.steps.length - 1];
        if (finalStep && finalStep.workingAfter) {
          borrowSnapshot = finalStep.workingAfter.map((v) => DIGITS[v]);
        }
      } else if (mirrorMode === null && this.stepIndex > 0) {
        const lastCompleted = p.steps[Math.min(this.stepIndex - 1, p.steps.length - 1)];
        if (lastCompleted && lastCompleted.workingAfter) {
          borrowSnapshot = lastCompleted.workingAfter.map((v) => DIGITS[v]);
        }
      }
    }

    const mulFocusActive =
      mirrorMode === null &&
      p.op === "mul" &&
      curLeftStep &&
      !curLeftStep.isPartialSum &&
      !curLeftStep.isLeadCarry;
    const focusACol = mulFocusActive && typeof curLeftStep.aCol === "number" ? curLeftStep.aCol : -1;
    const focusQCol = mulFocusActive && typeof curLeftStep.qCol === "number" ? curLeftStep.qCol : -1;

    // 2. Fila Operando A y Fila Operando B (en resta bal3 tras voltear muestra + (-B))
    appendStaticRow(p.rows.aRow, "", borrowSnapshot, focusACol);
    if (sysId === "bal3" && p.op === "sub" && this.stepIndex > 0 && p.rows.flippedBRow) {
      appendStaticRow(p.rows.flippedBRow, "+");
    } else {
      appendStaticRow(p.rows.bRow, p.symbol, null, focusQCol);
    }
    appendRule();

    // 3. Filas de resultado o productos parciales
    if (p.op === "mul" && p.multiRow) {
      for (let k = 0; k < p.partialRows.length; k++) {
        const pr = p.partialRows[k];
        const symCell = document.createElement("div");
        symCell.className = "nb-cell op-symbol";
        symCell.textContent = k === p.partialRows.length - 1 ? "+" : "";
        grid.appendChild(symCell);

        for (let c = 0; c < p.width; c++) {
          const step = p.steps.find((s) => s.row === pr.rowIdx && s.col === c);
          const powerAtCol = p.width - 1 - c;
          if (step) {
            grid.appendChild(this._makeStepCell(p, step, mirrorMode, sysId));
          } else if (powerAtCol < pr.shift) {
            const ghost = document.createElement("div");
            ghost.className = "nb-cell ghost-zero";
            this._paintTokenIntoCell(ghost, sysId, "0", false);
            grid.appendChild(ghost);
          } else {
            const empty = document.createElement("div");
            empty.className = "nb-cell";
            grid.appendChild(empty);
          }
        }
      }
      appendRule();

      if (p.reductionRows && p.reductionRows.length > 0) {
        for (let rIdx = 0; rIdx < p.reductionRows.length; rIdx++) {
          const red = p.reductionRows[rIdx];
          appendMulSumCarryRow(red.rowIdx);
          const blankSym = document.createElement("div");
          blankSym.className = "nb-cell op-symbol";
          blankSym.textContent = red.isFinalSum ? "=" : "Σ";
          grid.appendChild(blankSym);
          for (let c = 0; c < p.width; c++) {
            const step = p.steps.find((s) => s.row === red.rowIdx && s.col === c);
            if (step) grid.appendChild(this._makeStepCell(p, step, mirrorMode, sysId));
            else {
              const empty = document.createElement("div");
              empty.className = "nb-cell";
              grid.appendChild(empty);
            }
          }
          if (!red.isFinalSum) appendRule();
        }
      } else {
        const finalRowIdx = 3 + p.partialRows.length + 1;
        appendMulSumCarryRow(finalRowIdx);
        const blankSym = document.createElement("div");
        blankSym.className = "nb-cell";
        grid.appendChild(blankSym);
        for (let c = 0; c < p.width; c++) {
          const step = p.steps.find((s) => s.row === finalRowIdx && s.col === c);
          if (step) grid.appendChild(this._makeStepCell(p, step, mirrorMode, sysId));
          else {
            const empty = document.createElement("div");
            empty.className = "nb-cell";
            grid.appendChild(empty);
          }
        }
      }
    } else {
      const blankSym = document.createElement("div");
      blankSym.className = "nb-cell";
      grid.appendChild(blankSym);
      for (let c = 0; c < p.width; c++) {
        const step = p.steps.find((s) => s.row === 3 && s.col === c);
        if (step) grid.appendChild(this._makeStepCell(p, step, mirrorMode, sysId));
        else {
          const empty = document.createElement("div");
          empty.className = "nb-cell";
          grid.appendChild(empty);
        }
      }
    }

    return grid;
  }

  _buildCasitaGrid(p, { mirrorMode = null, sysId = "10", availInnerPx = 320 } = {}) {
    const divCols = p.divisorStr.length;
    const totalCols = divCols + p.nCols;
    const grid = document.createElement("div");
    grid.className = "nb-grid";
    grid.setAttribute("role", "grid");
    this._configureAdaptiveGridSize(grid, totalCols, availInnerPx, Boolean(mirrorMode));
    grid.style.gridTemplateColumns = `repeat(${totalCols}, var(--cell-size))`;

    // Fila 0: Etiqueta sutil "DIV" sobre el divisor + Cociente arriba del dividendo
    for (let i = 0; i < divCols; i++) {
      const empty = document.createElement("div");
      empty.className = "nb-cell divisor-tag";
      empty.textContent = i === divCols - 1 ? "DIV" : "";
      grid.appendChild(empty);
    }
    for (let c = 0; c < p.nCols; c++) {
      const qStep = p.steps.find((s) => s.kind === "quotient-digit" && s.col === c);
      if (qStep) {
        grid.appendChild(this._makeStepCell(p, qStep, mirrorMode, sysId));
      } else {
        const empty = document.createElement("div");
        empty.className = "nb-cell";
        grid.appendChild(empty);
      }
    }

    // Fila 1: Divisor afuera enmarcado ⟌ Dividendo adentro
    for (let i = 0; i < divCols; i++) {
      const dCell = document.createElement("div");
      dCell.className = mirrorMode ? "nb-cell divisor-cell mirror" : "nb-cell divisor-cell";
      dCell.style.color = mirrorMode ? "var(--base-10)" : "var(--active-accent)";
      this._paintTokenIntoCell(dCell, sysId, p.divisorStr[i], false);
      grid.appendChild(dCell);
    }
    for (let c = 0; c < p.nCols; c++) {
      const cell = document.createElement("div");
      let cls = c === 0 ? "nb-cell casita-wall" : "nb-cell casita-roof";
      if (c <= p.hlEndCol && p.hlEndCol > 0) cls += " hl-group";
      cell.className = cls;
      this._paintTokenIntoCell(cell, sysId, p.dividendStr[c], false);
      grid.appendChild(cell);
    }

    // Filas de trabajo debajo del dividendo
    for (const vr of p.visualRows) {
      if (vr.type === "subtrahend") {
        for (let i = 0; i < divCols; i++) {
          const signCell = document.createElement("div");
          signCell.className = "nb-cell op-symbol";
          signCell.textContent = i === divCols - 1 ? vr.signSymbol || "−" : "";
          grid.appendChild(signCell);
        }
        for (let c = 0; c < p.nCols; c++) {
          const st = p.steps.find(
            (s) => s.kind === "subtrahend-digit" && s.workRow === vr.workRow && s.col === c
          );
          if (st) grid.appendChild(this._makeStepCell(p, st, mirrorMode, sysId));
          else {
            const empty = document.createElement("div");
            empty.className = "nb-cell";
            grid.appendChild(empty);
          }
        }
        const rule = document.createElement("div");
        rule.className = "nb-rule";
        const startGridCol = divCols + Math.max(0, vr.endCol - vr.chars.length + 1) + 1;
        const spanCols = vr.chars.length;
        rule.style.gridColumn = `${startGridCol} / span ${spanCols}`;
        grid.appendChild(rule);
      } else {
        const remStepsInRow = p.steps.filter(
          (s) => s.kind === "remainder-digit" && s.workRow === vr.workRow
        );
        const lastRemStepIdx = remStepsInRow.length
          ? p.steps.indexOf(remStepsInRow[remStepsInRow.length - 1])
          : -1;
        const rowRemainderCompleted =
          mirrorMode === "solved" || (lastRemStepIdx >= 0 && this.stepIndex > lastRemStepIdx);

        for (let i = 0; i < divCols; i++) {
          const empty = document.createElement("div");
          empty.className = "nb-cell";
          grid.appendChild(empty);
        }

        for (let c = 0; c < p.nCols; c++) {
          const st = remStepsInRow.find((s) => s.col === c);
          const brought = (vr.bringDownCols || []).find((bObj) => bObj.col === c);
          let broughtVisible = false;
          if (brought) {
            if (mirrorMode === "solved") {
              broughtVisible = true;
            } else if (brought.afterStepId) {
              const afterIdx = p.steps.findIndex((s) => s.id === brought.afterStepId);
              broughtVisible = afterIdx >= 0 && this.stepIndex > afterIdx;
            } else {
              broughtVisible = rowRemainderCompleted;
            }
          }

          if (st) {
            grid.appendChild(this._makeStepCell(p, st, mirrorMode, sysId));
          } else if (brought && broughtVisible) {
            const bCell = document.createElement("div");
            let bCls = "nb-cell";
            const isFinalSolved = mirrorMode === "solved" || this.isCompleted();
            if (vr.finalBroughtCol === c && isFinalSolved && p.remainderBig > 0n) {
              bCls += " remainder-ring";
            }
            bCell.className = bCls;
            bCell.style.color =
              vr.finalBroughtCol === c && isFinalSolved && p.remainderBig > 0n
                ? "var(--crimson)"
                : "var(--marble-gold)";
            this._paintTokenIntoCell(bCell, sysId, brought.char, false);
            grid.appendChild(bCell);
          } else {
            const empty = document.createElement("div");
            empty.className = "nb-cell";
            grid.appendChild(empty);
          }
        }
      }
    }

    return grid;
  }
}
