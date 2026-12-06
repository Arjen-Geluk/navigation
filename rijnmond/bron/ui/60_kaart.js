// Kaart (Leaflet, zoals de getijkaart): route gekleurd naar stroom mee/tegen, bruggen en sluizen, tijdschuif met bootje.
const K = { kaart: null, route: null, kw: null, boot: null, hier: null, wijs: null };
function maakKaart() {
  if (K.kaart) { K.kaart.invalidateSize(); return; }
  K.kaart = L.map('kaart', { zoomControl: true, attributionControl: true }).setView([51.88, 4.55], 10);
  const topo = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: '© Esri' }).addTo(K.kaart);
  const lucht = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: '© Esri' });
  const zee = L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenSeaMap' }).addTo(K.kaart);
  L.control.layers({ Kaart: topo, Luchtfoto: lucht }, { OpenSeaMap: zee }).addTo(K.kaart);
  K.kaart.on('click', e => kaartKlik([e.latlng.lng, e.latlng.lat]));
  kaartRoute(); kaartHier(); toonWijs();
}
const kleurVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function kaartRoute() {
  if (!K.kaart) return;
  K.route?.remove(); K.kw?.remove(); K.boot?.remove(); K.route = K.kw = K.boot = null;
  const h = S.route; if (!h) return;
  K.route = L.layerGroup().addTo(K.kaart); K.kw = L.layerGroup().addTo(K.kaart);
  const kl = { mee: kleurVar('--stroom-mee'), tegen: kleurVar('--stroom-tegen'), geen: kleurVar('--stroom-geen') };
  const cat = c => c > 0.1 ? 'mee' : c < -0.1 ? 'tegen' : 'geen';
  let stuk = [], huidig = null;
  const sluit = () => { if (stuk.length > 1) L.polyline(stuk, { color: kl[huidig], weight: 6, opacity: 0.9 }).addTo(K.route); };
  let vorig = null;
  for (let i = 0; i < h.spoor.length; i++) {
    const [, xy, c] = h.spoor[i], ll = naarLL(xy).reverse();
    if (i === 0) stuk = [ll];
    else {
      const k = cat(c);
      if (huidig && k !== huidig) { sluit(); stuk = [vorig]; }
      huidig = k; stuk.push(ll);
    }
    vorig = ll;
  }
  sluit();
  for (const g of (S.relevant?.tonen || h.gebeurtenissen)) {
    if (!g.ll) continue;
    const [k, woord] = kaartStatus(g);
    L.circleMarker([g.ll[1], g.ll[0]], { radius: 8, color: '#fff', weight: 2, fillColor: kleurVar('--band-' + (k === 'grijs' ? 'oranje' : k)), fillOpacity: 1 })
      .bindPopup(`<b>${esc(g.naam)}</b><br>${esc(woord)}${g.ruimte != null ? `<br>${tt('ruimte')} ${cm(g.ruimte)} cm` : ''}${g.regel?.spelingHW != null ? `<br>${esc(regelTekst(g))}` : ''}<br>${dk(g.tAan)}`).addTo(K.kw);
  }
  K.boot = L.marker(naarLL(h.spoor[0][1]).reverse(), { icon: L.divIcon({ className: 'bootje', iconSize: [16, 16] }) }).addTo(K.kaart);
  K.kaart.fitBounds(L.latLngBounds(h.spoor.map(p => naarLL(p[1]).reverse())).pad(0.1));
  $('schuif').value = 0; schuif();
}
function kaartHier() {
  if (!K.kaart || !S.hier) return;
  K.hier?.remove();
  K.hier = L.circleMarker([S.hier.ll[1], S.hier.ll[0]], { radius: 7, color: kleurVar('--accent'), weight: 3, fillOpacity: 0.3 }).bindPopup(esc(S.hier.naam)).addTo(K.kaart);
}
function schuif() {
  const h = S.route; if (!h) { $('schuiftijd').textContent = ''; return; }
  const t = h.vertrek + (+$('schuif').value / 1000) * h.reistijd, sp = h.spoor;
  let i = 0; while (i < sp.length - 2 && sp[i + 1][0] < t) i++;
  const a = sp[i], b = sp[i + 1] || a, f = b[0] > a[0] ? Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))) : 0;
  const xy = [a[1][0] + f * (b[1][0] - a[1][0]), a[1][1] + f * (b[1][1] - a[1][1])];
  K.boot?.setLatLng(naarLL(xy).reverse());
  const tr = h.trajecten.find(x => t >= x.t0 && t <= x.t1), c = b[2] / KN;
  $('schuiftijd').textContent = `${dk(t)}${tr ? ' · ' + tr.naam : ''} · ${Math.abs(c) < 0.05 ? '0 kn' : `${komma(Math.abs(c), 1)} kn ${c > 0 ? tt('mee') : tt('tegen')}`}`;
  $('kaartInfo').textContent = TAAL === 'nl' ? 'Schuif door de tijd: het bootje volgt de route met de berekende snelheid over de grond.' : 'Slide through time: the boat follows the route at the computed speed over ground.';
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
  if (K.kaart) K.kaart.getContainer().style.cursor = S.wijs ? 'crosshair' : '';
}
function kaartKlik(ll) {
  if (!S.wijs) return;
  const p = naarXY(ll), lengte = actiefSchip().lengte;
  let beste = null;
  for (const h of PLAATSEN) {
    if (h.groep !== 'plaats' && !havenPast(h, lengte)) continue;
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
