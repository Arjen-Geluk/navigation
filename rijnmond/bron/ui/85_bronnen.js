// Versheid van de gegevens en bronvermelding (harde eis, ONTWERP §9).
function toonVersheid() {
  const o = S.omg, b = G.netwerk.bron;
  if (!o) { $('versheid').innerHTML = `<p class="sub">${tt('rekenen')}</p>`; return; }
  const tot = r => r ? r.t0 + (r.a.length - 1) * r.dt : null;
  const rijen = STATIONS.map(s => {
    const st = o.stations[s.code] || {}, lg = laatsteGeldig(st.meting);
    return `<tr><td>${esc(s.naam)}</td><td>${isFinite(lg) ? dk(lg) : '–'}</td><td>${st.verw ? dk(tot(st.verw)) : '–'}</td><td>${st.astro ? dk(tot(st.astro)) : '–'}</td></tr>`;
  }).join('');
  $('versheid').innerHTML = `
    <dl class="gegevens">
      <dt>${TAAL === 'nl' ? 'Opgehaald' : 'Fetched'}</dt><dd>${dk(Date.parse(o.opgehaald))}${o.uitCache ? ` (${tt('offline')})` : ''}</dd>
      <dt>${TAAL === 'nl' ? 'Stroom en waterstand (model)' : 'Current and level (model)'}</dt><dd>${o.rmm.analyse ? `RWS RMM, run ${dk(Date.parse(o.rmm.analyse))}, ${TAAL === 'nl' ? 'opgehaald' : 'fetched'} ${o.rmm.opgehaald ? dk(Date.parse(o.rmm.opgehaald)) : '–'}, ${TAAL === 'nl' ? 'tot' : 'until'} ${isFinite(o.rmm.tot) ? dk(o.rmm.tot) : '–'}` : (TAAL === 'nl' ? 'niet beschikbaar: gerekend zonder stroom' : 'not available: no current used')}</dd>
      <dt>${TAAL === 'nl' ? 'Vaarwegen, bruggen, sluizen' : 'Fairways, bridges, locks'}</dt><dd>vaarweginformatie.nl, geogeneratie ${b.vin.geogeneratie}, ${TAAL === 'nl' ? 'gepubliceerd' : 'published'} ${dk(Date.parse(b.vin.publicatie))}</dd>
      ${b.osm ? `<dt>${TAAL === 'nl' ? 'Havens (maximale lengte)' : 'Harbours (maximum length)'}</dt><dd>VIN + © OpenStreetMap-bijdragers (ODbL), ${TAAL === 'nl' ? 'opgehaald' : 'fetched'} ${dk(Date.parse(b.osm.opgehaald))}</dd>` : ''}
      ${G.atlas ? `<dt>${TAAL === 'nl' ? 'Stroom na de verwachting' : 'Current after the forecast'}</dt><dd>${TAAL === 'nl' ? 'stroomatlas uit RWS-modelruns' : 'current atlas from RWS model runs'} ${dagTekst(G.atlas.periode.van)} – ${dagTekst(G.atlas.periode.tot)}, ${G.atlas.punten.length} ${TAAL === 'nl' ? 'rekenpunten' : 'points'}</dd>` : ''}
      ${S.prive ? `<dt>${TAAL === 'nl' ? 'Eigen stroomgegevens' : 'Own current data'}</dt><dd>${S.prive.punten.length} ${TAAL === 'nl' ? 'punten' : 'points'}${S.prive.van ? `, ${dk(S.prive.van)} – ${dk(S.prive.tot)}` : ''} · ${esc(S.prive.bron)}</dd>` : ''}
      ${S.wind ? `<dt>Wind</dt><dd>Open-Meteo, ${dk(S.wind.opgehaald)}</dd>` : ''}
    </dl>
    ${o.fouten.length ? `<div class="melding let">${o.fouten.length} ${TAAL === 'nl' ? 'reeks(en) niet opgehaald' : 'series not fetched'}</div>` : ''}
    <div class="tabelvak"><table class="tabel"><tr><th>${TAAL === 'nl' ? 'Station' : 'Station'}</th><th>${TAAL === 'nl' ? 'laatste meting' : 'last measured'}</th><th>${TAAL === 'nl' ? 'verwachting tot' : 'forecast until'}</th><th>${TAAL === 'nl' ? 'astronomisch tot' : 'astronomical until'}</th></tr>${rijen}</table></div>`;
}

const BRONNEN = [
  { naam: 'Waterstanden (gemeten, verwachting, astronomisch)', eigenaar: 'Rijkswaterstaat', link: 'https://waterinfo.rws.nl', via: 'RWsOS-API rwsos.rws.nl/wb-api', licentie: 'open data (CC0)' },
  { naam: 'Stroming en waterstand per rivierkilometer: model Rijn-Maasmonding (fews_rmm_km)', eigenaar: 'Rijkswaterstaat', link: 'https://noos.matroos.rws.nl', via: 'Matroos, ververst door een GitHub Action (data/rmm.json)', licentie: 'open data (CC0)' },
  { naam: 'Vaarwegen, bruggen (doorvaarthoogte), sluizen, bedientijden, marifoon, jachthavens, havens en ligplaatsen (maximale lengte), vaarwegdiepte', eigenaar: 'Rijkswaterstaat, vaarweginformatie.nl (FIS)', link: 'https://www.vaarweginformatie.nl', via: 'FIS-dataservice 1.3', licentie: 'open data (CC0)' },
  { naam: 'Havens en ligplaatsen met maximale lengte (aanvulling op VIN: jachthavens, havens, ligplaatsen)', eigenaar: '© OpenStreetMap-bijdragers', link: 'https://www.openstreetmap.org/copyright', via: 'Overpass API (maxlength), statisch in de pagina', licentie: 'ODbL 1.0' },
  { naam: 'Windverwachting', eigenaar: 'Open-Meteo', link: 'https://open-meteo.com', via: 'api.open-meteo.com', licentie: 'CC BY 4.0' },
  { naam: 'Kaart', eigenaar: 'Esri (World Topo, World Imagery), OpenSeaMap', link: 'https://www.openseamap.org', via: 'kaarttegels', licentie: '© Esri; OpenSeaMap CC BY-SA 2.0' },
  { naam: 'Kaartbibliotheek', eigenaar: 'Leaflet', link: 'https://leafletjs.com', via: 'inline in de pagina', licentie: 'BSD-2' },
  ...(G.atlas ? [{ naam: `Stroomatlas Rijnmond: afgeleid uit RWS-modelruns Rijn-Maasmonding (Matroos, fews_rmm_km, periode ${dagTekst(G.atlas.periode.van)} – ${dagTekst(G.atlas.periode.tot)}), met het astronomisch getij van Hoek van Holland (RWS, RWsOS S_4). Rekenwijze als de getijstroomatlas HP33 (Dienst der Hydrografie); correcties bepaald door vergelijking met HP33D. Geen gegevens uit HP33/HP33D opgenomen`,
    eigenaar: 'Rijkswaterstaat (gegevens), eigen bewerking', link: 'https://noos.matroos.rws.nl', via: 'gegevens/atlas.json, statisch in de pagina', licentie: 'open data (CC0); bewerking CC BY-NC-ND 4.0' }] : [])
];
function dagTekst(iso) { const l = lokaal(Date.parse(iso)); return `${l.d}-${l.m}-${l.j}`; }
function toonBronnen() {
  const b = G.netwerk.bron;
  const stempel = { 0: S.omg ? dk(Date.parse(S.omg.opgehaald)) : '–', 1: S.omg?.rmm.analyse ? 'run ' + dk(Date.parse(S.omg.rmm.analyse)) : (b.rmm?.run ? 'run ' + dk(Date.parse(b.rmm.run)) : '–'), 2: dk(Date.parse(b.vin.opgehaald)), 3: S.wind ? dk(S.wind.opgehaald) : '–' };
  $('bronnenLijst').innerHTML = `<ul>${BRONNEN.map((x, i) => `<li><b>${esc(x.naam)}</b>: ${esc(x.eigenaar)}, <a href="${x.link}" target="_blank" rel="noopener">${esc(x.link.replace('https://', ''))}</a> (${esc(x.via)}). ${TAAL === 'nl' ? 'Licentie' : 'Licence'}: ${esc(x.licentie)}.${stempel[i] ? ` ${TAAL === 'nl' ? 'Tijdstempel' : 'Timestamp'}: ${stempel[i]}.` : ''}</li>`).join('')}
    ${S.prive ? `<li><b>${TAAL === 'nl' ? 'Eigen stroomgegevens (privé-laag)' : 'Own current data (private layer)'}</b>: ${esc(S.prive.bron)}. ${TAAL === 'nl' ? 'Alleen in deze browser, voor eigen gebruik.' : 'Only in this browser, for own use.'}</li>` : ''}</ul>`;
  $('uitleg').innerHTML = TAAL === 'nl' ? `<h2>Uitleg</h2>
    <p>De tool rekent de snelste reis over het vaarwegennet rond Rotterdam: per stukje van 250 m de snelheid door het water plus of min de stroming langs de vaarweg, met wachten bij bruggen en sluizen.</p>
    <ul><li><b>Bruggen</b>: vrije hoogte = onderkant brug (m NAP) − waterstand ter plekke (m NAP). De brug past als de vrije hoogte minstens de doorvaarthoogte is. Standaard zit er <b>geen marge</b> in; op het tabblad Reis kun je een gewenste speling (cm) opgeven: dan past de brug pas als er minstens die speling overblijft. De getoonde ruimte in cm is wat er boven de doorvaarthoogte overblijft; de schipper beslist. Past de brug niet, dan kiest de tool het snelste van: wachten op lager water of een opening binnen de bedientijd. De voormelding telt niet mee in de reistijd: het reisplan toont wanneer je de opening moet aanvragen. Is een brug bij hoogwater te laag, dan staat erbij in welk tijdsvenster hij zonder opening te passeren is. Vaarwegen met minstens 1 m kielspeling worden niet apart vermeld.</li>
    <li><b>Waterstand</b>: gemeten tot nu, daarna de verwachting (model of RWS-eindverwachting), daarna astronomisch getij. Bij elke waarde staat de bron en het soort.</li>
    <li><b>Stroming</b>: uit het RWS-model Rijn-Maasmonding (ongeveer 7 dagen vooruit). Daarna rekent de tool met de <b>stroomatlas</b>: per rivierkilometer een tabel van HW−6 tot HW+6 Hoek van Holland (astronomisch getij) bij springtij en doodtij, afgeleid uit RWS-modelruns, zonder rivierafvoer en wind. Op de rivieren (Nieuwe Maas, Oude Maas, Noord, Dordtsche Kil, Hollandsche IJssel) is dat goed tot ongeveer 0,2–0,3 kn; op de Nieuwe Waterweg, het Hartelkanaal en het Spui is het een grove schatting (0,5–1 kn en tot een uur afwijking), dat staat er dan bij. Buiten de atlas (bijvoorbeeld de Lek boven Hagestein) is de stroming niet bekend en wordt met 0 gerekend. Met eigen stroomgegevens (privé-laag) gaan die voor de atlas.</li>
    <li><b>HW HvH</b>: bij elk vertrek staat het vertrek ten opzichte van het dichtstbijzijnde hoogwater Hoek van Holland (astronomisch), zoals "HW HvH −1:05", met de tijd van dat hoogwater en, als die er is, de RWS-verwachting ervan.</li>
    <li><b>Sluizen</b>: bedientijden uit vaarweginformatie.nl, met feestdagen; schutten rekent 30 minuten (aanname).</li>
    <li><b>Diepgang</b> telt alleen in de Biesbosch: waterstand − bodem (m NAP) moet minstens de diepgang zijn.</li>
    <li><b>Stremmingen</b>: lees de berichten aan de scheepvaart en voer een stremming zelf in onder Schip.</li>
    <li><b>Kleuren</b>: groen = goed, oranje = haalbaar met opening, wachten of iets onbekends, rood = niet haalbaar. De status staat er altijd ook in woorden bij.</li></ul>
    <p>Werkt zonder internet: de pagina en de laatst opgehaalde gegevens blijven bewaard (de datum staat bovenaan). Op de telefoon: "Toevoegen aan beginscherm".</p>`
    : `<h2>Help</h2><p>The tool computes the fastest passage over the fairway network around Rotterdam, with the current along the fairway and waiting at bridges and locks. Bridge clearance = bridge underside (m NAP) − local water level (m NAP), with <b>no margin</b>: the clearance shown in cm is what remains, the skipper decides. Water level: measured until now, then forecast, then astronomical. Current: RWS Rhine-Meuse estuary model (about 7 days ahead); beyond that a current atlas derived from RWS model runs (HW−6 … HW+6 Hoek van Holland, spring and neap; rough on the Nieuwe Waterweg, Hartelkanaal and Spui). Each departure also shows its time relative to high water Hoek van Holland ("HW HvH −1:05"). Official notices to skippers always prevail.</p>`;
}
