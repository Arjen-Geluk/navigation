// Dekking van de stroom: het kaartje op Uitleg moet hetzelfde zeggen als waarmee de route rekent (stroomOp).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laadKern, laadNet, laadMomentopname, schip, lees } from './kern.mjs';

const K = laadKern(), net = laadNet(K), omg = laadMomentopname(K), UUR = 3600000;

test('45. Dekking klopt met stroomOp: binnen de verwachting en erna, per vak van elke tak', () => {
  const na = omg.rmm.tot + 6 * UUR, tel = {};
  for (const t of net.takken) for (let k = 0; k < t.stroom.length; k++) {
    const s = (k + 0.5) * t.L / t.stroom.length, d = K.dekkingOp(net, omg, t, s);
    const nu = K.stroomOp(net, omg, t, s, omg.nu + UUR).soort, later = K.stroomOp(net, omg, t, s, na).soort;
    tel[d.soort] = (tel[d.soort] || 0) + 1;
    assert.equal(later === 'atlas', d.soort === 'lang', `${t.naam}: na de verwachting ${later}, dekking ${d.soort}`);
    if (d.soort === 'rmm' || d.soort === 'rivieren') {
      assert.equal(nu, 'verwachting', t.naam);
      assert.equal(K.stroomOp(net, omg, t, s, d.tot + UUR).soort, 'geen', `${t.naam}: stroom na het einde van de verwachting`);
    }
    if (d.soort === 'geen') assert.notEqual(nu, 'verwachting', t.naam);
  }
  for (const s of ['lang', 'rmm', 'rivieren', 'geen']) assert.ok(tel[s] > 0, `geen enkel vak "${s}"`);
});

test('46. Dekking per laag: de lagen samen zijn het hele netwerk; bekende vaarwegen in de goede laag', () => {
  const l = K.stroomDekking(net, omg), km = Object.values(l).reduce((s, x) => s + x.km, 0), totaal = net.takken.reduce((s, t) => s + t.L, 0) / 1000;
  assert.ok(Math.abs(km - totaal) < 0.01 * totaal, `${km} km in de lagen, ${totaal} km netwerk`);
  assert.ok(l.rmm.tot > omg.nu && l.rivieren.tot > omg.nu && l.geen.tot === null);
  for (const x of Object.values(l)) assert.ok(x.lijnen.every(p => p.length >= 2));
  const bij = ll => { const p = K.plekOpNet(net, ll); return K.dekkingOp(net, omg, net.takken[p.tak], p.s).soort; };
  assert.equal(bij([4.48, 51.905]), 'lang', 'Nieuwe Maas, Rotterdam');
  assert.equal(bij([4.62, 51.71]), 'rmm', 'Hollandsch Diep, Moerdijk');
  assert.equal(bij([6.17, 51.37]), 'rivieren', 'Maas, Venlo');
  // zonder modelrun (geen gegevens): alleen de atlas blijft over
  const leeg = K.stroomDekking(net, { rmm: { v: [] } });
  assert.equal(leeg.rmm.km + leeg.rivieren.km, 0); assert.ok(leeg.lang.km > 0 && leeg.lang.tot === null);
  console.log('    ' + Object.entries(l).map(([k, x]) => `${k} ${Math.round(x.km)} km${x.tot ? ' tot ' + K.dagKlok(x.tot) : ''}`).join(' · '));
});

// Na de RWS-verwachting was de stroom op Rietbaan en Bakkerskil 0 (niet in de atlas): tegen stroom in wonnen ze tot 9 min.
test('47. Zijtakken na de verwachting: geen schijnvoordeel door ontbrekende stroom (Rietbaan, Bakkerskil)', () => {
  const zijtak = /^(Rietbaan|Bakkerskil)$/, MIN = 60000, laag = schip('testschip_laag');
  const ids = net.rmm.map(p => p.id).filter(id => /^(Rietbaan|Bakkerskil)_/.test(id));
  assert.ok(ids.length >= 5); for (const id of ids) assert.ok(net.atlas.punten.has(id), id + ' niet in de atlas');
  const plaatsen = Object.fromEntries(JSON.parse(lees('gegevens/plaatsen.json')).plaatsen.map(p => [p.id, p])), plek = id => K.plekOpNet(net, plaatsen[id].ll);
  const verbodenTakken = new Set(net.takken.filter(t => zijtak.test(t.naam)).map(t => t.i));
  let meest = 0, gerekend = 0;
  // een heel etmaal na het einde van de verwachting, met de modelrun mee (geen vaste datum)
  for (const naar of ['dordrecht', 'schoonhoven']) for (let u = 0; u < 25; u++) {
    const t = omg.rmm.tot + (6 + u) * UUR, r = K.rekenRoute(net, omg, laag, plek('leuvehaven'), plek(naar), t);
    assert.ok(!r.fout, r.fout); gerekend++;
    if (!r.trajecten.some(x => zijtak.test(x.naam))) continue;
    const zonder = K.rekenRoute(net, omg, laag, plek('leuvehaven'), plek(naar), t, { verbodenTakken });
    meest = Math.max(meest, (zonder.reistijd - r.reistijd) / MIN);
  }
  assert.ok(gerekend === 50 && meest < 4, `zijtak wint ${meest.toFixed(1)} min`);
  console.log(`    grootste winst van een zijtak na de verwachting: ${meest.toFixed(1)} min`);
});

test('48. Einde van de verwachting is dat van de vaarwegen op de route, niet van de langste reeks', () => {
  const laag = schip('testschip_laag'), P = { nijmegen: [5.862, 51.853], tiel: [5.437, 51.883], rotterdam: [4.48, 51.907], hvh: [4.12, 51.98] };
  const reis = (a, b, t) => { const r = K.rekenRoute(net, omg, laag, K.plekOpNet(net, P[a]), K.plekOpNet(net, P[b]), t); assert.ok(!r.fout, r.fout); return r; };
  const m = K.verwachtingPerModel(net, omg), na = r => r.soorten['na:verwachting'] || 0;
  assert.ok(m.rivieren < m.rmm - 24 * UUR, 'de bovenrivieren stoppen eerder');
  // benedenrivieren: het einde van de Rijn-Maasmonding; Waal: het einde van de bovenrivieren, ook als de reis in Rotterdam eindigt
  assert.equal(reis('rotterdam', 'hvh', omg.nu + UUR).verwachting.tot, m.rmm);
  const vroeg = reis('nijmegen', 'rotterdam', omg.nu + UUR);
  assert.equal(vroeg.verwachting.tot, m.rivieren); assert.equal(vroeg.verwachting.totAtlas, m.rmm); assert.equal(na(vroeg), 0);
  // tussen de twee eindes: op de Waal boven Tiel zonder stroom; daarna (ook de onderste 38 km Waal) geldt de Rijn-Maasmonding
  const tussen = reis('nijmegen', 'rotterdam', m.rivieren + 6 * UUR);
  assert.ok(na(tussen) > 20000, `${na(tussen)} m na de verwachting`); assert.ok(tussen.soorten.verwachting > 20000 && !tussen.soorten.atlas);
  // helemaal erna: Waal zonder stroom, benedenrivieren met de atlas
  const later = reis('nijmegen', 'tiel', m.rmm + 24 * UUR);
  assert.ok(na(later) > 0.95 * later.afstand && !later.soorten.atlas && !later.soorten.verwachting);
  assert.equal(na(reis('rotterdam', 'hvh', m.rmm + 24 * UUR)), 0);
});
