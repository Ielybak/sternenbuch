"""Couverture du livre (page 1), identique à la couverture du site (web/components/Sky.tsx, BookCover).

Unités : 1 unité SVG = 1 mm (A5 = 148 x 210). Décor Art nouveau = assets/cover-bg.jpg (même image que
web/public/art/cover-bg.jpg) ; la roue du ciel est un SVG posé dans le médaillon ; les textes sont en HTML
positionné en mm pour utiliser les polices du livre.
"""
from __future__ import annotations

import html
import math
from pathlib import Path

from .chart import Chart
from .glyphs import glyph
from .wheel import PLANET_GLYPHS, SIGN_GLYPHS

GOLD = "#E8CB84"
CX, CY, R = 74.0, 104.3, 37.5  # centre et rayon du médaillon de l'image (mesurés)
COVER_BG = Path(__file__).parent / "assets" / "cover-bg.jpg"
ASPECTS = [(60, 5, "h"), (90, 6, "t"), (120, 7, "h"), (180, 7, "t")]
ORDER = ["sonne", "mond", "merkur", "venus", "mars", "jupiter", "saturn", "uranus", "neptun", "pluto", "mondknoten"]


def star4(x: float, y: float, r: float) -> str:
    k = 0.22
    return (f"M{x:.2f} {y - r:.2f}L{x + r * k:.2f} {y - r * k:.2f}L{x + r:.2f} {y:.2f}L{x + r * k:.2f} {y + r * k:.2f}"
            f"L{x:.2f} {y + r:.2f}L{x - r * k:.2f} {y + r * k:.2f}L{x - r:.2f} {y:.2f}L{x - r * k:.2f} {y - r * k:.2f}Z")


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
    """Seulement la roue (fond transparent) : le cadre vient de l'image. Couleurs pleines (limites WeasyPrint)."""
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 148 210" width="148mm" height="210mm">'
            + _wheel(chart) + '</svg>')


COVER_CSS = """
.cover { page-break-before: auto; background-size: 148mm 210mm, auto, 148mm 210mm; background-repeat: no-repeat; background-color: #11252B; }
.cover .t { position: absolute; left: 0; width: 148mm; text-align: center; line-height: 1; white-space: nowrap; }
.cover .lenas { top: 23.9mm; font-family: 'Cormorant'; font-style: italic; font-weight: 500; font-size: 9.5mm; color: #EBD08E; }
.cover .title { top: 33.3mm; font-family: 'Cormorant'; font-weight: 600; font-size: 11.4mm; letter-spacing: 1.1mm; color: #E6C981; }
.cover .over { top: 46.6mm; font-family: 'Inter'; font-size: 2.75mm; letter-spacing: .85mm; color: #E3C98C; }
.cover .for { top: 156.6mm; font-family: 'Cormorant'; font-style: italic; font-size: 4.5mm; color: rgba(243,235,221,.78); }
.cover .name { font-family: 'Cormorant'; font-style: italic; font-weight: 500; color: #F7EFDF; }
.cover .big3 { top: 172.6mm; font-family: 'Inter'; font-size: 2.7mm; letter-spacing: .32mm; color: #E3C98C; }
.cover .birth { top: 177.1mm; font-family: 'Inter'; font-size: 2.6mm; letter-spacing: .35mm; color: rgba(243,235,221,.62); }
"""


def cover_html(chart: Chart, first_name: str, big3: str, birth: str, svg_uri: str) -> str:
    n = len(first_name)
    size = 8.6 if n > 12 else 10 if n > 8 else 11.5
    base = 160.6 + size * 0.78  # ligne de base, comme sur le site
    name_top = base - size * 0.8
    return f"""
<section class="full cover" style="background-image:url('{svg_uri}'),
  radial-gradient(circle at 74mm 104.3mm, rgba(233,207,138,.10) 0, rgba(233,207,138,.07) 30mm, rgba(233,207,138,0) 40mm),
  url('{COVER_BG.as_uri()}');">
  <div class="t lenas">Lenas</div>
  <div class="t title">STERNENBUCH</div>
  <div class="t over">DEIN PERSÖNLICHES GEBURTSHOROSKOP</div>
  <div class="t for">geschrieben für</div>
  <div class="t name" style="top:{name_top:.1f}mm; font-size:{size}mm">{html.escape(first_name)}</div>
  <div class="t big3">{html.escape(big3)}</div>
  <div class="t birth">{html.escape(birth.upper())}</div>
</section>"""
