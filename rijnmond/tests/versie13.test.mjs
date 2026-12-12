// Versie 1.3 (verzoek Arjen 07-12-2026): voormelding niet in de reistijd, speling onder bruggen op te geven,
// vaarwegen met ≥ 1 m kielspeling niet vermelden, tijdsvenster van doorvaart bij bruggen die bij hoogwater te laag zijn.
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laadKern, laadNet, laadMomentopname, schip, lees } from './kern.mjs';

const K = laadKern(), net = laadNet(K), omg = laadMomentopname(K), MIN = 60000, UUR = 3600000;
const plaatsen = Object.fromEntries(JSON.parse(lees('gegevens/plaatsen.json')).plaatsen.map(p => [p.id, p]));
const plek = id => K.plekOpNet(net, plaatsen[id].ll);
const hoog = schip('testschip_hoog');
// tests 17 en 19 hebben een schip nodig dat krap onder de Nieuwe Leuvebrug past (vaste waarde, los van het testschip)
const krap = { ...hoog, hoogte: 4.6 };
const L = (j, m, d, u, min = 0) => K.lokaalNaarT(j, m, d, u * 60 + min);
const nieuweLeuvebrug = r => r.gebeurtenissen.find(g => /^Nieuwe Leuvebrug$/.test(g.naam));

test('16. Voormelding telt niet mee in de reistijd; het aanvraagmoment staat erbij', () => {
  let gezien = 0;
  for (let u = 6; u < 30; u++) {
    const r = K.rekenRoute(net, omg, hoog, plek('leuvehaven'), plek('dordrecht'), L(2026, 12, 14, u));
    if (r.fout) continue;
    for (const g of r.gebeurtenissen.filter(g => g.status === 'opening' && !g.btOnbekend)) {
      const k = net.kunstwerken.find(x => x.id === g.id);
      assert.equal(g.tOpen, K.volgendeBediening(net, k.bt, g.tAan, 18 * UUR), `${g.naam}: opening zonder voormeldingswachttijd`);
      assert.equal(g.aanvragen, K.aanvraagMoment(g.voormelding, g.tOpen));
      if (g.voormelding?.min) gezien++;
    }
  }
  console.log(`    ${gezien} openingen met voormelding gezien`);
});

test('17. Speling onder bruggen: een brug past pas bij vrije hoogte ≥ doorvaarthoogte + speling', () => {
  let paar = null;
  for (let u = 0; u < 48 && !paar; u++) {
    const t = L(2026, 12, 14, 0) + u * 30 * MIN, r = K.rekenRoute(net, omg, krap, plek('leuvehaven'), plek('gouda'), t);
    const g = !r.fout && nieuweLeuvebrug(r);
    if (g?.status === 'past' && g.ruimte > 0 && g.ruimte < 0.3) paar = { t, g };
  }
  assert.ok(paar, 'een vertrek waarbij de Nieuwe Leuvebrug krap past');
  const marge = paar.g.ruimte + 0.05;
  const r2 = K.rekenRoute(net, omg, { ...krap, speling: marge }, plek('leuvehaven'), plek('gouda'), paar.t);
  const g2 = !r2.fout && nieuweLeuvebrug(r2);
  assert.ok(!g2 || g2.status !== 'past', 'met speling past hij niet meer zonder wachten of opening');
  const r0 = K.rekenRoute(net, omg, { ...krap, speling: 0 }, plek('leuvehaven'), plek('gouda'), paar.t);
  assert.equal(nieuweLeuvebrug(r0).ruimte, paar.g.ruimte, 'speling 0 = zoals voorheen; ruimte t.o.v. de doorvaarthoogte');
  console.log(`    ruimte ${Math.round(paar.g.ruimte * 100)} cm; met ${Math.round(marge * 100)} cm speling: ${g2 ? g2.status : r2.fout}`);
});

test('18. Vaarwegen met minstens 1 m kielspeling worden niet vermeld', () => {
  const tv = K.tijdvak(L(2026, 12, 16, 12)), g = { soort: 'diepte', naam: 'kreek', status: 'past' };
  assert.equal(K.brugRegel(net, omg, hoog, { ...g, ruimte: 1.2 }, tv).tonen, false);
  assert.equal(K.brugRegel(net, omg, hoog, { ...g, ruimte: 0.4 }, tv).tonen, true);
  assert.equal(K.brugRegel(net, omg, hoog, { ...g, status: 'onbekend' }, tv).tonen, true);
});

test('19. Brug te laag bij hoogwater: tijdsvenster waarin doorvaart zonder opening kan', () => {
  const { tijdvak, vensters } = K.vertrekVensters(net, omg, krap, plek('leuvehaven'), plek('gouda'), L(2026, 12, 14, 12));
  const v = vensters[0], nl = K.relevanteGebeurtenissen(net, omg, krap, v.route, tijdvak).tonen.find(g => /^Nieuwe Leuvebrug$/.test(g.naam));
  assert.ok(nl.regel.spelingHW < 0 && nl.regel.venster, 'venster bij een brug die bij hoogwater te laag is');
  const { van, tot } = nl.regel.venster, k = net.kunstwerken.find(x => x.id === nl.id), hRef = k.hDicht ?? k.hVast;
  assert.ok(van <= tot);
  for (const t of [van, tot, (van + tot) / 2 - ((van + tot) / 2) % K.STAP]) assert.ok(hRef - K.waterOp(net, omg, k, t).h >= krap.hoogte, 'past binnen het venster');
  assert.ok(hRef - K.waterOp(net, omg, k, tot + K.STAP).h < krap.hoogte, 'na het venster past hij niet');
  console.log(`    Nieuwe Leuvebrug, passage ${K.dagKlok(nl.tAan)}: doorvaart zonder opening ${K.dagKlok(van)}–${K.klok(tot)}`);
});

test('20. Bekende schepen: lijst met namen (en gegevens als bekend), geen eigenaren', () => {
  const o = JSON.parse(lees('gegevens/schepen.json'));
  assert.equal(o.formaat, 'rijnmond-schepen/1');
  assert.ok(o.schepen.length >= 11);
  assert.equal(new Set(o.schepen.map(s => s.naam.toLowerCase())).size, o.schepen.length, 'geen dubbele namen');
  const velden = new Set(['naam', 'doorvaarthoogte_m', 'doorvaarthoogte_gestreken_m', 'diepgang_m', 'lengte_m', 'breedte_m', 'snelheid_kn']);
  for (const s of o.schepen) for (const k of Object.keys(s)) assert.ok(velden.has(k), `${s.naam}: onbekend veld ${k} (geen eigenaren)`);
  // eigen schepen van Arjen staan er niet in (besluit 09-12-2026): de lijst is op alfabet
  const namen = o.schepen.map(s => s.naam);
  assert.deepEqual(namen, [...namen].sort((a, b) => a.localeCompare(b, 'nl')), 'op alfabet');
});

// regel (07-12-2026): een zijtak (Rietbaan, Bakkerskil) wint alleen als hij echt sneller is dan de route zonder hem,
// met meer dan de wisselstraf (2 min per extra wissel)
function zijtakRegel(schip, r, t, naar, kop) {
  if (!r.trajecten.some(x => /Rietbaan|Bakkerskil/.test(x.naam))) return;
  const zonder = K.rekenRoute(net, omg, schip, plek('leuvehaven'), plek(naar), t, { verbodenTakken: new Set(net.takken.filter(x => /^(Rietbaan|Bakkerskil)$/.test(x.naam)).map(x => x.i)) });
  assert.ok(!zonder.fout && zonder.reistijd - r.reistijd > 2 * MIN, `${kop}: zijtak wint maar ${((zonder.reistijd - r.reistijd) / MIN).toFixed(1)} min`);
}

test('21. Gelijkwaardige routes: de route met de minste vaarwegen (geen zijtak Rietbaan of Bakkerskil voor een paar minuten)', () => {
  const laag = schip('testschip_laag');
  for (const u of [8, 10, 12, 18]) {
    const t = L(2026, 12, 15, u);
    const nd = K.rekenRoute(net, omg, laag, plek('leuvehaven'), plek('dordrecht'), t);
    zijtakRegel(laag, nd, t, 'dordrecht', `${u}:00 naar Dordrecht`);
    const sh = K.rekenRoute(net, omg, laag, plek('leuvehaven'), plek('schoonhoven'), t);
    zijtakRegel(laag, sh, t, 'schoonhoven', `${u}:00 naar Schoonhoven`);
  }
});

test('22. Aanvraagtermijnen uit de toelichting: woorden, streepjes, dagen, werkdagen en bijzondere transporten', () => {
  const vm = note => K.voormelding({ bedientijden: [{ note, perioden: [] }] }, 0, null);
  const gevallen = [
    ['Verzoeken voor openingen dienen drie uur van tevoren gericht te worden aan de Verkeerspost.', 180],
    ['Alleen op afroep, 2-uur tevoren aanvragen via de VMC.', 120],
    ['Alleen op afroep, 24-uur tevoren aanvragen op tel.', 1440],
    ['Openingen dienen minimaal een half uur van tevoren aangevraagd te worden.', 30],
    ['Bediening dient één uur van tevoren aangevraagd te worden.', 60],
    ['20 minuten vóór de verwachte passagetijd een verzoek tot opening doorgeven.', 20],
    ['30 minuten voormelding via marifoon.', 30],
    ['Minimaal 7 dagen van te voren aanvragen bij de brugbeheerder.', 7 * 1440],
    ['Bijzondere transporten dienen ten minste 14 DAGEN van tevoren aangevraagd te zijn.', 0],
    ['Alleen op afroep, aanvragen op tel. 0152-000000.', 0]
  ];
  for (const [n, min] of gevallen) assert.equal(vm(n).min, min, n);
  const dag = vm('Op afroep melden uiterlijk 1 dag vooraf, voor 16:00.');
  assert.deepEqual([dag.dagen, dag.voor, !!dag.werkdag], [1, 960, false]);
  const wd = vm('Aanvraag op voorafgaande werkdag tussen 09:00-16:00.');
  assert.deepEqual([wd.dagen, wd.voor, wd.werkdag], [1, 960, true]);
  const u24 = vm('Bediening voor beroepsvaart, aanvragen 24 uur van tevoren vóór 16.00u via 14 0348.');
  assert.deepEqual([u24.dagen, u24.voor], [1, 960]);
  // opening maandag 14-12 10:00: een dag vooraf vóór 16:00 = zondag 16:00; de voorafgaande werkdag = vrijdag 16:00
  const t = L(2026, 12, 21, 10);
  assert.equal(K.aanvraagMoment(dag, t), L(2026, 12, 20, 16));
  assert.equal(K.aanvraagMoment(wd, t), L(2026, 12, 18, 16));
  assert.equal(K.aanvraagMoment(vm('drie uur van tevoren'), t), L(2026, 12, 21, 7));
  // in het netwerk: veel meer objecten met een herkende termijn dan de 94 van eerst
  const tt = L(2026, 12, 15, 12), bediend = net.kunstwerken.filter(k => k.bt != null && (k.beweegbaar || k.soort === 'sluis'));
  // (sinds 08-12-2026 telt een vaste opening, zoals de Spoorbrug Dordrecht om 12:00, niet meer mee: daar geldt de termijn niet)
  const n = bediend.filter(k => { const v = K.voormelding(net, k.bt, tt); return v.min > 0 || v.vast; }).length;
  assert.ok(n >= 130, n + ' objecten met aanvraagtermijn of vaste opening');
  console.log('    ' + n + ' van ' + bediend.length + ' bediende objecten met een herkende aanvraagtermijn');
});

test('23. Op afroep zonder termijn: geen aanvraagmoment, wel herkend (ook uit de toelichting bij een bedienregel)', () => {
  const vm = (note, regelNote) => K.voormelding({ bedientijden: [{ note, perioden: [{ van: '0101', tot: '1231', regels: [{ van: 0, tot: 1439, dagen: '1111111', feest: 1, advies: 'VERZ', note: regelNote }] }] }] }, 0, L(2026, 12, 16, 12));
  const a = vm('Alleen op afroep, aanvragen op tel. 0152-000000.');
  assert.deepEqual([a.min, a.afroep], [0, true]);
  const b = vm(null, 'Alleen op afroep, 24-uur tevoren aanvragen op tel. 06-00000000 (antwoordapparaat).');
  assert.deepEqual([b.min, b.dagen, !!b.afroep], [1440, 1, false], 'met termijn: geen afroep-melding maar een aanvraagmoment');
  assert.equal(vm('Bediening op verzoek via marifoon kanaal 20.').afroep, undefined);
});

test('19b. Brug te laag bij het komende hoogwater: eerstvolgende passage daarna', () => {
  let gezien = 0;
  for (let u = 6; u < 30 && !gezien; u += 2) {
    const tv = K.tijdvak(L(2026, 12, 14, 12)), r = K.rekenRoute(net, omg, krap, plek('leuvehaven'), plek('gouda'), L(2026, 12, 14, u));
    if (r.fout) continue;
    const g = nieuweLeuvebrug(r); if (!g) continue;
    const regel = K.brugRegel(net, omg, krap, g, tv); if (!regel.volgende) continue;
    const k = net.kunstwerken.find(x => x.id === g.id), hRef = k.hDicht ?? k.hVast, past = t => hRef - K.waterOp(net, omg, k, t).h >= krap.hoogte;
    assert.ok(regel.dvhNa < krap.hoogte, 'alleen als de brug bij het komende hoogwater te laag is');
    assert.ok(regel.volgende > regel.hwNa.t && past(regel.volgende), 'na het hoogwater en de brug past');
    assert.ok(!past(regel.volgende - K.STAP), 'het eerste moment');
    gezien++;
  }
  assert.ok(gezien, 'minstens één vertrek met een eerstvolgende passage');
});

test('17b. Schrikhoogte: stil water (vast peil) en getijdewater apart', () => {
  const stil = net.kunstwerken.find(k => k.ref === 'KP'), getij = net.kunstwerken.find(k => k.ref === 'NAP' && (k.station != null || k.rmmH != null));
  assert.ok(stil && getij, 'beide soorten bruggen in het netwerk');
  const s = { ...hoog, schrik: { stil: 0.1, getij: 0.3 } };
  assert.equal(K.spelingBij(s, stil), 0.1);
  assert.equal(K.spelingBij(s, getij), 0.3);
  assert.equal(K.spelingBij({ ...hoog, speling: 0.2 }, getij), 0.2, 'zonder schrikhoogte telt de speling');
  assert.equal(K.spelingBij(hoog, getij), 0);
  // met schrikhoogte op getijdewater past de Nieuwe Leuvebrug later of niet zonder wachten
  const t = L(2026, 12, 14, 12), r0 = K.rekenRoute(net, omg, krap, plek('leuvehaven'), plek('gouda'), t);
  const r1 = K.rekenRoute(net, omg, { ...krap, schrik: { stil: 0, getij: 0.5 } }, plek('leuvehaven'), plek('gouda'), t);
  const g0 = nieuweLeuvebrug(r0), g1 = nieuweLeuvebrug(r1);
  if (g0?.status === 'past' && g0.ruimte < 0.5) assert.ok(!g1 || g1.status !== 'past' || g1.tAan !== g0.tAan, 'met 50 cm schrikhoogte past hij niet meer zonder meer');
});
