// Prix en centimes (EUR, TTC). À confirmer par Yanis : 27 € / +12 € / +19 €.
export const OFFER = {
  book: { name: "Lenas Sternenbuch (PDF, ca. 70 Seiten)", amount: 2700 },
  partner: { name: "Partner-Kapitel: Ihr zwei im Horoskop", amount: 1200 },
  gift: { name: "Ein zweites Sternenbuch zum Verschenken", amount: 1900 },
  currency: "eur",
} as const;

export const euro = (cents: number) =>
  (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
