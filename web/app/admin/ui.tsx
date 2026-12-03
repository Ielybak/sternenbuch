import Link from "next/link";
import type { Alert } from "@/lib/admin";

// ---------- Formats ----------
export const eur = (v: number | null | undefined, d = 2) =>
  v == null || !Number.isFinite(v) ? "–" : v.toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: d, maximumFractionDigits: d });
export const usd = (v: number | null | undefined, d = 2) => (v == null ? "–" : `${v.toFixed(d).replace(".", ",")} $`);
export const pct = (v: number | null | undefined, d = 1) => (v == null || !Number.isFinite(v) ? "–" : `${(v * 100).toFixed(d).replace(".", ",")} %`);
export const n0 = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "–" : Math.round(v).toLocaleString("fr-FR"));
export const kfmt = (v: number | null | undefined) => (v == null ? "–" : v >= 10000 ? `${(v / 1000).toFixed(1).replace(".", ",")} k` : v.toLocaleString("fr-FR"));
export const ratio = (a: number, b: number) => (b ? a / b : null);
export const dt = (iso?: string | null) => iso ? new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–";
export const dshort = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

export function periodOf(p?: string) {
  const n = Number(p) || 7;
  return [1, 7, 30, 90].includes(n) ? n : 7;
}

// ---------- En-tête de page ----------
export function PageHead({ title, sub, path, days, alerts }: { title: string; sub?: string; path: string; days: number; alerts?: Alert[] }) {
  const crit = alerts?.filter((a) => a.level === "critique").length ?? 0;
  const att = alerts?.filter((a) => a.level === "attention").length ?? 0;
  return (
    <header className="adm-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="sub">{sub}</p>}
      </div>
      <div className="grow" />
      {alerts && (crit + att > 0
        ? <a href="#vigilance" className={`adm-banner ${crit ? "crit" : ""}`}><Icon name="warn" /> {crit + att} point{crit + att > 1 ? "s" : ""} à regarder</a>
        : <span className="adm-banner ok">✓ Rien d'urgent</span>)}
      <nav className="adm-period" aria-label="Période">
        {[1, 7, 30, 90].map((x) => <Link key={x} href={`${path}?p=${x}`} className={x === days ? "on" : ""}>{x === 1 ? "24 h" : `${x} j`}</Link>)}
      </nav>
    </header>
  );
}

export function Icon({ name }: { name: "warn" | "info" | "crit" | "ok" }) {
  const d = {
    warn: <><path d="M12 3l9.5 17h-19z" /><path d="M12 10v4M12 17.5v.5" /></>,
    crit: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.5" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
    ok: <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.5 2.5L16 9.5" /></>,
  }[name];
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
}

// ---------- Carte chiffre avec variation et mini-courbe ----------
export function Kpi({ label, value, now, prev, foot, spark, invert, className = "c3" }: {
  label: string; value: string; now?: number | null; prev?: number | null; foot?: string; spark?: number[]; invert?: boolean; className?: string;
}) {
  let delta: { txt: string; cls: string } | null = null;
  if (now != null && prev != null && Number.isFinite(now) && Number.isFinite(prev)) {
    if (prev === 0) delta = now === 0 ? { txt: "=", cls: "flat" } : null;
    else {
      const r = (now - prev) / Math.abs(prev);
      const good = invert ? r < 0 : r > 0;
      delta = { txt: `${r > 0 ? "+" : ""}${(r * 100).toFixed(0)} %`, cls: Math.abs(r) < 0.005 ? "flat" : good ? "up" : "down" };
    }
  }
  return (
    <div className={`adm-card adm-kpi ${className}`}>
      <p className="lbl">{label}</p>
      <div className="row"><span className="val">{value}</span>{delta && <span className={`delta ${delta.cls}`}>{delta.txt}</span>}</div>
      {foot && <p className="foot">{foot}</p>}
      {spark && spark.length > 1 && <Spark values={spark} />}
    </div>
  );
}

function smooth(pts: [number, number][]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx.toFixed(1)},${y0.toFixed(1)} ${cx.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return d;
}

export function Spark({ values, color = "#1E2A5A" }: { values: number[]; color?: string }) {
  const W = 240, H = 44, max = Math.max(...values), min = Math.min(0, ...values), span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 4 - ((v - min) / span) * (H - 10)] as [number, number]);
  const line = smooth(pts);
  return (
    <svg className="adm-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={`${line} L${W},${H} L0,${H} Z`} fill={color} opacity=".08" />
      <path d={line} fill="none" stroke={color} strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// ---------- Courbes jour par jour ----------
export function LineChart({ labels, series, unit = "" }: { labels: string[]; series: { name: string; color: string; values: number[]; fmt?: (v: number) => string }[]; unit?: string }) {
  const W = 720, H = 230, L = 44, B = 26, T = 8;
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); const m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; })();
  const n = labels.length;
  const x = (i: number) => L + (n === 1 ? (W - L) / 2 : (i / (n - 1)) * (W - L - 8));
  const y = (v: number) => T + (1 - v / nice) * (H - T - B);
  const step = Math.max(1, Math.ceil(n / 7));
  const fmtTick = (v: number) => (nice >= 1000 ? `${Math.round(v / 1000)}k` : Number.isInteger(v) ? String(v) : v.toFixed(1));
  return (
    <figure className="adm-chart" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={series.map((s) => `${s.name} : ${s.values.map((v, i) => `${dshort(labels[i])} ${s.fmt ? s.fmt(v) : v}`).join(", ")}`).join(" ; ")}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}><line x1={L} x2={W} y1={y(nice * f)} y2={y(nice * f)} className="grid" /><text x={L - 8} y={y(nice * f) + 4} textAnchor="end" className="tick">{fmtTick(nice * f)}{unit}</text></g>
        ))}
        {series.map((s, si) => {
          const pts = s.values.map((v, i) => [x(i), y(v)] as [number, number]);
          const line = n === 1 ? "" : smooth(pts);
          return (
            <g key={s.name}>
              {si === 0 && n > 1 && <path d={`${line} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={s.color} opacity=".07" />}
              {n > 1 ? <path d={line} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinecap="round" /> : <circle cx={pts[0][0]} cy={pts[0][1]} r="4" fill={s.color} />}
            </g>
          );
        })}
        {labels.map((l, i) => (
          <g key={l}>
            <rect x={x(i) - (W - L) / n / 2} y={T} width={(W - L) / n} height={H - T - B} className="hit">
              <title>{`${dshort(l)}\n${series.map((s) => `${s.name} : ${s.fmt ? s.fmt(s.values[i]) : s.values[i]}`).join("\n")}`}</title>
            </rect>
            {i % step === 0 && <text x={x(i)} y={H - 6} textAnchor="middle" className="tick">{dshort(l)}</text>}
          </g>
        ))}
      </svg>
    </figure>
  );
}

export function Legend({ items }: { items: { name: string; color: string }[] }) {
  return <div className="adm-legend">{items.map((i) => <span key={i.name}><i style={{ background: i.color }} />{i.name}</span>)}</div>;
}

// ---------- Entonnoir ----------
export function FunnelBlocks({ steps }: { steps: { label: string; v: number }[] }) {
  const max = Math.max(1, steps[0]?.v ?? 1);
  return (
    <div className="adm-funnel" role="list">
      {steps.map((s, i) => (
        <div key={s.label} style={{ display: "contents" }}>
          {i > 0 && <span className="arrow" aria-hidden="true">→</span>}
          <div className="fstep" role="listitem" style={{ height: `${Math.max(42, (s.v / max) * 100)}%`, minHeight: 64, opacity: 1 - i * 0.07 }}>
            <b>{s.label}</b>
            <span>{n0(s.v)}</span>
            <small title="part des visiteurs de l'étape précédente">{i === 0 ? "100 %" : `${pct(ratio(s.v, steps[i - 1].v), 0)} passent`}</small>
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- Anneau ----------
export const TOOL_COLORS: Record<string, string> = {
  kie: "#1E2A5A", elevenlabs: "#C9A24B", claude_api: "#7A86B8", sunra: "#2F7F7A", gpt: "#10A37F", gemini: "#4F7BE8",
  vercel: "#111827", domaine: "#94A3B8", pub: "#DC2626", autre: "#CBD5E1",
};
export const TOOL_NAMES: Record<string, string> = {
  kie: "KIE (vidéos)", elevenlabs: "ElevenLabs (voix)", claude_api: "API Claude (livres)", sunra: "Sunra", gpt: "ChatGPT", gemini: "Gemini",
  vercel: "Vercel (site)", domaine: "Nom de domaine", pub: "Publicité", autre: "Autre",
};
export function Donut({ items }: { items: [string, number][] }) {
  const total = items.reduce((s, [, v]) => s + v, 0);
  const R = 60, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="adm-donut">
      <svg viewBox="0 0 160 160" role="img" aria-label={items.map(([k, v]) => `${TOOL_NAMES[k] ?? k} ${eur(v)}`).join(", ")}>
        <circle cx="80" cy="80" r={R} fill="none" stroke="#EEF0F4" strokeWidth="24" />
        {total > 0 && items.map(([k, v]) => {
          const len = (v / total) * C, off = acc; acc += len;
          return <circle key={k} cx="80" cy="80" r={R} fill="none" stroke={TOOL_COLORS[k] ?? "#CBD5E1"} strokeWidth="24" strokeDasharray={`${Math.max(0, len - 2)} ${C}`} strokeDashoffset={-off} transform="rotate(-90 80 80)" />;
        })}
        <text x="80" y="78" textAnchor="middle" fontSize="20" fontWeight="700" fill="#0F172A">{eur(total, 0)}</text>
        <text x="80" y="97" textAnchor="middle" fontSize="11" fill="#64748B">dépensés</text>
      </svg>
      <ul>
        {items.length === 0 && <li><span className="adm-note" style={{ margin: 0 }}>Aucune dépense sur la période.</span></li>}
        {items.map(([k, v]) => <li key={k}><i style={{ background: TOOL_COLORS[k] ?? "#CBD5E1" }} /><span>{TOOL_NAMES[k] ?? k}</span><b>{eur(v)}</b></li>)}
      </ul>
    </div>
  );
}

// ---------- Points de vigilance ----------
const ACTION: [RegExp, string, string][] = [
  [/KIE/i, "https://kie.ai/billing", "Recharger"],
  [/ElevenLabs/i, "https://elevenlabs.io/app/subscription", "Voir"],
  [/abonnement/i, "/admin/depenses", "Renseigner"],
  [/dashboard-v2\.sql|dashboard\.sql/i, "https://supabase.com/dashboard/project/eceehisqevvzuufdbbxc/sql/new", "Ouvrir"],
];
export function Vigilance({ alerts, max }: { alerts: Alert[]; max?: number }) {
  const list = max ? alerts.slice(0, max) : alerts;
  return (
    <ul className="adm-vigil" id="vigilance">
      {list.length === 0 && <li className="none"><Icon name="ok" /><span>Aucun point de vigilance pour l'instant.</span></li>}
      {list.map((a, i) => {
        const act = ACTION.find(([re]) => re.test(a.text));
        return (
          <li key={i} className={`lv-${a.level}`}>
            <Icon name={a.level === "critique" ? "crit" : a.level === "attention" ? "warn" : "info"} />
            <span>{a.text}</span>
            {act && <a href={act[1]} target={act[1].startsWith("http") ? "_blank" : undefined} rel="noreferrer">{act[2]}</a>}
          </li>
        );
      })}
      {max && alerts.length > max && <li className="lv-info"><span>+ {alerts.length - max} autre(s)</span></li>}
    </ul>
  );
}

// ---------- Vidéos ----------
export function Retention({ v }: { v: number | null | undefined }) {
  if (v == null) return <span className="adm-pill none">–</span>;
  const n = Number(v);
  return <span className={`adm-pill ${n >= 60 ? "good" : n >= 45 ? "mid" : "bad"}`}>{n.toFixed(0)} %</span>;
}
export function VideoCell({ p }: { p: any }) {
  const name = p.title || p.tag || p.post_id;
  const thumb = p.platform === "youtube" ? `https://i.ytimg.com/vi/${p.post_id}/mqdefault.jpg` : null;
  return (
    <div className="adm-vid">
      <div className="thumb">{thumb ? <img src={thumb} alt="" loading="lazy" /> : (p.tag || (p.platform === "tiktok" ? "TT" : "YT"))}</div>
      <div style={{ minWidth: 0 }}>
        {p.url ? <a className="t" href={p.url} target="_blank" rel="noreferrer" title={name}>{name}</a> : <span className="t" title={name}>{name}</span>}
        <small><span className={`adm-tag ${p.platform}`}>{p.platform === "tiktok" ? "TikTok" : "YouTube"}</span>{p.kind === "ad" ? " · pub" : ""} · {dt(p.published_at)}</small>
      </div>
    </div>
  );
}
