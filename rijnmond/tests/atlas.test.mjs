// Open stroomatlas (lijn 2, besluiten 07-12-2026) en vertrek t.o.v. HW Hoek van Holland. Alle tabellen en HW-reeksen hier
// zijn verzonnen; ze toetsen alleen de rekenregels.
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laadKern, laadNet, laadMomentopname, schip, lees } from './kern.mjs';

const K = laadKern(), MIN = 60000, UUR = 3600000, DAG = 86400000;
const bijna = (a, b, e = 1e-9, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} ≠ ${b}`);

// verzonnen HW-reeks: elke 12 u 25 min vanaf 1-12-2026 00:00 UTC
const HW0 = Date.UTC(2026, 11, 1), PER = 12 * UUR + 25 * MIN;
const hw = Array.from({ length: 40 }, (_, i) => ({ t: HW0 + i * PER, h: 1 }));
// verzonnen tabel: doodtij = 10 × uur (−60 … 60 cm/s), springtij = 20 × uur
const uren = Array.from({ length: 13 }, (_, k) => k - 6);
const atlasJson = (groep = { naam: 'Proef', verschuiving_min: 0, factor: 1, kwaliteit: 'goed' }) => ({
  formaat: 'rijnmond-atlas/1', groepen: { proef: groep },
  punten: [{ id: 'X_1.00', groep: 'proef', kwaliteit: groep.kwaliteit, d: uren.map(u => 10 * u), s: uren.map(u => 20 * u) }]
});
// tijdstip met een gegeven weging (zoek in de springtij-doodtijcyclus vanaf HW0)
const metWeging = w => { for (let t = HW0; t < HW0 + 15 * DAG; t += MIN) if (Math.abs(K.getijWeging(t) - w) < 2e-4) return t; throw new Error('geen weging ' + w); };

test('A1. Weging spring/doodtij: 1 bij springtij (2,35 d na nieuwe maan), 0 bij doodtij, ½ halverwege', () => {
  const NM = Date.UTC(2026, 10, 9, 7, 2), halve = 29.530589 / 2 * DAG;
  bijna(K.getijWeging(NM + 2.35 * DAG), 1, 1e-9, 'springtij');
  bijna(K.getijWeging(NM + 2.35 * DAG + halve), 1, 1e-9, 'springtij volle maan');
  bijna(K.getijWeging(NM + 2.35 * DAG + halve / 2), 0, 1e-9, 'doodtij');
  bijna(K.getijWeging(NM + 2.35 * DAG + halve / 4), 0.5, 1e-9, 'halverwege');
  bijna(K.getijWeging(NM - 10 * halve + 2.35 * DAG), 1, 1e-9, 'lang vóór de referentie');
});

test('A2. Interpolatie tussen de uren en weging (doodtij, springtij, halverwege)', () => {
  const atlas = K.maakAtlas(atlasJson());
  for (const [w, schaal] of [[0, 10], [1, 20], [0.5, 15]]) {
    const t0 = metWeging(w), h = K.naasteHW(hw, t0);
    // 2 u 30 min na het HW: tussen +2 en +3 lineair → 2,5 × schaal cm/s
    const t = h.t + 2.5 * UUR, r = K.stroomAtlas('X_1.00', t, { atlas, hw });
    const wt = K.getijWeging(t);   // weging op het tijdstip zelf (verschilt een fractie van t0)
    bijna(r.v, 2.5 * (10 + 10 * wt) / 100, 1e-9, `w=${w}`);
    bijna(r.v, 2.5 * schaal / 100, 0.015, `w=${w} ongeveer`);   // de weging loopt in 2,5 uur ~0,014 door
  }
});

test('A3. Dichtstbijzijnde HW: ook rond de wisseling halverwege twee HW\'s', () => {
  const midden = HW0 + 3 * PER + PER / 2;
  assert.equal(K.naasteHW(hw, midden - MIN).t, HW0 + 3 * PER);
  assert.equal(K.naasteHW(hw, midden + MIN).t, HW0 + 4 * PER);
  // stroom springt daar van HW+6 naar HW−6 (afgekapt): +6,2 u → tabel +6, −6,2 u → tabel −6
  const atlas = K.maakAtlas(atlasJson()), w = K.getijWeging(midden);
  bijna(K.stroomAtlas('X_1.00', midden - MIN, { atlas, hw }).v, 6 * (10 + 10 * K.getijWeging(midden - MIN)) / 100, 1e-9);
  bijna(K.stroomAtlas('X_1.00', midden + MIN, { atlas, hw }).v, -6 * (10 + 10 * K.getijWeging(midden + MIN)) / 100, 1e-9);
  assert.ok(w >= 0 && w <= 1);
});

test('A4. Afkappen op ±6 uur en buiten de HW-reeks geen stroom', () => {
  const lang = [{ t: HW0, h: 1 }, { t: HW0 + 14 * UUR, h: 1 }];   // ongewoon lang getij: 7 u na het eerste HW
  const atlas = K.maakAtlas(atlasJson()), t = HW0 + 6.8 * UUR;
  assert.equal(K.atlasFase(lang, t).uur, 6);
  bijna(K.stroomAtlas('X_1.00', t, { atlas, hw: lang }).v, 6 * (10 + 10 * K.getijWeging(t)) / 100);
  assert.equal(K.stroomAtlas('X_1.00', HW0 - 8 * UUR, { atlas, hw }), null, 'vóór de reeks');
  assert.equal(K.stroomAtlas('X_1.00', HW0, { atlas, hw: [] }), null, 'geen HW bekend');
});

test('A5. Correctie per groep: tabeltijd verschuiven (stroom later) en factor', () => {
  const zonder = K.maakAtlas(atlasJson());
  const met = K.maakAtlas(atlasJson({ naam: 'Proef', verschuiving_min: 30, factor: 1.2, kwaliteit: 'grote foutmarge' }));
  const t = HW0 + 10 * PER + 2 * UUR;
  const r = K.stroomAtlas('X_1.00', t, { atlas: met, hw }), z = K.stroomAtlas('X_1.00', t - 30 * MIN, { atlas: zonder, hw });
  bijna(r.v, 1.2 * z.v, 1e-12);
  bijna(r.v, 1.2 * 1.5 * (10 + 10 * K.getijWeging(t - 30 * MIN)) / 100, 1e-12, 'HW+1,5 u in de tabel');
  assert.equal(r.kwaliteit, 'grote foutmarge'); assert.equal(r.groep, 'Proef');
});

test('A6. Punt buiten het atlasgebied: geen atlas; route rekent daar met 0', () => {
  const atlas = K.maakAtlas(atlasJson());
  assert.equal(K.stroomAtlas('LE_950.00', HW0 + UUR, { atlas, hw }), null);
  // met de echte atlas: Lek boven Hagestein ligt buiten het model én buiten de atlas
  const net = laadNet(K);
  assert.ok(net.atlas.punten.size > 100);
  // sinds 08-12-2026 ook Lek (vanaf km 952), Beneden/Boven/Nieuwe Merwede; sinds 12-12-2026 Rietbaan en Bakkerskil; nooit Lek bij Hagestein, Waal of Maas
  assert.ok([...net.atlas.punten.keys()].every(id => /^(NM|OM|NO|DK|HY|NW|MO|HK|SP|LE|BE|BO|NI|Rietbaan|Bakkerskil)_/.test(id)));
  assert.ok(![...net.atlas.punten.keys()].some(id => /^LE_/.test(id) && parseFloat(id.slice(3)) < 952), 'geen Lek bij Hagestein');
});

test('A10. Uitbreiding 08-12-2026: Lek, Hollandse IJssel, Beneden Merwede getij; Boven en Nieuwe Merwede ondergrens', () => {
  const net = laadNet(K), omg = laadMomentopname(K), P = net.atlas.punten;
  for (const id of ['LE_960.00', 'HY_5.00', 'BE_970.00']) assert.equal(P.get(id)?.kwaliteit, 'goed', id);
  for (const id of ['BO_957.00', 'NI_965.00']) {
    const p = P.get(id);
    assert.equal(p.kwaliteit, K.ATLAS_ONDERGRENS, id);
    assert.ok(p.qMin > 0 && p.perAfvoer > 0, `${id}: laagste afvoer en stroom per afvoer`);
    // ondergrens: bij lage afvoer stroomafwaarts (oplopende km), getij erbovenop
    assert.ok([...p.d, ...p.s].every(v => v > -15), `${id}: geen noemenswaardige stroom stroomopwaarts`);
    assert.ok(Math.max(...p.s) - Math.min(...p.s) > 10, `${id}: getijschommeling zichtbaar`);
  }
  // reis over de Nieuwe Merwede na de verwachting: atlas gebruikt en melding "ondergrens"
  const G = JSON.parse(lees('gegevens/plaatsen.json'));
  const van = K.plekOpNet(net, G.poorten.find(p => p.id === 'woudrichem').ll), naar = K.plekOpNet(net, G.plaatsen.find(p => p.id === 'biesbosch').ll);
  const r = K.rekenRoute(net, omg, schip('testschip_laag'), van, naar, omg.rmm.tot + 30 * UUR);
  assert.ok(!r.fout, r.fout);
  if (Object.keys(r.soorten).some(k => k.startsWith('onder:'))) assert.ok(r.waarschuwingen.some(w => /ondergrens/.test(w)), r.waarschuwingen.join(' | '));
  console.log(`    ${r.via?.join(' – ') || ''} ${Object.keys(r.soorten).filter(k => /:/.test(k)).join(', ')}`);
});

test('A7. Hoogwaters uit een reeks: maximum per getij, verfijnd met een parabool', () => {
  // verzonnen cosinusgetij (M2), top op een tijdstip tussen twee 10-minutenwaarden
  const t0 = Date.UTC(2026, 11, 1), dt = 10 * MIN, top = t0 + 7 * UUR + 3 * MIN, a = new Float32Array(6 * 24 * 4);
  for (let i = 0; i < a.length; i++) a[i] = Math.cos(2 * Math.PI * (t0 + i * dt - top) / PER);
  const h = K.hwUitReeks({ t0, dt, a });
  assert.ok(h.length >= 7);
  assert.ok(Math.abs(h[0].t - top) < 0.5 * MIN, `HW ${new Date(h[0].t).toISOString()}`);
  for (let i = 1; i < h.length; i++) assert.ok(Math.abs(h[i].t - h[i - 1].t - PER) < MIN);
});

test('A8. Vertrek t.o.v. HW Hoek van Holland: vóór/na HW, dichtstbijzijnde HW, tekst', () => {
  const astro = hw, verw = hw.map(x => ({ t: x.t + 7 * MIN, h: 1.1 }));
  const voor = K.hwRelatief(null, HW0 + 5 * PER - 65 * MIN, { astro, verw });
  assert.equal(voor.hw.t, HW0 + 5 * PER); assert.equal(voor.verw.t, HW0 + 5 * PER + 7 * MIN);
  assert.equal(K.hwTekst(voor.delta), '1:05 uur voor HW HvH');
  const na = K.hwRelatief(null, HW0 + 5 * PER + 40 * MIN, { astro, verw: [] });
  assert.equal(K.hwTekst(na.delta), '0:40 uur na HW HvH'); assert.equal(na.verw, null);
  assert.equal(K.hwTekst(0), 'op HW HvH');
  assert.equal(K.hwTekst(voor.delta, 'en'), '1:05 h before HW Hook of Holland');
  assert.equal(K.hwKort(voor.delta), '-1:05'); assert.equal(K.hwKort(na.delta), '+0:40'); assert.equal(K.hwKort(0), '0:00');
  // rond de wisseling: 6 u 12 min na het ene HW is het volgende HW dichterbij
  const wissel = K.hwRelatief(null, HW0 + 5 * PER + 6 * UUR + 14 * MIN, { astro, verw: [] });
  assert.equal(wissel.hw.t, HW0 + 6 * PER); assert.equal(K.hwTekst(wissel.delta), '6:11 uur voor HW HvH');
  assert.equal(K.hwRelatief(null, HW0 - DAG, { astro, verw: [] }), null);
});

test('A9. Route na het einde van de RWS-verwachting rekent met de atlas (Leuvehaven → Hoek van Holland)', () => {
  const net = laadNet(K), omg = laadMomentopname(K);
  const plaatsen = Object.fromEntries(JSON.parse(lees('gegevens/plaatsen.json')).plaatsen.map(p => [p.id, p]));
  const plek = id => K.plekOpNet(net, plaatsen[id].ll), hoog = schip('testschip_hoog');
  const na = omg.rmm.tot + 6 * UUR;
  const hwLijst = K.hwAstro(omg); assert.ok(hwLijst.length > 10, 'HW-reeks uit de momentopname');
  const r = K.rekenRoute(net, omg, hoog, plek('leuvehaven'), plek('hvh'), na);
  assert.ok(!r.fout, r.fout);
  assert.ok((r.soorten.atlas || 0) > 0.8 * r.afstand, `atlas over ${Math.round(r.soorten.atlas || 0)} van ${Math.round(r.afstand)} m`);
  assert.ok(r.waarschuwingen.some(w => /Nieuwe Waterweg\/Maasmond: grove schatting/.test(w)), r.waarschuwingen.join(' | '));
  // zonder atlas: zelfde reis zonder stroom
  const kaal = K.rekenRoute(laadNet(K, { atlas: false }), omg, hoog, plek('leuvehaven'), plek('hvh'), na);
  assert.ok((kaal.soorten.atlas || 0) === 0 && kaal.reistijd !== r.reistijd);
  // binnen de RWS-verwachting blijft de RWS-verwachting gelden
  const binnen = K.rekenRoute(net, omg, hoog, plek('leuvehaven'), plek('hvh'), omg.rmm.tot - 30 * UUR);
  assert.ok(!binnen.soorten.atlas, 'atlas gebruikt binnen de verwachting');
  console.log(`    na de verwachting: ${K.dagKlok(r.vertrek)} → ${K.dagKlok(r.aankomst)} (${K.duurTekst(r.reistijd)}), zonder stroom ${K.duurTekst(kaal.reistijd)}`);
});
