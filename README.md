# SportBot

Plataforma local de análisis deportivo: consulta competiciones, compara equipos por temporada y localía y explora resultados, forma reciente y fuentes. El análisis de riesgo y las cuotas teóricas son módulos complementarios, con **modelo experimental / validación insuficiente**. No publica garantías ni ejecuta apuestas.

El modo predeterminado es **real**. Consulta las observaciones reales almacenadas y distingue ese historial de una conexión externa actual. Si faltan configuración o registros, lo indica explícitamente; nunca activa ficción como sustituto. El demo es una opción deliberada de desarrollo, identificada y separada de los datos y métricas reales. Los datos históricos existentes se conservan.

## Arranque

Requisitos: Python >=3.12, Node >=20.9, npm y uv. Versiones y dependencias exactas en los lockfiles; no hay dependencias nuevas en esta evolución. Desde dos terminales:

```bash
cd "$HOME/Desktop/sportbot/backend"
UV_CACHE_DIR=../.uv-cache uv sync --frozen --python /opt/homebrew/bin/python3.12
# Solo si no existe un .env propio:
cp -n .env.example .env
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

```bash
cd "$HOME/Desktop/sportbot/frontend"
npm ci
cp -n .env.example .env.local
npm run dev
```

Abre [SportBot](http://localhost:3000) y [Swagger](http://localhost:8000/docs). Usa localhost como origen del navegador, coherente con CORS. Para servir producción local: `npm run build` y `npm run start`. El bloqueo `APP_ENV=production` se conserva hasta integrar autenticación.

## Una liga real

Ya se incorporó un historial real verificable: **Premier League 2024/25, 380 encuentros y 20 equipos**, de OpenFootball con licencia CC0. Abre **Competiciones → Premier League → Analizar competición**. Incluye resultados de 90 minutos, comparación de equipos, tabla descriptiva, calendario paginado y trazabilidad. Es historial; no representa partidos actuales. Sin zona horaria acreditada, muestra solo fechas y no genera pronósticos retroactivos.

Para reproducir la importación explícita, con `DATA_PROVIDER_MODE=live`:

```bash
cd "$HOME/Desktop/sportbot/backend"
.venv/bin/python -m app.jobs.import_openfootball
```

No necesita clave ni realiza peticiones de red: verifica el dataset fijado que acompaña al proyecto. Reimportar mantiene identidades y snapshots. [Alcance, licencia y límites del piloto](docs/REAL_DATA_PILOT.md).

Configura localmente `API_FOOTBALL_KEY`, `DATA_PROVIDER_MODE=live`, `FOOTBALL_LEAGUE_ID` y `FOOTBALL_SEASON`. No compartas secretos por chat. El ejemplo selecciona **Premier League, ID 39, temporada 2024/25**, como alcance histórico inicial; no representa calendario vigente. Debe verificarse su acceso con la cuenta. Para próximos encuentros necesitarás una temporada vigente admitida por el plan.

```bash
cd "$HOME/Desktop/sportbot/backend"
.venv/bin/python -m app.jobs.runner league
.venv/bin/python -m app.jobs.runner fixtures --date 2026-10-27
.venv/bin/python -m app.jobs.runner predictions
.venv/bin/python -m app.jobs.runner results --date 2026-10-27
.venv/bin/python -m app.jobs.runner evaluate
```

`league` consulta el estado del plan sin guardar datos personales, comprueba liga/temporada/cobertura e ingiere equipos y el calendario de esa temporada, incluidos resultados y próximos encuentros si existen. Conserva identidades idempotentes, fuente y momento observado. El presupuesto compartido es 80 solicitudes/día UTC, incluidos reintentos. La importación OpenFootball está ejecutada; el acceso a API-Football sigue sin validar por falta de clave.

Para explorar ficción explícita, usa `DATA_PROVIDER_MODE=demo` y preferiblemente `DATABASE_URL=sqlite:///./sportbot.demo.db`, conservando cualquier base anterior.

## Análisis y cuotas

`/analisis` compara hasta cuatro selecciones sin ranking. `/pronosticos` redirige allí. La ficha del partido añade análisis individual; las probabilidades originales y su historial siguen disponibles. Los informes solicitados mediante POST se guardan inmutables con método de riesgo 1.0.0 y vínculo a la publicación utilizada.

La cuota justa individual se calcula solo en backend, `1/p` para probabilidades finitas estrictamente entre cero y uno; se redondea al mostrar. Es teórica, de margen cero y ajena a ofertas comerciales. El complemento de fallo solo se usa en los once mercados binarios de 90 minutos definidos; anulaciones/push no están modelados. Sin modelo conjunto, combinadas carecen de probabilidad y cuota justa conjuntas. El simulador manual conserva únicamente producto aritmético y retornos condicionales.

## Persistencia y servicios

SQLite funciona localmente. PostgreSQL/Supabase necesita `DATABASE_URL` exclusivamente servidor y las migraciones `202610270001` a **004** en orden, más `seed.sql`. Para una instalación previa aplica solo las pendientes. La 004 registra OpenFootball, sin modificar tablas ni publicaciones. Las variables Supabase URL/service role no configuran por sí solas esta conexión SQL. RLS y prohibición de modificar publicaciones se conservan.

El asistente requiere `OPENAI_API_KEY` y `OPENAI_MODEL` compatibles con Responses/function calling. Usa 14 herramientas de lectura, incluidos rendimiento de competiciones y riesgo; límites, presupuestos y aislamiento local. Sin configuración devuelve 503.

## Estructura y verificación

```text
backend/app/
  api/v1/             # Contratos REST y autorización
  core/ db/           # Configuración, ORM, integridad
  schemas/            # domain.py, analysis.py y risk.py
  repositories/       # store.py: acceso existente; risk.py: informes append-only
  services/           # sports, analysis, risk, odds, accumulators
  providers/ jobs/    # Datos externos y trabajos manuales
  predictions/ ai/    # Modelado/evaluación y herramientas
frontend/src/
  app/                # Rutas pequeñas; /competiciones/[id], /analisis
  features/           # analysis/ comparte comparación; risk/ comparte RiskCard
  components/ hooks/ lib/ services/ types/
supabase/migrations/ docs/ ops/
```

```bash
cd "$HOME/Desktop/sportbot/backend"
.venv/bin/pytest -q
.venv/bin/ruff check app tests
cd "$HOME/Desktop/sportbot/frontend"
npm run test
npm run typecheck
npm run lint
npm run build
PLAYWRIGHT_BROWSERS_PATH=../.playwright npm run test:e2e
PLAYWRIGHT_BROWSERS_PATH=../.playwright npm run test:e2e:live
PLAYWRIGHT_BROWSERS_PATH=../.playwright SPORTBOT_E2E_HISTORICAL=1 npm run test:e2e
```

Playwright crea una SQLite temporal por ejecución y exige puertos libres. PostgreSQL de pruebas requiere `SPORTBOT_TEST_DATABASE_URL` apuntando exclusivamente a una base local desechable migrada y con demo cargado.

Consulta [auditoría](docs/AUDIT.md), [arquitectura](docs/ARCHITECTURE.md), [API](docs/API.md), [datos](docs/DATABASE.md), [modelo](docs/MODEL.md), [desarrollo](docs/DEVELOPMENT.md), [operación](docs/OPERATIONS.md), [referencias de producto](docs/PRODUCT_REFERENCES.md), [verificación ejecutada](docs/VERIFICATION.md) y [continuación](docs/ROADMAP.md).
