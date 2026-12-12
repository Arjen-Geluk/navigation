// Dekking van de stroom (kaartje op Uitleg, besluit Arjen 12-12-2026): per vaarweg met welke stroomgegevens de tool rekent.
// Volgt de keuze in stroomOp (40_omgeving.js): eerst de RWS-verwachting, daarna de stroomatlas, anders geen stroom.
//  - lang:     RWS-verwachting én daarna de stroomatlas (groen)
//  - rmm:      alleen de RWS-verwachting Rijn-Maasmonding (rood)
//  - rivieren: alleen de RWS-verwachting van Maas en Rijn met hun takken, punten R_… (rood, kortere verwachting)
//  - geen:     gerekend zonder stroom (havens, kanalen, of geen gegevens)
const RIVIERPUNT = /^R_/;

// Per laag: { km, tot (ms, einde van de RWS-verwachting of null), lijnen: [[[lon, lat], …], …] }. Aaneengesloten vakken van
// dezelfde soort op één tak zijn één lijn.
function stroomDekking(net, omg) {
  const lagen = Object.fromEntries(['lang', 'rmm', 'rivieren', 'geen'].map(k => [k, { km: 0, tot: null, lijnen: [] }]));
  const eind = new Map(), eindVan = i => { if (!eind.has(i)) eind.set(i, laatsteGeldig(omg?.rmm?.v[i])); return eind.get(i); };
  for (const t of net.takken) {
    const n = Math.max(1, t.stroom.length), vak = t.L / n;
    for (let k = 0; k < n;) {
      const soort = dekkingVak(net, t.stroom[k], eindVan);
      let j = k;
      do { const e = t.stroom[j]; if (e && soort !== 'geen' && isFinite(eindVan(e[0]))) lagen[soort].tot = Math.max(lagen[soort].tot ?? 0, eindVan(e[0])); j++; }
      while (j < n && dekkingVak(net, t.stroom[j], eindVan) === soort);
      lagen[soort].km += (j - k) * vak / 1000;
      lagen[soort].lijnen.push(stukVanTak(t, k * vak, j * vak).map(naarLL));
      k = j;
    }
  }
  return lagen;
}
// soort van één vak; e = [rekenpunt, teken] of 0
function dekkingVak(net, e, eindVan) {
  if (!e) return 'geen';
  const id = net.rmm[e[0]].id;
  if (net.atlas?.punten.has(id)) return 'lang';
  if (!isFinite(eindVan(e[0]))) return 'geen';
  return RIVIERPUNT.test(id) ? 'rivieren' : 'rmm';
}
// dekking op één plek van het netwerk: { soort, tot, kwaliteit (alleen bij lang) }
function dekkingOp(net, omg, tak, s) {
  const n = tak.stroom.length, e = n ? tak.stroom[Math.min(n - 1, Math.max(0, Math.floor(s / (tak.L / n))))] : 0;
  const tot = e ? laatsteGeldig(omg?.rmm?.v[e[0]]) : -Infinity, soort = dekkingVak(net, e, () => tot);
  return { soort, tot: isFinite(tot) ? tot : null, kwaliteit: soort === 'lang' ? net.atlas.punten.get(net.rmm[e[0]].id).kwaliteit : null };
}
// punten (xy) van de tak tussen afstand s0 en s1
function stukVanTak(t, s0, s1) {
  return [puntOpTak(t, s0), ...t.xy.filter((_, i) => t.cum[i] > s0 && t.cum[i] < s1), puntOpTak(t, s1)];
}
