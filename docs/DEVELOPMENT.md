# Desarrollo y configuración

Backend Python >=3.12 con FastAPI, Pydantic v2, SQLAlchemy 2/psycopg, httpx, numpy/scipy/pandas y SDK oficial OpenAI. Frontend Next.js 16.4.3, React 19.3.1, Zod 4.6.7, Recharts 3.10.1, Vitest 3.2.7 y Playwright 1.64.1. Los lockfiles fijan versiones; esta evolución no agrega paquetes ni actualiza dependencias. Se sustituyen declaraciones `latest` por sus versiones bloqueadas.

Un solo Git raíz, backend/frontend independientes. El commit local `ebcba74` conserva la base verificada anterior al piloto deportivo. `.env`, SQLite, `.backups/`, cachés, virtualenv, node_modules, builds y resultados temporales están ignorados. No se deben borrar para cambiar de modo: configura otra DATABASE_URL si quieres otra base.

| Variable backend | Uso |
|---|---|
| APP_ENV | development/test; production bloquea la API |
| DATA_PROVIDER_MODE | live predeterminado o demo explícito, sin fallback automático |
| EXTERNAL_SERVICES_ENABLED | false por defecto; debe ser true para peticiones API-Football/OpenAI |
| ASSISTANT_MODE | local predeterminado, openai o disabled; local usa consultas guiadas sin red |
| LOCAL_CHAT_REQUESTS_PER_HOUR | 120 por hora UTC del espacio local, independiente del presupuesto cloud |
| API_FOOTBALL_KEY | Secreto opcional de servidor, x-apisports-key; requiere servicios externos habilitados |
| FOOTBALL_LEAGUE_ID | Una liga inicial, 39 por defecto |
| FOOTBALL_SEASON | Año inicial de temporada, 2024 por defecto; ejemplo histórico, verificar plan |
| DATABASE_URL | SQLite local o PostgreSQL psycopg servidor; conservar bases anteriores |
| SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY | Reservadas para futura Auth/REST; no configuran esta conexión SQL |
| OPENAI_API_KEY / OPENAI_MODEL | Requisitos del modo openai junto con servicios externos habilitados; acceso sin validar |
| FRONTEND_ORIGIN | http://localhost:3000 por defecto; único origen CORS |
| APP_TIMEZONE | America/Guayaquil; jornadas locales, UTC al consultar SQL |
| ADMIN_TOKEN | Bearer para POST /admin/sync; vacío cierra esa ruta |
| API_DAILY_BUDGET | 80 solicitudes/día UTC compartidas, reintentos incluidos |
| CHAT_REQUESTS_PER_HOUR | 10 por hora UTC del espacio local |
| CHAT_DAILY_TOKEN_BUDGET | 100000 unidades conservadoras reservadas, no facturación exacta |
| CHAT_MAX_TOOL_CALLS | 6 por consulta, rango 1–12; catálogo de 14 herramientas |
| CHAT_MAX_OUTPUT_TOKENS | 1200 por llamada, rango 100–4000 |

Frontend solo recibe `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1`. Nunca introducir claves con NEXT_PUBLIC. Configuración no equivale a conexión externa validada. Formateo de fecha/hora centralizado en lib/utils; preferencia compacta en localStorage.

## Trabajo local

Arranque/sync en README y OPERATIONS. Si no hay .env, copia el ejemplo sin sobrescribir uno existente. Para demo deliberado usa DATABASE_URL de desarrollo separada y DATA_PROVIDER_MODE=demo. Las ocho pantallas funcionales se conservan, con `/analisis` reemplazando `/pronosticos` mediante redirección.

```bash
cd backend
.venv/bin/pytest -q
.venv/bin/ruff check app tests
.venv/bin/ruff format --check app tests
cd ../frontend
npm run test
npm run typecheck
npm run lint
npm run build
PLAYWRIGHT_BROWSERS_PATH=../.playwright npm run test:e2e
PLAYWRIGHT_BROWSERS_PATH=../.playwright npm run test:e2e:live
PLAYWRIGHT_BROWSERS_PATH=../.playwright SPORTBOT_E2E_HISTORICAL=1 npm run test:e2e
```

Si falta Chromium: `PLAYWRIGHT_BROWSERS_PATH=../.playwright npx playwright install chromium`. Usa Chromium completo (headless shell falló con ICU en esta Mac). Build con Webpack; no instala fuentes remotas. Playwright requiere 8000/3000 libres, arranca servidores propios y no reutiliza instancias ajenas. Cada ejecución crea una SQLite en tmpdir, vacía antes de iniciar. Live E2E elimina claves y comprueba configuración pendiente; no prueba una cuenta externa.

Pruebas PostgreSQL: apunta SPORTBOT_TEST_DATABASE_URL solo a instancia desechable, aplica migraciones/seed y carga demo con CLI, DATA_PROVIDER_MODE=demo y DATABASE_URL de esa instancia. Roles anon/authenticated y auth.uid() sustitutos se preparan solo en el cluster local de prueba. Las pruebas no deben usar datos del usuario. El aviso Starlette/httpx previo permanece visible; no se cambia el stack para ocultarlo.

Pruebas nuevas cubren bordes numéricos, informes inmutables, FK/versionado, exclusión demo, modo real vacío, snapshots ausentes, corte de revisiones, evento cambiado/iniciado, comparación e incompatibilidades y lectura SQL. Los transportes API-Football/OpenAI simulados son fixtures y se identifican como tales; no demuestran acceso real.

El recorrido E2E histórico importa el dataset CC0 fijado en su SQLite temporal antes de arrancar FastAPI. No usa mocks para esos partidos ni modifica la base del usuario. Comprueba equipos, estadísticas, localía, paginación, error/reintento, abstención temporal y móvil. `test_analysis.py` verifica además integridad SHA-256, idempotencia y conservación de datos previos. La prueba PostgreSQL de importación abre una transacción exterior con savepoints y revierte todos sus datos de prueba.

El perfil habitual y el lanzador `python3 ops/run_local.py` están documentados en LOCAL_FREE_PROFILE.md. Las pruebas del asistente local bloquean transportes HTTP y verifican que claves presentes no habilitan red por sí solas. El explorador añade contratos Pydantic/Zod; cálculos solo en backend. Vitest usa Storage de jsdom porque Node 25 expone un localStorage incompleto sin ruta de almacenamiento. Favoritos y exportaciones se verifican también en Chromium real. Ruff incluye `../ops/run_local.py`.

La feature por equipos está en frontend/src/features/matchups y backend/app/services/matchup.py. Pruebas: test_matchup.py (fixtures identificados y CC0 real), matchups.test.tsx (clic explícito, invalidación y respuesta tardía, vacío/reintento), e2e/matchups.spec.ts (historial real). El modo Playwright histórico incluye esos recorridos. Los selectores de enlaces de partidos usan el nombre “Analizar … contra …” para diferenciarlos del nuevo acceso “Analizar equipos”, manteniendo los recuentos originales. No se añaden dependencias ni migraciones.

Ampliación de referencias: las pruebas por equipos incluyen indicadores de goles reglamentarios, denominadores tras exclusiones, cero frente a ausencia, orientación de porterías a cero y referencias de la síntesis. El navegador verifica comparación/localía, evidencias, persistencia de parejas y exportación JSON idéntica al POST. La clave local `sportbot.saved-matchups.v1` almacena solo parejas y modo, hasta 20; no sustituye `sportbot.saved-explorations.v1`. Al evolucionar contratos descriptivos se actualizan Pydantic, Zod y fixture de interfaz juntos; no se reescriben publicaciones probabilísticas históricas.

Si el puerto 3000 está ocupado, ejecuta las pruebas con `SPORTBOT_E2E_WEB_PORT=3001 npm run test:e2e` (añade `SPORTBOT_E2E_HISTORICAL=1` para historial real o `SPORTBOT_E2E_LIVE=1` para base real vacía). Playwright utiliza ese origen también en la configuración CORS de su backend temporal; no cambia `.env`, reutiliza el servidor del usuario ni amplía permisos de la aplicación habitual. El backend de pruebas sigue necesitando libre el puerto 8000.

El frontend utiliza tema claro y tokens semánticos; no introducir text-slate-200/300 o fondos oscuros para una nueva feature. DESIGN_SYSTEM.md documenta colores, controles, SVG locales y movimiento reducido. Playwright histórico incluye design.spec.ts además de análisis/explorador/enfrentamientos. Las capturas completas empiezan con scroll=0 para representar correctamente la navegación fija; las de componentes pueden ocultar su superposición exclusivamente durante la captura.
