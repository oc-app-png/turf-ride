"""Setzt die Versionsanzeige und die Kennungen (?v=) in index.html auf die aktuelle Zeit (Europe/Berlin),
die Kennung am Stylesheet auch in den Textseiten (tools/texte.py).
Vor jedem Hochladen ausführen: python3 tools/version.py
So laden Browser und der Zwischenspeicher von GitHub Pages die neuen Skripte sicher."""
import re, datetime, zoneinfo, pathlib
now = datetime.datetime.now(zoneinfo.ZoneInfo("Europe/Berlin"))
tag, label = now.strftime("%Y%m%d-%H%M"), now.strftime("Stand %d.%m.%Y, %H:%M")
p = pathlib.Path(__file__).resolve().parent.parent / "index.html"
for t in p.parent.glob("*.html"):
    if t != p: t.write_text(re.sub(r'(href="css/[a-z]+\.css)(\?v=[^"]*)?"', rf'\1?v={tag}"', t.read_text()))
s = p.read_text()
s = re.sub(r'((?:src|href)="(?:js/[a-z/]+\.js|css/style\.css))(\?v=[^"]*)?"', rf'\1?v={tag}"', s)
s = re.sub(r'(<span id="appVersion">)[^<]*(</span>)', rf'\g<1>{label}\g<2>', s)
p.write_text(s)
print(label)
