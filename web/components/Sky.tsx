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

function coverStars(): [number, number, number, number][] {
  let s = 11; const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  return Array.from({ length: 80 }, () => { const x = 8 + r() * 132, y = 8 + r() * 194; const c = Math.abs(x - 74) < 46 && y > 60 && y < 148;
    return [x, y, .18 + r() * .42, c ? .18 + r() * .2 : .3 + r() * .6]; });
}
const COVER_STARS = coverStars();

/**
 * Couverture du livre (identique à la page 1 du PDF, voir engine/sternenbuch/cover.py).
 * Ciel nocturne, cadre doré à ornements, roue du ciel personnelle au centre, prénom et Grand Trio.
 */
export function BookCover({ name, sun, moon, asc, chart, birth, width = 220, flat = false }:
  { name?: string; sun?: Sign; moon?: Sign; asc?: Sign | null; chart?: SkyChart | null; birth?: string; width?: number; flat?: boolean }) {
  const big3 = sun ? [`SONNE ${sun.toUpperCase()}`, moon && `MOND ${moon.toUpperCase()}`, asc && `ASZENDENT ${asc.toUpperCase()}`].filter(Boolean).join("  ·  ") : "";
  const nameSize = !name ? 0 : name.length > 12 ? 10.5 : name.length > 8 ? 12.5 : 14;
  const svg = (
    <svg viewBox="0 0 148 210" className="book-front" aria-label={`Buchcover: Lenas Sternenbuch${name ? ` für ${name}` : ""}`}>
      <defs>
        <radialGradient id="bc-bg" cx="50%" cy="46%" r="78%"><stop offset="0" stopColor="#2A3274" /><stop offset=".5" stopColor="#141A44" /><stop offset="1" stopColor="#080B22" /></radialGradient>
        <radialGradient id="bc-neb" cx="50%" cy="100%" r="70%"><stop offset="0" stopColor="#7A3F6E" stopOpacity=".55" /><stop offset="1" stopColor="#7A3F6E" stopOpacity="0" /></radialGradient>
        <radialGradient id="bc-aura" cx="50%" cy="50%" r="50%"><stop offset=".55" stopColor="#E9CF8A" stopOpacity=".16" /><stop offset="1" stopColor="#E9CF8A" stopOpacity="0" /></radialGradient>
        <linearGradient id="bc-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F6E2A2" /><stop offset=".5" stopColor="#D7B566" /><stop offset="1" stopColor="#AE8640" /></linearGradient>
      </defs>
      <rect width="148" height="210" fill="url(#bc-bg)" />
      <rect width="148" height="210" fill="url(#bc-neb)" />
      {COVER_STARS.map(([x, y, r, o], i) => <circle key={i} cx={x} cy={y} r={r} fill="#F6EEDC" opacity={o} />)}
      {[[22, 70, 2.4], [128, 64, 2], [24, 150, 1.8], [126, 142, 2.6]].map(([x, y, r], i) => <path key={i} d={star4(x, y, r)} fill="#E9CF8A" opacity=".85" />)}
      {/* cadre */}
      <rect x="6" y="6" width="136" height="198" fill="none" stroke="url(#bc-gold)" strokeWidth=".7" />
      <rect x="8.6" y="8.6" width="130.8" height="192.8" fill="none" stroke="url(#bc-gold)" strokeWidth=".25" />
      {[[8.6, 8.6], [139.4, 8.6], [8.6, 201.4], [139.4, 201.4]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="2.6" fill="#0C1030" stroke="url(#bc-gold)" strokeWidth=".35" /><path d={star4(x, y, 2)} fill="url(#bc-gold)" /></g>)}
      <path d={star4(74, 8.6, 1.6)} fill="url(#bc-gold)" /><path d={star4(74, 201.4, 1.6)} fill="url(#bc-gold)" />
      {/* titre */}
      <text x="74" y="21" textAnchor="middle" fill="#D9B866" fontSize="3.3" letterSpacing="1.05" fontFamily="var(--sans)">DEIN PERSÖNLICHES GEBURTSHOROSKOP</text>
      <text x="74" y="35" textAnchor="middle" fill="url(#bc-gold)" fontSize="11" fontStyle="italic" fontFamily="var(--serif)" fontWeight="500">Lenas</text>
      <text x="74" y="49" textAnchor="middle" fill="url(#bc-gold)" fontSize="13" letterSpacing="1.6" fontFamily="var(--serif)" fontWeight="600">STERNENBUCH</text>
      <line x1="56" y1="55.5" x2="69" y2="55.5" stroke="url(#bc-gold)" strokeWidth=".3" /><line x1="79" y1="55.5" x2="92" y2="55.5" stroke="url(#bc-gold)" strokeWidth=".3" />
      <path d={star4(74, 55.5, 1.7)} fill="url(#bc-gold)" />
      {/* roue du ciel personnelle */}
      <circle cx="74" cy="103" r="47" fill="url(#bc-aura)" />
      <circle cx="74" cy="103" r="41.5" fill="none" stroke="url(#bc-gold)" strokeWidth=".3" strokeDasharray=".4 1.2" />
      {chart ? (
        <g transform={`translate(${74 - 150 * (38 / 146)} ${103 - 150 * (38 / 146)}) scale(${38 / 146})`}><Wheel chart={chart} size={300} gold="#E5C77E" line="rgba(229,199,126,.4)" /></g>
      ) : (
        <g><circle cx="74" cy="103" r="38" fill="none" stroke="url(#bc-gold)" strokeWidth=".6" /><circle cx="74" cy="103" r="31.5" fill="none" stroke="url(#bc-gold)" strokeWidth=".3" />
          {SIGNS.map((g, i) => { const a = ((i * 30 + 15) * Math.PI) / 180; return <Glyph key={g} k={g} x={74 + 34.8 * Math.cos(a)} y={103 - 34.8 * Math.sin(a)} size={4} fill="#E5C77E" opacity={.75} />; })}
          {sun && <Glyph k={sun} x={74} y={103} size={26} fill="url(#bc-gold)" />}</g>
      )}
      {/* dédicace */}
      {name ? <>
        <text x="74" y="157" textAnchor="middle" fill="#F3EBDD" opacity=".75" fontSize="5.4" fontStyle="italic" fontFamily="var(--serif)">geschrieben für</text>
        <text x="74" y={157 + 4 + nameSize * .85} textAnchor="middle" fill="#F7EFDF" fontSize={nameSize} fontStyle="italic" fontFamily="var(--serif)" fontWeight="500">{name}</text>
      </> : <rect x="49" y="165" width="50" height="1.6" rx=".8" fill="#F3EBDD" opacity=".22" />}
      {big3 && <text x="74" y="184" textAnchor="middle" fill="#D9B866" fontSize="3" letterSpacing=".55" fontFamily="var(--sans)">{big3}</text>}
      {birth && <text x="74" y="189.5" textAnchor="middle" fill="#F3EBDD" opacity=".6" fontSize="2.9" letterSpacing=".4" fontFamily="var(--sans)">{birth.toUpperCase()}</text>}
      <text x="74" y="197.6" textAnchor="middle" fill="#D9B866" opacity=".75" fontSize="2.5" letterSpacing=".9" fontFamily="var(--sans)">LENA · STERNZEICHEN &amp; LIEBE</text>
    </svg>
  );
  if (flat) return <div style={{ width }} translate="no">{svg}</div>;
  return (
    <div className="book3d" style={{ width }} translate="no">
      <div className="book3d-inner">{svg}</div>
    </div>
  );
}
