"use client";
// Page d'offre v6 (allégée) : livre + récap → offre (prix Black Friday) + option partenaire → total + CTA →
// communauté (preuve sociale, source indiquée une fois) → garantie → sommaire repliable → FAQ → CTA final.
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { preview } from "@/lib/astro";
import { skyChart } from "@/lib/chart";
import { CONCERN_TEASERS } from "@/lib/content";
import { COMMENTS, TIKTOK } from "@/lib/community";
import { OFFER, PROMO, bookPrice, euro, promoActive, promoPercent } from "@/lib/offer";
import PromoBar from "@/components/PromoBar";
import { loadQuiz, saveQuiz, type Place, type QuizState } from "@/lib/store";
import { track } from "@/components/CookieBanner";
import { BookCover } from "@/components/Sky";
import { DateWheel, PlaceField, TimeWheel } from "@/components/Fields";
import Footer from "@/components/Footer";

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const fmtDate = (d: string) => { const [y, m, day] = d.split("-").map(Number); return `${day}. ${MONTHS[m - 1]} ${y}`; };

const TOC = ["Ein Brief an dich", "Dein Himmel: deine Geburtsgrafik", "Deine Sonne: dein Wesenskern", "Dein Mond: dein Gefühlsleben",
  "Dein Aszendent: wie die Welt dich sieht", "Deine Venus: wie du liebst", "Dein Mars: deine Kraft", "Dein Merkur: wie du denkst",
  "Deine zwölf Häuser", "Deine Aspekte", "Dein Herzensthema", "Jupiter und Saturn: Glück und Lebenslektionen",
  "Dein Mondknoten: deine Lebensaufgabe", "Dein Jahr 2027, Monat für Monat", "Lenas Worte für deinen Weg"];

const FAQ: [string, string][] = [
  ["Wann bekomme ich mein Buch?", "Etwa 10 Minuten nach der Bezahlung als PDF per E-Mail. Du kannst es auf dem Handy, Tablet oder Computer lesen und ausdrucken."],
  ["Ist das Buch wirklich nur für mich?", "Ja. Dein Horoskop wird auf die Minute genau mit astronomischen Ephemeriden der NASA berechnet: alle Planeten, Häuser und Aspekte. Kein Buch gleicht dem anderen."],
  ["Ich kenne mich mit Astrologie nicht aus. Ist das Buch etwas für mich?", "Gerade dann. Jeder Begriff wird in einfachen Worten erklärt, du brauchst kein Vorwissen. Du liest dein Buch wie einen persönlichen Brief."],
  ["Wie entsteht der Text?", "Dein Horoskop wird zuerst exakt berechnet. Danach wird jedes Kapitel mit Unterstützung einer künstlichen Intelligenz geschrieben, die nach den Regeln der klassischen Astrologie arbeitet. So kann jede Planetenstellung, jedes Haus und jeder Aspekt deines Himmels gedeutet werden, statt nur dein Sternzeichen wie in einem gewöhnlichen Horoskop."],
  ["Was, wenn ich meine Geburtszeit nicht kenne?", "Dann berechne ich dein Buch ohne Aszendent und Häuser. Sonne, Mond, alle Planeten, Aspekte und dein Jahr 2027 bleiben vollständig. Du kannst die Uhrzeit vor dem Kauf noch eintragen."],
  ["Und wenn es mir nicht gefällt?", "Schreib innerhalb von 14 Tagen eine E-Mail, und du bekommst dein Geld zurück."],
];


function Offer() {
  const router = useRouter();
  const gift = useSearchParams().get("gift");
  const [s, setS] = useState<QuizState | null>(null);
  const [partner, setPartner] = useState(false);
  const [p, setP] = useState<{ firstName: string; date: string | null; time: string | null; place?: Place }>({ firstName: "", date: null, time: null });
  const [pDateTouched, setPDateTouched] = useState(false);
  const [knowsTime, setKnowsTime] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [sticky, setSticky] = useState(false);
  const boxRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const q = loadQuiz();
    if (!q.firstName || !q.date || !q.place) { router.replace("/"); return; }
    setS(q);
    if (q.partner) { setPartner(true); setPDateTouched(true); setP({ firstName: q.partner.firstName, date: q.partner.date, time: q.partner.time, place: q.partner.place }); setKnowsTime(!!q.partner.time); }
  }, [router]);
  useEffect(() => {
    const el = boxRef.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => setSticky(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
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
  const promo = promoActive();
  const book = bookPrice();
  const total = book + (partner ? OFFER.partner.amount : 0);
  const partnerOk = !partner || (/^[\p{L}\p{M}' .-]{1,40}$/u.test(p.firstName.trim()) && !!p.date && pDateTouched);
  const inLove = s.relation === "paar" || s.relation === "kompliziert";
  const birth = `${fmtDate(s.date!)} · ${s.place!.name}`;
  const toBox = () => document.getElementById("angebot")?.scrollIntoView({ behavior: "smooth", block: "start" });

  function proceed() {
    if (!partnerOk) { document.getElementById("partner-form")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const next: QuizState = { ...s!, partner: partner ? { firstName: p.firstName.trim(), date: p.date!, time: knowsTime ? p.time : null, place: p.place ?? s!.place } : undefined };
    saveQuiz(next);
    sessionStorage.setItem("sternenbuch.gift", "0");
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

  const comment = COMMENTS[0];

  return (
    <>
      {gift ? <div className="banner">Dein Buch ist in etwa 10 Minuten in deinem Postfach</div> : <PromoBar />}
      <main className="page offer-page">
        <div className="offer-grid">
          <aside className="offer-aside">
            <div className="hero">
              <p className="eyebrow">Dein Sternenbuch ist bereit</p>
              <h1>Dein Himmel in einem Buch, nur für dich, {s.firstName}</h1>
            </div>
            <div className="cover-wrap"><BookCover name={s.firstName} sun={pv.sun} moon={pv.moon} asc={pv.asc} chart={chart} birth={birth} width={240} /></div>
            <div className="recap">
              <span>{s.firstName} · {fmtDate(s.date!)}{s.time ? ` · ${s.time}` : ""} · {s.place!.name}</span>
              <a href="/?step=date">Ändern</a>
            </div>
            <figure className="tk-quote">
              <blockquote>„{comment.text}“</blockquote>
              <figcaption><b>{comment.name}</b> · eine von {TIKTOK.followers} Menschen, die Lena folgen</figcaption>
            </figure>
          </aside>

          <div className="offer-main">
            <section className="block first" id="angebot" ref={boxRef}>
              {gift ? (
                <div className="offer">
                  <div className="offer-head"><span className="n">Dein geschenktes Sternenbuch</span><span className="p">0 €</span></div>
                  <p className="compare">Jemand, der dich gern hat, hat dir dieses Buch geschenkt.</p>
                  {msg && <p className="note" style={{ color: "#F2A99A" }}>{msg}</p>}
                  <button className="cta" disabled={busy} onClick={redeem}>{busy ? "Einen Moment …" : "Geschenk einlösen"}</button>
                </div>
              ) : (
                <>
                  <div className="offer">
                    {promo && <p className="promo-tag">{PROMO.label} · −{promoPercent()} % bis 30.11.</p>}
                    <div className="offer-head"><span className="n">Lenas Sternenbuch<small>PDF · rund 60 Seiten · 15 Kapitel</small></span>
                      <span className="p">{promo && <s>{euro(OFFER.book.amount)}</s>}{euro(book)}</span></div>
                    <ul className="ticks">
                      {teasers.map((t) => <li key={t}>{t}</li>)}
                      <li>Deine Geburtsgrafik mit allen Planeten{pv.asc ? ", Häusern" : ""} und Aspekten, verständlich erklärt</li>
                    </ul>
                    <p className="compare">Einmalzahlung, kein Abo.{promo ? ` Danach wieder ${euro(OFFER.book.amount)} (niedrigster Preis der letzten 30 Tage).` : ""}</p>
                  </div>

                  <label className={`addon big ${partner ? "on" : ""}`}>
                    <input type="checkbox" checked={partner} onChange={(e) => setPartner(e.target.checked)} />
                    <span className="box" aria-hidden />
                    <span>
                      {inLove && <span className="tag">Passt zu deiner Situation</span>}
                      <span className="t">Partner-Kapitel: Ihr zwei in den Sternen <span>+{euro(OFFER.partner.amount)}</span></span>
                      <p>Etwa 8 Seiten über euren gemeinsamen Himmel: was euch verbindet, wo es reibt und was 2027 für euch bereithält.</p>
                    </span>
                  </label>
                  {partner && (
                    <div className="partner-form" id="partner-form">
                      <div><label className="field-lbl" htmlFor="pfn">Vorname deines Partners</label>
                        <input id="pfn" type="text" value={p.firstName} maxLength={40} placeholder="Sein oder ihr Vorname" onChange={(e) => setP({ ...p, firstName: e.target.value })} /></div>
                      <div onPointerDown={() => setPDateTouched(true)} onKeyDown={() => setPDateTouched(true)} onWheel={() => setPDateTouched(true)}>
                        <span className="field-lbl">Geburtsdatum</span>
                        <DateWheel value={p.date} onChange={(d) => setP((o) => ({ ...o, date: d }))} compact defaultYear={1968} />
                        <p className="time-unset">{pDateTouched && p.date ? `Geboren am ${fmtDate(p.date)}` : "Scrolle zum Geburtstag"}</p>
                      </div>
                      <div><label className="field-lbl" htmlFor="pplace">Geburtsort (falls bekannt)</label><PlaceField id="pplace" value={p.place} onPick={(pl) => setP((o) => ({ ...o, place: pl }))} /></div>
                      <label className="check" style={{ marginTop: 0 }}><input type="checkbox" checked={knowsTime} onChange={(e) => setKnowsTime(e.target.checked)} /><span>Ich kenne die Geburtszeit</span></label>
                      {knowsTime && <TimeWheel value={p.time} onChange={(t) => setP((o) => ({ ...o, time: t }))} />}
                    </div>
                  )}

                  <div className="total"><span>Gesamt (inkl. MwSt.)</span><b>{euro(total)}</b></div>
                  <button className="cta" onClick={proceed}>Mein Sternenbuch bestellen · {euro(total)}</button>
                  {partner && !partnerOk && <p className="note c">Bitte ergänze Vorname und Geburtsdatum für das Partner-Kapitel.</p>}
                  <div className="pay" aria-label="Zahlungsarten"><span>Karte</span><span>PayPal</span><span>Klarna</span><span>Apple Pay</span><span>Google Pay</span></div>
                  <p className="note c">Sichere Zahlung über Stripe · PDF in etwa 10 Minuten · 14 Tage Geld-zurück-Garantie</p>
                </>
              )}
            </section>

            <section className="block">
              <h2>Das sagt Lenas Community</h2>
              <div className="proof-stats">
                <div><b>{TIKTOK.followers}</b><span>folgen Lena</span></div>
                <div><b>{TIKTOK.likes}</b><span>Herzen</span></div>
                <div><b>{TIKTOK.topViews}</b><span>Aufrufe eines Videos</span></div>
              </div>
              <div className="comments">
                {COMMENTS.slice(1, 5).map((c) => (
                  <figure className="cmt" key={c.name}>
                    <span className="cmt-av" aria-hidden>{c.name[0]}</span>
                    <div><blockquote>„{c.text}“</blockquote>
                    <figcaption><b>{c.name}</b>{c.sign ? ` · ${c.sign}` : ""}</figcaption></div>
                  </figure>
                ))}
              </div>
              <p className="src-note">Echte Kommentare unter Lenas Videos auf TikTok.</p>
            </section>

            <section className="block">
              <div className="promise">
                <div className="seal">14<small>Tage</small></div>
                <div><h3>Lenas Versprechen</h3><p>Wenn du dich in deinem Buch nicht wiedererkennst, schreib mir innerhalb von 14 Tagen und du bekommst dein Geld zurück.</p></div>
              </div>
            </section>

            <section className="block">
              <h2>Was in deinem Buch steht</h2>
              {(() => { const list = TOC.filter((t) => pv.asc || !/Aszendent|Häuser/.test(t)); return (<>
                <ol className="toc">{list.slice(0, 6).map((t, i) => <li key={t}><span>{i + 1}</span>{t}</li>)}</ol>
                <details className="toc-more"><summary>Alle {list.length} Kapitel ansehen</summary>
                  <ol className="toc" start={7}>{list.slice(6).map((t, i) => <li key={t}><span>{i + 7}</span>{t}</li>)}</ol></details>
              </>); })()}
            </section>

            <section className="block">
              <h2>Häufige Fragen</h2>
              {FAQ.map(([q, a]) => <details className="faq" key={q}><summary>{q}</summary><p>{a}</p></details>)}
            </section>

            {!gift && (
              <section className="block c">
                <p className="quote">{s.firstName}, dein Himmel hat dir etwas zu sagen.</p>
                <div style={{ marginTop: 24 }}><button className="cta" onClick={toBox}>Mein Sternenbuch bestellen · {euro(total)}</button></div>
              </section>
            )}
          </div>
        </div>
      </main>
      <Footer />
      {!gift && (
        <div className={`sticky ${sticky ? "show" : ""}`}>
          <div className="sticky-in"><span className="pr">{euro(total)}</span>
            <button className="cta" onClick={toBox}>Mein Sternenbuch bestellen</button></div>
        </div>
      )}
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<div className="shell" />}><Offer /></Suspense>;
}
