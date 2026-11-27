import { NextRequest, NextResponse } from "next/server";
import { db, stripe } from "@/lib/server";

// Page « Danke » : état du paiement et de la fabrication (lecture seule).
export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get("session_id");
  if (!sessionId || !sessionId.startsWith("cs_")) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const s = await stripe().checkout.sessions.retrieve(sessionId);
  const orderId = s.metadata?.order_id;
  let status: string | null = null, giftCode: string | null = null;
  const sb = db();
  if (sb && orderId) {
    const { data } = await sb.from("orders").select("status, gift_code").eq("id", orderId).single();
    status = data?.status ?? null; giftCode = data?.gift_code ?? null;
  }
  return NextResponse.json({ payment: s.payment_status, session: s.status, email: s.customer_details?.email ?? s.customer_email,
    firstName: s.metadata?.first_name, order: status, giftCode });
}
