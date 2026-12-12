// Poorten en plaatsen langs de rivier (besluit Arjen 08-12-2026): tien vaste punten aan de rand van het gebied, met de klok mee
// vanaf Gouda; elk bereikbaar vanuit de Leuvehaven, en ook als vertrekpunt. Plaatsen langs de rivier van oost naar west.
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laadKern, laadNet, laadMomentopname, schip, lees } from './kern.mjs';

const K = laadKern(), net = laadNet(K), omg = laadMomentopname(K);
const G = JSON.parse(lees('gegevens/plaatsen.json'));
const plek = ll => K.plekOpNet(net, ll);
const leuvehaven = plek(G.plaatsen.find(p => p.id === 'leuvehaven').ll);
const hoog = schip('testschip_hoog'), t = K.lokaalNaarT(2026, 12, 8, 11 * 60);

test('29. Poorten: elf, met de klok mee vanaf Gouda, op het vaarwegennet en bereikbaar vanuit de Leuvehaven', () => {
  assert.deepEqual(G.poorten.map(p => p.id), ['gouda', 'schoonhoven', 'woudrichem', 'biesbosch', 'geertruidenberg', 'willemsdorp', 'volkerak', 'spui', 'voornsesluis', 'parksluizen', 'zee']);
  assert.deepEqual([...new Set(G.poorten.map(p => p.kant))], ['noord', 'oost', 'zuid', 'west']);
  // kompasrichting vanaf de Leuvehaven loopt op (met de klok mee vanaf Gouda)
  const L = G.plaatsen.find(p => p.id === 'leuvehaven').ll, k = Math.cos(51.9 * Math.PI / 180);
  const br = p => (Math.atan2((p.ll[0] - L[0]) * k, p.ll[1] - L[1]) * 180 / Math.PI + 360) % 360;
  const b0 = br(G.poorten[0]), rel = G.poorten.map(p => (br(p) - b0 + 360) % 360);
  assert.deepEqual(rel, [...rel].sort((a, b) => a - b), 'met de klok mee');
  for (const p of G.poorten) {
    const q = plek(p.ll);
    assert.ok(q.d < 150, `${p.naam}: ${Math.round(q.d)} m van de vaarweg`);
    const r = K.rekenRoute(net, omg, hoog, leuvehaven, q, t);
    assert.ok(!r.fout, `${p.naam}: ${r.fout}`);
    const terug = K.rekenRoute(net, omg, hoog, q, leuvehaven, t);
    assert.ok(!terug.fout, `${p.naam} → Leuvehaven: ${terug.fout}`);
  }
});

test('30. Plaatsen langs de rivier van oost naar west, met Boerengat, Schiedam en Vlaardingen; ook Hitland, Benedensas, Maurik; alle bereikbaar', () => {
  // de lijst is alfabetisch op plaatsnaam (het deel na de laatste komma, zonder haakjes); Rotterdam heet Rdam
  const plaats = p => p.naam.replace(/\([^)]*\)/g, '').split(',').pop().trim();
  const plaatsen = G.plaatsen.map(plaats);
  assert.deepEqual(plaatsen, [...plaatsen].sort((a, b) => a.localeCompare(b, 'nl')), 'alfabetisch op plaatsnaam');
  for (const id of ['boerengat', 'schiedam', 'vlaardingen', 'hitland', 'benedensas', 'maurik']) {
    const q = plek(G.plaatsen.find(p => p.id === id).ll);
    // Maurik: de jachthaven ligt in de plas, buiten het netwerk; de route eindigt op de Nederrijn bij de ingang
    assert.ok(q.d < (id === 'maurik' ? 500 : 300), `${id}: ${Math.round(q.d)} m van de vaarweg`);
    const r = K.rekenRoute(net, omg, hoog, leuvehaven, plek(G.plaatsen.find(p => p.id === id).ll), t);
    assert.ok(!r.fout, `${id}: ${r.fout}`);
  }
});

test('31. Op het Amer staat altijd voldoende water: geen dieptetoets, ook niet bij grote diepgang', () => {
  assert.ok(net.takken.filter(x => x.naam === 'Amer').every(x => x.bodem == null), 'Amer zonder bodem');
  const q = plek(G.poorten.find(p => p.id === 'geertruidenberg').ll);
  const r = K.rekenRoute(net, omg, { ...hoog, diepgang: 3.5 }, leuvehaven, q, t);
  assert.ok(!r.fout, r.fout);
  assert.ok(r.via?.includes?.('Amer') || r.trajecten.some(x => x.naam === 'Amer'), 'route over het Amer');
  assert.ok(!r.gebeurtenissen.some(g => g.soort === 'diepte' && g.naam === 'Amer'), 'geen diepte-melding op het Amer');
});
