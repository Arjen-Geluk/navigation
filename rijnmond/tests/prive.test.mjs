// Privé-laag (ONTWERP §6b) met een VERZONNEN voorbeeldbestand in het NLTides-XML-formaat (tests/voorbeeld_nltides/).
// Echte NLTides-gegevens (licentie) komen nooit in git, ook niet in tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laadKern, laadNet, laadMomentopname, schip, lees } from './kern.mjs';

const K = laadKern(), net = laadNet(K), MIN = 60000, UUR = 3600000;
const xml = lees('tests/voorbeeld_nltides/VOORBEELD01.xml');
const plaatsen = Object.fromEntries(JSON.parse(lees('gegevens/plaatsen.json')).plaatsen.map(p => [p.id, p]));
const plek = id => K.plekOpNet(net, plaatsen[id].ll);

test('NLTides-XML lezen: m/s → kn, MET → UTC', () => {
  const p = K.leesNltidesXml(xml);
  assert.equal(p.id, 'VOORBEELD01');
  assert.equal(p.reeks.t0, Date.UTC(2026, 11, 4, 23, 0));          // 5-12-2026 00:00 MET = 4-12 23:00 UTC
  assert.equal(p.reeks.dt, 10 * MIN);
  assert.ok(Math.abs(p.reeks.kn[0] - 0.45 / K.KN) < 1e-4);          // 0,45 m/s ≈ 0,87 kn
});

test('privé-laag geeft stroom op de Lek boven Hagestein (na de RWS-verwachting van de rivier)', () => {
  const omg = laadMomentopname(K);
  const pl = K.plekOpNet(net, [5.23, 51.964]), tak = net.takken[pl.tak];
  const t = Date.UTC(2026, 11, 6, 12);   // vóór de RWS-rivierverwachting (11–17-12), binnen de privé-voorbeeldreeks (5–9-12)
  assert.equal(K.stroomOp(net, omg, tak, pl.s, t).soort, 'geen', 'zonder privé-laag: geen stroom bekend');
  const prive = K.maakPrive([xml]); prive.omg = omg; omg.prive = prive;
  const s = K.stroomOp(net, omg, tak, pl.s, t);
  assert.equal(s.soort, 'astronomisch'); assert.equal(s.bron, 'prive');
  assert.ok(Math.abs(s.v) > 0.2, `stroom ${s.v} m/s`);
});

test('reis Maurik → Leuvehaven rekent met de privé-laag en is sneller (stroom mee op de Lek)', () => {
  const zonder = laadMomentopname(K), met = laadMomentopname(K), hoog = schip('testschip_hoog');
  const prive = K.maakPrive([xml]); prive.omg = met; met.prive = prive;
  const vertrek = Date.UTC(2026, 11, 6, 12);   // vóór de RWS-rivierverwachting: de privé-laag geeft de stroom
  const a = K.rekenRoute(net, zonder, hoog, plek('maurik'), plek('leuvehaven'), vertrek);
  const b = K.rekenRoute(net, met, hoog, plek('maurik'), plek('leuvehaven'), vertrek);
  assert.ok(!a.fout && !b.fout);
  assert.ok((b.soorten.astronomisch || 0) > 1000, 'deel van de route met privé-stroom');
  console.log(`  zonder privé-laag ${K.duurTekst(a.reistijd)}, met ${K.duurTekst(b.reistijd)}`);
  assert.ok(b.aankomst <= a.aankomst);
});

test('fasetabel (stroomatlas-methode) werkt ook buiten de periode van de export', () => {
  const omg = laadMomentopname(K);
  const p = K.leesNltidesXml(xml);
  // tabel: constant 1 kn naar het westen, geldig bij getijverschil 1,5 m
  const tabel = { fasen: [-360, 0, 360], u: [-1, -1, -1], v: [0, 0, 0], verschil: 1.5 };
  const prive = K.maakPrive([{ formaat: 'rijnmond-prive/1', bron: 'test', punten: [{ id: p.id, naam: p.naam, ll: p.ll, tabel, reeks: null }] }]);
  const hw = K.hwHoek(omg); assert.ok(hw.length > 4, 'HW Hoek van Holland gevonden');
  for (const h of hw) assert.ok(h.verschil > 0.8 && h.verschil < 3, `getijverschil ${h.verschil}`);
  const st = K.privePuntStroom(omg, prive.punten[0], hw[2].t + 30 * MIN);
  assert.ok(st && Math.abs(st.u + hw[2].verschil / 1.5) < 1e-6, 'geschaald naar het getijverschil');
  assert.equal(st.methode, 'stroomatlas');
  const json = K.priveNaarJson(K.maakPrive([xml]));
  assert.equal(K.maakPrive([JSON.parse(JSON.stringify(json))]).punten[0].reeks.kn.length, 576, 'opslaan en terugladen');
});
