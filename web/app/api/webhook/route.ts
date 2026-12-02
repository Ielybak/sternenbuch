import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { randomBytes } from "crypto";
import { db, stripe, dispatchBuild, brevoSend, siteUrl } from "@/lib/server";
import { giftLinkEmail, orderConfirmationEmail } from "@/lib/emails";

// Webhook Stripe : la livraison part d'ici, jamais de la page de remerciement.
export async function POST(req: NextRequest) {
  const sig = req.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sig || !secret) return NextResponse.json({ error: "no signature" }, { status: 400 });
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), sig, secret);
  } catch (e) {
    console.error("webhook signature", e);
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const s = event.data.object as Stripe.Checkout.Session;
    if (s.payment_status === "unpaid") return NextResponse.json({ received: true }); // paiement différé : on attend
    const orderId = s.metadata?.order_id || s.client_reference_id;
    if (!orderId) return NextResponse.json({ received: true });
    const sb = db();
    if (sb) {
      // Idempotent : seule la première transition pending → paid lance la fabrication.
      const giftCode = s.metadata?.gift === "1" ? randomBytes(6).toString("base64url").toUpperCase() : null;
      if (s.metadata?.gift_only === "1") {
        // Cadeau acheté seul : rien à fabriquer, on envoie le lien cadeau.
        const { data } = await sb.from("orders")
          .update({ status: "delivered", paid_at: new Date().toISOString(), delivered_at: new Date().toISOString(), amount_paid: s.amount_total, gift_code: giftCode })
          .eq("id", orderId).eq("status", "pending").select("*");
        if (data && data.length && giftCode) {
          const name = data[0].first_name as string;
          await brevoSend(data[0].email as string, name, "Dein Geschenk-Link für ein Sternenbuch ✦", giftLinkEmail(name, `${siteUrl()}/?gift=${giftCode}`, data[0].anrede ?? data[0].utm?.anrede));
        }
        return NextResponse.json({ received: true });
      }
      const { data } = await sb.from("orders")
        .update({ status: "paid", paid_at: new Date().toISOString(), amount_paid: s.amount_total, gift_code: giftCode })
        .eq("id", orderId).eq("status", "pending").select("*");
      if (data && data.length) {
        await dispatchBuild(orderId);
        const o = data[0];
        await brevoSend(o.email, o.first_name, "Deine Bestellbestätigung · Lenas Sternenbuch", orderConfirmationEmail({
          name: o.first_name, anrede: o.anrede ?? o.utm?.anrede, orderId, amount: s.amount_total ?? o.amount,
          partner: !!o.partner, gift: !!o.gift, site: siteUrl(), hasTime: !!o.birth_time,
          date: new Date().toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }),
        })).catch((e) => console.error("confirmation", e));
      }
    } else {
      await dispatchBuild(orderId);
    }
  }
  if (event.type === "checkout.session.async_payment_failed") {
    const s = event.data.object as Stripe.Checkout.Session;
    const orderId = s.metadata?.order_id;
    if (orderId) await db()?.from("orders").update({ status: "payment_failed" }).eq("id", orderId);
  }
  return NextResponse.json({ received: true });
}
