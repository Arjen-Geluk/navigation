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

// tijdstip A.t: het hele uur rond nu; A.hw = het dichtstbijzijnde HW Hoek van Holland (astronomisch), A.uur = uur t.o.v. dat HW
function atlasZet(t) {
  const hw = naasteHW(hwAstro(S.omg), t);
  A.hw = hw; A.uur = hw ? Math.max(-6, Math.min(6, Math.round((t - hw.t) / UUR))) : 0;
  A.t = hw ? hw.t + A.uur * UUR : t;
  $('atlasUur').value = A.uur;
}
function atlasNu() { atlasZet(Date.now()); }
// een uur verder of terug; voorbij HW±6 gaat het door naar het volgende of vorige HW
function atlasStap(d) { atlasZet((A.t ?? Date.now()) + d * UUR); tekenAtlas(); }
function atlasSchuif(u) { if (A.hw) { A.uur = u; A.t = A.hw.t + u * UUR; } else A.uur = u; tekenAtlas(); }

function tekenAtlas() {
  if (!A.kaart) return;
  A.laag.clearLayers();
  const w = atlasWeging(), r = atlasRichtingen(), z = A.kaart.getZoom();
  // uitdunnen naar zoom: om de 4, 2 of elke km een pijl; pijllengte (m per knoop) past bij die afstand
  const stap = z < 10.5 ? 4 : z < 11.5 ? 2 : 1, schaal = 450 * stap;
  // de ondergrond is altijd licht: vaste kaartkleuren uit het lichte thema (navy, accent), dikte naar de snelheid
  const kleur = kn => Math.abs(kn) < 1 ? '#0b4f8a' : '#0b2545', dikte = kn => Math.abs(kn) < 1 ? 2 : Math.abs(kn) < 2 ? 3 : 4;
  for (const p of NET.atlas.punten.values()) {
    if (Math.round(parseFloat(p.id.split('_')[1])) % stap) continue;
    const kn = atlasKn(p, A.uur, w), d = r.get(p.id), a = naarXY(p.ll), grof = p.kwaliteit !== 'goed';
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
  // HW+2 HvH · di 8-12 14:20 (HW 12:20)
  const u = A.uur === 0 ? 'HW' : `HW${A.uur > 0 ? '+' : '−'}${Math.abs(A.uur)}`;
  $('atlasUurTekst').textContent = A.hw ? `${u} HvH · ${dk(A.t)} (HW ${klok(A.hw.t)})` : `${u} HvH`;
}
