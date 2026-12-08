// Teksten van de pagina in het Nederlands en Engels. Meldingen uit de rekenkern zijn (nog) alleen Nederlands.
const TEKSTEN = {
  nl: {
    titel: 'Rijnmond Passage', thema: 'Thema', tabReis: 'Reis', tabPlan: 'Reisplan', tabKaart: 'Kaart', tabAtlas: 'Stroomatlas',
    tabSchip: 'Schip', tabBronnen: 'Bronnen & uitleg', waarheen: 'Waarheen?', naarHuis: 'Naar huis', vanHuis: 'Van huis',
    ikBenHier: 'Vanaf hier', dagMin: '−1 dag', spelingVeld: 'Speling bruggen (cm)', grafiekKort: 'Reistijd per vertrektijd (gekozen dag ± 1 dag); tik op een balk om die vertrektijd te kiezen.', dagPlus: '+1 dag', naarPlan: 'Eerder of later, snelheid → Reisplan', van: 'Van', naar: 'Naar', omdraaien: 'Omdraaien', manier: 'Rekenen', modusVertrek: 'Vertrek op',
    modusAankomst: 'Aankomen vóór', tijdstip: 'Tijdstip', nu: 'Nu', bereken: 'Bereken', waarschuwingen: 'Waarschuwingen',
    vertrekgrafiek: 'Reistijd en aankomst per vertrektijd', periode: 'Periode', groen: 'groen: goed', oranje: 'oranje: haalbaar met opening/wachten',
    rood: 'rood: niet haalbaar', bruggenSluizen: 'Bruggen en sluizen', agenda: 'Herinnering in agenda (.ics)', deelReis: 'Reis delen',
    tijdlijn: 'Reisplan', stroomMee: 'stroom mee', stroomTegen: 'stroom tegen', stroomGeen: 'geen of onbekende stroom', kwGroen: 'brug/sluis: vrij',
    kwOranje: 'opening of wachten', kwRood: 'onbekend of niet te passeren', opKaart: '📍 op de kaart', modusVensters: 'Vertrekvensters op dag', dag: 'Dag', vandaag: 'Vandaag',
    gekozenVertrek: 'Gekozen vertrek', eerderLater: 'Vertrek eerder of later', terugNaarVenster: 'terug naar het venster', watAls: 'Wat als, snelheid:', lengte: 'Lengte (m)', breedte: 'Breedte (m)',
    schip: 'Schip', mijnSchepen: 'Mijn schepen', nieuwSchip: 'Nieuw schip', verwijder: 'Verwijderen', naam: 'Naam', hoogte: 'Kruiphoogte (m)',
    hoogteGestreken: 'Kruiphoogte met gestreken mast (m, leeg = n.v.t.)', diepgang: 'Diepgang (m)', snelheid: 'Snelheid door het water', thuishaven: 'Thuishaven',
    bewaar: 'Bewaren', rekenGestreken: 'Rekenen met gestreken mast', deelSchip: 'Deellink maken', stremmingen: 'Stremmingen', kunstwerk: 'Brug of sluis',
    tot: 'Tot', toevoegen: 'Toevoegen',
    versheid: 'Gegevens', ververs: 'Gegevens verversen', bronnen: 'Bronnen', herkomst: 'Herkomst en licenties', zonderOpening: 'Zonder brugopening', actueel: 'Data RWS actueel', verversKort: 'Ververs', dataBezig: 'Bezig', meetstations: 'Meetstations',
    vertrek: 'Vertrek', aankomst: 'Aankomst', reistijd: 'Reistijd', afstand: 'Afstand', gemStroom: 'Gemiddelde stroom', via: 'via',
    alternatieven: 'Andere routes', kies: 'kies', laatsteVertrek: 'Laatste vertrek', uiterlijk: 'aankomen uiterlijk', rekenen: 'Rekenen…',
    geenRoute: 'Geen route gevonden', mee: 'mee', tegen: 'tegen', past: 'past', getij: 'wachten op lager water', opening: 'opening nodig',
    bediend: 'bediend', wachten: 'wachten op bediening', onbekend: 'onbekend, zelf controleren', ruimte: 'ruimte', vrijeHoogte: 'doorvaarthoogte bij waterstand passage', schipBrug: 'schip – brug', dvhBij: 'doorvaarthoogte bij', hoogteSchip: 'kruiphoogte',
    water: 'waterstand', aanvragen: 'aanvragen om', donker: 'donker', geenStroom: 'zonder stroomgegevens', gegevensOud: 'gegevens van',
    offline: 'zonder internet', gegevensVers: 'gegevens', hier: 'Mijn locatie', kiesVertrek: 'kies deze vertrektijd'
  },
  en: {
    titel: 'Rijnmond Passage', thema: 'Theme', tabReis: 'Trip', tabPlan: 'Passage plan', tabKaart: 'Map', tabAtlas: 'Current atlas', atlasSnel: 'lines flow with the current: darker = faster', getijHW: 'high water', getijLW: 'low water', atlasGrof: 'lighter = large margin of error or lower bound',
    tabSchip: 'Vessel', tabBronnen: 'Sources & help', waarheen: 'Where to?', naarHuis: 'Go home', vanHuis: 'From home',
    ikBenHier: 'From here', dagMin: '−1 day', spelingVeld: 'Bridge margin (cm)', grafiekKort: 'Passage time per departure time (chosen day ± 1 day); tap a bar to choose that departure.', dagPlus: '+1 day', naarPlan: 'Earlier or later, speed → Passage plan', van: 'From', naar: 'To', omdraaien: 'Swap', manier: 'Calculate', modusVertrek: 'Depart at',
    modusAankomst: 'Arrive before', tijdstip: 'Time', nu: 'Now', bereken: 'Calculate', waarschuwingen: 'Warnings',
    vertrekgrafiek: 'Passage time and arrival per departure time', periode: 'Period', groen: 'green: good', oranje: 'orange: possible with opening/waiting',
    rood: 'red: not possible', bruggenSluizen: 'Bridges and locks', agenda: 'Calendar reminder (.ics)', deelReis: 'Share trip',
    tijdlijn: 'Passage plan', stroomMee: 'fair current', stroomTegen: 'foul current', stroomGeen: 'no or unknown current', kwGroen: 'bridge/lock: clear',
    kwOranje: 'opening or waiting', kwRood: 'unknown or impassable', opKaart: '📍 on the map', modusVensters: 'Departure windows on day', dag: 'Day', vandaag: 'Today',
    gekozenVertrek: 'Chosen departure', eerderLater: 'Depart earlier or later', terugNaarVenster: 'back to the window', watAls: 'What if, speed:', lengte: 'Length (m)', breedte: 'Beam (m)',
    schip: 'Vessel', mijnSchepen: 'My vessels', nieuwSchip: 'New vessel', verwijder: 'Delete', naam: 'Name', hoogte: 'Air draft (m)',
    hoogteGestreken: 'Mast lowered (m, empty = n/a)', diepgang: 'Draught (m)', snelheid: 'Speed through water', thuishaven: 'Home port',
    bewaar: 'Save', rekenGestreken: 'Calculate with mast lowered', deelSchip: 'Make share link', stremmingen: 'Closures', kunstwerk: 'Bridge or lock',
    tot: 'Until', toevoegen: 'Add',
    versheid: 'Data', ververs: 'Refresh data', bronnen: 'Sources', herkomst: 'Origin and licences', zonderOpening: 'No bridge openings', actueel: 'RWS data up to date', verversKort: 'Refresh', dataBezig: 'Loading', meetstations: 'Gauging stations',
    vertrek: 'Departure', aankomst: 'Arrival', reistijd: 'Passage time', afstand: 'Distance', gemStroom: 'Mean current', via: 'via',
    alternatieven: 'Other routes', kies: 'choose', laatsteVertrek: 'Latest departure', uiterlijk: 'arrive by', rekenen: 'Calculating…',
    geenRoute: 'No route found', mee: 'fair', tegen: 'foul', past: 'clear', getij: 'wait for lower water', opening: 'opening needed',
    bediend: 'operated', wachten: 'wait for operation', onbekend: 'unknown, check yourself', ruimte: 'clearance', vrijeHoogte: 'clearance at passage water level', schipBrug: 'ship – bridge', dvhBij: 'clearance at', hoogteSchip: 'air draft',
    water: 'water level', aanvragen: 'request at', donker: 'dark', geenStroom: 'without current data', gegevensOud: 'data from',
    offline: 'offline', gegevensVers: 'data', hier: 'My location', kiesVertrek: 'choose this departure'
  }
};
let TAAL = localStorage.getItem('rijnmond.taal') || (navigator.language?.startsWith('nl') ? 'nl' : 'nl');
const tt = k => TEKSTEN[TAAL][k] ?? TEKSTEN.nl[k] ?? k;
function zetTaal(taal) {
  TAAL = taal; localStorage.setItem('rijnmond.taal', taal); document.documentElement.lang = taal;
  // uitlegteksten zonder vertaling blijven Nederlands staan
  for (const el of document.querySelectorAll('[data-t]')) { const v = TEKSTEN[taal][el.dataset.t]; if (v) el.textContent = v; }
  document.getElementById('taalKnop').textContent = taal === 'nl' ? 'EN' : 'NL';
}
