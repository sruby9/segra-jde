// Spuštění: node --test test/ferovost.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/config.js';
import '../assets/texty.js';
import '../assets/logika.js';
const { CONFIG, TEXTY, vytvorHru } = globalThis;

const S = CONFIG.segra, F = CONFIG.finty, E = 1e-6, ZRNO = 0.03; // ZRNO = tolerance délky simulačního kroku
const zrno = a => () => { // opakovatelná náhoda (mulberry32)
  a |= 0; a = a + 0x6D2B79F5 | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const noci = Object.fromEntries(CONFIG.noci.map(n => [n.id, n]));
const vsechnyNoci = (nazev, fn) => CONFIG.noci.forEach(noc => test(`${noc.id}: ${nazev}`, () => fn(noc)));
// Nepravidelné snímky 5–50 ms, jako na skutečném mobilu.
const snimek = r => 0.005 + r() * 0.045;

/* Hráč, který přepíná podle toho, co slyší. styl(udalost, r) → [za kolik s, co držet] */
function hrajNoc(noc, r, styl, konec = () => false, zvyky) {
  const hra = vytvorHru(CONFIG, noc, r, zvyky);
  let zmena = null, cte = 0;
  hra.stiskni('pivo');
  while (hra.stav === 'bezi' && !konec(hra)) {
    hra.posun(snimek(r));
    for (; cte < hra.udalosti.length; cte++) {
      const z = styl(hra.udalosti[cte], r, hra);
      if (z) zmena = { t: hra.udalosti[cte].cas + z[0], co: z[1] };
    }
    // usrkává: často pivo pustí, než si krkne
    if (!zmena && hra.milda.krk > 0.9 && hra.milda.rezim === 'pije' && r() < 0.5) { hra.pustVse(); zmena = { t: hra.cas + 1.5, co: 'pivo' }; }
    if (zmena && hra.cas >= zmena.t) { hra.pustVse(); if (zmena.co) hra.stiskni(zmena.co); zmena = null; }
  }
  return hra;
}
const naKliku = (u, r) => u.typ === 'klika' ? [0.2 + r() * 0.3, 'delam'] : u.typ === 'zavreni' ? [0.2 + r() * 0.6, 'pivo'] : null;
const uzPriKrocich = u => u.typ === 'bliziSe' ? [0.4, 'delam'] : u.typ === 'zavreni' || u.typ === 'odesla' ? [0.4, 'pivo'] : null;

vsechnyNoci('férovost na 1 000 kontrolách', noc => {
  const r = zrno(1);
  const hra = hrajNoc({ ...noc, piva: Infinity }, r, naKliku, h => h.kontrol > 1000);
  assert.equal(hra.stav, 'bezi', 'kdo reaguje na kliku do 0,5 s, vydrží všech 1 000 kontrol');

  let konec = -Infinity, kroky = [], b, k, o, v, predtim = 0, zastavila = null, planych = 0;
  const strany = { L: 0, P: 0 }, finty = {};
  for (const u of hra.udalosti) switch (u.typ) {
    case 'bliziSe':
      b = u; kroky = kroky.filter(x => x.cas === u.cas); k = o = v = zastavila = null; predtim = 0;
      finty[u.finta] = (finty[u.finta] || 0) + 1;
      planych = u.finta === 'plany' ? planych + 1 : 0;
      assert.ok(planych <= F.nejvicPlanych, 'nejvýš 2 plané poplachy po sobě');
      assert.ok(!u.finta || noc.finty[u.finta] > 0, `finta ${u.finta} do téhle noci patří`);
      break;
    case 'krok': kroky.push(u); break;
    case 'zastavila': zastavila = u; break;
    case 'klika': {
      k = u;
      const spravne = x => b.strana === 'L' ? x.x < -2 : x.x > 2;
      if (u.druhy) { // návrat: jediná výjimka z šestivteřinové pauzy
        assert.equal(b.finta, 'navrat');
        const zpet = kroky.filter(x => x.stav === 'VRACI_SE');
        assert.equal(zpet.length, 2, 'udělá dva kroky');
        assert.ok(zpet.every(spravne));
        assert.ok(zastavila && zastavila.cas > zpet[1].cas && k.cas - zastavila.cas >= 0.4, 'je slyšet, že se kroky zastavily');
        break;
      }
      const prichod = kroky.filter(x => x.stav === 'BLIZI_SE');
      const ticho = b.finta === 'ticho' ? F.tichoStoji[1] : 0;
      assert.ok(k.cas - prichod[0].cas >= S.minKroky - E, 'kroky aspoň 1,5 s před klikou');
      assert.ok(prichod.at(-1).cas - prichod[0].cas >= 1, 'kroky zní po celou cestu');
      prichod.forEach((x, i) => {
        assert.ok(spravne(x), 'kroky ze správné strany');
        const dalsi = prichod[i + 1]?.cas ?? k.cas - ticho;
        assert.ok(dalsi - x.cas < 0.8, 'kroky zní bez děr až ke dveřím');
      });
      assert.ok(k.cas - konec >= S.minPauza - E, 'mezi kontrolami aspoň 6 s, i po krknutí');
      break;
    }
    case 'otevreni': o = u; assert.ok(o.cas - k.cas >= S.klikaDoOtevreni - E && o.cas - k.cas < S.klikaDoOtevreni + ZRNO); break;
    case 'vidi': v = u; assert.ok(v.cas - o.cas >= S.milost - E, 'milost 0,3 s'); break;
    case 'zavreni': {
      const d = u.cas - o.cas;
      if (u.druhy) {
        assert.ok(d <= 1 + ZRNO, 'druhé kouknutí nejvýš 1 s');
        assert.ok(d + predtim <= 3 + ZRNO, 'obě kouknutí nejvýš 3 s');
      } else assert.ok(d >= S.kouka[0] - E && d <= S.kouka[1] + ZRNO, `kouká 1,5–3,5 s (${d})`);
      assert.ok([k, o, v].every(x => x && x.strana === b.strana));
      predtim = d; konec = u.cas; strany[b.strana]++; kroky = [];
    }
  }
  assert.ok(strany.L > 100 && strany.P > 100, `chodí z obou stran (${JSON.stringify(strany)})`);
  for (const f in noc.finty) assert.ok(finty[f] > 20, `finta ${f} se opravdu děje`);
  console.log(`  ${noc.id}: ${JSON.stringify(finty)}`);
});

vsechnyNoci('volání nikdy nepřekryje kroky ani kliku', noc => {
  let volani = 0; const nocí = 100;
  for (let i = 0; i < nocí; i++) {
    const u = hrajNoc(noc.piva === Infinity ? { ...noc, piva: 5 } : noc, zrno(i), naKliku).udalosti;
    for (const v of u.filter(x => x.typ === 'volani')) {
      volani++;
      assert.ok(!u.some(x => ['krok', 'klika', 'otevreni'].includes(x.typ) && x.cas > v.cas && x.cas < v.cas + F.volaniTrva - E));
    }
  }
  console.log(`  ${noc.id}: volá průměrně ${(volani / nocí).toFixed(1)}× za noc`);
  assert.ok(volani / nocí > 0.8);
});

vsechnyNoci('jedno tlačítko nestačí', noc => {
  for (let i = 0; i < 200; i++) for (const co of ['pivo', null, 'delam']) {
    const r = zrno(i), hra = vytvorHru(CONFIG, noc, r);
    if (co) hra.stiskni(co);
    while (hra.cas < 180 && hra.stav === 'bezi') hra.posun(snimek(r));
    assert.equal(hra.stav, 'nacapan', `${co}, zrno ${i}`);
  }
});

vsechnyNoci('zručný hráč vždy dohraje', noc => {
  if (noc.piva === Infinity) noc = { ...noc, piva: 12 };
  const casy = [], opatrny = [];
  for (let i = 0; i < 300; i++) {
    const hra = hrajNoc(noc, zrno(i), naKliku);
    assert.equal(hra.stav, 'vyhra', `zrno ${i}`);
    casy.push(hra.cas);
    opatrny.push(hrajNoc(noc, zrno(i), uzPriKrocich).stav === 'vyhra' ? 1 : 0);
  }
  casy.sort((a, b) => a - b);
  console.log(`  ${noc.id}: zručný hráč ${casy[15].toFixed(0)}–${casy[285].toFixed(0)} s; kdo se schová už při krocích, přežije ${Math.round(opatrny.reduce((a, b) => a + b) / 3)} %`);
});

test('platí naposled stisknuté tlačítko', () => {
  const hra = vytvorHru(CONFIG, noci.patek, zrno(1));
  hra.stiskni('pivo'); hra.posun(0.05); assert.equal(hra.milda.rezim, 'pije');
  hra.stiskni('delam'); for (let i = 0; i < 10; i++) hra.posun(0.05); assert.equal(hra.milda.rezim, 'dela');
  hra.pust('delam'); hra.posun(0.05); assert.equal(hra.milda.rezim, 'pije');
  hra.pust('pivo'); hra.posun(0.05); assert.equal(hra.milda.rezim, 'valise');
});

const klidnaNoc = n => ({ ...n, prodleva: [0, 0] });
const bezSegry = { ...CONFIG, prvniProdleva: 999 };
const cekej = (hra, t) => { for (let c = 0; c < t - 1e-9; c += 0.05) hra.posun(0.05); };

test('Výdrž: ubývá 15/s, dobíjí se 12/s, po vyčerpání jde DĚLÁM až od 25', () => {
  const hra = vytvorHru(bezSegry, klidnaNoc(noci.sobota), zrno(1)), m = hra.milda, blizko = (a, b) => assert.ok(Math.abs(a - b) < 1, `${a} ≈ ${b}`);
  hra.stiskni('delam'); cekej(hra, 2); blizko(m.vydrz, 70);
  hra.stiskni('pivo'); cekej(hra, 1); blizko(m.vydrz, 82);
  hra.stiskni('delam'); cekej(hra, 5.6);
  assert.ok(m.vycerpan); assert.equal(m.rezim, 'valise');
  cekej(hra, 1.5); assert.equal(m.rezim, 'valise', 'pod 25 ještě ne');
  cekej(hra, 1); assert.ok(['prechod', 'dela'].includes(m.rezim), 'od 25 zase ano');
});

test('Krknutí: po 4 s v kuse, ukazatel klesne za 3 s, v pátek se nekrká', () => {
  const krku = h => h.udalosti.filter(u => u.typ === 'krknuti').length;
  let hra = vytvorHru(bezSegry, noci.sobota, zrno(1));
  hra.stiskni('pivo'); cekej(hra, 3.9); assert.equal(krku(hra), 0); cekej(hra, 0.2); assert.equal(krku(hra), 1);
  assert.ok(hra.segra.podezreni);
  hra = vytvorHru(bezSegry, noci.sobota, zrno(1));
  for (let i = 0; i < 4; i++) { hra.stiskni('pivo'); cekej(hra, 3.5); hra.pustVse(); cekej(hra, 3); }
  assert.equal(krku(hra), 0);
  hra = vytvorHru(bezSegry, noci.patek, zrno(1)); hra.stiskni('pivo'); cekej(hra, 12); assert.equal(krku(hra), 0);
});

test('svátek: segra hraje proti zvykům hráče', () => {
  const podil = (zvyky, finta) => {
    const h = hrajNoc({ ...noci.svatek, piva: Infinity }, zrno(5), (u, r, hra) => { Object.assign(hra.zvyky, zvyky); return naKliku(u, r); }, h => h.kontrol > 600);
    const p = h.udalosti.filter(u => u.typ === 'bliziSe'); return p.filter(u => u.finta === finta).length / p.length;
  };
  assert.ok(podil({ brzyPije: 1 }, 'navrat') > 1.8 * podil({ brzyPije: 0 }, 'navrat'));
  assert.ok(podil({ brzySchova: 1 }, 'plany') > 1.8 * podil({ brzySchova: 0 }, 'plany'));
  assert.ok(podil({ brzySchova: 0 }, 'ticho') > 1.8 * podil({ brzySchova: 1 }, 'ticho'));
});

test('zvyky se opravdu poznají z toho, jak hráč hraje', () => {
  const n = { ...noci.nedele, piva: 8 };
  const posledni = hrajNoc(n, zrno(3), u => u.typ === 'klika' ? [0.3, 'delam'] : u.typ === 'zavreni' ? [0.2, 'pivo'] : null).zvyky;
  assert.ok(posledni.brzySchova < 0.3 && posledni.brzyPije > 0.7, JSON.stringify(posledni));
  const opatrny = hrajNoc(n, zrno(3), u => u.typ === 'bliziSe' ? [0.8, 'delam'] : u.typ === 'zavreni' || u.typ === 'odesla' ? [2.2, 'pivo'] : null).zvyky;
  assert.ok(opatrny.brzySchova > 0.6 && opatrny.brzyPije < 0.4, JSON.stringify(opatrny));
});

test('nekonečná noc: s pivy přituhuje', () => {
  const h = hrajNoc(noci.nekonecna, zrno(2), naKliku, h => h.vypito > 60), p = h.udalosti.filter(u => u.typ === 'bliziSe');
  assert.equal(h.stav, 'bezi');
  const cesta = u => h.udalosti.find(x => x.cas > u.cas && ['klika', 'stoji'].includes(x.typ)).cas - u.cas;
  assert.ok(cesta(p[0]) > 2.4 && cesta(p.at(-2)) < 1.9 && cesta(p.at(-2)) >= S.minKroky, 'zrychluje, ale kroky zní aspoň 1,5 s');
  const cas = h.cas, fint = (a, b) => { const x = p.filter(u => u.cas >= a && u.cas < b); return x.filter(u => u.finta).length / x.length; };
  assert.ok(fint(cas * .3, cas) > 0.5);
});

test('hlavní hláška má přesné znění a každá noc má texty', () => {
  assert.equal(TEXTY.hlavniHlaska, 'Milane, neválej se tu jak starej fotr!');
  for (const n of CONFIG.noci) assert.ok(TEXTY.noci[n.id]?.nadpis && (n.piva === Infinity || TEXTY.noci[n.id].vyhra), n.id);
  assert.equal(TEXTY.volani.length, 5);
});
