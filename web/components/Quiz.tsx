"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SIGNS, preview, sunSignFromDate, type Sign } from "@/lib/astro";
import { skyChart, PLANET_NAME } from "@/lib/chart";
import { ASC_LINE, CONCERNS, MOON_LINE, SUN_TRAITS } from "@/lib/content";
import { ELEMENT, IN_SIGN } from "@/lib/teasers";
import { loadQuiz, saveQuiz, type Place, type QuizState } from "@/lib/store";
import { track } from "@/components/CookieBanner";
import { ev } from "@/lib/analytics";
import { BookCover, Ornament, SignIcon, Wheel } from "@/components/Sky";
import { DateWheel, PlaceField, TimeWheel } from "@/components/Fields";
import Orrery from "@/components/Orrery";
import { emailSuggestion, normEmail, validEmail } from "@/lib/email";

const STEPS = ["sign", "date", "time", "place", "reveal", "concern", "relation", "name", "calc", "email"] as const;
type Step = (typeof STEPS)[number];
const DATE_RANGES: Record<Sign, string> = {
  Widder: "21.3.–20.4.", Stier: "21.4.–20.5.", Zwillinge: "21.5.–21.6.", Krebs: "22.6.–22.7.", Löwe: "23.7.–23.8.",
  Jungfrau: "24.8.–23.9.", Waage: "24.9.–23.10.", Skorpion: "24.10.–22.11.", Schütze: "23.11.–21.12.",
  Steinbock: "22.12.–20.1.", Wassermann: "21.1.–19.2.", Fische: "20.2.–20.3.",
};
const RELATIONS = [
  { key: "paar", label: "In einer Beziehung", hint: "verheiratet oder vergeben" },
  { key: "single", label: "Single", hint: "offen für die Liebe, oder auch nicht" },
  { key: "getrennt", label: "Getrennt oder geschieden", hint: "ein Kapitel, das noch nachwirkt" },
  { key: "kompliziert", label: "Es ist kompliziert", hint: "ein Mensch, der mich beschäftigt" },
] as const;

const ANREDE = [
  { key: "w", label: "als Frau" },
  { key: "m", label: "als Mann" },
  { key: "n", label: "neutral" },
] as const;

const Back = () => <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M10 3 5 8l5 5" /></svg>;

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
    const code = p.get("code")?.slice(0, 40);
    setS({ ...saved, utm: Object.keys(utm).length ? utm : saved.utm, ...(code ? { code } : {}) });
    const st = p.get("step") as Step | null; // « Ändern » depuis la page résultat
    if (st && (STEPS as readonly string[]).includes(st) && saved.date) setStep(st);
    setReady(true);
    track("ViewContent");
  }, []);
  useEffect(() => { if (ready) saveQuiz(s); }, [s, ready]);

  const idx = STEPS.indexOf(step);
  const go = (to: Step) => { setStep(to); window.scrollTo({ top: 0 }); ev("quiz_step", { step: to }); };
  const next = () => go(STEPS[Math.min(idx + 1, STEPS.length - 1)]);
  const back = () => go(STEPS[Math.max(idx - 1, 0)]);
  const set = (patch: Partial<QuizState>) => setS((o) => ({ ...o, ...patch }));

  if (!ready) return <div className="shell" />;

  return (
    <div className="shell">
      <div className="navpill">
        <div className="topbar">
          <button className="back" onClick={back} disabled={idx === 0 || step === "calc"} aria-label="Zurück"><Back /></button>
          <div className="mark" translate="no">Lenas Sternenbuch</div>
          <div style={{ width: 34 }} />
        </div>
        <div className="progress" aria-hidden>{STEPS.map((x, i) => <i key={x} className={i <= idx ? "on" : ""} />)}</div>
      </div>

      {giftCode && step === "sign" && (
        <div className="gift-welcome" role="note">
          <b>Ein Geschenk für dich ✦</b>
          <span>Jemand, der dich gern hat, schenkt dir ein persönliches Sternenbuch. Beantworte ein paar kurze Fragen, dann schreibe ich es nur für dich.</span>
        </div>
      )}
      {step === "sign" && <SignStep s={s} onPick={(sign) => { set({ sign }); next(); }} />}
      {step === "date" && <DateStep s={s} set={set} next={next} />}
      {step === "time" && <TimeStep s={s} set={set} next={next} />}
      {step === "place" && <PlaceStep s={s} set={set} next={next} />}
      {step === "reveal" && <RevealStep s={s} next={next} />}
      {step === "concern" && (
        <Choice title="Was beschäftigt dich gerade am meisten?" sub="Diesem Thema widme ich in deinem Buch ein eigenes Kapitel."
          items={CONCERNS.map((c, i) => ({ key: c.key, label: c.label, hint: c.hint, ic: ["♡", "⌂", "↗", "◯"][i] }))}
          value={s.concern} onPick={(k) => { set({ concern: k as QuizState["concern"] }); next(); }} />
      )}
      {step === "relation" && (
        <Choice title="Wie sieht dein Liebesleben gerade aus?" sub="So kann ich deine Venus und dein siebtes Haus passend zu deinem Leben deuten."
          items={RELATIONS.map((r) => ({ key: r.key, label: r.label, hint: r.hint }))}
          value={s.relation} onPick={(k) => { set({ relation: k as QuizState["relation"] }); next(); }} />
      )}
      {step === "name" && <NameStep s={s} set={set} next={next} />}
      {step === "calc" && <CalcStep s={s} next={next} />}
      {step === "email" && <EmailStep s={s} set={set} giftCode={giftCode}
        onDone={() => router.push(giftCode ? `/ergebnis?gift=${encodeURIComponent(giftCode)}` : "/ergebnis")} />}
    </div>
  );
}

function SignStep({ s, onPick }: { s: QuizState; onPick: (sign: string) => void }) {
  return (
    <div className="step center sign-step">
      <img className="lena-arch" src="/art/lena-arch.jpg" alt="" width={640} height={720} fetchPriority="high" />
      <h1 className="q">Was ist dein Sternzeichen?</h1>
      <Ornament />
      <p className="sub">In zwei Minuten berechne ich deinen Geburtshimmel und zeige dir, was er über dich verrät.</p>
      <div className="grid">
        {SIGNS.map((g) => (
          <button key={g} className={`tile ${s.sign === g ? "sel" : ""}`} onClick={() => onPick(g)}>
            <SignIcon sign={g} size={30} />{g}<small>{DATE_RANGES[g]}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

const MONTHS_DE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const fmtDate = (d: string) => { const [y, m, day] = d.split("-").map(Number); return `${day}. ${MONTHS_DE[m - 1]} ${y}`; };

// la roulette démarre au milieu du signe choisi : moins de défilement
const SIGN_MID: Record<string, string> = { Widder: "04-05", Stier: "05-05", Zwillinge: "06-05", Krebs: "07-07", "Löwe": "08-07", Jungfrau: "09-07",
  Waage: "10-08", Skorpion: "11-07", "Schütze": "12-06", Steinbock: "01-05", Wassermann: "02-04", Fische: "03-05" };

function DateStep({ s, set, next }: { s: QuizState; set: (p: Partial<QuizState>) => void; next: () => void }) {
  const start = s.date ?? `1970-${(s.sign && SIGN_MID[s.sign]) || "06-15"}`;
  const [date, setDate] = useState<string>(start);
  const [touched, setTouched] = useState(!!s.date);
  const realSign = touched ? sunSignFromDate(date) : null;
  return (
    <div className="step">
      <h1 className="q">Wann bist du geboren?</h1>
      <p className="sub">An jedem Tag stehen die Planeten anders. Dein Geburtstag ist der Schlüssel zu deinem Himmel.</p>
      <div onPointerDown={() => setTouched(true)} onKeyDown={() => setTouched(true)} onWheel={() => setTouched(true)}>
        <DateWheel value={start} onChange={setDate} />
      </div>
      <p className="time-unset">{touched ? `Geboren am ${fmtDate(date)}` : "Scrolle zu deinem Geburtstag"}</p>
      {realSign && s.sign && realSign !== s.sign && (
        <p className="note c">An diesem Tag stand die Sonne im Zeichen {realSign}. Das ist bei Geburtstagen an der Grenze zweier Zeichen häufig, ich rechne mit dem genauen Stand.</p>
      )}
      <div className="spacer" />
      <button className="cta" disabled={!touched} onClick={() => { set({ date, preview: undefined }); next(); }}>Weiter</button>
    </div>
  );
}

function TimeStep({ s, set, next }: { s: QuizState; set: (p: Partial<QuizState>) => void; next: () => void }) {
  const [time, setTime] = useState<string>(s.time || "12:00");
  const [touched, setTouched] = useState(!!s.time);
  const [sheet, setSheet] = useState(false);
  return (
    <div className="step">
      <h1 className="q">Um wie viel Uhr bist du geboren?</h1>
      <p className="sub">Die Uhrzeit bestimmt deinen Aszendenten und deine zwölf Häuser. Ohne sie fehlt deinem Buch ein ganzer Teil.</p>
      <div onPointerDown={() => setTouched(true)} onKeyDown={() => setTouched(true)} onWheel={() => setTouched(true)}>
        <TimeWheel value={time} onChange={setTime} />
      </div>
      <p className="time-unset">{touched ? `Geboren um ${time} Uhr` : "Scrolle zu deiner Geburtszeit"}</p>
      <div className="spacer" />
      <button className="cta" disabled={!touched} onClick={() => { set({ time, timeLater: false, preview: undefined }); next(); }}>Weiter</button>
      <button className="ghost" onClick={() => setSheet(true)}>Ich kenne meine Geburtszeit nicht</button>
      {sheet && (
        <div className="sheet-bg" onClick={() => setSheet(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t" onClick={(e) => e.stopPropagation()}>
            <h2 id="sheet-t">Mit Uhrzeit wird dein Buch viel genauer</h2>
            <p>Ohne Geburtszeit kann ich drei wichtige Teile deines Himmels nicht berechnen:</p>
            <ul>
              <li>deinen Aszendenten, also wie andere dich wahrnehmen</li>
              <li>deine zwölf Häuser: Liebe, Familie, Beruf, Berufung</li>
              <li>etwa 15 Seiten deines Buches</li>
            </ul>
            <p>Die Uhrzeit steht in deiner Geburtsurkunde oder im Familienstammbuch. Oft weiß sie auch deine Mutter oder ein Geschwister.</p>
            <button className="cta" onClick={() => setSheet(false)}>Ich trage die Uhrzeit ein</button>
            <button className="ghost" onClick={() => { set({ time: null, timeLater: true, preview: undefined }); setSheet(false); next(); }}>Ohne Uhrzeit weiter</button>
          </div>
        </div>
      )}
    </div>
  );
}

function PlaceStep({ s, set, next }: { s: QuizState; set: (p: Partial<QuizState>) => void; next: () => void }) {
  const [picked, setPicked] = useState<Place | undefined>(s.place);
  return (
    <div className="step">
      <h1 className="q">Wo bist du geboren?</h1>
      <p className="sub">Über jedem Ort stand ein anderer Himmel. So berechne ich die genaue Lage deiner Planeten.</p>
      <label className="field-lbl" htmlFor="place">Geburtsort</label>
      <PlaceField value={s.place} onPick={setPicked} />
      <div className="spacer" />
      <button className="cta" disabled={!picked} onClick={() => { set({ place: picked, preview: undefined }); next(); }}>Weiter</button>
    </div>
  );
}

const REVEAL_STEPS = ["Ich suche deine Sonne …", "Ich finde deinen Mond …", "Ich berechne deinen Aszendenten …", "Ich deute deine Kombination …"];

function RevealStep({ s, next }: { s: QuizState; next: () => void }) {
  const pv = useMemo(() => s.date && s.place ? preview({ date: s.date, time: s.time ?? null, lat: s.place.lat, lon: s.place.lon }) : null, [s.date, s.time, s.place]);
  const [pct, setPct] = useState(0);
  useEffect(() => {
    if (pct >= 100) return;
    const t = setTimeout(() => setPct((x) => Math.min(100, x + 2)), 56);
    return () => clearTimeout(t);
  }, [pct]);
  if (!pv) return null;
  const done = pct >= 100;
  const [a, b, c] = SUN_TRAITS[pv.sun];
  const label = REVEAL_STEPS[Math.min(REVEAL_STEPS.length - 1, Math.floor(pct / 25))];
  return (
    <div className="step reveal">
      <div className="orrery-wrap"><Orrery sign={pv.sun} revealed={done} /></div>
      {!done ? (
        <div className="loading">
          <p className="loading-l" aria-live="polite">{label}</p>
          <div className="lbar"><i style={{ width: `${pct}%` }} /></div>
          <p className="loading-p">{pct} %</p>
        </div>
      ) : (
        <>
          <div className="rv rv1">
            <p className="eyebrow">Deine Sonne</p>
            <h1 className="sign-name">{pv.sun}</h1>
            <Ornament />
            <p className="sign-sub">Element {ELEMENT[pv.sun]} · {DATE_RANGES[pv.sun]}</p>
          </div>
          <div className="trio rv rv2">
            <div><SignIcon sign={pv.sun} size={24} /><span>Sonne</span><b>{pv.sun}</b></div>
            <div><SignIcon sign={pv.moon} size={24} /><span>Mond</span><b>{pv.moon}</b></div>
            <div>{pv.asc ? <SignIcon sign={pv.asc} size={24} /> : <i className="q-mark">?</i>}<span>Aszendent</span><b>{pv.asc ?? "ohne Uhrzeit"}</b></div>
          </div>
          <div className="rcard rv rv3">
            <p className="k">Deine stärksten Eigenschaften</p>
            <p className="traits"><span>{a}</span><span>{b}</span><span>{c}</span></p>
          </div>
          <div className="rcard rv rv4">
            <p className="k">Dein Mond {IN_SIGN[pv.moon]}</p>
            <p className="v">{MOON_LINE[pv.moon]}</p>
            {pv.asc && <><hr /><p className="k">Dein Aszendent {pv.asc}</p><p className="v">{ASC_LINE[pv.asc]}</p></>}
          </div>
          <p className="rarity rv rv5">{pv.asc
            ? <>Nur <b>einer von 1.728</b> Menschen teilt deine Kombination aus Sonne, Mond und Aszendent.</>
            : <>Nur <b>einer von 144</b> Menschen teilt deine Kombination aus Sonne und Mond.</>}</p>
          <div className="spacer" />
          <button className="cta rv rv5" onClick={next}>Weiter zu meinem Buch</button>
        </>
      )}
    </div>
  );
}

function Choice({ title, sub, items, value, onPick }: { title: string; sub: string; items: { key: string; label: string; hint: string; ic?: string }[]; value?: string; onPick: (k: string) => void }) {
  return (
    <div className="step">
      <h1 className="q">{title}</h1>
      <p className="sub">{sub}</p>
      <div className="options">
        {items.map((c) => (
          <button key={c.key} className={`option ${value === c.key ? "sel" : ""}`} onClick={() => onPick(c.key)}>
            {c.ic && <span className="ic" aria-hidden>{c.ic}</span>}
            <span>{c.label}<small>{c.hint}</small></span>
          </button>
        ))}
      </div>
    </div>
  );
}

function NameStep({ s, set, next }: { s: QuizState; set: (p: Partial<QuizState>) => void; next: () => void }) {
  const [n, setN] = useState(s.firstName || "");
  const [a, setA] = useState<QuizState["anrede"]>(s.anrede);
  const ok = /^[\p{L}\p{M}' .-]{1,40}$/u.test(n.trim()) && !!a;
  const input = s.date && s.place ? { date: s.date, time: s.time ?? null, lat: s.place.lat, lon: s.place.lon } : null;
  const pv = useMemo(() => input ? preview(input) : null, [s.date, s.time, s.place]); // eslint-disable-line react-hooks/exhaustive-deps
  const chart = useMemo(() => input ? skyChart(input) : null, [s.date, s.time, s.place]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="step">
      <h1 className="q">Für wen schreibe ich dieses Buch?</h1>
      <p className="sub">Dein Vorname steht auf dem Umschlag und begleitet dich durch jedes Kapitel.</p>
      <div style={{ margin: "0 0 26px" }}><BookCover name={n.trim() || undefined} sun={pv?.sun} moon={pv?.moon} asc={pv?.asc} chart={chart} birth={s.date ? `${fmtDate(s.date)} · ${s.place?.name ?? ""}` : undefined} width={170} /></div>
      <label className="field-lbl" htmlFor="fn">Vorname</label>
      <input id="fn" type="text" autoComplete="given-name" value={n} maxLength={40} placeholder="Dein Vorname" onChange={(e) => setN(e.target.value)} />
      <p className="field-lbl" id="anrede-lbl" style={{ marginTop: 20 }}>Wie darf ich dich in deinem Buch ansprechen?</p>
      <div className="anrede" role="radiogroup" aria-labelledby="anrede-lbl">
        {ANREDE.map((o) => (
          <button key={o.key} type="button" role="radio" aria-checked={a === o.key} className={`pill ${a === o.key ? "sel" : ""}`} onClick={() => setA(o.key)}>{o.label}</button>
        ))}
      </div>
      <div className="spacer" />
      <button className="cta" disabled={!ok} onClick={() => { set({ firstName: n.trim(), anrede: a }); next(); }}>Weiter</button>
    </div>
  );
}

function CalcStep({ s, next }: { s: QuizState; next: () => void }) {
  const chart = useMemo(() => s.date && s.place ? skyChart({ date: s.date, time: s.time ?? null, lat: s.place.lat, lon: s.place.lon }) : null, [s.date, s.time, s.place]);
  const [n, setN] = useState(0);
  const total = chart ? chart.planets.length : 0;
  useEffect(() => {
    if (n > total + 2) { const t = setTimeout(next, 700); return () => clearTimeout(t); }
    const t = setTimeout(() => setN((x) => x + 1), n === 0 ? 500 : 520);
    return () => clearTimeout(t);
  }, [n, total, next]);
  if (!chart) return null;
  const cur = chart.planets[Math.min(n, total) - 1];
  const line = n === 0 ? <>Ich lese den Himmel über {s.place?.name} …</>
    : n <= total ? <>{PLANET_NAME[cur.key]} <b>{cur.deg}° {cur.sign}</b></>
    : n === total + 1 ? <>Ich verbinde die Aspekte zwischen deinen Planeten …</>
    : <>Dein Himmel ist berechnet. <b>{s.time ? "Fast 100 Seiten" : "Rund 80 Seiten"}</b> warten auf dich.</>;
  return (
    <div className="step calc">
      <h1 className="q center">{s.firstName}, ich berechne deinen Himmel</h1>
      <p className="sub center">Mit den exakten Planetenständen vom Moment deiner Geburt.</p>
      <Wheel chart={chart} size={290} reveal={n} />
      <p className="calc-line" aria-live="polite">{line}</p>
      <div className="bar"><i style={{ width: `${Math.min(100, (n / (total + 2)) * 100)}%` }} /></div>
    </div>
  );
}

function EmailStep({ s, set, giftCode, onDone }: { s: QuizState; set: (p: Partial<QuizState>) => void; giftCode?: string; onDone: () => void }) {
  const [email, setEmail] = useState(s.email || "");
  const [nl, setNl] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ok = validEmail(email);
  const hint = email.includes("@") ? emailSuggestion(email) : null;
  async function submit() {
    setBusy(true); setErr("");
    const r = await fetch("/api/lead", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ firstName: s.firstName, date: s.date, time: s.time ?? null, place: s.place, concern: s.concern,
        anrede: s.anrede, email: normEmail(email), newsletter: nl, utm: s.utm, gift: giftCode ?? null }) }).catch(() => null);
    if (!r || !r.ok) { setErr("Diese E-Mail-Adresse konnte nicht gespeichert werden. Bitte prüfe die Schreibweise."); setBusy(false); return; }
    const j = await r.json();
    set({ email: normEmail(email), newsletter: nl, leadId: j.leadId ?? undefined });
    track("Lead");
    onDone();
  }
  return (
    <div className="step email-step">
      <img className="lena-arch sm" src="/art/lena-arch.jpg" alt="" width={640} height={720} />
      <h1 className="q">Dein Sternenprofil ist fertig, {s.firstName}</h1>
      <p className="sub">Wohin darf ich es dir schicken? Du siehst dein Ergebnis sofort und bekommst es zusätzlich per E-Mail, damit es nicht verloren geht.</p>
      <label className="field-lbl" htmlFor="em">E-Mail-Adresse</label>
      <input id="em" type="email" autoComplete="email" inputMode="email" placeholder="name@beispiel.de" value={email} onChange={(e) => setEmail(e.target.value)} />
      {hint && <button type="button" className="mail-hint" onClick={() => setEmail(hint)}>Meintest du <b>{hint}</b>?</button>}
      {!ok && email.length > 5 && !hint && email.includes("@") && /[.][a-z]{2,}$/i.test(email) && <p className="mail-hint err">Diese Adresse enthält ein ungültiges Zeichen.</p>}
      <label className="check">
        <input type="checkbox" checked={nl} onChange={(e) => setNl(e.target.checked)} />
        <span>Ich möchte Lenas Sternenpost mit Impulsen zu meinen Sternen und Angeboten per E-Mail bekommen. Abmeldung jederzeit.</span>
      </label>
      {err && <p className="note" style={{ color: "#F2A99A" }}>{err}</p>}
      <div className="spacer" />
      <button className="cta" disabled={!ok || busy} onClick={submit}>{busy ? "Einen Moment …" : "Mein Ergebnis ansehen"}</button>
      <p className="note c">Kein Spam. Deine Daten nutze ich nur für dein Sternenprofil{nl ? " und die Sternenpost, die du per E-Mail noch bestätigst" : ""}. <a href="/datenschutz" target="_blank">Datenschutz</a></p>
    </div>
  );
}
