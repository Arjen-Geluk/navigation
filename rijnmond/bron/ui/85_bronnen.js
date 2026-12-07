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
  $('bronnenLijst').innerHTML = `<ul>${BRONNEN.map((x, i) => `<li><b>${esc(x.naam)}</b>: ${esc(x.eigenaar)}, <a href="${x.link}" target="_blank" rel="noopener">${esc(x.link.replace('https://', ''))}</a> (${esc(x.via)}). ${TAAL === 'nl' ? 'Licentie' : 'Licence'}: ${esc(x.licentie)}.${stempel[i] ? ` ${TAAL === 'nl' ? 'Tijdstempel' : 'Timestamp'}: ${stempel[i]}.` : ''}</li>`).join('')}</ul>`;
  $('uitleg').innerHTML = TAAL === 'nl' ? `<h2>Uitleg</h2>
    <p>De tool rekent de snelste reis over het vaarwegennet rond Rotterdam: per stukje van 250 m de snelheid door het water plus of min de stroming langs de vaarweg, met wachten bij bruggen en sluizen.</p>
    <h3>Zo begin je</h3>
    <ol><li>Kies bovenaan je <b>schip</b>. De schepen uit de haven staan al in de lijst; ontbreken er gegevens, vul ze dan één keer in op het tabblad Schip (doorvaarthoogte, eventueel met gestreken mast, diepgang, snelheid, lengte en breedte). Je gegevens blijven in je eigen browser; er gaat niets naar een server.</li>
    <li>Kies <b>waarheen</b>: een plaats of jachthaven, <i>Naar huis</i>, of <i>Vanaf hier</i> voor je huidige plek.</li>
    <li>Bij <b>Wanneer weg?</b> staan de beste vertrektijden rond de gekozen dag, per dag en dagdeel (vroeg, ochtend, middag, avond, nacht): elk met één vertrektijd (± 15 minuten), aankomst en reisduur, het hoogwater van Hoek van Holland, <i>donker tot</i> of <i>licht tot</i> als je in het donker vertrekt of aankomt, en de brug of sluis die ertoe doet. Rechts zie je hoeveel langer een venster duurt dan het snelste. Zo vergelijk je snel bijvoorbeeld donderdagavond met vrijdagochtend. Met −1 en +1 dag blader je door de dagen; met <i>Vertrek op</i> of <i>Aankomen vóór</i> reken je een vaste tijd.</li>
    <li>Tik op een venster om het te kiezen: het klapt open met de route en alle bruggen en sluizen. Daarna naar het <b>Reisplan</b>: de route, de stroming per stuk en elke brug en sluis met de ruimte. Met de schuif zie je wat eerder of later vertrekken (per 30 minuten, tot 4 uur) of sneller of langzamer varen oplevert.</li></ol>
    <h3>Goed om te weten</h3>
    <ul><li><b>Aanvragen</b>: bij bruggen en sluizen met een aanvraagtermijn staat wanneer je uiterlijk moet aanvragen, met de toelichting (en het telefoonnummer) uit vaarweginformatie.nl. Bij een termijn van een dag of meer, als het moment al voorbij is, of als een brug alleen op afroep wordt bediend, komt er een melding.</li>
    <li><b>Kaart</b>: de stroompijlen uit de stroomatlas, per half uur. Met een geplande reis zie je ook de route (rode lijn) en het bootje: met −30 en +30 min schuift het bootje per half uur over de route, met de stroom ter plekke; erboven het vertrek, de tijd sinds vertrek en de werkelijke tijd. Met de knop <i>Stroomatlas</i> op de kaart zie je alleen de stroompijlen rond Rotterdam, per half uur ten opzichte van HW Hoek van Holland; met <i>+ Reis</i> komt de reis terug.</li>
    <li><b>Speling bruggen</b> (tabblad Reis): extra marge onder bruggen.</li>
    <li><b>Delen</b>: met <i>Deellink maken</i> (Schip) deel je je scheepsgegevens, met <i>Reis delen</i> een hele reis.</li>
    <li><b>Stremmingen</b> staan er niet automatisch in: lees de berichten aan de scheepvaart op vaarweginformatie.nl (link onder Schip) en voer een stremming daar zelf in; de tool wacht dan of kiest een andere route.</li>
    <li>Het is een hulpmiddel, geen vervanging van je eigen controle aan boord: kijk zelf naar de doorvaarthoogte, de marifoon en de borden. Officiële berichten aan de scheepvaart gaan altijd voor.</li></ul>
    <h3>Hoe er gerekend wordt</h3>
    <ul><li><b>Bruggen</b>: vrije hoogte = onderkant brug (m NAP) − waterstand ter plekke (m NAP). De brug past als de vrije hoogte minstens de doorvaarthoogte is. Standaard zit er <b>geen marge</b> in; met de speling past de brug pas als er minstens die speling overblijft. De getoonde ruimte in cm is wat er boven de doorvaarthoogte overblijft; de schipper beslist. Past de brug niet, dan kiest de tool het snelste van: wachten op lager water of een opening binnen de bedientijd. De aanvraagtermijn telt niet mee in de reistijd. Is een brug bij hoogwater te laag, dan staat erbij in welk tijdsvenster hij zonder opening te passeren is. Vaarwegen met minstens 1 m kielspeling worden niet apart vermeld.</li>
    <li><b>Waterstand</b>: gemeten tot nu, daarna de verwachting (model of RWS-eindverwachting), daarna astronomisch getij. Bij elke waarde staat de bron en het soort.</li>
    <li><b>Stroming</b>: uit het RWS-model Rijn-Maasmonding (ongeveer 7 dagen vooruit). Daarna rekent de tool met de <b>stroomatlas</b>: per rivierkilometer een tabel van HW−6 tot HW+6 Hoek van Holland (astronomisch getij) bij springtij en doodtij, afgeleid uit RWS-modelruns, zonder rivierafvoer en wind. Op de rivieren (Nieuwe Maas, Oude Maas, Noord, Dordtsche Kil, Hollandsche IJssel) is dat goed tot ongeveer 0,2–0,3 kn; op de Nieuwe Waterweg, het Hartelkanaal en het Spui is het een grove schatting (0,5–1 kn en tot een uur afwijking), dat staat er dan bij. Buiten de atlas (bijvoorbeeld de Lek boven Hagestein) is de stroming niet bekend en wordt met 0 gerekend.</li>
    <li><b>Route</b>: bij routes die even snel zijn kiest de tool de route met de minste wisselingen van vaarweg (geen zijsprong via Rietbaan of Bakkerskil voor een paar minuten).</li>
    <li><b>HW HvH</b>: elk vertrek staat ten opzichte van het dichtstbijzijnde hoogwater Hoek van Holland (astronomisch), zoals "1:05 uur voor HW HvH (HW op 14:20)".</li>
    <li><b>Bruggen en sluizen</b>: bedientijden uit vaarweginformatie.nl, met seizoenen, feestdagen en spertijden; schutten rekent 30 minuten (aanname).</li>
    <li><b>Diepgang</b> telt alleen in de Biesbosch: waterstand − bodem (m NAP) moet minstens de diepgang zijn.</li>
    <li><b>Kleuren</b>: groen = goed, oranje = haalbaar met opening, wachten of iets onbekends, rood = niet haalbaar. De status staat er altijd ook in woorden bij.</li></ul>
    <p>Werkt zonder internet: de pagina en de laatst opgehaalde gegevens blijven bewaard (de datum staat bovenaan). Op de telefoon: "Toevoegen aan beginscherm".</p>`
    : `<h2>Help</h2><p>The tool computes the fastest passage over the fairway network around Rotterdam, with the current along the fairway and waiting at bridges and locks.</p>
    <p><b>Getting started</b>: choose your vessel at the top (vessels from the harbour are listed; fill in missing details once under Vessel — they stay in your own browser). Choose where to go, or use <i>Go home</i> / <i>From here</i>. Under <i>When to leave?</i> you get the best departure times around the chosen day, grouped by day and part of the day, each with one departure time (± 15 minutes), arrival, high water at Hook of Holland, <i>dark until</i> / <i>light until</i> when you leave or arrive in the dark, and how much longer it takes than the fastest window; tap one to choose it, then open the passage plan, where a slider shows the effect of leaving earlier or later or sailing faster or slower. Bridges and locks that must be requested show when to request, with the note and phone number; requests of a day or more, missed request times and on-request-only bridges give a warning. Closures are not included automatically: check the notices to skippers on vaarweginformatie.nl and enter them under Vessel.</p>
    <p><b>How it computes</b>: bridge clearance = bridge underside (m NAP) − local water level (m NAP), with <b>no margin</b> unless you set one under Trip: the clearance shown in cm is what remains, the skipper decides. Water level: measured until now, then forecast, then astronomical. Current: RWS Rhine-Meuse estuary model (about 7 days ahead); beyond that a current atlas derived from RWS model runs (HW−6 … HW+6 Hoek van Holland, spring and neap; rough on the Nieuwe Waterweg, Hartelkanaal and Spui). Each departure also shows its time relative to high water Hoek van Holland. This is an aid, not a replacement for your own checks on board; official notices to skippers always prevail.</p>`;
}
