import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter } from "next/font/google";
import { isAdmin } from "@/lib/admin";
import Login from "./Login";
import Sidebar from "./Sidebar";
import { logout } from "./actions";
import "./admin.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-inter" });

export const metadata: Metadata = { title: "Pilotage · Lenas Sternenbuch", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!process.env.ADMIN_PASSWORD)
    return <div className={`adm ${inter.variable}`} lang="fr"><div className="adm-login-wrap"><div className="adm-login"><h1>Pilotage</h1><p>Ajouter la variable ADMIN_PASSWORD dans Vercel pour activer cette page.</p></div></div></div>;
  if (!(await isAdmin())) return <div className={`adm ${inter.variable}`} lang="fr"><div className="adm-login-wrap"><Login /></div></div>;
  return (
    <div className={`adm ${inter.variable}`} lang="fr">
      <aside className="adm-side">
        <div className="adm-brand">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></svg>
          Lena · Sternenbuch
        </div>
        <Suspense fallback={null}><Sidebar /></Suspense>
        <div className="adm-side-foot">
          <p>✓ Tes visites ne sont pas comptées dans les statistiques sur cet appareil.</p>
          <form action={logout}><button>Se déconnecter</button></form>
        </div>
      </aside>
      <main className="adm-main">{children}</main>
    </div>
  );
}
