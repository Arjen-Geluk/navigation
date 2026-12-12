// De omgeving: waterstanden en stroming met bron, tijdstempel en soort (gemeten / verwachting / astronomisch).
// Ophalen gebeurt rechtstreeks bij RWS (RWsOS-API, CORS open), zowel in de browser als in Node (ophaalscripts, tests).

const RWSOS = 'https://rwsos.rws.nl/wb-api/dd/2.0/timeseries';
const STAP = 10 * MIN;

// ---- reeksen: { t0, dt, a: Float32Array (NaN = geen waarde) } ----
function reeksWaarde(r, t) {
  if (!r) return NaN;
  const x = (t - r.t0) / r.dt, i = Math.floor(x);
  if (i < 0 || i >= r.a.length) return NaN;
  if (i === r.a.length - 1) return x === i ? r.a[i] : NaN;
  const a = r.a[i], b = r.a[i + 1]; if (isNaN(a) || isNaN(b)) return NaN;
  return a + (b - a) * (x - i);
}
const reeksTot = r => r ? r.t0 + (r.a.length - 1) * r.dt : -Infinity;
function laatsteGeldig(r) { if (!r) return -Infinity; for (let i = r.a.length - 1; i >= 0; i--) if (!isNaN(r.a[i])) return r.t0 + i * r.dt; return -Infinity; }

async function haalReeks(code, bron, type, van, tot, fetchFn = fetch) {
  const url = `${RWSOS}?locationCode=${encodeURIComponent(code)}&sourceName=${bron}&observationTypeId=${type}&startTime=${isoUTC(van)}&endTime=${isoUTC(tot)}`;
  let laatste;
  for (let poging = 0; poging < 3; poging++) {
    try {
      const r = await fetchFn(url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json(), res = j.results?.[0]; if (!res) return null;
      const t0 = Math.ceil(van / STAP) * STAP, n = Math.floor((tot - t0) / STAP) + 1, a = new Float32Array(n).fill(NaN);
      const eenheid = res.observationType?.unit;
      for (const e of res.events || []) {
        if (e.value == null || Math.abs(e.value) > 900) continue;
        const i = Math.round((Date.parse(e.timeStamp) - t0) / STAP); if (i < 0 || i >= n) continue;
        a[i] = eenheid === 'cm' ? e.value / 100 : e.value;   // waterstand in m NAP, stroomsnelheid in m/s
      }
      return { t0, dt: STAP, a, analyse: res.analysisTime || null };
    } catch (e) { laatste = e; await new Promise(z => setTimeout(z, 800 * (poging + 1))); }
  }
  throw new Error(`${code} ${bron} ${type}: ${laatste?.message}`);
}

async function parallel(taken, n, voortgang) {
  const uit = new Array(taken.length); let i = 0, klaar = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < taken.length) { const k = i++; try { uit[k] = await taken[k](); } catch (e) { uit[k] = { fout: e.message }; } voortgang?.(++klaar, taken.length); } }));
  return uit;
}

// Modelrun Rijn-Maasmonding uit data/rmm.json (gemaakt door beheer/haal_rmm.mjs, ververst door de GitHub Action)
function leesRmm(net, j) {
  const idx = new Map(net.rmm.map((p, i) => [p.id, i]));
  const rmm = { v: new Array(net.rmm.length).fill(null), h: new Array(net.rmm.length).fill(null), analyse: j.analyse, opgehaald: j.opgehaald, bron: j.bron };
  for (const [soort, doel] of [['v', rmm.v], ['h', rmm.h]]) for (const [id, b64] of Object.entries(j[soort].reeksen)) {
    const i = idx.get(id); if (i == null) continue;
    const r = tekstNaarReeks({ t0: j.t0, dt: j[soort].dt, b64 }); doel[i] = r;
  }
  rmm.tot = Math.max(...rmm.v.map(laatsteGeldig));
  return rmm;
}

// Alles ophalen. Opties: nu (ms), rmmJson (al gelezen data/rmm.json) of rmmUrl, astroDagen, voortgang(n, van), fetchFn.
async function haalOmgeving(net, { nu = Date.now(), rmmJson = null, rmmUrl = 'data/rmm.json', astroDagen = 8, voortgang, fetchFn = fetch, stationsLijst = null } = {}) {
  const n0 = Math.floor(nu / STAP) * STAP, fouten = [], taken = [], stations = {};
  for (const s of STATIONS) {
    if (stationsLijst && !stationsLijst.includes(s.code)) continue;
    stations[s.code] = {};
    taken.push(async () => { stations[s.code].meting = await haalReeks(s.code, 'S_1', 'WT', n0 - 2 * DAG, n0, fetchFn); });
    if (!s.stuwpand) taken.push(async () => { stations[s.code].verw = await haalReeks(s.code, 'h_6', 'WT', n0 - DAG, n0 + 4 * DAG, fetchFn); });
    taken.push(async () => { stations[s.code].astro = await haalReeks(s.code, 'S_4', 'WT', n0 - DAG, n0 + astroDagen * DAG, fetchFn); });
  }
  let rmm = null;
  taken.push(async () => {
    const j = rmmJson || await (await fetchFn(rmmUrl, { cache: 'no-cache' })).json();
    rmm = leesRmm(net, j);
  });
  const res = await parallel(taken, 6, voortgang);
  for (const r of res) if (r?.fout) fouten.push(r.fout);
  if (!rmm) rmm = { v: [], h: [], analyse: null, tot: -Infinity };
  return { formaat: 'rijnmond-omgeving/1', nu, opgehaald: new Date().toISOString(), stations, rmm, fouten, prive: null, stremmingen: [] };
}

// Astronomisch getij verder vooruit (planningsstand) bijhalen voor het tijdvak van–tot. Eerst de maandbestanden data/getij/JJJJ-MM.json
// (beheer/haal_getij.mjs: RWS Waterwebservices, het hele jaar vooruit); lukt dat niet, dan de RWsOS-reeks S_4 (enkele weken vooruit).
// De reeks kan een gat hebben tussen nu en een verre datum: dat zijn NaN's, nooit een tussenwaarde.
const GETIJ_MAP = 'data/getij/', S4_VOORUIT = 120 * DAG;
function voegSamen(a, b) {   // twee reeksen met dezelfde stap op hetzelfde raster; a gaat voor waar beide een waarde hebben
  if (!a) return b; if (!b) return a;
  const t0 = Math.min(a.t0, b.t0), n = Math.round((Math.max(reeksTot(a), reeksTot(b)) - t0) / a.dt) + 1, uit = new Float32Array(n).fill(NaN);
  for (const r of [b, a]) { const o = Math.round((r.t0 - t0) / r.dt); for (let i = 0; i < r.a.length; i++) if (!isNaN(r.a[i])) uit[o + i] = r.a[i]; }
  return { t0, dt: a.dt, a: uit, analyse: a.analyse };
}
const astroVolledig = (omg, codes, van, tot) => codes.every(c => { const r = omg.stations[c]?.astro; return !isNaN(reeksWaarde(r, van)) && !isNaN(reeksWaarde(r, tot)); });
function getijMaanden(van, tot) {
  const uit = []; let d = new Date(van); d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  for (; +d <= tot; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) uit.push(d.toISOString().slice(0, 7));
  return uit;
}
async function haalAstroVooruit(omg, codes, van, tot, fetchFn = fetch) {
  omg.getijMaanden ||= new Set();
  // ruimer dan het tijdvak: het hoogwater ervoor en een lange reis erna
  await parallel(getijMaanden(van - DAG, tot + 2 * DAG).filter(m => !omg.getijMaanden.has(m)).map(m => async () => {
    const r = await fetchFn(`${GETIJ_MAP}${m}.json`); if (!r.ok) return;
    const j = await r.json(); if (j.formaat !== 'rijnmond-getij/1') return;
    for (const c of codes) if (j.reeksen[c]) (omg.stations[c] ||= {}).astro = voegSamen(omg.stations[c]?.astro, tekstNaarReeks({ t0: j.t0, dt: j.dt, b64: j.reeksen[c] }));
    omg.getijMaanden.add(m);
  }), 3);
  const n0 = Math.floor(omg.nu / STAP) * STAP;
  if (!astroVolledig(omg, codes, van, tot) && tot < omg.nu + S4_VOORUIT)
    await parallel(codes.map(c => async () => { const r = await haalReeks(c, 'S_4', 'WT', n0 - DAG, Math.ceil(tot / STAP) * STAP + DAG, fetchFn); (omg.stations[c] ||= {}).astro = voegSamen(omg.stations[c].astro, r); }), 4);
  delete omg._hw; delete omg._hwBrug; delete omg._hwAtlas;
}

// ---- opslaan en terughalen (localStorage / bestand): reeksen als Int16 (cm of cm/s) in base64 ----
function reeksNaarTekst(r) {
  if (!r) return null;
  const i16 = new Int16Array(r.a.length); for (let i = 0; i < r.a.length; i++) i16[i] = isNaN(r.a[i]) ? -32768 : Math.round(r.a[i] * 100);
  const u8 = new Uint8Array(i16.buffer); let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  return { t0: r.t0, dt: r.dt, analyse: r.analyse || null, b64: btoa(s) };
}
function tekstNaarReeks(o) {
  if (!o) return null;
  const bin = atob(o.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const i16 = new Int16Array(u8.buffer), a = new Float32Array(i16.length); for (let i = 0; i < a.length; i++) a[i] = i16[i] === -32768 ? NaN : i16[i] / 100;
  return { t0: o.t0, dt: o.dt, a, analyse: o.analyse };
}
function omgevingNaarJson(o) {
  return { formaat: o.formaat, nu: o.nu, opgehaald: o.opgehaald, fouten: o.fouten,
    stations: Object.fromEntries(Object.entries(o.stations).map(([k, v]) => [k, { meting: reeksNaarTekst(v.meting), verw: reeksNaarTekst(v.verw), astro: reeksNaarTekst(v.astro) }])),
    rmm: { analyse: o.rmm.analyse, opgehaald: o.rmm.opgehaald, bron: o.rmm.bron, tot: o.rmm.tot, v: o.rmm.v.map(reeksNaarTekst), h: o.rmm.h.map(reeksNaarTekst) } };
}
function jsonNaarOmgeving(j) {
  return { formaat: j.formaat, nu: j.nu, opgehaald: j.opgehaald, fouten: j.fouten || [], prive: null, stremmingen: [],
    stations: Object.fromEntries(Object.entries(j.stations).map(([k, v]) => [k, { meting: tekstNaarReeks(v.meting), verw: tekstNaarReeks(v.verw), astro: tekstNaarReeks(v.astro) }])),
    rmm: { analyse: j.rmm.analyse, opgehaald: j.rmm.opgehaald, bron: j.rmm.bron, tot: j.rmm.tot, v: j.rmm.v.map(tekstNaarReeks), h: j.rmm.h.map(tekstNaarReeks) } };
}

// ---- opvragen ----
const BRONNAAM = {
  meting: 'RWS Waterinfo (RWsOS S_1)', verw: 'RWS eindverwachting (RWsOS h_6)', astro: 'RWS astronomisch getij (RWsOS S_4)',
  rmm: 'RWS model Rijn-Maasmonding (Matroos fews_rmm_km)', prive: 'NLTides (HP33D), © Dienst der Hydrografie'
};
const stationNaam = code => STATIONS.find(s => s.code === code)?.naam || code;

// Waterstand (m NAP) bij een plek {rmmH, station, ref, mhw}: gemeten tot nu → verwachting → astronomisch.
function waterOp(net, omg, plek, t) {
  if (plek.ref === 'KP') return { h: 0, soort: 'peil', bron: 'kanaalpeil (hoogte t.o.v. kanaalpeil uit VIN)' };
  const st = plek.station ? omg?.stations?.[plek.station] : null;
  if (st && t <= omg.nu) { const v = reeksWaarde(st.meting, t); if (!isNaN(v)) return { h: v, soort: 'gemeten', bron: `${BRONNAAM.meting}, ${stationNaam(plek.station)}` }; }
  if (plek.rmmH != null) { const v = reeksWaarde(omg?.rmm?.h[plek.rmmH], t); if (!isNaN(v)) return { h: v, soort: 'verwachting', bron: `${BRONNAAM.rmm}, ${net.rmm[plek.rmmH].naam}, run ${omg.rmm.analyse?.slice(0, 16).replace('T', ' ')} UTC` }; }
  if (st) {
    const v = reeksWaarde(st.verw, t); if (!isNaN(v)) return { h: v, soort: 'verwachting', bron: `${BRONNAAM.verw}, ${stationNaam(plek.station)}` };
    const a = reeksWaarde(st.astro, t); if (!isNaN(a)) return { h: a, soort: 'astronomisch', bron: `${BRONNAAM.astro}, ${stationNaam(plek.station)}` };
  }
  if (plek.mhw != null) return { h: plek.mhw, soort: 'aanname', bron: 'maatgevend hoogwater uit VIN (geen actuele waterstand)' };
  return null;
}

// Rivieren buiten het RWS-model Rijn-Maasmonding: stroming onbekend (niet: stilstaand water)
const RIVIER_ZONDER_MODEL = /^(Lek|Neder-Rijn|Waal|Maas|Bergsche Maas|Afgedamde Maas|Pannerdensch Kanaal)$/;

// Stroom langs de tak (m/s, positief = richting a → b) op afstand s.
function stroomOp(net, omg, tak, s, t) {
  const n = tak.stroom.length;
  if (n) {
    const k = Math.min(n - 1, Math.max(0, Math.floor(s / (tak.L / n)))), e = tak.stroom[k];
    if (e) { const v = reeksWaarde(omg?.rmm?.v[e[0]], t); if (!isNaN(v)) return { v: v * e[1], soort: 'verwachting', bron: 'rmm' }; }
  }
  if (omg?.prive) { const p = priveStroom(net, omg.prive, tak, s, t); if (p) return p; }
  // na de RWS-verwachting: de open stroomatlas (45_atlas.js), alleen in het atlasgebied
  const e = n ? tak.stroom[Math.min(n - 1, Math.max(0, Math.floor(s / (tak.L / n))))] : null;
  if (e && net.atlas) {
    const a = stroomAtlas(net.rmm[e[0]].id, t, { atlas: net.atlas, hw: hwAstro(omg) });
    if (a) return { v: a.v * e[1], soort: 'atlas', bron: 'atlas', kwaliteit: a.kwaliteit, groep: a.groep };
  }
  if (!n && !RIVIER_ZONDER_MODEL.test(tak.naam)) return { v: 0, soort: 'stil', bron: null };   // haven, kanaal of pand: stilstaand water (aanname)
  // na: er was hier wel een RWS-verwachting, maar die is op tijdstip t afgelopen (en er is geen atlas)
  return { v: 0, soort: 'geen', bron: null, na: !!(e && omg?.rmm?.v[e[0]]) };
}
