import { loadDashboard, type Dashboard } from "@/lib/admin";
import { dt, eur, kfmt, Kpi, n0, PageHead, periodOf, Retention, VideoCell } from "../ui";

export const dynamic = "force-dynamic";

export default async function Contenu({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const days = periodOf((await searchParams).p);
  const r = await loadDashboard(days);
  if (r.error) return <p className="adm-err">{r.error}</p>;
  const d = r as Dashboard, m = d.money;
  const acc = (p: string) => d.accounts.find((a) => a.platform === p);
  const tt = acc("tiktok"), yt = acc("youtube");
  const gain = (a: typeof tt) => a?.latest?.followers != null && a.week?.followers != null ? a.latest.followers - a.week.followers : null;
  return (
    <>
      <PageHead title="Contenu TikTok et YouTube" path="/admin/contenu" days={days}
        sub="TikTok : relevé tous les 2 jours par la boucle d'analyse. YouTube : relevé automatique chaque matin." />
      <div className="adm-grid">
        <Kpi label="Abonnés TikTok" value={n0(tt?.latest?.followers)} foot={tt?.latest ? `${gain(tt) != null ? `${gain(tt)! >= 0 ? "+" : ""}${gain(tt)} en 7 jours · ` : ""}relevé ${dt(tt.latest.captured_at)}` : "pas encore relevé"} />
        <Kpi label="Abonnés YouTube" value={n0(yt?.latest?.followers)} foot={yt?.latest ? `${gain(yt) != null ? `${gain(yt)! >= 0 ? "+" : ""}${gain(yt)} en 7 jours · ` : ""}relevé ${dt(yt.latest.captured_at)}` : "pas encore connecté"} />
        <Kpi label="Revenus contenu" value={eur(m.rewardsSinceStart)} foot="Creator Rewards + YouTube depuis le début du suivi" />
        <Kpi label="Publications suivies" value={n0(d.posts.length)} foot={`dont ${d.adTags.length} pub(s) produit`} />

        {d.adTags.length > 0 && (
          <section className="adm-card c12">
            <h2>Test des angles publicitaires</h2>
            <p className="hint">Chaque pub produit teste un message. On garde ceux qui retiennent et qui amènent des visites.</p>
            <div className="adm-scroll"><table>
              <thead><tr><th>Pub</th><th>Angle testé</th><th className="num">Vues</th><th>Restent après 2 s</th><th className="num">Vues complètes</th><th className="num">Visites profil</th><th className="num">Visites site 24 h</th><th className="num">Ventes 24 h</th></tr></thead>
              <tbody>{d.adTags.map((p) => (
                <tr key={p.platform + p.post_id}>
                  <td><VideoCell p={p} /></td><td>{p.angle ?? "–"}</td><td className="num">{kfmt(p.views)}</td><td><Retention v={p.snap?.retention_2s_pct} /></td>
                  <td className="num">{p.snap?.full_watch_pct != null ? `${Number(p.snap.full_watch_pct).toFixed(0)} %` : "–"}</td>
                  <td className="num">{n0(p.snap?.profile_visits)}</td><td className="num">{n0(p.visits24)}</td><td className="num">{n0(p.sales24)}</td>
                </tr>
              ))}</tbody>
            </table></div>
          </section>
        )}

        <section className="adm-card c12">
          <h2>Toutes les publications</h2>
          <p className="hint">Repère pour l'accroche : au moins 60 % des gens encore là après 2 secondes (vert), 45 à 60 % moyen (orange), moins de 45 % à refaire (rouge).</p>
          {d.posts.length === 0 ? <p className="adm-empty">Aucune publication relevée pour l'instant.</p> : (
            <div className="adm-scroll"><table>
              <thead><tr><th>Vidéo</th><th className="num">Vues</th><th>Restent après 2 s</th><th className="num">Vues complètes</th><th className="num">Durée moy.</th><th className="num">Engagement</th><th className="num">Nouveaux abonnés</th><th className="num">Visites site 24 h</th></tr></thead>
              <tbody>{d.posts.map((p) => (
                <tr key={p.platform + p.post_id}>
                  <td><VideoCell p={p} /></td><td className="num">{kfmt(p.views)}</td><td><Retention v={p.snap?.retention_2s_pct} /></td>
                  <td className="num">{p.snap?.full_watch_pct != null ? `${Number(p.snap.full_watch_pct).toFixed(0)} %` : "–"}</td>
                  <td className="num">{p.snap?.avg_watch_s != null ? `${Number(p.snap.avg_watch_s).toFixed(0)} s` : "–"}</td>
                  <td className="num">{p.eng != null ? `${p.eng.toFixed(1).replace(".", ",")} %` : "–"}</td>
                  <td className="num">{n0(p.snap?.new_followers)}</td><td className="num">{n0(p.visits24)}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
      </div>
    </>
  );
}
