import { NextRequest, NextResponse } from "next/server";
import { isAdmin, loadDashboard } from "@/lib/admin";

// Toutes les données du tableau de bord en JSON (lecture par la boucle d'analyse).
export async function GET(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const days = Math.min(120, Math.max(1, Number(req.nextUrl.searchParams.get("p")) || 7));
  return NextResponse.json(await loadDashboard(days), { headers: { "cache-control": "no-store" } });
}
