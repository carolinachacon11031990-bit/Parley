import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";

const BASE = "https://v3.football.api-sports.io";
const FREE_PLAN_SEASONS = [2024, 2023, 2022];
type Match = {
  fixture: { date: string; status: { short: string } };
  goals: { home: number | null; away: number | null };
};

async function cachedApi(url: string, key: string) {
  const read = unstable_cache(async () => {
    const response = await fetch(url, {
      headers: { "x-apisports-key": key }, cache: "no-store"
    });
    const data = await response.json();
    const error = apiError(data);
    if (!response.ok || error) throw new Error(error || `API-Football respondió con estado ${response.status}.`);
    return data;
  }, ["api-football-analysis", url, key.slice(-6)], { revalidate: 86400 });
  return read();
}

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
  const allMatches: Match[] = [];
  const errors: string[] = [];

  // Free API subscriptions may only expose historical seasons (2022–2024).
  for (const season of FREE_PLAN_SEASONS) {
    let data: any;
    try {
      data = await cachedApi(`${BASE}/fixtures?team=${teamId}&season=${season}`, key);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : `Error consultando temporada ${season}`);
      continue;
    }
    const providerError = apiError(data);
    if (!response.ok || providerError) {
      errors.push(providerError || `Error consultando temporada ${season}`);
      continue;
    }
    if (Array.isArray(data.response)) allMatches.push(...data.response);
  }

  const completed = allMatches
    .filter(m =>
      ["FT", "AET", "PEN"].includes(m?.fixture?.status?.short) &&
      m?.goals && m.goals.home !== null && m.goals.home !== undefined &&
      m.goals.away !== null && m.goals.away !== undefined
    )
    .sort((a, b) => new Date(b.fixture.date).getTime() - new Date(a.fixture.date).getTime())
    .filter((match, index, list) => list.findIndex(x => x.fixture.date === match.fixture.date &&
      x.goals.home === match.goals.home && x.goals.away === match.goals.away) === index)
    .slice(0, 10);

  if (!completed.length && errors.length === FREE_PLAN_SEASONS.length) {
    throw new Error(`El plan gratuito no permitió consultar el historial: ${errors[0]}`);
  }

  const over = completed.filter(m => m.goals.home! + m.goals.away! >= 4).length;
  const btts = completed.filter(m => m.goals.home! > 0 && m.goals.away! > 0).length;
  return {
    rate: completed.length ? Math.round(over / completed.length * 100) : null,
    bttsRate: completed.length ? Math.round(btts / completed.length * 100) : null,
    games: completed.length,
    over,
    btts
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

    const fixtureData = await cachedApi(`${BASE}/fixtures?id=${fixtureId}`, key);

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
    const totalBtts = home.btts + away.btts;
    const combinedBttsRate = totalGames ? Math.round(totalBtts / totalGames * 100) : null;

    return NextResponse.json({ analysis: {
      homeRate: home.rate,
      awayRate: away.rate,
      combinedRate,
      homeBttsRate: home.bttsRate,
      awayBttsRate: away.bttsRate,
      combinedBttsRate,
      homeGames: home.games,
      awayGames: away.games,
      sample: `${totalGames} partidos recientes disponibles (temporadas 2022–2024)`
    }});
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Error al analizar el partido."
    }, { status: 502 });
  }
}
