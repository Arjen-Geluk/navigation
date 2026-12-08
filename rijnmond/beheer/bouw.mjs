// Bouwscript: zet bron/, gegevens/ en Leaflet samen in één zelfstandige index.html (zoals wedstrijden/beheer/bouw.mjs).
//
//   npm run bouw               bouwt rijnmond/index.html
//   npm run bouw -- --controle controleert alleen of index.html bij de bron past
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const MAP = join(dirname(fileURLToPath(import.meta.url)), '..');      // rijnmond/
const LOKAAL = join(MAP, '..', 'lokaal', 'rijnmond');                  // eigen schepen en licentiedata, niet in git
const lees = p => readFileSync(join(MAP, p), 'utf8');
const require = createRequire(import.meta.url);
const leafletMap = dirname(require.resolve('leaflet/dist/leaflet.js'));
const controle = process.argv.includes('--controle');
const stop = m => { console.error('\n✗ ' + m); process.exit(1); };

// 70_prive.js (eigen stroomgegevens, NLTides) zit niet meer in de pagina; alleen nog voor beheer en tests
const scripts = ['bron/kern', 'bron/ui'].flatMap(m => readdirSync(join(MAP, m)).filter(f => f.endsWith('.js') && f !== '70_prive.js').sort().map(f => `${m}/${f}`));
for (const f of scripts) { try { new vm.Script(lees(f), { filename: f }); } catch (e) { stop(`${f}: ${e.message}`); } }
// samen ook één geldig script (dubbele namen tussen bestanden vallen hier op)
try { new vm.Script(scripts.map(lees).join('\n;\n'), { filename: 'samen.js' }); } catch (e) { stop(`scripts samen: ${e.message}`); }

const netwerk = JSON.parse(lees('gegevens/netwerk.json'));
if (netwerk.formaat !== 'rijnmond-netwerk/1') stop('netwerk.json: onbekend formaat ' + netwerk.formaat);
const { plaatsen, poorten = [] } = JSON.parse(lees('gegevens/plaatsen.json'));
const voorbeeldschepen = readdirSync(join(MAP, 'schepen')).filter(f => /^testschip_.*\.json$/.test(f)).sort().map(f => JSON.parse(lees('schepen/' + f)));
// bekende schepen (namen en, als bekend, gegevens): openbaar volgens besluit Arjen 07-12-2026
const schepenLijst = JSON.parse(lees('gegevens/schepen.json'));
if (schepenLijst.formaat !== 'rijnmond-schepen/1') stop('schepen.json: onbekend formaat ' + schepenLijst.formaat);
const bekendeSchepen = schepenLijst.schepen.map(s => ({ naam: String(s.naam), hoogte: s.doorvaarthoogte_m ?? null, gestreken: s.doorvaarthoogte_gestreken_m ?? null,
  diepgang: s.diepgang_m ?? null, lengte: s.lengte_m ?? null, breedte: s.breedte_m ?? null, snelheid: s.snelheid_kn ?? null }));
if (new Set(bekendeSchepen.map(s => s.naam)).size !== bekendeSchepen.length) stop('schepen.json: dubbele naam');
const tool = vm.runInNewContext(lees('bron/kern/00_versie.js') + ';TOOL');
const atlas = existsSync(join(MAP, 'gegevens', 'atlas.json')) ? JSON.parse(lees('gegevens/atlas.json')) : null;
if (atlas && atlas.formaat !== 'rijnmond-atlas/1') stop('atlas.json: onbekend formaat ' + atlas.formaat);
const gegevens = JSON.stringify({ bouw: { tool: tool.versie, netwerk: netwerk.gemaakt }, netwerk, plaatsen, poorten, voorbeeldschepen, bekendeSchepen, atlas }).replace(/<\//g, '<\\/');

const leafletCss = readFileSync(join(leafletMap, 'leaflet.css'), 'utf8').replace(/url\(images\/([\w-]+\.png)\)/g,
  (_, f) => `url(data:image/png;base64,${readFileSync(join(leafletMap, 'images', f)).toString('base64')})`);
const leafletJs = readFileSync(join(leafletMap, 'leaflet.js'), 'utf8').replace(/\/\/# sourceMappingURL=.*$/m, '');
const veiligJs = s => s.replace(/<\/script/gi, '<\\/script');
const vervang = { LEAFLET_CSS: leafletCss, STIJL: lees('bron/stijl.css'), GEGEVENS: gegevens, LEAFLET_JS: veiligJs(leafletJs),
  SCRIPTS: scripts.map(f => `// ---- ${f} ----\n` + veiligJs(lees(f))).join('\n') };
let html = lees('bron/pagina.html');
for (const [k, v] of Object.entries(vervang)) {
  const plek = `/*@@${k}@@*/`;
  if (html.split(plek).length !== 2) stop(`pagina.html: plaatshouder ${plek} moet precies één keer voorkomen`);
  html = html.split(plek).join(v);
}
html = html.replace(/\r\n/g, '\n');

// ---- privacy: geen scheepsnamen of licentiedata uit lokaal/rijnmond in de pagina, behalve de schepen in gegevens/schepen.json ----
const verboden = new Set();
const loop = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) loop(p);
  else if (f.endsWith('.json')) { try { const o = JSON.parse(readFileSync(p, 'utf8')); [o?.naam, o?.schip?.naam].forEach(n => typeof n === 'string' && verboden.add(n)); } catch { /* */ } }
  else if (f.endsWith('.xml')) { const m = readFileSync(p, 'utf8').match(/<ID>([^<]+)<\/ID>/); if (m) verboden.add(m[1].trim()); } } };
if (existsSync(LOKAAL)) loop(LOKAAL);
for (const s of bekendeSchepen) verboden.delete(s.naam);
const klein = html.toLowerCase();
const gevonden = [...verboden].filter(w => w.length >= 4 && new RegExp('\\b' + w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(klein));
if (gevonden.length) stop(`de pagina bevat ${gevonden.length} naam/namen uit lokaal/rijnmond (scheepsdata of licentiedata). Haal die eerst uit de bron.`);

const doel = join(MAP, 'index.html'), kB = n => (n / 1024).toFixed(0) + ' kB';
if (controle) {
  const huidig = existsSync(doel) ? readFileSync(doel, 'utf8').replace(/\r\n/g, '\n') : '';
  if (huidig !== html) stop('index.html past niet bij de bron: draai npm run bouw');
  console.log('✓ index.html is actueel');
} else { writeFileSync(doel, html); console.log(`✓ index.html gebouwd: ${kB(Buffer.byteLength(html))} (privacycontrole: ${verboden.size} namen getoetst)`); }
