import { NextRequest, NextResponse } from "next/server";

const BASE = "https://v3.football.api-sports.io";
type Match = { goals: { home: number | null; away: number | null } };

async function teamRate(teamId: number, key: string) {
  const response = await fetch(`${BASE}/fixtures?team=${teamId}&last=10`, {
    headers: { "x-apisports-key": key }, cache: "no-store"
  });
  if (!response.ok) throw new Error("No se pudo consultar el historial de un equipo.");
  const data = await response.json();
  const matches: Match[] = data.response || [];
  const valid = matches.filter(m => m.goals.home !== null && m.goals.away !== null);
  const over = valid.filter(m => (m.goals.home || 0) + (m.goals.away || 0) >= 4).length;
  return { rate: valid.length ? Math.round(over / valid.length * 100) : 0, games: valid.length };
}

export async function POST(request: NextRequest) {
  const key = process.env.API_FOOTBALL_KEY;
  if (!key) return NextResponse.json({ error: "Falta configurar API_FOOTBALL_KEY." }, { status: 503 });
  try {
    const body = await request.json();
    const fixtureId = Number(body.fixtureId);
    if (!Number.isInteger(fixtureId) || fixtureId <= 0) return NextResponse.json({ error: "Partido no válido." }, { status: 400 });
    const fixtureResponse = await fetch(`${BASE}/fixtures?id=${fixtureId}`, {
      headers: { "x-apisports-key": key }, cache: "no-store"
    });
    const fixtureData = await fixtureResponse.json();
    const fixture = fixtureData.response?.[0];
    if (!fixture) return NextResponse.json({ error: "No se encontró el partido." }, { status: 404 });
    const [home, away] = await Promise.all([
      teamRate(fixture.teams.home.id, key), teamRate(fixture.teams.away.id, key)
    ]);
    const totalGames = home.games + away.games;
    const combinedRate = totalGames ? Math.round((home.rate * home.games + away.rate * away.games) / totalGames) : 0;
    return NextResponse.json({ analysis: {
      homeRate: home.rate, awayRate: away.rate, combinedRate,
      homeGames: home.games, awayGames: away.games,
      sample: `${totalGames} partidos recientes`
    }});
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Error al analizar el partido." }, { status: 502 });
  }
}
