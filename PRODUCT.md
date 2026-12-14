# Product · Bases y Gravedad (`learning-numerals`)

## Platform

Web estática (`100 %` cliente y funcional sin conexión).

## Stack

HTML5 + CSS3 + JavaScript ES Modules puros sin dependencias externas ni paso de compilación, fuentes `.woff2` autoalojadas, verificable sin navegador mediante `node tests/check.js` (`npm test`) y desplegado en GitHub Pages (`https://alrobles.github.io/learning-numerals/`).

## Users

- **Usuario principal:** Estudiante de primaria (desde 7 años) que ya conoce las cuatro operaciones aritméticas en Base 10 y explora sistemas numéricos posicionales y simbólicos en computadora con teclado físico y ratón.
- **Usuario secundario (acompañamiento):** Docente o padre/madre que guía el aprendizaje conectando la intuición física del **Ábaco de Gravedad** (`alrobles/learning-assembler`) con los algoritmos de cuaderno (`alrobles/learning-arithmetics`).

## Product Purpose

Enseñar desde la raíz física y posicional cómo funcionan **8 sistemas numéricos** —cuatro clásicos (**Decimal `10`**, **Binario `2`**, **Octal `8`**, **Hexadecimal `16`**) y cuatro puentes simbólicos y sensoriales (**Base 4 Geométrica `○ ∣ ═ △`**, **Trinario Balanceado `↓ • ↑`**, **Base 6 Hexal Alfabética `A–F`** donde `A=0 … F=5` prepara el empalme `+10` con Hexadecimal `A=10 … F=15`, y **Base 7 Arcoíris** con bloques de color `0` transparente + Rojo a Violeta y taller dedicado de Música `Do–Si` y Días de la Semana `ES/EN`)— ejecutando con fluidez **suma (`+`)**, **resta (`−` sumando `+1` al sustraendo)**, **multiplicación (`×`)** y **división en casita (`÷`)**.

## Core Pillars

1. **Ábaco de Gravedad y Balancín Trinario:** Generaliza el trinquete binario a ruedas modulares de `2, 4, 6, 7, 8, 10` y `16` caras donde el acarreo (`(B−1) → 0`) y el préstamo (`0 → (B−1)`) son canicas reales cayendo por gravedad (`↓`), más un balancín simétrico de 3 topes (`−1, 0, +1`) para el Trinario Balanceado.
2. **Cuaderno Posicional Dual:** Rejilla adaptable operable por teclado físico o en pantalla, con **resta escolar por compensación (sumando `+1` al sustraendo de la columna izquierda)**, espejo en **Sistema Decimal** progresivo paso a paso a la derecha, insignias vivas de acarreo en multiplicación, casita de división (`divisor ⟌ dividendo`) y **Apuesta de Acarreo**.
3. **Puentes Conceptuales y Laboratorios:** Prisma de 12 bits (`2 ↔ 4 ↔ 8 ↔ 16`), puente alfabético `+10` de Base 6 Hexal (`A=0…F=5`) hacia Hexadecimal (`A=10…F=15`), taller dedicado [`ciclos.html`](ciclos.html) de **Escala Natural `Do–Si` (xilófono Web Audio) y Días de la Semana (`ES / EN`)** en Base 7, **Detective de Ruedas**, **Balanza de Bachet (1·3·9·27)**, **Odómetro de Complementos (`complementos.html`)** y expedición de 12 misiones con diagnóstico pedagógico sin spoilers.

## Accessibility & Craft

- Contraste alto WCAG AA+, tipografía tabular monoespaciada en cada cifra, tema oscuro instrumental por defecto y tema claro esquemático conmutable, respeto a `prefers-reduced-motion` y síntesis de audio procedural (Web Audio API) con silencio inmediato.
