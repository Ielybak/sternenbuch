"use client";
// Page résultat : le ciel de la cliente, trois révélations commencées puis floutées, la lettre de Lena, puis l'offre.
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { preview } from "@/lib/astro";
import { skyChart } from "@/lib/chart";
import { MOON_LINE, SUN_TRAITS } from "@/lib/content";
import { teasers, IN_SIGN } from "@/lib/teasers";
import { loadQuiz, type QuizState } from "@/lib/store";
import { BookCover, SignIcon, Wheel } from "@/components/Sky";
import Footer from "@/components/Footer";

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const fmtDate = (d: string) => { const [y, m, day] = d.split("-").map(Number); return `${day}. ${MONTHS[m - 1]} ${y}`; };
const Lock = () => <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>;
const Star = () => <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0l1.6 6.4L16 8l-6.4 1.6L8 16l-1.6-6.4L0 8l6.4-1.6z" /></svg>;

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
    return { pv: preview(input), chart, tz: teasers(chart) };
  }, [s]);
  if (!s || !data) return <div className="shell" />;
  const { pv, chart, tz } = data;
  const name = s.firstName!;
  const offer = gift ? `/angebot?gift=${encodeURIComponent(gift)}` : "/angebot";
  const [t1, t2] = SUN_TRAITS[pv.sun];

  return (
    <>
      <main className="page">
        <div className="page-top"><div className="mark" translate="no">Lenas Sternenbuch</div></div>
        <section className="hero">
          <h1>{name}, so stand dein Himmel</h1>
          <p>Am {fmtDate(s.date!)}{s.time ? ` um ${s.time} Uhr` : ""} in {s.place!.name}. Genau so werden die Planeten nie wieder stehen.</p>
        </section>
        <div style={{ margin: "18px auto 0", maxWidth: 330 }}><Wheel chart={chart} size={330} /></div>
        <div className="big3">
          <div><SignIcon sign={pv.sun} size={26} /><div className="k">Sonne</div><div className="v">{pv.sun}</div></div>
          <div><SignIcon sign={pv.moon} size={26} /><div className="k">Mond</div><div className="v">{pv.moon}</div></div>
          <div>{pv.asc ? <SignIcon sign={pv.asc} size={26} /> : <div style={{ height: 26 }} />}<div className="k">Aszendent</div><div className="v">{pv.asc ?? "–"}</div></div>
        </div>

        <section className="block">
          <h2>Was dein Himmel über dich verrät</h2>
          <p className="lead">Drei Stellen aus deinem Horoskop. Die vollständige Deutung steht in deinem Buch.</p>
          {tz.map((t) => (
            <article className="teaser" key={t.title}>
              <h3><Star />{t.title}</h3>
              <p>{t.visible} <span className="blur" aria-hidden>{t.hidden}</span></p>
              <span className="lock"><Lock /> Weiterlesen in deinem Sternenbuch</span>
            </article>
          ))}
        </section>

        <section className="block" style={{ textAlign: "center" }}>
          <BookCover name={name} sun={pv.sun} moon={pv.moon} asc={pv.asc} chart={chart} birth={`${fmtDate(s.date!)} · ${s.place!.name}`} width={230} />
          <h2 style={{ marginTop: 30 }}>Dein Buch ist bereit, geschrieben zu werden</h2>
          <p className="lead">Etwa 70 Seiten über dich, deine Liebe und dein Jahr 2027. In 10 Minuten in deinem Postfach.</p>
          <a className="cta" href={offer}>Mein Sternenbuch ansehen</a>
        </section>

        <section className="block">
          <div className="letter">
            <h3>Ein Brief an dich</h3>
            <p>Liebe {name},</p>
            <p>als du geboren wurdest, stand die Sonne {IN_SIGN[pv.sun]} und der Mond {IN_SIGN[pv.moon]}{pv.asc ? `, während am östlichen Horizont das Zeichen ${pv.asc} aufstieg` : ""}.</p>
            <p>{t1}: So erleben dich viele Menschen. {t2}. Und doch ist das nur ein Teil von dir. {MOON_LINE[pv.moon]}</p>
            <p className="blur" aria-hidden>Genau hier beginnt deine Geschichte. In deinem Himmel gibt es eine Spannung, die dich seit Jahren begleitet, zwischen dem, was du für andere bist, und dem, was du dir selbst wünschst.</p>
            <p className="blur" aria-hidden>Dieses Buch ist keine Vorhersage und kein Urteil. Es ist eine Landkarte deiner Stärken, deiner Muster und deines Weges.</p>
            <div className="fade"><span>Den ganzen Brief liest du in deinem Buch</span></div>
          </div>
        </section>

        <section className="block">
          <p className="quote">Stell dir vor, du verstehst endlich, warum du liebst, wie du liebst. Und weißt, welche Monate 2027 auf deiner Seite sind.</p>
          <div style={{ marginTop: 28 }}><a className="cta" href={offer}>Mein Sternenbuch ansehen</a></div>
        </section>
      </main>
      <Footer />
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<div className="shell" />}><Result /></Suspense>;
}
