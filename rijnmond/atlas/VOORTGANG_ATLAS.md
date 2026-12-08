# Voortgang – open stroomatlas Rijnmond (lijn 2)

## Stand
07-12-2026: **atlas ingebouwd** (versie 1.2 van de vertrektool, branch `rijnmond-atlas`). Opdracht van 07-12-2026 uitgevoerd:
verzamelen, tabellen maken, `stroomAtlas` in de rekenkern, koppeling met de passagetool, meldingen, bronvermelding,
vertrek t.o.v. HW Hoek van Holland. 28 tests slagen; `npm run controle` slaagt. Lokale controle tegen de officiële
stroomatlas (alleen lokaal, niet in de repo): **rivieren voldoen** (mediaan ~0,2 kn, kentering mediaan enkele minuten).
Gepubliceerd 07-12-2026 via pull request #11 naar `main`. `npm run atlas:verzamel` werkt ook als Matroos de lijst met
analysetijden niet geeft (terugval elke 6 uur); lokaal staan nu 96 runs, `atlas.json` is nog gemaakt uit de eerste 95.

## Volgende stap
- Atlas periodiek opnieuw maken met meer runs (`npm run atlas:maak`): een langere periode dekt meer spring/doodtij-cycli
  en meer afvoersituaties. Daarna de lokale controle opnieuw draaien.
- Besluit Arjen 08-12-2026: de atlas is goed zo (model van de benedenrivieren). De bovenrivieren en de invloed van de
  rivierafvoer (Lobith) nemen we niet mee.

## Gedaan
- 08-12-2026: uitbreiding met de Lek (km 952–989), de hele Hollandse IJssel en de Beneden Merwede (getij), en de Boven en
  Nieuwe Merwede als ondergrens (getij bij de laagste afvoer, met afvoerterm in de fit); zie `VOORTGANG.md`. Geen
  onafhankelijke toets voor deze vakken: NLTides/HP33 dekt ze niet.
- 07-12-2026: `atlas/verzamel.mjs` (`npm run atlas:verzamel`): analysetijden via `get_anal_times.php`, terugval elke 6 uur
  als die lijst niet komt (de lijst gaf op 07-12 geen antwoord binnen 2 minuten); per run de eerste 12 uur naar
  `lokaal/rijnmond/atlas/runs/<analysetijd>.bin`, bestandsnaam = echte `analysis_time` uit het bestand.
- 07-12-2026: `atlas/maak.mjs` (`npm run atlas:maak` = verzamelen + maken): doorlopende reeks (jongste run wint, alleen het
  analysedeel), HW Hoek van Holland uit RWsOS S_4 met dezelfde functies als de pagina, kleinste-kwadratenfit per punt
  (26 onbekenden, normaalvergelijkingen) → `gegevens/atlas.json`: 125 punten, ~30 kB. Uit 95 runs 15-11 07:00 UTC t/m
  06-12 18:00 UTC: restfout van de tabel t.o.v. de RWS-reeks rivieren mediaan 16 cm/s, Waterweg 18, Hartelkanaal 10, Spui 14.
- 07-12-2026: `bron/kern/45_atlas.js`: `getijWeging`, `hwUitReeks`, `hwAstro`, `naasteHW`, `atlasFase`, `atlasWaarde`,
  `maakAtlas`/`zetAtlas`, `stroomAtlas(id, t, { atlas, hw })`, `hwRelatief`, `hwTekst`. Koppeling in `stroomOp`
  (`40_omgeving.js`), waarschuwing in `maakReisplan` (`50_route.js`), atlas in de pagina via `beheer/bouw.mjs`.
- 07-12-2026: lokale controle `lokaal/rijnmond/atlas/werk/controle_code.mjs` → `lokaal/rijnmond/atlas/controle_code.md`.

## Aannames
- Volgorde van de stroom: RWS-verwachting → privé-laag (alleen als de gebruiker die zelf laadt) → atlas → 0. De privé-laag
  gaat voor de atlas omdat die nauwkeuriger is; besluit 3 (thuisversie on hold) verandert daar niets aan.
- De weging spring/doodtij wordt berekend op het gecorrigeerde tijdstip (t − verschuiving); het verschil is verwaarloosbaar.
- Het HW voor "HW HvH" is het astronomische HW (zoals de atlas); de RWS-verwachting van hetzelfde HW staat erbij als die er is
  (binnen 3 uur van het astronomische HW).
- Waarschuwing "grove schatting" verschijnt als de route minstens 500 m door een groep met grote foutmarge vaart.

## Open punten
- Rivierafvoer (Lobith) niet in de tabellen: bewust, zie het besluit onder *Volgende stap*.
- De atlas is gemaakt uit drie weken runs (ruim één spring/doodtij-cyclus); meer runs maken hem stabieler.
