import { BUSINESS_START, USD_EUR, loadDashboard, type Dashboard } from "@/lib/admin";
import { dt, eur, Kpi, n0, PageHead, periodOf, TOOL_COLORS, TOOL_NAMES, usd } from "../ui";
import { addCost, deleteCost, deleteSubscription, refreshNow, saveSubscription } from "../actions";

export const dynamic = "force-dynamic";

const SUB_CATS: [string, string][] = [["elevenlabs", "ElevenLabs"], ["sunra", "Sunra"], ["gpt", "ChatGPT"], ["gemini", "Gemini"], ["vercel", "Vercel"], ["domaine", "Domaine"], ["kie", "KIE"], ["claude_api", "API Claude"], ["pub", "Publicité"], ["autre", "Autre"]];
const SOURCE_FR: Record<string, string> = { auto: "relevé auto", engine: "moteur (livre)", subscription: "abonnement", manual: "saisie" };

export default async function Depenses({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const days = periodOf((await searchParams).p);
  const r = await loadDashboard(days);
  if (r.error) return <p className="adm-err">{r.error}</p>;
  const d = r as Dashboard, m = d.money, tl = d.tools;
  const startFr = BUSINESS_START.split("-").reverse().slice(0, 2).map(Number).join("/");
  const byCat = new Map(m.costsByCat as [string, number][]);
  const runOf = (tool: string) => tl.lastRun?.results.find((x) => x.tool === tool);
  const monthly = d.subs.filter((s: any) => s.active && Number(s.amount) > 0)
    .reduce((t: number, s: any) => t + Number(s.amount) * (s.currency === "usd" ? USD_EUR : 1) / (s.period === "year" ? 12 : 1), 0);
  const periodTotal = (m.costsPeriodByCat as [string, number][]).reduce((t, [, v]) => t + v, 0);
  const spentPct = Math.min(1, m.totalCosts / m.budget);

  // Une ligne par outil : ce qu'il a coûté depuis le début, et son solde quand l'outil le donne.
  const subOf = (cat: string) => d.subs.find((s: any) => s.category === cat && s.active);
  const rows: { key: string; letter: string; meta: React.ReactNode; gauge?: { v: number; cls: string } }[] = [
    {
      key: "kie", letter: "K",
      meta: tl.kie ? <>{n0(tl.kie.credits)} crédits restants (≈ {usd(tl.kie.usd)}), soit environ {Math.floor(tl.kie.credits / 600)} vidéos podcast · relevé {dt(tl.kie.at)}</> : <>Pas encore relevé.</>,
      gauge: tl.kie ? { v: Math.min(1, tl.kie.credits / 10000), cls: tl.kie.credits < 1000 ? "low" : tl.kie.credits < 3000 ? "mid" : "" } : undefined,
    },
    {
      key: "elevenlabs", letter: "11",
      meta: tl.elevenlabs ? <>Formule {tl.elevenlabs.tier} : {n0(tl.elevenlabs.used)} / {n0(tl.elevenlabs.quota)} caractères utilisés{tl.elevenlabs.resets ? `, remise à zéro le ${new Date(tl.elevenlabs.resets).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : ""}</> : <>Solde pas encore relevé{subOf("elevenlabs") ? "" : " · abonnement à renseigner"}.</>,
      gauge: tl.elevenlabs && tl.elevenlabs.quota ? { v: 1 - tl.elevenlabs.used / tl.elevenlabs.quota, cls: tl.elevenlabs.used / tl.elevenlabs.quota > 0.85 ? "low" : "" } : undefined,
    },
    { key: "claude_api", letter: "AI", meta: <>Ajouté automatiquement après chaque livre fabriqué ({usd(tl.claudeSpentUsd)} depuis le {startFr}{d.kpi.aiPerBook != null ? `, ${usd(d.kpi.aiPerBook)} par livre en moyenne` : ""}).</> },
    ...["sunra", "gpt", "gemini", "vercel", "domaine"].map((k) => {
      const s: any = subOf(k);
      return { key: k, letter: (TOOL_NAMES[k] ?? k).slice(0, 2).toUpperCase(), meta: s ? (Number(s.amount) > 0 ? <>Abonnement {s.amount} {s.currency === "usd" ? "$" : "€"} / {s.period === "year" ? "an" : "mois"}, compté le {s.billing_day}{s.period === "year" ? ` ${["", "janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."][s.billing_month ?? 1]}` : " du mois"}</> : <>Montant à renseigner plus bas.</>) : <>Pas d'abonnement enregistré.</> };
    }),
  ];
  const extra = [...byCat.keys()].filter((k) => !rows.some((r) => r.key === k));
  for (const k of extra) rows.push({ key: k, letter: (TOOL_NAMES[k] ?? k).slice(0, 2).toUpperCase(), meta: <>Dépenses saisies à la main.</> });

  const connectors: [string, string, string | undefined][] = [
    ["Stripe (ventes)", "ok", "automatique, en direct"],
    ["Mesure du site", "ok", "automatique, en direct"],
    ["API Claude (coût par livre)", "ok", "automatique à chaque livre"],
    ["KIE (crédits)", runOf("kie")?.ok ? "ok" : runOf("kie")?.skipped ? "off" : runOf("kie") ? "bad" : "wait", runOf("kie")?.detail],
    ["ElevenLabs (caractères)", runOf("elevenlabs")?.ok ? "ok" : runOf("elevenlabs")?.skipped ? "off" : runOf("elevenlabs") ? "bad" : "wait", runOf("elevenlabs")?.detail],
    ["YouTube (vues, abonnés)", runOf("youtube")?.ok ? "ok" : runOf("youtube")?.skipped ? "off" : runOf("youtube") ? "bad" : "wait", runOf("youtube")?.detail],
    ["TikTok (vues, rétention)", "ok", "relevé tous les 2 jours par la boucle d'analyse"],
    ["Abonnements fixes", "ok", "ajoutés automatiquement chaque mois"],
  ];
  const ST: Record<string, [string, string]> = { ok: ["connecté", "good"], off: ["clé manquante", "off"], bad: ["erreur", "bad"], wait: ["pas encore lancé", "wait"] };

  return (
    <>
      <PageHead title="Dépenses" path="/admin/depenses" days={days} sub="Tout est relevé automatiquement chaque matin. Tu n'as rien à saisir, sauf le montant des abonnements une seule fois." />
      <div className="adm-grid">
        <Kpi label={`Dépensé depuis le ${startFr}`} value={eur(m.totalCosts)} foot="tous outils confondus" />
        <Kpi label={`Sur ${days === 1 ? "24 h" : `${days} jours`}`} value={eur(periodTotal)} foot="période choisie en haut" />
        <Kpi label="Abonnements fixes" value={eur(monthly)} foot="par mois (montants renseignés)" />
        <section className="adm-card adm-kpi c3">
          <p className="lbl">Budget de test</p>
          <div className="row"><span className="val">{Math.round(spentPct * 100)} %</span></div>
          <p className="foot">{eur(m.totalCosts, 0)} sur {eur(m.budget, 0)}</p>
          <div className="adm-gauge" style={{ maxWidth: "none" }}><i className={spentPct > 0.8 ? "low" : spentPct > 0.5 ? "mid" : ""} style={{ width: `${spentPct * 100}%` }} /></div>
        </section>

        <section className="adm-card c7">
          <h2>Ce que coûte chaque outil</h2>
          <p className="hint">Montants depuis le {startFr}. Les dollars sont convertis à {String(USD_EUR).replace(".", ",")} € par $.</p>
          <ul className="adm-tools">
            {rows.map((x) => (
              <li key={x.key}>
                <span className="logo" style={{ background: TOOL_COLORS[x.key] ?? "#94A3B8" }}>{x.letter}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="name">{TOOL_NAMES[x.key] ?? x.key}</div>
                  <div className="meta">{x.meta}</div>
                  {x.gauge && <div className="adm-gauge" title="solde restant"><i className={x.gauge.cls} style={{ width: `${Math.max(2, x.gauge.v * 100)}%` }} /></div>}
                </div>
                <div className="amt">{eur(byCat.get(x.key) ?? 0)}<small>depuis le début</small></div>
              </li>
            ))}
          </ul>
        </section>

        <section className="adm-card c5">
          <div className="adm-card-head">
            <div><h2>Connexions automatiques</h2><p className="hint" style={{ margin: "4px 0 0" }}>Dernier relevé : {tl.lastRun ? dt(tl.lastRun.at) : "jamais"}</p></div>
            <form action={refreshNow}><button className="adm-btn small">Relever maintenant</button></form>
          </div>
          <table>
            <tbody>{connectors.map(([name, st, detail]) => (
              <tr key={name}><td><b style={{ fontWeight: 500 }}>{name}</b>{detail && <><br /><small>{detail}</small></>}</td><td className="num"><span className={`adm-status ${ST[st][1]}`}>{ST[st][0]}</span></td></tr>
            ))}</tbody>
          </table>
          <p className="adm-note">« Clé manquante » : la clé API de l'outil doit être ajoutée une fois dans Vercel (je t'ai envoyé la liste).</p>
        </section>

        <section className="adm-card c12">
          <h2>Abonnements fixes</h2>
          <p className="hint">Renseigne le montant une seule fois : la dépense s'ajoute toute seule chaque mois (ou chaque année) au jour indiqué. 0 = pas compté.</p>
          <div className="adm-scroll"><table className="adm-subs">
            <thead><tr><th>Nom</th><th>Outil</th><th>Montant</th><th>Devise</th><th>Rythme</th><th>Jour</th><th>Mois (si annuel)</th><th></th></tr></thead>
            <tbody>
              {[...d.subs, { id: 0, name: "", category: "autre", amount: "", currency: "eur", period: "month", billing_day: 1, billing_month: null }].map((s: any) => {
                const f = `sub-${s.id}`;
                return (
                  <tr key={`${s.id}:${s.name}:${s.category}:${s.amount}:${s.currency}:${s.period}:${s.billing_day}:${s.billing_month}`}>
                    <td><input form={f} name="name" className="name" defaultValue={s.name} placeholder={s.id ? "" : "Nouvel abonnement"} required /></td>
                    <td><select form={f} name="category" defaultValue={s.category}>{SUB_CATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></td>
                    <td><input form={f} name="amount" className="amount" inputMode="decimal" defaultValue={s.amount === "" ? "" : String(Number(s.amount)).replace(".", ",")} placeholder="0" /></td>
                    <td><select form={f} name="currency" defaultValue={s.currency}><option value="eur">€</option><option value="usd">$</option></select></td>
                    <td><select form={f} name="period" defaultValue={s.period}><option value="month">mensuel</option><option value="year">annuel</option></select></td>
                    <td><input form={f} name="billing_day" className="day" type="number" min={1} max={28} defaultValue={s.billing_day} /></td>
                    <td><input form={f} name="billing_month" className="day" type="number" min={1} max={12} defaultValue={s.billing_month ?? ""} placeholder="–" /></td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <form id={f} action={saveSubscription} style={{ display: "inline" }}><input type="hidden" name="id" value={s.id} /><button className="adm-btn small">{s.id ? "Enregistrer" : "Ajouter"}</button></form>
                      {s.id > 0 && <form action={deleteSubscription} style={{ display: "inline" }}><input type="hidden" name="id" value={s.id} /><button className="adm-x" title="Supprimer cet abonnement">×</button></form>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </section>

        <section className="adm-card c12">
          <h2>Dernières dépenses</h2>
          <p className="hint">Tout ce qui a été compté, le plus récent en premier.</p>
          {m.costsRecent.length === 0 ? <p className="adm-empty">Aucune dépense comptée pour l'instant.</p> : (
            <ul className="adm-list">{m.costsRecent.map((c: any) => (
              <li key={c.id}>
                <span>{new Date(c.spent_on + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} · <b style={{ fontWeight: 500 }}>{TOOL_NAMES[c.category] ?? c.category}</b>{c.label ? ` · ${c.label}` : ""} <small>({SOURCE_FR[c.source] ?? c.source})</small></span>
                <span><b>{c.amount_eur != null ? eur(Number(c.amount_eur)) : usd(Number(c.amount_usd))}</b>
                  {c.source === "manual" && <form action={deleteCost}><input type="hidden" name="id" value={c.id} /><button className="adm-x" title="Supprimer">×</button></form>}</span>
              </li>
            ))}</ul>
          )}
          <details style={{ marginTop: 14 }}>
            <summary>Ajouter une dépense exceptionnelle (pub payée, achat unique…)</summary>
            <form action={addCost} className="adm-inline">
              <input name="spent_on" type="date" defaultValue={new Date().toISOString().slice(0, 10)} aria-label="Date" />
              <select name="category" aria-label="Outil">{SUB_CATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              <input name="label" placeholder="Détail (ex. pub TikTok du 5/12)" aria-label="Détail" />
              <input name="amount" inputMode="decimal" placeholder="Montant" required aria-label="Montant" style={{ width: 110 }} />
              <select name="currency" aria-label="Devise"><option value="eur">€</option><option value="usd">$</option></select>
              <button className="adm-btn small">Ajouter</button>
            </form>
          </details>
        </section>
      </div>
    </>
  );
}
