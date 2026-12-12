// Haalt de laatste run van het RWS-model Rijn-Maasmonding (Matroos maps1d, bron fews_rmm_km) op als NetCDF en schrijft:
//  - gegevens/rmm_punten.json: alle rekenpunten (per rivierkilometer) met ligging (voor maak_netwerk.mjs);
//  - data/rmm.json: stroomsnelheid en waterstand voor de punten die het netwerk gebruikt (voor de pagina).
// Matroos heeft geen CORS; daarom haalt dit script (lokaal of in de GitHub Action) de run op.
//   node beheer/haal_rmm.mjs            alleen data/rmm.json bijwerken
//   node beheer/haal_rmm.mjs --punten   ook gegevens/rmm_punten.json opnieuw schrijven
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { leesNetcdf } from './lib/netcdf.mjs';
import { eersteUitZip } from './lib/zip.mjs';
import { haalRivieren, rivierPunten, RIVIER_PREFIX } from './lib/riv.mjs';
import { fileURLToPath } from 'node:url';

const URL_RUN = 'https://noos.matroos.rws.nl/direct/get_netcdf.php?database=maps1d&source=fews_rmm_km&zip=1';
const pad = p => new URL('../' + p, import.meta.url);
let buf;
for (let i = 0; i < 4 && !buf; i++) {
  try { const r = await fetch(URL_RUN); if (!r.ok) throw new Error('HTTP ' + r.status); buf = Buffer.from(await r.arrayBuffer()); }
  catch (e) { console.error('poging', i + 1, e.message); await new Promise(z => setTimeout(z, 5000)); }
}
if (!buf) { console.error('Matroos niet bereikbaar'); process.exit(1); }
const { naam, data } = eersteUitZip(buf);
mkdirSync(pad('data/ruw'), { recursive: true }); writeFileSync(pad('data/ruw/' + naam), data);
const nc = leesNetcdf(data);
const ns = nc.dims.find(d => d.naam === 'stations').len, ids = nc.vars.node_id.lees(), nm = nc.vars.nodenames.lees();
const str = (s, i, n) => s.slice(i * n, (i + 1) * n).replace(/\0.*$/s, '').trim();
const lat = nc.vars.lat.lees(), lon = nc.vars.lon.lees(), tijd = nc.vars.time.lees(), analyse = nc.vars.analysis_time.lees()[0];
const punten = Array.from({ length: ns }, (_, i) => ({ id: str(ids, i, 64), naam: str(nm, i, 255), lat: +lat[i].toFixed(6), lon: +lon[i].toFixed(6) }));
// bovenrivieren (RWS-verwachting, Maas en Rijn): extra punten op het RMM-raster, id's met prefix R_ (zie lib/riv.mjs)
const rivRuns = await haalRivieren(fileURLToPath(new URL('../data/ruw/riv/', import.meta.url)));
const riv = rivierPunten(rivRuns, tijd);
punten.push(...riv.punten);
const analyseIso = new Date(analyse * 60000).toISOString();
if (process.argv.includes('--punten') || !existsSync(pad('gegevens/rmm_punten.json'))) {
  writeFileSync(pad('gegevens/rmm_punten.json'), JSON.stringify({ bron: 'Matroos maps1d fews_rmm_km (RWS, model Rijn-Maasmonding 1D)', run: analyseIso, opgehaald: new Date().toISOString(), aantal: punten.length, punten }));
  console.log('gegevens/rmm_punten.json:', punten.length, 'punten (', ns, 'RMM,', riv.punten.length, 'rivier)');
}
// welke punten gebruikt het netwerk?
let nodigV = null, nodigH = null;
if (existsSync(pad('gegevens/netwerk.json'))) {
  const net = JSON.parse(readFileSync(pad('gegevens/netwerk.json'), 'utf8'));
  nodigV = new Set(net.takken.flatMap(t => t.stroom.filter(Boolean).map(e => net.rmm[e[0]].id)));
  nodigH = new Set(net.rmmWater.map(i => net.rmm[i].id));
}
const nt = tijd.length, dtMin = tijd[1] - tijd[0];
const wl = nc.vars.waterlevel.lees(), ve = nc.vars.velocity.lees();
const b64 = (arr, stap) => { const n = Math.ceil(arr.length / stap), i16 = new Int16Array(n); for (let k = 0; k < n; k++) { const v = arr[k * stap]; i16[k] = v <= -999 || !isFinite(v) ? -32768 : Math.round(v * 100); } return Buffer.from(i16.buffer).toString('base64'); };
const kolom = (A, i) => { const c = new Float32Array(nt); for (let k = 0; k < nt; k++) c[k] = A[k * ns + i]; return c; };
const stapV = Math.max(1, Math.round(20 / dtMin)), stapH = Math.max(1, Math.round(10 / dtMin));
const v = {}, h = {};
punten.forEach((p, i) => {
  const k = i < ns ? { v: kolom(ve, i), h: kolom(wl, i) } : riv.kolommen[i - ns];
  const rivier = p.id.startsWith(RIVIER_PREFIX);
  if (rivier || !nodigV || nodigV.has(p.id)) v[p.id] = b64(k.v, stapV);
  if (rivier || !nodigH || nodigH.has(p.id)) h[p.id] = b64(k.h, stapH);
});
const uit = { formaat: 'rijnmond-rmm/1', bron: 'RWS Matroos, maps1d fews_rmm_km (model Rijn-Maasmonding, 1D)', url: URL_RUN, analyse: analyseIso,
  opgehaald: new Date().toISOString(), t0: tijd[0] * 60000, eenheid: 'cm (waterstand t.o.v. NAP) en cm/s (stroom, + = richting oplopende km)',
  v: { dt: stapV * dtMin * 60000, reeksen: v }, h: { dt: stapH * dtMin * 60000, reeksen: h } };
mkdirSync(pad('data'), { recursive: true });
writeFileSync(pad('data/rmm.json'), JSON.stringify(uit));
console.log(`data/rmm.json: run ${analyseIso}, ${Object.keys(v).length} stroom- en ${Object.keys(h).length} waterstandreeksen, ${(JSON.stringify(uit).length / 1024).toFixed(0)} kB`);
