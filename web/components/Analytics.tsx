"use client";
// Compte une vue à chaque changement de page (mesure maison sans cookie, voir lib/analytics.ts).
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ev } from "@/lib/analytics";

export default function Analytics() {
  const path = usePathname();
  useEffect(() => { ev("page_view", { path }); }, [path]);
  return null;
}
