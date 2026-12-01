"""Fabrique un Sternenbuch complet à partir d'un profil JSON.

Usage :
  python build_book.py --profile samples/sabine/profile.json --out out/sabine.pdf
      → rédige les chapitres via l'API Claude (ANTHROPIC_API_KEY requis), puis met en page.
  python build_book.py --profile samples/sabine/profile.json --texts samples/sabine --out out/sabine.pdf
      → utilise des textes déjà écrits (un fichier .md par chapitre), sans appel API.

Profil JSON : first_name, birth_date (AAAA-MM-JJ), birth_time (HH:MM ou null), lat, lon, concern
(liebe | familie | neuanfang | ich), tz (optionnel, sinon déduit des coordonnées),
anrede (w | m | n, défaut n), relation (paar | single | getrennt | kompliziert, optionnel).
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import date, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from sternenbuch.chart import SIGNS, compute_chart, transits  # noqa: E402
from sternenbuch.plan import chapters_for  # noqa: E402
from sternenbuch.render import render_pdf  # noqa: E402


def transit_text(year: int) -> str:
    lines = []
    for row in transits(year):
        cells = [f"{k.capitalize()} {int(v % 30)}° {SIGNS[int(v // 30)]}" for k, v in row.items() if k != "month"]
        lines.append(f"Monat {row['month']}: " + ", ".join(cells))
    return "\n".join(lines)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--profile", required=True)
    ap.add_argument("--texts", help="dossier de chapitres .md déjà rédigés")
    ap.add_argument("--out", required=True)
    args = ap.parse_args()

    prof = json.loads(Path(args.profile).read_text(encoding="utf-8"))
    bt = prof.get("birth_time")
    chart = compute_chart(
        date.fromisoformat(prof["birth_date"]),
        time.fromisoformat(bt) if bt else None,
        float(prof["lat"]), float(prof["lon"]), prof.get("tz"),
    )
    out = Path(args.out)

    if args.texts:
        d = Path(args.texts)
        chapters = {s.key: (d / f"{s.key}.md").read_text(encoding="utf-8")
                    for s in chapters_for(chart) if (d / f"{s.key}.md").exists()}
    else:
        from sternenbuch.writer import Reader, write_book
        reader = Reader(prof["first_name"], date.fromisoformat(prof["birth_date"]), prof.get("concern", "ich"),
                        prof.get("anrede", "n"), prof.get("relation"))
        from sternenbuch.writer import QualityHold
        try:
            chapters = write_book(chart, reader, transit_text(2027))
        except QualityHold as h:
            print("Relecture : problèmes non résolus\n- " + "\n- ".join(h.problems))
            chapters = h.chapters
        md_dir = out.with_suffix("")
        md_dir.mkdir(parents=True, exist_ok=True)
        for k, v in chapters.items():
            (md_dir / f"{k}.md").write_text(v, encoding="utf-8")

    (out.with_suffix(".chart.json")).parent.mkdir(parents=True, exist_ok=True)
    out.with_suffix(".chart.json").write_text(json.dumps(chart.to_dict(), ensure_ascii=False, indent=1), encoding="utf-8")
    render_pdf(chart, prof["first_name"], chapters, out, place=prof.get("place"))
    print(f"OK {out}  ({len(chapters)} chapitres)")


if __name__ == "__main__":
    main()
