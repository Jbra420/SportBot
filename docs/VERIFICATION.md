# Verificación ejecutada — explorador y perfil local gratuito

Fecha de cierre: **28 de octubre de 2026**, America/Guayaquil. Repositorio: `/Users/djbra420/Desktop/sportbot`. Base funcional anterior: commit `4eaf4f3`, con el piloto histórico; se preserva también `ebcba74`. Se leyó íntegramente PROMPT_CLAUDE_CODE.md, se inspeccionó el código y se repitió la línea base antes de editar.

## Línea base de esta fase

- pytest sin PostgreSQL: **75 passed, 7 skipped**; aviso existente Starlette/httpx.
- Vitest: **14 passed**.
- Cambios previos: documentación de investigación PropsBR, conservada e integrada con el estado implementado.
- Respaldo previo: `.backups/before-local-explorer-20261027/`, fuentes y tres copias SQLite consistentes, ignorado por Git. El nombre corresponde al momento de inicio, antes de medianoche local.

## Resultado final ejecutado

| Comprobación | Resultado |
|---|---|
| pytest sin PostgreSQL | **95 passed, 7 skipped**, aviso existente Starlette/httpx |
| pytest completo con PostgreSQL | **102 passed**, incluido el explorador sobre historial real con rollback; mismo aviso |
| PostgreSQL | 7 pruebas en clúster local desechable PostgreSQL 14.19; migraciones 001–004 + seed ya aplicados; 0 partidos OpenFootball después del rollback |
| Ruff | Check correcto y format --check: **48 archivos** (app, tests y lanzador) |
| Vitest | **21 passed**, 8 archivos |
| TypeScript / ESLint | Salida 0 |
| Build | Next.js 16.4.3, Webpack; rutas anteriores, competición y asistente compilados |
| Playwright demo explícito | **6 passed**, 18.7s; FastAPI y build reales, SQLite temporal |
| Playwright real vacío/sin claves | **1 passed**, 9.2s; perfil local/historial pendiente, sin fallback demo |
| Playwright historial real | **6 passed**, 17.8s; 380 encuentros CC0 en SQLite temporal, incluye 4 recorridos nuevos de explorador |
| Lanzador --check | ready=true; dependencias locales, npm e historial encontrados; no inicia servicios ni escribe datos |
| Arranque real del lanzador | --skip-build sobre SQLite temporal: importa 380 reales, /health local disponible sin servicios externos y frontend HTTP200; Ctrl+C cierra ambos procesos |
| Conservación | Todas las filas originales de tres SQLite presentes e idénticas; publicaciones **56/28/28** intactas |
| Compatibilidad | Migraciones 001–004 y ambos lockfiles idénticos al commit 4eaf4f3; git diff --check correcto |

Entorno: Python 3.12.13, Node 25.1.0, npm 11.6.4, PostgreSQL 14.19. No se añadieron ni actualizaron dependencias. El aviso Starlette/httpx y los avisos NO_COLOR de Node permanecen visibles; no se cambió el stack para ocultarlos.

## Qué se probó

- Contrato nuevo: métrica, muestra, localía, umbrales finitos de media unidad, validación 404/422, exclusión demo y equipos fuera del alcance. Conserva la semántica del contrato /analysis anterior.
- Aritmética sobre resultados de 90 minutos: media/mediana/rango, recuentos, denominadores, nulos sin muestra y ceros observados. Selección de ventana antes de excluir marcadores ausentes; no rellena con encuentros más antiguos. Muestra y temporada se comprueban por separado.
- Comparación con la misma métrica/periodo y localías independientes, observaciones futuras excluidas, precisión de fecha sin kickoff inventado y consulta HTTP de solo lectura.
- Asistente local con transportes HTTP bloqueados en pruebas: informes basados en servicios reales, fuentes, mensajes guiados, límites, aislamiento de conversaciones y rechazo de consultas inválidas. Claves configuradas no habilitan proveedores cuando external_services_enabled=false. Los tests cloud antiguos habilitan explícitamente ese modo y usan transportes simulados.
- Frontend: enlaces por barra, ceros, frecuencias sin probabilidad futura, metadatos exportados, captura original congelada y preservación de favoritos incompatibles. Storage de jsdom en Vitest; persistencia y descargas también comprobadas en navegador real.
- Navegador con dataset real: cambios y recarga de URL sin perder filtros de explorador/comparación/forma; muestra insuficiente 19 de 20 en casa; navegación desde barras; JSON/Markdown descargados y contrastados con el backend; captura guardada de 5 resultados permanece igual tras cambiar a 20; error 503/reintento conserva filtros.
- Recorrido del asistente registra y bloquea cualquier solicitud HTTP de navegador fuera de localhost/127.0.0.1: ninguna solicitud externa ni error de página. Esto, junto con las guardias backend, valida el flujo local; no es una auditoría de red del sistema operativo.
- Los flujos existentes de filtros, partido, riesgo/cuota, combinadas, historial, preferencias, errores y móvil siguen pasando. No se borraron ni relajaron pruebas para ocultar fallos.

## Revisión visual y correcciones

Se inspeccionaron capturas reales del explorador en escritorio y móvil de 390px, y del asistente explicando Liverpool/Arsenal. Las barras/indicadores muestran n, localía, métrica y límites; el gráfico tiene desplazamiento propio sin desbordar el documento móvil. Se desplazó la etiqueta del umbral para que las barras no la tapasen. No se afirma conformidad WCAG completa.

La primera ejecución demo encontró un fallo de navegación: la insignia IA contribuía al nombre accesible del enlace Asistente. Se corrigió con aria-hidden y texto Local según modo, y se repitieron los 13 recorridos completos. La revisión posterior ajustó el enlace Consultar de nuevo para activar la pestaña actual y la identificación demo del encabezado; se repitieron las comprobaciones frontend y los 6 recorridos históricos sobre ese build, ampliando la aserción de reapertura. Ruff detectó un import fuera de orden en la ampliación PostgreSQL; se corrigió y la comprobación final pasó.

Capturas nuevas: `local-explorer-desktop.png`, `local-explorer-mobile.png`, `local-assistant-desktop.png`. Capturas anteriores de riesgo/dashboard usan demo explícito; el explorador y comparación histórica usan los partidos reales CC0. Ninguna captura demuestra calendario vigente, calibración o precisión predictiva.

## Historial y límites externos

`local-data-preservation.json` compara todas las filas de las tres SQLite con sus copias previas: ninguna fila eliminada ni modificada. Partidos: **1084/704/704**, donde la principal conserva 380 reales y 704 demo; publicaciones: **56/28/28**, con entradas, modelo, fecha y probabilidades originales. El explorador no publica ni recalcula pronósticos. No se modificó el .env del usuario. Los archivos privados y respaldos siguen ignorados.

**Implementado y validado con datos reales:** importación histórica ya existente y análisis descriptivo nuevo de Premier League 2024/25, capturas, exportación y explicación guiada sin API pagada. Fuente/revisión/hash/licencia en REAL_DATA_PILOT.md y backend/data/openfootball/manifest.json. No se descargó una temporada nueva en esta fase.

**No implementado o sin validación externa:** calendario vigente, jugadores/lesiones/tiros/córners, adaptador football-data.org, importación StatsBomb, Ollama/modelo generativo local, cuenta API-Football/OpenAI, Supabase remoto/Auth, calibración real, incertidumbre paramétrica y modelo conjunto. Los proveedores sin clave o desactivados no son requisitos del perfil local. APP_ENV=production permanece bloqueado.

El lanzador y los servidores E2E se cerraron tras comprobarlos. El clúster PostgreSQL temporal se detiene conservando archivos. No hubo push, despliegue, compra, registro de cuentas ni activación de servicios externos. Arranque y alternativas gratuitas en LOCAL_FREE_PROFILE.md; siguiente tarea en ROADMAP.md.
