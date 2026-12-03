"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ADMIN_COOKIE, adminToken, checkPassword, ingest, isAdmin } from "@/lib/admin";
import { db } from "@/lib/server";
import { applySubscriptions, runDaily } from "@/lib/connectors";

export async function login(_: unknown, form: FormData) {
  await new Promise((r) => setTimeout(r, 600)); // freine les essais en série
  if (!checkPassword(String(form.get("password") ?? ""))) return { error: "Mot de passe incorrect." };
  (await cookies()).set(ADMIN_COOKIE, adminToken()!, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 60 });
  redirect("/admin");
}

export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin");
}

export async function addCost(form: FormData) {
  if (!(await isAdmin())) return;
  const sb = db(); if (!sb) return;
  const cur = String(form.get("currency") ?? "eur");
  const amount = String(form.get("amount") ?? "").replace(",", ".");
  await ingest(sb, { type: "cost", spent_on: form.get("spent_on"), category: form.get("category"), label: form.get("label"),
    [cur === "usd" ? "amount_usd" : "amount_eur"]: amount });
  revalidatePath("/admin", "layout");
}

export async function deleteCost(form: FormData) {
  if (!(await isAdmin())) return;
  await db()?.from("costs").delete().eq("id", Number(form.get("id"))).eq("source", "manual");
  revalidatePath("/admin", "layout");
}

export async function addPost(form: FormData) {
  if (!(await isAdmin())) return;
  const sb = db(); if (!sb) return;
  const g = (k: string) => { const v = String(form.get(k) ?? "").trim(); return v || undefined; };
  const pub = g("published_at");
  await ingest(sb, { type: "posts", items: [{
    platform: g("platform"), post_id: g("post_id"), title: g("title"), kind: g("kind"), tag: g("tag"), angle: g("angle"), url: g("url"),
    published_at: pub ? new Date(pub + ":00+01:00").toISOString() : undefined,
    views: g("views"), likes: g("likes"), comments: g("comments"), shares: g("shares"), saves: g("saves"),
    retention_2s_pct: g("retention_2s_pct"), full_watch_pct: g("full_watch_pct"), avg_watch_s: g("avg_watch_s"), profile_visits: g("profile_visits"),
  }] });
  revalidatePath("/admin", "layout");
}

export async function setIteration(form: FormData) {
  if (!(await isAdmin())) return;
  const sb = db(); if (!sb) return;
  const id = Number(form.get("id")), i = Number(form.get("i")), status = String(form.get("status"));
  if (!["todo", "done", "dropped"].includes(status)) return;
  const { data } = await sb.from("reports").select("iterations").eq("id", id).single();
  if (!data) return;
  const it = [...(data.iterations ?? [])];
  if (!it[i]) return;
  it[i] = { ...it[i], status };
  await sb.from("reports").update({ iterations: it }).eq("id", id);
  revalidatePath("/admin", "layout");
}

export async function refreshNow() {
  if (!(await isAdmin())) return;
  const sb = db(); if (!sb) return;
  await runDaily(sb);
  revalidatePath("/admin", "layout");
}

const SUB_CATS = ["elevenlabs", "sunra", "gpt", "gemini", "vercel", "domaine", "kie", "claude_api", "pub", "autre"];
function subFields(form: FormData) {
  const amount = Number(String(form.get("amount") ?? "0").replace(",", "."));
  const day = Math.min(28, Math.max(1, Number(form.get("billing_day")) || 1));
  const cat = String(form.get("category") ?? "autre");
  return {
    name: String(form.get("name") ?? "").trim().slice(0, 80) || "Abonnement",
    category: SUB_CATS.includes(cat) ? cat : "autre",
    amount: Number.isFinite(amount) && amount >= 0 ? amount : 0,
    currency: form.get("currency") === "usd" ? "usd" : "eur",
    period: form.get("period") === "year" ? "year" : "month",
    billing_day: day,
    billing_month: form.get("period") === "year" ? Math.min(12, Math.max(1, Number(form.get("billing_month")) || 1)) : null,
    active: form.get("active") !== "off",
  };
}

export async function saveSubscription(form: FormData) {
  if (!(await isAdmin())) return;
  const sb = db(); if (!sb) return;
  const id = Number(form.get("id"));
  if (id) {
    // Montant corrigé : la dépense déjà comptée pour la période en cours est recalculée.
    const { data: old } = await sb.from("subscriptions").select("name,period").eq("id", id).maybeSingle();
    if (old) {
      const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
      const key = old.period === "year" ? today.slice(0, 4) : today.slice(0, 7);
      await sb.from("costs").delete().eq("source", "subscription").eq("label", `Abonnement ${old.name} ${key}`);
    }
    await sb.from("subscriptions").update(subFields(form)).eq("id", id);
  }
  else await sb.from("subscriptions").insert(subFields(form));
  await applySubscriptions(sb).catch(() => null); // ajoute tout de suite la dépense du mois si la date de facturation est passée
  revalidatePath("/admin", "layout");
}

export async function deleteSubscription(form: FormData) {
  if (!(await isAdmin())) return;
  await db()?.from("subscriptions").delete().eq("id", Number(form.get("id")));
  revalidatePath("/admin", "layout");
}

export async function markLeadTest(form: FormData) {
  if (!(await isAdmin())) return;
  const sb = db(); if (!sb) return;
  const id = String(form.get("id") ?? "");
  const { data } = await sb.from("leads").select("utm").eq("id", id).maybeSingle();
  if (!data) return;
  const utm = { ...(data.utm ?? {}) };
  if (form.get("on") === "1") utm.test_lead = 1; else delete utm.test_lead;
  await sb.from("leads").update({ utm }).eq("id", id);
  revalidatePath("/admin", "layout");
}

/** « C'était moi » : supprime de la mesure d'audience toutes les actions d'une visite de test. */
export async function deleteVisit(form: FormData) {
  if (!(await isAdmin())) return;
  const sb = db(); if (!sb) return;
  const session = String(form.get("session") ?? "");
  if (session.length < 8) return;
  await sb.from("events").delete().eq("session", session);
  revalidatePath("/admin", "layout");
}
