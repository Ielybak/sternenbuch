import { greet } from "./validate";

// Gabarits HTML des e-mails transactionnels (allemand, tutoiement, voix de Lena).
const wrap = (inner: string) => `<!doctype html><html lang="de"><body style="margin:0;background:#0E1230;padding:24px 0;font-family:Georgia,serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="560" cellspacing="0" cellpadding="0" style="max-width:560px;width:100%;background:#F7F2E8;border-radius:14px;overflow:hidden">
<tr><td style="background:#0E1230;padding:22px;text-align:center;color:#E2C56B;font-size:22px;letter-spacing:.04em">✦ Lenas Sternenbuch ✦</td></tr>
<tr><td style="padding:28px 30px;color:#1B2140;font-size:16px;line-height:1.6">${inner}</td></tr>
<tr><td style="padding:16px 30px 24px;color:#8B8170;font-size:12px;font-family:Arial,sans-serif;line-height:1.5">
Astrologie dient der Selbstreflexion und Unterhaltung.<br>Impressum und Datenschutz findest du auf unserer Website.</td></tr>
</table></td></tr></table></body></html>`;

const button = (href: string, label: string) =>
  `<p style="text-align:center;margin:26px 0"><a href="${href}" style="background:#D1B059;color:#0E1230;text-decoration:none;padding:14px 28px;border-radius:999px;font-family:Arial,sans-serif;font-weight:bold;display:inline-block">${label}</a></p>`;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function miniProfileEmail(name: string, sun: string, moon: string, asc: string | null, offerUrl: string, anrede?: string) {
  return wrap(`<p>${greet(esc(name), anrede)},</p>
<p>hier ist dein persönliches Sternenprofil, so wie ich es aus dem Moment deiner Geburt berechnet habe:</p>
<table role="presentation" width="100%" style="margin:18px 0;border-collapse:collapse;font-family:Arial,sans-serif;font-size:15px">
<tr><td style="padding:10px;border-bottom:1px solid #E6DCC6;color:#8B8170">Sonne</td><td style="padding:10px;border-bottom:1px solid #E6DCC6"><b>${sun}</b></td></tr>
<tr><td style="padding:10px;border-bottom:1px solid #E6DCC6;color:#8B8170">Mond</td><td style="padding:10px;border-bottom:1px solid #E6DCC6"><b>${moon}</b></td></tr>
${asc ? `<tr><td style="padding:10px;color:#8B8170">Aszendent</td><td style="padding:10px"><b>${asc}</b></td></tr>` : ""}
</table>
<p>Deine Sonne zeigt, wer du bist. Dein Mond zeigt, was du brauchst. ${asc ? "Und dein Aszendent, wie die Welt dich sieht. " : ""}Erst zusammen ergeben sie das ganze Bild.</p>
<p>In deinem Sternenbuch schreibe ich auf ${asc ? "fast 100" : "rund 80"} Seiten auf, was dein Himmel über dich, deine Liebe und dein Jahr 2027 erzählt.</p>
${button(offerUrl, "Mein Sternenbuch ansehen")}
<p>Von Herzen,<br>Lena</p>`);
}

export function giftLinkEmail(name: string, giftUrl: string, anrede?: string) {
  return wrap(`<p>${greet(esc(name), anrede)},</p>
<p>danke, dass du ein Sternenbuch verschenkst. Hier ist dein persönlicher Geschenk-Link:</p>
<p style="background:#EFE6D3;border-radius:10px;padding:14px;font-family:Arial,sans-serif;font-size:15px;word-break:break-all"><b>${esc(giftUrl)}</b></p>
<p>So funktioniert es: Schicke den Link (per WhatsApp, E-Mail oder in einer Karte) an den Menschen, dem du eine Freude machen möchtest. Er oder sie gibt selbst die Geburtsdaten ein und bekommt ein eigenes, persönlich berechnetes Sternenbuch. Der Link funktioniert einmal.</p>
${button(giftUrl, "Geschenk-Link öffnen")}
<p>Solange der Link nicht eingelöst ist, kannst du das Geschenk innerhalb von 14 Tagen widerrufen. Antworte dazu einfach auf diese E-Mail.</p>
<p>Von Herzen,<br>Lena</p>`);
}

/** Bestellbestätigung auf dauerhaftem Datenträger (§ 312f BGB), inkl. Zustimmung zum vorzeitigen Beginn. */
export function orderConfirmationEmail(o: { name: string; anrede?: string; orderId: string; amount: number;
  partner: boolean; gift: boolean; date: string; site: string; hasTime?: boolean }) {
  const eur = (c: number) => (c / 100).toFixed(2).replace(".", ",") + " €";
  const rows = [`Lenas Sternenbuch für ${esc(o.name)} (PDF, ${o.hasTime ? "fast 100" : "rund 80"} Seiten)`]
    .concat(o.partner ? ["Partner-Kapitel"] : [], o.gift ? ["Geschenk-Sternenbuch (Link zum Einlösen)"] : []);
  return wrap(`<p>${greet(esc(o.name), o.anrede)},</p>
<p>danke für deine Bestellung. Hiermit bestätige ich deinen Kauf:</p>
<table role="presentation" width="100%" style="margin:14px 0;border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">
${rows.map((r) => `<tr><td style="padding:8px 0;border-bottom:1px solid #E6DCC6">${r}</td></tr>`).join("")}
<tr><td style="padding:10px 0"><b>Gesamt: ${eur(o.amount)}</b> (inkl. MwSt.) · Bestellnummer ${esc(o.orderId.slice(0, 8))} · ${esc(o.date)}</td></tr>
</table>
<p>Ich schreibe dein Buch jetzt. Es kommt in etwa 10 Minuten per E-Mail.</p>
<p style="font-size:14px;color:#5B5446">Du hast vor dem Kauf ausdrücklich zugestimmt, dass ich vor Ablauf der Widerrufsfrist mit der Erstellung deines digitalen Buches beginne, und bestätigt, dass dein Widerrufsrecht damit erlischt, sobald die Erstellung beginnt (§ 356 Abs. 5 BGB). Unabhängig davon gilt „Lenas Versprechen“ aus den <a href="${o.site}/agb">AGB</a> (Punkt 6). Die Zahlungsquittung schickt dir Stripe separat.</p>
<p>Von Herzen,<br>Lena</p>`);
}
