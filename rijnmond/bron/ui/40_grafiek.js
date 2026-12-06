// Vertrekgrafiek (ONTWERP §8): over het tijdvak (dag ± 1 dag) per half uur de reistijd (balkhoogte) en de kleur
// groen / oranje / rood; de gunstige vertrekvensters zijn gemarkeerd. Gebruikt de reeks die het startscherm al heeft gerekend.
async function rekenGrafiek() {
  if (!S.vensters && S.omg && $('modus').value !== 'aankomst') await bereken();
  tekenGrafiek();
}

function tekenGrafiek() {
  const R = S.vensters;
  if (!R) { $('grafiek').innerHTML = `<p class="sub">${TAAL === 'nl' ? 'Kies op het startscherm een dag, van en naar.' : 'Choose a day, from and to on the start screen.'}</p>`; $('grafiekInfo').textContent = ''; return; }
  const W = Math.max(320, Math.min(1100, $('grafiek').clientWidth || 900)), H = W < 600 ? 240 : 300, L = 40, B = 34, T = 14, uit = R.reeks, n = uit.length;
  const maxR = Math.max(...uit.filter(x => x.reistijd).map(x => x.reistijd), UUR), schaalUur = Math.ceil(maxR / UUR);
  const bx = (W - L - 8) / n, y = ms => H - B - (ms / (schaalUur * UUR)) * (H - B - T);
  const xT = t => L + ((t - R.tijdvak.van) / (R.tijdvak.tot - R.tijdvak.van)) * (W - L - 8);
  let svg = `<svg class="grafiek" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tt('vertrekgrafiek'))}">`;
  // vensters als achtergrondband
  R.vensters.forEach((v, i) => {
    const x0 = xT(v.van), x1 = Math.max(xT(v.tot), x0 + 3);
    svg += `<rect class="vensterband${S.gekozen?.venster === i ? ' gekozen' : ''}" x="${x0}" y="${T - 10}" width="${x1 - x0}" height="${H - B - T + 10}"><title>${esc(`${TAAL === 'nl' ? 'venster' : 'window'} ${dk(v.van)}–${klok(v.tot)}`)}</title></rect>`;
  });
  for (let u = 0; u <= schaalUur; u += Math.max(1, Math.ceil(schaalUur / 6))) svg += `<line class="as" x1="${L}" x2="${W - 8}" y1="${y(u * UUR)}" y2="${y(u * UUR)}"/><text x="${L - 6}" y="${y(u * UUR) + 4}" text-anchor="end">${u} u</text>`;
  uit.forEach((x, i) => {
    const xx = L + i * bx, kleur = `var(--band-${x.band})`;
    const hoog = x.reistijd ? x.reistijd : schaalUur * UUR * 0.12;
    const titel = x.fout ? `${dk(x.vertrek)}: ${x.fout}` : `${tt('vertrek')} ${dk(x.vertrek)} → ${tt('aankomst').toLowerCase()} ${dk(x.aankomst)} (${duurTekst(x.reistijd)})${x.route.openingen ? ', ' + tt('opening') : ''}${x.route.wacht > 15 * MIN ? ', ' + duurTekst(x.route.wacht) + (TAAL === 'nl' ? ' wachten' : ' waiting') : ''}`;
    svg += `<rect class="vak" data-i="${i}" x="${xx + 0.5}" y="${y(hoog)}" width="${Math.max(1, bx - 1)}" height="${H - B - y(hoog)}" fill="${kleur}"${x.fout ? ' fill-opacity=".55"' : ''}><title>${esc(titel)}</title></rect>`;
    const l = lokaal(x.vertrek);
    if (l.min === 0 && l.u % (W < 600 ? 12 : 6) === 0) svg += `<line class="as" x1="${xx}" x2="${xx}" y1="${H - B}" y2="${H - B + 5}"/><text x="${xx}" y="${H - B + 17}" text-anchor="middle">${String(l.u).padStart(2, '0')}:00</text>${l.u === 0 ? `<text x="${xx + 4}" y="${H - B + 30}" text-anchor="start">${DAGEN[TAAL][l.wd]} ${l.d}-${l.m}</text>` : ''}`;
  });
  if (Date.now() > R.tijdvak.van && Date.now() < R.tijdvak.tot) svg += `<line class="nu" x1="${xT(Date.now())}" x2="${xT(Date.now())}" y1="${T}" y2="${H - B}"><title>${TAAL === 'nl' ? 'nu' : 'now'}</title></line>`;
  if (S.route) svg += `<line class="gekozen" x1="${xT(S.route.vertrek)}" x2="${xT(S.route.vertrek)}" y1="${T - 10}" y2="${H - B}"/>`;
  svg += '</svg>';
  $('grafiek').innerHTML = svg;
  $('grafiek').querySelectorAll('rect.vak').forEach(el => el.onclick = () => {
    const x = uit[+el.dataset.i]; if (x.fout) { $('grafiekInfo').textContent = `${dk(x.vertrek)}: ${x.fout}`; return; }
    kiesVertrek(x.vertrek);
  });
  const beste = R.vensters.find(v => v.beste);
  $('grafiekInfo').innerHTML = beste ? `${TAAL === 'nl' ? 'Snelste vertrek' : 'Fastest departure'}: <b>${dk(beste.vertrek)}</b> (${duurTekst(beste.reistijd)}, ${tt('aankomst').toLowerCase()} ${dk(beste.aankomst)}). ${R.vensters.length} ${TAAL === 'nl' ? 'vensters gemarkeerd' : 'windows marked'}.` : esc(uit.find(x => x.fout)?.fout || '');
}
