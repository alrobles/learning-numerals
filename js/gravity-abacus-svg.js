/**
 * gravity-abacus-svg.js
 * Vista interactiva SVG del Ábaco de Gravedad Multibase para los 7 sistemas,
 * con tema claro/oscuro, accesibilidad por teclado, modo táctil [+1 | −1]
 * y modo incógnito (`mysteryMode`) para Detective de Ruedas.
 */

import { formatInBase } from "./radix-core.js";
import { getSystemSpec, resolveSystemId, tokensToDisplayString } from "./numeral-systems.js";
import { GravityAbacusEngine } from "./abacus-engine.js";
import { BalancedSeesawEngine, formatBal3 } from "./bal3-abacus.js";
import {
  SingleWheelZoomView,
  buildMechanicalNode,
  getSvgThemePalette,
  reducedMotion,
  svgEl,
} from "./abacus-zoom-svg.js";

export { SingleWheelZoomView };

export class GravityAbacusView {
  constructor(container, options = {}) {
    this.container = container;
    this.wheelCount = options.wheelCount || 6;
    this.fixedWheelCount = Boolean(options.fixedWheelCount);
    this.systemId = resolveSystemId(options.base || "10");
    this.base = this.systemId === "bal3" ? "bal3" : getSystemSpec(this.systemId).radix;
    this.engine = this._createEngine(this.systemId, this.wheelCount);
    this.inputOverflow = false;
    this.mysteryMode = false;
    this.clickPolarity = 1;
    this.onChange = options.onChange || (() => {});
    this.onSound = options.onSound || (() => {});
    this.speedFactor = 1;
    this._animating = false;

    this._themeListener = () => this.render();
    if (typeof window !== "undefined") {
      window.addEventListener("numerals:theme", this._themeListener);
    }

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
      role: "group",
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

  setMysteryMode(enabled) {
    this.mysteryMode = Boolean(enabled);
    this.render();
  }

  setClickPolarity(pol) {
    this.clickPolarity = pol < 0 ? -1 : 1;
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

    const desiredWheels = this.fixedWheelCount
      ? this.wheelCount
      : nextSys === "2"
      ? 8
      : nextSys === "bal3"
      ? 7
      : 6;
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
    if (this.mysteryMode) {
      if (sysId === "bal3") return `${tokensToDisplayString(formatBal3(valBig), "bal3")} (?)`;
      const bNum = spec.radix;
      const disp = tokensToDisplayString(formatInBase(valBig < 0n ? 0n : valBig, bNum), sysId);
      return `${disp} (?)`;
    }
    if (sysId === "bal3") {
      const disp = tokensToDisplayString(formatBal3(valBig), "bal3");
      return `${disp}${spec.sub} (${valBig.toString(10)}₁₀)`;
    }
    const bNum = spec.radix;
    const raw = formatInBase(valBig < 0n ? 0n : valBig, bNum);
    const disp = tokensToDisplayString(raw, sysId);
    return `${disp}${spec.sub} (${valBig.toString(10)}₁₀)`;
  }

  _stepWheelByInteraction(regName, level, delta) {
    if (this._animating) return;
    if (delta < 0) {
      const r = this.engine.dropSingleSubMarble(regName, level);
      const droppedNeg = r.events.some((e) => e.type === "borrow-drop");
      this.onSound(droppedNeg ? "carry-neg" : "step-sub", this.engine[regName][level], this.base);
    } else {
      const r = this.engine.dropSingleAddMarble(regName, level);
      const carried = r.events.some((e) => e.type === "carry-drop");
      this.onSound(carried ? "carry" : "step-add", this.engine[regName][level], this.base);
    }
    this.inputOverflow = false;
    this.render();
    this.onChange(this.engine);
  }

  render() {
    this.staticLayer.innerHTML = "";
    this.wheelsLayer.innerHTML = "";

    const sysId = this.systemId;
    const spec = getSystemSpec(sysId);
    const pal = getSvgThemePalette(sysId);
    const accent = pal.accent;
    const radixBig = BigInt(spec.radix);

    this.staticLayer.appendChild(
      svgEl("rect", {
        x: 16,
        y: 14,
        width: 608,
        height: 58,
        rx: 12,
        fill: pal.chassisFill,
        stroke: this.inputOverflow ? pal.crimson : pal.hairline,
      })
    );

    const title = svgEl("text", {
      x: 34,
      y: 39,
      fill: pal.inkPrimary,
      "font-family": "'Manrope', sans-serif",
      "font-size": "13.2",
      "font-weight": "700",
    });
    title.textContent = this.mysteryMode
      ? "DETECTIVE DE RUEDAS · BASE OCULTA (?)"
      : sysId === "bal3"
      ? "BALANCÍN DE GRAVEDAD · TRINARIO BALANCEADO (↓ • ↑)"
      : `ÁBACO DE GRAVEDAD · ${spec.name.toUpperCase()}`;
    this.staticLayer.appendChild(title);

    const sub = svgEl("text", {
      x: 34,
      y: 58,
      fill: this.inputOverflow ? pal.crimson : pal.inkMuted,
      "font-family": "'Manrope', sans-serif",
      "font-size": "11.2",
    });
    sub.textContent = this.mysteryMode
      ? "Suelta +1 canica en la rueda de arriba y observa en qué momento cae al piso 2"
      : this.inputOverflow
      ? `Aviso: el número excede los ${this.wheelCount} pisos visibles (CF encendido).`
      : sysId === "bal3"
      ? "Juntar ↑+↑ o ↓+↓ voltea el balancín y envía 1 al piso ×3 ↓"
      : `Piso ×1 arriba · Al llenar ${spec.radix} unidades cae 1 canica ↓`;
    this.staticLayer.appendChild(sub);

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
      { key: "Q", label: "Q · Contador / Cociente", x: this.colX("Q"), col: pal.sky },
      { key: "M", label: "M · Memoria / Operando", x: this.colX("M"), col: pal.inkSilver },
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
        fill: pal.inkPrimary,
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
          stroke: pal.railStroke,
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
        fill: pal.inkMuted,
        "font-family": "'JetBrains Mono', monospace",
        "font-size": "11.2",
        "font-weight": "700",
      });
      floorBadge.textContent = this.mysteryMode ? `Piso ${i + 1}` : `×${weightDec}`;
      this.staticLayer.appendChild(floorBadge);

      const targetLevel = i + shiftK;
      if (targetLevel < this.wheelCount) {
        const yTarget = this.levelY(targetLevel);
        const activeM = this.engine.M[i] !== 0;
        this.staticLayer.appendChild(
          svgEl("path", {
            d: `M ${this.colX("M") + 28} ${y} C 400 ${y}, 408 ${yTarget}, ${this.colX("A") - 30} ${yTarget}`,
            fill: "none",
            stroke: activeM ? accent : pal.hairline,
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
          stroke: pal.railStroke,
          "stroke-width": 2.2,
        })
      );

      if (i < this.wheelCount - 1) {
        const arrowTxt = svgEl("text", {
          x: this.colX("A") + 14,
          y: y + 42,
          fill: pal.gold,
          "fill-opacity": "0.7",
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
          i,
          { mysteryMode: this.mysteryMode }
        );
        node.addEventListener("click", (ev) => {
          const delta = ev.shiftKey ? -this.clickPolarity : this.clickPolarity;
          this._stepWheelByInteraction(regName, i, delta);
        });
        node.addEventListener("keydown", (ev) => {
          if (ev.key === "ArrowUp" || ev.key === "+" || ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            this._stepWheelByInteraction(regName, i, 1);
          } else if (ev.key === "ArrowDown" || ev.key === "-") {
            ev.preventDefault();
            this._stepWheelByInteraction(regName, i, -1);
          }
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
        fill: zfActive ? (pal.isLight ? "rgba(2, 132, 199, 0.14)" : "rgba(56, 189, 248, 0.18)") : pal.sensorFill,
        stroke: zfActive ? pal.sky : pal.hairline,
      })
    );
    const zfLabel = svgEl("text", {
      x: this.colX("Q"),
      y: sensorY + 18,
      "text-anchor": "middle",
      fill: zfActive ? pal.sky : pal.inkMuted,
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
        fill: cfActive ? (pal.isLight ? "rgba(225, 29, 72, 0.14)" : "rgba(244, 63, 94, 0.22)") : pal.sensorFill,
        stroke: cfActive ? pal.crimson : pal.hairline,
      })
    );
    const cfLabel = svgEl("text", {
      x: this.colX("A"),
      y: sensorY + 18,
      "text-anchor": "middle",
      fill: cfActive ? pal.crimson : pal.inkMuted,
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
