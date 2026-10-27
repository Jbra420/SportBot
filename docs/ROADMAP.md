# Estado y continuación

La evolución entregada es local: análisis explicable de selecciones, cuotas teóricas automáticas y preparación verificable de una liga real. Se conservan demo separado, publicaciones y bases previas. No se declara ingesta real ni calibración validada.

| Bloque | Implementado | Pendiente externo o de producto |
|---|---|---|
| Auditoría/estructura | AUDIT, SQL en consultas críticas, dominio riesgo, eliminación de reexport trivial y pantalla sustituida | Historial/evaluación SQL a gran escala, búsqueda de catálogos grandes |
| Ingesta | Modo real sin fallback, liga/temporada, plan saneado, equipos, calendario, cobertura, cuotas y upserts | API_FOOTBALL_KEY y acceso de cuenta; comprobar liga/temporada real |
| Riesgo | 1–4 escenarios, evidencia/localía/antigüedad, probabilidad de fallo binaria, abstención, incertidumbre explícita, informe inmutable versionado | Validación prospectiva y estudio de incertidumbre paramétrica |
| Cuotas | Cálculo backend único 1/p, bordes numéricos, margen cero; manual opcional identificado | Modelo conjunto de combinadas; sin estimación mientras falte |
| Interfaz | /analisis, compatibilidad /pronosticos, ficha compartida, vacíos, errores y móvil | Presentación especializada de métricas opcionales del proveedor |
| Asistente | 13 herramientas, riesgo backend, fuentes, límites y modo deshabilitado honesto | Configurar clave/modelo, validar latencia/coste/calidad reales |
| Persistencia | Migración 003, RLS, FK, inmutabilidad y compatibilidad SQLite/PostgreSQL | Supabase remoto, Auth y correcciones auditadas de resultados |
| Operación | Pruebas y plantillas de scheduler conservadas | Exclusión de jobs completos, scheduler sin activar, CI y producción tras Auth |

## Siguiente tarea exacta

1. Configurar API_FOOTBALL_KEY localmente y revisar FOOTBALL_LEAGUE_ID/FOOTBALL_SEASON según el plan. El ejemplo39/2024 permite preparar historial, no promete próximos encuentros vigentes.
2. Ejecutar `python -m app.jobs.runner league`; revisar resumen de plan, liga/temporada, equipos, cantidad de fixtures y cobertura. Contrastar algunos IDs, resultados de 90min y fechas contra el proveedor. Repetir para confirmar idempotencia y contar solicitudes.
3. Si el plan admite temporada vigente, sincronizar próximos encuentros y publicar antes del inicio. Acumular resultados prospectivos y evaluar sin retrofechar ni mezclar demo; comparar Brier/log loss/calibración por versión/competición antes de proponer categorías de riesgo.
4. Configurar y probar OpenAI con modelo de la cuenta; probar que el asistente conserva abstención, fuentes y límites. Las pruebas simuladas no sustituyen esta validación.
5. Para producción, integrar Auth/JWT, autorización por recurso y cuotas por usuario, aplicar migraciones remotas revisadas y definir backups/observabilidad. Mantener bloqueo hasta completar estos requisitos.

Después: queries agregadas de historial, revisión de resultados corregidos, bloqueo de jobs, jugadores/plantillas y evaluación de modelos más ricos. NBA necesita datos y modelos propios; sigue reservado. No implementar probabilidades conjuntas mediante independencia supuesta ni ordenar selecciones como mejores por p puntual.

Git permanece sin primer commit; la copia temporal previa facilita revisión pero requiere respaldo permanente fuera de tmp. No hubo push, despliegue, scraping ni contratación. Resultados exactos en VERIFICATION.
