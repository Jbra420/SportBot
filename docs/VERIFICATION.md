# Verificación ejecutada — piloto de análisis deportivo

Fecha: **27 de octubre de 2026**, America/Guayaquil. Repositorio: `/Users/djbra420/Desktop/sportbot`. Esta fase continúa la auditoría y el módulo de riesgo; la línea base anterior queda preservada en el commit `ebcba74`.

## Línea base repetida antes de editar

- pytest: **66 passed, 6 skipped**, aviso existente Starlette/httpx.
- Vitest: **12 passed**.
- No había archivos rastreados. Se respaldaron fuentes y tres SQLite antes del primer commit local, sin push.

## Resultado actual

| Comprobación | Resultado ejecutado |
|---|---|
| pytest completo con PostgreSQL | **82 passed**, un aviso existente Starlette/httpx |
| pytest sin PostgreSQL configurado | **75 passed, 7 skipped**, mismo aviso |
| Integración PostgreSQL | **7 pruebas incluidas**: esquema/RLS, permisos, proyecciones, inmutabilidad, riesgo/SQL e importación histórica con rollback |
| Migraciones PostgreSQL | 001–004 + seed aplicados con ON_ERROR_STOP en clúster local nuevo, UTF-8, PostgreSQL 14.19 |
| Ruff | Check correcto; format --check: **41 archivos formateados** |
| Vitest | **14 passed**, 6 archivos |
| TypeScript / ESLint | Salida 0 |
| Build | Next.js 16.4.3, Webpack; incluye `/competiciones/[id]` y rutas anteriores |
| Playwright demo explícito | **6 passed**; FastAPI real + build, SQLite temporal |
| Playwright live sin clave/base vacía | **1 passed**; configuración pendiente, sin fallback demo |
| Playwright historial real | **2 passed**; dataset CC0 real en SQLite temporal, sin mocks de partidos |
| Importación sobre base local principal | **380 partidos reales / 20 equipos**, demo=false, historial 2024/25 |
| Conservación | Todas las filas originales de las tres SQLite permanecen intactas; migraciones 001–003 y ambos lockfiles sin cambios |

Entorno efectivo: Python 3.12.13, Node 25.1.0, npm 11.6.4, PostgreSQL 14.19. No se añadieron ni actualizaron dependencias. El aviso de deprecación Starlette/httpx y NO_COLOR de Node permanecen visibles; no invalidan las comprobaciones.

## Qué prueban los resultados nuevos

- Aritmética de 90 minutos independiente del marcador final con prórroga; temporada, localía, promedios de toda la muestra y ventana de forma separadas. Promedios sin muestra nulos.
- Objetivo excluido, resultados y observaciones posteriores al corte fuera del contexto previo; fuente y temporada correctas aunque el catálogo cambie de temporada.
- Búsqueda literal SQL, filtros y paginación por competición/equipo/periodo, aislamiento de modo y errores 404/422. Las lecturas no publican pronósticos.
- Integridad SHA-256 del dataset real fijado, 380 encuentros/20 equipos, 38 por equipo, 19 por localía. Reimportación conserva IDs y payloads; se rechazan alteraciones y liquidaciones con prórroga/penaltis.
- Demo y publicaciones previas se conservan tras importar. Fecha de adquisición real, precisión solo de fecha, abstención del modelo/riesgo y cero observaciones retrospectivas evaluables.
- Herramienta IA de rendimiento: IDs disponibles, hasta dos equipos, salida acotada por debajo de 16KB. Eso prueba el código de herramientas, no una respuesta real de OpenAI.
- PostgreSQL: importación real y consultas dentro de una transacción exterior con savepoints; rollback al terminar. La nueva fuente queda registrada por la 004; RLS se conserva.

Los nueve recorridos de navegador comprueban además los flujos previos de dashboard, riesgo/cuota justa, combinadas, historial, asistente deshabilitado, errores, preferencias y móvil. El histórico cubre navegación a la liga, comparación Liverpool/Arsenal con localías distintas, tabla de 20 equipos, calendario y paginación, filtro de 38 encuentros, ausencia de próximos, precisión de fecha, contexto anterior sin datos, error/reintento y ancho móvil 390px.

## Revisión visual

Se inspeccionaron las capturas reales `competition-comparison-desktop.png`, `competition-comparison-mobile.png` y `historical-context-mobile.png`. La comparación presenta muestras, GF/GC y forma legibles; sin datos muestra “Sin muestra”. Ancho móvil comprobado sin desbordamiento del documento; las tablas tienen desplazamiento propio.

Una captura inicial tras redimensionar incluía la transición de salida de la barra lateral; se regeneró con transiciones desactivadas y se revisó. La prueba de error inicialmente confundía el aviso con el anunciador accesible de Next.js; el selector se hizo específico y el reintento pasó. No se relajó el comportamiento probado ni se ocultaron errores.

Las capturas anteriores de dashboard/riesgo se regeneran desde demo explícito; las nuevas comparaciones históricas contienen equipos/resultados reales de OpenFootball. Ninguna captura demuestra calendario vigente, rendimiento predictivo ni conformidad WCAG completa.

## Preservación y estado externo

Respaldo local permanente: `.backups/before-competition-pilot-20261027-160100/`, fuentes y tres copias SQLite consistentes, excluido de Git. Comparación detallada en `competition-data-preservation.json`: cada fila anterior sigue presente e idéntica. Base principal: **704 → 1084 partidos**, 380 adiciones reales; otras dos bases: 704 cada una. Publicaciones anteriores: **56/28/28**, sin cambios en entradas, modelo, fecha o probabilidades.

La base verificada anterior está en el commit local `ebcba74`; la entrega funcional se conserva en el commit siguiente. No se hizo push ni despliegue. El control diff --check se aplica a los cambios de esta fase; la migración 001 conserva su whitespace histórico sin editarse.

**Validado con datos reales:** importación y consulta de una temporada histórica pública CC0, fijada por revisión/hash. Alcance, licencia y fecha en REAL_DATA_PILOT.md. No equivale a conexión API-Football ni a calendario actualizado.

**Bloqueado por configuración externa:** API_FOOTBALL_KEY ausente; sin validación de cuenta/plan/temporada actual, OpenAI real o Supabase/Auth remoto. No se eludieron restricciones ni se renombró demo como real. No hay calibración real validada, incertidumbre paramétrica ni modelo conjunto; NBA sigue reservado.

Los servidores E2E se cierran automáticamente. La instancia PostgreSQL local nueva usada para estas pruebas se detiene al cerrar el trabajo; sus archivos desechables se conservan. Comandos de reproducción en README y DEVELOPMENT; siguiente tarea y motivo en ROADMAP.
