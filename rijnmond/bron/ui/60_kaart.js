// Kaart (Leaflet, zoals de getijkaart) met reis en stroomatlas (08-12-2026, zie 62_atlaskaart.js): route gekleurd naar
// stroom mee/tegen, bruggen en sluizen, bootje per half uur, en de stroompijlen van dat moment.
const K = { kaart: null, route: null, kw: null, boot: null, hier: null, wijs: null };
function maakKaart() {
  if (K.kaart) { K.kaart.invalidateSize(); return; }
  // alleen de kaart: geen lagenkeuze en geen zoomknoppen, zoomen gaat met de vingers (verzoek Arjen 08-12-2026)
  K.kaart = L.map('kaart', { zoomControl: false, attributionControl: true, zoomSnap: 0.25 }).setView([51.88, 4.55], 10);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: '© Esri' }).addTo(K.kaart);
  // de tijd (HW HvH, vertrektijd) linksboven op de kaart: de kaartinformatie zit vooral in de horizontale verdeling
  const Tijd = L.Control.extend({ onAdd() { const d = $('schuiftijd'); L.DomEvent.disableClickPropagation(d); return d; } });
  new Tijd({ position: 'topleft' }).addTo(K.kaart);
  // knop Alleen stroomatlas op de kaart (verzoek Arjen 08-12-2026); alleen zichtbaar met een geplande reis
  const AtlasKnop = L.Control.extend({ onAdd() {
    const b = L.DomUtil.create('button', 'kaartknop'); b.type = 'button'; b.id = 'atlasKnop'; b.hidden = true;
    L.DomEvent.disableClickPropagation(b); L.DomEvent.on(b, 'click', () => zetReis(!A.reis));
    return b;
  } });
  new AtlasKnop({ position: 'topright' }).addTo(K.kaart);
  A.laag = L.layerGroup().addTo(K.kaart);   // stroompijlen onder de route
  K.kaart.on('click', e => kaartKlik([e.latlng.lng, e.latlng.lat]));
  K.kaart.on('zoomend', tekenAtlas);
  kaartRoute(); kaartHier(); toonWijs();
}
const kleurVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
// route, bruggen en sluizen (alleen met Reis weergeven aan); daarna de kaart begrenzen of op de route zetten, tijd op het vertrek
function kaartRoute() {
  if (!K.kaart) return;
  K.route?.remove(); K.kw?.remove(); K.route = K.kw = null;
  const h = S.route;
  if (h && A.reis) {
    K.route = L.layerGroup().addTo(K.kaart); K.kw = L.layerGroup().addTo(K.kaart);
    // de route als dunne rode lijn (verzoek Arjen 08-12-2026); de stroom staat in de pijlen en bij het bootje.
    // Vaste kleur (token atlas-reis): de kaartondergrond is altijd licht.
    L.polyline(h.spoor.map(p => naarLL(p[1]).reverse()), { color: '#c23a2b', weight: 3, opacity: 0.9 }).addTo(K.route);
    for (const g of (S.relevant?.tonen || h.gebeurtenissen)) {
      if (!g.ll) continue;
      const [k, woord] = kaartStatus(g);
      L.circleMarker([g.ll[1], g.ll[0]], { radius: 8, color: '#fff', weight: 2, fillColor: kleurVar('--band-' + (k === 'grijs' ? 'oranje' : k)), fillOpacity: 1 })
        .bindPopup(`<b>${esc(g.naam)}</b><br>${esc(woord)}${g.ruimte != null ? `<br>${g.soort === 'brug' ? tt('schipBrug') : tt('ruimte')} ${cm(g.ruimte)} cm` : ''}${g.regel?.spelingHW != null ? `<br>${esc(regelTekst(g))}` : ''}<br>${dk(g.tAan)}`).addTo(K.kw);
    }
  }
  // nieuwe reis of Reis weergeven omgezet: kaart opnieuw begrenzen of op de route zetten en de tijd op het vertrek (of nu);
  // anders (bijv. ander thema) alleen opnieuw tekenen op het gekozen tijdstip
  const nieuw = h !== K.getoond || A.reis !== K.reisGetoond || A.t == null;
  K.getoond = h; K.reisGetoond = A.reis;
  if (nieuw) { kaartGrens(); kaartNu(); } else tekenKaartTijd();
}
function kaartHier() {
  if (!K.kaart || !S.hier) return;
  K.hier?.remove();
  K.hier = L.circleMarker([S.hier.ll[1], S.hier.ll[0]], { radius: 7, color: kleurVar('--accent'), weight: 3, fillOpacity: 0.3 }).bindPopup(esc(S.hier.naam)).addTo(K.kaart);
}

// ---- aanwijzen op de kaart (1.1): vertrekpunt, bestemming of thuishaven; springt naar een haven (≤ 500 m) of naar de vaarweg ----
const WIJS_HAVEN = 500;
function startWijs(wat) {
  S.wijs = wat; toonTab('kaart'); toonWijs();
}
function toonWijs() {
  const m = $('wijsMelding'); if (!m) return;
  const wat = { van: TAAL === 'nl' ? 'het vertrekpunt' : 'the departure point', naar: TAAL === 'nl' ? 'de bestemming' : 'the destination', thuis: TAAL === 'nl' ? 'de thuishaven' : 'the home port' }[S.wijs];
  m.hidden = !S.wijs;
  m.innerHTML = S.wijs ? `${TAAL === 'nl' ? 'Tik op de kaart voor' : 'Tap the map for'} <b>${wat}</b>. ${TAAL === 'nl' ? 'De keuze springt naar de dichtstbijzijnde haven (binnen 500 m) of anders naar de vaarweg.' : 'It snaps to the nearest harbour (within 500 m) or else to the fairway.'} <button type="button" class="knop stil klein" id="wijsStop">${TAAL === 'nl' ? 'annuleren' : 'cancel'}</button>` : '';
  if (S.wijs) $('wijsStop').onclick = () => { S.wijs = null; toonWijs(); };
  if (K.kaart) { K.kaart.getContainer().style.cursor = S.wijs ? 'crosshair' : ''; kaartGrens(); }
}
function kaartKlik(ll) {
  if (!S.wijs) return;
  const p = naarXY(ll), lengte = actiefSchip().lengte;
  let beste = null;
  for (const h of PLAATSEN) {
    if (h.groep === 'poort' || (h.groep !== 'plaats' && !havenPast(h, lengte))) continue;
    const q = naarXY(h.ll), d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d <= WIJS_HAVEN && (!beste || d < beste.d)) beste = { id: h.id, d, ll: h.ll };
  }
  if (!beste) { const plek = plekOpNet(NET, ll); beste = { id: kaartId(plek.ll), ll: plek.ll, d: plek.d }; kaartPunt(beste.id); }
  const wat = S.wijs; S.wijs = null; toonWijs();
  K.wijsPunt?.remove();
  K.wijsPunt = L.circleMarker([beste.ll[1], beste.ll[0]], { radius: 8, color: kleurVar('--accent'), weight: 3, fillOpacity: 0.5 }).bindPopup(esc(plaatsBijId(beste.id).naam)).addTo(K.kaart);
  if (wat === 'thuis') { vulPlaatsKeuzes(); $('sThuis').value = beste.id; bewaarSchip(); toonTab('schip'); return; }
  vulPlaatsKeuzes(); $(wat).value = beste.id; S.vensters = null;
  toonTab('reis'); melding($('reisMelding'), `${wat === 'van' ? tt('van') : tt('naar')}: ${esc(plaatsBijId(beste.id).naam)}`, 'ok');
}
