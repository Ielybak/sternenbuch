"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { preview } from "@/lib/astro";
import { CONCERN_TEASERS, MOON_LINE, SIGN_GLYPH, SUN_TRAITS } from "@/lib/content";
import { OFFER, euro } from "@/lib/offer";
import { loadQuiz, saveQuiz, type QuizState } from "@/lib/store";
import { track } from "@/components/CookieBanner";
import Footer from "@/components/Footer";

const TOC = ["Ein Brief an dich", "Dein Himmel: deine Geburtsgrafik", "Deine Sonne: dein Wesenskern", "Dein Mond: dein Gefühlsleben",
  "Dein Aszendent: wie die Welt dich sieht", "Deine Venus: wie du liebst", "Dein Mars: deine Kraft", "Dein Merkur: wie du denkst",
  "Deine zwölf Häuser", "Deine Aspekte", "Dein Herzensthema", "Jupiter und Saturn: Glück und Lebenslektionen",
  "Dein Mondknoten: deine Lebensaufgabe", "Dein Jahr 2027, Monat für Monat", "Lenas Worte für deinen Weg"];

const FAQ: [string, string][] = [
  ["Wie bekomme ich mein Buch?", "Als PDF per E-Mail, in der Regel innerhalb von 10 bis 15 Minuten nach der Bezahlung. Du kannst es auf dem Handy, Tablet oder Computer lesen und auch ausdrucken."],
  ["Ist das Buch wirklich persönlich?", "Ja. Jede Seite wird aus deinen exakten Geburtsdaten berechnet: Planetenstände, Häuser und Aspekte. Kein Buch gleicht dem anderen."],
  ["Wer ist Lena?", "Lena ist eine KI-Figur. Die Texte werden mit künstlicher Intelligenz aus deinem berechneten Horoskop geschrieben, nach den Grundsätzen der klassischen Astrologie."],
  ["Was, wenn ich meine Geburtszeit nicht kenne?", "Dann berechne ich dein Buch ohne Aszendent und Häuser. Sonne, Mond, alle Planeten, Aspekte und dein Jahresausblick bleiben vollständig."],
  ["Wie kann ich bezahlen?", "Mit Karte, PayPal, Klarna, Apple Pay oder Google Pay, über eine sichere Zahlungsseite von Stripe."],
];

function intro(name: string, s: QuizState) {
  if (!s.date || !s.place) return null;
  const pv = preview({ date: s.date, time: s.time ?? null, lat: s.place.lat, lon: s.place.lon });
  const [a, b] = SUN_TRAITS[pv.sun];
  return { pv, text: [
    `Liebe ${name},`,
    `als du geboren wurdest, stand die Sonne im Zeichen ${pv.sun} und der Mond im Zeichen ${pv.moon}${pv.asc ? `, während am östlichen Horizont das Zeichen ${pv.asc} aufstieg` : ""}. Diese Stellung gibt es so nur ein einziges Mal.`,
    `${a}: So erleben dich viele Menschen. ${b}. Und doch ist das nur ein Teil von dir. ${MOON_LINE[pv.moon]} Genau hier beginnt deine Geschichte, und genau hier beginnt dieses Buch.`,
    `Dieses Buch ist keine Vorhersage und kein Urteil. Es ist eine Landkarte, die dir zeigt, wo deine Stärken liegen, wo sich alte Muster wiederholen und wohin dein Weg dich führen möchte …`,
  ] };
}

function Offer() {
  const router = useRouter();
  const gift = useSearchParams().get("gift");
  const [s, setS] = useState<QuizState | null>(null);
  const [partner, setPartner] = useState(false);
  const [giftBump, setGiftBump] = useState(false);
  const [p, setP] = useState({ firstName: "", date: "", time: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const q = loadQuiz();
    if (!q.firstName || !q.date || !q.place) { router.replace("/"); return; }
    setS(q);
    setPartner(!!q.partner); if (q.partner) setP({ firstName: q.partner.firstName, date: q.partner.date, time: q.partner.time ?? "" });
  }, [router]);

  const data = useMemo(() => (s ? intro(s.firstName!, s) : null), [s]);
  if (!s || !data) return <div className="shell" />;
  const { pv, text } = data;
  const teasers = CONCERN_TEASERS[s.concern ?? "ich"];
  const total = OFFER.book.amount + (partner ? OFFER.partner.amount : 0) + (giftBump ? OFFER.gift.amount : 0);
  const partnerOk = !partner || (/^[\p{L}\p{M}' .-]{1,40}$/u.test(p.firstName.trim()) && /^\d{4}-\d{2}-\d{2}$/.test(p.date));

  function proceed() {
    const next: QuizState = { ...s!, partner: partner ? { firstName: p.firstName.trim(), date: p.date, time: p.time || null, place: s!.place } : undefined };
    saveQuiz(next);
    sessionStorage.setItem("sternenbuch.gift", giftBump ? "1" : "0");
    track("InitiateCheckout", total / 100);
    router.push("/kasse");
  }
  async function redeem() {
    setBusy(true); setMsg("");
    const r = await fetch("/api/redeem", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: gift, firstName: s!.firstName, date: s!.date, time: s!.time ?? null, place: s!.place, concern: s!.concern, email: s!.email }) });
    setBusy(false);
    if (r.ok) router.push("/danke?gift=1"); else setMsg("Dieser Geschenk-Code ist ungültig oder wurde bereits eingelöst.");
  }

  return (
    <>
      <div className="banner">✦ Nach der Bestellung ist dein Sternenbuch in ca. 10 Minuten in deinem Postfach ✦</div>
      <main className="page">
        <h1 className="hero-title">{s.firstName}, dein Himmel ist einzigartig</h1>
        <p className="sub">Sonne {pv.sun} · Mond {pv.moon}{pv.asc ? ` · Aszendent ${pv.asc}` : ""}</p>

        <div className="cover-mock" aria-label="Dein Buchcover">
          <div className="fr" />
          <div className="t1">DEIN PERSÖNLICHES GEBURTSHOROSKOP</div>
          <div className="t2">Lenas<br />Sternenbuch</div>
          <div className="seal">{SIGN_GLYPH[pv.sun]}{"︎"}</div>
          <div className="t3">für {s.firstName}</div>
          <div className="t4">SONNE {pv.sun.toUpperCase()} · MOND {pv.moon.toUpperCase()}</div>
        </div>

        <section className="section">
          <h2>Das erfährst du in deinem Buch</h2>
          <ul className="feat">{teasers.map((t) => <li key={t}>{t}</li>)}
            <li>Deine persönliche Geburtsgrafik mit allen Planeten{pv.asc ? ", Häusern" : ""} und Aspekten</li></ul>
        </section>

        <section className="section">
          <h2>So beginnt dein Buch</h2>
          <div className="excerpt"><h3>Ein Brief an dich</h3>{text.map((t, i) => <p key={i}>{t}</p>)}</div>
        </section>

        <section className="section price-box" id="angebot">
          {gift ? (
            <>
              <div className="price-row"><span className="n">Dein geschenktes Sternenbuch</span><span className="p">0 €</span></div>
              <p className="note" style={{ textAlign: "left" }}>Jemand, der dich gern hat, hat dir dieses Buch geschenkt.</p>
              {msg && <p className="note" style={{ color: "#ffb3a0" }}>{msg}</p>}
              <button className="cta" style={{ marginTop: 14 }} disabled={busy} onClick={redeem}>{busy ? "Einen Moment …" : "Geschenk einlösen"}</button>
            </>
          ) : (
            <>
              <div className="price-row"><span className="n">Dein Sternenbuch</span><span className="p">{euro(OFFER.book.amount)}</span></div>
              <ul className="feat">
                <li>Ca. 70 Seiten, nur für dich geschrieben</li>
                <li>Exakt berechnet aus Datum, Uhrzeit und Ort deiner Geburt</li>
                <li>Als PDF in ca. 10 Minuten per E-Mail</li>
                <li>Einmalzahlung, kein Abo</li>
              </ul>
              <label className="bump">
                <input type="checkbox" checked={partner} onChange={(e) => setPartner(e.target.checked)} />
                <span><b>Partner-Kapitel: Ihr zwei im Horoskop</b> <span className="bp">+{euro(OFFER.partner.amount)}</span>
                  <p>Wie eure Planeten zusammenspielen: Anziehung, Reibung und was eure Verbindung stark macht.</p></span>
              </label>
              {partner && (
                <div className="card" style={{ marginTop: 10 }}>
                  <label className="lbl">Vorname deines Partners</label>
                  <input type="text" value={p.firstName} maxLength={40} onChange={(e) => setP({ ...p, firstName: e.target.value })} />
                  <label className="lbl" style={{ marginTop: 10 }}>Geburtsdatum</label>
                  <input type="text" inputMode="numeric" placeholder="TT.MM.JJJJ" value={p.date ? p.date.split("-").reverse().join(".") : ""}
                    onChange={(e) => { const m = e.target.value.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/); setP({ ...p, date: m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : "" }); }} />
                  <label className="lbl" style={{ marginTop: 10 }}>Geburtszeit (falls bekannt)</label>
                  <input type="text" placeholder="HH:MM" value={p.time} onChange={(e) => setP({ ...p, time: /^([01]\d|2[0-3]):[0-5]\d$/.test(e.target.value) ? e.target.value : e.target.value.slice(0, 5) })} />
                </div>
              )}
              <label className="bump">
                <input type="checkbox" checked={giftBump} onChange={(e) => setGiftBump(e.target.checked)} />
                <span><b>Ein zweites Sternenbuch verschenken</b> <span className="bp">+{euro(OFFER.gift.amount)}</span>
                  <p>Du bekommst einen persönlichen Geschenk-Link für deine Freundin, Schwester oder Mutter.</p></span>
              </label>
              <div className="total"><span>Gesamt (inkl. MwSt.)</span><b>{euro(total)}</b></div>
              <button className="cta" style={{ marginTop: 16 }} disabled={!partnerOk} onClick={proceed}>Mein Sternenbuch erhalten</button>
              <p className="note">Sichere Zahlung · Karte, PayPal, Klarna, Apple Pay, Google Pay</p>
            </>
          )}
        </section>

        <section className="section promise">
          <h3>Lenas Versprechen</h3>
          <p>Wenn du dich in deinem Buch nicht wiedererkennst, schreib mir innerhalb von 14 Tagen und du bekommst dein Geld zurück. Ohne Wenn und Aber.</p>
        </section>

        <section className="section">
          <h2>Inhalt</h2>
          <ol className="toc">{TOC.filter((t) => pv.asc || !/Aszendent|Häuser/.test(t)).map((t, i) => <li key={t}><span>{i + 1}</span>{t}</li>)}</ol>
        </section>

        <section className="section">
          <h2>Häufige Fragen</h2>
          {FAQ.map(([q, a]) => <details className="faq" key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </section>

        {!gift && <a className="cta" href="#angebot">Jetzt mein Sternenbuch sichern</a>}
      </main>
      <Footer />
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<div className="shell" />}><Offer /></Suspense>;
}
