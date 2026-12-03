"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const I = {
  home: <path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z" />,
  sales: <><circle cx="12" cy="12" r="9" /><path d="M14.5 9.2c-.5-.8-1.5-1.2-2.5-1.2-1.4 0-2.5.8-2.5 2s1.1 1.6 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1 0-2-.4-2.5-1.2M12 6.5v11" /></>,
  funnel: <path d="M3 5h18l-7 8v6l-4-2v-4z" />,
  video: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M10 9l5 3-5 3z" /></>,
  wallet: <><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18M16 14.5h2" /></>,
  chart: <path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-6" />,
  people: <><circle cx="9" cy="8" r="3.2" /><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 5.2a3 3 0 010 5.6M18 13.8c1.8.7 3 2.6 3 5.2" /></>,
};
const NAV: { href: string; label: string; short: string; icon: keyof typeof I }[] = [
  { href: "/admin", label: "Vue d'ensemble", short: "Accueil", icon: "home" },
  { href: "/admin/ventes", label: "Ventes", short: "Ventes", icon: "sales" },
  { href: "/admin/tunnel", label: "Trafic & tunnel", short: "Tunnel", icon: "funnel" },
  { href: "/admin/contacts", label: "Contacts", short: "Contacts", icon: "people" },
  { href: "/admin/contenu", label: "Contenu TikTok/YouTube", short: "Contenu", icon: "video" },
  { href: "/admin/depenses", label: "Dépenses", short: "Dépenses", icon: "wallet" },
  { href: "/admin/analyses", label: "Analyses", short: "Analyses", icon: "chart" },
];

export default function Sidebar() {
  const path = usePathname();
  const p = useSearchParams().get("p");
  return (
    <nav className="adm-nav" aria-label="Sections">
      {NAV.map((n) => (
        <Link key={n.href} href={p ? `${n.href}?p=${p}` : n.href} className={path === n.href ? "on" : ""} aria-current={path === n.href ? "page" : undefined}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[n.icon]}</svg>
          <span className="long">{n.label}</span><span className="short">{n.short}</span>
        </Link>
      ))}
    </nav>
  );
}
