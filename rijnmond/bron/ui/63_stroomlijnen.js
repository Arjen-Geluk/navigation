// Stroom als stromende lijntjes, zoals bij Windy (verzoek Arjen 08-12-2026; vervangt de pijlen). Op een eigen canvas over
// de kaart lopen korte lijntjes langs de rivieras van de stroomatlas mee met de stroom van het getoonde moment: hoe harder
// het stroomt, hoe sneller ze lopen (de snelheid is de aanwijzing, verzoek Arjen 09-12-2026; dikte vast), stil bij kentering; lichter waar de atlas een grote foutmarge heeft of een ondergrens
// is. Alleen langs de vaarwegen: de atlas kent de stroom alleen langs de rivieras.
const SL = { canvas: null, ctx: null, banen: null, deeltjes: [], kn: null, tKn: null, raf: 0, vorige: 0, zicht: null };
const SL_BREED = 110;        // m: lijntjes liggen tot zo ver naast de rivieras (en minstens 5 px)
const AANSLUIT_MAX = 1800;   // m: zo ver mag een uiteinde worden doorgetrokken tot de volgende rivier
const SL_SMAL = 20;          // m: in de stadshavens
const SL_PX_PER_KN = 40;     // px per seconde per knoop op het scherm (recht evenredig: 2 kn loopt twee keer zo snel als 1 kn)
const SL_PX_PER_LIJN = 22;   // px rivier in beeld per lijntje (zo blijft het bij elke zoom even dicht)
const SL_VERVAAG = 0.95;     // per beeld blijft zoveel van het spoor over: lange, zachte staartjes
const SL_KLEUR = '#0b4f8a', SL_KLEUR_GROF = '#7fa6cc';   // tokens atlas-pijl (= accent, 09-12-2026: navy was te donker) en (licht) voor grote foutmarge / ondergrens

// banen: per tak de rekenpunten op volgorde van km, met hun xy en de afstand langs de baan; een gat van meer dan 2,5 km
// begint een nieuwe baan
function stroomBanen() {
  if (SL.banen) return SL.banen;
  const per = new Map();
  for (const p of NET.atlas.punten.values()) { const tak = p.id.split('_')[0], km = parseFloat(p.id.split('_')[1]); (per.get(tak) || per.set(tak, []).get(tak)).push({ p, km, xy: naarXY(p.ll) }); }
  SL.banen = [];
  for (const lijst of per.values()) {
    lijst.sort((a, b) => a.km - b.km);
    let baan = null;
    for (const x of lijst) {
      const v = baan?.pt[baan.pt.length - 1], d = v ? Math.hypot(x.xy[0] - v.xy[0], x.xy[1] - v.xy[1]) : 0;
      if (!baan || d > 2500) { baan = { pt: [], s: [] }; SL.banen.push(baan); }
      baan.s.push(baan.pt.length ? baan.s[baan.s.length - 1] + d : 0); baan.pt.push(x);
    }
  }
  // elke rivier is een eigen reeks rekenpunten; trek de uiteinden door tot de rivier waar hij op uitkomt, zodat de lijntjes bij een
  // splitsing op elkaar aansluiten (vraag Arjen 12-12-2026), met de stroom van het laatste eigen punt
  const rivieren = SL.banen.filter(b => b.pt.length > 1).map(b => ({ b, xy: b.pt.map(x => x.xy) }));
  for (const { b, xy } of rivieren) for (const begin of [true, false]) {
    const e = begin ? xy[0] : xy[xy.length - 1], v = begin ? xy[1] : xy[xy.length - 2]; let best = null;
    for (const r of rivieren) if (r.b !== b) for (let i = 1; i < r.xy.length; i++) {
      const [p, q] = [r.xy[i - 1], r.xy[i]], dx = q[0] - p[0], dy = q[1] - p[1], f = Math.max(0, Math.min(1, ((e[0] - p[0]) * dx + (e[1] - p[1]) * dy) / (dx * dx + dy * dy || 1)));
      const z = [p[0] + f * dx, p[1] + f * dy], d = afstand(e, z); if (!best || d < best.d) best = { z, d };
    }
    // niet verder dan AANSLUIT_MAX en niet terug langs de eigen rivier
    if (!best || best.d < 20 || best.d > AANSLUIT_MAX || (best.z[0] - e[0]) * (e[0] - v[0]) + (best.z[1] - e[1]) * (e[1] - v[1]) < 0) continue;
    const x = { ...b.pt[begin ? 0 : b.pt.length - 1], xy: best.z };
    if (begin) { b.pt.unshift(x); b.s = [0, ...b.s.map(m => m + best.d)]; } else { b.pt.push(x); b.s.push(b.s[b.s.length - 1] + best.d); }
  }
  // stadshavens Rotterdam (verzoek Arjen 12-12-2026): stroom van de Nieuwe Maas ernaast, licht getekend omdat hij is overgenomen
  const hp = NET.atlas.punten.get(STADSHAVENS.punt);
  if (hp) for (const lijn of NET.havenlijnen) {
    const b = { pt: [], s: [], smal: true }, p = { ...hp, kwaliteit: ATLAS_GROF };
    lijn.forEach((xy, i) => { const d = i ? afstand(lijn[i - 1], xy) : 0; if (i && d < 1) return; b.s.push(b.pt.length ? b.s[b.s.length - 1] + d : 0); b.pt.push({ p, xy }); });
    SL.banen.push(b);
  }
  SL.banen = SL.banen.filter(b => b.pt.length > 1);
  for (const b of SL.banen) b.L = b.s[b.s.length - 1];
  return SL.banen;
}

// stroom (kn, + = oplopende km) per rekenpunt op het getoonde moment; opnieuw als de tijd verandert
function stroomKnNu() {
  if (SL.tKn === A.t && SL.kn) return SL.kn;
  const w = getijWeging(A.t), uur = A.hw ? Math.max(-6, Math.min(6, (A.t - A.hw.t) / UUR)) : 0;
  SL.kn = new Map(); for (const p of NET.atlas.punten.values()) SL.kn.set(p.id, atlasKn(p, uur, w));
  SL.tKn = A.t; return SL.kn;
}

// plek op een baan: xy op afstand s en zijwaarts off (m), met de stroom (kn) en of het punt grof is
function baanPlek(b, s, off, kn) {
  let i = 0; while (i < b.s.length - 2 && b.s[i + 1] < s) i++;
  const a = b.pt[i], c = b.pt[i + 1], f = Math.max(0, Math.min(1, (s - b.s[i]) / ((b.s[i + 1] - b.s[i]) || 1)));
  const dx = c.xy[0] - a.xy[0], dy = c.xy[1] - a.xy[1], n = Math.hypot(dx, dy) || 1;
  return { xy: [a.xy[0] + f * dx - dy / n * off, a.xy[1] + f * dy + dx / n * off],
    kn: (1 - f) * (kn.get(a.p.id) || 0) + f * (kn.get(c.p.id) || 0), grof: (f < 0.5 ? a : c).p.kwaliteit !== 'goed' };
}

// in beeld? (xy, met de grenzen van de kaart in SL.zicht)
const inZicht = xy => !SL.zicht || (xy[0] >= SL.zicht[0] && xy[0] <= SL.zicht[2] && xy[1] >= SL.zicht[1] && xy[1] <= SL.zicht[3]);
const meterPerPx = () => 40075016 * Math.cos(51.9 * Math.PI / 180) / (256 * 2 ** K.kaart.getZoom());
// grenzen van het beeld, de breedte van de band (m) en het aantal lijntjes naar de lengte rivier in beeld
function zichtBijwerken() {
  const g = K.kaart.getBounds(), a = naarXY([g.getWest(), g.getSouth()]), b = naarXY([g.getEast(), g.getNorth()]);
  SL.zicht = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
  const mpp = meterPerPx(); SL.breed = Math.max(SL_BREED, 5 * mpp); SL.smal = Math.max(SL_SMAL, 2 * mpp);
  let m = 0; for (const bn of stroomBanen()) for (let i = 1; i < bn.pt.length; i++) if (inZicht(bn.pt[i].xy) || inZicht(bn.pt[i - 1].xy)) m += bn.s[i] - bn.s[i - 1];
  const n = Math.max(20, Math.min(400, Math.round(m / mpp / SL_PX_PER_LIJN)));
  while (SL.deeltjes.length > n) SL.deeltjes.pop();
  while (SL.deeltjes.length < n) SL.deeltjes.push({});
}
// een nieuw lijntje op een willekeurige plek langs de rivieren, bij voorkeur in beeld
function nieuwDeeltje(d) {
  const banen = stroomBanen(), totaal = banen.reduce((s, b) => s + b.L, 0);
  let b, s, off;
  for (let k = 0; k < 25; k++) {
    let r = Math.random() * totaal; b = banen[0];
    for (const x of banen) { if (r < x.L) { b = x; break; } r -= x.L; }
    s = Math.random() * b.L; off = (Math.random() * 2 - 1) * (b.smal ? SL.smal || SL_SMAL : SL.breed || SL_BREED);
    if (inZicht(baanPlek(b, s, off, SL.kn || new Map()).xy)) break;
  }
  return Object.assign(d || {}, { b, s, off, leeftijd: 0, max: 90 + Math.random() * 120, px: null });
}

function stroomCanvas() {
  if (SL.canvas) return;
  const c = SL.canvas = document.createElement('canvas'); c.className = 'stroomlijnen';
  // in een eigen kaartlaag boven de tegels (200) en onder de lijnen en getallen (400+); de laag schuift mee met de kaart,
  // dus het canvas telkens terugzetten op de linkerbovenhoek van het beeld
  const laag = K.kaart.createPane('stroomlijnen'); laag.style.zIndex = 350; laag.style.pointerEvents = 'none';
  laag.appendChild(c); SL.ctx = c.getContext('2d');
  const plaats = () => L.DomUtil.setPosition(c, K.kaart.containerPointToLayerPoint([0, 0]));
  const maat = () => { const s = K.kaart.getSize(), r = devicePixelRatio || 1; c.width = s.x * r; c.height = s.y * r; c.style.width = s.x + 'px'; c.style.height = s.y + 'px'; SL.ctx.setTransform(r, 0, 0, r, 0, 0); };
  maat(); plaats(); K.kaart.on('resize', maat);
  // tijdens schuiven en zoomen de sporen wissen en de lijntjes opnieuw laten beginnen
  K.kaart.on('move zoom', () => { plaats(); SL.ctx.clearRect(0, 0, c.width, c.height); for (const d of SL.deeltjes) d.px = null; });
  // na schuiven of zoomen alle lijntjes opnieuw in beeld verdelen
  K.kaart.on('moveend', () => { zichtBijwerken(); for (const d of SL.deeltjes) nieuwDeeltje(d); });
  zichtBijwerken(); for (const d of SL.deeltjes) nieuwDeeltje(d);
}

// starten (na elke tijdstap of zoom); de lus stopt vanzelf als de kaart niet in beeld is
function stroomStart() {
  if (!K.kaart || !NET.atlas || A.t == null) return;
  stroomCanvas();
  if (!SL.raf) { SL.vorige = performance.now(); SL.raf = requestAnimationFrame(stroomStap); }
}
function stroomStap(nu) {
  if (document.hidden || $('tab-kaart').hidden) { SL.raf = 0; return; }
  const dt = Math.min(0.1, (nu - SL.vorige) / 1000); SL.vorige = nu;
  const ctx = SL.ctx, c = SL.canvas, kn = stroomKnNu();
  const mpp = meterPerPx();
  // sporen laten vervagen
  ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = `rgba(0,0,0,${SL_VERVAAG})`; ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'round';
  for (const d of SL.deeltjes) {
    const p = baanPlek(d.b, d.s, d.off, kn), a = Math.min(1, Math.abs(p.kn) / 2.5);
    d.s += Math.sign(p.kn) * Math.min(4, Math.abs(p.kn)) * SL_PX_PER_KN * mpp * dt; d.leeftijd++;
    const xy = baanPlek(d.b, d.s, d.off, kn).xy;
    if (d.s < 0 || d.s > d.b.L || d.leeftijd > d.max || !inZicht(xy)) { nieuwDeeltje(d); continue; }
    const q = K.kaart.latLngToContainerPoint(naarLL(xy).reverse());
    if (d.px && Math.abs(p.kn) >= 0.1) {
      ctx.strokeStyle = p.grof ? SL_KLEUR_GROF : SL_KLEUR; ctx.globalAlpha = 0.6 + 0.4 * a; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(d.px.x, d.px.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    d.px = q;
  }
  ctx.globalAlpha = 1;
  SL.raf = requestAnimationFrame(stroomStap);
}
