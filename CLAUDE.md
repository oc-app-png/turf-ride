# Turf Ride

Ein Spiel für Rennradfahrer*innen: Fahrten als GPX hochladen und damit Felder (Sechsecke) auf der Karte erobern. Idee ähnlich der Lauf-App INTVL, aber fürs Rennrad.

## Ziel (Wunsch des Besitzers, 30.12.2026)

- **Turf Ride soll eines Tages öffentlich erscheinen, als Konkurrenz zu INTVL.** Bei jeder Entscheidung mitdenken und Bescheid sagen, wenn etwas einer Veröffentlichung im Weg stünde. Jetzt bleibt es eine kleine eingeladene Gruppe ohne laufende Kosten; nichts auf Vorrat bauen, aber auch nichts verbauen.
- **Vor einer Veröffentlichung nötig:**
  - Fremde sehen nur noch, wem ein Feld gehört, keine Strecken und Uhrzeiten anderer.
  - Impressum mit Anschrift (Adressdienst), rechtlich geprüfte Texte; bei Einnahmen Gewerbe und Steuern.
  - Name prüfen lassen: Es gibt schon ein GPS-Spiel „Turf“. Name, Gestaltung und Texte von INTVL nicht übernehmen.
  - Rechnen auf dem Server statt in jedem Browser, eigene Domain, bezahlte Server, eigener E-Mail-Versand, Google-Anmeldung veröffentlichen.
  - Grenzen und Bedingungen von Garmin und intervals.icu klären, besserer Schutz vor gefälschten Fahrten.
- Vorgeschlagener Zwischenschritt: Test mit 10 bis 30 Leuten aus einer Region oder einem Radverein.

## Stand

- Prototyp ohne Build-Schritt: `index.html` (Seitenaufbau), `css/style.css`, Skripte unter `js/`.
- Die Skripte sind **klassische Skripte, keine ES-Module**: Sie teilen sich den globalen Bereich, die Reihenfolge der `<script>`-Tags in `index.html` ist wichtig: `util` → `state` → `grid` → `gpx` → `ride` → `rules` → `light` → `map` → `orte/index` → `places` → (supabase-js 2.118.0 aus `lib/`) → `importer` → `intervals` → `backend` → `ui` → `duell` → `after` → `account` → `start` → `main`. So läuft die Seite auch direkt aus einer Datei (file://).
  - `util.js` Hilfsfunktionen · `state.js` Zustand, Farben, Einstellungen speichern · `grid.js` Sechseck-Raster · `gpx.js` GPX einlesen, Höhenmeter, Art der Fahrt · `ride.js` Fahrt aufbauen, Beispielfahrten, Privatzone · `rules.js` Spielregeln (Feld-Rangliste, Erobern, Umschließen, Stand eines Felds) · `map.js` Leaflet-Karte und Zeichnen · `importer.js` FIT-Leser, ZIP-Leser (Garmin-Export), `importFiles` · `intervals.js` Fahrten über intervals.icu holen · `backend.js` Server-Zugriff (Supabase, über `window.TR_MOCK_BACKEND` für Tests ersetzbar) · `ui.js` Oberfläche und Bedienung · `duell.js` Duelle und Platzhirsch (reine Anzeige) · `account.js` Konto-Kasten, Online-Modus, Einladungen, Übernahme lokaler Fahrten, Konto löschen · `start.js` Startseite mit Anmeldung · `main.js` Start
- Läuft über GitHub Pages: https://oc-app-png.github.io/turf-ride/ (Branch `main`, Ordner `/`).
- **Demo ausgeblendet** (Entscheidung des Besitzers, 30.12.2026): Schalter `DEMO_OFFEN` in `js/state.js` steht auf `false`. Wer nicht angemeldet ist, sieht die Startseite (`start.js`, `#gate`) mit Erklärung und Anmeldung; bis dahin wird kein Kartendienst geladen, nicht nach dem Standort gefragt und keine Fahrt gezeigt. Der Kasten `#acct` wandert zwischen Startseite und Reiter „Du“. Zum Wiedereinschalten der Demo den Schalter auf `true` stellen (Tests: `window.TR_DEMO_OFFEN`). Fahrten im Browser bleiben erhalten und lassen sich nach der Anmeldung übernehmen.
- **Zwei Modi:** Ist die Demo offen, läuft sie ohne Anmeldung (Beispielfahrten, Fahrten im `localStorage`, Testmodus). Mit Anmeldung und Einladung läuft der **Online-Modus** mit Supabase: gemeinsame Karte, Fahrten in der Datenbank.
- Backend: Supabase-Projekt `kmxrxdeqmlgajoscsbzw` (Frankfurt). Öffentlicher Schlüssel steht in `js/backend.js` (darf öffentlich sein). Schema in `supabase/schema.sql`. Nur `js/backend.js` kennt Supabase.
- Entscheidung des Besitzers: **vorerst Web-Version bleiben** und dort alle Features einbauen. Native App (iOS/Android) erst später.
- Sprache der Oberfläche, der Commits und der Gespräche mit dem Besitzer: **Deutsch**.
- **Gendern mit Sternchen** in Oberfläche und Texten: Fahrer*in, Mitspieler*innen, „Neue*r Fahrer*in …“. Wo möglich neutral formulieren („Person“, „die eigenen Felder“).

## Aussehen (neuer Look, Teil 1 und 2 eingebaut)

- Vorlage: Claude-Design-Entwurf „Turf Ride: neuer Look“ (https://claude.ai/artifact/MugSXSbX2f134wiZ8MF8T8, Seite „Neuer Look“; „Trikot“, „Asphalt“, „Kartenblatt“ sind verworfen). Schrift Archivo, Blau `#1f5eff`, viel Weiß, große schräge Zahl. Dunkler Modus folgt dem Gerät.
- **Reiter** (`body[data-tab]`, `showTab()` in `ui.js`): `karte` (Übersicht), `fahrten` (Hochladen + Liste), `rang` (Rangliste + Umkämpft), `du` (Konto, Einstellungen, Testmodus, Regeln, Stand). Abschnitte tragen die Klasse `t-<Reiter>`.
- **Computer** (ab 921 px): Karte über die ganze Fläche, links schwebende Karte; die Rangliste steht mit in der Übersicht, unten links in der Karte „Deine letzte Fahrt“. `leftPad()`/`centerOn()` in `map.js` gleichen die verdeckte linke Seite aus.
- **Handy** (bis 920 px): Karte oben, Übersicht darunter (Höhe wird gemessen: `--sheet`), Menü unten. Feld- und Fahrt-Kasten legen sich über die Übersicht. „Zeigen“ springt zurück zur Karte (`toMap()`).
- Personen haben einen runden Buchstaben in ihrer Farbe (`avatar()` in `state.js`, Farben `--p1…6`, Schrift darauf `--i1…6`).
- `setMsg` blendet die Meldung kurz unten ein (`#toast`), wenn der Reiter „Fahrten“ nicht offen ist.
- **Helle Karte** (`light.js`, Standard): OpenFreeMap, Stil „Bright“, über MapLibre 5.24.2 und `@maplibre/maplibre-gl-leaflet` 0.1.4 (aus `lib/`, erst bei Bedarf geladen). Ortsnamen deutsch, wo vorhanden. Klappt das Laden nicht, springt die Karte auf CyclOSM um, die gespeicherte Wahl bleibt. Kartenwahl steht in den Einstellungen als `karte` (früher `base`; nur OpenTopoMap wird von dort übernommen).
- **Kleine Karten** in der Fahrtenliste (`after.js`): Strecke und Felder als SVG, dahinter ein Kartenbild aus einer unsichtbaren MapLibre-Karte (`snapshot()`, nacheinander, nur für sichtbare Einträge, nur bei heller Karte).
- **Nach der Fahrt** (`openAfter()`): erscheint nach dem Hochladen einer einzelnen Fahrt und bei „Zeigen“ nach dem automatischen Abruf. Wichtigstes Ergebnis groß, darunter wer wie viele Felder verliert (`r.stolen` aus `recompute`). **Teilen** erzeugt ein Bild im Browser (1080 × 1350), ohne Namen von Mitspieler*innen und nur mit dem sichtbaren Teil der Strecke; am Handy über das Teilen-Menü, sonst als Download.
- **Ortsnamen** (`places.js`): „2,3 km nördlich von Gauting“ statt „Feld 12 / 34“. Orte aus GeoNames (CC BY 4.0) liegen in `js/orte/` (nur Europa, 5°-Kacheln, erzeugt mit `tools/orte.js`), kein fremder Dienst wird gefragt. Ohne Ort im Umkreis von 20 km bleibt die Feldnummer.

## Technik

- **Fremde Programmteile und Schrift liegen im Repo unter `lib/`** (unverändert aus npm bzw. Google Fonts, mit Lizenzdateien, Versionsnummer im Ordnernamen). Nichts mehr von cdnjs, jsDelivr oder Google Fonts laden: Datenschutz. Bei einem Update neuen Ordner anlegen und Pfade in `index.html` bzw. `js/light.js` ändern.
- Karte: Leaflet 1.9.4. Kartenstile: Hell (OpenFreeMap, Standard), CyclOSM und OpenTopoMap, umschaltbar.
- Raster: eigenes Sechseck-Raster (pointy-top, axiale Koordinaten) in Web-Mercator-Einheiten. Kantenlänge wählbar 250 m, 500 m (Standard) oder 1 km, umgerechnet über `cos(latRef)`. Später durch H3 ersetzen.
- `localStorage`-Schlüssel: `rr-rides-v1` (hochgeladene Fahrten), `rr-prefs-v2` (Einstellungen). Bei inkompatiblen Änderungen Versionsnummer erhöhen.
- Beispielfahrten werden im Code erzeugt (`makeSample`), sind ausgedacht und folgen keinen Straßen. Sie sind als „Beispiel“ markiert und abschaltbar.

## Spielregeln (so umgesetzt)

- **Drei getrennte Reviere: Rennrad, Gravel, MTB** (Entscheidung des Besitzers). Umschalter in der Karte über „Wettbewerb / Meine Karte“. Je Revier eigene Feld-Besitzer, Feld-Ranglisten, Ranglisten, „Entdeckt“, „Am Stück“, Umkämpfte Felder und **eigene „Meine Karte“**. Eine Gravel-Fahrt nimmt keinem Rennrad-Feld etwas ab. Technik: `catOf(ride)` (road/gravel/mtb/none), `pool()` = alle Fahrten des Modus (für Raster-Breite `latRef` und Farben, damit sie zwischen Revieren gleich bleiben), `active()` = nur gewähltes Revier, `listRides()` = Revier plus nicht wertbare (E-Bike, Alltag) für die Fahrtenliste. Nach Hochladen/Bearbeiten einer einzelnen Fahrt wechselt die Karte in deren Revier (`followCat`). Gewähltes Revier wird in den Einstellungen gemerkt.
- **Feld-Rangliste:** Jedes Feld zählt pro Person die Fahrtage der letzten 28 Tage (`WINDOW`, höchstens 1 pro Tag, Kalendertag Europe/Berlin). Kein Bonus.
- **Erobern nur durch Fahren:** Fahrten werden nach Datum abgespielt. Wer durchfährt und danach allein ganz oben steht, bekommt das Feld. Gleichstand gewinnt der Besitz. Ohne Fahrt ändert sich nie etwas (Platzhirsch). Erklär-Satz: „Fährst du durch ein Feld und stehst danach in seiner Rangliste ganz oben, gehört es dir. Sonst bleibt es, wem es gehört.“
- **Umschließen** (Einstellung „Aus / Nur freie / Auch fremde“, Standard „Nur freie“, die zwei Pläne zum Vergleichen): **Nur eine einzelne Fahrt umschließt** (Entscheidung des Besitzers, 28.12.2026): Alles, was von den Feldern **einer** Fahrt plus deren Lücke am Start/Ziel ganz umringt ist, wird „umschlossen“ (gestrichelt). Felder aus früheren Fahrten zählen nicht als Rand, mehrere Fahrten zusammen umschließen also nichts. Das umrundete Gebiet einer Fahrt, das danach ihr gehört, steht in `r.inner` und wird bei ausgewählter Fahrt, „Nach der Fahrt“, kleinen Karten und Teilen-Bild deutlich gefüllt. Bei „Nur freie“ nur Felder ohne Besitz, bei „Auch fremde“ auch Felder anderer. Umschlossene Felder sind schwach: Wer durchfährt, übernimmt sofort. Fährt man selbst durch, werden sie normal. Keine Obergrenze (Beispielrunde mit 12 km Radius umschließt rund 400 km²).
- **Feld-Info** (Feld antippen): Besitz („Gehört dir“), erobert/umschlossen am, Entdecker*in, Feld-Rangliste mit Platz 1, Platz 2 und eigenem Platz samt Person davor, Knapp-dran-Hinweis für beide Seiten („… ist dir auf den Fersen“, „Nur noch 1 Fahrt …“, „Dir fehlen noch N Fahrten“).
- **Umkämpfte Felder** (Kasten unter der Rangliste): eigene Felder, die jemand mit der nächsten Fahrt holen kann, und fremde Felder, die man selbst mit 1 Fahrt holt.
- **Duelle** (`duell.js`, Reiter Rangliste bzw. Übersicht am Computer): „du gegen …“, wie viele Felder ihr euch im laufenden **Kalendermonat** (Europe/Berlin) gegenseitig abgenommen habt, darunter das Ergebnis des Vormonats. Grundlage ist `state.duels` (jeder Besitzwechsel einzeln, aus `recompute`; wechselt ein Feld mehrmals, zählt es jedes Mal). Antippen hebt die umkämpften Felder auf der Karte hervor (`state.duel`, Farbe = heutiger Besitz), „Alle zeigen“, eine Fahrt wählen oder neu rechnen hebt es auf. Je Revier getrennt, nur Anzeige, keine Regel.
- **Platzhirsch** (`duell.js`): Feld-Info zeigt „Gehört … seit N Tagen“ ohne Unterbrechung (`owners.since`; zurückgeholt = von vorn, selbst durch ein umschlossenes Feld fahren unterbricht nicht). Liste der am längsten gehaltenen Felder, gebündelt nach der Fahrt, mit der sie erobert wurden. Am Handy steht das älteste Feld in der Übersicht, solange kein Feld in Gefahr ist (`#alarm.calm`). Zeichen ist ein selbst gezeichneter **Hirsch** (`HIRSCH`, Wunsch des Besitzers), im Kreis in der Farbe der Person. Bringt keinen Vorteil im Spiel.
- **Meine Karte** (Umschalter unten in der Karte „Wettbewerb / Meine Karte“): nur eigene jemals befahrene Felder und eigene Fahrten, ohne Wettbewerb. Feld-Info zeigt, an wie vielen Tagen man dort war.
- Rangliste umschaltbar: **Revier** (Felder im Besitz, inkl. umschlossene), **Am Stück** (größtes zusammenhängendes Revier), **Entdeckt**.
- Zweite Wertung **„Entdeckt“**: alle Felder, die eine Person jemals (gewertet) befahren hat; kann nicht verloren gehen. Rangliste umschaltbar „Revier“ / „Entdeckt“, oben in der Karte die eigene Zahl. Chip an jeder Fahrt: „X entdeckt · Y abgenommen“ (entdeckt = für diese Person neu).
- Nicht gewertet: Ø über 45 km/h, über 90 km/h für eine Minute, GPS-Sprünge, unter 1 km, E-Bike-Fahrten, **Alltagsfahrten**.
- **Arten der Fahrt:** Rennrad (`road`), Gravel, Mountainbike (`mtb`), E-Bike (`ebike`), **Alltag** (`city`). E-Bike und Alltag werden gespeichert, zählen aber nicht für Felder (`NOCOUNT` in `gpx.js`). Erkennung in `guessBike(type, name, creator)`: Garmins allgemeines „Radfahren“ (GPX `cycling`, FIT Unterart 0, intervals.icu `Ride` ohne „Rennrad“ im Namen) gilt als Alltag; „Rennradfahren“ (GPX `road_biking`, FIT Unterart 7, Name mit „Rennrad“) als Rennrad. Strava-GPX unterscheidet nicht und gilt als Rennrad. In der Sammel-Übersicht sind Alltagsfahrten nicht angehakt (Häkchen „Alltagsfahrten mit hochladen“).
- Privatzone: Rund um Start und Ziel (Aus, 500 m Standard, 1 km) wird nichts gezeichnet und nichts gezählt. Der Kreismittelpunkt ist um bis zu 150 m verschoben und der Radius um 150 m größer, damit man den Startpunkt nicht aus der Lücke ablesen kann. Die Verschiebung ist **pro Fahrer*in immer gleich** (geheimer Zufallswert `salt` in den Einstellungen + Name), sonst könnte man sie über viele Fahrten herausmitteln. Mit Backend später: Zufallswert pro Konto auf dem Server.
- Testmodus: Mitspieler*innen (eigener Kasten unter der Rangliste): Solange es keine Konten gibt, wählt man dort per Dropdown, als wer man gerade spielt, oder legt mit „Neue*r Fahrer*in …“ eine Person an. Diese Person gilt als „du“ (oben „Deine Felder“, in der Rangliste „(du)“). Auswahl der Fahrer*in beim Hochladen und Bearbeiten nutzt dasselbe Dropdown. Fällt mit Konten weg.
- **Aussehen der Felder** (`CELL`/`CELL_FAR`/`cellStyle()` in `map.js`): **abhängig vom Zoom**. Ab Zoom 13 befahrene Felder Füllung 0,2 / Rand 0,75 (1,4 px), umschlossene Füllung 0,09 / gestrichelter Rand 0,3 (0,8 px). Weit herausgezoomt (Zoom 9 und weniger) kräftiger: befahrene 0,42, umschlossene 0,24, dazwischen fließend. Grund: Über dunklem Gebirge (z. B. Gardasee) gingen die Felder in der Übersicht unter. Wunsch des Besitzers: nah dran eher mehr Transparenz.
- **Klick auf eine Strecke in der Karte** (bis 10 Pixel Abstand, `routeAt` in `map.js`): Fahrt wird hervorgehoben, Kasten zeigt Name, Fahrer*in, Datum, Art, km, hm, Ø km/h, Fahrzeit, im Revier befahren/neu entdeckt/abgenommen/umschlossen, Wertungshinweise, „Ganze Strecke zeigen“ und bei eigenen Fahrten „Bearbeiten“ (`renderRideInfo` in `ui.js`). Klick neben die Strecke zeigt wie bisher das Feld.
- **Startzeit** steht nur bei eigenen Fahrten (`rideWhen` in `ui.js`), bei anderen nur das Datum. Technisch auslesbar bleibt `started_at` für alle Mitglieder; vor einer Veröffentlichung verbergen.
- Revier wechseln behält den Kartenausschnitt (kein automatisches Herauszoomen).
- **Kartenausschnitt beim Öffnen** (`initView` in `map.js`): letzter Ausschnitt wird im Browser gemerkt (`tr-view-v1`) und wiederhergestellt; nur beim allerersten Öffnen „alles zeigen“. Danach, wenn der Browser es erlaubt, zum **aktuellen Standort** (gemerkter Zoom). Standort-Knopf über „Alle“ springt zum Standort (Zoom ≥ 13) und setzt einen blauen Punkt. Der Standort bleibt im Browser, wird nie gespeichert oder hochgeladen. Anmelden verändert den Ausschnitt nicht mehr.
- Klick auf Strecken: Mauszeiger wird über einer Strecke zur Hand; auf Touch-Geräten 18 statt 10 Pixel Toleranz.
- Fahrt antippen (in der Liste): Ihre Strecke und die Felder entlang der Strecke bleiben unverändert, alle anderen Strecken und Felder werden stark abgeschwächt (`DIM` im Code). Nochmal antippen, „Alle“ oder „Alle zeigen“ im Hinweis oben in der Karte („Hervorgehoben: …“) hebt die Auswahl auf. Nach dem Hochladen wird nichts automatisch ausgewählt; Einstellungen und Beispielfahrten umschalten hebt die Auswahl auf.
- Hochgeladene Fahrten lassen sich nachträglich bearbeiten (Name, Art der Fahrt, Fahrer*in). Dabei wird die Fahrt mit `buildRide` neu aufgebaut, die gespeicherten Höhenmeter bleiben erhalten.
- **Dateiformate:** GPX, **FIT** (Garmins eigenes Format) und der **komplette Garmin-Export** als ZIP (Garmin Connect → Konto → Daten exportieren). Alles wird im Browser gelesen. FIT-Leser und ZIP-Leser sind selbst geschrieben (keine Bibliothek); der ZIP-Leser liest nur das Inhaltsverzeichnis und entpackt gezielt (DecompressionStream, auch ZIP im ZIP und Zip64), damit große Exporte nicht komplett in den Speicher müssen. Übernommen werden nur Radfahrten mit GPS; Rolle/Indoor, andere Sportarten und unlesbare Dateien werden gezählt und übersprungen. Namen kommen aus `summarizedActivities.json` im Export (Zuordnung über die Startminute), sonst „Rennradfahrt am …“. Art aus FIT-Sportart: 2 = Rad (Unterart 8/9 MTB, 46/11 Gravel, 28/47 E-Bike, 5/6/58 Indoor), 21 = E-Bike.
- **intervals.icu (Weg A, eingebaut):** Kasten im Upload-Bereich „Fahrten automatisch von Garmin holen (über intervals.icu)“. Man trägt den eigenen API-Schlüssel ein (intervals.icu → Einstellungen → Developer Settings); er bleibt **nur im Browser** (`localStorage` `tr-icu-v1`, nie auf dem Server). Abruf direkt aus dem Browser (intervals.icu erlaubt CORS von `oc-app-png.github.io`), Basic-Auth `API_KEY:<Schlüssel>`, Athlet `0` = eigenes Konto. Liste `/athlete/0/activities?oldest=…`, Strecke `/activity/{id}/streams.json?types=latlng,time,altitude`. Typen: Ride, GravelRide, MountainBikeRide, EBikeRide, EMountainBikeRide; VirtualRide = ohne GPS. Doppelte werden vor dem Laden der Strecke aussortiert (Fenster −1 s bis +10 min nach Aufzeichnungsstart, weil Turf Ride den ersten GPS-Punkt als Start nimmt). Danach derselbe Weg wie Dateien (`offerRides`). Bei „zu vielen Anfragen“ (429), Serverfehlern oder Verbindungsabbruch wird bis zu 3-mal mit Pause neu versucht (`Retry-After` beachtet); was trotzdem fehlt, steht in der Meldung („… nochmal auf ‚Neue Fahrten holen‘“) und kommt beim nächsten Abruf, weil nur Angebotenes als ausgelassen gilt. Achtung: Direkt nach dem Verbinden lädt intervals.icu die alten Garmin-Daten oft noch nach; ein späterer Abruf holt dann die fehlenden Monate. **Automatischer Abruf (Stufe 1):** Angemeldet und verbunden holt Turf Ride beim Start und alle 15 Minuten (wenn die Seite sichtbar ist) neue Rennrad-, Gravel- und MTB-Fahrten **ohne Rückfrage** (Alltag/E-Bike nicht) und zeigt oben in der Karte einen Hinweis mit Feldern neu/abgenommen und „Zeigen“. Übernommene intervals.icu-IDs werden gemerkt (`known`), dazu eine genaue Doppel-Prüfung am ersten GPS-Punkt, weil das GPS teils über 10 min nach Aufzeichnungsstart kommt. Stufe 2 (echter Hintergrund per Webhook/Server, Handy-Benachrichtigungen) wartet auf Weg B. In der Übersicht nicht angehakte Fahrten werden als „ausgelassen“ gemerkt (`ignored` in `tr-icu-v1`) und beim nächsten Abruf still übersprungen; Knopf „N ausgelassene Fahrten wieder anbieten“ setzt das zurück. Mit echten Daten des Besitzers getestet: 115 Radfahrten ab 08/2026 in ~25 s, Werte stimmen, Privatzone greift.
- **intervals.icu (Weg B, angefragt):** richtige Verbindung per OAuth (nur Lesen der Aktivitäten, PKCE aus dem Browser). Braucht Anmeldung von Turf Ride als App bei intervals.icu und Klärung, ob Garmin-Daten an Turf Ride weitergegeben werden dürfen.
- **Doppelte:** Beim Export (ZIP) werden schon vorhandene eigene Fahrten (gleiche Startzeit ±1 s) übersprungen, damit Änderungen erhalten bleiben. Einzelne Dateien dürfen eine gespeicherte Fahrt ersetzen (Hinweis in der Vorschau); so lässt sich eine Fahrt neu berechnen.
- **Sammel-Übersicht** ab 6 Fahrten: Zeitraum, Anzahl je Art, Liste mit Häkchen, „N Fahrten hochladen“. Online wird in Blöcken zu 25 hochgeladen (`upsertRides`).
- Hochladen in zwei Schritten: Vorschau mit Streckeninfos (dezente Zeile) (km, hm, Ø km/h, Fahrzeit), Art der Fahrt als Dropdown (Rennrad, Gravel, Mountainbike, E-Bike) und Fahrer*in. Erst „Fahrt hochladen“ speichert. Die Art wird aus `<trk><type>` der GPX erkannt und steht als oberste Option mit Quelle, z. B. „Rennrad (aus Garmin)“. Ohne erkannte Art muss man aktiv wählen.

## Berechnungen (abgeglichen mit Garmin Connect)

- Distanz: Haversine über alle Punkte. Danach werden Punkte auf mindestens 15 m Abstand ausgedünnt.
- Höhenmeter: aus allen Originalpunkten **vor** dem Ausdünnen, gleitender Mittelwert über 5 Punkte, dann 0,5-m-Schwelle. Bei einer echten Testfahrt (34,15 km) ergab das 163 hm, genau wie Garmin.
- Ø-Tempo: nur Abschnitte über 3 km/h (Stopps herausgerechnet).

## Arbeitsweise

- **Bei jeder Änderung am Aussehen den Skill „frontend-design“ benutzen** (Wunsch des Besitzers, vor dem Gestalten laden: `frontend-design:frontend-design`). Er kommt aus einem Plugin und liegt nicht im Repo; fehlt er in einer Sitzung, dem Besitzer kurz Bescheid geben. Der Entwurf „Turf Ride: neuer Look“ und Wünsche des Besitzers haben Vorrang vor dem Skill.
- Änderungen vor dem Hochladen testen: Playwright. Dafür die Seite samt `js/`, `css/` und `lib/` in einen Testordner kopieren. Testfahrten (Linie, Runde, Querfahrt) mit einem kleinen Python-Skript als GPX erzeugen. `tiles.openfreemap.org` ist in der Umgebung freigegeben, die helle Karte lässt sich also echt testen; CyclOSM und OpenTopoMap kann nur der Besitzer über GitHub Pages prüfen.
- Echte GPX-Dateien des Besitzers enthalten Wohnorte: **niemals ins Repo** legen.
- Nach jeder Änderung **vorher `python3 tools/version.py` ausführen** (setzt „Stand …“ unten im Reiter „Du“ und die `?v=`-Kennungen an CSS und Skripten, damit Browser und der GitHub-Pages-Zwischenspeicher sicher neu laden), dann auf `main` pushen. Der Besitzer lädt mit Strg + F5 neu und kann am „Stand“ prüfen, ob die neue Version läuft.

## Entschieden, aber noch nicht eingebaut

### Konten (eingebaut und eingerichtet)
- Anmeldung: **E-Mail-Link** und **Google** (beides aktiv). Der Google-Knopf erscheint automatisch, wenn Supabase `external.google` meldet.
- Google-OAuth: Projekt „Turf Ride“ in der Google Cloud Console, Client „Turf Ride Supabase“ (Webanwendung; JS-Quelle `https://oc-app-png.github.io`, Weiterleitung `https://kmxrxdeqmlgajoscsbzw.supabase.co/auth/v1/callback`). App steht im Status **„Test“**: Nur eingetragene **Testnutzer** (max. 100) können sich mit Google anmelden; neue Mitspieler*innen dort unter Zielgruppe → Testnutzer eintragen. Veröffentlichen braucht eine vollständige Branding-Seite (Startseite, Datenschutzerklärung, eigene Domain). Client-Schlüssel liegt nur beim Besitzer und in Supabase, nie im Repo.
- Mitmachen: **nur mit Einladungscode** (`join_with_invite`). Mitglieder erstellen Codes im Konto-Kasten unter „Freund*innen einladen“.
- Online-Modus: Feldgröße fest **500 m**, keine Beispielfahrten, kein Testmodus, Fahrer*in ist immer die angemeldete Person. Privatzone ist eine Konto-Einstellung und gilt ab dem nächsten Hochladen. Bearbeiten (Name, Art) und Löschen nur für eigene Fahrten.
- Hochladen: Fahrt wird im Browser mit dem Zufallswert des Kontos um die Privatzone gekürzt, dann per `upsert` (gleiche Startzeit ersetzt) gespeichert. Gerechnet wird weiter im Browser über alle Fahrten.
- Umschließen bei Fahrten aus der Datenbank: Lücke einer Runde wird mit einer gedachten Linie zwischen Ende und Anfang der sichtbaren Strecke geschlossen (nur wenn < 3 km). Dasselbe gilt für Lücken unterwegs (Vorbeifahrt an zu Hause mitten in der Fahrt).
- „Fahrten aus diesem Browser übernehmen“: lokale Demo-Fahrten pro Name ins Konto hochladen; schon vorhandene (gleiche Startzeit) werden übersprungen.
- Konto löschen mit Bestätigung im Kasten (`delete_my_account`).
- **Achtung E-Mail:** Der eingebaute Mail-Versand von Supabase schickt nur an Mitglieder des Supabase-Teams und nur wenige Mails pro Stunde. Für Freund*innen eigenen SMTP-Dienst einrichten (z. B. Brevo, Resend) oder Google-Anmeldung nutzen.
- Getestet: abgemeldeter Zustand mit dem echten Server; angemeldete Abläufe mit einem nachgebauten Backend (`window.TR_MOCK_BACKEND`); Zugriffsregeln mit lokalem PostgreSQL.
- Google-Anmeldung vom Besitzer am 28.12.2026 erfolgreich getestet, landet im selben Konto wie der E-Mail-Link.
- **Supabase pausiert kostenlose Projekte nach etwa 7 Tagen ohne Nutzung** (passiert am 10.12.2026). Dagegen fragt `.github/workflows/datenbank-wach.yml` täglich über `tools/datenbank-wach.sh` kurz ab (keine Garantie). GitHub schaltet geplante Aufgaben ab, wenn im Repo 60 Tage nichts passiert. Wieder starten: Supabase-Dashboard → Turf-Ride → „Resume project“.
- Antwortet der Server nicht (`providers()` gibt `null`), zeigt der Konto-Kasten „Server gerade nicht erreichbar“ mit „Nochmal versuchen“ (Zustand `down`). Der Einladungscode wird nur verlangt, wenn wirklich kein Profil da ist.
- Vor breiterem Teilen: Datenschutzerklärung (Entwurf liegt beim Besitzer, noch nicht veröffentlicht), ggf. Impressum.
- **Datenschutzerklärung, Entscheidung des Besitzers (30.12.2026):** vorerst nur Name und eine eigene E-Mail-Adresse für Turf Ride, **ohne Anschrift**. Neu entscheiden (z. B. Adressdienst), bevor Fremde mitspielen oder Garmin dazukommt.
- **Vertrag zur Auftragsverarbeitung mit Supabase (DPA):** laut Supabase-Dashboard (Legal Documents, geprüft vom Besitzer am 30.12.2026) Teil der Nutzungsbedingungen, gilt automatisch für alle Organisationen, keine Unterschrift nötig.
- **Garmin direkt:** Garmin hat das Connect Developer Program im Oktober 2026 wieder geöffnet, Stufe „Starter“ laut DC Rainmaker kostenlos bis 1.000 Personen, nur neue Fahrten. Antwortentwurf für das Formular liegt beim Besitzer; Pflichtfeld ist ein Link zur Datenschutzerklärung. Privatzone kann „Aus“ sein: nie behaupten, Wohnorte seien nie sichtbar.
- **Original-GPX wird nicht gespeichert** (Entscheidung des Besitzers). Gespeichert: sichtbare Abschnitte nach der Privatzone (**ohne Uhrzeit an den einzelnen Punkten**, Entscheidung des Besitzers vom 30.12.2026; ein Trigger in der Datenbank entfernt sie zusätzlich), Startzeit, km, hm, Tempo, Datum, Name, Art. Folge: Privatzone nachträglich nur vergrößerbar, Höhenmeter nicht nachberechenbar; Ausweg ist erneutes Hochladen. Gleiche Startzeit = dieselbe Fahrt, die alte Version wird ersetzt (`unique (user_id, started_at)`). Mittelweg (volle Strecke privat, ohne Gesundheitsdaten) später möglich.
- Schema-Änderungen für schon eingerichtete Datenbanken liegen unter `supabase/migrations/` und müssen vom Besitzer im SQL Editor ausgeführt werden (002: Art „Alltag“ erlauben, 003: Punktzeiten entfernen, vom Besitzer am 30.12.2026 ausgeführt, 68 Fahrten bereinigt).
- Schema liegt in `supabase/schema.sql` (Profile, private Einstellungen mit Zufallswert, Einladungen, Fahrten, Zugriffsregeln, `join_with_invite`, `delete_my_account`). Mit lokalem PostgreSQL 16 und nachgebauter Supabase-Anmeldung getestet.
- Umschließen mit Konten: Die Privatzonen anderer sind unbekannt. Die Lücke einer Runde deshalb für den Ring mit einer gedachten Linie zwischen Ende und Anfang der sichtbaren Strecke schließen (nicht als Feld werten).
- Für Google-Anmeldung braucht der Besitzer einen OAuth-Client in der Google Cloud Console; Weiterleitungsadresse in Supabase: https://oc-app-png.github.io/turf-ride/

- Noch offen: Zählweise der Feld-Rangliste Tage (jetzt), Wochen oder höchstens 2 Fahrten pro Woche (gegen unerreichbare Vielfahrer*innen).
- Umschließen: Besitzer will beide Pläne („Nur freie“ / „Auch fremde“) mit echten Fahrten vergleichen und dann entscheiden. Obergrenze später ansehen.
- Abgelehnt beim Besitz: Punkte-Verfall, Lebenspunkte/Verteidigung, Schutzzeit, Hotspots, Zustand „offen“.

### Zusammenhängende Reviere
- Als Wertung „Am Stück“ eingebaut. Für Teams wichtig, weil Lücken zwischen Gebieten gemeinsam geschlossen werden.

### Teams
- Team-Revier entsteht **nur aus Gruppenfahrten**: mindestens 2 Team-Mitglieder gleichzeitig am selben Ort (z. B. Start innerhalb von 15 Min. und mindestens 70 % der Fahrt höchstens 200 m auseinander). Getrennt fahren bringt dem Team nichts.
- **Gruppengröße zählt positiv:** Größere Gruppen erobern einen breiteren Streifen (1–2 Personen: nur die Strecke, 3–5: plus Nachbarfelder, 6+: noch eine Reihe mehr). Später eventuell zusätzlich: Eine Gruppenfahrt zählt in der Feld-Rangliste so viel wie die Zahl der Teilnehmenden.
- Mit Konten auf Schummeln achten (dieselbe GPX-Datei unter mehreren Namen).

### Person und Team gleichzeitig
- Jede Fahrt zählt immer voll für die einzelne Person: km, hm, Entdeckt, eigenes Revier, Meine Karte.
- Der Gruppen-Vorteil gilt nur fürs Team.
- Jedes Feld hat eine Personen-Rangliste und eine Team-Rangliste. Kartenansicht umschaltbar: **Ich / Team / Meine Karte**.
- Persönliche Team-Statistiken: Anzahl Gruppenfahrten, eigener Beitrag zum Team-Revier, häufigste*r Mitfahrer*in.

### Sechsecke bleiben (29.12.2026)
- Keine freien Formen entlang der Straßen wie bei INTVL: Nur mit festen Feldern lässt sich pro Feld zählen, wer wie oft da war.

## Ideen für später

- Konten und eine gemeinsame Karte für alle (z. B. Supabase mit PostGIS)
- Automatischer Import neuer Garmin-Fahrten: siehe „Garmin direkt“ oben; die Personal API ist nur für den Eigengebrauch erlaubt. Strava-API ist ungeeignet, weil Daten seit 11/2024 nur der Person selbst gezeigt werden dürfen. Stand: FIT/ZIP-Import und intervals.icu als Ersatz.
- H3 als weltweit einheitliches Raster
- Echte App für iOS und Android (z. B. React Native oder Flutter)
