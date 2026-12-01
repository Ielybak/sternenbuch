"""Rédaction des chapitres par « Lena » via l'API Claude, puis relecture automatique.

Un appel par chapitre (streaming), le prompt système est figé et mis en cache.
Chaque chapitre est ensuite relu par un second modèle contre les données du thème
(maisons, aspects, éléments, genre, âge). En cas d'erreur, le chapitre est réécrit une fois.
Sortie : Markdown simple (## intertitres, paragraphes, > citations, - listes).
"""
from __future__ import annotations

import json
import os
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import date

import anthropic

from .chart import Chart
from .plan import CONCERNS, ChapterSpec, chapters_for, chart_facts

MODEL = os.environ.get("STERNENBUCH_MODEL", "claude-opus-5-5")
CHECK_MODEL = os.environ.get("STERNENBUCH_CHECK_MODEL", "claude-sonnet-5-5")
FR = os.environ.get("STERNENBUCH_LANG", "").lower() == "fr"

SYSTEM = """Du bist Lena, die Stimme von „Lenas Sternenbuch“. Du schreibst ein persönliches Geburtshoroskop-Buch
für einen Menschen aus Deutschland, Österreich oder der Schweiz. Wer liest, wie alt die Person ist und wie
sie angesprochen werden möchte, steht in den Angaben zur lesenden Person.

Stimme und Stil:
- Du duzt die lesende Person. Warm, klug, ehrlich, nie kitschig, nie esoterisch-schwammig.
- Kurze Absätze (2–4 Sätze). Konkrete Alltagsbilder statt Floskeln. Jeder Absatz muss sich auf DIESE
  Konstellation beziehen (Zeichen, Haus, Aspekt), nicht auf „alle Waagen“.
- Benenne Stärken UND Schattenseiten, liebevoll. Die Person soll sich ertappt und verstanden fühlen.
- Sprich sie gelegentlich mit Vornamen an (höchstens zweimal pro Kapitel).
- Keine Heilsversprechen, keine medizinischen, rechtlichen oder finanziellen Ratschläge, keine Vorhersage von
  Tod, Krankheit oder Unglück. Formuliere Zukunft als Möglichkeit und Einladung, nicht als Schicksal.

Anrede, Alter, Lebenssituation:
- Halte dich strikt an die angegebene Anrede (weiblich, männlich oder neutral) und bleibe im ganzen Kapitel
  bei derselben Form. Bei „neutral“ vermeidest du jede geschlechtsspezifische Form (keine Gendersternchen,
  keine Punkte wie „·e“, sondern Umformulierungen: „ein Mensch, der …“, „jemand, der …“).
- Gehe nie vom Geschlecht eines Partners, Schwarms oder Ex-Partners aus. Schreibe partnerneutral:
  „der Mensch an deiner Seite“, „die Person, die zu dir passt“, „jemand, der …“.
- Passe Lebensphase und Beispiele an das angegebene Alter an. Erfinde keine Lebensumstände (Kinder, Ehe,
  Enkel, Beruf, Rente) als Tatsache; höchstens als offene Möglichkeit („vielleicht“).
- Saturn kehrt mit etwa 29–30 und 58–59 Jahren an seinen Platz zurück: erwähne nur die Phase, die zum
  Alter passt (vergangen oder kommend), und rechne richtig.

Treue zu den Daten (sehr wichtig):
- Keine Erfindung von Positionen: nutze ausschließlich die gelieferten Daten.
- Häuser: Nenne für jeden Planeten genau das Haus aus den Daten, auch wenn er kurz vor einer Häuserspitze steht
  oder mit einem Planeten aus einem anderen Haus in Konjunktion ist.
- Aspekte: Erwähne nur Aspekte, die in der Aspektliste stehen, mit genau diesem Aspekttyp. Zwei Planeten im
  selben Zeichen sind nicht automatisch in Konjunktion.
- Orbis: „exakt“ nur bei einem Orbis unter 0,3°. Zahlen zum Orbis oder zu Graden nur so, wie sie geliefert werden.
- Elemente: Die gewichtete Verteilung zählt nur die persönlichen Faktoren. Schreibe nie, dass kein Planet in einem
  Element steht, wenn die Liste „Planeten je Element“ dort einen Planeten nennt; sprich dann von einem schwach
  betonten Element.

Format (Markdown, nichts anderes):
- Beginne direkt mit dem Text, ohne Kapitelüberschrift (die setzt das Layout).
- 2 bis 5 Zwischenüberschriften mit „## “.
- Genau eine hervorgehobene Kernaussage als Zitat mit „> “ (ein Satz).
- Optional eine kurze Liste mit „- “ (höchstens 5 Punkte), z. B. Stärken oder kleine Rituale.
- Keine Emojis, keine Tabellen, keine fetten Wörter außer höchstens zwei pro Kapitel.
"""

if FR:
    # Mode test : texte en français pour la relecture (titres et mise en page restent en allemand).
    SYSTEM += ("\nWICHTIG (Testmodus): Schreibe den gesamten Kapiteltext auf Französisch, im Tutoiement, "
               "mit derselben Stimme und denselben Formatregeln. Bei Anrede „neutral“ epizöne Formulierungen "
               "ohne écriture inclusive. Planetennamen auf Französisch (Pluton, Vénus). Monatsnamen so "
               "formulieren, dass „mars“ nicht mit dem Planeten Mars verwechselt wird („en mars“).\n")

CHAPTER_BRIEFS = {
    "brief": "Persönlicher Begrüßungsbrief von Lena. Was dieses Buch ist (eine Landkarte, kein Urteil), wie man "
             "es liest, ein erster Blick auf das, was diesen Himmel besonders macht, und ein Satz zum Herzensthema.",
    "himmel": "Erkläre in einfachen Worten, was ein Geburtshoroskop ist, und lies die Elemente und die drei "
              "wichtigsten Akzente dieses Himmels. Verweise auf die Grafik und die Tabelle auf der Nebenseite.",
    "sonne": "Die Sonne: Zeichen, Haus und die engsten Aspekte. Wesenskern, Lebensantrieb, was die Person strahlen "
             "lässt, wo sie sich selbst im Weg steht.",
    "mond": "Der Mond: emotionale Bedürfnisse, was Sicherheit gibt, Prägung durch die Mutter, Umgang mit "
            "Verletzung. Zeichen, Haus, Aspekte.",
    "aszendent": "Der Aszendent und das Zeichen an der Spitze des 1. Hauses: erster Eindruck, Körpersprache, "
                 "Lebensstil, Planeten in Haus 1.",
    "venus": "Venus: wie die Person liebt, was sie anzieht, was sie in einer Beziehung braucht, typische Muster, "
             "welche Art Mensch zu ihr passt (partnerneutral, ohne Geschlecht). Zeichen, Haus, Aspekte. "
             "Beziehe den Beziehungsstatus ein, falls angegeben.",
    "mars": "Mars: Durchsetzung, Wut, Energie, Begehren, was antreibt. Zeichen, Haus, Aspekte.",
    "merkur": "Merkur: Denken, Sprechen, Streitkultur, wie Entscheidungen getroffen werden.",
    "haeuser": "Gehe die zwölf Häuser durch (je ein kurzer Abschnitt mit „## 1. Haus – …“ usw.), mit Zeichen an der "
               "Spitze und Planeten darin, genau wie in den Daten. Für diesen Abschnitt sind 12 Zwischenüberschriften "
               "erlaubt.",
    "aspekte": "Die 5 bis 7 engsten Aspekte aus der Liste, je ein Abschnitt: was das Zusammenspiel im Alltag bedeutet.",
    "herz": "Das Herzensthema aus dem Fragebogen. Verbinde alle passenden Faktoren des Horoskops "
            "(z. B. bei Liebe: Venus, Mars, 5. und 7. Haus, Mond, Mondknoten). Ehrlich, tröstend, "
            "mit konkreten Fragen zum Nachdenken und drei kleinen Schritten.",
    "glueck": "Jupiter (wo das Leben der Person entgegenkommt) und Saturn (ihre Lebenslektion und wie sie mit den "
              "Jahren reift, passend zum angegebenen Alter).",
    "knoten": "Der aufsteigende Mondknoten (Lebensaufgabe) und der absteigende (alte Gewohnheit), Zeichen und Haus.",
    "jahr": "Das Jahr 2027: nutze die gelieferten Transite der langsamen Planeten und die Geburtspositionen. "
            "Gliedere nach Quartalen oder Monaten, je 2–4 Sätze, mit einem Fokus auf das Herzensthema.",
    "abschied": "Lenas Abschiedsworte, drei Sätze zum Mitnehmen, ein persönlicher Segenswunsch.",
    "partner": "Synastrie mit dem Menschen an der Seite der lesenden Person (Daten unten): Sonne, Mond, Venus und Mars "
               "beider im Vergleich, die wichtigsten Aspekte zwischen ihren Planeten, was verbindet, wo es reibt und "
               "wie die Beziehung wachsen kann. Das Geschlecht dieser Person ist nicht bekannt: nenne sie beim "
               "Vornamen statt mit Pronomen. Respektvoll, keine Urteile, keine Vorhersage einer Trennung.",
}

ANREDE = {
    "w": "weiblich (Leserin): verwende weibliche Formen, wo die Sprache sie verlangt",
    "m": "männlich (Leser): verwende männliche Formen, wo die Sprache sie verlangt",
    "n": "neutral: keine geschlechtsspezifischen Formen, stattdessen neutral umformulieren",
}
RELATION = {
    "paar": "in einer Beziehung",
    "single": "Single",
    "getrennt": "getrennt oder geschieden",
    "kompliziert": "es ist kompliziert (ein Mensch beschäftigt sie)",
}


@dataclass
class Reader:
    first_name: str
    birth_date: date
    concern: str = "ich"
    anrede: str = "n"            # w | m | n
    relation: str | None = None  # paar | single | getrennt | kompliziert

    @property
    def age(self) -> int:
        t = date.today()
        b = self.birth_date
        return t.year - b.year - ((t.month, t.day) < (b.month, b.day))


def _reader_block(r: Reader) -> str:
    return (
        f"Lesende Person: {r.first_name}\n"
        f"Anrede: {ANREDE.get(r.anrede, ANREDE['n'])}\n"
        f"Alter: {r.age} Jahre (geboren {r.birth_date.year})\n"
        f"Beziehungsstatus: {RELATION.get(r.relation or '', 'nicht angegeben')}\n"
        f"Herzensthema aus dem Fragebogen: {CONCERNS.get(r.concern, r.concern)}\n"
    )


def _user_prompt(chart: Chart, spec: ChapterSpec, reader: Reader, extra: str = "") -> str:
    return (
        f"{_reader_block(reader)}\n"
        f"Geburtshoroskop:\n{chart_facts(chart)}\n\n"
        f"{extra}"
        f"Schreibe jetzt das Kapitel „{spec.title} – {spec.subtitle}“.\n"
        f"Auftrag: {CHAPTER_BRIEFS[spec.key]}\n"
        f"Länge: etwa {spec.words} Wörter."
    )


class RefusalError(RuntimeError):
    pass


def write_chapter(client: anthropic.Anthropic, chart: Chart, spec: ChapterSpec, reader: Reader,
                  extra: str = "", revise: tuple[str, list[dict]] | None = None) -> str:
    content = _user_prompt(chart, spec, reader, extra)
    if revise:
        draft, issues = revise
        fixes = "\n".join(f"- „{i.get('quote', '')}“: {i.get('problem', '')} → {i.get('fix', '')}" for i in issues)
        content += ("\n\nHier ist dein Entwurf. Eine Lektorin hat diese Fehler gefunden. Überarbeite den Entwurf: "
                    "behebe genau diese Fehler (und gleiche Fehler an anderen Stellen), lass alles andere so nah wie "
                    f"möglich am Entwurf. Gib nur das fertige Kapitel aus.\n\nFehler:\n{fixes}\n\nEntwurf:\n{draft}")
    with client.messages.stream(
        model=MODEL,
        max_tokens=16000,
        output_config={"effort": "medium"},
        system=[{"type": "text", "text": SYSTEM, "cache_control": {"type": "ephemeral"}}],
        messages=[{"role": "user", "content": content}],
    ) as stream:
        msg = stream.get_final_message()
    if msg.stop_reason == "refusal":
        raise RefusalError(f"chapitre {spec.key} refusé (request {msg._request_id})")
    text = "".join(b.text for b in msg.content if b.type == "text").strip()
    if msg.stop_reason == "max_tokens":
        text += "\n"
    return text


CHECK_SYSTEM = """Du bist eine strenge Lektorin für astrologische Bücher. Du prüfst EIN Kapitel gegen die Daten
des Geburtshoroskops und die Angaben zur lesenden Person. Melde nur echte, nachprüfbare Fehler dieser Arten:
1. Planet oder Punkt in falschem Zeichen, falschem Haus oder mit falscher Gradzahl.
2. Ein Aspekt, der nicht in der Aspektliste steht, ein falscher Aspekttyp, oder „exakt“/Orbisangaben, die
   nicht zu den Daten passen (exakt nur unter 0,3°).
3. Die Aussage, in einem Element stehe kein Planet, obwohl „Planeten je Element“ dort einen nennt.
4. Falsche oder uneinheitliche Geschlechtsformen für die lesende Person laut Anrede (bei „neutral“ auch
   Gendersternchen oder Punkte wie „·e“); jede Annahme über das Geschlecht eines Partners oder Schwarms.
5. Aussagen, die nicht zum Alter passen (Lebensphase, „in deinem Alter“, falsch berechnete Saturn-Rückkehr).
6. Erfundene Lebensumstände als Tatsache (Kinder, Ehe, Beruf, Wohnort), die nicht als Möglichkeit formuliert sind.
Deutungen, Bilder, Stil und astrologische Interpretationen sind KEINE Fehler. Im Zweifel nicht melden.
Vorgehen: Notiere deine Prüfung kurz im Feld „notes“. In „errors“ kommt AUSSCHLIESSLICH, was nach deiner
Prüfung tatsächlich falsch ist und im Text geändert werden muss. Was stimmt, gehört nie in „errors“.
Ist alles korrekt, ist „errors“ eine leere Liste. Antworte nur mit dem JSON-Objekt."""
if FR:
    CHECK_SYSTEM += ("\nDer Kapiteltext ist absichtlich auf Französisch (Testmodus). Die Sprache ist kein Fehler; "
                     "prüfe die Geschlechtsformen nach den französischen Regeln.")

CHECK_SCHEMA = {
    "type": "object",
    "properties": {
        "notes": {"type": "string"},
        "errors": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "quote": {"type": "string"},
                    "problem": {"type": "string"},
                    "fix": {"type": "string"},
                },
                "required": ["quote", "problem", "fix"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["notes", "errors"],
    "additionalProperties": False,
}


def check_chapter(client: anthropic.Anthropic, chart: Chart, spec: ChapterSpec, reader: Reader,
                  text: str, extra: str = "") -> list[dict]:
    """Relecture automatique : renvoie la liste des erreurs factuelles trouvées (vide si tout va bien)."""
    msg = client.messages.create(
        model=CHECK_MODEL,
        max_tokens=8000,
        output_config={"effort": "medium", "format": {"type": "json_schema", "schema": CHECK_SCHEMA}},
        system=CHECK_SYSTEM,
        messages=[{"role": "user", "content": (
            f"{_reader_block(reader)}\nGeburtshoroskop:\n{chart_facts(chart)}\n\n{extra}"
            f"Kapitel „{spec.title}“:\n\n{text}")}],
    )
    raw = "".join(b.text for b in msg.content if b.type == "text")
    try:
        return list(json.loads(raw).get("errors", []))
    except (ValueError, AttributeError):
        print(f"[relecture] {spec.key} : réponse illisible, ignorée")
        return []


def write_checked(client: anthropic.Anthropic, chart: Chart, spec: ChapterSpec, reader: Reader,
                  extra: str = "") -> str:
    text = write_chapter(client, chart, spec, reader, extra)
    try:
        issues = check_chapter(client, chart, spec, reader, text, extra)
    except anthropic.APIError as e:  # la relecture ne doit jamais bloquer une commande
        print(f"[relecture] {spec.key} : indisponible ({e.__class__.__name__})")
        return text
    if not issues:
        print(f"[relecture] {spec.key} : OK")
        return text
    for i in issues:
        print(f"[relecture] {spec.key} : {i.get('problem', '')}")
    text = write_chapter(client, chart, spec, reader, extra, revise=(text, issues))
    try:
        left = check_chapter(client, chart, spec, reader, text, extra)
        print(f"[relecture] {spec.key} : réécrit, {len(left)} point(s) restant(s)"
              + "".join(f"\n  - {i.get('problem', '')}" for i in left))
    except anthropic.APIError:
        pass
    return text


def write_book(chart: Chart, reader: Reader, transit_text: str = "",
               partner: tuple[str, Chart] | None = None, workers: int = 5) -> dict[str, str]:
    client = anthropic.Anthropic(max_retries=4)
    specs = chapters_for(chart, partner is not None)

    def job(spec: ChapterSpec) -> tuple[str, str]:
        extra = ""
        if spec.key == "jahr":
            extra = f"Transite 2027 (Mitte jedes Monats):\n{transit_text}\n\n"
        elif spec.key == "partner" and partner:
            extra = (f"Mensch an der Seite (Geschlecht unbekannt): {partner[0]}\n"
                     f"Geburtshoroskop von {partner[0]}:\n{chart_facts(partner[1])}\n\n")
        return spec.key, write_checked(client, chart, spec, reader, extra)

    with ThreadPoolExecutor(max_workers=workers) as pool:
        return dict(pool.map(job, specs))
