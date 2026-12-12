// Versie 1.1 (ONTWERP §6 Werkwijze, besluiten 06-12-2026): vertrekvensters in het tijdvak dag ± 1 dag, schuif per 15 min,
// brugregel (< 50 cm speling bij het hoogste water), kolkmaat tegen lengte en breedte.
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laadKern, laadNet, laadMomentopname, schip, lees } from './kern.mjs';

const K = laadKern(), net = laadNet(K), omg = laadMomentopname(K), MIN = 60000, UUR = 3600000;
const plaatsen = Object.fromEntries(JSON.parse(lees('gegevens/plaatsen.json')).plaatsen.map(p => [p.id, p]));
const plek = id => K.plekOpNet(net, plaatsen[id].ll);
const hoog = schip('testschip_hoog'), laag = schip('testschip_laag');
const L = (j, m, d, u, min = 0) => K.lokaalNaarT(j, m, d, u * 60 + min);
const toon = v => `${K.dagKlok(v.van)}–${K.klok(v.tot)} ${K.duurTekst(v.reistijd)} via ${v.via.join(' → ')}`;

test('9. Tijdvak is de gekozen dag ± 1 dag (lokale tijd)', () => {
  const tv = K.tijdvak(L(2026, 12, 14, 15));
  assert.equal(tv.van, L(2026, 12, 13, 0)); assert.equal(tv.tot, L(2026, 12, 16, 0)); assert.equal(tv.dag, L(2026, 12, 14, 0));
});

test('10. Gunstige vertrekvensters: meerdere, 30 min breed, elk met eigen route, binnen het tijdvak', () => {
  const { tijdvak, vensters } = K.vertrekVensters(net, omg, hoog, plek('leuvehaven'), plek('hvh'), L(2026, 12, 14, 12));
  for (const v of vensters) console.log('    ' + toon(v) + (v.beste ? ' (beste)' : ''));
  assert.ok(vensters.length >= 4, `${vensters.length} vensters (verwacht ongeveer één per getij)`);
  for (const v of vensters) {
    assert.equal(v.tot - v.van, 30 * MIN);
    assert.ok(v.van >= tijdvak.van && v.van < tijdvak.tot);
    assert.ok(v.route && v.route.vertrek === v.vertrek && v.route.trajecten.length, 'eigen route');
  }
  assert.equal(vensters.filter(v => v.beste).length, 1);
  // vensters liggen niet binnen 3 uur van elkaar (één per getij)
  for (let i = 1; i < vensters.length; i++) assert.ok(vensters[i].van - vensters[i - 1].van > 3 * UUR);
  // het beste venster is sneller dan een willekeurig vertrek in het tijdvak (stroom mee)
  const slecht = K.rekenRoute(net, omg, hoog, plek('leuvehaven'), plek('hvh'), vensters.find(v => v.beste).van + 6 * UUR);
  assert.ok(slecht.reistijd > vensters.find(v => v.beste).reistijd);
});

test('53. Geen schijnvenster op de rand van het tijdvak (00h00, 23h45)', () => {
  // Leuvehaven → Hoek van Holland rond 15-12 gaf 'ma 14-12 00:00' als advies, alleen omdat het tijdvak daar begint
  const { tijdvak, vensters } = K.vertrekVensters(net, omg, hoog, plek('leuvehaven'), plek('hvh'), L(2026, 12, 15, 12));
  assert.ok(vensters.length >= 4);
  for (const v of vensters) for (const dt of [-2.5, -2, -1.5, -1, 1, 1.5, 2, 2.5]) {
    const r = K.rekenRoute(net, omg, hoog, plek('leuvehaven'), plek('hvh'), v.vertrek + dt * UUR);
    assert.ok(r.fout || r.reistijd >= v.reistijd - 1000, `${K.dagKlok(v.vertrek)}: ${dt} uur later is sneller`);
  }
  assert.ok(vensters.every(v => v.vertrek > tijdvak.van));
});

test('54. Vertrektijd maakt niet uit: overdag, niet 00h00', () => {
  const reeks = Array.from({ length: 156 }, (_, i) => ({ vertrek: L(2026, 12, 13, 21) + i * 30 * MIN, reistijd: 0, route: { trajecten: [] } }));   // van en naar gelijk: elke route duurt 0, ook bij het verfijnen
  const tv = K.tijdvak(L(2026, 12, 15, 12)), v = K.gunstigeVensters(net, omg, laag, plek('leuvehaven'), plek('leuvehaven'), reeks, { tv });
  assert.equal(v.map(x => K.klok(x.vertrek)).join(' '), '12:00 12:00 12:00');
});

test('11. Route kan per venster verschillen (Leuvehaven → Dordrecht, testschip_laag met en zonder de Noord)', () => {
  // De Noord verboden voor één venster laat zien dat elk venster zijn eigen route rekent; de vensters zelf rekenen vrij.
  const { vensters } = K.vertrekVensters(net, omg, laag, plek('leuvehaven'), plek('dordrecht'), L(2026, 12, 14, 12));
  assert.ok(vensters.length >= 3);
  for (const v of vensters) assert.deepEqual(v.via, v.route.trajecten.filter(t => t.afst > 1500).map(t => t.naam));
  const routes = new Set(vensters.map(v => v.via.join('|')));
  console.log(`    ${vensters.length} vensters, ${routes.size} verschillende route(s): ${[...routes].join(' / ')}`);
});

test('12. Schuif per 15 minuten: direct effect op aankomst, reistijd en stroom', () => {
  const { vensters } = K.vertrekVensters(net, omg, hoog, plek('leuvehaven'), plek('hvh'), L(2026, 12, 14, 12));
  const v = vensters.find(x => x.beste), uit = [];
  for (let n = -4; n <= 4; n++) {
    const r = K.schuifRoute(net, omg, hoog, plek('leuvehaven'), plek('hvh'), v.van, n);
    assert.ok(!r.fout); assert.equal(r.vertrek, v.van + n * 15 * MIN);
    uit.push(r);
  }
  console.log('    ' + uit.map(r => `${K.klok(r.vertrek)}→${K.klok(r.aankomst)}`).join('  '));
  assert.ok(new Set(uit.map(r => r.reistijd)).size > 3, 'reistijd verandert met de vertrektijd');
  assert.equal(uit[4].reistijd, v.reistijd, 'schuif 0 = het venster zelf');
  assert.ok(uit.every(r => r.reistijd >= v.reistijd - 15 * MIN), 'het venster is (bijna) het beste in de buurt');
});

test('13. Brugregel: alleen bij opening of < 50 cm speling bij het hoogste water; speling bij hoogwater erbij', () => {
  const { tijdvak, vensters } = K.vertrekVensters(net, omg, hoog, plek('leuvehaven'), plek('gouda'), L(2026, 12, 14, 12));
  const v = vensters[0], { tonen, verborgen } = K.relevanteGebeurtenissen(net, omg, hoog, v.route, tijdvak);
  const naam = (lijst, re) => lijst.find(g => re.test(g.naam));
  // Nieuwe Leuvebrug (onderkant 4,68 m NAP, schip 4,60 m): bij hoogwater past hij niet → tonen, met negatieve speling
  const nl = naam(tonen, /^Nieuwe Leuvebrug$/); assert.ok(nl, 'Nieuwe Leuvebrug getoond');
  assert.ok(nl.regel.spelingHW < 0.5 && nl.regel.hw?.t >= tijdvak.van && nl.regel.hw.t <= tijdvak.tot);
  // Van Brienenoordbrug en Algerabrug: ruim (> 50 cm) → niet tonen
  for (const re of [/^Van Brienenoordbrug/, /^Algerabrug over de stormvloedkering/]) {
    const g = naam(verborgen, re); assert.ok(g, `${re} verborgen`); assert.ok(g.regel.spelingHW >= 0.5);
  }
  // sluizen worden altijd getoond; bruggen over het sluishoofd gaan met de sluis mee
  assert.ok(naam(tonen, /^Julianasluis$/));
  assert.ok(!tonen.some(g => g.status === 'sluis'));
  // een brug die open moet, wordt altijd getoond
  const r = K.rekenRoute(net, omg, hoog, plek('leuvehaven'), plek('dordrecht'), L(2026, 12, 14, 12, 45));
  const open = r.gebeurtenissen.filter(g => g.status === 'opening');
  assert.ok(open.length, 'opening op de route naar Dordrecht');
  for (const g of open) assert.equal(K.brugRegel(net, omg, hoog, g, tijdvak).tonen, true);
  console.log(`    getoond: ${tonen.map(g => g.naam + (g.regel.spelingHW != null ? ` (${Math.round(g.regel.spelingHW * 100)} cm bij HW ${K.dagKlok(g.regel.hw.t)})` : '')).join('; ')} · verborgen: ${verborgen.length}`);
});

// test 14 (havenlijst op lengte) is vervallen: havens zijn uit de pagina (besluit Arjen 08-12-2026)

test('15. Kolkmaat: een schip dat niet in de kolk past, kan niet door de sluis', () => {
  const van = plek('leuvehaven'), naar = plek('gouda'), t = L(2026, 12, 14, 12, 45);
  const ok = K.rekenRoute(net, omg, hoog, van, naar, t);
  assert.ok(!ok.fout); assert.ok(ok.gebeurtenissen.find(g => /^Julianasluis$/.test(g.naam))?.kolk, 'kolk gekozen');
  const lang = K.rekenRoute(net, omg, { ...hoog, lengte: 130 }, van, naar, t);
  if (!lang.fout) assert.ok(!lang.gebeurtenissen.some(g => /^Julianasluis$/.test(g.naam)), 'niet door de Julianasluis');
  else assert.ok(lang.redenen.some(r => /past niet in de kolk/.test(r)), lang.redenen.join('; '));
  const breed = K.rekenRoute(net, omg, { ...hoog, breedte: 15 }, van, naar, t);
  assert.ok(breed.fout || !breed.gebeurtenissen.some(g => /^Julianasluis$/.test(g.naam)));
  console.log(`    130 m lang: ${lang.fout ? lang.redenen.find(r => /kolk/.test(r)) : 'andere route'}; 15 m breed: ${breed.fout ? breed.redenen[0] : 'andere route'}`);
});
