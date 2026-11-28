// Prix en centimes (EUR, TTC). Validés par Yanis le 28/11 : 19,99 € / +9,99 € (cadeau 14,99 € proposé par Claude, à confirmer).
export const OFFER = {
  book: { name: "Lenas Sternenbuch (PDF, ca. 60 Seiten)", amount: 1999 },
  partner: { name: "Partner-Kapitel: Ihr zwei im Horoskop", amount: 999 },
  gift: { name: "Ein zweites Sternenbuch zum Verschenken", amount: 1499 },
  currency: "eur",
} as const;

// Promotion Black Friday : vraie date de fin (heure de Berlin), le prix revient seul à 19,99 € ensuite, côté site ET côté paiement.
// Référence barrée = prix le plus bas pratiqué depuis le lancement (< 30 jours), conforme PAngV §11.
export const PROMO = {
  label: "Black Friday",
  until: "2026-11-30T23:59:59+01:00",
  untilText: "Montag, 30. November, 23:59 Uhr",
  book: 1499,
};
export const promoActive = (now: number = Date.now()) => now < Date.parse(PROMO.until);
export const bookPrice = (now?: number) => (promoActive(now) ? PROMO.book : OFFER.book.amount);
export const promoPercent = () => Math.round((1 - PROMO.book / OFFER.book.amount) * 100);

export const euro = (cents: number) =>
  (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
