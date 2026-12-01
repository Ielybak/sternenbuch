"use client";
// Bandeau de promotion (Black Friday, Noël…) avec compte à rebours réel jusqu'à la fin de l'offre (disparaît seul ensuite).
import { useEffect, useState } from "react";
import { OFFER, currentPromo, euro } from "@/lib/offer";

const pad = (n: number) => String(n).padStart(2, "0");

export function useCountdown() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const promo = now === null ? null : currentPromo(now);
  if (now === null || !promo) return null;
  const left = Math.max(0, Date.parse(promo.until) - now);
  const d = Math.floor(left / 864e5), h = Math.floor(left / 36e5) % 24, m = Math.floor(left / 6e4) % 60, s = Math.floor(left / 1e3) % 60;
  return { promo, d, h, m, s, text: `${d > 0 ? `${d} T ` : ""}${pad(h)}:${pad(m)}:${pad(s)}` };
}

export default function PromoBar() {
  const c = useCountdown();
  if (!c) return null;
  return (
    <div className="promo-bar" role="status" translate="no">
      <span className="pb-tag">{c.promo.label}</span>
      <span className="pb-txt">{euro(c.promo.book)} · ab {c.promo.nextFrom} {euro(OFFER.book.amount)}</span>
      <span className="pb-time" aria-label="Angebot endet in">noch <b>{c.text}</b></span>
    </div>
  );
}
