import { NextRequest, NextResponse } from "next/server";
import { db, brevoDoubleOptIn, brevoSend, siteUrl } from "@/lib/server";
import { cleanBirth, cleanConcern, isEmail } from "@/lib/validate";
import { preview } from "@/lib/astro";
import { miniProfileEmail } from "@/lib/emails";
import { normEmail } from "@/lib/email";

// Enregistre le contact à la fin du quiz et envoie le mini-profil demandé.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const birth = cleanBirth(body);
  if (!birth || !isEmail(body?.email)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  body.email = normEmail(body.email);
  const concern = cleanConcern(body.concern);
  const newsletter = body.newsletter === true;
  const pv = preview({ date: birth.date, time: birth.time, lat: birth.place.lat, lon: birth.place.lon });

  let leadId: string | null = null;
  const sb = db();
  if (sb) {
    const { data, error } = await sb.from("leads").insert({
      email: body.email.toLowerCase(), first_name: birth.firstName, birth_date: birth.date, birth_time: birth.time,
      place: birth.place.name, country: birth.place.country, lat: birth.place.lat, lon: birth.place.lon, tz: pv.tz,
      concern, sun: pv.sun, moon: pv.moon, ascendant: pv.asc, newsletter, utm: body.utm ?? null,
    }).select("id").single();
    if (error) console.error("lead insert", error);
    leadId = data?.id ?? null;
  }

  const offerUrl = `${siteUrl()}/ergebnis`;
  await brevoSend(body.email, birth.firstName, `${birth.firstName}, dein Sternenprofil ist da ✦`,
    miniProfileEmail(birth.firstName, pv.sun, pv.moon, pv.asc, offerUrl, body.anrede));
  if (newsletter) {
    await brevoDoubleOptIn(body.email.toLowerCase(), {
      VORNAME: birth.firstName, SONNE: pv.sun, MOND: pv.moon, ASZENDENT: pv.asc ?? "", HERZENSTHEMA: concern,
    });
  }
  return NextResponse.json({ ok: true, leadId });
}
