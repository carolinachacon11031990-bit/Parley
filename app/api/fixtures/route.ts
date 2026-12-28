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
      const details = Array.isArray(data.errors)
        ? data.errors.join("; ")
        : typeof data.errors === "object"
          ? Object.entries(data.errors).filter(([, value]) => value !== null && value !== "" && value !== false).map(([name, value]) => `${name}: ${String(value)}`).join("; ")
          : String(data.errors || "");
      console.error("API-Football fixtures error", response.status, details);
      return NextResponse.json({
        error: details
          ? `API-Football: ${details}`
          : `API-Football respondió con estado ${response.status}. Revisa la clave y el límite de tu plan.`
      }, { status: 502 });
    }
    return NextResponse.json({ fixtures: data.response || [], date, timezone: "America/Caracas" });
  } catch {
    return NextResponse.json({ error: "No fue posible conectar con el proveedor de datos." }, { status: 502 });
  }
}
