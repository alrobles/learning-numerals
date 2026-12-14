/**
 * notebook-renderers.js
 * Renderizadores de rejilla columnar (+, −, ×) y casita euclidiana (÷)
 * para el Cuaderno Dual Multibase, incluyendo Espejo Decimal progresivo paso a paso.
 */

import { DIGITS } from "./radix-core.js";
import {
  HEP7_GLYPHS,
  renderGlyphSVG,
  tokensToDisplayString,
  tokensToInlineHTML,
} from "./numeral-systems.js";

export function renderSystemKeypad(ctrl) {
  const { keypadEl } = ctrl;
  if (!keypadEl || !ctrl.plan) return;
  const sysId = ctrl.getSystemId();
  keypadEl.innerHTML = "";

  const appendBackspaceBtn = () => {
    const undoBtn = document.createElement("button");
    undoBtn.type = "button";
    undoBtn.className = "key-btn";
    undoBtn.style.minWidth = "90px";
    undoBtn.innerHTML = `<span>←</span><small>Deshacer</small>`;
    undoBtn.addEventListener("click", () => ctrl.undoLastStep());
    keypadEl.appendChild(undoBtn);
  };

  if (sysId === "bal3") {
    for (const k of [
      { tok: "T", sub: "−1 · tecla ↓", col: "var(--base-8)" },
      { tok: "0", sub: "0 · Espacio", col: "var(--ink-ivory)" },
      { tok: "1", sub: "+1 · tecla ↑", col: "var(--marble-gold)" },
    ]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "key-btn";
      btn.style.minWidth = "112px";
      btn.style.padding = "8px 14px";
      btn.innerHTML = `<span style="color:${k.col};display:inline-flex;">${renderGlyphSVG("bal3", k.tok, 24)}</span><small>${k.sub}</small>`;
      btn.addEventListener("click", () => ctrl.handleDigitInput(k.tok));
      keypadEl.appendChild(btn);
    }
    appendBackspaceBtn();
    return;
  }

  if (sysId === "geo4") {
    for (const tok of ["0", "1", "2", "3"]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "key-btn";
      btn.style.minWidth = "88px";
      btn.style.padding = "8px 14px";
      btn.innerHTML = `<span style="color:var(--base-4);display:inline-flex;">${renderGlyphSVG("geo4", tok, 24)}</span><small>tecla ${tok}</small>`;
      btn.addEventListener("click", () => ctrl.handleDigitInput(tok));
      keypadEl.appendChild(btn);
    }
    appendBackspaceBtn();
    return;
  }

  if (sysId === "hep7") {
    const skin = ctrl.hep7Skin || "color";
    const tokOrder = skin === "notes" ? ["1", "2", "3", "4", "5", "6", "0"] : ["0", "1", "2", "3", "4", "5", "6"];
    for (const tok of tokOrder) {
      const g = HEP7_GLYPHS[tok];
      const title =
        skin === "notes"
          ? tok === "0"
            ? `${g.note} (0/7)`
            : `${g.note} (${tok})`
          : skin === "days_es"
          ? g.dayEsFull
          : skin === "days_en"
          ? g.dayEnFull
          : tok === "0"
          ? "Transparente"
          : g.text;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `rainbow-pad-tile${ctrl.hep7DialToken === tok ? " dial-selected" : ""}`;
      btn.style.setProperty("--tile-accent", tok === "0" ? "#94a3b8" : g.fill);
      btn.title = `${title} (= ${tok}) · Tecla ${g.qwerty} o ${tok}`;
      btn.innerHTML = `<span style="display:inline-flex;">${renderGlyphSVG("hep7", tok, 40, skin)}</span><span class="rainbow-pad-name">${title}</span><span class="rainbow-pad-key">tecla ${g.qwerty}</span>`;
      btn.addEventListener("click", () => ctrl.handleDigitInput(tok));
      keypadEl.appendChild(btn);
    }
    appendBackspaceBtn();
    return;
  }

  if (sysId === "hex6") {
    for (const [tok, letter, hVal] of [["0", "A", 10], ["1", "B", 11], ["2", "C", 12], ["3", "D", 13], ["4", "E", 14], ["5", "F", 15]]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "key-btn";
      btn.style.minWidth = "92px";
      btn.style.padding = "8px 12px";
      btn.innerHTML = `<span style="color:var(--base-6);">${letter}</span><small>= ${tok} · Hex ${hVal}</small>`;
      btn.addEventListener("click", () => ctrl.handleDigitInput(tok));
      keypadEl.appendChild(btn);
    }
    appendBackspaceBtn();
    return;
  }

  const b = Number(sysId) || 10;
  for (let v = 0; v < 16; v++) {
    const ch = DIGITS[v];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "key-btn";
    btn.disabled = v >= b;
    btn.innerHTML = v >= 10 ? `<span>${ch}</span><small>${v}</small>` : `<span>${ch}</span>`;
    btn.addEventListener("click", () => ctrl.handleDigitInput(ch));
    keypadEl.appendChild(btn);
  }
  appendBackspaceBtn();
}

export function paintTokenIntoCell(cellEl, sysId, token, isCarry = false, glyphPx = 24, skin = "color") {
  if (!token || token === " ") {
    cellEl.textContent = "";
    return;
  }
  if (sysId === "bal3" && isCarry) {
    const isPos = token === "1";
    cellEl.innerHTML = `<span class="carry-pill ${isPos ? "pos" : "neg"}">${isPos ? "+1↑" : "−1↓"}</span>`;
    return;
  }
  const svg = renderGlyphSVG(sysId, token, isCarry ? 17 : glyphPx, skin);
  if (svg) {
    cellEl.innerHTML = svg;
  } else {
    cellEl.textContent = tokensToDisplayString(token, sysId, skin);
  }
}

export function configureAdaptiveGridSize(gridEl, totalCols, availInnerPx, isMirror) {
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
  return { cellPx, fontRem, glyphPx };
}

function formatMulCarryBadgeHTML(sysId, carryVal, state = "active", skin = "color") {
  if (!carryVal || carryVal === 0) return "";
  if (sysId === "bal3") {
    const cls = carryVal > 0 ? "pos" : "neg";
    const txt = carryVal > 0 ? "+1↑" : "−1↓";
    return `<span class="mul-carry-badge ${cls} ${state}">${txt}</span>`;
  }
  const ch = DIGITS[carryVal];
  if (sysId === "geo4" || sysId === "hep7") {
    return `<span class="mul-carry-badge pos ${state}">+${renderGlyphSVG(sysId, ch, 13, skin)}</span>`;
  }
  if (sysId === "hex6") {
    return `<span class="mul-carry-badge pos ${state}">+${tokensToDisplayString(ch, "hex6")}</span>`;
  }
  return `<span class="mul-carry-badge pos ${state}">+${ch}</span>`;
}

export function buildSubCarryBanner(p, curStep, sysId, skin = "color") {
  if (!p || p.op !== "sub" || sysId === "bal3" || !curStep || typeof curStep.da !== "number") {
    return null;
  }
  const tokChip = (tok) =>
    sysId === "geo4" || sysId === "hex6" || sysId === "hep7"
      ? tokensToInlineHTML(tok, sysId, 14, skin)
      : `<strong class="mono">${tok}</strong>`;
  const plusOneHTML =
    sysId === "geo4" || sysId === "hep7"
      ? `+${renderGlyphSVG(sysId, "1", 13, skin)} (1)`
      : sysId === "hex6"
      ? `+${tokensToDisplayString("1", "hex6")} (1)`
      : "+1";

  const aTok = DIGITS[curStep.da];
  const bTok = DIGITS[curStep.db];
  const html =
    curStep.subCarryIn > 0
      ? `<span class="mul-banner-lbl">Sustraendo +1:</span> ${tokChip(aTok)} − (${tokChip(bTok)} <span class="mul-banner-plus">+</span> <span class="mul-banner-carry">${plusOneHTML}</span>)`
      : `<span class="mul-banner-lbl">En esta columna:</span> ${tokChip(aTok)} − ${tokChip(bTok)} <span class="mul-banner-muted">(sustraendo sin +1)</span>`;

  const bar = document.createElement("div");
  bar.className = "mul-carry-banner";
  bar.innerHTML = html;
  return bar;
}

export function buildMulCarryBanner(p, curStep, sysId, skin = "color") {
  if (!p || p.op !== "mul" || !curStep) return null;
  const tokChip = (tok) =>
    sysId === "geo4" || sysId === "bal3" || sysId === "hex6" || sysId === "hep7"
      ? tokensToInlineHTML(tok, sysId, 14, skin)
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
      if (sysId === "geo4" || sysId === "hep7") return `+${renderGlyphSVG(sysId, ch, 13, skin)} (${val})`;
      if (sysId === "hex6") return `+${tokensToDisplayString(ch, "hex6")} (${val})`;
      return `+${ch}`;
    };
    const zeroCarryTxt =
      sysId === "hex6" ? "(llevas A = 0)" : sysId === "hep7" ? "(sin acarreo)" : "(llevas 0)";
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

function makeStepCell(ctx, plan, step, mirrorMode, sysId, glyphPx) {
  const isCarry = step.kind === "carry-digit";

  if (mirrorMode !== null) {
    const cell = document.createElement("div");
    cell.setAttribute("role", "gridcell");
    const stepPos = plan.steps.indexOf(step);
    const revealed =
      mirrorMode === "solved" ||
      ctx.completed ||
      stepPos < ctx.mirrorRevealCount;

    if (!revealed) {
      cell.className = isCarry ? "nb-cell mirror-carry mirror-pending" : "nb-cell mirror-pending";
      cell.textContent = isCarry ? "" : "·";
      return cell;
    }

    let cls = isCarry ? "nb-cell mirror-carry" : "nb-cell mirror-solved";
    if (step.isFinalRemainder && plan.remainderBig > 0n) {
      cls += " remainder-ring";
    }
    cell.className = cls;
    paintTokenIntoCell(cell, "10", step.expectedChar, isCarry, glyphPx);
    return cell;
  }

  const activeStep = ctx.currentStep;
  const stepPos = plan.steps.indexOf(step);
  const isDone = stepPos < ctx.stepIndex;
  const isActive = activeStep && activeStep.id === step.id;
  const isWrong = ctx.wrongStepId === step.id && isActive;

  const cell = document.createElement("div");
  cell.setAttribute("role", "gridcell");
  let cls = "nb-cell editable";
  if (isCarry) cls += " carry-cell";
  if (isActive) cls += " active";
  if (isDone) cls += " done";
  if (isWrong) cls += " wrong";
  if (isDone && step.isFinalRemainder && plan.remainderBig > 0n) {
    cls += " remainder-ring";
  }
  cell.className = cls;

  const skin = ctx.hep7Skin || "color";
  if (isDone) {
    paintTokenIntoCell(cell, sysId, step.expectedChar, isCarry, glyphPx, skin);
  } else if (isWrong) {
    const wrongTok = ctx.enteredByStepId.get(step.id) || "?";
    paintTokenIntoCell(cell, sysId, wrongTok, isCarry, glyphPx, skin);
  } else if (isActive && sysId === "hep7" && ctx.hep7DialToken !== null && ctx.hep7DialToken !== undefined) {
    cell.style.opacity = "0.88";
    cell.style.cursor = "pointer";
    cell.title = "Haz clic o pulsa Enter para fijar este bloque";
    paintTokenIntoCell(cell, "hep7", ctx.hep7DialToken, isCarry, glyphPx, skin);
    if (ctx.onConfirmDial) {
      cell.addEventListener("click", () => ctx.onConfirmDial());
    }
  } else {
    cell.textContent = "";
  }
  return cell;
}

export function buildStandardGrid(p, ctx, { mirrorMode = null, sysId = "10", availInnerPx = 320 } = {}) {
  const totalCols = p.width + 1;
  const grid = document.createElement("div");
  grid.className = "nb-grid";
  grid.setAttribute("role", "grid");
  const { glyphPx } = configureAdaptiveGridSize(grid, totalCols, availInnerPx, Boolean(mirrorMode));
  grid.style.gridTemplateColumns = `repeat(${totalCols}, var(--cell-size))`;

  const curLeftStep = ctx.currentStep;
  const skin = ctx.hep7Skin || "color";

  const appendStaticRow = (chars, symbol = "", subCarryStates = null, focusCol = -1) => {
    const symCell = document.createElement("div");
    symCell.className = "nb-cell op-symbol";
    symCell.setAttribute("role", "gridcell");
    symCell.textContent = symbol;
    grid.appendChild(symCell);

    for (let c = 0; c < p.width; c++) {
      const cell = document.createElement("div");
      cell.setAttribute("role", "gridcell");
      let cls = "nb-cell";
      if (focusCol === c) cls += " mul-focus-digit";
      const subSt = subCarryStates ? subCarryStates[c] : null;
      if (subSt) cls += " has-sub-plus-one";
      cell.className = cls;
      const ch = chars[c] === " " ? "" : chars[c];

      if (ch !== "") {
        paintTokenIntoCell(cell, sysId, ch, false, glyphPx, skin);
      }
      if (subSt) {
        const badgeWrap = document.createElement("span");
        badgeWrap.className = ch === "" ? "sub-plus-one-empty" : "sub-plus-one-corner";
        badgeWrap.innerHTML = formatMulCarryBadgeHTML(sysId, 1, subSt, skin);
        cell.appendChild(badgeWrap);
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
        const idx = p.steps.indexOf(prodStep);
        const isVis =
          mirrorMode === "solved" ||
          (mirrorMode !== null
            ? ctx.completed || idx < ctx.mirrorRevealCount
            : idx < ctx.stepIndex);
        if (isVis) {
          let st = "mirror";
          if (mirrorMode === null) {
            const isAct = curLeftStep && curLeftStep.row === targetRowIdx && curLeftStep.col === c;
            st = isAct ? "active" : "used";
          }
          slot.innerHTML = formatMulCarryBadgeHTML(sysId, prodStep.carryOut, st, skin);
        }
      }
      grid.appendChild(slot);
    }
  };

  const hasCarryRow = p.op === "add" || (sysId === "bal3" && p.op === "sub" && ctx.stepIndex > 0);
  if (hasCarryRow) {
    const blankSym = document.createElement("div");
    blankSym.className = mirrorMode ? "nb-cell mirror-carry" : "nb-cell carry-cell";
    grid.appendChild(blankSym);

    for (let c = 0; c < p.width; c++) {
      const carryStep = p.steps.find((s) => s.kind === "carry-digit" && s.col === c);
      if (carryStep) {
        grid.appendChild(makeStepCell(ctx, p, carryStep, mirrorMode, sysId, glyphPx));
      } else {
        const empty = document.createElement("div");
        empty.className = mirrorMode ? "nb-cell mirror-carry" : "nb-cell carry-cell";
        grid.appendChild(empty);
      }
    }
  } else if (p.op === "mul" && sysId !== "bal3") {
    let activeK = -1;
    if (mirrorMode === null) {
      if (curLeftStep && typeof curLeftStep.partialIndex === "number") activeK = curLeftStep.partialIndex;
      else if (!p.multiRow) activeK = 0;
    } else if (!p.multiRow) {
      activeK = 0;
    } else {
      activeK = Math.max(0, p.partialRows.length - 1);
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
        const idx = p.steps.indexOf(prodStep);
        const isVis =
          mirrorMode === "solved" ||
          (mirrorMode !== null ? ctx.completed || idx < ctx.mirrorRevealCount : idx < ctx.stepIndex);
        if (isVis) {
          let st = "mirror";
          if (mirrorMode === null) {
            const isAct =
              curLeftStep &&
              curLeftStep.partialIndex === activeK &&
              (curLeftStep.aCol === c || (curLeftStep.isLeadCarry && c === prodStep.aCol - 1));
            st = isAct ? "active" : "used";
          }
          slot.innerHTML = formatMulCarryBadgeHTML(sysId, prodStep.carryOut, st, skin);
        }
      }
      grid.appendChild(slot);
    }
  }

  // Insignias +1 sobre el sustraendo en resta por compensación («sumarle +1 al sustraendo»)
  let subCarryStates = null;
  if (p.op === "sub" && sysId !== "bal3") {
    subCarryStates = new Array(p.width).fill(null);
    for (let c = 0; c < p.width; c++) {
      const stAtCol = p.steps.find((s) => s.col === c);
      if (stAtCol && stAtCol.subCarryIn > 0) {
        const stepPos = p.steps.indexOf(stAtCol);
        if (mirrorMode === "solved" || (mirrorMode !== null && ctx.completed)) {
          subCarryStates[c] = "mirror";
        } else if (mirrorMode !== null) {
          if (ctx.mirrorRevealCount >= stepPos && ctx.mirrorRevealCount > 0) {
            subCarryStates[c] = "mirror";
          }
        } else if (ctx.stepIndex === stepPos) {
          subCarryStates[c] = "active";
        } else if (ctx.stepIndex > stepPos) {
          subCarryStates[c] = "used";
        }
      }
    }
  }

  const mulFocusActive =
    mirrorMode === null &&
    p.op === "mul" &&
    curLeftStep &&
    !curLeftStep.isPartialSum &&
    !curLeftStep.isLeadCarry;
  const subFocusCol =
    mirrorMode === null && p.op === "sub" && sysId !== "bal3" && curLeftStep
      ? curLeftStep.col
      : -1;
  const focusACol =
    mulFocusActive && typeof curLeftStep.aCol === "number" ? curLeftStep.aCol : subFocusCol;
  const focusQCol =
    mulFocusActive && typeof curLeftStep.qCol === "number" ? curLeftStep.qCol : subFocusCol;

  appendStaticRow(p.rows.aRow, "", null, focusACol);
  if (sysId === "bal3" && p.op === "sub" && ctx.stepIndex > 0 && p.rows.flippedBRow) {
    appendStaticRow(p.rows.flippedBRow, "+");
  } else {
    appendStaticRow(p.rows.bRow, p.symbol, subCarryStates, focusQCol);
  }
  appendRule();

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
          grid.appendChild(makeStepCell(ctx, p, step, mirrorMode, sysId, glyphPx));
        } else if (powerAtCol < pr.shift) {
          const ghost = document.createElement("div");
          ghost.className = "nb-cell ghost-zero";
          paintTokenIntoCell(ghost, sysId, "0", false, glyphPx, skin);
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
          if (step) grid.appendChild(makeStepCell(ctx, p, step, mirrorMode, sysId, glyphPx));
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
        if (step) grid.appendChild(makeStepCell(ctx, p, step, mirrorMode, sysId, glyphPx));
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
      if (step) grid.appendChild(makeStepCell(ctx, p, step, mirrorMode, sysId, glyphPx));
      else {
        const empty = document.createElement("div");
        empty.className = "nb-cell";
        grid.appendChild(empty);
      }
    }
  }

  return grid;
}

export function buildCasitaGrid(p, ctx, { mirrorMode = null, sysId = "10", availInnerPx = 320 } = {}) {
  const divCols = p.divisorStr.length;
  const totalCols = divCols + p.nCols;
  const grid = document.createElement("div");
  grid.className = "nb-grid";
  grid.setAttribute("role", "grid");
  const { glyphPx } = configureAdaptiveGridSize(grid, totalCols, availInnerPx, Boolean(mirrorMode));
  grid.style.gridTemplateColumns = `repeat(${totalCols}, var(--cell-size))`;

  for (let i = 0; i < divCols; i++) {
    const empty = document.createElement("div");
    empty.className = "nb-cell divisor-tag";
    empty.textContent = i === divCols - 1 ? "DIV" : "";
    grid.appendChild(empty);
  }
  for (let c = 0; c < p.nCols; c++) {
    const qStep = p.steps.find((s) => s.kind === "quotient-digit" && s.col === c);
    if (qStep) {
      grid.appendChild(makeStepCell(ctx, p, qStep, mirrorMode, sysId, glyphPx));
    } else {
      const empty = document.createElement("div");
      empty.className = "nb-cell";
      grid.appendChild(empty);
    }
  }

  for (let i = 0; i < divCols; i++) {
    const dCell = document.createElement("div");
    dCell.className = mirrorMode ? "nb-cell divisor-cell mirror" : "nb-cell divisor-cell";
    dCell.style.color = mirrorMode ? "var(--base-10)" : "var(--active-accent)";
    paintTokenIntoCell(dCell, sysId, p.divisorStr[i], false, glyphPx, ctx.hep7Skin || "color");
    grid.appendChild(dCell);
  }
  for (let c = 0; c < p.nCols; c++) {
    const cell = document.createElement("div");
    let cls = c === 0 ? "nb-cell casita-wall" : "nb-cell casita-roof";
    if (c <= p.hlEndCol && p.hlEndCol > 0) cls += " hl-group";
    cell.className = cls;
    paintTokenIntoCell(cell, sysId, p.dividendStr[c], false, glyphPx, ctx.hep7Skin || "color");
    grid.appendChild(cell);
  }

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
        if (st) grid.appendChild(makeStepCell(ctx, p, st, mirrorMode, sysId, glyphPx));
        else {
          const empty = document.createElement("div");
          empty.className = "nb-cell";
          grid.appendChild(empty);
        }
      }
      const rule = document.createElement("div");
      rule.className = "nb-rule";
      const startGridCol = divCols + Math.max(0, vr.endCol - vr.chars.length + 1) + 1;
      rule.style.gridColumn = `${startGridCol} / span ${vr.chars.length}`;
      grid.appendChild(rule);
    } else {
      const remStepsInRow = p.steps.filter(
        (s) => s.kind === "remainder-digit" && s.workRow === vr.workRow
      );
      const lastRemStepIdx = remStepsInRow.length
        ? p.steps.indexOf(remStepsInRow[remStepsInRow.length - 1])
        : -1;
      const rowRemainderCompleted =
        mirrorMode === "solved" ||
        (mirrorMode !== null
          ? ctx.completed || (lastRemStepIdx >= 0 && ctx.mirrorRevealCount > lastRemStepIdx)
          : lastRemStepIdx >= 0 && ctx.stepIndex > lastRemStepIdx);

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
          if (mirrorMode === "solved" || ctx.completed) {
            broughtVisible = true;
          } else if (brought.afterStepId) {
            const afterIdx = p.steps.findIndex((s) => s.id === brought.afterStepId);
            const curThreshold = mirrorMode !== null ? ctx.mirrorRevealCount : ctx.stepIndex;
            broughtVisible = afterIdx >= 0 && curThreshold > afterIdx;
          } else {
            broughtVisible = rowRemainderCompleted;
          }
        }

        if (st) {
          grid.appendChild(makeStepCell(ctx, p, st, mirrorMode, sysId, glyphPx));
        } else if (brought && broughtVisible) {
          const bCell = document.createElement("div");
          let bCls = "nb-cell";
          const isFinalSolved = mirrorMode === "solved" || ctx.completed;
          if (vr.finalBroughtCol === c && isFinalSolved && p.remainderBig > 0n) {
            bCls += " remainder-ring";
          }
          bCell.className = bCls;
          bCell.style.color =
            vr.finalBroughtCol === c && isFinalSolved && p.remainderBig > 0n
              ? "var(--crimson)"
              : "var(--marble-gold)";
          paintTokenIntoCell(bCell, sysId, brought.char, false, glyphPx, ctx.hep7Skin || "color");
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
