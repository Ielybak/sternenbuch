// Positions de toutes les planètes pour la roue du ciel du quiz (aperçu ; le livre est calculé par le moteur Python).
import * as Astronomy from "astronomy-engine";
import { preview, signOf, type BirthInput, type Sign } from "./astro";

export type PlanetKey = "sun" | "moon" | "mercury" | "venus" | "mars" | "jupiter" | "saturn" | "uranus" | "neptune" | "pluto" | "node";
export interface PlanetPos { key: PlanetKey; lon: number; sign: Sign; deg: number; }
export interface SkyChart { planets: PlanetPos[]; asc: number | null; mc: number | null; }

const BODIES: [PlanetKey, Astronomy.Body][] = [
  ["mercury", Astronomy.Body.Mercury], ["venus", Astronomy.Body.Venus], ["mars", Astronomy.Body.Mars],
  ["jupiter", Astronomy.Body.Jupiter], ["saturn", Astronomy.Body.Saturn], ["uranus", Astronomy.Body.Uranus],
  ["neptune", Astronomy.Body.Neptune], ["pluto", Astronomy.Body.Pluto],
];
const norm = (x: number) => ((x % 360) + 360) % 360;

export const PLANET_NAME: Record<PlanetKey, string> = {
  sun: "Sonne", moon: "Mond", mercury: "Merkur", venus: "Venus", mars: "Mars", jupiter: "Jupiter",
  saturn: "Saturn", uranus: "Uranus", neptune: "Neptun", pluto: "Pluto", node: "Mondknoten",
};

export function skyChart(input: BirthInput): SkyChart {
  const pv = preview(input);
  const utc = new Date(pv.utc);
  const pos = (key: PlanetKey, lon: number): PlanetPos => ({ key, lon: norm(lon), sign: signOf(lon), deg: Math.floor(norm(lon) % 30) });
  const planets: PlanetPos[] = [pos("sun", pv.sunDeg), pos("moon", pv.moonDeg)];
  for (const [k, b] of BODIES) planets.push(pos(k, Astronomy.Ecliptic(Astronomy.GeoVector(b, utc, true)).elon));
  const T = Astronomy.MakeTime(utc).tt / 36525;
  planets.push(pos("node", 125.04452 - 1934.136261 * T + 0.0020708 * T * T));
  let mc: number | null = null;
  if (pv.ascDeg !== null) {
    const eps = (23.439291 - 0.0130042 * T) * Math.PI / 180;
    const ramc = norm(Astronomy.SiderealTime(utc) * 15 + input.lon) * Math.PI / 180;
    mc = norm(Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) * 180 / Math.PI);
  }
  return { planets, asc: pv.ascDeg, mc };
}
