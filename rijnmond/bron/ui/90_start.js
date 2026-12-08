// Opstarten: tabbladen, thema, taal, knoppen, gegevens laden, service worker.
function toonTab(naam) {
  for (const b of document.querySelectorAll('#tabs button')) b.setAttribute('aria-selected', b.dataset.tab === naam);
  for (const s of document.querySelectorAll('section.tab')) s.hidden = s.id !== 'tab-' + naam;
  if (naam === 'kaart') setTimeout(maakKaart, 0); else if (A.speel) speel(false);   // afspelen stopt buiten de kaart
  if (naam === 'bronnen') { toonVersheid(); toonBronnen(); }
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
  k.disabled = false; toonKop(); toonVersheid(); toonBronnen();
  if (r.fout && !S.omg) melding($('reisMelding'), (TAAL === 'nl' ? 'Geen gegevens: ' : 'No data: ') + esc(r.fout), 'fout');
  return r;
}

function koppel() {
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => toonTab(b.dataset.tab));
  $('taalKnop').onclick = () => { zetTaal(TAAL === 'nl' ? 'en' : 'nl'); PUNTEN.clear(); vulPlaatsKeuzes(); toonKop(); toonVensters(); if (S.gekozen) rekenGekozen(); };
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
  $('kaartNu').onclick = kaartNu;
  $('kaartSpeel').onclick = () => speel();
  $('dagMin').onclick = () => zetDag((datumUitInvoer($('dag').value) ?? Date.now()) - DAG + 12 * UUR);
  $('dagPlus').onclick = () => zetDag((datumUitInvoer($('dag').value) ?? Date.now()) + DAG + 12 * UUR);
  $('dag').onchange = toonDagKnoppen;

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
  $('deelReis').onclick = () => deel(deelReisLink(), tt('titel'), reisTekst());
  $('schipKeuze').onchange = () => { SCHEPEN.actief = $('schipKeuze').value; bewaarSchepen(); toonSchip(); S.vensters = null; };
  $('schipNieuw').onclick = () => { const s = { ...standaardSchip(), naam: TAAL === 'nl' ? 'Nieuw schip' : 'New vessel' }; SCHEPEN.lijst.push(s); SCHEPEN.actief = s.id; bewaarSchepen(); toonSchip(); $('sNaam').focus(); };
  $('schipHernoem').onclick = () => { S.naamOpen = !S.naamOpen; toonSchip(); if (S.naamOpen) $('sNaam').focus(); };
  $('schipWeg').onclick = () => {
    if (SCHEPEN.lijst.length < 2) return;
    if (!confirm((TAAL === 'nl' ? 'Verwijderen: ' : 'Delete: ') + actiefSchip().naam + '?')) return;
    SCHEPEN.lijst = SCHEPEN.lijst.filter(s => s.id !== SCHEPEN.actief); SCHEPEN.actief = SCHEPEN.lijst[0].id; bewaarSchepen(); toonSchip();
  };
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
  const vorige = opslag.lees('reis', null);
  for (const id of [vorige?.van, vorige?.naar]) if (id?.startsWith('k:')) kaartPunt(id);
  vulPlaatsKeuzes();
  // een keuze die niet meer bestaat (zoals een vervallen haven) valt terug op de standaard
  const geldig = id => id && plaatsBijId(id) ? id : null;
  $('van').value = geldig(vorige?.van) || 'p:leuvehaven'; $('naar').value = geldig(vorige?.naar) || 'p:gouda';
  $('modus').value = ['aankomst', 'vertrek'].includes(vorige?.modus) ? vorige.modus : 'vensters';
  $('tijdstip').value = naarInvoer(Date.now() + 3 * UUR); $('dag').value = naarInvoer(Date.now()).slice(0, 10);
  // link met een reis of een schip
  const h = location.hash.slice(1);
  if (h.startsWith('schip=')) schipUitLink(h.slice(6));
  let linkVertrek = null;
  if (h.includes('van=')) {
    const p = new URLSearchParams(h);
    for (const k of ['van', 'naar']) if (p.get(k)) { if (p.get(k).startsWith('k:')) kaartPunt(p.get(k)); vulPlaatsKeuzes(); if (plaatsBijId(p.get(k))) $(k).value = p.get(k); }
    $('modus').value = ['aankomst', 'vertrek'].includes(p.get('modus')) ? p.get('modus') : 'vensters';
    if (p.get('t')) $('tijdstip').value = p.get('t');
    if (p.get('dag')) $('dag').value = p.get('dag');
    linkVertrek = uitInvoer(p.get('vertrek'));
  }
  opslag.weg('speling');   // het vak Speling bruggen is vervallen (08-12-2026): schrikhoogte bij het schip
  EENHEID = opslag.lees('eenheid', 'kn') === 'kmh' ? 'kmh' : 'kn';
  $('brugBediening').checked = opslag.lees('zonderOpening', '') !== '1';
  toonModus(); toonDagKnoppen();
  const tab = h === 'vertrek' ? 'plan' : ['reis', 'plan', 'kaart', 'schip', 'bronnen'].includes(h) ? h : 'reis';   // oude link #vertrek → Reisplan
  toonSchip(); toonTab(tab);
  opslag.weg('prive'); // eigen stroomgegevens laden is vervallen (08-12-2026): oude opslag opruimen
  await ververs();
  if (S.omg) {
    await bereken();
    // gedeelde reis met een gekozen vertrektijd: dat venster (of die tijd) kiezen
    if (linkVertrek && S.vensters) { const i = S.vensters.vensters.findIndex(v => v.van === linkVertrek); i >= 0 ? kiesVenster(i) : kiesVertrek(linkVertrek); }
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
