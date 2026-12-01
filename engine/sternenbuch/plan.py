"""Plan du livre : chapitres, ordre, longueur cible et données du thème utilisées."""
from __future__ import annotations

from dataclasses import dataclass

from .chart import Chart, ELEMENTS, MODES, SIGNS

CONCERNS = {
    "liebe": "die Liebe (eine Beziehung, ein Mensch, eine Trennung oder die Frage, ob jemand zurückkommt)",
    "familie": "die Familie (Kinder, Eltern, alte Muster, Zusammenhalt)",
    "neuanfang": "einen Neuanfang (Beruf, Wohnort, Lebensphase, Mut zur Veränderung)",
    "ich": "sich selbst (Selbstwert, innere Ruhe, wer man wirklich ist)",
}


@dataclass
class ChapterSpec:
    key: str
    title: str
    subtitle: str
    words: int
    needs_time: bool = False


CHAPTERS: list[ChapterSpec] = [
    ChapterSpec("brief", "Ein Brief an dich", "Bevor wir beginnen", 450),
    ChapterSpec("himmel", "Dein Himmel", "Der Moment deiner Geburt", 500),
    ChapterSpec("sonne", "Deine Sonne", "Dein Wesenskern", 1500),
    ChapterSpec("mond", "Dein Mond", "Dein Gefühlsleben", 1500),
    ChapterSpec("aszendent", "Dein Aszendent", "Wie die Welt dich sieht", 1200, needs_time=True),
    ChapterSpec("venus", "Deine Venus", "Wie du liebst", 1500),
    ChapterSpec("mars", "Dein Mars", "Deine Kraft und dein Begehren", 1000),
    ChapterSpec("merkur", "Dein Merkur", "Wie du denkst und sprichst", 800),
    ChapterSpec("haeuser", "Deine zwölf Häuser", "Die Bühnen deines Lebens", 2200, needs_time=True),
    ChapterSpec("aspekte", "Deine Aspekte", "Die Gespräche zwischen deinen Planeten", 1500),
    ChapterSpec("herz", "Dein Herzensthema", "Was dich gerade bewegt", 1600),
    ChapterSpec("glueck", "Jupiter und Saturn", "Dein Glück und deine Lebenslektionen", 1000),
    ChapterSpec("knoten", "Dein Mondknoten", "Deine Lebensaufgabe", 800),
    ChapterSpec("jahr", "Dein Jahr 2027", "Monat für Monat", 1800),
    ChapterSpec("abschied", "Zum Schluss", "Lenas Worte für deinen Weg", 400),
]


PARTNER = ChapterSpec("partner", "Ihr zwei", "Euer gemeinsamer Himmel", 1800)


def chapters_for(chart: Chart, with_partner: bool = False) -> list[ChapterSpec]:
    out = [c for c in CHAPTERS if chart.time_known or not c.needs_time]
    if with_partner:
        i = next(i for i, c in enumerate(out) if c.key == "herz") + 1
        out.insert(i, PARTNER)
    return out


def chart_facts(chart: Chart) -> str:
    """Résumé texte du thème, transmis au modèle pour chaque chapitre."""
    lines = []
    for k, pt in chart.points.items():
        el = ELEMENTS[pt.sign_index]
        mode = MODES[pt.sign_index]
        h = f", Haus {pt.house}" if pt.house else ""
        r = ", rückläufig" if pt.retrograde else ""
        lines.append(f"- {pt.name}: {pt.label} ({el}, {mode}{h}{r})")
    if chart.time_known:
        lines.append("- Häuserspitzen (Placidus): " + "; ".join(
            f"H{i + 1} {int(c % 30)}° {SIGNS[int(c // 30)]}"
            for i, c in enumerate(chart.cusps)))
    else:
        lines.append("- Geburtszeit unbekannt: keine Häuser, kein Aszendent. Nicht erwähnen, dass Daten fehlen, "
                     "außer kurz und warm im Kapitel 'Dein Himmel'.")
    names = {k: p.name for k, p in chart.points.items()}
    lines.append("- Wichtigste Aspekte (engster zuerst): " + "; ".join(
        f"{names[a.a]} {a.kind} {names[a.b]} (Orbis {a.orb}°)" for a in chart.aspects[:14]))
    per_el: dict[str, list[str]] = {e: [] for e in ["Feuer", "Erde", "Luft", "Wasser"]}
    for k, pt in chart.points.items():
        if k not in ("asc", "mc", "mondknoten"):
            per_el[ELEMENTS[pt.sign_index]].append(pt.name)
    lines.append("- Planeten je Element (alle zehn Planeten): " + "; ".join(
        f"{e}: {', '.join(v) if v else 'keiner'}" for e, v in per_el.items()))
    bal = chart.element_balance()
    lines.append("- Elementverteilung, gewichtet (nur Sonne, Mond, Aszendent, Merkur bis Saturn; Uranus, Neptun "
                 "und Pluto zählen als Generationsplaneten nicht mit): " + ", ".join(f"{k} {v}" for k, v in bal.items()))
    return "\n".join(lines)
