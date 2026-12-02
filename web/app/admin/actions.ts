"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ADMIN_COOKIE, adminToken, checkPassword, ingest, isAdmin } from "@/lib/admin";
import { db } from "@/lib/server";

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
  revalidatePath("/admin");
}

export async function deleteCost(form: FormData) {
  if (!(await isAdmin())) return;
  await db()?.from("costs").delete().eq("id", Number(form.get("id"))).eq("source", "manual");
  revalidatePath("/admin");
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
  revalidatePath("/admin");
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
  revalidatePath("/admin");
}
