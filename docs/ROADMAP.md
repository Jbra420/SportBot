# Estado y continuación

SportBot es una plataforma local de análisis deportivo. La etapa actual funciona sin servicios externos: historial real incluido, explorador, comparaciones, capturas e informes guiados. Riesgo y cuotas teóricas permanecen como módulos complementarios experimentales.

| Bloque | Implementado y comprobado | Pendiente |
|---|---|---|
| Análisis por equipos | Selección directa local/visitante, botón explícito, resumen explicable, comparación visual, cuatro tendencias con evidencia, últimos cinco, duelos directos, historial/localía, calendario y cobertura | Actualización de datos y detalles según disponibilidad real |
| Historial real | Premier League 2024/25, 380 partidos/20 equipos CC0, hash/identidades, importación idempotente | Temporada más reciente y horas de inicio acreditadas |
| Explorador | GF/GC/total, 5/10/20/temporada, localía, umbral, barras enlazadas, muestra/temporada separadas, comparación | Métricas detalladas solo con fuente real |
| Trabajo recurrente | Filtros URL, hasta 20 capturas del explorador, hasta 20 parejas favoritas por navegador separadas por modo, exportación JSON/Markdown de explorador y enfrentamiento con corte original | Importar capturas, revisión prospectiva del informe frente a resultado y sincronización entre dispositivos si se necesita |
| Asistente | Consultas guiadas/plantillas, fuentes y explicación de muestras, sin clave ni red | LLM local opcional después de medir hardware y evaluar respuestas |
| Perfil gratuito | Guardias de proveedores por defecto, lanzador SQLite/loopback, sin dependencias nuevas | Adaptador gratuito para actualizar una liga, sin scheduler todavía |
| Riesgo y cuotas | Informes inmutables, cuota backend 1/p, evidencia/insuficiencia separadas | Observaciones prospectivas, calibración e incertidumbre; sin modelo conjunto |
| Persistencia | SQLite y PostgreSQL local verificados, migraciones 001–004 intactas | Correcciones auditadas de resultados, consultas de mayor escala |
| Seguridad | Espacio único loopback, secretos servidor y bloqueo de producción | Auth/JWT solo antes de exponer o compartir entre usuarios |
| Conservación | Respaldo previo y comparación de todas las filas originales; commits locales | Copia externa al disco y ejercicio de restauración |

## Fase 1 de forma actual (30 de noviembre de 2026)

Adaptador football-data.org implementado y probado con transporte simulado: actualización bajo demanda por pareja, vínculo de equipos revisado, caché, ventana de 10/minuto, tope diario, deduplicación con el historial CC0 y resumen en la interfaz. Falta validar con un token real. Siguen la pasarela Gemini (fase 2) y la lectura del partido con citas (fase 3). Ver FOOTBALL_DATA.md.

## Fase 2: pasarela Gemini (30 de noviembre de 2026)

Pasarela backend con interruptor, tope diario atómico por fecha del Pacífico, ventana por minuto, tope de tokens, detección de cuota agotada, caché, JSON con esquema y validación Pydantic, estado en `/ai/status` y medidor en la interfaz. Probada con transporte simulado; falta la comprobación real con `app.jobs.gemini_check`. Siguiente: fase 3, lectura del partido con citas. Ver GEMINI.md.

## Fase 3: lectura del partido con IA (30 de noviembre de 2026)

Gemini redacta 3–5 claves desde un JSON compacto del informe. SportBot valida citas, cifras y lenguaje, descarta lo que no cumple, guarda las lecturas sin modificarlas y las reutiliza por huella de datos. Interfaz con resaltado de los partidos citados. Probado con la API real (`gemini-3.5-flash-lite`, unos 2.300 tokens por lectura). Ver GEMINI.md.

## Fase 5: asistente con Gemini (30 de noviembre de 2026)

`ASSISTANT_MODE=gemini`: llamadas a funciones con 7 herramientas de solo lectura enfocadas en enfrentamientos. Unas 2 solicitudes por pregunta, respuesta final forzada en la última ronda, respaldo local sin cupo y fuentes agrupadas. Probado con la API real. Ver GEMINI.md.

## Siguiente tarea y motivo

**Actualizar una sola competición desde una fuente gratuita verificable.** El explorador ya permite investigar; el límite principal es la antigüedad y cobertura de los datos, no la capacidad de redactar respuestas. La importación de 2024/25 no aporta calendario actual ni evidencia prospectiva.

1. Revisar disponibilidad/calidad/licencia de una temporada más reciente de OpenFootball. Mantener revisión/hash, comprobaciones de recuentos y resultado reglamentario, correspondencias explícitas e idempotencia. No descargar y sustituir automáticamente el dataset fijado.
2. Si necesitamos próximos partidos con hora verificable, evaluar football-data.org gratuito y sus restricciones actuales. Requiere registro/token del usuario, consentimiento para esa conexión y un adaptador nuevo; aún no implementado. No exige contratar un plan pagado.
3. Mantener fuentes separadas hasta verificar correspondencias. Guardar observaciones reales antes del inicio; publicar y evaluar prospectivamente por versión/competición, sin retrofechar. Validar Brier/log loss/calibración antes de atribuir confianza.
4. Añadir estadísticas detalladas por separado cuando existan cobertura y licencia adecuadas; StatsBomb Open Data es candidato histórico seleccionado, no reemplazo de una temporada actual completa.
5. Solo si hace falta lenguaje natural flexible: medir RAM/disco y probar un modelo local con Ollama en localhost y cloud desactivado. El modelo deberá usar servicios tipados, citar fuentes y abstenerse; no calcular estadísticas ni sustituir datos. No está instalado ni probado.

Los adaptadores API-Football y OpenAI existentes son opciones futuras; requieren habilitación explícita y configuración, no son requisitos del perfil local. Supabase/Auth remoto no se ha validado y no es necesario para esta computadora. NBA requiere fuente y modelo propios; combinadas siguen sin probabilidad/cuota conjunta.

No hubo push, despliegue, compra ni activación remota. Operación: LOCAL_FREE_PROFILE.md; resultados: VERIFICATION.md; fuentes históricas: REAL_DATA_PILOT.md.
