// Mesure d'audience maison pour le tableau de bord /admin.
// Sans cookie et sans rien écrire sur l'appareil : l'identifiant de visite vit seulement en mémoire de l'onglet
// (il change à chaque rechargement). Aucune donnée personnelle (pas d'IP, pas d'e-mail) n'est envoyée.
import { loadQuiz } from "./store";

export type EventName = "page_view" | "quiz_view" | "quiz_step" | "lead" | "checkout_start" | "purchase";

let session = "";
let attribution: Record<string, string> | null = null;

function rid() {
  try { return crypto.randomUUID(); } catch { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
}

/** Source de la visite : UTM de l'URL d'arrivée, sinon UTM gardés par le quiz, sinon le site d'où l'on vient. */
function getAttribution(): Record<string, string> {
  if (attribution) return attribution;
  const a: Record<string, string> = {};
  const p = new URLSearchParams(window.location.search);
  const saved = (() => { try { return loadQuiz().utm ?? {}; } catch { return {}; } })();
  const pick = (k: string) => p.get(k) ?? saved[k];
  for (const [k, out] of [["utm_source", "source"], ["utm_medium", "medium"], ["utm_campaign", "campaign"], ["utm_content", "content"]] as const) {
    const v = pick(k);
    if (v) a[out] = v.slice(0, 80);
  }
  if (!a.source) {
    let ref = "";
    try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch { /* ignore */ }
    if (ref && ref !== window.location.hostname) a.ref = ref;
  }
  attribution = a;
  return a;
}

export function ev(name: EventName, extra?: { step?: string; path?: string }) {
  if (typeof window === "undefined") return;
  if (window.location.pathname.startsWith("/admin")) return;
  if (navigator.webdriver) return; // robots
  session ||= rid();
  const body = JSON.stringify({ name, session, path: extra?.path ?? window.location.pathname, step: extra?.step, ...getAttribution() });
  try {
    const ok = navigator.sendBeacon?.("/api/e", new Blob([body], { type: "application/json" }));
    if (!ok) fetch("/api/e", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
  } catch { /* jamais bloquant */ }
}
