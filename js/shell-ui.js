/**
 * shell-ui.js
 * Barra superior fija compartida por las 6 vistas del laboratorio:
 * navegación plana, racha en vivo, filtro opcional 7 Sistemas / Núcleo (5),
 * conmutador de tema oscuro/claro, audio y helpers DOM seguros (textContent).
 */

import { sound } from "./sound.js";
import { loadProgress } from "./progress.js";
import {
  renderBal3StripHTML,
  renderGeo4StripHTML,
  renderHep7StripHTML,
  renderHex6StripHTML,
  resolveSystemId,
} from "./numeral-systems.js";

const THEME_KEY = "learning_numerals_theme";
const STAGE_KEY = "learning_numerals_stage";

export const CORE_SYSTEM_IDS = ["10", "2", "geo4", "8", "16"];
export const ALL_SYSTEM_IDS = ["10", "2", "geo4", "bal3", "hex6", "hep7", "8", "16"];

let memoryTheme = null;
let memoryStage = "all";

function safeStorageGet(key) {
  if (typeof localStorage === "undefined") return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key, val) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(key, val);
  } catch {
    // Fallback silencioso en memoria cuando el navegador bloquea storage
  }
}

export function getStageMode() {
  const saved = safeStorageGet(STAGE_KEY);
  if (saved === "core" || saved === "all") return saved;
  return memoryStage;
}

export function setStageMode(mode) {
  const next = mode === "core" ? "core" : "all";
  memoryStage = next;
  safeStorageSet(STAGE_KEY, next);
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-stage", next);
    applyStageFilterToDOM(next);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("numerals:stage", { detail: next }));
  }
  return next;
}

export function isSystemVisibleInStage(sysOrBase, mode = getStageMode()) {
  if (mode !== "core") return true;
  try {
    return CORE_SYSTEM_IDS.includes(resolveSystemId(sysOrBase));
  } catch {
    return true;
  }
}

export function applyStageFilterToDOM(mode = getStageMode()) {
  if (typeof document === "undefined") return;
  document.querySelectorAll(".base-pill[data-b]").forEach((pill) => {
    const sys = pill.dataset.b;
    if (!sys) return;
    pill.hidden = !isSystemVisibleInStage(sys, mode);
  });
  document.querySelectorAll("[data-sys-card]").forEach((card) => {
    const sys = card.dataset.sysCard;
    if (!sys) return;
    card.hidden = !isSystemVisibleInStage(sys, mode);
  });
}

/**
 * Escribe título y texto en un .story-box usando textContent (previene inyección HTML).
 */
export function setStoryBox(containerEl, title, text, variant = "normal") {
  if (!containerEl) return;
  containerEl.className = `story-box${
    variant === "alert" ? " alert" : variant === "verified" ? " verified" : ""
  }`;
  containerEl.setAttribute("role", variant === "alert" ? "alert" : "status");
  containerEl.textContent = "";

  const titleEl = document.createElement("div");
  titleEl.className = "story-title";
  titleEl.textContent = String(title ?? "");

  const textEl = document.createElement("p");
  textEl.className = "story-text";
  textEl.textContent = String(text ?? "");

  containerEl.appendChild(titleEl);
  containerEl.appendChild(textEl);
}

export function initTheme() {
  if (typeof document === "undefined") return;
  const saved = safeStorageGet(THEME_KEY) || memoryTheme;
  if (saved === "light" || saved === "dark") {
    memoryTheme = saved;
    document.documentElement.setAttribute("data-theme", saved);
  }
}

export function mountTopbar(activePage = "index.html") {
  initTheme();
  const initialStage = getStageMode();
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-stage", initialStage);
  }

  const host = document.getElementById("topbarHost");
  if (!host) return;

  const pages = [
    { href: "index.html", label: "Inicio · 8 Sistemas" },
    { href: "abaco.html", label: "Ábaco y Balancín" },
    { href: "prisma.html", label: "Prisma y Puentes" },
    { href: "aritmetica.html", label: "Cuaderno + − × ÷" },
    { href: "ciclos.html", label: "Música y Semana (7)" },
    { href: "complementos.html", label: "Complementos · ALU" },
    { href: "retos.html", label: "Expedición" },
  ];

  const st = loadProgress();

  host.innerHTML = `
    <header class="topbar">
      <a class="brand" href="index.html">
        <span class="brand-mark" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="8"></circle>
            <path d="M12 4v4M12 16v4M4 12h4M16 12h4"></path>
            <circle cx="12" cy="12" r="2.2"></circle>
          </svg>
        </span>
        <span>Bases y Gravedad</span>
      </a>

      <nav class="nav-links" aria-label="Talleres principales">
        ${pages
          .map(
            (p) =>
              `<a class="nav-link" href="${p.href}" ${
                p.href === activePage ? 'aria-current="page"' : ""
              }>${p.label}</a>`
          )
          .join("")}
      </nav>

      <div class="topbar-tools">
        <div class="streak-pill" title="Racha actual y ejercicios resueltos">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
          </svg>
          <span id="topStreakText">Racha ${st.streak} · ${st.totalSolved} ok</span>
        </div>

        <button type="button" class="icon-btn" id="btnToggleStage" aria-pressed="${initialStage === "core"}" title="Alternar entre los 8 sistemas o filtrar al Núcleo (10, 2, 4, 8, 16)">
          <span id="stageLabelText">${initialStage === "core" ? "Núcleo (5)" : "8 Sistemas"}</span>
        </button>

        <button type="button" class="icon-btn" id="btnToggleSound" aria-label="Activar o silenciar sonido">
          <span id="soundIconWrap"></span>
        </button>

        <button type="button" class="icon-btn" id="btnToggleTheme" aria-label="Cambiar entre tema oscuro y claro esquemático">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4"></circle>
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>
          </svg>
          <span id="themeLabelText">Tema</span>
        </button>
      </div>
    </header>
  `;

  const renderSoundIcon = () => {
    const wrap = document.getElementById("soundIconWrap");
    if (!wrap) return;
    wrap.innerHTML = sound.muted
      ? `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`
      : `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;
  };
  renderSoundIcon();

  document.getElementById("btnToggleSound")?.addEventListener("click", () => {
    sound.toggleMute();
    renderSoundIcon();
  });

  document.getElementById("btnToggleStage")?.addEventListener("click", (ev) => {
    const next = getStageMode() === "core" ? "all" : "core";
    setStageMode(next);
    const btn = ev.currentTarget;
    btn.setAttribute("aria-pressed", String(next === "core"));
    const lbl = document.getElementById("stageLabelText");
    if (lbl) lbl.textContent = next === "core" ? "Núcleo (5)" : "8 Sistemas";
    btn.blur();
  });

  document.getElementById("btnToggleTheme")?.addEventListener("click", (ev) => {
    const cur = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
    const next = cur === "light" ? "dark" : "light";
    memoryTheme = next;
    document.documentElement.setAttribute("data-theme", next);
    safeStorageSet(THEME_KEY, next);
    window.dispatchEvent(new CustomEvent("numerals:theme", { detail: next }));
    ev.currentTarget.blur();
  });

  window.addEventListener("numerals:progress", (ev) => {
    const el = document.getElementById("topStreakText");
    if (el && ev.detail) {
      el.textContent = `Racha ${ev.detail.streak} · ${ev.detail.totalSolved} ok`;
    }
  });

  applyStageFilterToDOM(initialStage);
}

export function renderSystemStripHTML(sysId) {
  if (sysId === "16") return renderHexStripHTML();
  if (sysId === "hex6" || sysId === "6") return renderHex6StripHTML();
  if (sysId === "hep7" || sysId === "7") return renderHep7StripHTML();
  if (sysId === "geo4" || sysId === "4") return renderGeo4StripHTML();
  if (sysId === "bal3") return renderBal3StripHTML();
  return "";
}

export function mountSystemStrip(hostEl, sysId) {
  if (!hostEl) return;
  hostEl.innerHTML = renderSystemStripHTML(sysId);
}

export function renderHexStripHTML() {
  const pairs = [
    ["A", 10, 0],
    ["B", 11, 1],
    ["C", 12, 2],
    ["D", 13, 3],
    ["E", 14, 4],
    ["F", 15, 5],
  ];
  return `
    <div class="hex-strip" role="region" aria-label="Equivalencia de letras hexadecimales y empalme con Base 6 Hexal">
      <span style="font-size:0.86rem;font-weight:700;color:var(--ink-ivory);margin-right:4px;">Regleta Base 16 (Empalme Hexal +10):</span>
      ${pairs
        .map(
          ([ch, val, h6]) =>
            `<span class="hex-chip"><strong>${ch}</strong> = ${val} <small style="color:var(--ink-muted);">(10+${h6})</small></span>`
        )
        .join("")}
    </div>
  `;
}
