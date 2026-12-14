---
name: "Taller Horológico de Silicio · learning-numerals"
description: "Sistema de diseño instrumental oscuro y claro esquemático que fusiona el Ábaco de Gravedad (learning-assembler) con el Cronógrafo Aritmético (learning-arithmetics) para enseñar sistemas numéricos (2, 8, 10, 16) y aritmética posicional."
colors:
  void-slate: "#090d12"
  surface-slate: "#0e141c"
  surface-chamber: "#141d27"
  surface-chamber-hi: "#1a2633"
  surface-recess: "#0a0f15"
  ink-ivory: "#f2efe6"
  ink-silver: "#c4d0dc"
  ink-muted: "#8b9cb0"
  base-bin: "#2dd4bf"
  base-geo4: "#a3e635"
  base-bal3: "#c084fc"
  base-hex6: "#f472b6"
  base-hep7: "#22c55e"
  base-oct: "#38bdf8"
  base-dec: "#e5b339"
  base-hex: "#fb923c"
  marble-gold: "#facc15"
  emerald-verified: "#34d399"
  crimson-alert: "#f43f5e"
typography:
  display:
    fontFamily: "'STIX Two Text', Georgia, serif"
    fontSize: "3.5rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "'STIX Two Text', Georgia, serif"
    fontSize: "2.15rem"
    fontWeight: 700
    lineHeight: 1.14
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'STIX Two Text', Georgia, serif"
    fontSize: "1.35rem"
    fontWeight: 700
    lineHeight: 1.22
    letterSpacing: "-0.012em"
  body:
    fontFamily: "'Manrope', system-ui, sans-serif"
    fontSize: "1.02rem"
    fontWeight: 400
    lineHeight: 1.58
    letterSpacing: "0em"
  numeral:
    fontFamily: "'JetBrains Mono', ui-monospace, monospace"
    fontSize: "2.1rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "18px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "12px"
  md: "18px"
  lg: "28px"
  xl: "44px"
---

## Overview

**Taller Horológico de Silicio** une la física mecánica del Ábaco de Gravedad (`learning-assembler`) y la rejilla tipográfica de precisión de `learning-arithmetics`. Pensado para un estudiante de 7 años frente a una computadora en interior, utiliza un plano oscuro de pizarra profunda que elimina deslumbramientos y hace brillar con nitidez cada rueda dentada, cada canica dorada de acarreo y cada cifra activa del cuaderno, incluyendo además un modo claro esquemático conmutable.

## Semántica de Color por Base

El color nunca es adorno: identifica al instante qué sistema numérico gobierna las ruedas y el teclado:
- **Binario (`B = 2`, `₂`):** `base-bin` (`#2dd4bf`), trinquete biestable `T` (`0/1`).
- **Base 4 Geométrica (`B = 4`, `₄`):** `base-geo4` (`#a3e635`), rueda de 4 caras con glifos vectoriales `○, ∣, ═, △`.
- **Trinario Balanceado (`B = 3±`, `₃±`):** `base-bal3` (`#c084fc`), balancín simétrico de 3 topes (`↓ = −1, • = 0, ↑ = +1`).
- **Base 6 Hexal Alfabética (`B = 6`, `₆`):** `base-hex6` (`#f472b6`), rueda de 6 letras (`A = 0, B = 1, C = 2, D = 3, E = 4, F = 5`) que entrena la aritmética con letras antes de recorrerlas `+10` lugares en Hexadecimal (`A = 10 … F = 15`).
- **Base 7 Arcoíris (`B = 7`, `₇`):** `base-hep7` (`#22c55e`), bloques cromáticos puros (`0` cristal transparente + `1` Rojo … `6` Violeta), con taller hermano en `ciclos.html` para Escala Musical (`Do–Si`) y Semana Bilingüe (`ES / EN`).
- **Octal (`B = 8`, `₈`):** `base-oct` (`#38bdf8`), rueda estrella de 8 puntas (`0–7`).
- **Decimal (`B = 10`, `₁₀`):** `base-dec` (`#e5b339`), engrane de 10 dientes (`0–9`, «Tierra Firme»).
- **Hexadecimal (`B = 16`, `₁₆`):** `base-hex` (`#fb923c`), tambor de 16 caras (`0–9, A–F`).
- **Invariantes físicos:** `marble-gold` (`#facc15`) para canicas de acarreo en caída vertical (`↓`), `crimson-alert` (`#f43f5e`) para préstamos, restos finales en círculo y división entre cero, y `emerald-verified` (`#34d399`) para pasos e igualdades comprobadas.

## Reglas de Oficio

- Fuentes autoalojadas en `fonts/*.woff2` (`STIX Two Text`, `Manrope`, `JetBrains Mono` con `tabular-nums`).
- Celdas amplias de `58px` en la rejilla aritmética para lectura y pulsación limpia.
- Prohibidos antetítulos/eyebrows sobre encabezados, texto en degradado, bordes laterales gruesos mayores a `1px`, tarjetas anidadas, halos de neón sin desplazamiento e iconos hechos con emojis.
