# SportBot

Plataforma local de análisis deportivo: consulta competiciones, compara equipos por temporada y localía y explora métricas partido a partido, forma reciente y fuentes. Incluye asistente guiado local, capturas favoritas y exportación de informes, sin API de pago. El análisis de riesgo y las cuotas teóricas son módulos complementarios, con **modelo experimental / validación insuficiente**. No publica garantías ni ejecuta apuestas.

El modo predeterminado es **real**. Consulta las observaciones reales almacenadas y distingue ese historial de una conexión externa actual. Si faltan configuración o registros, lo indica explícitamente; nunca activa ficción como sustituto. El demo es una opción deliberada de desarrollo, identificada y separada de los datos y métricas reales. Los datos históricos existentes se conservan.

## Arranque local sin servicios de pago

En esta Mac, con las dependencias ya instaladas:

```bash
cd "$HOME/Desktop/Proyectos personales/sportbot"
python3 ops/run_local.py --check
python3 ops/run_local.py
```

Abre [SportBot](http://localhost:3000). Ctrl+C cierra ambos servicios. El lanzador compila el frontend, usa SQLite e importa el historial gratuito incluido solo si aún no hay encuentros reales. `--skip-build` reutiliza el build existente. No modifica `.env` ni las bases configuradas; requiere SQLite y puertos 3000/8000 libres.

`EXTERNAL_SERVICES_ENABLED=false` y `ASSISTANT_MODE=local` son los nuevos valores predeterminados. El perfil bloquea las peticiones de los proveedores aunque existan claves; permite calcular y explicar datos almacenados. El asistente usa consultas guiadas y plantillas, no un modelo generativo. [Funciones, fuentes gratuitas, límites y evolución](docs/LOCAL_FREE_PROFILE.md).

## Instalación y desarrollo

Requisitos: Python >=3.12, Node >=20.9, npm y uv. Versiones y dependencias exactas en los lockfiles; no hay dependencias nuevas en esta evolución. Desde dos terminales:

```bash
cd "$HOME/Desktop/Proyectos personales/sportbot/backend"
UV_CACHE_DIR=../.uv-cache uv sync --frozen --python /opt/homebrew/bin/python3.12
# Solo si no existe un .env propio:
cp -n .env.example .env
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

```bash
cd "$HOME/Desktop/Proyectos personales/sportbot/frontend"
npm ci
cp -n .env.example .env.local
npm run dev
```

Abre [SportBot](http://localhost:3000) y [Swagger](http://localhost:8000/docs). Usa localhost como origen del navegador, coherente con CORS. Para servir producción local: `npm run build` y `npm run start`. El bloqueo `APP_ENV=production` se conserva hasta integrar autenticación.

## Una liga real

Ya se incorporó un historial real verificable: **Premier League 2024/25, 380 encuentros y 20 equipos**, de OpenFootball con licencia CC0. Abre **Competiciones → Premier League → Analizar competición**. Incluye resultados de 90 minutos, comparación de equipos, tabla descriptiva, calendario paginado y trazabilidad. Es historial; no representa partidos actuales. Sin zona horaria acreditada, muestra solo fechas y no genera pronósticos retroactivos.

También incluye la **Süper Lig turca 2025/26** (OpenFootball CC0, commit fijado y SHA-256 verificado). La fuente es parcial: tiene 90 de 306 partidos con resultado verificable, hasta noviembre de 2025. Solo se importan esos 90; los demás no se rellenan. Galatasaray y Fenerbahçe se vinculan de forma explícita en el manifiesto con sus identidades de football-data.org, que también aporta sus partidos de Champions. Importación: `.venv/bin/python -m app.jobs.import_openfootball --dataset tr-2025-26`.

Para reproducir la importación explícita, con `DATA_PROVIDER_MODE=live`:

```bash
cd "$HOME/Desktop/Proyectos personales/sportbot/backend"
.venv/bin/python -m app.jobs.import_openfootball
```

No necesita clave ni realiza peticiones de red: verifica el dataset fijado que acompaña al proyecto. Reimportar mantiene identidades y snapshots. [Alcance, licencia y límites del piloto](docs/REAL_DATA_PILOT.md).

Opcional para una conexión futura, fuera del perfil sin servicios externos: habilita `EXTERNAL_SERVICES_ENABLED=true` y configura localmente `API_FOOTBALL_KEY`, `DATA_PROVIDER_MODE=live`, `FOOTBALL_LEAGUE_ID` y `FOOTBALL_SEASON`. No compartas secretos por chat. El ejemplo selecciona **Premier League, ID 39, temporada 2024/25**, como alcance histórico inicial; no representa calendario vigente. Debe verificarse su acceso con la cuenta. Para próximos encuentros necesitarás una temporada vigente admitida por el plan.

```bash
cd "$HOME/Desktop/Proyectos personales/sportbot/backend"
.venv/bin/python -m app.jobs.runner league
.venv/bin/python -m app.jobs.runner fixtures --date 2026-10-27
.venv/bin/python -m app.jobs.runner predictions
.venv/bin/python -m app.jobs.runner results --date 2026-10-27
.venv/bin/python -m app.jobs.runner evaluate
```

`league` consulta el estado del plan sin guardar datos personales, comprueba liga/temporada/cobertura e ingiere equipos y el calendario de esa temporada, incluidos resultados y próximos encuentros si existen. Conserva identidades idempotentes, fuente y momento observado. El presupuesto compartido es 80 solicitudes/día UTC, incluidos reintentos. La importación OpenFootball está ejecutada; el acceso a API-Football sigue sin validar por falta de clave.

Para explorar ficción explícita, usa `DATA_PROVIDER_MODE=demo` y preferiblemente `DATABASE_URL=sqlite:///./sportbot.demo.db`, conservando cualquier base anterior.

## Interfaz Prisma

Tema oscuro visionario y retro-futurista con logo «Prisma»: un prisma que descompone un haz en cinco rayos, los últimos cinco partidos. Muestra los escudos oficiales de los equipos desde el CDN de football-data.org, con monogramas como respaldo y sin guardarlos en el repositorio. Las animaciones representan datos (aura de forma, meridianos de duelos directos, retícula sagrada) y usan solo SVG y CSS. Respetan «reducir movimiento». [Sistema visual](docs/DESIGN_SYSTEM.md).

## Analizar dos equipos

Desde el Dashboard pulsa **Seleccionar equipos**, o entra en **Analizar equipos** del menú. En `/enfrentamientos` elige local y visitante y pulsa **Analizar enfrentamiento**. No hace falta escoger primero una competición ni un partido programado.

El informe reúne los últimos cinco encuentros de cada equipo, duelos directos de ambas localías, resumen de todo el historial y de la localía elegida, próximos encuentros almacenados, cobertura y fuentes. Consulta todas las temporadas y competiciones disponibles de esos equipos, sin actualizar Internet. Muestra fechas y ausencias; seleccionar rivales no crea un partido ni publica un pronóstico. Cambiar equipos retira el resultado anterior y exige otro clic. [Contrato y límites](docs/TEAM_MATCHUPS.md).

Incluye lectura explicable con evidencia, comparación visual de goles por partido y cuatro tendencias fijas con sus denominadores y partidos que cumplen/no cumplen. Puedes guardar hasta 20 parejas en el navegador y exportar el informe original en Markdown o JSON. Preparar un favorito espera otro clic en Analizar; la exportación conserva el corte y no actualiza proveedores. [Referencias aplicadas](docs/SCOUTER_PRONOSTIC_REVIEW.md).

## Forma actual bajo demanda

Con `FOOTBALL_DATA_ENABLED=true` y un token gratuito de football-data.org, **Analizar equipos** muestra **Actualizar forma**: trae los últimos partidos de cada equipo y sus duelos directos (máximo 3 solicitudes, caché de 6 h, tope diario propio) y vuelve a analizar. Los equipos deben vincularse antes con revisión explícita. Sin token, todo sigue funcionando con lo almacenado. [Activación, límites y reglas](docs/FOOTBALL_DATA.md).

## Gemini con cupo controlado

Opcional y desactivado por defecto. Con `GEMINI_ENABLED=true` y una clave gratuita de Google AI Studio, el backend dispone de una pasarela con tope diario y por minuto, caché, salida JSON validada y medidor de cupo en la cabecera. Solo envía datos deportivos públicos. En **Analizar equipos**, **Generar lectura** redacta de 3 a 5 claves verificadas (cifras y partidos citados), resaltables y reutilizadas mientras los datos no cambien. Con `ASSISTANT_MODE=gemini`, el **Asistente** responde en lenguaje natural usando solo tus datos (unas 2 solicitudes por pregunta) y vuelve al asistente local si se agota el cupo. [Activación, modelo y protecciones](docs/GEMINI.md).

## Explorador deportivo

En la vista de competición elige equipo, goles a favor/recibidos/totales, últimos 5/10/20 o temporada, localía y umbral. Las barras abren encuentros reales; el backend calcula los indicadores de esa muestra y separa el resumen de temporada. Puedes comparar otro equipo, conservar filtros en la URL, guardar capturas locales, exportar JSON/Markdown y explicar la muestra con el asistente. Se muestran denominadores y ausencias; frecuencia histórica no equivale a probabilidad futura.

## Análisis y cuotas

`/analisis` compara hasta cuatro selecciones sin ranking. `/pronosticos` redirige allí. La ficha del partido añade análisis individual; las probabilidades originales y su historial siguen disponibles. Los informes solicitados mediante POST se guardan inmutables con método de riesgo 1.0.0 y vínculo a la publicación utilizada.

La cuota justa individual se calcula solo en backend, `1/p` para probabilidades finitas estrictamente entre cero y uno; se redondea al mostrar. Es teórica, de margen cero y ajena a ofertas comerciales. El complemento de fallo solo se usa en los once mercados binarios de 90 minutos definidos; anulaciones/push no están modelados. Sin modelo conjunto, combinadas carecen de probabilidad y cuota justa conjuntas. El simulador manual conserva únicamente producto aritmético y retornos condicionales.

## Persistencia y servicios

SQLite funciona localmente. PostgreSQL/Supabase necesita `DATABASE_URL` exclusivamente servidor y las migraciones `202610270001` a **004** en orden, más `seed.sql`. Para una instalación previa aplica solo las pendientes. La 004 registra OpenFootball, sin modificar tablas ni publicaciones. Las variables Supabase URL/service role no configuran por sí solas esta conexión SQL. RLS y prohibición de modificar publicaciones se conservan.

El asistente predeterminado funciona localmente sin claves: competiciones, jornada almacenada, fuentes, método y explicación de la muestra del explorador. La opción OpenAI conserva sus 14 herramientas de lectura y exige `ASSISTANT_MODE=openai`, servicios externos habilitados y clave/modelo compatibles; sin estos requisitos devuelve 503. No se activó ni validó esa opción externa.

## Estructura y verificación

```text
backend/app/
  api/v1/             # Contratos REST y autorización
  core/ db/           # Configuración, ORM, integridad
  schemas/            # domain, analysis, explorer, risk y chat
  repositories/       # store.py: acceso existente; risk.py: informes append-only
  services/           # sports, analysis, explorer, risk, odds, accumulators
  providers/ jobs/    # Datos externos y trabajos manuales
  predictions/ ai/    # Modelado/evaluación y herramientas
frontend/src/
  app/                # Rutas pequeñas; /competiciones/[id], /analisis
  features/           # analysis/, explorer/, risk/, chat/: funcionalidades cohesionadas
  components/ hooks/ lib/ services/ types/
supabase/migrations/ docs/ ops/
```

```bash
cd "$HOME/Desktop/Proyectos personales/sportbot/backend"
.venv/bin/pytest -q
.venv/bin/ruff check app tests
cd "$HOME/Desktop/Proyectos personales/sportbot/frontend"
npm run test
npm run typecheck
npm run lint
npm run build
PLAYWRIGHT_BROWSERS_PATH=../.playwright npm run test:e2e
PLAYWRIGHT_BROWSERS_PATH=../.playwright npm run test:e2e:live
PLAYWRIGHT_BROWSERS_PATH=../.playwright SPORTBOT_E2E_HISTORICAL=1 npm run test:e2e
```

Playwright crea una SQLite temporal por ejecución y exige puertos libres. PostgreSQL de pruebas requiere `SPORTBOT_TEST_DATABASE_URL` apuntando exclusivamente a una base local desechable migrada y con demo cargado.

Consulta [perfil local gratuito](docs/LOCAL_FREE_PROFILE.md), [auditoría](docs/AUDIT.md), [arquitectura](docs/ARCHITECTURE.md), [API](docs/API.md), [datos](docs/DATABASE.md), [modelo](docs/MODEL.md), [desarrollo](docs/DEVELOPMENT.md), [operación](docs/OPERATIONS.md), [referencias de producto](docs/PRODUCT_REFERENCES.md), [verificación ejecutada](docs/VERIFICATION.md) y [continuación](docs/ROADMAP.md).
