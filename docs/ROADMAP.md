# Estado y continuación

SportBot es una plataforma de análisis deportivo. Ya permite estudiar una competición y comparar equipos con resultados reales almacenados; riesgo y cuotas teóricas son módulos complementarios. La entrega sigue siendo local y experimental.

| Bloque | Implementado y comprobado | Pendiente |
|---|---|---|
| Datos reales históricos | Premier League 2024/25, OpenFootball CC0, 380 partidos/20 equipos, hash y revisión fijados, importación idempotente | Calendario actualizado y horas de inicio acreditadas por proveedor |
| Análisis deportivo | Temporada, resultados, forma reciente, localía, comparación de dos equipos, tabla descriptiva, calendario paginado, cobertura y fuentes | Estadísticas detalladas y jugadores si existe cobertura real |
| Contexto de partido | Comparación previa al corte, objetivo y observaciones posteriores excluidos; abstención honesta | Acumular observaciones prospectivas verificables |
| Riesgo y cuotas | 1–4 escenarios, informe inmutable, cuota justa backend 1/p, evidencia e incertidumbre separadas | Calibración real, incertidumbre paramétrica; combinadas sin modelo conjunto |
| API-Football | Flujo limitado a una liga/temporada, plan saneado, cuota, caché y correspondencias | Clave local y verificación efectiva de plan/temporada/cobertura |
| Asistente | 14 herramientas de lectura, fuentes, rendimiento y riesgo; límites conservados | Clave/modelo y evaluación real de calidad, latencia y coste |
| Persistencia | Migraciones 001–004, RLS, inmutabilidad; SQLite y PostgreSQL local verificados | Supabase remoto/Auth y correcciones auditadas de resultados |
| Conservación | Commit base ebcba74, respaldo permanente local, todas las filas previas intactas | Copia externa al disco y política de restauración operativa |
| Operación | Pruebas de backend/frontend/navegador, configuración sin secretos en Git | CI, exclusión de jobs completos; scheduler sin activar |

## Siguiente tarea exacta y motivo

**Validar una liga con API-Football y empezar a observar datos antes de los próximos partidos.** El historial permite describir resultados hoy; solo una ingesta actual, con tiempos verificables y cobertura efectiva, permitirá elaborar y evaluar análisis prospectivos sin usar información posterior.

1. Configurar API_FOOTBALL_KEY en backend/.env. Verificar FOOTBALL_LEAGUE_ID/FOOTBALL_SEASON frente al plan: 39/2024 es el ejemplo histórico, no una temporada vigente garantizada.
2. Ejecutar `python -m app.jobs.runner league`. Revisar el resumen del plan, cobertura, equipos, fixtures y fuente/observación; contrastar varios encuentros con el proveedor.
3. Repetir para comprobar identidades y cuota consumida. Mantener los IDs OpenFootball separados hasta disponer de correspondencias revisadas; no unir por nombres.
4. Sincronizar una temporada con próximos encuentros si el plan la admite. Publicar modelos antes del inicio y acumular resultados prospectivos; evaluar Brier/log loss/calibración por versión y competición antes de afirmar mejoras o categorías de confianza.
5. Validar OpenAI sobre esas herramientas. Para producción, integrar Auth/JWT, autorización por recurso y cuotas por usuario; mantener el bloqueo hasta completar esa fase.

Después: historial/evaluación con agregaciones SQL, correcciones auditadas, coordinación de jobs y plantillas/jugadores. NBA requiere fuente y modelo propios; permanece reservado. No inferir probabilidad conjunta de combinadas mediante independencia supuesta ni ordenar escenarios como mejores por probabilidad puntual.

No hubo push, despliegue ni contratación. Alcance y límites del dataset en REAL_DATA_PILOT.md; resultados ejecutados en VERIFICATION.md.
