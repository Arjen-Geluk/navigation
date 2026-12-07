// Staande mast uit de Leuvehaven (verzoek Arjen 08-12-2026): de rivier tussen Erasmusbrug en Willemsbrug is open water.
// Een schip met staande mast (testschip hoog, 22 m, niet gestreken) steekt over naar de Koningshaven en gaat door de
// beweegbare Erasmusbrug Zuid of via De Hef, nooit onder het vaste noordelijke deel van de Erasmusbrug (12,5 m).
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laadKern, laadNet, laadMomentopname, lees } from './kern.mjs';

const K = laadKern(), net = laadNet(K), omg = laadMomentopname(K);
const plaatsen = Object.fromEntries(JSON.parse(lees('gegevens/plaatsen.json')).plaatsen.map(p => [p.id, p]));
const plek = id => K.plekOpNet(net, plaatsen[id].ll);
const j = JSON.parse(lees('schepen/testschip_hoog.json'));
const staand = { hoogte: j.doorvaarthoogte_m, diepgang: j.diepgang_m, snelheid: j.snelheid_kn, lengte: j.lengte_m, breedte: j.breedte_m };
const t = K.lokaalNaarT(2026, 12, 8, 11 * 60);
const namen = r => r.gebeurtenissen.filter(g => g.soort === 'brug').map(g => `${g.naam}:${g.status}`);

test('28. Staande mast uit de Leuvehaven: Nieuwe Leuvebrug open, oversteek naar de Erasmusbrug Zuid', () => {
  assert.equal(staand.hoogte, 22);
  const w = K.rekenRoute(net, omg, staand, plek('leuvehaven'), plek('veerhaven'), t);
  assert.ok(!w.fout, w.fout);
  const bw = namen(w);
  assert.ok(bw.includes('Nieuwe Leuvebrug:opening'), bw.join(', '));
  assert.ok(bw.includes('Erasmusbrug Zuid Rotterdam:opening'), bw.join(', '));
  assert.ok(!bw.some(x => /Erasmusbrug Noord/.test(x)), 'niet onder de vaste Erasmusbrug Noord');
  const o = K.rekenRoute(net, omg, staand, plek('leuvehaven'), plek('gouda'), t);
  assert.ok(!o.fout, o.fout);
  const bo = namen(o);
  assert.ok(!bo.some(x => /Willemsbrug|Erasmusbrug Noord/.test(x)), bo.join(', '));
  assert.ok(bo.includes('Van Brienenoordbrug (over Nieuwe Maas):past'), bo.join(', '));
  console.log(`    naar de Veerhaven ${K.duurTekst(w.reistijd)}; naar Gouda ${K.duurTekst(o.reistijd)}`);
});
