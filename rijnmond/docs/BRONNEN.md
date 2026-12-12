# Bronnen – Vertrektool Rijnmond

Alle bronnen voor versie 1, opgehaald en getoetst op 5 december 2026; versie 1.1 (6 december 2026) voegt de havens met
maximale lengte toe (VIN `vinharbour` en `berth`, en OpenStreetMap, §7). Per bron: URL, formaat, dekking, verversing,
licentie, betrouwbaarheid en een voorbeeld met tijdstempel. Dezelfde bronvermelding staat op de pagina
(tabblad *Bronnen & uitleg*), met de tijdstempel van de gegevens waarmee gerekend is.

## 1. Waterstanden: RWS Waterinfo via de RWsOS-API

| | |
|---|---|
| Eigenaar | Rijkswaterstaat |
| URL | `https://rwsos.rws.nl/wb-api/dd/2.0/timeseries?locationCode=HOEK&sourceName=S_1&observationTypeId=WT&startTime=…&endTime=…` |
| Formaat | JSON; `results[0].events[] = {timeStamp (UTC), value (cm NAP)}` |
| Soorten | `S_1` gemeten (10 min), `h_6` eindverwachting (~4 dagen vooruit), `S_4` astronomisch getij (maanden vooruit) |
| Dekking | 16 stations: HOEK, MAAS, VLAA, ROTT, KRIY, KRIL, GOUD, SPIJ, GOID, DORD, WERK, KEIZ, MOER, HELL, HAGO, HAGB (HAGB zonder `h_6`) |
| Verversing | metingen elke 10 min; verwachting meerdere keren per dag |
| Toegang | in de browser (CORS open), zonder account |
| Licentie | open data van Rijkswaterstaat (CC0) |
| Betrouwbaarheid | hoog voor metingen; de eindverwachting is de officiële RWS-verwachting; astronomisch getij houdt geen rekening met wind en afvoer. DORD gaf op 5-12 geen actuele meting (wel verwachting en astronomisch). Er is geen lijst-endpoint voor locaties: codes zijn gevonden door te proberen. |
| Voorbeeld | HOEK, S_1: `{"timeStamp":"2026-12-05T22:00:00Z","value":29}` → 0,29 m NAP gemeten om 23:00 lokale tijd. HOEK, S_4: `{"timeStamp":"2026-12-20T12:00:00Z","value":52}` |

### 1b. Astronomisch getij ver vooruit: RWS Waterwebservices

| | |
|---|---|
| Eigenaar | Rijkswaterstaat |
| URL | `https://ddapi20-waterwebservices.rijkswaterstaat.nl/ONLINEWAARNEMINGENSERVICES/OphalenWaarnemingen` (POST; `WATHTE`, `ProcesType: astronomisch`) |
| Formaat | JSON; `WaarnemingenLijst[].MetingenLijst[] = {Tijdstip, Meetwaarde.Waarde_Numeriek (cm NAP)}`, stap 10 min |
| Dekking | de 15 getijstations van de tool (KEIZ heet hier `hank.bergschemaas`); per kalenderjaar, op 12-12-2026 tot en met 31-12-2027 (lokale tijd) |
| Verversing | `npm run getij` (`beheer/haal_getij.mjs`) → `data/getij/JJJJ-MM.json` en `index.json`; opnieuw draaien zodra RWS het volgende jaar publiceert |
| Toegang | zonder account, geen CORS: daarom vooraf opgehaald en als bestand bij de pagina |
| Licentie | open data van Rijkswaterstaat (CC0) |
| Betrouwbaarheid | gelijk aan `S_4` waar beide iets geven (85.603 waarden vergeleken); zonder wind en rivierafvoer |
| Voorbeeld | `hoekvanholland`, 20-12-2026: 145 waarden, alle gelijk aan `S_4` |

## 2. Stroming en waterstand per rivierkilometer: RWS-model Rijn-Maasmonding (Matroos)

| | |
|---|---|
| Eigenaar | Rijkswaterstaat (operationeel model RMM, `fews_rmm_km`) |
| URL | `https://noos.matroos.rws.nl/direct/get_netcdf.php?database=maps1d&source=fews_rmm_km&zip=1` |
| Formaat | zip met NetCDF (CDF-1): 617 rekenpunten (`node_id`, `nodenames`, `lat`, `lon`), `waterlevel` (m NAP), `velocity` (m/s, positief richting oplopende km), `discharge`; stap 10 min |
| Dekking | Nieuwe Waterweg, Nieuwe Maas, Hollandsche IJssel, Lek tot Hagestein, Noord, Oude Maas, Dordtsche Kil, Merwedes, Biesbosch, Amer, Hollandsch Diep, Haringvliet, Spui; ~7 dagen vooruit. **Niet:** Lek boven Hagestein, kanalen |
| Verversing | nieuwe run elke 6 uur |
| Toegang | geen CORS → `beheer/haal_rmm.mjs` maakt `data/rmm.json` (alleen de 498 stroom- en 96 waterstandspunten die het netwerk gebruikt, Int16 in base64, ~0,9 MB); de workflow `.github/workflows/pages.yml` haalt elke 3 uur de nieuwste run op en publiceert die met de site (niet in git; de versie in git is de terugvaloptie) |
| Licentie | open data van Rijkswaterstaat (CC0) |
| Betrouwbaarheid | modelverwachting: goed voor getij en afvoer zoals verwacht; afwijkingen bij storm en sterke afvoerveranderingen. Hetzelfde model via RWsOS (`sourceName=fews_rmm_km`) kost ~30 s per punt en is daarom niet bruikbaar in de browser. |
| Voorbeeld | run `analysis_time` 2026-12-05T18:00:00Z, opgehaald 2026-12-05T21:21:20Z, eerste tijdstip 2026-12-05T18:00Z, tot 2026-12-12T18:00Z |

**Stadshavens Rotterdam** (Leuvehaven t/m Boerengat): geen rekenpunt in het model en geen andere bron met stroomsnelheden gevonden
(12-12-2026). De tool neemt de stroom van Nieuwe Maas km 1000 over; dat is een aanname, niet getoetst.

### Bovenrivieren: RWS-modellen Maas en Rijn (Matroos, sinds 12-12-2026)

| | |
|---|---|
| Eigenaar | Rijkswaterstaat (`fews_riv_maas_km`, `fews_riv_rijn_km`) |
| URL | `https://noos.matroos.rws.nl/direct/get_netcdf.php?database=maps1d&source=fews_riv_maas_km&zip=1` (en `source=fews_riv_rijn_km`) |
| Formaat | als hierboven; stap 1 uur, omgerekend naar het raster van de Rijn-Maasmonding (`beheer/lib/riv.mjs`); id's met prefix `R_` |
| Dekking | Maas, Boven-Rijn, Waal, Pannerdensch Kanaal, Nederrijn, Lek boven Hagestein, IJssel; ongeveer 5 dagen vooruit, daarna geen stroom |
| Toegang en licentie | als hierboven; in `data/rmm.json`, open data (CC0) |
| Voorbeeld | opgehaald 2026-12-12T16:26Z met de run Rijn-Maasmonding van 2026-12-12T11:00Z; reeksen tot 2026-12-17T06:00Z |

## 3. Vaarwegen, bruggen, sluizen, bedientijden: vaarweginformatie.nl (FIS-dataservice)

| | |
|---|---|
| Eigenaar | Rijkswaterstaat, Vaarweg Informatie Nederland (FIS) |
| URL | `https://www.vaarweginformatie.nl/wfswms/dataservice/1.3/{geogeneratie}/{type}?offset=&count=` (geogeneratie 5012) |
| Formaat | JSON per objecttype: `fairway`, `bridge`, `opening`, `lock`, `chamber`, `operatingtimes`, `radiocallinpoint`, `touristharbour`, `vinharbour`, `berth`, `maximumdimensions`, `fairwaydepth`, `kilometermark`, `administration`, `section`, `vtssector` |
| Dekking | heel Nederland; gebruikt binnen lon 3,95–5,50 / lat 51,60–52,12 |
| Verversing | nieuwe geogeneratie ongeveer per week; ophalen met `npm run vin`, daarna `node beheer/maak_netwerk.mjs` |
| Toegang | geen CORS → statisch in `gegevens/netwerk.json` (984 knopen, 1074 takken, 548 bruggen, 75 sluizen, 187 bedientijden, 418 havens: 214 jachthavens, 7 havens, 197 ligplaatsen) |
| Licentie | open data van Rijkswaterstaat (CC0) |
| Betrouwbaarheid | doorvaarthoogtes zijn de officiële gegevens (onderkant brug t.o.v. NAP of kanaalpeil); sommige bruggen hebben geen hoogte of geen referentievlak → de tool meldt "onbekend, zelf controleren". Voormelding staat alleen in vrije tekst (`Note`) en wordt daaruit gelezen. Stremmingen (berichten aan de scheepvaart) zijn niet gekoppeld: de NtS-API (`/frp/api/messages/nts/summaries`) vraagt een datumformaat dat niet gevonden is (open punt); stremmingen voer je zelf in. |
| Voorbeeld | publicatie 2026-12-03T12:32Z, opgehaald 2026-12-05T20:55Z. Algerabrug over de sluis (VIN 4913): beweegbaar (BC), onderkant dicht 7,11 m NAP, breedte 23,5 m, tel. 088-7974990, bedientijden 43066 |

## 4. Wind: Open-Meteo

| | |
|---|---|
| Eigenaar | Open-Meteo |
| URL | `https://api.open-meteo.com/v1/forecast?latitude=…&longitude=…&hourly=wind_speed_10m,wind_gusts_10m,wind_direction_10m&wind_speed_unit=kn` |
| Formaat | JSON, per uur |
| Dekking | wereldwijd; gebruikt op open water (Haringvliet, Hollandsch Diep, Nieuwe Waterweg, Spui, Dordtsche Kil, Amer), 7 dagen |
| Verversing | elk uur |
| Toegang | in de browser (CORS open), zonder account; alleen opgehaald als de route over open water gaat |
| Licentie | CC BY 4.0 (bronvermelding op de pagina) |
| Betrouwbaarheid | modelverwachting (ICON/ECMWF e.a.), alleen als waarschuwing (≥ 5 Bft), niet in de vaartijd verwerkt |
| Voorbeeld | 51,80 N 4,30 E, 2026-12-05T00:00Z: 3,1 kn |

## 5. Kaart

| | |
|---|---|
| Eigenaar | Esri (World Topo Map); sinds 08-12-2026 geen luchtfoto en geen OpenSeaMap-laag meer (alleen de kaart) |
| URL | `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}` |
| Licentie | © Esri; kaartbibliotheek Leaflet (BSD-2, inline) |
| Betrouwbaarheid | alleen ondergrond; niet voor navigatie |

## 6. Privé-laag: NLTides (alleen thuisgebruik)

| | |
|---|---|
| Eigenaar | Dienst der Hydrografie (HP33D / NLTides) — **licentie**, niet openbaar |
| Formaat | NLTides-export (File → Export): XML per punt, `<ID>`, `<Lat>`, `<Lon>`, `<TimeZone>MET</TimeZone>`, per `<Rate>`: `<Time>d-m-jjjj uu:mm</Time>` (MET = UTC+1, geen zomertijd), `<Speed>` in **m/s**, `<Bearing>` in graden (waarheen) |
| Gebruik | alleen in `lokaal/rijnmond/` (niet in git). `npm run nltides` maakt er een privé-bestand van met een fasetabel t.o.v. HW Hoek van Holland (stroomatlas-methode); de pagina laadt het via *Schip → Eigen stroomgegevens laden* en bewaart het alleen in die browser |
| Test | met een verzonnen bestand in hetzelfde formaat: `tests/voorbeeld_nltides/VOORBEELD01.xml` (`beheer/maak_voorbeeld_nltides.mjs`) |
| Betrouwbaarheid | astronomische stroom (zonder afvoer en wind); in de tool alleen gebruikt waar de RWS-verwachting niets geeft |

## 7. Havens en ligplaatsen met maximale lengte: VIN en OpenStreetMap (versie 1.1)

| | |
|---|---|
| Doel | havenlijst filteren op de lengte van het schip (ONTWERP §4, besluit 06-12-2026; geen wateralmanak) |
| VIN | `touristharbour` (jachthavens), `vinharbour` (havens; maximale lengte soms in de toelichting `Note`, "Maximale lengte … m"), `berth` (ligplaatsen: `MaximalShipLength`, `Length`, `Category` zoals `OVERNIGHT_ACCOMODATION`). Havens en ligplaatsen alleen als ze voor de pleziervaart zijn (naam of toelichting: jacht, passanten, WSV, watersport, recreatie, stads-/gemeentehaven, binnen-/buitenhaven, vluchthaven) of een overnachtingsplaats |
| OpenStreetMap | Overpass API (`overpass-api.de`, terugval `overpass.kumi.systems`, `overpass.private.coffee`): `leisure=marina`, `harbour=*`, `seamark:type=harbour`, `mooring=*` in het kader; tag `maxlength` (m) gekoppeld aan een haven binnen 300 m |
| Ophalen | `npm run vin` (`beheer/haal_vin.mjs`, `beheer/haal_osm_havens.mjs`, dan `beheer/maak_netwerk.mjs`); statisch in `gegevens/netwerk.json` |
| Licentie | VIN: open data (CC0). OpenStreetMap: © OpenStreetMap-bijdragers, **ODbL 1.0** (bronvermelding op de pagina en hier) |
| Dekking | 418 havens, waarvan 19 met bekende maximale lengte (11 uit VIN, 8 uit OSM). Overpass gaf 1621 objecten, 6 met `maxlength` |
| Betrouwbaarheid | dun: de meeste havens hebben geen bekende maximale lengte. Aanname (VOORTGANG): onbekend = jachthaven tot 20 m; overige havens en ligplaatsen altijd tonen ("zelf controleren") |
| Voorbeeld | Overpass opgehaald 2026-12-06T10:34:56Z; netwerk gemaakt 2026-12-06T10:35:18Z |

## 8. Stroomatlas Rijnmond (eigen bewerking van RWS-gegevens, versie 1.2)

Stroomatlas Rijnmond: afgeleid uit RWS-modelruns Rijn-Maasmonding (Matroos, `fews_rmm_km`, periode 15-11-2026 – 6-12-2026),
met het astronomisch getij van Hoek van Holland (RWS, RWsOS S_4). Rekenwijze als de getijstroomatlas HP33 (Dienst der
Hydrografie); correcties bepaald door vergelijking met HP33D. Geen gegevens uit HP33/HP33D opgenomen.

| | |
|---|---|
| Doel | stroom na het einde van de RWS-verwachting (ongeveer 7 dagen vooruit): vertrekvensters weken vooruit |
| Bronnen | alle runs van `fews_rmm_km` in de periode via `get_anal_times.php?database=maps1d&source=fews_rmm_km&tstart=…&tstop=…` en `get_netcdf.php?database=maps1d&source=fews_rmm_km&analysis=<JJJJMMDDuumm>&zip=1` (Matroos levert soms een eerdere run dan gevraagd; de echte `analysis_time` staat in het bestand); HW Hoek van Holland uit RWsOS `HOEK`, `S_4`, `WT` |
| Maken | `npm run atlas:maak` (`atlas/verzamel.mjs`: runs naar de lokale map `lokaal/rijnmond/atlas/runs/`, per run de eerste 12 uur; `atlas/maak.mjs`: doorlopende reeks, jongste run wint, alleen het analysedeel; kleinste-kwadratenfit per rekenpunt) → `gegevens/atlas.json` (~30 kB, statisch in de pagina) |
| Inhoud | 125 rekenpunten: Nieuwe Maas km 990–1013, Oude Maas 977–1006, Noord 977–984, Dordtsche Kil 980–988, Hollandsche IJssel 15–19 (rivieren); Nieuwe Waterweg 1014–1033 en Maasmond 1034–1035; Hartelkanaal 1–20; Spui 997–1003. Per punt 13 uren (HW−6 … HW+6 Hoek van Holland) × doodtij en springtij, cm/s langs de as (+ = richting oplopende km) |
| Regels | uren t.o.v. het dichtstbijzijnde HW Hoek van Holland (astronomisch; maximum per getij, parabool door 3 punten), afgekapt op ±6 h; lineair tussen de uren; weging spring/doodtij naar de ouderdom van het getij (springtij 2,35 d na nieuwe/volle maan, lineair); zie `bron/kern/45_atlas.js` |
| Correctie | per groep, bij het gebruik: stroom = factor × tabel(t − verschuiving). Rivieren +30 min, ×1,2; Nieuwe Waterweg/Maasmond +45 min, ×1,4; Hartelkanaal +45 min, ×1,2; Spui +45 min, ×1,4 (besluit Arjen 07-12-2026) |
| Licentie | RWS open data (CC0); de bewerking valt onder de licentie van deze repo |
| Betrouwbaarheid | rivieren goed: vergeleken met de officiële stroomatlas ongeveer 0,2 kn (mediaan), kentering binnen enkele minuten (mediaan); Nieuwe Waterweg/Maasmond, Hartelkanaal en Spui grove schatting (0,5–1 kn, kentering tot een uur): de pagina meldt dat. Geen rivierafvoer en geen wind (afvoer is een open punt) |
| Voorbeeld | `NM_1000.00` (Nieuwe Maas km 1000), atlas gemaakt 2026-12-07 uit 95 runs 2026-11-15T07:00Z – 2026-12-06T18:00Z |
