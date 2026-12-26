# Lucinka jde

Komediální horor do mobilu. Milda se válí na gauči a chce dopít pivo. Lucinka, jeho segra, chodí po bytě a nakukuje do pokojů.

**Hra:** otevři `index.html`. Nic se neinstaluje, funguje offline.
Drž **PIVO** a pij, před otevřením dveří přepni na **DĚLÁM**. Na počítači `A` a `D`.

| Soubor | Co v něm je |
|---|---|
| `assets/config.js` | všechna čísla, mapa bytu, noci, nápoj (`CONFIG.napoj`) |
| `assets/texty.js` | všechny texty |
| `assets/logika.js` | herní logika bez obrazu a zvuku |
| `assets/zvuk.js` | zvuky generované kódem a hlas Lucinky |
| `assets/scena.js` | kreslení |
| `assets/hra.js` | ovládání a propojení |

- **Hlas Lucinky:** hlavní hlášku přehrává `assets/hlaska.mp3`, ostatní hlášky při načapání čte český hlas telefonu. Když ho telefon nemá, zazní vždy hlavní. Během hry telefon nikdy nemluví: na iPhonu jí sebere zvuk a nebyly by slyšet kroky.
- **Ladění:** `index.html?debug=1` ukáže mapu, polohu a stav Lucinky.
- **Test férovosti:** `node --test test/ferovost.mjs`

## Ikona na plochu

Když hra běží na vlastní adrese (https), jde v mobilu přidat na plochu: spustí se na celou obrazovku a funguje i offline.
Stará se o to `manifest.webmanifest`, `sw.js` a `assets/ikona-*.png`. V kódu se Lucinka jmenuje dál `segra`.

## Stav

- [x] 1. Hratelný základ: pátek
- [x] 2. Celá hra: pět nocí, finty, krknutí, Výdrž, ukládání
- [x] 3. Atmosféra: světlo, animace, leknutí, konec
- [x] 4. Navíc: nekonečná noc, další hlášky, ikona na plochu

## Odchylky od zadání

- Každá noc má 3 piva, obtížnost roste jen taktikou Lucinky.
- V pátek ubývá Výdrž pomaleji (8/s místo 15/s), aby se nováček stihl rozkoukat.
- Ve svátek si Lucinka všímá zvyků hráče (`hra.zvyky`) a volí finty proti nim. Pravidla férovosti platí dál.
- „Milane, co děláš?“ a hlášky v závěru jsou jen textem.
