import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
const BASE = "https://v3.football.api-sports.io";

export async function GET() {
  const key = process.env.API_FOOTBALL_KEY;
  if (!key) return NextResponse.json({ error: "Falta configurar API_FOOTBALL_KEY." }, { status: 503 });
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Caracas", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
  try {
    const response = await fetch(`${BASE}/fixtures?date=${date}&timezone=America/Caracas`, {
      headers: { "x-apisports-key": key }, next: { revalidate: 300 }
    });
    const data = await response.json();
    if (!response.ok || data.errors && Object.keys(data.errors).length) {
      return NextResponse.json({ error: "La API de fútbol rechazó la solicitud. Revisa tu clave o el límite del plan." }, { status: 502 });
    }
    return NextResponse.json({ fixtures: data.response || [], date, timezone: "America/Caracas" });
  } catch {
    return NextResponse.json({ error: "No fue posible conectar con el proveedor de datos." }, { status: 502 });
  }
}
