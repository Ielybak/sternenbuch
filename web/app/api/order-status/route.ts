import { NextRequest, NextResponse } from "next/server";
import { db, stripe } from "@/lib/server";

// Page « Danke » : état du paiement et de la fabrication (lecture seule).
// Le session_id Stripe sert de clé : seule la personne qui a payé l'a dans son URL.
export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get("session_id");
  if (!sessionId || !sessionId.startsWith("cs_")) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const s = await stripe().checkout.sessions.retrieve(sessionId).catch(() => null);
  if (!s) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const orderId = s.metadata?.order_id;
  let status: string | null = null, giftCode: string | null = null, downloadUrl: string | null = null;
  const sb = db();
  if (sb && orderId) {
    const { data } = await sb.from("orders").select("status, gift_code, pdf_path").eq("id", orderId).single();
    status = data?.status ?? null; giftCode = data?.gift_code ?? null;
    if (status === "delivered" && data?.pdf_path) {
      const path = String(data.pdf_path).replace(/^books\//, "");
      const { data: signed } = await sb.storage.from("books").createSignedUrl(path, 60 * 60 * 24 * 7, { download: `Sternenbuch-${s.metadata?.first_name ?? "Lena"}.pdf` });
      downloadUrl = signed?.signedUrl ?? null;
    }
  }
  return NextResponse.json({
    payment: s.payment_status, session: s.status, email: s.customer_details?.email ?? s.customer_email,
    firstName: s.metadata?.first_name, order: status, giftCode, downloadUrl,
    amount: s.amount_total, partner: s.metadata?.partner === "1", gift: s.metadata?.gift === "1",
    giftOnly: s.metadata?.gift_only === "1",
  });
}
