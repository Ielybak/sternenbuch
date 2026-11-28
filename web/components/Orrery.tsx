"use client";
// Planétarium animé de l'écran « ton signe » : orbites, planètes, signes qui défilent puis le signe solaire révélé.
import { useEffect, useState } from "react";
import { Glyph } from "@/components/Sky";
import { SIGNS, type Sign } from "@/lib/astro";

const C = 160;
const pt = (deg: number, r: number) => [C + r * Math.cos((deg * Math.PI) / 180), C - r * Math.sin((deg * Math.PI) / 180)];

export default function Orrery({ sign, revealed, size = 280 }: { sign: Sign; revealed: boolean; size?: number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (revealed) return;
    const t = setInterval(() => setI((x) => (x + 1) % 12), 140);
    return () => clearInterval(t);
  }, [revealed]);
  const shown = revealed ? sign : SIGNS[i];
  const si = SIGNS.indexOf(sign);
  return (
    <svg className={`orrery${revealed ? " done" : ""}`} viewBox="0 0 320 320" width={size} height={size} aria-hidden>
      <defs>
        <radialGradient id="or-core" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#3A3170" stopOpacity=".95" /><stop offset=".55" stopColor="#1C1A48" stopOpacity=".8" /><stop offset="1" stopColor="#0B1026" stopOpacity="0" /></radialGradient>
        <radialGradient id="or-sun" cx="35%" cy="35%" r="70%"><stop offset="0" stopColor="#FFF1C4" /><stop offset=".6" stopColor="#E3BF68" /><stop offset="1" stopColor="#A67E33" /></radialGradient>
        <radialGradient id="or-moon" cx="35%" cy="35%" r="70%"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#9DA6CF" /></radialGradient>
        <radialGradient id="or-venus" cx="35%" cy="35%" r="70%"><stop offset="0" stopColor="#FFD9E2" /><stop offset="1" stopColor="#C7778E" /></radialGradient>
        <radialGradient id="or-mars" cx="35%" cy="35%" r="70%"><stop offset="0" stopColor="#D9C8FF" /><stop offset="1" stopColor="#6F5BC9" /></radialGradient>
        <filter id="or-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3.5" /></filter>
      </defs>
      <circle cx={C} cy={C} r="150" fill="url(#or-core)" />
      {/* couronne du zodiaque qui tourne lentement */}
      <g className="or-zod">
        <circle cx={C} cy={C} r="152" fill="none" stroke="#D9B866" strokeOpacity=".28" strokeWidth=".7" />
        <circle cx={C} cy={C} r="128" fill="none" stroke="#D9B866" strokeOpacity=".22" strokeWidth=".6" />
        {Array.from({ length: 72 }, (_, k) => { const [x1, y1] = pt(k * 5, 128), [x2, y2] = pt(k * 5, k % 6 === 0 ? 136 : 131); return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#D9B866" strokeOpacity=".35" strokeWidth=".6" />; })}
        {SIGNS.map((s, k) => { const [x, y] = pt(k * 30 + 15, 142); const on = revealed && k === si;
          return <Glyph key={s} k={s} x={x} y={y} size={on ? 14 : 11} fill={on ? "#F1D88E" : "#D9B866"} opacity={on ? 1 : .45} />; })}
      </g>
      {/* orbites */}
      <circle cx={C} cy={C} r="108" fill="none" stroke="#D9B866" strokeOpacity=".32" strokeWidth=".8" />
      <circle cx={C} cy={C} r="84" fill="none" stroke="#7E7BD6" strokeOpacity=".32" strokeWidth=".8" />
      <circle cx={C} cy={C} r="62" fill="none" stroke="#C98B8B" strokeOpacity=".28" strokeWidth=".7" strokeDasharray="2 4" />
      <g className="or-orb o1"><circle cx={C} cy={C - 108} r="9" fill="#E9CF8A" opacity=".5" filter="url(#or-glow)" /><circle cx={C} cy={C - 108} r="6" fill="url(#or-sun)" /></g>
      <g className="or-orb o2"><circle cx={C + 84} cy={C} r="7" fill="#C9D2FF" opacity=".45" filter="url(#or-glow)" /><circle cx={C + 84} cy={C} r="4.5" fill="url(#or-moon)" /></g>
      <g className="or-orb o3"><circle cx={C - 62} cy={C} r="4" fill="url(#or-venus)" /></g>
      <g className="or-orb o4"><circle cx={C} cy={C + 108} r="3.4" fill="url(#or-mars)" /></g>
      {/* cœur : signes qui défilent puis le signe solaire */}
      <circle className="or-halo" cx={C} cy={C} r="44" fill="#D9B866" opacity=".12" filter="url(#or-glow)" />
      <g key={shown} className={revealed ? "or-sign in" : "or-sign"}>
        <Glyph k={shown} x={C} y={C} size={revealed ? 66 : 54} fill={revealed ? "#F1DFA8" : "#D9B866"} opacity={revealed ? 1 : .75} />
      </g>
    </svg>
  );
}
