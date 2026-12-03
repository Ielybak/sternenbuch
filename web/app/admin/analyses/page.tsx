import { loadDashboard, type Dashboard } from "@/lib/admin";
import { dt, PageHead, periodOf, Vigilance } from "../ui";
import { setIteration } from "../actions";

export const dynamic = "force-dynamic";

export default async function Analyses({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const days = periodOf((await searchParams).p);
  const r = await loadDashboard(days);
  if (r.error) return <p className="adm-err">{r.error}</p>;
  const d = r as Dashboard;
  return (
    <>
      <PageHead title="Analyses et améliorations" path="/admin/analyses" days={days} sub="Tous les 2 jours, Claude relève les chiffres, les analyse et propose les prochaines actions." />
      <div className="adm-grid">
        <section className="adm-card c8">
          <h2>Rapports</h2>
          <p className="hint">Coche ce qui est fait ou abandonné : la prochaine analyse en tient compte.</p>
          {d.reports.length === 0 ? <p className="adm-empty">La première analyse arrivera avec la prochaine boucle.</p> : d.reports.map((x: any) => (
            <article key={x.id} className="adm-report">
              <header><h3 style={{ margin: 0, fontSize: 16 }}>{x.title}</h3><small>{dt(x.created_at)}</small></header>
              {x.summary && <p className="summary">{x.summary}</p>}
              {(x.iterations ?? []).length > 0 && (
                <ul className="adm-iter">{x.iterations.map((it: any, i: number) => (
                  <li key={i} className={`st-${it.status}`}>
                    <span>{it.status === "done" ? "✅" : it.status === "dropped" ? "✖️" : "⏳"} {it.text}</span>
                    <form action={setIteration}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="i" value={i} />
                      {it.status !== "done" && <button name="status" value="done" className="adm-btn adm-ghost small">Fait</button>}
                      {it.status !== "dropped" && <button name="status" value="dropped" className="adm-btn adm-ghost small">Abandonner</button>}
                      {it.status !== "todo" && <button name="status" value="todo" className="adm-btn adm-ghost small">À faire</button>}
                    </form>
                  </li>
                ))}</ul>
              )}
              {x.body_md && <details style={{ marginTop: 10 }}><summary>Lire le rapport complet</summary><pre>{x.body_md}</pre></details>}
            </article>
          ))}
        </section>
        <section className="adm-card c4">
          <h2>Points de vigilance</h2>
          <p className="hint">Calculés en direct à chaque ouverture.</p>
          <Vigilance alerts={d.alerts} />
        </section>
      </div>
    </>
  );
}
