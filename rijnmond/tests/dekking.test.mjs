// Dekking van de stroom: het kaartje op Uitleg moet hetzelfde zeggen als waarmee de route rekent (stroomOp).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laadKern, laadNet, laadMomentopname } from './kern.mjs';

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
