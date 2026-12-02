"use client";
// Bandeau cookies : les pixels TikTok et Meta ne se chargent qu'après un « Akzeptieren ».
import { ev } from "@/lib/analytics";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const KEY = "sternenbuch.consent.v1";
declare global { interface Window { ttq?: any; fbq?: any; _sbConsent?: boolean } }

function loadPixels() {
  if (window._sbConsent) return;
  window._sbConsent = true;
  const tt = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID;
  const fb = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  if (tt) {
    const w = window as any; const t = "ttq";
    w.TiktokAnalyticsObject = t; const q: any = (w[t] = w[t] || []);
    q.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie"];
    q.setAndDefer = (o: any, m: string) => { o[m] = (...a: any[]) => o.push([m, ...a]); };
    q.methods.forEach((m: string) => q.setAndDefer(q, m));
    q.load = (id: string) => { const s = document.createElement("script"); s.async = true; s.src = `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${id}&lib=${t}`; document.head.appendChild(s); };
    q.load(tt); q.page();
  }
  if (fb) {
    const w = window as any;
    if (!w.fbq) {
      const n: any = (w.fbq = (...a: any[]) => (n.callMethod ? n.callMethod(...a) : n.queue.push(a)));
      n.push = n; n.loaded = true; n.version = "2.0"; n.queue = []; w._fbq = n;
      const s = document.createElement("script"); s.async = true; s.src = "https://connect.facebook.net/en_US/fbevents.js"; document.head.appendChild(s);
    }
    w.fbq("init", fb); w.fbq("track", "PageView");
  }
}

/** Événement de conversion (sans effet tant que la cliente n'a pas accepté). */
export function track(event: "ViewContent" | "Lead" | "InitiateCheckout" | "Purchase", value?: number) {
  if (typeof window === "undefined") return;
  // Mesure maison sans cookie (tableau de bord), indépendante du consentement.
  const own = { ViewContent: "quiz_view", Lead: "lead", InitiateCheckout: "checkout_start", Purchase: "purchase" } as const;
  ev(own[event]);
  if (!window._sbConsent) return;
  const data = value ? { value, currency: "EUR" } : undefined;
  const ttMap: Record<string, string> = { ViewContent: "ViewContent", Lead: "SubmitForm", InitiateCheckout: "InitiateCheckout", Purchase: "CompletePayment" };
  window.ttq?.track?.(ttMap[event], data);
  window.fbq?.("track", event, data);
}

export default function CookieBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let v: string | null = null;
    try { v = localStorage.getItem(KEY); } catch { /* */ }
    if (v === "yes") loadPixels(); else if (v !== "no") setShow(true);
  }, []);
  const path = usePathname();
  if (!show || path?.startsWith("/admin")) return null;
  const choose = (yes: boolean) => {
    try { localStorage.setItem(KEY, yes ? "yes" : "no"); } catch { /* */ }
    if (yes) loadPixels();
    setShow(false);
  };
  return (
    <div className="cookie" role="dialog" aria-label="Cookie-Einstellungen">
      Wir verwenden Cookies von TikTok und Meta, um zu messen, welche Videos und Anzeigen dich zu uns geführt haben. Das ist freiwillig.
      Mehr dazu in der <a href="/datenschutz">Datenschutzerklärung</a>.
      <div className="row">
        <button className="no" onClick={() => choose(false)}>Nur notwendige</button>
        <button className="yes" onClick={() => choose(true)}>Akzeptieren</button>
      </div>
    </div>
  );
}
