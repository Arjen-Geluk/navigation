// Opstarten: tabbladen, thema, taal, knoppen, gegevens laden, service worker.
function toonTab(naam) {
  for (const b of document.querySelectorAll('#tabs button')) b.setAttribute('aria-selected', b.dataset.tab === naam);
  for (const s of document.querySelectorAll('section.tab')) s.hidden = s.id !== 'tab-' + naam;
  if (naam === 'kaart') setTimeout(maakKaart, 0); else if (A.speel) speel(false);   // afspelen stopt buiten de kaart
  if (naam === 'bronnen') { toonVersheid(); toonBronnen(); toonDekking(); }
  if (naam === 'schip') toonSchip();
  history.replaceState(null, '', location.hash.startsWith('#schip=') || location.hash.includes('van=') ? location.href : '#' + naam);
}
function zetThema(th) {
  if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme;
  localStorage.setItem('rijnmond.thema', th || '');
}

let verversLoopt = null;
function ververs() { return verversLoopt ??= haalOp().finally(() => { verversLoopt = null; }); }
async function haalOp() {
  const k = $('kopData'); k.disabled = true; k.className = 'chip'; k.textContent = tt('dataBezig') + '…';
  const r = await laadOmgeving({ voortgang: (n, van) => { k.textContent = `${tt('dataBezig')} ${Math.round(100 * n / van)}%`; } });
  k.disabled = false; toonKop(); toonVersheid(); toonBronnen(); toonDekking();
  if (r.fout && !S.omg) melding($('reisMelding'), (TAAL === 'nl' ? 'Geen gegevens: ' : 'No data: ') + esc(r.fout), 'fout');
  return r;
}

function koppel() {
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => toonTab(b.dataset.tab));
  $('taalKnop').onclick = () => { zetTaal(TAAL === 'nl' ? 'en' : 'nl'); PUNTEN.clear(); vulPlaatsKeuzes(); toonKop(); toonVensters(); toonReizen(); toonSchip(); if (S.gekozen) rekenGekozen(); if (!$('tab-bronnen').hidden) { toonBronnen(); toonDekking(); } };
  $('dekkingBlok').ontoggle = toonDekking;
  $('themaKnop').onclick = () => { const d = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); zetThema(d === 'dark' ? 'light' : 'dark'); kaartRoute(); };
  $('kopSchip').onclick = () => toonTab('schip');
  // legenda op de kaart → de uitleg over de kaart (09-12-2026)
  $('legendaUitleg').onclick = () => { toonTab('bronnen'); const li = $('uitlegKaart'); if (li) { li.closest('details').open = true; li.scrollIntoView({ block: 'start' }); } };
  $('bereken').onclick = () => bereken();
  $('modus').onchange = toonModus;
  $('van').addEventListener('change', verbergStartPoort);
  $('omdraaien').onclick = () => { const v = $('van').value; $('van').value = $('naar').value; $('naar').value = v; };
  document.querySelectorAll('[data-wijs]').forEach(b => b.onclick = () => startWijs(b.dataset.wijs));
  document.querySelectorAll('[data-schuif]').forEach(b => b.onclick = () => schuifVertrek(S.schuif + +b.dataset.schuif));
  $('planSchuifTerug').onclick = () => schuifVertrek(0);
  $('naarPlan').onclick = () => { toonTab('plan'); scrollTo(0, 0); };
  // ±1 dag: direct de vertrekvensters van die dag; −1 dag alleen als de dag niet vandaag (of eerder) is
  const zetDag = d => { $('dag').value = naarInvoer(d).slice(0, 10); toonDagKnoppen(); bereken(); };
  // kaart met reis en stroomatlas: −30/+30 min; Alleen stroomatlas aan/uit (de reis is de standaard)
  $('kaartMin').onclick = () => kaartStap(-1);
  $('kaartPlus').onclick = () => kaartStap(1);
  $('kaartNu').onclick = () => reisAan() ? kaartNu() : getijMenu();   // met reis: terug naar het vertrek; alleen stroomatlas: welk getij
  $('getijSluit').onclick = () => $('getijKeuze').close();
  $('getijKeuze').onclick = e => { if (e.target === $('getijKeuze')) $('getijKeuze').close(); };   // tik naast het venster
  $('getijReis').onclick = () => toonGetij(hwKeuze.reis());
  $('getijVandaag').onclick = () => toonGetij(hwKeuze.vandaag());
  $('getijToon').onclick = getijOpDatum;
  $('kaartSpeel').onclick = () => speel();
  $('dagMin').onclick = () => zetDag((datumUitInvoer($('dag').value) ?? Date.now()) - DAG + 12 * UUR);
  $('dagPlus').onclick = () => zetDag((datumUitInvoer($('dag').value) ?? Date.now()) + DAG + 12 * UUR);
  $('dag').onchange = () => { toonDagKnoppen(); if (S.nieuweDag) bereken(); };

  $('brugBediening').onchange = () => { opslag.zet('zonderOpening', $('brugBediening').checked ? '' : '1'); S.vensters = null; if (S.route || S.gekozen) bereken(); };
  $('planSchuif').oninput = () => schuifVertrek(+$('planSchuif').value);
  document.querySelectorAll('[data-snel]').forEach(b => b.onclick = () => {
    // stap van 1 in de gekozen eenheid (het model rekent in knopen)
    S.snelDelta = Math.max(-3, Math.min(3, S.snelDelta + +b.dataset.snel / (EENHEID === 'kmh' ? KMH_PER_KN : 1)));
    if (actiefSchip().snelheid + S.snelDelta < 1) S.snelDelta = 1 - Math.floor(actiefSchip().snelheid);
    rekenGekozen(); toonKop();
  });
  $('ikBenHier').onclick = async () => {
    try { await vraagLocatie(); $('van').value = 'hier'; melding($('reisMelding'), esc(S.hier.naam), 'ok'); }
    catch (e) { melding($('reisMelding'), (TAAL === 'nl' ? 'Locatie niet beschikbaar: ' : 'Location not available: ') + esc(e.message), 'let'); }
  };
  $('naarHuis').onclick = async () => {
    const thuis = actiefSchip().thuis || 'p:leuvehaven';
    try { await vraagLocatie(); $('van').value = 'hier'; } catch { /* zonder locatie: vanaf de gekozen plaats */ }
    if ($('van').value === thuis) $('van').value = $('naar').value;
    $('naar').value = thuis; $('modus').value = 'vensters'; toonModus(); $('dag').value = naarInvoer(Date.now()).slice(0, 10); toonDagKnoppen(); bereken();
  };
  // Van huis (verzoek Arjen 08-12-2026): de thuishaven van het schip als vertrekpunt; daarna kiest de schipper waarheen
  $('vanHuis').onclick = () => {
    const thuis = actiefSchip().thuis || 'p:leuvehaven', was = $('van').value;
    $('van').value = thuis;
    if ($('naar').value === thuis && was !== thuis && was !== 'hier') $('naar').value = was;
    melding($('reisMelding'), '');
    $('naar').focus();
  };
  $('agenda').onclick = maakIcs;
  $('bewaarReis').onclick = bewaarMijnReis;
  $('afdrukReis').onclick = afdrukken;
  // bewaarde reis met een datum die voorbij was: zodra de nieuwe dag (of tijd) gekozen is, meteen rekenen
  $('tijdstip').addEventListener('change', () => { if (S.nieuweDag) bereken(); });
  $('deelReis').onclick = () => deel(deelReisLink(), tt('titel'), reisTekst());
  $('schipKeuze').onchange = kiesSchipUitLijst;
  $('schipVerberg').onclick = verbergSchip;
  $('meePlekken').onchange = toonMeenemen; $('meeReizen').onchange = toonMeenemen;
  $('meeDeel').onclick = () => deel(meeneemLink(), tt('titel'), TAAL === 'nl' ? 'Mijn schepen voor Rijnmond Passage (open de link op het andere apparaat)' : 'My vessels for Rijnmond Passage (open the link on the other device)');
  $('schipNieuw').onclick = () => { const s = { ...standaardSchip(), naam: TAAL === 'nl' ? 'Nieuw schip' : 'New vessel' }; SCHEPEN.lijst.push(s); SCHEPEN.actief = s.id; bewaarSchepen(); toonSchip(); $('sNaam').focus(); };
  $('schipHernoem').onclick = () => { S.naamOpen = !S.naamOpen; toonSchip(); if (S.naamOpen) $('sNaam').focus(); };
  $('schipWeg').onclick = verwijderSchip;
  $('schipBewaar').onclick = bewaarSchip;

  $('reisGestreken').onchange = () => {
    const opnieuw = !!(S.vensters || S.gekozen);
    actiefSchip().metGestreken = $('reisGestreken').checked; bewaarSchepen(); S.vensters = null; toonSchip();
    if (opnieuw) bereken();
  };
  $('reisSchrik').onchange = () => {
    const opnieuw = !!(S.vensters || S.gekozen);
    actiefSchip().metSchrik = $('reisSchrik').checked; bewaarSchepen(); S.vensters = null; toonSchip();
    if (opnieuw) bereken();
  };
  document.querySelectorAll('[data-eenheid]').forEach(b => b.onclick = () => zetEenheid(b.dataset.eenheid));
  $('schipDeel').onclick = () => deel(schipLink(), actiefSchip().naam);
  $('stremToevoegen').onclick = voegStremmingToe;
  $('kopData').onclick = async () => { await ververs(); S.vensters = null; if (S.route) bereken(); };
  setInterval(toonDataKnop, 60 * 1000);
  addEventListener('online', () => ververs());
}

// ---- tijdelijk nieuwsvak (09-12-2026, tot en met 23-12-2026): wat er nieuw is in 1.5 en dat het kwam van de vragen en tips
// van de Damsterdiep, voor iedereen (besluit Arjen: men ziet dat meedenken effect heeft en wie er meedenken); is de Damsterdiep het gekozen
// schip, dan eerst een bedankje. Weg te klikken; daarna onthoudt deze browser dat. Na de einddatum verschijnt het niet meer;
// de code kan dan weg. ----
const NIEUWS = { id: '1.8', tot: lokaalNaarT(2026, 12, 24, 0), schip: 'Damsterdiep' };
// wat er per versie nieuw is, nieuwste eerst; de nieuwste staat vet; de dank per versie
const NIEUWS_LIJST = [
  { versie: '1.8', nl: 'vaarwegen van heel Nederland, stroom op de grote rivieren, plannen tot en met 2027, en bij <i>Stroomatlas</i> zelf het getij kiezen (tik op de tijd).',
    en: 'fairways of the whole of the Netherlands, current on the main rivers, planning up to and including 2027, and choosing the tide under <i>Current atlas</i> (tap the time).' },
  { versie: '1.7', nl: 'punten op de kaart bewaren bij <i>Mijn plekken</i>; meer Rotterdamse thuishavens, dank aan de Zuiderzee.',
    en: 'save points on the map under <i>My places</i>; more Rotterdam home ports, thanks to the Zuiderzee.' },
  { versie: '1.5', nl: 'reizen bewaren en afdrukken, en de app op je beginscherm; dank aan de Damsterdiep.',
    en: 'save and print trips, and the app on your home screen; thanks to the Damsterdiep.' },
];
function toonNieuws() {
  const el = $('nieuws'); if (!el) return;
  if (Date.now() >= NIEUWS.tot || opslag.lees('nieuwsWeg', '') === NIEUWS.id) { el.hidden = true; return; }
  const nl = TAAL === 'nl', voorSchip = zelfdeNaam(actiefSchip()?.naam || '', NIEUWS.schip);
  el.hidden = false;
  el.innerHTML = `<button type="button" class="nieuwsweg" data-tl="sluiten">${nl ? 'Sluiten' : 'Close'}</button>` +
    (voorSchip ? `<p><b>${nl ? 'Dank je wel, Damsterdiep!' : 'Thank you, Damsterdiep!'}</b></p>` : '') +
    NIEUWS_LIJST.map((n, i) => `<p>${i === 0 ? '<b>' : ''}${nl ? 'Versie' : 'Version'} ${n.versie}${i === 0 ? '</b>' : ''}: ${nl ? n.nl : n.en}${i === 0 ? ' <button type="button" class="linkknop" id="nieuwsUitleg">' + (nl ? 'Hoe werkt het? ›' : 'How does it work? ›') + '</button>' : ''}</p>`).join('');
  el.querySelector('.nieuwsweg').onclick = () => { opslag.zet('nieuwsWeg', NIEUWS.id); el.hidden = true; };
  $('nieuwsUitleg').onclick = () => { toonTab('bronnen'); const d = $('dekkingBlok'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } };
}

// ---- installeren als app (gebruikersvragen 09-12-2026): de knop gebruikt beforeinstallprompt waar de browser dat biedt
// (Chrome, Edge, Android); al geïnstalleerd (display-mode standalone) dan geen knop; op iPhone/iPad een korte aanwijzing ----
const INST = { prompt: null, klaar: false };
const isGeinstalleerd = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); INST.prompt = e; toonInstalleer(); });
addEventListener('appinstalled', () => { INST.prompt = null; INST.klaar = true; toonInstalleer(); });
function toonInstalleer() {
  const el = $('installeer'); if (!el) return;   // staat in de uitleg, die bij elke taalwissel opnieuw wordt gemaakt
  const nl = TAAL === 'nl';
  if (isGeinstalleerd() || INST.klaar) { el.innerHTML = `<div class="melding ok">${nl ? 'Rijnmond Passage staat als app op dit apparaat.' : 'Rijnmond Passage is installed as an app on this device.'}</div>`; return; }
  if (INST.prompt) {
    el.innerHTML = `<button type="button" class="knop" id="installeerKnop">${nl ? 'Installeer als app' : 'Install as app'}</button>`;
    $('installeerKnop').onclick = async () => {
      const p = INST.prompt; INST.prompt = null; p.prompt();
      const keuze = await p.userChoice.catch(() => null);
      if (keuze?.outcome === 'accepted') INST.klaar = true;
      toonInstalleer();
    };
    return;
  }
  el.innerHTML = isIOS()
    ? `<div class="melding">${nl ? 'iPhone of iPad: open deze pagina in <b>Safari</b>, tik op <b>Delen</b> (vierkantje met pijl) en kies <b>Zet op beginscherm</b>.' : 'iPhone or iPad: open this page in <b>Safari</b>, tap <b>Share</b> (square with arrow) and choose <b>Add to Home Screen</b>.'}</div>`
    : `<p class="sub">${nl ? 'Geen knop <i>Installeer als app</i>? Kies dan in het menu van je browser <i>App installeren</i> of <i>Toevoegen aan startscherm</i>, of tik op ⊕ in de adresbalk (Chrome, Edge).' : 'No <i>Install as app</i> button? Use <i>Install app</i> or <i>Add to Home screen</i> in your browser menu, or the ⊕ in the address bar (Chrome, Edge).'}</p>`;
}

function toonDagKnoppen() {
  const d = datumUitInvoer($('dag').value);
  // onzichtbaar maar met behoud van plek: de datum en +1 dag verspringen niet
  $('dagMin').style.visibility = d == null || middernacht(d + 12 * UUR) <= middernacht(Date.now()) ? 'hidden' : 'visible';
}

async function start() {
  zetThema(localStorage.getItem('rijnmond.thema') || '');
  zetTaal(TAAL);
  $('toolversie').textContent = `v${TOOL.versie} · ${TOOL.datum}`;
  vulPlaatsKeuzes(); vulStremKeuze(); toonStremmingen(); koppel();
  // laatste invoer terugzetten (van, naar, rekenwijze, dag, tijdstip, gekozen vertrek); een link met reisgegevens gaat
  // voor op het bewaarde; een dag die voorbij is wordt vandaag, met een korte melding (gebruikersvragen 09-12-2026)
  const h = location.hash.slice(1);
  if (h.startsWith('schip=')) schipUitLink(h.slice(6));
  // meeneemlink (#mee=…): schepen, plekken en reizen van een ander apparaat overnemen; daarna de link uit de adresbalk
  const meeMelding = h.startsWith('mee=') ? neemMeeUitLink(h.slice(4)) : null;
  if (h.startsWith('mee=')) history.replaceState(null, '', location.pathname + '#schip');
  const inv = herstelInvoer({ link: h.includes('van=') ? new URLSearchParams(h) : null, vorige: opslag.lees('reis', null), nu: Date.now() });
  vulPlaatsKeuzes(); $('van').value = 'p:leuvehaven'; $('naar').value = 'p:gouda';   // standaard; een plek die niet meer bestaat valt hierop terug
  // het schip niet uit de laatste invoer: het laatst gekozen schip wordt al apart bewaard (een later gekozen schip sprong
  // anders terug naar dat van de laatst berekende reis); alleen een bewaarde reis (Mijn reizen) zet het schip terug
  zetReisInvoer({ ...inv, schip: null });
  const linkVertrek = inv.modus === 'vensters' ? inv.vertrek : null;
  if (inv.voorbij) melding($('reisMelding'), TAAL === 'nl' ? 'Datum van je vorige reis was voorbij; vandaag gekozen.' : 'The date of your previous trip had passed; today is chosen.', 'let');
  opslag.weg('speling');   // het vak Speling bruggen is vervallen (08-12-2026): schrikhoogte bij het schip
  EENHEID = opslag.lees('eenheid', 'kn') === 'kmh' ? 'kmh' : 'kn';
  $('brugBediening').checked = opslag.lees('zonderOpening', '') !== '1';
  toonModus(); toonDagKnoppen();
  const tab = h.startsWith('mee=') ? 'schip' : h === 'vertrek' ? 'plan' : ['reis', 'plan', 'kaart', 'schip', 'bronnen'].includes(h) ? h : 'reis';   // oude link #vertrek → Reisplan
  toonSchip(); toonTab(tab);
  opslag.weg('prive'); // eigen stroomgegevens laden is vervallen (08-12-2026): oude opslag opruimen
  await ververs();
  toonReizen(); toonInstalleer();
  if (meeMelding) melding($('meeMelding'), esc(meeMelding), 'ok');
  if (S.omg) {
    const vorigeMelding = inv.voorbij ? $('reisMelding').innerHTML : '';
    await bereken();
    // gedeelde of bewaarde reis met een gekozen vertrektijd: dat venster (eventueel met schuif), of die tijd
    kiesBewaardVertrek(linkVertrek);
    if (vorigeMelding && $('reisMelding').hidden) melding($('reisMelding'), vorigeMelding, 'let');
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
