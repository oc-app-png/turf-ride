# Turf Ride

Ein Spiel für Rennradfahrer*innen: Fahrten als GPX hochladen und damit Felder (Sechsecke) auf der Karte erobern. Idee ähnlich der Lauf-App INTVL, aber fürs Rennrad.

## Stand

- Prototyp, eine einzige Datei: `index.html` (HTML, CSS und JS inline, kein Build-Schritt).
- Läuft über GitHub Pages: https://oc-app-png.github.io/turf-ride/ (Branch `main`, Ordner `/`).
- Kein Backend, keine Konten: Fahrten und Einstellungen liegen nur im `localStorage` des jeweiligen Browsers.
- Entscheidung des Besitzers: **vorerst Web-Version bleiben** und dort alle Features einbauen. Native App (iOS/Android) erst später.
- Sprache der Oberfläche, der Commits und der Gespräche mit dem Besitzer: **Deutsch**.
- **Gendern mit Sternchen** in Oberfläche und Texten: Fahrer*in, Mitspieler*innen, „Neue*r Fahrer*in …“. Wo möglich neutral formulieren („Person“, „die eigenen Felder“).

## Technik

- Karte: Leaflet 1.9.4 von cdnjs. Kartenstile: CyclOSM (Standard) und OpenTopoMap, umschaltbar.
- Raster: eigenes Sechseck-Raster (pointy-top, axiale Koordinaten) in Web-Mercator-Einheiten. Kantenlänge wählbar 250 m, 500 m (Standard) oder 1 km, umgerechnet über `cos(latRef)`. Später durch H3 ersetzen.
- `localStorage`-Schlüssel: `rr-rides-v1` (hochgeladene Fahrten), `rr-prefs-v2` (Einstellungen). Bei inkompatiblen Änderungen Versionsnummer erhöhen.
- Beispielfahrten werden im Code erzeugt (`makeSample`), sind ausgedacht und folgen keinen Straßen. Sie sind als „Beispiel“ markiert und abschaltbar.

## Spielregeln (so umgesetzt)

- Jedes Feld, durch das eine Strecke führt, zählt. Wer zuletzt (nach Datum) durch ein Feld fährt, dem gehört es.
- Zweite Wertung **„Entdeckt“**: alle Felder, die eine Person jemals (gewertet) befahren hat; kann nicht verloren gehen. Rangliste umschaltbar „Revier“ / „Entdeckt“, oben in der Karte die eigene Zahl. Chip an jeder Fahrt: „X entdeckt · Y abgenommen“ (entdeckt = für diese Person neu).
- Nicht gewertet: Ø über 45 km/h, über 90 km/h für eine Minute, GPS-Sprünge, unter 1 km, E-Bike-Fahrten.
- Privatzone: Rund um Start und Ziel (Aus, 500 m Standard, 1 km) wird nichts gezeichnet und nichts gezählt. Der Kreismittelpunkt ist um bis zu 150 m verschoben und der Radius um 150 m größer, damit man den Startpunkt nicht aus der Lücke ablesen kann. Die Verschiebung ist **pro Fahrer*in immer gleich** (geheimer Zufallswert `salt` in den Einstellungen + Name), sonst könnte man sie über viele Fahrten herausmitteln. Mit Backend später: Zufallswert pro Konto auf dem Server.
- Testmodus: Mitspieler*innen (eigener Kasten unter der Rangliste): Solange es keine Konten gibt, wählt man dort per Dropdown, als wer man gerade spielt, oder legt mit „Neue*r Fahrer*in …“ eine Person an. Diese Person gilt als „du“ (oben „Deine Felder“, in der Rangliste „(du)“). Auswahl der Fahrer*in beim Hochladen und Bearbeiten nutzt dasselbe Dropdown. Fällt mit Konten weg.
- Fahrt antippen (in der Liste): Ihre Strecke und die Felder entlang der Strecke bleiben unverändert, alle anderen Strecken und Felder werden stark abgeschwächt (`DIM` im Code). Nochmal antippen oder „Alle“ hebt die Auswahl auf.
- Hochgeladene Fahrten lassen sich nachträglich bearbeiten (Name, Art der Fahrt, Fahrer*in). Dabei wird die Fahrt mit `buildRide` neu aufgebaut, die gespeicherten Höhenmeter bleiben erhalten.
- Hochladen in zwei Schritten: Vorschau mit Streckeninfos (dezente Zeile) (km, hm, Ø km/h, Fahrzeit), Art der Fahrt als Dropdown (Rennrad, Gravel, Mountainbike, E-Bike) und Fahrer*in. Erst „Fahrt hochladen“ speichert. Die Art wird aus `<trk><type>` der GPX erkannt und steht als oberste Option mit Quelle, z. B. „Rennrad (aus Garmin)“. Ohne erkannte Art muss man aktiv wählen.

## Berechnungen (abgeglichen mit Garmin Connect)

- Distanz: Haversine über alle Punkte. Danach werden Punkte auf mindestens 15 m Abstand ausgedünnt.
- Höhenmeter: aus allen Originalpunkten **vor** dem Ausdünnen, gleitender Mittelwert über 5 Punkte, dann 0,5-m-Schwelle. Bei einer echten Testfahrt (34,15 km) ergab das 163 hm, genau wie Garmin.
- Ø-Tempo: nur Abschnitte über 3 km/h (Stopps herausgerechnet).

## Arbeitsweise

- Änderungen vor dem Hochladen testen: Playwright mit einer lokalen Kopie von Leaflet (`npm i leaflet@1.9.4`), weil die Cloud-Umgebung cdnjs und die Kartenserver nicht erreicht. Ob die Kartenbilder laden, kann nur der Besitzer über GitHub Pages prüfen.
- Echte GPX-Dateien des Besitzers enthalten Wohnorte: **niemals ins Repo** legen.
- Nach jeder Änderung auf `main` pushen. Der Besitzer lädt dann mit Strg + F5 neu.

## Entschieden, aber noch nicht eingebaut

### Besitz eines Felds (ersetzt „wer zuletzt fährt“)
- Jedes Feld hat eine eigene **Feld-Rangliste**: Fahrten in den letzten 4 Wochen, höchstens 1 pro Person und Tag. Kein Frische-Bonus, damit man von „Fahrten“ statt „Punkten“ sprechen kann.
- **Erobern nur durch Fahren:** Wer durchfährt und danach in der Feld-Rangliste **ganz oben** steht, bekommt das Feld. Gleichstand gewinnt der Besitz.
- **Platzhirsch:** Ohne Fahrt wechselt nie etwas, auch wenn der Besitz dort nicht mehr fährt.
- Für Nutzer*innen erklärt in einem Satz: „Fährst du durch ein Feld und stehst danach in seiner Rangliste ganz oben, gehört es dir. Sonst bleibt es, wem es gehört.“
- Abgelehnt: Punkte-Verfall (Modell B), Lebenspunkte/Verteidigung, Schutzzeit, Hotspots, Zustand „offen“ (Besitz verliert Feld ohne Fahrt).
- Noch offen: Zählweise Tage, Wochen oder höchstens 2 Fahrten pro Woche (gegen unerreichbare Vielfahrer*innen).

### Anzeige und Hinweise
- Beim Antippen eines Felds: Platz 1 (Besitz, „Gehört dir“ bei sich selbst), Platz 2 (nächste Herausforder*in), eigener Platz mit der Person direkt davor. Auch bei vielen Nutzer*innen nicht die ganze Liste.
- **Knapp-dran-Hinweise für beide Seiten:** „Achtung, Pablo ist dir auf den Fersen“ und „Nur noch 1 Fahrt, dann gehört dir das Feld“. In der Web-Version beim Feld und als Liste „Umkämpfte Felder“, Benachrichtigungen erst mit Konten.
- **Entdecker*in-Ehre:** Wer ein Feld als erste Person befahren hat, wird dort dauerhaft genannt.
- **Meine Karte:** eigener Bereich ohne Wettbewerb, nur die eigenen jemals gefahrenen Felder und Strecken.

### Umschließen (Idee des Besitzers, noch in Diskussion)
- Freie Felder, die komplett von eigenen Feldern umgeben sind, gehören auch einem. Belohnt große Runden.
- Mit der Feld-Rangliste sind umschlossene Felder automatisch „schwach“: Der Besitz hat dort 0 Fahrten, wer durchfährt, übernimmt sofort. So wird großen Runden innen etwas abgenommen.
- Offen: Obergrenze ja/nein, Umgang mit Feldern im Inneren, die schon jemand anderem gehören (Vorschlag: bleiben bei ihrem Besitz).

### Zusammenhängende Reviere
- Größtes zusammenhängendes Revier als mögliche Wertung. Für Teams wichtig, weil Lücken zwischen Gebieten gemeinsam geschlossen werden.

### Teams
- Team-Revier entsteht **nur aus Gruppenfahrten**: mindestens 2 Team-Mitglieder gleichzeitig am selben Ort (z. B. Start innerhalb von 15 Min. und mindestens 70 % der Fahrt höchstens 200 m auseinander). Getrennt fahren bringt dem Team nichts.
- **Gruppengröße zählt positiv:** Größere Gruppen erobern einen breiteren Streifen (1–2 Personen: nur die Strecke, 3–5: plus Nachbarfelder, 6+: noch eine Reihe mehr). Später eventuell zusätzlich: Eine Gruppenfahrt zählt in der Feld-Rangliste so viel wie die Zahl der Teilnehmenden.
- Mit Konten auf Schummeln achten (dieselbe GPX-Datei unter mehreren Namen).

### Person und Team gleichzeitig
- Jede Fahrt zählt immer voll für die einzelne Person: km, hm, Entdeckt, eigenes Revier, Meine Karte.
- Der Gruppen-Vorteil gilt nur fürs Team.
- Jedes Feld hat eine Personen-Rangliste und eine Team-Rangliste. Kartenansicht umschaltbar: **Ich / Team / Meine Karte**.
- Persönliche Team-Statistiken: Anzahl Gruppenfahrten, eigener Beitrag zum Team-Revier, häufigste*r Mitfahrer*in.

## Ideen für später

- Konten und eine gemeinsame Karte für alle (z. B. Supabase mit PostGIS)
- Import direkt aus Garmin, Wahoo oder Strava statt GPX-Datei
- H3 als weltweit einheitliches Raster
- Platzhirsch-Titel („Gehört dir seit 43 Tagen“)
- Echte App für iOS und Android (z. B. React Native oder Flutter)
