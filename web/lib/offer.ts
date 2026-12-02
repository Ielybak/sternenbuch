// Prix en centimes (EUR, TTC). Validés par Yanis le 28/11 : 19,99 € ; partenaire +4,99 € (28/11 soir) (cadeau 14,99 € proposé par Claude, à confirmer).
export const OFFER = {
  book: { name: "Lenas Sternenbuch (PDF, 80 bis 100 Seiten)", amount: 2999 }, // prix normal à partir du 1er/12 (choix de Yanis 28/11)
  partner: { name: "Partner-Kapitel: Ihr zwei im Horoskop", amount: 499 },
  gift: { name: "Ein zweites Sternenbuch zum Verschenken", amount: 1499 },
  currency: "eur",
} as const;

// Nombre de pages réel (livre de Yanis, 2/12 : 98 p. avec heure de naissance). Sans heure, les chapitres
// Aszendent + Häuser (≈ 18 p.) disparaissent : environ 80 p. Ne jamais annoncer plus que ce que le client reçoit.
export const pagesLabel = (hasTime?: boolean | null) => (hasTime ? "fast 100 Seiten" : "rund 80 Seiten");

// Promotions datées (heure de Berlin). Hors promotion, le prix est réellement 29,99 € (site ET paiement).
// Jamais de prix barré (PAngV §11 : le prix de référence barré doit être le plus bas des 30 derniers jours).
// On annonce seulement le prix futur (« ab 25.12. 29,99 € »), ce qui n'est vrai que si ce prix s'applique ensuite.
export interface Promo { label: string; from: string; until: string; untilShort: string; nextFrom: string; book: number }
export const PROMOS: Promo[] = [
  { label: "Black Friday", from: "2026-11-01T00:00:00+01:00", until: "2026-11-30T23:59:59+01:00", untilShort: "30.11.", nextFrom: "1.12.", book: 1499 },
  { label: "Weihnachtsangebot", from: "2026-12-01T00:00:00+01:00", until: "2026-12-24T23:59:59+01:00", untilShort: "24.12.", nextFrom: "25.12.", book: 1499 },
];
export const currentPromo = (now: number = Date.now()): Promo | null =>
  PROMOS.find((p) => now >= Date.parse(p.from) && now <= Date.parse(p.until)) ?? null;
export const promoActive = (now?: number) => currentPromo(now) !== null;
export const bookPrice = (now?: number) => currentPromo(now)?.book ?? OFFER.book.amount;

// Prix test (commande à 0,99 €) : code secret dans la variable d'environnement serveur TEST_PROMO_CODE.
export const TEST_PRICE = 99;

export const euro = (cents: number) =>
  (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
