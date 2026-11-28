// Révélations « teaser » de la page résultat : début lisible, fin floutée. Tirées des vraies positions de la cliente.
import * as Astronomy from "astronomy-engine";
import type { Sign } from "./astro";
import type { SkyChart } from "./chart";

export const ELEMENT: Record<Sign, "Feuer" | "Erde" | "Luft" | "Wasser"> = {
  Widder: "Feuer", Löwe: "Feuer", Schütze: "Feuer", Stier: "Erde", Jungfrau: "Erde", Steinbock: "Erde",
  Zwillinge: "Luft", Waage: "Luft", Wassermann: "Luft", Krebs: "Wasser", Skorpion: "Wasser", Fische: "Wasser",
};

export const IN_SIGN: Record<Sign, string> = {
  Widder: "im Widder", Stier: "im Stier", Zwillinge: "in den Zwillingen", Krebs: "im Krebs", Löwe: "im Löwen",
  Jungfrau: "in der Jungfrau", Waage: "in der Waage", Skorpion: "im Skorpion", Schütze: "im Schützen",
  Steinbock: "im Steinbock", Wassermann: "im Wassermann", Fische: "in den Fischen",
};

// Venus : comment elle aime. [visible, flouté]
const VENUS: Record<Sign, [string, string]> = {
  Widder: ["Mit Venus im Widder verliebst du dich schnell und mit ganzem Herzen. Du brauchst jemanden, der mit deinem Tempo mithält, und genau hier liegt der Grund, warum", "manche Beziehungen nach dem ersten Feuer abkühlen. In deinem Buch zeige ich dir, welcher Partner deine Leidenschaft hält."],
  Stier: ["Mit Venus im Stier liebst du treu, sinnlich und beständig. Sicherheit ist für dich kein Luxus, sondern die Grundlage, und das erklärt, warum", "du manchmal zu lange an etwas festhältst, das dir nicht mehr guttut. In deinem Buch zeige ich dir den Ausweg."],
  Zwillinge: ["Mit Venus in den Zwillingen verliebst du dich zuerst in einen Kopf: in Gespräche, Witz und Neugier. Langeweile ist für dich das größte Gift, und deshalb", "suchst du unbewusst Menschen, die dich fordern. In deinem Buch zeige ich dir, wie daraus Nähe wird."],
  Krebs: ["Mit Venus im Krebs liebst du fürsorglich und tief. Du gibst einem Menschen ein Zuhause, oft mehr, als du selbst zurückbekommst, und genau dieses Muster", "hat mit deiner Kindheit zu tun. In deinem Buch zeige ich dir, wie du dir selbst dieses Zuhause schenkst."],
  Löwe: ["Mit Venus im Löwen liebst du großzügig, warm und loyal. Du willst gesehen und bewundert werden, und wenn das fehlt, passiert etwas, das", "dein Partner oft gar nicht bemerkt. In deinem Buch zeige ich dir, wie du das aussprichst, bevor es weh tut."],
  Jungfrau: ["Mit Venus in der Jungfrau zeigst du Liebe durch Taten: Du kümmerst dich, du denkst mit, du bist verlässlich. Doch gerade weil du so viel gibst,", "fällt es dir schwer, dich einfach lieben zu lassen. In deinem Buch zeige ich dir, woher das kommt."],
  Waage: ["Mit Venus in der Waage ist Harmonie dein Herzenswunsch. Du spürst sofort, was der andere braucht, und gibst es ihm, doch dabei passiert dir immer wieder", "dasselbe: Du verlierst dich selbst ein Stück. In deinem Buch zeige ich dir, wie Liebe im Gleichgewicht aussieht."],
  Skorpion: ["Mit Venus im Skorpion liebst du ganz oder gar nicht. Oberflächliche Beziehungen langweilen dich, und Vertrauen ist dein höchstes Gut, deshalb", "reagierst du auf kleinste Zeichen von Verrat so stark. In deinem Buch zeige ich dir, was dein Herz wirklich schützt."],
  Schütze: ["Mit Venus im Schützen brauchst du in der Liebe Freiheit, Abenteuer und einen Menschen, mit dem du wachsen kannst. Enge macht dich unruhig, und genau das", "verstehen viele Partner falsch. In deinem Buch zeige ich dir, welche Verbindung dir beides schenkt."],
  Steinbock: ["Mit Venus im Steinbock liebst du ernsthaft und verantwortungsvoll. Du öffnest dich langsam, aber wenn, dann für immer, und deshalb", "fühlt sich eine Enttäuschung für dich so viel schwerer an als für andere. In deinem Buch zeige ich dir, warum."],
  Wassermann: ["Mit Venus im Wassermann brauchst du einen Partner, der auch dein bester Freund ist. Du liebst auf deine ganz eigene Art, und das führt dazu, dass", "andere deine Zuneigung manchmal nicht erkennen. In deinem Buch zeige ich dir, wie du sie sichtbar machst."],
  Fische: ["Mit Venus in den Fischen liebst du hingebungsvoll und romantisch. Du siehst in Menschen das Beste, manchmal mehr, als sie zeigen, und genau das", "ist der Grund für die Enttäuschungen, die dich geprägt haben. In deinem Buch zeige ich dir, wie du dich schützt, ohne hart zu werden."],
};

// Saturne : sa leçon de vie.
const SATURN: Record<Sign, [string, string]> = {
  Widder: ["Dein Saturn im Widder zeigt eine Lebensaufgabe: Du lernst, für dich selbst einzustehen, ohne dich zu entschuldigen. Viele Frauen mit dieser Stellung erleben um die fünfzig einen Wendepunkt, an dem", "sie endlich aufhören, sich klein zu machen. In deinem Buch lese ich, wann das bei dir war oder sein wird."],
  Stier: ["Dein Saturn im Stier zeigt eine Lebensaufgabe rund um Sicherheit und Selbstwert. Du hast früh gelernt, dass man sich alles erarbeiten muss, doch der eigentliche Schlüssel", "liegt woanders. In deinem Buch zeige ich dir, wo dein Wert wirklich herkommt."],
  Zwillinge: ["Dein Saturn in den Zwillingen zeigt eine Lebensaufgabe rund um deine Stimme. Vielleicht hattest du lange das Gefühl, nicht gehört zu werden, und genau daraus", "ist eine stille Stärke gewachsen, die du heute nutzen darfst. In deinem Buch zeige ich dir, wie."],
  Krebs: ["Dein Saturn im Krebs zeigt eine Lebensaufgabe rund um Familie und Geborgenheit. Du hast früh Verantwortung für andere übernommen, und das hat eine Spur hinterlassen, die", "bis heute beeinflusst, wie du Nähe zulässt. In deinem Buch zeige ich dir, wie du sie heilst."],
  Löwe: ["Dein Saturn im Löwen zeigt eine Lebensaufgabe rund um Anerkennung. Du hast oft mehr geleistet als andere, ohne gefeiert zu werden, und genau dieses Gefühl", "will dir etwas Wichtiges sagen. In deinem Buch zeige ich dir, wie du dir selbst Bühne gibst."],
  Jungfrau: ["Dein Saturn in der Jungfrau zeigt eine Lebensaufgabe rund um Perfektion. Du bist dir selbst gegenüber oft strenger als jedem anderen Menschen, und das hat einen Ursprung,", "den die wenigsten kennen. In deinem Buch zeige ich dir, wie du milder mit dir wirst."],
  Waage: ["Dein Saturn in der Waage zeigt eine Lebensaufgabe rund um Beziehungen. Partnerschaften waren für dich nie leicht oder selbstverständlich, und das ist kein Zufall, denn", "gerade hier wartet deine größte Reife. In deinem Buch zeige ich dir, was das für deine Liebe bedeutet."],
  Skorpion: ["Dein Saturn im Skorpion zeigt eine Lebensaufgabe rund um Vertrauen und Loslassen. Du hast Dinge erlebt, über die du selten sprichst, und genau daraus", "ist eine Kraft entstanden, die andere in dir spüren. In deinem Buch zeige ich dir, wie du sie bewusst nutzt."],
  Schütze: ["Dein Saturn im Schützen zeigt eine Lebensaufgabe rund um Sinn und Glauben. Du suchst schon lange nach deiner eigenen Wahrheit, und die zweite Lebenshälfte", "bringt dir Antworten, die du in jungen Jahren nicht finden konntest. In deinem Buch zeige ich dir, welche."],
  Steinbock: ["Dein Saturn im Steinbock zeigt eine Lebensaufgabe rund um Verantwortung. Du warst oft die Starke, auf die sich alle verlassen, doch irgendwann", "darf auch jemand für dich stark sein. In deinem Buch zeige ich dir, wann diese Zeit beginnt."],
  Wassermann: ["Dein Saturn im Wassermann zeigt eine Lebensaufgabe rund um Zugehörigkeit. Du hast dich oft ein wenig anders gefühlt als die Menschen um dich herum, und genau das", "ist dein Geschenk, nicht dein Fehler. In deinem Buch zeige ich dir, wo du hingehörst."],
  Fische: ["Dein Saturn in den Fischen zeigt eine Lebensaufgabe rund um Grenzen. Du fühlst so viel mit, dass du manchmal die Last anderer trägst, und das kostet dich", "mehr Kraft, als du zugibst. In deinem Buch zeige ich dir, wie du dich schützt."],
};

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

/** Mois de 2027 où Jupiter forme un aspect harmonieux (conjonction, sextile, trigone) au Soleil natal. */
function jupiterMonths(sunLon: number): number[] {
  const out: number[] = [];
  for (let m = 0; m < 12; m++) {
    const lon = Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Jupiter, new Date(Date.UTC(2027, m, 15)), true)).elon;
    const d = Math.abs(((lon - sunLon + 540) % 360) - 180);
    if ([0, 60, 120].some((a) => Math.abs(d - a) <= 7)) out.push(m);
  }
  return out;
}

export interface Teaser { title: string; visible: string; hidden: string; }

export function teasers(chart: SkyChart): Teaser[] {
  const p = (k: string) => chart.planets.find((x) => x.key === k)!;
  const venus = p("venus"), saturn = p("saturn"), sun = p("sun");
  const months = jupiterMonths(sun.lon);
  const year: Teaser = months.length
    ? { title: "Dein Glücksfenster 2027",
        visible: `Zwischen ${MONTHS[months[0]]} und ${MONTHS[months[months.length - 1]]} 2027 steht Jupiter, der Planet des Glücks, in einem harmonischen Winkel zu deiner Sonne. Solche Phasen gibt es nur alle paar Jahre, und in dieser Zeit`,
        hidden: "öffnen sich Türen, die lange verschlossen waren. In deinem Buch zeige ich dir Monat für Monat, wofür du sie nutzen kannst." }
    : { title: "Dein Jahr 2027",
        visible: "2027 ist für dich ein Jahr der inneren Ordnung. Jupiter und Saturn fordern dich auf, Altes abzuschließen, und im Herbst beginnt eine Phase, in der",
        hidden: "du die Früchte dieser Arbeit erntest. In deinem Buch zeige ich dir Monat für Monat, worauf du achten darfst." };
  return [
    { title: `Deine Venus ${IN_SIGN[venus.sign]}`, visible: VENUS[venus.sign][0], hidden: VENUS[venus.sign][1] },
    { title: `Dein Saturn ${IN_SIGN[saturn.sign]}`, visible: SATURN[saturn.sign][0], hidden: SATURN[saturn.sign][1] },
    year,
  ];
}
