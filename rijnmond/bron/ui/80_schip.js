// Schip invoeren en bewaren (alleen in deze browser), deellink en stremmingen.
const volgnr = s => { const i = (G.bekendeSchepen || []).findIndex(b => zelfdeNaam(b.naam, s.naam)); return i < 0 ? 1e9 : i; };
function toonSchip() {
  const optie = s => `<option value="${s.id}">${esc(s.naam)}${schipCompleet(s) ? '' : (TAAL === 'nl' ? ' (gegevens invullen)' : ' (enter details)')}</option>`;
  // korte lijst (besluit Arjen 09-12-2026): bovenaan Mijn schepen (zelf toegevoegd, of uit de lijst gekozen of ingevuld);
  // de rest van de lijst achter "Ander schip kiezen…"; schepen uit de lijst die je uit je lijst haalde achter "Verborgen …"
  const s = actiefSchip(), nl = TAAL === 'nl';
  if (s.bekend && (!s.gebruikt || s.verborgen)) { s.gebruikt = true; s.verborgen = false; bewaarSchepen(); }
  const { mijn, ander, verborgen } = schepenIndeling(SCHEPEN.lijst, SCHEPEN.actief);
  // volgorde: eigen invoer zoals toegevoegd, dan de schepen uit de lijst in de volgorde van gegevens/schepen.json
  const orde = l => [...l].sort((a, b) => (a.bekend ? volgnr(a) : -1) - (b.bekend ? volgnr(b) : -1));
  $('schipKeuze').innerHTML = `<optgroup label="${nl ? 'Mijn schepen' : 'My vessels'}">${orde(mijn).map(optie).join('')}</optgroup>` +
    (S.alleSchepen && ander.length ? `<optgroup label="${nl ? 'Andere schepen' : 'Other vessels'}">${orde(ander).map(optie).join('')}</optgroup>` : '') +
    (!S.alleSchepen && ander.length ? `<option value="__ander">${nl ? 'Ander schip kiezen…' : 'Choose another vessel…'} (${ander.length})</option>` : '') +
    (verborgen.length ? `<option value="__verborgen">${nl ? 'Verborgen schepen terugzetten' : 'Show hidden vessels again'} (${verborgen.length})</option>` : '');
  $('schipKeuze').value = SCHEPEN.actief;
  $('sNaam').value = s.naam; $('sHoogte').value = s.hoogte ?? ''; $('sGestreken').value = s.gestreken ?? ''; $('sDiepgang').value = s.diepgang ?? '';
  $('sLengte').value = s.lengte ?? ''; $('sBreedte').value = s.breedte ?? '';
  toonEenheid(); $('sSnelheid').value = s.snelheid == null ? '' : +(s.snelheid * (EENHEID === 'kmh' ? KMH_PER_KN : 1)).toFixed(1);
  $('sSchrikStil').value = s.schrikStil ?? ''; $('sSchrikGetij').value = s.schrikGetij ?? '';
  // eigen invoer: verwijderen; een schip uit de lijst: uit mijn lijst halen (verbergen, terug te zetten); nooit het enige
  $('schipWeg').hidden = !!s.bekend || SCHEPEN.lijst.length < 2;
  $('schipVerberg').hidden = !s.bekend || mijn.length < 2;
  toonMeenemen();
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
// keuze in de schepenlijst: een schip, of "Ander schip kiezen…" / "Verborgen schepen terugzetten" (lijst uitklappen)
function kiesSchipUitLijst() {
  const v = $('schipKeuze').value;
  if (v === '__ander' || v === '__verborgen') {
    if (v === '__verborgen') { for (const x of SCHEPEN.lijst) x.verborgen = false; bewaarSchepen(); }
    S.alleSchepen = true; toonSchip();
    try { $('schipKeuze').showPicker?.(); } catch { $('schipKeuze').focus(); }
    return;
  }
  SCHEPEN.actief = v; S.alleSchepen = false; bewaarSchepen(); toonSchip(); S.vensters = null;
}
// het gekozen schip uit de lijst uit mijn lijst halen; een ander schip uit Mijn schepen wordt gekozen
function verbergSchip() {
  const s = actiefSchip(), nl = TAAL === 'nl'; if (!s?.bekend) return;
  const ander = schepenIndeling(SCHEPEN.lijst, SCHEPEN.actief).mijn.find(x => x.id !== s.id); if (!ander) return;
  s.gebruikt = false; s.verborgen = true; SCHEPEN.actief = ander.id; S.alleSchepen = false; bewaarSchepen(); S.vensters = null; toonSchip();
  melding($('schipMelding'), esc(nl ? `${s.naam} staat niet meer in je lijst. Terugzetten kan onderaan de schepenlijst.` : `${s.naam} is no longer in your list. You can bring it back at the bottom of the vessel list.`), 'ok');
}
function verwijderSchip() {
  if (SCHEPEN.lijst.length < 2) return;
  if (!confirm((TAAL === 'nl' ? 'Verwijderen: ' : 'Delete: ') + actiefSchip().naam + '?')) return;
  SCHEPEN.lijst = SCHEPEN.lijst.filter(s => s.id !== SCHEPEN.actief);
  SCHEPEN.actief = (schepenIndeling(SCHEPEN.lijst, null).mijn[0] || SCHEPEN.lijst[0]).id; bewaarSchepen(); toonSchip();
}

// ---- meenemen naar een ander apparaat (09-12-2026): Mijn schepen met gegevens, en desgewenst Mijn plekken en Mijn reizen,
// in één link (#mee=…); wie hem opent, krijgt ze erbij (zelfde naam = bijwerken). Niets via een server. ----
function meeneemSchepen() { return schepenIndeling(SCHEPEN.lijst, SCHEPEN.actief).mijn.filter(schipCompleet); }
function toonMeenemen() {
  const nl = TAAL === 'nl', n = meeneemSchepen().length, p = $('meePlekken').checked ? EIGEN.lijst.length : 0, r = $('meeReizen').checked ? REIZEN.length : 0;
  $('meeInhoud').textContent = nl ? `${n} ${n === 1 ? 'schip' : 'schepen'}${p ? `, ${p} ${p === 1 ? 'plek' : 'plekken'}` : ''}${r ? `, ${r} ${r === 1 ? 'reis' : 'reizen'}` : ''}`
    : `${n} ${n === 1 ? 'vessel' : 'vessels'}${p ? `, ${p} place(s)` : ''}${r ? `, ${r} trip(s)` : ''}`;
  $('meeDeel').disabled = !n;
}
function meeneemLink() {
  const u = new URL(location.href);
  u.hash = 'mee=' + maakMeeneemPakket({ schepen: meeneemSchepen(), plekken: $('meePlekken').checked ? EIGEN.lijst : [], reizen: $('meeReizen').checked ? REIZEN : [] });
  return u.toString();
}
// een meeneemlink openen: eerst vragen, dan samenvoegen; geeft een korte tekst voor de melding (of null)
function neemMeeUitLink(tekst) {
  const nl = TAAL === 'nl', pak = leesMeeneemPakket(tekst);
  if (!pak) { alert(nl ? 'Deze meeneemlink is niet compleet of niet geldig.' : 'This link is incomplete or invalid.'); return null; }
  const wat = [pak.schepen.length && `${pak.schepen.length} ${nl ? (pak.schepen.length === 1 ? 'schip' : 'schepen') : 'vessel(s)'} (${pak.schepen.map(s => s.naam).join(', ')})`,
    pak.plekken.length && `${pak.plekken.length} ${nl ? (pak.plekken.length === 1 ? 'plek' : 'plekken') : 'place(s)'}`,
    pak.reizen.length && `${pak.reizen.length} ${nl ? (pak.reizen.length === 1 ? 'reis' : 'reizen') : 'trip(s)'}`].filter(Boolean).join(', ');
  if (!confirm(nl ? `Overnemen op dit apparaat: ${wat}?\n\nEen schip met dezelfde naam wordt bijgewerkt; de rest komt erbij.` : `Add to this device: ${wat}?\n\nA vessel with the same name is updated; the rest is added.`)) return null;
  const r = voegMeeneemPakketToe({ schepen: SCHEPEN.lijst, plekken: EIGEN.lijst, reizen: REIZEN }, pak, () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
  SCHEPEN.lijst = r.schepen; EIGEN.lijst = r.plekken; REIZEN = r.reizen;
  if (pak.schepen[0]) SCHEPEN.actief = r.schipId[pak.schepen[0].id] ?? SCHEPEN.actief;
  bewaarSchepen(); bewaarEigen(); bewaarReizen();
  return (nl ? 'Overgenomen: ' : 'Added: ') + wat + '.';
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
