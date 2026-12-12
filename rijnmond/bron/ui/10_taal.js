// Teksten van de pagina in het Nederlands en Engels. Meldingen uit de rekenkern zijn (nog) alleen Nederlands.
const TEKSTEN = {
  nl: {
    titel: 'Rijnmond Passage', thema: 'Thema', tabReis: 'Reis', tabPlan: 'Reisplan', tabKaart: 'Kaart', tabAtlas: 'Stroomatlas',
    tabSchip: 'Schip', tabBronnen: 'Uitleg', waarheen: 'Waarheen?', naarHuis: 'Naar huis', vanHuis: 'Van huis',
    ikBenHier: 'Vanaf hier', dagMin: '−1 dag', dagPlus: '+1 dag', naarPlan: 'Eerder of later, snelheid → Reisplan', van: 'Van', naar: 'Naar', omdraaien: 'Omdraaien', manier: 'Rekenen', modusVertrek: 'Vertrek op',
    modusAankomst: 'Aankomen vóór', tijdstip: 'Tijdstip', nu: 'Nu', bereken: 'Bereken', waarschuwingen: 'Waarschuwingen',
    periode: 'Periode', groen: 'groen: goed', oranje: 'oranje: haalbaar met opening/wachten',
    rood: 'rood: niet haalbaar', bruggenSluizen: 'Bruggen en sluizen', agenda: 'Herinnering in agenda (.ics)', deelReis: 'Reis delen', bewaarReis: 'Bewaar reis', afdrukReis: 'Afdrukken / PDF', mijnReizen: 'Mijn reizen', uitMijnLijst: 'Uit mijn lijst', meenemen: 'Op een ander apparaat', meeDeel: 'Zet op een ander apparaat',
    meenemenUitleg: 'Zet je schepen met één link op een ander apparaat of bij een opvarende, desgewenst met je plekken en bewaarde reizen. De gegevens staan in de link zelf; er gaat niets via een server. Heb je later iets veranderd, stuur dan een nieuwe link.',
    mijnReizenUitleg: 'Reizen die je met Bewaar reis (Reisplan) hebt bewaard, alleen in deze browser. Openen zet alles terug en rekent opnieuw; is de datum voorbij, dan kies je een nieuwe dag.',
    tijdlijn: 'Reisplan', stroomMee: 'stroom mee', stroomTegen: 'stroom tegen', stroomGeen: 'geen of onbekende stroom', routeMee: 'mee', vertrekVerschuiven: 'Vertrek verschuiven', routeTegen: 'tegen', routeGeen: 'geen', legendaMeer: 'uitleg ›', kwGroen: 'vrij',
    kwOranje: 'opening/wachten', kwRood: 'niet/onbekend', opKaart: '📍 op de kaart', modusVensters: 'Vertrekvensters', dag: 'Dag', vandaag: 'Vandaag',
    gekozenVertrek: 'Gekozen vertrek', eerderLater: 'Vertrek eerder of later', terugNaarVenster: 'terug naar het venster', watAls: 'Wat als, snelheid:', lengte: 'Lengte (m)', breedte: 'Breedte (m)',
    schip: 'Schip', mijnSchepen: 'Mijn schepen', nieuwSchip: 'Nieuw schip', hernoemSchip: 'Naam wijzigen', verwijder: 'Verwijderen', naam: 'Naam', hoogte: 'Kruiphoogte max (+mast) (m)',
    hoogteGestreken: 'Kruiphoogte gestreken (m)', bediening: 'Bediening bruggen en sluizen', diepgang: 'Diepgang (m)', snelheid: 'Snelheid door het water', thuishaven: 'Thuishaven',
    bewaar: 'Bewaren', rekenGestreken: 'Gestreken mast', rekenSchrik: 'Schrikhoogte', mijnPlekken: 'Mijn plekken', mijnPlekkenUitleg: 'Plekken die je bewaarde (met een eigen naam) en punten op de kaart die nog geen naam hebben: van en naar houden elk één onbenoemd punt; die worden niet bewaard. Ze staan bij Van en Naar; de thuishaven moet een bewaarde plek zijn.', schrikStil: 'Schrikhoogte stil water (cm)', schrikGetij: 'Schrikhoogte getijdewater (cm)', kruiphoogteM: 'Kruiphoogte (m)', hoogteMax: 'max (+mast)', hoogteGestrekenKort: 'gestreken', schrikhoogteCm: 'Schrikhoogte (cm)', stilWater: 'stil water', getijdewater: 'getijdewater', matenM: 'Maten (m)', diepgangKort: 'diepgang', lengteKort: 'lengte', breedteKort: 'breedte', snelhedenIn: 'Snelheden in', deelSchip: 'Deellink maken', stremmingen: 'Stremmingen', kunstwerk: 'Brug of sluis',
    tot: 'Tot', toevoegen: 'Toevoegen',
    versheid: 'Gegevens', ververs: 'Gegevens verversen', bronnen: 'Bronnen', herkomst: 'Herkomst en licenties', brugBediening: 'Brugbediening', actueel: 'Data RWS actueel', verversKort: 'Ververs', dataBezig: 'Bezig', meetstations: 'Meetstations',
    vertrek: 'Vertrek', aankomst: 'Aankomst', reistijd: 'Reistijd', afstand: 'Afstand', gemStroom: 'Gemiddelde stroom', via: 'via',
    alternatieven: 'Andere routes', kies: 'kies', laatsteVertrek: 'Laatste vertrek', uiterlijk: 'aankomen uiterlijk', rekenen: 'Rekenen…',
    geenRoute: 'Geen route gevonden', mee: 'mee', tegen: 'tegen', past: 'past', getij: 'wachten op lager water', opening: 'opening nodig',
    bediend: 'bediend', wachten: 'wachten op bediening', onbekend: 'onbekend, zelf controleren', ruimte: 'ruimte', vrijeHoogte: 'doorvaarthoogte bij waterstand passage', schipBrug: 'schip – brug', dvhBij: 'doorvaarthoogte bij', hoogteSchip: 'kruiphoogte',
    water: 'waterstand', aanvragen: 'aanvragen om', donker: 'donker', geenStroom: 'zonder stroomgegevens', gegevensOud: 'gegevens van',
    offline: 'zonder internet', gegevensVers: 'gegevens', hier: 'Mijn locatie', kiesVertrek: 'kies deze vertrektijd',
    sluiten: 'Sluiten', getijKeuzeKop: 'Welk getij op de kaart?', getijReis: 'Reis', getijVandaag: 'Vandaag', getijOpDatum: 'Op datum', getijToon: 'Toon',
    dekkingKop: 'Waar rekent de tool met stroom?', dekkingGrijs: 'Toon ook vaarwegen zonder stroom (grijs)',
    dekkingIntro: 'Alle vaarwegen in het model. Tik op een vaarweg voor de stroom van nu en de gegevens daar. De kleuren zeggen hier niets over stroom mee of tegen.'
  },
  en: {
    sluiten: 'Close', getijKeuzeKop: 'Which tide on the map?', getijReis: 'Trip', getijVandaag: 'Today', getijOpDatum: 'On date', getijToon: 'Show',
    dekkingKop: 'Where does the tool use current?', dekkingGrijs: 'Also show fairways without current (grey)',
    dekkingIntro: 'All fairways in the model. Tap a fairway for the current right now and the data there. Here the colours say nothing about a fair or foul current.',
    titel: 'Rijnmond Passage', thema: 'Theme', tabReis: 'Trip', tabPlan: 'Passage plan', tabKaart: 'Map', tabAtlas: 'Current atlas', atlasSnel: 'faster = stronger current', getijHW: 'HW', getijLW: 'LW', atlasGrof: 'lighter = uncertain',
    tabSchip: 'Vessel', tabBronnen: 'Help', waarheen: 'Where to?', naarHuis: 'Go home', vanHuis: 'From home',
    ikBenHier: 'From here', dagMin: '−1 day', dagPlus: '+1 day', naarPlan: 'Earlier or later, speed → Passage plan', van: 'From', naar: 'To', omdraaien: 'Swap', manier: 'Calculate', modusVertrek: 'Depart at',
    modusAankomst: 'Arrive before', tijdstip: 'Time', nu: 'Now', bereken: 'Calculate', waarschuwingen: 'Warnings',
    periode: 'Period', groen: 'green: good', oranje: 'orange: possible with opening/waiting',
    rood: 'red: not possible', bruggenSluizen: 'Bridges and locks', agenda: 'Calendar reminder (.ics)', deelReis: 'Share trip', bewaarReis: 'Save trip', afdrukReis: 'Print / PDF', mijnReizen: 'My trips', uitMijnLijst: 'Remove from my list', meenemen: 'On another device', meeDeel: 'Put on another device',
    meenemenUitleg: 'Put your vessels on another device or with a crew member with one link, optionally with your places and saved trips. The data is in the link itself; nothing goes through a server. Changed something later? Send a new link.',
    mijnReizenUitleg: 'Trips you saved with Save trip (Passage plan), in this browser only. Open restores everything and calculates again; if the date has passed, you choose a new day.',
    tijdlijn: 'Passage plan', stroomMee: 'fair current', stroomTegen: 'foul current', stroomGeen: 'no or unknown current', routeMee: 'fair', vertrekVerschuiven: 'Shift departure', routeTegen: 'foul', routeGeen: 'none', legendaMeer: 'help ›', kwGroen: 'clear',
    kwOranje: 'opening/waiting', kwRood: 'impassable/unknown', opKaart: '📍 on the map', modusVensters: 'Departure windows', dag: 'Day', vandaag: 'Today',
    gekozenVertrek: 'Chosen departure', eerderLater: 'Depart earlier or later', terugNaarVenster: 'back to the window', watAls: 'What if, speed:', lengte: 'Length (m)', breedte: 'Beam (m)',
    schip: 'Vessel', mijnSchepen: 'My vessels', nieuwSchip: 'New vessel', hernoemSchip: 'Rename', verwijder: 'Delete', naam: 'Name', hoogte: 'Air draft max (+mast) (m)',
    hoogteGestreken: 'Air draft mast lowered (m)', bediening: 'Operation of bridges and locks', diepgang: 'Draught (m)', snelheid: 'Speed through water', thuishaven: 'Home port',
    bewaar: 'Save', rekenGestreken: 'Mast lowered', rekenSchrik: 'Safety clearance', mijnPlekken: 'My places', mijnPlekkenUitleg: 'Places you tapped on the map and saved, in this browser only. They are listed under From, To and Home port.', schrikStil: 'Safety clearance, still water (cm)', schrikGetij: 'Safety clearance, tidal water (cm)', kruiphoogteM: 'Air draft (m)', hoogteMax: 'max (+mast)', hoogteGestrekenKort: 'mast lowered', schrikhoogteCm: 'Safety clearance (cm)', stilWater: 'still water', getijdewater: 'tidal water', matenM: 'Dimensions (m)', diepgangKort: 'draught', lengteKort: 'length', breedteKort: 'beam', snelhedenIn: 'Speeds in', deelSchip: 'Make share link', stremmingen: 'Closures', kunstwerk: 'Bridge or lock',
    tot: 'Until', toevoegen: 'Add',
    versheid: 'Data', ververs: 'Refresh data', bronnen: 'Sources', herkomst: 'Origin and licences', brugBediening: 'Bridge operation', actueel: 'RWS data up to date', verversKort: 'Refresh', dataBezig: 'Loading', meetstations: 'Gauging stations',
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
  // knoppen met alleen een teken (📍, ⇅, ‹ ›) en velden zonder zichtbaar label: de tekst als aria-label en tooltip (09-12-2026)
  for (const el of document.querySelectorAll('[data-tl]')) { const v = TEKSTEN[taal][el.dataset.tl]?.replace(/^📍\s*/, ''); if (v) { el.setAttribute('aria-label', v); el.title = v; } }
  document.getElementById('taalKnop').textContent = taal === 'nl' ? 'EN' : 'NL';
}
