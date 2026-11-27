# Scouter y Pronostic.io como referencias

Consulta y aplicación: **28 de octubre de 2026**, America/Guayaquil. La investigación inicial se realizó sin cambios funcionales; posteriormente el usuario autorizó aplicar las funciones más útiles. El estado de implementación figura al final.

## Alcance comprobado

Scouter se interpreta como la aplicación de fútbol de [scouter-app.co](https://scouter-app.co/), cuyo sitio enlaza sus fichas oficiales de iOS y Android. Se revisaron la presentación pública y su [captura oficial de Edge en tema claro](https://scouter-app.co/assets/img/screens/edge-light.png). No se instaló la aplicación ni se accedió a funciones Pro.

De Pronostic.io se revisaron [portada](https://pronostic.io/home), [aplicación pública](https://pronostic.io/), [metodología](https://pronostic.io/como-funciona), [índice de análisis](https://pronostic.io/analisis) y una [ficha pública de partido](https://pronostic.io/analisis/club-tijuana-vs-atlas-1550976), también abierta directamente en navegador. No se crearon cuentas ni se solicitó un informe privado. El lector web y la página directa mostraron muestras recientes de distinta longitud; no se usan esos datos como dataset ni como prueba de inmutabilidad interna.

Son referencias de interacción y explicación, no proveedores autorizados para SportBot. No se copian imágenes, marca, código, pronósticos ni datos. Sus cifras comerciales de acierto no se han auditado.

## Qué aportan

**Scouter:** Edge concentra tendencias y sus denominadores; el centro de partido presenta estadísticas enfrentadas; el briefing reúne lectura y riesgos; el seguimiento personal facilita volver a equipos. También anuncia xG, jugadores, cuotas y análisis en vivo. Su interés para SportBot es la lectura rápida de evidencia, no la reproducción de sus recomendaciones ni de sus categorías de seguridad. [Fuente oficial](https://scouter-app.co/).

**Pronostic.io:** la ficha revisada ordena resultado, forma de ambos equipos, explicación, probabilidades y tabla comparativa. Tras el encuentro muestra el desenlace junto a las probabilidades que identifica como anteriores. Esto hace más comprensible la revisión del análisis. La observación de una página no permite verificar su proceso de publicación. [Ficha pública](https://pronostic.io/analisis/club-tijuana-vs-atlas-1550976).

Su metodología declara combinación de modelo y mercado, filtros para abstenerse y evaluación de calibración. Tomamos como referencia la explicación del método y la abstención; no adoptamos ponderaciones, umbrales ni afirmaciones de rendimiento sin validación propia. [Metodología](https://pronostic.io/como-funciona).

## Comparación con el código de SportBot

Estado contrastado con `frontend/src/features/matchups/matchup-report.tsx`, `docs/ROADMAP.md` y `docs/PRODUCT_REFERENCES.md`. La tabla conserva las decisiones de la investigación inicial; resumen, comparación, tendencias, profundización y favoritos ya se aplicaron en la ampliación autorizada. Revisión prospectiva y datos avanzados permanecen pendientes.

| Patrón que interesa | Base ya disponible | Adaptación propuesta | Dependencia |
|---|---|---|---|
| Resumen inicial comprensible | Informe por equipos con últimos cinco, H2H, localía, cobertura y fechas | Síntesis de hechos y límites antes del detalle; cada afirmación enlaza su muestra | Desarrollo local con plantillas; sin LLM ni API |
| Comparación de un vistazo | Totales y promedios GF/GC, G/E/P y partidos válidos | Tabla común y barras con misma unidad/escala; distinguir muestra reciente, historial y localía | Datos actuales del repositorio; no llamar porcentajes de posesión a repartos de goles |
| Tendencias con denominador | Explorador de goles y umbrales descriptivos | Llevar al informe frecuencias de goles, ambos marcan y porterías a cero; mostrar numerador, denominador, período y exclusiones | Cálculo backend sobre resultados válidos; no convertir frecuencia en probabilidad |
| Profundización sin saturar | Listas de encuentros y fichas enlazadas | Orden resumen → comparación → evidencia → fuentes; detalle desplegable, navegación por teclado y móvil | Reutilizar tema claro azul/blanco/gris y componentes actuales |
| Trabajo recurrente | Capturas del explorador guardadas localmente | Favoritos de parejas de equipos, distintos de capturas congeladas; reanalizar de forma explícita | Persistencia local; no implica alertas ni actualización en segundo plano |
| Revisión posterior | Pronósticos e informes de riesgo inmutables | Vista de informe original frente a desenlace y métricas por versión, sin seleccionar solo aciertos | Observaciones y publicaciones reales anteriores al evento; muestra suficiente |
| Datos avanzados | Contratos y estados de ausencia | xG, minutos de gol, tiros, córners, alineaciones y bajas únicamente cuando haya cobertura acreditada | Fuente, licencia e ingesta; no basta con diseñar la tarjeta |

No se debe ocultar que las dos muestras pueden tener distintos rivales, fechas o competiciones. Las barras muestran diferencias descriptivas; no prueban superioridad ni causalidad. Con pocos H2H se informa la escasez, sin completar con partidos ficticios. Ausencia de registros de lesiones no equivale a plantilla completa.

## Criterios que no conviene trasladar literalmente

- No usar porcentajes de acierto promocionales como medida suficiente de calidad. SportBot necesita evaluación temporal completa, Brier, log loss y calibración, con número de casos y exclusiones. No se extrapola rendimiento del demo.
- No ordenar automáticamente las tendencias por mayor frecuencia: elegir retrospectivamente la más vistosa puede exagerar su utilidad. Presentar indicadores definidos de antemano y mostrar también datos que matizan la lectura.
- No trasladar etiquetas como seguro, bomba o alta confianza a probabilidades puntuales. Separar riesgo del evento, incertidumbre y suficiencia de la evidencia.
- La metodología de Pronostic.io describe el valor esperado como diferencia de probabilidades y un ajuste parcial del margen. En SportBot deben diferenciarse conceptos: `p_modelo - p_mercado` es una diferencia de probabilidades; para una selección binaria sin push, el retorno neto esperado por unidad es `p_modelo * cuota_decimal_observada - 1`. No se estima EV independiente frente a la propia cuota `1/p`. El margen requiere todos los resultados excluyentes y un método documentado; no se elimina íntegramente descontando una fracción arbitraria. Son decisiones matemáticas propias, no una auditoría de su implementación privada. [Texto metodológico revisado](https://pronostic.io/como-funciona).
- No crear combinadas automáticas ni consejos durante el partido como atajo de producto. Actualmente no hay modelo conjunto validado ni suministro de eventos en vivo.
- No mezclar mercado y modelo con pesos prestados: requeriría datos históricos de cuotas y validación temporal; además, el mandato actual conserva una cuota teórica derivada del modelo.

## Siguiente paso recomendado

La prioridad de datos del roadmap se mantiene: **actualizar una competición con una fuente gratuita verificable**, conservando el historial. Más tarjetas no vuelven actuales los resultados de 2024/25.

Se implementó el **resumen explicable del enfrentamiento** sobre el botón de análisis existente, con comparación visual, hechos y partidos de origen, matices y ausencias. Utiliza el historial disponible y lo identifica como almacenado; no genera probabilidades nuevas ni confirma un partido programado por haber elegido dos equipos. La prioridad de continuación es la actualización verificada de datos.

Criterios de aceptación de la ampliación:

1. Seleccionar equipos no ejecuta consultas externas; el usuario inicia el análisis deliberadamente.
2. Cada afirmación se deriva del resultado tipado del backend; sin porcentajes calculados por un LLM ni duplicación de reglas en frontend.
3. Se conserva la elección de los últimos cinco antes de excluir resultados no utilizables: nada de ceros imputados o relleno con encuentros antiguos.
4. Se muestran período de eventos, fecha de observación, fuente y cantidad válida; los cambios de equipo invalidan respuestas anteriores.
5. El resumen se abstiene cuando faltan datos, conserva acceso al detalle y mantiene accesibilidad móvil.
6. No se altera ningún pronóstico publicado ni se retrofecha la disponibilidad de datos. Si se añade guardado de informes, se congela también el contexto completo, no solo las probabilidades.

## Implementado, verificado y pendiente

- **Implementado:** síntesis backend con cuatro bloques y referencias de evidencia, comparación visual de GF/GC en tres alcances, cuatro indicadores predefinidos con casos y contraejemplos, navegación interna, favoritos de parejas por modo y exportación del informe original en JSON/Markdown. Contrato descriptivo 1.1.0; sin dependencias, tablas ni migraciones nuevas.
- **Verificado en la investigación:** fuentes públicas, captura oficial, ficha pública en navegador y contraste con el componente. No acredita algoritmos, precisión, licencias de sus datos ni funciones privadas.
- **Verificación de la implementación:** resultados exactos de pytest, Ruff, Vitest, TypeScript, ESLint, build, navegador y conservación en `VERIFICATION.md`. No se atribuyen pruebas anteriores a esta ejecución.
- **Pendiente de producto:** revisión prospectiva del informe original frente al resultado y métricas de calibración sobre observaciones reales anteriores al evento. Los favoritos de parejas no almacenan informes ni alertas; para conservar el informe se exporta el corte recibido.
- **Pendiente de datos/validación:** cobertura reciente, estadísticas detalladas y evaluación prospectiva. OpenFootball más reciente debe revisarse antes de importar; football-data.org es alternativa con adaptador y token opcionales aún pendientes. Ninguna de estas referencias da acceso a sus datos.
- **Sin cambios externos:** no compras, cuentas, suscripciones, scraping privado, despliegue ni push.
