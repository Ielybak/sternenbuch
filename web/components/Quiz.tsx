"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SIGNS, preview, sunSignFromDate, type Sign } from "@/lib/astro";
import { ASC_LINE, CONCERNS, MOON_LINE, SIGN_GLYPH, SUN_TRAITS } from "@/lib/content";
import { loadQuiz, saveQuiz, type Place, type QuizState } from "@/lib/store";
import { track } from "@/components/CookieBanner";

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const YEARS = Array.from({ length: 2010 - 1935 + 1 }, (_, i) => 2010 - i);
const STEPS = ["sign", "date", "time", "place", "preview", "concern", "name", "calc", "email"] as const;
type Step = (typeof STEPS)[number];
const DATE_RANGES: Record<Sign, string> = {
  Widder: "21.3.–20.4.", Stier: "21.4.–20.5.", Zwillinge: "21.5.–21.6.", Krebs: "22.6.–22.7.", Löwe: "23.7.–23.8.",
  Jungfrau: "24.8.–23.9.", Waage: "24.9.–23.10.", Skorpion: "24.10.–22.11.", Schütze: "23.11.–21.12.",
  Steinbock: "22.12.–20.1.", Wassermann: "21.1.–19.2.", Fische: "20.2.–20.3.",
};

function Lena({ children }: { children: React.ReactNode }) {
  return (
    <div className="lena">
      <div className="avatar" aria-hidden>L</div>
      <div className="bubble">{children}</div>
    </div>
  );
}

export default function Quiz({ giftCode }: { giftCode?: string }) {
  const router = useRouter();
  const [s, setS] = useState<QuizState>({});
  const [step, setStep] = useState<Step>("sign");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = loadQuiz();
    const p = new URLSearchParams(window.location.search);
    const utm: Record<string, string> = {};
    p.forEach((v, k) => { if (k.startsWith("utm_") || k === "ttclid" || k === "fbclid") utm[k] = v.slice(0, 120); });
    setS({ ...saved, utm: Object.keys(utm).length ? utm : saved.utm });
    setReady(true);
    track("ViewContent");
  }, []);
  useEffect(() => { if (ready) saveQuiz(s); }, [s, ready]);

  const idx = STEPS.indexOf(step);
  const go = (to: Step) => { setStep(to); window.scrollTo({ top: 0 }); };
  const next = () => go(STEPS[Math.min(idx + 1, STEPS.length - 1)]);
  const back = () => go(STEPS[Math.max(idx - 1, 0)]);
  const set = (patch: Partial<QuizState>) => setS((o) => ({ ...o, ...patch }));

  if (!ready) return <div className="shell" />;

  return (
    <div className="shell">
      <div className="topbar">
        <button className="back" onClick={back} disabled={idx === 0 || step === "calc"} aria-label="Zurück">‹</button>
        <div className="brand"><span>✦</span> Lenas Sternenbuch <span>✦</span></div>
        <div style={{ width: 32 }} />
      </div>
      <div className="progress" style={{ gridTemplateColumns: `repeat(${STEPS.length}, 1fr)` }}>
        {STEPS.map((x, i) => <i key={x} className={i <= idx ? "on" : ""} />)}
      </div>

      {step === "sign" && <SignStep s={s} onPick={(sign) => { set({ sign }); next(); }} />}
      {step === "date" && <DateStep s={s} set={set} next={next} />}
      {step === "time" && <TimeStep s={s} set={set} next={next} />}
      {step === "place" && <PlaceStep s={s} set={set} next={next} />}
      {step === "preview" && <PreviewStep s={s} next={next} />}
      {step === "concern" && (
        <div className="step">
          <h1 className="q">Was beschäftigt dich gerade am meisten?</h1>
          <p className="sub">Dein Buch geht darauf besonders ein.</p>
          <div className="options">
            {CONCERNS.map((c) => (
              <button key={c.key} className={`option ${s.concern === c.key ? "sel" : ""}`} onClick={() => { set({ concern: c.key }); next(); }}>
                {c.label}<small>{c.hint}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      {step === "name" && <NameStep s={s} set={set} next={next} />}
      {step === "calc" && <CalcStep s={s} next={next} />}
      {step === "email" && <EmailStep s={s} set={set} giftCode={giftCode} onDone={() => router.push(giftCode ? `/angebot?gift=${encodeURIComponent(giftCode)}` : "/angebot")} />}
    </div>
  );
}

function SignStep({ s, onPick }: { s: QuizState; onPick: (sign: string) => void }) {
  return (
    <div className="step">
      <Lena>Hallo, ich bin Lena. Lass uns gemeinsam dein persönliches Sternenbuch schreiben. Es dauert nur zwei Minuten.</Lena>
      <h1 className="q">Was ist dein Sternzeichen?</h1>
      <p className="sub">Wähle dein Sonnenzeichen.</p>
      <div className="grid">
        {SIGNS.map((g) => (
          <button key={g} className={`tile ${s.sign === g ? "sel" : ""}`} onClick={() => onPick(g)}>
            <span className="g">{SIGN_GLYPH[g]}{"︎"}</span>{g}<small>{DATE_RANGES[g]}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

function DateStep({ s, set, next }: { s: QuizState; set: (p: Partial<QuizState>) => void; next: () => void }) {
  const [y0, m0, d0] = (s.date || "--").split("-");
  const [y, setY] = useState(y0 || ""); const [m, setM] = useState(m0 || ""); const [d, setD] = useState(d0 || "");
  const days = y && m ? new Date(Number(y), Number(m), 0).getDate() : 31;
  const ok = y && m && d && Number(d) <= days;
  const date = ok ? `${y}-${m}-${d}` : null;
  const realSign = date ? sunSignFromDate(date) : null;
  return (
    <div className="step">
      <h1 className="q">Wann bist du geboren?</h1>
      <p className="sub">Jeder Tag trägt eine eigene Himmelssignatur.</p>
      <div className="selects">
        <select value={d} onChange={(e) => setD(e.target.value)} aria-label="Tag">
          <option value="">Tag</option>
          {Array.from({ length: days }, (_, i) => String(i + 1).padStart(2, "0")).map((v) => <option key={v} value={v}>{Number(v)}</option>)}
        </select>
        <select value={m} onChange={(e) => setM(e.target.value)} aria-label="Monat">
          <option value="">Monat</option>
          {MONTHS.map((n, i) => <option key={n} value={String(i + 1).padStart(2, "0")}>{n}</option>)}
        </select>
        <select value={y} onChange={(e) => setY(e.target.value)} aria-label="Jahr">
          <option value="">Jahr</option>
          {YEARS.map((v) => <option key={v} value={String(v)}>{v}</option>)}
        </select>
      </div>
      {realSign && s.sign && realSign !== s.sign && (
        <p className="note">Kleiner Hinweis: An diesem Tag stand die Sonne im Zeichen {realSign}. Das ist bei Geburtstagen an der Grenze zweier Zeichen häufig.</p>
      )}
      <div className="spacer" />
      <button className="cta" disabled={!ok} onClick={() => { set({ date: date!, preview: undefined }); next(); }}>Weiter</button>
    </div>
  );
}

function TimeStep({ s, set, next }: { s: QuizState; set: (p: Partial<QuizState>) => void; next: () => void }) {
  const [h0, mi0] = (s.time || ":").split(":");
  const [h, setH] = useState(h0 || ""); const [mi, setMi] = useState(mi0 || "");
  return (
    <div className="step">
      <h1 className="q">Um wie viel Uhr bist du geboren?</h1>
      <p className="sub">Die Uhrzeit bestimmt deinen Aszendenten und deine zwölf Häuser. Sie steht oft in der Geburtsurkunde.</p>
      <div className="selects two">
        <select value={h} onChange={(e) => setH(e.target.value)} aria-label="Stunde">
          <option value="">Stunde</option>
          {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0")).map((v) => <option key={v} value={v}>{v} Uhr</option>)}
        </select>
        <select value={mi} onChange={(e) => setMi(e.target.value)} aria-label="Minute">
          <option value="">Minute</option>
          {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0")).map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
      </div>
      <div className="spacer" />
      <button className="cta" disabled={!h || !mi} onClick={() => { set({ time: `${h}:${mi}`, preview: undefined }); next(); }}>Weiter</button>
      <button className="link" onClick={() => { set({ time: null, preview: undefined }); next(); }}>Ich kenne meine Geburtszeit nicht</button>
    </div>
  );
}

function PlaceStep({ s, set, next }: { s: QuizState; set: (p: Partial<QuizState>) => void; next: () => void }) {
  const [q, setQ] = useState(s.place ? s.place.name : "");
  const [list, setList] = useState<Place[]>([]);
  const [picked, setPicked] = useState<Place | undefined>(s.place);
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
    <div className="step">
      <h1 className="q">Wo bist du geboren?</h1>
      <p className="sub">Der Ort bestimmt, wie der Himmel über dir stand.</p>
      <label className="lbl" htmlFor="place">Geburtsort</label>
      <input id="place" type="text" autoComplete="off" placeholder="z. B. Nürnberg" value={q}
        onChange={(e) => { setQ(e.target.value); setPicked(undefined); }} />
      {list.length > 0 && !picked && (
        <div className="suggest">
          {list.map((p) => (
            <button key={`${p.lat},${p.lon}`} onClick={() => { setPicked(p); setQ(p.name); setList([]); }}>
              {p.name}<small>{[p.admin1, p.country].filter(Boolean).join(", ")}</small>
            </button>
          ))}
        </div>
      )}
      <div className="spacer" />
      <button className="cta" disabled={!picked} onClick={() => { set({ place: picked, preview: undefined }); next(); }}>Weiter</button>
    </div>
  );
}

function PreviewStep({ s, next }: { s: QuizState; next: () => void }) {
  const pv = useMemo(() => s.date && s.place
    ? preview({ date: s.date, time: s.time ?? null, lat: s.place.lat, lon: s.place.lon }) : null, [s.date, s.time, s.place]);
  if (!pv) return null;
  return (
    <div className="step">
      <h1 className="q">Dein Himmel zeigt sich</h1>
      <p className="sub">Berechnet aus den echten Planetenständen deiner Geburt.</p>
      <div className="card">
        <div className="big3">
          <div><div className="g">☉{"︎"}</div><div className="k">Sonne</div><div className="v">{pv.sun}</div></div>
          <div><div className="g">☽{"︎"}</div><div className="k">Mond</div><div className="v">{pv.moon}</div></div>
          <div><div className="g">↑</div><div className="k">Aszendent</div><div className="v">{pv.asc ?? "–"}</div></div>
        </div>
        <ul className="traits">
          {SUN_TRAITS[pv.sun].map((t) => <li key={t}>{t}</li>)}
          <li>{MOON_LINE[pv.moon]}</li>
          {pv.asc && <li>{ASC_LINE[pv.asc]}</li>}
        </ul>
        <p className="rare">{pv.asc
          ? "Nur etwa jeder 1.700. Mensch teilt Sonne, Mond und Aszendent mit dir."
          : "Nur etwa jeder 144. Mensch teilt Sonne und Mond mit dir."}</p>
      </div>
      {!pv.asc && <p className="note">Ohne Geburtszeit berechne ich dein Buch ohne Aszendent und Häuser. Alles andere bleibt genau.</p>}
      <div className="spacer" />
      <button className="cta" onClick={next}>Das bin ich. Weiter</button>
    </div>
  );
}

function NameStep({ s, set, next }: { s: QuizState; set: (p: Partial<QuizState>) => void; next: () => void }) {
  const [n, setN] = useState(s.firstName || "");
  const ok = /^[\p{L}\p{M}' .-]{1,40}$/u.test(n.trim());
  return (
    <div className="step">
      <h1 className="q">Wie heißt du?</h1>
      <p className="sub">Dein Vorname steht auf dem Titel deines Buches.</p>
      <label className="lbl" htmlFor="fn">Vorname</label>
      <input id="fn" type="text" autoComplete="given-name" value={n} maxLength={40} onChange={(e) => setN(e.target.value)} />
      <div className="spacer" />
      <button className="cta" disabled={!ok} onClick={() => { set({ firstName: n.trim() }); next(); }}>Weiter</button>
    </div>
  );
}

function CalcStep({ s, next }: { s: QuizState; next: () => void }) {
  const pv = s.date && s.place ? preview({ date: s.date, time: s.time ?? null, lat: s.place.lat, lon: s.place.lon }) : null;
  const deg = (x: number) => `${Math.floor(x % 30)}°`;
  const lines = pv ? [
    ["Sonne", `${deg(pv.sunDeg)} ${pv.sun}`],
    ["Mond", `${deg(pv.moonDeg)} ${pv.moon}`],
    ...(pv.ascDeg !== null ? [["Aszendent", `${deg(pv.ascDeg)} ${pv.asc}`]] : []),
    ["Planeten", "10 von 10"],
    ["Aspekte", "berechnet"],
    ["Dein Buch", "ca. 70 Seiten"],
  ] : [];
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= lines.length) { const t = setTimeout(next, 900); return () => clearTimeout(t); }
    const t = setTimeout(() => setN((x) => x + 1), 650);
    return () => clearTimeout(t);
  }, [n, lines.length, next]);
  return (
    <div className="step calc">
      <h1 className="q">{s.firstName}, ich berechne deinen Himmel …</h1>
      <div className="orbit" aria-hidden />
      <ul className="calc-lines">
        {lines.slice(0, n).map(([k, v]) => <li key={k}>{k}<b>{v}</b></li>)}
      </ul>
    </div>
  );
}

function EmailStep({ s, set, giftCode, onDone }: { s: QuizState; set: (p: Partial<QuizState>) => void; giftCode?: string; onDone: () => void }) {
  const [email, setEmail] = useState(s.email || "");
  const [nl, setNl] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  async function submit() {
    setBusy(true); setErr("");
    const r = await fetch("/api/lead", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ firstName: s.firstName, date: s.date, time: s.time ?? null, place: s.place, concern: s.concern,
        email, newsletter: nl, utm: s.utm, gift: giftCode ?? null }) }).catch(() => null);
    if (!r || !r.ok) { setErr("Das hat leider nicht geklappt. Bitte prüfe deine E-Mail-Adresse."); setBusy(false); return; }
    const j = await r.json();
    set({ email, newsletter: nl, leadId: j.leadId ?? undefined });
    track("Lead");
    onDone();
  }
  return (
    <div className="step">
      <Lena>Dein Sternenprofil ist fertig, {s.firstName}. Wohin darf ich es dir schicken?</Lena>
      <h1 className="q">Deine E-Mail-Adresse</h1>
      <p className="sub">Du bekommst sofort deine Sonne, deinen Mond und deinen Aszendenten.</p>
      <input type="email" autoComplete="email" inputMode="email" placeholder="name@beispiel.de" value={email} onChange={(e) => setEmail(e.target.value)} />
      <label className="check">
        <input type="checkbox" checked={nl} onChange={(e) => setNl(e.target.checked)} />
        <span>Ja, ich möchte Lenas wöchentliche Sternenpost mit persönlichen Impulsen und Angeboten per E-Mail erhalten. Abmeldung jederzeit möglich.</span>
      </label>
      {err && <p className="note" style={{ color: "#ffb3a0" }}>{err}</p>}
      <div className="spacer" />
      <button className="cta" disabled={!ok || busy} onClick={submit}>{busy ? "Einen Moment …" : "Mein Ergebnis ansehen"}</button>
      <p className="note">Deine Daten verwenden wir nur für dein Sternenprofil und dein Sternenbuch{nl ? " sowie für die Sternenpost, die du per E-Mail noch bestätigst" : ""}. Mehr in der <a href="/datenschutz" target="_blank">Datenschutzerklärung</a>.</p>
    </div>
  );
}
