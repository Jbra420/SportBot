# Ingesta y operación

Para el uso cotidiano de esta Mac: `python3 ops/run_local.py` desde la raíz. El lanzador sirve el frontend compilado y FastAPI solo en loopback, fuerza el perfil local sin servicios externos y conserva SQLite. `--check` es una comprobación sin escrituras ni servidores; `--skip-build` reutiliza el build. Procedimiento y límites en LOCAL_FREE_PROFILE.md. Ctrl+C cierra únicamente los procesos que inició. No hay scheduler ni instalación automática.

Importación histórica offline, explícita y sin credenciales: con modo live, ejecuta `.venv/bin/python -m app.jobs.import_openfootball` desde backend. Comprueba el SHA-256, 380 encuentros/20 equipos, marcadores reglamentarios y correspondencias revisadas antes de escribir. Registra sync_runs; repetir no duplica ni retrofecha. Un fallo durante escritura deja progreso confirmado y log de error; repetir es idempotente. Detalles y licencia: REAL_DATA_PILOT.md. No se activa como fallback de API-Football.

Los jobs de API-Football requieren habilitar deliberadamente EXTERNAL_SERVICES_ENABLED=true además de la clave; están desactivados en el perfil local. Jobs manuales desde backend con virtualenv. Cada ejecución registra sync_runs y errores saneados; no se inventa next_run_at. No hay scheduler dentro de ASGI. Las plantillas systemd se conservan sin activar.

| Trabajo | Alcance |
|---|---|
| league | Estado saneado del plan, liga/temporada, cobertura, equipos y calendario completo de esa temporada |
| catalog | Metadata/cobertura de una liga configurada, sin catálogo mundial |
| history --league --season | Calendario de liga/temporada especificadas; valores omitidos usan configuración |
| fixtures / results --date | Jornada local, limitada a FOOTBALL_LEAGUE_ID/FOOTBALL_SEASON |
| statistics / injuries / lineups --date | Partidos almacenados de la jornada; consulta cobertura primero |
| predictions | Publicaciones para programados próximos 7 días; versión nueva cuando cambian entradas |
| evaluate | Resultados reglamentarios de publicaciones anteriores al inicio |
| backtest | Ventana creciente; nunca publica retroactivamente |

```bash
.venv/bin/python -m app.jobs.runner league
.venv/bin/python -m app.jobs.runner fixtures --date 2026-10-27
.venv/bin/python -m app.jobs.runner predictions
.venv/bin/python -m app.jobs.runner results --date 2026-10-27
.venv/bin/python -m app.jobs.runner evaluate
```

Ejemplo inicial: Premier League ID39, season2024 (2024/25 histórica). Para calendario vigente cambia ambos valores localmente y verifica el plan. La documentación oficial consultada advierte que el rango de temporadas del plan gratuito puede excluir la temporada vigente; no se presupone acceso por conocer el ID.

`league` usa /status sin caché porque incluye datos personales; solo devuelve active, plan, cuota y momento. Luego /leagues?id&season, /teams?league&season y /fixtures?league&season. Esas consultas comprueban acceso efectivo; un estado activo por sí solo no verifica cobertura. Catálogo y equipos cachean 24h, historial 1h y jornada 5min. No hay sustitución por ficción si falta clave, cobertura o registros. Una ingesta parcial puede conservar entidades ya confirmadas y registrar fallo; repetir es idempotente.

Presupuesto SQL compartido y persistente: 80 solicitudes/día UTC por defecto, cada reintento consume una. Hasta tres intentos con backoff/Retry-After acotado a 30s; errores HTTP200 y paginación incompleta se rechazan. Caché conserva el momento original de observación. No se ejecuta una importación mundial ni se compran accesos.

Marcador final y goles reglamentarios se guardan por separado. `finished_at` representa primera observación final retenida en reimportaciones; no se retrofecha. El modelo nuevo también comprueba observación de revisiones. Identidades/upserts son atómicos; jobs completos no tienen bloqueo distribuido y deben ejecutarse sin solapamiento.

`python -m app.jobs.pipeline` ejecuta league, jornadas de ayer/hoy/próximos tres días, publicaciones y evaluación. No consulta detalles opcionales indiscriminadamente. Un fallo detiene el pipeline y queda registrado; no deshace datos ya confirmados. No activar scheduler hasta comprobar una liga y el presupuesto real.

Supabase/PostgreSQL remoto necesita migraciones, conexión servidor con TLS, backups y roles del operador. Autenticación, autorización multiusuario y cuotas por usuario son requisitos antes de exponer HTTP. El bloqueo de producción permanece. No hubo push, despliegue, activación remota ni validación de servicios de pago.
