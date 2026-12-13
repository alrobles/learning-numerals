# learning-numerals · Bases y Gravedad

[![tests](https://github.com/alrobles/learning-numerals/actions/workflows/test.yml/badge.svg)](https://github.com/alrobles/learning-numerals/actions/workflows/test.yml)

Laboratorio web interactivo en español (HTML5 + CSS3 + JavaScript ES Modules puros, `0` dependencias externas, tipografías `.woff2` autoalojadas `100 %` offline) para comprender **7 sistemas numéricos** desde su mecánica física y dominar la **suma (`+`)**, **resta (`−`)**, **multiplicación (`×`)** y **división en casita (`÷`)**.

**Sitio interactivo en vivo:** [https://alrobles.github.io/learning-numerals/](https://alrobles.github.io/learning-numerals/)

---

## Los 7 sistemas numéricos

| Sistema | Base | Símbolos | Mecánica física y propósito pedagógico |
|---|---|---|---|
| **Decimal** (`10`) | `10` | `0–9` | Engrane de 10 dientes («Tierra Firme» y espejo automático de comparación). |
| **Binario** (`2`) | `2` | `0, 1` | Trinquete biestable `T` de 2 posiciones con acarreos en cascada. |
| **Trinario Balanceado** (`bal3`) | `3±` | `↓ (−1), • (0), ↑ (+1)` | Balancín simétrico de 3 topes: los enteros negativos nacen sin signo externo y la resta se vuelve suma al voltear flechas (`↑ ↔ ↓`). |
| **Base 4 Geométrica** (`geo4`) | `4` | `○ (0), ∣ (1), ═ (2), △ (3)` | Rueda de 4 caras con glifos vectoriales SVG: separa el concepto de cantidad del dibujo arábigo (`2 bits = 1 glifo`). |
| **Base 6 Hexal Alfabética** (`hex6`) | `6` | `A (0), B (1), C (2), D (3), E (4), F (5)` | Rueda de 6 letras puras: entrena operaciones con `A–F` desde cero antes de recorrerlas **`+10` lugares** para empatar con Hexadecimal (`A=10 … F=15`). |
| **Octal** (`8`) | `8` | `0–7` | Rueda estrella de 8 puntas acoplada a tríadas binarias (`2³ = 8`). |
| **Hexadecimal** (`16`) | `16` | `0–9, A–F` | Tambor de 16 caras acoplado a nibbles de 4 bits (`2⁴ = 16`) y a pares de Base 4 (`4² = 16`). |

---

## Las 6 vistas del laboratorio

| Página | Qué ofrece |
|---|---|
| [`index.html`](index.html) | **Portada y Convertidor Séptuple en Vivo**: conversión simultánea entre los 7 sistemas (con soporte de enteros negativos nativos en Trinario Balanceado) y desglose visual de pisos de potencias (`1, B, B², B³…`). |
| [`aritmetica.html`](aritmetica.html) | **Cuaderno Dual (`+`, `−`, `×`, `÷` casita)**: el estudiante resuelve paso a paso en el sistema activo a la izquierda (con **Apuesta de Acarreo**, insignias `+llevas`, deshacer con `Backspace`, alternancia entre casita *con resta escrita* y *saltando pasos*) mientras la cuenta equivalente en **Sistema Decimal** se rellena paso a paso a la derecha, en sincronía con el Ábaco y las matrices `B × B`. |
| [`abaco.html`](abaco.html) | **Ábaco de Ruedas, Balancín y Laboratorios**: simulador físico SVG con columnas `Q`, `M` y `A`, selector táctil `+1`/`−1`, **Zoom 1-Pieza en Cámara Lenta**, **Detective de Ruedas (`?`)** y **Balanza de Bachet (`1·3·9·27`)**. |
| [`prisma.html`](prisma.html) | **Prisma de Bits y Puentes**: acoplador interactivo de 12 bits (`6` pares Base 4 ↔ `3` nibbles Hex ↔ `4` tríadas Oct), **Empalme Alfabético `+10`** (`Hexal A=0…F=5` → `Hexadecimal A=10…F=15`) y escaleras de división euclidiana y balanceada (`÷ 2, ÷ 3, ÷ 4, ÷ 6, ÷ 8, ÷ 16`). |
| [`complementos.html`](complementos.html) | **Odómetro de Complementos (`4` y `8` Bits + Decimal 2 Ruedas)**: enseña en 3 actos cómo una computadora resta sumando (`~M`, `+1` y desborde físico en `CF`), conectando con la ALU de `learning-assembler`. |
| [`retos.html`](retos.html) | **Expedición de 11 Misiones**: campaña graduada por los 7 sistemas con Ábaco de la Misión en vivo, pistas en 2 niveles sin spoilers, **Apuesta de Acarreo**, diagnóstico pedagógico específico y persistencia en `localStorage`. |

---

## Estructura del proyecto

```text
index.html                  portada y convertidor séptuple en vivo
aritmetica.html             cuaderno dual (+, −, ×, ÷) sincronizado con ábaco y matrices
abaco.html                  simulador SVG del Ábaco de Gravedad y Balancín + zoom lento
prisma.html                 acoplador de 12 bits, puente Hexal→Hex (+10) y escaleras ÷ B
retos.html                  expedición graduada de 11 misiones y telemetría local
css/tokens-and-bench.css    sistema de diseño Taller Horológico de Silicio (oscuro/claro)
fonts/                      tipografías autoalojadas (STIX Two Text, Manrope, JetBrains Mono)
js/radix-core.js            motor BigInt de conversión posicional, pisos y agrupación de bits
js/numeral-systems.js       registro de los 7 sistemas, glifos SVG, códec Hexal A–F y regletas
js/balanced-ternary.js      álgebra, balancín de 3 topes y casita euclidiana en Trinario (↓•↑)
js/arithmetic-steps.js      planificadores paso a paso (+, −, ×, ÷) y motor del Ábaco
js/notebook-grid-ui.js      controlador interactivo del Cuaderno Dual y teclado adaptativo
js/gravity-abacus-svg.js    renderizador y animador SVG de ruedas, trinquetes y balancines
js/base-visualizers.js      matrices B×B, radar de múltiplos, termómetro trinario y prisma
js/diagnostics.js           diagnóstico pedagógico específico por sistema y tipo de error
js/progress.js              progreso, rachas y definición de las 11 misiones
js/shell-ui.js              barra superior compartida, selector de tema y regletas de apoyo
js/sound.js                 síntesis acústica procedural vía Web Audio API
scripts/serve.py            servidor HTTP local sin caché para desarrollo
tests/check.js              suite determinista de verificación en Node.js (0 dependencias)
```

---

## Ejecución local y pruebas

```bash
npm test          # ejecuta los 12 bloques exhaustivos de pruebas en los 7 sistemas
npm run serve     # inicia servidor estático local en http://localhost:8090
```

También se verifica automáticamente mediante GitHub Actions (`.github/workflows/test.yml`).

## Licencia

MIT — ver [`LICENSE`](LICENSE). © 2026 Ángel Luis Robles Fernández.
