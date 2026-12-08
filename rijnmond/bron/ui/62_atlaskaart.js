// Kaart met reis en stroomatlas (verzoek Arjen 08-12-2026: kaart, reis en stroomatlas samen op één tabblad).
// Eén Leaflet-kaart (60_kaart.js) met de stroompijlen uit de open stroomatlas (gegevens/atlas.json) erop, per half uur.
//  - Reis weergeven (aan, alleen met een geplande reis): de route (stroom mee/tegen), bruggen en sluizen, en het bootje; de
//    schuif loopt in stappen van een half uur van vertrek tot aankomst, het bootje schuift over de route mee, de pijlen
//    tonen de stroom op dat moment. De kaart is niet begrensd (de route kan buiten het atlasgebied lopen).
//  - Reis weergeven uit: alleen de stroomatlas; de kaart is begrensd tot het atlasgebied en de schuif loopt per half uur
//    van HW−6 tot HW+6 Hoek van Holland; −/+ 30 min lopen door naar het vorige of volgende HW.
// Pijlen langs de rivieras: lengte en dikte naar de snelheid, gestippeld = grote foutmarge; dezelfde correctie als in het
// rekenen (factor en verschuiving per groep).
const HALF = 30 * MIN;
const A = { laag: null, t: null, hw: null, reis: true, gebied: null, richting: null };

// richting van oplopende km per rekenpunt: naar het volgende punt van dezelfde tak (of weg van het vorige)
function atlasRichtingen() {
  if (A.richting) return A.richting;
  const per = new Map();
  for (const p of NET.atlas.punten.values()) { const tak = p.id.split('_')[0], km = parseFloat(p.id.split('_')[1]); (per.get(tak) || per.set(tak, []).get(tak)).push({ p, km }); }
  A.richting = new Map();
  for (const lijst of per.values()) {
    lijst.sort((a, b) => a.km - b.km);
    lijst.forEach((x, i) => {
      const a = naarXY(x.p.ll), b = lijst[i + 1] ? naarXY(lijst[i + 1].p.ll) : null, v = lijst[i - 1] ? naarXY(lijst[i - 1].p.ll) : null;
      const [dx, dy] = b ? [b[0] - a[0], b[1] - a[1]] : v ? [a[0] - v[0], a[1] - v[1]] : [1, 0], n = Math.hypot(dx, dy) || 1;
      A.richting.set(x.p.id, [dx / n, dy / n]);
    });
  }
  return A.richting;
}

// stroom (kn, + = richting oplopende km) op rekenpunt p, uur u t.o.v. HW HvH (−6 … 6), weging w (1 = springtij, 0 = doodtij)
function atlasKn(p, u, w) {
  const x = Math.max(0, Math.min(12, u + 6 - (p.g?.verschuiving_min || 0) / 60)), k = Math.min(11, Math.floor(x));
  return (p.g?.factor ?? 1) * atlasWaarde(p, { k, f: x - k, w }) / KN;
}

// het atlasgebied (met wat rand); null zonder atlas
function atlasGebied() {
  if (!A.gebied && NET.atlas) A.gebied = L.latLngBounds([...NET.atlas.punten.values()].map(p => [p.ll[1], p.ll[0]])).pad(0.08);
  return A.gebied;
}
const reisAan = () => !!S.route && A.reis;

// kaart begrenzen (alleen stroomatlas) of vrijlaten (reis, of aanwijzen op de kaart)
function kaartGrens() {
  const k = K.kaart, g = atlasGebied(); if (!k) return;
  if (!reisAan() && g && !S.wijs) {
    k.setMinZoom(0); k.options.maxBoundsViscosity = 1; k.setMaxBounds(g);
    k.fitBounds(g); k.setMinZoom(k.getBoundsZoom(g));
  } else {
    k.setMaxBounds(null); k.setMinZoom(7);
    if (reisAan()) k.fitBounds(L.latLngBounds(S.route.spoor.map(p => naarLL(p[1]).reverse())).pad(0.1));
  }
}

// ---- tijd: A.t, met het dichtstbijzijnde HW Hoek van Holland (astronomisch) in A.hw ----
function kaartTijd(t) {
  A.t = t; A.hw = S.omg ? naasteHW(hwAstro(S.omg), t) : null; A.ref = getijRef(t);
  tekenKaartTijd();
}
// HW Hoek van Holland waar de tekst naar verwijst (verzoek Arjen 08-12-2026): na een HW blijft dat HW het ijkpunt tot het
// LW erna; voorbij dat LW springt het door naar het volgende HW. LW = het laagste water tussen twee HW's (astronomisch,
// dus bij een dubbel laagwater het laagste van de twee). { hw, lw } of null buiten de reeks.
function getijRef(t) {
  const hw = S.omg ? hwAstro(S.omg) : [], r = S.omg?.stations?.HOEK?.astro;
  if (!r || hw.length < 2) return A.hw ? { hw: A.hw, lw: null } : null;
  let i = hw.findIndex(h => h.t > t);
  if (i === 0) return { hw: hw[0], lw: null };
  if (i < 0) return { hw: hw[hw.length - 1], lw: null };
  const a = hw[i - 1], b = hw[i];
  let lw = null;
  for (let k = Math.ceil((a.t - r.t0) / r.dt); r.t0 + k * r.dt < b.t; k++) { const v = r.a[k]; if (!isNaN(v) && (!lw || v < lw.h)) lw = { t: r.t0 + k * r.dt, h: v }; }
  return lw && t > lw.t ? { hw: b, lw } : { hw: a, lw };
}
// Vertrek (met reis) of Nu: het halve uur rond dit moment (zonder reis)
function kaartNu() {
  if (reisAan()) return kaartTijd(S.route.vertrek);
  kaartTijd(Math.round(Date.now() / HALF) * HALF);
}
// een half uur verder of terug; met reis binnen vertrek … aankomst, zonder reis voorbij HW±6 door naar het vorige of volgende HW
function kaartStap(d) {
  const h = S.route;
  const heel = t => d > 0 ? Math.floor(t / HALF) * HALF + HALF : Math.ceil(t / HALF) * HALF - HALF;
  if (reisAan()) return kaartTijd(Math.max(h.vertrek, Math.min(h.aankomst, heel(A.t ?? h.vertrek))));
  kaartTijd(heel(A.t ?? Date.now()));
}
// afspelen (verzoek Arjen 08-12-2026): elke seconde een half uur verder; met reis van vertrek tot aankomst (staat de tijd al
// op de aankomst, dan begint hij bij het vertrek), zonder reis tot je weer op de knop tikt
const SPEEL_MS = 1000;
function speel(aan = !A.speel) {
  clearInterval(A.speel); A.speel = null;
  if (aan) {
    if (reisAan() && A.t >= S.route.aankomst) kaartTijd(S.route.vertrek);
    A.speel = setInterval(() => { if (reisAan() && A.t >= S.route.aankomst) return speel(false); kaartStap(1); }, SPEEL_MS);
  }
  const b = $('kaartSpeel'); if (b) { b.textContent = A.speel ? '⏸' : '▶'; b.setAttribute('aria-label', A.speel ? (TAAL === 'nl' ? 'stoppen' : 'pause') : (TAAL === 'nl' ? 'afspelen' : 'play')); }
}
// de reis is de standaard (route, bootje en stroompijlen); knop Alleen stroomatlas (aan/uit): alleen de pijlen, kaart begrensd
function zetReis(aan) {
  A.reis = aan; kaartRoute(); kaartGrens(); kaartNu();
}

// plek op de geplande reis op tijdstip t: { xy, c (m/s, + = mee), traject } of null buiten de reis
function reisPlek(h, t) {
  if (!h || t < h.vertrek || t > h.aankomst) return null;
  const sp = h.spoor; let i = 0; while (i < sp.length - 2 && sp[i + 1][0] < t) i++;
  const a = sp[i], b = sp[i + 1] || a, f = b[0] > a[0] ? Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))) : 0;
  return { xy: [a[1][0] + f * (b[1][0] - a[1][0]), a[1][1] + f * (b[1][1] - a[1][1])], c: b[2], traject: h.trajecten.find(x => t >= x.t0 && t <= x.t1) };
}

// bootje op de route met de stroom ter plekke (uit de reisberekening) als label erboven
function tekenBoot() {
  K.boot?.remove(); K.boot = null;
  if (!reisAan()) return;
  const p = reisPlek(S.route, A.t); if (!p) return;
  const nl = TAAL === 'nl', kn = p.c / KN, stroom = Math.abs(kn) < 0.05 ? (nl ? 'geen stroom' : 'no current') : `${komma(Math.abs(kn), 1)} kn ${kn > 0 ? tt('mee') : tt('tegen')}`;
  K.boot = L.marker(naarLL(p.xy).reverse(), { icon: L.divIcon({ className: 'bootje', iconSize: [16, 16] }), zIndexOffset: 1000 })
    .bindTooltip(`${p.traject ? esc(p.traject.naam) + ': ' : ''}${stroom}`, { permanent: true, direction: 'top', offset: [0, -10] }).addTo(K.kaart);
}

// "3h15 voor" / "1h30 na" (Engels: before/after); precies op het moment zelf alleen "0h00"
function voorNa(ms) {
  const m = Math.round(ms / MIN), a = Math.abs(m), u = `${Math.floor(a / 60)}h${String(a % 60).padStart(2, '0')}`;
  return m === 0 ? u : `${u} ${m < 0 ? (TAAL === 'nl' ? 'voor' : 'before') : (TAAL === 'nl' ? 'na' : 'after')}`;
}

function tekenKaartTijd() {
  if (!K.kaart) return;
  tekenAtlas(); tekenBoot();
  const nl = TAAL === 'nl', d = A.hw ? A.t - A.hw.t : null, h = S.route;
  // weergave (verzoek Arjen 08-12-2026), onder elkaar:
  //   HW HvH 14h25 (1h30 na)                het HW en het getoonde moment t.o.v. dat HW (alleen stroomatlas: "= 15h55" erachter)
  //   vertrektijd 15h00 (1h40 na) = 16h40   alleen met reis: het vertrek, de tijd sinds vertrek en de werkelijke tijd
  // "voor" en "na" in plaats van − en + (verzoek Arjen 08-12-2026)
  const regels = [];
  // alleen stroomatlas (verzoek Arjen 08-12-2026), onder elkaar:
  //   1h30 na HW HvH op wo 9-12 16h00
  //   HW HvH is op wo 9-12 14h30
  if (!reisAan() && A.ref) {
    const dr = Math.round((A.t - A.ref.hw.t) / MIN);
    regels.push(`<b>${dr === 0 ? (nl ? 'bij' : 'at') : voorNa(A.t - A.ref.hw.t)} HW HvH ${nl ? 'op' : 'on'} ${dagH(A.t)}</b>`);
    regels.push(`HW HvH ${nl ? 'is op' : 'is on'} ${dagH(A.ref.hw.t)}`);
  } else if (d != null) regels.push(`<b>HW HvH ${klokH(A.hw.t)} (${voorNa(d)})</b>`);
  if (reisAan()) regels.push(`${nl ? 'vertrektijd' : 'departure'} ${klokH(h.vertrek)} (${voorNa(A.t - h.vertrek)}) = ${klokH(A.t)}`);
  $('schuiftijd').innerHTML = regels.map(r => `<div>${r}</div>`).join('');
  // de reis is de standaard; de knop op de kaart zegt waar hij heen gaat: "Stroomatlas" (alleen de atlas) of "+ Reis" (reis
  // er weer bij). Zonder reis geen knop: dan altijd alleen de atlas.
  const knop = $('atlasKnop');
  if (knop) { knop.hidden = !h; knop.textContent = A.reis ? (nl ? 'Stroomatlas' : 'Current atlas') : (nl ? '+ Reis' : '+ Trip'); }
  $('kaartNu').textContent = reisAan() ? (nl ? 'Vertrek' : 'Departure') : (nl ? 'Nu' : 'Now');
  for (const el of document.querySelectorAll('.alleenReis')) el.hidden = !reisAan();
}

function tekenAtlas() {
  if (!K.kaart || !A.laag) return;
  A.laag.clearLayers();
  if (!NET.atlas || A.t == null) return;
  const w = getijWeging(A.t), r = atlasRichtingen(), z = K.kaart.getZoom();
  // stroom op het precieze tijdstip (ook tussen hele uren)
  const uur = A.hw ? Math.max(-6, Math.min(6, (A.t - A.hw.t) / UUR)) : 0;
  // uitdunnen naar zoom: om de 4, 2 of elke km een pijl; pijllengte (m per knoop) past bij die afstand
  const stap = z < 10.5 ? 4 : z < 11.5 ? 2 : 1, schaal = 450 * stap;
  // de ondergrond is altijd licht: vaste kaartkleuren (tokens atlas-pijl, atlas-pijl-licht, atlas-stil), dikte naar de snelheid
  const kleur = kn => Math.abs(kn) < 1 ? '#0b4f8a' : '#0b2545', dikte = kn => Math.abs(kn) < 1 ? 2 : Math.abs(kn) < 2 ? 3 : 4;
  const getallen = [];
  for (const p of NET.atlas.punten.values()) {
    if (Math.round(parseFloat(p.id.split('_')[1])) % stap) continue;
    const kn = atlasKn(p, uur, w), d = r.get(p.id), a = naarXY(p.ll), grof = p.kwaliteit !== 'goed';
    if (Math.abs(kn) < 0.1) { L.circleMarker([p.ll[1], p.ll[0]], { radius: 2, color: '#5b6b7b', weight: 1, fillOpacity: 1 }).bindTooltip(`${p.naam}: ${TAAL === 'nl' ? 'stil' : 'slack'}`).addTo(A.laag); continue; }
    const len = Math.min(3.5, Math.abs(kn)) * schaal, s = Math.sign(kn), ux = d[0] * s, uy = d[1] * s;
    const kop = [a[0] + ux * len / 2, a[1] + uy * len / 2], staart = [a[0] - ux * len / 2, a[1] - uy * len / 2];
    const pk = Math.max(len * 0.4, 0.25 * schaal), zij = pk * 0.55;
    const v1 = [kop[0] - ux * pk - uy * zij, kop[1] - uy * pk + ux * zij], v2 = [kop[0] - ux * pk + uy * zij, kop[1] - uy * pk - ux * zij];
    const ll = xy => naarLL(xy).reverse(), c = kleur(kn);
    const tip = `${p.naam}: ${komma(Math.abs(kn), 1)} kn${p.kwaliteit === ATLAS_ONDERGRENS ? ` (${TAAL === 'nl' ? 'ondergrens: getij bij lage rivierafvoer' : 'lower bound: tide at low river discharge'})` : grof ? ` (${TAAL === 'nl' ? 'grote foutmarge' : 'large margin of error'})` : ''}`;
    L.polyline([ll(staart), ll(kop)], { color: c, weight: dikte(kn), dashArray: grof ? '4 4' : null }).bindTooltip(tip).addTo(A.laag);
    L.polygon([ll(kop), ll(v1), ll(v2)], { color: c, weight: 1, fillColor: c, fillOpacity: 1 }).bindTooltip(tip).addTo(A.laag);
    // getal bij een deel van de pijlen (verzoek Arjen 08-12-2026): hoogstens één per GETAL_AFSTAND pixels, op elk zoomniveau,
    // zodat er een overzicht van de stroomsnelheid ontstaat zonder dat de kaart volloopt
    const pt = K.kaart.latLngToContainerPoint([p.ll[1], p.ll[0]]);
    if (!getallen.some(q => Math.hypot(q.x - pt.x, q.y - pt.y) < GETAL_AFSTAND)) {
      getallen.push(pt);
      L.marker([p.ll[1], p.ll[0]], { icon: L.divIcon({ className: 'atlasgetal', html: komma(Math.abs(kn), 1), iconSize: [30, 14], iconAnchor: [-6, 7] }), interactive: false }).addTo(A.laag);
    }
  }
}
const GETAL_AFSTAND = 70;   // px tussen de getallen bij de stroompijlen
