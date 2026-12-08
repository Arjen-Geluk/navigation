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

test('36. Zonder brugopening: beweegbare bruggen tellen als vast, geen wachten op lager water', () => {
  const laag = { ...staand, hoogte: 3.2 };
  const r = K.rekenRoute(net, omg, { ...laag, zonderOpening: true }, plek('leuvehaven'), plek('gouda'), t);
  assert.ok(!r.fout, r.fout);
  const b = namen(r);
  assert.ok(!b.some(x => /:(opening|getij)$/.test(x)), b.join(', '));
  const hoog = K.rekenRoute(net, omg, { ...staand, zonderOpening: true }, plek('leuvehaven'), plek('veerhaven'), t);
  assert.ok(hoog.fout, 'met staande mast kan het niet zonder opening');
  const met = K.rekenRoute(net, omg, staand, plek('leuvehaven'), plek('veerhaven'), t);
  assert.ok(!met.fout, met.fout);
});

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

test('32. Geen route door de hoogte: de melding noemt de beperkende brug, niet een brug waar je omheen kunt', () => {
  const G = JSON.parse(lees('gegevens/plaatsen.json'));
  const doel = K.plekOpNet(net, G.poorten.find(p => p.id === 'geertruidenberg').ll);
  const r = K.rekenRoute(net, omg, staand, plek('leuvehaven'), doel, t);
  assert.match(r.fout, /^Te hoog: de doorvaarthoogte \(22,00 m\) is de beperkende factor/);
  const namen = r.hoogte.map(b => b.naam);
  assert.ok(namen.length >= 1 && namen.length <= 3, namen.join(', '));
  assert.ok(!namen.some(n => /Willemsbrug|Erasmusbrug Noord|Regentessebrug/.test(n)), 'geen brug waar je omheen kunt: ' + namen.join(', '));
  console.log(`    ${r.fout}`);
  // gaat een beperkende brug niet open door een regel "geen bediening", dan staat de toelichting erbij
  for (const b of r.hoogte) {
    const k = net.kunstwerken.find(x => x.id === b.id), reden = K.geenBedieningReden(net, k.bt, t);
    assert.equal(b.geenBediening ?? null, reden, b.naam);
    if (reden) console.log(`    ${b.naam}: ${reden}`);
  }
});

test('33. Geen bediening: de toelichting van de regel die op dat moment geldt', () => {
  const nep = { bedientijden: { 1: { perioden: [{ van: '0101', tot: '1231', regels: [
    { van: 0, tot: 1439, dagen: '1111111', feest: 1, advies: 'GEEN', note: 'Geen bediening i.v.m. werkzaamheden tot nader bericht.' }] }] },
    2: { perioden: [{ van: '0101', tot: '1231', regels: [{ van: 0, tot: 1439, dagen: '1111111', feest: 1, advies: null }] }] } } };
  assert.equal(K.geenBedieningReden(nep, 1, t), 'Geen bediening i.v.m. werkzaamheden tot nader bericht.');
  assert.equal(K.geenBedieningReden(nep, 2, t), null);
  assert.equal(K.geenBedieningReden(nep, null, t), null);
});

test('34. Spoorbrug en Verkeersbrug Dordrecht (hetzelfde bediencluster, ca. 50 m uit elkaar) gaan samen open', () => {
  const G = JSON.parse(lees('gegevens/plaatsen.json'));
  const doel = K.plekOpNet(net, G.poorten.find(p => p.id === 'willemsdorp').ll);
  const s14 = { ...staand, hoogte: 14 };
  for (const uur of [8, 11, 15]) {
    const r = K.rekenRoute(net, omg, s14, plek('dordrecht'), doel, K.lokaalNaarT(2026, 12, 8, uur * 60));
    assert.ok(!r.fout, r.fout);
    const sp = r.gebeurtenissen.find(g => /^Spoorbrug Dordrecht/.test(g.naam)), vk = r.gebeurtenissen.find(g => g.naam === 'Verkeersbrug Dordrecht');
    assert.equal(sp.status, 'opening'); assert.equal(vk.status, 'opening');
    assert.ok(vk.tOpen - sp.tOpen <= 15 * 60000, `${uur} uur: ${Math.round((vk.tOpen - sp.tOpen) / 60000)} min tussen de twee bruggen`);
  }
  // een brug ver weg in hetzelfde cluster gaat niet mee
  const a = net.kunstwerken.find(k => k.naam === 'Verkeersbrug Dordrecht'), b = net.kunstwerken.find(k => k.naam === 'Koninginnebrug Rotterdam');
  assert.equal(K.meeMetOpening(a, net.kunstwerken.find(k => /^Spoorbrug Dordrecht/.test(k.naam))), true);
  assert.equal(K.meeMetOpening(b, net.kunstwerken.find(k => k.naam === 'Binnenhavenbrug')), false);
});

test('35. Spoorbrug Dordrecht: overdag vaste opening zonder aanvraag, \'s nachts 1 uur voormelding; Nieuwe Leuvebrug altijd', () => {
  const sp = net.kunstwerken.find(k => /^Spoorbrug Dordrecht/.test(k.naam)), lb = net.kunstwerken.find(k => k.naam === 'Nieuwe Leuvebrug');
  const dag = K.voormelding(net, sp.bt, K.lokaalNaarT(2026, 12, 8, 11 * 60 + 58));
  assert.equal(dag.min, 0); assert.equal(dag.vast, true);
  const nacht = K.voormelding(net, sp.bt, K.lokaalNaarT(2026, 12, 8, 3 * 60));
  assert.equal(nacht.min, 60); assert.match(nacht.tekst, /RVC Dordrecht/);
  for (const uur of [3, 12]) assert.equal(K.voormelding(net, lb.bt, K.lokaalNaarT(2026, 12, 8, uur * 60)).min, 30, `Leuvebrug ${uur} uur`);
  // de Verkeersbrug gaat mee met de opening van de Spoorbrug: geen eigen aanvraag
  const G = JSON.parse(lees('gegevens/plaatsen.json'));
  const r = K.rekenRoute(net, omg, { ...staand, hoogte: 14 }, plek('dordrecht'), K.plekOpNet(net, G.poorten.find(p => p.id === 'willemsdorp').ll), K.lokaalNaarT(2026, 12, 8, 11 * 60));
  const vk = r.gebeurtenissen.find(g => g.naam === 'Verkeersbrug Dordrecht');
  assert.equal(vk.voormelding.mee, sp.naam); assert.equal(vk.aanvragen, vk.tOpen);
});
