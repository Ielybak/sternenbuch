import { NextRequest, NextResponse } from "next/server";

// Suggestions de villes (Open-Meteo, gratuit, sans clé), priorité DACH.
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 2) return NextResponse.json([]);
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=de&format=json`;
  const r = await fetch(url, { next: { revalidate: 86400 } });
  if (!r.ok) return NextResponse.json([], { status: 502 });
  const data = (await r.json()) as { results?: Array<{ name: string; country?: string; country_code?: string; admin1?: string; latitude: number; longitude: number; population?: number }> };
  const rank = (cc?: string) => (cc === "DE" ? 0 : cc === "AT" ? 1 : cc === "CH" ? 2 : 3);
  const out = (data.results || [])
    .sort((a, b) => rank(a.country_code) - rank(b.country_code) || (b.population || 0) - (a.population || 0))
    .slice(0, 6)
    .map((x) => ({ name: x.name, country: x.country || "", admin1: x.admin1, lat: x.latitude, lon: x.longitude }));
  return NextResponse.json(out);
}
