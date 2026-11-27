import Footer from "@/components/Footer";

export default function Bestaetigt() {
  return (
    <>
      <main className="page" style={{ textAlign: "center" }}>
        <h1 className="hero-title">Willkommen bei Lenas Sternenpost ✦</h1>
        <p className="sub">Deine Anmeldung ist bestätigt. Ab jetzt bekommst du jede Woche persönliche Impulse aus den Sternen.</p>
        <a className="cta" href="/angebot">Zurück zu meinem Sternenbuch</a>
      </main>
      <Footer />
    </>
  );
}
