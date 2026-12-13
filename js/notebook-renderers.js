/**
 * notebook-renderers.js
 * Renderizadores de rejilla columnar (+, −, ×) y casita euclidiana (÷)
 * para el Cuaderno Dual Multibase, incluyendo Espejo Decimal progresivo paso a paso.
 */

import { DIGITS } from "./radix-core.js";
import {
  renderGlyphSVG,
  tokensToDisplayString,
  tokensToInlineHTML,
} from "./numeral-systems.js";

export function paintTokenIntoCell(cellEl, sysId, token, isCarry = false, glyphPx = 24) {
  if (!token || token === " ") {
    cellEl.textContent = "";
    return;
  }
  if (sysId === "bal3" && isCarry) {
    const isPos = token === "1";
    cellEl.innerHTML = `<span class="carry-pill ${isPos ? "pos" : "neg"}">${isPos ? "+1↑" : "−1↓"}</span>`;
    return;
  }
  const svg = renderGlyphSVG(sysId, token, isCarry ? 17 : glyphPx);
  if (svg) {
    cellEl.innerHTML = svg;
  } else {
    cellEl.textContent = tokensToDisplayString(token, sysId);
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

function formatMulCarryBadgeHTML(sysId, carryVal, state = "active") {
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

export function buildMulCarryBanner(p, curStep, sysId) {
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

  if (isDone) {
    paintTokenIntoCell(cell, sysId, step.expectedChar, isCarry, glyphPx);
  } else if (isWrong) {
    const wrongTok = ctx.enteredByStepId.get(step.id) || "?";
    paintTokenIntoCell(cell, sysId, wrongTok, isCarry, glyphPx);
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

  const appendStaticRow = (chars, symbol = "", borrowOverlay = null, focusCol = -1) => {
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
      cell.className = cls;
      const ch = chars[c] === " " ? "" : chars[c];

      if (borrowOverlay && borrowOverlay[c] !== undefined && borrowOverlay[c] !== ch && ch !== "") {
        const oldTxt = tokensToDisplayString(ch, sysId);
        const newTxt = tokensToDisplayString(borrowOverlay[c], sysId);
        cell.innerHTML = `<span style="opacity:0.35;text-decoration:line-through;margin-right:3px;font-size:1rem;">${oldTxt}</span><span style="color:var(--marble-gold);font-size:1.15rem;">${newTxt}</span>`;
      } else {
        paintTokenIntoCell(cell, sysId, ch, false, glyphPx);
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
          slot.innerHTML = formatMulCarryBadgeHTML(sysId, prodStep.carryOut, st);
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
          slot.innerHTML = formatMulCarryBadgeHTML(sysId, prodStep.carryOut, st);
        }
      }
      grid.appendChild(slot);
    }
  }

  let borrowSnapshot = null;
  if (p.op === "sub" && sysId !== "bal3") {
    if (mirrorMode === "solved" && p.steps.length > 0) {
      const finalStep = p.steps[p.steps.length - 1];
      if (finalStep && finalStep.workingAfter) {
        borrowSnapshot = finalStep.workingAfter.map((v) => DIGITS[v]);
      }
    } else if (mirrorMode === null && ctx.stepIndex > 0) {
      const lastCompleted = p.steps[Math.min(ctx.stepIndex - 1, p.steps.length - 1)];
      if (lastCompleted && lastCompleted.workingAfter) {
        borrowSnapshot = lastCompleted.workingAfter.map((v) => DIGITS[v]);
      }
    } else if (mirrorMode !== null && ctx.mirrorRevealCount > 0 && p.steps.length > 0) {
      const lastMir = p.steps[Math.min(ctx.mirrorRevealCount - 1, p.steps.length - 1)];
      if (lastMir && lastMir.workingAfter) {
        borrowSnapshot = lastMir.workingAfter.map((v) => DIGITS[v]);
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

  appendStaticRow(p.rows.aRow, "", borrowSnapshot, focusACol);
  if (sysId === "bal3" && p.op === "sub" && ctx.stepIndex > 0 && p.rows.flippedBRow) {
    appendStaticRow(p.rows.flippedBRow, "+");
  } else {
    appendStaticRow(p.rows.bRow, p.symbol, null, focusQCol);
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
          paintTokenIntoCell(ghost, sysId, "0", false, glyphPx);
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
    paintTokenIntoCell(dCell, sysId, p.divisorStr[i], false, glyphPx);
    grid.appendChild(dCell);
  }
  for (let c = 0; c < p.nCols; c++) {
    const cell = document.createElement("div");
    let cls = c === 0 ? "nb-cell casita-wall" : "nb-cell casita-roof";
    if (c <= p.hlEndCol && p.hlEndCol > 0) cls += " hl-group";
    cell.className = cls;
    paintTokenIntoCell(cell, sysId, p.dividendStr[c], false, glyphPx);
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
          paintTokenIntoCell(bCell, sysId, brought.char, false, glyphPx);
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
