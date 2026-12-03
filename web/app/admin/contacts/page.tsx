import Link from "next/link";
import { loadContacts } from "@/lib/admin";
import { dt, eur, PageHead, periodOf } from "../ui";
import { markLeadTest } from "../actions";

export const dynamic = "force-dynamic";

export const SIGN_FR: Record<string, string> = { aries: "Bélier", taurus: "Taureau", gemini: "Gémeaux", cancer: "Cancer", leo: "Lion", virgo: "Vierge", libra: "Balance", scorpio: "Scorpion", sagittarius: "Sagittaire", capricorn: "Capricorne", aquarius: "Verseau", pisces: "Poissons", Widder: "Bélier", Stier: "Taureau", Zwillinge: "Gémeaux", Krebs: "Cancer", "Löwe": "Lion", Jungfrau: "Vierge", Waage: "Balance", Skorpion: "Scorpion", "Schütze": "Sagittaire", Steinbock: "Capricorne", Wassermann: "Verseau", Fische: "Poissons" };
export const CONCERN_FR: Record<string, string> = { love: "amour", career: "travail", self: "soi-même", money: "argent", family: "famille", health: "santé", purpose: "sens de la vie", liebe: "l'amour", familie: "la famille", neuanfang: "un nouveau départ", ich: "soi-même", jahr: "l'année à venir" };

export default async function Contacts({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const days = periodOf((await searchParams).p);
  const r = await loadContacts(days);
  if (r.error) return <p className="adm-err">{r.error}</p>;
  const list = r.contacts;
  const real = list.filter((c) => !c.test);
  return (
    <>
      <PageHead title="Contacts" path="/admin/contacts" days={days}
        sub={`${real.length} personne(s) ont terminé le quiz et donné leur e-mail${list.length > real.length ? ` (+ ${list.length - real.length} test(s) non comptés)` : ""}. Clique sur un contact pour tout voir.`} />
      <div className="adm-grid">
        <section className="adm-card c12">
          {list.length === 0 ? <p className="adm-empty">Aucun contact sur la période.</p> : (
            <div className="adm-scroll"><table>
              <thead><tr><th>Date</th><th>Prénom</th><th>E-mail</th><th>Signe</th><th>Sujet choisi</th><th>Newsletter</th><th>Venu de</th><th>A acheté</th><th></th></tr></thead>
              <tbody>{list.map((c) => (
                <tr key={c.id} className={c.test ? "muted" : ""}>
                  <td>{dt(c.created_at)}</td>
                  <td><Link href={`/admin/contacts/${c.id}`} style={{ fontWeight: 600 }}>{c.first_name}</Link>{c.test && <small> (test)</small>}</td>
                  <td>{c.email}</td>
                  <td>{c.sun ? SIGN_FR[c.sun] ?? c.sun : "–"}</td>
                  <td>{CONCERN_FR[c.concern] ?? c.concern ?? "–"}</td>
                  <td>{c.newsletter ? "oui" : "non"}</td>
                  <td>{c.utm?.utm_source ?? "direct"}</td>
                  <td>{c.orders.length ? <span className="adm-status good">{eur(c.orders.reduce((s: number, o: any) => s + (o.amount_paid ?? o.amount) / 100, 0))}</span> : <span className="adm-status off">non</span>}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <Link href={`/admin/contacts/${c.id}`} className="adm-btn adm-ghost small">Voir</Link>{" "}
                    <form action={markLeadTest} style={{ display: "inline" }}>
                      <input type="hidden" name="id" value={c.id} /><input type="hidden" name="on" value={c.test ? "0" : "1"} />
                      <button className="adm-btn adm-ghost small" title={c.test ? "Compter de nouveau ce contact" : "Ne plus compter ce contact dans les statistiques"}>{c.test ? "Compter" : "C'est un test"}</button>
                    </form>
                  </td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <p className="adm-note">« C'est un test » retire le contact des chiffres (il reste visible ici, grisé). Les données sont réservées au suivi du business (RGPD) : ne pas les exporter ailleurs.</p>
        </section>
      </div>
    </>
  );
}
