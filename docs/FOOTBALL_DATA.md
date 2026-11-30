# Forma actual con football-data.org (fase 1)

Objetivo: que **Analizar equipos** use los últimos cinco partidos reales de cada equipo y sus duelos directos más recientes, actualizados bajo demanda y sin pagar. Es la base de datos verificable sobre la que trabajará Gemini en fases posteriores. Gemini no aporta marcadores.

## Activación (una vez)

1. Regístrate en football-data.org y copia tu token gratuito. No lo compartas por chat.
2. En `backend/.env`:

   ```
   FOOTBALL_DATA_ENABLED=true
   FOOTBALL_DATA_TOKEN=<tu token>
   ```

   Esta activación es independiente de `EXTERNAL_SERVICES_ENABLED`. Solo habilita este proveedor; API-Football y OpenAI siguen bloqueados.
3. Vincula los equipos de tu catálogo con los de football-data.org. Por defecto el comando solo muestra propuestas y gasta una solicitud:

   ```bash
   cd "$HOME/Desktop/Proyectos personales/sportbot/backend"
   .venv/bin/python -m app.jobs.link_football_data --competition PL
   .venv/bin/python -m app.jobs.link_football_data --competition PL --season 2024
   ```

   Revisa la lista y repite el comando con `--apply`. Solo propone pares con nombre normalizado idéntico y único (por ejemplo «Brighton & Hove Albion FC» y «Brighton and Hove Albion»). Vincula a mano los equipos que queden sin pareja:

   ```bash
   .venv/bin/python -m app.jobs.link_entity football-data team <id football-data> <uuid del catálogo>
   ```

   `--season 2024` ayuda con equipos de la temporada importada que hoy están en otra categoría. Si el plan gratuito no permite temporadas pasadas, devolverá un error claro.

## Añadir un equipo de otra liga

Si el equipo juega una competición incluida en tu plan (por ejemplo, la Champions), se añade con:

```bash
cd "$HOME/Desktop/Proyectos personales/sportbot/backend"
.venv/bin/python -m app.jobs.import_team Galatasaray --competition CL
```

Usa como máximo 2 solicitudes (lista de la competición y partidos del equipo), guarda el escudo y aplica las mismas reglas que **Actualizar forma**. El plan gratuito solo devuelve los partidos de las competiciones que incluye, sin ligas como la Süper Lig, y no permite temporadas pasadas.

## Uso

En **Analizar equipos** elige local y visitante y pulsa **Actualizar forma**. El backend hace lo siguiente:

- Consulta los partidos de cada equipo vinculado: 200 días hacia atrás y 60 hacia delante, en una solicitud por equipo.
- Si encuentra un partido entre ambos, pide sus duelos directos (hasta 10) en una solicitud más.
- Guarda resultados, próximos encuentros con hora exacta y fuente. Después vuelve a ejecutar el análisis automáticamente.
- Muestra un resumen: guardados, ya presentes en otra fuente, en caché, sin vínculo y avisos.

Sin token o con el proveedor desactivado, la pantalla lo indica y analiza solo lo almacenado.

## Límites y protecciones

| Protección | Valor |
|---|---|
| Plan gratuito | 10 solicitudes/minuto; ventana deslizante local y espera de `X-RequestCounter-Reset` ante un 429 |
| Tope propio diario | `FOOTBALL_DATA_DAILY_BUDGET` (200), reserva atómica en SQL antes de cada solicitud |
| Caché | `FOOTBALL_DATA_CACHE_HOURS` (6): repetir la misma pareja no gasta solicitudes |
| Máximo por actualización | 3 solicitudes |

## Reglas de datos

- **Goles de 90 minutos:** `regularTime` si hubo prórroga o penaltis; nunca se infieren si faltan. Los partidos `AWARDED` quedan finalizados sin resultado reglamentario y el análisis los excluye.
- **Identidades:** nunca se fusionan por nombre. Un rival que ya existe en el catálogo sin vínculo se omite con aviso; los equipos nuevos (otras ligas, ascendidos) obtienen identidad propia.
- **Sin duplicados:** un partido que ya existe en otra fuente el mismo día, entre los mismos equipos verificados, se vincula sin sobrescribirse. El historial CC0 se conserva intacto.
- **Modo demo:** nunca se mezcla con esta fuente.
- **PostgreSQL:** aplicar la migración `202611300005_football_data_source.sql`.

## API

- `POST /api/v1/matchups/refresh` con `{home_team, away_team}` devuelve `RefreshReport`.
- `GET /api/v1/providers/football-data` devuelve disponibilidad, equipos vinculados, uso de hoy, tope y caché.

## Pendiente

- Verificar con un token real los nombres exactos de los campos de marcador. La documentación muestra `home/away` y `homeTeam/awayTeam`; el adaptador acepta ambos.
- Confirmar qué competiciones y temporadas incluye el plan.
- Fase 2: pasarela Gemini con cupo diario. Fase 3: lectura del partido con citas a estos encuentros.
