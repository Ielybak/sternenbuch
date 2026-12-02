// Regroupement des sources de trafic (mesure maison et commandes).
/** Regroupe les sites d'origine en quelques sources lisibles. */
export function sourceOf(utmSource: string | null, ref: string | null): string {
  const s = (utmSource || "").toLowerCase();
  if (s) return s.includes("tiktok") ? "tiktok" : s.includes("youtube") || s === "yt" ? "youtube" : s;
  const r = (ref || "").toLowerCase();
  if (!r) return "direct";
  if (r.includes("tiktok")) return "tiktok";
  if (r.includes("youtube") || r.includes("youtu.be")) return "youtube";
  if (r.includes("instagram")) return "instagram";
  if (r.includes("facebook") || r === "l.facebook.com") return "facebook";
  if (r.includes("google")) return "google";
  if (r.includes("stripe")) return "direct"; // retour du paiement
  return r.replace(/^www\./, "");
}
