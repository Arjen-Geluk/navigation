// Het vaarwegennetwerk (gegevens/netwerk.json, gemaakt door beheer/maak_netwerk.mjs uit VIN) klaarmaken voor het rekenen.

// Waterstandsstations van RWS (RWsOS-codes) in het gebied: gemeten (S_1), verwachting (h_6) en astronomisch (S_4).
const STATIONS = [
  { code: 'HOEK', naam: 'Hoek van Holland', ll: [4.120, 51.978] },
  { code: 'MAAS', naam: 'Maassluis', ll: [4.250, 51.918] },
  { code: 'VLAA', naam: 'Vlaardingen', ll: [4.350, 51.900] },
  { code: 'ROTT', naam: 'Rotterdam', ll: [4.500, 51.920] },
  { code: 'KRIY', naam: 'Krimpen a/d IJssel', ll: [4.578, 51.916] },
  { code: 'KRIL', naam: 'Krimpen a/d Lek', ll: [4.629, 51.891] },
  { code: 'GOUD', naam: 'Gouda brug', ll: [4.721, 52.007] },
  { code: 'SPIJ', naam: 'Spijkenisse', ll: [4.334, 51.862] },
  { code: 'GOID', naam: 'Goidschalxoord', ll: [4.470, 51.831] },
  { code: 'DORD', naam: 'Dordrecht', ll: [4.671, 51.820] },
  { code: 'WERK', naam: 'Werkendam buiten', ll: [4.877, 51.806] },
  { code: 'KEIZ', naam: 'Keizersveer', ll: [4.894, 51.720] },
  { code: 'MOER', naam: 'Moerdijk', ll: [4.622, 51.705] },
  { code: 'HELL', naam: 'Hellevoetsluis', ll: [4.128, 51.820] },
  { code: 'HAGO', naam: 'Hagestein beneden', ll: [5.132, 51.993] },
  { code: 'HAGB', naam: 'Hagestein boven', ll: [5.136, 51.990], stuwpand: true }
];

// Rotterdamse stadshavens tussen de Boerengatbrug en de Nieuwe Leuvebrug (besluit Arjen 12-12-2026): RWS heeft daar geen
// rekenpunt en er is geen bron met stroomsnelheden; ze krijgen de stroom van het stuk Nieuwe Maas ernaast (km 1000). De havens
// staan aan twee kanten open op de rivier, dus het water loopt mee: bij eb van het Boerengat naar de Leuvehaven. Doodlopende stukken
// (Bierhaven, Rederijhaven, kop van de Leuvehaven, Oudehaven) blijven zonder stroom. Vakken als [boveneinde, beneneinde].
const STADSHAVENS = { punt: 'NM_1000.00', van: 'Nieuwe Maas', vakken: [
  [[4.5002, 51.9181], [4.4999, 51.9213]],   // Boerengat
  [[4.4999, 51.9213], [4.4934, 51.9194]],   // Haringvliet
  [[4.4934, 51.9194], [4.4928, 51.9191]], [[4.4928, 51.9191], [4.4924, 51.9187]],   // Oudehaven, doorgaande deel
  [[4.4924, 51.9187], [4.4904, 51.9176]],   // Wijnhaven, oostelijk deel
  [[4.4904, 51.9176], [4.4834, 51.9134]],   // Scheepmakershaven
  [[4.4904, 51.9176], [4.4832, 51.9167]],   // Wijnhaven
  [[4.4832, 51.9167], [4.4832, 51.9158]], [[4.4832, 51.9158], [4.4833, 51.9147]], [[4.4833, 51.9147], [4.4834, 51.9134]],   // Leuvehaven
  [[4.4834, 51.9134], [4.4862, 51.9103]]    // Leuvehaven, met de Nieuwe Leuvebrug
],
  // aaneengesloten lijnen voor de stroomatlas op de kaart (nummers in vakken): van monding tot monding, en de arm door de Wijnhaven
  banen: [[0, 1, 2, 3, 4, 5, 10], [6, 7, 8, 9]] };
// geeft de lijnen terug als [[xy, …], …], elk van boven- naar benedeneinde (dus met oplopende rivierkilometer mee)
function zetStadshavens(knopen, takken, rmm) {
  const i = rmm.findIndex(p => p.id === STADSHAVENS.punt), lijnen = []; if (i < 0) return [];
  const bij = ll => { const p = naarXY(ll); let b = -1, bd = 30; knopen.forEach((k, n) => { const d = afstand(k.xy, p); if (d < bd) { bd = d; b = n; } }); return b; };
  STADSHAVENS.vakken.forEach(([boven, beneden], v) => {
    const a = bij(boven), b = bij(beneden); if (a < 0 || b < 0) return;
    for (const n of knopen[a].takken) { const t = takken[n]; if ((t.a === a ? t.b : t.a) === b) { t.stroom = [[i, t.a === a ? 1 : -1]]; t.stroomVan = STADSHAVENS.van; lijnen[v] ||= t.a === a ? t.xy : [...t.xy].reverse(); } }
  });
  return STADSHAVENS.banen.map(b => b.flatMap(v => lijnen[v] || [])).filter(l => l.length > 1);
}

function maakNet(N) {
  const knopen = N.knopen.map(ll => ({ ll, xy: naarXY(ll), takken: [] }));
  const rmmXY = N.rmm.map(p => naarXY(p.ll));
  const takken = N.takken.map((t, i) => {
    const xy = t.lijn.map(naarXY), cum = [0];
    for (let k = 1; k < xy.length; k++) cum.push(cum[k - 1] + afstand(xy[k - 1], xy[k]));
    const schaal = cum[cum.length - 1] ? t.L / cum[cum.length - 1] : 1;   // lijn is vereenvoudigd; lengte uit de volledige lijn
    const tak = { ...t, i, xy, cum: cum.map(c => c * schaal), kunstwerken: [] };
    knopen[t.a].takken.push(i); if (t.b !== t.a) knopen[t.b].takken.push(i);
    return tak;
  });
  const havenlijnen = zetStadshavens(knopen, takken, N.rmm);
  const kunstwerken = N.kunstwerken.map(k => ({ ...k, xy: naarXY(k.ll) }));
  for (const k of kunstwerken) takken[k.tak].kunstwerken.push(k);
  for (const t of takken) t.kunstwerken.sort((a, b) => a.s - b.s);
  // per kunstwerk: dichtstbijzijnd RWS-rekenpunt (waterstand verwachting) en station
  const stXY = STATIONS.map(s => naarXY(s.ll));
  for (const k of kunstwerken) {
    k.rmmH = k.rmmH ?? null;   // rekenpunt waterstand (maak_netwerk.mjs)
    let si = -1, sd = 6000; stXY.forEach((p, i) => { const d = afstand(p, k.xy); if (d < sd) { sd = d; si = i; } });
    k.station = si >= 0 ? STATIONS[si].code : null;
  }
  // takken met bodem (Biesbosch): rekenpunt voor de waterstand
  for (const t of takken) if (t.bodem != null) {
    const m = puntOpTak(t, t.L / 2); t.rmmH = t.rmmH ?? null;
    let si = -1, sd = 8000; stXY.forEach((p, i) => { const d = afstand(p, m); if (d < sd) { sd = d; si = i; } });
    t.station = si >= 0 ? STATIONS[si].code : null;
  }
  // brug over een sluishoofd (zelfde bedientijden, binnen 400 m op dezelfde tak): gaat open met de schutting mee
  for (const k of kunstwerken) if (k.soort === 'brug' && k.bt != null) {
    const s = kunstwerken.find(x => x.soort === 'sluis' && x.bt === k.bt && x.tak === k.tak && Math.abs(x.s - k.s) < 400);
    if (s) k.bijSluis = s.id;
  }
  return { N, havenlijnen, stuwen: new Set(N.stuwen || []), knopen, takken, kunstwerken, rmm: N.rmm, rmmXY, vts: N.vts || [], bedientijden: N.bedientijden, bron: N.bron };
}

function puntOpTak(t, s) {
  const c = t.cum; if (s <= 0) return t.xy[0]; if (s >= c[c.length - 1]) return t.xy[t.xy.length - 1];
  let i = 1; while (c[i] < s) i++;
  const f = (s - c[i - 1]) / ((c[i] - c[i - 1]) || 1);
  return [t.xy[i - 1][0] + f * (t.xy[i][0] - t.xy[i - 1][0]), t.xy[i - 1][1] + f * (t.xy[i][1] - t.xy[i - 1][1])];
}
// richting (eenheidsvector) van de tak op afstand s, in de richting a → b
function richtingOpTak(t, s) { const a = puntOpTak(t, Math.max(0, s - 40)), b = puntOpTak(t, Math.min(t.L, s + 40)); const l = afstand(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }

// Dichtstbijzijnde plek op het netwerk: { tak, s, d (m), ll }
function plekOpNet(net, ll, { alleenTakken } = {}) {
  const p = naarXY(ll); let best = null;
  for (const t of net.takken) {
    if (alleenTakken && !alleenTakken.has(t.i)) continue;
    for (let k = 0; k < t.xy.length - 1; k++) {
      const q = opLijnstuk(p, t.xy[k], t.xy[k + 1]);
      if (!best || q.d < best.d) best = { tak: t.i, s: t.cum[k] + q.f * (t.cum[k + 1] - t.cum[k]), d: q.d, xy: q.q };
    }
  }
  if (best) best.ll = naarLL(best.xy);
  return best;
}
