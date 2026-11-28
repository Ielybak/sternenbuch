// Données de l'exploitant (Kbis). L'adresse et l'e-mail restent à confirmer par Yanis avant publication.
export const OWNER = {
  name: "Yanis Hachemi",
  form: "Einzelunternehmer (micro-entreprise nach französischem Recht)",
  street: process.env.NEXT_PUBLIC_OWNER_STREET || "",
  city: process.env.NEXT_PUBLIC_OWNER_CITY || "",
  country: "Frankreich",
  register: "Handelsregister (RCS) Bobigny, Nr. 991 940 529",
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
};
