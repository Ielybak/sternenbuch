import Legal from "@/components/Legal";
import Owner from "@/components/Owner";
import { OWNER } from "@/lib/legal";

export const metadata = { title: "Impressum · Lenas Sternenbuch" };

export default function Page() {
  return (
    <Legal title="Impressum">
      <p>Angaben gemäß § 5 DDG</p>
      <p><Owner /></p>
      <p>{OWNER.form}<br />{OWNER.register}</p>
    </Legal>
  );
}
