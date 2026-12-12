// Haalt het astronomisch getij ver vooruit op bij RWS Waterwebservices en schrijft data/getij/JJJJ-MM.json (per maand in UTC, alle
// getijstations) en data/getij/index.json (tot wanneer). De pagina laadt alleen de maanden die een gekozen datum nodig heeft.
// Waarom niet in de browser: deze dienst staat dat niet toe (geen CORS), en de RWsOS-reeks S_4 gaat maar enkele weken vooruit.
// RWS publiceert per kalenderjaar; draai dit opnieuw zodra het volgende jaar er is.
//   npm run getij                 deze maand tot het einde van wat RWS geeft
import { writeFileSync, mkdirSync } from 'node:fs';

const URL_RWS = 'https://ddapi20-waterwebservices.rijkswaterstaat.nl/ONLINEWAARNEMINGENSERVICES/OphalenWaarnemingen';
// code in de tool (STATIONS in bron/kern/20_netwerk.js) → locatiecode bij Waterwebservices
const CODES = { HOEK: 'hoekvanholland', MAAS: 'maassluis', VLAA: 'vlaardingen', ROTT: 'rotterdam.nieuwemaas.boerengat', KRIY: 'krimpenaandeijssel.hollandscheijssel',
  KRIL: 'krimpenaandelek.lek', GOUD: 'gouda.hollandscheijssel', SPIJ: 'spijkenisse.oudemaas', GOID: 'heinenoord.goidschalxoord', DORD: 'dordrecht.oudemaas.benedenmerwede',
  WERK: 'werkendam.nieuwemerwede', KEIZ: 'hank.bergschemaas', MOER: 'moerdijk', HELL: 'hellevoetsluis', HAGO: 'hagestein.beneden' };
const STAP = 600000, MAX_MAANDEN = 36, pad = p => new URL('../' + p, import.meta.url);

async function haal(code, van, tot) {   // [[t, cm NAP], …]; leeg als RWS (nog) niets heeft
  const iso = t => new Date(t).toISOString().replace('Z', '+00:00');
  const vraag = { Locatie: { Code: code }, AquoPlusWaarnemingMetadata: { AquoMetadata: { Grootheid: { Code: 'WATHTE' }, ProcesType: 'astronomisch' } },
    Periode: { Begindatumtijd: iso(van), Einddatumtijd: iso(tot) } };
  for (let poging = 0; ; poging++) {
    try {
      const r = await fetch(URL_RWS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(vraag) });
      if (r.status === 204) return [];
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const lijst = (await r.json()).WaarnemingenLijst || [], w = lijst.filter(x => x.AquoMetadata.Hoedanigheid?.Code === 'NAP' && x.AquoMetadata.Eenheid?.Code === 'cm' && !x.AquoMetadata.Groepering?.Code);
      if (lijst.length && w.length !== 1) throw new Error(`${code}: ${w.length} reeksen in cm NAP (verwacht 1)`);
      return (w[0]?.MetingenLijst || []).map(m => [Date.parse(m.Tijdstip), m.Meetwaarde.Waarde_Numeriek]);
    } catch (e) { if (poging >= 3) throw e; await new Promise(z => setTimeout(z, 3000 * (poging + 1))); }
  }
}

mkdirSync(pad('data/getij'), { recursive: true });
const nu = new Date(), opgehaald = nu.toISOString(), maanden = []; let tot = null;
for (let i = 0; i < MAX_MAANDEN; i++) {
  const t0 = Date.UTC(nu.getUTCFullYear(), nu.getUTCMonth() + i, 1), t1 = Date.UTC(nu.getUTCFullYear(), nu.getUTCMonth() + i + 1, 1), n = (t1 - t0) / STAP;
  const reeksen = {}; let einde = Infinity;
  for (const [code, rws] of Object.entries(CODES)) {
    const a = new Int16Array(n).fill(-32768); let laatste = -Infinity;
    for (const [t, v] of await haal(rws, t0, t1 - STAP)) {
      const k = (t - t0) / STAP; if (!Number.isInteger(k) || k < 0 || k >= n || v == null || Math.abs(v) > 900) continue;
      a[k] = Math.round(v); laatste = Math.max(laatste, t);
    }
    einde = Math.min(einde, laatste); reeksen[code] = Buffer.from(a.buffer).toString('base64');
  }
  if (!isFinite(einde)) break;   // deze maand geeft RWS nog niet (voor alle stations)
  const naam = new Date(t0).toISOString().slice(0, 7); tot = einde; maanden.push(naam);
  writeFileSync(pad(`data/getij/${naam}.json`), JSON.stringify({ formaat: 'rijnmond-getij/1', bron: 'RWS Waterwebservices, astronomisch getij (cm NAP)', opgehaald, t0, dt: STAP, reeksen }));
  console.log(naam, 'tot', new Date(einde).toISOString());
  if (einde < t1 - STAP) break;
}
if (!maanden.length) { console.error('geen getij ontvangen'); process.exit(1); }
writeFileSync(pad('data/getij/index.json'), JSON.stringify({ formaat: 'rijnmond-getij/1', opgehaald, maanden, tot }));
