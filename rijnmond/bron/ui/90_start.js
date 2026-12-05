// Opstarten: tabbladen, thema, taal, knoppen, gegevens laden, service worker.
function toonTab(naam) {
  for (const b of document.querySelectorAll('#tabs button')) b.setAttribute('aria-selected', b.dataset.tab === naam);
  for (const s of document.querySelectorAll('section.tab')) s.hidden = s.id !== 'tab-' + naam;
  if (naam === 'kaart') setTimeout(maakKaart, 0);
  if (naam === 'vertrek') rekenGrafiek();
  if (naam === 'bronnen') { toonVersheid(); toonBronnen(); }
  if (naam === 'schip') toonSchip();
  history.replaceState(null, '', location.hash.startsWith('#schip=') || location.hash.includes('van=') ? location.href : '#' + naam);
}
function zetThema(th) {
  if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme;
  localStorage.setItem('rijnmond.thema', th || '');
}

async function ververs() {
  const vg = $('dataVoortgang'); vg.hidden = false;
  const r = await laadOmgeving({ voortgang: (n, van) => vg.firstChild.style.width = (100 * n / van) + '%' });
  vg.hidden = true; toonKop(); toonVersheid(); toonBronnen();
  if (r.fout && !S.omg) melding($('reisMelding'), (TAAL === 'nl' ? 'Geen gegevens: ' : 'No data: ') + esc(r.fout), 'fout');
  return r;
}

function koppel() {
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => toonTab(b.dataset.tab));
  $('taalKnop').onclick = () => { zetTaal(TAAL === 'nl' ? 'en' : 'nl'); vulPlaatsKeuzes(); toonKop(); if (S.route) { toonUitkomst(S.route, S.laatste); toonReisplan(); } };
  $('themaKnop').onclick = () => { const d = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); zetThema(d === 'dark' ? 'light' : 'dark'); kaartRoute(); };
  $('kopSchip').onclick = () => toonTab('schip');
  $('bereken').onclick = () => bereken();
  $('tijdNu').onclick = () => { $('tijdstip').value = naarInvoer(Date.now()); };
  $('omdraaien').onclick = () => { const v = $('van').value; $('van').value = $('naar').value; $('naar').value = v; };
  $('ikBenHier').onclick = async () => {
    try { await vraagLocatie(); $('van').value = 'hier'; melding($('reisMelding'), esc(S.hier.naam), 'ok'); }
    catch (e) { melding($('reisMelding'), (TAAL === 'nl' ? 'Locatie niet beschikbaar: ' : 'Location not available: ') + esc(e.message), 'let'); }
  };
  $('naarHuis').onclick = async () => {
    const thuis = actiefSchip().thuis || 'p:leuvehaven';
    try { await vraagLocatie(); $('van').value = 'hier'; } catch { /* zonder locatie: vanaf de gekozen plaats */ }
    if ($('van').value === thuis) $('van').value = $('naar').value;
    $('naar').value = thuis; $('modus').value = 'vertrek'; $('tijdstip').value = naarInvoer(Date.now()); bereken();
  };
  $('grafiekUren').onchange = () => { S.reeks = null; rekenGrafiek(); };
  $('agenda').onclick = maakIcs;
  $('deelReis').onclick = () => deel(deelReisLink(), tt('titel'));
  $('schuif').oninput = schuif;
  $('planBereken').onclick = rekenPlanning;
  $('schipKeuze').onchange = () => { SCHEPEN.actief = $('schipKeuze').value; bewaarSchepen(); toonSchip(); S.reeks = null; };
  $('schipNieuw').onclick = () => { const s = { ...standaardSchip(), naam: TAAL === 'nl' ? 'Nieuw schip' : 'New vessel' }; SCHEPEN.lijst.push(s); SCHEPEN.actief = s.id; bewaarSchepen(); toonSchip(); $('sNaam').focus(); };
  $('schipWeg').onclick = () => {
    if (SCHEPEN.lijst.length < 2) return;
    if (!confirm((TAAL === 'nl' ? 'Verwijderen: ' : 'Delete: ') + actiefSchip().naam + '?')) return;
    SCHEPEN.lijst = SCHEPEN.lijst.filter(s => s.id !== SCHEPEN.actief); SCHEPEN.actief = SCHEPEN.lijst[0].id; bewaarSchepen(); toonSchip();
  };
  $('schipBewaar').onclick = bewaarSchip;
  $('sMetGestreken').onchange = bewaarSchip;
  $('schipDeel').onclick = () => deel(schipLink(), actiefSchip().naam);
  $('stremToevoegen').onclick = voegStremmingToe;
  $('priveBestand').onchange = e => laadPriveBestanden([...e.target.files]);
  $('priveWeg').onclick = vergeetPrive;
  $('ververs').onclick = async () => { await ververs(); if (S.route) bereken(); };
  addEventListener('online', () => ververs());
}

async function start() {
  zetThema(localStorage.getItem('rijnmond.thema') || '');
  zetTaal(TAAL);
  $('toolversie').textContent = `v${TOOL.versie} · ${TOOL.datum}`;
  vulPlaatsKeuzes(); vulStremKeuze(); toonStremmingen(); koppel();
  const vorige = opslag.lees('reis', null);
  $('van').value = vorige?.van || 'p:leuvehaven'; $('naar').value = vorige?.naar || 'p:gouda';
  $('modus').value = vorige?.modus || 'vertrek';
  $('tijdstip').value = naarInvoer(Date.now()); $('planVan').value = naarInvoer(Date.now()).slice(0, 10);
  // link met een reis of een schip
  const h = location.hash.slice(1);
  if (h.startsWith('schip=')) schipUitLink(h.slice(6));
  else if (h.includes('van=')) { const p = new URLSearchParams(h); for (const k of ['van', 'naar', 'modus']) if (p.get(k)) $(k).value = p.get(k); if (p.get('t')) $('tijdstip').value = p.get('t'); }
  const tab = ['reis', 'vertrek', 'plan', 'kaart', 'planning', 'schip', 'bronnen'].includes(h) ? h : 'reis';
  toonSchip(); toonTab(tab);
  laadPriveUitOpslag();
  await ververs();
  if (S.omg) await bereken();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
