"use client";
// Page résultat, construite comme une page de vente :
// profil unique → ce que le livre va révéler (5 bénéfices ancrés dans son thème, fin floutée) → le livre → la lettre de Lena → projection → offre.
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { preview } from "@/lib/astro";
import { skyChart } from "@/lib/chart";
import { MOON_LINE, SUN_TRAITS } from "@/lib/content";
import { benefits, IN_SIGN, ELEMENT } from "@/lib/teasers";
import { loadQuiz, type QuizState } from "@/lib/store";
import { BookCover, Glyph, Ornament, SignIcon, Wheel } from "@/components/Sky";
import Footer from "@/components/Footer";

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const fmtDate = (d: string) => { const [y, m, day] = d.split("-").map(Number); return `${day}. ${MONTHS[m - 1]} ${y}`; };
const Lock = () => <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>;
const ICON: Record<string, string> = { ich: "sun", liebe: "venus", neuanfang: "node", familie: "saturn", jahr: "jupiter" };
const ELEM_ART: Record<string, string> = { Erde: "die Erde", Luft: "die Luft", Feuer: "das Feuer", Wasser: "das Wasser" };

function Result() {
  const router = useRouter();
  const gift = useSearchParams().get("gift");
  const [s, setS] = useState<QuizState | null>(null);
  useEffect(() => {
    const q = loadQuiz();
    if (!q.firstName || !q.date || !q.place) { router.replace("/"); return; }
    setS(q);
  }, [router]);
  const data = useMemo(() => {
    if (!s?.date || !s.place) return null;
    const input = { date: s.date, time: s.time ?? null, lat: s.place.lat, lon: s.place.lon };
    const chart = skyChart(input);
    const pv = preview(input);
    return { pv, chart, bn: benefits(chart, SUN_TRAITS[pv.sun][0]) };
  }, [s]);
  if (!s || !data) return <div className="shell" />;
  const { pv, chart, bn } = data;
  const name = s.firstName!;
  const offer = gift ? `/angebot?gift=${encodeURIComponent(gift)}` : "/angebot";
  const [t1, t2] = SUN_TRAITS[pv.sun];
  const focus = s.concern ?? "ich";
  const ordered = [...bn.filter((b) => b.key === focus), ...bn.filter((b) => b.key !== focus)];
  const birth = `${fmtDate(s.date!)} · ${s.place!.name}`;

  return (
    <>
      <main className="page">
        <div className="page-top"><div className="mark-pill"><div className="mark" translate="no">Lenas Sternenbuch</div></div></div>

        <section className="split hero-split">
          <div className="hero">
            <p className="eyebrow">Dein Geburtshimmel</p>
            <h1>{name}, dein Himmel ist einzigartig</h1>
            <p>Am {fmtDate(s.date!)}{s.time ? ` um ${s.time} Uhr` : ""} in {s.place!.name} standen die Planeten so, wie sie nie wieder stehen werden.
              {pv.asc ? <> Nur <b className="gold">einer von 1.728</b> Menschen teilt deine Kombination aus Sonne, Mond und Aszendent.</> : <> Nur <b className="gold">einer von 144</b> Menschen teilt deine Kombination aus Sonne und Mond.</>}</p>
            <div className="recap">
              <span>{name} · {fmtDate(s.date!)}{s.time ? ` · ${s.time}` : ""} · {s.place!.name}</span>
              <a href="/?step=date">Ändern</a>
            </div>
            <div className="trio">
              <div><SignIcon sign={pv.sun} size={24} /><span>Sonne</span><b>{pv.sun}</b></div>
              <div><SignIcon sign={pv.moon} size={24} /><span>Mond</span><b>{pv.moon}</b></div>
              <div>{pv.asc ? <SignIcon sign={pv.asc} size={24} /> : <i className="q-mark">?</i>}<span>Aszendent</span><b>{pv.asc ?? "ohne Uhrzeit"}</b></div>
            </div>
          </div>
          <div className="wheel-hero"><Wheel chart={chart} size={380} /></div>
        </section>

        <section className="block narrow">
          <p className="eyebrow c">Was dein Sternenbuch dir zeigt</p>
          <h2 className="c">In deinem Himmel steht mehr, als du ahnst</h2>
          <Ornament />
          <p className="lead c">Ein gewöhnliches Horoskop kennt nur dein Sternzeichen. Dein Buch deutet jeden Planeten, jedes Haus und jeden Aspekt deines Himmels. Hier sind fünf Stellen daraus.</p>
          <div className="benefits">
            {ordered.map((b, i) => (
              <article className={`benefit${i === 0 ? " focus" : ""}`} key={b.key}>
                <div className="b-head">
                  <svg className="b-ic" viewBox="0 0 40 40" aria-hidden><circle cx="20" cy="20" r="19" fill="none" stroke="currentColor" strokeOpacity=".4" /><Glyph k={ICON[b.key]} x={20} y={20} size={20} /></svg>
                  <div>{i === 0 && <span className="tag">Dein Herzensthema</span>}<h3>{b.title}</h3><p className="b-sub">{b.sub}</p></div>
                </div>
                <p className="b-text">{b.visible} <span className="blur" aria-hidden>{b.hidden}</span></p>
                <span className="lock"><Lock /> Kapitel „{b.chapter}“ in deinem Buch</span>
              </article>
            ))}
          </div>
          <p className="more">Und das ist erst der Anfang: <b>15 Kapitel, rund 60 Seiten</b>, nur über dich.</p>
        </section>

        <section className="block split book-split">
          <div className="book-col"><BookCover name={name} sun={pv.sun} moon={pv.moon} asc={pv.asc} chart={chart} birth={birth} width={250} /></div>
          <div>
            <p className="eyebrow">Dein persönliches Buch</p>
            <h2>Dein Buch ist bereit, geschrieben zu werden</h2>
            <ul className="ticks">
              <li>Berechnet aus deinem exakten Geburtsmoment mit den Ephemeriden der NASA</li>
              <li>Deine Persönlichkeit, deine Liebe, deine Lebensaufgabe</li>
              <li>Dein Jahr 2027 Monat für Monat, mit deinen günstigsten Zeiten</li>
              <li>Als schönes PDF in etwa 10 Minuten in deinem Postfach</li>
            </ul>
            <a className="cta" href={offer}>Mein Sternenbuch ansehen</a>
          </div>
        </section>

        <section className="block narrow">
          <div className="letter">
            <img className="lena-arch letter-lena" src="/art/lena-arch.jpg" alt="" width={640} height={720} loading="lazy" />
            <h3>Ein Brief an dich</h3>
            <p>Liebe {name},</p>
            <p>als du geboren wurdest, stand die Sonne {IN_SIGN[pv.sun]} und der Mond {IN_SIGN[pv.moon]}{pv.asc ? `, während am östlichen Horizont das Zeichen ${pv.asc} aufstieg` : ""}. Dein Element ist {ELEM_ART[ELEMENT[pv.sun]]}.</p>
            <p>{t1}: So erleben dich viele Menschen. {t2}. Und doch ist das nur ein Teil von dir. {MOON_LINE[pv.moon]}</p>
            <p className="blur" aria-hidden>Genau hier beginnt deine Geschichte. In deinem Himmel gibt es eine Spannung, die dich seit Jahren begleitet, zwischen dem, was du für andere bist, und dem, was du dir selbst wünschst.</p>
            <p className="blur" aria-hidden>Dieses Buch ist keine Vorhersage und kein Urteil. Es ist eine Landkarte deiner Stärken, deiner Muster und deines Weges.</p>
            <div className="fade"><span>Den ganzen Brief liest du in deinem Buch</span></div>
          </div>
        </section>

        <section className="block narrow c">
          <Ornament />
          <p className="eyebrow c">{name}, stell dir vor</p>
          <p className="quote">Du verstehst endlich, warum du liebst, wie du liebst. Du weißt, was deine Aufgabe ist. Und du kennst die Monate, in denen 2027 der Wind auf deiner Seite steht.</p>
          <div style={{ marginTop: 28 }}><a className="cta" href={offer}>Mein Sternenbuch ansehen</a></div>
          <p className="note c">Dein Sternenprofil ist vollständig. Dein Buch kann sofort geschrieben werden.</p>
        </section>
      </main>
      <Footer />
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<div className="shell" />}><Result /></Suspense>;
}
