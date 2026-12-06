# Vertrektool Rijnmond – ontwerp

*Opgesteld 05-12-2026 · bijgewerkt 05-12-2026 (marge onder bruggen 0; planningsstand; stroomatlas via NLTides; opbouw voor gebruik door anderen; twee lijnen: thuisversie met NLTides en eigen open stroomatlas) · status: ontwerp, nog niet gebouwd · bronnen nog te toetsen in fase 1*

---

## 1. Doel
Een webpagina (GitHub Pages) die voor een schip berekent **wanneer je het best vertrekt en wanneer je aankomt**, op de rivieren en kanalen rond Rotterdam. Het model rekent met getij, rivierafvoer, stroming, waterstand en bruggen en sluizen (doorvaarthoogte, bedientijden, stremmingen). Het is generiek: ook buren en andere schippers kunnen hun eigen schip invoeren.

Aanleiding: vertrek vanuit een ligplaats in de Leuvehaven (Rotterdam) richting zee of het binnenland. De Nieuwe Leuvebrug is bij een doorvaarthoogte van 4,60 m niet altijd te passeren, en de terugreis heeft dezelfde vragen.

## 2. Werkwijze
- **Ontwerp en besluiten** in het Claude-project. Dit document is de basis.
- **Bouwen** in Claude Code op de eigen pc, in de repo `navigation`, submap `rijnmond`. Daar staan ook dit ontwerp (`docs/ONTWERP.md`), een `CLAUDE.md` met de vaste uitgangspunten en de scheepsbestanden.
- **Data ophalen** gebeurt op de eigen pc of via GitHub.
- **Twee lijnen (besluit Arjen, 05-12-2026):**
  1. **Thuisversie:** de passagetool met ingebouwde stroomatlas uit NLTides, **alleen voor thuisgebruik door Arjen en Hanneke** (§6b).
  2. **Eigen open stroomatlas:** zelf bouwen uit openbare RWS-gegevens, net zo lang tot die overeenkomt met NLTides (§6d). Is lijn 2 goedgekeurd, dan **gaan de lijnen samen**: de eigen atlas vervangt NLTides ook in de thuisversie, en er is nog één openbare versie voor iedereen. NLTides blijft daarna alleen als controle.
- **Opbouw voor gebruik door anderen:** de code is van begin af aan geschikt voor buren en andere schippers (schip invoeren, delen, uitleg). De openbare pagina bevat alleen open gegevens.
- **Terugkoppeling:** uitkomsten en nieuwe kennis gaan terug naar het Claude-project (via `RAPPORT.md`). Daarna volgt het volgende besluit.
- **Vaste uitgangspunten:**
  - knopen, kilometers langs de vaarweg en zeemijlen waar dat gebruikelijk is;
  - hoogtes in NAP;
  - lokale tijd;
  - bij elke waarde de bron en de tijdstempel, en of het een verwachting of astronomisch is;
  - de openbare versie bevat geen scheepsnamen.

## 3. Gebied

### 3a. Getijgebied (kern)
De grenzen:
- **Zee:** de pieren van Hoek van Holland.
- **Hollandse IJssel:** sluizen bij Gouda.
- **Lek:** Vreeswijk en Hagestein.
- **Spui:** waar het uitkomt op het Haringvliet.
- **Boven-Merwede:** Gorinchem.
- **Hollands Diep:** Moerdijk.
- **Biesbosch:** met de Brabantse Biesbosch erbij.
- **Amer:** Keizersveer (voorstel, nog bevestigen).

Rond Dordrecht vormen de Noord, Oude Maas, Dordtsche Kil en Merwedes een netwerk met meerdere routes.

### 3b. Aanvoerroutes (vaarwegen buiten het getijgebied)
Hiermee kun je ook buiten het getijgebied vertrekken en de hele reis laten doorrekenen (bijvoorbeeld Eiland van Maurik → Leuvehaven op één dag).

| Versie | Vaarwegen |
|---|---|
| 1 | getijgebied + Lek/Nederrijn tot Amerongen (met Maurik) + Merwedekanaal (Gorinchem – Vreeswijk) + Haringvliet (Spui – Hellevoetsluis) |
| 2 | Amsterdam via het Amsterdam-Rijnkanaal (vanaf de Lek en de Waal) en via de staande-mastroute (Gouda – Haarlem – Amsterdam, met nachtkonvooi) · Leiden via Den Haag en Delft (Vliet, Schie, Parksluizen) en via Alphen aan den Rijn (Gouwe) · Zeeland: Volkerak- en Krammersluizen, Oosterschelde, Bruinisse · Breda via de Mark (en het Markkanaal) · Den Bosch via de Maas en de Dieze · Waal tot Tiel · Maas tot Lith |
| 3 | Antwerpen via de Schelde-Rijnverbinding (Belgisch deel) |

Het ontwerp is meteen bedoeld voor alle drie de versies; latere versies voegen alleen vaarwegen en gegevens toe.

### 3c. Poorten en eigen aanloop
- **Poorten** zijn de ingangen aan de rand van het netwerk: Hoek van Holland, sluizen, Parksluizen, enzovoort. Bij een poort met een sluis tellen de bedientijden mee.
- **Eigen aanloop:** voor een vertrek buiten het netwerk kies je de poort waar je binnenkomt en geef je zelf de verwachte aankomsttijd daar op.
- Een locatie buiten het netwerk geeft een melding met de dichtstbijzijnde poort.

## 4. Netwerk
- **Bron:** het vaarwegennetwerk van vaarweginformatie.nl (VIN-database van RWS): vaarweglijnen, bruggen (met hoogte t.o.v. NAP en doorvaartopeningen), sluizen, bedientijden en beheerders. Het netwerk wordt dus niet met de hand getekend.
- **Knooppunten:** bruggen, sluizen, poorten, havens, splitsingen.
- **Havens:** een lijst per vaarweg met jachthavens en gemeentehavens, elk met een korte aanloop naar de vaarweg en, waar bekend, de **maximale scheepslengte** (en diepte). De lijst toont alleen havens die passen bij de lengte van het gekozen schip; schepen boven ~20 m zien vooral gemeentelijke havens en ligplaatsen voor grotere schepen (06-12). Bron uitzoeken (VIN, gemeenten, OpenStreetMap); geen wateralmanak (licentie). **Ligt een haven achter een sluis of brug, dan hoort die bij de aanloop** en wordt die bij elke reis gecontroleerd. Voorbeeld: de Kleine Parksluis met de vaste overspanning (relevant voor een schip met 2,60 m doorvaarthoogte).
- **Grootste werk:** de bedientijden van elke beheerder (RWS, provincies, gemeenten, havenbedrijf) omzetten naar rekenregels.

## 5. Bronnen (te toetsen in fase 1)

| Gegeven | Bron | Opmerking |
|---|---|---|
| Waterstand, afvoer, stroming in het getijgebied | RWsOS-API bron `fews_rmm_km` per rivierkilometer (CORS open, ~7 dagen vooruit; zie §6d), of Matroos `maps1d`, bron `fews_rmm_km_pk_bias` (reeks per rivierkilometer, RWS-model voor de Rijn-Maasmonding, bijgestuurd op metingen). Ophalen: `https://noos.matroos.rws.nl/direct/get_netcdf.php?database=maps1d&source=fews_rmm_km_pk_bias&zip=1`; analysetijden: `.../direct/get_anal_times.php?database=maps1d&source=...` | het modelgebied loopt tot Hagestein (Lek), Gouda (Hollandse IJssel), Tiel (Waal) en Lith (Maas). Daarna astronomisch |
| Waterstand en stroming op aanvoerroutes | Matroos `fews_riv_rijn_km` en `fews_riv_maas_km` + peil per stuwpand of kanaalpand | bij hoge afvoer: stuwen open, hogere waterstand, sterkere stroming |
| Gemeten waterstanden en astronomisch getij | RWS Waterwebservices / Waterinfo | voor "gemeten tot nu" en voor astronomisch na de verwachting |
| Astronomisch getij per station, weken tot jaren vooruit | RWS (Waterwebservices / Waterinfo), open data | o.a. Hoek van Holland, Maassluis, Vlaardingen, Rotterdam, Krimpen, Dordrecht, Spijkenisse; tussen de stations interpoleren |
| Astronomische stroming benedenrivieren (planningsstand) | Thuisversie: **NLTides (HP33D)** van de Dienst der Hydrografie (§6b, §6c). Openbare versie: eigen open stroomatlas uit RWS-gegevens (§6d). Per stroompunt een *Diamond*-tabel (HW−6 … HW+6 t.o.v. HW Hoek van Holland: richting, snelheid springtij en doodtij) en een export van voorspelde reeksen (File → Export, XML per punt) | NLTides alleen voor thuisgebruik (Arjen en Hanneke): zonder schriftelijke toestemming niet aan anderen beschikbaar stellen. Geldt bij gemiddelde rivierafvoer. Een astronomische RWS-berekening voor de benedenrivieren (zoals `dcsm7_astro` voor de kust) is niet gevonden (05-12-2026) |
| Oosterschelde (versie 2) | andere Matroos-bron of RWS-stations | buiten het model voor de Rijn-Maasmonding |
| België (versie 3) | Belgische bronnen (waterinfo.be, De Vlaamse Waterweg) | uitzoeken |
| Bruggen, sluizen, bedientijden | vaarweginformatie.nl (VIN) | Rotterdam: Besluit bedieningstijden bruggen en sluizen 2024 (gemeente). Nieuwe Leuvebrug: bediening op aanvraag met 30 min voormelding, met pauzes in de spits (versie 2007; nog nalezen in het besluit van 2024) |
| Stremmingen | berichten aan de scheepvaart via vaarweginformatie.nl; havenbedrijf Rotterdam | |
| Bijzondere regimes | gemeenteblad, waterschapsblad | voorbeeld: droogte 2026, Kleine Parksluis: één schutting heen en terug in het venster 8–11 uur na HW Rotterdam |
| Wind (alleen waarschuwingen) | Open-Meteo | open water: Haringvliet, Hollands Diep |
| Daglicht | eigen berekening (zonsopkomst/-ondergang) | |
| Bodem Biesbosch | RWS-bodemdata; kreken Brabantse Biesbosch nog uitzoeken | alleen hier telt diepgang mee |

Volgorde voor elke waarde: **gemeten tot nu → verwachting → astronomisch**.

## 6. Rekenregels

### Werkwijze van de tool (besluit Arjen, 06-12-2026; versie 1.1)
1. **Invoer:** de schipper kiest **de dag**, het **vertrekpunt** en de **bestemming** (uit de lijst of aangewezen op de kaart, §7), met het gekozen schip.
2. **Berekening:** de tool berekent de **gunstigste vertrekmomenten** op basis van stroom, doorvaarthoogte onder bruggen en bedientijden (en sluizen, stremmingen).
3. **Tijdvak:** vast **de gekozen dag ± 1 dag** (van 00:00 de dag ervoor tot 24:00 de dag erna). De gekozen dag kan ook weken vooruit liggen (§6a).
4. **Gunstige vertrekvensters:** in dat tijdvak zijn er meestal meerdere gunstige vertrekvensters (ongeveer één per getij). **Elk venster is 30 minuten breed** (bijv. 14:00–14:30) en heeft **zijn eigen route** (kan per venster verschillen, bijv. via de Noord of via de Oude Maas). De tool toont ze als lijst, met per venster de route, vertrek, aankomst, reistijd en de bruggen en sluizen die ertoe doen (§8); de kaart toont de route van het gekozen venster. **De schipper kiest er een.**
5. **Schuif op het gekozen vertrekmoment:** eerder of later vertrekken **in stappen van 15 minuten**, met direct het effect op aankomst, reistijd, stroom en bruggen en sluizen (past/opening nodig, speling).

- **Vaartijd per stuk vaarweg** = afstand / (snelheid door het water ± stroomcomponent langs de vaarweg). De pagina rekent in kleine tijdstappen langs de route.
- **Brug:** vrije hoogte = onderkant brug (NAP) − waterstand ter plekke (NAP). Het schip past als de vrije hoogte ≥ doorvaarthoogte. **Er zit geen marge in de berekening (marge = 0).** De pagina toont altijd hoeveel ruimte er over is; de schipper bepaalt zelf hoe hij daarmee omgaat. Past het niet, dan: wachten tot het past, of een opening binnen de bedientijd (rekening houdend met de voormelding). Het model kiest het snelste.
- **Sluis:** bedientijden + een gemiddelde schut- en wachttijd per sluis; **kolklengte en -breedte tegen lengte en breedte van het schip** (06-12).
- **Regimes met getij:** bedientijden of schutvensters die gelden ten opzichte van hoogwater bij een station kunnen als regel worden opgegeven.
- **Blokbediening** (staande-mastroute) en **nachtkonvooi** (Amsterdam): bruggen die samen opengaan, als één geheel met vaste tijden.
- **Seizoen:** zomer- en winterbedientijden.
- **Stremmingen:** een brug of sluis is in die periode dicht, of gestremd voor recreatievaart.
- **Diepgang:** alleen in de Biesbosch.
- **Routekeuze:** het model kiest de snelste route die het schip kan varen (doorvaarthoogte, diepgang). Een schip met mast naar Amsterdam gaat zo vanzelf via de staande-mastroute. Een vaste route (via ...) kan ook worden opgegeven.
- **Twee manieren van rekenen:** (1) vertrektijd → verwachte aankomst; (2) aankomen vóór ... → laatste vertrektijd.
- **Overnachten onderweg** (meerdaagse reis) hoort bij versie 2.

### 6a. Planningsstand (weken vooruit)
- Voor de voorbereiding: weken vooruit zien welke dagen en vertrektijden handig of haalbaar zijn.
- **Dag kiezen (versie 1.1):** elke dag vooruit kan; berekend wordt die dag ± 1 dag, met de gunstige vertrekvensters daarin (zie Werkwijze, §6). De aparte kalender over weken vervalt.
- **Vooruit bekend:** astronomisch getij (RWS), bedientijden met seizoenen, geplande stremmingen, daglicht.
- **Vooruit onbekend:** rivierafvoer (scenario: standaard de huidige afvoer, of zelf laag, normaal of hoog kiezen), wind en opzet.
- **Stroming vooruit:** de eerste ~7 dagen uit de RWS-run per rivierkilometer (open). Daarna: in de thuisversie uit NLTides (§6b); in de openbare versie uit de eigen open stroomatlas zodra die is goedgekeurd (§6d), tot dan "niet beschikbaar".
- **Geen eigen stroommodel of stroomatlas** uit historische gegevens (besluit Arjen 05-12-2026).
- Alles in deze stand is gemarkeerd als "astronomisch + aanname afvoer". Komt de datum binnen het bereik van de verwachting, dan schakelt de pagina vanzelf over.

### 6c. Stroming vooruit volgens de stroomatlas-methode (bevestigd met NLTides, 05-12-2026)
NLTides werkt zoals de papieren stroomatlas ("Predictions are based on Hoek van Holland"):
1. Astronomisch HW en LW bij Hoek van Holland (RWS, open data, jaren vooruit; zelf het resultaat van de harmonische getijanalyse).
2. Tijd ten opzichte van HW Hoek van Holland bepalen.
3. Uit de *Diamond*-tabel van het stroompunt de richting en de snelheden bij springtij en doodtij voor de uren eromheen halen.
4. Interpoleren tussen doodtij en springtij naar het getijverschil bij Hoek van Holland op die dag, en tussen de uren.

Gezien in een proefexport (punt NLTR78, Nieuwe Maas bij Krimpen, 51,89494 N 4,59583 E): twee vaste richtingen (eb ~300°, vloed ~122°), kenteringen steeds 12,33 of 12,5 uur na elkaar (M2 met dagelijkse ongelijkheid), eb ~7,5 uur en vloed ~4,8 uur (gemiddelde rivierafvoer zit in de atlas).

**Gevolg:** per stroompunt is alleen de Diamond-tabel nodig (klein bestand). Daarmee rekent het model de stroom voor elke datum uit, ook na het jaar van de NLTides-editie. Een export van reeksen (één editie = één kalenderjaar) dient als controle of als terugval.

**Export uit NLTides (File → Export):** stroompunten kiezen, tijdstap in minuten, aantal dagen, doelmap. Uitvoer: XML per punt (`<ID>` bijv. NLTR78, `<Name>`, `<Lat>`, `<Lon>`, per `<Rate>`: `<Time>` in MET, `<Speed>` in **m/s** (niet in knopen; 0,823 m/s = 1,60 kn), `<Bearing>` in graden). Proefbestand: `lokaal/rijnmond/nltides_test/NLTR78_20261205.xml`.

### 6d. Eigen open stroomatlas (lijn 2)
- **Bron:** alleen open RWS-gegevens:
  - RWsOS-API (`https://rwsos.rws.nl/wb-api/dd/2.0/timeseries`, CORS open), bron `fews_rmm_km` (RWS-model Rijn-Maasmonding, 1D), per rivierkilometer (locatie-ID's als `matroos.NM_1000.00`): `waterlevel` (cm), `velocity` (m/s, teken = richting), `discharge`. Een run loopt ongeveer **7 dagen** vooruit (run van 05-12-2026 18 UTC tot 12-12-2026 18 UTC);
  - astronomisch getij Hoek van Holland (RWS, `S_4`), voor HW-tijden en getijverschil.
- **Methode (stroomatlas-methode, §6c):** per rivierkilometer uit de 7-daagse run de overdrachtstabel afleiden: per uur t.o.v. HW Hoek van Holland de stroom, met de schaling naar het getijverschil (doodtij–springtij). Weken vooruit rekenen met het astronomische HW en getijverschil van Hoek van Holland. Geen harmonische analyse per kilometer (7 dagen is daarvoor te kort) en geen archief van oude runs.
- **Harmonische afleiding (besluit Arjen, 06-12-2026):** doel is de harmonische (astronomische) stroom per rivierkilometer uit openbare data te herleiden tot rekenregels. Door elke RWS-run te bewaren ontstaat een doorlopende reeks; vanaf ~30 dagen is per kilometer een harmonische analyse mogelijk (componenten M2, S2, N2, K1, O1, M4, … plus de invloed van de rivierafvoer). Tot dan de overdrachtstabel t.o.v. HW Hoek van Holland. Beide worden getoetst tegen NLTides. Werk in een aparte sessie (`lokaal/rijnmond/atlas/OPDRACHT_ATLAS.md`).
- **Wat erin zit:** de rivierafvoer van die week (aanname: blijft gelijk; wordt vermeld) en het weer van die week (bij storm minder zuiver; wordt vermeld).
- **Toets tegen NLTides** (alleen intern, NLTides-waarden blijven in `lokaal/`): op de NLTides-stroompunten de eigen atlas vergelijken met de NLTides-export over dezelfde periode, en met de Diamond-tabellen.
- **Goedkeuring** (voorstel, gelijk aan de onzekerheid bij de Wadden): vectorverschil mediaan ≤ 0,3 kn en kentering binnen ±30 min op de punten langs de hoofdroutes. Pas na goedkeuring door Arjen gaat de eigen atlas in de openbare versie, met vermelding "eigen afleiding uit RWS-gegevens".
- **Terugval:** als de toets niet slaagt, eerst onderzoeken waarom (afvoer, wind, splitsingen bij Dordrecht); daarna eventueel de rekenregel uit de waterstanden (debiet uit berging) of zonder stroming na 7 dagen.

### 6b. Thuisversie: stroomatlas uit NLTides (alleen Arjen en Hanneke)
- **Gebruik:** alleen thuisgebruik door Arjen en Hanneke. De NLTides-gegevens gaan nooit naar GitHub, zitten niet in de openbare pagina en worden niet aan anderen gegeven.
- **Opslag:** de NLTides-export staat in `lokaal/rijnmond/nltides/` (in `.gitignore`). Een script maakt daar één privé-bestand van (Diamond-tabellen en/of reeksen per stroompunt, snelheid omgerekend van m/s naar kn).
- **Inladen:** de pagina heeft een (niet opvallende) functie "eigen stroomgegevens laden". Arjen en Hanneke laden het privé-bestand één keer per toestel in; het blijft in de browser van dat toestel, net als de scheepsgegevens. Zonder dat bestand werkt de pagina met de open bronnen.
- **Bijwerken:** elke nieuwe NLTides-editie (één kalenderjaar) opnieuw exporteren en het privé-bestand opnieuw maken.
- **Andere gegevens met licentie** (QuickTide) volgen dezelfde regel.

## 7. Schepen en gebruikers
- **Aanwijzen op de kaart (06-12):** vertrekpunt, bestemming en thuishaven ook op de kaart aanwijzen; het punt springt naar de dichtstbijzijnde vaarweg of haven.
- **Eerste bezoek:** schip invoeren met naam, **lengte en breedte** (06-12), doorvaarthoogte (eventueel met gestreken mast), diepgang, snelheid door het water (kn) en **thuishaven** (uit de lijst of op de kaart).
- **Volgende bezoeken:** alleen de naam in de keuzelijst, met een knop "schip bewerken". Meerdere schepen per gebruiker kan.
- **Opslag:** alleen op het eigen toestel (browser). De gegevens gaan nergens anders heen.
- **Deellink of QR-code:** om een schip naar een ander toestel over te zetten.
- **"Naar huis":** een vaste knop; de bestemming is de thuishaven. Ligt die buiten het netwerk (bijvoorbeeld achter de Parksluizen), dan rekent het model tot de poort, inclusief de bedientijden.
- **Locatie van de telefoon** (met toestemming, alleen terwijl de pagina open is, niets opslaan of versturen): "ik ben hier" als vertrekpunt (het punt springt naar de vaarweg), en onderweg opnieuw rekenen.

**Testschepen** (openbaar, zonder namen): `schepen/testschip_hoog.json` (4,60 m) en `schepen/testschip_laag.json` (2,60 m, thuishaven achter de Kleine Parksluis). De eigen schepen staan in `lokaal/rijnmond/` (root van de repo, staat in `.gitignore`) en gaan niet naar GitHub.

## 8. Uitvoer en presentatie
(⭐ = versie 1)
- ⭐ **Startscherm:** *Waarheen?* – *Naar huis* – *Ik ben hier*; schip al gekozen.
- ⭐ **Lijst gunstige vertrekvensters (versie 1.1):** vensters van 30 minuten in het tijdvak dag ± 1 dag, elk met de bijbehorende route; de schipper kiest er een en ziet die route op de kaart (§6, werkwijze punt 4).
- ⭐ **Schuif vertrektijd (versie 1.1):** eerder of later dan het gekozen vertrekmoment, per 15 minuten, met direct het effect.
- ⭐ **Vertrekgrafiek:** reistijd en aankomst tegen vertrektijd over het tijdvak dag ± 1 dag, met groene, oranje en rode banden en de gunstige vensters gemarkeerd.
- ⭐ **Dag kiezen:** elke dag, ook weken vooruit; berekend wordt die dag ± 1 dag (§6, §6a).
- ⭐ **Brugkaartje per brug op de route:** "past om 14:20, 18 cm ruimte" of "opening nodig: aanvragen vóór 13:50, telefoon of marifoonkanaal ...". **Brugregel (besluit Arjen, 06-12):** een brug wordt vermeld als er een opening nodig is, of als de **speling bij het hoogste water in het tijdvak minder dan 50 cm** is; dan staat de speling bij dat hoogwater erbij. Bruggen met 50 cm of meer speling bij dat hoogwater worden niet vermeld. Speling = onderkant brug − waterstand ter plekke − doorvaarthoogte.
- ⭐ **Reisplan als tijdlijn:** per traject km, tijden, stroom mee/tegen, bruggen en sluizen, uit te luisteren marifoonkanalen.
- ⭐ **Kaart:** route in kleur (groen stroom mee, rood tegen), bruggen en sluizen als groene, oranje of rode iconen, tijdschuif zoals de getijkaart.
- **Daglicht:** melding bij varen in het donker.
- **Wat als:** schuif voor snelheid (±1 kn).
- **Snelheid invoeren** in kn of km/h; het model rekent in knopen (06-12).
- **Waarschuwingen:** hoge afvoer, harde wind op open water, stremming op de route.
- **Herinnering in de agenda (.ics):** vertrek en "opening aanvragen om ...".
- **Reis delen** via een link.
- **Groot en contrastrijk**, leesbaar in de zon.
- **Nederlands en Engels.**

## 9. Uitvoering
- **Hosting:** GitHub Pages, repo `navigation`, submap `rijnmond`, volgens de conventies van de repo: één zelfstandige `index.html` (alles inline), huisstijl *Navigation*, opbouw zoals `wedstrijden/` (bron, build, test). Uitzonderingen: service worker + manifest voor werken zonder internet, en data-JSON in `rijnmond/data/` als de browser de bronnen niet zelf kan aanspreken.
- **Data verversen:** eerst testen of de pagina zelf Matroos en vaarweginformatie kan aanspreken. Zo niet, dan haalt een geplande GitHub Action elke paar uur de data op en zet die als JSON in de repo.
- ⭐ **Werkt ook zonder internet:** te installeren op het beginscherm van de iPhone, met de laatst opgehaalde data.
- ⭐ **Versheid zichtbaar:** bijvoorbeeld "data van 06:10, verwachting tot ma 18:00, daarna astronomisch".
- **Vaste testreizen,** zoals Leuvehaven → Gouda en Maurik → Leuvehaven, na elke wijziging aan het model.
- **Toetsen achteraf:** GPX van een gevaren reis vergelijken met de berekening.
- **Disclaimer:** de pagina is een hulpmiddel; de officiële berichten aan de scheepvaart gaan voor.
- **Bronvermelding (eis van Arjen, 05-12-2026):** de pagina heeft een vast onderdeel *Bronnen* en bij elke getoonde waarde de bron. Per bron: naam, eigenaar, link, licentie of gebruiksvoorwaarden, en de tijdstempel van de opgehaalde of ingeladen gegevens. Minimaal:
  - Rijkswaterstaat: Waterinfo / Waterwebservices (gemeten en astronomisch), Matroos (verwachting per rivierkilometer, met analysetijd van de modelrun), vaarweginformatie.nl (VIN: bruggen, sluizen, bedientijden; berichten aan de scheepvaart);
  - gemeente Rotterdam en andere beheerders: bedieningsbesluiten (met datum en vindplaats);
  - Havenbedrijf Rotterdam, als die bron wordt gebruikt;
  - Dienst der Hydrografie: "Stroomgegevens: NLTides (HP33D), editie …, © Dienst der Hydrografie", alleen in de thuisversie (als het privé-bestand is ingeladen);
  - eigen open stroomatlas: "afgeleid uit RWS `fews_rmm_km` (run …) en astronomisch getij Hoek van Holland";
  - Open-Meteo (CC BY 4.0, naamsvermelding verplicht) en de KNMI/ECMWF-modellen;
  - kaartondergrond (bijv. © OpenStreetMap-bijdragers, ODbL), als die wordt gebruikt.
  Controleer per bron de actuele licentie en de vereiste vermelding en leg die vast in `docs/BRONNEN.md`.

## 10. Fasering
1. **Fase 1 – bronnen en betrouwbaarheid:**
   - proef met de Matroos-reeks per rivierkilometer;
   - VIN-netwerk met bruggen (NAP-hoogtes), sluizen en bedientijden;
   - stremmingen;
   - bodem Biesbosch;
   - astronomisch getij per station (RWS);
   - stroompunten van NLTides in het gebied (welke ID's, hoeveel), en de volledige export voor de thuisversie (handeling van Arjen in NLTides);
   - toets van de stroomatlas-methode (§6c): stroom zelf uitrekenen uit Diamond-tabel + astronomisch HW/LW Hoek van Holland (RWS) en vergelijken met de NLTides-export;
   - kan de pagina zelf ophalen, of is een GitHub Action nodig.
2. **Fase 2 – rekenmodel:** netwerk, scheepsbestand, vaartijd per mogelijke vertrektijd, bruggen en sluizen, routekeuze, terugreis.
3. **Fase 3 – HTML:** de pagina met kaart, grafiek, tijdlijn en schip invoeren; thuisversie met NLTides-privébestand.
4. **Fase 4 – eigen open stroomatlas (lijn 2, §6d):** afleiden, toetsen tegen NLTides, rapporteren; openbaar pas na goedkeuring.

Daarna volgen de versies 1 → 2 → 3 (aanvoerroutes).

## 11. Open punten
- Snelheid door het water van de eigen schepen.
- Diepgang van de eigen schepen (voor de Biesbosch).
- Grens op de Amer: Keizersveer?
- Bedientijden Nieuwe Leuvebrug en Kleine Parksluis nalezen in het besluit van 2024.
- Toestemming Dienst der Hydrografie (optioneel): alleen nodig als NLTides-gegevens ooit in de openbare versie zouden komen. Met lijn 2 is dat niet nodig.
- Vraag aan RWS (optioneel): bestaat er een astronomische berekening voor de Rijn-Maasmonding, zoals `dcsm7_astro` voor de kust?

## Ideeën – later
- GPS-snelheid over de grond gebruiken om de opgegeven snelheid van het schip te controleren.
