# Voortgang – Vertrektool Rijnmond

## Stand
05-12-2026 (nacht): fase 1 grotendeels en fase 2 gebouwd; de 8 testreizen slagen (`npm test`).
Fase 3 begonnen: `bron/pagina.html` (skelet met tabbladen Reis, Vertrektijden, Reisplan, Kaart, Weken vooruit, Schip,
Bronnen & uitleg) en `bron/stijl.css` (tokens + nieuwe datakleuren) staan er. `bron/ui/` is nog leeg.

## Volgende stap
Fase 3 verder: `bron/ui/*.js` schrijven (10_taal, 20_staat, 30_reis, 40_grafiek, 50_reisplan, 60_kaart, 70_plannen,
80_schip, 85_bronnen, 90_start) tegen de element-id's in `bron/pagina.html`; daarna `beheer/bouw.mjs` (naar het
voorbeeld van `wedstrijden/beheer/bouw.mjs`, met privacycontrole op namen uit `lokaal/rijnmond/`).
Meting: één routeberekening kost 12–33 ms in Node, dus een vertrekgrafiek (96 vertrektijden) kan in de browser
(in stukjes met een pauze per vertrektijd). Daarna: service worker + manifest, privé-laag (NLTides), `docs/BRONNEN.md`,
GitHub Action voor `data/rmm.json`, landingspagina-tegel, visuele controle, `RAPPORT.md`, fase 4.

## Gedaan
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
- Snelheid en diepgang van de eigen schepen (`lokaal/rijnmond/`).
- Grens op de Amer: Keizersveer?
- Bedientijden Nieuwe Leuvebrug en Kleine Parksluis nalezen in het Rotterdamse besluit van 2024 (VIN geeft nu: Nieuwe Leuvebrug
  op verzoek met 30 min voormelding, niet in de spits 07:00–09:30 en 16:30–18:45 op werkdagen).
- Stroming Lek/Nederrijn boven Hagestein: RWsOS-bron `fews_riv_rijn_km` bestaat, maar de locatiecodes zijn niet gevonden;
  nu gerekend met 0 en gemeld ("geen stroming bekend").
- Stremmingen (berichten aan de scheepvaart): de VIN-API `frp/api/messages/nts/summaries` vraagt een datumformaat dat nog
  niet gevonden is; tussenoplossing: stremmingen handmatig invoeren op de pagina.

## Ideeën – later
- GPS-snelheid over de grond gebruiken om de opgegeven snelheid te controleren.
