// Kaart (Leaflet, zoals de getijkaart): route gekleurd naar stroom mee/tegen, bruggen en sluizen, tijdschuif met bootje.
const K = { kaart: null, route: null, kw: null, boot: null, hier: null };
function maakKaart() {
  if (K.kaart) { K.kaart.invalidateSize(); return; }
  K.kaart = L.map('kaart', { zoomControl: true, attributionControl: true }).setView([51.88, 4.55], 10);
  const topo = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: '© Esri' }).addTo(K.kaart);
  const lucht = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: '© Esri' });
  const zee = L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenSeaMap' }).addTo(K.kaart);
  L.control.layers({ Kaart: topo, Luchtfoto: lucht }, { OpenSeaMap: zee }).addTo(K.kaart);
  kaartRoute(); kaartHier();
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
  for (const g of h.gebeurtenissen) {
    if (!g.ll) continue;
    const [k, woord] = kaartStatus(g);
    L.circleMarker([g.ll[1], g.ll[0]], { radius: 8, color: '#fff', weight: 2, fillColor: kleurVar('--band-' + (k === 'grijs' ? 'oranje' : k)), fillOpacity: 1 })
      .bindPopup(`<b>${esc(g.naam)}</b><br>${esc(woord)}${g.ruimte != null ? `<br>${tt('ruimte')} ${cm(g.ruimte)} cm` : ''}<br>${dk(g.tAan)}`).addTo(K.kw);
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
