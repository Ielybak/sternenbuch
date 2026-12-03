import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Relevé automatique des outils (lancé chaque jour par /api/cron/daily, ou à la demande depuis /admin).
// Chaque connecteur est indépendant : une clé manquante ou une panne n'empêche pas les autres.

export const KIE_USD_PER_CREDIT = Number(process.env.KIE_USD_PER_CREDIT || 0.005); // 1 000 crédits = 5 $ (tarif kie.ai)

export interface ConnectorResult { tool: string; ok: boolean; skipped?: boolean; detail: string }

const parisDay = (d = new Date()) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

async function getJson(url: string, headers: Record<string, string>) {
  const r = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(15000) });
  const text = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status} ${text.slice(0, 160)}`);
  return JSON.parse(text);
}

/** KIE : solde de crédits. La baisse depuis le relevé précédent devient une dépense (crédits × 0,005 $). */
async function kie(sb: SupabaseClient): Promise<ConnectorResult> {
  const key = process.env.KIE_API_KEY;
  if (!key) return { tool: "kie", ok: false, skipped: true, detail: "KIE_API_KEY absente dans Vercel" };
  const j = await getJson("https://api.kie.ai/api/v1/chat/credit", { authorization: `Bearer ${key}` });
  const balance = Number(j?.data);
  if (j?.code !== 200 || !Number.isFinite(balance)) throw new Error(`réponse inattendue ${JSON.stringify(j).slice(0, 120)}`);
  const { data: prev } = await sb.from("tool_balances").select("balance").eq("tool", "kie").order("captured_at", { ascending: false }).limit(1).maybeSingle();
  await sb.from("tool_balances").insert({ tool: "kie", balance, unit: "credits", raw: j });
  const used = prev?.balance != null ? Number(prev.balance) - balance : 0;
  if (used > 0.5) {
    await sb.from("costs").insert({ spent_on: parisDay(), category: "kie", label: `Consommation KIE (${Math.round(used)} crédits)`, amount_usd: +(used * KIE_USD_PER_CREDIT).toFixed(4), source: "auto" });
  }
  return { tool: "kie", ok: true, detail: `${Math.round(balance)} crédits restants${used > 0.5 ? `, ${Math.round(used)} consommés depuis le dernier relevé` : used < -0.5 ? `, recharge de ${Math.round(-used)} crédits détectée` : ""}` };
}

/** ElevenLabs : caractères consommés sur l'abonnement et date de remise à zéro. */
async function elevenlabs(sb: SupabaseClient): Promise<ConnectorResult> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return { tool: "elevenlabs", ok: false, skipped: true, detail: "ELEVENLABS_API_KEY absente dans Vercel" };
  const j = await getJson("https://api.elevenlabs.io/v1/user/subscription", { "xi-api-key": key });
  const used = Number(j.character_count), quota = Number(j.character_limit);
  await sb.from("tool_balances").insert({
    tool: "elevenlabs", used, quota, balance: quota - used, unit: "characters",
    resets_at: j.next_character_count_reset_unix ? new Date(j.next_character_count_reset_unix * 1000).toISOString() : null,
    raw: { tier: j.tier, status: j.status, currency: j.currency, billing_period: j.billing_period, current_overage: j.current_overage },
  });
  const over = Number(j.current_overage?.amount ?? 0);
  return { tool: "elevenlabs", ok: true, detail: `${j.tier} : ${used.toLocaleString("fr-FR")} / ${quota.toLocaleString("fr-FR")} caractères${over > 0 ? `, dépassement ${over}` : ""}` };
}

/** YouTube : statistiques publiques de la chaîne et des 50 dernières vidéos (clé API YouTube Data). */
async function youtube(sb: SupabaseClient): Promise<ConnectorResult> {
  const key = process.env.YOUTUBE_API_KEY, channel = process.env.YOUTUBE_CHANNEL_ID;
  if (!key || !channel) return { tool: "youtube", ok: false, skipped: true, detail: "YOUTUBE_API_KEY ou YOUTUBE_CHANNEL_ID absente dans Vercel" };
  const base = "https://www.googleapis.com/youtube/v3";
  const sel = channel.startsWith("@") ? `forHandle=${encodeURIComponent(channel)}` : `id=${encodeURIComponent(channel)}`;
  const ch = await getJson(`${base}/channels?part=statistics,contentDetails&${sel}&key=${key}`, {});
  const c = ch.items?.[0];
  if (!c) throw new Error("chaîne introuvable");
  const uploads = c.contentDetails?.relatedPlaylists?.uploads;
  const pl = await getJson(`${base}/playlistItems?part=contentDetails&maxResults=50&playlistId=${uploads}&key=${key}`, {});
  const ids: string[] = (pl.items ?? []).map((i: any) => i.contentDetails?.videoId).filter(Boolean);
  let vids: any[] = [];
  if (ids.length) vids = (await getJson(`${base}/videos?part=snippet,statistics,contentDetails&id=${ids.join(",")}&key=${key}`, {})).items ?? [];
  if (vids.length) {
    await sb.from("social_posts").upsert(vids.map((v) => ({
      platform: "youtube", post_id: v.id, published_at: v.snippet?.publishedAt, title: String(v.snippet?.title ?? "").slice(0, 300),
      kind: "video", url: `https://youtube.com/shorts/${v.id}`,
    })), { onConflict: "platform,post_id" });
    await sb.from("social_snapshots").insert(vids.map((v) => ({
      platform: "youtube", post_id: v.id, views: Number(v.statistics?.viewCount ?? 0), likes: Number(v.statistics?.likeCount ?? 0), comments: Number(v.statistics?.commentCount ?? 0),
    })));
  }
  await sb.from("account_snapshots").insert({ platform: "youtube", followers: Number(c.statistics?.subscriberCount ?? 0) });
  return { tool: "youtube", ok: true, detail: `${c.statistics?.subscriberCount ?? "?"} abonnés, ${vids.length} vidéos relevées` };
}

/** Abonnements fixes : ajoute la dépense de la période une seule fois, au jour de facturation. */
export async function applySubscriptions(sb: SupabaseClient): Promise<ConnectorResult> {
  const { data, error } = await sb.from("subscriptions").select("*").eq("active", true);
  if (error) throw new Error(error.message);
  const today = parisDay();
  const [y, m, d] = today.split("-").map(Number);
  let added = 0;
  for (const s of data ?? []) {
    if (!(Number(s.amount) > 0)) continue;
    const yearly = s.period === "year";
    const bday = Math.min(28, s.billing_day || 1);
    const bmonth = yearly ? (s.billing_month || m) : m;
    if (m < bmonth || (m === bmonth && d < bday)) continue; // pas encore la date de facturation
    const label = `Abonnement ${s.name} ${yearly ? y : `${y}-${String(m).padStart(2, "0")}`}`;
    const { data: exists } = await sb.from("costs").select("id").eq("source", "subscription").eq("label", label).limit(1);
    if (exists?.length) continue;
    let day = `${y}-${String(bmonth).padStart(2, "0")}-${String(bday).padStart(2, "0")}`;
    const start = process.env.BUSINESS_START || "2026-12-02";
    if (day < start) day = start; // le mois en cours compte, même facturé juste avant le début du suivi
    await sb.from("costs").insert({ spent_on: day, category: s.category, label, source: "subscription", [s.currency === "usd" ? "amount_usd" : "amount_eur"]: Number(s.amount) });
    added++;
  }
  return { tool: "abonnements", ok: true, detail: added ? `${added} dépense(s) d'abonnement ajoutée(s)` : "rien à ajouter aujourd'hui" };
}

export async function runDaily(sb: SupabaseClient): Promise<ConnectorResult[]> {
  const jobs: [string, (sb: SupabaseClient) => Promise<ConnectorResult>][] = [["kie", kie], ["elevenlabs", elevenlabs], ["youtube", youtube], ["abonnements", applySubscriptions]];
  const out = await Promise.all(jobs.map(async ([tool, fn]) => {
    try { return await fn(sb); } catch (e: any) { return { tool, ok: false, detail: String(e?.message ?? e).slice(0, 200) }; }
  }));
  await sb.from("tool_balances").insert({ tool: "_run", raw: out }).then(() => {}, () => {});
  return out;
}
