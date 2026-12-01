import "server-only";
import Stripe from "stripe";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// ---------- Stripe ----------
let _stripe: Stripe | null = null;
export function stripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY manquante");
  _stripe ??= new Stripe(process.env.STRIPE_SECRET_KEY);
  return _stripe;
}
// Managed Payments : Stripe est vendeur officiel (TVA, litiges). Désactivable par variable d'environnement.
export const MANAGED_PAYMENTS = process.env.STRIPE_MANAGED_PAYMENTS !== "false";

// ---------- Supabase (clé service : serveur uniquement) ----------
let _sb: SupabaseClient | null = null;
export function db(): SupabaseClient | null {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  _sb ??= createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  return _sb;
}

/**
 * Insère une commande. Si les colonnes anrede/relation n'existent pas encore dans la base
 * (migration pas encore passée), elles sont rangées dans utm et l'insertion est retentée.
 */
export async function insertOrder(sb: SupabaseClient, row: Record<string, any>) {
  let { error } = await sb.from("orders").insert(row);
  if (error && error.code === "PGRST204" && ("anrede" in row || "relation" in row)) {
    const { anrede, relation, ...rest } = row;
    ({ error } = await sb.from("orders").insert({ ...rest, utm: { ...(rest.utm ?? {}), anrede, relation: relation ?? "" } }));
  }
  return { error };
}

// ---------- Brevo ----------
async function brevo(path: string, body: unknown) {
  if (!process.env.BREVO_API_KEY) return null;
  const r = await fetch(`https://api.brevo.com/v3${path}`, {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok && r.status !== 204) console.error("brevo", path, r.status, await r.text());
  return r;
}

const sender = () => ({ email: process.env.BREVO_SENDER_EMAIL || "lena@example.com", name: process.env.BREVO_SENDER_NAME || "Lena · Sternenbuch" });

/** Contact marketing : uniquement après double opt-in (obligatoire en Allemagne). */
export async function brevoDoubleOptIn(email: string, attributes: Record<string, string>) {
  const listId = Number(process.env.BREVO_LIST_ID_LEADS);
  const templateId = Number(process.env.BREVO_DOI_TEMPLATE_ID);
  if (!listId || !templateId) return null;
  return brevo("/contacts/doubleOptinConfirmation", {
    email, attributes, includeListIds: [listId], templateId,
    redirectionUrl: `${process.env.NEXT_PUBLIC_SITE_URL}/bestaetigt`,
  });
}

/** E-mail transactionnel (le service demandé : mini-profil, confirmation de commande). */
export async function brevoSend(to: string, name: string, subject: string, html: string) {
  return brevo("/smtp/email", { sender: sender(), to: [{ email: to, name }], subject, htmlContent: html });
}

// ---------- GitHub : lance la fabrication du livre ----------
export async function dispatchBuild(orderId: string) {
  const token = process.env.GITHUB_DISPATCH_TOKEN;
  const repo = process.env.GITHUB_REPO || "Ielybak/sternenbuch";
  if (!token) { console.warn("GITHUB_DISPATCH_TOKEN manquant : livre non lancé", orderId); return false; }
  const r = await fetch(`https://api.github.com/repos/${repo}/dispatches`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "content-type": "application/json" },
    body: JSON.stringify({ event_type: "build-book", client_payload: { order_id: orderId } }),
  });
  if (!r.ok) console.error("github dispatch", r.status, await r.text());
  return r.ok;
}

export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
