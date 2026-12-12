// Haalt de laatste verwachting van de RWS-modellen voor de bovenrivieren op (Matroos maps1d): Maas (fews_riv_maas_km)
// en Rijn met Waal, Lek, Nederrijn en IJssel (fews_riv_rijn_km). Schrijft:
//  - gegevens/rivier_punten.json: alle stations met ligging, rivier en rivierkilometer (voor maak_netwerk.mjs);
//  - data/riv.json: waterstand (m NAP), stroomsnelheid (m/s) en afvoer (m³/s) per station per tijdstap.
// De ruwe NetCDF gaat naar data/ruw/riv/ (niet in git). Matroos heeft geen CORS; daarom haalt dit script de run op.
//   node beheer/haal_riv.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { leesNetcdf } from './lib/netcdf.mjs';
import { eersteUitZip } from './lib/zip.mjs';

const RUNS = ['fews_riv_maas_km', 'fews_riv_rijn_km'];
const URL_RUN = s => `https://noos.matroos.rws.nl/direct/get_netcdf.php?database=maps1d&source=${s}&zip=1`;
const pad = p => new URL('../' + p, import.meta.url);
mkdirSync(pad('data/ruw/riv'), { recursive: true });

const str = (s, i, n) => s.slice(i * n, (i + 1) * n).replace(/\0.*$/s, '').trim();
// "Waal km 868.00" → { rivier: 'Waal', km: 868 }; "Boven-Rijn km 863.00" → { rivier: 'Boven-Rijn', km: 863 }
const naamKm = n => { const m = n.match(/^(.*?)\s+km\s+([\d.]+)/); return m ? { rivier: m[1].trim(), km: +m[2] } : { rivier: n, km: null }; };

async function haal(source) {
  let buf;
  for (let i = 0; i < 4 && !buf; i++) {
    try { const r = await fetch(URL_RUN(source)); if (!r.ok) throw new Error('HTTP ' + r.status); buf = Buffer.from(await r.arrayBuffer()); }
    catch (e) { console.error(source, 'poging', i + 1, e.message); await new Promise(z => setTimeout(z, 5000)); }
  }
  if (!buf) throw new Error(`${source}: Matroos niet bereikbaar`);
  const { naam, data } = eersteUitZip(buf);
  writeFileSync(pad('data/ruw/riv/' + naam), data);
  const nc = leesNetcdf(data);
  const ns = nc.dims.find(d => d.naam === 'stations').len;
  const ids = nc.vars.node_id.lees(), nm = nc.vars.nodenames.lees(), lat = nc.vars.lat.lees(), lon = nc.vars.lon.lees();
  const tijd = nc.vars.time.lees().map(t => Math.round(t));          // minuten sinds 1970
  const analyse = new Date(nc.vars.analysis_time.lees()[0] * 60000).toISOString();
  const nt = tijd.length;
  // variabelen zijn tijd × stations (rij per tijdstap)
  const reeks = (naam, schaal) => {
    const v = nc.vars[naam].lees(), uit = Array.from({ length: ns }, () => new Array(nt));
    for (let t = 0; t < nt; t++) for (let s = 0; s < ns; s++) { const x = v[t * ns + s]; uit[s][t] = Number.isFinite(x) ? Math.round(x * schaal) / schaal : null; }
    return uit;
  };
  const stations = Array.from({ length: ns }, (_, i) => {
    const naam = str(nm, i, 255), { rivier, km } = naamKm(naam);
    return { id: str(ids, i, 64), naam, rivier, km, ll: [+lon[i].toFixed(6), +lat[i].toFixed(6)], run: source };
  });
  return { source, naam, analyse, tijd, stations, waterlevel: reeks('waterlevel', 100), velocity: reeks('velocity', 1000), discharge: reeks('discharge', 10) };
}

const resultaten = [];
for (const s of RUNS) { const r = await haal(s); resultaten.push(r); console.log(s.padEnd(20), r.stations.length, 'stations,', r.tijd.length, 'tijdstappen, run', r.analyse); }

// tijdstappen moeten gelijk zijn over de runs (anders samenvoegen met een tijdlijn per run)
const tijdGelijk = resultaten.every(r => r.tijd.length === resultaten[0].tijd.length && r.tijd.every((t, i) => t === resultaten[0].tijd[i]));
if (!tijdGelijk) console.warn('LET OP: tijdstappen verschillen tussen de runs; data/riv.json bevat per run een eigen tijdlijn');

const punten = resultaten.flatMap(r => r.stations);
writeFileSync(pad('gegevens/rivier_punten.json'), JSON.stringify({
  bron: 'Matroos maps1d, RWS-modellen fews_riv_maas_km en fews_riv_rijn_km (verwachting)', runs: resultaten.map(r => ({ source: r.source, run: r.analyse })),
  opgehaald: new Date().toISOString(), aantal: punten.length, punten }));
writeFileSync(pad('data/riv.json'), JSON.stringify({
  bron: 'Matroos maps1d, RWS-modellen fews_riv_maas_km en fews_riv_rijn_km (verwachting)', opgehaald: new Date().toISOString(),
  runs: resultaten.map(r => ({ source: r.source, run: r.analyse, tijd: r.tijd, stations: r.stations.map(s => s.id), waterlevel: r.waterlevel, velocity: r.velocity, discharge: r.discharge })) }));
console.log('gegevens/rivier_punten.json:', punten.length, 'punten; data/riv.json geschreven');
