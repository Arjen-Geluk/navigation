// Versie 1.4 (verzoek Arjen 08-12-2026, schets akkoord): vensterlijst per dag en dagdeel, licht en donker met de burgerlijke
// schemering ("donker tot" bij vertrek in het donker, "licht tot" bij aankomst in het donker).
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laadKern } from './kern.mjs';

const K = laadKern(), MIN = 60000;
const L = (j, m, d, u, min = 0) => K.lokaalNaarT(j, m, d, u * 60 + min);
const tekst = r => r.map(x => `${x.soort} ${K.klok(x.t)}`).join(' · ');

test('24. Dagdelen: nacht 00–04 hoort bij de dag ervoor; vroeg, ochtend, middag, avond', () => {
  const d = (u, min = 0) => { const x = K.dagdeel(L(2026, 12, 18, u, min)); return `${K.lokaal(x.dag).d} ${x.deel}`; };
  assert.deepEqual([d(0, 30), d(3, 59), d(4), d(6, 59), d(7), d(11, 59), d(12), d(17, 59), d(18), d(23, 59)],
    ['17 nacht', '17 nacht', '18 vroeg', '18 vroeg', '18 ochtend', '18 ochtend', '18 middag', '18 middag', '18 avond', '18 avond']);
});

test('25. Licht en donker: burgerlijke schemering rond Rotterdam (december en juni)', () => {
  // december: licht vanaf ca. 08:05, donker vanaf ca. 17:10
  const ochtend = K.schemerGrens(L(2026, 12, 18, 4), 1), avond = K.schemerGrens(L(2026, 12, 18, 12), 1);
  assert.ok(ochtend >= L(2026, 12, 18, 7, 55) && ochtend <= L(2026, 12, 18, 8, 15), K.klok(ochtend));
  assert.ok(avond >= L(2026, 12, 18, 17, 0) && avond <= L(2026, 12, 18, 17, 25), K.klok(avond));
  // juni: het wordt maar kort donker (na ca. 23:00, licht vóór ca. 04:45)
  const j = K.schemerGrens(L(2026, 6, 21, 12), 1);
  assert.ok(j >= L(2026, 6, 21, 22, 40) && j <= L(2026, 6, 21, 23, 15), K.klok(j));
});

test('26. Licht/donker per venster: alleen "donker tot" of "licht tot"', () => {
  const r = (d, u, min, duurMin) => tekst(K.lichtRegel(L(2026, 12, d, u, min), L(2026, 12, d, u, min) + duurMin * MIN));
  assert.equal(r(18, 10, 0, 120), '', 'heel de tocht licht: niets');
  assert.match(r(18, 7, 45, 310), /^donkerTot 08:0\d$/, 'vertrek in het donker');
  assert.match(r(18, 14, 15, 210), /^lichtTot 17:1\d$/, 'aankomst in het donker');
  assert.match(r(17, 20, 15, 200), /^lichtTot 17:1\d$/, "hele tocht in het donker, 's avonds: licht tot");
  assert.match(r(18, 4, 30, 210), /^donkerTot 08:0\d$/, "hele tocht in het donker, 's ochtends: donker tot");
  assert.match(r(18, 6, 0, 13 * 60), /^donkerTot 08:0\d · lichtTot 17:1\d$/, 'vertrek en aankomst in het donker met licht ertussen: beide');
});

test('27. Vensters per dagdeel; dagdeel zonder goed venster alleen als het duidelijk slechter is', () => {
  const T = (u, min = 0) => L(2026, 12, 18, u, min), H = 3600000;
  const vensters = [{ van: T(5), reistijd: 3 * H }, { van: T(14), reistijd: 3.1 * H }];
  const reeks = [];
  for (let t = T(5); t <= T(14); t += 30 * MIN) reeks.push({ vertrek: t, reistijd: t < T(7) ? 3 * H : t < T(12) ? 5 * H : 3.05 * H, route: {} });
  const g = K.vensterGroepen(vensters, reeks);
  assert.deepEqual([...g].map(x => `${x.deel}:${x.vensters.length ? x.vensters.join(',') : x.leeg ? '+' + Math.round(x.leeg.extra / MIN) : '-'}`), ['vroeg:0', 'ochtend:+120', 'middag:1']);
  // ochtend bijna even goed als het snelste: valt weg
  const g2 = K.vensterGroepen(vensters, reeks.map(x => ({ ...x, reistijd: Math.min(x.reistijd, 3.2 * H) })));
  assert.deepEqual([...g2].map(x => x.deel), ['vroeg', 'middag']);
  // niet haalbaar: met de reden
  const g3 = K.vensterGroepen(vensters, reeks.map(x => x.vertrek >= T(7) && x.vertrek < T(12) ? { vertrek: x.vertrek, fout: 'Brug gestremd' } : x));
  assert.equal(g3[1].leeg.fout, 'Brug gestremd');
});
