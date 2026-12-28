/* Erzeugt js/orte/*.js (Ortsnamen für Europa, je 5° x 5° eine Datei) aus GeoNames-Daten (CC BY 4.0).
   Nur nötig, wenn die Orte erneuert werden sollen:
   npm i all-the-cities   (außerhalb des Repos), dann: NODE_PATH=<Ordner>/node_modules node tools/orte.js */
const fs = require("fs"), path = require("path"), cities = require("all-the-cities");
const DE = { Munich: "München", Vienna: "Wien", Prague: "Prag", Rome: "Rom", Milan: "Mailand", Turin: "Turin", Venice: "Venedig", Florence: "Florenz", Naples: "Neapel", Genoa: "Genua", Padova: "Padua", Copenhagen: "Kopenhagen", Brussels: "Brüssel", "Genève": "Genf", "The Hague": "Den Haag", Warsaw: "Warschau", Lisbon: "Lissabon", Athens: "Athen", Bucharest: "Bukarest", Belgrade: "Belgrad", Strasbourg: "Straßburg", Pilsen: "Pilsen", "Bielsko-Biala": "Bielsko-Biała", Nice: "Nizza" };
const chunks = {}, seen = new Set();
cities.forEach(c => {
  const [lon, lat] = c.loc.coordinates;
  if (lat < 27 || lat > 72 || lon < -32 || lon > 45) return;
  const key = [c.name, lat.toFixed(2), lon.toFixed(2)].join("|"); if (seen.has(key)) return; seen.add(key);
  const id = Math.floor(lat / 5) * 5 + "_" + Math.floor(lon / 5) * 5;
  (chunks[id] = chunks[id] || []).push([DE[c.name] || c.name, Math.round(lat * 1000), Math.round(lon * 1000)]);
});
const dir = path.join(__dirname, "../js/orte"); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
let sum = 0;
Object.entries(chunks).forEach(([id, list]) => { const s = `orteDa("${id}",${JSON.stringify(list)});\n`; sum += Buffer.byteLength(s); fs.writeFileSync(path.join(dir, id + ".js"), s); });
fs.writeFileSync(path.join(__dirname, "../js/orte/index.js"), `/* Welche Orte-Dateien es gibt (erzeugt von tools/orte.js) */\nconst ORTE_DATEIEN = new Set(${JSON.stringify(Object.keys(chunks))});\n`);
console.log(Object.keys(chunks).length, "Dateien,", Math.round(sum / 1024), "KB");
