// Schip invoeren en bewaren (alleen in deze browser), deellink en stremmingen.
const volgnr = s => { const i = (G.bekendeSchepen || []).findIndex(b => zelfdeNaam(b.naam, s.naam)); return i < 0 ? 1e9 : i; };
function toonSchip() {
  const optie = s => `<option value="${s.id}">${esc(s.naam)}${schipCompleet(s) ? '' : (TAAL === 'nl' ? ' (gegevens invullen)' : ' (enter details)')}</option>`;
  const eigen = SCHEPEN.lijst.filter(s => !s.bekend), bekend = SCHEPEN.lijst.filter(s => s.bekend)
    // volgorde van gegevens/schepen.json (Poolster en Balu bovenaan, de rest op alfabet), ook als de browser een oudere volgorde bewaarde
    .sort((a, b) => volgnr(a) - volgnr(b));
  $('schipKeuze').innerHTML = (eigen.length ? `<optgroup label="${TAAL === 'nl' ? 'Eigen invoer' : 'Own entries'}">${eigen.map(optie).join('')}</optgroup>` : '') +
    `<optgroup label="${TAAL === 'nl' ? 'Schepen in de lijst' : 'Listed vessels'}">${bekend.map(optie).join('')}</optgroup>`;
  $('schipKeuze').value = SCHEPEN.actief;
  const s = actiefSchip();
  $('sNaam').value = s.naam; $('sHoogte').value = s.hoogte ?? ''; $('sGestreken').value = s.gestreken ?? ''; $('sDiepgang').value = s.diepgang ?? '';
  $('sLengte').value = s.lengte ?? ''; $('sBreedte').value = s.breedte ?? '';
  toonEenheid(); $('sSnelheid').value = s.snelheid == null ? '' : +(s.snelheid * (EENHEID === 'kmh' ? KMH_PER_KN : 1)).toFixed(1);
  $('sSchrikStil').value = s.schrikStil ?? ''; $('sSchrikGetij').value = s.schrikGetij ?? '';
  $('schipWeg').hidden = !!s.bekend;
  // de naam stond twee keer in beeld (keuzelijst en veld; melding Arjen 09-12-2026): het veld alleen bij een eigen schip, na ✎
  // of bij een nieuw schip; schepen uit de lijst houden hun naam
  $('schipHernoem').hidden = !!s.bekend;
  $('naamGroep').hidden = !!s.bekend || !(S.naamOpen || /^(Nieuw schip|New vessel)$/.test(s.naam));
  if (!schipCompleet(s)) melding($('schipMelding'), esc(TAAL === 'nl' ? `Vul de gegevens van ${s.naam} in en kies Bewaren (alleen in deze browser).` : `Enter the details of ${s.naam} and save (this browser only).`), 'let');
  else if ($('schipMelding').classList.contains('let')) melding($('schipMelding'), '');
  // een thuishaven die niet meer bestaat (zoals een vervallen haven) wordt de Leuvehaven
  if (!s.thuis || !plaatsBijId(s.thuis)) { s.thuis = 'p:leuvehaven'; bewaarSchepen(); }
  vulPlaatsKeuzes(); $('sThuis').value = s.thuis; toonEigen();
  toonKop();
}
// eenheid van snelheden (kn of km/h) voor de hele pagina: de keuzeknop bij Schip
function toonEenheid() {
  document.querySelectorAll('[data-eenheid]').forEach(b => { const aan = b.dataset.eenheid === EENHEID; b.classList.toggle('stil', !aan); b.setAttribute('aria-pressed', aan); });
  $('sEenheidTekst').textContent = EENHEID === 'kmh' ? 'km/h' : 'kn';
  document.querySelectorAll('[data-snel]').forEach(b => b.textContent = `${+b.dataset.snel < 0 ? '−' : '+'}1 ${EENHEID === 'kmh' ? 'km/h' : 'kn'}`);
}
function zetEenheid(e) {
  if (e === EENHEID) return;
  const v = parseFloat(String($('sSnelheid').value).replace(',', '.'));
  if (isFinite(v)) $('sSnelheid').value = +(e === 'kmh' ? v * KMH_PER_KN : v / KMH_PER_KN).toFixed(1);
  EENHEID = e; opslag.zet('eenheid', e); toonEenheid(); toonKop();
  if (S.gekozen) rekenGekozen(); else if (S.route) { toonReisplan(); }
  if (K.kaart && A.t != null) tekenKaartTijd();
}
// Mijn plekken (tabblad Schip): hernoemen en verwijderen
function toonEigen() {
  const nl = TAAL === 'nl';
  $('eigenPaneel').hidden = !EIGEN.lijst.length;
  $('eigenLijst').innerHTML = EIGEN.lijst.map(p => `<li class="rij"><input type="text" maxlength="60" value="${esc(p.naam)}" data-eigen="${p.id}" aria-label="${nl ? 'naam' : 'name'}"><button type="button" class="knop stil klein" data-eigenweg="${p.id}">${nl ? 'Verwijderen' : 'Delete'}</button></li>`).join('');
  $('eigenLijst').querySelectorAll('[data-eigen]').forEach(i => i.onchange = () => {
    const p = EIGEN.lijst.find(x => x.id === i.dataset.eigen), naam = i.value.trim().slice(0, 60); if (!p || !naam) return;
    p.naam = naam; bewaarEigen(); vulPlaatsKeuzes();
  });
  $('eigenLijst').querySelectorAll('[data-eigenweg]').forEach(b => b.onclick = () => {
    const p = EIGEN.lijst.find(x => x.id === b.dataset.eigenweg); if (!p || !confirm((nl ? 'Verwijderen: ' : 'Delete: ') + p.naam + '?')) return;
    // staat de plek nog gekozen, dan blijft hij als punt op de kaart
    for (const id of ['van', 'naar', 'sThuis']) if ($(id).value === p.id) { const k = kaartPunt(kaartId(p.ll)); k.naam = p.naam; vulPlaatsKeuzes(); $(id).value = k.id; }
    EIGEN.lijst = EIGEN.lijst.filter(x => x !== p); bewaarEigen(); vulPlaatsKeuzes(); toonEigen();
  });
}
function leesSchipForm() {
  const g = id => parseFloat(String($(id).value).replace(',', '.')), cmVeld = id => { const v = g(id); return isFinite(v) && v > 0 ? Math.min(Math.round(v), 300) : null; };
  const s = { id: SCHEPEN.actief, naam: $('sNaam').value.trim() || (TAAL === 'nl' ? 'Mijn schip' : 'My vessel'), hoogte: g('sHoogte'), gestreken: isFinite(g('sGestreken')) ? g('sGestreken') : null,
    diepgang: g('sDiepgang'), snelheid: g('sSnelheid') / (EENHEID === 'kmh' ? KMH_PER_KN : 1),
    lengte: isFinite(g('sLengte')) ? g('sLengte') : null, breedte: isFinite(g('sBreedte')) ? g('sBreedte') : null, thuis: $('sThuis').value, schrikStil: cmVeld('sSchrikStil'), schrikGetij: cmVeld('sSchrikGetij') };
  const fout = [!(s.hoogte > 0.3 && s.hoogte < 40) && tt('hoogte'), !(s.diepgang > 0.1 && s.diepgang < 6) && tt('diepgang'), !(s.snelheid >= 1 && s.snelheid <= 20) && tt('snelheid'),
    s.lengte != null && !(s.lengte >= 2 && s.lengte <= 200) && tt('lengte'), s.breedte != null && !(s.breedte >= 1 && s.breedte <= 30) && tt('breedte')].filter(Boolean);
  return fout.length ? { fout: (TAAL === 'nl' ? 'Controleer: ' : 'Check: ') + fout.join(', ') } : s;
}
function bewaarSchip() {
  const s = leesSchipForm();
  if (s.fout) { melding($('schipMelding'), esc(s.fout), 'fout'); return false; }
  SCHEPEN.lijst = SCHEPEN.lijst.map(x => x.id === s.id ? { ...x, ...s } : x);
  const ok = bewaarSchepen(); S.vensters = null;
  melding($('schipMelding'), ok ? (TAAL === 'nl' ? 'Bewaard in deze browser.' : 'Saved in this browser.') : (TAAL === 'nl' ? 'Bewaren lukt niet (privé-venster?).' : 'Could not save.'), ok ? 'ok' : 'let');
  toonSchip(); return true;
}
// deellink: de scheepsgegevens staan in het #-deel van de link (wordt niet naar de server gestuurd)
const b64url = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const uitB64url = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
function schipLink() {
  const s = actiefSchip(), u = new URL(location.href);
  u.hash = 'schip=' + b64url(JSON.stringify({ n: s.naam, h: s.hoogte, g: s.gestreken, d: s.diepgang, v: s.snelheid, e: s.eenheid, l: s.lengte, b: s.breedte, t: s.thuis, ss: s.schrikStil, sg: s.schrikGetij }));
  return u.toString();
}
function schipUitLink(h) {
  try {
    const o = JSON.parse(uitB64url(h)), s = { id: 's' + Date.now(), naam: String(o.n).slice(0, 40), hoogte: +o.h, gestreken: o.g == null ? null : +o.g, diepgang: +o.d, snelheid: +o.v, eenheid: o.e === 'kmh' ? 'kmh' : 'kn',
      lengte: o.l == null ? null : +o.l, breedte: o.b == null ? null : +o.b, thuis: o.t || 'p:leuvehaven', metGestreken: false,
      schrikStil: o.ss > 0 ? +o.ss : null, schrikGetij: o.sg > 0 ? +o.sg : null };
    if (!(s.hoogte > 0 && s.diepgang > 0 && s.snelheid > 0)) return;
    if (!confirm((TAAL === 'nl' ? 'Schip uit de link toevoegen: ' : 'Add vessel from link: ') + `${s.naam} (${komma(s.hoogte, 2)} m)?`)) return;
    // een schip met dezelfde naam (bijvoorbeeld uit de lijst) wordt bijgewerkt; anders komt het erbij
    const oud = SCHEPEN.lijst.find(x => zelfdeNaam(x.naam, s.naam));
    if (oud) { Object.assign(oud, { ...s, id: oud.id, thuis: s.thuis }); SCHEPEN.actief = oud.id; } else { SCHEPEN.lijst.push(s); SCHEPEN.actief = s.id; }
    bewaarSchepen(); toonSchip();
  } catch { /* ongeldige link */ }
}

// ---- stremmingen ----
function vulStremKeuze() {
  const kw = NET.kunstwerken.filter(k => k.naam).sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
  $('stremKw').innerHTML = kw.map(k => `<option value="${k.id}">${esc(k.naam)}${k.plaats ? ' (' + esc(k.plaats) + ')' : ''}</option>`).join('');
}
function toonStremmingen() {
  $('stremLijst').innerHTML = STREMMINGEN.map((s, i) => `<li>${esc(NET.kunstwerken.find(k => k.id === s.kunstwerk)?.naam || s.kunstwerk)}: ${dk(s.van)} – ${dk(s.tot)} <button type="button" class="knop stil klein" data-weg="${i}">${esc(tt('verwijder'))}</button></li>`).join('');
  $('stremLijst').querySelectorAll('[data-weg]').forEach(b => b.onclick = () => { STREMMINGEN.splice(+b.dataset.weg, 1); zetStremmingen(); toonStremmingen(); S.vensters = null; });
}
function voegStremmingToe() {
  const van = uitInvoer($('stremVan').value) ?? Date.now(), tot = uitInvoer($('stremTot').value);
  if (!tot || tot <= van) { alert(TAAL === 'nl' ? 'Vul een eindtijd na de begintijd in.' : 'Enter an end time after the start.'); return; }
  STREMMINGEN.push({ kunstwerk: $('stremKw').value, van, tot, tekst: TAAL === 'nl' ? 'handmatig ingevoerd' : 'entered manually' });
  zetStremmingen(); toonStremmingen(); S.vensters = null;
}
