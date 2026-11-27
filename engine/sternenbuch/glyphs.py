"""Symboles astrologiques dessinés en chemins SVG (évite le rendu emoji en couleur)."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

FONT = Path(__file__).resolve().parent.parent / "fonts" / "DejaVuSans.ttf"


@lru_cache(maxsize=1)
def _font():
    f = TTFont(str(FONT))
    return f, f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm


@lru_cache(maxsize=64)
def _outline(ch: str) -> tuple[str, tuple[float, float, float, float]]:
    _, gs, cmap, _ = _font()
    name = cmap[ord(ch)]
    pen = SVGPathPen(gs)
    gs[name].draw(pen)
    bp = BoundsPen(gs)
    gs[name].draw(bp)
    return pen.getCommands(), bp.bounds


def glyph(ch: str, cx: float, cy: float, size: float, fill: str, opacity: float = 1.0) -> str:
    """Glyphe centré sur (cx, cy), hauteur d'em = size."""
    d, (x0, y0, x1, y1) = _outline(ch)
    upm = _font()[3]
    s = size / upm
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    return (f'<path d="{d}" fill="{fill}" fill-opacity="{opacity}" '
            f'transform="translate({cx - mx * s:.2f},{cy + my * s:.2f}) scale({s:.5f},{-s:.5f})"/>')


def glyph_svg(ch: str, size_px: int = 64, fill: str = "#E2C56B") -> str:
    """SVG autonome contenant un seul glyphe (pour le HTML)."""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size_px} {size_px}" width="{size_px}" '
            f'height="{size_px}">{glyph(ch, size_px / 2, size_px / 2, size_px * 0.8, fill)}</svg>')
