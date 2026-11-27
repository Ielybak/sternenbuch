import type { Sign } from "./astro";

// Trois traits par signe solaire, affichés dans le premier aperçu (écran 5).
export const SUN_TRAITS: Record<Sign, [string, string, string]> = {
  Widder: ["Mutig und direkt", "Du gehst voran, wenn andere zögern", "Ungeduldig mit Halbherzigkeit"],
  Stier: ["Treu und beständig", "Du schaffst Geborgenheit für andere", "Du lässt dich nicht drängen"],
  Zwillinge: ["Neugierig und wortgewandt", "Du bringst Menschen ins Gespräch", "Langeweile ist dein größter Feind"],
  Krebs: ["Fürsorglich und intuitiv", "Du spürst, was andere brauchen", "Du schützt dein Herz gut"],
  Löwe: ["Warmherzig und stolz", "Du lässt andere aufblühen", "Du willst gesehen werden, zu Recht"],
  Jungfrau: ["Klug und hilfsbereit", "Du siehst, was verbessert werden kann", "Du bist strenger zu dir als zu anderen"],
  Waage: ["Charmant und harmoniebedürftig", "Du baust Brücken zwischen Menschen", "Nein sagen fällt dir schwer"],
  Skorpion: ["Tief und leidenschaftlich", "Du durchschaust jede Fassade", "Du vergibst, aber vergisst nicht"],
  Schütze: ["Optimistisch und freiheitsliebend", "Du schenkst anderen Hoffnung", "Enge erträgst du schlecht"],
  Steinbock: ["Verlässlich und ehrgeizig", "Du trägst Verantwortung, wenn es darauf ankommt", "Du zeigst Gefühle erst spät"],
  Wassermann: ["Unabhängig und originell", "Du denkst weiter als andere", "Nähe braucht bei dir Freiraum"],
  Fische: ["Einfühlsam und träumerisch", "Du fühlst mit, wo andere wegsehen", "Grenzen ziehen ist deine Lektion"],
};

// Une phrase pour la Lune et l'Ascendant (aperçu et e-mail du mini-profil).
export const MOON_LINE: Record<Sign, string> = {
  Widder: "Deine Gefühle sind spontan und ehrlich.",
  Stier: "Du brauchst Ruhe, Genuss und Verlässlichkeit.",
  Zwillinge: "Du verarbeitest Gefühle, indem du darüber sprichst.",
  Krebs: "Dein Zuhause ist dein Herzensort.",
  Löwe: "Du blühst auf, wenn man dich wertschätzt.",
  Jungfrau: "Ordnung im Außen bringt dir Frieden im Inneren.",
  Waage: "Harmonie ist für dich ein Grundbedürfnis.",
  Skorpion: "Du fühlst alles, intensiv und tief.",
  Schütze: "Du brauchst Weite, um dich geborgen zu fühlen.",
  Steinbock: "Du zeigst Gefühle erst, wenn du vertraust.",
  Wassermann: "Du brauchst Nähe, die dir Luft lässt.",
  Fische: "Du nimmst die Stimmungen anderer wie ein Schwamm auf.",
};

export const ASC_LINE: Record<Sign, string> = {
  Widder: "Man erlebt dich als energisch und direkt.",
  Stier: "Man erlebt dich als ruhig und bodenständig.",
  Zwillinge: "Man erlebt dich als lebhaft und kommunikativ.",
  Krebs: "Man erlebt dich als warm und zurückhaltend.",
  Löwe: "Man erlebt dich als strahlend und selbstbewusst.",
  Jungfrau: "Man erlebt dich als aufmerksam und gepflegt.",
  Waage: "Man erlebt dich als charmant und elegant.",
  Skorpion: "Man erlebt dich als geheimnisvoll und intensiv.",
  Schütze: "Man erlebt dich als offen und begeisterungsfähig.",
  Steinbock: "Man erlebt dich als seriös und souverän.",
  Wassermann: "Man erlebt dich als freundlich und besonders.",
  Fische: "Man erlebt dich als sanft und verträumt.",
};

export const SIGN_GLYPH: Record<Sign, string> = {
  Widder: "♈", Stier: "♉", Zwillinge: "♊", Krebs: "♋", Löwe: "♌", Jungfrau: "♍",
  Waage: "♎", Skorpion: "♏", Schütze: "♐", Steinbock: "♑", Wassermann: "♒", Fische: "♓",
};

export const CONCERNS = [
  { key: "liebe", label: "Die Liebe", hint: "Eine Beziehung, ein Mensch, eine Trennung" },
  { key: "familie", label: "Meine Familie", hint: "Kinder, Eltern, Zusammenhalt" },
  { key: "neuanfang", label: "Ein Neuanfang", hint: "Beruf, Lebensphase, Veränderung" },
  { key: "ich", label: "Ich selbst", hint: "Selbstwert, innere Ruhe" },
] as const;
export type ConcernKey = (typeof CONCERNS)[number]["key"];

// Trois promesses du livre selon la préoccupation (page d'offre).
export const CONCERN_TEASERS: Record<ConcernKey, [string, string, string]> = {
  liebe: ["Wie du liebst und was du in einer Beziehung wirklich brauchst",
          "Welche Muster sich in deinem Liebesleben wiederholen und warum",
          "Was 2027 für dein Herz bereithält, Monat für Monat"],
  familie: ["Was deine Herkunft dir mitgegeben hat, Stärken und Lasten",
            "Wie du Nähe und Abgrenzung in der Familie in Balance bringst",
            "Welche Zeiten 2027 für Versöhnung und Neubeginn günstig sind"],
  neuanfang: ["Wo deine ungenutzten Talente liegen",
              "Was dich bisher zurückgehalten hat und wie du es löst",
              "Wann 2027 der Rückenwind für deinen Neuanfang weht"],
  ich: ["Wer du unter all deinen Rollen wirklich bist",
        "Was dir Kraft gibt und was sie dir raubt",
        "Wie du 2027 mehr bei dir selbst ankommst"],
};
