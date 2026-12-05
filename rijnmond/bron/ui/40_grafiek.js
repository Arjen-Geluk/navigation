// Vertrekgrafiek: per kwartier de reistijd (balkhoogte) en de kleur groen / oranje / rood (ONTWERP §8).
async function rekenGrafiek() {
  if (!S.omg) return;
  const r = reisInvoer(); if (!r.van || !r.naar || r.vanId === r.naarId) return;
  const uren = +$('grafiekUren').value, stap = 15 * MIN, start = Math.ceil(Math.max(Date.now(), r.modus === 'vertrek' ? r.t - 2 * UUR : Date.now()) / stap) * stap;
  const sleutel = [r.vanId, r.naarId, uren, start, SCHEPEN.actief, JSON.stringify(rekenSchip()), STREMMINGEN.length, !!S.prive].join('|');
  if (S.reeks?.sleutel === sleutel) return tekenGrafiek();
  const schip = rekenSchip(), uit = [], n = uren * 4 + 1, vg = $('grafiekVoortgang');
  vg.hidden = false; S.bezig = true;
  for (let i = 0; i < n; i++) {
    const t = start + i * stap, x = rekenRoute(NET, S.omg, schip, r.van, r.naar, t);
    uit.push(x.fout ? { vertrek: t, band: 'rood', fout: x.fout } : { vertrek: t, aankomst: x.aankomst, reistijd: x.reistijd, band: band(x), openingen: x.openingen, wacht: x.wacht, donker: x.trajecten.some(tr => tr.donker) });
    if (i % 4 === 3) { vg.firstChild.style.width = (100 * i / n) + '%'; await pauze(); }
  }
  const snelst = Math.min(...uit.filter(x => x.reistijd).map(x => x.reistijd));
  for (const x of uit) if (x.band === 'groen' && x.reistijd > snelst * 1.15) x.band = 'oranje';
  S.reeks = { sleutel, uit, snelst }; vg.hidden = true; S.bezig = false;
  tekenGrafiek();
}

function tekenGrafiek() {
  const R = S.reeks; if (!R) return;
  const W = Math.max(320, Math.min(1100, $('grafiek').clientWidth || 900)), H = W < 600 ? 240 : 300, L = 40, B = 34, T = 10, uit = R.uit, n = uit.length;
  const maxR = Math.max(...uit.filter(x => x.reistijd).map(x => x.reistijd), UUR), schaalUur = Math.ceil(maxR / UUR);
  const bx = (W - L - 8) / n, y = ms => H - B - (ms / (schaalUur * UUR)) * (H - B - T);
  let svg = `<svg class="grafiek" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tt('vertrekgrafiek'))}">`;
  for (let u = 0; u <= schaalUur; u += Math.max(1, Math.ceil(schaalUur / 6))) svg += `<line class="as" x1="${L}" x2="${W - 8}" y1="${y(u * UUR)}" y2="${y(u * UUR)}"/><text x="${L - 6}" y="${y(u * UUR) + 4}" text-anchor="end">${u} u</text>`;
  uit.forEach((x, i) => {
    const xx = L + i * bx, kleur = `var(--band-${x.band})`;
    const hoog = x.reistijd ? x.reistijd : schaalUur * UUR * 0.12;
    const titel = x.fout ? `${dk(x.vertrek)}: ${x.fout}` : `${tt('vertrek')} ${dk(x.vertrek)} → ${tt('aankomst').toLowerCase()} ${dk(x.aankomst)} (${duurTekst(x.reistijd)})${x.openingen ? ', ' + tt('opening') : ''}${x.wacht > 15 * MIN ? ', ' + duurTekst(x.wacht) + ' wachten' : ''}${x.donker ? ', ' + tt('donker') : ''}`;
    svg += `<rect class="vak" data-i="${i}" x="${xx + 0.5}" y="${y(hoog)}" width="${Math.max(1, bx - 1)}" height="${H - B - y(hoog)}" fill="${kleur}"${x.fout ? ' fill-opacity=".55"' : ''}><title>${esc(titel)}</title></rect>`;
    const l = lokaal(x.vertrek);
    if (l.min === 0 && l.u % (W < 600 ? 6 : 3) === 0) svg += `<line class="as" x1="${xx}" x2="${xx}" y1="${H - B}" y2="${H - B + 5}"/><text x="${xx}" y="${H - B + 17}" text-anchor="middle">${String(l.u).padStart(2, '0')}:00</text>${l.u === 0 ? `<text x="${xx}" y="${H - B + 30}" text-anchor="middle">${DAGEN[TAAL][l.wd]} ${l.d}-${l.m}</text>` : ''}`;
    if (S.route && Math.abs(x.vertrek - S.route.vertrek) < 7.5 * MIN) svg += `<line class="gekozen" x1="${xx + bx / 2}" x2="${xx + bx / 2}" y1="${T}" y2="${H - B}"/>`;
  });
  svg += '</svg>';
  $('grafiek').innerHTML = svg;
  $('grafiek').querySelectorAll('rect.vak').forEach(el => el.onclick = () => {
    const x = uit[+el.dataset.i]; $('modus').value = 'vertrek'; $('tijdstip').value = naarInvoer(x.vertrek);
    bereken({ stil: true }).then(() => { tekenGrafiek(); toonInfoGrafiek(x); });
  });
  const groen = uit.filter(x => x.band === 'groen');
  const beste = uit.filter(x => x.reistijd).sort((a, b) => a.reistijd - b.reistijd)[0];
  $('grafiekInfo').innerHTML = beste ? `${TAAL === 'nl' ? 'Snelste vertrek' : 'Fastest departure'}: <b>${dk(beste.vertrek)}</b> (${duurTekst(beste.reistijd)}, ${tt('aankomst').toLowerCase()} ${dk(beste.aankomst)}). ${groen.length ? '' : (TAAL === 'nl' ? 'Geen groene vertrektijd in deze periode.' : 'No green departure in this period.')}` : esc(uit[0]?.fout || '');
}
function toonInfoGrafiek(x) { if (x.fout) $('grafiekInfo').textContent = `${dk(x.vertrek)}: ${x.fout}`; }
