// Prix en centimes (EUR, TTC). Validés par Yanis le 28/11 : 19,99 € / +9,99 € (cadeau 14,99 € proposé par Claude, à confirmer).
export const OFFER = {
  book: { name: "Lenas Sternenbuch (PDF, ca. 70 Seiten)", amount: 1999 },
  partner: { name: "Partner-Kapitel: Ihr zwei im Horoskop", amount: 999 },
  gift: { name: "Ein zweites Sternenbuch zum Verschenken", amount: 1499 },
  currency: "eur",
} as const;

export const euro = (cents: number) =>
  (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
