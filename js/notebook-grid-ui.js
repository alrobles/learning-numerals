/**
 * notebook-grid-ui.js
 * Controlador interactivo del Cuaderno Dual Multibase (+, −, × y Casita ÷)
 * con narrador sin spoilers (prompt → pista 1 → pista 2), Espejo Decimal progresivo,
 * deshacer (Backspace), Enter siguiente y liberación de foco tras clic en rejilla.
 */

import { DIGITS } from "./radix-core.js";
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
import { setStoryBox } from "./shell-ui.js";
import { sound } from "./sound.js";
import {
  buildCasitaGrid,
  buildMulCarryBanner,
  buildStandardGrid,
} from "./notebook-renderers.js";

function absBig(x) {
  return x < 0n ? -x : x;
}

export class NotebookGridController {
  constructor({
    stageEl,
    keypadEl,
    storyEl,
    xrayEl,
    onStepAbacus,
    onUndoAbacus,
    onSolved,
    onStateChange,
    onNextAction,
  }) {
    this.stageEl = stageEl;
    this.keypadEl = keypadEl;
    this.storyEl = storyEl;
    this.xrayEl = xrayEl;
    this.onStepAbacus = onStepAbacus || (() => {});
    this.onUndoAbacus = onUndoAbacus || (() => {});
    this.onSolved = onSolved || (() => {});
    this.onStateChange = onStateChange || (() => {});
    this.onNextAction = onNextAction || null;

    this.plan = null;
    this.stepIndex = 0;
    this.hintStage = 0;
    this.enteredByStepId = new Map();
    this.wrongStepId = null;
    this.xrayVisible = false;
    this.levelId = null;

    this._lastStageW = 0;
    this._bindStageFocusRelease();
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

  _bindStageFocusRelease() {
    if (!this.stageEl || typeof document === "undefined") return;
    this.stageEl.addEventListener("pointerdown", () => {
      const ae = document.activeElement;
      if (ae && (ae.tagName === "INPUT" || ae.tagName === "BUTTON" || ae.tagName === "SELECT")) {
        ae.blur();
      }
    });
  }

  getSystemId() {
    if (!this.plan) return "10";
    return resolveSystemId(this.plan.systemId || this.plan.base);
  }

  loadPlan(plan, { levelId = null, xrayVisible = false } = {}) {
    this.plan = plan;
    this.stepIndex = 0;
    this.hintStage = 0;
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
    if (this.hintStage === 0) {
      this.hintStage = 1;
      setStoryBox(
        this.storyEl,
        "Pista 1/2 · Cómo pensarlo",
        step.hint || step.prompt || step.story,
        "normal"
      );
    } else {
      this.hintStage = 2;
      setStoryBox(
        this.storyEl,
        "Pista 2/2 · Paso guiado",
        step.story,
        "normal"
      );
    }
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

  undoLastStep() {
    if (!this.plan) return false;
    if (this.wrongStepId) {
      const cur = this.getCurrentStep();
      if (cur && cur.id === this.wrongStepId) {
        this.wrongStepId = null;
        this.enteredByStepId.delete(cur.id);
        this.renderGrid();
        this._announceCurrentStep();
        return true;
      }
    }
    if (this.stepIndex <= 0) return false;
    this.stepIndex -= 1;
    this.hintStage = 0;
    this.wrongStepId = null;
    const prevStep = this.plan.steps[this.stepIndex];
    if (prevStep) {
      this.enteredByStepId.delete(prevStep.id);
    }
    this.onUndoAbacus(this.plan, this.stepIndex);
    this.renderGrid();
    this._announceCurrentStep();
    this.onStateChange(this.getCurrentState());
    return true;
  }

  executeFlipStep({ fromAuto = false } = {}) {
    const step = this.getCurrentStep();
    if (!step || step.kind !== "flip-subtrahend") return;
    this.wrongStepId = null;
    this.hintStage = 0;
    sound.playFlipSweep();
    if (!fromAuto) recordStepAttempt("bal3", true);
    if (step.abacusAction) {
      this.onStepAbacus(step.abacusAction, step);
    }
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
      if (!this.plan) return;
      const tag = (ev.target && ev.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;

      if (ev.key === "Backspace") {
        ev.preventDefault();
        this.undoLastStep();
        return;
      }

      if (this.isCompleted()) {
        if (ev.key === "Enter" && this.onNextAction) {
          ev.preventDefault();
          this.onNextAction();
        }
        return;
      }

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
        if (diag) setStoryBox(this.storyEl, diag.title, diag.message, "alert");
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
      setStoryBox(
        this.storyEl,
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
      if (diag) setStoryBox(this.storyEl, diag.title, diag.message, "alert");
      return;
    }

    if (ch === step.expectedChar) {
      this.wrongStepId = null;
      this.hintStage = 0;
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
      setStoryBox(this.storyEl, diag.title, diag.message, "alert");
    }
  }

  _announceCurrentStep() {
    if (!this.plan) return;
    if (this.plan.error === "DIV_BY_ZERO") {
      setStoryBox(
        this.storyEl,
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
    setStoryBox(
      this.storyEl,
      `Paso ${stepNum} · ${spec.name}`,
      step.prompt || step.story,
      "normal"
    );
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
    setStoryBox(this.storyEl, "Operación verificada", msg, "verified");
    this._updateXrayBox();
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

    const appendBackspaceBtn = () => {
      const undoBtn = document.createElement("button");
      undoBtn.type = "button";
      undoBtn.className = "key-btn";
      undoBtn.style.minWidth = "90px";
      undoBtn.innerHTML = `<span>←</span><small>Deshacer</small>`;
      undoBtn.addEventListener("click", () => this.undoLastStep());
      this.keypadEl.appendChild(undoBtn);
    };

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
      appendBackspaceBtn();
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
      appendBackspaceBtn();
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
      appendBackspaceBtn();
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
    appendBackspaceBtn();
  }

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

    if (p.aBig >= 0n && p.bBig >= 0n && p.resultBig >= 0n) {
      if (p.op === "add") return { plan: planAddition(p.aBig, p.bBig, 10), invertedNote: null };
      if (p.op === "sub") return { plan: planSubtraction(p.aBig, p.bBig, 10), invertedNote: null };
      if (p.op === "mul") return { plan: planMultiplication(p.aBig, p.bBig, 10), invertedNote: null };
    }

    if (p.op === "sub" && p.aBig >= 0n && p.bBig > p.aBig) {
      return {
        plan: planSubtraction(p.bBig, p.aBig, 10),
        invertedNote: `En Base 10 restamos ${p.bBig} − ${p.aBig} = ${p.bBig - p.aBig} y ponemos signo menos: ${p.resultBig}₁₀ (en bal3 el negativo sale directo sin voltear el orden).`,
        signedResultLabel: `Resultado con signo: ${p.resultBig.toString(10)}₁₀`,
      };
    }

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

  _planTotalCols(p) {
    if (!p) return 4;
    return p.op === "div" ? p.divisorStr.length + p.nCols : p.width + 1;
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
    const totalLeftSteps = Math.max(1, (this.plan.steps || []).length);
    const completed = this.isCompleted();

    if (sysId === "10") {
      const ctx10 = {
        stepIndex: this.stepIndex,
        currentStep: this.getCurrentStep(),
        wrongStepId: this.wrongStepId,
        enteredByStepId: this.enteredByStepId,
        completed,
        mirrorRevealCount: 0,
      };
      const mulBar10 = buildMulCarryBanner(this.plan, ctx10.currentStep, "10");
      if (mulBar10) {
        mulBar10.style.alignSelf = "center";
        mulBar10.style.marginBottom = "10px";
        this.stageEl.appendChild(mulBar10);
      }
      const activeGridEl =
        this.plan.op === "div"
          ? buildCasitaGrid(this.plan, ctx10, { mirrorMode: null, sysId, availInnerPx: fullInnerW })
          : buildStandardGrid(this.plan, ctx10, { mirrorMode: null, sysId, availInnerPx: fullInnerW });
      const wrap = document.createElement("div");
      wrap.className = "nb-grid-scroll";
      wrap.appendChild(activeGridEl);
      this.stageEl.appendChild(wrap);
      return;
    }

    const sub = spec.sub;
    const mirrorSpec = this._buildDecimalMirrorSpec(this.plan);
    const decPlan = mirrorSpec.plan;
    const totalDecSteps = (decPlan.steps || []).length;
    const mirrorRevealCount = completed
      ? totalDecSteps
      : Math.floor((this.stepIndex / totalLeftSteps) * totalDecSteps);

    const ctx = {
      stepIndex: this.stepIndex,
      currentStep: this.getCurrentStep(),
      wrongStepId: this.wrongStepId,
      enteredByStepId: this.enteredByStepId,
      completed,
      mirrorRevealCount,
    };

    const leftCols = this._planTotalCols(this.plan);
    const rightCols = this._planTotalCols(decPlan);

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
        ? buildCasitaGrid(this.plan, ctx, { mirrorMode: null, sysId, availInnerPx: leftAvailW })
        : buildStandardGrid(this.plan, ctx, { mirrorMode: null, sysId, availInnerPx: leftAvailW });

    const dual = document.createElement("div");
    dual.className = useWideStack ? "nb-dual-stage wide-stack" : "nb-dual-stage";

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

    const mulBanner = buildMulCarryBanner(this.plan, curStep, sysId);
    if (mulBanner) leftPane.appendChild(mulBanner);

    const leftBody = document.createElement("div");
    leftBody.className = "nb-grid-scroll";
    leftBody.style.margin = "auto 0";
    leftBody.appendChild(activeGridEl);
    leftPane.appendChild(leftBody);

    const leftFoot = document.createElement("div");
    leftFoot.className = "nb-pane-sub";
    leftFoot.style.textAlign = "center";
    if (completed) {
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

    const rightPane = document.createElement("div");
    rightPane.className = "nb-pane decimal-mirror-pane";

    const rightHead = document.createElement("div");
    rightHead.className = "nb-pane-head";
    const rightMappingHTML =
      this.plan.op === "div"
        ? `${tokensToInlineHTML(this.plan.dividendStr, sysId, 14)}=${this.plan.dividendBig}₁₀ · ${tokensToInlineHTML(this.plan.divisorStr, sysId, 14)}=${this.plan.divisorBig}₁₀`
        : `${tokensToInlineHTML(this.plan.aStr, sysId, 14)}=${this.plan.aBig}₁₀ · ${tokensToInlineHTML(this.plan.bStr, sysId, 14)}=${this.plan.bBig}₁₀`;
    rightHead.innerHTML = `
      <span class="nb-pane-label" style="color:var(--base-10);">Sistema Decimal (progresivo)</span>
      <span class="nb-pane-sub">${rightMappingHTML}</span>
    `;
    rightPane.appendChild(rightHead);

    if (completed && mirrorSpec.invertedNote) {
      const note = document.createElement("div");
      note.style.fontSize = "0.8rem";
      note.style.color = "var(--ink-ivory)";
      note.style.textAlign = "center";
      note.textContent = mirrorSpec.invertedNote;
      rightPane.appendChild(note);
    }

    const decGridEl =
      decPlan.op === "div"
        ? buildCasitaGrid(decPlan, ctx, { mirrorMode: "progressive", sysId: "10", availInnerPx: rightAvailW })
        : buildStandardGrid(decPlan, ctx, { mirrorMode: "progressive", sysId: "10", availInnerPx: rightAvailW });

    const rightBody = document.createElement("div");
    rightBody.className = "nb-grid-scroll";
    rightBody.style.margin = "auto 0";
    rightBody.appendChild(decGridEl);
    rightPane.appendChild(rightBody);

    const rightFoot = document.createElement("div");
    rightFoot.className = "nb-pane-sub";
    rightFoot.style.textAlign = "center";
    if (completed) {
      rightFoot.style.color = "var(--emerald)";
      rightFoot.style.fontWeight = "700";
      rightFoot.textContent =
        this.plan.op === "div"
          ? `Equivale a ${decPlan.quotientStr}₁₀ (resto ${decPlan.remainderStr}₁₀)`
          : `${tokensToDisplayString(this.plan.resultStr, sysId)}${sub} vale exactamente ${this.plan.resultBig.toString(10)}₁₀`;
    } else {
      rightFoot.textContent = "Se rellena paso a paso contigo…";
    }
    rightPane.appendChild(rightFoot);

    dual.appendChild(leftPane);
    dual.appendChild(rightPane);
    this.stageEl.appendChild(dual);
  }
}
