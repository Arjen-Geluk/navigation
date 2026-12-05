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
  const havens = N.havens.map(h => ({ ...h, xy: naarXY(h.ll) }));
  return { N, stuwen: new Set(N.stuwen || []), knopen, takken, kunstwerken, havens, rmm: N.rmm, rmmXY, vts: N.vts || [], bedientijden: N.bedientijden, bron: N.bron };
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
