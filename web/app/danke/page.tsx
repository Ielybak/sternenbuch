"use client";
// Page de remerciement : merci personnel de Lena, suivi en direct de la fabrication, téléchargement,
// récapitulatif, confiance, puis une seule offre complémentaire (un Sternenbuch à offrir).

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { loadStripe } from "@stripe/stripe-js";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { track } from "@/components/CookieBanner";
import Footer from "@/components/Footer";
import { OFFER, euro } from "@/lib/offer";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "");
const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "contact@lenas-sternenbuch.de";

interface Status {
  payment?: string; email?: string; firstName?: string; order?: string | null; giftCode?: string | null;
  downloadUrl?: string | null; amount?: number | null; partner?: boolean; gift?: boolean; giftOnly?: boolean;
}

function Steps({ st, redeemed }: { st: Status | null; redeemed?: boolean }) {
  const paid = st?.payment === "paid" || !!redeemed;
  const done = st?.order === "delivered";
  const failed = st?.order === "failed";
  const items = [
    { t: redeemed ? "Geschenk eingelöst" : "Zahlung bestätigt", d: redeemed ? "Jemand, der dich mag, hat dir dieses Buch geschenkt." : paid ? "Danke, alles ist angekommen." : "Einen Moment, die Bestätigung kommt gleich.", s: paid ? "done" : "now" },
    { t: "Lena schreibt dein Buch", d: failed ? "Es gibt eine Verzögerung. Ich kümmere mich persönlich darum." : "Dein Himmel wird berechnet und Kapitel für Kapitel geschrieben. Das dauert etwa 10 Minuten.", s: done ? "done" : paid ? "now" : "next" },
    { t: "Dein Buch ist da", d: done ? "Als PDF zum Herunterladen und in deinem Postfach." : "Du bekommst es per E-Mail und kannst es hier herunterladen.", s: done ? "done" : "next" },
  ];
  return (
    <ol className="dk-steps" aria-live="polite">
      {items.map((i) => (
        <li key={i.t} className={i.s}><span className="dot" aria-hidden>{i.s === "done" ? "✓" : ""}</span><div><b>{i.t}</b><p>{i.d}</p></div></li>
      ))}
    </ol>
  );
}

function GiftOffer({ sessionId }: { sessionId: string }) {
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  const fetchClientSecret = useCallback(async () => {
    const r = await fetch("/api/gift-checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sessionId }) });
    if (!r.ok) { setErr("Das hat gerade nicht geklappt. Bitte versuche es gleich noch einmal."); setOpen(false); throw new Error("gift"); }
    return (await r.json()).clientSecret as string;
  }, [sessionId]);
  return (
    <section className="card dk-offer">
      <p className="eyebrow">Weihnachten steht vor der Tür</p>
      <h2>Verschenke ein Sternenbuch</h2>
      <p>Für deine Mutter, deine Schwester oder deinen besten Freund: Du bekommst sofort einen persönlichen Geschenk-Link. Die beschenkte Person gibt selbst ihre Geburtsdaten ein und erhält ihr eigenes, persönlich berechnetes Buch.</p>
      <ul className="ticks">
        <li>Sofort per E-Mail, perfekt auch für Last-Minute-Geschenke</li>
        <li>80 bis 100 Seiten, ganz auf ihren Himmel zugeschnitten</li>
        <li>14 Tage widerrufbar, solange der Link nicht eingelöst ist</li>
      </ul>
      {!open ? (
        <>
          <button className="cta" onClick={() => { setErr(""); setOpen(true); track("InitiateCheckout"); }}>Geschenk für {euro(OFFER.gift.amount)} kaufen</button>
          {err && <p className="note" style={{ color: "#ffb3a0" }}>{err}</p>}
        </>
      ) : (
        <div className="checkout-wrap" style={{ marginTop: 16 }}>
          <EmbeddedCheckoutProvider stripe={stripePromise} options={{ fetchClientSecret }}>
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      )}
    </section>
  );
}

function GiftLink({ url, standalone }: { url: string; standalone: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <section className="card dk-gift">
      <h2>{standalone ? "Dein Geschenk ist bereit" : "Dein Geschenk-Link"}</h2>
      <p>Schicke diesen Link an den Menschen, dem du ein Sternenbuch schenken möchtest. Er funktioniert einmal. Wir haben ihn dir auch per E-Mail geschickt.</p>
      <div className="dk-copy">
        <input type="text" readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Geschenk-Link" />
        <button type="button" className="btn-ghost sm" onClick={() => { navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => {}); }}>{copied ? "Kopiert" : "Kopieren"}</button>
      </div>
    </section>
  );
}

function Danke() {
  const q = useSearchParams();
  const sessionId = q.get("session_id");
  const isRedeemed = q.get("gift") === "1";
  const [st, setSt] = useState<Status | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    let stop = false, n = 0;
    const poll = async () => {
      const r = await fetch(`/api/order-status?session_id=${encodeURIComponent(sessionId)}`).catch(() => null);
      if (r?.ok) {
        const j: Status = await r.json(); setSt(j);
        if (n === 0 && j.payment === "paid") track("Purchase");
        if (j.order === "delivered" || j.order === "failed") return;
      }
      if (!stop && ++n < 60) setTimeout(poll, 10000);
    };
    poll();
    return () => { stop = true; };
  }, [sessionId]);

  const name = st?.firstName;
  const giftUrl = st?.giftCode && typeof window !== "undefined" ? `${window.location.origin}/?gift=${st.giftCode}` : null;
  const december = Date.now() < Date.parse("2026-12-25T00:00:00+01:00");

  // Cadeau acheté seul : page dédiée, sans suivi de fabrication.
  if (st?.giftOnly) {
    return (
      <>
        <main className="page dk-page">
          <div className="dk-hero">
            <img src="/art/lena-arch.jpg" alt="Lena" className="dk-lena" width={96} height={96} />
            <h1>Danke{name ? `, ${name}` : ""}!</h1>
            <p className="sub">Was für ein schönes Geschenk. Ich freue mich darauf, auch diesen Himmel zu lesen.</p>
            <p className="dk-sign">Lena</p>
          </div>
          {giftUrl ? <GiftLink url={giftUrl} standalone /> : <p className="note">Dein Geschenk-Link wird gerade erstellt …</p>}
          <p className="note dk-help">Fragen? Schreib mir an <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <main className="page dk-page">
        <div className="dk-hero">
          <img src="/art/lena-arch.jpg" alt="Lena" className="dk-lena" width={96} height={96} />
          <h1>{st?.order === "delivered" ? `Dein Buch ist da${name ? `, ${name}` : ""}!` : `Danke${name ? `, ${name}` : ""}!`}</h1>
          <p className="sub">
            {isRedeemed ? "Dein Geschenk ist eingelöst. Dein Buch kommt in etwa 10 Minuten per E-Mail. " : ""}
            {st?.order === "delivered"
              ? "Ich habe jedes Kapitel für dich geschrieben. Nimm dir Zeit dafür, am besten mit einer Tasse Tee."
              : "Ich setze mich jetzt an dein Sternenbuch. Danke für dein Vertrauen, es bedeutet mir viel."}
          </p>
          <p className="dk-sign">Lena</p>
        </div>

        <section className="card dk-status">
          <Steps st={st} redeemed={isRedeemed} />
          {st?.downloadUrl && <a className="cta" href={st.downloadUrl} style={{ marginTop: 18, textAlign: "center" }}>Mein Sternenbuch herunterladen (PDF)</a>}
          {st?.email && <p className="note">Wir schicken dein Buch auch an <b>{st.email}</b>. Kein Buch nach 15 Minuten? Schau im Spam-Ordner nach oder schreib mir.</p>}
        </section>

        {st?.payment === "paid" && (
          <section className="card dk-recap">
            <h2>Deine Bestellung</h2>
            <dl>
              <dt>Lenas Sternenbuch</dt><dd>für {name}</dd>
              {st.partner && <><dt>Partner-Kapitel</dt><dd>inklusive</dd></>}
              {st.gift && <><dt>Geschenk-Sternenbuch</dt><dd>Link unten</dd></>}
              {typeof st.amount === "number" && <><dt>Bezahlt</dt><dd>{euro(st.amount)}</dd></>}
            </dl>
            <p className="note">Die Zahlungsbestätigung von Stripe kommt separat per E-Mail.</p>
          </section>
        )}

        {giftUrl && <GiftLink url={giftUrl} standalone={false} />}

        <ul className="dk-trust">
          <li><b>Sichere Zahlung</b><span>über Stripe, verschlüsselt</span></li>
          <li><b>Persönlich berechnet</b><span>aus deinem Geburtsmoment</span></li>
          <li><b>Persönlicher Kontakt</b><span><a href={`mailto:${CONTACT}`}>{CONTACT}</a></span></li>
        </ul>

        {sessionId && st?.payment === "paid" && !st.gift && december && <GiftOffer sessionId={sessionId} />}

        <p className="note dk-help">Tipp: Füge {CONTACT} zu deinen Kontakten hinzu, damit mein Brief sicher ankommt.</p>
      </main>
      <Footer />
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<div className="shell" />}><Danke /></Suspense>;
}
