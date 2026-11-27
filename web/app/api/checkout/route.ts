import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import type Stripe from "stripe";
import { db, stripe, siteUrl, MANAGED_PAYMENTS } from "@/lib/server";
import { cleanBirth, cleanConcern, isEmail } from "@/lib/validate";
import { OFFER } from "@/lib/offer";
import { localToUtc } from "@/lib/astro";
import tzlookup from "@photostructure/tz-lookup";

const TAX_CODE = "txcd_10302000"; // Digital Books - downloaded - non subscription

// Crée la commande puis la session Stripe Checkout intégrée (Managed Payments).
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const birth = cleanBirth(body);
  if (!birth || !isEmail(body?.email)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (body.waiver !== true) return NextResponse.json({ error: "waiver_required" }, { status: 400 });

  const concern = cleanConcern(body.concern);
  const withPartner = body.partner != null;
  const partner = withPartner ? cleanBirth(body.partner) : null;
  if (withPartner && !partner) return NextResponse.json({ error: "partner_invalid" }, { status: 400 });
  const withGift = body.gift === true;
  const tz = tzlookup(birth.place.lat, birth.place.lon);
  // Vérifie que la date/heure locale est convertible (lève une erreur sinon).
  localToUtc(birth.date, birth.time ?? "12:00", tz);

  const orderId = randomUUID();
  const items: Stripe.Checkout.SessionCreateParams.LineItem[] = [
    { quantity: 1, price_data: { currency: OFFER.currency, unit_amount: OFFER.book.amount, tax_behavior: "inclusive",
      product_data: { name: `${OFFER.book.name} für ${birth.firstName}`, tax_code: TAX_CODE } } },
  ];
  if (partner) items.push({ quantity: 1, price_data: { currency: OFFER.currency, unit_amount: OFFER.partner.amount,
    tax_behavior: "inclusive", product_data: { name: OFFER.partner.name, tax_code: TAX_CODE } } });
  if (withGift) items.push({ quantity: 1, price_data: { currency: OFFER.currency, unit_amount: OFFER.gift.amount,
    tax_behavior: "inclusive", product_data: { name: OFFER.gift.name, tax_code: TAX_CODE } } });
  const amount = OFFER.book.amount + (partner ? OFFER.partner.amount : 0) + (withGift ? OFFER.gift.amount : 0);

  const sb = db();
  if (sb) {
    const { error } = await sb.from("orders").insert({
      id: orderId, status: "pending", email: body.email.toLowerCase(), first_name: birth.firstName,
      birth_date: birth.date, birth_time: birth.time, place: birth.place.name, country: birth.place.country,
      lat: birth.place.lat, lon: birth.place.lon, tz, concern, partner, gift: withGift, amount,
      waiver_at: new Date().toISOString(), lead_id: typeof body.leadId === "string" ? body.leadId : null,
      utm: body.utm ?? null,
    });
    if (error) { console.error("order insert", error); return NextResponse.json({ error: "db" }, { status: 500 }); }
  }

  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    ui_mode: "embedded_page",
    line_items: items,
    customer_email: body.email,
    locale: "de",
    return_url: `${siteUrl()}/danke?session_id={CHECKOUT_SESSION_ID}`,
    client_reference_id: orderId,
    metadata: { order_id: orderId, first_name: birth.firstName, concern, partner: partner ? "1" : "0", gift: withGift ? "1" : "0" },
    managed_payments: { enabled: MANAGED_PAYMENTS },
    integration_identifier: "sternenbuch_quiz_qkfrmzvt",
  });
  if (sb) await sb.from("orders").update({ stripe_session_id: session.id }).eq("id", orderId);
  return NextResponse.json({ clientSecret: session.client_secret, orderId });
}

