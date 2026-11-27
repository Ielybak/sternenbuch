import Legal, { TODO } from "@/components/Legal";

export const metadata = { title: "Widerrufsbelehrung · Lenas Sternenbuch" };

export default function Page() {
  return (
    <Legal title="Widerrufsbelehrung">
      <h2>Widerrufsrecht</h2>
      <p>Du hast das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen. Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag des Vertragsabschlusses.</p>
      <p>Um dein Widerrufsrecht auszuüben, musst du uns (<TODO>[Name, Anschrift, E-Mail]</TODO>) mittels einer eindeutigen Erklärung (z. B. per E-Mail) über deinen Entschluss, diesen Vertrag zu widerrufen, informieren. Zur Wahrung der Widerrufsfrist reicht es aus, dass du die Mitteilung vor Ablauf der Frist absendest.</p>
      <h2>Folgen des Widerrufs</h2>
      <p>Wenn du diesen Vertrag widerrufst, erstatten wir dir alle Zahlungen unverzüglich und spätestens binnen vierzehn Tagen ab dem Tag, an dem die Mitteilung über deinen Widerruf bei uns eingegangen ist, über dasselbe Zahlungsmittel.</p>
      <h2>Vorzeitiges Erlöschen des Widerrufsrechts</h2>
      <p>Das Widerrufsrecht erlischt bei einem Vertrag über die Lieferung von nicht auf einem körperlichen Datenträger befindlichen digitalen Inhalten, wenn wir mit der Ausführung des Vertrags begonnen haben, nachdem du ausdrücklich zugestimmt hast, dass wir vor Ablauf der Widerrufsfrist mit der Ausführung beginnen, und du deine Kenntnis davon bestätigt hast, dass du durch deine Zustimmung mit Beginn der Ausführung dein Widerrufsrecht verlierst.</p>
      <h2>Muster-Widerrufsformular</h2>
      <p>An <TODO>[Name, Anschrift, E-Mail]</TODO>: Hiermit widerrufe(n) ich/wir den von mir/uns abgeschlossenen Vertrag über die Erstellung des folgenden digitalen Inhalts (*): Bestellt am (*): Name: Anschrift: Datum: (*) Unzutreffendes streichen.</p>
    </Legal>
  );
}
