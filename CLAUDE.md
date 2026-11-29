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

## Ideen für später

- Konten und eine gemeinsame Karte für alle (z. B. Supabase mit PostGIS)
- Import direkt aus Garmin, Wahoo oder Strava statt GPX-Datei
- H3 als weltweit einheitliches Raster
- **Offen (Besitzer entscheidet):** Besitz nach Punkten statt „zuletzt gefahren“, damit auf beliebten Strecken nicht immer die letzte Person gewinnt. Modell A: Fahrten der letzten 4 Wochen zählen gleich, max. 1 Punkt pro Person/Tag/Feld, Gleichstand bleibt beim bisherigen Besitz. Modell B: Punkte verfallen (Halbwertszeit z. B. 14 Tage). Empfehlung war A. Abgelehnt: Lebenspunkte/Verteidigung, Schutzzeit, Hotspots.
- **Teams/Gruppen** (dem Besitzer wichtig, stärkt das Gruppengefühl): beliebte Strecken als Revier einer Gruppe. Später genauer besprechen, braucht eigentlich Konten.
- Echte App für iOS und Android (z. B. React Native oder Flutter)
