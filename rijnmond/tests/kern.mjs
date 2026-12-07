// Testhulp: laadt alle bron/kern/*.js samen in één context, net als in de pagina, plus het netwerk.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const MAP = new URL('..', import.meta.url);
export const lees = p => readFileSync(new URL(p, MAP), 'utf8');

export function laadKern() {
  const code = readdirSync(new URL('bron/kern/', MAP)).filter(f => f.endsWith('.js')).sort().map(f => lees('bron/kern/' + f)).join('\n;\n');
  const namen = [...code.matchAll(/^(?:async\s+)?(?:function|const|let)\s+([A-Za-z_]\w*)/gm)].map(m => m[1]);
  const ctx = { Intl, console, fetch, setTimeout, btoa, atob, Date, Math, URL };
  vm.createContext(ctx);
  vm.runInContext(code + `\n;globalThis.__kern = { ${[...new Set(namen)].join(', ')} };`, ctx);
  return ctx.__kern;
}
export function laadNet(K = laadKern(), { atlas = true } = {}) {
  const net = K.maakNet(JSON.parse(lees('gegevens/netwerk.json')));
  if (atlas && existsSync(new URL('gegevens/atlas.json', MAP))) K.zetAtlas(net, JSON.parse(lees('gegevens/atlas.json')));
  return net;
}
export function laadMomentopname(K, bestand = 'tests/momentopname.json') {
  if (!existsSync(new URL(bestand, MAP))) throw new Error(`${bestand} ontbreekt: draai node beheer/momentopname.mjs`);
  return K.jsonNaarOmgeving(JSON.parse(lees(bestand)));
}
// rekent met de gestreken mast als het schip die heeft (testschip_hoog: mast 22 m, gestreken 3,20 m)
export const schip = naam => { const j = JSON.parse(lees(`schepen/${naam}.json`)); return { hoogte: j.doorvaarthoogte_gestreken_m ?? j.doorvaarthoogte_m, diepgang: j.diepgang_m, snelheid: j.snelheid_kn, lengte: j.lengte_m, breedte: j.breedte_m }; };
