import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import type Stripe from "stripe";
import { db, insertOrder, stripe, siteUrl, MANAGED_PAYMENTS } from "@/lib/server";
import { cleanAnrede, cleanBirth, cleanConcern, cleanRelation, isEmail, isUuid } from "@/lib/validate";
import { normEmail } from "@/lib/email";
import { OFFER, TEST_PRICE, bookPrice, currentPromo } from "@/lib/offer";
import { localToUtc } from "@/lib/astro";
import tzlookup from "@photostructure/tz-lookup";

const TAX_CODE = "txcd_10302000"; // Digital Books - downloaded - non subscription

// Crée la commande puis la session Stripe Checkout intégrée (Managed Payments).
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const birth = cleanBirth(body);
  if (!birth || !isEmail(body?.email)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const email = normEmail(body.email);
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
  // Code test secret (commande réelle à 0,99 € pour vérifier la chaîne de bout en bout).
  const testCode = process.env.TEST_PROMO_CODE;
  const isTest = !!testCode && typeof body.code === "string" && body.code.trim().toUpperCase() === testCode.toUpperCase();
  const promo = currentPromo();
  const book = isTest ? TEST_PRICE : bookPrice();
  const suffix = isTest ? " (Testbestellung)" : promo ? ` (${promo.label}-Preis)` : "";
  const items: Stripe.Checkout.SessionCreateParams.LineItem[] = [
    { quantity: 1, price_data: { currency: OFFER.currency, unit_amount: book, tax_behavior: "inclusive",
      product_data: { name: `${OFFER.book.name} für ${birth.firstName}${suffix}`, tax_code: TAX_CODE } } },
  ];
  if (partner) items.push({ quantity: 1, price_data: { currency: OFFER.currency, unit_amount: OFFER.partner.amount,
    tax_behavior: "inclusive", product_data: { name: OFFER.partner.name, tax_code: TAX_CODE } } });
  if (withGift) items.push({ quantity: 1, price_data: { currency: OFFER.currency, unit_amount: OFFER.gift.amount,
    tax_behavior: "inclusive", product_data: { name: OFFER.gift.name, tax_code: TAX_CODE } } });
  const amount = book + (partner ? OFFER.partner.amount : 0) + (withGift ? OFFER.gift.amount : 0);

  const sb = db();
  if (sb) {
    const row = {
      id: orderId, status: "pending", email, first_name: birth.firstName,
      birth_date: birth.date, birth_time: birth.time, place: birth.place.name, country: birth.place.country,
      lat: birth.place.lat, lon: birth.place.lon, tz, concern, partner, gift: withGift, amount,
      anrede: cleanAnrede(body.anrede), relation: cleanRelation(body.relation),
      waiver_at: new Date().toISOString(), lead_id: isUuid(body.leadId) ? body.leadId : null,
      utm: isTest ? { ...(body.utm ?? {}), test_order: "1" } : body.utm ?? null,
    };
    let { error } = await insertOrder(sb, row);
    // contact inconnu (ancien identifiant resté dans le navigateur) : on garde la commande sans le lien
    if (error && row.lead_id) ({ error } = await insertOrder(sb, { ...row, lead_id: null }));
    if (error) { console.error("order insert", error); return NextResponse.json({ error: "db" }, { status: 500 }); }
  }

  let session: Stripe.Checkout.Session;
  try { session = await stripe().checkout.sessions.create({
    mode: "payment",
    ui_mode: "embedded_page",
    line_items: items,
    customer_email: email,
    locale: "de",
    return_url: `${siteUrl()}/danke?session_id={CHECKOUT_SESSION_ID}`,
    client_reference_id: orderId,
    metadata: { order_id: orderId, first_name: birth.firstName, concern, partner: partner ? "1" : "0", gift: withGift ? "1" : "0" },
    managed_payments: { enabled: MANAGED_PAYMENTS },
    integration_identifier: "sternenbuch_quiz_qkfrmzvt",
  }); } catch (e: any) {
    console.error("stripe session", e?.code, e?.message);
    return NextResponse.json({ error: e?.code === "email_invalid" || e?.param === "customer_email" ? "email" : "stripe" }, { status: e?.code === "email_invalid" ? 400 : 502 });
  }
  if (sb) await sb.from("orders").update({ stripe_session_id: session.id }).eq("id", orderId);
  return NextResponse.json({ clientSecret: session.client_secret, orderId });
}

