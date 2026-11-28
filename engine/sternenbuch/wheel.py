"""Roue astrale en SVG (ascendant à gauche, sens antihoraire)."""
from __future__ import annotations

import math

from .chart import Chart, SIGNS
from .glyphs import glyph

SIGN_GLYPHS = "♈♉♊♋♌♍♎♏♐♑♒♓"
PLANET_GLYPHS = {"sonne": "☉", "mond": "☽", "merkur": "☿", "venus": "♀", "mars": "♂",
                 "jupiter": "♃", "saturn": "♄", "uranus": "♅", "neptun": "♆", "pluto": "♇",
                 "mondknoten": "☊"}
ELEMENT_COLORS = ["#C9734F", "#7E9A6B", "#8FA8C8", "#5F7FA8"] * 3  # feu, terre, air, eau

GOLD = "#C9A24B"
INK = "#1C2B30"


def render_wheel(chart: Chart, size: int = 520) -> str:
    cx = cy = size / 2
    R_out, R_sign, R_planet, R_in = size * 0.48, size * 0.40, size * 0.33, size * 0.25
    base = chart.cusps[0] if chart.time_known else 0.0

    def pt(lon: float, r: float) -> tuple[float, float]:
        a = math.radians(180 - (lon - base))
        return cx + r * math.cos(a), cy - r * math.sin(a)

    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 -24 {size + 48} {size + 48}" width="{size}" height="{size}">',
           f'<circle cx="{cx}" cy="{cy}" r="{R_out}" fill="#FBF7EF" stroke="{GOLD}" stroke-width="2"/>',
           f'<circle cx="{cx}" cy="{cy}" r="{R_sign}" fill="none" stroke="{GOLD}" stroke-width="1.2"/>',
           f'<circle cx="{cx}" cy="{cy}" r="{R_in}" fill="#FFFFFF" stroke="{GOLD}" stroke-width="1"/>']

    # Secteurs des signes
    for i in range(12):
        x1, y1 = pt(i * 30, R_sign)
        x2, y2 = pt(i * 30, R_out)
        out.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{GOLD}" stroke-width="1"/>')
        gx, gy = pt(i * 30 + 15, (R_sign + R_out) / 2)
        out.append(glyph(SIGN_GLYPHS[i], gx, gy, size * 0.055, ELEMENT_COLORS[i]))
        for d in range(5, 30, 5):
            a1, b1 = pt(i * 30 + d, R_sign)
            a2, b2 = pt(i * 30 + d, R_sign + (6 if d % 10 else 9))
            out.append(f'<line x1="{a1:.1f}" y1="{b1:.1f}" x2="{a2:.1f}" y2="{b2:.1f}" stroke="{GOLD}" stroke-width="0.6"/>')

    # Maisons
    if chart.time_known:
        for i, c in enumerate(chart.cusps):
            angular = i in (0, 3, 6, 9)
            x1, y1 = pt(c, R_in)
            x2, y2 = pt(c, R_sign)
            out.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{INK}" '
                       f'stroke-width="{1.8 if angular else 0.6}" stroke-opacity="{0.9 if angular else 0.45}"/>')
            nxt = chart.cusps[(i + 1) % 12]
            mid = c + ((nxt - c) % 360) / 2
            hx, hy = pt(mid, R_in + 11)
            out.append(f'<text x="{hx:.1f}" y="{hy:.1f}" font-size="{size * 0.022:.0f}" fill="{INK}" fill-opacity="0.55" '
                       f'text-anchor="middle" dominant-baseline="central" font-family="Inter">{i + 1}</text>')
        for key, lbl in (("asc", "AC"), ("mc", "MC")):
            x, y = pt(chart.points[key].lon, R_out + 2)
            dx = -12 if key == "asc" else 0
            dy = 0 if key == "asc" else -9
            out.append(f'<text x="{x + dx:.1f}" y="{y + dy:.1f}" font-size="{size * 0.026:.0f}" fill="{INK}" '
                       f'font-weight="600" text-anchor="middle" dominant-baseline="central" font-family="Inter">{lbl}</text>')

    # Aspects
    colors = {"Trigon": "#5F7FA8", "Sextil": "#7E9A6B", "Quadrat": "#C0584A", "Opposition": "#C0584A",
              "Konjunktion": GOLD}
    for asp in chart.aspects:
        if asp.kind == "Konjunktion" or "asc" in (asp.a, asp.b) or "mc" in (asp.a, asp.b):
            continue
        x1, y1 = pt(chart.points[asp.a].lon, R_in - 3)
        x2, y2 = pt(chart.points[asp.b].lon, R_in - 3)
        out.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{colors[asp.kind]}" '
                   f'stroke-width="{1.4 if asp.orb < 3 else 0.8}" stroke-opacity="0.75"/>')

    # Planètes, écartées pour éviter les chevauchements
    keys = [k for k in PLANET_GLYPHS if k in chart.points]
    placed = sorted(((chart.points[k].lon, k) for k in keys))
    disp = [lon for lon, _ in placed]
    min_sep = 8.0
    for _ in range(30):
        moved = False
        for i in range(len(disp)):
            j = (i + 1) % len(disp)
            gap = (disp[j] - disp[i]) % 360
            if gap < min_sep:
                push = (min_sep - gap) / 2
                disp[i] -= push
                disp[j] += push
                moved = True
        if not moved:
            break
    for (lon, k), d in zip(placed, disp):
        x, y = pt(d, R_planet)
        tx, ty = pt(lon, R_sign)
        tx2, ty2 = pt(lon, R_sign - 7)
        out.append(f'<line x1="{tx:.1f}" y1="{ty:.1f}" x2="{tx2:.1f}" y2="{ty2:.1f}" stroke="{INK}" stroke-width="1.2"/>')
        out.append(glyph(PLANET_GLYPHS[k], x, y, size * 0.05, INK))
        deg = int(chart.points[k].degree)
        lx, ly = pt(d, R_planet - size * 0.052)
        out.append(f'<text x="{lx:.1f}" y="{ly:.1f}" font-size="{size * 0.02:.0f}" fill="{INK}" fill-opacity="0.7" '
                   f'text-anchor="middle" dominant-baseline="central" font-family="Inter">{deg}°</text>')

    out.append("</svg>")
    return "\n".join(out)


def sign_glyph(name: str) -> str:
    return SIGN_GLYPHS[SIGNS.index(name)]
