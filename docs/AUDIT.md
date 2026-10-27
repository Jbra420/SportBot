# Auditoría de SportBot

Consulta y línea base: 27 de octubre de 2026, America/Guayaquil. Se leyó íntegramente `PROMPT_CLAUDE_CODE.md`. Repositorio confirmado: `/Users/djbra420/Desktop/sportbot`. No hay AGENTS.md aplicable, commits ni archivos rastreados; todo el código previo estaba sin commit. Copia previa de fuentes y respaldo consistente de las tres SQLite: `/private/tmp/sportbot-before-risk-20261027` (temporal, no sustituye una copia permanente).

## Evidencia y decisiones

| Severidad | Módulo / evidencia inicial | Impacto | Acción |
|---|---|---|---|
| Alta | `core/config.py:Settings.demo`: `mode == demo or not key` | Solicitar live sin clave inicializa ficción y permite confundir disponibilidad real | Separar modo y disponibilidad; live predeterminado, demo deliberado; salud y vacíos explícitos |
| Alta | `frontend/playwright.config.ts`: `DATABASE_URL=../backend/sportbot.db`, reutiliza servidores | Las pruebas pueden escribir sobre datos del usuario o conectarse a otra configuración | Base temporal por ejecución y no reutilizar servidores |
| Alta | `poisson.py`: corte por `finished_at`, sin comprobar observación de revisiones reales | Una corrección observada después del cutoff puede filtrarse en un backtest | Versión nueva con corte de observación real; versiones publicadas intactas |
| Media | `jobs/runner.py`: catálogo mundial y fixtures por fecha sin liga; `teams()` sin consumidor | Gasto innecesario y catálogo parcial para una cuenta limitada | Trabajo de una liga/temporada, estado de plan saneado, equipos, cobertura e historial/próximos de la misma fuente |
| Media | `sports.py:games`, `store.py:latest_prediction` leen todo antes de filtrar | Deserialización y consultas crecientes para una sola ficha | Filtros/paginación de partidos y consulta de última publicación en SQL |
| Media | `sports.py:form` no filtra temporada/competición ni disponibilidad final | Contexto descrito como temporada puede mezclar competiciones o revisiones posteriores | Aplicar pertinencia y corte temporal al historial mostrado |
| Media | Pantalla `predictions.tsx` solo enumera probabilidades | No implementa el flujo de riesgo ni cuotas justas automáticas | Análisis versionado por selección, evidencia, abstención, comparación sin ranking y cuota única backend |
| Media | `shell.tsx` muestra «API-Football conectado» por configuración, sin consulta externa | Sugiere validación inexistente | Distinguir configuración, datos almacenados y acceso no verificado |
| Baja | `package.json` utiliza `latest`; locks sí fijan versiones | Reinstalar sin lock podría cambiar el stack | Fijar esas declaraciones a versiones ya instaladas; sin actualización de dependencias |

## Qué ya funciona y se conserva

- API y ocho pantallas conectadas; once mercados Poisson, abstención, evaluación temporal, snapshots append-only y restricciones SQL.
- Presupuestos SQL atómicos, reintentos/caché, upserts y prueba concurrente; CORS, loopback, token administrativo, secretos servidor, producción bloqueada.
- Validación ORM/Pydantic/Zod protege fronteras diferentes. TypeScript se infiere de Zod; no se elimina validación útil.
- `store.py` tiene unas 340 líneas y operaciones SQL cohesionadas. No justifica una clase por consulta. Se extrae únicamente la persistencia del nuevo dominio riesgo; se optimizan lecturas concretas.
- `catalog_entities` es la fuente canónica de identidad; `games.payload` y publicaciones son snapshots. Las tablas PostgreSQL de catálogo/mercados/detalles son proyecciones derivadas por triggers, no deben escribirse independientemente. SQLite deliberadamente no emula RLS ni proyecciones. Se conservan migraciones previas y reservas NBA/jugadores.
- Páginas App Router pequeñas; features por pantalla y componentes compartidos con responsabilidad real. La ficha de partido es extensa pero sus subcomponentes tienen uso concreto. La nueva ficha de riesgo se comparte entre partido y comparador. No se justifica rehacer CSS ni añadir infraestructura.

## Límites y seguimiento

La historia de versiones/evaluación todavía materializa ejecuciones en memoria; es aceptable para una liga pero requiere paginación SQL y consultas agregadas para un despliegue amplio. El chat aísla propietarios internamente, pero HTTP es un único espacio local; no equivale a autenticación multiusuario. No hay calibración real verificada, modelo conjunto, correcciones auditadas de liquidaciones ni scheduler activo. No se deben ampliar permisos ni quitar el bloqueo de producción.

Línea base repetida: pytest **42 passed, 5 skipped**; PostgreSQL local **5 passed**; Ruff, Vitest **9 passed**, typecheck, ESLint y build correctos; Playwright **4 passed** con SQLite aislada. Starlette/httpx emite un aviso de deprecación existente. La verificación final y los pendientes externos se registran en `VERIFICATION.md`.

## Cierre implementado y seguimiento

Las acciones de la tabla inicial se implementaron. Además, la revisión de navegador encontró desbordamiento transitorio de Recharts al cambiar el ancho: corregido en ProbabilityChart y comprobado a390px. La forma muestra goles reglamentarios por separado del marcador final. Se añadió una regresión para la publicación concurrente mientras se solicita un informe, evitando vínculos a IDs efímeros.

Los pendientes de escala, autenticación, coordinación de jobs completos y validación externa descritos arriba siguen abiertos; no se presentan como resueltos. Resultados finales y conservación por hashes: VERIFICATION.md y data-preservation-check.json.
