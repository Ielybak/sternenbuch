"use client";
// Commentaires de la communauté : citation qui change toute seule (fondu) et bandeau qui défile en continu.
import { useEffect, useState } from "react";
import { COMMENTS } from "@/lib/community";

export function RotatingQuote({ every = 5500 }: { every?: number }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setI((x) => (x + 1) % COMMENTS.length), every);
    return () => clearInterval(t);
  }, [paused, every]);
  return (
    <figure className="tk-quote rot" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)} aria-live="polite">
      {COMMENTS.map((c, k) => (
        <div key={c.name} className={`rq${k === i ? " on" : ""}`} aria-hidden={k !== i}>
          <blockquote>„{c.text}“</blockquote>
          <figcaption><b>{c.name}</b>{c.sign ? ` · ${c.sign}` : ""}</figcaption>
        </div>
      ))}
      <div className="rq-dots" aria-hidden>{COMMENTS.map((c, k) => <i key={c.name} className={k === i ? "on" : ""} />)}</div>
    </figure>
  );
}

export function CommentMarquee() {
  const list = [...COMMENTS, ...COMMENTS]; // doublé pour une boucle sans couture
  return (
    <div className="marquee" aria-label="Kommentare aus Lenas Community">
      <div className="marquee-track">
        {list.map((c, k) => (
          <figure className="cmt" key={k} aria-hidden={k >= COMMENTS.length}>
            <span className="cmt-av" aria-hidden>{c.name[0]}</span>
            <div><blockquote>„{c.text}“</blockquote>
            <figcaption><b>{c.name}</b>{c.sign ? ` · ${c.sign}` : ""}</figcaption></div>
          </figure>
        ))}
      </div>
    </div>
  );
}
