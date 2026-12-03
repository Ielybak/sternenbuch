import Link from "next/link";
import { notFound } from "next/navigation";
import { loadContact } from "@/lib/admin";
import { dt, eur } from "../../ui";
import { markLeadTest } from "../../actions";
import { CONCERN_FR, SIGN_FR } from "../page";

export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { pending: "en attente de paiement", paid: "payée", generating: "en fabrication", delivered: "livrée", failed: "échec", payment_failed: "paiement échoué", refunded: "remboursée" };

export default async function Contact({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await loadContact(id);
  if (!c) notFound();
  const l = c.lead;
  const test = !!l.utm?.test_lead;
  const utm = Object.entries(l.utm ?? {}).filter(([k]) => k !== "test_lead");
  const rows: [string, React.ReactNode][] = [
    ["Prénom", l.first_name], ["E-mail", <a key="m" href={`mailto:${l.email}`}>{l.email}</a>],
    ["Inscrit le", dt(l.created_at)], ["Newsletter", l.newsletter ? "oui (double confirmation envoyée)" : "non"],
    ["Date de naissance", new Date(l.birth_date + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })],
    ["Heure de naissance", l.birth_time ? String(l.birth_time).slice(0, 5) : "inconnue"],
    ["Lieu de naissance", [l.place, l.country].filter(Boolean).join(", ") || "–"],
    ["Soleil · Lune · Ascendant", [l.sun, l.moon, l.ascendant].map((x) => (x ? SIGN_FR[x] ?? x : "?")).join(" · ")],
    ["Sujet choisi", CONCERN_FR[l.concern] ?? l.concern ?? "–"],
  ];
  return (
    <>
      <header className="adm-head">
        <div>
          <p className="sub" style={{ margin: "0 0 4px" }}><Link href="/admin/contacts">← Contacts</Link></p>
          <h1>{l.first_name}{test && <small style={{ fontSize: 15 }}> (test, non compté)</small>}</h1>
          <p className="sub">{l.email}</p>
        </div>
        <div className="grow" />
        <form action={markLeadTest}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="on" value={test ? "0" : "1"} />
          <button className="adm-btn adm-ghost">{test ? "Compter de nouveau" : "C'est un test"}</button></form>
      </header>
      <div className="adm-grid">
        <section className="adm-card c6">
          <h2>Réponses au quiz</h2>
          <table><tbody>{rows.map(([k, v]) => <tr key={k}><td style={{ color: "var(--mute)", width: "42%" }}>{k}</td><td>{v}</td></tr>)}</tbody></table>
        </section>
        <section className="adm-card c6">
          <h2>Achats</h2>
          {c.orders.length === 0 ? <p className="adm-empty">Aucune commande avec cet e-mail.</p> : (
            <table><tbody>{c.orders.map((o: any) => (
              <tr key={o.id}><td>{dt(o.paid_at ?? o.created_at)}</td><td>{STATUS[o.status] ?? o.status}{o.utm?.test_order ? " (test)" : ""}</td><td className="num">{eur((o.amount_paid ?? o.amount) / 100)}</td>
                <td>{[o.partner && "partenaire", o.gift && "cadeau"].filter(Boolean).join(", ")}</td></tr>
            ))}</tbody></table>
          )}
          <h2 style={{ marginTop: 22 }}>D'où vient ce contact</h2>
          {utm.length === 0 ? <p className="hint">Arrivé directement (pas de lien suivi).</p> : (
            <table><tbody>{utm.map(([k, v]) => <tr key={k}><td style={{ color: "var(--mute)", width: "42%" }}>{k}</td><td>{String(v)}</td></tr>)}</tbody></table>
          )}
          {c.others.length > 0 && <p className="adm-note">A refait le quiz {c.others.length} autre(s) fois avec le même e-mail.</p>}
        </section>
      </div>
    </>
  );
}
