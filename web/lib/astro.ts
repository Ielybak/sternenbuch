// Aperçu du thème pour le quiz (Soleil, Lune, Ascendant). Le livre, lui, est calculé par le moteur Python.
import * as Astronomy from "astronomy-engine";
import tzlookup from "@photostructure/tz-lookup";

export const SIGNS = ["Widder", "Stier", "Zwillinge", "Krebs", "Löwe", "Jungfrau",
  "Waage", "Skorpion", "Schütze", "Steinbock", "Wassermann", "Fische"] as const;
export type Sign = (typeof SIGNS)[number];
export const ELEMENTS = ["Feuer", "Erde", "Luft", "Wasser"] as const;

export interface BirthInput { date: string; time: string | null; lat: number; lon: number; }
export interface Preview { sun: Sign; moon: Sign; asc: Sign | null; tz: string; utc: string;
  sunDeg: number; moonDeg: number; ascDeg: number | null; }

const norm = (x: number) => ((x % 360) + 360) % 360;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Décalage (minutes) du fuseau `tz` à l'instant `d`, heure d'été historique comprise. */
function tzOffsetMinutes(d: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric",
    month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return (asUtc - d.getTime()) / 60000;
}

/** Heure locale (murale) d'un lieu → instant UTC. */
export function localToUtc(date: string, time: string, tz: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let t = guess - tzOffsetMinutes(new Date(guess), tz) * 60000;
  t = guess - tzOffsetMinutes(new Date(t), tz) * 60000; // 2e passe pour les changements d'heure
  return new Date(t);
}

export const signOf = (lon: number): Sign => SIGNS[Math.floor(norm(lon) / 30)];

export function preview(input: BirthInput): Preview {
  const tz = tzlookup(input.lat, input.lon);
  const utc = localToUtc(input.date, input.time ?? "12:00", tz);
  const sunDeg = Astronomy.SunPosition(utc).elon;
  const moonDeg = Astronomy.EclipticGeoMoon(utc).lon;
  let ascDeg: number | null = null;
  if (input.time) {
    const T = (Astronomy.MakeTime(utc).tt) / 36525;
    const eps = rad(23.439291 - 0.0130042 * T);
    const ramc = rad(norm(Astronomy.SiderealTime(utc) * 15 + input.lon));
    const phi = rad(input.lat);
    ascDeg = norm(deg(Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps)))));
  }
  return { sun: signOf(sunDeg), moon: signOf(moonDeg), asc: ascDeg === null ? null : signOf(ascDeg), tz,
    utc: utc.toISOString(), sunDeg, moonDeg, ascDeg };
}

/** Signe solaire approximatif d'après la date seule (pour l'écran 1). */
export function sunSignFromDate(date: string): Sign {
  return signOf(Astronomy.SunPosition(new Date(date + "T12:00:00Z")).elon);
}
