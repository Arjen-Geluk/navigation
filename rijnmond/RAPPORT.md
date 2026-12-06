# Rapport – Vertrektool Rijnmond, versie 1

Stand 6 december 2026. Branch `rijnmond` (vanaf `main`), na akkoord gepusht; nog niet samengevoegd in `main`.

## 1. Wat er gebouwd is

**Pagina** `rijnmond/index.html`: één zelfstandig bestand (1,3 MB, alles inline: huisstijl, Leaflet, netwerk, rekenkern),
plus `sw.js`, `manifest.webmanifest` en `data/rmm.json` (de uitzonderingen uit het ontwerp). Licht en donker thema, NL en EN,
basislettergrootte 16 px. Tabbladen:

- **Reis** (startscherm): Naar huis, Ik ben hier (locatie van de telefoon → dichtstbijzijnde punt op de vaarweg), van/naar
  (17 vaste plaatsen + 214 jachthavens uit VIN), *vertrek om* of *aankomen vóór* (→ laatste vertrektijd). Uitkomst: vertrek,
  aankomst, reistijd (met wachttijd), afstand, gemiddelde stroom mee/tegen, route en tot drie andere routes om te kiezen;
  waarschuwingen (onbekende bruggen, donker, geen stroomgegevens, wind op open water, gegevens zonder internet).
- **Vertrektijden**: grafiek met per kwartier (24 of 48 uur) de reistijd, groen/oranje/rood, klik = die vertrektijd kiezen.
- **Reisplan**: brugkaartjes (status in woorden, ruimte in cm met marge 0, vrije hoogte, waterstand met bron en soort,
  opening + aanvraagtijd met voormelding, VHF en telefoon) en de tijdlijn per vaarweg (km, stroom, VTS-kanaal, donker);
  agenda-herinnering (.ics) en reis delen (link).
- **Kaart**: route gekleurd naar stroom mee/tegen, bruggen en sluizen met statuskleur, tijdschuif met bootje.
- **Weken vooruit** (§6a): per dag de beste vertrektijd en het venster, 7/14/28 dagen; astronomisch getij wordt vooruit
  bijgehaald; dagen zonder stroomgegevens zijn oranje en gemeld.
- **Schip**: meerdere schepen, doorvaarthoogte (ook gestreken), diepgang, snelheid, thuishaven; alleen in de browser
  bewaard; deellink (gegevens in het #-deel). Stremmingen handmatig invoeren. *Eigen stroomgegevens laden* (§6b): NLTides-XML
  of het privé-bestand, alleen in deze browser.
- **Bronnen & uitleg**: versheid per station en per bron, bronvermelding met licentie en tijdstempel, uitleg.

**Rekenkern** `bron/kern/` (los te testen in Node): netwerk uit VIN, lokale tijd en feestdagen, bedientijden met
voormelding, waterstand (gemeten → verwachting → astronomisch), stroom (RWS-model → privé-laag → geen), tijdsafhankelijke
Dijkstra met bruggen, sluizen, diepgang (Biesbosch) en stremmingen, alternatieven, vertrekreeks, laatste vertrek,
planningsdag, privé-laag (reeks en stroomatlas-fasetabel t.o.v. HW Hoek van Holland). Eén route kost 10–35 ms.

**Beheer**: `npm run vin` (VIN ophalen), `node beheer/maak_netwerk.mjs`, `npm run rmm` (modelrun), `npm run nltides`
(privé-bestand), `npm run bouw` / `npm run controle`, `npm test`, `npm run toon`. De workflow
`.github/workflows/pages.yml` publiceert de hele site via GitHub Pages (Source: GitHub Actions) en haalt daarbij elke 3 uur de
nieuwste modelrun op; die komt alleen in de gepubliceerde site, niet in git.

## 2. Bronnen en betrouwbaarheid (details in `docs/BRONNEN.md`)

| Bron | Gebruik | Betrouwbaarheid |
|---|---|---|
| RWS Waterinfo (RWsOS): gemeten, eindverwachting, astronomisch, 16 stations | waterstand bij bruggen, Biesbosch, HW Hoek van Holland | hoog; Dordrecht gaf geen actuele meting |
| RWS-model Rijn-Maasmonding (Matroos, `fews_rmm_km`), 617 punten, ~7 dagen | stroming en waterstand per rivierkilometer | goed bij normale omstandigheden; modelverwachting, niet gemeten |
| vaarweginformatie.nl (FIS 1.3) | vaarwegen, bruggen, sluizen, bedientijden, VHF, havens, diepte | officieel; voormelding alleen als vrije tekst; enkele bruggen zonder hoogte of referentievlak |
| Open-Meteo | windwaarschuwing open water | modelverwachting, alleen als waarschuwing |
| NLTides (privé, licentie) | stroom waar het RWS-model niets heeft (Lek boven Hagestein) en na ~7 dagen | astronomisch; alleen thuisgebruik |

## 3. Aannames (volledig in `VOORTGANG.md`)

- Schut- en wachttijd per sluis 30 min; brugopening 5 min; voormelding uit de VIN-toelichting, anders 0.
- Bruggen t.o.v. kanaalpeil: water = kanaalpeil. NAP-bruggen zonder modelpunt of station: maatgevend hoogwater (veilige kant), gemarkeerd als *aanname*.
- Stroom alleen binnen 300 m van de rivieras van het model; havens, kanalen en stuwpanden stilstaand; Lek boven Hagestein: onbekend (0, gemeld).
- Stuwen Hagestein en Amerongen dicht, doorvaart via de sluis.
- Wachten bij een brug ≤ 18 uur, bij een sluis tot de volgende bediening (≤ 60 uur).
- Diepgang alleen in de Biesbosch: waterstand − ondiepste bodem (VIN), marge 0.
- Planningsstand: huidige afvoer, daglicht gaat voor, venster binnen 10% van de beste reistijd.

## 4. Open punten

1. **NLTides-export van Arjen nodig** voor de Lek Hagestein–Amerongen (coördinaten in `VOORTGANG.md`) en voor de toets van fase 4.
2. **Stremmingen**: de NtS-API van vaarweginformatie.nl werkt nog niet (datumformaat); nu handmatig.
3. ~~Repo-groei door de Action~~: opgelost (6-12-2026, keuze van Arjen): GitHub Pages publiceert via een Action, de modelrun komt niet in git.
4. Bedientijden Nieuwe Leuvebrug en Kleine Parksluis naast het Rotterdamse besluit van 2024 leggen.
5. Grens op de Amer (Keizersveer) en de ligging van Eiland van Maurik (bij benadering).
6. Snelheid en diepgang van de eigen schepen in `lokaal/rijnmond/` nalopen.
7. Design system: nieuwe kleuren toegevoegd; nieuwe componenten (brugkaartje, tijdlijn, kalender, vertrekgrafiek) nog niet.
8. Meldingen uit de rekenkern alleen in het Nederlands.

## 5. Testreizen (`npm test`, met `tests/momentopname.json`: RWS-run 5-12-2026 18 UTC)

Alle 12 tests slagen.

| # | Reis | Uitkomst |
|---|---|---|
| 1 | Leuvehaven → Gouda, testschip_hoog (4,60 m) | ma 7-12 09:00 → 12:01 (3 u 02); Nieuwe Leuvebrug en Algerabrug beoordeeld; zondag vertrek: wacht 16 u 50 op de Julianasluis (winter: zondag niet bediend) |
| 2 | Leuvehaven ⇄ Hoek van Holland | heen snelst 2 u 21 (+1,13 kn), traagst 4 u 01; terug snelst 2 u 17 (+1,67 kn), traagst 3 u 28 (−1,11 kn): met de stroom mee sneller |
| 3 | Eiland van Maurik → Leuvehaven | 7 u 49, sluis Hagestein 10:02 bediend, van peil naar getij |
| 4 | Leuvehaven → Dordrecht | via de Noord 2 u 35, via de Oude Maas 4 u 20 (alternatief) |
| 5 | testschip_laag (2,60 m) naar Coolhaven | Parkhavenbrug ruimte 192 cm (water −0,32 m NAP, verwachting); bij 4,40 m past hij ook |
| 6 | Aankomen vóór sluitingstijd | uiterlijk za 12-12 18:30 → laatste vertrek 15:40 (aankomst 18:23); 30 min later → pas ma 09:26 |
| 7 | Biesbosch, diepgang 1,90 m | kreek 6 uur open, 18 uur dicht (Otterkanaal 1,87 m om wo 08:51) |
| 8 | Brug zonder gegevens (Buizengatbrug) | "onbekend, zelf controleren" |
| P1–P4 | Privé-laag (verzonnen NLTides-XML) | m/s → kn en MET → UTC goed; stroom op de Lek boven Hagestein uit de privé-laag; Maurik → Leuvehaven 7 u 27 → 7 u 24; fasetabel geschaald naar het getijverschil |

Visueel gecontroleerd op 375 × 812 (licht en donker): startscherm, vertrekgrafiek, brugkaartjes, kaart, kalender, schip,
bronnen. Service worker en bewaarde omgeving (~1 MB) werken; de privé-laag laadt in de browser.

## 6. Voorstellen voor ontwerp en roadmap

- **Fase 4 (eigen open stroomatlas)** starten zodra de NLTides-punten er zijn: fasetabellen uit `fews_rmm_km` (zoals nu
  voor NLTides), toetsen per punt en per getijfase; daarmee ook stroom ná de 7 dagen van het model in de openbare versie.
- **NtS-stremmingen automatisch** zodra de API werkt; tot dan een link per kunstwerk naar de berichten.
- **Afvoerscenario's** (laag/normaal/hoog) in de planningsstand: nu rekent die met de huidige afvoer.
- **Lek boven Hagestein**: RWS `fews_riv_rijn_km` (locatiecodes zoeken) als open alternatief voor NLTides daar.
- **Ontwerp §8**: overweeg "Naar huis" standaard met de eigen locatie én de laatste vertrektijd vóór donker.

## 7. Versie 1.1 (6-12-2026)

Gebouwd volgens de besluiten van 06-12-2026 (ONTWERP §6 *Werkwijze*, §4, §7, §8):

- **Vertrekvensters:** dag kiezen → tijdvak dag ± 1 dag (00:00 de dag ervoor tot 24:00 de dag erna) → lijst van gunstige
  vensters van 30 min (één per getij, kortste reistijd binnen ±3 uur), elk met eigen route, status in woorden en alleen de
  bruggen en sluizen die ertoe doen. Kiezen → kaart, reisplan en vertrekgrafiek tonen de route van dat venster. De kalender
  *Weken vooruit* is weg; verder vooruit = een latere dag kiezen. *Aankomen vóór* blijft.
- **Schuif:** −15 / +15 min en een schuifbalk (±3 uur) met direct aankomst, reistijd, stroom, bruggen en sluizen; *wat als*
  snelheid ±1 kn.
- **Brugregel:** een brug alleen bij een opening (of wachten, of onbekend) of bij < 50 cm speling bij het hoogste water in
  het tijdvak; dan staat die speling bij dat hoogwater erbij. "N bruggen met 50 cm of meer speling niet vermeld."
- **Schip:** lengte en breedte; kolkmaat tegen het schip (past niet → andere route of geen route), breedte tegen de
  doorvaartopening; snelheid in kn of km/h (model rekent in kn).
- **Havens:** 418 (214 jachthavens, 7 havens, 197 ligplaatsen) uit VIN en OpenStreetMap; lijst per soort en gefilterd op
  lengte. Maximale lengte is maar bij 19 havens bekend (zie open punten).
- **Aanwijzen op de kaart:** vertrekpunt, bestemming en thuishaven; springt naar een haven binnen 500 m of naar de vaarweg.

Tests: 19 slagen (`npm test`), waarvan 7 nieuw in `tests/versie11.test.mjs`:

| # | Wat | Uitkomst |
|---|---|---|
| 9 | Tijdvak | ma 7-12 → zo 6-12 00:00 – wo 9-12 00:00 |
| 10 | Vensters Leuvehaven → Hoek van Holland | 6 vensters, één per getij, beste zo 6-12 17:00 (2 u 17); elk 30 min met eigen route |
| 11 | Route per venster, Leuvehaven → Dordrecht (testschip_laag) | 6 vensters met 3 verschillende routes |
| 12 | Schuif per 15 min | 16:00 → 18:00: aankomst 18:50 … 20:19; reistijd verandert direct |
| 13 | Brugregel Leuvehaven → Gouda | getoond: Nieuwe Leuvebrug (−123 cm bij HW di 8-12 15:20), Julianasluis; 5 bruggen verborgen (o.a. Van Brienenoordbrug, Algerabrug); opening altijd getoond |
| 14 | Havens op lengte | 418 havens; voor 12,5 m 413, voor 31,5 m 202; geen jachthaven zonder bekende lengte voor 31,5 m |
| 15 | Kolkmaat | 130 m lang: "Buitensluis Schiedam: schip past niet in de kolk (80 × 9 m)"; 15 m breed: "Regentessebrug: doorvaartopening te smal (13,5 m)" |

Visueel gecontroleerd op 375 × 812 en desktop: vensterlijst, schuif, vertrekgrafiek met vensters, kaart, aanwijzen, schip.
Design system: nieuw component *Vensterlijst*.

Voorstellen: maximale lengte uit de havenverordeningen van de grotere gemeenten halen (nu dun); de vensters per voorkeur
voor daglicht ordenen (nu op tijd, met "donker" erbij); de wat-als snelheid ook in de vertrekgrafiek.
