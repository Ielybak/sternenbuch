import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/server";
import { ingest, isAdmin } from "@/lib/admin";

// Relevés envoyés par la boucle d'analyse (navigateur connecté à /admin) : stats contenus, compte, rapports, dépenses.
export async function POST(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sb = db();
  if (!sb) return NextResponse.json({ error: "no db" }, { status: 500 });
  const body = await req.json().catch(() => null);
  const r = await ingest(sb, body);
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}
