import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { db, stripe } from "./server";
import { currentPromo, PROMOS } from "./offer";
import { sourceOf } from "./attribution";
import { KIE_USD_PER_CREDIT } from "./connectors";

// ---------- Accès ----------
export const ADMIN_COOKIE = "sb_admin";
export function adminToken(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return null;
  return createHmac("sha256", pw).update("sternenbuch-admin-v1").digest("hex");
}
export function checkPassword(input: string): boolean {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw || !input) return false;
  const a = Buffer.from(createHmac("sha256", "cmp").update(input).digest("hex"));
  const b = Buffer.from(createHmac("sha256", "cmp").update(pw).digest("hex"));
  return timingSafeEqual(a, b);
}
export async function isAdmin(): Promise<boolean> {
  const t = adminToken();
  const c = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!t || !c || c.length !== t.length) return false;
  return timingSafeEqual(Buffer.from(c), Buffer.from(t));
}

// ---------- Paramètres business ----------
export const BUSINESS_START = process.env.BUSINESS_START || "2026-12-02"; // point de départ du suivi (remise à zéro demandée par Yanis le 2/12)
export const BUDGET_EUR = Number(process.env.TEST_BUDGET_EUR || 200);
export const USD_EUR = Number(process.env.USD_EUR || 0.86);
const PAID = ["paid", "generating", "delivered", "failed"];
const DAY = 86400000;

const isTest = (o: any) => {
  const u = o.utm ?? {};
  return u.test_order === 1 || u.test_order === "1" || u.test_order === true;
};
const berlinDay = (iso: string | number | Date) =>
  new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }); // AAAA-MM-JJ

/** Lit toutes les lignes d'une requête (Supabase limite à 1000 par appel). */
async function all<T = any>(q: (from: number, to: number) => any, max = 50000): Promise<{ rows: T[]; missing: boolean }> {
  const rows: T[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await q(from, from + 999);
    if (error) return { rows, missing: error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message) };
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return { rows, missing: false };
}

export type Level = "critique" | "attention" | "info";
export interface Alert { level: Level; text: string }

export interface FunnelRow {
  source: string; visits: number; quiz: number; leads: number; offer: number; checkout: number; sales: number; revenue: number;
}

export async function loadDashboard(days: number) {
  const sb = db();
  if (!sb) return { error: "Supabase n'est pas configuré (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)." } as const;
  const now = Date.now();
  const sinceStart = new Date(BUSINESS_START + "T00:00:00+01:00").toISOString();
  // Rien n'est compté avant le point de départ, quelle que soit la période choisie.
  const rawSince = new Date(now - days * DAY).toISOString();
  const since = rawSince > sinceStart ? rawSince : sinceStart;
  // Période précédente de même durée (pour les variations), jamais avant le point de départ.
  const rawPrev = new Date(Date.parse(since) - days * DAY).toISOString();
  const prevSince = rawPrev > sinceStart ? rawPrev : sinceStart;
  const hasPrev = prevSince < since;
  const earliest = prevSince;

  const [ordersQ, eventsAllQ, costsQ, postsQ, snapsQ, accQ, reportsQ, leadsQ, toolsQ, subsQ] = await Promise.all([
    all((a, b) => sb.from("orders").select("id,created_at,status,email,first_name,amount,amount_paid,paid_at,delivered_at,gift,partner,utm,gift_from").gte("created_at", earliest).order("created_at", { ascending: false }).range(a, b)),
    all((a, b) => sb.from("events").select("ts,name,session,path,step,source,device,country").gte("ts", earliest).order("ts").range(a, b)),
    all((a, b) => sb.from("costs").select("*").gte("spent_on", earliest.slice(0, 10)).order("spent_on", { ascending: false }).range(a, b)),
    all((a, b) => sb.from("social_posts").select("*").order("published_at", { ascending: false }).range(a, b), 2000),
    all((a, b) => sb.from("social_snapshots").select("*").gte("captured_at", new Date(now - 90 * DAY).toISOString()).order("captured_at", { ascending: false }).range(a, b)),
    all((a, b) => sb.from("account_snapshots").select("*").order("captured_at", { ascending: false }).range(a, b), 2000),
    all((a, b) => sb.from("reports").select("*").order("created_at", { ascending: false }).range(a, b), 1000),
    all((a, b) => sb.from("leads").select("id,created_at,email,first_name,sun,newsletter,utm").gte("created_at", since).range(a, b)),
    all((a, b) => sb.from("tool_balances").select("*").order("captured_at", { ascending: false }).range(a, b), 300),
    all((a, b) => sb.from("subscriptions").select("*").order("id").range(a, b), 200),
  ]);
  const missingTables = [eventsAllQ, costsQ, postsQ, snapsQ, accQ, reportsQ].some((q) => q.missing);
  const missingV2 = toolsQ.missing || subsQ.missing;
  leadsQ.rows = leadsQ.rows.filter((l) => !l.utm?.test_lead); // contacts marqués « test » dans /admin/contacts
  const eventsQ = { ...eventsAllQ, rows: eventsAllQ.rows.filter((e) => e.ts >= since) };
  const eventsPrev = eventsAllQ.rows.filter((e) => e.ts < since);

  const orders = ordersQ.rows.filter((o) => !isTest(o));
  const paid = orders.filter((o) => PAID.includes(o.status) && o.paid_at);
  const inPeriod = (iso?: string | null) => !!iso && iso >= since;
  const paidPeriod = paid.filter((o) => inPeriod(o.paid_at));
  const paidPrev = paid.filter((o) => o.paid_at >= prevSince && o.paid_at < since && !o.utm?.gift_only);
  const revenue = (list: any[]) => list.reduce((s, o) => s + (o.amount_paid ?? o.amount ?? 0), 0) / 100;
  const books = paidPeriod.filter((o) => !(o.utm?.gift_only));
  const giftOnly = paidPeriod.filter((o) => o.utm?.gift_only);

  // ---------- Stripe : encaissé net (après frais / TVA retenue) ----------
  let stripeNet: number | null = null, stripeGross: number | null = null, stripeNetAll: number | null = null, stripeNetPrev: number | null = null;
  try {
    let net = 0, gross = 0, netAll = 0, netPrev = 0;
    for await (const t of stripe().balanceTransactions.list({ created: { gte: Math.floor(Date.parse(earliest) / 1000) }, limit: 100 })) {
      if (t.type === "payout" || t.type === "payout_cancel" || t.type === "payout_failure") continue;
      const v = t.net / 100;
      if (t.created * 1000 >= Date.parse(sinceStart)) netAll += v;
      if (t.created * 1000 >= Date.parse(since)) { net += v; gross += t.amount / 100; }
      else if (t.created * 1000 >= Date.parse(prevSince)) netPrev += v;
    }
    stripeNet = net; stripeGross = gross; stripeNetAll = netAll; stripeNetPrev = netPrev;
  } catch (e) { console.error("stripe balance", e); }

  // ---------- Dépenses ----------
  const costEur = (c: any) => Number(c.amount_eur ?? 0) + Number(c.amount_usd ?? 0) * USD_EUR;
  const costsAll = costsQ.rows.filter((c) => c.spent_on >= BUSINESS_START);
  const costsPeriod = costsQ.rows.filter((c) => c.spent_on >= berlinDay(since));
  const costsPrev = costsQ.rows.filter((c) => c.spent_on >= berlinDay(prevSince) && c.spent_on < berlinDay(since));
  const sumCosts = (l: any[]) => l.reduce((s, c) => s + costEur(c), 0);
  const byCat = (list: any[]) => {
    const m: Record<string, number> = {};
    for (const c of list) m[c.category] = (m[c.category] ?? 0) + costEur(c);
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  };
  const aiCosts = costsPeriod.filter((c) => c.category === "claude_api" && c.order_id && !String(c.label ?? "").startsWith("relecture"));
  const aiPerBook = aiCosts.length ? aiCosts.reduce((s, c) => s + Number(c.amount_usd ?? 0), 0) / aiCosts.length : null;

  // ---------- Revenus contenu (Creator Rewards / YouTube) ----------
  const rewardOf = (platform: string, before?: string) => {
    const list = accQ.rows.filter((r) => r.platform === platform && r.reward_total_eur != null && (!before || r.captured_at <= before));
    return list.length ? Number(list[0].reward_total_eur) : null; // le plus récent (tri décroissant)
  };
  const rewardsNow = ["tiktok", "youtube"].reduce((s, p) => s + (rewardOf(p) ?? 0), 0);
  const rewardsAtStart = ["tiktok", "youtube"].reduce((s, p) => s + (rewardOf(p, sinceStart) ?? 0), 0);
  const rewardsSinceStart = Math.max(0, rewardsNow - rewardsAtStart);

  const totalCosts = costsAll.reduce((s, c) => s + costEur(c), 0);
  const salesNetAll = stripeNetAll ?? revenue(paid.filter((o) => o.paid_at >= sinceStart));
  const profit = salesNetAll + rewardsSinceStart - totalCosts;

  // ---------- Tunnel (mesure maison) ----------
  const ses = new Map<string, { source: string; first: string; names: Set<string>; offer: boolean; checkout: boolean; day: string }>();
  for (const e of eventsQ.rows) {
    let s = ses.get(e.session);
    if (!s) { s = { source: e.source || "direct", first: e.ts, names: new Set(), offer: false, checkout: false, day: berlinDay(e.ts) }; ses.set(e.session, s); }
    if (s.source === "direct" && e.source && e.source !== "direct") s.source = e.source;
    s.names.add(e.name);
    if (e.name === "page_view" && e.path?.startsWith("/angebot")) s.offer = true;
    if (e.name === "checkout_start" && !e.path?.startsWith("/danke")) s.checkout = true;
  }
  const funnelMap = new Map<string, FunnelRow>();
  const row = (src: string) => {
    let r = funnelMap.get(src);
    if (!r) { r = { source: src, visits: 0, quiz: 0, leads: 0, offer: 0, checkout: 0, sales: 0, revenue: 0 }; funnelMap.set(src, r); }
    return r;
  };
  for (const s of ses.values()) {
    const r = row(s.source);
    if (s.names.has("page_view")) r.visits++;
    if (s.names.has("quiz_step")) r.quiz++;
    if (s.names.has("lead")) r.leads++;
    if (s.offer) r.offer++;
    if (s.checkout) r.checkout++;
  }
  for (const o of books) {
    const r = row(sourceOf(o.utm?.utm_source ?? null, null));
    r.sales++; r.revenue += (o.amount_paid ?? o.amount) / 100;
  }
  // Dernières visites, une ligne par visiteur (session), pour voir le parcours de chacun.
  const visitsList = [...ses.entries()].filter(([, s]) => s.names.has("page_view")).map(([id, s]) => {
    const evs = eventsQ.rows.filter((e) => e.session === id);
    const steps = evs.filter((e) => e.name === "quiz_step" && e.step).map((e) => e.step as string);
    const pages = [...new Set(evs.filter((e) => e.name === "page_view").map((e) => e.path as string))];
    const reached = s.names.has("purchase") ? "achat" : s.checkout ? "paiement lancé" : s.offer ? "offre vue" : s.names.has("lead") ? "e-mail donné" : s.names.has("quiz_step") ? "quiz commencé" : "visite";
    return { id, first: s.first, last: evs[evs.length - 1]?.ts ?? s.first, source: s.source, device: evs[0]?.device ?? null, country: evs.find((e) => e.country)?.country ?? null, pages, lastStep: steps[steps.length - 1] ?? null, reached, events: evs.length };
  }).sort((a, b) => (a.first < b.first ? 1 : -1)).slice(0, 60);
  const funnel = [...funnelMap.values()].sort((a, b) => b.visits - a.visits || b.sales - a.sales);
  const total: FunnelRow = funnel.reduce((t, r) => ({
    source: "Total", visits: t.visits + r.visits, quiz: t.quiz + r.quiz, leads: t.leads + r.leads, offer: t.offer + r.offer,
    checkout: t.checkout + r.checkout, sales: t.sales + r.sales, revenue: t.revenue + r.revenue,
  }), { source: "Total", visits: 0, quiz: 0, leads: 0, offer: 0, checkout: 0, sales: 0, revenue: 0 });

  // Abandon du quiz : dernière étape atteinte par les sessions qui n'ont pas donné leur e-mail.
  const stepDrop: Record<string, number> = {};
  const lastStep = new Map<string, string>();
  for (const e of eventsQ.rows) if (e.name === "quiz_step" && e.step) lastStep.set(e.session, e.step);
  for (const [sid, st] of lastStep) if (!ses.get(sid)?.names.has("lead")) stepDrop[st] = (stepDrop[st] ?? 0) + 1;

  // ---------- Séries quotidiennes ----------
  const dayKeys: string[] = [];
  for (let t = Math.max(now - (days - 1) * DAY, Date.parse(sinceStart)); t <= now; t += DAY) dayKeys.push(berlinDay(t));
  if (dayKeys[dayKeys.length - 1] !== berlinDay(now)) dayKeys.push(berlinDay(now));
  const daily = dayKeys.map((d) => ({ day: d, visits: 0, leads: 0, sales: 0, revenue: 0, costs: 0 }));
  const dIdx = new Map(daily.map((d, i) => [d.day, i]));
  for (const s of ses.values()) if (s.names.has("page_view")) { const i = dIdx.get(s.day); if (i != null) daily[i].visits++; }
  for (const l of leadsQ.rows) { const i = dIdx.get(berlinDay(l.created_at)); if (i != null) daily[i].leads++; }
  for (const o of books) { const i = dIdx.get(berlinDay(o.paid_at)); if (i != null) { daily[i].sales++; daily[i].revenue += (o.amount_paid ?? o.amount) / 100; } }
  for (const c of costsPeriod) { const i = dIdx.get(c.spent_on); if (i != null) daily[i].costs += costEur(c); }

  // ---------- Période précédente (variations des cartes) ----------
  const prevSessions = new Set(eventsPrev.filter((e) => e.name === "page_view").map((e) => e.session));
  const visitsPrev = prevSessions.size;
  const salesPrev = paidPrev.length;
  const profitPeriod = (stripeNet ?? revenue(paidPeriod)) - sumCosts(costsPeriod);
  const profitPrev = (stripeNetPrev ?? revenue(paidPrev)) - sumCosts(costsPrev);
  const prev = hasPrev ? { visits: visitsPrev, sales: salesPrev, conv: visitsPrev ? salesPrev / visitsPrev : null, profit: profitPrev } : null;

  // ---------- Outils connectés ----------
  const lastTool = (t: string) => toolsQ.rows.find((r) => r.tool === t) ?? null;
  const kieNow = lastTool("kie"), elNow = lastTool("elevenlabs"), lastRun = lastTool("_run");
  const runResults: { tool: string; ok: boolean; skipped?: boolean; detail: string }[] = Array.isArray(lastRun?.raw) ? lastRun.raw : [];
  const tools = {
    kie: kieNow ? { credits: Number(kieNow.balance), usd: Number(kieNow.balance) * KIE_USD_PER_CREDIT, at: kieNow.captured_at } : null,
    elevenlabs: elNow ? { used: Number(elNow.used), quota: Number(elNow.quota), tier: elNow.raw?.tier ?? null, resets: elNow.resets_at, at: elNow.captured_at } : null,
    lastRun: lastRun ? { at: lastRun.captured_at, results: runResults } : null,
    claudeSpentUsd: costsAll.filter((c) => c.category === "claude_api").reduce((s, c) => s + Number(c.amount_usd ?? 0), 0),
    kieSpentUsd: costsAll.filter((c) => c.category === "kie").reduce((s, c) => s + Number(c.amount_usd ?? 0), 0),
  };
  const subs = subsQ.rows;

  // ---------- Contenus ----------
  const latest = new Map<string, any>();
  for (const s of snapsQ.rows) { const k = `${s.platform}:${s.post_id}`; if (!latest.has(k)) latest.set(k, s); }
  const evAll = eventsQ.rows;
  const posts = postsQ.rows.map((p) => {
    const s = latest.get(`${p.platform}:${p.post_id}`) ?? {};
    const pub = p.published_at ? Date.parse(p.published_at) : null;
    let visits24: number | null = null, sales24: number | null = null;
    if (pub) {
      const end = pub + DAY;
      const sids = new Set(evAll.filter((e) => e.source === p.platform && Date.parse(e.ts) >= pub && Date.parse(e.ts) < end).map((e) => e.session));
      visits24 = sids.size;
      sales24 = books.filter((o) => sourceOf(o.utm?.utm_source ?? null, null) === p.platform && Date.parse(o.paid_at) >= pub && Date.parse(o.paid_at) < end).length;
    }
    const v = s.views ?? null;
    const eng = v ? ((s.likes ?? 0) + (s.comments ?? 0) + (s.shares ?? 0) + (s.saves ?? 0)) / v * 100 : null;
    return { ...p, snap: s, views: v, eng, visits24, sales24 };
  });
  const adTags = posts.filter((p) => p.kind === "ad" || /^AD\d+/i.test(p.tag ?? ""));

  // ---------- Commandes ----------
  const stuck = orders.filter((o) => ["paid", "generating"].includes(o.status) && o.paid_at && now - Date.parse(o.paid_at) > 20 * 60000);
  const delivered = paidPeriod.filter((o) => o.delivered_at && o.paid_at && !o.utm?.gift_only);
  const avgDeliveryMin = delivered.length ? delivered.reduce((s, o) => s + (Date.parse(o.delivered_at) - Date.parse(o.paid_at)), 0) / delivered.length / 60000 : null;

  // ---------- Alertes ----------
  const alerts: Alert[] = [];
  if (missingTables) alerts.push({ level: "critique", text: "Tables du tableau de bord absentes : coller supabase/dashboard.sql dans Supabase > SQL Editor." });
  for (const o of stuck) alerts.push({ level: "critique", text: `Commande ${o.id.slice(0, 8)} (${o.first_name}) payée il y a ${Math.round((now - Date.parse(o.paid_at)) / 60000)} min, toujours « ${o.status} ».` });
  const failed7 = orders.filter((o) => o.status === "failed" && o.paid_at && now - Date.parse(o.paid_at) < 7 * DAY);
  for (const o of failed7) alerts.push({ level: "critique", text: `Livre en échec : commande ${o.id.slice(0, 8)} (${o.first_name}). Relancer le workflow « Fabriquer un Sternenbuch ».` });
  const payFail = orders.filter((o) => o.status === "payment_failed" && inPeriod(o.created_at)).length;
  if (payFail) alerts.push({ level: "attention", text: `${payFail} paiement(s) échoué(s) sur la période.` });
  const refunded = orders.filter((o) => o.status === "refunded" && inPeriod(o.created_at)).length;
  if (refunded) alerts.push({ level: "attention", text: `${refunded} remboursement(s) sur la période.` });
  if (!eventsQ.missing && evAll.filter((e) => Date.parse(e.ts) > now - DAY).length === 0)
    alerts.push({ level: "attention", text: "Aucune visite mesurée sur les dernières 24 h (mesure cassée ou pas de trafic)." });
  // Conversion des 3 derniers jours vs période
  const recent = daily.slice(-3), older = daily.slice(0, -3);
  const conv = (l: typeof daily) => { const v = l.reduce((s, d) => s + d.visits, 0); return v >= 30 ? l.reduce((s, d) => s + d.sales, 0) / v : null; };
  const cR = conv(recent), cO = conv(older);
  if (cR != null && cO != null && cO > 0 && cR < cO / 2) alerts.push({ level: "attention", text: `Conversion visite → achat en chute : ${(cR * 100).toFixed(2)} % sur 3 jours contre ${(cO * 100).toFixed(2)} % avant.` });
  for (const p of posts) {
    if (p.snap?.retention_2s_pct != null && p.published_at && now - Date.parse(p.published_at) < 4 * DAY && Number(p.snap.retention_2s_pct) < 60)
      alerts.push({ level: "attention", text: `Hook faible : ${p.tag || p.title || p.post_id} (${p.platform}) ne garde que ${Number(p.snap.retention_2s_pct).toFixed(0)} % après 2 s (cible 60 %).` });
  }
  const lastSnap = snapsQ.rows[0]?.captured_at;
  if (!missingTables && (!lastSnap || now - Date.parse(lastSnap) > 3 * DAY)) alerts.push({ level: "info", text: "Stats TikTok / YouTube pas relevées depuis plus de 3 jours." });
  if (totalCosts > BUDGET_EUR * 0.8 && profit < 0) alerts.push({ level: "attention", text: `Dépenses à ${Math.round(totalCosts)} € sur ${BUDGET_EUR} € de budget test, sans rentabilité pour l'instant.` });
  const promo = currentPromo(now);
  if (promo) {
    const left = (Date.parse(promo.until) - now) / DAY;
    if (left < 3) alerts.push({ level: "info", text: `${promo.label} : fin dans ${left < 1 ? Math.round(left * 24) + " h" : Math.ceil(left) + " jours"} (${promo.untilShort}), prix normal ensuite.` });
  }
  if (missingV2) alerts.push({ level: "attention", text: "Connexions automatiques pas encore activées : coller supabase/dashboard-v2.sql dans Supabase > SQL Editor." });
  if (tools.kie && tools.kie.credits < 1000) alerts.push({ level: tools.kie.credits < 400 ? "critique" : "attention", text: `Crédit KIE bas : ${Math.round(tools.kie.credits)} crédits restants (≈ ${tools.kie.usd.toFixed(2).replace(".", ",")} $), soit environ ${Math.max(0, Math.floor(tools.kie.credits / 600))} vidéo(s) podcast.` });
  if (tools.elevenlabs && tools.elevenlabs.quota > 0 && tools.elevenlabs.used / tools.elevenlabs.quota > 0.85) alerts.push({ level: "attention", text: `ElevenLabs : ${Math.round(tools.elevenlabs.used / tools.elevenlabs.quota * 100)} % des caractères du mois utilisés.` });
  for (const r of runResults) {
    if (!r.ok && !r.skipped) alerts.push({ level: "attention", text: `Relevé automatique ${r.tool} en échec : ${r.detail}` });
  }
  if (!missingV2 && lastRun && now - Date.parse(lastRun.captured_at) > 36 * 3600000) alerts.push({ level: "info", text: "Relevé automatique des outils pas lancé depuis plus de 36 h." });
  const subsTodo = subs.filter((x) => x.active && !(Number(x.amount) > 0));
  if (subsTodo.length) alerts.push({ level: "info", text: `${subsTodo.length} abonnement(s) sans montant (${subsTodo.map((x) => x.name).join(", ")}) : à renseigner une fois dans Dépenses.` });
  if (aiPerBook != null && aiPerBook > 3.5) alerts.push({ level: "attention", text: `Coût IA moyen par livre élevé : ${aiPerBook.toFixed(2)} $ (repère 2,40 $).` });

  return {
    error: null, now, days, since, missingTables, missingV2, prev, profitPeriod, tools, subs,
    kpi: {
      revenueGross: revenue(paidPeriod), stripeNet, stripeGross, sales: books.length, giftOnly: giftOnly.length,
      aov: books.length ? revenue(books) / books.length : null,
      partnerRate: books.length ? books.filter((o) => o.partner).length / books.length : null,
      giftRate: books.length ? giftOnly.length / books.length : null,
      leads: leadsQ.rows.length, newsletter: leadsQ.rows.filter((l) => l.newsletter).length,
      visits: total.visits, conv: total.visits ? total.sales / total.visits : null,
      rpv: total.visits ? total.revenue / total.visits : null,
      avgDeliveryMin, aiPerBook,
    },
    money: { stripeOk: stripeNetAll != null, profit, totalCosts, salesNetAll, rewardsSinceStart, rewardsNow, budget: BUDGET_EUR, costsByCat: byCat(costsAll), costsPeriodByCat: byCat(costsPeriod), costsRecent: costsQ.rows.slice(0, 15) },
    funnel, total, stepDrop, daily, visitsList, leadsList: leadsQ.rows.slice().sort((a, b) => (a.created_at < b.created_at ? 1 : -1)), posts: posts.slice(0, 40), adTags,
    accounts: ["tiktok", "youtube"].map((p) => ({ platform: p, latest: accQ.rows.find((r) => r.platform === p) ?? null, week: accQ.rows.find((r) => r.platform === p && now - Date.parse(r.captured_at) >= 6 * DAY) ?? null })),
    orders: ordersQ.rows.slice(0, 25).map((o) => ({ ...o, test: isTest(o) })),
    reports: reportsQ.rows.slice(0, 8),
    alerts: alerts.sort((a, b) => ["critique", "attention", "info"].indexOf(a.level) - ["critique", "attention", "info"].indexOf(b.level)),
    promo, promos: PROMOS,
  } as const;
}

export type Dashboard = Exclude<Awaited<ReturnType<typeof loadDashboard>>, { error: string }>;

// ---------- Écriture (formulaires /admin et relevés de la boucle d'analyse) ----------
const num = (v: unknown) => (v === "" || v == null || Number.isNaN(Number(v)) ? null : Number(v));
const txt = (v: unknown, n = 300) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);

export async function ingest(sb: SupabaseClient, body: any): Promise<{ ok: boolean; error?: string; count?: number }> {
  const type = body?.type;
  if (type === "posts" || type === "social") {
    const items: any[] = Array.isArray(body.items) ? body.items.slice(0, 200) : [];
    const posts = items.filter((i) => i.platform && i.post_id).map((i) => ({
      platform: String(i.platform), post_id: String(i.post_id),
      ...(i.published_at ? { published_at: i.published_at } : {}), ...(i.title ? { title: txt(i.title) } : {}),
      ...(i.kind ? { kind: txt(i.kind, 20) } : {}), ...(i.tag ? { tag: txt(i.tag, 20) } : {}),
      ...(i.angle ? { angle: txt(i.angle) } : {}), ...(i.url ? { url: txt(i.url, 300) } : {}),
    }));
    if (posts.length) { const { error } = await sb.from("social_posts").upsert(posts, { onConflict: "platform,post_id" }); if (error) return { ok: false, error: error.message }; }
    const snaps = items.filter((i) => i.platform && i.post_id && i.views != null).map((i) => ({
      platform: String(i.platform), post_id: String(i.post_id), views: num(i.views), likes: num(i.likes), comments: num(i.comments),
      shares: num(i.shares), saves: num(i.saves), avg_watch_s: num(i.avg_watch_s), full_watch_pct: num(i.full_watch_pct),
      retention_2s_pct: num(i.retention_2s_pct), profile_visits: num(i.profile_visits), new_followers: num(i.new_followers), reward_eur: num(i.reward_eur),
    }));
    if (snaps.length) { const { error } = await sb.from("social_snapshots").insert(snaps); if (error) return { ok: false, error: error.message }; }
    return { ok: true, count: items.length };
  }
  if (type === "account") {
    const items: any[] = Array.isArray(body.items) ? body.items : [body];
    const rows = items.filter((i) => i.platform).map((i) => ({ platform: String(i.platform), followers: num(i.followers), views_7d: num(i.views_7d), profile_views_7d: num(i.profile_views_7d), reward_total_eur: num(i.reward_total_eur) }));
    const { error } = await sb.from("account_snapshots").insert(rows);
    return error ? { ok: false, error: error.message } : { ok: true, count: rows.length };
  }
  if (type === "report") {
    const iterations = Array.isArray(body.iterations) ? body.iterations.slice(0, 20).map((t: any) => ({ text: txt(typeof t === "string" ? t : t?.text, 500), status: "todo" })).filter((t: any) => t.text) : [];
    const { error } = await sb.from("reports").insert({ title: txt(body.title, 200) ?? "Analyse", summary: txt(body.summary, 2000), body_md: txt(body.body_md, 40000), iterations });
    return error ? { ok: false, error: error.message } : { ok: true, count: 1 };
  }
  if (type === "cost") {
    const { error } = await sb.from("costs").insert({ spent_on: txt(body.spent_on, 10) ?? new Date().toISOString().slice(0, 10), category: txt(body.category, 30) ?? "autre", label: txt(body.label, 200), amount_eur: num(body.amount_eur), amount_usd: num(body.amount_usd), source: txt(body.source, 20) ?? "manual" });
    return error ? { ok: false, error: error.message } : { ok: true, count: 1 };
  }
  return { ok: false, error: "type inconnu (posts | social | account | report | cost)" };
}

// ---------- Contacts (personnes qui ont terminé le quiz et donné leur e-mail) ----------
export async function loadContacts(days: number) {
  const sb = db();
  if (!sb) return { error: "Supabase n'est pas configuré." } as const;
  const sinceStart = new Date(BUSINESS_START + "T00:00:00+01:00").toISOString();
  const raw = new Date(Date.now() - days * DAY).toISOString();
  const since = raw > sinceStart ? raw : sinceStart;
  const { rows: leads } = await all((a, b) => sb.from("leads").select("*").gte("created_at", since).order("created_at", { ascending: false }).range(a, b), 5000);
  const emails = [...new Set(leads.map((l) => String(l.email).toLowerCase()))];
  const orders: any[] = [];
  for (let i = 0; i < emails.length; i += 100) {
    const { data } = await sb.from("orders").select("id,email,status,amount_paid,amount,paid_at,utm").in("email", emails.slice(i, i + 100));
    orders.push(...(data ?? []));
  }
  const paidBy = new Map<string, any[]>();
  for (const o of orders) if (o.paid_at && PAID.includes(o.status)) { const k = String(o.email).toLowerCase(); paidBy.set(k, [...(paidBy.get(k) ?? []), o]); }
  return { error: null, since, contacts: leads.map((l) => ({ ...l, test: !!l.utm?.test_lead, orders: paidBy.get(String(l.email).toLowerCase()) ?? [] })) } as const;
}

export async function loadContact(id: string) {
  const sb = db();
  if (!sb) return null;
  const { data: lead } = await sb.from("leads").select("*").eq("id", id).maybeSingle();
  if (!lead) return null;
  const { data: others } = await sb.from("leads").select("id,created_at,concern").eq("email", lead.email).order("created_at", { ascending: false });
  const { data: orders } = await sb.from("orders").select("id,created_at,status,amount,amount_paid,paid_at,delivered_at,partner,gift,utm").eq("email", lead.email).order("created_at", { ascending: false });
  return { lead, others: (others ?? []).filter((o) => o.id !== id), orders: orders ?? [] };
}
