// Kaart (Leaflet, zoals de getijkaart) met reis en stroomatlas (08-12-2026, zie 62_atlaskaart.js): route gekleurd naar
// stroom mee/tegen, bruggen en sluizen, bootje per half uur, en de stroompijlen van dat moment.
const K = { kaart: null, route: null, kw: null, boot: null, hier: null, wijs: null };
function maakKaart() {
  if (K.kaart) { K.kaart.invalidateSize(); pasKaartTijd(); return; }
  // alleen de kaart: geen lagenkeuze en geen zoomknoppen, zoomen gaat met de vingers (verzoek Arjen 08-12-2026)
  K.kaart = L.map('kaart', { zoomControl: false, attributionControl: true, zoomSnap: 0.25 }).setView([51.88, 4.55], 10);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: '© Esri' }).addTo(K.kaart);
  // het tijdvak en de knop Stroomatlas staan boven de kaart, de tijdknoppen (−30 min, Nu, +30 min) onderaan op de kaart
  // (verzoek Arjen 08-12-2026: op de telefoon overlapten de vakjes op de kaart)
  $('atlasKnop').onclick = () => zetReis(!A.reis);
  const Tijdknoppen = L.Control.extend({ onAdd() { const d = $('tijdknoppen'); L.DomEvent.disableClickPropagation(d); return d; } });
  new Tijdknoppen({ position: 'bottomleft' }).addTo(K.kaart);
  // bronvermelding rechtsboven: onderaan zat hij tegen de afspeelknop (verzoek Arjen 09-12-2026)
  K.kaart.attributionControl.setPosition('topright');
  A.laag = L.layerGroup().addTo(K.kaart);   // stroompijlen onder de route
  K.kaart.on('click', e => kaartKlik([e.latlng.lng, e.latlng.lat]));
  K.kaart.on('zoomend', tekenAtlas);
  K.kaart.on('resize', pasKaartTijd);
  // Vertrek verschuiven boven de kaart (09-12-2026): vertrek een half uur eerder of later; geen route bij dat vertrek, dan terug met een melding
  $('vertrekRij').onclick = e => {
    const b = e.target.closest('[data-kvertrek]'); if (!b || b.disabled) return;
    const oud = S.schuif || 0; schuifVertrek(oud + Number(b.dataset.kvertrek));
    if (S.route) return melding($('wijsMelding'), '');
    schuifVertrek(oud);
    melding($('wijsMelding'), TAAL === 'nl' ? 'Bij dat vertrek is er geen route; op het Reisplan staat waarom.' : 'No route for that departure; the passage plan says why.', 'let');
  };
  kaartRoute(); kaartHier(); toonWijs();
}
const kleurVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
// routekleuren (tokens stroom-mee en stroom-tegen licht, kaart-route); onder ROUTE_GEEN kn heet het geen stroom
const ROUTE_KLEUR = { mee: '#1f8a5b', tegen: '#c23a2b', geen: '#1d4fd8' }, ROUTE_GEEN = 0.2;
// route, bruggen en sluizen (alleen met Reis weergeven aan); daarna de kaart begrenzen of op de route zetten, tijd op het vertrek
function kaartRoute() {
  if (!K.kaart) return;
  K.route?.remove(); K.kw?.remove(); K.route = K.kw = null;
  const h = S.route;
  if (h && A.reis) {
    K.route = L.layerGroup().addTo(K.kaart); K.kw = L.layerGroup().addTo(K.kaart);
    // de route gekleurd naar de stroom ter plekke (verzoek Arjen 09-12-2026): groen = mee, rood = tegen, blauw = geen
    // (minder dan 0,2 kn, of onbekend). Per stuk van het spoor (p[2] = stroom langs de koers in m/s over het stuk dat in
    // p eindigt); opeenvolgende stukken van dezelfde soort worden één lijn. Vaste kleuren: de kaartondergrond is altijd licht.
    const soortVan = c => c >= ROUTE_GEEN * KN ? 'mee' : c <= -ROUTE_GEEN * KN ? 'tegen' : 'geen';
    let stuk = null;
    for (let i = 1; i < h.spoor.length; i++) {
      const p = h.spoor[i - 1][1], q = h.spoor[i][1];
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1) continue;   // stilstaan (wachten, begin van een traject): geen stuk
      const sl = soortVan(h.spoor[i][2]), a = naarLL(p).reverse(), b = naarLL(q).reverse();
      if (stuk && stuk.sl === sl) stuk.pt.push(b); else { stuk && L.polyline(stuk.pt, { color: ROUTE_KLEUR[stuk.sl], weight: 4, opacity: 0.95 }).addTo(K.route); stuk = { sl, pt: [a, b] }; }
    }
    if (stuk) L.polyline(stuk.pt, { color: ROUTE_KLEUR[stuk.sl], weight: 4, opacity: 0.95 }).addTo(K.route);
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

// ---- aanwijzen op de kaart (1.1): vertrekpunt, bestemming of thuishaven; springt naar een plaats uit de lijst of een eigen
// plek (≤ 150 m), anders kies je zelf een vaarweg uit de stippen ----
// een aangewezen punt koppelt alleen aan een haven of tak binnen deze afstand (m); verder weg vaart de app een omweg
const WIJS_HAVEN = 150;
function startWijs(wat) {
  S.wijs = wat; S.wijsKeuze = null; S.wijsKandidaten = null; K.wijsLaag?.remove(); toonTab('kaart'); toonWijs();
}
// Na een tik (verzoek Arjen 08-12-2026: je zag niet goed wat je aantikte): het gekozen punt groot op de kaart met de naam
// erboven, een stippellijn vanaf de plek waar je tikte als het punt is versprongen, en boven de kaart "Gebruiken" of
// opnieuw tikken. Pas met Gebruiken gaat de keuze naar Van, Naar of Thuishaven.
const WIJS_WAT = { van: ['Van', 'From'], naar: ['Naar', 'To'], thuis: ['Thuishaven', 'Home port'] };
function tekenWijsPunt(tik, b) {
  K.wijsLaag?.remove(); K.wijsLaag = L.layerGroup().addTo(K.kaart);
  const kl = kleurVar('--accent'), naam = plaatsBijId(b.id).naam, wat = WIJS_WAT[S.wijs][TAAL === 'nl' ? 0 : 1];
  if (b.d > 25) {
    L.circleMarker([tik[1], tik[0]], { radius: 4, color: kl, weight: 2, fillColor: '#fff', fillOpacity: 1 }).addTo(K.wijsLaag);
    L.polyline([[tik[1], tik[0]], [b.ll[1], b.ll[0]]], { color: kl, weight: 2, dashArray: '4 4' }).addTo(K.wijsLaag);
  }
  L.circleMarker([b.ll[1], b.ll[0]], { radius: 11, color: '#fff', weight: 3, fillColor: kl, fillOpacity: 1 })
    .bindTooltip(`${wat}: ${esc(naam)}`, { permanent: true, direction: 'top', offset: [0, -12], className: 'wijslabel' }).addTo(K.wijsLaag);
}
function gebruikWijs() {
  let b = S.wijsKeuze; const wat = S.wijs; if (!b) return;
  // een eigen naam bewaart het punt in Mijn plekken; zonder naamswijziging blijft het het ene laatst aangewezen punt (zie kaartKlik)
  const oud = plaatsBijId(b.id).naam, naam = ($('wijsNaam')?.value || '').trim().slice(0, 60) || oud;
  // de thuishaven moet een opgeslagen plek zijn: eerst een naam geven
  if (wat === 'thuis' && naam === oud) { S.wijsFout = TAAL === 'nl' ? 'Geef de thuishaven eerst een naam; dan wordt hij bewaard in Mijn plekken.' : 'Give the home port a name first; then it is saved in My places.'; toonWijs(); return; }
  S.wijsFout = null;
  if (naam !== oud) {
    const p = { id: 'e:' + Date.now().toString(36), naam, ll: b.ll }; EIGEN.lijst.push(p); bewaarEigen(); PUNTEN.delete(b.id); b = { ...b, id: p.id }; toonEigen();
  }
  S.wijs = null; S.wijsKeuze = null; toonWijs();
  K.wijsLaag?.eachLayer(l => { if (l instanceof L.Polyline && !(l instanceof L.CircleMarker)) l.remove(); });
  // het punt is nu gekozen: de vorige niet-bewaarde punten op de kaart vallen weg
  const veld = wat === 'thuis' ? 'sThuis' : wat;
  $(veld).value = b.id; ruimKaartPunten(b.id); vulPlaatsKeuzes(); $(veld).value = b.id;
  if (wat === 'thuis') { bewaarSchip(); toonTab('schip'); return; }
  S.vensters = null;
  toonTab('reis'); melding($('reisMelding'), `${wat === 'van' ? tt('van') : tt('naar')}: ${esc(plaatsBijId(b.id).naam)}`, 'ok');
}
function toonWijs() {
  const m = $('wijsMelding'); if (!m) return;
  const wat = { van: TAAL === 'nl' ? 'het vertrekpunt' : 'the departure point', naar: TAAL === 'nl' ? 'de bestemming' : 'the destination', thuis: TAAL === 'nl' ? 'de thuishaven' : 'the home port' }[S.wijs];
  m.hidden = !S.wijs;
  const nl = TAAL === 'nl', stop = `<button type="button" class="knop stil klein" id="wijsStop">${nl ? 'annuleren' : 'cancel'}</button>`;
  m.innerHTML = !S.wijs ? '' : S.wijsKeuze
    ? `<div>${WIJS_WAT[S.wijs][nl ? 0 : 1]}: <b>${esc(plaatsBijId(S.wijsKeuze.id).naam)}</b></div><div class="sub">${nl ? 'Klopt het niet? Tik opnieuw op de kaart. Een eigen naam bewaart het punt in Mijn plekken.' : 'Not right? Tap the map again. An own name saves the point in My places.'}</div>
      <div class="velden wijsvelden"><label><span>${nl ? 'Naam' : 'Name'}</span><input type="text" id="wijsNaam" maxlength="60" value="${esc(plaatsBijId(S.wijsKeuze.id).naam)}"></label>
      </div>
      <div class="rij"><button type="button" class="knop klein" id="wijsGebruik">${nl ? 'Gebruiken' : 'Use'}</button>${stop}</div>`
    : `${nl ? 'Tik op de kaart voor' : 'Tap the map for'} <b>${wat}</b>. ${nl ? 'De keuze springt naar de dichtstbijzijnde plaats uit de lijst (binnen 150 m); ligt er niets binnen 150 m, dan kies je zelf een vaarweg.' : 'It snaps to the nearest listed place (within 150 m) or else to the fairway.'} ${stop}`;
  if (S.wijsFout && S.wijs) m.insertAdjacentHTML('beforeend', `<div class="melding fout">${esc(S.wijsFout)}</div>`);
  if (S.wijs) $('wijsStop').onclick = () => { S.wijs = null; S.wijsKeuze = null; S.wijsFout = null; S.wijsKandidaten = null; K.wijsLaag?.remove(); ruimKaartPunten(); toonWijs(); };
  if (S.wijsKeuze) {
    $('wijsGebruik').onclick = gebruikWijs;
    // de naam boven het punt op de kaart loopt mee met het vak
    $('wijsNaam').oninput = () => K.wijsLaag?.eachLayer(l => l.getTooltip?.() && l.setTooltipContent(`${WIJS_WAT[S.wijs][nl ? 0 : 1]}: ${esc($('wijsNaam').value)}`));
  }
  vaarwegLaag();
  // na een tik blijft de kaart staan waar je was (niet opnieuw passen op de route)
  if (K.kaart) { K.kaart.getContainer().style.cursor = S.wijs ? 'crosshair' : ''; if (!S.wijsKeuze) kaartGrens(); }
}
// één laatst aangewezen punt op de kaart: eerdere niet-bewaarde punten vallen weg, tenzij ze nu gekozen zijn (Van, Naar, thuishaven)
function ruimKaartPunten(behoud) {
  const gekozen = new Set(['van', 'naar', 'sThuis'].map(id => $(id)?.value));
  for (const id of [...PUNTEN.keys()]) if (id !== behoud && !gekozen.has(id)) PUNTEN.delete(id);
}
// vaarwegen in de buurt (per naam de dichtstbijzijnde tak, binnen maxM), de dichtstbijzijnde eerst
function vaarwegenNabij(ll, maxM = 400) {
  const p = naarXY(ll), per = new Map();
  for (const t of NET.takken) {
    let best = null;
    for (let k = 0; k < t.xy.length - 1; k++) {
      const q = opLijnstuk(p, t.xy[k], t.xy[k + 1]);
      if (!best || q.d < best.d) best = { d: q.d, xy: q.q };
    }
    if (!best || best.d > maxM) continue;
    const naam = t.naam || '—', oud = per.get(naam);
    if (!oud || best.d < oud.d) per.set(naam, { naam, d: best.d, ll: naarLL(best.xy) });
  }
  return [...per.values()].sort((x, y) => x.d - y.d).slice(0, 8);
}
// de vaarwegen als lijnen zolang je een punt aanwijst, zodat je dicht genoeg bij de vaarweg tikt (niet klikbaar: de tik gaat naar de kaart)
function vaarwegLaag() {
  K.vwLaag?.remove(); K.vwLaag = null;
  if (!S.wijs || !K.kaart) return;
  K.vwLaag = L.layerGroup().addTo(K.kaart);
  const kl = kleurVar('--accent');
  for (const t of NET.takken) L.polyline(t.lijn.map(([lo, la]) => [la, lo]), { color: kl, weight: 3, opacity: 0.55, interactive: false }).addTo(K.vwLaag);
}
function zetKeuze(b, tik) { ruimKaartPunten(b.id); S.wijsKeuze = b; tekenWijsPunt(tik, b); toonWijs(); }
// de kandidaten op de kaart: tik met een wit rondje, elke vaarweg als gekleurde stip met naam; tikken op een stip kiest hem
function tekenKandidaten(tik, lijst) {
  K.wijsLaag?.remove(); K.wijsLaag = L.layerGroup().addTo(K.kaart);
  const kl = kleurVar('--accent');
  L.circleMarker([tik[1], tik[0]], { radius: 4, color: kl, weight: 2, fillColor: '#fff', fillOpacity: 1 }).addTo(K.wijsLaag);
  for (const c of lijst) {
    L.circleMarker([c.ll[1], c.ll[0]], { radius: 9, color: '#fff', weight: 2, fillColor: kl, fillOpacity: 0.9 })
      .bindTooltip(esc(c.naam), { permanent: true, direction: 'top', offset: [0, -10], className: 'wijslabel' })
      .on('click', e => { L.DomEvent.stopPropagation(e); kiesKandidaat(c, tik); }).addTo(K.wijsLaag);
  }
}
function kiesKandidaat(c, tik) {
  const b = { id: kaartId(c.ll), ll: c.ll, d: c.d };
  kaartPunt(b.id); S.wijsFout = null; S.wijsKandidaten = null;
  zetKeuze(b, tik);
}
function kaartKlik(ll) {
  if (!S.wijs) return;
  S.wijsFout = null; S.wijsKandidaten = null;
  const p = naarXY(ll);
  let beste = null;
  for (const h of [...PLAATSEN, ...EIGEN.lijst]) {
    if (h.groep === 'poort') continue;
    const q = naarXY(h.ll), d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d <= WIJS_HAVEN && (!beste || d < beste.d)) beste = { id: h.id, d, ll: h.ll };
  }
  if (beste) return zetKeuze(beste, ll);
  const plek = plekOpNet(NET, ll);
  if (plek && plek.d <= WIJS_HAVEN) { const b = { id: kaartId(plek.ll), ll: plek.ll, d: plek.d }; kaartPunt(b.id); return zetKeuze(b, ll); }
  // ver van het water: de vaarwegen in de buurt laten zien, zodat je zelf kiest
  const lijst = vaarwegenNabij(ll);
  S.wijsKandidaten = lijst;
  S.wijsKeuze = null;
  S.wijsFout = lijst.length
    ? (TAAL === 'nl' ? 'Geen haven binnen 150 m. Kies hieronder de vaarweg die je bedoelt (de stippen op de kaart).' : 'No harbour within 150 m. Choose the waterway you mean below (the dots on the map).')
    : (TAAL === 'nl' ? 'Geen vaarweg binnen 400 m van dit punt. Tik dichter bij het water.' : 'No waterway within 400 m of this point. Tap closer to the water.');
  tekenKandidaten(ll, lijst); toonWijs();
}
