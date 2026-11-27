# API REST v1

Base: `http://localhost:8000/api/v1`; Swagger `/docs`; contrato completo `/openapi.json`.

| Método | Ruta | Comportamiento |
|---|---|---|
| GET | `/health` | Modo, stored_games, configuración sin validar y disponibilidad almacenada; nunca revela claves |
| GET | `/sports`, `/countries`, `/competitions` | Catálogo almacenado; competiciones con country/search literal/page/page_size |
| GET | `/matchups/teams` | Equipos de fútbol observados del modo activo, ordenados por nombre; sin elegir competición |
| POST | `/matchups/analyze` | home_team y away_team UUID distintos; informe descriptivo de solo lectura, sin publicación ni actualización externa |
| GET | `/competitions/{id}/analysis` | season opcional, window 1–20 (defecto 5); rendimiento descriptivo, localías, forma y cobertura |
| GET | `/competitions/{id}/explorer` | team obligatorio, season, metric, sample, venue, threshold y comparación opcional; informe descriptivo de solo lectura |
| GET | `/competitions/{id}/games` | season, period upcoming/finished/all, team UUID, page/page_size; calendario independiente de la jornada actual |
| GET | `/games` | date, competition UUID, country, search literal, status, sport, page/page_size; filtros SQL |
| GET | `/games/{id}` | Identidad, marcador, fuente, actualización y fecha observada de finalización |
| GET | `/games/{id}/analysis` | Contexto de los dos equipos antes del partido, objetivo excluido y corte de observación; window 1–20 |
| GET | `/games/{id}/form` | Historial de misma liga/temporada y corte temporal; limit 1–20 |
| GET | `/games/{id}/statistics`, `/injuries`, `/lineups` | Bloques disponibles o vacíos explícitos |
| GET | `/games/{id}/predictions` | Snapshot original publicado, sin entradas voluminosas; no calcula ni escribe |
| GET | `/games/{id}/risk?market=home` | Vista previa de riesgo; no guarda ni publica |
| POST | `/risk/analyze` | Analiza y guarda 1–4 informes por selección, en una transacción |
| GET | `/risk/{id}` | Informe guardado original, solo del modo activo |
| GET | `/predictions/history` | Versiones y evaluación; competition, market, date de generación, page/page_size |
| POST | `/accumulators/analyze` | Cuotas manuales y simulación aritmética, sin estimación conjunta |
| POST | `/chat` | Consultas guiadas locales por defecto; adaptador Responses opcional, 503 si deshabilitado/no configurado |
| GET | `/sync/status` | Últimos 20 trabajos y errores saneados |
| POST | `/admin/sync` | Token Bearer ADMIN_TOKEN; trabajo manual, incluye `league` |

`date` usa YYYY-MM-DD en APP_TIMEZONE (America/Guayaquil). Timestamps con offset; page desde 1 y page_size hasta 100. `items`, `total`, `page`, `page_size`, `demo` describen listas. Los bloques opcionales usan `available`, `items`, `message`, `source`. Ausencia de registros no demuestra ausencia de lesiones.

El marcador final `home_score`/`away_score` se distingue de `regulation_home`/`regulation_away`, utilizados por el modelo y la forma de 90 minutos. Nunca se entrenan prórrogas o penaltis como goles reglamentarios.

`time_precision=exact|date` distingue hora acreditada de fecha sin hora; snapshots anteriores asumen exact por compatibilidad. Con date, no muestres la hora del ancla técnica `starts_at`. Las importaciones nuevas conservan la fecha real de adquisición en source.updated_at/finished_at; no tienen disponibilidad histórica inventada.

El análisis devuelve `counts`, `teams` (overall/home/away), `coverage`, `sources`, `limitations` y estado demo/configuration_pending/no_data/historical/stored_data. Promedios sin muestra son null; ceros de recuento son observaciones, no tasas. Los promedios abarcan toda la temporada elegible; window limita solo la forma reciente, ordenada de más reciente a más antigua. La tabla no es una clasificación oficial. Cobertura declarada y encuentros consultados/con registros se informan por separado. Una temporada inexistente devuelve 404; demo y real no se cruzan.

`get_competition_analysis` añade una herramienta IA de lectura: competition_id, season, team_ids (hasta dos) y window (1–10 para acotar el resultado). Devuelve catálogo de IDs de equipos y estadísticas seleccionadas; la forma detallada se limita al total, conservando métricas por localía. El límite de salida de herramientas sigue siendo 16KB.

## Riesgo

```json
{"selections":[{"game_id":"UUID_DEL_PARTIDO","market":"home"},{"game_id":"UUID_DEL_PARTIDO","market":"draw"}]}
```

Rechaza duplicados y más de cuatro selecciones. Cada informe incluye `id`, `risk_version`, `prediction_id`, `model_version`, `assessed_at`, reglas, probabilidad, `failure_probability`, `fair_odds`, evidencia de localía/cantidad/antigüedad/cobertura, validación experimental, observaciones a favor/en contra, limitaciones y fuentes. Sin base devuelve `available=false`, motivo y los tres números nulos. Identidad inexistente devuelve 404. Un mercado desconocido es no evaluable, no genera un complemento inventado.

La comparación conserva el orden solicitado. `comparable` solo es true para alternativas disponibles del mismo evento, snapshot y familia (1X2, doble oportunidad, total 2.5, ambos marcan). Eso permite contrastarlas descriptivamente; no establece ranking ni independencia. `joint_probability` y `joint_fair_odds` son null. Las incompatibilidades de alternativas no impiden compararlas; sí se explican al considerar una combinada.

GET devuelve una vista previa con ID efímero; solo los IDs del POST son recuperables en `/risk/{id}`. La herramienta IA consulta el mismo dominio sin guardar informes.

## Simulador y administración

```json
{"stake":10,"selections":[{"game_id":"UUID_DEL_PARTIDO","market":"home","odds":2.1}]}
```

1–12 selecciones, cuotas finitas >1 y <=1000, importe >0 y <=100000. Exige selección evaluable antes del inicio. Cada cuota se etiqueta manual, con fecha de ingreso al análisis (no fecha verificada de un operador); la cuota justa individual es independiente de ese input. Implícita = 1/cuota manual; EV condicional = p*cuota−1. No se calcula margen sin mercado completo ni se presenta EV de la propia cuota justa como evidencia de valor. Producto de cuotas y retornos no equivalen a cuota/probabilidad conjunta.

Administración: `{"kind":"league","league":39,"season":2024}`; valores omitidos usan configuración. fixtures/results diarios usan la liga/temporada configuradas. `league` devuelve resumen saneado del plan, cobertura, equipos, fixtures y observación. Sin acceso falla explícitamente y conserva el log de error. HTTP requiere token; CLI local no necesita token.

Chat: `{"message":"Explica el riesgo del partido…","thread_id":null}`. Máximo 2000 caracteres, contexto 32KB, salida y herramientas presupuestadas. No se aceptan propietarios arbitrarios del navegador.

Errores: `{"error":{"code":"...","message":"..."}}`. 401 token, 403 acceso/origen, 404 identidad, 413 contexto, 422 validación, 429 cuota, 502 proveedor y 503 configuración. X-Request-ID relaciona logs. Los cuerpos inválidos y secretos no se reflejan en respuestas.

## Explorador y asistente local

`GET /competitions/{id}/explorer?team=UUID&season=2024&metric=goals_for&sample=last10&venue=home&threshold=1.5` devuelve versión 1.0.0, kind=observed_performance, filtros resueltos, as_of/generated_at, regla del umbral, primary/comparison, fuentes, límites y modo. `metric=goals_for|goals_against|total_goals`, `sample=last5|last10|last20|season`, `venue=overall|home|away`; threshold admite solo 0.5,1.5,…,9.5 finitos. `compare_team=UUID` y `compare_venue` son opcionales; rechaza comparar un equipo consigo mismo. Equipo/temporada fuera del alcance: 404; filtros inválidos: 422.

Cada muestra incluye ventana solicitada, encuentros seleccionados, válidos/excluidos, observaciones aún no disponibles, media/mediana/rango nulos sin muestra, recuentos y frecuencia observada, puntos con fuente/precisión y resumen de muestra/temporada separados. Los puntos van del más antiguo al más reciente. Primero selecciona los encuentros finalizados observados y luego excluye los no utilizables, sin relleno. No genera probabilidad ni cuota y no escribe en la base.

`/health` añade `external_services_enabled` y `assistant={mode,available}`. La disponibilidad del asistente local no depende de claves. La configuración de un proveedor no prueba una conexión. El estado disabled indica un servicio bloqueado por el perfil.

`POST /chat` conserva message/thread_id y añade local_query opcional. Acciones: catalog, games_today, coverage, method, performance. Ejemplo:

```json
{"message":"Explica esta muestra","local_query":{"action":"performance","competition_id":"UUID_COMPETICION","filters":{"team":"UUID_EQUIPO","season":2024,"metric":"goals_for","sample":"last5","venue":"home","threshold":1.5}}}
```

Performance requiere competición y filtros; los demás campos siguen validados. La respuesta añade `mode=local|openai`. Local usa servicios y plantillas sin SDK/red; sin consulta tipada acepta las preguntas guiadas de la interfaz y reconoce su alcance limitado. Persiste mensajes en las tablas originales y aplica LOCAL_CHAT_REQUESTS_PER_HOUR. OpenAI requiere ASSISTANT_MODE=openai, EXTERNAL_SERVICES_ENABLED=true y clave/modelo; no se activa como fallback.

## Análisis de dos equipos

```json
{"home_team":"UUID_LOCAL","away_team":"UUID_VISITANTE"}
```

`POST /matchups/analyze` devuelve versión **1.1.0**, as_of, home/away, head_to_head, scheduled_meetings, coverage, sources, summary, limitations y demo. Equipo desconocido/no observado en este modo: 404; UUID/campos inválidos o mismo equipo: 422. No se exige un fixture existente y no se crea uno. El catálogo `/matchups/teams` devuelve items, updated_at y demo; vacío significa ausencia de equipos observados, sin fallback.

Cada equipo incluye recent (hasta cinco encuentros finalizados seleccionados, performance y excluded), overall, at_venue (casa para el primero, fuera para el segundo), competiciones/temporadas, último resultado utilizable, última observación y hasta cinco próximos almacenados. Los duelos directos incluyen todos los finalizados almacenados entre ambos, desde la perspectiva del primer equipo y con las dos localías. Los partidos conservan marcador reglamentario, fuente y precisión de fecha; datos no utilizables se identifican sin imputar cero ni completar la muestra con otros eventos. Nulos sin muestra.

Los registros futuros de observación, otros deportes y otro modo quedan excluidos. La cobertura cuenta encuentros con items disponibles y observados de statistics/injuries/lineups; no declara estado actual de jugadores ni infiere ausencia de bajas. Las fechas de observación y evento permanecen separadas. Este POST no escribe en la base, llama proveedores ni genera cuotas/pronósticos. Alcance completo en TEAM_MATCHUPS.md.

La versión 1.1.0 añade `summary=[{kind: observation|context|limitation, text, game_ids}]`, generado con plantillas backend, y `trends` en cada muestra reciente/directa. Los cuatro indicadores fijos son `over_1_5`, `over_2_5`, `both_score` y `clean_sheet`; el último se refiere al equipo de la muestra. Cada uno incluye `label`, `count`, `n`, `frequency` y listas `matching_game_ids`/`other_game_ids`, disjuntas y exhaustivas sobre los resultados válidos. `frequency=count/n`, o null con n=0; cero con muestra sigue siendo un dato observado. Ninguna frecuencia se convierte en probabilidad futura o cuota. Los resúmenes enlazan únicamente resultados utilizables de su muestra, sin atribuir causalidad ni ventaja deportiva.

Favoritos de parejas (hasta 20, separados por modo) y exportación son funciones del navegador; no añaden endpoints ni persistencia SQL. JSON descarga el informe recibido completo, con su corte/versiones/fuentes; Markdown resume ese mismo corte y conserva las identidades de los encuentros y exclusiones. No se recalcula al exportar.
