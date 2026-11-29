# Turf Ride

Ein Spiel für Rennradfahrer*innen: Lade deine Fahrten als GPX-Datei hoch und erobere damit Felder auf der Karte.

> Prototyp. Alles läuft im Browser, es gibt noch kein Backend und keine Konten.

## So funktioniert's

- Die Karte ist in Sechsecke geteilt (Kantenlänge wählbar: 250 m, 500 m oder 1 km).
- Jedes Feld, durch das deine Strecke führt, zählt für dich.
- Wer zuletzt durch ein Feld fährt, dem gehört es. Die Fahrten werden nach Datum ausgewertet.
- Rund um Start und Ziel (standardmäßig 500 m, einstellbar) wird nichts angezeigt und nichts gezählt, damit niemand sieht, wo du wohnst.
- Nicht gewertet werden Fahrten mit mehr als 45 km/h Schnitt, mehr als 90 km/h über eine Minute, GPS-Sprüngen oder unter 1 km Länge.

## Benutzen

Die Seite läuft über GitHub Pages: `https://oc-app-png.github.io/turf-ride/`

GPX-Dateien bekommst du z. B. aus Garmin Connect, Wahoo oder Strava („Als GPX exportieren“). Hochgeladene Fahrten bleiben nur im eigenen Browser gespeichert.

## Technik

- Eine einzige Datei: `index.html`
- Karte: [Leaflet](https://leafletjs.com) mit [CyclOSM](https://www.cyclosm.org) und [OpenTopoMap](https://opentopomap.org)
- Kartendaten: © [OpenStreetMap](https://www.openstreetmap.org/copyright)-Mitwirkende

## Nächste Schritte

- Konten und eine gemeinsame Karte für alle (z. B. mit Supabase)
- Import direkt aus Garmin, Wahoo oder Strava
- Weltweit einheitliches Raster mit H3
- Teams und Vereine
