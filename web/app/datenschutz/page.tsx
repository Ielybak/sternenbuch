import Legal from "@/components/Legal";
import Owner from "@/components/Owner";

export const metadata = { title: "Datenschutz · Lenas Sternenbuch" };

export default function Page() {
  return (
    <Legal title="Datenschutzerklärung">
      <h2>1. Verantwortlicher</h2>
      <p><Owner /></p>
      <h2>2. Welche Daten wir verarbeiten und warum</h2>
      <p><b>Fragebogen:</b> Vorname, Geburtsdatum, Geburtszeit, Geburtsort und dein Herzensthema, um dein Horoskop zu berechnen und dein Sternenbuch zu erstellen (Art. 6 Abs. 1 lit. b DSGVO). <b>E-Mail-Adresse:</b> um dir dein Sternenprofil und dein Buch zu senden (Art. 6 Abs. 1 lit. b DSGVO). <b>Sternenpost (Newsletter):</b> nur mit deiner Einwilligung und nach Bestätigung per E-Mail (Double-Opt-in, Art. 6 Abs. 1 lit. a DSGVO). Du kannst dich jederzeit abmelden.</p>
      <h2>3. Dienstleister</h2>
      <ul>
        <li>Vercel Inc. (Hosting der Website)</li>
        <li>Supabase Inc. (Datenbank und Speicherung der PDF-Dateien)</li>
        <li>Stripe Payments Europe Ltd. und Link (Zahlungsabwicklung, bei Managed Payments als Verkäufer der Zahlung)</li>
        <li>Sendinblue GmbH / Brevo (E-Mail-Versand)</li>
        <li>Anthropic PBC (Texterstellung aus deinen Horoskopdaten; übermittelt werden Vorname und Horoskop, keine E-Mail-Adresse)</li>
        <li>GitHub Inc. (automatische Erstellung des PDF)</li>
        <li>Open-Meteo (Ortssuche; es wird nur der eingegebene Ortsname übermittelt)</li>
      </ul>
      <p>Bei Dienstleistern außerhalb der EU erfolgt die Übermittlung auf Grundlage von Standardvertragsklauseln bzw. des EU-US Data Privacy Framework.</p>
      <h2>4. Cookies und Messung</h2>
      <p>Technisch notwendige Speicherung (dein Fragebogen-Fortschritt im Browser) erfolgt ohne Einwilligung. TikTok-Pixel und Meta-Pixel werden nur geladen, wenn du im Cookie-Hinweis zustimmst (Art. 6 Abs. 1 lit. a DSGVO, § 25 TDDDG). Du kannst die Einwilligung widerrufen, indem du die Website-Daten in deinem Browser löschst.</p>
      <p>Zusätzlich zählen wir anonym, wie viele Besuche es gibt und welche Schritte (Fragebogen, Angebot, Kasse) erreicht werden, und über welchen Link (z. B. TikTok oder YouTube) jemand gekommen ist. Dafür wird nichts auf deinem Gerät gespeichert und keine IP-Adresse aufbewahrt; es wird nur eine zufällige Kennung pro geöffnetem Tab verwendet, die beim Neuladen verfällt. Rechtsgrundlage ist unser berechtigtes Interesse an der Verbesserung des Angebots (Art. 6 Abs. 1 lit. f DSGVO). Die Daten werden in unserer Datenbank bei Supabase (Frankfurt) gespeichert.</p>
      <h2>5. Speicherdauer</h2>
      <p>Bestelldaten bewahren wir entsprechend den gesetzlichen Aufbewahrungspflichten auf. Fragebogendaten ohne Bestellung löschen wir nach 12 Monaten.</p>
      <h2>6. Deine Rechte</h2>
      <p>Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch sowie auf Beschwerde bei einer Datenschutzaufsichtsbehörde (in Frankreich: CNIL). Schreib uns einfach eine E-Mail.</p>
    </Legal>
  );
}
