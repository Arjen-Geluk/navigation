// Startscherm: van, naar, vertrek om of aankomen vóór; uitkomst met andere routes en waarschuwingen.
function vulPlaatsKeuzes() {
  const opties = (sel, metHier) => {
    const huidig = sel.value;
    const groep = (label, lijst) => `<optgroup label="${esc(label)}">${lijst.map(p => `<option value="${p.id}">${esc(p.naam)}</option>`).join('')}</optgroup>`;
    sel.innerHTML = (metHier && S.hier ? `<option value="hier">${esc(S.hier.naam)}</option>` : '') +
      groep(TAAL === 'nl' ? 'Plaatsen' : 'Places', PLAATSEN.filter(p => p.groep === 'plaats')) +
      groep(TAAL === 'nl' ? 'Jachthavens (VIN)' : 'Marinas (VIN)', PLAATSEN.filter(p => p.groep === 'haven'));
    if (huidig && [...sel.options].some(o => o.value === huidig)) sel.value = huidig;
  };
  opties($('van'), true); opties($('naar'), true); opties($('sThuis'), false);
}

function reisInvoer() {
  const van = plekVan($('van').value), naar = plekVan($('naar').value);
  return { van, naar, vanId: $('van').value, naarId: $('naar').value, modus: $('modus').value, t: uitInvoer($('tijdstip').value) ?? Date.now() };
}
function melding(el, tekst, soort = '') { el.hidden = !tekst; el.className = 'melding ' + soort; el.innerHTML = tekst || ''; }

async function bereken({ stil = false } = {}) {
  if (!S.omg) { melding($('reisMelding'), tt('rekenen'), 'let'); return; }
  const r = reisInvoer();
  if (!r.van || !r.naar) { melding($('reisMelding'), 'Kies van en naar.', 'fout'); return; }
  if (r.vanId === r.naarId) { melding($('reisMelding'), TAAL === 'nl' ? 'Van en naar zijn gelijk.' : 'From and to are the same.', 'fout'); return; }
  melding($('reisMelding'), tt('rekenen'), ''); await pauze();
  const schip = rekenSchip();
  let hoofd, alternatieven = [], laatste = null;
  if (r.modus === 'aankomst') {
    laatste = laatsteVertrek(NET, S.omg, schip, r.van, r.naar, r.t, { vroegst: Date.now() - UUR });
    if (laatste.fout) { hoofd = { fout: laatste.fout, redenen: [] }; }
    else ({ hoofd, alternatieven } = routeMetAlternatieven(NET, S.omg, schip, r.van, r.naar, laatste.vertrek));
  } else ({ hoofd, alternatieven } = routeMetAlternatieven(NET, S.omg, schip, r.van, r.naar, r.t));
  S.route = hoofd.fout ? null : hoofd; S.alternatieven = alternatieven; S.laatste = laatste;
  melding($('reisMelding'), '');
  toonUitkomst(hoofd, laatste);
  if (S.route) { toonReisplan(); kaartRoute(); haalWind(S.route); }
  bewaarReis(r);
  if (!stil && S.route) S.reeks = null;   // vertrekgrafiek opnieuw bij openen
}

function toonUitkomst(h, laatste) {
  const u = $('uitkomst');
  if (h.fout) {
    u.innerHTML = `<div class="melding fout"><b>${esc(tt('geenRoute'))}</b>: ${esc(h.fout)}${h.redenen?.length ? '<ul>' + h.redenen.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : ''}</div>`;
    $('waarschuwingPaneel').hidden = true; return;
  }
  const stroomKn = h.afstand ? h.trajecten.reduce((s, x) => s + x.stroomSom, 0) / h.afstand / KN : 0;
  const pijl = stroomKn >= 0.05 ? `<span class="stroompijl mee">${komma(stroomKn, 1)} kn ${tt('mee')}</span>` : stroomKn <= -0.05 ? `<span class="stroompijl tegen">${komma(-stroomKn, 1)} kn ${tt('tegen')}</span>` : '0 kn';
  u.innerHTML = `<div class="uitkomst">
      <div><span>${esc(laatste ? tt('laatsteVertrek') : tt('vertrek'))}</span><b>${dk(h.vertrek)}</b></div>
      <div><span>${esc(tt('aankomst'))}</span><b>${dk(h.aankomst)}</b>${laatste ? `<span>${tt('uiterlijk')} ${dk(laatste.uiterlijk)}</span>` : ''}</div>
      <div><span>${esc(tt('reistijd'))}</span><b>${duurTekst(h.reistijd)}</b>${h.wacht > 0 ? `<span>${TAAL === 'nl' ? 'waarvan wachten' : 'incl. waiting'} ${duurTekst(h.wacht)}</span>` : ''}</div>
      <div><span>${esc(tt('afstand'))}</span><b>${komma(h.afstand / 1000, 1)} km</b><span>${komma(h.afstand / 1852, 1)} NM</span></div>
      <div><span>${esc(tt('gemStroom'))}</span><b>${pijl}</b></div>
    </div>
    <p class="sub">${esc(tt('via'))} ${esc(h.via.join(' → '))}</p>
    ${S.alternatieven.length ? `<h3>${esc(tt('alternatieven'))}</h3><ul class="alternatieven">${S.alternatieven.map((a, i) =>
      `<li>${esc(tt('via'))} ${esc(a.via.join(' → '))}: ${tt('aankomst').toLowerCase()} ${dk(a.aankomst)}, ${duurTekst(a.reistijd)} <button type="button" class="knop stil klein" data-alt="${i}">${esc(tt('kies'))}</button></li>`).join('')}</ul>` : ''}`;
  u.querySelectorAll('[data-alt]').forEach(b => b.onclick = () => {
    const i = +b.dataset.alt, a = S.alternatieven[i]; S.alternatieven[i] = S.route; S.route = a;
    toonUitkomst(a, S.laatste); toonReisplan(); kaartRoute(); haalWind(a);
  });
  toonWaarschuwingen(h);
}
function toonWaarschuwingen(h, extra = []) {
  const w = [...h.waarschuwingen, ...extra];
  if (S.omg?.uitCache) w.unshift(TAAL === 'nl' ? `Geen internet: gerekend met gegevens van ${dk(Date.parse(S.omg.opgehaald))}.` : `Offline: using data from ${dk(Date.parse(S.omg.opgehaald))}.`);
  if (h.aankomst > (S.omg.rmm.tot || 0) && !S.prive) w.push(TAAL === 'nl' ? 'De reis loopt (deels) voorbij het einde van de stroomverwachting: daar is gerekend zonder stroom.' : 'Part of the trip is beyond the current forecast: no current used there.');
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
    const tekst = `${TAAL === 'nl' ? 'Wind' : 'Wind'} ${S.wind.water}: ${Math.round(max.v)} kn (${bft < 0 ? 12 : bft} Bft), ${TAAL === 'nl' ? 'vlagen' : 'gusts'} ${Math.round(max.g)} kn, ${Math.round(max.r)}° (Open-Meteo, ${TAAL === 'nl' ? 'verwachting' : 'forecast'}).`;
    toonWaarschuwingen(r, [max.v >= 17 ? (TAAL === 'nl' ? 'Let op: ' : 'Caution: ') + tekst : tekst]);
  } catch { /* zonder internet: geen wind */ }
}

// ---- reis bewaren en delen (in de link, alleen plaatsen en tijd) ----
function bewaarReis(r) { opslag.zet('reis', { van: r.vanId, naar: r.naarId, modus: r.modus }); }
function deelReisLink() {
  const r = reisInvoer(), u = new URL(location.href);
  u.hash = new URLSearchParams({ van: r.vanId, naar: r.naarId, modus: r.modus, t: naarInvoer(r.t) }).toString();
  return u.toString();
}
async function deel(url, titel) {
  if (navigator.share) { try { await navigator.share({ title: titel, url }); return; } catch { /* geannuleerd */ } }
  try { await navigator.clipboard.writeText(url); alert(TAAL === 'nl' ? 'Link gekopieerd.' : 'Link copied.'); } catch { prompt('Link', url); }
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
