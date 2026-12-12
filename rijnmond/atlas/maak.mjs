// Stroomatlas stap 2: tabellen per rekenpunt uit de verzamelde RWS-runs → gegevens/atlas.json.
//   node atlas/maak.mjs [--runs <map>]
//
// 1. Doorlopende reeks (10 min): per tijdstip de jongste run; alleen het analysedeel (tot de analysetijd van de jongste run),
//    niet de verwachting daarna.
// 2. HW Hoek van Holland uit het astronomisch getij (RWsOS HOEK S_4), met dezelfde functies als de pagina (bron/kern/45_atlas.js).
// 3. Per rekenpunt een kleinste-kwadratenfit op de regels van de atlas: stroom(t) = Σk φk(h)·[(1−w)·doodₖ + w·springₖ], met
//    φk de lineaire hoedfunctie op de uren HW−6 … HW+6 en w de weging naar de ouderdom van het getij.
// 4. De correctie per groep (verschuiving en factor) wordt niet in de tabel verwerkt maar bij het gebruik toegepast.
// 5. Groepen met afvoer (Boven en Nieuwe Merwede, besluit Arjen 08-12-2026): daar is de stroom vooral rivierafvoer. De fit krijgt
//    een extra term b·(Q − Qmin), met Q de afvoer ter plekke en Qmin de laagste afvoer (gemiddeld over een getijdag) in de periode;
//    de tabel is het getij bij die laagste afvoer: een ondergrens van de stroom stroomafwaarts.
// Alleen RWS-gegevens; geen gegevens uit HP33/HP33D/NLTides.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { laadKern } from '../tests/kern.mjs';

const MAP = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, std) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : std; };
const RUNS = arg('runs', join(MAP, '..', 'lokaal', 'rijnmond', 'atlas', 'runs'));
const K = laadKern(), MIN = 60000, UUR = 3600000, DAG = 86400000;

// Groepen en correcties (besluit Arjen 07-12-2026; bepaald door vergelijking met HP33D, twee algemene getallen per groep)
const GROF = 'grote foutmarge';
const GROEPEN = {
  rivieren: { naam: 'Rivieren', takken: { NM: [990, 1013], OM: [976, 1007], NO: [976, 985], DK: [980, 988], HY: [15, 19] },
    // zijtakken naast de Noord en de Nieuwe Maas (12-12-2026): zonder tabel was de stroom er 0 en wonnen ze tegen
    // stroom in schijnbaar tijd. Zelfde correctie als de hoofdvaarweg ernaast (aanname), zodat de vergelijking eerlijk is.
    los: ['Rietbaan_1', 'Rietbaan_2', 'Bakkerskil_1', 'Bakkerskil_2', 'Bakkerskil_3'],
    verschuiving_min: 30, factor: 1.2, kwaliteit: 'goed', fout: 'mediaan ~0,2 kn' },
  waterweg: { naam: 'Nieuwe Waterweg/Maasmond', takken: { NW: [1013, 1033], MO: [1033, 1036] },
    verschuiving_min: 45, factor: 1.4, kwaliteit: GROF, fout: '~0,4–1 kn' },
  hartelkanaal: { naam: 'Hartelkanaal', takken: { HK: [1, 20] },
    verschuiving_min: 45, factor: 1.2, kwaliteit: GROF, fout: '~0,2–0,4 kn, kentering tot ~0,5 u te vroeg' },
  spui: { naam: 'Spui', takken: { SP: [997, 1003] },
    verschuiving_min: 45, factor: 1.4, kwaliteit: GROF, fout: '~0,7–1 kn' },
  // uitbreiding 08-12-2026 (besluit Arjen): getij overheerst, restfout t.o.v. het RWS-model ~0,1–0,2 kn; geen correctie, want er is
  // geen onafhankelijke atlas om mee te vergelijken (HP33/NLTides dekt deze vakken niet)
  bovenstrooms: { naam: 'Lek, Hollandse IJssel, Beneden Merwede', takken: { LE: [952, 989], HY: [1, 20], BE: [962, 976] },
    verschuiving_min: 0, factor: 1, kwaliteit: 'goed', fout: '~0,1–0,2 kn t.o.v. het RWS-model, niet onafhankelijk getoetst' },
  merwede: { naam: 'Boven en Nieuwe Merwede', takken: { BO: [953, 960], NI: [961, 979] }, afvoer: true,
    verschuiving_min: 0, factor: 1, kwaliteit: K.ATLAS_ONDERGRENS, fout: 'ondergrens: getij bij lage afvoer; bij hogere afvoer stroomt het 0,5–1 kn of meer harder stroomafwaarts' }
};
const groepVan = id => {
  for (const [g, d] of Object.entries(GROEPEN)) if (d.los?.includes(id)) return g;
  const m = id.match(/^([A-Z]{2})_([\d.]+)$/); if (!m) return null;
  for (const [g, d] of Object.entries(GROEPEN)) { const r = d.takken[m[1]]; if (r && +m[2] >= r[0] && +m[2] <= r[1]) return g; }
  return null;
};

// ---- 1. runs inlezen ----
const punten = JSON.parse(readFileSync(join(RUNS, 'punten.json'), 'utf8')), NS = punten.length;
const runs = readdirSync(RUNS).filter(f => /^\d{12}\.bin$/.test(f)).map(f => {
  const b = readFileSync(join(RUNS, f)), a = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
  return { a: Math.round(a[1]), n: a[0], data: a };
}).sort((x, y) => x.a - y.a);
if (!runs.length) { console.error('geen runs in ' + RUNS + ': draai eerst npm run atlas:verzamel'); process.exit(1); }
const tVan = runs[0].a, tTot = runs[runs.length - 1].a;   // analysedeel: [eerste analysetijd, laatste analysetijd)
const n = Math.round((tTot - tVan) / 10);
const sel = punten.map((p, i) => ({ ...p, i, groep: groepVan(p.id) })).filter(p => p.groep);
const reeks = sel.map(() => new Float32Array(n).fill(NaN));
const afvoer = sel.map(p => GROEPEN[p.groep].afvoer ? new Float32Array(n).fill(NaN) : null);
for (const r of runs) {   // later (jonger) overschrijft eerder
  const rij = 1 + 3 * NS;
  for (let k = 0; k < r.n; k++) {
    const o = 2 + k * rij, j = Math.round((r.data[o] - tVan) / 10); if (j < 0 || j >= n) continue;
    sel.forEach((p, q) => { const v = r.data[o + 1 + p.i]; reeks[q][j] = Math.abs(v) < 20 ? v : NaN; if (afvoer[q]) afvoer[q][j] = r.data[o + 1 + 2 * NS + p.i]; });
  }
}
const gaten = reeks[0].reduce((s, v) => s + isNaN(v), 0);
console.log(`${runs.length} runs, ${new Date(tVan * MIN).toISOString()} – ${new Date(tTot * MIN).toISOString()}, ${n} tijdstappen, ${gaten} gaten, ${sel.length} rekenpunten`);

// ---- 2. HW Hoek van Holland (astronomisch) ----
const astro = await K.haalReeks('HOEK', 'S_4', 'WT', tVan * MIN - DAG, tTot * MIN + DAG);
const hw = K.hwUitReeks(astro);
console.log(`HW Hoek van Holland: ${hw.length} (astronomisch, RWsOS S_4)`);

// ---- 3. fit per punt (normaalvergelijkingen, 26 onbekenden) ----
const fasen = Array.from({ length: n }, (_, j) => K.atlasFase(hw, (tVan + 10 * j) * MIN));
// Afvoer gemiddeld over een getijdag (24 h 50 min = 149 stappen), gecentreerd. De afvoer ter plekke schommelt zelf met het
// getij; zonder dit gemiddelde neemt de afvoerterm het getij over en blijft er in de tabel nauwelijks getij over.
function getijdagGemiddelde(Q) {
  const uit = new Float32Array(n).fill(NaN), h = 74;
  for (let j = h; j < n - h; j++) { let som = 0, k = 0; for (let i = j - h; i <= j + h; i++) if (!isNaN(Q[i])) { som += Q[i]; k++; } if (k > 120) uit[j] = som / k; }
  return uit;
}
// laagste afvoer, gemiddeld over een getijdag, elke 12 uur bekeken
function laagsteAfvoer(Q) {
  let min = Infinity;
  for (let s = 0; s + 149 <= n; s += 72) { let som = 0, k = 0; for (let j = s; j < s + 149; j++) if (!isNaN(Q[j])) { som += Q[j]; k++; } if (k > 120) min = Math.min(min, som / k); }
  return min;
}
function fit(y, Q = null, qMin = 0) {
  const N = Q ? 27 : 26, A = Array.from({ length: N }, () => new Float64Array(N)), b = new Float64Array(N);
  let m = 0;
  for (let j = 0; j < n; j++) {
    const f = fasen[j], v = y[j]; if (!f || isNaN(v) || (Q && isNaN(Q[j]))) continue;
    const kol = [f.k, f.k + 1, 13 + f.k, 14 + f.k], g = [(1 - f.w) * (1 - f.f), (1 - f.w) * f.f, f.w * (1 - f.f), f.w * f.f];
    if (Q) { kol.push(26); g.push((Q[j] - qMin) / 1000); }   // afvoerterm in 1000 m3/s (goed geschaald)
    for (let a = 0; a < kol.length; a++) { b[kol[a]] += g[a] * v; for (let c = 0; c < kol.length; c++) A[kol[a]][kol[c]] += g[a] * g[c]; }
    m++;
  }
  for (let a = 0; a < N; a++) A[a][a] += 1e-6;   // zwakke regularisatie (uren zonder gegevens blijven 0)
  // Gauss-eliminatie met spilkeuze
  for (let c = 0; c < N; c++) {
    let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = c + 1; r < N; r++) { const q = A[r][c] / A[c][c]; if (!q) continue; for (let k = c; k < N; k++) A[r][k] -= q * A[c][k]; b[r] -= q * b[c]; }
  }
  const x = new Float64Array(N);
  for (let r = N - 1; r >= 0; r--) { let s = b[r]; for (let k = r + 1; k < N; k++) s -= A[r][k] * x[k]; x[r] = s / A[r][r]; }
  return { d: [...x.slice(0, 13)], s: [...x.slice(13, 26)], m, perAfvoer: Q ? x[26] / 1000 : null };
}
const uit = [];
for (const [q, p] of sel.entries()) {
  const qMin = afvoer[q] ? laagsteAfvoer(afvoer[q]) : null;
  const { d, s, m, perAfvoer } = fit(reeks[q], afvoer[q] ? getijdagGemiddelde(afvoer[q]) : null, qMin ?? 0);
  const tab = { d: d.map(v => Math.round(v * 100)), s: s.map(v => Math.round(v * 100)) };
  let se = 0, k = 0;   // restfout van de tabel t.o.v. de RWS-reeks (zonder correctie)
  for (let j = 0; j < n; j++) { const f = fasen[j], v = reeks[q][j]; if (!f || isNaN(v)) continue; se += (K.atlasWaarde(tab, f) - v) ** 2; k++; }
  uit.push({ id: p.id, naam: p.naam.replace(/\s+/g, ' '), ll: [+p.lon.toFixed(5), +p.lat.toFixed(5)], groep: p.groep, kwaliteit: GROEPEN[p.groep].kwaliteit,
    d: tab.d, s: tab.s, rms: Math.round(Math.sqrt(se / k) * 100), n: m,
    ...(qMin != null ? { qMin: Math.round(qMin), perAfvoer: +(perAfvoer * 100 * 100).toFixed(1) } : {}) });   // perAfvoer: cm/s per 100 m3/s
}
const iso = m => new Date(m * MIN).toISOString().slice(0, 16) + 'Z';
const atlas = {
  formaat: 'rijnmond-atlas/1', gemaakt: new Date().toISOString().slice(0, 10),
  periode: { van: iso(tVan), tot: iso(tTot), runs: runs.length },
  regels: {
    tabel: 'per rekenpunt 13 uren HW−6 … HW+6 Hoek van Holland; d = doodtij, s = springtij; cm/s langs de rivieras, + = richting oplopende km',
    tijdas: 'uren t.o.v. het dichtstbijzijnde HW Hoek van Holland (astronomisch, RWsOS HOEK S_4 WT; HW = maximum per getij, verfijnd met een parabool door 3 punten), afgekapt op ±6 h',
    tussen: 'lineair tussen de uren',
    weging: 'w = |((t − NM)/24 − 2,35) mod 14,7653 − 7,3826| / 7,3826 (t in uren, NM = nieuwe maan 2026-11-09T07:02Z, synodische maand 29,530589 d); 1 = springtij, 0 = doodtij; stroom = d + w·(s − d)',
    correctie: 'stroom = factor × tabel(t − verschuiving), per groep',
    rms: 'restfout van de tabel t.o.v. de RWS-reeks in de periode (cm/s, zonder correctie)',
    ondergrens: 'groepen met kwaliteit "ondergrens" (Boven en Nieuwe Merwede): stroom = getij + b·(Q − qMin); de tabel is het getij bij de laagste afvoer qMin (m3/s, gemiddeld over een getijdag) in de periode, perAfvoer = b in cm/s per 100 m3/s; bij hogere afvoer is de stroom stroomafwaarts groter'
  },
  groepen: Object.fromEntries(Object.entries(GROEPEN).map(([k, g]) => [k, { naam: g.naam, takken: g.takken, ...(g.los ? { los: g.los } : {}), verschuiving_min: g.verschuiving_min, factor: g.factor, kwaliteit: g.kwaliteit, fout: g.fout }])),
  bronnen: [
    'RWS, model Rijn-Maasmonding (Matroos maps1d, fews_rmm_km): stroomsnelheid per rivierkilometer, alle runs in de periode (open data, CC0)',
    'RWS, astronomisch getij Hoek van Holland (RWsOS, HOEK, S_4, WT; open data, CC0)',
    'Rekenwijze als de getijstroomatlas HP33 (Dienst der Hydrografie); correcties bepaald door vergelijking met HP33D. Geen gegevens uit HP33/HP33D opgenomen.'
  ],
  punten: uit
};
const pad = join(MAP, 'gegevens', 'atlas.json');
writeFileSync(pad, JSON.stringify(atlas).replace(/,"punten":\[/, ',\n"punten":[\n').replace(/\},\{"id"/g, '},\n{"id"').replace(/\}\]\}$/, '}\n]}\n'));
for (const g of Object.keys(GROEPEN)) {
  const l = uit.filter(p => p.groep === g), r = l.map(p => p.rms).sort((a, b) => a - b);
  console.log(`  ${GROEPEN[g].naam}: ${l.length} punten, restfout mediaan ${r[r.length >> 1]} cm/s, max ${r[r.length - 1]} cm/s`);
}
console.log(`gegevens/atlas.json: ${uit.length} punten, ${(readFileSync(pad).length / 1024).toFixed(1)} kB`);
