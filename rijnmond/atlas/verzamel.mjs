// Stroomatlas stap 1: alle runs van het RWS-model Rijn-Maasmonding (Matroos maps1d, fews_rmm_km) verzamelen.
// Per run worden de eerste 12 uur (stroomsnelheid, waterstand, afvoer van alle rekenpunten) compact bewaard in de lokale map
// runs/ (niet in git); van de jongste run de hele verwachting. maak.mjs maakt daar een doorlopende reeks van (jongste run wint).
//
//   node atlas/verzamel.mjs [--van JJJJMMDDuumm] [--tot JJJJMMDDuumm] [--runs <map>]
//
// Bestandsopmaak <analysetijd>.bin (Float32): [n, analysetijd (min sinds 1970 UTC), dan n × (tijd, 617 × snelheid, 617 × waterstand,
// 617 × afvoer)]. Let op: Matroos levert soms een eerdere run dan gevraagd; de bestandsnaam is de echte analysetijd uit het bestand.
import { writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leesNetcdf } from '../beheer/lib/netcdf.mjs';
import { eersteUitZip } from '../beheer/lib/zip.mjs';

const MAP = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, std) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : std; };
export const RUNS = arg('runs', join(MAP, '..', 'lokaal', 'rijnmond', 'atlas', 'runs'));
const MATROOS = 'https://noos.matroos.rws.nl/direct/';
const naarStempel = ms => new Date(ms).toISOString().replace(/[-:T]/g, '').slice(0, 12);
const uitStempel = s => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12));

async function haal(url, { tekst = false, pogingen = 4, ms = 180000 } = {}) {
  let fout;
  for (let i = 0; i < pogingen; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(ms) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return tekst ? await r.text() : Buffer.from(await r.arrayBuffer());
    } catch (e) { fout = e; console.error('  poging', i + 1, e.message); await new Promise(z => setTimeout(z, 5000)); }
  }
  throw new Error(`${url}: ${fout?.message}`);
}

mkdirSync(RUNS, { recursive: true });
const bestaand = readdirSync(RUNS).filter(f => /^\d{12}\.bin$/.test(f)).map(f => f.slice(0, 12)).sort();
const van = arg('van', bestaand.length ? bestaand[bestaand.length - 1] : naarStempel(Date.now() - 21 * 86400000));
const tot = arg('tot', naarStempel(Date.now()));
console.log(`analysetijden ${van} – ${tot} opvragen …`);
let tijden = [];
try {
  const t = await haal(`${MATROOS}get_anal_times.php?database=maps1d&source=fews_rmm_km&tstart=${van}&tstop=${tot}`, { tekst: true, pogingen: 2 });
  tijden = [...new Set(t.match(/\b20\d{10}\b/g) || [])].sort();
} catch (e) { console.error('lijst met analysetijden niet beschikbaar:', e.message); }
if (!tijden.length) {   // terugval: elke 6 uur proberen
  for (let t = uitStempel(van); t <= uitStempel(tot); t += 6 * 3600000) tijden.push(naarStempel(t));
}
const nieuw = tijden.filter(s => !bestaand.includes(s));
console.log(`${tijden.length} analysetijden, ${nieuw.length} nog niet bewaard`);

let laatstePunten = null;
for (let k = 0; k < nieuw.length; k++) {
  let buf;
  try { buf = await haal(`${MATROOS}get_netcdf.php?database=maps1d&source=fews_rmm_km&analysis=${nieuw[k]}&zip=1`); }
  catch (e) { console.error(nieuw[k], 'overgeslagen:', e.message); continue; }
  const nc = leesNetcdf(eersteUitZip(buf).data);
  const t = nc.vars.time.lees(), a = Math.round(nc.vars.analysis_time.lees()[0]);
  const ns = nc.dims.find(d => d.naam === 'stations').len, echt = naarStempel(a * 60000);
  if (echt !== nieuw[k]) console.error(`  let op: gevraagd ${nieuw[k]}, geleverd ${echt}`);
  const uit = join(RUNS, echt + '.bin');
  // eerste 12 uur; de jongste run (de laatste in de lijst) helemaal (verwachting, voor vergelijking)
  const eind = k + 1 < nieuw.length ? a + 12 * 60 : Infinity;
  const idx = [...t.keys()].filter(i => t[i] >= a && t[i] < eind);
  const V = nc.vars.velocity.lees(), W = nc.vars.waterlevel.lees(), Q = nc.vars.discharge.lees();
  const out = new Float32Array(2 + idx.length * (1 + 3 * ns)); out[0] = idx.length; out[1] = a; let o = 2;
  for (const i of idx) { out[o++] = t[i]; for (const A of [V, W, Q]) for (let s = 0; s < ns; s++) out[o++] = A[i * ns + s]; }
  writeFileSync(uit, Buffer.from(out.buffer));
  if (!existsSync(join(RUNS, 'punten.json'))) {
    const ids = nc.vars.node_id.lees(), nm = nc.vars.nodenames.lees(), lat = nc.vars.lat.lees(), lon = nc.vars.lon.lees();
    const str = (s, i, n) => s.slice(i * n, (i + 1) * n).replace(/\0.*$/s, '').trim();
    laatstePunten = Array.from({ length: ns }, (_, i) => ({ id: str(ids, i, 64), naam: str(nm, i, 255), lat: lat[i], lon: lon[i] }));
    writeFileSync(join(RUNS, 'punten.json'), JSON.stringify(laatstePunten));
  }
  console.log(`${echt}: ${idx.length} stappen`);
}
console.log(`klaar: ${readdirSync(RUNS).filter(f => f.endsWith('.bin')).length} runs in ${RUNS}`);
if (laatstePunten) console.log('punten.json geschreven');
