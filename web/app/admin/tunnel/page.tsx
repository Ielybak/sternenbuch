import { loadDashboard, type Dashboard } from "@/lib/admin";
import { deleteVisit } from "../actions";
import { dt, eur, FunnelBlocks, Kpi, Legend, LineChart, n0, PageHead, pct, periodOf, ratio } from "../ui";

export const dynamic = "force-dynamic";

const STEP_FR: Record<string, string> = { sign: "signe", date: "date de naissance", time: "heure", place: "lieu", reveal: "révélation", concern: "sujet", relation: "relation", name: "prénom", calc: "calcul", email: "e-mail" };
const SRC: Record<string, string> = { tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram", facebook: "Facebook", google: "Google", direct: "Direct", Total: "Total" };

export default async function Tunnel({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const days = periodOf((await searchParams).p);
  const r = await loadDashboard(days);
  if (r.error) return <p className="adm-err">{r.error}</p>;
  const d = r as Dashboard, t = d.total;
  const drops = Object.entries(d.stepDrop).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <PageHead title="Trafic et tunnel" path="/admin/tunnel" days={days} sub="Mesure maison sans cookie. Tes propres visites ne sont pas comptées." />
      <div className="adm-grid">
        <Kpi label="Visiteurs" value={n0(t.visits)} now={t.visits} prev={d.prev?.visits} />
        <Kpi label="Ont commencé le quiz" value={pct(ratio(t.quiz, t.visits), 0)} foot={`${n0(t.quiz)} personnes`} />
        <Kpi label="Ont donné leur e-mail" value={pct(ratio(t.leads, t.quiz), 0)} foot="parmi ceux qui ont commencé" />
        <Kpi label="Ont acheté" value={pct(ratio(t.sales, t.offer), 1)} foot="parmi ceux qui ont vu l'offre" />

        <section className="adm-card c12">
          <h2>Parcours des visiteurs</h2>
          <p className="hint">De la première visite à l'achat. Le % indique combien passent à l'étape suivante.</p>
          <FunnelBlocks steps={[{ label: "Visites", v: t.visits }, { label: "Quiz commencé", v: t.quiz }, { label: "E-mail donné", v: t.leads }, { label: "Offre vue", v: t.offer }, { label: "Paiement lancé", v: t.checkout }, { label: "Achat", v: t.sales }]} />
        </section>

        <section className="adm-card c12">
          <h2>D'où viennent les visiteurs</h2>
          <p className="hint">Source = lien utilisé (lien en bio TikTok, YouTube…). Les ventes sont rattachées au lien du quiz.</p>
          <div className="adm-scroll"><table>
            <thead><tr><th>Source</th><th className="num">Visites</th><th className="num">Quiz</th><th className="num">E-mail</th><th className="num">Offre vue</th><th className="num">Paiement lancé</th><th className="num">Ventes</th><th className="num">Conversion</th><th className="num">CA</th></tr></thead>
            <tbody>
              {[...d.funnel, t].map((x) => (
                <tr key={x.source} className={x.source === "Total" ? "tot" : ""}>
                  <td>{SRC[x.source] ?? x.source}</td><td className="num">{x.visits}</td>
                  <td className="num">{x.quiz} <small>{pct(ratio(x.quiz, x.visits), 0)}</small></td>
                  <td className="num">{x.leads} <small>{pct(ratio(x.leads, x.quiz), 0)}</small></td>
                  <td className="num">{x.offer} <small>{pct(ratio(x.offer, x.leads), 0)}</small></td>
                  <td className="num">{x.checkout} <small>{pct(ratio(x.checkout, x.offer), 0)}</small></td>
                  <td className="num">{x.sales}</td><td className="num">{pct(ratio(x.sales, x.visits), 2)}</td><td className="num">{eur(x.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>

        <section className="adm-card c8">
          <div className="adm-card-head"><h2>Visiteurs par jour</h2><Legend items={[{ name: "Visiteurs", color: "#1E2A5A" }, { name: "E-mails", color: "#C9A24B" }]} /></div>
          <LineChart labels={d.daily.map((x) => x.day)} series={[{ name: "Visiteurs", color: "#1E2A5A", values: d.daily.map((x) => x.visits) }, { name: "E-mails", color: "#C9A24B", values: d.daily.map((x) => x.leads) }]} />
        </section>

        <section className="adm-card c4">
          <h2>Où les gens quittent le quiz</h2>
          <p className="hint">Dernière question vue par ceux qui n'ont pas donné leur e-mail.</p>
          {drops.length === 0 ? <p className="adm-empty">Pas encore de données.</p> : <div className="adm-chips">{drops.map(([s, c]) => <span key={s}>{STEP_FR[s] ?? s} : <b>{c}</b></span>)}</div>}
        </section>

        <section className="adm-card c12">
          <h2>Dernières visites</h2>
          <p className="hint">Une ligne par visiteur. Si une ligne est une de tes visites d'avant l'exclusion automatique, ou un robot (souvent « Direct », ordinateur, pays lointain, page d'accueil seule), clique sur « Retirer » pour l'enlever des statistiques (définitif).</p>
          {d.visitsList.length === 0 ? <p className="adm-empty">Pas encore de visite sur la période.</p> : <div className="adm-scroll"><table>
            <thead><tr><th>Arrivée</th><th>Source</th><th>Appareil</th><th>Pays</th><th>Pages vues</th><th>Jusqu'où</th><th></th></tr></thead>
            <tbody>
              {d.visitsList.map((v) => (
                <tr key={v.id}>
                  <td>{dt(v.first)}</td><td>{SRC[v.source] ?? v.source}</td><td>{v.device ?? "?"}</td><td>{v.country ?? "?"}</td>
                  <td><small>{v.pages.join(", ") || "/"}</small></td>
                  <td>{v.reached}{v.lastStep && v.reached === "quiz commencé" ? <small> (arrêt : {STEP_FR[v.lastStep] ?? v.lastStep})</small> : null}</td>
                  <td className="num"><form action={deleteVisit}><input type="hidden" name="session" value={v.id} /><button className="adm-btn adm-ghost small" title="Retirer cette visite des statistiques (toi ou un robot)">Retirer</button></form></td>
                </tr>
              ))}
            </tbody>
          </table></div>}
        </section>
      </div>
    </>
  );
}
