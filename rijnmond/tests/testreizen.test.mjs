// De vaste testreizen (CLAUDE.md). Ze rekenen met tests/momentopname.json: echte RWS-gegevens van één moment
// (modelrun Rijn-Maasmonding, metingen, verwachting en astronomisch getij), zodat de uitkomst vast ligt.
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laadKern, laadNet, laadMomentopname, schip, lees } from './kern.mjs';

const K = laadKern(), net = laadNet(K), omg = laadMomentopname(K);
const plaatsen = Object.fromEntries(JSON.parse(lees('gegevens/plaatsen.json')).plaatsen.map(p => [p.id, p]));
const plek = id => { const p = plaatsen[id] || EXTRA[id]; return { ...p, ...K.plekOpNet(net, p.ll) }; };
const EXTRA = {
  buizengat: { naam: 'Buizengat (achter de Buizengatbrug)', ll: [4.5150, 51.91840] },
  hardenhoek: { naam: 'Werkendam, Gat van den Hardenhoek', ll: [4.763552, 51.778183] }
};
const hoog = schip('testschip_hoog'), laag = schip('testschip_laag');
const L = (j, m, d, u, min = 0) => K.lokaalNaarT(j, m, d, u * 60 + min);   // lokale tijd
const gebeurtenis = (r, re) => r.gebeurtenissen.filter(g => re.test(g.naam));
const gemStroom = r => r.trajecten.reduce((s, t) => s + t.stroomSom, 0) / r.afstand / K.KN;   // kn, + = mee
const toon = r => `${K.dagKlok(r.vertrek)} → ${K.dagKlok(r.aankomst)} (${K.duurTekst(r.reistijd)})`;

test('1. Leuvehaven → Gouda (Julianasluis), testschip_hoog', () => {
  const r = K.rekenRoute(net, omg, hoog, plek('leuvehaven'), plek('gouda'), L(2026, 12, 14, 9));
  assert.ok(!r.fout, r.fout);
  for (const naam of [/^Nieuwe Leuvebrug$/, /^Algerabrug/]) {
    const g = gebeurtenis(r, naam); assert.ok(g.length, `${naam} niet op de route`);
    for (const x of g) { assert.notEqual(x.status, 'onbekend', `${x.naam} niet beoordeeld`); assert.ok(x.water || x.status === 'sluis', `${x.naam}: geen waterstand`); }
  }
  const s = gebeurtenis(r, /^Julianasluis$/)[0]; assert.ok(s, 'Julianasluis niet op de route');
  assert.equal(K.bediend(net, net.kunstwerken.find(k => k.naam === 'Julianasluis').bt, s.tBediening), true, 'schutting buiten de bedientijd');
  // op zondag (winter) wordt de Julianasluis niet bediend: dan moet er gewacht worden tot maandag
  const zo = K.rekenRoute(net, omg, hoog, plek('leuvehaven'), plek('gouda'), L(2026, 12, 13, 10));
  const wacht = gebeurtenis(zo, /Julianasluis/).reduce((s, g) => s + (g.wacht || 0), 0);   // sluis en bruggen over de sluishoofden
  assert.ok(wacht > 6 * 3600e3, 'op zondag geen wachttijd bij de Julianasluis');
  console.log('   ', toon(r), '| zondag:', toon(zo), `wacht ${K.duurTekst(wacht)}`);
});

test('2. Leuvehaven → Hoek van Holland en terug: met de stroom mee is sneller', () => {
  for (const [a, b] of [['leuvehaven', 'hvh'], ['hvh', 'leuvehaven']]) {
    const reeks = K.vertrekReeks(net, omg, hoog, plek(a), plek(b), L(2026, 12, 14, 6), 24, 30).filter(x => x.route);
    assert.ok(reeks.length > 30);
    const snel = reeks.reduce((m, x) => x.reistijd < m.reistijd ? x : m), traag = reeks.reduce((m, x) => x.reistijd > m.reistijd ? x : m);
    assert.ok(gemStroom(snel.route) > 0, `snelste vertrek ${a}→${b} heeft de stroom niet mee`);
    assert.ok(gemStroom(traag.route) < gemStroom(snel.route));
    assert.ok(snel.reistijd < traag.reistijd);
    console.log(`    ${a} → ${b}: snelst ${toon(snel.route)} stroom ${K.komma(gemStroom(snel.route), 2)} kn; traagst ${toon(traag.route)} stroom ${K.komma(gemStroom(traag.route), 2)} kn`);
  }
});

test('3. Eiland van Maurik → Leuvehaven: sluis Hagestein, van peil naar getij', () => {
  const r = K.rekenRoute(net, omg, hoog, plek('maurik'), plek('leuvehaven'), L(2026, 12, 15, 8));
  assert.ok(!r.fout, r.fout);
  const s = gebeurtenis(r, /^Sluis Hagestein$/)[0]; assert.ok(s, 'sluis Hagestein niet op de route');
  const boven = r.trajecten.filter(t => t.t1 <= s.tAan), beneden = r.trajecten.filter(t => t.t0 >= s.tAf);
  assert.ok(boven.length && beneden.length);
  // boven Hagestein: rivierstroom uit de verwachting van de bovenrivieren (gestuwd, dus bijna stil en nooit echt tegen), geen atlas
  const som = k => boven.reduce((m, t) => m + (t.soorten[k] || 0), 0);
  assert.ok(som('verwachting') > 15000, `boven Hagestein maar ${som('verwachting')} m met de RWS-verwachting`);
  assert.equal(som('atlas') + som('geen'), 0, 'boven Hagestein stroomatlas of ontbrekende stroom');
  assert.ok(boven.every(t => t.stroomKn > -0.1 && t.stroomKn < 1.5), 'stroom boven Hagestein: ' + boven.map(t => `${t.naam} ${t.stroomKn.toFixed(2)}`).join(', '));
  assert.ok(r.trajecten.filter(t => /^Voorhavens Sluiscomplex/.test(t.naam)).every(t => !t.soorten.verwachting), 'rivierstroom in de voorhaven van een sluis');
  // ongestuwd: op de Waal stroomaf duidelijk mee, stroomop tegen
  const nijmegen = K.plekOpNet(net, [5.862, 51.853]), tiel = K.plekOpNet(net, [5.437, 51.883]), waal = (a, b) => gemStroom(K.rekenRoute(net, omg, hoog, a, b, r.vertrek));
  assert.ok(waal(nijmegen, tiel) > 0.5 && waal(tiel, nijmegen) < -0.5, 'Waal: stroomaf mee, stroomop tegen');
  assert.ok(beneden.some(t => (t.soorten.verwachting || 0) > 10000), 'beneden Hagestein ontbreekt de getijstroom');
  const bruggenBeneden = r.gebeurtenissen.filter(g => g.soort === 'brug' && g.tAan > s.tAf && g.water);
  assert.ok(bruggenBeneden.every(g => ['verwachting', 'gemeten'].includes(g.water.soort)), 'waterstand beneden Hagestein niet uit de getijverwachting');
  console.log('   ', toon(r), '| Hagestein', K.klok(s.tAan), s.status);
});

test('4. Leuvehaven → Dordrecht: routekeuze tussen de Noord en de Oude Maas', () => {
  const { hoofd, alternatieven } = K.routeMetAlternatieven(net, omg, hoog, plek('leuvehaven'), plek('dordrecht'), L(2026, 12, 15, 10));
  assert.ok(!hoofd.fout, hoofd.fout);
  const via = r => r.via.includes('Noord') ? 'Noord' : r.via.includes('Oude Maas') ? 'Oude Maas' : '?';
  const ander = alternatieven.find(a => via(a) !== via(hoofd));
  assert.ok(['Noord', 'Oude Maas'].includes(via(hoofd)));
  assert.ok(ander, 'geen alternatief via de andere rivier');
  assert.ok(hoofd.aankomst <= ander.aankomst);
  console.log(`    via ${via(hoofd)} ${toon(hoofd)}; via ${via(ander)} ${toon(ander)}`);
});

test('5. testschip_laag naar de thuishaven achter de Kleine Parksluis', () => {
  const r = K.rekenRoute(net, omg, laag, plek('leuvehaven'), plek('coolhaven'), L(2026, 12, 15, 11));
  assert.ok(!r.fout, r.fout);
  const b = gebeurtenis(r, /^Parkhavenbrug$/)[0]; assert.ok(b, 'Parkhavenbrug niet op de route');
  const k = net.kunstwerken.find(x => x.naam === 'Parkhavenbrug');
  assert.equal(k.hVast, 4.2, 'vaste overspanning Kleine Parksluis 4,20 m NAP');
  assert.equal(b.status, 'past');
  assert.ok(/Nieuwe Maas|Rotterdam/.test(b.water.bron), 'waterstand niet van de Nieuwe Maas: ' + b.water.bron);
  assert.ok(Math.abs(b.ruimte - (4.2 - b.water.h - laag.hoogte)) < 0.005);
  assert.ok(gebeurtenis(r, /^Parksluizen$/).length, 'Parksluizen niet op de route');
  // bij een denkbeeldige doorvaarthoogte van 4,40 m past het schip alleen bij laag water: wachten op het getij
  const r2 = K.rekenRoute(net, omg, { ...laag, hoogte: 4.4 }, plek('leuvehaven'), plek('coolhaven'), L(2026, 12, 15, 11));
  const b2 = gebeurtenis(r2, /^Parkhavenbrug$/)[0];
  assert.ok(b2 && (b2.status === 'getij' || b2.status === 'opening' || b2.status === 'past'));
  console.log(`    ${toon(r)} | Parkhavenbrug ${Math.round(b.ruimte * 100)} cm ruimte (water ${K.komma(b.water.h, 2)} m NAP, ${b.water.soort}) | bij 4,40 m: ${b2.status}`);
});

test('6. Aankomen vóór sluitingstijd van een sluis → laatste vertrektijd', () => {
  const uiterlijk = L(2026, 12, 19, 18, 30);   // zaterdag: Julianasluis bediend tot 18:30
  const r = K.laatsteVertrek(net, omg, hoog, plek('leuvehaven'), plek('gouda'), uiterlijk);
  assert.ok(!r.fout, r.fout);
  assert.ok(r.route.aankomst <= uiterlijk);
  assert.ok(gebeurtenis(r.route, /^Julianasluis$/).length);
  const later = K.rekenRoute(net, omg, hoog, plek('leuvehaven'), plek('gouda'), r.vertrek + 30 * K.MIN);
  assert.ok(later.fout || later.aankomst > uiterlijk, '30 min later vertrekken haalt het ook nog');
  console.log(`    uiterlijk ${K.dagKlok(uiterlijk)}: laatste vertrek ${K.dagKlok(r.vertrek)} → ${K.dagKlok(r.route.aankomst)}; 30 min later → ${later.fout ? later.fout : K.dagKlok(later.aankomst)}`);
});

test('7. Biesbosch met diepgang: een kreek die bij te weinig water dicht is', () => {
  const diep = { ...hoog, diepgang: 1.9 };
  let dicht = 0, open = 0, voorbeeld;
  for (let u = 0; u < 24; u++) {
    const r = K.rekenRoute(net, omg, diep, plek('dordrecht'), plek('hardenhoek'), L(2026, 12, 16, u));
    if (r.fout) { assert.ok(r.ondiep.length, 'geen route om een andere reden dan diepgang: ' + r.redenen); dicht++; voorbeeld ||= r.ondiep.find(o => /Hardenhoek/.test(o.naam)) || r.ondiep[0]; }
    else { open++; assert.ok(r.gebeurtenissen.some(g => g.soort === 'diepte' && g.ruimte >= 0)); }
  }
  assert.ok(dicht > 0, 'kreek nooit dicht');
  assert.ok(open > 0, 'kreek nooit open');
  // zonder diepgang (buiten de Biesbosch telt die niet) is de kreek altijd open
  assert.ok(!K.rekenRoute(net, omg, { ...hoog, diepgang: null }, plek('dordrecht'), plek('hardenhoek'), L(2026, 12, 16, 3)).fout);
  console.log(`    diepgang 1,90 m: ${open} uur open, ${dicht} uur dicht (bv. ${voorbeeld.naam}: ${K.komma(voorbeeld.diepte, 2)} m om ${K.dagKlok(voorbeeld.t)})`);
});

test('8. Brug zonder bekende gegevens → "onbekend, zelf controleren"', () => {
  const r = K.rekenRoute(net, omg, hoog, plek('leuvehaven'), plek('buizengat'), L(2026, 12, 15, 10));
  assert.ok(!r.fout, r.fout);
  const b = gebeurtenis(r, /^Buizengatbrug$/)[0]; assert.ok(b, 'Buizengatbrug niet op de route');
  assert.equal(b.status, 'onbekend');
  assert.ok(r.waarschuwingen.some(w => /Buizengatbrug: onbekend, zelf controleren/.test(w)));
});
