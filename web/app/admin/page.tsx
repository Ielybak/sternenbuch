import Link from "next/link";
import { BUSINESS_START, loadDashboard, type Dashboard } from "@/lib/admin";
import { Donut, eur, FunnelBlocks, Kpi, Legend, LineChart, n0, PageHead, pct, periodOf, Retention, Vigilance, VideoCell, kfmt } from "./ui";

export const dynamic = "force-dynamic";

export default async function Overview({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const days = periodOf((await searchParams).p);
  const r = await loadDashboard(days);
  if (r.error) return <p className="adm-err">{r.error}</p>;
  const d = r as Dashboard;
  const k = d.kpi, m = d.money, t = d.total;
  const labels = d.daily.map((x) => x.day);
  const startFr = BUSINESS_START.split("-").reverse().slice(0, 2).map(Number).join("/");
  let cum = 0;
  const profitSpark = d.daily.map((x) => (cum += x.revenue - x.costs));
  const convSpark = d.daily.map((x) => (x.visits ? x.sales / x.visits : 0));
  const videos = [...d.posts].filter((p) => p.views != null).sort((a, b) => (b.views ?? 0) - (a.views ?? 0)).slice(0, 6);

  return (
    <>
      <PageHead title="Vue d'ensemble" path="/admin" days={days} alerts={d.alerts}
        sub={`Depuis le ${startFr} : ${eur(m.profit)} de bénéfice net${m.profit < 0 ? ` (il manque environ ${Math.ceil(-m.profit / 11)} ventes pour être à l'équilibre)` : " ✓ rentable"}`} />
      <div className="adm-grid">
        <Kpi label="Bénéfice net" value={eur(d.profitPeriod, 0)} now={d.profitPeriod} prev={d.prev?.profit} spark={profitSpark}
          foot={`${m.stripeOk ? "encaissé Stripe" : "ventes"} − dépenses, sur ${days === 1 ? "24 h" : `${days} jours`}`} />
        <Kpi label="Ventes" value={n0(k.sales)} now={k.sales} prev={d.prev?.sales} spark={d.daily.map((x) => x.sales)} foot={`${eur(k.revenueGross)} de chiffre d'affaires`} />
        <Kpi label="Visiteurs" value={n0(k.visits)} now={k.visits} prev={d.prev?.visits} spark={d.daily.map((x) => x.visits)} foot={`${n0(k.leads)} ont donné leur e-mail`} />
        <Kpi label="Conversion" value={pct(k.conv, 1)} now={k.conv} prev={d.prev?.conv} spark={convSpark} foot="visiteurs qui achètent" />

        <div className="c8 adm-stack">
        <section className="adm-card">
          <div className="adm-card-head">
            <h2>Chiffre d'affaires et dépenses par jour</h2>
            <Legend items={[{ name: "Chiffre d'affaires", color: "#1E2A5A" }, { name: "Dépenses", color: "#C9A24B" }]} />
          </div>
          <LineChart labels={labels} series={[
            { name: "Chiffre d'affaires", color: "#1E2A5A", values: d.daily.map((x) => +x.revenue.toFixed(2)), fmt: (v) => eur(v) },
            { name: "Dépenses", color: "#C9A24B", values: d.daily.map((x) => +x.costs.toFixed(2)), fmt: (v) => eur(v) },
          ]} unit=" €" />
        </section>


        <section className="adm-card">
          <div className="adm-card-head"><h2>Parcours des visiteurs</h2><Link href={`/admin/tunnel?p=${days}`} className="adm-btn adm-ghost small">Détail par source</Link></div>
          <FunnelBlocks steps={[{ label: "Visites", v: t.visits }, { label: "Quiz", v: t.quiz }, { label: "E-mail", v: t.leads }, { label: "Offre", v: t.offer }, { label: "Achat", v: t.sales }]} />
        </section>

        </div>
        <div className="c4 adm-stack">
        <section className="adm-card">
          <h2>Points de vigilance</h2>
          <p className="hint">Ce qui mérite ton attention maintenant.</p>
          <Vigilance alerts={d.alerts} max={4} />
        </section>
        <section className="adm-card">
          <div className="adm-card-head"><h2>Dépenses</h2><Link href={`/admin/depenses?p=${days}`} className="adm-btn adm-ghost small">Détail</Link></div>
          <p className="hint">Sur la période, par outil (relevées automatiquement).</p>
          <Donut items={m.costsPeriodByCat as [string, number][]} />
        </section>
        </div>

        <section className="adm-card c12">
          <div className="adm-card-head"><h2>Vidéos TikTok et YouTube</h2><Link href={`/admin/contenu?p=${days}`} className="adm-btn adm-ghost small">Toutes les vidéos</Link></div>
          {videos.length === 0 ? <p className="adm-empty">Pas encore de statistiques de vidéos. Elles arrivent avec le relevé TikTok (tous les 2 jours) et le relevé YouTube quotidien.</p> : (
            <div className="adm-scroll"><table>
              <thead><tr><th>Vidéo</th><th className="num">Vues</th><th>Restent après 2 s</th><th className="num">Vues complètes</th><th className="num">Visites site 24 h</th><th className="num">Ventes 24 h</th></tr></thead>
              <tbody>{videos.map((p) => (
                <tr key={p.platform + p.post_id}>
                  <td><VideoCell p={p} /></td><td className="num">{kfmt(p.views)}</td><td><Retention v={p.snap?.retention_2s_pct} /></td>
                  <td className="num">{p.snap?.full_watch_pct != null ? `${Number(p.snap.full_watch_pct).toFixed(0)} %` : "–"}</td>
                  <td className="num">{n0(p.visits24)}</td><td className="num">{n0(p.sales24)}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
      </div>
    </>
  );
}
