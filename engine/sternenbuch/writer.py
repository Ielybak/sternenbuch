"""Rédaction des chapitres par « Lena » via l'API Claude.

Un appel par chapitre (streaming), le prompt système est figé et mis en cache.
Sortie : Markdown simple (## intertitres, paragraphes, > citations, - listes).
"""
from __future__ import annotations

import os
from concurrent.futures import ThreadPoolExecutor

import anthropic

from .chart import Chart
from .plan import CONCERNS, ChapterSpec, chapters_for, chart_facts

MODEL = os.environ.get("STERNENBUCH_MODEL", "claude-opus-5-5")

SYSTEM = """Du bist Lena, die Stimme von „Lenas Sternenbuch“. Du schreibst ein persönliches Geburtshoroskop-Buch
für eine Leserin, meist zwischen 45 und 65 Jahren, aus Deutschland, Österreich oder der Schweiz.

Stimme und Stil:
- Du duzt die Leserin. Warm, klug, ehrlich, nie kitschig, nie esoterisch-schwammig.
- Kurze Absätze (2–4 Sätze). Konkrete Alltagsbilder statt Floskeln. Jeder Absatz muss sich auf IHRE
  Konstellation beziehen (Zeichen, Haus, Aspekt), nicht auf „alle Waagen“.
- Benenne Stärken UND Schattenseiten, liebevoll. Sie soll sich ertappt und verstanden fühlen.
- Sprich sie gelegentlich mit Vornamen an (höchstens zweimal pro Kapitel).
- Keine Heilsversprechen, keine medizinischen, rechtlichen oder finanziellen Ratschläge, keine Vorhersage von
  Tod, Krankheit oder Unglück. Formuliere Zukunft als Möglichkeit und Einladung, nicht als Schicksal.
- Keine Erfindung von Positionen: nutze ausschließlich die gelieferten Daten.

Format (Markdown, nichts anderes):
- Beginne direkt mit dem Text, ohne Kapitelüberschrift (die setzt das Layout).
- 2 bis 5 Zwischenüberschriften mit „## “.
- Genau eine hervorgehobene Kernaussage als Zitat mit „> “ (ein Satz).
- Optional eine kurze Liste mit „- “ (höchstens 5 Punkte), z. B. Stärken oder kleine Rituale.
- Keine Emojis, keine Tabellen, keine fetten Wörter außer höchstens zwei pro Kapitel.
"""

if os.environ.get("STERNENBUCH_LANG", "").lower() == "fr":
    # Mode test : texte en français pour la relecture (titres et mise en page restent en allemand).
    SYSTEM += ("\nWICHTIG (Testmodus): Schreibe den gesamten Kapiteltext auf Französisch, im Tutoiement, "
               "mit derselben Stimme und denselben Formatregeln.\n")

CHAPTER_BRIEFS = {
    "brief": "Persönlicher Begrüßungsbrief von Lena. Was dieses Buch ist (eine Landkarte, kein Urteil), wie man "
             "es liest, ein erster Blick auf das, was ihren Himmel besonders macht, und ein Satz zu ihrem Herzensthema.",
    "himmel": "Erkläre in einfachen Worten, was ein Geburtshoroskop ist und lies ihre Elementverteilung und die "
              "drei wichtigsten Akzente ihres Himmels. Verweise auf die Grafik auf der Nebenseite.",
    "sonne": "Die Sonne: Zeichen, Haus und die engsten Aspekte. Wesenskern, Lebensantrieb, was sie strahlen lässt, "
             "wo sie sich selbst im Weg steht.",
    "mond": "Der Mond: emotionale Bedürfnisse, was ihr Sicherheit gibt, Prägung durch die Mutter, wie sie mit "
            "Verletzung umgeht. Zeichen, Haus, Aspekte.",
    "aszendent": "Der Aszendent und das Zeichen an der Spitze des 1. Hauses: erster Eindruck, Körpersprache, "
                 "Lebensstil, Planeten in Haus 1.",
    "venus": "Venus: wie sie liebt, was sie anzieht, was sie in einer Beziehung braucht, typische Muster, "
             "welche Männer-Typen zu ihr passen. Zeichen, Haus, Aspekte.",
    "mars": "Mars: Durchsetzung, Wut, Energie, Begehren, was sie antreibt. Zeichen, Haus, Aspekte.",
    "merkur": "Merkur: Denken, Sprechen, Streitkultur, wie sie Entscheidungen trifft.",
    "haeuser": "Gehe die zwölf Häuser durch (je ein kurzer Abschnitt mit „## 1. Haus – …“ usw.), mit Zeichen an der "
               "Spitze und Planeten darin. Für diesen Abschnitt sind 12 Zwischenüberschriften erlaubt.",
    "aspekte": "Die 5 bis 7 engsten Aspekte, je ein Abschnitt: was das Zusammenspiel im Alltag bedeutet.",
    "herz": "Das Herzensthema, das sie im Fragebogen gewählt hat. Verbinde alle passenden Faktoren ihres Horoskops "
            "(z. B. bei Liebe: Venus, Mars, 5. und 7. Haus, Mond, Mondknoten im 7. Haus). Ehrlich, tröstend, "
            "mit konkreten Fragen zum Nachdenken und drei kleinen Schritten.",
    "glueck": "Jupiter (wo das Leben ihr entgegenkommt) und Saturn (ihre Lebenslektion, Reife ab 50).",
    "knoten": "Der aufsteigende Mondknoten (Lebensaufgabe) und der absteigende (alte Gewohnheit), Zeichen und Haus.",
    "jahr": "Ihr Jahr 2027: nutze die gelieferten Transite der langsamen Planeten und ihre Geburtspositionen. "
            "Gliedere nach Quartalen oder Monaten, je 2–4 Sätze, mit einem Fokus auf ihr Herzensthema.",
    "abschied": "Lenas Abschiedsworte, drei Sätze zum Mitnehmen, ein persönlicher Segenswunsch.",
    "partner": "Synastrie mit ihrem Partner (Daten unten): Sonne, Mond, Venus und Mars beider im Vergleich, die "
               "wichtigsten Aspekte zwischen ihren Planeten, was sie verbindet, wo es reibt und wie die Beziehung "
               "wachsen kann. Respektvoll über den Partner, keine Urteile, keine Vorhersage einer Trennung.",
}


def _user_prompt(chart: Chart, spec: ChapterSpec, first_name: str, concern: str, extra: str = "") -> str:
    return (
        f"Leserin: {first_name}\n"
        f"Herzensthema aus dem Fragebogen: {CONCERNS.get(concern, concern)}\n\n"
        f"Ihr Geburtshoroskop:\n{chart_facts(chart)}\n\n"
        f"{extra}"
        f"Schreibe jetzt das Kapitel „{spec.title} – {spec.subtitle}“.\n"
        f"Auftrag: {CHAPTER_BRIEFS[spec.key]}\n"
        f"Länge: etwa {spec.words} Wörter."
    )


class RefusalError(RuntimeError):
    pass


def write_chapter(client: anthropic.Anthropic, chart: Chart, spec: ChapterSpec, first_name: str,
                  concern: str, extra: str = "") -> str:
    with client.messages.stream(
        model=MODEL,
        max_tokens=16000,
        output_config={"effort": "medium"},
        system=[{"type": "text", "text": SYSTEM, "cache_control": {"type": "ephemeral"}}],
        messages=[{"role": "user", "content": _user_prompt(chart, spec, first_name, concern, extra)}],
    ) as stream:
        msg = stream.get_final_message()
    if msg.stop_reason == "refusal":
        raise RefusalError(f"chapitre {spec.key} refusé (request {msg._request_id})")
    text = "".join(b.text for b in msg.content if b.type == "text").strip()
    if msg.stop_reason == "max_tokens":
        text += "\n"
    return text


def write_book(chart: Chart, first_name: str, concern: str, transit_text: str = "",
               partner: tuple[str, Chart] | None = None, workers: int = 5) -> dict[str, str]:
    client = anthropic.Anthropic(max_retries=4)
    specs = chapters_for(chart, partner is not None)

    def job(spec: ChapterSpec) -> tuple[str, str]:
        extra = ""
        if spec.key == "jahr":
            extra = f"Transite 2027 (Mitte jedes Monats):\n{transit_text}\n\n"
        elif spec.key == "partner" and partner:
            extra = f"Partner: {partner[0]}\nSein Geburtshoroskop:\n{chart_facts(partner[1])}\n\n"
        return spec.key, write_chapter(client, chart, spec, first_name, concern, extra)

    with ThreadPoolExecutor(max_workers=workers) as pool:
        return dict(pool.map(job, specs))
