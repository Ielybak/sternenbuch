import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import tzlookup from "@photostructure/tz-lookup";
import { db, dispatchBuild, insertOrder } from "@/lib/server";
import { cleanAnrede, cleanBirth, cleanConcern, cleanRelation, isEmail } from "@/lib/validate";

// Utilisation d'un livre offert : le code (une seule fois) remplace le paiement.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const birth = cleanBirth(body);
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!birth || !isEmail(body?.email) || !code) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = db();
  if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data: src } = await sb.from("orders").update({ gift_redeemed_at: new Date().toISOString() })
    .eq("gift_code", code).is("gift_redeemed_at", null).select("id").maybeSingle();
  if (!src) return NextResponse.json({ error: "code_invalid" }, { status: 404 });
  const id = randomUUID();
  const { error } = await insertOrder(sb, {
    id, status: "paid", paid_at: new Date().toISOString(), email: body.email.toLowerCase(), first_name: birth.firstName,
    birth_date: birth.date, birth_time: birth.time, place: birth.place.name, country: birth.place.country,
    lat: birth.place.lat, lon: birth.place.lon, tz: tzlookup(birth.place.lat, birth.place.lon),
    concern: cleanConcern(body.concern), amount: 0, gift_from: src.id,
    anrede: cleanAnrede(body.anrede), relation: cleanRelation(body.relation),
  });
  if (error) return NextResponse.json({ error: "db" }, { status: 500 });
  await dispatchBuild(id);
  return NextResponse.json({ ok: true });
}
