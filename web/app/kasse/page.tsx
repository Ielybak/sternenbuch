"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { loadStripe } from "@stripe/stripe-js";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { loadQuiz, saveQuiz, type QuizState } from "@/lib/store";
import { OFFER, bookPrice, euro, promoActive, PROMO } from "@/lib/offer";
import { emailSuggestion, normEmail, validEmail } from "@/lib/email";
import PromoBar from "@/components/PromoBar";
import Footer from "@/components/Footer";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "");
const fmtDate = (d?: string) => (d ? d.split("-").reverse().join(".") : "");

export default function Kasse() {
  const router = useRouter();
  const [s, setS] = useState<QuizState | null>(null);
  const [gift, setGift] = useState(false);
  const [waiver, setWaiver] = useState(false);
  const [started, setStarted] = useState(false);
  const [err, setErr] = useState("");
  const [editMail, setEditMail] = useState(false);
  const [mail, setMail] = useState("");

  useEffect(() => {
    const q = loadQuiz();
    if (!q.firstName || !q.date || !q.place || !q.email) { router.replace("/"); return; }
    setS(q);
    setMail(q.email);
    if (!validEmail(q.email)) setEditMail(true);
    setGift(sessionStorage.getItem("sternenbuch.gift") === "1");
  }, [router]);

  const fetchClientSecret = useCallback(async () => {
    const r = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ firstName: s!.firstName, date: s!.date, time: s!.time ?? null, place: s!.place, concern: s!.concern,
        email: s!.email, partner: s!.partner ?? null, gift, waiver: true, leadId: s!.leadId, utm: s!.utm }) });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      if (j.error === "email" || j.error === "invalid") { setEditMail(true); setErr("Bitte prüfe deine E-Mail-Adresse. Dorthin schicke ich dein Buch."); }
      else setErr("Die Zahlung konnte nicht gestartet werden. Bitte versuche es noch einmal.");
      setStarted(false); throw new Error("checkout");
    }
    return (await r.json()).clientSecret as string;
  }, [s, gift]);

  if (!s) return <div className="shell" />;
  const promo = promoActive();
  const book = bookPrice();
  const total = book + (s.partner ? OFFER.partner.amount : 0) + (gift ? OFFER.gift.amount : 0);

  return (
    <>
      <PromoBar />
      <main className="page kasse-page">
        <div className="hero">
          <p className="eyebrow">Fast geschafft</p>
          <h1>Bitte prüfe deine Daten</h1>
          <p>Sie stehen in deinem Buch und bestimmen jede Berechnung.</p>
        </div>
        <div className="card recap-card">
          <dl>
            <dt>Vorname</dt><dd>{s.firstName}</dd>
            <dt>Geburtsdatum</dt><dd>{fmtDate(s.date)}</dd>
            <dt>Geburtszeit</dt><dd>{s.time ? `${s.time} Uhr` : "unbekannt"}</dd>
            <dt>Geburtsort</dt><dd>{s.place!.name}, {s.place!.country}</dd>
            <dt>E-Mail</dt><dd>{editMail ? (
              <span className="mail-edit">
                <input type="email" autoComplete="email" inputMode="email" value={mail} onChange={(e) => setMail(e.target.value)} aria-label="E-Mail-Adresse" />
                {emailSuggestion(mail) && <button type="button" className="mail-hint" onClick={() => setMail(emailSuggestion(mail)!)}>Meintest du <b>{emailSuggestion(mail)}</b>?</button>}
                <button type="button" className="btn-ghost sm" disabled={!validEmail(mail)} onClick={() => { const e = normEmail(mail); const n = { ...s, email: e }; saveQuiz(n); setS(n); setEditMail(false); setErr(""); }}>Speichern</button>
              </span>) : <>{s.email} <button type="button" className="inline-edit" onClick={() => setEditMail(true)}>ändern</button></>}</dd>
            {s.partner && (<><dt>Partner</dt><dd>{s.partner.firstName}, {fmtDate(s.partner.date)}</dd></>)}
          </dl>
          <a className="btn-ghost" href="/?step=date">Geburtsdaten ändern</a>
        </div>

        <div className="card" style={{ marginTop: 14 }}>
          <div className="price-row"><span className="n" style={{ fontSize: 18 }}>Dein Sternenbuch{promo && <small className="promo-mini">{PROMO.label}</small>}</span><span>{promo && <s className="was">{euro(OFFER.book.amount)}</s>}{euro(book)}</span></div>
          {s.partner && <div className="price-row"><span>Partner-Kapitel</span><span>{euro(OFFER.partner.amount)}</span></div>}
          {gift && <div className="price-row"><span>Zweites Sternenbuch (Geschenk)</span><span>{euro(OFFER.gift.amount)}</span></div>}
          <div className="total"><span>Gesamt (inkl. MwSt.)</span><b>{euro(total)}</b></div>
        </div>

        {!started ? (
          <>
            <label className="check">
              <input type="checkbox" checked={waiver} onChange={(e) => setWaiver(e.target.checked)} />
              <span>Ich möchte, dass Lena sofort mit der Erstellung meines Sternenbuchs beginnt. Mir ist bekannt, dass mein Widerrufsrecht mit Beginn der Erstellung erlischt (<a href="/widerruf" target="_blank">Widerrufsbelehrung</a>). Es gelten die <a href="/agb" target="_blank">AGB</a>.</span>
            </label>
            {err && <p className="note" style={{ color: "#ffb3a0" }}>{err}</p>}
            <button className="cta" style={{ marginTop: 16 }} disabled={!waiver || editMail} onClick={() => { setErr(""); setStarted(true); }}>Weiter zur Zahlung</button>
            <p className="note">Die Zahlung wird sicher über Stripe abgewickelt. Lenas Versprechen gilt: Erkennst du dich nicht wieder, bekommst du innerhalb von 14 Tagen dein Geld zurück.</p>
          </>
        ) : (
          <div className="checkout-wrap" style={{ marginTop: 16 }}>
            <EmbeddedCheckoutProvider stripe={stripePromise} options={{ fetchClientSecret }}>
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
