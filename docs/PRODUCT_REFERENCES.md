# Referencias de producto

Consulta: **27 de octubre de 2026**, America/Guayaquil. Se eligieron tres categorías: análisis estadístico, centro de resultados y explicación de cuotas de un exchange. Son referencias UX, no fuentes de datos importados ni recomendaciones de dónde apostar. No se consultaron cuentas ni se copiaron picks, marcas o diseños.

| Referencia oficial | Patrón observado y criterio | Aplicación concreta en SportBot | Limitación |
|---|---|---|---|
| [Opta Analyst: Premier League](https://theanalyst.com/competition/premier-league) | Separa overview, estadísticas, predicciones y fixtures; identifica temporada y actualización. Útil para distinguir observación/modelo. | Ficha con contexto de liga/temporada, trazabilidad de publicación y evidencia separadas; comparaciones descriptivas en /analisis. | Su modelo y cobertura son propios. Su presentación no valida Poisson ni autoriza copiar datos. No se reproducen sus probabilidades. |
| [Sofascore: fútbol](https://www.sofascore.com/) | Navegación por jornada, estado y competición; acceso a ficha y comparación. Útil para un espacio de trabajo centrado en encuentros. | Se conservan filtros y navegación móvil; cada ficha incorpora selector de mercado y análisis. El dashboard deja de llamar destacado al encuentro elegido por orden cronológico. | Livescores y ratings no equivalen a certeza; no se integran sus endpoints ni se scrapea su contenido. |
| [Smarkets: probabilidad implícita](https://help.smarkets.com/hc/en-gb/articles/214058369-How-to-calculate-implied-probability-in-betting) | Distingue formato decimal y conversión a probabilidad implícita. Útil para nombrar números y su origen. | Cuota justa individual rotulada teórica/margen cero; cuota manual identificada con fecha de ingreso; implícita separada de estimada; sin margen inventado ni EV independiente de la propia cuota. | Es material educativo/comercial de un exchange. Sus afirmaciones sobre valor no demuestran rentabilidad ni calibración del modelo. No se conectan operaciones ni precios. |

Cambios aplicados: ruta de análisis, selección de escenarios, ficha de riesgo compartida, reglas de 90 minutos, evidencia y limitaciones visibles, cuotas backend, comparación sin ranking y configuración pendiente honesta. No se añade una integración solo por haber estudiado una referencia.

## PropsBR: revisión adicional solicitada

Consulta pública y capturas oficiales: **27 de octubre de 2026**. [PropsBR](https://propsbr.app/props/) reúne historial, rival, contexto y proyección en fichas de investigación; sus capturas muestran filtros por estadística, ventanas recientes, gráficos y análisis fijados. La aplicación requiere cuenta: no se comprobaron algoritmos ni datos internos.

Se aplicó el explorador gráfico con goles reales, muestras 5/10/20/temporada, umbrales descriptivos, comparación, URL persistente, favoritos locales y exportación trazable. Incluye explicación guiada sin servicios externos. Jugadores, lesiones, tiros y córners siguen dependiendo de nueva cobertura. No se adopta un score de confianza sin validación ni se interpreta frecuencia histórica como probabilidad futura.

Estado actualizado el **28 de octubre de 2026**. Decisiones y límites en [PROPSBR_REVIEW.md](PROPSBR_REVIEW.md), operación sin API pagada en [LOCAL_FREE_PROFILE.md](LOCAL_FREE_PROFILE.md) y pruebas ejecutadas en [VERIFICATION.md](VERIFICATION.md).

## Scouter y Pronostic.io: revisión adicional solicitada

Consulta: **28 de octubre de 2026**. Se revisaron fuentes públicas de [Scouter](https://scouter-app.co/) y [Pronostic.io](https://pronostic.io/como-funciona), una captura oficial y una ficha pública de partido. La recomendación es añadir una síntesis explicable al informe por equipos, comparación visual y acceso a la evidencia; mantener como prioridad la actualización gratuita de una competición.

Tras la autorización posterior del usuario se aplicaron resumen con evidencia, comparación visual, tendencias fijas con denominador y contraejemplos, favoritos de parejas y exportación íntegra del informe. No se integran sus datos ni se atribuye validez a sus porcentajes comerciales. Revisión prospectiva y estadísticas avanzadas siguen pendientes. El contraste con SportBot, criterios matemáticos, dependencias y alcance de verificación están en [SCOUTER_PRONOSTIC_REVIEW.md](SCOUTER_PRONOSTIC_REVIEW.md).
