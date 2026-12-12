// Kaartje op Uitleg: waar rekent de tool met stroom, en hoe ver vooruit (besluit Arjen 12-12-2026). Groen = ook lange
// termijn, rood = alleen korte termijn, grijs = zonder stroom. De indeling komt uit kern/46_dekking.js, dus uit dezelfde
// gegevens als de route. Vaste kleuren (band-groen, band-rood, stroom-geen licht): de kaartondergrond is altijd licht.
const DEKKING_STIJL = { geen: { color: '#7d8b99', weight: 1.5, opacity: 0.75 }, rivieren: { color: '#c23a2b', weight: 3, opacity: 0.95 },
  rmm: { color: '#c23a2b', weight: 3, opacity: 0.95 }, lang: { color: '#1f8a5b', weight: 4.5, opacity: 0.95 } };
const D = { kaart: null, lagen: {}, dekking: null, voor: null, getijTot: null, getijVraag: null, taal: null };

function dekkingOpen() { return $('dekkingBlok').open && !$('tab-bronnen').hidden; }
function toonDekking() {
  if (!dekkingOpen()) return;
  if (!D.kaart) {
    D.kaart = L.map('dekkingKaart', { zoomControl: false, zoomSnap: 0.25, scrollWheelZoom: false, preferCanvas: true }).setView([51.9, 5.2], 8);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: '© Esri' }).addTo(D.kaart);
    D.kaart.attributionControl.setPosition('topright');
    D.kaart.on('click', dekkingTik);
    $('dekkingGrijs').onchange = () => { if (D.lagen.geen) $('dekkingGrijs').checked ? D.lagen.geen.addTo(D.kaart).bringToBack() : D.lagen.geen.remove(); };
  }
  D.kaart.invalidateSize();
  if (D.taal !== TAAL) { D.taal = TAAL; D.kaart.closePopup(); }   // een open vakje staat nog in de andere taal
  if (D.voor !== S.omg || !D.dekking) {   // nieuwe gegevens: opnieuw indelen
    const eerst = !D.dekking;
    D.voor = S.omg; D.dekking = stroomDekking(NET, S.omg);
    for (const l of Object.values(D.lagen)) l.remove();
    for (const k of ['geen', 'rivieren', 'rmm', 'lang']) {
      D.lagen[k] = L.polyline(D.dekking[k].lijnen.map(p => p.map(([lon, lat]) => [lat, lon])), { ...DEKKING_STIJL[k], interactive: false });
      if (k !== 'geen' || $('dekkingGrijs').checked) D.lagen[k].addTo(D.kaart);
    }
    if (eerst) {
      const g = L.latLngBounds([]); for (const k of ['lang', 'rmm', 'rivieren']) if (D.dekking[k].lijnen.length) g.extend(D.lagen[k].getBounds());
      if (g.isValid()) D.kaart.fitBounds(g, { padding: [10, 10] });
    }
  }
  dekkingLegenda(); haalGetijTot();
}
// Tot wanneer geeft RWS astronomisch getij voor Hoek van Holland? Daar houdt de stroomatlas op. Eén keer per bezoek vragen.
function haalGetijTot() {
  if (D.getijTot || D.getijVraag) return;
  D.getijVraag = fetch(GETIJ_MAP + 'index.json').then(r => r.json()).then(j => j.tot > Date.now() ? j.tot : Promise.reject())
    .catch(() => haalReeks('HOEK', 'S_4', 'WT', Date.now(), Date.now() + 400 * DAG).then(laatsteGeldig))
    .then(t => { if (isFinite(t)) { D.getijTot = t; if (dekkingOpen()) dekkingLegenda(); } })
    .catch(() => { /* zonder internet: de tekst zonder einddatum */ }).finally(() => { D.getijVraag = null; });
}
const dekkingDagen = t => {
  const d = (t - Date.now()) / DAG, nl = TAAL === 'nl';
  if (d <= 0) return nl ? `verlopen op ${dk(t)}` : `expired ${dk(t)}`;
  const g = d < 10 ? komma(d, 1) : String(Math.floor(d));
  return nl ? `nog ${g} dagen (tot ${dk(t)})` : `${g.replace(',', '.')} more days (until ${dk(t)})`;
};
function dekkingLegenda() {
  const nl = TAAL === 'nl', d = D.dekking, km = k => `${Math.round(d[k].km)} km`;
  const kort = k => d[k].tot ? dekkingDagen(d[k].tot) : (nl ? 'nu geen verwachting beschikbaar' : 'no forecast available now');
  const rij = (k, kop, tekst) => `<li><i style="background:${DEKKING_STIJL[k].color}"></i><div><b>${kop}</b> <span class="sub">${km(k)}</span><br>${tekst}</div></li>`;
  $('dekkingLegenda').innerHTML = nl
    ? rij('lang', 'Groen: ook lange termijn', `Eerst de RWS-verwachting Rijn-Maasmonding: ${kort('lang')}. Daarna de stroomatlas op het getij van Hoek van Holland${D.getijTot ? `: ${dekkingDagen(D.getijTot)}, zover geeft RWS het getij` : ', zover RWS het getij geeft'}.`)
      + rij('rmm', 'Rood: alleen korte termijn, benedenrivieren en delta', `RWS-verwachting Rijn-Maasmonding: ${kort('rmm')}. Daarna zonder stroom.`)
      + rij('rivieren', 'Rood: alleen korte termijn, bovenrivieren', `RWS-verwachting Maas en Rijn (met Waal, Nederrijn, Lek en IJssel): ${kort('rivieren')}. Daarna zonder stroom.`)
      + rij('geen', 'Grijs: zonder stroom', 'Kanalen, havens en vaarwegen zonder stroomgegevens: de tool rekent met 0.')
    : rij('lang', 'Green: long term too', `First the RWS Rhine-Meuse estuary forecast: ${kort('lang')}. Then the current atlas on the tide of Hook of Holland${D.getijTot ? `: ${dekkingDagen(D.getijTot)}, as far as RWS provides the tide` : ', as far as RWS provides the tide'}.`)
      + rij('rmm', 'Red: short term only, lower rivers and delta', `RWS Rhine-Meuse estuary forecast: ${kort('rmm')}. No current after that.`)
      + rij('rivieren', 'Red: short term only, upper rivers', `RWS forecast for the Maas and Rhine (with Waal, Nederrijn, Lek and IJssel): ${kort('rivieren')}. No current after that.`)
      + rij('geen', 'Grey: no current', 'Canals, harbours and fairways without current data: the tool uses 0.');
}
// stroom van nu voor het vakje (verzoek Arjen 12-12-2026): snelheid, windstreek met pijl, en het rekenpunt waar hij vandaan komt
const WINDSTREKEN = { nl: ['noorden', 'noordoosten', 'oosten', 'zuidoosten', 'zuiden', 'zuidwesten', 'westen', 'noordwesten'],
  en: ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'] };
function stroomNuHtml(tak, s) {
  const nl = TAAL === 'nl', t = Date.now(), c = stroomTer(NET, S.omg, tak, s, t); if (!c) return '';
  const pijl = `<span aria-hidden="true" style="display:inline-block;transform:rotate(${Math.round(c.graden)}deg)">↑</span>`;
  const waarde = c.kn < 0.05 ? (nl ? 'vrijwel geen stroom' : 'hardly any current')
    : `${snelheidTekst(c.kn)} ${pijl}</b> ${nl ? 'naar het' : 'to the'} ${WINDSTREKEN[nl ? 'nl' : 'en'][Math.round(c.graden / 45) % 8]}<b>`;
  const bron = c.soort === 'verwachting' ? (nl ? 'RWS-verwachting' : 'RWS forecast') : c.soort === 'atlas' ? (nl ? 'stroomatlas' : 'current atlas') : '';
  const punt = !c.punt ? '' : tak.stroomVan ? (nl ? `overgenomen van ${esc(c.punt)}; van de haven zelf is niets bekend` : `copied from ${esc(c.punt)}; nothing known for the harbour itself`)
    : `${nl ? 'rekenpunt' : 'model point'} ${esc(c.punt)}`;
  return `<br>${nl ? 'Stroom nu' : 'Current now'} (${klokH(t)}): <b>${waarde}</b><br><span class="sub">${[bron, punt].filter(Boolean).join(', ')}</span>`;
}
// tik op (of vlak bij) een vaarweg: naam, de stroom van nu en waarmee daar gerekend wordt
function dekkingTik(e) {
  const p = plekOpNet(NET, [e.latlng.lng, e.latlng.lat]); if (!p) return;
  const punt = L.latLng(p.ll[1], p.ll[0]);
  if (D.kaart.latLngToContainerPoint(punt).distanceTo(e.containerPoint) > 22) return;
  const nl = TAAL === 'nl', d = dekkingOp(NET, S.omg, NET.takken[p.tak], p.s);
  if (d.soort === 'geen' && !$('dekkingGrijs').checked) return;
  const bron = d.soort === 'geen' ? (nl ? 'Zonder stroom gerekend' : 'No current used')
    : `${nl ? 'RWS-verwachting' : 'RWS forecast'}: ${d.tot ? dekkingDagen(d.tot) : '–'}<br>${d.soort === 'lang' ? (nl ? 'Daarna de stroomatlas' : 'Then the current atlas') : (nl ? 'Daarna zonder stroom' : 'No current after that')}`;
  const let_ = d.kwaliteit === ATLAS_GROF ? (nl ? ' (grove schatting)' : ' (rough estimate)') : d.kwaliteit === ATLAS_ONDERGRENS ? (nl ? ' (ondergrens)' : ' (lower bound)') : '';
  L.popup({ maxWidth: 230 }).setLatLng(punt).setContent(`<b>${esc(NET.takken[p.tak].naam)}</b>${stroomNuHtml(NET.takken[p.tak], p.s)}<br>${bron}${let_}`).openOn(D.kaart);
}
