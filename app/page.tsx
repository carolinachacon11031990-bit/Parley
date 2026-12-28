// Actualización TOP 5: redeploy trigger
"use client";

import { useCallback, useEffect, useState } from "react";

type Fixture = {
  fixture: { id: number; date: string; status: { short: string; long: string } };
  league: { name: string; country: string; logo: string };
  teams: { home: { id: number; name: string; logo: string }; away: { id: number; name: string; logo: string } };
  goals: { home: number | null; away: number | null };
};
type Analysis = { homeRate: number | null; awayRate: number | null; combinedRate: number | null; homeBttsRate: number | null; awayBttsRate: number | null; combinedBttsRate: number | null; homeGames: number; awayGames: number; sample: string };

function localTime(date: string) {
  return new Intl.DateTimeFormat("es-VE", { hour: "2-digit", minute: "2-digit", timeZone: "America/Caracas" }).format(new Date(date));
}
function dayLabel() {
  return new Intl.DateTimeFormat("es-VE", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Caracas" }).format(new Date());
}

export default function Home() {
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [analyses, setAnalyses] = useState<Record<number, Analysis>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState("");

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await fetch("/api/fixtures", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudieron cargar los partidos.");
      setFixtures(data.fixtures || []);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de conexión.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, [load]);

  async function analyze(id: number) {
    setAnalyses(old => ({ ...old }));
    try {
      const response = await fetch("/api/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixtureId: id })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo analizar.");
      setAnalyses(old => ({ ...old, [id]: data.analysis }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al analizar.");
    }
  }

  async function analyzeBatch() {
    if (batchRunning) return;
    const candidates = fixtures.filter(f => !analyses[f.fixture.id]).slice(0, 5);
    if (!candidates.length) {
      setBatchProgress(fixtures.length === 0
        ? "No hay partidos cargados todavía. Revisa el aviso del calendario y vuelve a intentarlo cuando la conexión esté activa."
        : "Los partidos disponibles ya tienen análisis.");
      return;
    }
    setBatchRunning(true);
    for (let i = 0; i < candidates.length; i++) {
      setBatchProgress(`Analizando ${i + 1} de ${candidates.length}: ${candidates[i].teams.home.name} – ${candidates[i].teams.away.name}`);
      await analyze(candidates[i].fixture.id);
      if (i < candidates.length - 1) await new Promise(resolve => setTimeout(resolve, 65000));
    }
    setBatchProgress("Etapa terminada. Los rankings se actualizaron.");
    setBatchRunning(false);
  }

  const upcoming = fixtures.filter(f => !["FT", "AET", "PEN"].includes(f.fixture.status.short));
  const completed = fixtures.filter(f => ["FT", "AET", "PEN"].includes(f.fixture.status.short));

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark">O3.5</span><span>OVER <b>3.5</b> RADAR<small>FOOTBALL GOALS INTELLIGENCE</small></span></a>
        <div className="top-actions"><span className="live-dot">SISTEMA ACTIVO</span><button className="refresh" onClick={load} disabled={refreshing}>↻ {refreshing ? "Actualizando" : "Actualizar"}</button></div>
      </header>

      <section className="hero">
        <div><div className="eyebrow"><span className="pulse" /> RADAR DIARIO · DATOS EN VIVO</div>
          <h1>Encuentra partidos<br /><em>con tendencia a goles.</em></h1>
          <p>Explora la jornada mundial y revisa qué equipos muestran mayor frecuencia histórica de 4 o más goles.</p>
        </div>
        <div className="date-card"><span>JORNADA DE HOY</span><strong>{dayLabel()}</strong><small>HORARIO VENEZUELA · UTC−4</small></div>
      </section>

      <section className="stats">
        <div className="stat"><span>PARTIDOS DEL DÍA</span><strong>{fixtures.length}</strong><small>Según disponibilidad de la API</small></div>
        <div className="stat"><span>POR COMENZAR / EN JUEGO</span><strong>{upcoming.length}</strong><small>Encuentros de la jornada</small></div>
        <div className="stat"><span>FINALIZADOS</span><strong>{completed.length}</strong><small>Resultados registrados</small></div>
        <div className="stat"><span>FILTRO DE REFERENCIA</span><strong>70%</strong><small>Frecuencia histórica objetivo</small></div>
      </section>

      <section className="top-ranking">
        <div className="section-heading"><div><span className="eyebrow">SELECCIÓN AUTOMÁTICA</span><h2>TOP 5 OVER 3.5</h2></div><button className="analyze" onClick={analyzeBatch} disabled={batchRunning}>{batchRunning ? "Analizando…" : "Analizar próximos 5"} ↗</button></div>
        <p className="ranking-note">Top 5 provisional de los partidos evaluados, ordenado por frecuencia histórica combinada. El plan gratuito obliga a consultar por etapas.</p>
        {batchProgress && <div className="notice">{batchProgress}{batchRunning ? " Mantén esta página abierta." : ""}</div>}
        {Object.entries(analyses).filter(([, a]) => a.combinedRate !== null).sort((x, y) => (y[1].combinedRate ?? -1) - (x[1].combinedRate ?? -1)).slice(0, 5).length === 0
          ? <div className="empty">Todavía no hay partidos evaluados. Cuando cargue el calendario, pulsa «Analizar próximos 5» para comenzar.</div>
          : <div className="fixture-list">{Object.entries(analyses).filter(([, a]) => a.combinedRate !== null).sort((x, y) => (y[1].combinedRate ?? -1) - (x[1].combinedRate ?? -1)).slice(0, 5).map(([id, a], index) => {
            const match = fixtures.find(f => f.fixture.id === Number(id));
            if (!match) return null;
            return <article className="fixture" key={id}><div className="league"><span>#{index + 1} · {match.league.country} · {match.league.name}</span><span className="match-status">{a.combinedRate! >= 70 ? "SUPERA 70%" : "BAJO 70%"}</span></div><div className="match-main"><div className="team home"><img src={match.teams.home.logo} alt="" /><strong>{match.teams.home.name}</strong></div><div className="score"><b className={a.combinedRate! >= 70 ? "good" : ""}>{a.combinedRate}%</b><small>FRECUENCIA</small></div><div className="team away"><img src={match.teams.away.logo} alt="" /><strong>{match.teams.away.name}</strong></div></div><div className="analysis-detail"><span>Local: <b>{a.homeRate ?? "Sin datos"}{a.homeRate === null ? "" : "%"}</b> ({a.homeGames} juegos)</span><span>Visitante: <b>{a.awayRate ?? "Sin datos"}{a.awayRate === null ? "" : "%"}</b> ({a.awayGames} juegos)</span><small>Frecuencia histórica observada; no es una probabilidad predictiva.</small></div></article>;
          })}</div>}
      </section>

      <section className="top-ranking">
        <div className="section-heading"><div><span className="eyebrow">SELECCIÓN AUTOMÁTICA</span><h2>TOP 5 AMBOS MARCAN</h2></div></div>
        <p className="ranking-note">Ordenado por frecuencia histórica de partidos en los que ambos equipos anotaron, usando los últimos encuentros disponibles de cada club (temporadas 2022–2024).</p>
        {Object.entries(analyses).filter(([, a]) => a.combinedBttsRate !== null).sort((x, y) => (y[1].combinedBttsRate ?? -1) - (x[1].combinedBttsRate ?? -1)).slice(0, 5).length === 0
          ? <div className="empty">Aún no hay datos de ambos marcan. Analiza partidos para llenar este ranking.</div>
          : <div className="fixture-list">{Object.entries(analyses).filter(([, a]) => a.combinedBttsRate !== null).sort((x, y) => (y[1].combinedBttsRate ?? -1) - (x[1].combinedBttsRate ?? -1)).slice(0, 5).map(([id, a], index) => {
            const match = fixtures.find(f => f.fixture.id === Number(id));
            if (!match) return null;
            return <article className="fixture" key={`btts-${id}`}><div className="league"><span>#{index + 1} · {match.league.country} · {match.league.name}</span><span className="match-status">{a.combinedBttsRate! >= 70 ? "FRECUENCIA ALTA" : "FRECUENCIA OBSERVADA"}</span></div><div className="match-main"><div className="team home"><img src={match.teams.home.logo} alt="" /><strong>{match.teams.home.name}</strong></div><div className="score"><b className={a.combinedBttsRate! >= 70 ? "good" : ""}>{a.combinedBttsRate}%</b><small>AMBOS MARCAN</small></div><div className="team away"><img src={match.teams.away.logo} alt="" /><strong>{match.teams.away.name}</strong></div></div><div className="analysis-detail"><span>Local: <b>{a.homeBttsRate === null ? "Sin datos" : `${a.homeBttsRate}%`}</b></span><span>Visitante: <b>{a.awayBttsRate === null ? "Sin datos" : `${a.awayBttsRate}%`}</b></span><small>Frecuencia histórica, no probabilidad predictiva.</small></div></article>;
          })}</div>}
      </section>

      <div className="section-heading"><div><span className="eyebrow">CALENDARIO GLOBAL</span><h2>Partidos de hoy</h2></div><span className="timezone">◷ Caracas · UTC−4</span></div>
      {error && <div className="notice">{error}{error.includes("API_FOOTBALL_KEY") && <span> Configura la clave API_FOOTBALL_KEY en Vercel para activar los datos.</span>}</div>}
      {loading ? <div className="empty">Conectando con el calendario de fútbol…</div> :
        fixtures.length === 0 ? <div className="empty">No hay partidos disponibles para hoy en la cobertura de la API.</div> :
        <div className="fixture-list">{fixtures.map(f => {
          const a = analyses[f.fixture.id];
          const finished = ["FT", "AET", "PEN"].includes(f.fixture.status.short);
          return <article className="fixture" key={f.fixture.id}>
            <div className="league"><img src={f.league.logo} alt="" /> <span>{f.league.country} · {f.league.name}</span><span className="match-status">{finished ? "FINALIZADO" : f.fixture.status.short === "LIVE" ? "EN JUEGO" : "PROGRAMADO"}</span></div>
            <div className="match-main">
              <div className="team home"><img src={f.teams.home.logo} alt="" /><strong>{f.teams.home.name}</strong></div>
              <div className="score">{finished ? <><b>{f.goals.home}</b><i>:</i><b>{f.goals.away}</b></> : <><b>{localTime(f.fixture.date)}</b><small>HORA VET</small></>}</div>
              <div className="team away"><img src={f.teams.away.logo} alt="" /><strong>{f.teams.away.name}</strong></div>
            </div>
            <div className="analysis-row">
              <span>{a ? <>Frecuencia combinada: <b className={a.combinedRate !== null && a.combinedRate >= 70 ? "good" : ""}>{a.combinedRate === null ? "Sin datos" : `${a.combinedRate}%`}</b> <small>({a.sample})</small></> : "Análisis histórico de goles no calculado"}</span>
              <button className="analyze" onClick={() => analyze(f.fixture.id)}>{a ? "Actualizar análisis" : "Analizar +3.5"} ↗</button>
            </div>
            {a && <div className="analysis-detail"><span>Local: <b>{a.homeRate === null ? "Sin datos" : `${a.homeRate}%`}</b> en {a.homeGames} juegos</span><span>Visitante: <b>{a.awayRate === null ? "Sin datos" : `${a.awayRate}%`}</b> en {a.awayGames} juegos</span><small>Frecuencia observada, no probabilidad predictiva.</small></div>}
          </article>;
        })}</div>}
      <footer><span>OVER 3.5 RADAR</span><span>Estadísticas informativas · No garantiza resultados</span><span>Actualización automática cada hora</span></footer>
    </main>
  );
}
