// Haalt het vaarwegennetwerk uit vaarweginformatie.nl (RWS, FIS-dataservice 1.3) op voor het gebied van de
// vertrektool en schrijft de ruwe objecten naar data/ruw/vin_<soort>.json (niet in git).
// Daarna maakt beheer/maak_netwerk.mjs er gegevens/netwerk.json van.
//   node beheer/haal_vin.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { haalJson, parallel } from './lib/net.mjs';

const BASIS = 'https://www.vaarweginformatie.nl/wfswms/dataservice/1.3';
export const KADER = { lonMin: 3.95, lonMax: 5.50, latMin: 51.60, latMax: 52.12 };   // versie 1: Hoek van Holland – Amerongen, Gouda – Moerdijk
const SOORTEN = ['fairway', 'bridge', 'opening', 'lock', 'chamber', 'operatingtimes', 'radiocallinpoint', 'touristharbour', 'vinharbour', 'berth',
  'maximumdimensions', 'fairwaydepth', 'kilometermark', 'administration', 'section', 'vtssector'];
const RUW = new URL('../data/ruw/', import.meta.url); mkdirSync(RUW, { recursive: true });

const gen = await haalJson(`${BASIS}/geogeneration`);
console.log('geogeneratie', gen.GeoGeneration, gen.PublicationDate);
const inKader = g => {
  if (!g) return true;   // zonder ligging (bedientijden, beheerders): bewaren
  const xs = [...g.matchAll(/(-?\d+\.\d+) (-?\d+\.\d+)/g)];
  return xs.some(([, lo, la]) => +lo >= KADER.lonMin && +lo <= KADER.lonMax && +la >= KADER.latMin && +la <= KADER.latMax);
};
const alleen = process.argv[2]?.split(',');
for (const soort of SOORTEN.filter(s => !alleen || alleen.includes(s))) {
  const eerste = await haalJson(`${BASIS}/${gen.GeoGeneration}/${soort}?offset=0&count=1`);
  if (!eerste) { console.log(soort, 'niet beschikbaar'); continue; }
  const n = eerste.TotalCount, stap = 500;
  const delen = await parallel(Array.from({ length: Math.ceil(n / stap) }, (_, i) => () => haalJson(`${BASIS}/${gen.GeoGeneration}/${soort}?offset=${i * stap}&count=${stap}`)), 4);
  const alle = delen.flatMap(d => d?.Result || []);
  const hier = alle.filter(o => inKader(o.Geometry));
  writeFileSync(new URL(`vin_${soort}.json`, RUW), JSON.stringify({ bron: `${BASIS}/${gen.GeoGeneration}/${soort}`, geogeneratie: gen.GeoGeneration,
    publicatie: gen.PublicationDate, opgehaald: new Date().toISOString(), totaal: n, objecten: hier }));
  console.log(soort.padEnd(18), `${hier.length} van ${alle.length} (totaal ${n})`);
}
