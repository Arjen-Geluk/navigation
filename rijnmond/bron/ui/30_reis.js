// Startscherm (versie 1.1, ONTWERP §6 Werkwijze): dag + van + naar → tijdvak dag ± 1 dag → lijst van gunstige vertrekvensters
// van 30 minuten, elk met een eigen route. De schipper kiest een venster en gaat naar het Reisplan; daar zet de schuif het vertrek
// per 30 minuten eerder of later (tot 12 uur), met de wat-als-snelheid.
// "Aankomen vóór" blijft als tweede manier van rekenen (laatste vertrektijd).
function vulPlaatsKeuzes() {
  const nodig = new Set([$('van').value, $('naar').value, $('sThuis').value, actiefSchip()?.thuis].filter(Boolean));
  for (const id of nodig) if (id.startsWith('k:')) kaartPunt(id);
  const label = p => esc(p.naam);
  // volgorde (besluit Arjen 08-12-2026): poorten, laatst gebruikt, mijn plekken, op de kaart aangewezen, plaatsen.
  // Een poort heet bij Naar "→ …" en bij Van "… →"; de thuishaven kiest uit plaatsen en eigen plekken.
  const opties = (sel, rol) => {
    const huidig = sel.value, reis = rol !== 'thuis';
    const groep = (titel, lijst, lab = label) => lijst.length ? `<optgroup label="${esc(titel)}">${lijst.map(p => `<option value="${p.id}">${lab(p)}</option>`).join('')}</optgroup>` : '';

    // poort in de vaarrichting gelezen (Arjen 08-12-2026): Naar "→ Lek – Schoonhoven" (over de Lek naar Schoonhoven),
    // Van het spiegelbeeld "Schoonhoven – Lek →" (van Schoonhoven over de Lek het gebied in)
    const poortLabel = p => rol === 'naar' ? `→ ${esc(p.naam)}` : `${esc(p.naam.split(' – ').reverse().join(' – '))} →`;
    const recent = reis ? (actiefSchip()?.recent || []).map(plaatsBijId).filter(p => p && p.groep !== 'poort') : [];
    sel.innerHTML = (reis && S.hier ? `<option value="hier">${esc(S.hier.naam)}</option>` : '') +
      (reis ? groep(TAAL === 'nl' ? 'Poorten (rand van het gebied)' : 'Gateways (edge of the area)', PLAATSEN.filter(p => p.groep === 'poort'), poortLabel) : '') +
      groep(TAAL === 'nl' ? 'Laatst gebruikt' : 'Recently used', recent) +
      groep(TAAL === 'nl' ? 'Mijn plekken' : 'My places', [...EIGEN.lijst, ...(rol === 'thuis' ? [] : PUNTEN.values())]) +
      groep(TAAL === 'nl' ? 'Plaatsen' : 'Places', PLAATSEN.filter(p => p.groep === 'plaats' && (p.inLijst || nodig.has(p.id))));
    if (huidig && [...sel.options].some(o => o.value === huidig)) sel.value = huidig;
  };
  opties($('van'), 'van'); opties($('naar'), 'naar'); opties($('sThuis'), 'thuis');
  verbergStartPoort();
}

// de poort waar je vertrekt, staat niet bij Naar
function verbergStartPoort() {
  const van = $('van').value;
  for (const o of $('naar').options) o.hidden = o.value.startsWith('q:') && o.value === van;
}
// laatst gebruikt: per schip de vijf laatste plaatsen (van en naar), zonder eigen plek, thuishaven en poorten; alleen in deze browser
function onthoudRecent(r) {
  const s = actiefSchip(); if (!s) return;
  const nieuw = [r.naarId, r.vanId].filter(id => id && id !== 'hier' && id !== s.thuis && !id.startsWith('q:'));
  s.recent = [...new Set([...nieuw, ...(s.recent || [])])].slice(0, 5);
  bewaarSchepen(); vulPlaatsKeuzes();
}

function reisInvoer() {
  const van = plekVan($('van').value), naar = plekVan($('naar').value);
  const dag = datumUitInvoer($('dag').value) ?? middernacht(Date.now());
  return { van, naar, vanId: $('van').value, naarId: $('naar').value, modus: $('modus').value, dag: dag + 12 * UUR, t: uitInvoer($('tijdstip').value) ?? Date.now() };
}
function melding(el, tekst, soort = '') { el.hidden = !tekst; el.className = 'melding ' + soort; el.innerHTML = tekst || ''; }
function toonModus() {
  const a = $('modus').value !== 'vensters';   // aankomen vóór of vertrek op: dag en tijd
  $('dagVeld').hidden = a; $('tijdVeld').hidden = !a;
}
const vensterSleutel = r => [r.vanId, r.naarId, middernacht(r.dag), SCHEPEN.actief, JSON.stringify(rekenSchip()), STREMMINGEN.length, S.omg?.opgehaald].join('|');

async function bereken() {
  if (S.bezig) return;
  if (!S.omg) { melding($('reisMelding'), tt('rekenen'), 'let'); return; }
  const r = reisInvoer();
  if (!r.van || !r.naar) { melding($('reisMelding'), TAAL === 'nl' ? 'Kies van en naar.' : 'Choose from and to.', 'fout'); return; }
  if (!schipCompleet(actiefSchip())) { melding($('reisMelding'), esc(TAAL === 'nl' ? `Vul eerst de gegevens van ${actiefSchip().naam} in (tabblad Schip).` : `First enter the details of ${actiefSchip().naam} (Vessel tab).`), 'let'); return; }
  if (r.vanId === r.naarId) { melding($('reisMelding'), TAAL === 'nl' ? 'Van en naar zijn gelijk.' : 'From and to are the same.', 'fout'); return; }
  S.nieuweDag = false;   // een nieuwe dag is gekozen (bewaarde reis met een datum die voorbij was)
  bewaarReis({ vertrek: null }); onthoudRecent(r); S.snelDelta = 0;
  S.bezig = true;
  try { await (r.modus === 'aankomst' ? berekenAankomst : r.modus === 'vertrek' ? berekenVertrek : rekenVensters)(r); } finally { S.bezig = false; }
  if (r.modus !== 'vensters') return;
  toonVensters();
  const V = S.vensters.vensters;
  if (!V.length) { S.route = null; S.gekozen = null; $('gekozenPaneel').hidden = true; $('planSchuifPaneel').hidden = true; toonReisplan(); kaartRoute(); return; }
  // standaard: het beste venster op de gekozen dag (vandaag: het beste dat nog niet voorbij is); anders het eerste dat nog komt
  const d0 = S.vensters.tijdvak.dag, op = V.filter(v => v.van >= d0 && v.van < d0 + DAG && v.tot > Date.now());
  const kies = (op.length ? op : V.filter(v => v.tot > Date.now())).sort((a, b) => a.reistijd - b.reistijd)[0] || V[V.length - 1];
  kiesVenster(V.indexOf(kies));
}

// ---- vensters rekenen: reeks per 30 min over het tijdvak, in stukjes met pauzes (de pagina blijft bruikbaar) ----
// astronomisch getij vooruit bijhalen als tot (ms) voorbij de opgehaalde reeksen ligt; nodig voor de stroomatlas en de
// waterstand bij bruggen, in alle rekenwijzen (12-12-2026: gebeurde alleen bij de vertrekvensters)
async function getijVooruit(van, tot) {
  van = Math.max(van, S.omg.nu);
  const codes = STATIONS.filter(s => !s.stuwpand).map(s => s.code);   // een stuwpand heeft geen getij en telt niet mee
  if (tot <= van || astroVolledig(S.omg, codes, van, tot)) return;
  try { await haalAstroVooruit(S.omg, codes, van, tot); GL.ext.clear(); }   // GL: de HW/LW-lijnen op de kaart opnieuw bepalen
  catch { /* zonder internet: rekenen met wat er is */ }
}
async function rekenVensters(r) {
  const sleutel = vensterSleutel(r);
  if (S.vensters?.sleutel === sleutel) return S.vensters;
  const tv = tijdvak(r.dag), vg = $('vensterVoortgang'), schip = rekenSchip();
  melding($('reisMelding'), tt('rekenen'), ''); vg.hidden = false; vg.firstChild.style.width = '2%';
  await getijVooruit(tv.van, tv.tot + RAND);
  // RAND aan beide kanten alleen om mee te vergelijken (kern/65_vensters.js)
  const ruim = [], n = Math.round((tv.tot - tv.van + 2 * RAND) / VENSTER);
  for (let i = 0; i < n; i++) {
    ruim.push(vensterReeksStap(NET, S.omg, schip, r.van, r.naar, tv.van - RAND + i * VENSTER));
    if (i % 6 === 5) { vg.firstChild.style.width = (90 * i / n) + '%'; await pauze(); }
  }
  // alleen vensters die nog moeten beginnen (verzoek Arjen 07-12-2026): gekozen uit de vertrektijden vanaf nu
  const nu = Date.now(), vensters = gunstigeVensters(NET, S.omg, schip, r.van, r.naar, ruim.filter(x => x.vertrek >= nu), { tv }).filter(v => v.van >= nu);
  for (const v of vensters) v.relevant = relevanteGebeurtenissen(NET, S.omg, schip, v.route, tv);
  const reeks = ruim.filter(x => x.vertrek >= tv.van && x.vertrek < tv.tot);
  const snelst = Math.min(...reeks.filter(x => x.reistijd).map(x => x.reistijd));
  for (const x of reeks) if (x.band === 'groen' && x.reistijd > snelst * 1.15) x.band = 'oranje';
  vg.hidden = true; melding($('reisMelding'), '');
  S.vensters = { sleutel, tijdvak: tv, reeks, vensters, van: r.van, naar: r.naar, vanId: r.vanId, naarId: r.naarId };
  return S.vensters;
}

const bandWoord = b => ({ groen: TAAL === 'nl' ? 'goed' : 'good', oranje: TAAL === 'nl' ? 'haalbaar' : 'possible', rood: TAAL === 'nl' ? 'niet haalbaar' : 'not possible' })[b] || b;
// korte tekst per brug of sluis volgens de brugregel (speling bij het hoogste water in het tijdvak)
function regelTekst(g) {
  const [, woord] = kaartStatus(g);
  if (g.soort === 'brug' && g.regel?.spelingHW != null)
    // met een passagevenster alleen dat venster, zoals op de brugkaart (09-12-2026); anders de speling bij hoogwater
    return `${g.status === 'past' ? `${woord}, ${tt('schipBrug')} ${cm(g.ruimte)} cm` : g.status === 'opening' ? `${woord} ${klok(g.tOpen)}` : woord}; ` +
      (g.regel.venster ? doorvaartTekst(g.regel.venster) : `${tt('schipBrug')} ${TAAL === 'nl' ? 'bij hoogwater' : 'at high water'} ${dagH(g.regel.hw.t)}: ${cm(g.regel.spelingHW)} cm`);
  if (g.soort === 'sluis' && g.status === 'wachten') return `${woord}, ${TAAL === 'nl' ? 'bediening vanaf' : 'operated from'} ${klok(g.tBediening)}`;
  if (g.status === 'opening') return `${woord} ${klok(g.tOpen)}`;
  return woord;
}
// tijdsvenster waarin de brug zonder opening te passeren is (brug te laag bij hoogwater); zelfde woorden als de brugkaart
function doorvaartTekst(v) {
  return `${TAAL === 'nl' ? 'passagevenster' : 'passage window'} ${dagH(v.van)} – ${middernacht(v.tot) === middernacht(v.van) ? klokH(v.tot) : dagH(v.tot)}`;
}
// verschil in reistijd t.o.v. het gekozen vertrek: "12 min sneller", "1 u 05 langzamer", "even snel"
function verschilHtml(d, [sneller, langzamer, gelijk] = TAAL === 'nl' ? ['sneller', 'langzamer', 'even snel'] : ['faster', 'slower', 'same time']) {
  const m = Math.round(d / MIN);
  if (Math.abs(m) < 3) return `<span class="verschil">${gelijk}</span>`;
  const tekst = Math.abs(m) < 60 ? `${Math.abs(m)} min` : duurTekst(Math.abs(m) * MIN);
  return `<span class="verschil ${m < 0 ? 'sneller' : 'langzamer'}">${tekst} ${m < 0 ? sneller : langzamer}</span>`;
}
function verborgenTekst(n) {
  return n ? (TAAL === 'nl' ? `${n} ${n === 1 ? 'brug' : 'bruggen'} met schip – brug bij hoogwater van 50 cm of meer niet vermeld.` : `${n} bridge(s) with 50 cm or more clearance at high water not listed.`) : '';
}

// Vensterlijst per dag en dagdeel (schets akkoord 08-12-2026): per venster één vertrektijd (± 15 min), aankomst en reisduur,
// HW HvH met het vertrek t.o.v. dat HW, licht/donker (burgerlijke schemering), de brug of sluis die ertoe doet, en rechts het
// verschil met het snelste venster (tekst + balkje). Het gekozen venster klapt open met de route en alle bruggen en sluizen.
const klokH = t => klok(t).replace(':', 'h');
const dagH = t => dk(t).replace(':', 'h');   // "wo 9-12 15h50", niet af te breken
const duurKort = ms => { const m = Math.round(ms / MIN); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}u${String(m % 60).padStart(2, '0')}`; };
const deltaH = ms => { const m = Math.round(ms / MIN), a = Math.abs(m); return `${m < 0 ? '−' : '+'}${Math.floor(a / 60)}h${String(a % 60).padStart(2, '0')}`; };
const DAGDEELWOORD = { nl: { nacht: 'nacht', vroeg: 'vroeg', ochtend: 'ochtend', middag: 'middag', avond: 'avond' }, en: { nacht: 'night', vroeg: 'early', ochtend: 'morning', middag: 'afternoon', avond: 'evening' } };
const dagDatum = t => { const l = lokaal(t); return `${DAGEN[TAAL][l.wd]} ${l.d}-${l.m}`; };
// "HW HvH 17h45 (vertrek +2h30)"
function hwRegel(t) {
  const r = S.omg ? hwRelatief(S.omg, t) : null; if (!r) return '';
  return `HW HvH ${klokH(r.hw.t)} (${TAAL === 'nl' ? 'vertrek' : 'departure'} ${deltaH(r.delta)})`;
}
// "☾ donker tot 08h05" / "☾ licht tot 17h10"
function lichtTekst(v) {
  const nl = TAAL === 'nl', r = lichtRegel(v.vertrek, v.aankomst);
  return r.length ? '☾ ' + r.map(x => `${x.soort === 'donkerTot' ? (nl ? 'donker tot' : 'dark until') : (nl ? 'licht tot' : 'light until')} ${klokH(x.t)}`).join(' · ') : '';
}
// de brug of sluis die ertoe doet, kort: de zwaarste status eerst ("Van Brienenoordbrug: opening 07:40"), met "+2" als er meer zijn
const STATUSGEWICHT = { rood: 3, oranje: 2, grijs: 1, groen: 0 };
function kortKunstwerk(g) {
  const [kl, woord] = kaartStatus(g);
  const tijd = g.status === 'opening' ? ` ${klok(g.tOpen)}` : g.soort === 'sluis' && g.status === 'wachten' ? ` ${TAAL === 'nl' ? 'tot' : 'until'} ${klok(g.tBediening)}` : '';
  return `<span class="st ${kl}"></span>${esc(g.naam)}: ${esc(woord)}${tijd}`;
}
function kortBrug(kw) {
  if (!kw.length) return '';
  const zwaarst = [...kw].sort((a, b) => STATUSGEWICHT[kaartStatus(b)[0]] - STATUSGEWICHT[kaartStatus(a)[0]])[0];
  return kortKunstwerk(zwaarst) + (kw.length > 1 ? ` <span class="sub">+${kw.length - 1}</span>` : '');
}

function toonVensters() {
  const R = S.vensters, el = $('vensters');
  if (!R) { el.innerHTML = ''; return; }
  const nl = TAAL === 'nl';
  if (!R.vensters.length) {
    const f = R.reeks.find(x => x.hoogte) || R.reeks.find(x => x.fout), fout = f?.fout;
    el.innerHTML = `<div class="melding fout"><b>${esc(R.tijdvak.tot <= Date.now() ? (nl ? 'Deze dag is voorbij: kies vandaag of later' : 'This day has passed: choose today or later') : (nl ? 'Geen haalbaar vertrek in dit tijdvak' : 'No feasible departure in this period'))}</b>${f?.hoogte ? hoogteHint(f) : fout ? '<br>' + esc(fout) : ''}</div>`;
    return;
  }
  const V = R.vensters, snelst = Math.min(...V.map(v => v.reistijd)), langst = Math.max(...V.map(v => v.reistijd));
  const verschil = v => {
    const extra = v.reistijd - snelst, m = Math.round(extra / MIN);
    const tekst = m < 3 ? `<b class="snel">${nl ? 'snelst' : 'fastest'}</b>` : `<b class="${m >= 60 ? 'veel' : 'meer'}">+${duurKort(extra)}</b>`;
    const balk = `<span class="balk"><i class="basis" style="width:${(100 * snelst / langst).toFixed(1)}%"></i>${m >= 3 ? `<i class="extra" style="width:${(100 * extra / langst).toFixed(1)}%"></i>` : ''}</span>`;
    return `<span class="verschil">${tekst}${balk}</span>`;
  };
  const regel = i => {
    const v = V[i], gekozen = S.gekozen?.venster === i, voorbij = v.van < Date.now();
    if (voorbij && !gekozen) return '';
    const licht = lichtTekst(v);
    let html = `<button type="button" class="regel ${v.band}${gekozen ? ' gekozen' : ''}${voorbij ? ' voorbij' : ''}" data-v="${i}" aria-expanded="${gekozen && !S.dicht}">
      <span class="tijd">${klok(v.vertrek)} <small>±15 min</small></span>
      <span class="aan"><span class="heel">${nl ? 'aan' : 'arr.'} ${klok(v.aankomst)}</span> <span class="heel">· ${duurKort(v.reistijd)}</span></span>
      <span class="hw">${esc(hwRegel(v.vertrek))}</span>
      ${licht ? `<span class="licht">${esc(licht)}</span>` : ''}
      <span class="brug">${kortBrug(v.relevant.tonen)}</span>
      ${verschil(v)}
    </button>`;
    if (gekozen && !S.dicht) {
      const wacht = v.route.wacht > 15 * MIN ? ` · ${duurTekst(v.route.wacht)} ${nl ? 'wachten' : 'waiting'}` : '';
      html += `<div class="details">
        <p><b>${nl ? 'Gekozen.' : 'Chosen.'}</b> ${esc(tt('via'))} ${esc(v.via.join(' → '))}${wacht}</p>
        ${v.relevant.tonen.map(g => `<p><span class="st ${kaartStatus(g)[0]}"></span>${esc(g.naam)}: ${esc(regelTekst(g))}</p>`).join('')}
        ${v.relevant.verborgen.length ? `<p class="sub">${esc(verborgenTekst(v.relevant.verborgen.filter(g => g.soort === 'brug' && g.regel.reden !== 'sluis').length))}</p>` : ''}
        <div class="rij"><button type="button" class="knop klein" data-ga="plan">${nl ? 'Reisplan: eerder, later, langzamer →' : 'Passage plan: earlier, later, slower →'}</button><button type="button" class="knop stil klein" data-ga="kaart">${nl ? 'Op de kaart' : 'On the map'}</button></div>
      </div>`;
    }
    return html;
  };
  const groepen = vensterGroepen(V).map(g => {
    const rijen = g.vensters.map(regel).join('');   // leeg als alle vensters van dit dagdeel inmiddels begonnen zijn
    const inhoud = rijen && `<div class="regels">${rijen}</div>`;
    return inhoud && `<div class="dagdeel"><span class="wanneer">${dagDatum(g.dag)}</span><span class="woord">${DAGDEELWOORD[TAAL][g.deel]}</span></div>${inhoud}`;
  });
  const aantal = V.filter((v, i) => v.van >= Date.now() || S.gekozen?.venster === i).length;
  el.innerHTML = `<h3>${nl ? 'Wanneer weg?' : 'When to leave?'} <span class="sub">${aantal} ${nl ? (aantal === 1 ? 'venster' : 'vensters') : (aantal === 1 ? 'window' : 'windows')}</span></h3>
    ${groepen.join('')}
    <p class="sub">${nl ? 'Per getij het vertrek met de kortste reistijd, ± 15 minuten; vensters die meer dan 1,5 × zo lang duren als het snelste zijn weggelaten. Rechts het verschil met het snelste venster. Licht en donker: burgerlijke schemering. Tik op een venster om het te kiezen.' : 'Per tide the departure with the shortest passage time, ± 15 minutes. On the right the difference with the fastest window. Light and dark: civil twilight. Tap a window to choose it.'}</p>`;
  // nog een keer tikken op het gekozen venster klapt het dicht en weer open (verzoek Arjen 08-12-2026); de keuze blijft staan
  el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => +b.dataset.v === S.gekozen?.venster ? (S.dicht = !S.dicht, toonVensters()) : kiesVenster(+b.dataset.v));
  el.querySelectorAll('[data-ga]').forEach(b => b.onclick = () => { toonTab(b.dataset.ga); scrollTo(0, 0); });
}

// vertrek t.o.v. het dichtstbijzijnde HW Hoek van Holland, met de tijd van dat HW (astronomisch, en de RWS-verwachting als die er is):
// "1:05 uur voor HW HvH (HW op 14:20; RWS-verwachting 14:32)"; met advies = true ervoor "advies vertrek = ".
// Bij de vertrekvensters zonder de RWS-verwachting (metVerw = false); gerekend wordt er wel mee.
function hwHvH(t, advies = false, metVerw = true) {
  const r = S.omg ? hwRelatief(S.omg, t) : null; if (!r) return '';
  const nl = TAAL === 'nl';
  return `${advies ? (nl ? 'advies vertrek = ' : 'advised departure = ') : ''}${hwTekst(r.delta, TAAL)} (HW ${nl ? 'op' : 'at'} ${klok(r.hw.t)}${r.verw && metVerw ? `; ${nl ? 'RWS-verwachting' : 'RWS forecast'} ${klok(r.verw.t)}` : ''})`;
}

function kiesVenster(i) {
  const v = S.vensters.vensters[i];
  S.gekozen = { venster: i, basis: v.van, tijdvak: S.vensters.tijdvak, van: S.vensters.van, naar: S.vensters.naar };
  S.schuif = 0; S.snelDelta = 0; S.dicht = false;
  toonVensters(); rekenGekozen();
}
// vertrek op een willekeurig tijdstip (vertrektijd uit een deellink)
function kiesVertrek(t) {
  if (!S.vensters) return;
  S.gekozen = { venster: null, basis: t, tijdvak: S.vensters.tijdvak, van: S.vensters.van, naar: S.vensters.naar };
  S.schuif = 0; toonVensters(); rekenGekozen();
}

// ---- gekozen vertrek + schuif (Reisplan, per 30 min tot ±4 uur) + wat-als snelheid (±1 kn): direct herrekenen ----
function rekenGekozen() {
  const G0 = S.gekozen; if (!G0) return;
  const t = G0.basis + S.schuif * VERSCHUIF;
  const { hoofd, alternatieven } = routeMetAlternatieven(NET, S.omg, rekenSchip(), G0.van, G0.naar, t, { maxDuur: 2 * DAG });
  S.route = hoofd.fout ? null : hoofd; S.alternatieven = alternatieven;
  S.geenRoute = hoofd.fout ? { ...hoofd, vertrek: t } : null;   // het reisplan zegt waarom er geen route is (09-12-2026)
  S.relevant = S.route ? relevanteGebeurtenissen(NET, S.omg, rekenSchip(), S.route, G0.tijdvak) : null;
  $('gekozenPaneel').hidden = false;
  const v = G0.venster != null ? S.vensters?.vensters[G0.venster] : null;
  // schuif op het tabblad Reisplan (boven de bruggen en sluizen, 09-12-2026); de brugkaartjes rekenen mee met het nieuwe vertrek
  const min = Math.abs(S.schuif) * VERSCHUIF / MIN, verschuif = min >= 60 ? duurTekst(min * MIN) : `${min} min`;
  $('planSchuifPaneel').hidden = false; $('planSchuif').value = S.schuif;
  // verschillen t.o.v. het gekozen venster, anders t.o.v. het eerst gerekende vertrek (vertrek op, aankomen vóór, deellink)
  if (!v && !G0.ref && !S.schuif && !S.snelDelta && S.route) G0.ref = { route: S.route, aankomst: S.route.aankomst, reistijd: S.route.reistijd };
  $('planSchuifTekst').innerHTML = schuifVak(t, S.route, v || G0.ref, verschuif, !!v);
  $('planSchuifTerug').style.visibility = S.schuif ? 'visible' : 'hidden';   // ruimte blijft, de tekst verspringt niet
  $('snelTekst').textContent = snelheidTekst(rekenSchip().snelheid) + (S.snelDelta ? ` (${S.snelDelta > 0 ? '+' : '−'}${snelheidTekst(Math.abs(S.snelDelta))})` : '');
  toonUitkomst(hoofd, G0.laatste);
  toonReisplan(); kaartRoute(); bewaarReis();
  if (S.route) haalWind(S.route);
}
// gemiddelde stroom langs de route in km/h (+ = mee, − = tegen)
const gemStroomKmh = r => r?.afstand ? r.trajecten.reduce((s, x) => s + x.stroomSom, 0) / r.afstand * 3.6 : 0;
// vak bij de schuif: vaste velden (vertrek, aankomst, reistijd, stroom, HW HvH), elk met een vaste regel eronder,
// zodat de tekst bij schuiven niet verspringt. Verschillen t.o.v. het gekozen venster. Zonder de RWS-verwachting van het HW.
function schuifVak(t, r, v, verschuif, isVenster = true) {
  const nl = TAAL === 'nl', leeg = '–', basis = isVenster ? (nl ? 'venster' : 'window') : (nl ? 'gekozen vertrek' : 'chosen departure');
  // lege onderregel: op de telefoon weg (compacte rijen, 09-12-2026), op een breed scherm een lege regel zodat de vakjes gelijk staan
  const veld = (label, waarde, sub) => `<div><span>${esc(label)}</span><b>${waarde}</b><span class="onder${sub ? '' : ' leeg'}">${sub || '&nbsp;'}</span></div>`;
  const vertrekSub = S.schuif ? `${S.schuif > 0 ? '+' : '−'}${verschuif} ${v ? (nl ? `t.o.v. ${basis}` : `from ${basis}`) : ''}` : v && isVenster ? basis : '';
  const anders = v && r && (S.schuif || S.snelDelta);
  const stroom = r ? gemStroomKmh(r) : null, stroomV = v ? gemStroomKmh(v.route) : null;
  const stroomKort = nl ? 'Stroom gem.' : 'Mean current';
  const stroomTekst = stroom == null ? leeg : Math.abs(stroom) < 0.05 ? snelheidTekst(0) : `${snelheidTekst(Math.abs(stroom) / KMH_PER_KN)} ${stroom > 0 ? tt('mee') : tt('tegen')}`;
  let stroomSub = '';
  if (anders) { const d = stroom - stroomV; stroomSub = Math.abs(d) < 0.05 ? (nl ? `gelijk aan ${basis}` : `same as ${basis}`) : `<span class="verschil ${d > 0 ? 'sneller' : 'langzamer'}">${snelheidTekst(Math.abs(d) / KMH_PER_KN)} ${d > 0 ? (nl ? 'meer mee' : 'more fair') : (nl ? 'minder mee' : 'less fair')}</span>`; }
  const hw = S.omg ? hwRelatief(S.omg, t) : null;
  return veld(tt('vertrek'), dk(t), esc(vertrekSub)) +
    veld(tt('aankomst'), r ? dk(r.aankomst) : leeg, anders ? verschilHtml(r.aankomst - v.aankomst, nl ? ['eerder', 'later', 'zelfde tijd'] : ['earlier', 'later', 'same time']) : '') +
    veld(tt('reistijd'), r ? duurTekst(r.reistijd) : leeg, anders ? verschilHtml(r.reistijd - v.reistijd) : '') +
    veld(stroomKort, stroomTekst, stroomSub) +
    veld(nl ? 't.o.v. HW HvH' : 'from HW HvH', hw ? esc(hwTekst(hw.delta, TAAL).replace(/ HW HvH$| HW Hook of Holland$/, '')) : leeg, hw ? `HW ${nl ? 'op' : 'at'} ${klok(hw.hw.t)}` : '');
}
function schuifVertrek(n) {
  S.schuif = Math.max(-VERSCHUIF_MAX, Math.min(VERSCHUIF_MAX, n));
  rekenGekozen();
}

// Vertrek op een gekozen dag en tijd (07-12-2026): de route bij dat vertrek; de schuif op het Reisplan werkt vanaf dat tijdstip
async function berekenVertrek(r) {
  S.vensters = null; $('vensters').innerHTML = '';
  if (r.t < Date.now() - 5 * MIN) { melding($('reisMelding'), TAAL === 'nl' ? 'Dit vertrektijdstip is voorbij: kies nu of later.' : 'This departure time has passed.', 'let'); return; }
  melding($('reisMelding'), tt('rekenen'), ''); await getijVooruit(tijdvak(r.t).van, tijdvak(r.t).tot);
  melding($('reisMelding'), '');
  S.gekozen = { venster: null, basis: r.t, tijdvak: tijdvak(r.t), van: r.van, naar: r.naar };
  S.schuif = 0; rekenGekozen();
}
async function berekenAankomst(r) {
  melding($('reisMelding'), tt('rekenen'), ''); await pauze(); await getijVooruit(tijdvak(r.t).van, tijdvak(r.t).tot);
  const schip = rekenSchip(), laatste = laatsteVertrek(NET, S.omg, schip, r.van, r.naar, r.t, { vroegst: Date.now() - UUR });
  melding($('reisMelding'), '');
  S.vensters = null; $('vensters').innerHTML = '';
  if (laatste.fout) {
    S.route = null; S.gekozen = null; $('gekozenPaneel').hidden = false; $('planSchuifPaneel').hidden = true;
    toonUitkomst({ fout: laatste.fout, redenen: [] }); toonReisplan(); kaartRoute(); return;
  }
  S.gekozen = { venster: null, basis: laatste.vertrek, tijdvak: tijdvak(laatste.vertrek), van: r.van, naar: r.naar, laatste };
  S.schuif = 0; rekenGekozen();
}

// bij te hoog (verzoek Arjen 08-12-2026): de doorvaarthoogte is de beperkende factor, bij welke bruggen (met hun
// doorvaarthoogte dicht), en de gestreken mast als het schip die heeft
function hoogteHint(f) {
  if (!f?.hoogte?.length) return '';
  // de hoogte waarmee gerekend is (niet die van het schip nu: de uitkomst kan van vóór een wijziging zijn)
  const nl = TAAL === 'nl', s = actiefSchip(), Hs = rekenSchip(), H = f.gerekendeHoogte ?? Hs.hoogte + spelingMax(Hs);
  const kop = nl ? `De kruiphoogte (${komma(H, 2)} m) is de beperkende factor bij:` : `Air draft (${komma(H, 2)} m) is the limiting factor at:`;
  const lijst = '<ul>' + f.hoogte.map(b => `<li>${esc(b.naam)}${b.hoogte != null ? ` (${nl ? 'doorvaarthoogte dicht bij NAP' : 'closed clearance at NAP'} ${komma(b.hoogte, 2)} m)` : ''}${b.geenBediening ? ` — ${nl ? 'gaat niet open' : 'not opening'}: ${esc(b.geenBediening)}` : ''}</li>`).join('') + '</ul>';
  const tipOpen = Hs.zonderOpening ? `<div>${nl ? 'Er is gerekend <i>zonder brugbediening</i>; zet het vinkje <i>Brugbediening</i> aan om bruggen te laten openen of op lager water te wachten.' : 'Calculated <i>without bridge operation</i>; tick <i>Bridge operation</i> to allow openings or waiting for lower water.'}</div>` : '';
  const tip = s?.gestreken > 0 && !s.metGestreken ? `<div>${nl ? 'Probeer het vinkje <i>Gestreken mast</i>' : 'Try ticking <i>Mast lowered</i>'} (${komma(s.gestreken, 2)} m).</div>` : '';
  return `<div>${kop}</div>${lijst}${tipOpen}${tip}`;
}
function toonUitkomst(h, laatste) {
  const u = $('uitkomst');
  if (h.fout) {
    u.innerHTML = `<div class="melding fout"><b>${esc(tt('geenRoute'))}</b>${h.hoogte ? hoogteHint(h) : ': ' + esc(h.fout) + ( h.redenen?.length ? '<ul>' + h.redenen.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : '')}</div>`;
    $('kortBruggen').innerHTML = ''; $('waarschuwingPaneel').hidden = true; return;
  }
  const stroomKn = h.afstand ? h.trajecten.reduce((s, x) => s + x.stroomSom, 0) / h.afstand / KN : 0;
  const pijl = stroomKn >= 0.05 ? `<span class="stroompijl mee">${snelheidTekst(stroomKn)} ${tt('mee')}</span>` : stroomKn <= -0.05 ? `<span class="stroompijl tegen">${snelheidTekst(-stroomKn)} ${tt('tegen')}</span>` : snelheidTekst(0);
  u.innerHTML = `<div class="uitkomst">
      <div><span>${esc(laatste && !S.schuif ? tt('laatsteVertrek') : tt('vertrek'))}</span><b>${dk(h.vertrek)}</b>${hwHvH(h.vertrek) ? `<span>${esc(hwHvH(h.vertrek, !S.schuif && (S.gekozen?.venster != null || !!laatste)))}</span>` : ''}</div>
      <div><span>${esc(tt('aankomst'))}</span><b>${dk(h.aankomst)}</b>${laatste ? `<span>${tt('uiterlijk')} ${dk(laatste.uiterlijk)}</span>` : ''}</div>
      <div><span>${esc(tt('reistijd'))}</span><b>${duurTekst(h.reistijd)}</b>${h.wacht > 0 ? `<span>${TAAL === 'nl' ? 'waarvan wachten' : 'incl. waiting'} ${duurTekst(h.wacht)}</span>` : ''}</div>
      <div><span>${esc(tt('afstand'))}</span><b>${komma(h.afstand / 1000, 1)} km</b><span>${komma(h.afstand / 1852, 1)} NM</span></div>
      <div><span>${esc(tt('gemStroom'))}</span><b>${pijl}</b></div>
    </div>
    <p class="sub">${esc(tt('via'))} ${esc(h.via.join(' → '))}</p>
    ${S.alternatieven.length ? `<h3>${esc(tt('alternatieven'))}</h3><ul class="alternatieven">${S.alternatieven.map((a, i) =>
      `<li>${esc(tt('via'))} ${esc(a.via.join(' → '))}: ${tt('aankomst').toLowerCase()} ${dk(a.aankomst)}, ${duurTekst(a.reistijd)} · ${verschilHtml(a.reistijd - h.reistijd)} <button type="button" class="knop stil klein" data-alt="${i}">${esc(tt('kies'))}</button></li>`).join('')}</ul>` : ''}`;
  u.querySelectorAll('[data-alt]').forEach(b => b.onclick = () => {
    const i = +b.dataset.alt, a = S.alternatieven[i]; S.alternatieven[i] = S.route; S.route = a;
    S.relevant = relevanteGebeurtenissen(NET, S.omg, rekenSchip(), a, S.gekozen.tijdvak);
    toonUitkomst(a, S.gekozen?.laatste); toonReisplan(); kaartRoute(); haalWind(a);
  });
  const rel = S.relevant || { tonen: [], verborgen: [] };
  $('kortBruggen').innerHTML = (rel.tonen.length
    ? `<ul class="kortlijst">${rel.tonen.map(g => `<li><span class="st ${kaartStatus(g)[0]}"></span><b>${esc(g.naam)}</b> ${klok(g.tAan)}: ${esc(regelTekst(g))}</li>`).join('')}</ul>`
    : `<p class="sub">${TAAL === 'nl' ? 'Geen bruggen met een opening of krappe speling, en geen sluizen.' : 'No bridges needing an opening or with tight clearance, and no locks.'}</p>`) +
    `<p class="sub">${esc(verborgenTekst(rel.verborgen.filter(g => g.regel.reden !== 'sluis').length))}</p>`;
  toonWaarschuwingen(h);
}
// aanvraagmoment: alleen de tijd op de dag van de opening, anders met dag en datum
const aanvraagKlok = g => middernacht(g.aanvragen) === middernacht(g.tOpen) ? klok(g.aanvragen) : dk(g.aanvragen);
// melding bij een aanvraagtermijn van een dag of meer (of als het aanvraagmoment al voorbij is)
function aanvraagMeldingen(h) {
  const afroep = h.gebeurtenissen.filter(g => g.status === 'opening' && g.voormelding?.afroep)
    .map(g => TAAL === 'nl'
      ? `${g.naam}: alleen op afroep (opening om ${dk(g.tOpen)}); vraag de opening op tijd aan, er staat geen termijn bij. Toelichting: ${g.voormelding.tekst}`
      : `${g.naam}: on request only (opening at ${dk(g.tOpen)}); request it in good time, no term is given. Note: ${g.voormelding.tekst}`);
  return afroep.concat(h.gebeurtenissen.filter(g => g.status === 'opening' && g.voormelding?.min && (g.voormelding.min >= 1440 || g.aanvragen < Date.now()))
    .map(g => TAAL === 'nl'
      ? `${g.naam}: opening om ${dk(g.tOpen)} uiterlijk ${dk(g.aanvragen)} aanvragen${g.aanvragen < Date.now() ? ' (dat moment is al voorbij)' : ''}. Toelichting: ${g.voormelding.tekst}`
      : `${g.naam}: request the opening at ${dk(g.tOpen)} by ${dk(g.aanvragen)}${g.aanvragen < Date.now() ? ' (already passed)' : ''}. Note: ${g.voormelding.tekst}`));
}
function toonWaarschuwingen(h, extra = []) {
  const w = [...h.waarschuwingen, ...aanvraagMeldingen(h), ...extra];
  if (S.omg?.uitCache) w.unshift(TAAL === 'nl' ? `Geen internet: gerekend met gegevens van ${dk(Date.parse(S.omg.opgehaald))}.` : `Offline: using data from ${dk(Date.parse(S.omg.opgehaald))}.`);
  if (h.soorten?.atlas || h.soorten?.['na:verwachting']) w.push(h.soorten.atlas
    ? (TAAL === 'nl' ? 'De reis loopt (deels) voorbij het einde van de RWS-stroomverwachting: daar is gerekend met de stroomatlas (astronomisch getij, zonder rivierafvoer en wind); buiten het atlasgebied zonder stroom.' : 'Part of the trip is beyond the RWS current forecast: the current atlas is used there (astronomical tide, no river discharge or wind).')
    : (TAAL === 'nl' ? 'De reis loopt (deels) voorbij het einde van de stroomverwachting: daar is gerekend zonder stroom.' : 'Part of the trip is beyond the current forecast: no current used there.'));
  if (S.snelDelta) w.push(TAAL === 'nl' ? `Wat als: gerekend met ${snelheidTekst(rekenSchip().snelheid)} in plaats van ${snelheidTekst(actiefSchip().snelheid)}.` : `What if: computed with ${snelheidTekst(rekenSchip().snelheid)}.`);
  $('waarschuwingPaneel').hidden = !w.length;
  $('waarschuwingen').innerHTML = w.map(x => `<li>${esc(x)}</li>`).join('');
}

// ---- wind langs de route (Open-Meteo, CC BY 4.0): waarschuwing op open water ----
const OPEN_WATER = /Haringvliet|Hollandsch Diep|Hollands Diep|Nieuwe Waterweg|Calandkanaal|Spui|Dordtsche Kil|Amer/;
async function haalWind(r) {
  S.wind = null;
  const tr = r.trajecten.filter(t => OPEN_WATER.test(t.naam)); if (!tr.length) return;
  try {
    const [x, y] = naarLL(tr[0].beginXY), url = `https://api.open-meteo.com/v1/forecast?latitude=${y.toFixed(3)}&longitude=${x.toFixed(3)}&hourly=wind_speed_10m,wind_gusts_10m,wind_direction_10m&wind_speed_unit=kn&timezone=UTC&forecast_days=7`;
    const j = await (await fetch(url)).json(), tijden = j.hourly.time.map(s => Date.parse(s + 'Z'));
    let max = null;
    tijden.forEach((t, i) => { if (t >= tr[0].t0 - UUR && t <= tr[tr.length - 1].t1 + UUR && (!max || j.hourly.wind_speed_10m[i] > max.v)) max = { t, v: j.hourly.wind_speed_10m[i], g: j.hourly.wind_gusts_10m[i], r: j.hourly.wind_direction_10m[i] }; });
    if (!max) return;
    S.wind = { ...max, bron: 'Open-Meteo', opgehaald: Date.now(), water: [...new Set(tr.map(t => t.naam))].join(', ') };
    if (S.route !== r) return;
    const bft = [1, 4, 7, 11, 17, 22, 28, 34, 41, 48, 56, 64].findIndex(g => max.v < g);
    const tekst = `Wind ${S.wind.water}: ${Math.round(max.v)} kn (${bft < 0 ? 12 : bft} Bft), ${TAAL === 'nl' ? 'vlagen' : 'gusts'} ${Math.round(max.g)} kn, ${Math.round(max.r)}° (${TAAL === 'nl' ? 'verwachting' : 'forecast'}).`;
    toonWaarschuwingen(r, [max.v >= 17 ? (TAAL === 'nl' ? 'Let op: ' : 'Caution: ') + tekst : tekst]);
  } catch { /* zonder internet: geen wind */ }
}

// ---- laatste invoer onthouden (gebruikersvragen 09-12-2026): van, naar, rekenwijze, dag en tijdstip, het gekozen vertrek
// (venster plus schuif) en het schip, in 'rijnmond.reis'. Bij openen zet 90_start.js dit terug (herstelInvoer, kern). ----
function huidigeReis() {
  const modus = $('modus').value, deelId = id => id === 'hier' && S.hier ? kaartId(S.hier.ll) : id;   // "mijn locatie" als punt op de kaart
  const vertrek = modus === 'vensters' && S.gekozen && S.route ? S.gekozen.basis + S.schuif * VERSCHUIF : null;
  return { van: deelId($('van').value), naar: deelId($('naar').value), modus, dag: $('dag').value, tijdstip: $('tijdstip').value, vertrek, schip: SCHEPEN.actief };
}
function bewaarReis(extra = {}) { if (!S.herstellen) opslag.zet('reis', schoneReis({ ...huidigeReis(), ...extra })); }

// de invoervelden vullen met een reis (laatste invoer of een bewaarde reis); false als een plaats niet meer bestaat
function zetReisInvoer(r) {
  if (r.schip && r.schip !== SCHEPEN.actief && SCHEPEN.lijst.some(s => s.id === r.schip)) { SCHEPEN.actief = r.schip; bewaarSchepen(); S.vensters = null; toonSchip(); }
  for (const id of [r.van, r.naar]) if (id?.startsWith('k:')) kaartPunt(id);
  vulPlaatsKeuzes();
  for (const k of ['van', 'naar']) if (r[k] && plaatsBijId(r[k])) $(k).value = r[k];
  $('modus').value = REIS_MODI.includes(r.modus) ? r.modus : 'vensters';
  if (r.dag) $('dag').value = r.dag;
  if (r.tijdstip) $('tijdstip').value = r.tijdstip;
  toonModus(); toonDagKnoppen(); verbergStartPoort();
  return !!(plaatsBijId(r.van) && plaatsBijId(r.naar));
}
// na het rekenen van de vensters: het bewaarde vertrek weer kiezen (een venster, of een venster plus schuif, of die tijd)
function kiesBewaardVertrek(t) {
  if (!t || t < Date.now() || !S.vensters) return;
  const V = S.vensters.vensters, i = V.findIndex(v => v.van === t);
  if (i >= 0) return kiesVenster(i);
  const j = V.map((v, k) => ({ k, d: t - v.van })).filter(x => Math.abs(x.d) <= VERSCHUIF_MAX * VERSCHUIF && x.d % VERSCHUIF === 0)
    .sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0];
  if (j) { kiesVenster(j.k); schuifVertrek(j.d / VERSCHUIF); } else kiesVertrek(t);
}

// ---- Mijn reizen (tabblad Schip, bij Mijn plekken): bewaren, openen, naam wijzigen, verwijderen; alleen in deze browser ----
let REIZEN = schoneReizen(opslag.lees('reizen', []));
const bewaarReizen = () => opslag.zet('reizen', REIZEN);
function bewaarMijnReis() {
  const nl = TAAL === 'nl', r = huidigeReis();
  if (!plaatsBijId(r.van) || !plaatsBijId(r.naar) || r.van === r.naar) { melding($('planMelding'), nl ? 'Kies eerst van en naar (tabblad Reis).' : 'First choose from and to (Trip tab).', 'let'); return; }
  const b = maakBewaardeReis(r, Date.now(), reisNaam(plaatsBijId(r.van).naam, plaatsBijId(r.naar).naam));
  REIZEN = reizenMet(REIZEN, b);
  const ok = bewaarReizen(); toonReizen(); toonMeenemen();
  melding($('planMelding'), ok ? (nl ? 'Bewaard bij <b>Mijn reizen</b> (tabblad Schip), alleen in deze browser.' : 'Saved under <b>My trips</b> (Vessel tab), in this browser only.')
    : (nl ? 'Bewaren lukt niet (privé-venster of opslag vol?).' : 'Could not save (private window or storage full?).'), ok ? 'ok' : 'let');
}
// "vertrekvensters rond wo 10-12, vertrek 14h30" / "vertrek op wo 10-12 14h30" / "aankomen vóór …"
function reisWanneer(r) {
  const nl = TAAL === 'nl';
  if (r.modus === 'vensters') {
    const d = datumUitInvoer(r.dag), zelfdeDag = r.vertrek && d != null && middernacht(r.vertrek) === d;
    return `${nl ? 'vertrekvensters' : 'departure windows'} ${d != null ? dagDatum(d + 12 * UUR) : ''}${r.vertrek ? `, ${nl ? 'vertrek' : 'departure'} ${zelfdeDag ? klokH(r.vertrek) : dagH(r.vertrek)}` : ''}`;
  }
  const t = uitInvoer(r.tijdstip);
  return `${r.modus === 'vertrek' ? tt('modusVertrek').toLowerCase() : tt('modusAankomst').toLowerCase()} ${t != null ? dagH(t) : ''}`;
}
function toonReizen() {
  const nl = TAAL === 'nl', nu = Date.now();
  $('reizenPaneel').hidden = !REIZEN.length;
  $('reizenLijst').innerHTML = REIZEN.map(r => {
    const schip = SCHEPEN.lijst.find(s => s.id === r.schip), voorbij = reisVoorbij(r, nu);
    const plaatsen = [r.van, r.naar].map(id => plaatsBijId(id)?.naam || (nl ? 'plek bestaat niet meer' : 'place no longer exists')).join(' → ');
    return `<li><div class="rij"><input type="text" maxlength="60" value="${esc(r.naam)}" data-reis="${r.id}" aria-label="${nl ? 'naam van de reis' : 'trip name'}">
      <button type="button" class="knop klein" data-reisopen="${r.id}">${nl ? 'Openen' : 'Open'}</button>
      <button type="button" class="knop stil klein ikoon" data-reisweg="${r.id}" data-tl="verwijder" aria-label="${esc(tt('verwijder'))}" title="${esc(tt('verwijder'))}">🗑</button></div>
      <div class="sub">${esc(plaatsen)} · ${esc(reisWanneer(r))}${schip ? ` · ${esc(schip.naam)}` : ''}${voorbij ? ` · <b class="voorbij">${nl ? 'datum voorbij' : 'date passed'}</b>` : ''}</div></li>`;
  }).join('');
  $('reizenLijst').querySelectorAll('[data-reis]').forEach(i => i.onchange = () => { REIZEN = reizenHernoemd(REIZEN, i.dataset.reis, i.value); bewaarReizen(); });
  $('reizenLijst').querySelectorAll('[data-reisopen]').forEach(b => b.onclick = () => openReis(b.dataset.reisopen));
  $('reizenLijst').querySelectorAll('[data-reisweg]').forEach(b => b.onclick = () => {
    const r = REIZEN.find(x => x.id === b.dataset.reisweg); if (!r || !confirm((nl ? 'Verwijderen: ' : 'Delete: ') + r.naam + '?')) return;
    REIZEN = reizenZonder(REIZEN, r.id); bewaarReizen(); toonReizen(); toonMeenemen();
  });
}
// openen: alles terugzetten en opnieuw rekenen. Is de datum voorbij (een vaste route die je vaker vaart), dan staat de
// dag op vandaag en kiest de schipper een nieuwe dag; de tool rekent zodra die gekozen is.
async function openReis(id) {
  const b = REIZEN.find(x => x.id === id); if (!b) return;
  const nl = TAAL === 'nl', voorbij = reisVoorbij(b, Date.now()), r = voorbij ? { ...reisOpDag(b, Date.now()), vertrek: null } : b;
  const ok = zetReisInvoer(r);
  toonTab('reis'); scrollTo(0, 0);
  if (!ok) { melding($('reisMelding'), nl ? 'Een plek van deze reis bestaat niet meer in deze browser: kies van en naar opnieuw.' : 'A place of this trip no longer exists in this browser: choose from and to again.', 'let'); return; }
  if (voorbij) {
    S.nieuweDag = true;
    const veld = r.modus === 'vensters' ? $('dag') : $('tijdstip'), was = reisDag(b);
    melding($('reisMelding'), nl ? `<b>${esc(b.naam)}</b> was voor ${esc(dagDatum(was + 12 * UUR))}, die datum is voorbij. Kies een nieuwe ${r.modus === 'vensters' ? 'dag' : 'dag en tijd'}; de tool rekent dan meteen.`
      : `<b>${esc(b.naam)}</b> was for ${esc(dagDatum(was + 12 * UUR))}, which has passed. Choose a new ${r.modus === 'vensters' ? 'day' : 'day and time'}; the tool then calculates.`, 'let');
    veld.focus(); try { veld.showPicker?.(); } catch { /* niet overal toegestaan */ }
    return;
  }
  melding($('reisMelding'), '');
  await bereken();
  if (b.modus === 'vensters') kiesBewaardVertrek(b.vertrek);
}

// ---- afdrukken of PDF (gebruikersvragen 09-12-2026): een printvriendelijk reisplan via window.print() en de print-stylesheet.
// Het vak #afdruk wordt vlak voor het afdrukken gevuld; met body.afdrukken toont de print-stylesheet alleen dat vak. ----
function vulAfdruk() {
  const h = S.route, el = $('afdruk');
  if (!h || !S.omg) { el.innerHTML = ''; document.body.classList.remove('afdrukken'); return false; }
  const nl = TAAL === 'nl', s = actiefSchip(), rs = rekenSchip(), o = S.omg, b = G.netwerk.bron;
  const rel = S.relevant || { tonen: [], verborgen: [] };
  const rij = (l, w) => `<tr><th>${esc(l)}</th><td>${w}</td></tr>`;
  const kw = rel.tonen.map(g => {
    const aanvraag = g.status === 'opening' && g.voormelding?.min ? `; ${tt('aanvragen')} ${aanvraagKlok(g)}` : g.status === 'opening' && g.voormelding?.afroep ? `; ${nl ? 'alleen op afroep' : 'on request only'}` : '';
    return `<tr><td class="num">${klokH(g.tAan)}</td><td><b>${esc(g.naam)}</b></td><td>${esc(regelTekst(g) + aanvraag)}</td><td>${contact(g).replace(/<[^>]+>/g, '')}</td></tr>`;
  }).join('');
  const waarschuwing = $('waarschuwingPaneel').hidden ? '' : $('waarschuwingen').innerHTML;
  el.innerHTML = `<h1>${esc(tt('titel'))} – ${esc(tt('tijdlijn'))}</h1>
    <p class="kop"><b>${esc(plaatsBijId($('van').value)?.naam || '')} → ${esc(plaatsBijId($('naar').value)?.naam || '')}</b> · ${esc(s.naam)}, ${tt('hoogteSchip')} ${komma(rs.hoogte, 2)} m, ${snelheidTekst(rs.snelheid)}${rs.schrik ? `, ${nl ? 'met schrikhoogte' : 'with safety clearance'}` : ''}${rs.zonderOpening ? `, ${nl ? 'zonder brugbediening' : 'without bridge operation'}` : ''}</p>
    <table class="afdrukvak">
      ${rij(tt('vertrek'), `<b>${dk(h.vertrek)}</b>${hwHvH(h.vertrek) ? ` · ${esc(hwHvH(h.vertrek))}` : ''}`)}
      ${rij(tt('aankomst'), `<b>${dk(h.aankomst)}</b>`)}
      ${rij(tt('reistijd'), `${duurTekst(h.reistijd)}${h.wacht > 0 ? ` (${nl ? 'waarvan wachten' : 'incl. waiting'} ${duurTekst(h.wacht)})` : ''}`)}
      ${rij(tt('afstand'), `${komma(h.afstand / 1000, 1)} km · ${komma(h.afstand / 1852, 1)} NM`)}
      ${rij(tt('via'), esc(h.via.join(' → ')))}
    </table>
    <h2>${esc(tt('bruggenSluizen'))}</h2>
    ${kw ? `<table class="afdruklijst">${kw}</table>` : `<p>${nl ? 'Geen bruggen met een opening of krappe speling, en geen sluizen.' : 'No bridges needing an opening or with tight clearance, and no locks.'}</p>`}
    ${rel.verborgen.length ? `<p class="sub">${esc(verborgenTekst(rel.verborgen.filter(g => g.soort === 'brug' && g.regel.reden !== 'sluis').length))}</p>` : ''}
    <h2>${nl ? 'Verloop' : 'Timeline'}</h2>
    <ol class="tijdlijn">${$('tijdlijn').innerHTML}</ol>
    ${waarschuwing ? `<h2>${esc(tt('waarschuwingen'))}</h2><ul>${waarschuwing}</ul>` : ''}
    <h2>${nl ? 'Gegevens en bronnen' : 'Data and sources'}</h2>
    <ul class="sub">
      <li>${nl ? 'Waterstanden' : 'Water levels'}: Rijkswaterstaat (Waterinfo), ${nl ? 'opgehaald' : 'fetched'} ${dk(Date.parse(o.opgehaald))}${o.uitCache ? ` (${tt('offline')})` : ''}</li>
      <li>${nl ? 'Stroom en waterstand (model)' : 'Current and level (model)'}: ${o.rmm.analyse ? `RWS RMM (Matroos), run ${dk(Date.parse(o.rmm.analyse))}${modelTot(o)}` : (nl ? 'niet beschikbaar' : 'not available')}${G.atlas ? `; ${nl ? 'daarna de stroomatlas' : 'after that the current atlas'}` : ''}</li>
      <li>${nl ? 'Vaarwegen, bruggen, sluizen en bedientijden' : 'Fairways, bridges, locks and operating times'}: vaarweginformatie.nl, ${nl ? 'gepubliceerd' : 'published'} ${dk(Date.parse(b.vin.publicatie))}</li>
      ${S.wind ? `<li>Wind: Open-Meteo, ${dk(S.wind.opgehaald)}</li>` : ''}
      <li>${nl ? 'Afgedrukt' : 'Printed'} ${dk(Date.now())} · ${esc(tt('titel'))} v${TOOL.versie} · ${esc(location.href.split('#')[0])}</li>
    </ul>
    <p class="sub">${esc(document.querySelector('[data-t="disclaimer"]')?.textContent || '')}</p>`;
  document.body.classList.add('afdrukken');
  return true;
}
function afdrukken() {
  if (!vulAfdruk()) { melding($('planMelding'), TAAL === 'nl' ? 'Kies eerst een reis en een vertrek.' : 'First choose a trip and a departure.', 'let'); return; }
  window.print();
}
addEventListener('beforeprint', vulAfdruk);   // ook bij Ctrl+P of het menu van de browser
function deelReisLink() {
  const r = reisInvoer(), u = new URL(location.href);
  // een eigen plek bestaat alleen in deze browser: in de link als punt op de kaart
  const deelId = id => id?.startsWith('e:') && plaatsBijId(id) ? kaartId(plaatsBijId(id).ll) : id;
  const p = { van: deelId(r.vanId), naar: deelId(r.naarId), modus: r.modus };
  if (r.modus !== 'vensters') p.t = naarInvoer(r.modus === 'vertrek' && S.route ? S.route.vertrek : r.t); else p.dag = $('dag').value;
  if (S.route && r.modus === 'vensters') p.vertrek = naarInvoer(S.route.vertrek);
  if (S.route) { const hw = hwRelatief(S.omg, S.route.vertrek); if (hw) p.hw = hwKort(hw.delta); }   // ter informatie
  u.hash = new URLSearchParams(p).toString();
  return u.toString();
}
// tekst bij een gedeelde reis: vertrek (met HW Hoek van Holland), aankomst, route
function reisTekst() {
  const h = S.route; if (!h) return '';
  const hw = hwHvH(h.vertrek, !S.schuif && (S.gekozen?.venster != null || !!S.gekozen?.laatste));
  return `${plaatsBijId($('van').value)?.naam || ''} → ${plaatsBijId($('naar').value)?.naam || ''}: ${tt('vertrek').toLowerCase()} ${dk(h.vertrek)}${hw ? `, ${hw}` : ''}, ${tt('aankomst').toLowerCase()} ${dk(h.aankomst)}, ${duurTekst(h.reistijd)}, ${tt('via').toLowerCase()} ${h.via.join(' → ')}`;
}
async function deel(url, titel, tekst = '') {
  if (navigator.share) { try { await navigator.share({ title: titel, text: tekst || undefined, url }); return; } catch { /* geannuleerd */ } }
  const alles = tekst ? `${tekst}\n${url}` : url;
  try { await navigator.clipboard.writeText(alles); alert(TAAL === 'nl' ? (tekst ? 'Reis en link gekopieerd.' : 'Link gekopieerd.') : 'Copied.'); } catch { prompt('Link', alles); }
}

// ---- locatie van de telefoon ----
function vraagLocatie() {
  return new Promise((ok, nee) => {
    if (!navigator.geolocation) return nee(new Error(TAAL === 'nl' ? 'locatie niet beschikbaar' : 'location not available'));
    navigator.geolocation.getCurrentPosition(p => {
      const ll = [p.coords.longitude, p.coords.latitude], plek = plekOpNet(NET, ll);
      S.hier = { id: 'hier', naam: `${tt('hier')} (${Math.round(plek.d)} m ${TAAL === 'nl' ? 'van de vaarweg' : 'from fairway'})`, ll, plek, tijd: Date.now(), nauwkeurig: p.coords.accuracy };
      vulPlaatsKeuzes(); kaartHier(); ok(S.hier);
    }, e => nee(e), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  });
}
