# Voortgang – Vertrektool Rijnmond

## Stand
06-12-2026: versie 1 af. Fase 1, 2 en 3 gebouwd; alle 12 tests slagen (8 testreizen + 4 voor de privé-laag, `npm test`).
`index.html` werkt lokaal (`npm run toon` → http://localhost:8642/rijnmond/) en is op telefoonformaat gecontroleerd.
`RAPPORT.md` is geschreven. Branch `rijnmond` is na Arjens akkoord ("akkoord", 05-12-2026) naar GitHub gepusht.

## Volgende stap
**Versie 1.1** (besluiten 06-12-2026, zie `CLAUDE.md` → *Huidige opdracht* en ONTWERP §6 *Werkwijze*): dag ± 1 dag met lijst
van gunstige vertrekvensters van 30 min, elk met eigen route; schuif per 15 min; brugregel < 50 cm speling; lengte en
breedte (havens, sluiskolken); aanwijzen op de kaart. Branch `rijnmond-1.1` vanaf `main`; pushen en samenvoegen mag zonder te stoppen (tests en privacycontrole groen).
Lijn 2 (fase 4, eigen open stroomatlas) loopt in een aparte sessie/worktree (`navigation-atlas`, branch `rijnmond-atlas`).

## Gedaan
- 06-12-2026: pagina (fase 3): `bron/pagina.html`, `bron/stijl.css`, `bron/ui/*.js`, `beheer/bouw.mjs` (privacycontrole op
  namen en NLTides-ID's uit `lokaal/rijnmond/`); service worker `sw.js` + `manifest.webmanifest`; privé-laag
  (`beheer/nltides.mjs`, verzonnen voorbeeld `tests/voorbeeld_nltides/`, `tests/prive.test.mjs`); `docs/BRONNEN.md`;
  workflow `.github/workflows/pages.yml` (Pages via Actions, met de nieuwste modelrun); tegel op de landingspagina en regel in de root-`CLAUDE.md`;
  nieuwe datakleuren (band-*, stroom-*) in het design system *Navigation* (tokens.json).
- 06-12-2026: hwHoek: de bult tussen de twee laagwaters (agger) bij Hoek van Holland werd als hoogwater gezien; opgelost.
- 06-12-2026: planningsstand kiest bij daglicht vóór kortste reistijd; dagen zonder stroomgegevens zijn oranje.
- 05-12-2026: ontwerp, CLAUDE.md, testschepen.
- 05-12-2026: branch `rijnmond` vanaf `main`.
- Bronnen getoetst (details komen in `docs/BRONNEN.md`):
  - RWsOS-API (`rwsos.rws.nl/wb-api/dd/2.0/timeseries`, CORS open): stations HOEK, MAAS, VLAA, ROTT, KRIY, KRIL, GOUD, SPIJ,
    GOID, DORD, WERK, KEIZ, MOER, HELL, HAGO, HAGB met S_1 (gemeten), h_6 (verwachting), S_4 (astronomisch, maanden vooruit).
  - `fews_rmm_km` via RWsOS werkt per rivierkilometer, maar is traag (~30 s per verzoek; 280+ punten is te veel voor de browser).
  - Matroos `noos.matroos.rws.nl/direct/get_netcdf.php?database=maps1d&source=fews_rmm_km&zip=1`: hele run in één NetCDF
    (617 punten, 10 min, ~7 dagen), zonder account, maar zonder CORS → `beheer/haal_rmm.mjs` maakt `data/rmm.json`.
  - VIN (vaarweginformatie.nl, FIS-dataservice 1.3, JSON): vaarwegvakken, bruggen + doorvaartopeningen (hoogte t.o.v. NAP of
    kanaalpeil), sluizen + kolken, bedientijden, marifoonpunten, marifoonsectoren (VTS), jachthavens, vaarwegdiepte. Geen CORS
    → statisch in `gegevens/netwerk.json` (`npm run vin`).
- Rekennetwerk `beheer/maak_netwerk.mjs`: 984 knopen, 1074 takken, 548 bruggen, 75 sluizen, 187 bedientijden, 214 havens,
  stroom per tak uit het RMM-model, bodem (NAP) in de Biesbosch, stuwen (Hagestein, Amerongen, …) geblokkeerd.
- Rekenkern `bron/kern/`: lokale tijd en feestdagen, bedientijden (incl. voormelding uit de toelichting), waterstand
  (gemeten → verwachting → astronomisch), stroom (RMM-verwachting → privé-laag NLTides → geen), tijdsafhankelijke
  routezoeker (Dijkstra) met bruggen (vrije hoogte, wachten op getij of opening), sluizen, diepgang (Biesbosch), stremmingen,
  alternatieven, vertrekreeks, laatste vertrek, planningsdag.
- Testreizen `tests/testreizen.test.mjs` (8 stuks) met `tests/momentopname.json` (run 05-12-2026 18 UTC): alle 8 slagen.

## Aannames
- Pages via Actions (keuze Arjen, 06-12-2026): de modelrun wordt bij elke publicatie (push op `main` en elke 3 uur) opgehaald en
  alleen gepubliceerd; `data/rmm.json` in git blijft als terugvaloptie als Matroos niet bereikbaar is.
- Vertrekgrafiek: groen = binnen 15% van de snelste reistijd en zonder opening of > 15 min wachten; planningsstand: venster =
  vertrektijden binnen 10% van de beste, tussen 06:00 en 20:00, daglicht gaat voor.
- Wind (Open-Meteo) alleen als waarschuwing op open water, vanaf 17 kn (5 Bft); niet in de vaartijd verwerkt.
- Pagina: omgeving (waterstanden, modelrun) wordt in localStorage bewaard (~1 MB) voor gebruik zonder internet.
- Testschepen: snelheid door het water 6 kn (aanname, alleen om te testen).
- Schut- en wachttijd per sluis: 30 min; tijd voor een brugopening: 5 min.
- Voormelding: uit de VIN-toelichting gelezen ("30 minuten voormelding", "2 uur van tevoren"); staat er niets: 0 min
  (aanvragen bij aankomst).
- Bruggen t.o.v. kanaalpeil (KP): water = kanaalpeil (vrije hoogte = onderkant t.o.v. KP).
- Bruggen t.o.v. NAP zonder modelpunt (≤ 2 km) of station (≤ 6 km): waterstand = maatgevend hoogwater uit VIN (veilige kant),
  gemarkeerd als "aanname".
- Stroom alleen op takken binnen 300 m van de rivieras van het model; havens, kanalen en panden: stilstaand water.
- Stuwen (Hagestein, Amerongen): dicht (normale afvoer), doorvaart via de sluis.
- Wachten op lager water bij een brug: hoogstens 18 uur; bij een sluis wachten tot de volgende bediening (hoogstens 60 uur).
- Diepgang: diepte = waterstand (modelpunt kreek) − ondiepste bodem uit de VIN-vaarwegdiepte (t.o.v. NAP), marge 0.
- Eiland van Maurik: niet in de VIN-havenlijst; ligging bij benadering op de vaarweg "Eiland van Maurik" (Nederrijn).
- Feestdagen: Nieuwjaar, Pasen, Koningsdag, Bevrijdingsdag (lustrum), Hemelvaart, Pinksteren, Kerst.

## Open punten
- **NLTides-export nodig (Arjen):** stroompunten op de Lek tussen Hagestein en Amerongen (daar heeft het RWS-model geen
  stroming), ongeveer elke 2 km: 51,990 N 5,13 E · 51,977 N 5,19 E · 51,964 N 5,23 E (Culemborg) · 51,963 N 5,29 E ·
  51,968 N 5,35 E · 51,969 N 5,40 E (Maurik) · 51,985 N 5,46 E (Amerongen); plus voor de toets van fase 4 een paar punten in
  het RMM-gebied (Nieuwe Maas Leuvehaven, Hollandsche IJssel Krimpen, Noord, Oude Maas Spijkenisse, Dordtsche Kil). Zet
  de XML's in `lokaal/rijnmond/nltides/` en draai `npm run nltides`.
- Design system: de nieuwe componenten (brugkaartje, tijdlijn, kalender, vertrekgrafiek) staan nog niet als component in
  het design system, alleen de nieuwe kleuren.
- Meldingen uit de rekenkern (redenen, waarschuwingen) zijn alleen Nederlands; de pagina zelf is NL/EN.
- Snelheid en diepgang van de eigen schepen (`lokaal/rijnmond/`).
- Grens op de Amer: Keizersveer?
- Bedientijden Nieuwe Leuvebrug en Kleine Parksluis nalezen in het Rotterdamse besluit van 2024 (VIN geeft nu: Nieuwe Leuvebrug
  op verzoek met 30 min voormelding, niet in de spits 07:00–09:30 en 16:30–18:45 op werkdagen).
- Stroming Lek/Nederrijn boven Hagestein: RWsOS-bron `fews_riv_rijn_km` bestaat, maar de locatiecodes zijn niet gevonden;
  nu gerekend met 0 en gemeld ("geen stroming bekend").
- Stremmingen (berichten aan de scheepvaart): de VIN-API `frp/api/messages/nts/summaries` vraagt een datumformaat dat nog
  niet gevonden is; tussenoplossing: stremmingen handmatig invoeren op de pagina.

## Ideeën – later
- Stremmingen automatisch uit de NtS-berichten zodra het datumformaat van de API bekend is.
- Afvoerscenario's (hoog/laag) in de planningsstand.
- QR-code voor de deellink van het schip.
- Engelse teksten voor de meldingen uit de rekenkern.
- GPS-snelheid over de grond gebruiken om de opgegeven snelheid te controleren.
