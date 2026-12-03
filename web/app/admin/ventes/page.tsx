import { loadDashboard, type Dashboard } from "@/lib/admin";
import { dt, eur, Kpi, Legend, LineChart, n0, PageHead, pct, periodOf } from "../ui";

export const dynamic = "force-dynamic";

const STATUS: Record<string, [string, string]> = {
  pending: ["en attente de paiement", "off"], paid: ["payée", "wait"], generating: ["en fabrication", "wait"], delivered: ["livrée", "good"],
  failed: ["échec", "bad"], payment_failed: ["paiement échoué", "bad"], refunded: ["remboursée", "bad"],
};

export default async function Ventes({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const days = periodOf((await searchParams).p);
  const r = await loadDashboard(days);
  if (r.error) return <p className="adm-err">{r.error}</p>;
  const d = r as Dashboard, k = d.kpi;
  return (
    <>
      <PageHead title="Ventes" path="/admin/ventes" days={days} sub="Commandes payées (les commandes de test sont exclues)." />
      <div className="adm-grid">
        <Kpi label="Ventes" value={n0(k.sales)} now={k.sales} prev={d.prev?.sales} foot={k.giftOnly ? `+ ${k.giftOnly} achat(s) cadeau seul` : "livres vendus"} />
        <Kpi label="Chiffre d'affaires" value={eur(k.revenueGross)} foot="payé par les clients, TTC" />
        <Kpi label="Encaissé net" value={eur(k.stripeNet)} foot="après frais Stripe et TVA" />
        <Kpi label="Panier moyen" value={eur(k.aov)} foot={k.partnerRate != null ? `option partenaire ${pct(k.partnerRate, 0)}` : "–"} />
        <Kpi label="Coût IA par livre" value={k.aiPerBook != null ? `${k.aiPerBook.toFixed(2).replace(".", ",")} $` : "–"} foot="repère : 2,40 $" />
        <Kpi label="Délai de livraison" value={k.avgDeliveryMin != null ? `${Math.round(k.avgDeliveryMin)} min` : "–"} foot="du paiement à l'e-mail" />
        <Kpi label="Contacts" value={n0(k.leads)} foot={`${n0(k.newsletter)} inscrits à la newsletter`} />
        <Kpi label="Revenu par visiteur" value={eur(k.rpv)} foot="chiffre d'affaires ÷ visiteurs" />

        <section className="adm-card c12">
          <div className="adm-card-head"><h2>Ventes par jour</h2><Legend items={[{ name: "Chiffre d'affaires (€)", color: "#1E2A5A" }]} /></div>
          <LineChart labels={d.daily.map((x) => x.day)} series={[{ name: "Chiffre d'affaires", color: "#1E2A5A", values: d.daily.map((x) => +x.revenue.toFixed(2)), fmt: (v) => eur(v) }]} unit=" €" />
        </section>

        <section className="adm-card c12">
          <h2>Dernières commandes</h2>
          <p className="hint">Les 25 plus récentes, test compris (grisées).</p>
          {d.orders.length === 0 ? <p className="adm-empty">Aucune commande sur la période.</p> : (
            <div className="adm-scroll"><table>
              <thead><tr><th>Date</th><th>Prénom</th><th>Statut</th><th className="num">Montant</th><th>Venu de</th><th>Options</th><th className="num">Livré en</th></tr></thead>
              <tbody>{d.orders.map((o: any) => {
                const [label, cls] = STATUS[o.status] ?? [o.status, "off"];
                return (
                  <tr key={o.id} className={o.test ? "muted" : ""}>
                    <td>{dt(o.paid_at ?? o.created_at)}</td><td>{o.first_name}{o.test ? " (test)" : ""}</td>
                    <td><span className={`adm-status ${cls}`}>{label}</span></td>
                    <td className="num">{eur((o.amount_paid ?? o.amount) / 100)}</td><td>{o.utm?.utm_source ?? "direct"}</td>
                    <td>{[o.partner && "partenaire", o.gift && "cadeau", o.utm?.gift_only && "cadeau seul", o.gift_from && "cadeau reçu"].filter(Boolean).join(", ") || "–"}</td>
                    <td className="num">{o.delivered_at && o.paid_at ? `${Math.round((Date.parse(o.delivered_at) - Date.parse(o.paid_at)) / 60000)} min` : "–"}</td>
                  </tr>
                );
              })}</tbody>
            </table></div>
          )}
        </section>
      </div>
    </>
  );
}
