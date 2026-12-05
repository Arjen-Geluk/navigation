// Haalt de actuele RWS-gegevens op (zelfde code als de pagina: bron/kern/40_omgeving.js) met de modelrun uit
// data/rmm.json, en bewaart alles als tests/momentopname.json, zodat de testreizen met vaste, echte gegevens rekenen.
//   node beheer/haal_rmm.mjs && node beheer/momentopname.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { laadKern, laadNet } from '../tests/kern.mjs';
const K = laadKern(), net = laadNet(K);
const rmmJson = JSON.parse(readFileSync(new URL('../data/rmm.json', import.meta.url), 'utf8'));
const nu = Date.parse(rmmJson.analyse) + 3 * 3600e3;   // "nu" = 3 uur na de analysetijd van de run
const omg = await K.haalOmgeving(net, { nu, rmmJson, astroDagen: 40 });
writeFileSync(new URL('../tests/momentopname.json', import.meta.url), JSON.stringify(K.omgevingNaarJson(omg)));
console.log('nu', new Date(nu).toISOString(), 'run', omg.rmm.analyse, 'tot', new Date(omg.rmm.tot).toISOString(), 'fouten', omg.fouten);
