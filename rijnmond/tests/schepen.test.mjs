// Mijn schepen en meenemen naar een ander apparaat (besluit Arjen 09-12-2026). Rekent met bron/kern/76_schepen.js.
// Verzonnen schepen en plekken, geen echte scheepsnamen.
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laadKern } from './kern.mjs';

const K = laadKern();
const ids = l => [...l].map(s => s.id);

test('42. Korte schepenlijst: Mijn schepen (eigen, gebruikt, gekozen), de rest achter Ander schip, verborgen apart', () => {
  const lijst = [
    { id: 'e1', naam: 'Eigen Een' },
    { id: 'b1', naam: 'Lijst Gebruikt', bekend: true, gebruikt: true },
    { id: 'b2', naam: 'Lijst Ongebruikt', bekend: true },
    { id: 'b3', naam: 'Lijst Verborgen', bekend: true, verborgen: true },
    { id: 'b4', naam: 'Lijst Gekozen', bekend: true },
  ];
  const { mijn, ander, verborgen } = K.schepenIndeling(lijst, 'b4');
  assert.deepEqual(ids(mijn), ['e1', 'b1', 'b4'], 'het gekozen schip staat altijd bij Mijn schepen');
  assert.deepEqual(ids(ander), ['b2']);
  assert.deepEqual(ids(verborgen), ['b3']);
});

test('43. Meeneemlink: heen en terug, tekens als é en →, niets ongeldigs', () => {
  const schepen = [{ id: 's1', naam: 'Proefschip é', hoogte: 3.2, gestreken: null, diepgang: 1.1, snelheid: 6, eenheid: 'kn', thuis: 'e:abc', metGestreken: false, extra: 'weg' }];
  const plekken = [{ id: 'e:abc', naam: 'Ligplaats → noord', ll: [51.9, 4.48] }, { id: 'x', naam: 'geen eigen plek', ll: [1, 2] }];
  const reizen = [K.maakBewaardeReis({ van: 'e:abc', naar: 'p:gouda', modus: 'vensters', dag: '2026-12-12', tijdstip: '2026-12-12T13:00', vertrek: null, schip: 's1' }, 0, 'Thuis → Gouda')];
  const tekst = K.maakMeeneemPakket({ schepen, plekken, reizen });
  assert.match(tekst, /^[A-Za-z0-9_-]+$/, 'alleen tekens die veilig in een link staan');
  const pak = K.leesMeeneemPakket(tekst);
  assert.equal(pak.schepen.length, 1); assert.equal(pak.schepen[0].naam, 'Proefschip é'); assert.equal(pak.schepen[0].hoogte, 3.2);
  assert.equal(pak.schepen[0].extra, undefined, 'alleen bekende velden');
  assert.equal(pak.plekken.length, 1, 'alleen eigen plekken (e:…)'); assert.equal(pak.plekken[0].naam, 'Ligplaats → noord');
  assert.equal(pak.reizen.length, 1); assert.equal(pak.reizen[0].naam, 'Thuis → Gouda');
  assert.equal(K.leesMeeneemPakket('onzin!'), null);
  assert.equal(K.leesMeeneemPakket(tekst.slice(0, 20)), null, 'afgebroken link');
  assert.equal(K.leesMeeneemPakket(K.maakMeeneemPakket({})), null, 'leeg pakket');
});

test('44. Meeneemlink overnemen: zelfde naam wordt bijgewerkt, nieuw komt erbij, reizen wijzen naar de schepen van hier', () => {
  const pak = K.leesMeeneemPakket(K.maakMeeneemPakket({
    schepen: [{ id: 'a1', naam: 'Proefschip', hoogte: 3, diepgang: 1, snelheid: 5 }, { id: 'a2', naam: 'Tweede Proef', hoogte: 2, diepgang: 1, snelheid: 4 }],
    plekken: [{ id: 'e:p1', naam: 'Steiger', ll: [51.9, 4.5] }],
    reizen: [K.maakBewaardeReis({ van: 'e:p1', naar: 'p:gouda', modus: 'vensters', dag: '2026-12-12', schip: 'a2' }, 0, 'Steiger → Gouda')],
  }));
  const hier = {
    schepen: [{ id: 'h1', naam: 'proefschip', bekend: true, hoogte: null }, { id: 'h2', naam: 'Ander', bekend: true }],
    plekken: [{ id: 'e:oud', naam: 'Zelfde plek', ll: [51.9, 4.5] }],
    reizen: [],
  };
  let n = 0;
  const r = K.voegMeeneemPakketToe(hier, pak, () => 'n' + ++n);
  assert.equal(r.schepen.length, 3);
  const h1 = r.schepen.find(s => s.id === 'h1');
  assert.equal(h1.hoogte, 3, 'zelfde naam (hoofdletters maken niet uit): bijgewerkt'); assert.equal(h1.naam, 'proefschip'); assert.equal(h1.gebruikt, true);
  const nieuw = r.schepen.find(s => s.naam === 'Tweede Proef');
  assert.equal(nieuw.id, 'n1'); assert.equal(nieuw.gebruikt, true);
  assert.equal(hier.schepen[0].hoogte, null, 'het origineel blijft onaangeroerd');
  assert.equal(r.plekken.length, 1, 'dezelfde plek komt er niet dubbel bij'); assert.equal(r.plekken[0].naam, 'Steiger');
  assert.equal(r.reizen.length, 1); assert.equal(r.reizen[0].schip, 'n1'); assert.equal(r.reizen[0].van, 'e:oud');
  assert.deepEqual({ ...r.aantal }, { schepen: 2, nieuweSchepen: 1, plekken: 1, nieuwePlekken: 0, reizen: 1 });
});
