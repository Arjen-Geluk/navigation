// RWS-verwachting van de bovenrivieren (Matroos maps1d): Maas (fews_riv_maas_km) en Rijn met Waal, Lek, Nederrijn en
// IJssel (fews_riv_rijn_km). Gedeeld door haal_rmm.mjs: de stations komen in rmm_punten.json en de reeksen in data/rmm.json,
// op het tijdraster van de Rijn-Maasmonding-run. Id's krijgen de prefix R_ zodat ze niet botsen met de RMM-codes (MA, LE, …).
// Aanname: positieve stroomsnelheid is richting oplopende rivierkilometer (zelfde conventie als fews_rmm_km; de afvoer
// op de Waal is positief en in dezelfde richting, dat past daarbij).
import { leesNetcdf } from './netcdf.mjs';
import { eersteUitZip } from './zip.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const RIVIER_RUNS = ['fews_riv_maas_km', 'fews_riv_rijn_km'];
export const RIVIER_PREFIX = 'R_';
const URL_RUN = s => `https://noos.matroos.rws.nl/direct/get_netcdf.php?database=maps1d&source=${s}&zip=1`;
const str = (s, i, n) => s.slice(i * n, (i + 1) * n).replace(/\0.*$/s, '').trim();
// "Waal km 868.00" → { rivier: 'Waal', km: 868 }
const naamKm = n => { const m = n.match(/^(.*?)\s+km\s+([\d.]+)/); return m ? { rivier: m[1].trim(), km: +m[2] } : { rivier: n, km: null }; };

async function haalRun(source, map) {
  let buf;
  for (let i = 0; i < 4 && !buf; i++) {
    try { const r = await fetch(URL_RUN(source)); if (!r.ok) throw new Error('HTTP ' + r.status); buf = Buffer.from(await r.arrayBuffer()); }
    catch (e) { console.error(source, 'poging', i + 1, e.message); await new Promise(z => setTimeout(z, 5000)); }
  }
  if (!buf) throw new Error(`${source}: Matroos niet bereikbaar`);
  const { naam, data } = eersteUitZip(buf);
  mkdirSync(map, { recursive: true }); writeFileSync(join(map, naam), data);
  const nc = leesNetcdf(data);
  const ns = nc.dims.find(d => d.naam === 'stations').len, nt = nc.dims.find(d => d.naam === 'time').len;
  const ids = nc.vars.node_id.lees(), nm = nc.vars.nodenames.lees(), lat = nc.vars.lat.lees(), lon = nc.vars.lon.lees();
  const tijd = nc.vars.time.lees().map(t => Math.round(t));        // minuten sinds 1970, per uur
  const wl = nc.vars.waterlevel.lees(), ve = nc.vars.velocity.lees();   // tijd × stations (m NAP, m/s)
  const stations = Array.from({ length: ns }, (_, i) => {
    const naam = str(nm, i, 255), { rivier, km } = naamKm(naam);
    return { id: RIVIER_PREFIX + str(ids, i, 64), naam, rivier, km, lat: +lat[i].toFixed(6), lon: +lon[i].toFixed(6),
      wl: Float64Array.from({ length: nt }, (_, t) => wl[t * ns + i]), ve: Float64Array.from({ length: nt }, (_, t) => ve[t * ns + i]) };
  });
  return { source, analyse: new Date(nc.vars.analysis_time.lees()[0] * 60000).toISOString(), tijd, stations };
}

// Haalt beide runs op (ruwe NetCDF naar `map`) en geeft de stations met hun reeksen terug.
export async function haalRivieren(map) {
  const uit = [];
  for (const s of RIVIER_RUNS) uit.push(await haalRun(s, map));
  return uit;
}

// Lineair interpoleren van een station-reeks (per uur) naar de tijdstappen van het rekenraster (minuten).
// Buiten de looptijd van de run: NaN.
export function naarRaster(tijd, reeks, raster) {
  const uit = new Float64Array(raster.length).fill(NaN);
  for (let k = 0; k < raster.length; k++) {
    const T = raster[k];
    let i = 0; while (i < tijd.length - 1 && tijd[i + 1] < T) i++;
    if (i >= tijd.length - 1) { if (T === tijd[tijd.length - 1]) uit[k] = reeks[tijd.length - 1]; continue; }
    if (T < tijd[i]) continue;
    const f = (T - tijd[i]) / (tijd[i + 1] - tijd[i]);
    const a = reeks[i], b = reeks[i + 1];
    if (Number.isFinite(a) && Number.isFinite(b)) uit[k] = a + f * (b - a);
  }
  return uit;
}

// Voor het rekenraster: per station {id, naam, lat, lon, rivier, km, wl[], ve[]} (m NAP, m/s), als extra punten bij rmm.
export function rivierPunten(runs, raster) {
  const punten = [], kolommen = [];
  for (const r of runs) for (const s of r.stations) {
    punten.push({ id: s.id, naam: s.naam, lat: s.lat, lon: s.lon });
    kolommen.push({ v: naarRaster(r.tijd, s.ve, raster), h: naarRaster(r.tijd, s.wl, raster) });
  }
  return { punten, kolommen };
}
