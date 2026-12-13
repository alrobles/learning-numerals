/**
 * gravity-abacus-svg.js
 * Vista interactiva SVG del Ábaco de Gravedad Multibase para los 7 sistemas:
 *  - Base 2: Trinquete biestable T (-26° / +26°).
 *  - Base 4 Geométrica (geo4): Rueda de 4 caras con glifos vectoriales ○ ∣ ═ △.
 *  - Trinario Balanceado (bal3): Balancín Simétrico de 3 Topes (↓ = -1, • = 0, ↑ = +1).
 *  - Base 6 Hexal (hex6): Rueda alfabética de 6 caras (A=0 … F=5).
 *  - Base 8, 10, 16: Rueda dentada de escape de B dientes con muesca dorada (B-1 -> 0).
 */

import { BASE_META, formatInBase, valToChar } from "./radix-core.js";
import { getSystemSpec, resolveSystemId, tokensToDisplayString } from "./numeral-systems.js";
import { GravityAbacusEngine } from "./arithmetic-steps.js";
import { BalancedSeesawEngine, formatBal3, tritValToToken } from "./balanced-ternary.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function reducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function systemAccentColor(sysId) {
  if (sysId === "2") return "#2dd4bf";
  if (sysId === "geo4") return "#a3e635";
  if (sysId === "bal3") return "#c084fc";
  if (sysId === "hex6") return "#f472b6";
  if (sysId === "8") return "#38bdf8";
  if (sysId === "16") return "#fb923c";
  return "#e5b339";
}

function appendGeo4CenterGlyph(parentG, digit, scale = 1) {
  const g = svgEl("g", { transform: `scale(${scale})` });
  const stroke = "#f2efe6";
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

/**
 * Construye un nodo mecánico:
 *  - En `bal3`: Balancín Simétrico de 3 Topes (-1 izquierda/abajo ↓, 0 equilibrio •, +1 derecha/arriba ↑).
 *  - En `2`: Trinquete biestable T.
 *  - En `geo4, 8, 10, 16`: Rueda dentada de escape.
 */
function buildMechanicalNode(cx, cy, radius, sysId, digit, regName, level) {
  const g = svgEl("g", {
    class: "abacus-wheel-node",
    transform: `translate(${cx}, ${cy})`,
    style: "cursor: pointer;",
    "data-reg": regName,
    "data-level": level,
  });

  const accent = systemAccentColor(sysId);

  // Placa trasera empotrada
  g.appendChild(
    svgEl("circle", {
      r: radius + 5,
      fill: "#090e14",
      stroke: "rgba(242,239,230,0.14)",
      "stroke-width": 1.2,
    })
  );

  if (sysId === "bal3") {
    // Balancín simétrico de 3 topes (-1, 0, +1)
    const tilt = digit === 1 ? -20 : digit === -1 ? 20 : 0;
    const beamCol = digit === 1 ? "#facc15" : digit === -1 ? "#38bdf8" : "#94a3b8";

    const beam = svgEl("g", { transform: `rotate(${tilt})` });
    beam.appendChild(
      svgEl("rect", {
        x: -radius - 1,
        y: -4,
        width: (radius + 1) * 2,
        height: 8,
        rx: 4,
        fill: beamCol,
        stroke: "#090d12",
        "stroke-width": 1.3,
      })
    );
    // Cazoleta izquierda (-1) y derecha (+1)
    if (digit === -1) {
      beam.appendChild(svgEl("circle", { cx: -radius + 5, cy: -8, r: 5.2, fill: "#38bdf8" }));
    } else if (digit === 1) {
      beam.appendChild(svgEl("circle", { cx: radius - 5, cy: -8, r: 5.2, fill: "#facc15" }));
    }
    g.appendChild(beam);

    // Fulcro central con flecha/punto indicador
    g.appendChild(
      svgEl("circle", {
        r: 10.5,
        fill: "#111a24",
        stroke: beamCol,
        "stroke-width": 1.7,
      })
    );
    const sym = digit === 1 ? "↑" : digit === -1 ? "↓" : "•";
    const txt = svgEl("text", {
      x: 0,
      y: 4.5,
      "text-anchor": "middle",
      fill: "#f2efe6",
      "font-family": "'JetBrains Mono', monospace",
      "font-size": "13.5",
      "font-weight": "700",
    });
    txt.textContent = sym;
    g.appendChild(txt);
    return g;
  }

  const base = getSystemSpec(sysId).radix;

  if (base === 2) {
    const angle = digit === 1 ? 26 : -26;
    const fillCol = digit === 1 ? "#fb923c" : "#2dd4bf";
    const rotor = svgEl("g", { transform: `rotate(${angle})` });
    rotor.appendChild(
      svgEl("path", {
        d: `M ${-radius + 2} -5 L ${radius - 2} -5 L ${radius - 5} 3 L 4 3 L 4 ${radius - 2} L -4 ${radius - 2} L -4 3 L ${-radius + 5} 3 Z`,
        fill: fillCol,
        stroke: "#090d12",
        "stroke-width": 1.4,
      })
    );
    g.appendChild(rotor);
    g.appendChild(svgEl("circle", { r: 9, fill: "#0e151f", stroke: fillCol, "stroke-width": 1.6 }));
  } else {
    const toothGroup = svgEl("g", { transform: `rotate(${(-digit / base) * 360})` });
    for (let t = 0; t < base; t++) {
      const aDeg = (t / base) * 360 - 90;
      const aRad = (aDeg * Math.PI) / 180;
      const tx = Math.cos(aRad) * (radius + 1);
      const ty = Math.sin(aRad) * (radius + 1);
      const isCarryDetent = t === base - 1;
      toothGroup.appendChild(
        svgEl("circle", {
          cx: tx.toFixed(1),
          cy: ty.toFixed(1),
          r: base === 16 ? 2.6 : 3.4,
          fill: isCarryDetent ? "#facc15" : digit > 0 ? accent : "#425468",
        })
      );
    }
    g.appendChild(toothGroup);

    g.appendChild(
      svgEl("circle", {
        r: radius - 3,
        fill: "#111a24",
        stroke: digit > 0 ? accent : "rgba(242,239,230,0.25)",
        "stroke-width": digit === base - 1 ? 2.4 : 1.5,
      })
    );

    g.appendChild(
      svgEl("polygon", {
        points: `0,${-radius - 5} -4,${-radius - 11} 4,${-radius - 11}`,
        fill: digit === base - 1 ? "#facc15" : accent,
      })
    );
  }

  if (sysId === "geo4") {
    appendGeo4CenterGlyph(g, digit, radius > 30 ? 1.55 : 0.95);
  } else {
    const ch = tokensToDisplayString(valToChar(digit), sysId);
    const txt = svgEl("text", {
      x: 0,
      y: base === 2 ? 4 : 5,
      "text-anchor": "middle",
      fill: "#f2efe6",
      "font-family": "'JetBrains Mono', monospace",
      "font-size": base === 2 ? "12" : "15",
      "font-weight": "700",
    });
    txt.textContent = ch;
    g.appendChild(txt);
  }

  if (digit === base - 1 && regName === "A") {
    g.appendChild(
      svgEl("circle", {
        cx: radius + 3,
        cy: -radius + 3,
        r: 4,
        fill: "#facc15",
      })
    );
  }

  return g;
}

export class GravityAbacusView {
  constructor(container, options = {}) {
    this.container = container;
    this.wheelCount = options.wheelCount || 6;
    this.systemId = resolveSystemId(options.base || "10");
    this.base = this.systemId === "bal3" ? "bal3" : getSystemSpec(this.systemId).radix;
    this.engine = this._createEngine(this.systemId, this.wheelCount);
    this.inputOverflow = false;
    this.onChange = options.onChange || (() => {});
    this.onSound = options.onSound || (() => {});
    this.speedFactor = 1;
    this._animating = false;

    this._initSvg();
    this.render();
  }

  _createEngine(sysId, count) {
    if (sysId === "bal3") return new BalancedSeesawEngine(count);
    const numBase = getSystemSpec(sysId).radix;
    return new GravityAbacusEngine(numBase, count);
  }

  _initSvg() {
    this.container.innerHTML = "";
    const height = 175 + this.wheelCount * 76 + 68;
    this.svgHeight = height;
    this.svg = svgEl("svg", {
      viewBox: `0 0 640 ${height}`,
      role: "img",
      "aria-label": "Ábaco de Gravedad y Balancín Multibase con columnas Q, M y A",
    });

    const defs = svgEl("defs");
    const gradGold = svgEl("radialGradient", { id: "marbleGoldGrad", cx: "35%", cy: "32%", r: "68%" });
    gradGold.appendChild(svgEl("stop", { offset: "0%", "stop-color": "#ffffff" }));
    gradGold.appendChild(svgEl("stop", { offset: "32%", "stop-color": "#fde68a" }));
    gradGold.appendChild(svgEl("stop", { offset: "72%", "stop-color": "#eab308" }));
    gradGold.appendChild(svgEl("stop", { offset: "100%", "stop-color": "#78350f" }));
    defs.appendChild(gradGold);

    const gradBorrow = svgEl("radialGradient", { id: "marbleBorrowGrad", cx: "35%", cy: "32%", r: "68%" });
    gradBorrow.appendChild(svgEl("stop", { offset: "0%", "stop-color": "#e0f2fe" }));
    gradBorrow.appendChild(svgEl("stop", { offset: "45%", "stop-color": "#38bdf8" }));
    gradBorrow.appendChild(svgEl("stop", { offset: "100%", "stop-color": "#0c4a6e" }));
    defs.appendChild(gradBorrow);

    this.svg.appendChild(defs);
    this.staticLayer = svgEl("g");
    this.wheelsLayer = svgEl("g");
    this.marblesLayer = svgEl("g");
    this.svg.appendChild(this.staticLayer);
    this.svg.appendChild(this.wheelsLayer);
    this.svg.appendChild(this.marblesLayer);

    this.container.appendChild(this.svg);
  }

  setBase(newSysOrBase) {
    const nextSys = resolveSystemId(newSysOrBase);
    let valA = this.engine.getRegisterBigInt("A");
    let valM = this.engine.getRegisterBigInt("M");
    let valQ = this.engine.getRegisterBigInt("Q");
    if (nextSys !== "bal3") {
      if (valA < 0n) valA = 0n;
      if (valM < 0n) valM = 0n;
      if (valQ < 0n) valQ = 0n;
    }

    // En Binario (8 pisos -> 255) y Trinario Balanceado (7 pisos -> ±1093) ampliamos capacidad
    const desiredWheels = nextSys === "2" ? 8 : nextSys === "bal3" ? 7 : 6;
    const resized = desiredWheels !== this.wheelCount;
    this.wheelCount = desiredWheels;
    this.systemId = nextSys;
    this.base = nextSys === "bal3" ? "bal3" : getSystemSpec(nextSys).radix;
    this.engine = this._createEngine(nextSys, this.wheelCount);
    if (resized) this._initSvg();
    this.setValues({ A: valA, M: valM, Q: valQ });
  }

  setValues({ A = 0n, M = 0n, Q = 0n } = {}) {
    this.engine.CF = 0;
    this.engine.DE = 0;
    this.engine.shiftK = 0;
    const ovA = this.engine.setRegisterFromBigInt("A", A);
    const ovM = this.engine.setRegisterFromBigInt("M", M);
    const ovQ = this.engine.setRegisterFromBigInt("Q", Q);
    this.inputOverflow = Boolean(ovA || ovM || ovQ);
    if (this.inputOverflow) this.engine.CF = 1;
    this.render();
    return this.inputOverflow;
  }

  levelY(level) {
    return 162 + level * 76;
  }

  colX(regName) {
    if (regName === "Q") return 132;
    if (regName === "M") return 312;
    return 496;
  }

  _formatReadout(valBig) {
    const sysId = this.systemId;
    const spec = getSystemSpec(sysId);
    if (sysId === "bal3") {
      const disp = tokensToDisplayString(formatBal3(valBig), "bal3");
      return `${disp}${spec.sub} (${valBig.toString(10)}₁₀)`;
    }
    const bNum = getSystemSpec(sysId).radix;
    const raw = formatInBase(valBig < 0n ? 0n : valBig, bNum);
    const disp = tokensToDisplayString(raw, sysId);
    return `${disp}${spec.sub} (${valBig.toString(10)}₁₀)`;
  }

  render() {
    this.staticLayer.innerHTML = "";
    this.wheelsLayer.innerHTML = "";

    const sysId = this.systemId;
    const spec = getSystemSpec(sysId);
    const accent = systemAccentColor(sysId);
    const radixBig = BigInt(spec.radix);

    // Cabecera del chasis mecánico y tolva de canicas
    this.staticLayer.appendChild(
      svgEl("rect", {
        x: 16,
        y: 14,
        width: 608,
        height: 58,
        rx: 12,
        fill: "#101823",
        stroke: this.inputOverflow ? "#f43f5e" : "rgba(242,239,230,0.14)",
      })
    );

    const title = svgEl("text", {
      x: 34,
      y: 39,
      fill: "#f2efe6",
      "font-family": "'Manrope', sans-serif",
      "font-size": "13.2",
      "font-weight": "700",
    });
    title.textContent =
      sysId === "bal3"
        ? "BALANCÍN DE GRAVEDAD · TRINARIO BALANCEADO (↓ • ↑)"
        : `ÁBACO DE GRAVEDAD · ${spec.name.toUpperCase()}`;
    this.staticLayer.appendChild(title);

    const sub = svgEl("text", {
      x: 34,
      y: 58,
      fill: this.inputOverflow ? "#fb7185" : "#8b9cb0",
      "font-family": "'Manrope', sans-serif",
      "font-size": "11.2",
    });
    sub.textContent = this.inputOverflow
      ? `Aviso: el número excede los ${this.wheelCount} pisos visibles (CF encendido).`
      : sysId === "bal3"
      ? "Juntar ↑+↑ o ↓+↓ voltea el balancín y envía 1 al piso ×3 ↓"
      : `Piso ×1 arriba · Al llenar ${spec.radix} unidades cae 1 canica ↓`;
    this.staticLayer.appendChild(sub);

    // Tolva superior derecha (doradas +1; en bal3 alterna con contrapesos cian -1)
    for (let m = 0; m < 6; m++) {
      const useCyan = sysId === "bal3" && m % 2 === 1;
      this.staticLayer.appendChild(
        svgEl("circle", {
          cx: 506 + m * 18,
          cy: 36,
          r: 6.8,
          fill: useCyan ? "url(#marbleBorrowGrad)" : "url(#marbleGoldGrad)",
        })
      );
    }

    this.staticLayer.appendChild(
      svgEl("line", {
        x1: 90,
        y1: 88,
        x2: 560,
        y2: 88,
        stroke: accent,
        "stroke-width": 2,
        "stroke-opacity": "0.55",
      })
    );

    const cols = [
      { key: "Q", label: "Q · Contador / Cociente", x: this.colX("Q"), col: "#38bdf8" },
      { key: "M", label: "M · Memoria / Operando", x: this.colX("M"), col: "#c4d0dc" },
      { key: "A", label: "A · Acumulador", x: this.colX("A"), col: accent },
    ];

    for (const c of cols) {
      const valBig = this.engine.getRegisterBigInt(c.key);
      const head = svgEl("text", {
        x: c.x,
        y: 110,
        "text-anchor": "middle",
        fill: c.col,
        "font-family": "'Manrope', sans-serif",
        "font-size": "11.5",
        "font-weight": "700",
      });
      head.textContent = c.label;
      this.staticLayer.appendChild(head);

      const readout = svgEl("text", {
        x: c.x,
        y: 128,
        "text-anchor": "middle",
        fill: "#f2efe6",
        "font-family": "'JetBrains Mono', monospace",
        "font-size": "13",
        "font-weight": "700",
      });
      readout.textContent = this._formatReadout(valBig);
      this.staticLayer.appendChild(readout);

      this.staticLayer.appendChild(
        svgEl("line", {
          x1: c.x,
          y1: 140,
          x2: c.x,
          y2: this.levelY(this.wheelCount - 1) + 42,
          stroke: "rgba(242,239,230,0.14)",
          "stroke-width": 4,
          "stroke-dasharray": c.key === "M" ? "3 5" : "none",
        })
      );
    }

    const shiftK = this.engine.shiftK || 0;
    for (let i = 0; i < this.wheelCount; i++) {
      const y = this.levelY(i);
      const weightDec = (radixBig ** BigInt(i)).toString(10);

      const floorBadge = svgEl("text", {
        x: 20,
        y: y + 4,
        fill: "#8b9cb0",
        "font-family": "'JetBrains Mono', monospace",
        "font-size": "11.2",
        "font-weight": "700",
      });
      floorBadge.textContent = `×${weightDec}`;
      this.staticLayer.appendChild(floorBadge);

      const targetLevel = i + shiftK;
      if (targetLevel < this.wheelCount) {
        const yTarget = this.levelY(targetLevel);
        const activeM = this.engine.M[i] !== 0;
        this.staticLayer.appendChild(
          svgEl("path", {
            d: `M ${this.colX("M") + 28} ${y} C 400 ${y}, 408 ${yTarget}, ${this.colX("A") - 30} ${yTarget}`,
            fill: "none",
            stroke: activeM ? accent : "rgba(242,239,230,0.1)",
            "stroke-width": activeM ? 2.1 : 1.1,
            "stroke-dasharray": shiftK > 0 ? "5 4" : "none",
          })
        );
      }

      this.staticLayer.appendChild(
        svgEl("line", {
          x1: this.colX("A") + 26,
          y1: y,
          x2: 598,
          y2: y + 10,
          stroke: "rgba(242,239,230,0.16)",
          "stroke-width": 2.2,
        })
      );

      if (i < this.wheelCount - 1) {
        const arrowTxt = svgEl("text", {
          x: this.colX("A") + 14,
          y: y + 42,
          fill: "rgba(250, 204, 21, 0.55)",
          "font-family": "'JetBrains Mono', monospace",
          "font-size": "11",
        });
        arrowTxt.textContent = "↓";
        this.staticLayer.appendChild(arrowTxt);
      }

      for (const regName of ["Q", "M", "A"]) {
        const node = buildMechanicalNode(
          this.colX(regName),
          y,
          22,
          sysId,
          this.engine[regName][i],
          regName,
          i
        );
        node.addEventListener("click", (ev) => {
          if (this._animating) return;
          if (ev.shiftKey) {
            const r = this.engine.dropSingleSubMarble(regName, i);
            const droppedNeg = r.events.some((e) => e.type === "borrow-drop");
            this.onSound(droppedNeg ? "carry-neg" : "step-sub", this.engine[regName][i], this.base);
          } else {
            const r = this.engine.dropSingleAddMarble(regName, i);
            const carried = r.events.some((e) => e.type === "carry-drop");
            this.onSound(carried ? "carry" : "step-add", this.engine[regName][i], this.base);
          }
          this.inputOverflow = false;
          this.render();
          this.onChange(this.engine);
        });
        this.wheelsLayer.appendChild(node);
      }
    }

    const sensorY = this.levelY(this.wheelCount - 1) + 46;
    const zfActive = this.engine.ZF === 1;
    this.staticLayer.appendChild(
      svgEl("rect", {
        x: this.colX("Q") - 62,
        y: sensorY,
        width: 124,
        height: 28,
        rx: 7,
        fill: zfActive ? "rgba(56, 189, 248, 0.18)" : "#0d141d",
        stroke: zfActive ? "#38bdf8" : "rgba(242,239,230,0.16)",
      })
    );
    const zfLabel = svgEl("text", {
      x: this.colX("Q"),
      y: sensorY + 18,
      "text-anchor": "middle",
      fill: zfActive ? "#38bdf8" : "#8b9cb0",
      "font-family": "'JetBrains Mono', monospace",
      "font-size": "11",
      "font-weight": "700",
    });
    zfLabel.textContent = `NOR (Q=0) ZF=${this.engine.ZF}`;
    this.staticLayer.appendChild(zfLabel);

    const cfActive = this.engine.CF !== 0 || this.engine.DE === 1;
    this.staticLayer.appendChild(
      svgEl("rect", {
        x: this.colX("A") - 74,
        y: sensorY,
        width: 148,
        height: 28,
        rx: 7,
        fill: cfActive ? "rgba(244, 63, 94, 0.22)" : "#0d141d",
        stroke: cfActive ? "#f43f5e" : "rgba(242,239,230,0.16)",
      })
    );
    const cfLabel = svgEl("text", {
      x: this.colX("A"),
      y: sensorY + 18,
      "text-anchor": "middle",
      fill: cfActive ? "#f43f5e" : "#8b9cb0",
      "font-family": "'JetBrains Mono', monospace",
      "font-size": "11",
      "font-weight": "700",
    });
    cfLabel.textContent = this.engine.DE
      ? "ALARMA #DE (÷ 0)"
      : `SENSOR CF = ${this.engine.CF}`;
    this.staticLayer.appendChild(cfLabel);
  }

  async animateEvents(events) {
    if (!events || !events.length || reducedMotion()) {
      this.render();
      return;
    }
    this._animating = true;
    const capped = events.slice(0, 28);

    for (const ev of capped) {
      if (ev.type === "absorb" || ev.type === "absorb-sub") {
        const cx = this.colX(ev.reg || "A");
        const cy = this.levelY(ev.level);
        const isNeg = ev.type === "absorb-sub";
        this.onSound(isNeg ? "step-sub" : "step-add", ev.to, this.base);
        await this._rollSegment(cx, cy - 28, cx + 56, cy + 8, isNeg, 140 / this.speedFactor);
      } else if (ev.type === "carry-drop" || ev.type === "borrow-drop") {
        const cx = this.colX(ev.reg || "A");
        const y1 = this.levelY(ev.level);
        const y2 =
          ev.nextLevel < this.wheelCount
            ? this.levelY(ev.nextLevel)
            : this.levelY(this.wheelCount - 1) + 48;
        const isNeg = ev.type === "borrow-drop";
        this.onSound(isNeg ? "carry-neg" : "carry", 0, this.base);
        await this._rollSegment(cx, y1, cx, y2, isNeg, 210 / this.speedFactor);
      }
    }

    this.marblesLayer.innerHTML = "";
    this._animating = false;
    this.render();
  }

  _rollSegment(x1, y1, x2, y2, isNegMarble, durationMs) {
    return new Promise((resolve) => {
      const ball = svgEl("circle", {
        cx: x1,
        cy: y1,
        r: 7.5,
        fill: isNegMarble ? "url(#marbleBorrowGrad)" : "url(#marbleGoldGrad)",
      });
      this.marblesLayer.appendChild(ball);
      const t0 = performance.now();
      const dur = Math.max(45, durationMs);

      const frame = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        const ease = t * (2 - t);
        ball.setAttribute("cx", (x1 + (x2 - x1) * ease).toFixed(1));
        ball.setAttribute("cy", (y1 + (y2 - y1) * ease).toFixed(1));
        if (t < 1) requestAnimationFrame(frame);
        else {
          ball.remove();
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }
}

/**
 * Zoom interactivo en Cámara Lenta de 1 Rueda o 1 Balancín de 3 Topes (`bal3`).
 */
export class SingleWheelZoomView {
  constructor(container, options = {}) {
    this.container = container;
    this.systemId = resolveSystemId(options.base || "10");
    this.digit = this.systemId === "bal3" ? 1 : (getSystemSpec(this.systemId).radix - 1);
    this.carryCount = 0;
    this.onSound = options.onSound || (() => {});
    this.onNarrative = options.onNarrative || (() => {});
    this._init();
    this.render();
  }

  _init() {
    this.container.innerHTML = "";
    this.svg = svgEl("svg", {
      viewBox: "0 0 380 240",
      role: "img",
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

  setBase(sysOrBase) {
    this.systemId = resolveSystemId(sysOrBase);
    const spec = getSystemSpec(this.systemId);
    this.digit = this.systemId === "bal3" ? 1 : spec.radix - 1;
    this.carryCount = 0;
    this.render();
  }

  async stepWheel(delta = 1) {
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
        this.carryCount -= 1;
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

    this.sceneLayer.appendChild(
      svgEl("line", { x1: 180, y1: 8, x2: 180, y2: 65, stroke: "rgba(242,239,230,0.25)", "stroke-width": 5 })
    );
    this.sceneLayer.appendChild(
      svgEl("line", { x1: 232, y1: 112, x2: 350, y2: 126, stroke: "rgba(242,239,230,0.22)", "stroke-width": 4 })
    );
    this.sceneLayer.appendChild(
      svgEl("line", { x1: 180, y1: 168, x2: 180, y2: 230, stroke: "rgba(250,204,21,0.45)", "stroke-width": 5, "stroke-dasharray": "5 4" })
    );

    const lblExit = svgEl("text", { x: 282, y: 108, fill: "#8b9cb0", "font-size": "11", "font-family": "'Manrope', sans-serif" });
    lblExit.textContent = "Sin acarreo →";
    this.sceneLayer.appendChild(lblExit);

    const lblDrop = svgEl("text", { x: 194, y: 216, fill: "#facc15", "font-size": "11.5", "font-weight": "700", "font-family": "'JetBrains Mono', monospace" });
    lblDrop.textContent = `↓ Piso ×${getSystemSpec(sysId).radix}: ${this.carryCount}`;
    this.sceneLayer.appendChild(lblDrop);

    const bigNode = buildMechanicalNode(180, 118, 44, sysId, this.digit, "A", 0);
    bigNode.addEventListener("click", () => this.stepWheel(1));
    this.sceneLayer.appendChild(bigNode);
  }
}
