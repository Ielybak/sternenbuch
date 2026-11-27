import Footer from "./Footer";

export const TODO = ({ children }: { children: React.ReactNode }) => <span className="todo">{children}</span>;

export default function Legal({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <main className="legal">
        <p><a href="/">‹ Zurück</a></p>
        <h1>{title}</h1>
        {children}
      </main>
      <Footer />
    </>
  );
}
