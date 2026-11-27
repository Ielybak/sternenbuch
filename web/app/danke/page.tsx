"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { track } from "@/components/CookieBanner";
import Footer from "@/components/Footer";

interface Status { payment?: string; email?: string; firstName?: string; order?: string | null; giftCode?: string | null }

function Danke() {
  const q = useSearchParams();
  const sessionId = q.get("session_id");
  const isGift = q.get("gift") === "1";
  const [st, setSt] = useState<Status | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    let stop = false, n = 0;
    const poll = async () => {
      const r = await fetch(`/api/order-status?session_id=${encodeURIComponent(sessionId)}`).catch(() => null);
      if (r?.ok) {
        const j: Status = await r.json(); setSt(j);
        if (n === 0 && j.payment === "paid") track("Purchase");
        if (j.order === "delivered") return;
      }
      if (!stop && ++n < 40) setTimeout(poll, 15000);
    };
    poll();
    return () => { stop = true; };
  }, [sessionId]);

  const giftUrl = st?.giftCode ? `${window.location.origin}/?gift=${st.giftCode}` : null;
  return (
    <>
      <main className="page" style={{ textAlign: "center" }}>
        <div className="orbit" aria-hidden />
        <h1 className="hero-title">{st?.order === "delivered" ? "Dein Buch ist unterwegs!" : `Danke${st?.firstName ? `, ${st.firstName}` : ""}!`}</h1>
        <p className="sub">
          {isGift ? "Dein Geschenk ist eingelöst. " : ""}Lena schreibt gerade dein Sternenbuch. In etwa 10 Minuten ist es in deinem Postfach
          {st?.email ? <> (<b>{st.email}</b>)</> : null}. Schau bitte auch im Spam-Ordner nach.
        </p>
        {st?.payment && st.payment !== "paid" && <p className="note">Deine Zahlung wird noch bestätigt. Sobald sie eingegangen ist, beginnt Lena zu schreiben.</p>}
        {giftUrl && (
          <div className="card" style={{ textAlign: "left", marginTop: 20 }}>
            <b style={{ color: "var(--gold-2)" }}>Dein Geschenk-Link</b>
            <p style={{ color: "var(--cream)", fontSize: 14 }}>Schicke diesen Link an den Menschen, dem du ein Sternenbuch schenken möchtest. Er funktioniert einmal.</p>
            <input type="text" readOnly value={giftUrl} onFocus={(e) => e.currentTarget.select()} />
          </div>
        )}
        <p className="note" style={{ marginTop: 24 }}>Fragen? Antworte einfach auf die E-Mail mit deinem Buch.</p>
      </main>
      <Footer />
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<div className="shell" />}><Danke /></Suspense>;
}
