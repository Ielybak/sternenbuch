"""Fabrique et livre une commande payée (lancé par GitHub Actions à chaque paiement).

1. lit la commande dans Supabase (statut « paid »)
2. calcule le thème, fait rédiger les chapitres par Lena (API Claude), met en page le PDF
3. dépose le PDF dans le stockage Supabase (privé) et crée un lien signé de 30 jours
4. envoie le livre par e-mail via Brevo (pièce jointe + lien), statut « delivered »

Variables : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ANTHROPIC_API_KEY, BREVO_API_KEY,
BREVO_SENDER_EMAIL, BREVO_SENDER_NAME, SITE_URL, ADMIN_EMAIL (alerte en cas d'échec).
"""
from __future__ import annotations

import base64
import html
import json
import os
import sys
import tempfile
import traceback
import urllib.request
from datetime import date, datetime, time, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from build_book import transit_text  # noqa: E402
from sternenbuch.chart import compute_chart  # noqa: E402
from sternenbuch.render import render_pdf  # noqa: E402
from sternenbuch.writer import USAGE, QualityHold, Reader, write_book  # noqa: E402

SB = os.environ.get("SUPABASE_URL", "").rstrip("/")
KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
BUCKET = "books"


def _req(method: str, url: str, body: bytes | None = None, headers: dict | None = None) -> bytes:
    req = urllib.request.Request(url, data=body, method=method, headers=headers or {})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def sb(method: str, path: str, payload=None, extra: dict | None = None):
    h = {"apikey": KEY, "authorization": f"Bearer {KEY}", "content-type": "application/json",
         "prefer": "return=representation"}
    h.update(extra or {})
    raw = _req(method, f"{SB}{path}", json.dumps(payload).encode() if payload is not None else None, h)
    return json.loads(raw) if raw else None


def set_status(order_id: str, **fields):
    sb("PATCH", f"/rest/v1/orders?id=eq.{order_id}", fields)


def log_ai_cost(order_id: str, review: bool):
    """Écrit le coût API Claude du livre dans la table costs (tableau de bord). Ne bloque jamais la livraison."""
    try:
        sb("POST", "/rest/v1/costs", {
            "spent_on": date.today().isoformat(), "category": "claude_api",
            "label": ("relecture " if review else "livre ") + order_id[:8],
            "amount_usd": round(USAGE.cost, 4), "order_id": order_id, "source": "engine",
        }, {"prefer": "return=minimal"})
    except Exception as e:  # table pas encore créée, réseau…
        print(f"[coût] non enregistré dans costs : {e}")


def upload_pdf(order_id: str, pdf: Path) -> str:
    path = f"{order_id}/Sternenbuch.pdf"
    _req("POST", f"{SB}/storage/v1/object/{BUCKET}/{path}", pdf.read_bytes(),
         {"apikey": KEY, "authorization": f"Bearer {KEY}", "content-type": "application/pdf", "x-upsert": "true"})
    signed = sb("POST", f"/storage/v1/object/sign/{BUCKET}/{path}", {"expiresIn": 60 * 60 * 24 * 30})
    return f"{SB}/storage/v1{signed['signedURL']}"


GREET = {"w": "Liebe", "m": "Lieber", "n": "Hallo"}


def delivery_html(name: str, url: str, gift_url: str | None, anrede: str = "n") -> str:
    n = html.escape(name)
    btn = (f'<p style="text-align:center;margin:26px 0"><a href="{url}" style="background:#D1B059;color:#0E1230;'
           f'text-decoration:none;padding:14px 28px;border-radius:999px;font-family:Arial,sans-serif;font-weight:bold;'
           f'display:inline-block">Mein Sternenbuch öffnen</a></p>')
    gift = (f'<p><b>Dein Geschenk:</b> Mit diesem persönlichen Link kann ein lieber Mensch sein eigenes Sternenbuch '
            f'erstellen lassen, ohne zu bezahlen:<br><a href="{gift_url}">{gift_url}</a></p>') if gift_url else ""
    return f"""<!doctype html><html lang="de"><body style="margin:0;background:#0E1230;padding:24px 0;font-family:Georgia,serif">
<table role="presentation" width="100%"><tr><td align="center">
<table role="presentation" width="560" style="max-width:560px;width:100%;background:#F7F2E8;border-radius:14px">
<tr><td style="background:#0E1230;padding:22px;text-align:center;color:#E2C56B;font-size:22px">✦ Lenas Sternenbuch ✦</td></tr>
<tr><td style="padding:28px 30px;color:#1B2140;font-size:16px;line-height:1.6">
<p>{GREET.get(anrede, "Hallo")} {n},</p>
<p>dein Sternenbuch ist fertig. Ich habe jedes Kapitel aus deinem persönlichen Geburtshimmel geschrieben.
Du findest es im Anhang und hier zum Herunterladen (der Link ist 30 Tage gültig):</p>{btn}
<p>Mein Tipp: Lies zuerst die Kapitel über Sonne, Mond und Aszendent. Und nimm dir für dein Herzensthema einen ruhigen Abend.</p>
{gift}<p>Wenn du Fragen hast, antworte einfach auf diese E-Mail.</p><p>Von Herzen,<br>Lena</p></td></tr>
<tr><td style="padding:16px 30px 24px;color:#8B8170;font-size:12px;font-family:Arial,sans-serif">Astrologie dient der Selbstreflexion und Unterhaltung.</td></tr></table></td></tr></table></body></html>"""


def brevo_send(to: str, name: str, subject: str, html_body: str, attachment: Path | None = None):
    payload = {
        "sender": {"email": os.environ["BREVO_SENDER_EMAIL"], "name": os.environ.get("BREVO_SENDER_NAME", "Lena · Sternenbuch")},
        "to": [{"email": to, "name": name}], "subject": subject, "htmlContent": html_body,
    }
    if attachment:
        payload["attachment"] = [{"name": f"Sternenbuch-{name}.pdf", "content": base64.b64encode(attachment.read_bytes()).decode()}]
    _req("POST", "https://api.brevo.com/v3/smtp/email", json.dumps(payload).encode(),
         {"api-key": os.environ["BREVO_API_KEY"], "content-type": "application/json", "accept": "application/json"})


def fulfill(order_id: str):
    rows = sb("GET", f"/rest/v1/orders?id=eq.{order_id}&select=*")
    if not rows:
        raise SystemExit(f"commande introuvable : {order_id}")
    o = rows[0]
    # Version française de relecture : renvoyée quel que soit le statut, sans toucher à la commande.
    review = os.environ.get("STERNENBUCH_LANG", "").lower() in ("fr", "de")  # copie de relecture
    if not review and o["status"] not in ("paid", "failed"):
        print(f"statut {o['status']} : rien à faire")
        return
    if review and o["status"] not in ("paid", "failed", "delivered", "generating"):
        print(f"statut {o['status']} : commande non payée, pas de version FR")
        return
    if not review:
        set_status(order_id, status="generating")

    bt = time.fromisoformat(o["birth_time"]) if o.get("birth_time") else None
    chart = compute_chart(date.fromisoformat(o["birth_date"]), bt, float(o["lat"]), float(o["lon"]), o.get("tz"))
    partner = None
    if o.get("partner"):
        p = o["partner"]
        pt = time.fromisoformat(p["time"]) if p.get("time") else None
        pl = p.get("place") or {"lat": o["lat"], "lon": o["lon"]}
        partner = (p["firstName"], compute_chart(date.fromisoformat(p["date"]), pt, float(pl["lat"]), float(pl["lon"])))

    utm = o.get("utm") or {}
    reader = Reader(first_name=o["first_name"], birth_date=date.fromisoformat(o["birth_date"]),
                    concern=o.get("concern") or "ich", anrede=(review and os.environ.get("STERNENBUCH_ANREDE")) or o.get("anrede") or utm.get("anrede") or "n",
                    relation=o.get("relation") or utm.get("relation") or None)
    try:
        chapters, problems = write_book(chart, reader, transit_text(2027), partner), []
    except QualityHold as h:
        chapters, problems = h.chapters, h.problems
    finally:
        log_ai_cost(order_id, review)
    if review:  # relecture : le texte complet dans le journal, pour vérification
        for k, v in chapters.items():
            print(f"\n===== {k} =====\n{v}")
    with tempfile.TemporaryDirectory() as tmp:
        pdf = render_pdf(chart, o["first_name"], chapters, Path(tmp) / "Sternenbuch.pdf", place=o.get("place"))
        if review:
            note = (f"<p><b>{len(problems)} point(s) non validé(s) par la relecture :</b></p>{_problems_html(problems)}"
                    if problems else "<p>Relecture automatique : livre validé.</p>")
            lang = "en français" if os.environ.get("STERNENBUCH_LANG", "").lower() == "fr" else "en allemand"
            brevo_send(o["email"], o["first_name"], f"{o['first_name']}, ton Sternenbuch {lang} (relecture)"
                       + (f" – {len(problems)} point(s) à vérifier" if problems else ""),
                       f"<p>Version française de relecture en pièce jointe.</p>{note}", pdf)
            return
        if problems:  # après 3 tours de relecture, on livre quand même et on prévient l'admin
            notify_admin(order_id, o, pdf, problems)
        url = upload_pdf(order_id, pdf)
        gift_url = f"{os.environ.get('SITE_URL', '').rstrip('/')}/?gift={o['gift_code']}" if o.get("gift_code") else None
        brevo_send(o["email"], o["first_name"], f"{o['first_name']}, dein Sternenbuch ist da ✦",
                   delivery_html(o["first_name"], url, gift_url, reader.anrede), pdf)
    set_status(order_id, status="delivered", pdf_path=f"{BUCKET}/{order_id}/Sternenbuch.pdf",
               delivered_at=datetime.now(timezone.utc).isoformat())


def _problems_html(problems: list[str]) -> str:
    return "<ul>" + "".join(f"<li>{html.escape(p)}</li>" for p in problems) + "</ul>"


HELD = "a-valider.pdf"
WORKFLOW_URL = "https://github.com/Ielybak/sternenbuch/actions/workflows/build-book.yml"


def notify_admin(order_id: str, o: dict, pdf: Path, problems: list[str]):
    """Livre envoyé malgré des points non validés après la boucle : simple information pour l'admin."""
    print(f"[relecture] livré avec {len(problems)} point(s) non validé(s)")
    if os.environ.get("ADMIN_EMAIL"):
        body = (f"<p>Pour information : le livre de <b>{html.escape(o['first_name'])}</b> (commande {order_id}) a été "
                f"<b>envoyé au client</b>, mais la relecture automatique a laissé ces points après 3 tours :</p>"
                f"{_problems_html(problems)}<p>Aucune action n'est nécessaire. Le PDF est en pièce jointe si tu veux "
                f"jeter un œil. Pour en refaire un, relance le workflow avec l'order_id (statut à remettre sur failed).</p>")
        brevo_send(os.environ["ADMIN_EMAIL"], "Admin", f"Sternenbuch envoyé avec {len(problems)} point(s) à surveiller",
                   body, pdf)


def deliver_held(order_id: str):
    """Envoie au client le PDF mis de côté par le verrou, après validation humaine."""
    rows = sb("GET", f"/rest/v1/orders?id=eq.{order_id}&select=*")
    if not rows:
        raise SystemExit(f"commande introuvable : {order_id}")
    o = rows[0]
    if o["status"] != "failed":
        print(f"statut {o['status']} : rien à livrer")
        return
    data = _req("GET", f"{SB}/storage/v1/object/{BUCKET}/{order_id}/{HELD}", None,
                {"apikey": KEY, "authorization": f"Bearer {KEY}"})
    utm = o.get("utm") or {}
    anrede = o.get("anrede") or utm.get("anrede") or "n"
    with tempfile.TemporaryDirectory() as tmp:
        pdf = Path(tmp) / "Sternenbuch.pdf"
        pdf.write_bytes(data)
        url = upload_pdf(order_id, pdf)
        gift_url = f"{os.environ.get('SITE_URL', '').rstrip('/')}/?gift={o['gift_code']}" if o.get("gift_code") else None
        brevo_send(o["email"], o["first_name"], f"{o['first_name']}, dein Sternenbuch ist da ✦",
                   delivery_html(o["first_name"], url, gift_url, anrede), pdf)
    set_status(order_id, status="delivered", pdf_path=f"{BUCKET}/{order_id}/Sternenbuch.pdf",
               delivered_at=datetime.now(timezone.utc).isoformat())
    print("[verrou] PDF validé et envoyé au client")


if __name__ == "__main__":
    oid = sys.argv[1]
    try:
        if os.environ.get("STERNENBUCH_MODE", "").strip().lower() == "livrer":
            deliver_held(oid)
        else:
            try:
                fulfill(oid)
            except Exception:  # un essai automatique de plus (API surchargée, réseau…)
                traceback.print_exc()
                if os.environ.get("STERNENBUCH_LANG", "").lower() in ("fr", "de"):
                    raise
                print("[réessai] nouvel essai dans 60 s")
                set_status(oid, status="failed")
                import time as _t
                _t.sleep(60)
                fulfill(oid)
    except Exception:
        traceback.print_exc()
        try:
            if os.environ.get("STERNENBUCH_LANG", "").lower() not in ("fr", "de"):  # une relecture ne touche pas à la commande
                set_status(oid, status="failed")
            if os.environ.get("ADMIN_EMAIL"):
                brevo_send(os.environ["ADMIN_EMAIL"], "Admin", f"Sternenbuch: Fehler bei Bestellung {oid}",
                           f"<pre>{html.escape(traceback.format_exc()[-3000:])}</pre>")
        finally:
            sys.exit(1)
