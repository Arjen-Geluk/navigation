// Haalt havens en ligplaatsen met een maximale scheepslengte uit OpenStreetMap (Overpass API, © OpenStreetMap-bijdragers, ODbL).
// Alleen nodig voor de lengte per haven (VIN heeft die zelden). Schrijft data/ruw/osm_havens.json; daarna maak_netwerk.mjs.
//   node beheer/haal_osm_havens.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
const KADER = '51.60,3.95,52.12,5.50';
const q = `[out:json][timeout:90];(nwr["leisure"="marina"](${KADER});nwr["harbour"](${KADER});nwr["seamark:type"~"harbour|small_craft_facility"](${KADER});nwr["mooring"](${KADER}););out tags center;`;
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
let j = null;
for (const url of SERVERS) {
  try {
    const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'rijnmond-vertrektool/1.1 (navigation repo)' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    j = await r.json(); console.log('Overpass: ' + url); break;
  } catch (e) { console.error(url + ': ' + e.message); }
}
if (!j) process.exit(1);
mkdirSync(new URL('../data/ruw/', import.meta.url), { recursive: true });
writeFileSync(new URL('../data/ruw/osm_havens.json', import.meta.url), JSON.stringify({ opgehaald: new Date().toISOString(), osm3s: j.osm3s, elements: j.elements }));
console.log(`✓ ${j.elements.length} objecten, waarvan ${j.elements.filter(e => e.tags?.maxlength).length} met maxlength`);
