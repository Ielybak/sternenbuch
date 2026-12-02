import type { Metadata } from "next";
import Link from "next/link";
import { BUSINESS_START, isAdmin, loadDashboard, type Dashboard } from "@/lib/admin";
import Login from "./Login";
import { addCost, addPost, deleteCost, logout, setIteration } from "./actions";
import "./admin.css";

export const metadata: Metadata = { title: "Pilotage · Lenas Sternenbuch", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const eur = (v: number | null | undefined, d = 2) =>
  v == null ? "–" : v.toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v: number | null | undefined, d = 1) => (v == null || !Number.isFinite(v) ? "–" : `${(v * 100).toFixed(d).replace(".", ",")} %`);
const n0 = (v: number | null | undefined) => (v == null ? "–" : v.toLocaleString("fr-FR"));
const ratio = (a: number, b: number) => (b ? a / b : null);
const dt = (iso?: string | null) => iso ? new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "–";
const dshort = (day: string) => { const [, m, d] = day.split("-"); return `${Number(d)}/${Number(m)}`; };

const STEP_FR: Record<string, string> = { sign: "signe", date: "date", time: "heure", place: "lieu", reveal: "révélation", concern: "sujet", relation: "relation", name: "prénom", calc: "calcul", email: "e-mail" };
const STATUS_FR: Record<string, string> = { pending: "en attente", paid: "payée", generating: "en fabrication", delivered: "livrée", failed: "échec", payment_failed: "paiement échoué", refunded: "remboursée" };
const CATS = ["kie", "elevenlabs", "sunra", "claude_api", "vercel", "domaine", "pub", "autre"];

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  if (!process.env.ADMIN_PASSWORD) return <main className="adm"><div className="adm-login"><h1>Pilotage</h1><p>Ajouter la variable ADMIN_PASSWORD dans Vercel pour activer cette page.</p></div></main>;
  if (!(await isAdmin())) return <main className="adm"><Login /></main>;
  const p = Number((await searchParams).p) || 7;
  const days = [1, 7, 30, 90].includes(p) ? p : 7;
  const d = await loadDashboard(days);
  if (d.error) return <main className="adm"><p className="adm-err">{d.error}</p></main>;
  return <Board d={d as Dashboard} />;
}

function Board({ d }: { d: Dashboard }) {
  const k = d.kpi, m = d.money, t = d.total;
  const spentPct = Math.min(1, m.totalCosts / m.budget);
  return (
    <main className="adm">
      <header className="adm-head">
        <div>
          <h1>Pilotage <span>Lena · Sternenbuch</span></h1>
          <p className="adm-sub">Mis à jour {dt(new Date(d.now).toISOString())} · {d.promo ? `${d.promo.label} actif jusqu'au ${d.promo.untilShort}` : "prix normal"}</p>
        </div>
        <nav className="adm-period" aria-label="Période">
          {[1, 7, 30, 90].map((x) => <Link key={x} href={`/admin?p=${x}`} className={x === d.days ? "on" : ""}>{x === 1 ? "24 h" : `${x} j`}</Link>)}
          <form action={logout}><button className="adm-ghost">Sortir</button></form>
        </nav>
      </header>
      <nav className="adm-tabs">
        <a href="#vue">Vue d'ensemble</a><a href="#tunnel">Tunnel</a><a href="#contenu">Contenu</a><a href="#argent">Argent</a><a href="#commandes">Commandes</a><a href="#analyses">Analyses</a>
      </nav>

      <section id="vue">
        {d.alerts.length > 0 && (
          <ul className="adm-alerts">
            {d.alerts.map((a, i) => <li key={i} className={`lv-${a.level}`}><b>{a.level === "critique" ? "⛔ Critique" : a.level === "attention" ? "⚠️ Attention" : "ℹ️ Info"}</b> {a.text}</li>)}
          </ul>
        )}
        {d.alerts.length === 0 && <p className="adm-ok">✅ Aucun point de vigilance.</p>}

        <div className="adm-hero">
          <div>
            <p className="adm-label">Bénéfice net depuis le {BUSINESS_START.split("-").reverse().slice(0, 2).map(Number).join("/")}</p>
            <p className={`adm-big ${m.profit >= 0 ? "pos" : "neg"}`}>{eur(m.profit)}</p>
            <p className="adm-small">{m.stripeOk ? "Ventes nettes Stripe" : "Ventes TTC (Stripe injoignable)"} {eur(m.salesNetAll)} + revenus contenu {eur(m.rewardsSinceStart)} − dépenses {eur(m.totalCosts)}</p>
          </div>
          <div className="adm-budget">
            <p className="adm-label">Budget test : {eur(m.totalCosts, 0)} dépensés sur {eur(m.budget, 0)}</p>
            <div className="bar"><i style={{ width: `${spentPct * 100}%` }} className={spentPct > 0.8 ? "hot" : ""} /></div>
            <p className="adm-small">Breakeven : {m.profit >= 0 ? "atteint ✅" : `il manque ${eur(-m.profit, 0)}, soit environ ${Math.ceil(-m.profit / 11)} ventes à 14,99 €`}</p>
          </div>
        </div>

        <div className="adm-tiles">
          <Tile label="Ventes (livres)" value={n0(k.sales)} hint={k.giftOnly ? `+ ${k.giftOnly} cadeau(x)` : undefined} />
          <Tile label="Chiffre d'affaires" value={eur(k.revenueGross)} hint="TTC, hors tests" />
          <Tile label="Encaissé net Stripe" value={eur(k.stripeNet)} hint="après frais et TVA" />
          <Tile label="Visites" value={n0(k.visits)} />
          <Tile label="Visite → achat" value={pct(k.conv, 2)} />
          <Tile label="Revenu par visite" value={eur(k.rpv)} />
          <Tile label="Contacts (quiz fini)" value={n0(k.leads)} hint={`${n0(k.newsletter)} newsletter`} />
          <Tile label="Panier moyen" value={eur(k.aov)} hint={k.partnerRate != null ? `partenaire ${pct(k.partnerRate, 0)} · cadeau ${pct(k.giftRate, 0)}` : undefined} />
          <Tile label="Coût IA par livre" value={k.aiPerBook != null ? `${k.aiPerBook.toFixed(2).replace(".", ",")} $` : "–"} hint="repère 2,40 $" />
          <Tile label="Délai de livraison" value={k.avgDeliveryMin != null ? `${Math.round(k.avgDeliveryMin)} min` : "–"} />
        </div>

        <div className="adm-charts">
          <Bars title="Visites par jour" data={d.daily.map((x) => ({ label: x.day, value: x.visits }))} unit="visites" />
          <Bars title="Ventes par jour" data={d.daily.map((x) => ({ label: x.day, value: x.sales, extra: eur(x.revenue) }))} unit="ventes" />
        </div>
      </section>

      <section id="tunnel">
        <h2>Tunnel de vente</h2>
        <Funnel t={t} />
        <div className="adm-scroll">
          <table>
            <thead><tr><th>Source</th><th>Visites</th><th>Quiz commencé</th><th>Contact</th><th>Offre vue</th><th>Paiement lancé</th><th>Ventes</th><th>Conv.</th><th>CA</th><th>€ / visite</th></tr></thead>
            <tbody>
              {[...d.funnel, t].map((r) => (
                <tr key={r.source} className={r.source === "Total" ? "tot" : ""}>
                  <td>{r.source}</td><td>{r.visits}</td>
                  <td>{r.quiz} <small>{pct(ratio(r.quiz, r.visits), 0)}</small></td>
                  <td>{r.leads} <small>{pct(ratio(r.leads, r.quiz), 0)}</small></td>
                  <td>{r.offer} <small>{pct(ratio(r.offer, r.leads), 0)}</small></td>
                  <td>{r.checkout} <small>{pct(ratio(r.checkout, r.offer), 0)}</small></td>
                  <td>{r.sales}</td><td>{pct(ratio(r.sales, r.visits), 2)}</td><td>{eur(r.revenue)}</td><td>{eur(ratio(r.revenue, r.visits))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="adm-note">Le % sous chaque chiffre est le passage depuis l'étape précédente. Les ventes viennent des commandes payées (source = lien utilisé au moment du quiz).</p>
        {Object.keys(d.stepDrop).length > 0 && (
          <>
            <h3>Où les gens quittent le quiz</h3>
            <div className="adm-chips">{Object.entries(d.stepDrop).sort((a, b) => b[1] - a[1]).map(([s, c]) => <span key={s}>{STEP_FR[s] ?? s} : <b>{c}</b></span>)}</div>
            <p className="adm-note">Dernière étape atteinte par les visiteurs qui n'ont pas donné leur e-mail.</p>
          </>
        )}
      </section>

      <section id="contenu">
        <h2>Contenu TikTok et YouTube</h2>
        <div className="adm-tiles">
          {d.accounts.map((a) => (
            <Tile key={a.platform} label={`Abonnés ${a.platform === "tiktok" ? "TikTok" : "YouTube"}`} value={n0(a.latest?.followers)}
              hint={a.latest ? `${a.week?.followers != null && a.latest.followers != null ? `${a.latest.followers - a.week.followers >= 0 ? "+" : ""}${a.latest.followers - a.week.followers} en 7 j · ` : ""}relevé ${dt(a.latest.captured_at)}` : "pas encore relevé"} />
          ))}
          <Tile label="Revenus contenu cumulés" value={eur(m.rewardsNow)} hint="Creator Rewards + YouTube" />
        </div>

        {d.adTags.length > 0 && (
          <>
            <h3>Test des angles publicitaires</h3>
            <div className="adm-scroll"><table>
              <thead><tr><th>Pub</th><th>Angle</th><th>Publiée</th><th>Vues</th><th>Reste après 2 s</th><th>Vues complètes</th><th>Engagement</th><th>Visites profil</th><th>Visites site 24 h</th><th>Ventes 24 h</th></tr></thead>
              <tbody>{d.adTags.map((p) => (
                <tr key={p.platform + p.post_id}><td>{p.tag ?? "–"} <small>{p.platform}</small></td><td>{p.angle ?? "–"}</td><td>{dt(p.published_at)}</td><td>{n0(p.views)}</td>
                  <td className={p.snap?.retention_2s_pct != null && Number(p.snap.retention_2s_pct) < 60 ? "bad" : ""}>{p.snap?.retention_2s_pct != null ? `${Number(p.snap.retention_2s_pct).toFixed(0)} %` : "–"}</td>
                  <td>{p.snap?.full_watch_pct != null ? `${Number(p.snap.full_watch_pct).toFixed(0)} %` : "–"}</td><td>{p.eng != null ? `${p.eng.toFixed(1)} %` : "–"}</td>
                  <td>{n0(p.snap?.profile_visits)}</td><td>{n0(p.visits24)}</td><td>{n0(p.sales24)}</td></tr>
              ))}</tbody>
            </table></div>
            <p className="adm-note">Visites et ventes « 24 h » : trafic venant de la même plateforme dans les 24 h après la publication (approximation, un seul lien en bio).</p>
          </>
        )}

        <h3>Dernières publications</h3>
        {d.posts.length === 0 ? <p className="adm-note">Aucune publication enregistrée. La boucle d'analyse les ajoute à chaque relevé, ou ajoute-en une ci-dessous.</p> : (
          <div className="adm-scroll"><table>
            <thead><tr><th>Publication</th><th>Date</th><th>Vues</th><th>Reste après 2 s</th><th>Vues complètes</th><th>Durée moy.</th><th>Engagement</th><th>Visites profil</th><th>Visites site 24 h</th></tr></thead>
            <tbody>{d.posts.map((p) => (
              <tr key={p.platform + p.post_id}>
                <td>{p.url ? <a href={p.url} target="_blank" rel="noreferrer">{p.tag || p.title || p.post_id}</a> : (p.tag || p.title || p.post_id)} <small>{p.platform}{p.kind === "ad" ? " · pub" : ""}</small></td>
                <td>{dt(p.published_at)}</td><td>{n0(p.views)}</td>
                <td className={p.snap?.retention_2s_pct != null && Number(p.snap.retention_2s_pct) < 60 ? "bad" : ""}>{p.snap?.retention_2s_pct != null ? `${Number(p.snap.retention_2s_pct).toFixed(0)} %` : "–"}</td>
                <td>{p.snap?.full_watch_pct != null ? `${Number(p.snap.full_watch_pct).toFixed(0)} %` : "–"}</td>
                <td>{p.snap?.avg_watch_s != null ? `${Number(p.snap.avg_watch_s).toFixed(0)} s` : "–"}</td>
                <td>{p.eng != null ? `${p.eng.toFixed(1)} %` : "–"}</td><td>{n0(p.snap?.profile_visits)}</td><td>{n0(p.visits24)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <details className="adm-form">
          <summary>Ajouter ou mettre à jour une publication à la main</summary>
          <form action={addPost}>
            <select name="platform"><option value="tiktok">TikTok</option><option value="youtube">YouTube</option></select>
            <input name="post_id" placeholder="ID de la vidéo" required />
            <input name="tag" placeholder="Code (AD01, B3_05…)" />
            <select name="kind"><option value="video">vidéo</option><option value="ad">pub produit</option><option value="carousel">carrousel</option></select>
            <input name="angle" placeholder="Angle testé" />
            <input name="title" placeholder="Titre" />
            <input name="url" placeholder="Lien" />
            <input name="published_at" type="datetime-local" />
            <input name="views" type="number" placeholder="Vues" />
            <input name="likes" type="number" placeholder="J'aime" />
            <input name="comments" type="number" placeholder="Commentaires" />
            <input name="shares" type="number" placeholder="Partages" />
            <input name="saves" type="number" placeholder="Enregistrements" />
            <input name="retention_2s_pct" type="number" step="0.1" placeholder="% après 2 s" />
            <input name="full_watch_pct" type="number" step="0.1" placeholder="% vues complètes" />
            <input name="avg_watch_s" type="number" step="0.1" placeholder="Durée moy. (s)" />
            <input name="profile_visits" type="number" placeholder="Visites profil" />
            <button>Enregistrer</button>
          </form>
        </details>
      </section>

      <section id="argent">
        <h2>Argent</h2>
        <div className="adm-two">
          <div>
            <h3>Dépenses depuis le début ({eur(m.totalCosts)})</h3>
            {m.costsByCat.length === 0 ? <p className="adm-note">Aucune dépense saisie.</p> : (
              <ul className="adm-hbars">{m.costsByCat.map(([c, v]) => (
                <li key={c}><span>{c}</span><div className="bar"><i style={{ width: `${(v / m.costsByCat[0][1]) * 100}%` }} /></div><b>{eur(v)}</b></li>
              ))}</ul>
            )}
            <p className="adm-note">Le coût API Claude de chaque livre s'ajoute tout seul. Montants en dollars convertis au taux de {String(Number(process.env.USD_EUR || 0.86)).replace(".", ",")}.</p>
          </div>
          <div>
            <h3>Ajouter une dépense</h3>
            <form action={addCost} className="adm-inline">
              <input name="spent_on" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
              <select name="category">{CATS.map((c) => <option key={c}>{c}</option>)}</select>
              <input name="label" placeholder="Détail (ex. abonnement décembre)" />
              <input name="amount" inputMode="decimal" placeholder="Montant" required />
              <select name="currency"><option value="eur">€</option><option value="usd">$</option></select>
              <button>Ajouter</button>
            </form>
            <ul className="adm-list">{m.costsRecent.map((c: any) => (
              <li key={c.id}><span>{c.spent_on.slice(5).split("-").reverse().join("/")} · {c.category}{c.label ? ` · ${c.label}` : ""}</span>
                <b>{c.amount_eur != null ? eur(Number(c.amount_eur)) : `${Number(c.amount_usd).toFixed(2)} $`}</b>
                {c.source === "manual" && <form action={deleteCost}><input type="hidden" name="id" value={c.id} /><button className="adm-ghost" title="Supprimer">×</button></form>}</li>
            ))}</ul>
          </div>
        </div>
      </section>

      <section id="commandes">
        <h2>Dernières commandes</h2>
        <div className="adm-scroll"><table>
          <thead><tr><th>Date</th><th>Prénom</th><th>Statut</th><th>Montant</th><th>Source</th><th>Options</th><th>Livré en</th></tr></thead>
          <tbody>{d.orders.map((o: any) => (
            <tr key={o.id} className={o.test ? "muted" : ""}>
              <td>{dt(o.paid_at ?? o.created_at)}</td><td>{o.first_name}{o.test ? " (test)" : ""}</td>
              <td className={o.status === "failed" ? "bad" : o.status === "delivered" ? "good" : ""}>{STATUS_FR[o.status] ?? o.status}</td>
              <td>{eur((o.amount_paid ?? o.amount) / 100)}</td><td>{o.utm?.utm_source ?? "direct"}</td>
              <td>{[o.partner && "partenaire", o.gift && "cadeau", o.utm?.gift_only && "cadeau seul", o.gift_from && "cadeau reçu"].filter(Boolean).join(", ") || "–"}</td>
              <td>{o.delivered_at && o.paid_at ? `${Math.round((Date.parse(o.delivered_at) - Date.parse(o.paid_at)) / 60000)} min` : "–"}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>

      <section id="analyses">
        <h2>Analyses et itérations</h2>
        {d.reports.length === 0 ? <p className="adm-note">La première analyse arrivera avec la boucle tous les 2 jours.</p> : d.reports.map((r: any) => (
          <article key={r.id} className="adm-report">
            <header><h3>{r.title}</h3><span>{dt(r.created_at)}</span></header>
            {r.summary && <p className="adm-summary">{r.summary}</p>}
            {(r.iterations ?? []).length > 0 && (
              <ul className="adm-iter">{r.iterations.map((it: any, i: number) => (
                <li key={i} className={`st-${it.status}`}>
                  <span>{it.status === "done" ? "✅" : it.status === "dropped" ? "✖️" : "⏳"} {it.text}</span>
                  <form action={setIteration}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="i" value={i} />
                    {it.status !== "done" && <button name="status" value="done" className="adm-ghost">fait</button>}
                    {it.status !== "dropped" && <button name="status" value="dropped" className="adm-ghost">abandonné</button>}
                    {it.status !== "todo" && <button name="status" value="todo" className="adm-ghost">à faire</button>}
                  </form>
                </li>
              ))}</ul>
            )}
            {r.body_md && <details><summary>Rapport complet</summary><pre>{r.body_md}</pre></details>}
          </article>
        ))}
      </section>
    </main>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="adm-tile"><p className="adm-label">{label}</p><p className="adm-val">{value}</p>{hint && <p className="adm-small">{hint}</p>}</div>;
}

function Bars({ title, data, unit }: { title: string; data: { label: string; value: number; extra?: string }[]; unit: string }) {
  const max = Math.max(1, ...data.map((x) => x.value));
  const total = data.reduce((s, x) => s + x.value, 0);
  const W = 600, H = 150, gap = 2, bw = Math.max(2, W / data.length - gap);
  const step = Math.ceil(data.length / 8);
  return (
    <figure className="adm-chart">
      <figcaption>{title} <span>{total} au total</span></figcaption>
      <svg viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label={`${title} : ${data.map((x) => `${x.label} ${x.value}`).join(", ")}`}>
        <line x1="0" x2={W} y1={H} y2={H} className="axis" />
        <text x="0" y="10" className="tick">{max}</text>
        {data.map((x, i) => {
          const h = (x.value / max) * (H - 16);
          const xx = i * (bw + gap);
          return (
            <g key={x.label} className="bar-g">
              <rect x={xx} y={0} width={bw + gap} height={H} className="hit"><title>{`${dshort(x.label)} : ${x.value} ${unit}${x.extra ? ` · ${x.extra}` : ""}`}</title></rect>
              {x.value > 0 && <rect x={xx} y={H - h} width={bw} height={h} rx={Math.min(4, bw / 2)} className="mark" pointerEvents="none" />}
              {i % step === 0 && <text x={xx + bw / 2} y={H + 16} textAnchor="middle" className="tick">{dshort(x.label)}</text>}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function Funnel({ t }: { t: Dashboard["total"] }) {
  const steps = [
    { label: "Visites", v: t.visits }, { label: "Quiz commencé", v: t.quiz }, { label: "Contact (e-mail)", v: t.leads },
    { label: "Offre vue", v: t.offer }, { label: "Paiement lancé", v: t.checkout }, { label: "Achat", v: t.sales },
  ];
  const max = Math.max(1, steps[0].v);
  return (
    <ol className="adm-funnel">
      {steps.map((s, i) => (
        <li key={s.label}>
          <span className="lbl">{s.label}</span>
          <div className="bar"><i style={{ width: `${Math.max(0.5, (s.v / max) * 100)}%` }} /></div>
          <b>{s.v}</b>
          <small>{i === 0 ? "" : pct(ratio(s.v, steps[i - 1].v), 0)}</small>
        </li>
      ))}
    </ol>
  );
}
