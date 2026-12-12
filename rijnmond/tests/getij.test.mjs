// Getij ver vooruit (12-12-2026): maandbestanden data/getij/JJJJ-MM.json uit RWS Waterwebservices (beheer/haal_getij.mjs)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { laadKern, laadNet, laadMomentopname, schip, lees } from './kern.mjs';

const K = laadKern(), net = laadNet(K), MIN = 60000, UUR = 60 * MIN, DAG = 24 * UUR;
const plaatsen = Object.fromEntries(JSON.parse(lees('gegevens/plaatsen.json')).plaatsen.map(p => [p.id, p]));
const plek = id => K.plekOpNet(net, plaatsen[id].ll), hoog = schip('testschip_hoog');
const codes = K.STATIONS.filter(s => !s.stuwpand).map(s => s.code), index = JSON.parse(lees('data/getij/index.json'));
// leest de bestanden van schijf; elke andere vraag (S_4 bij RWS) mislukt
const vanSchijf = async u => { const p = new URL('../' + u, import.meta.url); if (/^https?:/.test(u) || !existsSync(p)) return { ok: false, status: 404 }; return { ok: true, json: async () => JSON.parse(readFileSync(p, 'utf8')) }; };

test('55. Maandbestanden: alle getijstations, zonder gaten, gelijk aan het getij dat de tool al gebruikte (S_4)', () => {
  const omg = laadMomentopname(K); let n = 0;
  for (const m of index.maanden) {
    const j = JSON.parse(lees(`data/getij/${m}.json`));
    assert.deepEqual(Object.keys(j.reeksen).sort().join(), [...codes].sort().join(), m);
    for (const c of codes) {
      const r = K.tekstNaarReeks({ t0: j.t0, dt: j.dt, b64: j.reeksen[c] }), s4 = omg.stations[c]?.astro;
      for (let i = 0; i < r.a.length; i++) {
        const t = r.t0 + i * r.dt; if (t <= index.tot) assert.ok(!isNaN(r.a[i]), `${c} ${new Date(t).toISOString()} ontbreekt`);
        const v = K.reeksWaarde(s4, t); if (!isNaN(v)) { n++; assert.ok(Math.abs(v - r.a[i]) < 0.021, `${c} ${new Date(t).toISOString()}: ${v} en ${r.a[i]}`); }
      }
    }
  }
  console.log(`    ${index.maanden.length} maanden, ${n} waarden vergeleken met S_4`);
  assert.ok(n > 5000);
});

test('56. Een jaar vooruit (13-12-2027): stroom uit de atlas, waterstand astronomisch, vensters verschillen per getij', async () => {
  const omg = laadMomentopname(K), dag = K.lokaalNaarT(2027, 12, 13, 720), tv = K.tijdvak(dag);
  const voor = K.rekenRoute(net, omg, hoog, plek('leuvehaven'), plek('hvh'), dag);
  assert.ok(!(voor.soorten.atlas > 0), 'zonder getij geen atlas');
  await K.haalAstroVooruit(omg, codes, tv.van, tv.tot, vanSchijf);
  assert.ok(K.astroVolledig(omg, codes, tv.van, tv.tot));
  const { vensters } = K.vertrekVensters(net, omg, hoog, plek('leuvehaven'), plek('hvh'), dag);
  console.log('    ' + vensters.map(v => `${K.dagKlok(v.vertrek)} ${K.duurTekst(v.reistijd)}`).join(' | '));
  assert.ok(vensters.length >= 4);
  for (const v of vensters) assert.ok(v.route.soorten.atlas > 0.8 * v.route.afstand);
  assert.ok(new Set(vensters.map(v => K.klok(v.vertrek))).size > 1);
  // het gat tussen nu en dan geeft nergens een verzonnen waarde
  const gat = K.lokaalNaarT(2027, 6, 1, 720);
  assert.equal(K.naasteHW(K.hwAstro(omg), gat), null); assert.ok(isNaN(K.reeksWaarde(omg.stations.HOEK.astro, gat)));
  // en het getij van nu is er nog
  assert.ok(K.naasteHW(K.hwAstro(omg), omg.nu + DAG));
});

test('58. HW Hoek van Holland op een dag (keuzevenster op de kaart): het eerste van die kalenderdag', async () => {
  const omg = laadMomentopname(K);
  for (const [j, m, d] of [[2027, 3, 28], [2027, 7, 1], [2027, 10, 31], [2027, 12, 13]]) {   // ook de dagen van de klokwisseling
    const dag = K.lokaalNaarT(j, m, d, 0); await K.haalAstroVooruit(omg, codes, dag, dag + 30 * UUR, vanSchijf);
    const hw = K.hwAstro(omg), x = K.hwOpDag(hw, dag), l = K.lokaal(x.t);
    assert.deepEqual([l.j, l.m, l.d].join('-'), [j, m, d].join('-'));
    const vorige = hw[hw.indexOf(x) - 1]; assert.ok(vorige && vorige.t < dag && x.t - vorige.t < 14 * UUR, 'het HW ervoor valt op de dag ervoor');
  }
  assert.equal(K.hwOpDag(K.hwAstro(omg), K.lokaalNaarT(2028, 2, 1, 0)), null);
});

test('57. Voorbij het laatste jaar van RWS: geen stroom en geen fout', async () => {
  const omg = laadMomentopname(K), t = index.tot + 40 * DAG;
  await K.haalAstroVooruit(omg, codes, t, t + DAG, vanSchijf);
  const r = K.rekenRoute(net, omg, hoog, plek('leuvehaven'), plek('hvh'), t);
  assert.ok(!r.fout && !(r.soorten.atlas > 0));
});
