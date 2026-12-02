import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import CookieBanner from "@/components/CookieBanner";
import Analytics from "@/components/Analytics";
import SkyBg from "@/components/SkyBg";
import "./globals.css";

const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], style: ["normal", "italic"], variable: "--font-serif" });
const sans = Jost({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Lenas Sternenbuch · Dein persönliches Geburtshoroskop",
  description: "Beantworte ein paar Fragen und Lena schreibt dein persönliches Sternenbuch, berechnet aus deinem exakten Geburtshimmel.",
  robots: { index: true, follow: true },
};
export const viewport: Viewport = { themeColor: "#0B1026", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <SkyBg />
        {children}
        <CookieBanner />
        <Analytics />
      </body>
    </html>
  );
}
