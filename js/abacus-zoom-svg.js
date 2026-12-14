/**
 * abacus-zoom-svg.js
 * Primitivas SVG accesibles y tema-aware para ruedas dentadas, balancín trinario
 * y vista de Zoom en Cámara Lenta (`SingleWheelZoomView`).
 */

import { valToChar } from "./radix-core.js";
import { HEP7_GLYPHS, getSystemSpec, resolveSystemId, tokensToDisplayString } from "./numeral-systems.js";

export const SVG_NS = "http://www.w3.org/2000/svg";

export function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

export function reducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function getSvgThemePalette(sysId) {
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
    isLight,
    accent: accents[sysId] || accents["10"],
    chassisFill: isLight ? "#ffffff" : "#101823",
    plateFill: isLight ? "#e5ebf2" : "#090e14",
    hubFill: isLight ? "#f8fafc" : "#111a24",
    sensorFill: isLight ? "#edf2f7" : "#0d141d",
    inkPrimary: isLight ? "#101822" : "#f2efe6",
    inkMuted: isLight ? "#526478" : "#8b9cb0",
    inkSilver: isLight ? "#2d3b4c" : "#c4d0dc",
    gold: isLight ? "#b45309" : "#facc15",
    toothIdle: isLight ? "#94a3b8" : "#425468",
    hairline: isLight ? "rgba(16,24,34,0.18)" : "rgba(242,239,230,0.18)",
    railStroke: isLight ? "rgba(16,24,34,0.16)" : "rgba(242,239,230,0.14)",
    guideStroke: isLight ? "rgba(16,24,34,0.22)" : "rgba(242,239,230,0.22)",
    crimson: isLight ? "#e11d48" : "#f43f5e",
    sky: isLight ? "#0284c7" : "#38bdf8",
    orange: isLight ? "#c2410c" : "#fb923c",
    teal: isLight ? "#0d9488" : "#2dd4bf",
  };
}

function appendGeo4CenterGlyph(parentG, digit, scale = 1, stroke = "#f2efe6") {
  const g = svgEl("g", { transform: `scale(${scale})` });
  if (digit === 0) {
    g.appendChild(svgEl("circle", { cx: 0, cy: 0, r: 6.2, fill: "none", stroke, "stroke-width": 2.2 }));
  } else if (digit === 1) {
    g.appendChild(svgEl("line", { x1: 0, y1: -7, x2: 0, y2: 7, stroke, "stroke-width": 2.6, "stroke-linecap": "round" }));
  } else if (digit === 2) {
    g.appendChild(svgEl("line", { x1: -6.5, y1: -3, x2: 6.5, y2: -3, stroke, "stroke-width": 2.4, "stroke-linecap": "round" }));
    g.appendChild(svgEl("line", { x1: -6.5, y1: 3, x2: 6.5, y2: 3, stroke, "stroke-width": 2.4, "stroke-linecap": "round" }));
  } else {
    g.appendChild(svgEl("polygon", { points: "0,-7 7,6 -7,6", fill: "none", stroke, "stroke-width": 2.2, "stroke-linejoin": "round" }));
  }
  parentG.appendChild(g);
}

function appendHep7CenterTile(parentG, digit, scale = 1, isLight = false) {
  const g = svgEl("g", { transform: `scale(${scale})` });
  const spec = HEP7_GLYPHS[String(digit)] || HEP7_GLYPHS["0"];
  if (digit === 0) {
    g.appendChild(
      svgEl("rect", {
        x: -8,
        y: -8,
        width: 16,
        height: 16,
        rx: 4,
        fill: isLight ? "rgba(148,163,184,0.18)" : "rgba(15,23,42,0.35)",
        stroke: isLight ? "#475569" : "#cbd5e1",
        "stroke-width": 1.5,
        "stroke-dasharray": "2.6 1.6",
      })
    );
  } else {
    g.appendChild(
      svgEl("rect", {
        x: -8,
        y: -8,
        width: 16,
        height: 16,
        rx: 4,
        fill: spec.fill,
        stroke: spec.stroke,
        "stroke-width": 1.35,
      })
    );
  }
  parentG.appendChild(g);
}

/**
 * Construye un nodo mecánico accesible por ratón y teclado.
 */
export function buildMechanicalNode(
  cx,
  cy,
  radius,
  sysId,
  digit,
  regName,
  level,
  { mysteryMode = false } = {}
) {
  const pal = getSvgThemePalette(sysId);
  const valLabel =
    sysId === "bal3"
      ? digit === 1
        ? "+1 (↑)"
        : digit === -1
        ? "−1 (↓)"
        : "0 (•)"
      : tokensToDisplayString(valToChar(digit), sysId);

  const g = svgEl("g", {
    class: "abacus-wheel-node",
    transform: `translate(${cx}, ${cy})`,
    style: "cursor: pointer;",
    tabindex: "0",
    role: "button",
    "aria-label": `Registro ${regName}, piso ${level + 1}, valor actual ${valLabel}. Pulsa arriba o Enter para +1, abajo para −1.`,
    "data-reg": regName,
    "data-level": level,
  });

  g.appendChild(
    svgEl("circle", {
      r: radius + 5,
      fill: pal.plateFill,
      stroke: pal.hairline,
      "stroke-width": 1.2,
    })
  );

  if (sysId === "bal3") {
    const tilt = digit === 1 ? -20 : digit === -1 ? 20 : 0;
    const beamCol = digit === 1 ? pal.gold : digit === -1 ? pal.sky : pal.inkMuted;

    const beam = svgEl("g", { transform: `rotate(${tilt})` });
    beam.appendChild(
      svgEl("rect", {
        x: -radius - 1,
        y: -4,
        width: (radius + 1) * 2,
        height: 8,
        rx: 4,
        fill: beamCol,
        stroke: pal.plateFill,
        "stroke-width": 1.3,
      })
    );
    if (digit === -1) {
      beam.appendChild(svgEl("circle", { cx: -radius + 5, cy: -8, r: 5.2, fill: pal.sky }));
    } else if (digit === 1) {
      beam.appendChild(svgEl("circle", { cx: radius - 5, cy: -8, r: 5.2, fill: pal.gold }));
    }
    g.appendChild(beam);

    g.appendChild(
      svgEl("circle", {
        r: 10.5,
        fill: pal.hubFill,
        stroke: beamCol,
        "stroke-width": 1.7,
      })
    );
    const sym = digit === 1 ? "↑" : digit === -1 ? "↓" : "•";
    const txt = svgEl("text", {
      x: 0,
      y: 4.5,
      "text-anchor": "middle",
      fill: pal.inkPrimary,
      "font-family": "'JetBrains Mono', monospace",
      "font-size": "13.5",
      "font-weight": "700",
    });
    txt.textContent = sym;
    g.appendChild(txt);
    return g;
  }

  const base = getSystemSpec(sysId).radix;

  if (base === 2 && !mysteryMode) {
    const angle = digit === 1 ? 26 : -26;
    const fillCol = digit === 1 ? pal.orange : pal.teal;
    const rotor = svgEl("g", { transform: `rotate(${angle})` });
    rotor.appendChild(
      svgEl("path", {
        d: `M ${-radius + 2} -5 L ${radius - 2} -5 L ${radius - 5} 3 L 4 3 L 4 ${radius - 2} L -4 ${radius - 2} L -4 3 L ${-radius + 5} 3 Z`,
        fill: fillCol,
        stroke: pal.plateFill,
        "stroke-width": 1.4,
      })
    );
    g.appendChild(rotor);
    g.appendChild(svgEl("circle", { r: 9, fill: pal.hubFill, stroke: fillCol, "stroke-width": 1.6 }));
  } else if (mysteryMode) {
    // En Detective de Ruedas ocultamos el número de dientes para no regalar la base
    g.appendChild(
      svgEl("circle", {
        r: radius - 2,
        fill: pal.hubFill,
        stroke: pal.accent,
        "stroke-width": 2,
        "stroke-dasharray": "4 3",
      })
    );
  } else {
    const toothGroup = svgEl("g", { transform: `rotate(${(-digit / base) * 360})` });
    for (let t = 0; t < base; t++) {
      const aDeg = (t / base) * 360 - 90;
      const aRad = (aDeg * Math.PI) / 180;
      const tx = Math.cos(aRad) * (radius + 1);
      const ty = Math.sin(aRad) * (radius + 1);
      const isCarryDetent = t === base - 1;
      const toothFill =
        sysId === "hep7"
          ? t === 0
            ? "#64748b"
            : HEP7_GLYPHS[String(t)].fill
          : isCarryDetent
          ? pal.gold
          : digit > 0
          ? pal.accent
          : pal.toothIdle;
      toothGroup.appendChild(
        svgEl("circle", {
          cx: tx.toFixed(1),
          cy: ty.toFixed(1),
          r: base === 16 ? 2.6 : sysId === "hep7" ? 3.8 : 3.4,
          fill: toothFill,
        })
      );
    }
    g.appendChild(toothGroup);

    g.appendChild(
      svgEl("circle", {
        r: radius - 3,
        fill: pal.hubFill,
        stroke: digit > 0 ? pal.accent : pal.hairline,
        "stroke-width": digit === base - 1 ? 2.4 : 1.5,
      })
    );

    g.appendChild(
      svgEl("polygon", {
        points: `0,${-radius - 5} -4,${-radius - 11} 4,${-radius - 11}`,
        fill: digit === base - 1 ? pal.gold : pal.accent,
      })
    );
  }

  if (sysId === "geo4") {
    appendGeo4CenterGlyph(g, digit, radius > 30 ? 1.55 : 0.95, pal.inkPrimary);
  } else if (sysId === "hep7") {
    appendHep7CenterTile(g, digit, radius > 30 ? 1.75 : 1.05, pal.isLight);
  } else {
    const ch = tokensToDisplayString(valToChar(digit), sysId);
    const txt = svgEl("text", {
      x: 0,
      y: base === 2 && !mysteryMode ? 4 : 5,
      "text-anchor": "middle",
      fill: pal.inkPrimary,
      "font-family": "'JetBrains Mono', monospace",
      "font-size": base === 2 && !mysteryMode ? "12" : "15",
      "font-weight": "700",
    });
    txt.textContent = ch;
    g.appendChild(txt);
  }

  if (!mysteryMode && digit === base - 1 && regName === "A") {
    g.appendChild(
      svgEl("circle", {
        cx: radius + 3,
        cy: -radius + 3,
        r: 4,
        fill: pal.gold,
      })
    );
  }

  return g;
}

/**
 * Zoom interactivo en Cámara Lenta de 1 Rueda o 1 Balancín de 3 Topes (`bal3`).
 */
export class SingleWheelZoomView {
  constructor(container, options = {}) {
    this.container = container;
    this.systemId = resolveSystemId(options.base || "10");
    this.digit = this.systemId === "bal3" ? 1 : getSystemSpec(this.systemId).radix - 1;
    this.carryCount = 0;
    this.borrowCount = 0;
    this.clickPolarity = 1;
    this._animating = false;
    this.onSound = options.onSound || (() => {});
    this.onNarrative = options.onNarrative || (() => {});

    this._themeListener = () => this.render();
    if (typeof window !== "undefined") {
      window.addEventListener("numerals:theme", this._themeListener);
    }

    this._init();
    this.render();
  }

  _init() {
    this.container.innerHTML = "";
    this.svg = svgEl("svg", {
      viewBox: "0 0 380 240",
      role: "group",
      "aria-label": "Zoom en cámara lenta de rueda o balancín",
    });
    const defs = svgEl("defs");
    const grad = svgEl("radialGradient", { id: "zoomMarbleGrad", cx: "35%", cy: "32%", r: "68%" });
    grad.appendChild(svgEl("stop", { offset: "0%", "stop-color": "#ffffff" }));
    grad.appendChild(svgEl("stop", { offset: "40%", "stop-color": "#fde68a" }));
    grad.appendChild(svgEl("stop", { offset: "100%", "stop-color": "#b45309" }));
    defs.appendChild(grad);
    this.svg.appendChild(defs);

    this.sceneLayer = svgEl("g");
    this.ballLayer = svgEl("g");
    this.svg.appendChild(this.sceneLayer);
    this.svg.appendChild(this.ballLayer);
    this.container.appendChild(this.svg);
  }

  setClickPolarity(pol) {
    this.clickPolarity = pol < 0 ? -1 : 1;
  }

  setBase(sysOrBase) {
    this.systemId = resolveSystemId(sysOrBase);
    const spec = getSystemSpec(this.systemId);
    this.digit = this.systemId === "bal3" ? 1 : spec.radix - 1;
    this.carryCount = 0;
    this.borrowCount = 0;
    this.render();
  }

  async stepWheel(delta = 1) {
    if (this._animating) return;
    this._animating = true;
    try {
      const sysId = this.systemId;
      const spec = getSystemSpec(sysId);
      const before = this.digit;
      let droppedDown = false;
      let isNegDrop = false;

      if (sysId === "bal3") {
        const sum = before + (delta >= 0 ? 1 : -1);
        if (sum === 2) {
          this.digit = -1;
          this.carryCount += 1;
          droppedDown = true;
        } else if (sum === -2) {
          this.digit = 1;
          this.borrowCount += 1;
          droppedDown = true;
          isNegDrop = true;
        } else {
          this.digit = sum;
        }
      } else {
        const b = spec.radix;
        if (delta > 0) {
          if (before === b - 1) {
            this.digit = 0;
            this.carryCount += 1;
            droppedDown = true;
          } else {
            this.digit = before + 1;
          }
        } else {
          if (before === 0) {
            this.digit = b - 1;
            this.borrowCount += 1;
            droppedDown = true;
            isNegDrop = true;
          } else {
            this.digit = before - 1;
          }
        }
      }

      this.render();
      this.onSound(
        droppedDown ? (isNegDrop ? "carry-neg" : "carry") : delta > 0 ? "step-add" : "step-sub",
        this.digit,
        sysId === "bal3" ? "bal3" : spec.radix
      );

      if (!reducedMotion()) {
        await this._animateSlowBall(droppedDown, isNegDrop || delta < 0);
      }

      if (sysId === "bal3") {
        if (droppedDown && !isNegDrop) {
          this.onNarrative(
            "¡Dos flechas arriba (↑+↑ = 2)! El balancín se volteó a ↓ (−1) y soltó +1 canica dorada al piso ×3 (porque 3 − 1 = 2)."
          );
        } else if (droppedDown && isNegDrop) {
          this.onNarrative(
            "¡Dos contrapesos abajo (↓+↓ = −2)! El balancín se volteó a ↑ (+1) y soltó −1 contrapeso cian al piso ×3 (−3 + 1 = −2)."
          );
        } else {
          const lbl = this.digit === 1 ? "↑ (+1)" : this.digit === -1 ? "↓ (−1)" : "• (0)";
          this.onNarrative(`El balancín quedó en ${lbl}.`);
        }
        return;
      }

      const dispCur = tokensToDisplayString(valToChar(this.digit), sysId);
      const dispPrev = tokensToDisplayString(valToChar(before), sysId);
      if (droppedDown && delta > 0) {
        this.onNarrative(
          `¡Acarreo por gravedad! Al cruzar de ${dispPrev} a ${tokensToDisplayString("0", sysId)}, cayó 1 canica al piso ×${spec.radix}.`
        );
      } else if (droppedDown && delta < 0) {
        this.onNarrative(
          `¡Préstamo por gravedad! Como estaba vacío, giró a ${dispCur} y pidió 1 canica al piso ×${spec.radix}.`
        );
      } else {
        this.onNarrative(`La rueda giró a ${dispCur} (vale ${this.digit}).`);
      }
    } finally {
      this._animating = false;
    }
  }

  _animateSlowBall(droppedDown, isNeg) {
    return new Promise((resolve) => {
      const ball = svgEl("circle", {
        cx: 180,
        cy: 18,
        r: 9,
        fill: isNeg ? "#38bdf8" : "url(#zoomMarbleGrad)",
      });
      this.ballLayer.appendChild(ball);
      const path = droppedDown
        ? [
            [180, 18],
            [180, 75],
            [180, 224],
          ]
        : [
            [180, 18],
            [180, 78],
            [335, 118],
          ];
      const t0 = performance.now();
      const dur = 460;
      const tick = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        let x, y;
        if (t < 0.45) {
          const u = t / 0.45;
          x = path[0][0] + (path[1][0] - path[0][0]) * u;
          y = path[0][1] + (path[1][1] - path[0][1]) * u;
        } else {
          const u = (t - 0.45) / 0.55;
          x = path[1][0] + (path[2][0] - path[1][0]) * u;
          y = path[1][1] + (path[2][1] - path[1][1]) * u;
        }
        ball.setAttribute("cx", x.toFixed(1));
        ball.setAttribute("cy", y.toFixed(1));
        if (t < 1) requestAnimationFrame(tick);
        else {
          ball.remove();
          resolve();
        }
      };
      requestAnimationFrame(tick);
    });
  }

  render() {
    this.sceneLayer.innerHTML = "";
    const sysId = this.systemId;
    const pal = getSvgThemePalette(sysId);

    this.sceneLayer.appendChild(
      svgEl("line", { x1: 180, y1: 8, x2: 180, y2: 65, stroke: pal.guideStroke, "stroke-width": 5 })
    );
    this.sceneLayer.appendChild(
      svgEl("line", { x1: 232, y1: 112, x2: 350, y2: 126, stroke: pal.guideStroke, "stroke-width": 4 })
    );
    this.sceneLayer.appendChild(
      svgEl("line", { x1: 180, y1: 168, x2: 180, y2: 230, stroke: pal.gold, "stroke-opacity": "0.55", "stroke-width": 5, "stroke-dasharray": "5 4" })
    );

    const lblExit = svgEl("text", { x: 282, y: 108, fill: pal.inkMuted, "font-size": "11", "font-family": "'Manrope', sans-serif" });
    lblExit.textContent = "Sin acarreo →";
    this.sceneLayer.appendChild(lblExit);

    const lblDrop = svgEl("text", { x: 194, y: 208, fill: pal.gold, "font-size": "11.5", "font-weight": "700", "font-family": "'JetBrains Mono', monospace" });
    lblDrop.textContent = `Acarreos ↓: ${this.carryCount}`;
    this.sceneLayer.appendChild(lblDrop);

    const lblBorrow = svgEl("text", { x: 194, y: 224, fill: pal.sky, "font-size": "11", "font-weight": "700", "font-family": "'JetBrains Mono', monospace" });
    lblBorrow.textContent = `Préstamos ↓: ${this.borrowCount}`;
    this.sceneLayer.appendChild(lblBorrow);

    const bigNode = buildMechanicalNode(180, 118, 44, sysId, this.digit, "A", 0);
    bigNode.addEventListener("click", (ev) => {
      const delta = ev.shiftKey ? -this.clickPolarity : this.clickPolarity;
      this.stepWheel(delta);
    });
    bigNode.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowUp" || ev.key === "+" || ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        this.stepWheel(1);
      } else if (ev.key === "ArrowDown" || ev.key === "-") {
        ev.preventDefault();
        this.stepWheel(-1);
      }
    });
    this.sceneLayer.appendChild(bigNode);
  }
}
