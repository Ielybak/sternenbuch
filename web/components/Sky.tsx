// Glyphes, roue du ciel et couverture du livre en 3D (SVG, aucun rendu emoji).
import { GLYPHS, UPM } from "@/lib/glyphs";
import { SIGNS, type Sign } from "@/lib/astro";
import type { SkyChart, PlanetKey } from "@/lib/chart";

export function Glyph({ k, x, y, size, fill = "currentColor", opacity = 1 }: { k: string; x: number; y: number; size: number; fill?: string; opacity?: number }) {
  const g = GLYPHS[k];
  if (!g) return null;
  const s = size / UPM;
  return <path d={g.d} fill={fill} fillOpacity={opacity} transform={`translate(${x - g.cx * s} ${y + g.cy * s}) scale(${s} ${-s})`} />;
}

export function SignIcon({ sign, size = 28, className }: { sign: Sign; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <Glyph k={sign} x={20} y={20} size={30} />
    </svg>
  );
}

const ASPECTS: [number, number, string][] = [[0, 7, "c"], [60, 5, "h"], [90, 6, "t"], [120, 7, "h"], [180, 7, "t"]];
const ORDER: PlanetKey[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "node"];

/** Roue du ciel. `reveal` = nombre de planètes déjà posées (animation du calcul). */
export function Wheel({ chart, size = 300, reveal = 99, gold = "#D9B866", line = "rgba(217,184,102,.32)", showAspects = true }:
  { chart: SkyChart; size?: number; reveal?: number; gold?: string; line?: string; showAspects?: boolean }) {
  const c = 150, R1 = 146, R2 = 122, R3 = 98, RP = 84;
  const start = chart.asc ?? 0; // l'Ascendant à gauche, sinon 0° Bélier
  const ang = (lon: number) => ((180 + (lon - start)) * Math.PI) / 180;
  const pt = (lon: number, r: number) => [c + r * Math.cos(ang(lon)), c - r * Math.sin(ang(lon))];
  const planets = ORDER.map((k) => chart.planets.find((p) => p.key === k)!).filter(Boolean);
  // écarte les glyphes trop proches
  const sorted = [...planets].sort((a, b) => a.lon - b.lon);
  const place = new Map<string, number>();
  let prev = -999;
  for (const p of sorted) { const v = Math.max(p.lon, prev + 9); place.set(p.key, v); prev = v; }
  const shown = new Set(planets.slice(0, reveal).map((p) => p.key));
  const aspects: [number, number, string][] = [];
  if (showAspects && reveal >= planets.length) {
    const main = planets.filter((p) => p.key !== "node");
    for (let i = 0; i < main.length; i++) for (let j = i + 1; j < main.length; j++) {
      const d = Math.abs(((main[i].lon - main[j].lon + 540) % 360) - 180);
      const a = ASPECTS.find(([deg, orb]) => Math.abs(d - deg) <= orb && deg !== 0);
      if (a) aspects.push([main[i].lon, main[j].lon, a[2]]);
    }
  }
  return (
    <svg viewBox="0 0 300 300" width={size} height={size} className="wheel" aria-label="Deine Geburtsgrafik">
      <circle cx={c} cy={c} r={R1} fill="none" stroke={gold} strokeWidth=".8" />
      <circle cx={c} cy={c} r={R2} fill="none" stroke={gold} strokeWidth=".6" opacity=".7" />
      <circle cx={c} cy={c} r={R3} fill="none" stroke={line} strokeWidth=".6" />
      {SIGNS.map((s, i) => {
        const [x1, y1] = pt(i * 30, R2), [x2, y2] = pt(i * 30, R1), [gx, gy] = pt(i * 30 + 15, (R1 + R2) / 2);
        return <g key={s}><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={gold} strokeWidth=".6" opacity=".7" /><Glyph k={s} x={gx} y={gy} size={13} fill={gold} /></g>;
      })}
      {Array.from({ length: 72 }, (_, i) => { const [x1, y1] = pt(i * 5, R2), [x2, y2] = pt(i * 5, R2 - (i % 2 ? 3 : 5)); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={gold} strokeWidth=".4" opacity=".6" />; })}
      {chart.asc !== null && (() => { const [x1, y1] = pt(chart.asc, R3), [x2, y2] = pt(chart.asc + 180, R3); return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={gold} strokeWidth=".7" opacity=".6" />; })()}
      {aspects.map(([a, b, k], i) => { const [x1, y1] = pt(a, R3 - 4), [x2, y2] = pt(b, R3 - 4);
        return <line key={i} className="asp" x1={x1} y1={y1} x2={x2} y2={y2} stroke={k === "t" ? "#C98B8B" : gold} strokeWidth=".6" opacity=".55" />; })}
      {planets.map((p) => {
        if (!shown.has(p.key)) return null;
        const [tx, ty] = pt(p.lon, R2), [tx2, ty2] = pt(p.lon, R2 - 6), [gx, gy] = pt(place.get(p.key)!, RP + 22);
        return <g key={p.key} className="pl"><line x1={tx} y1={ty} x2={tx2} y2={ty2} stroke={gold} strokeWidth="1" /><Glyph k={p.key} x={gx} y={gy} size={14} fill="#F3EBDD" /></g>;
      })}
    </svg>
  );
}

// Petite étoile à 4 branches (ornements de couverture), coordonnées en mm (viewBox 148 x 210 = A5).
export const star4 = (x: number, y: number, r: number) =>
  `M${x} ${y - r}L${x + r * .22} ${y - r * .22}L${x + r} ${y}L${x + r * .22} ${y + r * .22}L${x} ${y + r}L${x - r * .22} ${y + r * .22}L${x - r} ${y}L${x - r * .22} ${y - r * .22}Z`;

// Filet Art nouveau : deux volutes en coup de fouet autour d'une étoile, pour titres et séparations.
export function Ornament({ width = 140, className = "ornament" }: { width?: number; className?: string }) {
  return (
    <svg className={className} width={width} viewBox="0 0 140 20" aria-hidden fill="none" stroke="currentColor" strokeLinecap="round">
      <path d="M58 10 C48 10 44 3 36 5 C30 6.5 31 13 36 12.5 C39 12.2 39 9 37 8.6" strokeWidth=".9" />
      <path d="M82 10 C92 10 96 3 104 5 C110 6.5 109 13 104 12.5 C101 12.2 101 9 103 8.6" strokeWidth=".9" />
      <path d="M36 12.5 C26 15 14 10 4 10" strokeWidth=".6" opacity=".7" /><path d="M104 12.5 C114 15 126 10 136 10" strokeWidth=".6" opacity=".7" />
      <path d={star4(70, 10, 5.2)} fill="currentColor" stroke="none" />
      <circle cx="61" cy="10" r=".9" fill="currentColor" stroke="none" /><circle cx="79" cy="10" r=".9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Couverture du livre (identique à la page 1 du PDF, voir engine/sternenbuch/cover.py).
 * Cadre Art nouveau (public/art/cover-bg.jpg), roue du ciel personnelle dans le médaillon, prénom et Grand Trio.
 */
export function BookCover({ name, sun, moon, asc, chart, birth, width = 220, flat = false }:
  { name?: string; sun?: Sign; moon?: Sign; asc?: Sign | null; chart?: SkyChart | null; birth?: string; width?: number; flat?: boolean }) {
  const big3 = sun ? [`SONNE ${sun.toUpperCase()}`, moon && `MOND ${moon.toUpperCase()}`, asc && `ASZENDENT ${asc.toUpperCase()}`].filter(Boolean).join("  ·  ") : "";
  const nameSize = !name ? 0 : name.length > 12 ? 8.6 : name.length > 8 ? 10 : 11.5;
  // Fond Art nouveau (Gemini, choisi par Yanis) ; zones mesurées sur l'image : titre y 24-50, médaillon centre (74;104,3) r 40,7, dédicace y 154-180.
  const svg = (
    <svg viewBox="0 0 148 210" className="book-front" aria-label={`Buchcover: Lenas Sternenbuch${name ? ` für ${name}` : ""}`}>
      <defs>
        <linearGradient id="bc-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F6E2A2" /><stop offset=".5" stopColor="#DDBB6C" /><stop offset="1" stopColor="#B58C45" /></linearGradient>
        <radialGradient id="bc-aura" cx="50%" cy="50%" r="50%"><stop offset=".6" stopColor="#E9CF8A" stopOpacity=".10" /><stop offset="1" stopColor="#E9CF8A" stopOpacity="0" /></radialGradient>
      </defs>
      <image href="/art/cover-bg.jpg" x="0" y="0" width="148" height="210" preserveAspectRatio="none" />
      {/* titre, dans l'arche */}
      <text x="74" y="31.5" textAnchor="middle" fill="url(#bc-gold)" fontSize="9.5" fontStyle="italic" fontFamily="var(--serif)" fontWeight="500">Lenas</text>
      <text x="74" y="42.6" textAnchor="middle" fill="url(#bc-gold)" fontSize="11.4" letterSpacing="1.1" fontFamily="var(--serif)" fontWeight="600">STERNENBUCH</text>
      <text x="74" y="48.6" textAnchor="middle" fill="#E3C98C" fontSize="2.75" letterSpacing=".85" fontFamily="var(--sans)">DEIN PERSÖNLICHES GEBURTSHOROSKOP</text>
      {/* roue du ciel personnelle, dans le médaillon */}
      <circle cx="74" cy="104.3" r="40" fill="url(#bc-aura)" />
      {chart ? (
        <g transform={`translate(${74 - 150 * (37.5 / 146)} ${104.3 - 150 * (37.5 / 146)}) scale(${37.5 / 146})`}><Wheel chart={chart} size={300} gold="#E8CB84" line="rgba(232,203,132,.42)" /></g>
      ) : (
        <g><circle cx="74" cy="104.3" r="36" fill="none" stroke="#D9B866" strokeWidth=".5" /><circle cx="74" cy="104.3" r="29.5" fill="none" stroke="#D9B866" strokeWidth=".3" />
          {SIGNS.map((g, i) => { const a = ((i * 30 + 15) * Math.PI) / 180; return <Glyph key={g} k={g} x={74 + 32.8 * Math.cos(a)} y={104.3 - 32.8 * Math.sin(a)} size={4} fill="#E5C77E" opacity={.8} />; })}
          {sun && <Glyph k={sun} x={74} y={104.3} size={24} fill="url(#bc-gold)" />}</g>
      )}
      {/* dédicace */}
      {name ? <>
        <text x="74" y="160.2" textAnchor="middle" fill="#F3EBDD" opacity=".78" fontSize="4.5" fontStyle="italic" fontFamily="var(--serif)">geschrieben für</text>
        <text x="74" y={160.6 + nameSize * .78} textAnchor="middle" fill="#F7EFDF" fontSize={nameSize} fontStyle="italic" fontFamily="var(--serif)" fontWeight="500">{name}</text>
      </> : <rect x="52" y="166" width="44" height="1.4" rx=".7" fill="#F3EBDD" opacity=".22" />}
      {big3 && <text x="74" y="174.6" textAnchor="middle" fill="#E3C98C" fontSize="2.7" letterSpacing=".32" fontFamily="var(--sans)">{big3}</text>}
      {birth && <text x="74" y="179" textAnchor="middle" fill="#F3EBDD" opacity=".62" fontSize="2.6" letterSpacing=".35" fontFamily="var(--sans)">{birth.toUpperCase()}</text>}
    </svg>
  );
  if (flat) return <div style={{ width }} translate="no">{svg}</div>;
  return (
    <div className="book3d" style={{ width }} translate="no">
      <div className="book3d-inner">{svg}</div>
    </div>
  );
}
