// Relevé TikTok Studio pour le tableau de bord /admin.
// À exécuter dans un onglet https://www.tiktok.com/tiktokstudio/... connecté (navigateur intégré de Claude).
// Lit uniquement les données du compte (liste des publications + stats par vidéo + revenus Creator Rewards),
// puis renvoie un objet { posts, account } à envoyer à https://lenas-sternenbuch.de/api/admin/ingest.
// Pubs produit : publiées à 21:00 du 4 au 10/12/2026, numérotées AD01…AD07 dans l'ordre.
async (opts = {}) => {
  const SINCE = opts.since || "2026-12-02";       // point de départ du suivi (revenus cumulés depuis)
  const USD_EUR = opts.usdEur || 0.86;
  const MAX = opts.max || 40;                       // nombre de publications récentes relevées
  const res = performance.getEntriesByType("resource").map((e) => e.name);
  const any = res.find((u) => u.includes("aid=1988")) || location.href;
  const qs = (any.split("?")[1] || "").split("&type_requests=")[0];
  if (!qs.includes("aid=1988")) throw new Error("Ouvrir d'abord une page TikTok Studio (contenu ou analyses).");
  const get = (path) => fetch(`https://www.tiktok.com${path}?${qs}`, { credentials: "include" }).then((r) => r.json());

  // 1. Publications récentes (les vidéos programmées occupent le début de la liste : on pagine)
  let items = [], cursor = 0;
  for (let page = 0; page < 6; page++) {
    const l = await fetch(`https://www.tiktok.com/tiktok/creator/manage/item_list/v1/?${qs}`, {
      method: "POST", credentials: "include", headers: { "content-type": "application/json" },
      body: JSON.stringify({ cursor, size: 20, query: { sort_orders: [{ field_name: "create_time", order: 2 }], conditions: [], is_recent_posts: true } }),
    }).then((r) => r.json());
    items.push(...(l.item_list || []));
    if (!l.has_more || items.length >= MAX + 30) break;
    cursor = l.cursor;
  }
  const now = Date.now() / 1000;
  const when = (i) => Number(i.post_time || i.create_time);
  items = items.filter((i) => when(i) <= now).sort((a, b) => when(b) - when(a)).slice(0, MAX);

  const fmt = (t) => new Date(t * 1000).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const isAd = (i) => {
    const t = Number(i.post_time || i.create_time) * 1000, d = new Date(t);
    const hp = d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
    return hp === "21:00" && t >= Date.parse("2026-12-04T00:00:00+01:00") && Number(i.duration) < 40000;
  };
  const ads = items.filter(isAd).sort((a, b) => Number(a.post_time) - Number(b.post_time));

  // 2. Stats détaillées par vidéo
  const posts = [];
  for (const i of items) {
    const id = i.item_id;
    const tr = ["video_retention_rate_realtime", "video_per_duration_realtime", "video_finish_rate_realtime", "video_new_follower_realtime", "video_rewards_data"]
      .map((t) => ({ insigh_type: t, aweme_id: id }));
    let ins = {};
    try { ins = await fetch(`https://www.tiktok.com/aweme/v2/data/insight/?${qs}&type_requests=${encodeURIComponent(JSON.stringify(tr))}`, { credentials: "include" }).then((r) => r.json()); } catch (e) { /* stats indisponibles */ }
    const ret = ins.video_retention_rate_realtime?.value?.list || [];
    const at2 = ret.find((p) => Number(p.timestamp) === 2000);
    const adIdx = ads.indexOf(i);
    const t = Number(i.post_time || i.create_time);
    posts.push({
      platform: "tiktok", post_id: id, published_at: new Date(t * 1000).toISOString(),
      title: (i.desc || "").slice(0, 140), url: `https://www.tiktok.com/@sternzeichenam/video/${id}`,
      kind: adIdx >= 0 ? "ad" : Number(i.duration) === 0 ? "carousel" : "video", tag: adIdx >= 0 ? `AD${String(adIdx + 1).padStart(2, "0")}` : `V ${fmt(t)}`,
      ...(adIdx >= 0 ? { angle: (i.desc || "").split(/Gratis-Test/)[0].trim().slice(0, 120) } : {}),
      views: Number(i.play_count || 0), likes: Number(i.like_count || 0), comments: Number(i.comment_count || 0),
      shares: Number(i.share_count || 0), saves: Number(i.favorite_count || 0),
      avg_watch_s: ins.video_per_duration_realtime?.value?.value ?? null,
      full_watch_pct: (() => { const f = ins.realtime_finish_rate_history?.total ?? ins.video_finish_rate_realtime?.value?.value; return f ? +(f * 100).toFixed(1) : null; })(),
      retention_2s_pct: at2 ? +(at2.value * 100).toFixed(1) : null,
      new_followers: ins.realtime_new_followers?.value?.value ?? ins.video_new_follower_realtime?.value?.value ?? null,
      reward_eur: ins.video_rewards_data?.total?.amount != null ? +(ins.video_rewards_data.total.amount * USD_EUR).toFixed(2) : null,
    });
    await new Promise((r) => setTimeout(r, 250));
  }

  // 3. Compte : abonnés + revenus Creator Rewards cumulés depuis SINCE
  const acc = await fetch(`https://www.tiktok.com/aweme/v2/data/insight/?${qs}&type_requests=${encodeURIComponent(JSON.stringify([{ insigh_type: "follower_num" }]))}`, { credentials: "include" }).then((r) => r.json()).catch(() => ({}));
  let reward = null;
  try {
    const ra = await get("/tiktok/v1/creator/m10n_center/reward_analytics");
    const from = Date.parse(SINCE + "T00:00:00Z") / 1000;
    reward = (ra.daily_estimated_income || []).filter((d) => d.time >= from)
      .reduce((s, d) => s + Number(d.money?.units || 0) + Number(d.money?.nanos || 0) / 1e9, 0) * USD_EUR;
    reward = +reward.toFixed(2);
  } catch (e) { /* pas d'accès revenus */ }
  return { posts, account: { platform: "tiktok", followers: acc.follower_num?.value ?? null, reward_total_eur: reward } };
}
