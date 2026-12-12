# Voortgang – Rijnmond Passage (voorheen Vertrektool Rijnmond)

## Stand
12-12-2026 (avond): **versie 1.8** (besluit Arjen; eerst als uitbreiding van 1.7 gebouwd): de vaarwegen van heel Nederland, zodat een reis ook van verder weg kan
beginnen of eindigen, en de stroom van de bovenrivieren. Beide zitten in het rekenmodel. 73 tests slagen, `npm run controle` slaagt.
Stroom per vaarweg (km in het netwerk, run 12-12):
- **RWS-verwachting en daarna de stroomatlas** (236 km): Nieuwe Waterweg, Nieuwe en Oude Maas, Noord, Dordtsche Kil, Lek tot
  Hagestein, Hollandsche IJssel, Merwedes, Hartelkanaal, Spui. De atlas loopt zover RWS het astronomisch getij geeft (nu t/m 31-12-2027).
- **Alleen RWS-verwachting Rijn-Maasmonding**, ongeveer 7 dagen (332 km): o.a. Hollandsch Diep, Haringvliet, Amer, Bergsche Maas.
- **Alleen RWS-verwachting Maas en Rijn**, ongeveer 5 dagen (438 km): Maas, Waal, Nederrijn, Lek boven Hagestein, IJssel.
- **Zonder stroom** (9842 km): kanalen, havens, vakken zonder rekenpunt.

## Volgende stap
1. **Testdatums**: de momentopname staat vast in git, dus de tests verlopen niet vanzelf; alleen bij een nieuwe momentopname moeten
   de datums mee. Koppel ze dan aan de run én aan de weekdag (tests 1, 6 en 22 rekenen met zaterdag, zondag en maandag).
   `reizen.test.mjs` en `schepen.test.mjs` gebruiken geen modelrun en hoeven niet mee.

09-12-2026 (avond): **versie 1.5**, gebruikersvragen (opdracht `lokaal/rijnmond/OPDRACHT_GEBRUIKERSVRAGEN.md`): reizen
bewaren (Mijn reizen), afdrukken/PDF, installeren als app met offline-melding, laatste invoer met dag en vertrek onthouden,
drie stukken Uitleg (zie *Gedaan*). 56 tests slagen, `npm run controle` slaagt.

09-12-2026: **afgerond** na de reeks van 08/09-12 (stromende lijntjes en HW/LW-lijnen op de kaart, tabblad Uitleg,
brugkaart met passagevenster en eerstvolgende passage, schrikhoogte stil/getij, kn of km/h, aanwijzen op de kaart en Mijn
plekken, havens eruit, uitleg bij geen route, vinkjes Schrikhoogte en Brugbediening); Uitleg bijgewerkt, lessen in
`CLAUDE.md`. 51 tests slagen, `npm run controle` slaagt.

08-12-2026 (later): Van huis, poorten in de keuzelijsten, laatst gebruikt, hoogte als beperkende factor (met stremming),
buurbruggen samen open, aanvragen alleen bij een opening op verzoek, Maurik op de jachthaven (zie *Gedaan*); 48 tests
slagen, `npm run controle` slaagt.

08-12-2026: **versie 1.4**: vensterlijst per dag en dagdeel, kaart met reis en stroomatlas samen (tabblad Stroomatlas
opgegaan in Kaart), Ivy in de schepenlijst (zie *Gedaan*); 40 tests slagen, `npm run controle` slaagt.

07-12-2026: **versie 1.3**: naam Rijnmond Passage en de wijzigingen op verzoek van Arjen van 07-12-2026 (zie *Gedaan*);
32 tests slagen, `npm run controle` slaagt.

07-12-2026: **versie 1.2**: open stroomatlas na de RWS-verwachting en vertrek t.o.v. HW Hoek van Holland (zie *Gedaan*);
28 tests slagen, `npm run controle` slaagt. Gepubliceerd: zie *Gedaan*.

06-12-2026: **versie 1.1 af** (branch `rijnmond-1.1`): vertrekvensters op dag ± 1 dag, schuif per 15 min, brugregel,
lengte en breedte (havenlijst, kolkmaat, brugopening), snelheid in kn of km/h, aanwijzen op de kaart. 19 tests slagen
(8 testreizen, 4 privé-laag, 7 voor 1.1), `npm run controle` slaagt; op telefoonformaat gecontroleerd. Publicatie: zie *Gedaan*.

06-12-2026: versie 1 af. Fase 1, 2 en 3 gebouwd; alle 12 tests slagen (8 testreizen + 4 voor de privé-laag, `npm test`).
`index.html` werkt lokaal (`npm run toon` → http://localhost:8642/rijnmond/) en is op telefoonformaat gecontroleerd.
`RAPPORT.md` is geschreven. Branch `rijnmond` is na Arjens akkoord ("akkoord", 05-12-2026) naar GitHub gepusht.

## Eerdere volgende stap (1.2)
Arjens oordeel over 1.1 (zie `RAPPORT.md` §7) en over 1.2 (stroomatlas, HW HvH). Atlas periodiek opnieuw maken met meer
runs (`npm run atlas:maak`, zie `atlas/VOORTGANG_ATLAS.md`). Besluit Arjen 08-12-2026: de atlas is goed zo; hij volgt
het model van de benedenrivieren. De bovenrivieren en de invloed van de rivierafvoer nemen we niet mee.

## Gedaan
- 12-12-2026: **versie 1.8** (besluit Arjen): alles van 12-12 na 1.7 (heel Nederland, stroom bovenrivieren, kaartje met de dekking, aansluitende stroom, getij
  2027, getij kiezen op de kaart). Nieuwsvak met 1.8 bovenaan, ook voor wie 1.7 had weggeklikt; *Hoe werkt het?* opent het kaartje op Uitleg.
- 12-12-2026: **kiezen welk getij de kaart toont** (verzoek Arjen): in de stand Stroomatlas opent een tik op de tijd een venster met *Reis* (HW HvH bij het
  vertrek), *Vandaag* en *Op datum* (kalender): het eerste HW HvH van die dag (tot en met het laatste getij
  van RWS). De tik ging eerst naar nu. Doorstappen voorbij het geladen getij laadt de volgende maand bij. Test 58. Knop *Stroomatlas* weer op
  één regel (verzoek Arjen, betere vlakverdeling op de telefoon).
- 12-12-2026: **getij voor heel 2027** (verzoek Arjen): `npm run getij` haalt het astronomisch getij van alle 15 getijstations op bij RWS Waterwebservices
  (geen CORS) en schrijft per maand `data/getij/JJJJ-MM.json` (in git, samen 2,3 MB). De pagina laadt alleen de maanden rond de gekozen datum;
  lukt dat niet, dan zoals eerst `S_4` (enkele weken). Waarden gelijk aan S_4 (85.603 vergeleken). Keizersveer heet daar `hank.bergschemaas`.
  Een HW verder dan 7 uur weg telt niet meer (gat in de reeks). Tests 55, 56 en 57.
- 12-12-2026: **geen schijnvensters meer op de rand van het tijdvak** (melding Arjen: advies 00h00). De vergelijking loopt nu 3 uur door aan
  beide kanten (`RAND` in `65_vensters.js`); Leuvehaven → Hoek van Holland rond 15-12 gaf "ma 14-12 00h00". Precies even snel (datum voorbij het
  getij, zoals 13-12-2027, of stil water): het vertrek het dichtst bij 12h00 in plaats van het vroegste. Tests 53 en 54.
- 12-12-2026: **Uitleg aangevuld** (vraag Arjen): havens, sluizen en kanalen zonder rivierstroom, korte stukken met de stroom van het vak ernaast,
  waar nog stroom ontbreekt, stadshavens alleen ter indicatie. **Lessen vastgelegd**: VIN in `docs/VAARWEGEN_VIN.md`, algemeen in de root-`CLAUDE.md`.
- 12-12-2026: **stroom sluit aan op doorlopende vaarwegen, en weg uit havens** (verzoek Arjen). Opgelost in `maak_netwerk.mjs`; het netwerk is
  opnieuw gemaakt uit dezelfde VIN-gegevens (zonder de wijziging was de uitvoer exact gelijk, dus alleen de stroom verandert).
  - *Hollandsch Diep en Haringvliet*: de rekenpunten per geul (`HD_990.00_l`, `_r`, `_m`) werden niet herkend, en de vaargeul ligt soms meer
    dan 300 m van de as (nu tot 1000 m als het rekenpunt naar hetzelfde water heet). `data/rmm.json` bevat alleen gebruikte punten: na een
    nieuw netwerk dus `npm run rmm`. De momentopname is uit dezelfde run aangevuld met 54 reeksen.
  - *Kleine gaten* (bocht, splitsing, overgang tussen modellen): krijgen het rekenpunt van de buren als er aan beide kanten stroom is (tot 3 km).
  - *Haarspeldbocht Hollandsche IJssel*: één vak had de stroom omgekeerd; hersteld.
  - *Stil zijwater* (havens, voorhavens, sluizen, kanalen, plassen, dode armen, zijrivieren): alleen nog stroom van een rekenpunt in dat
    water zelf; ruim 60 km onterechte rivierstroom weg. Herkend aan de naam (`STIL`, uitzonderingen `WEL_STROOM`).
  - Nog zonder stroom: Hollandsche IJssel boven Gouda (buiten het model), de stuwkanalen bij Lith (daar vaar je door de sluis), Afgedamde
    Maas bij Woudrichem (4 km) en stukjes Caland- en Beerkanaal.
  - *Atlaskaart*: de stromende lijntjes lopen door tot de rivier waar ze op uitkomen.
  - Effect: Leuvehaven → Hoek van Holland en → Maurik hoogstens 1 min, → Dordrecht 3 min, Moerdijk → Hellevoetsluis tot 6 min. Tests 51 en 52.
- 12-12-2026: **test 3 gerepareerd**: boven Hagestein rivierstroom uit de verwachting, geen atlas of ontbrekende stroom, geen stroom in
  de voorhavens; op de Waal stroomaf mee en stroomop tegen. Test 47 vergelijkt nu vaartijd zonder wachten (een brug die net voor de nacht
  sloot gaf 631 min "winst").
- 12-12-2026: **stadshavens Rotterdam met de stroom van de Nieuwe Maas** (besluit Arjen), van Boerengatbrug tot Nieuwe Leuvebrug, ook in de
  stroomatlas op de kaart (lichte lijntjes). RWS heeft er geen rekenpunt en er is geen bron met snelheden gevonden. Eén punt voor alle
  havens: Nieuwe Maas km 1000; bij eb van het Boerengat naar de Leuvehaven. Doodlopende stukken blijven zonder stroom. Regel
  `STADSHAVENS` in `20_netwerk.js` (niet in `netwerk.json`, zodat hij een nieuwe VIN-ophaling overleeft). Waarschijnlijk te sterk: een
  schatting uit het verhang tussen de mondingen (enkele cm) geeft eerder een paar tienden knoop. Effect op een reis: hoogstens ruim 1 min.
  Besluit Arjen: goed zo; deze stroom is ter indicatie, niet bedoeld om een reis te bekorten.
  Hiermee is ook een fout weg: de Scheepmakershaven en een stuk Wijnhaven hadden al rivierstroom, de rest van de havens niet. Test 50.
- 12-12-2026: **stroom van nu op het kaartje bij Uitleg** (verzoek Arjen): tik op een vaarweg voor snelheid, richting en rekenpunt, met
  dezelfde waarde als de route (`stroomTer` in `46_dekking.js`). De Kaart toont de atlas, en die is 30 min later en × 1,2 (correctie),
  dus daar kan op hetzelfde moment een andere waarde staan. Test 49.
- 12-12-2026: **einde van de verwachting op het Reisplan** (akkoord Arjen). De einddatum is nu die van de vaarwegen op de route
  (vroegste einde; `verwachtingEinde` in `46_dekking.js`), niet die van de langste reeks: Waal, Nederrijn en Lek boven Hagestein
  tot do 17-12, de Rijn-Maasmonding tot za 19-12. Is de verwachting bij passage al afgelopen en is er geen atlas, dan staat erbij over
  hoeveel km zonder stroom is gerekend (`soorten['na:verwachting']`), ook onder de 20 %. Afdruk en Bronnen noemen beide einddatums.
  Test 48.
- 12-12-2026: **getij vooruit bij "vertrek op" en "aankomen vóór"**: het astronomisch getij werd alleen bij de vertrekvensters
  bijgehaald. Een reis ruim een week vooruit rekende in die twee standen daardoor zonder stroomatlas, zonder dat te melden. Nu halen alle drie
  het op (`getijVooruit` in `30_reis.js`); op de pagina gecontroleerd met 23-12 en 28-12, niet in een test vastgelegd.
- 12-12-2026: **Rietbaan en Bakkerskil in de stroomatlas** (akkoord Arjen). Na de RWS-verwachting was de stroom daar 0 en wonnen ze tegen
  stroom in tot ruim 9 min; nu hoogstens 2,4 min, zoals binnen de verwachting. Het RWS-model heeft er gewoon rekenpunten; `atlas/maak.mjs`
  sloeg ze over door hun code. Opnieuw gemaakt uit dezelfde 96 runs: 5 punten erbij (225), de 220 bestaande ongewijzigd. Aanname: zelfde
  correctie als de Noord en de Nieuwe Maas ernaast (30 min, × 1,2), niet apart getoetst. Sliksloot bewust niet: maakt voor
  de route geen verschil. Test 47 (met datums t.o.v. de modelrun), A6 aangepast.
- 12-12-2026: **kaartje op Uitleg: Waar rekent de tool met stroom?** (besluit Arjen; blijft versie 1.7). Alle vaarwegen: groen = ook lange
  termijn, rood = alleen korte termijn, grijs = zonder stroom (uit te zetten); per laag de bron en het aantal dagen; tik op een
  vaarweg voor de naam en de gegevens daar. Indeling in `bron/kern/46_dekking.js`, met dezelfde gegevens als `stroomOp`; kaart in
  `bron/ui/66_dekkingkaart.js`; tests 45 en 46. Aanname: grijs is toegevoegd, omdat 90 % van het netwerk geen stroom heeft.
  Geen nieuwe kleuren; rood en groen betekenen op de reiskaart tegen en mee, daarom staat er een zin bij. Uitleg en
  bronvermelding (pagina en `docs/BRONNEN.md`) aangevuld met de modellen Maas en Rijn, die ontbraken.
- 12-12-2026: **stroom bovenrivieren nagerekend**: op Waal, Boven-Rijn, Maas, IJssel en Pannerdensch Kanaal is stroomaf sneller dan stroomop
  (Nijmegen → Tiel 2 u 10, terug 3 u 51); de aanname "positief = oplopende km" klopt.
- 12-12-2026: **vertrekvensters binnen het tijdvak, nu ook op de pagina**: de verbetering van eerder vandaag werkte alleen in de tests;
  de pagina gaf het tijdvak niet door (`30_reis.js`).
- 12-12-2026: tests op de nieuwe momentopname (12-12 14:00) weer groen, 59/59. Vertrekvensters: de verfijning van een venster (±15 min) mag het tijdvak niet uitgaan (fout gevonden door test 10). Test 21: de zijtakregel (2 min per extra wissel) is de voorwaarde voor Rietbaan en Bakkerskil; de test controleert nu dat een zijtak in de route minstens die straf in werkelijke tijd wint. Op 15-12 12:00 wint de Bakkerskil 2,1 min (aanname: de stroomdata op de Bakkerskil zijn dun, 6 van 8 punten).
- 12-12-2026: **stroom van de bovenrivieren** (RWS-verwachting, Matroos). `beheer/lib/riv.mjs`: runs `fews_riv_maas_km` (Maas km 3–200) en `fews_riv_rijn_km` (Boven-Rijn, Waal km 868–913, Pannerdensch Kanaal, Nederrijn, Lek km 929–946, IJssel km 879–1001). 441 stations, op het RMM-raster (per uur geïnterpoleerd); id’s met prefix `R_` zodat ze niet botsen met de RMM-codes. `haal_rmm.mjs` zet ze in `rmm_punten.json` en `data/rmm.json`; `maak_netwerk.mjs --nederland` koppelt ze aan de takken (binnen 300 m van de rivieras). Takken met stroom 360 → 500 (142 met een rivierpunt). Aanname: positieve stroomsnelheid = richting oplopende km. 59 tests slagen. Pagina 5,2 MB.
- 12-12-2026: **vaarwegen van heel Nederland** (besluit Arjen, uit VIN). `beheer/haal_vin.mjs --nederland` haalt alle objecten op (geogeneratie 5024) naar `data/ruw/nederland/`; `beheer/maak_netwerk.mjs --nederland` schrijft `gegevens/netwerk.json` (3977 knopen, 4521 takken, 4321 bruggen, 535 sluizen). Zeevaarwegen (VSS, voorzorgsgebieden, zeeroutes, NCP) vallen buiten het netwerk; de geulen blijven. Stroom alleen binnen 300 m van de rivieras van het RWS-model; elders geen stroom. Test: Vlissingen (Sloehaven) → Delfzijl, 411 km, 3344 min, 195 ms. Pagina 5,3 MB (nog niet verkleind). 59 tests slagen.
- 12-12-2026: **versie 1.7** (besluit Arjen). Havens in Rotterdam aangevuld, op aangeven van de Zuiderzee (Buizengat, Haringvliet,
  Oude Haven, Kop Wijnhaven, Red Apple, Scheepmakershaven, Wijnhaven, Rederijhaven, Bierhaven, Aelbrechtskolk, Voorhaven; Delfshaven
  vervallen); naamgeving *haven, Rdam*, lijst alfabetisch op plaatsnaam. Aangewezen punten op de kaart: van en naar houden elk één
  onbenoemd punt (in *Mijn plekken*, niet bewaard); een eigen naam bewaart het punt; de thuishaven moet een bewaarde plek zijn.
  Melding *Nieuw in versie 1.7* met krediet voor de Damsterdiep en de Zuiderzee. 59 tests slagen, `npm run controle` slaagt.
- 09-12-2026: **versie 1.6: Mijn schepen en Op een ander apparaat** (besluit Arjen). De schepenlijst toont bovenaan
  *Mijn schepen* (zelf toegevoegd, gekozen of ingevuld); de rest van de lijst achter *Ander schip kiezen…*. Een schip uit de
  lijst kan *Uit mijn lijst* (verbergen, terug te zetten onderaan de lijst). Nieuw paneel *Op een ander apparaat* (Schip):
  één link (`#mee=…`) met Mijn schepen en desgewenst Mijn plekken en Mijn reizen; openen vraagt eerst, zelfde naam wordt
  bijgewerkt. Alles in de link, niets via een server; geen QR-code (de link wordt met reizen te lang). Regels in
  `kern/76_schepen.js`, tests 42–44. De eigen schepen van Arjen staan niet meer in `gegevens/schepen.json`: wie ze al had,
  houdt ze als eigen invoer met gegevens; naar een ander apparaat of naar een opvarende met de meeneemlink. Uitleg: nieuw blok
  *Mijn schepen en een ander apparaat*.
- 09-12-2026: **tijdelijk nieuwsvak** (verzoek Arjen) bovenaan Reis, tot en met 23-12-2026, voor iedereen: "Nieuw in versie
  1.5, dankzij de vragen en tips van de Damsterdiep: …" met een link naar de Uitleg (men ziet dat meedenken effect heeft en
  wie er meedenken; geen persoonsnaam). Met de Damsterdiep als gekozen schip eerst "Dank je wel, Damsterdiep!". Weg te
  klikken (`rijnmond.nieuwsWeg`). **Na 23-12-2026 de code weghalen** (`NIEUWS` en `toonNieuws` in 90_start.js, `#nieuws`
  in pagina.html, `.nieuws` in stijl.css).
- 09-12-2026: **fout uit 1.5 hersteld**: na herladen sprong het schip terug naar dat van de laatst berekende reis; de
  laatste invoer zet het schip niet meer terug (het gekozen schip wordt al apart bewaard), alleen een bewaarde reis doet dat.
- 09-12-2026: **versie 1.5, gebruikersvragen** (hoe bewaar ik een reis, hoe zet ik de tool op mijn bureaublad, onthoudt de
  app de datum?). Alles alleen in deze browser (localStorage), niets naar een server.
  - **Bewaar reis** (Reisplan) → **Mijn reizen** (tabblad Schip, boven Mijn plekken): van, naar, rekenwijze, dag of tijdstip,
    gekozen vertrek (venster plus schuif) en schip-id in `rijnmond.reizen` (max. 30, nieuwste bovenaan, dezelfde reis
    vervangt de oude). Openen zet alles terug (ook het schip) en rekent opnieuw; het vertrek komt terug als venster plus
    schuif. Naam wijzigen, verwijderen (🗑). Datum voorbij: "datum voorbij" in de lijst; bij openen staat de dag op vandaag,
    een melding vraagt een nieuwe dag en de tool rekent zodra die gekozen is.
  - **Afdrukken / PDF** (Reisplan, ook Ctrl+P): vak `#afdruk` wordt vlak voor het afdrukken gevuld (vertrek met HW HvH,
    aankomst, reistijd, afstand, via; bruggen en sluizen met tijd, status, aanvragen, VHF/telefoon; het verloop; de
    meldingen; gegevens met tijdstempels en bronnen; afgedrukt op, versie, disclaimer). Print-stylesheet toont alleen dat
    vak; zonder reis gewoon de pagina.
  - **Installeren**: knop *Installeer als app* in de Uitleg (stuk *Op je bureaublad of beginscherm*) met
    `beforeinstallprompt`; al geïnstalleerd (`display-mode: standalone`) → "staat als app op dit apparaat"; iPhone/iPad →
    aanwijzing Safari → Delen → Zet op beginscherm; anders de weg via het browsermenu. Offline: bovenaan Reis een melding
    "Geen internet. Gerekend met de laatst opgehaalde gegevens van … (… oud)". Service worker `rijnmond-1.5-1`.
  - **Laatste invoer**: `rijnmond.reis` bewaart nu ook dag, tijdstip, gekozen vertrek en schip. Bij openen terug; dag
    voorbij → vandaag met "Datum van je vorige reis was voorbij; vandaag gekozen."; vertrek van vandaag dat geweest is valt
    weg. Een link met reisgegevens gaat voor. De regels staan in `bron/kern/75_reizen.js` (`herstelInvoer`, `reisVoorbij`,
    `reisOpDag`, `reizenMet` …); `naarInvoer`/`uitInvoer`/`datumUitInvoer` zijn daarheen verhuisd.
  - **Uitleg** (NL en EN): *Reis bewaren, delen of afdrukken*, *Op je bureaublad of beginscherm*, *Wat de app onthoudt*.
  - Tests 37–41 (`tests/reizen.test.mjs`). In de preview nagelopen: verlopen datum met melding, venster + schuif na
    herladen terug, bewaren/openen/hernoemen/verwijderen, verlopen reis openen en nieuwe dag kiezen, link gaat voor,
    afdrukweergave, installeerknop (event nagebootst; de preview-browser biedt zelf geen installatie), offline opstarten
    (fetch geblokkeerd: gegevens uit de opslag, melding met leeftijd; pagina in de cache van de service worker), 375 px.
- 09-12-2026: **vakken bovenaan het Reisplan minder hoog** (Arjen): op de telefoon één blok met rijen label – waarde –
  toelichting (rechts) in plaats van tegels; lege toelichtingen vallen weg; "Stroom gem.". Vak 245 → 169 px op 375 px.
- 09-12-2026: **twee soorten tijd bij de kaart, elk met een kopje** (voorstel, akkoord Arjen): boven de kaart *Vertrek
  verschuiven* (− 30 min · vertrek 13h45 · + 30 min; rekent de reis opnieuw, zoals op het Reisplan); op de kaart *Kijken
  langs de reis* (◂ 30 min · getoonde tijd met "0h45 onderweg" · 30 min ▸ · ▶; tik op de tijd = terug naar vertrek).
  Zonder reis: *Tijd op de kaart · dag*, onder de tijd "5h10 na HW", tik = nu. Bovenaan alleen nog het HW HvH. Uitleg bij.
- 09-12-2026: **naam niet meer dubbel op Schip** (Arjen): het veld Naam staat alleen bij een eigen schip na ✎ (Naam
  wijzigen) of bij een nieuw schip; schepen uit de lijst houden hun naam (geen ✎).
- 09-12-2026: **bootje vaart vloeiend, vertrek verschuiven op de kaart** (Arjen): het bootje is een scheepje in de
  vaarrichting (koers naar de plek over 2 minuten) en schuift bij ▶ elk beeldje mee, net als de driehoekjes. Boven de kaart
  ‹ en › rond de vertrektijd: vertrek een half uur eerder of later (zelfde schuif als op het Reisplan, tot 12 uur); geen
  route bij dat vertrek, dan blijft het vertrek staan met een melding.
- 09-12-2026: **route gekleurd naar de stroom, kleine legenda** (Arjen): de reislijn is groen bij stroom mee, rood bij
  stroom tegen en blauw (#1d4fd8, token kaart-route) bij geen stroom (onder 0,2 kn of onbekend); stukken zonder lengte
  (wachten, begin van een traject) tellen niet. Knop *Stroom-/atlas* op twee regels. Legenda op één regel (▲ HW, ▼ LW,
  mee, tegen, geen, *uitleg ›*); de knop opent de Uitleg bij het stuk Kaart, dat nu ook de lijntjes, de routekleuren en de
  bolletjes bij bruggen en sluizen uitlegt.
- 09-12-2026: **tijd boven de kaart zonder regelsprong** (Arjen): elke regel blijft één regel (twee regels onder
  elkaar); het tijdvak neemt de ruimte naast de knop, en is het nog te smal dan wordt de letter kleiner (tot 11 px, bij
  320 px breed).
- 09-12-2026: **alleen driehoekjes voor HW en LW** (Arjen): de dwarsstreep is weg, het driehoekje (▲ HW, ▼ LW) blijft en
  schuift bij ▶ vloeiend mee. Uitleg: het getij loopt alleen landinwaarts; het volgende HW komt ruim 12 uur later bij zee.
- 09-12-2026: **Reisplan, Kaart en Uitleg compacter** (voorstel, akkoord Arjen): Reisplan begint met *Vertrek eerder of
  later*, dan de brugkaartjes met dezelfde details maar netter (naam en status op één regel, waarden als paren label –
  waarde); *terug naar het venster* op de regel van *Wat als*. Legenda op twee korte regels (stroom en getij; route en
  status). Uitleg in inklapbare blokken, alleen *Zo begin je* open; Bronnen ook inklapbaar (6600 → 2600 px op 375 px).
- 09-12-2026: **kaart past op het scherm** (Arjen): hoogte schermhoogte min 300 px (300 tot 560 px); de bronvermelding
  (Leaflet, Esri) staat rechtsboven, niet meer tegen de afspeelknop; stroomlijntjes in accentblauw #0b4f8a (navy was te
  donker), de lichte variant #7fa6cc.
- 09-12-2026: **stroomsterkte = snelheid van de lijntjes** (Arjen: intuïtiever dan de dikte): dikte vast 1,8 px, kleur
  nog maar licht (alpha 0,6 tot 1); de snelheid blijft recht evenredig met de stroom (40 px/s per knoop, tot 4 kn).
  Legenda en Uitleg: "hoe sneller ze lopen, hoe harder de stroom".
- 09-12-2026: **schuif tot 12 uur** (Arjen: langer door kunnen klikken): −30/+30 min en de schuif op het Reisplan gaan nu
  tot 12 uur eerder of later (een heel getij), was 4 uur (`VERSCHUIF_MAX` 24).
- 09-12-2026: **HW/LW op de kaart** (Arjen): driehoekje in plaats van bolletje (▲ hoogwater, ▼ laagwater, ook in de
  legenda); bij afspelen (▶) lopen de lijnen vloeiend mee tussen de halve uren (`getijAnimatie`: per beeldje de getijtijd
  tussen dit en het volgende halfuur; lijnen en driehoekjes blijven bestaan en schuiven op).
- 09-12-2026: **Reis en Schip compact** (schets akkoord Arjen): Waarheen met snelkeuzes, Van/Naar met speldje 📍 en
  wisselknop ⇅, schakelaars Gestreken mast / Schrikhoogte / Brugbediening op één regel, rekenwijze + Bereken met de dag
  (‹ datum ›) eronder; knop Vandaag vervalt. Op 375 px beginnen de vensters ruim 200 px hoger. Schip in groepjes:
  kruiphoogte max | gestreken, schrikhoogte stil | getij, diepgang | lengte | breedte, snelheid met kn/km/h, thuishaven
  met 📍; nieuw/verwijderen als + en 🗑. Knoppen met één teken krijgen aria-label en tooltip via `data-tl`.
- 09-12-2026: **vier verbeteringen** (Arjen): vinkje "Gestreken mast"; rivierkilometers in de tijdlijn kort ("km 1001 →
  994", rivier alleen als die anders heet dan het stuk); tijden overal als "02h15" (`KLOK_TEKEN` in de kern, de pagina
  zet 'h', tests houden ':'); in de vensterlijst breekt "aan 04h56 · 2u41" alleen tussen de twee delen.
- 09-12-2026: **afronden** (Arjen): vinkje heet "Brugbediening" en staat standaard aan (uit = zonder brugbediening; de
  opgeslagen keuze blijft gelden). Rondgang op 375 px: "snelst" viel buiten het venster-kader (grid), de keuzelijst Mijn
  schepen viel buiten het paneel, het label van het bootje viel bij vertrek buiten de kaart (opvulling bij `fitBounds`);
  de vensterlijst en de tijdlijn zeggen nu ook "passagevenster" (was "doorvaart zonder opening") en tellen de verborgen
  bruggen zoals het Reisplan (5 tegen 3). Uitleg bijgewerkt (kaart met lijntjes en HW/LW, brugkaart, schuif, geen route,
  Schrikhoogte, Brugbediening, kn/km/h, Mijn plekken); lessen in `CLAUDE.md`.
- 09-12-2026: **termen** (Arjen): het vinkje heet "Zonder brugbediening" (was "Zonder brugopening"; bediening is de term
  van vaarweginformatie.nl), het vinkje voor de schrikhoogte heet alleen "Schrikhoogte". De melding "geen route" op het
  Reisplan zegt erbij als er zonder brugbediening is gerekend.
- 09-12-2026: **reisplan valt niet meer leeg weg** (melding Arjen: eigen schip, schrikhoogte getij 30 cm, zonder
  brugopening, venster 01:30; na +30 min was het reisplan leeg). Bij het verschoven vertrek past de Nieuwe Leuvebrug niet
  meer, dus is er geen route; het tabblad Reisplan zegt nu "Geen route bij vertrek …", welke brug niet past met
  "eerstvolgende passage om …", en verwijst naar de schuif of terug naar het venster (`geenRouteHtml`).
- 08-12-2026: **havens eruit** (Arjen): de 418 havens, jachthavens en ligplaatsen (VIN, maximale lengte uit OpenStreetMap)
  zijn uit gegevens/netwerk.json, het bouwscript (maak_netwerk.mjs; haal_osm_havens.mjs weg), de kern (havenPast) en de
  pagina; bron OpenStreetMap en de havens in de bronvermelding vervallen (pagina 60 kB kleiner). Bestemmingen: poorten,
  plaatsen, eigen plekken en punten op de kaart; tikken op de kaart springt naar een plaats of eigen plek (≤ 500 m). Een
  eerder gekozen haven valt terug op de standaard (Leuvehaven / Gouda). Test 14 vervallen. Keuze "Vertrekvensters op dag"
  heet nu "Vertrekvensters".
- 08-12-2026: **Mijn plekken** (Arjen): bij het aantikken op de kaart een vak Naam (de naam boven het punt loopt mee)
  en "Bewaren in Mijn plekken". Bewaarde plekken (id e:…, alleen in deze browser) staan als groep in Van, Naar en
  Thuishaven en op Schip, waar je ze hernoemt of verwijdert (staat er een nog gekozen, dan blijft die als punt op de kaart).
  In een deellink wordt een eigen plek een punt op de kaart. Voettekst: marge 0 "zonder schrikhoogte".
- 08-12-2026: **aanwijzen op de kaart** (Arjen: je zag niet goed wat je aantikte): na een tik staat het gekozen punt
  groot op de kaart met "Naar: …" erboven (stippellijn vanaf de tik als het punt naar een haven of de vaarweg sprong), de
  kaart blijft staan, en boven de kaart "Gebruiken" of opnieuw tikken / annuleren.
- 08-12-2026: **schip en bronnen** (Arjen): bij Schip "Kruiphoogte max (+mast) (m)" en "Kruiphoogte gestreken (m)",
  zonder opmerking over een leeg vak. Op Uitleg onder Bronnen "Bediening bruggen en sluizen": per brug en sluis op de
  geplande route een link naar de objectpagina op vaarweginformatie.nl (BRIDGE/LOCK + VIN-nummer: bedientijden,
  marifoon, berichten), plus de berichten aan de scheepvaart. Havenbron (OpenStreetMap) zonder link. In het Reisplan
  linkt de naam op elke brug- en sluiskaart ("Nieuwe Leuvebrug ↗") naar dezelfde pagina.
- 08-12-2026: **schip: eenheid en schrikhoogte** (Arjen): bij Schip een keuzeknop kn / km/h voor alle snelheden op de
  pagina (schip, gemiddelde stroom, reisplan, bootje, getallen op de stroomkaart, wat-als ±1 in die eenheid); wind blijft
  in kn en Bft. Schrikhoogte bij het schip voor stil water (vast peil: kanaalpeil of geen getijstation) en getijdewater;
  op Reis het vinkje "Rekenen met schrikhoogte" (naast gestreken mast). Het vak Speling bruggen op Reis en het vinkje
  gestreken mast bij Schip zijn vervallen. Kern: spelingBij / spelingMax (test 17b).
- 08-12-2026: **Uitleg en Reisplan** (Arjen): tabblad "Bronnen & uitleg" heet nu "Uitleg" (EN "Help"), eerst de uitleg,
  dan de bronnen. De vertrekgrafiek is weg (de knoppen −30/+30 min en de schuif blijven). Herinnering en Reis delen staan in
  het vak Reisplan. Brugkaart: "passagevenster op wo 9-12 tussen:" / "02h17 en 06h40" (over middernacht "di 8-12/wo 9-12")
  op 14 px zodat het op 375 px breed past. De regels over het komende hoogwater zijn vervallen; is de brug dan te laag,
  dan de melding "eerstvolgende passage om 16h50" (kern: brugRegel → volgende; test 19b).
- 08-12-2026: **stroom als stromende lijntjes en HW/LW-lijnen** (Arjen): de pijlen op de kaart zijn vervangen door
  stromende streepjes zoals bij Windy (canvas in een eigen kaartlaag; sneller en donkerder waar het harder stroomt, lichter
  bij grote foutmarge of ondergrens; even dicht bij elke zoom); de getallen blijven. Over de rivieren een dwarsstreep met
  bolletje waar het hoogwater (oranje) of laagwater (groenblauw) is, uit de RWS-waterstanden per station, langs de vaarweg
  naar rato van de tijd; buiten de reeksen geen lijnen. Legenda bijgewerkt, design system Stroomatlaskaart bijgewerkt.
- 08-12-2026: **kaart** (Arjen): tijdvak en knop Stroomatlas boven de kaart (op de telefoon overlapten ze); onderaan op de
  kaart −30 min, Nu/Vertrek, +30 min en ▶ (afspelen: elke seconde een half uur, met reis tot de aankomst). Stappen op hele
  halve uren. Alleen stroomatlas: "1h30 na HW HvH op wo 9-12 16h00" en "HW HvH is op wo 9-12 14h30"; het ijk-HW springt
  na het LW Hoek van Holland door naar het volgende HW (`getijRef`). Design system (Stroomatlaskaart) bijgewerkt.
- 08-12-2026: poort **Voornse Sluis** (Arjen), achter de sluis in de binnenvoorhaven; met de klok mee tussen Spui en Parksluizen (nu elf poorten, test 29).
- 08-12-2026: **keuzelijst opgeschoond** (Arjen): alleen poorten, laatst gebruikt, op de kaart aangewezen en plaatsen;
  jachthavens, havens en ligplaatsen niet meer (een al gekozen haven blijft staan). Gouda, Schoonhoven en Gorinchem staan
  niet meer bij de plaatsen (`inLijst: false`, dubbel met de poorten; de gegevens blijven voor oude keuzes en tests).
  Hernoemd: Schiedam, Nieuwe Haven; Vlaardingen, Oude Haven; Werkhaven Hitland; Maurik; poort Hollands Diep – Moerdijk
  (was Willemsdorp). Nieuw: plaats Woudrichem (Stadshaven).
- 08-12-2026: de hoogte van het schip heet **kruiphoogte** (was benodigde doorvaarthoogte), ook "Kruiphoogte met gestreken mast" (Arjen).
- 08-12-2026: nog een keer tikken op het gekozen venster (Reis) klapt het dicht, en weer open; de keuze blijft staan (Arjen).
- 08-12-2026: **zonder brugopening** (Arjen): vinkje naast Rekenen. Aan: een beweegbare brug telt als vaste brug en er wordt
  niet gewacht op lager water; past het schip er bij aankomst niet onder, dan zoekt de route een andere weg of is het
  venster niet haalbaar. Alleen zichtbaar (en alleen gerekend) als het zin heeft: een schip zonder strijkbare mast, of
  rekenen met gestreken mast. Bij geen route noemt de melding het vinkje. Test 36. Publicatie: de Pages-workflow is
  gesplitst in samenstellen en uitrollen (deploy-pages vond het pakket soms niet).
- 08-12-2026: **brugkaart in de opbouw van Arjen**: "bij passage: 02h17", "is de doorvaarthoogte = 420 cm", "schip – brug =
  160 cm", passagevenster (oranje melding) "tussen wo 9-12 08h20 en wo 9-12 15h20", "bij eerstvolgend hoogwater: wo 9-12
  15h50" met de doorvaarthoogte dan. Bij wachten op lager water of een opening eerst "bij aankomst" met de doorvaarthoogte
  (te laag). Eerstvolgend hoogwater: nieuw `volgendHoogwater` in `kern/65_vensters.js`, de eerste top van de waterstand bij
  de brug binnen 15 uur na de passage (de brugregel zelf blijft het hoogste water in het tijdvak gebruiken).
- 08-12-2026: statusknop toont "Data RWS actueel" in plaats van "Actueel" (Arjen).
- 08-12-2026: **termen voor hoogtes** (Arjen): bij de brug "doorvaarthoogte bij waterstand passage" (was vrije hoogte) en
  "doorvaarthoogte bij NAP" (of het referentievlak; was onderkant brug); bij het schip "benodigde doorvaarthoogte";
  wat overblijft heet "schip – brug" (was ruimte en speling bij hoogwater). Datum en tijd breken niet meer af
  (`dk` met harde spatie en niet-brekend streepje).
- 08-12-2026: **statusknop voor de gegevens** (Arjen): het vakje naast het schip is een knop: "Actueel", of "↻ Ververs" in
  signaalkleur als de gegevens ouder zijn dan 1 uur (`DATA_VERS`), uit de offline-opslag komen of de modelrun ouder is
  dan 18 uur; tijdens het ophalen "Bezig 40%". Tikken ververst en rekent opnieuw. De tijden staan in de tooltip en op
  Bronnen & uitleg. Daar is de verversknop weg: één paneel Bronnen met per gegevenssoort de tijd, de meetstations
  uitklapbaar en daaronder Herkomst en licenties (zonder dubbele tijden). Het schipvakje toont geen lengte en breedte
  meer. Design system (Chip, Kopbalk) bijgewerkt.
- 08-12-2026: **knoppen in Reis verplaatst** (Arjen): Omdraaien staat naast Vanaf hier (op de telefoon alleen "⇄", de tekst
  blijft voor schermlezers), Speling bruggen staat links van Bereken.
- 08-12-2026: **datumvak vast op de telefoon** (Arjen): het datumvak is 9,5em breed (tijdstip 14em) en groeit niet meer mee
  met de rij; dag, −1 dag en +1 dag staan op één regel en verspringen niet als je een dag kiest.
- 08-12-2026: **poorten in de vaarrichting** (Arjen): in Van staat de poort gespiegeld, "Schoonhoven – Lek →"; in Naar
  blijft het "→ Lek – Schoonhoven".
- 08-12-2026: **kaart opgeschoond** (Arjen): alleen de topografische kaart (geen lagenkeuze, geen luchtfoto, geen
  OpenSeaMap) en geen zoomknoppen. De tijd staat linksboven op de kaart, met "voor"/"na" in plaats van −/+ ("HW HvH 14h25
  (1h30 na)"). Getallen bij een deel van de pijlen, hoogstens één per 70 px, op elk zoomniveau. Legenda: "grote foutmarge
  of ondergrens". Bronvermelding en `docs/BRONNEN.md`: alleen Esri. Design system (Stroomatlaskaart) bijgewerkt.
- 08-12-2026: **stroomatlas uitgebreid** (Arjen). Eerst gemeten (scratchpad, niet in de repo): op de Lek vanaf km 952, de
  Hollandse IJssel en de Beneden Merwede overheerst het getij (restfout t.o.v. het RWS-model 0,1–0,2 kn, de stroom kentert);
  op de Boven en Nieuwe Merwede is de stroom vooral afvoer (0,4–1,1 kn per getijdag binnen drie weken, getij ±0,2–0,3 kn).
  Toegevoegd in `atlas/maak.mjs`:
  - groep "Lek, Hollandse IJssel, Beneden Merwede": getijtabel zonder correctie, kwaliteit goed;
  - groep "Boven en Nieuwe Merwede": kwaliteit `ondergrens` (`ATLAS_ONDERGRENS`). De fit heeft een afvoerterm
    b·(Q − Qmin), met Q gemiddeld over een getijdag (anders neemt de afvoerterm het getij over); de tabel is het getij bij
    de laagste afvoer in de periode. Melding in het reisplan, gestreepte pijlen met tooltip "ondergrens" op de kaart.
  Atlas opnieuw gemaakt uit 96 runs (220 punten); de bestaande punten veranderden hoogstens 1 cm/s.
- 08-12-2026: **waarmee is de stroom gerekend** (Arjen): bovenaan het reisplan staat "actuele RWS-verwachting (loopt tot …)",
  "stroomatlas voor de lange termijn" of "deels … (atlas vanaf …)"; bij elk traject de bron (RWS-verwachting, stroomatlas,
  grove schatting, ondergrens). De vertrekregel staat altijd bovenaan. Bron & uitleg: per vaarweg hoe je de atlas leest.
  De hoogtemelding toont de hoogte waarmee gerekend is (niet die van het schip nu). Test A10; A6 aangepast.
- 08-12-2026: **Eiland van Maurik** op de ligging van Arjen (51.970330 N, 5.409160 O), in de jachthaven. Die ligt in de
  plas buiten het netwerk; de route eindigt op de Nederrijn, 343 m verderop. Test 30: grens 500 m voor Maurik.
- 08-12-2026: **aanvragen alleen bij een opening op verzoek** (Arjen): bij een brug of sluis die op vaste tijden opengaat en
  daarbuiten op verzoek (Spoorbrug Dordrecht, Botlekbrug, Spijkenisserbrug, Algerasluis …) geeft `voormelding` bij een
  vaste opening `{ vast: true }` zonder termijn. Het reisplan toont dan "(vaste opening)" en de agenda maakt er geen
  aanvraag van. Een brug die altijd op verzoek gaat (Nieuwe Leuvebrug, 30 min) houdt zijn voormelding. Een buurbrug die
  meegaat met de opening (Verkeersbrug Dordrecht) krijgt "samen met …" zonder eigen aanvraag. Test 35; test 22 telt
  vaste openingen mee.
- 08-12-2026: **buurbruggen gaan samen open** (Arjen): een brug in hetzelfde bediencluster als de brug die net voor je
  openging, en hoogstens 100 m verderop (`CLUSTER_AFSTAND`), gaat mee met die opening (`meeMetOpening`). Daarvoor wachtte
  je bij de Verkeersbrug Dordrecht een uur na de Spoorbrug (ProRail, ongeveer 50 m ernaast; in VIN 62 m). Test 34.
  Sluizen: schuttijd blijft 30 min (`SCHUTTIJD`), zoals Arjen bevestigde.
- 08-12-2026: **hoogte als beperkende factor** (Arjen): geen route omdat het schip te hoog is, dan rekent `hoogteOorzaak`
  opnieuw en laat de route door te lage bruggen gaan met een straf van 6 uur per brug. Zo komen alleen de bruggen in
  beeld waar je niet omheen kunt. De melding (vensters en enkel vertrek) noemt de doorvaarthoogte, de bruggen met hun
  hoogte dicht, en bij een schip met strijkbare mast de tip *Rekenen met gestreken mast*. Staat er een bedienregel "geen
  bediening" met een toelichting (`geenBedieningReden`), dan staat die erbij. Voorbeeld: de Merwedebrug Papendrecht,
  "Geen bediening i.v.m. werkzaamheden tot nader bericht." Tests 32 en 33.
- 08-12-2026: **Amer altijd diep genoeg** (Arjen): `ALTIJD_DIEP` in `beheer/maak_netwerk.mjs`; het Amer krijgt in het
  Biesbosch-vlak geen bodem meer, dus geen dieptetoets. Netwerk opnieuw gemaakt: alleen de zes Amer-takken veranderd
  (en `rmmWater` vijf punten korter). Test 31.
- 08-12-2026: plaatsen **Hitland** (Werkhaven Hitland uit VIN, Hollandse IJssel, vóór Gouda) en **Benedensas**, De Heen
  (ligplaats recreatievaart uit VIN, Volkerakkant vóór de sluis; eerst WSV De Vlije, op verzoek Arjen vervangen) erbij. Maurik stond er al als Eiland van Maurik. Test 30 toetst ze.
- 08-12-2026: **poorten** (verzoek Arjen, kaartje akkoord): tien vaste punten aan de rand van het gebied in
  `gegevens/plaatsen.json` (`poorten`), met de klok mee vanaf Gouda: Gouda, Schoonhoven, Woudrichem, Biesbosch,
  Geertruidenberg, Willemsdorp, Volkeraksluizen, Spui, Parksluizen, zee. Bovenaan Van ("… →") en Naar ("→ …"); de
  vertrekpoort staat niet bij Naar. Daaronder **laatst gebruikt** (per schip vijf, alleen in de browser), dan de
  plaatsen langs de rivier van oost naar west met Boerengat / Oude Haven, Schiedam en Vlaardingen erbij. Tests 29 en 30.
  "via" noemt dezelfde vaarweg niet meer twee keer achter elkaar.
- 08-12-2026: knop **Van huis** naast Naar huis (verzoek Arjen): de thuishaven van het schip wordt het vertrekpunt; stond
  de thuishaven bij Naar, dan komt het oude vertrekpunt daar; daarna kiest de schipper waarheen (geen directe berekening).
- 08-12-2026: **staande mast uit de Leuvehaven** (verzoek Arjen): in VIN liep het enige vak uit de Leuvehaven onder de
  vaste Erasmusbrug Noord (12,5 m) door. `beheer/maak_netwerk.mjs` kent nu `OVERSTEKEN` over open water; de eerste:
  monding Leuvehaven → monding Koningshaven (453 m, Nieuwe Maas), zodat een schip met staande mast door de Nieuwe
  Leuvebrug (op verzoek, 30 min voormelding) en de Erasmusbrug Zuid of De Hef kan. Netwerk opnieuw gemaakt uit dezelfde
  ruwe VIN-gegevens: alleen deze tak erbij. Test 28 (`tests/staandemast.test.mjs`). "via" toont bij een korte tocht
  zonder stuk van meer dan 1,5 km de langste vaarweg (was leeg).
- 08-12-2026: tabblad Reis: de regels boven "Wanneer weg?" over weggelaten havens en ligplaatsen en over het tijdvak
  zijn weg (verzoek Arjen).
- 08-12-2026: **vensterlijst zonder lege dagdelen** (verzoek Arjen): alleen dagdelen met een venster; de regels
  "Geen goed venster" zijn weg. Testschip hoog: mast 22 m, gestreken 3,20 m; de tests rekenen met de gestreken mast
  (de Nieuwe Leuvebrug heeft geen bedientijden in de gegevens, dus met 22 m komt het schip de Leuvehaven niet uit);
  tests 17 en 19 houden een eigen krap schip van 4,60 m.
- 08-12-2026: schip **Ivy** in de schepenlijst (`gegevens/schepen.json`; gegevens leeg, de schipper vult ze zelf in).
- 08-12-2026: **kaart, reis en stroomatlas samen** (verzoek Arjen, 1.4): het tabblad Stroomatlas is opgegaan in Kaart.
  Met een geplande reis is de reis de standaard: route (dunne rode lijn), bruggen en sluizen, bootje met de stroom ter
  plekke en de stroompijlen; −30/+30 min verplaatsen het bootje per half uur over de route (vertrek … aankomst; geen
  schuif), kaart niet begrensd; erboven "HW HvH 14h25 (+1h35)" en "vertrektijd 15h00 (+1h00) = 16h00". Knop *Stroomatlas* /
  *+ Reis* op de kaart (links van de lagenknop; de tekst zegt waar hij heen gaat): alleen de stroompijlen, kaart begrensd tot het atlasgebied, per half
  uur (−/+30 min lopen door naar het vorige of volgende HW), knop Nu, erboven "HW HvH 02h05 (−2h05) = 00h00". Zonder reis
  altijd alleen de stroomatlas. Aanwijzen op de kaart laat de kaart tijdelijk vrij. Uitleg bijgewerkt.
- 08-12-2026: **versie 1.4, vensterlijst per dag en dagdeel** (verzoek Arjen, eerst als schets, daarna akkoord): voor de
  snelle check "donderdagavond of vrijdagochtend?". Per dag en dagdeel (nacht 00–04 hoort bij de dag ervoor, vroeg,
  ochtend, middag, avond) één regel per venster: één vertrektijd (± 15 min), aankomst en reisduur, "HW HvH 17h45 (vertrek
  +2h30)", licht/donker met de burgerlijke schemering ("donker tot 08h05" bij vertrek in het donker, "licht tot 17h10" bij
  aankomst in het donker; valt de hele tocht in één donker, dan één van de twee), de zwaarste brug of sluis kort, en rechts
  het verschil met het snelste venster (tekst + balkje). Een dagdeel zonder goed venster staat erbij als het vertrek daar
  meer dan 15 % langer duurt of niet kan, met wat het op zijn best kost. Tik = kiezen; het gekozen venster klapt open met
  de route, alle bruggen en sluizen en knoppen naar Reisplan en Kaart (eerder ging tikken direct naar het Reisplan).
  Uitleg (NL en EN) bijgewerkt; 4 tests in `tests/versie14.test.mjs`.
- 08-12-2026: tabblad **Stroomatlas** (verzoek Arjen; eerst als opzet, daarna bijgesteld): pijlen langs de vaarweg uit de
  open stroomatlas (met de correctie per groep), schuif HW−6…HW+6 met de tijd van HW HvH; −1/+1 u lopen door naar het
  vorige of volgende HW; Nu; kaart begrensd tot het atlasgebied; pijlen uitgedund naar zoom, getallen bij inzoomen;
  gestippeld = grote foutmarge. Met een geplande reis: de route, knop Vertrek en een bootje met de stroom ter plekke (uit
  de reisberekening); eigen positie als stip. Geen spring/doodtij-knoppen: altijd het getij van het gekozen tijdstip.
- 08-12-2026: **uitleg** bijgewerkt (verzoek Arjen): "Zo begin je" en "Goed om te weten" (aanvragen, op afroep, speling,
  delen, stremmingen, eigen controle aan boord) naast "Hoe er gerekend wordt"; verouderde vermelding van eigen
  stroomgegevens weg; routekeuze bij gelijkwaardige routes erbij. Engelse uitleg mee bijgewerkt.
- 08-12-2026: **op afroep zonder termijn** geeft een melding (verzoek Arjen) en "alleen op afroep" in het reisplan. De
  toelichting bij de bedienregel die bij de opening geldt telt nu ook mee (de termijn wordt op het openingsmoment gelezen);
  zinnen worden niet meer geknipt na "tel.", zodat het telefoonnummer erbij staat. 12 beweegbare bruggen zijn op enig moment
  alleen op afroep (o.a. Guldenbrug Gouda, Kadebrug Brielle, bruggen in Harmelen). Test 23.
- 08-12-2026: **aanvraagtermijnen** beter herkend uit de toelichting bij de bedientijden (verzoek Arjen): getallen in woorden
  ("drie uur", "een half uur"), "2-uur tevoren", "vóór de verwachte passagetijd", dagen, weken, maanden, "uiterlijk 1 dag
  vooraf, voor 16:00", "voorafgaande werkdag tussen 09:00-16:00"; zinnen over bijzondere transporten tellen niet. 135 van de
  338 bediende objecten hebben nu een termijn (was 94). Het aanvraagmoment staat met datum als het op een andere dag valt;
  bij een termijn van een dag of meer, of als het moment al voorbij is, een melding bij de waarschuwingen. Test 22.
- 08-12-2026: schepen in de lijst: de eigen schepen bovenaan, de rest op alfabet (ook als de browser een oudere volgorde
  bewaarde). Terugknop, NL/EN en Thema op één rij in de kopbalk, ook op de telefoon (scheelt schermhoogte).
- 08-12-2026: **eigen stroomgegevens laden** vervallen (verzoek Arjen): paneel op Schip, chip in de kopbalk en vermelding bij
  de bronnen weg; oude opslag wordt opgeruimd. `70_prive.js` blijft voor beheer en tests, niet meer in de pagina. Stremmingen
  (invoer, melding en link) blijven zoals ze zijn.
- 07-12-2026: bij gelijkwaardige routes de route met de minste vaarwegen (verzoek Arjen). Rietbaan (naast de Noord) en
  Bakkerskil (naast de Nieuwe Maas) zijn zijtakken tussen dezelfde knooppunten met minder of geen stroomgegevens; ze wonnen
  met 0–4 min of bij gelijke tijd willekeurig, wat routes gaf die heen en weer sprongen. De routezoeker rekent nu per knoop
  + binnenkomende vaarweg en telt 2 min per wisseling van vaarweg mee, alleen voor de keuze (tijden blijven echt). Test 21.
- 07-12-2026: −1 dag houdt zijn plek als hij verborgen is, zodat datum en +1 dag niet verspringen; dag, datum en tijd
  (en een venster van–tot) breken niet meer over twee regels.
- 07-12-2026: rekenmanier **Vertrek op** (dag en tijd) naast *Vertrekvensters op dag* en *Aankomen vóór*: de route bij dat
  vertrek; op het Reisplan de schuif met verschillen t.o.v. het gekozen vertrek (ook bij *Aankomen vóór*). Een tijdstip in het
  verleden geeft een melding. Zonder vensters geen grafiek. Deellink `modus=vertrek&t=…` met het (verschoven) vertrek.
- 07-12-2026: geen vertrekvensters meer met een begin vóór nu (verzoek Arjen): de vensters worden gekozen uit de
  vertrektijden vanaf nu; een lijst die eerder is gerekend, verbergt inmiddels begonnen vensters (behalve het gekozen venster).
  Een dag in het verleden geeft de melding "Deze dag is voorbij". De grafiek toont het hele tijdvak.
- 07-12-2026: vinkje *Rekenen met gestreken mast* ook op het tabblad Reis, alleen zichtbaar bij een schip met een opgegeven
  gestreken hoogte; gekoppeld aan het vinkje op het tabblad Schip; aan- of uitzetten rekent de reis opnieuw.
- 07-12-2026: vak *Vertrek eerder of later* (Reisplan) met vaste velden: vertrek, aankomst, reistijd, stroom gemiddeld (km/h mee/
  tegen), t.o.v. HW HvH; eronder steeds één regel met het verschil t.o.v. het venster (eerder/later, sneller/langzamer,
  km/h meer/minder mee). Zonder de RWS-verwachting van het HW. De knop *terug naar het venster* houdt zijn plek, zodat
  niets verspringt. Schepenlijst: maten van de eigen schepen aangevuld (opgave Arjen).
- 07-12-2026: maten van de eigen schepen (doorvaarthoogte, lengte, breedte, snelheid) in `gegevens/schepen.json` (akkoord Arjen
  07-12-2026); geen thuishaven of opmerkingen. Diepgang nog onbekend: in de pagina nog "gegevens invullen".
- 07-12-2026: **schepen in de lijst en Vertrektijden naar het Reisplan** (verzoek Arjen 07-12-2026), branch `rijnmond-schepen`:
  - `gegevens/schepen.json` (formaat `rijnmond-schepen/1`): 13 bekende schepen, alleen namen; velden voor doorvaarthoogte,
    gestreken mast, diepgang, lengte, breedte en snelheid (leeg tot bekend). Geen eigenaren. De privacycontrole in
    `beheer/bouw.mjs` laat deze namen door; regel aangepast in `CLAUDE.md`.
  - Pagina: de schepen staan onder *Schepen in de lijst*; zonder gegevens staat er "(gegevens invullen)", een melding op
    het tabblad Schip en rekenen is pas mogelijk na invullen (alleen in de eigen browser bewaard). Het laatst gekozen schip
    blijft gekozen. Een deellink met dezelfde naam werkt het schip in de lijst bij (geen dubbel). Schepen uit de lijst zijn
    niet te verwijderen.
  - Gegevens uit een deellink in de openbare lijst opnemen: link aan Claude geven → velden in `gegevens/schepen.json`.
  - Tabblad **Vertrektijden vervallen**: de grafiek staat klein op het Reisplan boven de schuif (klikbaar, streep op het
    gekozen vertrek); oude links `#vertrek` openen het Reisplan.
  - Test 20 (schepenlijst: geen dubbele namen, geen andere velden dan naam en maten). 33/33.
- 07-12-2026: **versie 1.3** (verzoek Arjen 07-12-2026), branch `rijnmond-passage`:
  - Naam **Rijnmond Passage** (pagina, manifest, agenda, landingspagina, CLAUDE.md). Map en adres blijven `rijnmond/`.
  - Reis: knoppen *Naar huis* en *Vanaf hier* (was *Ik ben hier*) kleiner; knoppen −1 dag / +1 dag naast de dag (rekenen
    direct; −1 dag alleen als de dag na vandaag ligt); veld **Speling bruggen (cm)** (standaard 0, bewaard in de browser):
    een brug past pas bij vrije hoogte ≥ doorvaarthoogte + speling; de getoonde ruimte blijft t.o.v. de doorvaarthoogte.
    Dit wijzigt het uitgangspunt "marge = 0" (besluit Arjen; aangepast in `CLAUDE.md`).
  - Vertrekvensters: HW HvH zonder de RWS-verwachting (wel mee gerekend); per venster het verschil in reistijd t.o.v. het
    gekozen venster ("12 min sneller", "even snel") en "andere route" als de route anders is; bij de andere routes het
    verschil t.o.v. de gekozen route. Tikken op een venster opent het tabblad Reisplan.
  - Reisplan: schuif per **30 min tot 4 uur** eerder/later (`VERSCHUIF`, `VERSCHUIF_MAX`) met vertrek, aankomst, reistijd en
    verschil, plus de wat-als-snelheid; de schuif en snelheid staan niet meer op het tabblad Reis (knop "Eerder of later,
    snelheid → Reisplan").
  - Bruggen: **voormelding telt niet mee in de reistijd** (`passeerBrug`: opening vanaf aankomst bij de brug); het
    aanvraagmoment staat in het brugkaartje en de tijdlijn, ook als het vóór het vertrek ligt. Brug te laag bij hoogwater:
    **tijdsvenster van doorvaart zonder opening** (`passageVenster`) in het kaartje, de tijdlijn en de vensters.
  - Diepte: vaarwegen met ≥ 1 m kielspeling niet vermeld (`KIELSPELING` in `brugRegel`).
  - Bronnen alleen op het tabblad Bronnen & uitleg: bronnaam weg uit brugkaartjes, dieptekaartjes en windmelding.
  - Tests `tests/versie13.test.mjs` (16–19): voormelding, speling, kielspeling, doorvaartvenster. 32/32.
- 07-12-2026: **versie 1.2 gepubliceerd** via pull request #11 naar `main` (samengevoegd na 28/28 tests en `npm run controle`);
  live op https://arjen-geluk.github.io/navigation/rijnmond/ na de volgende Pages-run. Lokale controle tegen de officiële
  stroomatlas (alleen lokaal): rivieren voldoen (mediaan 0,21 kn, kentering mediaan +2 min). `npm run atlas:verzamel`
  getest: Matroos gaf de lijst met analysetijden niet, de terugval (elke 6 uur) haalde de run van 07-12 00:00 UTC op.
- 07-12-2026: **versie 1.2** (branch `rijnmond-atlas`, sessie lijn 2; details in `atlas/VOORTGANG_ATLAS.md`):
  - **Stroomatlas** na de RWS-verwachting: `bron/kern/45_atlas.js` + `gegevens/atlas.json`; volgorde in `stroomOp`:
    RWS-verwachting → privé-laag (als geladen) → stroomatlas (alleen atlasgebied) → 0 met de bestaande melding. Bij Nieuwe
    Waterweg/Maasmond, Hartelkanaal en Spui de waarschuwing "grove schatting, kan 0,5–1 kn en tot een uur afwijken".
  - **Vertrek t.o.v. HW Hoek van Holland** (verzoek Arjen 07-12-2026), kleine wijziging in de passagetool: `hwRelatief` en
    `hwTekst` in `45_atlas.js`; in `bron/ui/30_reis.js` (`hwHvH`) bij elk vertrekvenster, bij de schuif en bij het vertrek in de
    uitkomst: "HW HvH −1:05 (HW 13:45 astronomisch; RWS-verwachting 13:32)". Ook in de gedeelde reis (tekst + `hw=` in de
    link) en in de agenda (.ics). Het HW is het dichtstbijzijnde astronomische HW; de RWS-verwachting van hetzelfde HW staat
    erbij als die er is (tot ~4 dagen vooruit).
  - Tekst aangepast (verzoek Arjen 07-12-2026): bij een vertrekvenster, in de uitkomst en in de gedeelde reis staat nu
    "advies vertrek = 1:05 uur voor HW HvH (HW op 13:45; RWS-verwachting 13:32)"; bij een verschoven of zelf gekozen vertrek
    zonder "advies vertrek =". In de link `hw=-1:05` (`hwKort`). Engels: "advised departure = 1:05 h before HW Hook of Holland".
  - Tijdschuif op het tabblad Reisplan (verzoek Arjen 07-12-2026): onder het blok Bruggen en sluizen dezelfde schuif als bij
    Gekozen vertrek (−15/+15 min, schuif, terug naar het venster), gekoppeld aan `S.schuif`. Schuiven rekent de route opnieuw;
    de brugkaartjes tonen dan de vrije hoogte en ruimte op het nieuwe passeertijdstip (getest: Nieuwe Leuvebrug 4,62 m →
    4,27 m bij +30 min).
  - Tests `tests/atlas.test.mjs` (9): weging, interpolatie, dichtstbijzijnde HW, afkappen, correctie, buiten het gebied,
    HW uit een reeks, HW HvH-tekst, route na de verwachting. Alle 28 tests slagen.
- 06-12-2026: **versie 1.1 gepubliceerd** via een pull request naar `main` (samengevoegd na 19/19 tests en `npm run controle`); live op https://arjen-geluk.github.io/navigation/rijnmond/. Vooraf is de branch herschreven (besluit Arjen): de eerste versie had in `rijnmond/CLAUDE.md` de namen en maten van de eigen schepen en in een test hun lengtes; die staan niet in de geschiedenis van `main`.
- 06-12-2026: **versie 1.1**: kern `bron/kern/65_vensters.js` (tijdvak, vensterreeks per 30 min, gunstige vensters, schuif,
  brugregel met hoogwater per brug, havenfilter); kolkmaat en breedte doorvaartopening in `50_route.js`; havens uit VIN
  (`vinharbour`, `berth`) en OpenStreetMap (`beheer/haal_osm_havens.mjs`); pagina: vensterlijst, schuif ±15 min (±3 uur),
  wat-als snelheid ±1 kn, vertrekgrafiek over het tijdvak met de vensters gemarkeerd, reisplan en kaart met de brugregel,
  schip met lengte en breedte en snelheid in kn of km/h, havenlijst per soort en op lengte, aanwijzen op de kaart
  (vertrekpunt, bestemming, thuishaven). Kalender *Weken vooruit* en `planDag` verwijderd. Testschepen kregen (verzonnen)
  lengte en breedte; `tests/versie11.test.mjs` (7 tests). OSM (ODbL) in `docs/BRONNEN.md` en op de pagina. Design system:
  component *Vensterlijst* toegevoegd (README, preview, bundle.css).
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
- **Vensters (1.1):** tijdvak = 00:00 de dag vóór tot 24:00 de dag ná de gekozen dag (lokale tijd); reeks per 30 min; een
  gunstig venster is een vertrektijd met de kortste reistijd binnen ±3 uur (ongeveer één per getij), verfijnd op 15 min;
  vensters die > 1,5 × zo lang duren als het snelste vallen weg; > 1,15 × het snelste wordt oranje. Het venster is
  [vertrek, vertrek + 30 min]. Standaard gekozen: het snelste venster op de gekozen dag dat nog niet voorbij is.
- **Schuif (1.1):** −3 tot +3 uur rond het venster, per 15 min; wat-als snelheid −3 tot +3 kn (stap 1 kn), niet bewaard.
- **Brugregel (1.1):** speling bij hoogwater = onderkant (dicht of vast) − hoogste waterstand bij de brug in het tijdvak
  (zelfde waterbron als de route: gemeten → verwachting → astronomisch, per 10 min) − doorvaarthoogte. Altijd vermeld:
  bruggen met opening, wachten op getij of onbekende gegevens, en alle sluizen. Bruggen over een sluishoofd gaan open met
  de schutting en staan bij de sluis (niet apart).
- **Havens op lengte (1.1):** bekende maximale lengte → lengte ≤ max. Onbekend: jachthaven alleen tot 20 m; overige havens
  en ligplaatsen altijd (zelf controleren). Havens en ligplaatsen uit VIN alleen als ze voor de pleziervaart zijn (zie
  `docs/BRONNEN.md` §7); ligplaatsen liggen op het midden van de kade.
- **Kolkmaat (1.1):** een sluis is alleen bruikbaar als er een kolk is met lengte ≥ schip en breedte ≥ schip; ontbreekt een
  maat in VIN, dan telt hij niet mee en volgt "kolkmaat onbekend, zelf controleren". Brug: zijn alle doorvaartopeningen
  bekend en allemaal smaller dan het schip, dan kan het schip er niet door.
- **Aanwijzen op de kaart (1.1):** de klik springt naar de dichtstbijzijnde haven of plaats binnen 500 m (die past bij de lengte),
  anders naar het dichtstbijzijnde punt op een vaarweg.
- **Aankomen vóór** blijft als tweede manier van rekenen (laatste vertrektijd), naast de vensters.
- **Ver vooruit (1.1, i.p.v. de kalender):** voor een dag na het einde van de stroomverwachting rekent de tool met het
  astronomisch getij (bijgehaald) en zonder stroom (of met eigen stroomgegevens) en meldt dat.
- Pages via Actions (keuze Arjen, 06-12-2026): de modelrun wordt bij elke publicatie (push op `main` en elke 3 uur) opgehaald en
  alleen gepubliceerd; `data/rmm.json` in git blijft als terugvaloptie als Matroos niet bereikbaar is.
- Vertrekgrafiek: groen = binnen 15% van de snelste reistijd en zonder opening of > 15 min wachten.
- Wind (Open-Meteo) alleen als waarschuwing op open water, vanaf 17 kn (5 Bft); niet in de vaartijd verwerkt.
- Pagina: omgeving (waterstanden, modelrun) wordt in localStorage bewaard (~1 MB) voor gebruik zonder internet.
- Testschepen: snelheid door het water 6 kn, lengte 14 m × 4,20 m (hoog) en 9,50 m × 3,10 m (laag) (aannames, alleen om te testen).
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
- **Getij 2028**: RWS geeft nu tot en met 31-12-2027. Draai `npm run getij` opnieuw zodra 2028 er is; tot dan rekent een reis in 2028 zonder stroom.
- **Enige venster is een randgeval**: ligt het betere vertrek meer dan 3 uur na het tijdvak, of blijft er anders niets over, dan staat er nog een
  traag venster. Testschip hoog (gestreken) Leuvehaven → Gouda op 12-12: alleen zo 23h45 met 6 uur; ma 05h00 is veel sneller. Gevonden 12-12-2026.
- `npm run vin` werkt niet meer: het roept het verwijderde `haal_osm_havens.mjs` aan en haalt niet heel Nederland op. Volg tot dan de
  stappen in `docs/VAARWEGEN_VIN.md`.
- **NLTides-export nodig (Arjen):** stroompunten op de Lek tussen Hagestein en Amerongen (daar heeft het RWS-model geen
  stroming), ongeveer elke 2 km: 51,990 N 5,13 E · 51,977 N 5,19 E · 51,964 N 5,23 E (Culemborg) · 51,963 N 5,29 E ·
  51,968 N 5,35 E · 51,969 N 5,40 E (Maurik) · 51,985 N 5,46 E (Amerongen); plus voor de toets van fase 4 een paar punten in
  het RMM-gebied (Nieuwe Maas Leuvehaven, Hollandsche IJssel Krimpen, Noord, Oude Maas Spijkenisse, Dordtsche Kil). Zet
  de XML's in `lokaal/rijnmond/nltides/` en draai `npm run nltides`.
- Design system: de vensterlijst met schuif staat sinds 1.1 als component *Vensterlijst* in het design system; brugkaartje,
  tijdlijn en vertrekgrafiek nog niet (alleen de kleuren).
- Maximale lengte per haven is voor de meeste havens onbekend (19 van 418): gemeentelijke havenverordeningen per gemeente
  zouden meer geven (Rotterdam, Dordrecht, Gouda, Schiedam, Vlaardingen, Maassluis); nu niet gedaan.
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
- QR-code voor de deellink van het schip.
- Engelse teksten voor de meldingen uit de rekenkern.
- GPS-snelheid over de grond gebruiken om de opgegeven snelheid te controleren.
