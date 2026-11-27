# Análisis de un enfrentamiento elegido por el usuario

Implementado el 28 de octubre de 2026, para el mismo perfil local sin API pagada. El flujo empieza por dos equipos y se ejecuta con un botón; Competiciones queda como una vista adicional de investigación.

## Cómo usarlo

1. Abre SportBot con `python3 ops/run_local.py` desde la raíz.
2. En Dashboard pulsa **Seleccionar equipos**, o entra en **Analizar equipos** del menú.
3. Elige **Equipo local** y **Equipo visitante**. El catálogo incluye solo identidades de fútbol con encuentros observados en el modo activo; no hay que elegir una liga previamente.
4. Pulsa **Analizar enfrentamiento**. Cambiar/intercambiar equipos retira el informe y requiere otro clic; una respuesta pendiente anterior no puede sustituir la nueva selección. Recargar conserva la pareja iniciada en la URL y espera otro clic.
5. Lee **Qué dicen los datos**, cambia la muestra de **Los equipos, frente a frente** y abre las evidencias de **Patrones de los últimos cinco**. La navegación interna permite saltar al detalle.
6. **Guardar pareja** conserva solo los dos IDs y el modo en este navegador (hasta 20 parejas en total). **Preparar** restaura las localías y espera otro clic en Analizar. **Retirar favorito** no elimina partidos ni informes. Datos locales incompatibles se conservan y se muestra error, sin sobrescribirlos.
7. **Exportar informe** descarga Markdown y **Exportar JSON** el resultado completo recibido, con corte, versión, fuentes, evidencias y exclusiones. Son archivos del informe original; consultar otra vez produce otro corte, sin reescribir el archivo descargado.

## Qué reúne el informe

- Lectura local con cuatro bloques: resumen observado de cada equipo, contexto de duelos directos y límites. Los hechos tienen enlaces a los partidos utilizados; no interviene un LLM ni se inventa una conclusión predictiva.
- Comparación de GF/GC por partido y G/E/P con muestra reciente, historial completo o local/visitante. Las barras usan la misma escala por métrica para ambos equipos, con valor y tamaño de muestra legibles. Sin resultados se muestra ausencia, no cero.
- Indicadores fijos: más de 1,5/2,5 goles totales, ambos equipos marcaron y portería a cero del equipo. Muestran casos/partidos válidos, período y evidencia tanto de cumplimiento como de incumplimiento. No se selecciona la tendencia más favorable ni se rankean selecciones.
- Últimos cinco encuentros finalizados de cada equipo: fecha, rival, competición/temporada, localía, resultado reglamentario, fuente y observación. Resumen G/E/P, GF/GC y promedios calculados sobre los resultados válidos de esos cinco.
- Todos los enfrentamientos directos finalizados entre ambas identidades, con ambas localías y todas las temporadas almacenadas; resumen desde el primer equipo elegido. Si no existen, lo dice expresamente.
- Resumen de todo el historial y de la localía seleccionada, separado de la muestra reciente. Las competiciones/temporadas incluidas se muestran para no confundir contextos.
- Próximos encuentros observados entre ambos y hasta cinco de cada equipo. Sin un registro futuro no se confirma una cita: elegir rivales no crea un partido.
- Cobertura de estadísticas, lesiones y alineaciones almacenadas de esos equipos. Los detalles siguen disponibles en la ficha de cada encuentro; un contador histórico no describe bajas actuales. Sin registros no significa sin lesiones.
- Corte, antigüedad mediante último resultado utilizable, fuentes y límites. Cada resultado se puede abrir en su ficha existente.

La consulta toma todos los datos almacenados disponibles al corte de ahora. No actualiza proveedores, hace scraping, inventa encuentros ni estima una probabilidad por comparar los equipos. No requiere clave ni LLM. No publica ni altera pronósticos ni cuotas existentes. Si hay muchos años o torneos, sus resúmenes completos mezclan esos contextos de forma explícita; no constituyen un ranking ni validación predictiva.

Los cinco se seleccionan antes de eliminar resultados de 90 minutos ausentes/no verificados: los huecos se identifican, no se rellenan con cero ni con eventos más antiguos. Con menos de cinco finalizados se muestra la muestra real disponible. Los eventos, observaciones y marcadores posteriores al corte quedan excluidos. Sin muestra las medias son null. Se preserva la precisión de fecha y no se representa el ancla UTC como una hora acreditada.

## Datos actuales de esta instalación

Premier League 2024/25, 380 encuentros y 20 equipos de OpenFootball CC0. Para Liverpool/Arsenal hay cinco resultados recientes por equipo y dos duelos directos, ambos empates, en el historial incluido. “Reciente” significa el último disponible en esta base: los resultados terminan en 2025 y no son el calendario vigente de 2026. No hay lesiones, alineaciones ni estadísticas de tiros/córners en ese dataset. La pantalla indica esas ausencias sin sustituirlas por ficción.

La próxima mejora de datos sigue siendo una liga más reciente desde una fuente gratuita con licencia, identidades y fechas verificadas. Este cambio implementa el flujo solicitado sobre el historial real existente; no activa integraciones externas. No se instala un modelo de lenguaje ni se elimina el bloqueo APP_ENV=production.

## Integridad y comprobación

Contratos: GET /api/v1/matchups/teams y POST /api/v1/matchups/analyze. Nuevo servicio y esquemas, reutilizando las reglas descriptivas; sin nuevas dependencias, tablas o migraciones. Base de respaldo: .backups/before-matchups-20261028-095007, con fuentes y tres SQLite consistentes. Todas las pruebas utilizan bases temporales; la comparación de filas originales está en matchup-data-preservation.json. Resultados de ejecución en VERIFICATION.md.

La ampliación inspirada en Scouter/Pronostic.io utiliza contrato descriptivo 1.1.0, manteniendo la selección de los cinco antes de excluir ausencias. No modifica las versiones del modelo probabilístico ni del método de riesgo, sus publicaciones ni sus fuentes. La exportación completa no se sube a ningún servicio. Los favoritos no son capturas de informes: solo accesos para preparar otra consulta explícita. Decisiones en SCOUTER_PRONOSTIC_REVIEW.md.
