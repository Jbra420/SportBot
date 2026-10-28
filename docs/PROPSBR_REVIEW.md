# PropsBR: referencias aplicables a SportBot

Consulta: **27 de octubre de 2026**, America/Guayaquil. Estado de SportBot contrastado con el commit `4eaf4f3` y su código actual. La revisión original propuso decisiones de producto. Actualización de implementación: **28 de octubre de 2026**; las funciones aplicadas se indican abajo y en LOCAL_FREE_PROFILE.md.

## Alcance de la revisión

Se revisaron la [presentación pública](https://propsbr.app/props/), la [página de funcionalidades](https://propsbr.app/analise), las capturas oficiales de [escritorio de fútbol](https://propsbr.app/props/img/img_desktop_futebol.png), [móvil de fútbol](https://propsbr.app/props/img/img_mobile_futebol.png) y [análisis fijados](https://propsbr.app/props/img/img_props_fixadas.png), y el [acceso a la aplicación](https://propsbr.app/). El acceso interactivo a análisis requiere iniciar sesión; no se creó cuenta ni se contrató acceso. No se comprobaron datos internos, latencia, algoritmo, tasas de acierto ni rentabilidad.

La página consultada en navegador presenta historial, adversario, contexto y proyección/score como cuatro lecturas. Las capturas permiten observar organización y controles; no demuestran que cada función anunciada esté disponible o sea correcta. La ficha [Google Play](https://play.google.com/store/apps/details?id=app.propsbr.twa) complementa la descripción del producto. No se reproducen capturas ni activos de marca en SportBot.

## Qué aporta como referencia

La ventaja de producto que se observa es reunir la evidencia necesaria para investigar una estadística sin recorrer varias pantallas: sujeto, métrica, umbral, muestra, rival y contexto. El dato partido a partido ayuda a interpretar un promedio y a localizar resultados extremos. Para SportBot, el objetivo sería hacer visible la evidencia detrás de una lectura deportiva.

| Patrón observado | Adaptación propuesta | Estado de partida (commit 4eaf4f3) | Prioridad y dependencia original |
|---|---|---|---|
| Gráficos históricos con línea de referencia | Barras por encuentro, umbral horizontal, fecha, rival, localía y valor exacto; colores acompañados de etiquetas | Hay listas de forma y tablas; no este explorador de métricas | Alta. Posible con goles reglamentarios del dataset existente |
| Ventanas L5/L10/L20 y temporada | Separar estadísticas de la muestra seleccionada de estadísticas de temporada | El parámetro window actual limita la forma; las medias y recuentos siguen usando toda la temporada | Alta. Requiere ampliar contrato backend de forma aditiva, no reinterpretar el existente |
| Contexto del adversario | GF/GC propios y del rival por localía, muestra y periodo comparables | Comparación de dos equipos y contexto previo ya implementados | Alta. Mejorar presentación; no etiquetar automáticamente al rival como fácil/difícil |
| Acceso rápido por sujeto y estadística | Elegir competición, equipo y métrica, con filtros persistentes en la URL | Hay competición, equipo en calendario, localía y ventanas; falta selección de métrica | Alta. Reutilizar navegación actual y hacer explícitos los filtros activos |
| Análisis fijados | Guardar pregunta analítica, filtros, corte, fuente y versión; separar pendientes y resueltos | Hay informes de riesgo e historial inmutables, pero no una lista general de análisis favoritos | Media. Preferencias locales primero; sincronización entre dispositivos requiere Auth |
| Presentación móvil y compartir | Ficha legible, controles principales visibles y exportación con fuente/fecha/modo | Responsive comprobado; sin exportación analítica general | Media. Reutilizar diseño azul propio; no copiar marca ni diseño completo |
| Lesiones, minutos, mapas y métricas de jugador | Añadir cada dimensión solo cuando haya cobertura, identidades y observaciones verificadas | Historial CC0 no incluye estas dimensiones; ingesta de jugadores está pendiente | Posterior. Proveedor y cobertura efectiva; modelos específicos cuando corresponda |

## Criterio de la primera mejora

**Un explorador de rendimiento de equipos**, integrado en el centro de competición, con este flujo:

1. Elegir equipo, temporada, localía y últimos 5/10/20 encuentros o temporada.
2. Elegir goles a favor, goles recibidos o goles totales del encuentro.
3. Mostrar un gráfico por partido y la media, mediana, cantidad de resultados válidos y fechas de esa misma muestra.
4. Permitir un umbral descriptivo, inicialmente medias unidades como 1.5/2.5/3.5, y mostrar cuántos resultados quedaron por encima o debajo. Presentar las reglas explícitamente.
5. Abrir el encuentro de cada barra y contrastar el mismo tipo de datos del rival.

La muestra se calcula en backend. Los resultados ausentes se excluyen e identifican; no se rellenan con cero. Si solo hay tres encuentros válidos, se muestran tres aunque se hayan solicitado diez. No deben perderse los filtros al cambiar de vista o ventana.

Una etiqueta como «7 de 10 resultados superaron 2.5 goles» sería una frecuencia observada. **No significa una probabilidad futura del 70 %**, y no alimenta por sí sola la fórmula de cuota justa. La probabilidad de un modelo validado, cuando exista, debe ocupar un bloque distinto con su versión, fecha y límites. Las cuotas teóricas actuales conservan su cálculo backend único.

La primera versión puede desarrollarse y verificarse con los 380 partidos reales de 2024/25. Continuaría rotulada como historial; no ofrecería partidos actuales, proyecciones retrospectivas ni estadísticas de jugador inventadas. El análisis descriptivo consultado hoy y el contexto previo a un partido antiguo son consultas distintas: el segundo mantiene el corte temporal y la exclusión de observaciones posteriores.

## Qué no trasladar automáticamente

- **Scores de confianza sin validación.** Los materiales públicos consultados muestran escalas distintas: 0–200 en /analise y 0–99 en la presentación vista en navegador. Pueden corresponder a versiones diferentes; no se verificó una fórmula o calibración independiente. Su apariencia no justifica añadir puntuaciones equivalentes en SportBot.
- **Rankings de “mejores” por un único número.** Priorizar filtros de muestra, actualidad y cobertura; conservar riesgo del evento e incertidumbre por separado.
- **Combinadas como estimación conjunta.** Tener buenas cifras individuales no valida independencia ni una probabilidad o cuota conjunta.
- **Ampliar deportes y mercados a la vez.** Primero fútbol y métricas disponibles. Tiros, córners, lesiones o mapas requieren datos adicionales; NBA necesita fuente y modelo propios.
- **Medir el modelo solo por aciertos seleccionados.** Conservar todas las publicaciones elegibles, errores y abstenciones, sin seleccionar retrospectivamente resultados favorables. Evaluar Brier/log loss/calibración sobre publicaciones prospectivas.

Estas son decisiones recomendadas para SportBot, no afirmaciones de que PropsBR incurra en los problemas descritos. La metodología interna de ese producto no se auditó.

## Aplicado en la etapa local gratuita (2026-10-28)

- Explorador de goles con barras enlazadas, media/mediana/rango y denominadores de la muestra elegida, separado de temporada; ventanas 5/10/20/temporada y umbrales descriptivos.
- Comparación de equipos con la misma métrica/periodo y localías independientes; fuentes y fechas sin hora inventada.
- Filtros persistentes en URL, capturas completas en favoritos locales y exportación JSON/Markdown con trazabilidad. Las capturas conservan el original; no se implementa un flujo de pendientes/resueltos ni sincronización entre dispositivos.
- Asistente local guiado que explica la muestra con cálculos backend, sin clave ni modelo generativo; servicios externos bloqueados por defecto.
- Móvil, ausencia de datos, error/reintento y conservación de publicaciones comprobados. Resultados exactos en VERIFICATION.md.

Los criterios de aceptación se verifican con los 380 encuentros reales incluidos; fixtures sintéticos quedan identificados en las pruebas. No se copiaron activos, interfaz completa ni datos de PropsBR. Las métricas de jugadores, lesiones, tiros, córners y otros deportes siguen pendientes de cobertura real. No se incorporaron scores de confianza ni cuotas basadas en frecuencia histórica.

La continuación prioriza una temporada más reciente desde una fuente gratuita legítima, con identidades y fechas verificadas, en lugar de exigir una API pagada. Alternativas y límites en LOCAL_FREE_PROFILE.md; orden de trabajo en ROADMAP.md.
