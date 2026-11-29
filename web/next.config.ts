import type { NextConfig } from "next";

// Domaine principal : lenas-sternenbuch.de. www et l'ancienne adresse vercel.app y renvoient.
// /api est exclu : les webhooks (Stripe, moteur) ne suivent pas les redirections.
const OLD_HOSTS = ["www.lenas-sternenbuch.de", "sternenbuch.vercel.app"];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return OLD_HOSTS.map((value) => ({
      source: "/:path((?!api/).*)",
      has: [{ type: "host" as const, value }],
      destination: "https://lenas-sternenbuch.de/:path",
      permanent: true,
    }));
  },
};

export default nextConfig;
