import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import type Stripe from "stripe";
import { db, insertOrder, stripe, siteUrl, MANAGED_PAYMENTS } from "@/lib/server";
import { OFFER, TEST_PRICE } from "@/lib/offer";

const TAX_CODE = "txcd_10302000";

// Offre après achat (page Danke) : un Sternenbuch à offrir, acheté seul.
// L'acheteur reçoit un lien cadeau à usage unique ; la personne offerte fait son propre quiz.
// La commande « cadeau seul » reprend les données de la commande d'origine (colonnes obligatoires) et n'est jamais fabriquée.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parentSession = typeof body?.sessionId === "string" ? body.sessionId : "";
  if (!parentSession.startsWith("cs_")) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = db();
  if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });

  const parent = await stripe().checkout.sessions.retrieve(parentSession).catch(() => null);
  const parentId = parent?.metadata?.order_id;
  if (!parent || parent.payment_status !== "paid" || !parentId) return NextResponse.json({ error: "parent" }, { status: 400 });
  const { data: o } = await sb.from("orders").select("*").eq("id", parentId).single();
  if (!o) return NextResponse.json({ error: "parent" }, { status: 400 });

  // Commande d'origine passée avec le code test : le cadeau est aussi à 0,99 € (test du parcours complet).
  const isTest = o.utm?.test_order === "1";
  const price = isTest ? TEST_PRICE : OFFER.gift.amount;
  const orderId = randomUUID();
  const { error } = await insertOrder(sb, {
    id: orderId, status: "pending", email: o.email, first_name: o.first_name, birth_date: o.birth_date, birth_time: o.birth_time,
    place: o.place, country: o.country, lat: o.lat, lon: o.lon, tz: o.tz, concern: o.concern,
    anrede: o.anrede ?? o.utm?.anrede ?? "n",
    gift: true, amount: price, utm: { ...(o.utm ?? {}), gift_only: "1", parent_order: parentId },
  });
  if (error) { console.error("gift order insert", error); return NextResponse.json({ error: "db" }, { status: 500 }); }

  let session: Stripe.Checkout.Session;
  try {
    session = await stripe().checkout.sessions.create({
      mode: "payment",
      ui_mode: "embedded_page",
      line_items: [{ quantity: 1, price_data: { currency: OFFER.currency, unit_amount: price, tax_behavior: "inclusive",
        product_data: { name: `Lenas Sternenbuch als Geschenk (Geschenk-Link)${isTest ? " (Testbestellung)" : ""}`, tax_code: TAX_CODE } } }],
      customer_email: o.email,
      locale: "de",
      return_url: `${siteUrl()}/danke?session_id={CHECKOUT_SESSION_ID}`,
      client_reference_id: orderId,
      metadata: { order_id: orderId, first_name: o.first_name, gift: "1", gift_only: "1" },
      managed_payments: { enabled: MANAGED_PAYMENTS },
      integration_identifier: "sternenbuch_quiz_qkfrmzvt",
    });
  } catch (e: any) {
    console.error("stripe gift session", e?.code, e?.message);
    return NextResponse.json({ error: "stripe" }, { status: 502 });
  }
  await sb.from("orders").update({ stripe_session_id: session.id }).eq("id", orderId);
  return NextResponse.json({ clientSecret: session.client_secret });
}
