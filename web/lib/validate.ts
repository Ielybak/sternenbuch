import { CONCERNS, type ConcernKey } from "./content";

export interface BirthData { firstName: string; date: string; time: string | null; place: { name: string; country: string; lat: number; lon: number } }

const DATE = /^(19|20)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function cleanName(s: unknown): string | null {
  if (typeof s !== "string") return null;
  const t = s.trim().replace(/\s+/g, " ");
  return t.length >= 1 && t.length <= 40 && /^[\p{L}\p{M}' .-]+$/u.test(t) ? t : null;
}
export function cleanBirth(b: any): BirthData | null {
  const firstName = cleanName(b?.firstName);
  if (!firstName || typeof b?.date !== "string" || !DATE.test(b.date)) return null;
  const time = b.time == null ? null : TIME.test(b.time) ? b.time : undefined;
  if (time === undefined) return null;
  const p = b.place;
  if (!p || typeof p.lat !== "number" || typeof p.lon !== "number" || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) return null;
  return { firstName, date: b.date, time, place: { name: String(p.name || "").slice(0, 80), country: String(p.country || "").slice(0, 60), lat: p.lat, lon: p.lon } };
}
export function cleanConcern(c: unknown): ConcernKey {
  return (CONCERNS.find((x) => x.key === c)?.key ?? "ich") as ConcernKey;
}
import { validEmail } from "./email";
export const isEmail = (e: unknown): e is string => validEmail(e);
export const isUuid = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
