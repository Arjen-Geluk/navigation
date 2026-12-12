// Reisplan: brugkaartjes (status in woorden, ruimte in cm, marge 0) en de tijdlijn; agenda-herinnering (.ics).
// Brugregel (1.1): een brug staat er alleen bij als er een opening nodig is of als de speling bij het hoogste water in het
// tijdvak kleiner is dan 50 cm; dan staat die speling bij dat hoogwater erbij. Sluizen staan er altijd bij.
const SOORT_NL = { gemeten: 'gemeten', verwachting: 'verwachting', astronomisch: 'astronomisch', peil: 'kanaalpeil', aanname: 'aanname' };
const SOORT_EN = { gemeten: 'measured', verwachting: 'forecast', astronomisch: 'astronomical', peil: 'canal level', aanname: 'assumption' };
const soortTekst = s => (TAAL === 'nl' ? SOORT_NL : SOORT_EN)[s] || s;

function kaartStatus(g) {
  if (g.status === 'onbekend') return ['rood', tt('onbekend')];
  if (g.status === 'past') return ['groen', g.soort === 'diepte' ? (TAAL === 'nl' ? 'genoeg water' : 'enough water') : tt('past')];
  if (g.status === 'bediend' || g.status === 'sluis') return ['groen', g.soort === 'brug' ? (TAAL === 'nl' ? 'gaat open met de sluis' : 'opens with the lock') : tt('bediend')];
  if (g.status === 'getij') return ['oranje', tt('getij')];
  if (g.status === 'opening') return ['oranje', tt('opening')];
  if (g.status === 'wachten') return ['oranje', tt('wachten')];
  return ['grijs', g.status];
}
function contact(g) {
  const d = [];
  if (g.vhf?.length) d.push(`VHF ${g.vhf.join('/')}`);
  if (g.tel) d.push(`<a href="tel:${esc(g.tel.replace(/[^\d+]/g, ''))}">${esc(g.tel)}</a>`);
  return d.join(' · ');
}
function brugkaart(g) {
  const [kl, woord] = kaartStatus(g), r = [];
  // de naam linkt naar de pagina van de brug of sluis op vaarweginformatie.nl (bedientijden, marifoon, berichten)
  const kw = (g.soort === 'brug' || g.soort === 'sluis') && NET.kunstwerken.find(k => k.id === g.id);
  // kop op één regel (verzoek Arjen 09-12-2026: details zoals het was, de opbouw netter): naam links, status rechts;
  // daaronder soort en tijd, dan de waarden als nette paren (label links, waarde rechts uitgelijnd)
  r.push(`<div class="brugkop"><div class="kop">${kw?.vin ? `<a href="${vinPagina(kw)}" target="_blank" rel="noopener">${esc(g.naam)} ↗</a>` : esc(g.naam)}</div><div class="status"><span class="st ${kl}"></span>${esc(woord)}</div></div><div class="sub">${g.soort === 'brug' ? (TAAL === 'nl' ? 'brug' : 'bridge') : g.soort === 'sluis' ? (TAAL === 'nl' ? 'sluis' : 'lock') : (TAAL === 'nl' ? 'diepte' : 'depth')} · ${dk(g.tAan)}</div>`);
  const paar = (l, w) => `<span class="l">${l}</span><span class="w">${w}</span>`;
  if (g.soort === 'brug') {
    // opbouw van Arjen (08-12-2026): bij passage, doorvaarthoogte, schip – brug, passagevenster, eerstvolgend hoogwater
    const nl = TAAL === 'nl', hs = rekenSchip().hoogte, dvh = nl ? 'doorvaarthoogte' : 'clearance', laag = ` <span class="sub">(${nl ? 'te laag' : 'too low'})</span>`;
    if (g.status === 'past') r.push(`<div class="paren">${paar(nl ? 'bij passage' : 'at passage', `<b>${klokH(g.tAan)}</b>`)}${paar(dvh, `<b>${cm(g.vrij)} cm</b>`)}${paar(tt('schipBrug'), `<b>${cm(g.ruimte)} cm</b>`)}</div>`);
    if (g.status === 'getij') r.push(`<div class="paren">${paar(nl ? 'bij aankomst' : 'on arrival', `<b>${klokH(g.tAan)}</b>`)}${paar(dvh, `<b>${cm(g.vrijNu)} cm</b>${laag}`)}${paar(nl ? 'bij passage' : 'at passage', `<b>${klokH(g.tAf)}</b>`)}${paar(tt('schipBrug'), `<b>${cm(g.ruimte)} cm</b>`)}</div>`);
    if (g.status === 'opening') r.push(`<div class="paren">${paar(nl ? 'bij aankomst' : 'on arrival', `<b>${klokH(g.tAan)}</b>`)}${paar(dvh, `<b>${cm(g.vrijNu)} cm</b>${laag}`)}</div>`);
    if (g.status === 'opening') r.push(`<div>${TAAL === 'nl' ? 'opening om' : 'opening at'} <b>${klok(g.tOpen)}</b>${g.voormelding?.vast ? (TAAL === 'nl' ? ' (vaste opening)' : ' (scheduled opening)') : ''}${g.voormelding?.mee ? ` (${TAAL === 'nl' ? 'samen met' : 'together with'} ${esc(g.voormelding.mee)})` : ''}${g.voormelding?.min ? `, <b>${tt('aanvragen')} ${aanvraagKlok(g)}</b> (${esc(g.voormelding.tekst || g.voormelding.min + ' min')})` : ''}${g.voormelding?.afroep ? `, <b>${TAAL === 'nl' ? 'alleen op afroep' : 'on request only'}</b> (${esc(g.voormelding.tekst)})` : ''}${g.btOnbekend ? `; ${TAAL === 'nl' ? 'bedientijden onbekend, zelf controleren' : 'operating times unknown, check yourself'}` : ''}</div>`);
    if (g.status === 'onbekend') r.push(`<div>${esc(g.reden || '')}${g.hRef != null ? ` · ${tt('dvhBij')} ${esc(g.ref || 'NAP')} ${komma(g.hRef, 2)} m` : ''}</div>`);
    if (g.status === 'sluis') r.push(`<div>${TAAL === 'nl' ? 'brug over het sluishoofd' : 'bridge over the lock head'}</div>`);
    // passagevenster op wo 9-12 tussen: / 02h17 en 06h40 (over middernacht: op wo 9-12/do 10-12) (opbouw van Arjen, 08-12-2026)
    const dag = t => dagH(t).replace(/\s\d{2}h\d{2}$/, '');
    if (g.regel?.venster) { const v = g.regel.venster, dv = dag(v.van), dt = dag(v.tot); r.push(`<div class="melding let brugvenster">${nl ? 'passagevenster op' : 'passage window on'} <b>${dv}${dt !== dv ? '/' + dt : ''}</b> ${nl ? 'tussen' : 'between'}:<br><b>${klokH(v.van)}</b> ${nl ? 'en' : 'and'} <b>${klokH(v.tot)}</b></div>`); }
    // te laag bij het komende hoogwater: wanneer de brug daarna weer past (de regels over het hoogwater zelf zijn vervallen)
    if (g.regel?.volgende) { const v = g.regel.volgende; r.push(`<div class="melding let brugvenster">${nl ? 'eerstvolgende passage om' : 'next passage at'} <b>${dag(v) === dag(g.tAf ?? g.tAan) ? klokH(v) : dagH(v)}</b></div>`); }
    const w = g.water;
    r.push(`<div class="sub">${hs ? `${tt('hoogteSchip')} ${komma(hs, 2)} m` : ''}${g.hRef != null ? `${hs ? ' · ' : ''}${tt('dvhBij')} ${esc(g.ref || 'NAP')} ${komma(g.hRef, 2)} m` : ''}${w ? ` · ${tt('water')} ${komma(w.h, 2)} m ${w.soort === 'peil' ? 'KP' : 'NAP'} (${soortTekst(w.soort)})` : ''}</div>`);
  }
  if (g.soort === 'sluis') {
    if (g.kolk) r.push(`<div class="sub">${TAAL === 'nl' ? 'kolk' : 'chamber'} ${g.kolk.l != null ? komma(g.kolk.l, 1) : '?'} × ${g.kolk.b != null ? komma(g.kolk.b, 2) : '?'} m${g.kolkOnbekend ? (TAAL === 'nl' ? ' (maat onbekend, zelf controleren)' : ' (size unknown)') : ''}</div>`);
    if (g.status === 'wachten') r.push(`<div>${TAAL === 'nl' ? 'bediening vanaf' : 'operated from'} <b>${dk(g.tBediening)}</b> (${duurTekst(g.wacht)} ${TAAL === 'nl' ? 'wachten' : 'waiting'})</div>`);
    if (g.eindeBediening) r.push(`<div class="sub">${TAAL === 'nl' ? 'bediend tot' : 'operated until'} ${dk(g.eindeBediening)}</div>`);
    if (g.status === 'onbekend') r.push(`<div>${esc(g.reden || '')}</div>`);
  }
  if (g.soort === 'diepte' && g.status === 'past') r.push(`<div>${TAAL === 'nl' ? 'diepte' : 'depth'} ${komma(g.diepte, 2)} m, ${tt('ruimte')} <b>${cm(g.ruimte)} cm</b> (${soortTekst(g.water?.soort)})</div>`);
  if (g.stremming) r.push(`<div class="melding let">${TAAL === 'nl' ? 'stremming tot' : 'closed until'} ${dk(g.stremming.tot)} ${esc(g.stremming.tekst || '')}</div>`);
  const c = contact(g); if (c) r.push(`<div class="sub">${c}</div>`);
  return `<div class="brugkaart ${kl}">${r.join('')}</div>`;
}

// Waarmee is de stroom gerekend? (verzoek Arjen 08-12-2026) Actuele RWS-verwachting, of de stroomatlas voor de lange termijn.
function stroomBronTekst(soorten, afst) {
  const nl = TAAL === 'nl', d = k => soorten[k] || 0, deel = k => Object.keys(soorten).some(x => x.startsWith(k));
  if (d('verwachting') > afst / 2) return nl ? 'stroom: RWS-verwachting' : 'current: RWS forecast';
  if (d('atlas') > afst / 2) return (nl ? 'stroom: stroomatlas (lange termijn)' : 'current: current atlas (long term)')
    + (deel('grof:') ? (nl ? ', grove schatting' : ', rough') : '') + (deel('onder:') ? (nl ? ', ondergrens' : ', lower bound') : '');
  if (d('astronomisch') > afst / 2) return nl ? 'stroom: eigen gegevens (astronomisch)' : 'current: own data (astronomical)';
  if (d('geen') > afst / 2) return tt('geenStroom');
  return '';
}
// bovenaan het reisplan: met de actuele verwachting, met de atlas, of deels (vanaf het einde van de verwachting)
function stroomBronKop(h) {
  // tot: het einde op de vaarwegen van deze reis (12-12-2026); op de bovenrivieren is dat eerder dan in de Rijn-Maasmonding
  const nl = TAAL === 'nl', v = h.soorten?.verwachting || 0, a = h.soorten?.atlas || 0, na = h.soorten?.['na:verwachting'] || 0;
  const eind = h.verwachting?.tot, tot = a && v ? h.verwachting?.totAtlas : na && v ? null : eind;   // deels afgelopen: het einde staat in rest
  if (!v && !a && !na) return '';
  const km = `${komma(na / 1000, na < 10000 ? 1 : 0)} km`;
  const tekst = !v && !a ? (nl ? `Stroom: <b>zonder stroom gerekend</b>; de reis valt na de RWS-verwachting${tot ? ` (tot ${dk(tot)})` : ''} en andere stroomgegevens zijn er hier niet.` : `Current: <b>none used</b>; the trip is beyond the RWS forecast${tot ? ` (until ${dk(tot)})` : ''} and there are no other current data here.`)
    : !a ? (nl ? `Stroom: <b>actuele RWS-verwachting</b>${tot ? ` (loopt tot ${dk(tot)})` : ''}.` : `Current: <b>current RWS forecast</b>${tot ? ` (until ${dk(tot)})` : ''}.`)
    : !v ? (nl ? 'Stroom: <b>stroomatlas voor de lange termijn</b> (astronomisch getij, zonder rivierafvoer en wind); de reis valt na de RWS-verwachting.' : 'Current: <b>long-term current atlas</b> (astronomical tide, without river discharge and wind); the trip is beyond the RWS forecast.')
    : (nl ? `Stroom: <b>deels de RWS-verwachting, deels de stroomatlas</b>${tot ? ` (atlas vanaf ${dk(tot)})` : ''}.` : `Current: <b>partly the RWS forecast, partly the current atlas</b>${tot ? ` (atlas from ${dk(tot)})` : ''}.`);
  const rest = na && (v || a) ? (nl ? ` Over ${km} is de verwachting bij passage al afgelopen${eind ? ` (vanaf ${dk(eind)})` : ''}: daar zonder stroom gerekend.` : ` Over ${km.replace(',', '.')} the forecast has ended by the time you pass${eind ? ` (from ${dk(eind)})` : ''}: no current used there.`) : '';
  return `<div class="sub">${tekst}${rest}</div>`;
}

// Geen route bij het (verschoven) vertrek (melding Arjen 09-12-2026: het reisplan viel weg na +30 min): zeg waarom, en bij
// een te lage brug wanneer die weer te passeren is ("eerstvolgende passage om"), zodat de schipper met de schuif verder kan.
function geenRouteHtml(f) {
  const nl = TAAL === 'nl', schip = rekenSchip();
  const kop = `<b>${esc(nl ? 'Geen route bij vertrek' : 'No route departing')} ${esc(dagH(f.vertrek))}</b>`;
  let tekst;
  if (f.hoogte?.length) {
    const H = f.gerekendeHoogte ?? schip.hoogte + spelingMax(schip);
    const regels = f.hoogte.map(b => {
      const k = NET.kunstwerken.find(x => x.id === b.id), v = k && S.omg ? passageVenster(NET, S.omg, k, schip, f.vertrek) : null;
      const volgende = v && v.van > f.vertrek ? `, ${nl ? 'eerstvolgende passage om' : 'next passage at'} <b>${esc(dagH(v.van))}</b>` : '';
      return `<li>${esc(b.naam)}${volgende}</li>`;
    }).join('');
    tekst = `<div>${esc(nl ? `De kruiphoogte (${komma(H, 2)} m) past niet onder:` : `Air draft (${komma(H, 2)} m) does not clear:`)}</div><ul>${regels}</ul>`;
  } else tekst = `<div>${esc(f.fout)}</div>`;
  const tip = `<div class="sub">${esc(nl ? 'Kies met de schuif een ander vertrek, of ga terug naar het venster.' : 'Pick another departure with the slider, or go back to the window.')}</div>`;
  // gekozen "zonder brugopening" (verzoek Arjen 09-12-2026): zeg het, want met opening is er misschien wel een route
  const open = schip.zonderOpening ? `<div>${nl ? 'Gerekend <b>zonder brugbediening</b>: zet het vinkje <i>Brugbediening</i> op het tabblad Reis aan om bruggen te laten openen.' : 'Calculated <b>without bridge operation</b>: tick <i>Bridge operation</i> on the Trip tab to allow openings.'}</div>` : '';
  return `<div class="melding fout" style="grid-column:1/-1">${kop}${tekst}${open}${tip}</div>`;
}
// rivierkilometers van een stuk, kort (09-12-2026): "km 1001 → 994" als de rivier de naam van het stuk is, anders
// "Nieuwe Maas km 1000 → 1001"; over twee rivieren "Nieuwe Maas km 994 → Hollandsche IJssel km 0"
function kmTraject(naam, van, tot) {
  const deel = x => { const m = String(x).replace(/^.*_/, '').match(/^(.*?)\s*km\s*(.+)$/); return m ? [m[1], m[2]] : ['', x]; };
  const [ra, ka] = deel(van), [rb, kb] = deel(tot);
  if (ra !== rb) return `${van} → ${tot}`;
  return `${ra && ra !== naam ? ra + ' ' : ''}km ${ka} → ${kb}`;
}
function toonReisplan() {
  const h = S.route; if (!h) { $('brugkaartjes').innerHTML = S.gekozen && S.geenRoute ? geenRouteHtml(S.geenRoute) : ''; $('tijdlijn').innerHTML = ''; return; }
  const rel = S.relevant || { tonen: h.gebeurtenissen, verborgen: [] }, weg = rel.verborgen.filter(g => g.regel.reden !== 'sluis').length;
  $('brugkaartjes').innerHTML = (rel.tonen.length ? rel.tonen.map(brugkaart).join('') : `<p class="sub">${TAAL === 'nl' ? 'Geen bruggen met een opening of krappe speling, en geen sluizen op deze route.' : 'No bridges needing an opening or with tight clearance, and no locks on this route.'}</p>`) +
    (weg ? `<p class="sub" style="grid-column:1/-1">${esc(verborgenTekst(weg))}</p>` : '');
  const regels = [{ t: h.vertrek, eerst: true, html: `<b>${tt('vertrek')}</b> ${esc(plaatsBijId($('van').value)?.naam || '')}${stroomBronKop(h)}` }];
  for (const tr of h.trajecten) {
    const s = tr.stroomKn, pijl = s >= 0.05 ? `<span class="stroompijl mee">${snelheidTekst(s)} ${tt('mee')}</span>` : s <= -0.05 ? `<span class="stroompijl tegen">${snelheidTekst(-s)} ${tt('tegen')}</span>` : '';
    const km = tr.kmVan && tr.kmTot && tr.kmVan !== tr.kmTot ? ` · ${esc(kmTraject(tr.naam, tr.kmVan, tr.kmTot))}` : '';
    const sb = stroomBronTekst(tr.soorten, tr.afst), soort = sb ? ` · <span class="sub">${esc(sb)}</span>` : '';
    regels.push({ t: tr.t0, html: `${esc(tr.naam)} · ${komma(tr.afst / 1000, 1)} km${km} ${pijl}${soort}${tr.donker ? ` · <b>${tt('donker')}</b>` : ''}${tr.kanalen.length ? `<div class="sub">${esc(tr.kanalen.join(' · '))}</div>` : ''}` });
  }
  for (const g of rel.tonen) { const [kl, woord] = kaartStatus(g); regels.push({ t: g.tAan, kw: true, html: `<span class="st ${kl}"></span><b>${esc(g.naam)}</b>: ${esc(woord)}${g.ruimte != null ? `, ${g.soort === 'brug' ? tt('schipBrug') : tt('ruimte')} ${cm(g.ruimte)} cm` : ''}${g.wacht > 0 ? `, ${TAAL === 'nl' ? 'verder om' : 'continue at'} ${klok(g.tAf)}` : ''}` +
    `${g.status === 'opening' && g.voormelding?.min ? `, <b>${tt('aanvragen')} ${aanvraagKlok(g)}</b>` : ''}${g.status === 'opening' && g.voormelding?.afroep ? `, <b>${TAAL === 'nl' ? 'alleen op afroep' : 'on request only'}</b>` : ''}${g.regel?.venster ? `<div class="sub"><b>${esc(doorvaartTekst(g.regel.venster))}</b></div>` : ''}` }); }
  regels.sort((a, b) => a.t - b.t || (b.eerst ? 1 : 0) - (a.eerst ? 1 : 0) || (a.kw ? 1 : 0) - (b.kw ? 1 : 0));   // vertrek altijd bovenaan
  regels.push({ t: h.aankomst, html: `<b>${tt('aankomst')}</b> ${esc(plaatsBijId($('naar').value)?.naam || '')}` });
  $('tijdlijn').innerHTML = regels.map(r => `<li class="${r.kw ? 'kw' : ''}"><span class="tijd">${klok(r.t)}</span><span class="wat">${r.html}</span></li>`).join('');
}

// ---- agenda (.ics): vertrek, aanvraagmomenten van openingen, aankomst ----
function maakIcs() {
  const h = S.route; if (!h) return;
  const f = t => new Date(t).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const ev = (t, titel, tekst) => ['BEGIN:VEVENT', `UID:${t}-${Math.random().toString(36).slice(2)}@rijnmond`, `DTSTAMP:${f(Date.now())}`, `DTSTART:${f(t)}`, `DTEND:${f(t + 15 * MIN)}`,
    `SUMMARY:${titel.replace(/[,;]/g, ' ')}`, `DESCRIPTION:${(tekst || '').replace(/[,;]/g, ' ').replace(/\n/g, '\\n')}`, 'BEGIN:VALARM', 'TRIGGER:-PT15M', 'ACTION:DISPLAY', `DESCRIPTION:${titel.replace(/[,;]/g, ' ')}`, 'END:VALARM', 'END:VEVENT'];
  const regels = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rijnmond Passage//NL', ...ev(h.vertrek, `${tt('vertrek')} ${plaatsBijId($('van').value)?.naam || ''}`, [hwHvH(h.vertrek), h.via.join(' - ')].filter(Boolean).join('\n'))];
  for (const g of h.gebeurtenissen) if (g.status === 'opening' && !g.voormelding?.vast && !g.voormelding?.mee) regels.push(...ev(g.aanvragen ?? g.tOpen, `${TAAL === 'nl' ? 'Opening aanvragen' : 'Request opening'}: ${g.naam}`, `${contact(g).replace(/<[^>]+>/g, '')}`));
  regels.push(...ev(h.aankomst, `${tt('aankomst')} ${plaatsBijId($('naar').value)?.naam || ''}`, ''), 'END:VCALENDAR');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([regels.join('\r\n')], { type: 'text/calendar' })); a.download = 'reis.ics'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
