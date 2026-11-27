import Legal, { TODO } from "@/components/Legal";

export const metadata = { title: "Impressum · Lenas Sternenbuch" };

export default function Page() {
  return (
    <Legal title="Impressum">
      <p>Angaben gemäß § 5 DDG</p>
      <p><TODO>[Vor- und Nachname]</TODO><br />Lenas Sternenbuch (Einzelunternehmen, micro-entreprise)<br />
        <TODO>[Straße und Hausnummer]</TODO><br /><TODO>[PLZ Ort]</TODO>, Frankreich</p>
      <p>SIRET: <TODO>[SIRET]</TODO></p>
      <p>Kontakt: <TODO>[E-Mail-Adresse]</TODO></p>
      <p>Umsatzsteuer: <TODO>[USt-IdNr. oder „Kleinunternehmer, TVA non applicable, art. 293 B du CGI“]</TODO></p>
      <h2>Verantwortlich für den Inhalt</h2>
      <p><TODO>[Vor- und Nachname, Anschrift wie oben]</TODO></p>
      <h2>Hinweis zu Lena</h2>
      <p>Lena ist eine KI-Figur. Die Inhalte dieser Website und der Sternenbücher werden mit Unterstützung künstlicher Intelligenz erstellt. Astrologie dient der Selbstreflexion und Unterhaltung.</p>
      <h2>Verbraucherstreitbeilegung</h2>
      <p>Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
    </Legal>
  );
}
