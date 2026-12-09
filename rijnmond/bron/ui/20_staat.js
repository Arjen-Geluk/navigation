// Toestand van de pagina: netwerk, plaatsen, schepen, omgeving (waterstand en stroming) en stremmingen.
// Alles wat bewaard wordt, staat alleen in deze browser (localStorage); er wordt niets verstuurd.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const G = JSON.parse($('gegevens').textContent);
const NET = maakNet(G.netwerk);
if (G.atlas) zetAtlas(NET, G.atlas);   // open stroomatlas: stroom na de RWS-verwachting
const S = { omg: null, route: null, alternatieven: [], hier: null, online: true, bezig: false,
  vensters: null, gekozen: null, schuif: 0, snelDelta: 0, wijs: null };   // vensters: { sleutel, tijdvak, reeks, vensters }; gekozen: { basis, venster }

const opslag = {
  lees(k, std) { try { const v = localStorage.getItem('rijnmond.' + k); return v ? JSON.parse(v) : std; } catch { return std; } },
  zet(k, v) { try { localStorage.setItem('rijnmond.' + k, JSON.stringify(v)); return true; } catch { return false; } },
  weg(k) { localStorage.removeItem('rijnmond.' + k); }
};

// ---- plaatsen: de poorten, de vaste plaatsen, de eigen locatie, eigen plekken en punten op de kaart ----
// (havens, jachthavens en ligplaatsen zijn vervallen, besluit Arjen 08-12-2026)
const PLAATSEN = [
  ...G.plaatsen.map(p => ({ id: 'p:' + p.id, naam: p.naam, ll: p.ll, groep: 'plaats', inLijst: p.inLijst !== false })),
  // poorten: vaste punten aan de rand van het gebied, met de klok mee vanaf Gouda (besluit Arjen 08-12-2026)
  ...(G.poorten || []).map(p => ({ id: 'q:' + p.id, naam: p.naam, ll: p.ll, groep: 'poort', kant: p.kant }))
];
// punt op de kaart: id 'k:lon,lat' (5 decimalen); de plek op de vaarweg wordt bij gebruik bepaald
const kaartId = ll => `k:${ll[0].toFixed(5)},${ll[1].toFixed(5)}`;
const PUNTEN = new Map();
function kaartPunt(id) {
  if (PUNTEN.has(id)) return PUNTEN.get(id);
  const m = id.match(/^k:(-?[\d.]+),(-?[\d.]+)$/); if (!m) return null;
  const ll = [+m[1], +m[2]], plek = plekOpNet(NET, ll);
  const p = { id, ll, plek, groep: 'kaart', naam: `${TAAL === 'nl' ? 'Punt op de kaart' : 'Point on map'} (${komma(ll[1], 4)} N ${komma(ll[0], 4)} O)` };
  PUNTEN.set(id, p); return p;
}
// eigen plekken (verzoek Arjen 08-12-2026): een aangetikt punt met een eigen naam, bewaard in deze browser; id 'e:…'
const EIGEN = { lijst: opslag.lees('eigenPlekken', []).filter(p => p?.id && p.naam && Array.isArray(p.ll)) };
const bewaarEigen = () => opslag.zet('eigenPlekken', EIGEN.lijst.map(({ id, naam, ll }) => ({ id, naam, ll })));
const plaatsBijId = id => id === 'hier' ? S.hier : id?.startsWith('k:') ? kaartPunt(id) : id?.startsWith('e:') ? EIGEN.lijst.find(p => p.id === id) : PLAATSEN.find(p => p.id === id);
function plekVan(id) {
  const p = plaatsBijId(id); if (!p) return null;
  if (p.tak != null) return { tak: p.tak, s: Math.min(Math.max(p.s, 1), NET.takken[p.tak].L - 1) };
  p.plek ||= plekOpNet(NET, p.ll); return p.plek;
}

// ---- schepen ----
function standaardSchip() {
  const v = G.voorbeeldschepen[0];
  return { id: 's' + Date.now(), naam: v.naam, hoogte: v.doorvaarthoogte_m, gestreken: v.doorvaarthoogte_gestreken_m, diepgang: v.diepgang_m, snelheid: v.snelheid_kn, eenheid: 'kn',
    lengte: v.lengte_m ?? null, breedte: v.breedte_m ?? null, thuis: 'p:leuvehaven', metGestreken: false };
}
let SCHEPEN = opslag.lees('schepen', null);
if (!SCHEPEN?.lijst?.length) SCHEPEN = { actief: null, lijst: [standaardSchip()] };
// bekende schepen (gegevens/schepen.json, 07-12-2026): staan al in de lijst; ontbrekende gegevens vult de schipper zelf in
// (alleen in deze browser). Eigen invoer gaat voor; lege velden worden aangevuld uit de lijst.
const zelfdeNaam = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
// opnieuw bepalen wat uit de lijst komt: een schip dat er niet meer in staat (zoals de eigen schepen van Arjen, 09-12-2026)
// wordt eigen invoer en houdt zijn gegevens
for (const s of SCHEPEN.lijst) delete s.bekend;
for (const b of G.bekendeSchepen || []) {
  let s = SCHEPEN.lijst.find(x => zelfdeNaam(x.naam, b.naam));
  if (!s) { s = { id: 'b:' + b.naam, naam: b.naam, hoogte: null, gestreken: null, diepgang: null, snelheid: null, eenheid: 'kn', lengte: null, breedte: null, thuis: 'p:leuvehaven', metGestreken: false }; SCHEPEN.lijst.push(s); }
  s.bekend = true;
  for (const k of ['hoogte', 'gestreken', 'diepgang', 'snelheid', 'lengte', 'breedte']) if (s[k] == null && b[k] != null) s[k] = b[k];
}
if (!SCHEPEN.lijst.some(s => s.id === SCHEPEN.actief)) SCHEPEN.actief = SCHEPEN.lijst[0].id;   // het laatst gekozen schip blijft gekozen
// Mijn schepen (09-12-2026): een schip uit de lijst dat al gekozen is of gegevens heeft, hoort bij Mijn schepen
for (const s of SCHEPEN.lijst) if (s.bekend && s.gebruikt == null) s.gebruikt = s.id === SCHEPEN.actief || (s.hoogte > 0 && s.diepgang > 0 && s.snelheid > 0);
const actiefSchip = () => SCHEPEN.lijst.find(s => s.id === SCHEPEN.actief);
const bewaarSchepen = () => opslag.zet('schepen', SCHEPEN);
// genoeg gegevens om te rekenen: doorvaarthoogte, diepgang en snelheid
const schipCompleet = s => s?.hoogte > 0 && s?.diepgang > 0 && s?.snelheid > 0;
// schrikhoogte (cm bij het schip, stil water en getijdewater), alleen als die op het tabblad Reis is aangezet
const heeftSchrik = s => s?.schrikStil > 0 || s?.schrikGetij > 0;
const schrikVan = s => s.metSchrik && heeftSchrik(s) ? { stil: (s.schrikStil || 0) / 100, getij: (s.schrikGetij || 0) / 100 } : null;
function zonderOpeningMogelijk(s) { return !(s?.gestreken > 0 && !s.metGestreken); }
function rekenSchip() {   // wat de rekenkern nodig heeft
  const s = actiefSchip();
  return { hoogte: s.metGestreken && s.gestreken ? s.gestreken : s.hoogte, diepgang: s.diepgang, snelheid: Math.max(1, s.snelheid + (S.snelDelta || 0)),
    lengte: s.lengte || null, breedte: s.breedte || null, schrik: schrikVan(s), zonderOpening: zonderOpeningMogelijk(s) && document.getElementById('brugBediening')?.checked === false };   // vinkje Brugbediening uit = zonder (09-12-2026)
}
// snelheid in kn of km/h (het model rekent in knopen)
const KMH_PER_KN = 1.852;
// één keuze voor de hele pagina (verzoek Arjen 08-12-2026): bij Schip, bewaard in deze browser
let EENHEID = 'kn';
const snelheidTekst = (kn, eenheid = EENHEID) => eenheid === 'kmh' ? `${komma(kn * KMH_PER_KN, 1)} km/h` : `${komma(kn, 1)} kn`;
const snelheidGetal = kn => komma(EENHEID === 'kmh' ? kn * KMH_PER_KN : kn, 1);

// ---- stremmingen (handmatig ingevoerd) ----
let STREMMINGEN = opslag.lees('stremmingen', []).filter(s => s.tot > Date.now());
function zetStremmingen() { if (S.omg) S.omg.stremmingen = STREMMINGEN; opslag.zet('stremmingen', STREMMINGEN); }

// ---- omgeving: ophalen, of de laatst bewaarde gebruiken zonder internet ----
async function laadOmgeving({ voortgang } = {}) {
  let omg = null, fout = null;
  try {
    omg = await haalOmgeving(NET, { voortgang });
    const gelukt = Object.values(omg.stations).some(s => s.meting || s.astro);
    if (!gelukt) throw new Error('geen enkele waterstand opgehaald');
    S.online = true;
    opslag.zet('omgeving', omgevingNaarJson(omg)) || console.warn('omgeving niet bewaard (opslag vol)');
  } catch (e) {
    fout = e.message; S.online = false;
    const oud = opslag.lees('omgeving', null);
    if (oud) { omg = jsonNaarOmgeving(oud); omg.nu = Date.now(); omg.uitCache = true; }
  }
  if (!omg) return { fout: fout || 'geen gegevens' };
  S.omg = omg; omg.stremmingen = STREMMINGEN;
  return { omg, fout };
}


KLOK_TEKEN = 'h';   // tijden op de pagina als "02h15" (verzoek Arjen 09-12-2026)
// tijd in invoervelden (naarInvoer, uitInvoer, datumUitInvoer): kern/75_reizen.js
const dk = t => dagKlok(t, TAAL).replace(/ /g, '\u00a0').replace(/-/g, '\u2011');   // niet afbreken (verzoek Arjen 08-12-2026)
const cm = m => Math.round(m * 100);
const pauze = () => new Promise(r => setTimeout(r, 0));

// ---- kopbalk: schip, versheid van de gegevens ----
function toonKop() {
  const s = actiefSchip(), r = rekenSchip();
  // vinkje gestreken mast op het tabblad Reis: alleen bij een schip met een opgegeven gestreken hoogte
  $('reisGestrekenVeld').hidden = !(s.gestreken > 0); $('reisGestreken').checked = !!s.metGestreken;
  $('reisSchrikVeld').hidden = !heeftSchrik(s); $('reisSchrik').checked = !!s.metSchrik;
  // zonder brugopening heeft alleen zin zonder staande mast (verzoek Arjen 08-12-2026)
  $('zonderOpeningVeld').hidden = !zonderOpeningMogelijk(s);
  if (!schipCompleet(s)) $('kopSchip').textContent = `${s.naam} · ${TAAL === 'nl' ? 'gegevens invullen' : 'enter details'}`;
  else $('kopSchip').textContent = `${s.naam} · ${komma(r.hoogte, 2)} m · ${snelheidTekst(s.snelheid)}`;
  toonDataKnop(); toonNieuws();
}
// Statusknop van de gegevens: "Actueel", of "Ververs" in signaalkleur als de gegevens ouder zijn dan DATA_VERS,
// uit de offline-opslag komen of de modelrun ouder is dan 18 uur. Tikken = verversen (90_start.js).
const DATA_VERS = UUR;
function toonDataKnop() {
  const k = $('kopData');
  if (k.disabled) return;   // verversen loopt: de knop toont de voortgang
  if (!S.omg) { k.textContent = tt('rekenen'); k.className = 'chip'; k.title = ''; return; }
  const opg = Date.parse(S.omg.opgehaald), oud = Date.now() - opg, rmmOud = S.omg.rmm.analyse ? Date.now() - Date.parse(S.omg.rmm.analyse) : Infinity;
  const vers = !(S.omg.uitCache || oud > DATA_VERS || rmmOud > 18 * UUR);
  k.textContent = vers ? tt('actueel') : '↻ ' + tt('verversKort');
  k.className = 'chip' + (vers ? '' : ' let');
  k.title = `${S.omg.uitCache ? tt('offline') + ' · ' : ''}${tt('gegevensVers')} ${dk(opg)} · model ${S.omg.rmm.analyse ? dk(Date.parse(S.omg.rmm.analyse)) : '–'}`;
  // zonder internet (offline opgestart, ook als geïnstalleerde app): duidelijk zeggen hoe oud de gegevens zijn (09-12-2026)
  const m = $('offlineMelding');
  if (m) {
    m.hidden = !S.omg.uitCache;
    if (S.omg.uitCache) m.innerHTML = TAAL === 'nl'
      ? `<b>Geen internet.</b> Gerekend met de laatst opgehaalde gegevens van ${dk(opg)} (${ouderdom(oud)} oud). Tik op <i>Ververs</i> zodra je weer verbinding hebt.`
      : `<b>Offline.</b> Using the last data fetched on ${dk(opg)} (${ouderdom(oud)} old). Tap <i>Refresh</i> once you are back online.`;
  }
}
// "25 min", "3 uur", "2 dagen"
function ouderdom(ms) {
  const m = Math.max(0, Math.round(ms / MIN)), nl = TAAL === 'nl';
  if (m < 60) return `${m} min`;
  if (m < 48 * 60) { const u = Math.round(m / 60); return nl ? `${u} uur` : `${u} ${u === 1 ? 'hour' : 'hours'}`; }
  const d = Math.round(m / 1440); return nl ? `${d} dagen` : `${d} days`;
}
