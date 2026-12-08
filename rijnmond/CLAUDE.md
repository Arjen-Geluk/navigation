# CLAUDE.md – Rijnmond Passage (voorheen Vertrektool Rijnmond)

Deze map (`navigation/rijnmond`) bevat de vertrektool voor de rivieren en kanalen rond Rotterdam. Het volledige ontwerp staat in `docs/ONTWERP.md`. Lees dat altijd eerst, samen met `VOORTGANG.md` en de `CLAUDE.md` in de root van de repo (conventies, huisstijl, favicon, licentie). Die root-conventies gelden ook hier; waar dit bestand een uitzondering maakt, staat dat erbij.

## Huidige opdracht: versie 1.1 (06-12-2026)

Versie 1 is af en gepubliceerd. Werk nu **zelfstandig** door aan versie 1.1, zonder na elke stap te vragen. Begin met `VOORTGANG.md`.

**A. Versie 1.1** – de besluiten van 06-12-2026 in `docs/ONTWERP.md` (§6 *Werkwijze van de tool*, §4 Havens, §6 Sluis, §7, §8):
1. Invoer dag + vertrekpunt + bestemming; tijdvak vast **dag ± 1 dag**; **lijst van gunstige vertrekvensters van 30 minuten**, elk met **eigen route** (route kan per venster verschillen); de schipper kiest een venster; de kaart toont de route van dat venster. De tab *Weken vooruit* (kalender) vervalt; weken vooruit gaat via de gekozen dag.
2. **Schuif** vanaf het gekozen venster, eerder/later **per 15 minuten**, met direct het effect op aankomst, reistijd, stroom, bruggen en sluizen.
3. **Brugregel:** brug alleen tonen als er een opening nodig is of als de speling bij het hoogste water in het tijdvak **< 50 cm** is; dan die speling bij dat hoogwater tonen.
4. Scheepsbestand: **lengte en breedte**; havenlijst filtert op maximale lengte per haven (bron uitzoeken, geen wateralmanak); sluizen: kolklengte/-breedte tegen het schip. Snelheid invoerbaar in kn of km/h.
5. Vertrekpunt, bestemming en thuishaven **aanwijzen op de kaart** (springt naar vaarweg of haven).
6. Testreizen bijwerken en uitbreiden (vensters, schuif, brugregel, lengtefilter, kolkmaat); alles groen.
7. Werk op een nieuwe branch `rijnmond-1.1` vanaf `main`. **Pushen mag zonder te stoppen** (besluit Arjen, 06-12-2026), net als een pull request naar `main` maken en samenvoegen zodra alle tests slagen en `npm run controle` (privacy) slaagt. Meld in `VOORTGANG.md` wat er is gepubliceerd.

**B. Lijn 2 (eigen open stroomatlas) loopt in een aparte sessie** in een eigen git-worktree (`C:\Users\arjen\code\navigation-atlas`, branch `rijnmond-atlas`), met de opdracht in `lokaal/rijnmond/atlas/OPDRACHT_ATLAS.md`. Werk daar in deze sessie niet aan en raak `lokaal/rijnmond/atlas/` niet aan. Later wordt de atlas als rekenregels in de rekenkern opgenomen (privé-laag-plek: stroom na de RWS-verwachting).

Eigen schepen: twee; naam, maten en snelheid staan alleen in `lokaal/rijnmond/` (nooit in openbare bestanden).

## Oorspronkelijke opdracht versie 1 (afgerond)

Werk zelfstandig door tot het **eindresultaat van versie 1** af is. Stop niet na een stap om te vragen of je verder mag. Begin bij elke start, ook na een onderbreking, met `VOORTGANG.md`: daar staat waar je gebleven bent en wat de volgende stap is.

**Twee lijnen (ONTWERP §2):**
1. **Thuisversie** (versie 1): de passagetool met stroomatlas uit NLTides, alleen voor thuisgebruik door Arjen en Hanneke. NLTides-gegevens alleen in `lokaal/rijnmond/nltides/` en als privé-bestand dat in de browser wordt ingeladen (ONTWERP §6b). De code zelf is openbaar en geschikt voor anderen; de openbare pagina bevat alleen open gegevens.
2. **Eigen open stroomatlas** (fase 4, na versie 1): afleiden uit RWS `fews_rmm_km` en het astronomisch getij van Hoek van Holland, toetsen tegen NLTides tot hij voldoet aan de goedkeuringseis (ONTWERP §6d). Werk na versie 1 door aan lijn 2 tot de toets slaagt of tot je vastloopt; rapporteer de uitkomst per punt in `RAPPORT.md`. Zet de eigen atlas pas in de openbare versie na Arjens goedkeuring. Na goedkeuring gaan de lijnen samen: de eigen atlas vervangt NLTides ook in de thuisversie en er is één openbare versie; NLTides blijft alleen als controle.

**Eindresultaat versie 1** (alles moet waar zijn):
1. Fase 1 afgerond: elke bron uit ONTWERP §5 die voor versie 1 nodig is, is echt opgehaald en getoetst. In `docs/BRONNEN.md` staat per bron: URL, formaat, dekking, verversing, licentie, betrouwbaarheid en een voorbeeld met tijdstempel.
2. Fase 2 afgerond: het rekenmodel rekent voor het gebied van versie 1 (getijgebied + Lek tot Amerongen + Merwedekanaal + Haringvliet tot Hellevoetsluis). Het rekent vertrek → aankomst en aankomen vóór → laatste vertrek, met bruggen (vrije hoogte, bedientijden, voormelding), sluizen, stremmingen, routekeuze en de terugreis ("naar huis").
3. Fase 3 afgerond: de pagina `index.html` werkt lokaal met alle ⭐-onderdelen uit ONTWERP §8 en §9 (startscherm, vertrekgrafiek, brugkaartjes, reisplan als tijdlijn, kaart met tijdschuif, schip invoeren en bewaren, thuishaven en "naar huis", locatie van de telefoon, werken zonder internet, versheid zichtbaar), plus de planningsstand weken vooruit (ONTWERP §6a) en het inladen van de privé-laag (ONTWERP §6b).
4. Alle testreizen slagen (zie hieronder).
5. `RAPPORT.md` is geschreven (zie hieronder).
6. Alles is lokaal gecommit op de branch `rijnmond` (vanaf `main`), klaar om te pushen en als pull request samen te voegen.

## Wanneer je wél stopt en het aan Arjen vraagt
Alleen in deze gevallen:
- ~~Vóór de eerste push~~: vervallen (06-12-2026). Pushen en samenvoegen mag, mits alle tests en de privacycontrole slagen; nooit eigen schepen of NLTides-gegevens in de repo.
- Als je wilt afwijken van een vast uitgangspunt, een besluit in het ontwerp of een conventie uit de root-`CLAUDE.md` (behalve de uitzonderingen hieronder).
- Als iets een account, API-sleutel of betaling nodig heeft.
- Als je bestanden buiten `rijnmond/` wilt wijzigen of verwijderen. Uitzonderingen, die mogen wel: de tegel in de root-`index.html` (landingspagina), de lijst *Inhoud* in de root-`CLAUDE.md`, `lokaal/rijnmond/` en een workflow in `.github/workflows/`.

**Al het andere los je zelf op**, en je schrijft het op in `VOORTGANG.md`:
- **Keuze binnen het ontwerp:** kies de redelijkste en noteer hem als *aanname* met reden.
- **Bron niet bereikbaar of anders dan verwacht:** probeer een alternatief (een andere RWS-route, astronomisch getij). Lukt dat niet, gebruik dan een duidelijk gemarkeerde tussenoplossing, noteer het als *open punt* en werk verder.
- **Ontbrekend gegeven** (bijvoorbeeld de bedientijden van een brug): zet het als *ontbreekt* in de data. Het model meldt die brug dan als "onbekend, zelf controleren", en je gaat verder.

## Vaste uitgangspunten
- **Eenheden:** knopen voor snelheid; kilometers langs de vaarweg (rivierkilometers); hoogtes in m t.o.v. NAP; lokale tijd (Europe/Amsterdam) in de uitvoer.
- **Echte data:** haal echte data op en schat niet. Bij elke waarde horen de bron, de tijdstempel en het soort: **gemeten**, **verwachting** of **astronomisch**. Volgorde: gemeten tot nu → verwachting → astronomisch.
- **Bruggen:**
  - vrije hoogte = onderkant brug (NAP) − waterstand ter plekke (NAP); past als vrije hoogte ≥ doorvaarthoogte;
  - **marge standaard 0**: toon altijd de overgebleven ruimte in cm, de schipper beslist zelf. Sinds 07-12-2026 (besluit Arjen) kan de schipper op het tabblad Reis een gewenste speling opgeven; een brug past dan pas bij vrije hoogte ≥ doorvaarthoogte + speling.
- **Geen eigen stroommodel of stroomatlas** uit historische gegevens. Gebruik bestaande bronnen (ONTWERP §5). Stroming buiten de verwachting: de stroomatlas-methode met NLTides-Diamond-tabellen (ONTWERP §6c).
- **NLTides-export:** snelheid staat in **m/s**, tijden in MET. De volledige export voor de thuisversie komt in `lokaal/rijnmond/nltides/`. Voorbeeld: `lokaal/rijnmond/nltides_test/NLTR78_20261205.xml`. Ontbreken Diamond-tabellen of exports voor punten die je nodig hebt, zet dan in `VOORTGANG.md` welke punten (ID en coördinaten) Arjen moet exporteren of overnemen; dat is een handeling in het Windows-programma die jij niet kunt doen. Werk intussen verder met het voorbeeldbestand.
- **Diepgang** telt alleen in de Biesbosch.
- **Privacy:**
  - geen scheepsnamen in openbare bestanden, **behalve** de bekende schepen in `gegevens/schepen.json` (besluit Arjen 07-12-2026): scheepsnamen en scheepsgegevens zijn vaak algemeen bekend en mogen in de lijst; **nooit eigenaren** aan schepen koppelen. Gegevens die een schipper via een deellink deelt, mogen in die lijst worden opgenomen;
  - eigen schepen staan in `lokaal/rijnmond/` in de root van de repo (`lokaal/` staat al in `.gitignore`); test met `schepen/testschip_*.json` (naamloos, verzonnen waarden);
  - de pagina bewaart scheepsgegevens alleen in de browser van de gebruiker en verstuurt niets;
  - gegevens met licentie (HP33/NLTides, QuickTide) alleen in `lokaal/rijnmond/`, nooit committen, ook niet in tests of voorbeelden. Sinds 08-12-2026 kan de pagina ze niet meer laden (besluit Arjen); de privé-laag (`bron/kern/70_prive.js`) is er alleen nog voor beheer en tests en zit niet in `index.html`. Test de privé-laag met een verzonnen voorbeeldbestand in hetzelfde XML-formaat als de NLTides-export.
- **Bronvermelding** is een harde eis: zie ONTWERP §9. Elke bron met naam, eigenaar, link, licentie en tijdstempel, in de pagina én in `docs/BRONNEN.md`.
- **Disclaimer** op de pagina: hulpmiddel; officiële berichten aan de scheepvaart gaan voor.
- **Licentie:** sluit aan bij de rest van de repo (CC BY-NC-ND). Bronvermelding van RWS en andere bronnen op de pagina.

## Techniek
- **Sluit aan bij de repo.** Lees eerst de root-`CLAUDE.md` en kijk hoe `wedstrijden/` en `getijkaart/` zijn opgebouwd. `wedstrijden/` heeft bron in `bron/` (kern, ui, stijl), een buildstap naar één zelfstandige `index.html`, gegevens in `gegevens/` en tests in `test/`. Volg die opbouw. Wijzig niets aan de andere tools.
- **Pagina:**
  - één zelfstandige `rijnmond/index.html`, alles inline (conventie van de repo);
  - huisstijl uit het design system *Navigation*: tokens en componenten, start vanaf het skelet `wedstrijden/bron/pagina.html`, terugknop "← Navigatie" en favicon-blok volgens de root-`CLAUDE.md`;
  - kaart zoals in `getijkaart/` (zelfde aanpak, inline);
  - groot en contrastrijk, licht en donker thema, Nederlands en Engels.
- **Uitzonderingen op "alles inline"** (besloten in het ontwerp, geen akkoord meer nodig). Gebruik ze **alleen als het echt nodig is**. Blijkt een uitzondering niet nodig, draai haar dan zelf terug naar "alles inline" en noteer dat in `VOORTGANG.md`:
  - **Werken zonder internet:** een service worker (`sw.js`) en een manifest naast `index.html`. Die moeten technisch losse bestanden zijn.
  - **Data:** opgehaalde data als JSON in `rijnmond/data/`, als de browser de bronnen niet zelf kan aanspreken. De getijkaart haalt RWsOS wel rechtstreeks in de browser op; test eerst of dat voor Matroos en vaarweginformatie ook kan.
- **Ophaalscripts** (Node, zoals in `wedstrijden/`, of Python) in `rijnmond/beheer/` of `rijnmond/scripts/`. De ruwe data gaat naar `rijnmond/data/ruw/` (niet committen).
- **Data verversen:** kan de browser de bronnen niet zelf aanspreken (CORS), maak dan een GitHub Action in `.github/workflows/` die elke paar uur ophaalt en `rijnmond/data/*.json` bijwerkt. De workflow gaat pas mee bij de push na Arjens akkoord.
- **Rekenkern** los van de pagina (`bron/kern/`), zodat die ook vanuit Node te testen is.
- **Landingspagina:** voeg een tegel toe in de root-`index.html` en een regel in *Inhoud* van de root-`CLAUDE.md`, in dezelfde stijl als de andere tools.
- **Werk op een branch** `rijnmond` vanaf `main`.

## Testreizen (na elke wijziging aan het model)
Leg ze vast in `tests/` en draai ze met één commando. Per reis controleer je dat de uitkomst klopt met het gezond verstand en met de data:
1. Leuvehaven → Gouda (Julianasluis), testschip_hoog (mast 22 m, gerekend gestreken 3,20 m): Nieuwe Leuvebrug en Algerabrug beoordeeld; bedientijden sluis Gouda meegenomen.
2. Leuvehaven → Hoek van Holland en terug ("naar huis"): een vertrek met de stroom mee is sneller dan tegen de stroom in.
3. Eiland van Maurik → Leuvehaven: sluis Hagestein, overgang van peil naar getij.
4. Leuvehaven → Dordrecht: routekeuze tussen de Noord en de Oude Maas.
5. testschip_laag naar de thuishaven achter de Kleine Parksluis: vaste overspanning, waterstand Nieuwe Maas.
6. Aankomen vóór sluitingstijd van een sluis → laatste vertrektijd.
7. Biesbosch met diepgang: een kreek die bij te weinig water dicht is.
8. Brug zonder bekende gegevens → melding "onbekend, zelf controleren".

Controleer de pagina ook visueel (bijvoorbeeld met een headless browser en een screenshot) op telefoonformaat.

## Bijhouden
- `VOORTGANG.md`: werk deze bij na elke afgeronde stap en commit dan. Vaste kopjes: *Stand*, *Volgende stap*, *Gedaan*, *Aannames*, *Open punten*, *Ideeën – later*.
- Commit klein en vaak, met een duidelijke Nederlandse commitboodschap.
- `RAPPORT.md` aan het eind, voor terugkoppeling aan het Claude-project:
  - wat er gebouwd is;
  - de bronnen met hun betrouwbaarheid;
  - de aannames;
  - de open punten;
  - de uitkomsten van de testreizen;
  - voorstellen voor het ontwerp en de roadmap.

## Lessen (07/08-12-2026)
- **Ontbrekende gegevens geven schijnvoordeel.** Zijtakken zonder of met zwakke stroomgegevens (Rietbaan naast de Noord,
  Bakkerskil naast de Nieuwe Maas) wonnen met stroom tegen een paar minuten en gaven zigzagroutes. Opgelost met
  `WISSEL_STRAF` (2 min per wissel van vaarweg, alleen voor de keuze). Komt er een vaarweg bij zonder stroom, controleer dan
  of hij niet alleen daardoor wint.
- **Bedientijden van VIN: de toelichting is vrije tekst op drie niveaus** — bij de bedientijden, bij de periode en bij de
  bedienregel. Aanvraagtermijnen en "op afroep" staan vaak bij de regel; lees ze op het openingsmoment (`voormelding(net, bt,
  tOpen)`). Tests 22 en 23 tonen de herkende vormen; een nieuwe schrijfwijze eerst daar toevoegen. Zinnen niet knippen na
  "tel." (anders valt het telefoonnummer weg). Zinnen over bijzondere transporten tellen niet.
- **De browser bewaart de scheepslijst** (`opslag 'schepen'`). Wat uit `gegevens/schepen.json` komt (volgorde, aangevulde
  gegevens) moet bij het tonen opnieuw worden toegepast, anders ziet een bestaande gebruiker de oude stand.
- **Testen in de preview:** de service worker serveert de vorige `index.html`. Eerst uitschrijven en de caches legen, dan
  herladen. Een wijziging alleen van de hash herlaadt de pagina niet.
- **Dag, datum en tijd** (`dagKlok`) met vaste spaties; een venster van–tot met woordverbinders, zodat ze niet over twee
  regels breken. Knoppen die soms niet nodig zijn (−1 dag) met `visibility`, niet `hidden`, zodat er niets verspringt.

## Lessen (08/09-12-2026)
- **De preview (poort 8643, `atlas-worktree`) serveert de worktree `C:\Users\arjen\code\navigation-atlas`**, niet
  `navigation`. Werk en bouw daar op een branch vanaf `origin/main`; `navigation` alleen bijwerken met `git pull --ff-only`.
- **Nooit een leeg scherm.** Valt er iets weg (geen route na +30 min, geen venster), zeg dan waarom en wat de schipper kan
  doen ("eerstvolgende passage om …", "Brugbediening staat uit"). Een melding van Arjen dat iets "wegvalt" is bijna altijd
  een geval zonder uitleg, geen rekenfout: speel het na met zijn schip en instellingen.
- **Zelfde ding, zelfde woorden.** Wat op de brugkaart "passagevenster" heet, heet zo ook in de vensterlijst en de
  tijdlijn; tel verborgen bruggen overal met hetzelfde filter. Termen sluiten aan bij vaarweginformatie.nl (*bediening*,
  niet *opening*); vinkjes kort, met het zelfstandig naamwoord ("Schrikhoogte", "Brugbediening"), en aangevinkt = de
  gewone stand.
- **Leaflet en een canvas:** de kaartpanelen vormen één stapelcontext (z-index 400); een canvas eronder komt in een eigen
  pane (`createPane`, z-index 350). Labels bij de rand van de route vragen opvulling in pixels bij `fitBounds`.
- **Telefoonformaat met een script controleren:** per tabblad elk element dat rechts buiten zijn `.paneel` valt. Lange
  scheepsnamen en `white-space:nowrap` in een grid zijn de gewone oorzaken.
- **Bewerken op Windows:** reeksen vervangingen met een klein `.cjs`-script dat elk oud stuk precies één keer moet vinden
  (alles of niets), niet met `sed`; backslashes in `node -e` gaan verloren. Bronbestanden hebben CRLF: een script dat
  een stuk met `\n` zoekt, vindt het niet; dan de Edit-tool.
- **Invoer compact en in groepjes** (Reis en Schip, 09-12-2026): wat bij elkaar hoort naast elkaar onder één groepskop
  (kruiphoogte max | gestreken, schrikhoogte stil | getij, diepgang | lengte | breedte); knoppen met één teken (📍 ⇅ ‹ › +)
  met `data-tl` voor aria-label en tooltip; vinkjes als schakelaars op één regel. Doel: op een telefoon staan de vensters
  zonder scrollen in beeld. Eerst een schets laten zien (layout), dan bouwen; daarna op 375 px én breed bekijken: een
  knop met `margin-left:auto` belandt breed helemaal rechts.
