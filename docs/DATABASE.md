# Persistencia e integridad

SQLite local crea el núcleo ORM; PostgreSQL usa exclusivamente migraciones versionadas. Para instalaciones nuevas aplica las migraciones `202610270001_initial.sql`, `002_detail_projections.sql`, `003_risk_assessments.sql`, `004_openfootball_source.sql` y `seed.sql`. En instalaciones previas aplica solamente pendientes. No edites ni reapliques migraciones iniciales sobre tablas existentes.

Identidades UUID canónicas en `catalog_entities`; correspondencias UNIQUE(provider,kind,external_id) en `external_ids`. Los upserts son atómicos por dialecto; no se fusionan equipos por nombre. Para una correspondencia verificada antes de importar otro proveedor:

```bash
.venv/bin/python -m app.jobs.link_entity proveedor team ID_EXTERNO UUID_CANONICO
```

| Grupo | Tablas y función |
|---|---|
| Identidad | catalog_entities, external_ids: origen canónico y correspondencias |
| Catálogo | sports, countries, competitions, seasons, teams: proyecciones PostgreSQL |
| Partidos | games, game_details: snapshots operativos normalizados |
| Detalles | game_team_statistics, player_availability, game_lineups: proyecciones por triggers |
| Reservas | players, roster_memberships, player_game_statistics: ingesta pendiente, no eliminadas |
| Modelo | prediction_models, prediction_runs, prediction_markets, prediction_sources: publicaciones, entradas y probabilidades |
| Evaluación | prediction_results: liquidaciones separadas e inmutables |
| Riesgo | risk_assessments: informe original, método, momento y FK opcional a prediction_runs |
| Operación | sync_runs, provider_cache, usage_budgets: ejecución, TTL y cuotas atómicas |
| Chat | chat_threads, chat_messages: propietarios locales; políticas para futura Auth |
| Fuentes/cuotas | data_sources, market_odds: fuentes y reserva; cuotas manuales del simulador no se persisten |

Las proyecciones PostgreSQL se derivan de JSON mediante triggers, no deben editarse como un segundo origen. SQLite guarda detalles/mercados/fuentes en JSON y no pretende emular proyecciones ni RLS. Las reservas NBA/jugadores permanecen legítimamente vacías.

Las publicaciones conservan snapshot, fecha observada de cada entrada, parámetros, fuentes, versión y probabilidades. Su fingerprint excluye ID generado, fecha de publicación y cutoff, pero incluye datos y demás parámetros. UPDATE/DELETE se rechaza por triggers en runs/results y, en PostgreSQL, mercados/fuentes. La migración 003 extiende la protección a informes de riesgo y no cambia filas previas.

`risk_assessments` conserva el reporte completo, incluso abstención. `prediction_id` es null si no existía publicación. Se guarda exclusivamente mediante POST explícito de análisis; previews GET y herramientas IA no escriben. El registro permite recuperar exactamente lo mostrado sin recalcularlo con un método futuro. SQLite crea la tabla nueva al abrir una base existente sin alterar payloads anteriores.

RLS habilitado en todas las tablas; anon/authenticated carecen de escritura administrativa y lectura general. Authenticated solo lee sus conversaciones mediante auth.uid(). La tabla nueva tampoco concede acceso público. El backend usa conexión SQL servidor con rol suficiente; RLS no sustituye la autorización HTTP. HTTP mantiene propietario `local`, por lo que producción sigue bloqueada.

`DATABASE_URL` configura PostgreSQL/Supabase (psycopg y TLS para remoto). SUPABASE_URL/SERVICE_ROLE_KEY no configuran esta persistencia. Los roles anon/authenticated y auth.uid() deben existir; el entorno de prueba local utiliza sustitutos, sin demostrar Supabase Auth remoto.

Los resultados oficiales corregidos necesitan un flujo de revisión futuro: no se sobrescriben liquidaciones. Las proyecciones históricas de bajas no se depuran cuando desaparecen del feed; el snapshot game_details vigente es la referencia operativa. No hay bloqueo distribuido de jobs completos: ejecutarlos sin solapamiento.

El piloto OpenFootball añade provider=openfootball, identidades externas del manifiesto y 380 snapshots reales en la base principal, conservando todas las filas previas. La 004 solo inserta la fuente con ON CONFLICT DO NOTHING. `time_precision` se guarda en JSON y es compatible con snapshots antiguos. Los IDs de equipos/competición son específicos de la fuente; vincularlos a API-Football exige correspondencias verificadas antes de ingerir la segunda fuente, sin fusionar por nombre.

El respaldo permanente de esta fase está en `.backups/before-competition-pilot-20261027-160100/`, ignorado por Git. `competition-data-preservation.json` compara todas las filas originales con el estado posterior y acredita adiciones sin cambios ni eliminaciones. Las 56/28/28 publicaciones originales siguen intactas. El respaldo está en el mismo disco: para recuperación ante fallo físico se requiere una copia externa gestionada por el usuario.

## Capturas y conversaciones locales (2026-10-28)

El explorador es de solo lectura y no requiere migración. Los favoritos conservan el informe completo en localStorage del navegador (clave sportbot.saved-explorations.v1, máximo 20 y 2 millones de caracteres); no son nuevas filas SQL ni alteran publicaciones. JSON/Markdown exportan el snapshot con versión, filtros, corte, modo, fuentes y resultados. Consultar una captura conserva el original; reabrir filtros recalcula explícitamente. El almacenamiento del navegador no equivale a un respaldo de SQLite.

El asistente local usa chat_threads/chat_messages y usage_budgets existentes, con namespace de cuota independiente y propietario local. Se preservan contratos de aislamiento; no se presenta como autenticación multiusuario. Todas las pruebas y el arranque de comprobación usan bases temporales. El respaldo de esta fase es .backups/before-local-explorer-20261027 y la comparación de filas se publica en local-data-preservation.json. Migraciones 001–004 y lockfiles permanecen sin cambios.

El análisis por equipos no requiere cambios de esquema. POST /matchups/analyze es de solo lectura; no guarda una comparación ni crea un partido ficticio. El filtro usa home_id/away_id y provider en SQL; cobertura consulta game_details de esos IDs. Se verifican SQLite y PostgreSQL con historial real y rollback. El respaldo previo es .backups/before-matchups-20261028-095007; conservación por tabla en matchup-data-preservation.json.
