// Planningsstand weken vooruit (ONTWERP §6a): per dag het beste vertrek; astronomisch getij en bedientijden zijn vooruit bekend.
async function rekenPlanning() {
  if (!S.omg) return;
  const r = reisInvoer(); if (!r.van || !r.naar || r.vanId === r.naarId) { melding($('planMelding'), 'Kies eerst van en naar op het startscherm.', 'let'); return; }
  const dagen = +$('planDagen').value, start = datumUitInvoer($('planVan').value) ?? middernacht(Date.now());
  const vg = $('planVoortgang'); vg.hidden = false; vg.firstChild.style.width = '2%';
  // astronomisch getij vooruit bijhalen (alle stations met getij)
  const nodig = (start + (dagen + 1) * DAG - S.omg.nu) / DAG;
  const astroTot = Math.min(...Object.values(S.omg.stations).filter(s => s.astro).map(s => s.astro.t0 + s.astro.a.length * s.astro.dt));
  if (!(astroTot >= start + (dagen + 1) * DAG)) {
    try { await haalAstroVooruit(S.omg, STATIONS.filter(s => !s.stuwpand).map(s => s.code), Math.ceil(nodig) + 1); }
    catch { /* zonder internet: rekenen met wat er is */ }
  }
  const schip = rekenSchip(), uit = [];
  for (let i = 0; i < dagen; i++) {
    const l = lokaal(start + i * DAG + 12 * UUR), dag = lokaalNaarT(l.j, l.m, l.d, 0);
    uit.push(planDag(NET, S.omg, schip, r.van, r.naar, dag));
    vg.firstChild.style.width = (100 * (i + 1) / dagen) + '%'; await pauze();
  }
  vg.hidden = true;
  const zonder = uit.filter(d => d.zonderStroom).length;
  melding($('planMelding'), zonder ? (TAAL === 'nl' ? `Op ${zonder} dag(en) is geen stroming beschikbaar (na het einde van de RWS-verwachting${S.prive ? ' en buiten de eigen stroomgegevens' : '; laad eigen stroomgegevens onder Schip'}): daar is gerekend zonder stroom.` : `No current available on ${zonder} day(s): computed without current.`) : '', 'let');
  tekenKalender(uit);
}
function tekenKalender(uit) {
  const kop = (TAAL === 'nl' ? ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']).map(d => `<div class="kop">${d}</div>`).join('');
  const leeg = (lokaal(uit[0].dag + 12 * UUR).wd + 6) % 7;
  const woord = { groen: TAAL === 'nl' ? 'goed' : 'good', oranje: TAAL === 'nl' ? 'haalbaar' : 'possible', rood: TAAL === 'nl' ? 'niet haalbaar' : 'not possible' };
  const cel = (d, i) => {
    const l = lokaal(d.dag + 12 * UUR), r = d.route;
    const regels = [`<b>${DAGEN[TAAL][l.wd]} ${l.d}-${l.m}</b>`, `<span class="st ${d.status}"></span>${woord[d.status]}`];
    if (r) {
      regels.push(`${klok(d.venster[0])}${d.venster[1] > d.venster[0] ? '–' + klok(d.venster[1]) : ''}`, duurTekst(r.reistijd));
      const m = [d.opening && tt('opening'), d.donker && tt('donker'), d.zonderStroom && tt('geenStroom'), r.wacht > 30 * MIN && `${duurTekst(r.wacht)} ${TAAL === 'nl' ? 'wachten' : 'waiting'}`].filter(Boolean);
      if (m.length) regels.push(`<span class="sub">${esc(m.join(', '))}</span>`);
    }
    return `<button type="button" class="dag ${d.status}" data-i="${i}" title="${r ? esc(tt('kiesVertrek')) : ''}">${regels.map(x => `<span>${x}</span>`).join('')}</button>`;
  };
  $('kalender').innerHTML = `<div class="kalender">${kop}${'<div></div>'.repeat(leeg)}${uit.map(cel).join('')}</div>`;
  $('kalender').querySelectorAll('.dag').forEach(b => b.onclick = () => {
    const d = uit[+b.dataset.i]; if (!d.route) return;
    $('modus').value = 'vertrek'; $('tijdstip').value = naarInvoer(d.route.vertrek); toonTab('reis'); bereken();
  });
  const astro = S.omg.stations.HOEK?.astro;
  $('planInfo').textContent = (TAAL === 'nl' ? 'Getij: RWS astronomisch (S_4)' : 'Tide: RWS astronomical (S_4)') + (astro ? ` ${TAAL === 'nl' ? 'tot' : 'until'} ${dk(astro.t0 + (astro.a.length - 1) * astro.dt)}` : '') +
    ` · ${TAAL === 'nl' ? 'stroom-verwachting tot' : 'current forecast until'} ${isFinite(S.omg.rmm.tot) ? dk(S.omg.rmm.tot) : '–'}${S.prive?.tot ? ` · ${TAAL === 'nl' ? 'eigen stroomgegevens tot' : 'own current data until'} ${dk(S.prive.tot)}` : ''}. ${TAAL === 'nl' ? 'Afvoer, wind en opzet zijn vooruit niet bekend: gerekend met de huidige afvoer (aanname).' : 'Discharge, wind and surge are unknown ahead: computed with current discharge (assumption).'}`;
}
