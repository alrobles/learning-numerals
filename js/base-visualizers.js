/**
 * base-visualizers.js
 * Visualizadores sincronizados DPR-aware en Canvas 2D y DOM estructurado para los 7 sistemas:
 *  1. Escalera de múltiplos en Base B (incluyendo glifos de Base 4 Geométrica).
 *  2. Termómetro de Cercanía en Trinario Balanceado (casita ÷).
 *  3. Matrices B × B (estándar, Base 4 Geométrica y tabla simétrica 3 × 3 de Trinario Balanceado).
 *  4. Prisma de Acoplamiento de 12 Bits: 6 pares Base 4 (2^2) + 3 nibbles Hex (2^4) + 4 tríadas Oct (2^3).
 */

import { BASE_META, formatInBase, groupBits, valToChar } from "./radix-core.js";
import {
  HEP7_GLYPHS,
  getHep7BadgeText,
  getSystemSpec,
  renderGlyphSVG,
  resolveSystemId,
  tokensToDisplayString,
} from "./numeral-systems.js";
import { buildMultiplesRadar } from "./arithmetic-steps.js";
import { addColBalanced, formatBal3, tritValToToken } from "./balanced-ternary.js";

function setupHiDPICanvas(canvas, logicalWidth, logicalHeight) {
  const dpr = (typeof window !== "undefined" && window.devicePixelRatio) || 1;
  canvas.width = Math.round(logicalWidth * dpr);
  canvas.height = Math.round(logicalHeight * dpr);
  canvas.style.height = `${logicalHeight}px`;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/**
 * Dibuja en Canvas 2D una secuencia de glifos vectoriales de `geo4` (○, |, ═, △) o `bal3` (↓, •, ↑)
 * sin depender de soporte Unicode en la fuente monospace local. Devuelve el ancho ocupado en px.
 */
function drawCustomGlyphSequence(ctx, sysId, tokenStr, startX, centerY, glyphSize, color, skin = "color") {
  const chars = String(tokenStr).split("");
  const step = glyphSize + 4;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1.8, glyphSize * 0.14);

  chars.forEach((ch, idx) => {
    const cx = startX + idx * step + glyphSize * 0.5;
    const r = glyphSize * 0.36;
    if (sysId === "geo4") {
      if (ch === "0") {
        ctx.beginPath();
        ctx.arc(cx, centerY, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (ch === "1") {
        ctx.beginPath();
        ctx.moveTo(cx, centerY - r * 1.15);
        ctx.lineTo(cx, centerY + r * 1.15);
        ctx.stroke();
      } else if (ch === "2") {
        ctx.beginPath();
        ctx.moveTo(cx - r * 1.1, centerY - r * 0.52);
        ctx.lineTo(cx + r * 1.1, centerY - r * 0.52);
        ctx.moveTo(cx - r * 1.1, centerY + r * 0.52);
        ctx.lineTo(cx + r * 1.1, centerY + r * 0.52);
        ctx.stroke();
      } else if (ch === "3") {
        ctx.beginPath();
        ctx.moveTo(cx, centerY - r * 1.1);
        ctx.lineTo(cx + r * 1.15, centerY + r * 0.95);
        ctx.lineTo(cx - r * 1.15, centerY + r * 0.95);
        ctx.closePath();
        ctx.stroke();
      }
    } else if (sysId === "bal3") {
      if (ch === "1") {
        ctx.beginPath();
        ctx.moveTo(cx, centerY + r * 1.1);
        ctx.lineTo(cx, centerY - r * 1.05);
        ctx.moveTo(cx - r * 0.72, centerY - r * 0.32);
        ctx.lineTo(cx, centerY - r * 1.1);
        ctx.lineTo(cx + r * 0.72, centerY - r * 0.32);
        ctx.stroke();
      } else if (ch === "T") {
        ctx.beginPath();
        ctx.moveTo(cx, centerY - r * 1.1);
        ctx.lineTo(cx, centerY + r * 1.05);
        ctx.moveTo(cx - r * 0.72, centerY + r * 0.32);
        ctx.lineTo(cx, centerY + r * 1.1);
        ctx.lineTo(cx + r * 0.72, centerY + r * 0.32);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(cx, centerY, Math.max(2.3, r * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (sysId === "hep7") {
      const g = HEP7_GLYPHS[ch] || HEP7_GLYPHS["0"];
      const badge = getHep7BadgeText(ch, skin);
      const box = glyphSize * 0.92;
      const x0 = cx - box * 0.5;
      const y0 = centerY - box * 0.5;
      const rad = Math.max(2.5, box * 0.24);
      const isLight =
        typeof document !== "undefined" &&
        document.documentElement.getAttribute("data-theme") === "light";

      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x0, y0, box, box, rad);
      } else {
        ctx.rect(x0, y0, box, box);
      }
      if (ch === "0") {
        ctx.fillStyle = isLight ? "rgba(148, 163, 184, 0.16)" : "rgba(15, 23, 42, 0.3)";
        ctx.fill();
        ctx.lineWidth = 1.35;
        ctx.strokeStyle = isLight ? "#475569" : "#cbd5e1";
        if (!badge && ctx.setLineDash) ctx.setLineDash([2.5, 1.8]);
        ctx.stroke();
        if (ctx.setLineDash) ctx.setLineDash([]);
      } else {
        ctx.fillStyle = g.fill;
        ctx.fill();
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = g.stroke;
        ctx.stroke();
      }

      if (badge) {
        const fPx = Math.max(6.8, box * (badge.length >= 3 ? 0.42 : 0.5));
        ctx.fillStyle = ch === "0" ? (isLight ? g.lightInk : g.ink) : g.ink;
        ctx.font = `800 ${fPx.toFixed(1)}px 'JetBrains Mono', monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(badge, cx, centerY + 0.5);
      }
      // Restaurar estilos base del bucle
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = Math.max(1.8, glyphSize * 0.14);
    }
  });

  ctx.restore();
  return chars.length * step - 4;
}

function getThemeColors(sysOrBase) {
  const sysId = resolveSystemId(sysOrBase);
  const isLight =
    typeof document !== "undefined" &&
    document.documentElement.getAttribute("data-theme") === "light";
  const accents = {
    "2": isLight ? "#0d9488" : "#2dd4bf",
    geo4: isLight ? "#4d7c0f" : "#a3e635",
    bal3: isLight ? "#7e22ce" : "#c084fc",
    hex6: isLight ? "#be185d" : "#f472b6",
    hep7: isLight ? "#15803d" : "#22c55e",
    "8": isLight ? "#0284c7" : "#38bdf8",
    "10": isLight ? "#b47809" : "#e5b339",
    "16": isLight ? "#c2410c" : "#fb923c",
  };
  return {
    bg: isLight ? "#e5ebf2" : "#0a0f15",
    panel: isLight ? "#ffffff" : "#141d27",
    ink: isLight ? "#101822" : "#f2efe6",
    muted: isLight ? "#526478" : "#8b9cb0",
    line: isLight ? "rgba(16,24,34,0.14)" : "rgba(242,239,230,0.13)",
    accent: accents[sysId] || accents["10"],
    emerald: isLight ? "#059669" : "#34d399",
    crimson: isLight ? "#e11d48" : "#f43f5e",
  };
}

export function drawMultiplesRadar(canvas, divisorBig, partialBig, sysOrBase, revealAnswer = false, skin = "color") {
  const sysId = resolveSystemId(sysOrBase);
  const base = getSystemSpec(sysId).radix;
  const width = canvas.clientWidth || 380;
  const rows = base - 1;
  const rowH = base === 16 ? 24 : 32;
  const height = Math.max(150, 46 + rows * rowH);
  const ctx = setupHiDPICanvas(canvas, width, height);
  const c = getThemeColors(sysId);
  const spec = getSystemSpec(sysId);
  canvas.setAttribute("aria-label", `Escalera de múltiplos en ${spec.name}`);

  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = c.ink;
  ctx.font = "700 13px 'Manrope', sans-serif";
  const dRaw = formatInBase(divisorBig, base);
  if (sysId === "geo4" || sysId === "hep7") {
    ctx.fillText("Escalera de múltiplos de", 12, 24);
    const wLbl = ctx.measureText("Escalera de múltiplos de ").width;
    const gw = drawCustomGlyphSequence(ctx, sysId, dRaw, 14 + wLbl, 19.5, 15, c.accent, skin);
    if (sysId === "geo4") {
      ctx.fillStyle = c.muted;
      ctx.font = "600 12px 'JetBrains Mono', monospace";
      ctx.fillText(`(${dRaw}₄)`, 18 + wLbl + gw, 24);
    }
  } else {
    const dStr = tokensToDisplayString(dRaw, sysId);
    ctx.fillText(`Escalera de múltiplos de ${dStr}${spec.sub}`, 12, 24);
  }

  if (divisorBig <= 0n) return;

  const radar = buildMultiplesRadar(divisorBig, base);
  const maxProd = Number(radar[radar.length - 1].productBig || 1n);
  const expectedQ = partialBig !== null && partialBig !== undefined ? Number(partialBig / divisorBig) : -1;

  radar.forEach((item, idx) => {
    const y = 38 + idx * rowH;
    const isHit = revealAnswer && item.factor === expectedQ;

    if (isHit) {
      ctx.fillStyle = "rgba(52, 211, 153, 0.18)";
      ctx.fillRect(8, y, width - 16, rowH - 3);
    }

    const barStartX = sysId === "geo4" || sysId === "hep7" ? 184 : 166;
    const barMaxW = Math.max(54, width - barStartX - 56);
    const barW = Math.max(6, (Number(item.productBig) / maxProd) * barMaxW);
    ctx.fillStyle = isHit ? c.emerald : c.accent;
    ctx.globalAlpha = isHit ? 0.9 : 0.35;
    ctx.fillRect(barStartX, y + 5, barW, rowH - 13);
    ctx.globalAlpha = 1;

    const rowCol = isHit ? c.emerald : c.ink;
    if (sysId === "geo4" || sysId === "hep7") {
      const cy = y + (rowH - 3) * 0.5;
      let curX = 14;
      curX += drawCustomGlyphSequence(ctx, sysId, item.factorChar, curX, cy, 15, rowCol, skin) + 7;
      ctx.fillStyle = c.muted;
      ctx.font = "700 12.5px 'JetBrains Mono', monospace";
      ctx.fillText("×", curX, y + rowH - 9);
      curX += 14;
      curX += drawCustomGlyphSequence(ctx, sysId, dRaw, curX, cy, 15, c.accent, skin) + 7;
      ctx.fillStyle = c.muted;
      ctx.fillText("→", curX, y + rowH - 9);
      curX += 16;
      curX += drawCustomGlyphSequence(ctx, sysId, item.productBaseStr, curX, cy, 15, rowCol, skin) + 4;
      if (sysId === "geo4") {
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        ctx.fillText(`(${item.productBaseStr}₄)`, curX, y + rowH - 9);
      }
    } else {
      ctx.fillStyle = rowCol;
      ctx.font = "700 13px 'JetBrains Mono', monospace";
      const fDisp = tokensToDisplayString(item.factorChar, sysId);
      const pDisp = tokensToDisplayString(item.productBaseStr, sysId);
      const dStr = tokensToDisplayString(dRaw, sysId);
      const eqText = `${fDisp} × ${dStr} = ${pDisp}${spec.sub}`;
      ctx.fillText(eqText, 14, y + rowH - 9);
    }

    if (revealAnswer && sysId !== "10") {
      ctx.fillStyle = c.muted;
      ctx.font = "500 11px 'JetBrains Mono', monospace";
      ctx.fillText(`(${item.productDecStr}₁₀)`, width - 64, y + rowH - 9);
    }
  });
}

/**
 * Termómetro de Cercanía para la división en casita en Trinario Balanceado (`bal3`).
 * Muestra los 3 candidatos (↓ = -1, • = 0, ↑ = +1) y cuál deja el resto dentro del alcance.
 */
export function drawBalancedThermometer(canvas, thermo, revealAnswer = false) {
  const width = canvas.clientWidth || 380;
  const height = 210;
  const ctx = setupHiDPICanvas(canvas, width, height);
  const c = getThemeColors("bal3");
  canvas.setAttribute("aria-label", "Termómetro de candidatos para casita en Trinario Balanceado");

  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = c.ink;
  ctx.font = "700 13px 'Manrope', sans-serif";
  if (!thermo) {
    ctx.fillText("Completa o selecciona un paso de cociente para ver la balanza.", 14, 30);
    return;
  }

  ctx.fillText(
    `Rango alcanzable en piso ×${thermo.weightDec || 1}: [${thermo.minReach}, ${thermo.maxReachExcl - 1n}]₁₀`,
    14,
    26
  );

  thermo.candidates.forEach((cand, idx) => {
    const y = 46 + idx * 50;
    const highlight = revealAnswer && cand.valid;
    ctx.fillStyle = highlight ? "rgba(52, 211, 153, 0.16)" : c.panel;
    ctx.fillRect(14, y, width - 28, 40);
    ctx.strokeStyle = highlight ? c.emerald : c.line;
    ctx.strokeRect(14, y, width - 28, 40);

    const arrowLbl = cand.q === 1 ? "Probar ↑ (+1)" : cand.q === -1 ? "Probar ↓ (−1)" : "Probar • (0)";
    ctx.fillStyle = highlight ? c.emerald : c.accent;
    ctx.font = "700 13px 'JetBrains Mono', monospace";
    ctx.fillText(arrowLbl, 24, y + 25);

    ctx.fillStyle = c.ink;
    ctx.font = "600 12.5px 'JetBrains Mono', monospace";
    const statusTxt = revealAnswer
      ? cand.valid
        ? `quedan ${cand.remAfter}₁₀ ✓`
        : `quedan ${cand.remAfter}₁₀ (fuera)`
      : `deja ${cand.remAfter}₁₀`;
    ctx.fillText(statusTxt, 178, y + 25);
  });
}

export function drawBaseTableCanvas(canvas, sysOrBase, op = "mul", hlA = -1, hlB = -1, skin = "color") {
  const sysId = resolveSystemId(sysOrBase);

  if (sysId === "bal3") {
    const width = canvas.clientWidth || 380;
    const cell = 64;
    const height = 56 + cell * 4;
    const ctx = setupHiDPICanvas(canvas, width, height);
    const c = getThemeColors("bal3");
    canvas.setAttribute("aria-label", `Tabla simétrica ${op === "mul" ? "×" : "+"} en Trinario Balanceado`);

    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, width, height);
    const sym = op === "mul" ? "×" : "+";
    ctx.fillStyle = c.ink;
    ctx.font = "700 13px 'Manrope', sans-serif";
    ctx.fillText(`Tabla simétrica ${sym} en Trinario Balanceado (↓ • ↑)`, 14, 22);

    const trits = [-1, 0, 1];
    const ox = Math.max(14, Math.floor((width - cell * 4) / 2));
    const oy = 34;

    for (let r = -1; r < 3; r++) {
      for (let col = -1; col < 3; col++) {
        const x = ox + (col + 1) * cell;
        const y = oy + (r + 1) * cell;
        const isHead = r === -1 || col === -1;
        ctx.fillStyle = isHead ? c.panel : "transparent";
        ctx.fillRect(x, y, cell - 2, cell - 2);
        ctx.strokeStyle = c.line;
        ctx.strokeRect(x, y, cell - 2, cell - 2);

        let tokSeq = "";
        if (r === -1 && col === -1) {
          ctx.fillStyle = c.accent;
          ctx.font = "700 15px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(sym, x + (cell - 2) / 2, y + (cell - 2) / 2);
          continue;
        } else if (r === -1) tokSeq = tritValToToken(trits[col]);
        else if (col === -1) tokSeq = tritValToToken(trits[r]);
        else {
          const val = op === "mul" ? trits[r] * trits[col] : trits[r] + trits[col];
          tokSeq = formatBal3(val);
        }
        const gSize = 15;
        const seqW = tokSeq.length * (gSize + 4) - 4;
        drawCustomGlyphSequence(
          ctx,
          "bal3",
          tokSeq,
          x + (cell - 2 - seqW) / 2,
          y + (cell - 2) / 2,
          gSize,
          isHead ? c.accent : c.ink
        );
      }
    }
    ctx.textAlign = "start";
    ctx.textBaseline = "alphabetic";
    return;
  }

  const base = getSystemSpec(sysId).radix;
  const spec = getSystemSpec(sysId);
  const width = canvas.clientWidth || 400;
  const n = base;
  const pad = 12;
  const cell = Math.max(19, Math.min(44, Math.floor((width - pad * 2) / (n + 1))));
  const height = pad * 2 + cell * (n + 1) + 28;
  const ctx = setupHiDPICanvas(canvas, width, height);
  const c = getThemeColors(sysId);
  const sym = op === "add" ? "+" : "×";
  canvas.setAttribute("aria-label", `Tabla ${sym} en ${spec.name}`);

  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = c.ink;
  ctx.font = "700 13px 'Manrope', sans-serif";
  ctx.fillText(`Tabla ${sym} en ${spec.name}`, pad, 20);

  const ox = Math.max(pad, Math.floor((width - cell * (n + 1)) / 2));
  const oy = 30;
  const fontSize = base === 16 ? 10.5 : 13;

  for (let r = -1; r < n; r++) {
    for (let col = -1; col < n; col++) {
      const x = ox + (col + 1) * cell;
      const y = oy + (r + 1) * cell;

      const isHeader = r === -1 || col === -1;
      const isCross = !isHeader && r === hlA && col === hlB;
      const isAxis = !isHeader && (r === hlA || col === hlB);

      if (isCross) ctx.fillStyle = c.accent;
      else if (isAxis) ctx.fillStyle = "rgba(250, 204, 21, 0.14)";
      else if (isHeader) ctx.fillStyle = c.panel;
      else ctx.fillStyle = "transparent";
      ctx.fillRect(x, y, cell - 1, cell - 1);

      ctx.strokeStyle = c.line;
      ctx.strokeRect(x, y, cell - 1, cell - 1);

      const drawCol = isCross ? "#090d12" : isHeader ? c.accent : c.ink;
      if ((sysId === "geo4" || sysId === "hep7") && !(r === -1 && col === -1)) {
        const rawTok =
          r === -1 ? valToChar(col) : col === -1 ? valToChar(r) : formatInBase(op === "add" ? r + col : r * col, base);
        const gSize = rawTok.length > 1 ? (sysId === "hep7" ? 13 : 12.5) : (sysId === "hep7" ? 17 : 15);
        const seqW = rawTok.length * (gSize + 4) - 4;
        drawCustomGlyphSequence(
          ctx,
          sysId,
          rawTok,
          x + (cell - 1 - seqW) / 2,
          y + (cell - 1) / 2,
          gSize,
          drawCol,
          skin
        );
        continue;
      }

      let txt = "";
      if (r === -1 && col === -1) txt = sym;
      else if (r === -1) txt = tokensToDisplayString(valToChar(col), sysId);
      else if (col === -1) txt = tokensToDisplayString(valToChar(r), sysId);
      else {
        const val = op === "add" ? r + col : r * col;
        txt = tokensToDisplayString(formatInBase(val, base), sysId);
      }

      ctx.fillStyle = drawCol;
      ctx.font = `${isHeader || isCross ? "700" : "600"} ${fontSize}px 'JetBrains Mono', monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(txt, x + (cell - 1) / 2, y + (cell - 1) / 2 + 0.5);
    }
  }
  ctx.textAlign = "start";
  ctx.textBaseline = "alphabetic";
}

/**
 * Prisma de 12 bits:
 *  - 6 pares de 2 bits -> Base 4 Geométrica (○ ∣ ═ △)
 *  - 3 nibbles de 4 bits -> Hexadecimal (2 símbolos Base 4 = 1 cifra Hex)
 *  - 4 tríadas de 3 bits -> Octal
 */
export function renderPrismaBitCoupler(container, valueBig, onBitToggle) {
  const geo4Groups = groupBits(valueBig, 2, 6); // 12 bits = 6 símbolos Base 4
  const hexGroups = groupBits(valueBig, 4, 3);  // 12 bits = 3 cifras Hex
  const octGroups = groupBits(valueBig, 3, 4);  // 12 bits = 4 cifras Oct

  container.innerHTML = "";

  const bitHeader = document.createElement("div");
  bitHeader.style.marginBottom = "8px";
  bitHeader.style.fontSize = "0.9rem";
  bitHeader.style.color = "var(--ink-silver)";
  bitHeader.textContent = "Conmuta cualquier bit (12 trinquetes) y mira cómo acoplan Base 4, Hexadecimal y Octal:";
  container.appendChild(bitHeader);

  const bitGrid = document.createElement("div");
  bitGrid.style.display = "grid";
  bitGrid.style.gridTemplateColumns = "repeat(12, minmax(36px, 1fr))";
  bitGrid.style.gap = "6px";

  const padded12 = hexGroups.binaryPadded;
  for (let idx = 0; idx < 12; idx++) {
    const bitPos = 11 - idx;
    const isOne = padded12[idx] === "1";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "key-btn";
    btn.style.minWidth = "0";
    btn.style.padding = "6px 2px";
    btn.style.borderColor = isOne ? "var(--base-2)" : "var(--hairline)";
    btn.style.background = isOne ? "var(--base-2-soft)" : "var(--surface-recess)";
    btn.innerHTML = `<span>${isOne ? "1" : "0"}</span><small>2^${bitPos}</small>`;
    btn.addEventListener("click", () => onBitToggle(bitPos));
    bitGrid.appendChild(btn);
  }
  container.appendChild(bitGrid);

  // 1. Pares de 2 bits -> 6 Glifos de Base 4 Geométrica (2^2 = 4)
  const geo4Row = document.createElement("div");
  geo4Row.style.display = "grid";
  geo4Row.style.gridTemplateColumns = "repeat(6, 1fr)";
  geo4Row.style.gap = "8px";
  geo4Row.style.marginTop = "14px";

  for (const g of geo4Groups.groups) {
    const box = document.createElement("div");
    box.className = "recess";
    box.style.borderColor = "rgba(163, 230, 53, 0.45)";
    box.style.textAlign = "center";
    box.style.padding = "8px 6px";
    box.innerHTML = `
      <div class="mono" style="font-size:0.72rem;color:var(--ink-muted);">Par (${g.bitsStr}₂)</div>
      <div style="color:var(--base-4);display:flex;justify-content:center;margin:5px 0;">
        ${renderGlyphSVG("geo4", g.digitChar, 24)}
      </div>
      <div class="mono" style="font-size:0.76rem;color:var(--ink-silver);">=${g.digitVal}₄</div>
    `;
    geo4Row.appendChild(box);
  }
  container.appendChild(geo4Row);

  // 2. Nibbles de 4 bits (2 símbolos Base 4) -> 3 Ruedas Hexadecimales (4^2 = 16)
  const hexRow = document.createElement("div");
  hexRow.style.display = "grid";
  hexRow.style.gridTemplateColumns = "repeat(3, 1fr)";
  hexRow.style.gap = "10px";
  hexRow.style.marginTop = "12px";

  for (const g of hexGroups.groups) {
    const sumDesc = g.activeWeights.length ? g.activeWeights.join("+") : "0";
    const box = document.createElement("div");
    box.className = "recess";
    box.style.borderColor = "rgba(251, 146, 60, 0.45)";
    box.style.textAlign = "center";
    box.style.padding = "10px";
    box.innerHTML = `
      <div class="mono" style="font-size:0.76rem;color:var(--ink-muted);">4 bits / 2 Base-4 (${g.bitsStr}₂)</div>
      <div class="mono" style="font-size:1.55rem;font-weight:700;color:var(--base-16);margin:4px 0;">${g.digitChar}<sub class="base-sub">16</sub></div>
      <div class="mono" style="font-size:0.78rem;color:var(--ink-silver);">8·4·2·1 → ${sumDesc} = ${g.digitVal}</div>
    `;
    hexRow.appendChild(box);
  }
  container.appendChild(hexRow);

  // 3. Tríadas de 3 bits -> 4 Ruedas Octales (2^3 = 8)
  const octRow = document.createElement("div");
  octRow.style.display = "grid";
  octRow.style.gridTemplateColumns = "repeat(4, 1fr)";
  octRow.style.gap = "10px";
  octRow.style.marginTop = "12px";

  for (const g of octGroups.groups) {
    const sumDesc = g.activeWeights.length ? g.activeWeights.join("+") : "0";
    const box = document.createElement("div");
    box.className = "recess";
    box.style.borderColor = "rgba(56, 189, 248, 0.45)";
    box.style.textAlign = "center";
    box.style.padding = "10px";
    box.innerHTML = `
      <div class="mono" style="font-size:0.76rem;color:var(--ink-muted);">Tríada 3 bits (${g.bitsStr}₂)</div>
      <div class="mono" style="font-size:1.45rem;font-weight:700;color:var(--base-8);margin:4px 0;">${g.digitChar}<sub class="base-sub">8</sub></div>
      <div class="mono" style="font-size:0.78rem;color:var(--ink-silver);">4·2·1 → ${sumDesc}</div>
    `;
    octRow.appendChild(box);
  }
  container.appendChild(octRow);
}
