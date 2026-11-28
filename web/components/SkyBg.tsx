"use client";
// Fond animé du site. 4 variantes à tester : ?bg=a|b|c|d (mémorisé), un petit sélecteur apparaît alors en bas à gauche.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Glyph } from "@/components/Sky";
import { SIGNS } from "@/lib/astro";

export type BgVariant = "a" | "b" | "c" | "d" | "j";
export const DEFAULT_BG: BgVariant = "j";
const LABEL: Record<BgVariant, string> = { a: "Sternbilder", b: "Tierkreis", c: "Nachthimmel", d: "Symbole", j: "Jugendstil" };

// pseudo-aléatoire déterministe (même rendu serveur et client)
function rng(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
type Star = { x: number; y: number; r: number; o: number; d: number; t: number; gold: boolean };
function stars(n: number, seed: number): Star[] {
  const r = rng(seed);
  return Array.from({ length: n }, () => {
    const big = r() > 0.88;
    return { x: r() * 100, y: r() * 100, r: big ? 1.6 + r() * 0.9 : 0.6 + r() * 0.8, o: big ? 0.8 : 0.3 + r() * 0.45,
      d: r() * 6, t: 3 + r() * 5, gold: r() > 0.8 };
  });
}
const FIELD = stars(90, 7);
const DENSE = stars(150, 21);

function StarField({ list, twinkle = true }: { list: Star[]; twinkle?: boolean }) {
  return (
    <>
      {list.map((s, i) => (
        <i key={i} className={`bg-star${twinkle && s.r > 1 ? " tw" : ""}`}
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.r * 2, height: s.r * 2, opacity: s.o,
            background: s.gold ? "#E9CF8A" : "#F6F0E4", boxShadow: s.r > 1.5 ? `0 0 ${s.r * 4}px ${s.gold ? "rgba(233,207,138,.8)" : "rgba(246,240,228,.7)"}` : undefined,
            animationDelay: `${s.d}s`, animationDuration: `${s.t}s` }} />
      ))}
    </>
  );
}

// Constellations réelles, coordonnées normalisées 0-100.
const CONST: { name: string; pts: [number, number][]; lines: [number, number][] }[] = [
  { name: "Großer Wagen", pts: [[0, 30], [18, 26], [32, 34], [46, 40], [52, 62], [76, 64], [80, 42]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
  { name: "Kassiopeia", pts: [[0, 22], [22, 54], [42, 34], [64, 58], [88, 24]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { name: "Leier", pts: [[48, 0], [38, 30], [62, 32], [34, 72], [58, 74]], lines: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4]] },
  { name: "Orion", pts: [[18, 16], [66, 20], [36, 50], [44, 48], [52, 46], [26, 88], [70, 84], [42, 2]], lines: [[7, 0], [7, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]] },
  { name: "Schwan", pts: [[50, 0], [50, 42], [50, 100], [8, 34], [92, 50]], lines: [[0, 1], [1, 2], [3, 1], [1, 4]] },
];
const CONST_POS = ["c-tl", "c-tr", "c-ml", "c-br", "c-bl"];

function Constellation({ c, cls }: { c: (typeof CONST)[number]; cls: string }) {
  return (
    <svg className={`bg-const ${cls}`} viewBox="-6 -6 112 112" aria-hidden>
      {c.lines.map(([a, b], i) => <line key={i} x1={c.pts[a][0]} y1={c.pts[a][1]} x2={c.pts[b][0]} y2={c.pts[b][1]} stroke="#D9B866" strokeWidth=".5" strokeOpacity=".45" />)}
      {c.pts.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="3.2" fill="#E9CF8A" opacity=".12" /><circle className="cst" cx={x} cy={y} r="1.3" fill="#F6EBD0" style={{ animationDelay: `${i * 0.7}s` }} /></g>)}
    </svg>
  );
}

function ZodiacWheel() {
  const c = 500;
  const pt = (deg: number, r: number) => [c + r * Math.cos((deg * Math.PI) / 180), c - r * Math.sin((deg * Math.PI) / 180)];
  const chords: [number, number][] = [[12, 132], [132, 252], [252, 12], [70, 190], [190, 310], [310, 70], [40, 220]];
  return (
    <svg className="bg-wheel" viewBox="0 0 1000 1000" aria-hidden>
      <g fill="none" stroke="#D9B866">
        <circle cx={c} cy={c} r="492" strokeWidth="1.4" /><circle cx={c} cy={c} r="482" strokeWidth=".6" />
        <circle cx={c} cy={c} r="410" strokeWidth="1.2" /><circle cx={c} cy={c} r="330" strokeWidth=".6" />
        <circle cx={c} cy={c} r="120" strokeWidth=".6" />
      </g>
      {Array.from({ length: 72 }, (_, i) => { const [x1, y1] = pt(i * 5, 410), [x2, y2] = pt(i * 5, i % 6 === 0 ? 482 : 425); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#D9B866" strokeWidth={i % 6 === 0 ? 1.2 : .6} />; })}
      {SIGNS.map((s, i) => { const [x, y] = pt(i * 30 + 15, 446); return <Glyph key={s} k={s} x={x} y={y} size={46} fill="#D9B866" />; })}
      {chords.map(([a, b], i) => { const [x1, y1] = pt(a, 330), [x2, y2] = pt(b, 330); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#D9B866" strokeWidth=".8" />; })}
    </svg>
  );
}

const FLOAT: { k: string; x: number; y: number; s: number; o: number; d: number }[] = [
  { k: "moon", x: 8, y: 9, s: 46, o: .22, d: 0 }, { k: "Löwe", x: 84, y: 14, s: 40, o: .16, d: 2 }, { k: "venus", x: 90, y: 42, s: 34, o: .2, d: 4 },
  { k: "Fische", x: 6, y: 38, s: 36, o: .14, d: 1 }, { k: "sun", x: 14, y: 70, s: 44, o: .18, d: 3 }, { k: "Waage", x: 86, y: 74, s: 38, o: .15, d: 5 },
  { k: "jupiter", x: 50, y: 4, s: 28, o: .14, d: 2.5 }, { k: "Skorpion", x: 30, y: 92, s: 32, o: .13, d: 1.5 }, { k: "mercury", x: 70, y: 93, s: 30, o: .15, d: 3.5 },
  { k: "Krebs", x: 94, y: 58, s: 28, o: .12, d: 6 }, { k: "saturn", x: 4, y: 55, s: 30, o: .14, d: 4.5 }, { k: "Zwillinge", x: 62, y: 20, s: 24, o: .1, d: 7 },
];

function Layer({ v }: { v: BgVariant }) {
  if (v === "j") return (
    <>
      <div className="bg-art mob" /><div className="bg-art desk" /><div className="bg-veil" />
      <StarField list={FIELD} />
    </>
  );
  if (v === "a") return (
    <>
      <div className="bg-glow g-top" />
      <StarField list={FIELD} />
      {CONST.map((c, i) => <Constellation key={c.name} c={c} cls={CONST_POS[i]} />)}
    </>
  );
  if (v === "b") return (
    <>
      <div className="bg-glow g-top" />
      <StarField list={FIELD} />
      <div className="bg-wheel-wrap"><ZodiacWheel /></div>
    </>
  );
  if (v === "c") return (
    <>
      <div className="bg-neb n1" /><div className="bg-neb n2" /><div className="bg-neb n3" />
      <div className="bg-milky" />
      <StarField list={DENSE} />
      <svg className="bg-moon" viewBox="0 0 100 100" aria-hidden>
        <defs>
          <radialGradient id="mg" cx="40%" cy="38%" r="70%"><stop offset="0" stopColor="#FFF7E6" /><stop offset=".7" stopColor="#EADBB8" /><stop offset="1" stopColor="#CDB98E" /></radialGradient>
          <mask id="mm"><rect width="100" height="100" fill="#fff" /><circle cx="64" cy="40" r="38" fill="#000" /></mask>
        </defs>
        <circle cx="50" cy="50" r="40" fill="url(#mg)" mask="url(#mm)" />
      </svg>
      <i className="bg-shoot" />
    </>
  );
  return (
    <>
      <div className="bg-glow g-top" />
      <StarField list={FIELD} />
      <div className="bg-planet p-rose" /><div className="bg-planet p-blue" />
      <svg className="bg-saturn" viewBox="0 0 120 70" aria-hidden>
        <defs><radialGradient id="sg" cx="40%" cy="35%" r="70%"><stop offset="0" stopColor="#F1D9A4" /><stop offset="1" stopColor="#8E6E3A" /></radialGradient></defs>
        <path d="M4 38 A56 13 0 0 1 116 38" fill="none" stroke="#D9B866" strokeWidth="2" opacity=".45" transform="rotate(-14 60 38)" />
        <circle cx="60" cy="38" r="22" fill="url(#sg)" />
        <path d="M4 38 A56 13 0 0 0 116 38" fill="none" stroke="#E7CC8C" strokeWidth="2.4" opacity=".85" transform="rotate(-14 60 38)" />
      </svg>
      {FLOAT.map((f, i) => (
        <svg key={i} className="bg-float" viewBox="0 0 40 40" style={{ left: `${f.x}%`, top: `${f.y}%`, width: f.s, height: f.s, animationDelay: `-${f.d}s`, animationDuration: `${12 + (i % 5) * 3}s` }} aria-hidden>
          <Glyph k={f.k} x={20} y={20} size={30} fill="#D9B866" opacity={f.o * 3.4} />
        </svg>
      ))}
    </>
  );
}

export default function SkyBg() {
  const [v, setV] = useState<BgVariant>(DEFAULT_BG);
  const [test, setTest] = useState(false);
  // pages longues (résultat, offre, caisse, légal) : sur mobile le cadre ne reste pas fixe derrière le texte, seule l'arche du haut défile avec la page
  const long = usePathname() !== "/";
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get("bg");
      if (q && /^[abcdj]$/.test(q)) { localStorage.setItem("sb-bg", q); localStorage.setItem("sb-bgtest", "1"); }
      const saved = localStorage.getItem("sb-bg");
      if (saved && /^[abcdj]$/.test(saved)) setV(saved as BgVariant);
      setTest(localStorage.getItem("sb-bgtest") === "1");
    } catch { /* stockage indisponible */ }
  }, []);
  const pick = (x: BgVariant) => { setV(x); try { localStorage.setItem("sb-bg", x); } catch { /* */ } };
  const close = () => { setTest(false); try { localStorage.removeItem("sb-bgtest"); localStorage.removeItem("sb-bg"); } catch { /* */ } setV(DEFAULT_BG); };
  return (
    <>
      <div className={`skybg bg-${v}${long ? " long" : ""}`} aria-hidden><Layer v={v} /></div>
      {v === "j" && long && <div className="page-art" aria-hidden />}
      {test && (
        <div className="bg-switch" translate="no">
          {(["j", "a", "b", "c", "d"] as BgVariant[]).map((x) => (
            <button key={x} className={x === v ? "on" : ""} onClick={() => pick(x)} title={LABEL[x]}>{x.toUpperCase()}</button>
          ))}
          <span>{LABEL[v]}</span>
          <button onClick={close} aria-label="Schließen">×</button>
        </div>
      )}
    </>
  );
}
