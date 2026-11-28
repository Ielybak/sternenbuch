"""Couverture du livre (page 1), identique à la couverture du site (web/components/Sky.tsx, BookCover).

Unités : 1 unité SVG = 1 mm (A5 = 148 x 210). Le décor est un SVG plein cadre ; les textes sont en HTML
positionné en mm pour utiliser les polices du livre.
"""
from __future__ import annotations

import html
import math

from .chart import Chart
from .glyphs import glyph
from .wheel import PLANET_GLYPHS, SIGN_GLYPHS

GOLD = "#E5C77E"
CX, CY, R = 74.0, 103.0, 38.0
ASPECTS = [(60, 5, "h"), (90, 6, "t"), (120, 7, "h"), (180, 7, "t")]
ORDER = ["sonne", "mond", "merkur", "venus", "mars", "jupiter", "saturn", "uranus", "neptun", "pluto", "mondknoten"]


def star4(x: float, y: float, r: float) -> str:
    k = 0.22
    return (f"M{x:.2f} {y - r:.2f}L{x + r * k:.2f} {y - r * k:.2f}L{x + r:.2f} {y:.2f}L{x + r * k:.2f} {y + r * k:.2f}"
            f"L{x:.2f} {y + r:.2f}L{x - r * k:.2f} {y + r * k:.2f}L{x - r:.2f} {y:.2f}L{x - r * k:.2f} {y - r * k:.2f}Z")


def _stars() -> list[tuple[float, float, float, float]]:
    """Même suite pseudo-aléatoire que le site (graine 11, Park-Miller)."""
    s = 11
    out = []

    def r() -> float:
        nonlocal s
        s = (s * 16807) % 2147483647
        return (s - 1) / 2147483646

    for _ in range(80):
        x, y = 8 + r() * 132, 8 + r() * 194
        c = abs(x - 74) < 46 and 60 < y < 148
        rad = 0.18 + r() * 0.42
        o = 0.18 + r() * 0.2 if c else 0.3 + r() * 0.6
        out.append((x, y, rad, o))
    return out


def _wheel(chart: Chart) -> str:
    """Roue du ciel or sur nuit, même géométrie que la roue du site (rayons 146/122/98/84 sur 150)."""
    k = R / 146
    r1, r2, r3, rp = 146 * k, 122 * k, 98 * k, 84 * k
    start = chart.points["asc"].lon if chart.time_known and "asc" in chart.points else 0.0

    def pt(lon: float, r: float) -> tuple[float, float]:
        a = math.radians(180 + (lon - start))
        return CX + r * math.cos(a), CY - r * math.sin(a)

    sw = lambda w: f"{w * k:.3f}"  # noqa: E731  (épaisseurs exprimées comme sur le site)
    out = [f'<circle cx="{CX}" cy="{CY}" r="{r1:.2f}" fill="none" stroke="{GOLD}" stroke-width="{sw(.8)}"/>',
           f'<circle cx="{CX}" cy="{CY}" r="{r2:.2f}" fill="none" stroke="{GOLD}" stroke-width="{sw(.6)}" stroke-opacity=".7"/>',
           f'<circle cx="{CX}" cy="{CY}" r="{r3:.2f}" fill="none" stroke="{GOLD}" stroke-opacity=".4" stroke-width="{sw(.6)}"/>']
    for i in range(12):
        x1, y1 = pt(i * 30, r2)
        x2, y2 = pt(i * 30, r1)
        out.append(f'<line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" stroke="{GOLD}" stroke-width="{sw(.6)}" stroke-opacity=".7"/>')
        gx, gy = pt(i * 30 + 15, (r1 + r2) / 2)
        out.append(glyph(SIGN_GLYPHS[i], gx, gy, 13 * k, GOLD))
    for i in range(72):
        x1, y1 = pt(i * 5, r2)
        x2, y2 = pt(i * 5, r2 - (3 if i % 2 else 5) * k)
        out.append(f'<line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" stroke="{GOLD}" stroke-width="{sw(.4)}" stroke-opacity=".6"/>')
    if chart.time_known and "asc" in chart.points:
        a = chart.points["asc"].lon
        x1, y1 = pt(a, r3)
        x2, y2 = pt(a + 180, r3)
        out.append(f'<line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" stroke="{GOLD}" stroke-width="{sw(.7)}" stroke-opacity=".6"/>')
    planets = [(key, chart.points[key].lon) for key in ORDER if key in chart.points]
    main = [p for p in planets if p[0] != "mondknoten"]
    for i in range(len(main)):
        for j in range(i + 1, len(main)):
            d = abs(((main[i][1] - main[j][1] + 540) % 360) - 180)
            hit = next((a for a in ASPECTS if abs(d - a[0]) <= a[1]), None)
            if hit:
                x1, y1 = pt(main[i][1], r3 - 4 * k)
                x2, y2 = pt(main[j][1], r3 - 4 * k)
                col = "#C98B8B" if hit[2] == "t" else GOLD
                out.append(f'<line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" stroke="{col}" stroke-width="{sw(.6)}" stroke-opacity=".55"/>')
    place, prev = {}, -999.0
    for key, lon in sorted(planets, key=lambda p: p[1]):
        v = max(lon, prev + 9)
        place[key] = v
        prev = v
    for key, lon in planets:
        tx, ty = pt(lon, r2)
        tx2, ty2 = pt(lon, r2 - 6 * k)
        gx, gy = pt(place[key], rp + 22 * k)
        out.append(f'<line x1="{tx:.2f}" y1="{ty:.2f}" x2="{tx2:.2f}" y2="{ty2:.2f}" stroke="{GOLD}" stroke-width="{sw(1)}"/>')
        out.append(glyph(PLANET_GLYPHS[key], gx, gy, 14 * k, "#F3EBDD"))
    return "".join(out)


def cover_svg(chart: Chart) -> str:
    g = 'stroke="#D9B866"'
    # WeasyPrint ne gère ni les dégradés en contour ni l'opacité des arrêts : couleurs pleines ici,
    # les fonds dégradés (ciel, nébuleuse, halo) sont posés en CSS (voir cover_html).
    parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 148 210" width="148mm" height="210mm">']
    parts += [f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" fill="#F6EEDC" fill-opacity="{o:.2f}"/>' for x, y, r, o in _stars()]
    parts += [f'<path d="{star4(x, y, r)}" fill="#E9CF8A" fill-opacity=".85"/>' for x, y, r in
              [(22, 70, 2.4), (128, 64, 2), (24, 150, 1.8), (126, 142, 2.6)]]
    parts += [f'<rect x="6" y="6" width="136" height="198" fill="none" {g} stroke-width=".7"/>',
              f'<rect x="8.6" y="8.6" width="130.8" height="192.8" fill="none" {g} stroke-width=".25"/>']
    for x, y in [(8.6, 8.6), (139.4, 8.6), (8.6, 201.4), (139.4, 201.4)]:
        parts.append(f'<circle cx="{x}" cy="{y}" r="2.6" fill="#0C1030" {g} stroke-width=".35"/><path d="{star4(x, y, 2)}" fill="#E2C47A"/>')
    parts += [f'<path d="{star4(74, 8.6, 1.6)}" fill="#E2C47A"/>', f'<path d="{star4(74, 201.4, 1.6)}" fill="#E2C47A"/>',
              f'<line x1="56" y1="55.5" x2="69" y2="55.5" {g} stroke-width=".3"/><line x1="79" y1="55.5" x2="92" y2="55.5" {g} stroke-width=".3"/>',
              f'<path d="{star4(74, 55.5, 1.7)}" fill="#E2C47A"/>',
              f'<circle cx="{CX}" cy="{CY}" r="41.5" fill="none" {g} stroke-width=".3" stroke-dasharray=".4 1.2"/>',
              _wheel(chart), '</svg>']
    return "".join(parts)


COVER_CSS = """
.cover { page-break-before: auto; background-size: 148mm 210mm, auto, auto, auto; background-repeat: no-repeat; background-color: #080B22; }
.cover .t { position: absolute; left: 0; width: 148mm; text-align: center; line-height: 1; white-space: nowrap; }
.cover .over { top: 18.6mm; font-family: 'Inter'; font-size: 3.3mm; letter-spacing: 1.05mm; color: #D9B866; }
.cover .lenas { top: 26.2mm; font-family: 'Cormorant'; font-style: italic; font-size: 11mm; color: #E8CD86; }
.cover .title { top: 38.4mm; font-family: 'Cormorant'; font-weight: 600; font-size: 13mm; letter-spacing: 1.6mm; color: #E3C57C; }
.cover .for { top: 152.6mm; font-family: 'Cormorant'; font-style: italic; font-size: 5.4mm; color: rgba(243,235,221,.75); }
.cover .name { font-family: 'Cormorant'; font-style: italic; font-weight: 500; color: #F7EFDF; }
.cover .big3 { top: 181.7mm; font-family: 'Inter'; font-size: 3mm; letter-spacing: .55mm; color: #D9B866; }
.cover .birth { top: 187.3mm; font-family: 'Inter'; font-size: 2.9mm; letter-spacing: .4mm; color: rgba(243,235,221,.6); }
.cover .by { top: 195.6mm; font-family: 'Inter'; font-size: 2.5mm; letter-spacing: .9mm; color: rgba(217,184,102,.75); }
"""


def cover_html(chart: Chart, first_name: str, big3: str, birth: str, svg_uri: str) -> str:
    n = len(first_name)
    size = 10.5 if n > 12 else 12.5 if n > 8 else 14
    base = 157 + 4 + size * 0.85  # ligne de base, comme sur le site
    name_top = base - size * 0.78
    return f"""
<section class="full cover" style="background-image:url('{svg_uri}'),
  radial-gradient(circle at 50% 49%, rgba(233,207,138,.17) 0, rgba(233,207,138,.12) 26mm, rgba(233,207,138,0) 47mm),
  radial-gradient(ellipse 110mm 150mm at 50% 100%, rgba(122,63,110,.55), rgba(122,63,110,0)),
  radial-gradient(ellipse 120mm 170mm at 50% 46%, #2A3274 0%, #141A44 50%, #080B22 100%);">
  <div class="t over">DEIN PERSÖNLICHES GEBURTSHOROSKOP</div>
  <div class="t lenas">Lenas</div>
  <div class="t title">STERNENBUCH</div>
  <div class="t for">geschrieben für</div>
  <div class="t name" style="top:{name_top:.1f}mm; font-size:{size}mm">{html.escape(first_name)}</div>
  <div class="t big3">{html.escape(big3)}</div>
  <div class="t birth">{html.escape(birth.upper())}</div>
  <div class="t by">LENA · STERNZEICHEN &amp; LIEBE</div>
</section>"""
