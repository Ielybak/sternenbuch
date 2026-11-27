"""Mise en page du livre : HTML + CSS → PDF (WeasyPrint)."""
from __future__ import annotations

import html
import random
import re
from datetime import datetime
from pathlib import Path

from weasyprint import HTML

from .chart import Chart, ELEMENTS
from .plan import chapters_for
from .glyphs import glyph, glyph_svg
from .wheel import PLANET_GLYPHS, render_wheel, sign_glyph

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "fonts"

MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September",
          "Oktober", "November", "Dezember"]


def _inline(s: str) -> str:
    s = html.escape(s, quote=False)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"(?<!\*)\*(?!\s)(.+?)(?<!\s)\*(?!\*)", r"<em>\1</em>", s)
    return s


def md_to_html(md: str) -> str:
    out, para, items = [], [], []

    def flush():
        if para:
            txt = para[0]
            for prev, nxt in zip(para, para[1:]):
                txt += ("\n" if prev.endswith(",") and len(nxt) < 25 else " ") + nxt
            out.append(f"<p>{_inline(txt).replace(chr(10), '<br/>')}</p>")
            para.clear()
        if items:
            out.append("<ul>" + "".join(f"<li>{_inline(i)}</li>" for i in items) + "</ul>")
            items.clear()

    for line in md.splitlines():
        t = line.strip()
        if not t:
            flush()
        elif t.startswith("## "):
            flush()
            out.append(f"<h3>{_inline(t[3:])}</h3>")
        elif t.startswith("# "):
            flush()
            out.append(f"<h3>{_inline(t[2:])}</h3>")
        elif t.startswith("> "):
            flush()
            out.append(f'<blockquote><span class="star">✦</span>{_inline(t[2:])}</blockquote>')
        elif t.startswith(("- ", "• ")):
            if para:
                out.append(f"<p>{_inline(' '.join(para))}</p>")
                para.clear()
            items.append(t[2:])
        else:
            if items:
                flush()
            para.append(t)
    flush()
    return "\n".join(out)


def starfield(w: int, h: int, n: int, seed: int) -> str:
    rnd = random.Random(seed)
    dots = []
    for _ in range(n):
        x, y = rnd.uniform(0, w), rnd.uniform(0, h)
        r = rnd.choice([0.4, 0.5, 0.6, 0.8, 1.0, 1.3])
        o = rnd.uniform(0.25, 0.95)
        dots.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="#F0E6D3" fill-opacity="{o:.2f}"/>')
    big = 0
    while big < 5:
        x, y = rnd.uniform(6, w - 6), rnd.uniform(6, h - 6)
        if 22 < x < w - 22 and 25 < y < h - 25:
            continue  # garder le centre lisible
        big += 1
        s = rnd.uniform(3, 6)
        dots.append(f'<path d="M{x},{y - s} L{x + s * 0.22},{y - s * 0.22} L{x + s},{y} L{x + s * 0.22},{y + s * 0.22} '
                    f'L{x},{y + s} L{x - s * 0.22},{y + s * 0.22} L{x - s},{y} L{x - s * 0.22},{y - s * 0.22} Z" '
                    f'fill="#E2C56B" fill-opacity="0.9"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice">'
            + "".join(dots) + "</svg>")


def _svg_uri(svg: str) -> str:
    import base64
    return "data:image/svg+xml;base64," + base64.b64encode(svg.encode()).decode()


CSS = """
@font-face { font-family: 'Cormorant'; src: url('{F}/CormorantGaramond-500.ttf'); font-weight: 500; }
@font-face { font-family: 'Cormorant'; src: url('{F}/CormorantGaramond-600.ttf'); font-weight: 600; }
@font-face { font-family: 'Cormorant'; src: url('{F}/CormorantGaramond-700.ttf'); font-weight: 700; }
@font-face { font-family: 'Cormorant'; src: url('{F}/CormorantGaramond-500i.ttf'); font-style: italic; }
@font-face { font-family: 'Garamond'; src: url('{F}/EBGaramond-400.ttf'); }
@font-face { font-family: 'Garamond'; src: url('{F}/EBGaramond-400i.ttf'); font-style: italic; }
@font-face { font-family: 'Garamond'; src: url('{F}/EBGaramond-600.ttf'); font-weight: 600; }
@font-face { font-family: 'Inter'; src: url('{F}/Inter-400.ttf'); }
@font-face { font-family: 'Inter'; src: url('{F}/Inter-600.ttf'); font-weight: 600; }

:root { --navy: #0E1230; --ink: #1B2140; --gold: #C9A24B; --gold2: #E2C56B; --cream: #F0E6D3; --paper: #FBF7EF; }

@page { size: A5; margin: 20mm 17mm 20mm 17mm; background: var(--paper);
  @bottom-center { content: counter(page); font-family: 'Cormorant'; font-size: 11pt; color: #9A8350; }
  @top-center { content: string(chap); font-family: 'Inter'; font-size: 6.5pt; letter-spacing: 0.18em;
                text-transform: uppercase; color: #A8956A; } }
@page full { margin: 0; background: var(--navy); @bottom-center { content: none; } @top-center { content: none; } }
@page :first { margin: 0; }

html { font-variant-numeric: lining-nums; font-family: 'Garamond', 'DejaVu Serif', serif; font-size: 11.2pt; line-height: 1.52; color: var(--ink); }
body { margin: 0; }
p { margin: 0 0 0.62em; text-align: justify; hyphens: auto; orphans: 3; widows: 3; }
h3 { font-family: 'Cormorant'; font-weight: 600; font-size: 15.5pt; line-height: 1.15; color: var(--ink);
     margin: 1.15em 0 0.35em; page-break-after: avoid; }
h3::before { content: '✦  '; color: var(--gold); font-size: 9pt; vertical-align: 2pt; font-family: 'DejaVu Sans'; }
blockquote { margin: 1.1em 0.4em; padding: 0.9em 1.1em; border-top: 0.8pt solid var(--gold);
             border-bottom: 0.8pt solid var(--gold); font-family: 'Cormorant'; font-style: italic;
             font-size: 15pt; line-height: 1.3; text-align: center; color: #6B5426; page-break-inside: avoid; }
blockquote .star { display: block; font-style: normal; color: var(--gold); font-size: 10pt; margin-bottom: 0.3em;
                   font-family: 'DejaVu Sans'; }
ul { margin: 0.3em 0 0.9em; padding-left: 0; list-style: none; }
li { margin-bottom: 0.25em; padding-left: 1.2em; text-indent: -1.2em; }
li::before { content: '✧  '; color: var(--gold); font-family: 'DejaVu Sans'; font-size: 8pt; }
strong { font-weight: 600; }

.full { page: full; page-break-before: always; height: 210mm; width: 148mm; position: relative; color: var(--cream);
        background-size: cover; overflow: hidden; }
.cover { page-break-before: auto; }
.cover .frame { position: absolute; top: 9mm; left: 9mm; right: 9mm; bottom: 9mm; border: 0.7pt solid rgba(226,197,107,0.7); }
.cover .frame2 { position: absolute; top: 11mm; left: 11mm; right: 11mm; bottom: 11mm; border: 0.3pt solid rgba(226,197,107,0.45); }
.cover .over { position: absolute; top: 30mm; width: 100%; text-align: center; font-family: 'Inter'; font-size: 7pt;
               letter-spacing: 0.32em; text-transform: uppercase; color: var(--gold2); }
.cover h1 { position: absolute; top: 40mm; width: 100%; text-align: center; margin: 0; font-family: 'Cormorant';
            font-weight: 600; font-size: 38pt; line-height: 1.0; color: var(--gold2); }
.cover .name { position: absolute; top: 118mm; width: 100%; text-align: center; font-family: 'Cormorant';
               font-style: italic; font-size: 26pt; color: var(--cream); }
.cover .big3 { position: absolute; top: 135mm; width: 100%; text-align: center; font-family: 'Inter'; font-size: 7.5pt;
               letter-spacing: 0.12em; color: var(--cream); opacity: 0.85; }
.cover .birth { position: absolute; top: 142mm; width: 100%; text-align: center; font-family: 'Inter'; font-size: 7pt;
                letter-spacing: 0.08em; color: var(--cream); opacity: 0.6; }
.cover .seal { position: absolute; top: 72mm; left: 54mm; width: 40mm; height: 40mm; }
.cover .by { position: absolute; bottom: 20mm; width: 100%; text-align: center; font-family: 'Cormorant';
             font-size: 12pt; color: var(--gold2); letter-spacing: 0.06em; }

.opener .num { position: absolute; top: 44mm; width: 100%; text-align: center; font-family: 'Cormorant';
               font-size: 64pt; font-weight: 500; color: rgba(226,197,107,0.35); }
.opener .glyph { position: absolute; top: 78mm; width: 100%; text-align: center; font-family: 'DejaVu Sans';
                 font-size: 26pt; color: var(--gold2); }
.opener h2 { position: absolute; top: 98mm; width: 100%; text-align: center; margin: 0; font-family: 'Cormorant';
             font-weight: 600; font-size: 30pt; color: var(--gold2); string-set: chap content(); }
.opener .sub { position: absolute; top: 116mm; width: 100%; text-align: center; font-family: 'Cormorant';
               font-style: italic; font-size: 15pt; color: var(--cream); }
.opener .line { position: absolute; top: 130mm; left: 64mm; width: 20mm; border-top: 0.7pt solid var(--gold); }

.chapter { page-break-before: always; }
.chapter > p:first-child::first-letter { font-family: 'Cormorant'; font-weight: 700; font-size: 22pt;
             line-height: 0.8; color: var(--gold); }

.toc h2, .page-title { font-family: 'Cormorant'; font-weight: 600; font-size: 24pt; color: var(--ink); margin: 0 0 0.6em;
           text-align: center; }
.toc ol { list-style: none; padding: 0; margin: 0; }
.toc li { display: flex; font-size: 11pt; margin-bottom: 0.45em; }
.toc li { padding-left: 0; text-indent: 0; }
.toc li::before { content: none; }
.toc a { color: var(--ink); text-decoration: none; }
.toc a::after { content: leader('.') target-counter(attr(href), page); color: #9A8350; }
.toc .n { font-family: 'Cormorant'; color: var(--gold); width: 7mm; display: inline-block; }

.wheel { text-align: center; margin: 2mm 0 4mm; }
.wheel svg { width: 84mm; height: 84mm; }
table.pos { width: 100%; border-collapse: collapse; font-family: 'Inter'; font-size: 7.6pt; }
table.pos td { padding: 1.5pt 3pt; border-bottom: 0.4pt solid #E6DCC6; }
table.pos td.g { font-family: 'DejaVu Sans'; font-size: 10pt; color: var(--gold); width: 7mm; text-align: center; }
table.pos tr:nth-child(odd) td { background: #F6EFE1; }
.note { font-family: 'Inter'; font-size: 6.8pt; color: #8B8170; line-height: 1.45; text-align: left; }
.legal { font-family: 'Inter'; font-size: 7pt; line-height: 1.5; color: #6E6758; }
.legal p { text-align: left; }
"""


def build_html(chart: Chart, first_name: str, chapters: dict[str, str], year: int = 2027) -> str:
    specs = [s for s in chapters_for(chart, "partner" in chapters) if s.key in chapters]
    sun, moon = chart.p("sonne"), chart.p("mond")
    asc = chart.points.get("asc")
    big3 = f"SONNE {sun.sign.upper()}  ·  MOND {moon.sign.upper()}"
    if asc:
        big3 += f"  ·  ASZENDENT {asc.sign.upper()}"
    bl = datetime.fromisoformat(chart.birth_local)
    birth = f"{bl.day}. {MONTHS[bl.month - 1]} {bl.year}" + (f"  ·  {bl:%H:%M} Uhr" if chart.time_known else "")

    stars_cover = _svg_uri(starfield(148, 210, 260, seed=hash(first_name) % 1000))
    seal = render_seal(chart)

    parts = [f"""
<section class="full cover" style="background-image:url('{stars_cover}'), radial-gradient(circle at 50% 38%, #26306A 0%, #0E1230 62%);">
  <div class="frame"></div><div class="frame2"></div>
  <div class="over">Dein persönliches Geburtshoroskop</div>
  <h1>Lenas<br/>Sternenbuch</h1>
  <img class="seal" src="{_svg_uri(seal)}"/>
  <div class="name">für {html.escape(first_name)}</div>
  <div class="big3">{big3}</div>
  <div class="birth">{birth}</div>
  <div class="by">✦ Lena · Sternzeichen &amp; Liebe ✦</div>
</section>"""]

    toc = "".join(f'<li><span class="n">{i + 1}</span><a href="#c-{s.key}">{s.title}</a></li>'
                  for i, s in enumerate(specs))
    parts.append(f'<section class="chapter toc"><h2>Inhalt</h2><ol>{toc}</ol>'
                 f'<p class="note" style="margin-top:12mm">Dieses Buch wurde für {html.escape(first_name)} auf Grundlage '
                 f'der exakten Planetenstände zum Zeitpunkt der Geburt berechnet. Lena ist eine KI-Figur: die Texte '
                 f'werden mit künstlicher Intelligenz aus deinem Horoskop geschrieben. Astrologie dient der '
                 f'Selbstreflexion und Unterhaltung und ersetzt keine ärztliche, psychologische, rechtliche oder '
                 f'finanzielle Beratung.</p></section>')

    for i, s in enumerate(specs):
        g = chapter_glyph(s.key, chart)
        glyph_html = (f'<img src="{_svg_uri(glyph_svg(g, 64))}" style="width:13mm;height:13mm"/>'
                      if len(g) == 1 and g not in "✦♡" else g)
        stars = _svg_uri(starfield(148, 210, 140, seed=i * 7 + 3))
        parts.append(f"""
<section class="full opener" id="c-{s.key}" style="background-image:url('{stars}'), radial-gradient(circle at 50% 45%, #1E2758 0%, #0E1230 70%);">
  <div class="num">{i + 1:02d}</div><div class="glyph">{glyph_html}</div>
  <h2>{s.title}</h2><div class="sub">{s.subtitle}</div><div class="line"></div>
</section>""")
        body = md_to_html(chapters[s.key])
        if s.key == "himmel":
            body = sky_page(chart) + body
        parts.append(f'<section class="chapter">{body}</section>')

    css = CSS.replace("{F}", FONTS.as_uri())
    return f'<!doctype html><html lang="de"><head><meta charset="utf-8"><style>{css}</style></head><body>{"".join(parts)}</body></html>'


def chapter_glyph(key: str, chart: Chart) -> str:
    m = {"sonne": "☉", "mond": "☽", "venus": "♀", "mars": "♂", "merkur": "☿", "glueck": "♃ ♄", "knoten": "☊",
         "herz": "♡", "partner": "♀ ♂", "aszendent": sign_glyph(chart.points["asc"].sign) if "asc" in chart.points else "✦"}
    return m.get(key, "✦")


def sky_page(chart: Chart) -> str:
    rows = []
    for k, g in PLANET_GLYPHS.items():
        p = chart.points[k]
        h = f"Haus {p.house}" if p.house else ""
        rows.append(f'<tr><td class="g">{g}</td><td>{p.name}</td><td>{p.label}{" ℞" if p.retrograde else ""}</td>'
                    f'<td>{ELEMENTS[p.sign_index]}</td><td>{h}</td></tr>')
    if chart.time_known:
        for k in ("asc", "mc"):
            p = chart.points[k]
            rows.append(f'<tr><td class="g">{"AC" if k == "asc" else "MC"}</td><td>{p.name}</td><td>{p.label}</td>'
                        f'<td>{ELEMENTS[p.sign_index]}</td><td></td></tr>')
    return (f'<div class="wheel">{render_wheel(chart)}</div><table class="pos">{"".join(rows)}</table>'
            f'<p class="note" style="margin:3mm 0 6mm">Tropischer Tierkreis, Häusersystem Placidus, Zeitzone '
            f'{chart.tz}. ℞ = rückläufig.</p>')


def render_seal(chart: Chart) -> str:
    """Sceau doré de couverture : roue des signes et signe solaire au centre."""
    s = 200
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {s} {s}">',
           '<circle cx="100" cy="100" r="96" fill="none" stroke="#E2C56B" stroke-width="1.5"/>',
           '<circle cx="100" cy="100" r="88" fill="none" stroke="#E2C56B" stroke-width="0.6" stroke-dasharray="2 4"/>']
    import math
    for i in range(12):
        a = math.radians(i * 30 + 15)
        svg.append(glyph("♈♉♊♋♌♍♎♏♐♑♒♓"[i], 100 + 76 * math.cos(a), 100 + 76 * math.sin(a), 15, "#E2C56B", 0.75))
    svg.append(glyph(sign_glyph(chart.p("sonne").sign), 100, 100, 58, "#E2C56B"))
    svg.append("</svg>")
    return "".join(svg)


def render_pdf(chart: Chart, first_name: str, chapters: dict[str, str], out: Path) -> Path:
    doc = build_html(chart, first_name, chapters)
    out.parent.mkdir(parents=True, exist_ok=True)
    HTML(string=doc, base_url=str(ROOT)).write_pdf(str(out))
    return out
