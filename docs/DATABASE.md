# Persistencia e integridad

SQLite local crea el núcleo ORM; PostgreSQL usa exclusivamente migraciones versionadas. Para instalaciones nuevas aplica `202610270001_initial.sql`, `202610270002_detail_projections.sql`, `202610270003_risk_assessments.sql` y `seed.sql`. En instalaciones previas aplica solamente pendientes. No edites ni reapliques migraciones iniciales sobre tablas existentes.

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
