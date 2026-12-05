// Zoekt alle rekenpunten (per rivierkilometer) van het RWS-model Rijn-Maasmonding (RWsOS-bron fews_rmm_km) op
// en schrijft ze met hun ligging naar gegevens/rmm_punten.json. De API heeft geen locatielijst; daarom wordt per
// vaarwegcode elke hele kilometer in een ruim bereik geprobeerd.
//   node beheer/haal_rmm_punten.mjs
import { writeFileSync } from 'node:fs';
import { haalJson, parallel } from './lib/net.mjs';

const API = 'https://rwsos.rws.nl/wb-api/dd/2.0/timeseries';
const BEREIK = { NW: [1010, 1040], NM: [980, 1016], OM: [965, 1025], LE: [935, 992], HY: [0, 25], NO: [970, 985], DK: [975, 995],
  SP: [995, 1020], HD: [970, 1005], HV: [1000, 1045], NI: [955, 985], BO: [945, 968], BE: [958, 980], WT: [0, 15], HK: [0, 30],
  CK: [1010, 1045], AM: [945, 968] };
const nu = new Date(Date.now() - 6 * 3600e3); nu.setUTCMinutes(0, 0, 0);
const t0 = nu.toISOString().slice(0, 19) + 'Z', t1 = new Date(nu.getTime() + 600e3).toISOString().slice(0, 19) + 'Z';
const taken = Object.entries(BEREIK).flatMap(([c, [a, b]]) => Array.from({ length: b - a + 1 }, (_, i) => async () => {
  const id = `matroos.${c}_${(a + i).toFixed(2)}`;
  const j = await haalJson(`${API}?locationCode=${id}&sourceName=fews_rmm_km&observationTypeId=waterlevel&startTime=${t0}&endTime=${t1}`);
  const x = j?.results?.[0]; if (!x) return null;
  const [lon, lat] = x.location.geometry.coordinates;
  return { id, code: c, km: a + i, naam: x.location.properties.locationName, lat: +lat.toFixed(6), lon: +lon.toFixed(6) };
}));
const punten = (await parallel(taken, 10)).filter(Boolean);
const per = {}; for (const p of punten) (per[p.code] ||= []).push(p.km);
writeFileSync(new URL('../gegevens/rmm_punten.json', import.meta.url), JSON.stringify({
  bron: 'RWsOS fews_rmm_km (RWS, model Rijn-Maasmonding 1D)', opgehaald: new Date().toISOString(), aantal: punten.length, punten }, null, 0));
console.log(punten.length, 'punten'); for (const [c, k] of Object.entries(per)) console.log(c, k[0], '…', k[k.length - 1], `(${k.length})`);
