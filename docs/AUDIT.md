# Auditoría de SportBot

Consulta y línea base: 27 de octubre de 2026, America/Guayaquil. Se leyó íntegramente `PROMPT_CLAUDE_CODE.md`. Repositorio confirmado: `/Users/djbra420/Desktop/sportbot`. No hay AGENTS.md aplicable. Al iniciar la primera auditoría no había commits ni archivos rastreados. En la fase siguiente se guardó una copia permanente local y el commit de base `ebcba74`; los cambios se detallan abajo.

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

## Fase siguiente: núcleo de análisis deportivo

Línea base repetida antes de editar: pytest 66 passed/6 skipped y Vitest 12 passed. La aclaración del usuario sitúa el análisis deportivo como producto y riesgo/cuotas como módulos complementarios.

| Severidad | Evidencia | Impacto | Acción implementada |
|---|---|---|---|
| Alta | Código íntegramente sin rastrear al comenzar esta fase | Git todavía no podía recuperar el trabajo previo | Respaldo consistente permanente local y primer commit verificado ebcba74, sin push |
| Media | Tarjetas de competición apuntaban al dashboard diario; no había vista propia ni comparación descriptiva | No se podía estudiar una liga/equipo sin entrar al módulo probabilístico | Vista de competición, métricas backend por localía, forma, calendario y comparación compartida con partido |
| Media | Catálogo filtraba búsqueda solo sobre la página cargada | Ligas fuera de la página resultaban invisibles | Búsqueda literal y paginación SQL; enlaces directos al centro de competición |
| Media | Consultas reales seleccionaban solo provider=api-football | Un historial legítimo adicional no podía consultarse en modo real | Exclusión explícita de demo; fuentes reales diferenciadas; jobs de detalles limitados a sus IDs API-Football |
| Media | Dataset público no declara zona horaria de los campos time | Convertir sus horas podía inventar fechas/cortes precisos | Campo aditivo time_precision, fecha sin hora visible y abstención del modelo para objetivos sin kickoff verificado |

API-Football sin clave es un bloqueo de configuración, no un defecto corregido con datos alternativos. El piloto incorpora explícitamente un historial CC0 fijado de 380 partidos reales; no suplanta una conexión actual. Fuente, licencia, identidades y limitaciones en REAL_DATA_PILOT.md. Comparación de todas las filas originales en competition-data-preservation.json; migraciones previas y locks sin cambios.

## Perfil local gratuito y patrones de PropsBR (2026-10-28)

Línea base repetida antes de editar: pytest 75 passed/7 skipped, Vitest 14 passed. Respaldo consistente de fuentes y tres SQLite previo a cambios. El estudio PropsBR previo se conserva y se aplican patrones propios sin copiar activos ni datos.

| Severidad | Evidencia | Impacto | Acción implementada |
|---|---|---|---|
| Media | El chat devolvía 503 sin clave/modelo OpenAI | La etapa local no podía explicar datos sin contratar/configurar un servicio | Modo local determinista con consultas guiadas, fuentes y explicación de muestras; cloud opcional desactivado |
| Media | Un proveedor con clave configurada podía solicitar red desde jobs | El perfil gratuito dependía de recordar qué comandos evitar | Flag explícito false por defecto y guardias antes de red/consumo; lanzador fuerza perfil local |
| Media | /analysis.window limita solo la forma; no existían métricas para la ventana elegida | No permitía investigar L5/L10/L20 con denominadores coherentes | Nuevo contrato /explorer, sin cambiar semántica del anterior; selección antes de excluir ausencias |
| Baja | Filtros de competición solo en estado React y sin capturas/exportación | Se perdía contexto al recargar y no se conservaba el resultado consultado | URL, capturas locales completas/versionadas y exportación trazable |
| Baja | Insignia IA del enlace del asistente forma parte del nombre accesible | El enlace no se identificaba como Asistente y sugería LLM en modo local | Insignia Local según modo y aria-hidden; comprobado en navegador |

No se promete lenguaje natural general ni se confunden cálculos con IA generativa. La falta de calendario vigente, estadísticas detalladas y calibración real sigue abierta. No se instalaron modelos, activaron servicios ni añadieron dependencias o migraciones. Evidencia de pruebas, revisión visual y conservación en VERIFICATION.md.

## Flujo por equipos solicitado (2026-10-28)

Línea base repetida: pytest 95 passed/7 skipped, Vitest 21 passed; árbol limpio en e244efa. Respaldo consistente previo. La comparación existente exige entrar a una competición o disponer de un fixture, lo que no satisface la selección directa de rivales. Se implementa /enfrentamientos y un contrato de consulta propio sin crear eventos ficticios. Se preserva el significado de los contratos anteriores.

Controles verificados: cinco encuentros antes de excluir ausencias, muestra de temporada separada, todos los duelos almacenados con ambas localías, fuente/precisión, corte de observaciones, aislamiento demo, POST sin escrituras y respuestas tardías invalidadas al cambiar equipos. El catálogo no es un índice mundial: materializa el fútbol local del modo activo. La antigüedad de los datos sigue siendo un límite externo explícito; no se promete actualización al pulsar Analizar. La consulta no toca probabilidades, cuotas ni snapshots históricos.

## Rediseño claro solicitado (2026-10-28)

Línea base frontend: 25 pruebas y árbol limpio en 097bbe1; respaldo consistente antes de editar. La nueva petición de tema claro prevalece sobre el tema oscuro descrito en el prompt original. Se sustituyen colores preparados para fondo oscuro por tokens semánticos en todas las features, incluidos ejes/tooltips y estados de error. Se rediseñan navegación superior, identidad y selección de equipos sin tocar contratos o cálculos.

La revisión visual detectó que una captura con scroll hacía aparecer la cabecera fija dentro del componente y el enlace de salto fuera de su contexto. Se ajustaron el ocultamiento visual/foco del salto, el margen de desplazamiento y el procedimiento de captura; se preservan las aserciones funcionales. No se declara accesibilidad integral solo por medir los colores. Resultados y conservación en VERIFICATION.md y light-design-data-preservation.json.
