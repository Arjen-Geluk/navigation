// Gebruikersvragen 09-12-2026: reizen bewaren (Mijn reizen), de laatste invoer onthouden en terugzetten, een datum in het
// verleden, en een link met reisgegevens die voorgaat op het bewaarde. Rekent met de regels in bron/kern/75_reizen.js.
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laadKern } from './kern.mjs';

const K = laadKern(), MIN = 60000, UUR = 60 * MIN;
const L = (j, m, d, u, min = 0) => K.lokaalNaarT(j, m, d, u * 60 + min);
const NU = L(2026, 12, 16, 10, 0);   // wo 9-12-2026 10:00
// verzonnen reis, geen echte scheepsnamen (alleen een id)
const reis = (extra = {}) => ({ van: 'p:leuvehaven', naar: 'p:gouda', modus: 'vensters', dag: '2026-12-19', tijdstip: '2026-12-19T13:00',
  vertrek: L(2026, 12, 19, 14, 30), schip: 's123', ...extra });
const link = s => new URLSearchParams(s);

test('37. Reis bewaren: alles erin, nieuwste bovenaan, dezelfde reis vervangt de oude, naam wijzigen en verwijderen', () => {
  const a = K.maakBewaardeReis(reis(), NU, 'Leuvehaven → Gouda');
  assert.equal(a.naam, 'Leuvehaven → Gouda');
  for (const k of ['van', 'naar', 'modus', 'dag', 'tijdstip', 'vertrek', 'schip']) assert.equal(a[k], reis()[k], k);
  let lijst = K.reizenMet([], a);
  const b = K.maakBewaardeReis(reis({ naar: 'p:dordrecht', vertrek: null }), NU + MIN, '');
  assert.equal(b.naam, 'p:leuvehaven → p:dordrecht', 'zonder naam: van → naar');
  lijst = K.reizenMet(lijst, b);
  assert.deepEqual([...lijst].map(x => x.id), [b.id, a.id], 'nieuwste bovenaan');
  // nog een keer precies dezelfde reis bewaren: geen dubbele, de oude naam blijft, en hij komt bovenaan
  lijst = K.reizenMet(lijst, K.maakBewaardeReis(reis(), NU + 2 * MIN, 'andere naam'));
  assert.equal(lijst.length, 2); assert.equal(lijst[0].id, a.id); assert.equal(lijst[0].naam, 'Leuvehaven → Gouda');
  lijst = K.reizenHernoemd(lijst, a.id, '  Vaste rondje  ');
  assert.equal(lijst.find(x => x.id === a.id).naam, 'Vaste rondje');
  assert.equal(K.reizenHernoemd(lijst, a.id, '   ').find(x => x.id === a.id).naam, 'Vaste rondje', 'lege naam verandert niets');
  lijst = K.reizenZonder(lijst, a.id);
  assert.deepEqual([...lijst].map(x => x.id), [b.id]);
  // zonder van of naar wordt er niets bewaard; beschadigde opslag valt weg
  assert.equal(K.maakBewaardeReis({ van: 'p:leuvehaven' }, NU), null);
  assert.equal(K.schoneReizen([null, 5, { id: 'x' }, { ...a, modus: 'raar' }]).length, 1);
  assert.equal(K.schoneReizen([{ ...a, modus: 'raar' }])[0].modus, 'vensters');
  // na een JSON-ronde (localStorage) is het dezelfde reis
  assert.deepEqual(K.schoneReizen(JSON.parse(JSON.stringify([a])))[0], a);
});

test('38. Bewaarde reis openen: datum voorbij of niet; een vaste route op een nieuwe dag houdt de klokkentijden', () => {
  const r = reis();
  assert.equal(K.reisVoorbij(r, NU), false);
  assert.equal(K.reisVoorbij(reis({ dag: '2026-12-16' }), NU), false, 'vandaag is niet voorbij');
  assert.equal(K.reisVoorbij(reis({ dag: '2026-12-15' }), NU), true);
  // vertrek op / aankomen vóór: een tijdstip van vandaag dat geweest is, telt als voorbij
  assert.equal(K.reisVoorbij(reis({ modus: 'vertrek', tijdstip: '2026-12-16T08:00' }), NU), true);
  assert.equal(K.reisVoorbij(reis({ modus: 'aankomst', tijdstip: '2026-12-16T18:00' }), NU), false);
  // naar een nieuwe dag (over de wintertijd heen: maart 2027, zomertijd)
  const n = K.reisOpDag(reis({ dag: '2026-12-09', tijdstip: '2026-12-09T13:00', vertrek: L(2026, 12, 9, 14, 30) }), L(2027, 4, 3, 9));
  assert.equal(n.dag, '2027-04-03'); assert.equal(n.tijdstip, '2027-04-03T13:00');
  assert.equal(K.naarInvoer(n.vertrek), '2027-04-03T14:30');
  // een vertrek dat op de dag erna lag (nachtvenster), schuift niet mee: de pagina kiest dan opnieuw
  assert.equal(K.reisOpDag(reis({ dag: '2026-12-09', vertrek: L(2026, 12, 10, 2) }), NU).vertrek, null);
});

test('39. Laatste invoer terugzetten: van, naar, rekenwijze, dag, tijdstip, gekozen vertrek en schip', () => {
  const opgeslagen = JSON.parse(JSON.stringify(K.schoneReis(reis())));   // zoals in localStorage 'rijnmond.reis'
  const h = K.herstelInvoer({ vorige: opgeslagen, nu: NU });
  assert.equal(h.bron, 'vorige'); assert.equal(h.voorbij, false);
  for (const k of ['van', 'naar', 'modus', 'dag', 'tijdstip', 'vertrek', 'schip']) assert.equal(h[k], reis()[k], k);
  // oude opslag (alleen van, naar, modus, van vóór 09-12-2026): de dag is vandaag, het tijdstip over drie uur
  const oud = K.herstelInvoer({ vorige: { van: 'p:leuvehaven', naar: 'p:gouda', modus: 'vertrek' }, nu: NU });
  assert.equal(oud.modus, 'vertrek'); assert.equal(oud.dag, '2026-12-16'); assert.equal(oud.tijdstip, K.naarInvoer(NU + 3 * UUR));
  // niets bewaard: de standaard (de pagina zet dan Leuvehaven → Gouda)
  const leeg = K.herstelInvoer({ vorige: null, nu: NU });
  assert.equal(leeg.bron, 'standaard'); assert.equal(leeg.van, null); assert.equal(leeg.dag, '2026-12-16');
  // het gekozen vertrek van vandaag is al geweest: de dag blijft, het vertrek valt weg (de pagina kiest het beste venster)
  const weg = K.herstelInvoer({ vorige: reis({ dag: '2026-12-16', vertrek: L(2026, 12, 16, 8) }), nu: NU });
  assert.equal(weg.voorbij, false); assert.equal(weg.dag, '2026-12-16'); assert.equal(weg.vertrek, null);
});

test('40. Datum van de vorige reis voorbij: vandaag, met melding; tijdstip van vandaag als dat nog komt', () => {
  const v = K.herstelInvoer({ vorige: reis({ dag: '2026-12-12', tijdstip: '2026-12-12T16:00', vertrek: L(2026, 12, 12, 16) }), nu: NU });
  assert.equal(v.voorbij, true); assert.equal(v.dag, '2026-12-16'); assert.equal(v.vertrek, null);
  assert.equal(v.van, 'p:leuvehaven'); assert.equal(v.naar, 'p:gouda'); assert.equal(v.schip, 's123');
  assert.equal(v.tijdstip, '2026-12-16T16:00', '16:00 komt vandaag nog');
  // vertrek op een tijdstip dat vandaag al geweest is: over drie uur
  const t = K.herstelInvoer({ vorige: reis({ modus: 'vertrek', dag: '2026-12-12', tijdstip: '2026-12-12T07:00' }), nu: NU });
  assert.equal(t.voorbij, true); assert.equal(t.tijdstip, K.naarInvoer(NU + 3 * UUR));
});

test('41. Een link met reisgegevens gaat voor op het bewaarde', () => {
  const vorige = reis({ van: 'p:dordrecht', naar: 'p:schoonhoven', dag: '2026-12-12' });   // bewaard én voorbij
  const h = K.herstelInvoer({ link: link('van=p:leuvehaven&naar=q:gouda&modus=vensters&dag=2026-12-18&vertrek=2026-12-18T09:30'), vorige, nu: NU });
  assert.equal(h.bron, 'link'); assert.equal(h.voorbij, false, 'geen melding over de vorige reis');
  assert.equal(h.van, 'p:leuvehaven'); assert.equal(h.naar, 'q:gouda'); assert.equal(h.dag, '2026-12-18');
  assert.equal(K.naarInvoer(h.vertrek), '2026-12-18T09:30');
  assert.equal(h.schip, null, 'het schip komt niet uit de link');
  // link met vertrek op: het tijdstip uit de link
  const t = K.herstelInvoer({ link: link('van=p:gouda&naar=p:leuvehaven&modus=vertrek&t=2026-12-17T07:15'), vorige, nu: NU });
  assert.equal(t.modus, 'vertrek'); assert.equal(t.tijdstip, '2026-12-17T07:15');
  // een link zonder reis (zoals #kaart of #schip=…) laat het bewaarde staan
  const g = K.herstelInvoer({ link: link('kaart'), vorige: reis(), nu: NU });
  assert.equal(g.bron, 'vorige'); assert.equal(g.van, 'p:leuvehaven');
});
