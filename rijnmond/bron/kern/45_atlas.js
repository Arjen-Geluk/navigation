// Open stroomatlas Rijnmond (lijn 2, besluiten Arjen 07-12-2026): stroom na het einde van de RWS-verwachting.
// Rekenwijze als een getijstroomatlas: per rekenpunt een tabel voor HW−6 … HW+6 Hoek van Holland (13 uren) met per uur de
// stroom bij doodtij en bij springtij (cm/s langs de rivieras, + = richting oplopende km). De tabellen komen uit RWS-modelruns
// (gegevens/atlas.json, gemaakt door atlas/maak.mjs); HW Hoek van Holland komt uit het astronomisch getij (RWsOS S_4).
//  - tijdas: uren t.o.v. het dichtstbijzijnde HW Hoek van Holland, afgekapt op ±6 h; tussen de uren lineair;
//  - spring/doodtij: weging naar de ouderdom van het getij (maanfase), 1 = springtij, 0 = doodtij;
//  - correctie per groep: tabeltijd verschuiven (stroom later) en snelheid vermenigvuldigen.

const ATLAS_NIEUWE_MAAN = Date.UTC(2026, 10, 9, 7, 2);     // nieuwe maan 9-11-2026 07:02 UTC
const ATLAS_HALVE_MAAND = 29.530589 / 2 * DAG;              // springtij-doodtijcyclus
const ATLAS_OUDERDOM = 2.35 * DAG;                          // springtij valt 2,35 dagen na nieuwe/volle maan
const ATLAS_GROF = 'grote foutmarge';
const ATLAS_ONDERGRENS = 'ondergrens';   // Boven en Nieuwe Merwede: getij bij lage afvoer; bij hogere afvoer meer stroom stroomafwaarts

// Weging spring/doodtij op tijdstip t (ms): 1 bij springtij, 0 bij doodtij, lineair ertussen
function getijWeging(t) {
  const p = ATLAS_HALVE_MAAND, x = (((t - ATLAS_NIEUWE_MAAN - ATLAS_OUDERDOM) % p) + p) % p;
  return Math.abs(x - p / 2) / (p / 2);
}

// Hoogwaters uit een reeks {t0, dt, a}: maximum per getij (hoogste binnen ±3 uur), verfijnd met een parabool door 3 punten.
function hwUitReeks(r) {
  const hw = []; if (!r) return hw;
  const a = r.a, n = Math.round(3 * UUR / r.dt);
  for (let i = n; i < a.length - n; i++) {
    if (isNaN(a[i]) || !(a[i] > a[i - 1])) continue;
    let max = true;
    for (let j = i - n; j <= i + n && max; j++) if (isNaN(a[j]) || a[j] > a[i]) max = false;
    if (!max) continue;
    const y0 = a[i - 1], y1 = a[i], y2 = a[i + 1], noem = y0 - 2 * y1 + y2, o = noem ? 0.5 * (y0 - y2) / noem : 0;
    hw.push({ t: r.t0 + (i + o) * r.dt, h: y1 - 0.25 * (y0 - y2) * o });
  }
  return hw;
}
// HW Hoek van Holland: astronomisch (voor de atlas) en de RWS-verwachting (alleen ter vermelding)
function hwAstro(omg) { if (!omg) return []; return omg._hwAtlas ||= hwUitReeks(omg.stations?.HOEK?.astro); }
function hwVerwachting(omg) { if (!omg) return []; return omg._hwVerw ||= hwUitReeks(omg.stations?.HOEK?.verw); }

// Dichtstbijzijnde HW in een gesorteerde lijst; null als er binnen 7 uur geen HW is (buiten de lijst, of in een gat in de reeks)
function naasteHW(hw, t) {
  if (!hw?.length || t < hw[0].t - 7 * UUR || t > hw[hw.length - 1].t + 7 * UUR) return null;
  let lo = 0, hi = hw.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (hw[m].t <= t) lo = m; else hi = m; }
  const h = Math.abs(t - hw[lo].t) <= Math.abs(t - hw[hi].t) ? hw[lo] : hw[hi];
  return Math.abs(t - h.t) <= 7 * UUR ? h : null;
}

// Het HW op de kalenderdag van `dag` (lokale tijd), het dichtst bij tijdstip `bij`; null als er die dag geen HW bekend is
function hwOpDag(hw, dag, bij) {
  const d0 = middernacht(dag), d1 = middernacht(d0 + 30 * UUR);
  return hw.filter(h => h.t >= d0 && h.t < d1).sort((a, b) => Math.abs(a.t - bij) - Math.abs(b.t - bij))[0] || null;
}

// Plaats in de tabel: uur k (0 = HW−6 … 12 = HW+6), fractie f naar uur k+1, weging w
function atlasFase(hw, t) {
  const h = naasteHW(hw, t); if (!h) return null;
  const x = Math.max(-6, Math.min(6, (t - h.t) / UUR)) + 6, k = Math.min(11, Math.floor(x));
  return { k, f: x - k, w: getijWeging(t), hw: h, uur: x - 6 };
}
// Tabelwaarde (m/s) zonder correctie; p.d en p.s: 13 waarden in cm/s (doodtij, springtij)
function atlasWaarde(p, fase) {
  const { k, f, w } = fase, d = p.d[k] + f * (p.d[k + 1] - p.d[k]), s = p.s[k] + f * (p.s[k + 1] - p.s[k]);
  return (d + w * (s - d)) / 100;
}

// atlas.json → atlas om mee te rekenen
function maakAtlas(j) {
  if (!j || j.formaat !== 'rijnmond-atlas/1') throw new Error('atlas: onbekend formaat');
  const punten = new Map(j.punten.map(p => [p.id, { ...p, g: j.groepen[p.groep] }]));
  return { ...j, punten };
}
function zetAtlas(net, j) { net.atlas = j ? maakAtlas(j) : null; return net.atlas; }

// Stroom uit de atlas op rekenpunt id op tijdstip t: { v (m/s langs de as, + = oplopende km), kwaliteit, groep } of null
// (punt niet in de atlas, of geen HW Hoek van Holland rond t). Correctie: stroom = factor × tabel(t − verschuiving).
function stroomAtlas(id, t, { atlas, hw }) {
  const p = atlas?.punten.get(id); if (!p) return null;
  const tt = t - (p.g?.verschuiving_min || 0) * MIN, fase = atlasFase(hw, tt); if (!fase) return null;
  return { v: (p.g?.factor ?? 1) * atlasWaarde(p, fase), kwaliteit: p.kwaliteit, groep: p.g?.naam || p.groep };
}

// ---- vertrek t.o.v. HW Hoek van Holland (zoals schippers rekenen: "vertrek HW HvH −1 uur") ----
// { delta (ms, vertrek − HW), hw: {t, h} astronomisch, verw: {t, h} RWS-verwachting van hetzelfde HW of null }
function hwRelatief(omg, t, { astro = hwAstro(omg), verw = hwVerwachting(omg) } = {}) {
  const hw = naasteHW(astro, t); if (!hw) return null;
  const v = naasteHW(verw, hw.t), vv = v && Math.abs(v.t - hw.t) <= 3 * UUR ? v : null;
  return { delta: t - hw.t, hw, verw: vv };
}
// "1:05 uur voor HW HvH", "0:40 uur na HW HvH", "op HW HvH"
function hwTekst(delta, taal = 'nl') {
  const m = Math.round(delta / MIN), en = taal !== 'nl';
  if (!m) return en ? 'at HW Hook of Holland' : 'op HW HvH';
  const a = Math.abs(m), u = `${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
  return en ? `${u} h ${m < 0 ? 'before' : 'after'} HW Hook of Holland` : `${u} uur ${m < 0 ? 'voor' : 'na'} HW HvH`;
}
// kort met teken, voor de deellink: "-1:05", "+0:40", "0:00"
function hwKort(delta) {
  const m = Math.round(delta / MIN), a = Math.abs(m);
  return `${m < 0 ? '-' : m > 0 ? '+' : ''}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
}
