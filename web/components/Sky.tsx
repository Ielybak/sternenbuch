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

/** Couverture du livre en 3D avec la carte du ciel de la cliente en médaillon. */
export function BookCover({ name, sun, moon, chart, width = 220 }: { name?: string; sun?: Sign; moon?: Sign; chart?: SkyChart | null; width?: number }) {
  return (
    <div className="book3d" style={{ width }} translate="no">
      <div className="book3d-inner">
        <svg viewBox="0 0 148 210" className="book-front" aria-label={`Buchcover: Lenas Sternenbuch${name ? ` für ${name}` : ""}`}>
          <defs>
            <radialGradient id="bc-bg" cx="50%" cy="40%" r="75%"><stop offset="0" stopColor="#25306A" /><stop offset=".6" stopColor="#121838" /><stop offset="1" stopColor="#0A0E26" /></radialGradient>
            <linearGradient id="bc-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F1D88E" /><stop offset=".5" stopColor="#D2AE5C" /><stop offset="1" stopColor="#A9823A" /></linearGradient>
            <clipPath id="bc-med"><circle cx="74" cy="100" r="34" /></clipPath>
          </defs>
          <rect width="148" height="210" fill="url(#bc-bg)" />
          {STARS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#F3EBDD" opacity={r > .5 ? .8 : .45} />)}
          <rect x="7" y="7" width="134" height="196" fill="none" stroke="url(#bc-gold)" strokeWidth=".7" />
          <rect x="9.5" y="9.5" width="129" height="191" fill="none" stroke="url(#bc-gold)" strokeWidth=".3" />
          <text x="74" y="24" textAnchor="middle" fill="#D9B866" fontSize="3.7" letterSpacing=".9" fontFamily="var(--sans)">DEIN PERSÖNLICHES GEBURTSHOROSKOP</text>
          <text x="74" y="44" textAnchor="middle" fill="url(#bc-gold)" fontSize="17" fontFamily="var(--serif)" fontWeight="600">Lenas</text>
          <text x="74" y="60" textAnchor="middle" fill="url(#bc-gold)" fontSize="17" fontFamily="var(--serif)" fontWeight="600">Sternenbuch</text>
          <circle cx="74" cy="100" r="36.5" fill="none" stroke="url(#bc-gold)" strokeWidth=".8" />
          {chart ? (
            <g clipPath="url(#bc-med)"><g transform="translate(40 66) scale(.2267)"><Wheel chart={chart} size={300} showAspects={false} gold="#EBD08A" /></g></g>
          ) : sun ? <Glyph k={sun} x={74} y={100} size={30} fill="url(#bc-gold)" /> : null}
          {name ? <text x="74" y="160" textAnchor="middle" fill="#F3EBDD" fontSize="13" fontStyle="italic" fontFamily="var(--serif)">für {name}</text>
            : <rect x="49" y="153" width="50" height="2" rx="1" fill="#F3EBDD" opacity=".25" />}
          {sun && <text x="74" y="174" textAnchor="middle" fill="#D9B866" fontSize="4.4" letterSpacing=".8" fontFamily="var(--sans)">
            {`SONNE ${sun.toUpperCase()}${moon ? ` · MOND ${moon.toUpperCase()}` : ""}`}</text>}
        </svg>
      </div>
    </div>
  );
}

const STARS: [number, number, number][] = [[18, 32, .4], [130, 28, .5], [24, 140, .35], [126, 150, .45], [40, 190, .3], [110, 186, .55], [14, 80, .3], [136, 92, .35], [60, 14, .3], [96, 72, .25], [30, 112, .5], [118, 120, .3], [70, 196, .35], [88, 140, .25]];
