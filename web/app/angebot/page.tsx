"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { preview } from "@/lib/astro";
import { skyChart } from "@/lib/chart";
import { CONCERN_TEASERS } from "@/lib/content";
import { OFFER, euro } from "@/lib/offer";
import { loadQuiz, saveQuiz, type Place, type QuizState } from "@/lib/store";
import { track } from "@/components/CookieBanner";
import { BookCover } from "@/components/Sky";
import { DateFields, PlaceField, TimeWheel } from "@/components/Fields";
import Footer from "@/components/Footer";

const TOC = ["Ein Brief an dich", "Dein Himmel: deine Geburtsgrafik", "Deine Sonne: dein Wesenskern", "Dein Mond: dein Gefühlsleben",
  "Dein Aszendent: wie die Welt dich sieht", "Deine Venus: wie du liebst", "Dein Mars: deine Kraft", "Dein Merkur: wie du denkst",
  "Deine zwölf Häuser", "Deine Aspekte", "Dein Herzensthema", "Jupiter und Saturn: Glück und Lebenslektionen",
  "Dein Mondknoten: deine Lebensaufgabe", "Dein Jahr 2027, Monat für Monat", "Lenas Worte für deinen Weg"];

const FAQ: [string, string][] = [
  ["Wann bekomme ich mein Buch?", "Etwa 10 Minuten nach der Bezahlung als PDF per E-Mail. Du kannst es auf dem Handy, Tablet oder Computer lesen und ausdrucken."],
  ["Ist das Buch wirklich nur für mich?", "Ja. Dein Horoskop wird auf die Minute genau mit astronomischen Ephemeriden der NASA berechnet: alle Planeten, Häuser und Aspekte. Kein Buch gleicht dem anderen."],
  ["Wie entsteht der Text?", "Dein Horoskop wird zuerst exakt berechnet. Danach wird jedes Kapitel mit Unterstützung einer künstlichen Intelligenz geschrieben, die nach den Regeln der klassischen Astrologie arbeitet. So kann jede Planetenstellung, jedes Haus und jeder Aspekt deines Himmels gedeutet werden, statt nur dein Sternzeichen wie in einem gewöhnlichen Horoskop."],
  ["Was, wenn ich meine Geburtszeit nicht kenne?", "Dann berechne ich dein Buch ohne Aszendent und Häuser. Sonne, Mond, alle Planeten, Aspekte und dein Jahr 2027 bleiben vollständig. Du kannst die Uhrzeit vor dem Kauf noch eintragen."],
  ["Wie kann ich bezahlen?", "Mit Karte, PayPal, Klarna, Apple Pay oder Google Pay über die sichere Zahlungsseite von Stripe. Einmalzahlung, kein Abo."],
  ["Und wenn es mir nicht gefällt?", "Schreib innerhalb von 14 Tagen eine E-Mail, und du bekommst dein Geld zurück."],
];

function Offer() {
  const router = useRouter();
  const gift = useSearchParams().get("gift");
  const [s, setS] = useState<QuizState | null>(null);
  const [partner, setPartner] = useState(false);
  const [giftBump, setGiftBump] = useState(false);
  const [p, setP] = useState<{ firstName: string; date: string | null; time: string | null; place?: Place }>({ firstName: "", date: null, time: null });
  const [knowsTime, setKnowsTime] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [sticky, setSticky] = useState(false);
  const boxRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const q = loadQuiz();
    if (!q.firstName || !q.date || !q.place) { router.replace("/"); return; }
    setS(q);
    if (q.partner) { setPartner(true); setP({ firstName: q.partner.firstName, date: q.partner.date, time: q.partner.time, place: q.partner.place }); setKnowsTime(!!q.partner.time); }
  }, [router]);
  useEffect(() => {
    const el = boxRef.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => setSticky(!e.isIntersecting), { threshold: 0 });
    io.observe(el); return () => io.disconnect();
  }, [s]);

  const data = useMemo(() => {
    if (!s?.date || !s.place) return null;
    const input = { date: s.date, time: s.time ?? null, lat: s.place.lat, lon: s.place.lon };
    return { pv: preview(input), chart: skyChart(input) };
  }, [s]);
  if (!s || !data) return <div className="shell" />;
  const { pv, chart } = data;
  const teasers = CONCERN_TEASERS[s.concern ?? "ich"];
  const total = OFFER.book.amount + (partner ? OFFER.partner.amount : 0) + (giftBump ? OFFER.gift.amount : 0);
  const partnerOk = !partner || (/^[\p{L}\p{M}' .-]{1,40}$/u.test(p.firstName.trim()) && !!p.date);
  const inLove = s.relation === "paar" || s.relation === "kompliziert";

  function proceed() {
    if (!partnerOk) { document.getElementById("partner-form")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const next: QuizState = { ...s!, partner: partner ? { firstName: p.firstName.trim(), date: p.date!, time: knowsTime ? p.time : null, place: p.place ?? s!.place } : undefined };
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

  const partnerAddon = (
    <>
      <label className={`addon ${partner ? "on" : ""}`}>
        <input type="checkbox" checked={partner} onChange={(e) => setPartner(e.target.checked)} />
        <span className="box" aria-hidden />
        <span>
          {inLove && <span className="tag">Passt zu deiner Situation</span>}
          <span className="t">Partner-Kapitel: Ihr zwei <span>+{euro(OFFER.partner.amount)}</span></span>
          <p>Euer gemeinsamer Himmel auf etwa 8 Seiten: was euch anzieht, wo es reibt und was eure Verbindung stark macht.</p>
        </span>
      </label>
      {partner && (
        <div className="partner-form" id="partner-form">
          <div><label className="field-lbl" htmlFor="pfn">Vorname</label>
            <input id="pfn" type="text" value={p.firstName} maxLength={40} placeholder="Sein oder ihr Vorname" onChange={(e) => setP({ ...p, firstName: e.target.value })} /></div>
          <div><span className="field-lbl">Geburtsdatum</span><DateFields value={p.date} onChange={(d) => setP((o) => ({ ...o, date: d }))} idPrefix="p" short /></div>
          <div><label className="field-lbl" htmlFor="pplace">Geburtsort (falls bekannt)</label><PlaceField id="pplace" value={p.place} onPick={(pl) => setP((o) => ({ ...o, place: pl }))} /></div>
          <label className="check" style={{ marginTop: 0 }}><input type="checkbox" checked={knowsTime} onChange={(e) => setKnowsTime(e.target.checked)} /><span>Ich kenne die Geburtszeit</span></label>
          {knowsTime && <TimeWheel value={p.time} onChange={(t) => setP((o) => ({ ...o, time: t }))} />}
        </div>
      )}
    </>
  );

  return (
    <>
      <div className="banner">Dein Buch ist in etwa 10 Minuten in deinem Postfach</div>
      <main className="page">
        <section className="hero">
          <BookCover name={s.firstName} sun={pv.sun} moon={pv.moon} asc={pv.asc} chart={chart} width={220} />
          <h1 style={{ marginTop: 34 }}>Dein Sternenbuch, {s.firstName}</h1>
          <p>Etwa 70 Seiten, geschrieben aus deinem exakten Geburtshimmel: Sonne {pv.sun}, Mond {pv.moon}{pv.asc ? `, Aszendent ${pv.asc}` : ""}.</p>
        </section>

        <section className="block">
          <h2>Darauf findest du Antworten</h2>
          <ul className="ticks">{teasers.map((t) => <li key={t}>{t}</li>)}
            <li>Deine Geburtsgrafik mit allen Planeten{pv.asc ? ", Häusern" : ""} und Aspekten, Kapitel für Kapitel erklärt</li></ul>
          <div className="trust">
            <div><b>~70</b>Seiten nur über dich</div>
            <div><b>10 Min.</b>bis in dein Postfach</div>
            <div><b>14 Tage</b>Geld-zurück-Garantie</div>
          </div>
        </section>

        <section className="block">
          <h2>Ein Blick ins Buch</h2>
          <p className="lead">Beispielseiten aus dem Sternenbuch von Sabine, geboren 1966. Deines wird genauso aus deinem Himmel geschrieben.</p>
          <div className="peek">
            {[1, 2, 3, 4].map((i) => <img key={i} src={`/beispiel/seite-${i}.jpg`} alt={`Beispielseite ${i}`} width={520} height={738} loading="lazy" />)}
          </div>
        </section>

        <section className="block" id="angebot" ref={boxRef}>
          {gift ? (
            <div className="offer">
              <div className="offer-head"><span className="n">Dein geschenktes Sternenbuch</span><span className="p">0 €</span></div>
              <p className="compare">Jemand, der dich gern hat, hat dir dieses Buch geschenkt.</p>
              {msg && <p className="note" style={{ color: "#F2A99A" }}>{msg}</p>}
              <button className="cta" disabled={busy} onClick={redeem}>{busy ? "Einen Moment …" : "Geschenk einlösen"}</button>
            </div>
          ) : (
            <div className="offer">
              <div className="offer-head"><span className="n">Dein Sternenbuch</span><span className="p">{euro(OFFER.book.amount)}</span></div>
              <p className="compare">Einmalzahlung, kein Abo. Eine astrologische Einzelberatung kostet oft ein Vielfaches.</p>
              <ul className="ticks">
                <li>Etwa 70 Seiten, nur für dich geschrieben</li>
                <li>Berechnet aus Datum, Uhrzeit und Ort deiner Geburt</li>
                <li>Dein Herzensthema in einem eigenen Kapitel</li>
                <li>Dein Jahr 2027, Monat für Monat</li>
              </ul>
              {partnerAddon}
              <label className={`addon ${giftBump ? "on" : ""}`}>
                <input type="checkbox" checked={giftBump} onChange={(e) => setGiftBump(e.target.checked)} />
                <span className="box" aria-hidden />
                <span>
                  <span className="t">Ein zweites Buch verschenken <span>+{euro(OFFER.gift.amount)}</span></span>
                  <p>Du bekommst einen Geschenk-Link für deine Freundin, Schwester oder Mutter. Sie gibt ihre Daten selbst ein.</p>
                </span>
              </label>
              <div className="total"><span>Gesamt (inkl. MwSt.)</span><b>{euro(total)}</b></div>
              <button className="cta" onClick={proceed}>Weiter zur sicheren Zahlung</button>
              {partner && !partnerOk && <p className="note c">Bitte ergänze Vorname und Geburtsdatum für das Partner-Kapitel.</p>}
              <div className="pay" aria-label="Zahlungsarten"><span>Karte</span><span>PayPal</span><span>Klarna</span><span>Apple Pay</span><span>Google Pay</span></div>
            </div>
          )}
        </section>

        <section className="block">
          <div className="promise">
            <div className="seal">14<small>Tage</small></div>
            <div><h3>Lenas Versprechen</h3><p>Wenn du dich in deinem Buch nicht wiedererkennst, schreib mir innerhalb von 14 Tagen und du bekommst dein Geld zurück.</p></div>
          </div>
        </section>

        <section className="block">
          <h2>Was in deinem Buch steht</h2>
          <ol className="toc">{TOC.filter((t) => pv.asc || !/Aszendent|Häuser/.test(t)).map((t, i) => <li key={t}><span>{i + 1}</span>{t}</li>)}</ol>
        </section>

        <section className="block">
          <h2>Häufige Fragen</h2>
          {FAQ.map(([q, a]) => <details className="faq" key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </section>
      </main>
      <Footer />
      {!gift && (
        <div className={`sticky ${sticky ? "show" : ""}`}>
          <div className="sticky-in"><span className="pr">{euro(total)}</span>
            <button className="cta" onClick={() => document.getElementById("angebot")?.scrollIntoView({ behavior: "smooth" })}>Mein Sternenbuch sichern</button></div>
        </div>
      )}
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<div className="shell" />}><Offer /></Suspense>;
}
