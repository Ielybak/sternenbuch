import { OWNER } from "@/lib/legal";
import { TODO } from "@/components/Legal";

/** Nom, adresse et e-mail de l'exploitant (réutilisé par toutes les pages légales). */
export default function Owner({ email = true }: { email?: boolean }) {
  return (
    <>
      {OWNER.name}<br />
      {OWNER.street || <TODO>[Anschrift]</TODO>}<br />
      {OWNER.city || <TODO>[PLZ Ort]</TODO>}, {OWNER.country}
      {email && <><br />E-Mail: {OWNER.email ? <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a> : <TODO>[E-Mail]</TODO>}</>}
    </>
  );
}
