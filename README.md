# OVER 3.5 RADAR

Panel web para consultar los partidos disponibles del día y revisar la frecuencia histórica de encuentros con 4 o más goles.

## Requisitos
- Node.js 20 o superior
- Una clave de API-Football (API-Sports)

## Configuración
1. Instala dependencias: `npm install`
2. Copia `.env.example` a `.env.local`
3. Coloca tu clave en `API_FOOTBALL_KEY`
4. Ejecuta `npm run dev` y abre http://localhost:3000

## Despliegue en Vercel
Importa este repositorio en Vercel y agrega la variable de entorno `API_FOOTBALL_KEY` en Project Settings → Environment Variables. No publiques la clave en el repositorio ni la compartas en chats.

## Qué mide
El análisis consulta hasta los últimos 10 partidos disponibles de cada equipo y calcula qué porcentaje terminó con al menos 4 goles. Es una frecuencia histórica descriptiva, no una probabilidad predictiva ni una garantía. La cobertura depende del plan y de los datos disponibles en API-Football.

La hora se muestra en America/Caracas (UTC−4). El calendario se refresca cada hora y también manualmente.
