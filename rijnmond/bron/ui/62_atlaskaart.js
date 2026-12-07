// Tabblad Stroomatlas (verzoek Arjen 08-12-2026, eerst als opzet): per uur t.o.v. HW Hoek van Holland een kaart met de stroom
// uit de open stroomatlas (gegevens/atlas.json), met de spring/doodtij-weging van dat tijdstip. Pijlen langs de rivieras:
// lengte en kleur naar de snelheid, het getal in knopen. Gestippeld = grote foutmarge. Dezelfde correctie als in het rekenen
// (factor en verschuiving per groep).
const A = { kaart: null, laag: null, uur: 0, t: null, hw: null };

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
const atlasWeging = () => getijWeging(A.t ?? Date.now());

function maakAtlasKaart() {
  if (!NET.atlas) { $('atlasInfo').textContent = TAAL === 'nl' ? 'De stroomatlas is niet geladen.' : 'The current atlas is not loaded.'; return; }
  if (A.kaart) { A.kaart.invalidateSize(); tekenAtlas(); return; }
  // kaart begrensd tot het atlasgebied (met wat rand): niet weg te schuiven, niet verder uit te zoomen dan het hele gebied
  const ll = [...NET.atlas.punten.values()].map(p => [p.ll[1], p.ll[0]]), gebied = L.latLngBounds(ll).pad(0.08);
  A.kaart = L.map('atlasKaart', { zoomControl: true, maxBounds: gebied, maxBoundsViscosity: 1, zoomSnap: 0.25 });
  A.kaart.fitBounds(gebied); A.kaart.setMinZoom(A.kaart.getBoundsZoom(gebied));
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: '© Esri' }).addTo(A.kaart);
  A.laag = L.layerGroup().addTo(A.kaart);
  A.kaart.on('zoomend', tekenAtlas);
  atlasNu(); tekenAtlas();
}

// A.t: het tijdstip; A.hw = het dichtstbijzijnde HW Hoek van Holland (astronomisch); A.uur = heel uur t.o.v. dat HW (schuif)
function atlasZet(t) {
  const hw = naasteHW(hwAstro(S.omg), t);
  A.hw = hw; A.t = t; A.uur = hw ? Math.max(-6, Math.min(6, Math.round((t - hw.t) / UUR))) : 0;
  $('atlasUur').value = A.uur;
}
// Nu: het hele uur t.o.v. HW rond dit moment
function atlasNu() { atlasZet(Date.now()); if (A.hw) A.t = A.hw.t + A.uur * UUR; }
// Vertrek: het vertrek van de geplande reis; +1/−1 u volgen dan de reis uur voor uur
function atlasVertrek() { if (S.route) { atlasZet(S.route.vertrek); tekenAtlas(); } }
// een uur verder of terug; voorbij HW±6 gaat het door naar het vorige of volgende HW
function atlasStap(d) { atlasZet((A.t ?? Date.now()) + d * UUR); tekenAtlas(); }
function atlasSchuif(u) { if (A.hw) { A.uur = u; A.t = A.hw.t + u * UUR; } else A.uur = u; tekenAtlas(); }

// plek op de geplande reis op tijdstip t: { xy, c (m/s, + = mee), traject } of null buiten de reis
function reisPlek(h, t) {
  if (!h || t < h.vertrek || t > h.aankomst) return null;
  const sp = h.spoor; let i = 0; while (i < sp.length - 2 && sp[i + 1][0] < t) i++;
  const a = sp[i], b = sp[i + 1] || a, f = b[0] > a[0] ? Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))) : 0;
  return { xy: [a[1][0] + f * (b[1][0] - a[1][0]), a[1][1] + f * (b[1][1] - a[1][1])], c: b[2], traject: h.trajecten.find(x => t >= x.t0 && t <= x.t1) };
}
function tekenAtlasReis() {
  const h = S.route, nl = TAAL === 'nl';
  $('atlasVertrek').hidden = !h;
  if (S.hier) L.circleMarker([S.hier.ll[1], S.hier.ll[0]], { radius: 7, color: '#0b4f8a', weight: 3, fillOpacity: 0.3 }).bindTooltip(S.hier.naam).addTo(A.laag);
  if (!h) return '';
  L.polyline(h.spoor.map(p => naarLL(p[1]).reverse()), { color: '#d9861c', weight: 3, opacity: 0.8, interactive: false }).addTo(A.laag);
  const p = reisPlek(h, A.t);
  if (!p) return nl ? `Reis: vertrek ${dk(h.vertrek)}, aankomst ${dk(h.aankomst)}` : `Trip: departure ${dk(h.vertrek)}, arrival ${dk(h.aankomst)}`;
  const kn = p.c / KN, stroom = Math.abs(kn) < 0.05 ? (nl ? 'geen stroom' : 'no current') : `${komma(Math.abs(kn), 1)} kn ${kn > 0 ? tt('mee') : tt('tegen')}`;
  L.marker(naarLL(p.xy).reverse(), { icon: L.divIcon({ className: 'bootje', iconSize: [16, 16] }) })
    .bindTooltip(`${p.traject ? esc(p.traject.naam) + ': ' : ''}${stroom}`, { permanent: true, direction: 'top', offset: [0, -10] }).addTo(A.laag);
  return '';   // het label bij het bootje zegt het al
}

function tekenAtlas() {
  if (!A.kaart) return;
  A.laag.clearLayers();
  const w = atlasWeging(), r = atlasRichtingen(), z = A.kaart.getZoom();
  // stroom op het precieze tijdstip (ook tussen hele uren, bv. bij het vertrek van de reis)
  const uur = A.hw ? Math.max(-6, Math.min(6, (A.t - A.hw.t) / UUR)) : A.uur;
  // uitdunnen naar zoom: om de 4, 2 of elke km een pijl; pijllengte (m per knoop) past bij die afstand
  const stap = z < 10.5 ? 4 : z < 11.5 ? 2 : 1, schaal = 450 * stap;
  // de ondergrond is altijd licht: vaste kaartkleuren uit het lichte thema (navy, accent), dikte naar de snelheid
  const kleur = kn => Math.abs(kn) < 1 ? '#0b4f8a' : '#0b2545', dikte = kn => Math.abs(kn) < 1 ? 2 : Math.abs(kn) < 2 ? 3 : 4;
  for (const p of NET.atlas.punten.values()) {
    if (Math.round(parseFloat(p.id.split('_')[1])) % stap) continue;
    const kn = atlasKn(p, uur, w), d = r.get(p.id), a = naarXY(p.ll), grof = p.kwaliteit !== 'goed';
    if (Math.abs(kn) < 0.1) { L.circleMarker([p.ll[1], p.ll[0]], { radius: 2, color: '#5b6b7b', weight: 1, fillOpacity: 1 }).bindTooltip(`${p.naam}: ${TAAL === 'nl' ? 'stil' : 'slack'}`).addTo(A.laag); continue; }
    const len = Math.min(3.5, Math.abs(kn)) * schaal, s = Math.sign(kn), ux = d[0] * s, uy = d[1] * s;
    const kop = [a[0] + ux * len / 2, a[1] + uy * len / 2], staart = [a[0] - ux * len / 2, a[1] - uy * len / 2];
    const pk = Math.max(len * 0.4, 0.25 * schaal), zij = pk * 0.55;
    const v1 = [kop[0] - ux * pk - uy * zij, kop[1] - uy * pk + ux * zij], v2 = [kop[0] - ux * pk + uy * zij, kop[1] - uy * pk - ux * zij];
    const ll = xy => naarLL(xy).reverse(), c = kleur(kn);
    const tip = `${p.naam}: ${komma(Math.abs(kn), 1)} kn${grof ? ` (${TAAL === 'nl' ? 'grote foutmarge' : 'large margin of error'})` : ''}`;
    L.polyline([ll(staart), ll(kop)], { color: c, weight: dikte(kn), dashArray: grof ? '4 4' : null }).bindTooltip(tip).addTo(A.laag);
    L.polygon([ll(kop), ll(v1), ll(v2)], { color: c, weight: 1, fillColor: c, fillOpacity: 1 }).bindTooltip(tip).addTo(A.laag);
    if (z >= 11.75) L.marker([p.ll[1], p.ll[0]], { icon: L.divIcon({ className: 'atlasgetal', html: komma(Math.abs(kn), 1), iconSize: [30, 14], iconAnchor: [-6, 7] }), interactive: false }).addTo(A.laag);
  }
  // HW+2 HvH · di 8-12 14:20 (HW 12:20); tussen hele uren als HW+2:20
  const d = A.hw ? A.t - A.hw.t : A.uur * UUR, u = d === 0 ? 'HW' : d % UUR === 0 ? `HW${d > 0 ? '+' : '−'}${Math.abs(d / UUR)}` : `HW${hwKort(d).replace('-', '−')}`;
  $('atlasUurTekst').textContent = A.hw ? `${u} HvH · ${dk(A.t)} (HW ${klok(A.hw.t)})` : `${u} HvH`;
  $('atlasInfo').textContent = tekenAtlasReis();
}
