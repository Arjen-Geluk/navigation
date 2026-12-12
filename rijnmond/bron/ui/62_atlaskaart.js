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
const A = { laag: null, t: null, hw: null, reis: true, gebied: null };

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
    // ruimte langs de rand, zodat het label van het bootje bij vertrek en aankomst niet buiten de kaart valt (09-12-2026)
    if (reisAan()) k.fitBounds(L.latLngBounds(S.route.spoor.map(p => naarLL(p[1]).reverse())), { paddingTopLeft: [70, 50], paddingBottomRight: [70, 70] });
  }
}

// ---- tijd: A.t, met het dichtstbijzijnde HW Hoek van Holland (astronomisch) in A.hw ----
function kaartTijd(t) {
  A.t = t; A.tGezet = performance.now(); A.hw = S.omg ? naasteHW(hwAstro(S.omg), t) : null; A.ref = getijRef(t);
  tekenKaartTijd();
  if (!A.hw) getijErbij(t);
}
// doorstappen of afspelen voorbij het geladen getij: dat getij bijladen en dan opnieuw tekenen
async function getijErbij(t) {
  if (A.laadt || !S.omg || t < S.omg.nu) return;
  A.laadt = true;
  try { await getijVooruit(t, t + DAG); } finally { A.laadt = false; }
  if (A.t != null && naasteHW(hwAstro(S.omg), A.t)) kaartTijd(A.t);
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
  if (b.t - a.t > 20 * UUR) return { hw: t - a.t < b.t - t ? a : b, lw: null };   // gat in de reeks (verre datum)
  let lw = null;
  for (let k = Math.ceil((a.t - r.t0) / r.dt); r.t0 + k * r.dt < b.t; k++) { const v = r.a[k]; if (!isNaN(v) && (!lw || v < lw.h)) lw = { t: r.t0 + k * r.dt, h: v }; }
  return lw && t > lw.t ? { hw: b, lw } : { hw: a, lw };
}
// Vertrek (met reis) of Nu: het halve uur rond dit moment (zonder reis)
function kaartNu() {
  if (reisAan()) return kaartTijd(S.route.vertrek);
  kaartTijd(Math.round(Date.now() / HALF) * HALF);
}
// ---- alleen stroomatlas: tik op de tijd → kiezen welk getij de kaart toont (verzoek Arjen 12-12-2026) ----
//   Reis: het HW HvH bij het vertrek van de reis · Vandaag: het HW HvH van vandaag, het dichtst bij nu · Op datum: het HW HvH
//   van die dag, het dichtst bij de middag. De kaart staat daarna op dat HW; −/+ 30 min en afspelen gaan vandaar verder.
const hwKeuze = { reis: () => S.route && S.omg ? naasteHW(hwAstro(S.omg), S.route.vertrek) : null, vandaag: () => S.omg ? hwOpDag(hwAstro(S.omg), Date.now(), Date.now()) : null };
function getijMenu() {
  const v = $('getijKeuze'), reis = hwKeuze.reis(), nu = hwKeuze.vandaag();
  speel(false);
  $('getijReis').hidden = !S.route; $('getijReis').disabled = !reis; $('getijReisSub').textContent = reis ? `HW HvH ${dagH(reis.t)}` : '';
  $('getijVandaag').disabled = !nu; $('getijVandaagSub').textContent = nu ? `HW HvH ${klokH(nu.t)}` : '';
  const dag = $('getijDag'); dag.min = naarInvoer(Date.now()).slice(0, 10); dag.value = naarInvoer(Math.max(A.t ?? 0, Date.now())).slice(0, 10);
  haalGetijTot(); if (D.getijTot) dag.max = naarInvoer(D.getijTot).slice(0, 10);
  melding($('getijMelding'), ''); v.showModal();
}
function toonGetij(hw) { $('getijKeuze').close(); kaartTijd(hw.t); }
async function getijOpDatum() {
  const nl = TAAL === 'nl', d = datumUitInvoer($('getijDag').value), knop = $('getijToon');
  if (d == null) return melding($('getijMelding'), nl ? 'Kies een datum.' : 'Choose a date.', 'let');
  if (middernacht(d) < middernacht(Date.now())) return melding($('getijMelding'), nl ? 'Deze dag is voorbij: kies vandaag of later.' : 'This day has passed: choose today or later.', 'let');
  knop.disabled = true;
  try { if (S.omg) await getijVooruit(d, d + 30 * UUR); } finally { knop.disabled = false; }
  if (!$('getijKeuze').open) return;   // intussen gesloten
  const hw = S.omg ? hwOpDag(hwAstro(S.omg), d, d + 12 * UUR) : null;
  if (hw) return toonGetij(hw);
  const tot = D.getijTot ? (nl ? ` RWS geeft het getij tot en met ${dagDatum(D.getijTot)}-${lokaal(D.getijTot).j}.` : ` RWS provides the tide until ${dagDatum(D.getijTot)}-${lokaal(D.getijTot).j}.`) : '';
  melding($('getijMelding'), (nl ? 'Voor deze dag is geen getij beschikbaar.' : 'No tide available for this day.') + tot, 'let');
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
    A.tGezet = performance.now();
  }
  getijAnimatie();   // HW- en LW-lijnen lopen vloeiend mee tussen de halve uren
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

// bootje op de route met de stroom ter plekke (uit de reisberekening) als label erboven. Sinds 09-12-2026 (verzoek Arjen)
// een scheepje in de vaarrichting in plaats van een bolletje; het blijft bestaan en schuift alleen op, zodat het bij
// afspelen vloeiend over de route vaart (getijAnimatie roept tekenBootOp elk beeldje aan)
const BOOT_SVG = '<svg width="14" height="26" viewBox="0 0 14 26" aria-hidden="true"><path d="M7 1.5 C10.8 6 12.5 10.5 12.5 15.5 L12.5 24.5 L1.5 24.5 L1.5 15.5 C1.5 10.5 3.2 6 7 1.5 Z" fill="#0b2545" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>';
function tekenBootOp(t) {
  const h = S.route, p = reisAan() ? reisPlek(h, t) : null;
  if (!p) { K.boot?.remove(); K.boot = null; return; }
  const nl = TAAL === 'nl', kn = p.c / KN, stroom = Math.abs(kn) < 0.05 ? (nl ? 'geen stroom' : 'no current') : `${snelheidTekst(Math.abs(kn))} ${kn > 0 ? tt('mee') : tt('tegen')}`;
  const tekst = `${p.traject ? esc(p.traject.naam) + ': ' : ''}${stroom}`, ll = naarLL(p.xy).reverse();
  // vaarrichting: naar de plek over twee minuten (bij wachten of aan het eind: van twee minuten terug); anders de vorige
  const verder = reisPlek(h, Math.min(t + 2 * MIN, h.aankomst)), terug = reisPlek(h, Math.max(t - 2 * MIN, h.vertrek));
  const koers = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 1 ? Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI : null;
  K.bootKoers = (verder && koers(p.xy, verder.xy)) ?? (terug && koers(terug.xy, p.xy)) ?? K.bootKoers ?? 0;
  if (!K.boot) {
    K.boot = L.marker(ll, { icon: L.divIcon({ className: 'bootje', iconSize: [26, 26], iconAnchor: [13, 13], html: `<div class="romp">${BOOT_SVG}</div>` }), zIndexOffset: 1000, keyboard: false })
      .bindTooltip(tekst, { permanent: true, direction: 'top', offset: [0, -14] }).addTo(K.kaart);
    K.bootTekst = tekst;
  } else {
    K.boot.setLatLng(ll);
    if (K.bootTekst !== tekst) { K.boot.setTooltipContent(tekst); K.bootTekst = tekst; }
  }
  const romp = K.boot.getElement()?.querySelector('.romp'); if (romp) romp.style.transform = `rotate(${Math.round(K.bootKoers)}deg)`;
}
function tekenBoot() { tekenBootOp(A.t); }

// "3h15 voor" / "1h30 na" (Engels: before/after); precies op het moment zelf alleen "0h00"
function voorNa(ms) {
  const m = Math.round(ms / MIN), a = Math.abs(m), u = `${Math.floor(a / 60)}h${String(a % 60).padStart(2, '0')}`;
  return m === 0 ? u : `${u} ${m < 0 ? (TAAL === 'nl' ? 'voor' : 'before') : (TAAL === 'nl' ? 'na' : 'after')}`;
}

// elke regel van de tijd boven de kaart blijft één regel (verzoek Arjen 09-12-2026): te lang, dan de letter kleiner (tot 11 px)
function pasKaartTijd() {
  const vak = $('schuiftijd'); if (!vak || !vak.clientWidth) return;
  vak.style.fontSize = '';
  for (let px = parseFloat(getComputedStyle(vak).fontSize); px > 11 && [...vak.children].some(r => r.scrollWidth > vak.clientWidth); px -= 0.5) vak.style.fontSize = px - 0.5 + 'px';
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
    regels.push(`<b>HW HvH ${nl ? 'is op' : 'is on'} ${dagH(A.ref.hw.t)}</b>`);
  } else if (d != null) regels.push(`<b>HW HvH ${dagH(A.hw.t)}</b>`);
  // (09-12-2026) de getoonde tijd staat nu midden in de knoppen op de kaart, het vertrek in de regel Vertrek verschuiven
  // Vertrek verschuiven (rekent de reis opnieuw, zoals −30/+30 min op het Reisplan) en Kijken langs de reis (alleen de
  // getoonde tijd): twee soorten tijd, elk met een eigen kopje (voorstel, akkoord Arjen 09-12-2026)
  $('vertrekRij').hidden = !reisAan();
  if (reisAan()) {
    $('vertrekTijd').textContent = `${nl ? 'vertrek' : 'departure'} ${klokH(h.vertrek)}`; $('vertrekTijd').title = dagH(h.vertrek);
    for (const b of $('vertrekRij').querySelectorAll('[data-kvertrek]')) b.disabled = Math.abs((S.schuif || 0) + Number(b.dataset.kvertrek)) > VERSCHUIF_MAX;
  }
  const dag = t => dagH(t).replace(/\s\d{2}h\d{2}$/, ''), onderweg = h && A.t - h.vertrek;
  $('tijdKop').textContent = reisAan() ? (nl ? 'Kijken langs de reis' : 'Look along the trip') : `${nl ? 'Tijd op de kaart' : 'Time on the map'} · ${dag(A.t)}${lokaal(A.t).j !== lokaal(Date.now()).j ? '\u2011' + lokaal(A.t).j : ''}`;   // ander jaar: het jaartal erbij
  $('kaartTijd').textContent = klokH(A.t);
  $('kaartTijdSub').textContent = reisAan()
    ? (onderweg <= 0 ? (nl ? 'vertrek' : 'departure') : A.t >= h.aankomst ? (nl ? 'aangekomen' : 'arrived') : `${voorNa(onderweg).replace(/ (na|after)$/, '')} ${nl ? 'onderweg' : 'under way'}`)
    : A.ref ? (Math.round((A.t - A.ref.hw.t) / MIN) === 0 ? (nl ? 'bij HW' : 'at HW') : `${voorNa(A.t - A.ref.hw.t)} HW`) : '';
  $('kaartNu').setAttribute('aria-label', reisAan() ? (nl ? 'terug naar het vertrek' : 'back to departure') : (nl ? 'kies het getij: reis, vandaag of een datum' : 'choose the tide: trip, today or a date'));
  $('schuiftijd').innerHTML = regels.map(r => `<div>${r}</div>`).join('');
  pasKaartTijd();
  // de reis is de standaard; de knop op de kaart zegt waar hij heen gaat: "Stroomatlas" (alleen de atlas) of "+ Reis" (reis
  // er weer bij). Zonder reis geen knop: dan altijd alleen de atlas.
  const knop = $('atlasKnop');
  if (knop) { knop.hidden = !h; knop.innerHTML = A.reis ? (nl ? 'Stroomatlas' : 'Current atlas') : (nl ? '+ Reis' : '+ Trip'); }   // één regel (verzoek Arjen 12-12-2026)
  for (const el of document.querySelectorAll('.alleenReis')) el.hidden = !reisAan();
}

function tekenAtlas() {
  if (!K.kaart || !A.laag) return;
  A.laag.clearLayers();
  if (!NET.atlas || A.t == null) return;
  // de stroom zelf: stromende lijntjes (63_stroomlijnen.js, verzoek Arjen 08-12-2026; vervangt de pijlen)
  stroomStart(); tekenGetijlijnen();
  // getal bij een deel van de rekenpunten: hoogstens één per GETAL_AFSTAND pixels, op elk zoomniveau, zodat er een overzicht
  // van de stroomsnelheid ontstaat zonder dat de kaart volloopt; met een tooltip (plaats, snelheid, foutmarge)
  const kn = stroomKnNu(), getallen = [];
  for (const p of NET.atlas.punten.values()) {
    const v = kn.get(p.id), grof = p.kwaliteit !== 'goed';
    if (Math.abs(v) < 0.1) continue;
    const pt = K.kaart.latLngToContainerPoint([p.ll[1], p.ll[0]]);
    if (getallen.some(q => Math.hypot(q.x - pt.x, q.y - pt.y) < GETAL_AFSTAND)) continue;
    getallen.push(pt);
    const tip = `${p.naam}: ${snelheidTekst(Math.abs(v))}${p.kwaliteit === ATLAS_ONDERGRENS ? ` (${TAAL === 'nl' ? 'ondergrens: getij bij lage rivierafvoer' : 'lower bound: tide at low river discharge'})` : grof ? ` (${TAAL === 'nl' ? 'grote foutmarge' : 'large margin of error'})` : ''}`;
    L.marker([p.ll[1], p.ll[0]], { icon: L.divIcon({ className: 'atlasgetal' + (grof ? ' grof' : ''), html: snelheidGetal(Math.abs(v)), iconSize: [30, 14], iconAnchor: [-6, 7] }) }).bindTooltip(tip).addTo(A.laag);
  }
  // stadshavens Rotterdam: één getal per lijn als er plek is
  const vh = kn.get(STADSHAVENS.punt);
  if (vh != null && Math.abs(vh) >= 0.1) for (const lijn of NET.havenlijnen) {
    const ll = naarLL(lijn[Math.floor(lijn.length / 2)]).reverse(), pt = K.kaart.latLngToContainerPoint(ll);
    if (getallen.some(q => Math.hypot(q.x - pt.x, q.y - pt.y) < GETAL_AFSTAND)) continue;
    getallen.push(pt);
    L.marker(ll, { icon: L.divIcon({ className: 'atlasgetal grof', html: snelheidGetal(Math.abs(vh)), iconSize: [30, 14], iconAnchor: [-6, 7] }) })
      .bindTooltip(TAAL === 'nl' ? `Stadshavens: ${snelheidTekst(Math.abs(vh))} (overgenomen van de ${STADSHAVENS.van}, in de havens zelf is niets bekend)` : `City harbours: ${snelheidTekst(Math.abs(vh))} (copied from the ${STADSHAVENS.van}, nothing is known for the harbours themselves)`).addTo(A.laag);
  }
}
const GETAL_AFSTAND = 70;   // px tussen de getallen bij de stroom
