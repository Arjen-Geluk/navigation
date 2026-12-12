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
    // vaartijd, zonder wachten: twee minuten te laat bij een brug die voor de nacht sluit is geen schijnvoordeel
    meest = Math.max(meest, ((zonder.reistijd - zonder.wacht) - (r.reistijd - r.wacht)) / MIN);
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

test('49. Stroom van nu op een plek: snelheid en richting zoals de route ermee rekent', () => {
  const op = (ll, t) => { const p = K.plekOpNet(net, ll), tak = net.takken[p.tak]; return { p, tak, c: K.stroomTer(net, omg, tak, p.s, t), r: K.stroomOp(net, omg, tak, p.s, t) }; };
  // Waal bij Tiel: stroomaf, dus naar het westen (180–360°)
  const waal = op([5.437, 51.883], omg.nu); assert.match(waal.tak.naam, /Waal/);
  assert.ok(waal.c.kn > 0.5 && waal.c.graden > 180 && waal.c.graden < 360, JSON.stringify(waal.c));
  // Nieuwe Waterweg: in een dag zowel eb (west) als vloed (oost), en de snelheid is die van stroomOp
  const kanten = new Set();
  for (let u = 0; u < 25; u++) { const w = op([4.2, 51.935], omg.nu + u * UUR); if (w.c.kn > 0.3) kanten.add(w.c.graden > 180 ? 'eb' : 'vloed'); assert.ok(Math.abs(w.c.kn * K.KN - Math.abs(w.r.v)) < 1e-9); }
  assert.equal(kanten.size, 2);
  // Bierhaven (doodlopend, zonder gegevens): geen waarde, en geen 0
  const haven = op([4.4845, 51.9162], omg.nu); assert.match(haven.tak.naam, /Bierhaven/); assert.equal(haven.c, null);
});

test('50. Stadshavens tussen Boerengatbrug en Nieuwe Leuvebrug: stroom van de Nieuwe Maas ernaast', () => {
  const over = net.takken.filter(t => t.stroomVan);
  for (const naam of ['Boerengat', 'Haringvliet', 'Oudehaven', 'Wijnhaven', 'Scheepmakershaven', 'Leuvehaven']) assert.ok(over.some(t => t.naam.startsWith(naam)), naam);
  assert.equal(new Set(over.flatMap(t => [t.a, t.b])).size, 11, 'aaneengesloten: elf knopen van monding tot monding');
  for (const b of ['Boerengatbrug', 'Nieuwe Leuvebrug']) assert.ok(over.some(t => t.kunstwerken.some(k => k.naam === b)), b);
  // bij eb van het Boerengat naar de Leuvehaven, even hard als op de Nieuwe Maas; ook na de verwachting (stroomatlas)
  const i = net.rmm.findIndex(p => p.id === 'NM_1000.00'), tak = n => over.find(t => t.kunstwerken.some(k => k.naam === n));
  for (let u = 0; u < 13; u++) {
    const t = omg.nu + u * UUR, v = K.reeksWaarde(omg.rmm.v[i], t); if (Math.abs(v) < 0.1) continue;
    const bg = K.stroomTer(net, omg, tak('Boerengatbrug'), 100, t), lh = K.stroomTer(net, omg, tak('Nieuwe Leuvebrug'), 200, t), noord = g => g < 90 || g > 270;
    assert.ok(Math.abs(bg.kn * K.KN - Math.abs(v)) < 1e-6 && Math.abs(lh.kn - bg.kn) < 1e-6);
    assert.equal(noord(bg.graden), v > 0, 'eb: het Boerengat in'); assert.equal(noord(lh.graden), v < 0, 'eb: de Leuvehaven uit');
  }
  assert.equal(net.havenlijnen.length, 2);
  for (const l of net.havenlijnen) for (let k = 1; k < l.length; k++) assert.ok(K.afstand(l[k - 1], l[k]) < 600, 'gat in de havenlijn');
  const mond = net.havenlijnen[0].map(K.naarLL); assert.ok(mond[0][0] > 4.499 && mond.at(-1)[0] < 4.487 && mond.at(-1)[1] < 51.911, 'van Boerengat naar Leuvehaven');
  assert.equal(K.stroomOp(net, omg, tak('Nieuwe Leuvebrug'), 200, omg.rmm.tot + 6 * UUR).soort, 'atlas');
});

test('51. Doorlopende vaarwegen: de stroom sluit overal aan en keert niet om', () => {
  const rivier = /^(Maas|Geldersche IJssel|Waal|Lek|Neder-Rijn|Oude Maas|Nieuwe Maas|Bergsche Maas|Nieuwe Merwede|Beneden-Merwede|Boven-Merwede|Spui|Het Scheur|Nieuwe Waterweg|Amer|Dordtsche Kil|Hollandsch Diep|Haringvliet|Noord|Pannerdensch Kanaal|Koningshaven|Wantij)$/;
  const gaten = [], keert = []; let km = 0;
  for (const t of net.takken) {
    const ijssel = t.naam === 'Hollandsche IJssel'; if (!rivier.test(t.naam) && !ijssel) continue;
    const n = Math.max(1, t.stroom.length); km += t.L / 1000;
    for (let k = 0; k < n; k++) {
      const ll = K.naarLL(K.puntOpTak(t, (k + 0.5) * t.L / n));
      if (!t.stroom[k] && !(ijssel && ll[0] > 4.719)) gaten.push(`${t.naam} ${ll.map(v => v.toFixed(3))}`);   // boven Gouda begint het model pas
    }
    const code = e => net.rmm[e[0]].id.split('_').slice(0, net.rmm[e[0]].id.startsWith('R_') ? 2 : 1).join('_');
    for (let k = 1; k < n; k++) { const a = t.stroom[k - 1], b = t.stroom[k]; if (a && b && code(a) === code(b) && a[1] * b[1] < 0) keert.push(t.naam); }
  }
  // en elk gebruikt rekenpunt heeft ook echt een reeks (data/rmm.json bevat alleen de punten die het netwerk gebruikt)
  const leeg = new Set(net.takken.flatMap(t => t.stroom.filter(Boolean)).filter(e => isNaN(K.reeksWaarde(omg.rmm.v[e[0]], omg.nu + UUR))).map(e => net.rmm[e[0]].id));
  assert.deepEqual([...leeg], []);
  assert.ok(km > 600, `${km} km`); assert.deepEqual(gaten, []); assert.deepEqual(keert, []);
});

test('52. Havens, voorhavens, sluizen en zijkanalen krijgen geen stroom van de rivier ernaast', () => {
  const eigen = /haven|kanaal/i;   // rekenpunten die in een haven of kanaal zelf liggen
  const fout = net.takken.filter(t => !t.stroomVan && /haven|sluiscomplex|toeloop|Zuid-Willemsvaart|Julianakanaal|Kanaal Zutphen|Buizengat|Oude IJssel|Scheepvaartkanaal/i.test(t.naam) && t.naam !== 'Koningshaven'
    && t.stroom.some(e => e && !eigen.test(net.rmm[e[0]].naam))).map(t => t.naam);
  assert.deepEqual(fout, []);
  for (const naam of ['Spiegelwaal', 'Nieuwe haven Arnhem', 'Haven Bergambacht', 'Buizengat', 'Voorhavens Sluiscomplex Hagestein, Lek']) {
    const l = net.takken.filter(t => t.naam === naam); assert.ok(l.length, naam); assert.ok(l.every(t => !t.stroom.some(Boolean)), naam);
  }
  // een haven met een eigen rekenpunt houdt dat
  for (const naam of ['Maashaven', 'Europahaven', 'Hartelkanaal', 'Calandkanaal']) assert.ok(net.takken.some(t => t.naam === naam && t.stroom.some(Boolean)), naam);
});
