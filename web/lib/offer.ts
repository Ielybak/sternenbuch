// Prix en centimes (EUR, TTC). Validés par Yanis le 28/11 : 19,99 € ; partenaire +4,99 € (28/11 soir) (cadeau 14,99 € proposé par Claude, à confirmer).
export const OFFER = {
  book: { name: "Lenas Sternenbuch (PDF, ca. 60 Seiten)", amount: 2999 }, // prix normal à partir du 1er/12 (choix de Yanis 28/11)
  partner: { name: "Partner-Kapitel: Ihr zwei im Horoskop", amount: 499 },
  gift: { name: "Ein zweites Sternenbuch zum Verschenken", amount: 1499 },
  currency: "eur",
} as const;

// Promotion Black Friday : vraie date de fin (heure de Berlin). Ensuite le prix passe réellement à 29,99 € (site ET paiement).
// Prix barré = 19,99 €, seul prix pratiqué depuis le lancement, donc le plus bas des 30 derniers jours (PAngV §11).
// Le 29,99 € n'est jamais barré : il est annoncé comme prix futur (« ab 1. Dezember »), ce qui n'est vrai que s'il est appliqué.
export const PROMO = {
  label: "Black Friday",
  until: "2026-11-30T23:59:59+01:00",
  untilText: "Montag, 30. November, 23:59 Uhr",
  book: 1499,
  ref: 1999,
  nextText: "ab 1. Dezember",
};
export const promoActive = (now: number = Date.now()) => now < Date.parse(PROMO.until);
export const bookPrice = (now?: number) => (promoActive(now) ? PROMO.book : OFFER.book.amount);
export const promoPercent = () => Math.round((1 - PROMO.book / PROMO.ref) * 100);

export const euro = (cents: number) =>
  (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
