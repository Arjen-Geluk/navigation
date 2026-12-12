# Vaarwegen uit VIN: werkwijze

Dit document beschrijft hoe het vaarnetwerk van de Rijnmond Passage wordt opgehaald en gebouwd uit de
vaarweginformatie-dataservice van Rijkswaterstaat (VIN, FIS). Het is bedoeld als vaste werkwijze voor elke
navigatie-tool in dit repo (Rijnmond, Wadden getijkaart, en toekomstige tools). Wat hier staat, is een
samenvatting van de scripts in `rijnmond/beheer/`; de scripts zijn leidend.

## 1. Bron

| | |
|---|---|
| Eigenaar | Rijkswaterstaat, Vaarweg Informatie Nederland (FIS) |
| Basis-URL | `https://www.vaarweginformatie.nl/wfswms/dataservice/1.3/` |
| Actieve geogeneratie | `…/1.3/geogeneration` (JSON: `GeoGeneration`, `PublicationDate`). De geogeneratie verandert ongeveer wekelijks; een oude geogeneratie wordt ongeldig (5012 is in december 2026 vervallen, 5024 is actief). |
| Per objecttype | `…/1.3/{geogeneratie}/{type}?offset=&count=` (paginering, max. ~500 per verzoek) |
| Dekking | heel Nederland |
| Licentie | open data van Rijkswaterstaat (CC0) |
| Toegang | geen CORS: de browser kan de dienst niet zelf aanspreken. Daarom haalt een script de data op en wordt het resultaat statisch in de repo of in de pagina opgenomen. |

## 2. Objecttypen die we gebruiken

Velden zoals ze in de dienst voorkomen (dat is de volledige lijst per objecttype van geogeneratie 5024):

| type | velden die we gebruiken | voor |
|---|---|---|
| `fairway` | `Id`, `Name`, `Direction`, `FairwayNumber`, `Geometry`, `RouteId`, `RouteKmBegin`, `RouteKmEnd` | vaarwegvakken: de takken van het netwerk |
| `bridge` | `Name`, `Geometry`, `City`, `CanOpen`, `HasOpeningOnOtherFairway`, `IsRemoteControlled`, `NumberOfOpenings`, `Referencelevel`, `MhwReferenceLevel`, `FairwayId`, `FairwaySectionId`, `IsrsId` | bruggen |
| `opening` | `Name`, `Geometry`, `ParentId`, `HeightClosed`, `ClearanceHeightClosed`, `Number`, `Type`, `Width`, `Condition` | doorvaartopeningen van een brug |
| `lock` | `Name`, `Geometry`, `City`, `ReferenceLevelBeBu`, `ReferenceLevelBoBi`, `OperatingTimesId`, `NumberOfChambers`, `IsRemoteControlled` | sluizen |
| `chamber` | `Name`, `Number`, `GateWidth`, `Length`, `Note`, `SchutLengteEb`, `SillDepthBeBu`, `SillDepthBoBi`, `ParentId` | sluiskolken (lengte en breedte) |
| `operatingtimes` | `Name`, `Note`, `OperatingPeriods` (Start, End, Note) | bedientijden |
| `touristharbour` | `Name`, `Geometry`, `LongStayPlaces`, `ShortStayPlaces`, `SuppliesFuel` | jachthavens |
| `vinharbour` | `Name`, `Geometry`, `City`, `Note`, `UnLocationCode` | havens (maximale lengte soms in `Note`) |
| `berth` | `Name`, `Geometry`, `Category`, `Status`, `Note` | ligplaatsen |
| `maximumdimensions` | `Name`, `Geometry`, `GeneralDepth`, `RouteId` | maximale afmetingen per vak |
| `fairwaydepth` | `MinimalDepthLowerLimit`, `MinimalDepthUpperLimit`, `ReferenceLevel`, `Geometry` | vaarwegdiepte |
| `kilometermark` | `Name`, `Geometry`, `RouteId`, `NumberValue`, `Distance` | rivierkilometers |
| `section`, `administration`, `vtssector`, `radiocallinpoint` | zie het ophaalscript | vakindeling, beheerders, VTS-sectoren, meldpunten |

Let op: `Geometry` is een WKT-achtige tekst (`LINESTRING (lon lat, …)`, `POINT (lon lat)`), in WGS84.

## 3. Ophalen

```powershell
node beheer/haal_vin.mjs                 # kader van de Rijnmond-tool (versie 1)
node beheer/haal_vin.mjs --nederland     # heel Nederland → data/ruw/nederland/
node beheer/haal_vin.mjs --nederland fairway,bridge   # alleen deze typen
```

- Het script pakt zelf de actieve geogeneratie.
- Alleen objecten binnen het kader (`KADER` in het script) gaan naar het bestand. Objecten zonder geometrie
  (bedientijden, beheerders) blijven altijd.
- Het resultaat is `data/ruw/…/vin_<type>.json` met `bron`, `geogeneratie`, `publicatie`, `opgehaald`,
  `totaal` en `objecten`. Die map staat niet in git (ruwe data).
- Verzoeken lopen met beperkt parallelisme en herhalen bij fouten (`beheer/lib/net.mjs`).

## 4. Netwerk bouwen

```powershell
node beheer/maak_netwerk.mjs --nederland   # → gegevens/netwerk_nederland.json (lokaal; zie hieronder)
node beheer/maak_netwerk.mjs               # Rijnmond-kader → gegevens/netwerk.json
```

Het bouwscript maakt van de ruwe objecten één netwerk:

1. **Knopen:** begin- en eindpunten van de vaarwegvakken. Een vak dat midden op een ander vak uitkomt, knipt
   dat andere vak daar in tweeën. Punten binnen 30 m worden één knoop.
2. **Takken:** stukken vaarweg tussen de knopen, met lengte en een vereenvoudigde lijn.
3. **Kunstwerken:** bruggen (per doorvaartopening op de vaarweg) en sluizen (met kolken), op hun tak, op
   afstand vanaf het begin.
4. **Stroompunten:** een tak krijgt stroom van het dichtstbijzijnde rekenpunt als hij binnen 300 m van de rivieras van het
   model ligt en er ongeveer evenwijdig aan loopt (tot 1000 m als het punt naar hetzelfde water heet). Havens, voorhavens, sluizen,
   kanalen en andere stille zijwateren alleen van een punt in dat water zelf. Gaten op doorlopende vaarwegen worden gevuld uit de
   buren. Haal na een nieuw netwerk de modelrun opnieuw op (`npm run rmm`): `data/rmm.json` bevat alleen de gebruikte punten.
5. **Bodem:** alleen in de Biesbosch telt de diepte van `fairwaydepth`.
6. **Stuwen:** de knoop waar een bovenstroomse en een benedenstroomse stuw samenkomen.

### Zeevaarwegen

Het bouwscript laat vaarwegvakken op zee weg, op naam (`ZEE` in `maak_netwerk.mjs`): voorzorgsgebieden,
VSS-zones, vrije scheepvaartzones, twee-richtingroutes, DW-routes, Junction, Noordzee, NCP, Noord Hinder,
Rijnveld, Helmveld, Bruine Bank, Schouwenbank, Eurogeul, IJgeul, Oostgat. Geulen naar binnen (Maasgeul,
Westerschelde, Oosterschelde) blijven.

Dit is een filter op naam en dus onvolledig. Zeeachtige vakken met een gewone binnenwaternaam blijven staan
(bijvoorbeeld Vlissingen Rede, Zuidergat, Schenge, Springersdiep). Een echte scheiding op geografie vraagt
een kustlijn als toets (bijvoorbeeld COALNE uit de IENC-data, zie de `ienc`-skill). Dat is nog niet gebouwd.

## 5. Gebruik in de pagina

De pagina leest het netwerk als `gegevens/netwerk.json`. Bij een wijziging: `npm run bouw` in de tool, daarna
`npm test`, daarna `npm run controle` (privacy). Het landelijke netwerk van de Rijnmond-tool is ongeveer
4,6 MB; de pagina is 5,2 MB.

## 6. Verversen

1. `node beheer/haal_vin.mjs --nederland`
2. `node beheer/maak_netwerk.mjs --nederland`, dan het resultaat naar `gegevens/netwerk.json` kopiëren
3. `npm run rmm` en `npm run bouw`: de modelrun bevat alleen de rekenpunten die het netwerk gebruikt
4. Tests en privacycontrole draaien. Blijft een test rood, dan verschilt de nieuwe geogeneratie in een
   verwacht punt; eerst de oorzaak zoeken voordat je publiceert.

Een ververs-workflow in `.github/workflows/` is nog niet gebouwd (het ophalen vraagt geen sleutel, maar de
pagina blijft statisch tot de workflow er is).

## 7. Valkuilen

- **Geogeneratie vervalt.** Een oud nummer geeft "no longer active". Het script pakt de actieve, dus na een
  nieuwe run nooit een oud bestand mixen met een nieuw.
- **Doorvaarthoogte.** Een brug kan een hoogte hebben, of een referentievlak dat niet NAP is
  (`Referencelevel`, `MhwReferenceLevel`). Dan toont de tool "onbekend, zelf controleren".
- **Bedientijden in vrije tekst.** Aanvraagtermijnen, telefoonnummers en "op afroep" staan in `Note`, op
  drie niveaus (bediening, periode, regel). Lees ze op het openingsmoment, en knip zinnen niet na "tel.".
- **Lengte van havens** staat soms in `Note` ("Maximale lengte … m"). Ontbreekt die, dan telt de haven als
  onbekend.
- **Stroom ontbreekt buiten de rekengebieden.** VIN heeft geen stroom. Zonder RWS-model in de buurt is
  een route daar alleen een afstandsberekening met vaarsnelheid.
- **Namen zijn niet uniek.** Eén vaarweg heeft vaak meerdere vakken met dezelfde naam. Groepeer op naam met
  de dichtstbijzijnde tak per naam als je één keuze per vaarweg wilt tonen.
- **Een naam zegt niet genoeg.** Zoek op hele woorden: "Waal" vindt anders ook de Spiegelwaal, "Amer" ook de Amertak. Spelling
  verschilt per bron (Hollandsche / Hollandse IJssel, Neder-Rijn / Nederrijn).
- **Dichtbij is niet hetzelfde water.** Koppel je andere gegevens (stroom, waterstand) op afstand, sluit dan havens, voorhavens,
  kanalen en dode armen uit: die liggen vaak evenwijdig vlak naast de rivier.
- **Eerst namaken, dan wijzigen.** Draai het bouwscript ongewijzigd op de bewaarde ruwe gegevens en vergelijk met het bestaande
  netwerk. Is dat gelijk, dan komt elk verschil daarna van je wijziging (zo gedaan op 12-12-2026).

## 8. Licentie en privacy

VIN is open data (CC0). Bronvermelding op de pagina: "Vaarweginformatie.nl, Rijkswaterstaat (CC0)".
De gegevens bevatten geen persoonsgegevens, behalve zakelijke telefoonnummers van bedieningen; die staan
in de ruwe data, niet in de publieke pagina, tenzij ze in de bedientijden voorkomen.

## 9. Hergebruik voor andere tools

Geteld in geogeneratie 5024, met ruime kaders waar ook vasteland in valt:

| | Waddengebied en omgeving | IJsselmeergebied en omgeving |
|---|---|---|
| Sluizen | 96 | 64 |
| Bruggen | 1285 | 561 |
| Jachthavens | 211 | 244 |
| Vaarwegdiepten | 279 | 229 |

- **Getijkaart:** havens en sluizen met bedientijden (Lorentzsluizen, Harlingen). De diepte op het wad blijft uit de eigen bodemkaart komen.
- **Wedstrijden:** ligging, kolkmaten en bedientijden van sluizen (Krabbersgat, Houtrib). Finishlijnen en havenlichten blijven uit
  het reglement, de IENC en de betonning komen.
- **Polartool:** niets. Dit zijn mogelijkheden, nog geen plannen.


- De **ophaal- en bouwscripts** zijn los te gebruiken: kopieer `beheer/lib/net.mjs`, `haal_vin.mjs` en
  `maak_netwerk.mjs`, en wijzig `KADER` en de uitvoer.
- Het **netwerk** (knopen, takken, kunstwerken) is het gedeelde product. Een getijkaart die alleen de
  Waddenzee nodig heeft, kan het bestand filteren op `KADER`.
- De **zee-filter** is voor de Rijnmond-tool gemaakt. Een andere tool die het Wad gebruikt, moet die filter
  bewust aanpassen (de Waddenzee hoort wél bij het vaarwater).
