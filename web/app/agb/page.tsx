import Legal from "@/components/Legal";
import { OWNER } from "@/lib/legal";

export const metadata = { title: "AGB · Lenas Sternenbuch" };

export default function Page() {
  return (
    <Legal title="Allgemeine Geschäftsbedingungen">
      <h2>1. Geltungsbereich</h2>
      <p>Diese AGB gelten für alle Bestellungen über diese Website zwischen Verbraucherinnen und Verbrauchern und {OWNER.name} („wir“, siehe <a href="/impressum">Impressum</a>).</p>
      <h2>2. Leistung</h2>
      <p>Wir erstellen ein persönliches astrologisches Buch („Sternenbuch“) als PDF-Datei. Grundlage sind die von dir angegebenen Geburtsdaten. Das Horoskop wird astronomisch berechnet, die Texte werden mit Unterstützung künstlicher Intelligenz verfasst. Das Sternenbuch dient der Selbstreflexion und Unterhaltung und stellt keine Beratung im medizinischen, psychologischen, rechtlichen oder finanziellen Sinn dar. Es enthält keine Zusicherung zukünftiger Ereignisse.</p>
      <h2>3. Vertragsschluss und Zahlung</h2>
      <p>Mit Klick auf die Zahlungsschaltfläche gibst du eine verbindliche Bestellung ab. Die Zahlungsabwicklung erfolgt über Stripe. Bei Bestellungen über Stripe Managed Payments tritt Link (ein Dienst von Stripe) als Verkäufer der Zahlung gegenüber dir auf („Merchant of Record“), stellt dir Beleg und Rechnung aus und führt die anfallende Umsatzsteuer ab. Alle Preise verstehen sich inklusive gesetzlicher Umsatzsteuer.</p>
      <h2>4. Lieferung</h2>
      <p>Das Sternenbuch wird in der Regel innerhalb von 10 bis 15 Minuten nach Zahlungseingang an die angegebene E-Mail-Adresse gesendet. Bei technischen Störungen kann es länger dauern.</p>
      <h2>5. Widerrufsrecht</h2>
      <p>Es gilt die <a href="/widerruf">Widerrufsbelehrung</a>. Bei digitalen Inhalten erlischt das Widerrufsrecht, wenn du ausdrücklich zugestimmt hast, dass wir vor Ablauf der Widerrufsfrist mit der Erstellung beginnen, und deine Kenntnis davon bestätigt hast.</p>
      <h2>6. Lenas Versprechen</h2>
      <p>Unabhängig vom gesetzlichen Widerrufsrecht erstatten wir dir freiwillig den Kaufpreis, wenn du uns innerhalb von 14 Tagen nach Erhalt schreibst, dass du dich in deinem Sternenbuch nicht wiedererkennst.</p>
      <h2>7. Nutzungsrechte</h2>
      <p>Das Sternenbuch ist für deinen persönlichen Gebrauch bestimmt. Eine gewerbliche Weitergabe ist nicht gestattet.</p>
      <h2>8. Schlussbestimmungen</h2>
      <p>Es gilt französisches Recht unter Ausschluss des UN-Kaufrechts. Zwingende Verbraucherschutzvorschriften deines Wohnsitzstaates bleiben unberührt.</p>
    </Legal>
  );
}
