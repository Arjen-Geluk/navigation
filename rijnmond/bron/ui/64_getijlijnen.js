// Lijnen hoog- en laagwater over de kaart (verzoek Arjen 08-12-2026): op elke rivier een dwarsstreep met een bolletje waar
// het op het getoonde moment hoogwater (HW) of laagwater (LW) is. Uit de waterstanden van RWS per meetstation (gemeten,
// verwachting, astronomisch): per paar stations langs een rivier het HW (LW) bij het zeewaartse station en hetzelfde HW
// (LW) bij het station stroomopwaarts; daartussen ligt de lijn naar rato van de tijd, langs de vaarweg. Buiten de reeksen
// (ongeveer een week vooruit) geen lijnen. Op de Merwedes alleen goed bij lage rivierafvoer, net als de stroom daar.
const GL = { laag: null, paden: new Map(), ext: new Map(), omg: null };
// zeewaarts → stroomopwaarts; het tij komt de Noord binnen vanuit de Lek/Nieuwe Maas (Krimpen a/d Lek → Dordrecht)
const GETIJ_PAREN = [['HOEK', 'MAAS'], ['MAAS', 'VLAA'], ['VLAA', 'ROTT'], ['ROTT', 'KRIY'], ['KRIY', 'GOUD'], ['KRIY', 'KRIL'], ['KRIL', 'HAGO'],
  ['VLAA', 'SPIJ'], ['SPIJ', 'GOID'], ['GOID', 'DORD'], ['KRIL', 'DORD'], ['DORD', 'WERK'], ['DORD', 'MOER'], ['MOER', 'KEIZ']];
const GL_KLEUR = { hw: '#b5480f', lw: '#1f7a7a' };   // tokens getij-hw en getij-lw (kaartondergrond is altijd licht)
const GL_HALF_PX = 16;   // px: halve lengte van de dwarsstreep op het scherm (bij elke zoom even lang)

// HW's en LW's van een station uit alle reeksen (gemeten, verwachting, astronomisch, in die voorkeur); een dubbel laagwater
// (agger) telt als één LW: het laagste binnen 5 uur
function getijExtremen(code) {
  if (GL.omg !== S.omg) { GL.omg = S.omg; GL.ext.clear(); }
  if (GL.ext.has(code)) return GL.ext.get(code);
  const st = S.omg?.stations?.[code], uit = { hw: [], lw: [] };
  for (const r of st ? [st.meting, st.verw, st.astro] : []) {
    if (!r?.a?.length) continue;
    const hw = hwUitReeks(r), lw = hwUitReeks({ ...r, a: Float32Array.from(r.a, v => -v) }).map(e => ({ t: e.t, h: -e.h }));
    for (const e of hw) if (!uit.hw.some(x => Math.abs(x.t - e.t) < 3 * UUR)) uit.hw.push(e);
    for (const e of lw) if (!uit.lw.some(x => Math.abs(x.t - e.t) < 3 * UUR)) uit.lw.push(e);
  }
  uit.hw.sort((a, b) => a.t - b.t); uit.lw.sort((a, b) => a.t - b.t);
  const lw = [];
  for (const e of uit.lw) { const v = lw[lw.length - 1]; if (v && e.t - v.t < 5 * UUR) { if (e.h < v.h) lw[lw.length - 1] = e; } else lw.push(e); }
  uit.lw = lw; GL.ext.set(code, uit); return uit;
}

// de vaarweg tussen twee stations (xy-lijn met afstanden), eenmalig met een laag schip gerekend
function getijPad(a, b) {
  const sl = a + '|' + b; if (GL.paden.has(sl)) return GL.paden.get(sl);
  const st = c => STATIONS.find(s => s.code === c), schip = { hoogte: 1, diepgang: 0.5, snelheid: 6 };
  let pad = null;
  const r = rekenRoute(NET, S.omg, schip, plekOpNet(NET, st(a).ll), plekOpNet(NET, st(b).ll), Date.now());
  if (!r.fout && r.spoor?.length > 1) {
    const xy = r.spoor.map(p => p[1]), s = [0];
    for (let i = 1; i < xy.length; i++) s.push(s[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]));
    pad = { xy, s, L: s[s.length - 1] };
  }
  GL.paden.set(sl, pad); return pad;
}
function opPad(pad, f) {
  const d = f * pad.L; let i = 0; while (i < pad.s.length - 2 && pad.s[i + 1] < d) i++;
  const a = pad.xy[i], b = pad.xy[i + 1], g = Math.max(0, Math.min(1, (d - pad.s[i]) / ((pad.s[i + 1] - pad.s[i]) || 1)));
  const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
  return { xy: [a[0] + g * dx, a[1] + g * dy], r: [dx / n, dy / n] };
}

// waar is het nu HW (LW)? per paar: het HW bij het zeewaartse station vóór t en hetzelfde HW stroomopwaarts na t
function getijFronten(t, soort) {
  const uit = [];
  for (const [a, b] of GETIJ_PAREN) {
    const ea = getijExtremen(a)[soort], eb = getijExtremen(b)[soort];
    for (const x of ea) {
      if (x.t > t) break;
      const y = eb.find(e => e.t >= x.t - 0.5 * UUR && e.t <= x.t + 5 * UUR);
      if (!y || y.t < t || y.t <= x.t) continue;
      const pad = getijPad(a, b); if (!pad) continue;
      uit.push({ ...opPad(pad, (t - x.t) / (y.t - x.t)), van: a, naar: b, tA: x.t, tB: y.t });
    }
  }
  return uit;
}

// Driehoekje in plaats van een bolletje (verzoek Arjen 09-12-2026): punt omhoog = hoogwater, punt omlaag = laagwater
const glIcoon = soort => L.divIcon({ className: 'getijpunt', iconSize: [16, 14], iconAnchor: [8, 7],
  html: `<svg width="16" height="14" viewBox="0 0 16 14" aria-hidden="true"><path d="${soort === 'hw' ? 'M8 1 L15 13 L1 13 Z' : 'M8 13 L15 1 L1 1 Z'}" fill="${GL_KLEUR[soort]}" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/></svg>` });

// Tekenen op tijdstip t. De lijnen en driehoekjes blijven bestaan en schuiven alleen op (per front een sleutel), zodat ze
// bij afspelen vloeiend over de rivier lopen in plaats van per half uur te springen (verzoek Arjen 09-12-2026).
function tekenGetijOp(t) {
  if (!K.kaart || !S.omg || t == null) return;
  if (!GL.laag) { GL.laag = L.layerGroup().addTo(K.kaart); GL.items = new Map(); K.kaart.on('zoomend', () => tekenGetijOp(GL.t)); }
  GL.t = t;
  const nl = TAAL === 'nl', ll = xy => naarLL(xy).reverse(), gezien = new Set();
  const half = GL_HALF_PX * 40075016 * Math.cos(51.9 * Math.PI / 180) / (256 * 2 ** K.kaart.getZoom());   // m
  for (const soort of ['hw', 'lw']) for (const f of getijFronten(t, soort)) {
    const sl = `${soort}|${f.van}|${f.naar}|${f.tA}`; gezien.add(sl);
    const [rx, ry] = f.r, a = ll([f.xy[0] - ry * half, f.xy[1] + rx * half]), b = ll([f.xy[0] + ry * half, f.xy[1] - rx * half]);
    let it = GL.items.get(sl);
    if (!it) {
      const tip = `${soort === 'hw' ? (nl ? 'Hoogwater' : 'High water') : (nl ? 'Laagwater' : 'Low water')}: ${STATIONS.find(s => s.code === f.van).naam} ${klokH(f.tA)} → ${STATIONS.find(s => s.code === f.naar).naam} ${klokH(f.tB)}`;
      it = { lijn: L.polyline([a, b], { color: GL_KLEUR[soort], weight: 4, opacity: 0.9 }).bindTooltip(tip).addTo(GL.laag),
        punt: L.marker(ll(f.xy), { icon: glIcoon(soort), keyboard: false }).bindTooltip(tip).addTo(GL.laag) };
      GL.items.set(sl, it);
    } else { it.lijn.setLatLngs([a, b]); it.punt.setLatLng(ll(f.xy)); }
  }
  for (const [sl, it] of GL.items) if (!gezien.has(sl)) { GL.laag.removeLayer(it.lijn); GL.laag.removeLayer(it.punt); GL.items.delete(sl); }
}
// Bij afspelen loopt de getijtijd elk beeldje mee van het getoonde halfuur naar het volgende; anders staat hij op A.t
function getijAnimatie() {
  cancelAnimationFrame(GL.raf); GL.raf = null;
  if (!A.speel) return tekenGetijOp(A.t);
  const stap = () => {
    if (!A.speel) { GL.raf = null; return tekenGetijOp(A.t); }
    let t = A.t + Math.min(1, (performance.now() - (A.tGezet ?? 0)) / SPEEL_MS) * HALF;
    if (reisAan()) t = Math.min(t, S.route.aankomst);
    if (document.visibilityState === 'visible') tekenGetijOp(t);
    GL.raf = requestAnimationFrame(stap);
  };
  GL.raf = requestAnimationFrame(stap);
}
function tekenGetijlijnen() { getijAnimatie(); }
