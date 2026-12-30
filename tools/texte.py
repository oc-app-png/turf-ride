"""Baut aus den Texten in texte/*.md die Seiten datenschutz.html, nutzungsregeln.html und privacy.html.
Aufruf: python3 tools/texte.py            (bricht ab, solange [offene Stellen] in den Texten stehen)
        python3 tools/texte.py --entwurf  (nur zum Ansehen, nicht hochladen)
Danach wie immer python3 tools/version.py ausführen. Versteht nur, was die Texte brauchen:
Überschriften, Absätze, Listen, Tabellen, **fett**, *ganze Zeile kursiv* und [Links](https://…)."""
import html, pathlib, re, sys
R = pathlib.Path(__file__).resolve().parent.parent
SEITEN = {
    "datenschutz": dict(lang="de", zurueck="Zurück zu Turf Ride", inhalt="Inhalt", links=[("nutzungsregeln", "Nutzungsregeln", ""), ("privacy", "English", ' lang="en" hreflang="en"')]),
    "nutzungsregeln": dict(lang="de", zurueck="Zurück zu Turf Ride", inhalt="Inhalt", links=[("datenschutz", "Datenschutz", "")]),
    "privacy": dict(lang="en", zurueck="Back to Turf Ride", inhalt="Contents", links=[("datenschutz", "Deutsch", ' lang="de" hreflang="de"')]),
}
def zeile(s):
    s = html.escape(s, quote=False)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"\[([^\]]+)\]\((https://[^)\s]+)\)", r'<a href="\2" target="_blank" rel="noopener">\1</a>', s)
    s = re.sub(r"\b(Abschnitt|Section) (\d+)\b", r'<a href="#a\2">\1 \2</a>', s)
    return re.sub(r"(?<![\w/])([\w.]+@[\w.]+\.\w+)", r'<a href="mailto:\1">\1</a>', s)
def block(b):
    z = b.split("\n")
    if z[0].startswith("|"):
        r = [[zeile(c.strip()) for c in x.strip("|").split("|")] for x in z if not re.fullmatch(r"[|\-\s]+", x)]
        kopf, rest = r[0], r[1:]
        return ('<table><thead><tr>' + "".join(f'<th scope="col">{c}</th>' for c in kopf) + "</tr></thead><tbody>"
                + "".join("<tr>" + "".join(f'<td data-l="{kopf[i]}">{c}</td>' if i else f'<th scope="row">{c}</th>' for i, c in enumerate(x)) + "</tr>" for x in rest) + "</tbody></table>")
    out, p, li = [], [], []
    def fertig():
        if p: out.append("<p>" + "<br>".join(p) + "</p>"); p.clear()
        if li: out.append("<ul>" + "".join(f"<li>{x}</li>" for x in li) + "</ul>"); li.clear()
    for x in z:
        if x.startswith("- "):
            if p: fertig()
            li.append(zeile(x[2:]))
        else:
            if li: fertig()
            m = re.fullmatch(r"\*([^*].*[^*])\*", x)
            p.append(f"<i>{zeile(m[1])}</i>" if m else zeile(x))
    fertig()
    return "".join(out)
def seite(name, o):
    text = (R / "texte" / f"{name}.md").read_text().strip()
    offen = re.findall(r"\[[^\]]+\](?!\()", text)
    if offen and "--entwurf" not in sys.argv: sys.exit(f"texte/{name}.md hat noch offene Stellen: {', '.join(offen)}")
    kopf, *teile = re.split(r"^## ", text, flags=re.M)
    titel, *vor = kopf.strip().split("\n\n")
    titel = titel.removeprefix("# ")
    kurz, inhalt, haupt = "", [], []
    for t in teile:
        h, _, rest = t.partition("\n")
        k = "\n".join(block(b) for b in rest.strip().split("\n\n"))
        m = re.match(r"(\d+)\. (.+)", h)
        if not m: kurz = f'<section class="tx-kurz">\n<h2>{zeile(h)}</h2>\n{k}\n</section>'; continue
        inhalt.append(f'<li><a href="#a{m[1]}">{zeile(m[2])}</a></li>')
        haupt.append(f'<section id="a{m[1]}">\n<h2><span>{m[1]}</span> {zeile(m[2])}</h2>\n{k}\n</section>')
    links = "".join(f'<a href="{z}.html"{a}>{t}</a>' for z, t, a in o["links"])
    return f"""<!doctype html>
<!-- Erzeugt mit tools/texte.py aus texte/{name}.md, nicht von Hand ändern. -->
<html lang="{o['lang']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{html.escape(titel)} – Turf Ride</title>
<link rel="stylesheet" href="lib/archivo/archivo.css">
<link rel="stylesheet" href="css/style.css">
<link rel="stylesheet" href="css/text.css">
</head>
<body class="tx">
<header class="tx-top"><a class="brand" href="./" aria-label="{o['zurueck']}">Turf Ride</a><nav>{links}</nav></header>
<main>
<h1>{html.escape(titel)}</h1>
{"".join(block(v) for v in vor)}
{kurz}
<div class="tx-body">
<nav class="tx-toc" aria-label="{o['inhalt']}"><ol>{"".join(inhalt)}</ol></nav>
<div class="tx-text">
{chr(10).join(haupt)}
<p class="tx-back"><a class="btn primary" href="./">{o['zurueck']}</a></p>
</div>
</div>
</main>
</body>
</html>
"""
fertig = {n: seite(n, o) for n, o in SEITEN.items()}
for n, s in fertig.items(): (R / f"{n}.html").write_text(s)
print("Gebaut:", ", ".join(f"{n}.html" for n in fertig))
