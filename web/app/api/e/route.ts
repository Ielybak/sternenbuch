import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/server";
import { sourceOf } from "@/lib/attribution";
import { isAdmin } from "@/lib/admin";

// Réception des événements de la mesure maison (voir lib/analytics.ts). Aucune IP n'est stockée.
const NAMES = new Set(["page_view", "quiz_view", "quiz_step", "lead", "checkout_start", "purchase"]);
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|bytespider|headless|lighthouse|preview|curl|python|wget/i;

const str = (v: unknown, n = 80) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);

export async function POST(req: NextRequest) {
  const ua = req.headers.get("user-agent") || "";
  if (!ua || BOT.test(ua)) return new NextResponse(null, { status: 204 });
  // Visites de Yanis exclues : tout navigateur connecté à /admin (cookie), ou IP listée dans EXCLUDE_IPS (séparées par des virgules).
  if (await isAdmin()) return new NextResponse(null, { status: 204 });
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const excluded = (process.env.EXCLUDE_IPS || "").split(",").map((x) => x.trim()).filter(Boolean);
  if (ip && excluded.includes(ip)) return new NextResponse(null, { status: 204 });
  const b = await req.json().catch(() => null);
  const name = str(b?.name, 30);
  const session = str(b?.session, 64);
  if (!name || !NAMES.has(name) || !session) return new NextResponse(null, { status: 204 });
  const path = str(b?.path, 120);
  if (path?.startsWith("/admin")) return new NextResponse(null, { status: 204 });
  await db()?.from("events").insert({
    name, session, path,
    step: str(b?.step, 30),
    source: sourceOf(str(b?.source), str(b?.ref, 120)),
    medium: str(b?.medium), campaign: str(b?.campaign), content: str(b?.content),
    device: /Mobi|Android|iPhone|iPad/i.test(ua) ? "mobile" : "desktop",
    country: str(req.headers.get("x-vercel-ip-country"), 4),
  }).then(({ error }) => { if (error) console.error("events insert", error.message); });
  return new NextResponse(null, { status: 204 });
}
