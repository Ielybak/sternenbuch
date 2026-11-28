"use client";
// Champs réutilisés par le quiz et l'option partenaire : date, heure à roulettes, lieu avec autocomplétion.
import { useEffect, useRef, useState } from "react";
import type { Place } from "@/lib/store";

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const YEARS = Array.from({ length: 2010 - 1930 + 1 }, (_, i) => 2010 - i);
const pad = (n: number) => String(n).padStart(2, "0");

/** Date en 3 listes. `onChange` reçoit AAAA-MM-JJ ou null tant qu'elle est incomplète. */
export function DateFields({ value, onChange, idPrefix = "d", short = false }: { value?: string | null; onChange: (v: string | null) => void; idPrefix?: string; short?: boolean }) {
  const [y0, m0, d0] = (value || "--").split("-");
  const [y, setY] = useState(y0 || ""); const [m, setM] = useState(m0 || ""); const [d, setD] = useState(d0 || "");
  const days = y && m ? new Date(Number(y), Number(m), 0).getDate() : 31;
  useEffect(() => { onChange(y && m && d && Number(d) <= days ? `${y}-${m}-${d}` : null); }, [y, m, d]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="fields">
      <select id={`${idPrefix}-day`} value={d} onChange={(e) => setD(e.target.value)} aria-label="Tag">
        <option value="">Tag</option>
        {Array.from({ length: days }, (_, i) => pad(i + 1)).map((v) => <option key={v} value={v}>{Number(v)}</option>)}
      </select>
      <select value={m} onChange={(e) => setM(e.target.value)} aria-label="Monat">
        <option value="">Monat</option>
        {MONTHS.map((n, i) => <option key={n} value={pad(i + 1)}>{short && n.length > 5 ? `${n.slice(0, 3)}.` : n}</option>)}
      </select>
      <select value={y} onChange={(e) => setY(e.target.value)} aria-label="Jahr">
        <option value="">Jahr</option>
        {YEARS.map((v) => <option key={v} value={String(v)}>{v}</option>)}
      </select>
    </div>
  );
}

function Column({ count, value, onChange, label, labels, cls = "" }: { count: number; value: number; onChange: (v: number) => void; label: string; labels?: string[]; cls?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const H = 48;
  useEffect(() => { if (ref.current) ref.current.scrollTop = value * H; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // nombre de jours qui change : on recale la colonne
    if (value > count - 1) { onChange(count - 1); ref.current?.scrollTo({ top: (count - 1) * H, behavior: "smooth" }); }
  }, [count]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`tw-col ${cls}`} ref={ref} role="listbox" aria-label={label} tabIndex={0}
      onScroll={(e) => { const el = e.currentTarget; if (t.current) clearTimeout(t.current);
        t.current = setTimeout(() => { const v = Math.max(0, Math.min(count - 1, Math.round(el.scrollTop / H))); if (v !== value) onChange(v); }, 80); }}
      onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const v = Math.max(0, Math.min(count - 1, value + (e.key === "ArrowDown" ? 1 : -1))); onChange(v); ref.current?.scrollTo({ top: v * H, behavior: "smooth" }); } }}>
      {Array.from({ length: count }, (_, i) => (
        <button key={i} type="button" role="option" aria-selected={i === value} className={i === value ? "on" : ""}
          onClick={() => { onChange(i); ref.current?.scrollTo({ top: i * H, behavior: "smooth" }); }}>{labels ? labels[i] : pad(i)}</button>
      ))}
    </div>
  );
}

const WHEEL_YEARS = Array.from({ length: 2010 - 1930 + 1 }, (_, i) => 1930 + i);
/** Date à roulettes (jour, mois, année), comme l'heure. `onChange` reçoit toujours AAAA-MM-JJ. */
export function DateWheel({ value, onChange, compact = false, defaultYear = 1970 }: { value?: string | null; onChange: (v: string) => void; compact?: boolean; defaultYear?: number }) {
  const [y0, m0, d0] = (value || `${defaultYear}-06-15`).split("-").map(Number);
  const [d, setD] = useState(d0 - 1); const [m, setM] = useState(m0 - 1);
  const [yi, setYi] = useState(Math.max(0, WHEEL_YEARS.indexOf(y0)));
  const y = WHEEL_YEARS[yi];
  const days = new Date(y, m + 1, 0).getDate();
  useEffect(() => { onChange(`${y}-${pad(m + 1)}-${pad(Math.min(d, days - 1) + 1)}`); }, [d, m, yi]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`timewheel datewheel${compact ? " compact" : ""}`}>
      <Column count={days} value={Math.min(d, days - 1)} onChange={setD} label="Tag" labels={Array.from({ length: 31 }, (_, i) => String(i + 1))} cls="c-day" />
      <Column count={12} value={m} onChange={setM} label="Monat" labels={compact ? MONTHS.map((n) => n.length > 5 ? `${n.slice(0, 3)}.` : n) : MONTHS} cls="c-month" />
      <Column count={WHEEL_YEARS.length} value={yi} onChange={setYi} label="Jahr" labels={WHEEL_YEARS.map(String)} cls="c-year" />
    </div>
  );
}

/** Heure à roulettes (HH:MM). */
export function TimeWheel({ value, onChange }: { value: string | null; onChange: (v: string) => void }) {
  const [h0, m0] = (value || "12:00").split(":").map(Number);
  const [h, setH] = useState(h0); const [mi, setMi] = useState(m0);
  useEffect(() => { onChange(`${pad(h)}:${pad(mi)}`); }, [h, mi]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="timewheel">
      <Column count={24} value={h} onChange={setH} label="Stunde" />
      <span className="tw-sep">:</span>
      <Column count={60} value={mi} onChange={setMi} label="Minute" />
    </div>
  );
}

/** Lieu avec autocomplétion (API /api/geocode). */
export function PlaceField({ value, onPick, id = "place" }: { value?: Place; onPick: (p: Place | undefined) => void; id?: string }) {
  const [q, setQ] = useState(value ? value.name : "");
  const [list, setList] = useState<Place[]>([]);
  const [picked, setPicked] = useState<Place | undefined>(value);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (picked && q === picked.name) return;
    if (t.current) clearTimeout(t.current);
    if (q.trim().length < 2) { setList([]); return; }
    t.current = setTimeout(async () => {
      const r = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`).catch(() => null);
      if (r?.ok) setList(await r.json());
    }, 250);
  }, [q, picked]);
  return (
    <div>
      <input id={id} type="text" autoComplete="off" placeholder="z. B. Nürnberg" value={q}
        onChange={(e) => { setQ(e.target.value); setPicked(undefined); onPick(undefined); }} />
      {list.length > 0 && !picked && (
        <div className="suggest">
          {list.map((p) => (
            <button type="button" key={`${p.lat},${p.lon}`} onClick={() => { setPicked(p); setQ(p.name); setList([]); onPick(p); }}>
              {p.name}<small>{[p.admin1, p.country].filter(Boolean).join(", ")}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
