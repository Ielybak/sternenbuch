import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { runDaily } from "@/lib/connectors";
import { db } from "@/lib/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Relevé quotidien des outils (Vercel Cron, voir vercel.json). Aussi appelable depuis /admin quand on est connecté.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const fromCron = secret ? req.headers.get("authorization") === `Bearer ${secret}` : /vercel-cron/i.test(req.headers.get("user-agent") ?? "");
  if (!fromCron && !(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sb = db();
  if (!sb) return NextResponse.json({ error: "Supabase non configuré" }, { status: 500 });
  return NextResponse.json({ ok: true, results: await runDaily(sb) }, { headers: { "cache-control": "no-store" } });
}
