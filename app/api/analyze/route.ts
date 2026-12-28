import { NextRequest, NextResponse } from "next/server";

const BASE = "https://v3.football.api-sports.io";
type Match = { goals: { home: number | null; away: number | null } };

function apiError(data: any) {
  if (!data?.errors) return "";
  if (Array.isArray(data.errors)) return data.errors.join("; ");
  if (typeof data.errors === "object") {
    return Object.entries(data.errors)
      .filter(([, value]) => value !== null && value !== "" && value !== false)
      .map(([key, value]) => `${key}: ${String(value)}`)
      .join("; ");
  }
  return String(data.errors);
}

async function teamRate(teamId: number, key: string) {
  const response = await fetch(`${BASE}/fixtures?team=${teamId}&last=10`, {
    headers: { "x-apisports-key": key }, cache: "no-store"
  });
  const data = await response.json();
  const providerError = apiError(data);
  if (!response.ok || providerError) {
    throw new Error(providerError || "El proveedor no pudo consultar el historial del equipo.");
  }

  const matches: Match[] = Array.isArray(data.response) ? data.response : [];
  const valid = matches.filter(m =>
    m?.goals && m.goals.home !== null && m.goals.home !== undefined &&
    m.goals.away !== null && m.goals.away !== undefined
  );
  const over = valid.filter(m => m.goals.home! + m.goals.away! >= 4).length;
  return {
    rate: valid.length ? Math.round(over / valid.length * 100) : null,
    games: valid.length,
    over
  };
}

export async function POST(request: NextRequest) {
  const key = process.env.API_FOOTBALL_KEY;
  if (!key) return NextResponse.json({ error: "Falta configurar API_FOOTBALL_KEY en Vercel." }, { status: 503 });

  try {
    const body = await request.json();
    const fixtureId = Number(body.fixtureId);
    if (!Number.isInteger(fixtureId) || fixtureId <= 0) {
      return NextResponse.json({ error: "Partido no válido." }, { status: 400 });
    }

    const fixtureResponse = await fetch(`${BASE}/fixtures?id=${fixtureId}`, {
      headers: { "x-apisports-key": key }, cache: "no-store"
    });
    const fixtureData = await fixtureResponse.json();
    const fixtureError = apiError(fixtureData);
    if (!fixtureResponse.ok || fixtureError) {
      throw new Error(fixtureError || "El proveedor no pudo consultar el partido.");
    }

    const fixture = fixtureData.response?.[0];
    if (!fixture) {
      return NextResponse.json({ error: "El proveedor no devolvió información para este partido." }, { status: 404 });
    }

    const [home, away] = await Promise.all([
      teamRate(fixture.teams.home.id, key),
      teamRate(fixture.teams.away.id, key)
    ]);

    const totalGames = home.games + away.games;
    const totalOver = home.over + away.over;
    const combinedRate = totalGames ? Math.round(totalOver / totalGames * 100) : null;

    return NextResponse.json({ analysis: {
      homeRate: home.rate,
      awayRate: away.rate,
      combinedRate,
      homeGames: home.games,
      awayGames: away.games,
      sample: `${totalGames} partidos recientes`
    }});
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Error al analizar el partido."
    }, { status: 502 });
  }
}
