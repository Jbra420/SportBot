# Probabilidad, riesgo e incertidumbre

## Rendimiento descriptivo

La nueva vista deportiva calcula PJ, victorias/empates/derrotas, GF/GC, medias, porterías a cero, partidos con gol y forma reciente, desglosados por localía. Solo admite resultados de 90 minutos finalizados y observados antes del corte. No calcula puntos ni una clasificación oficial; no estima probabilidades a partir de la racha. Promedios sin resultados son null. En el contrato /analysis, la ventana limita la forma, no las medias de temporada. El contrato nuevo /explorer calcula indicadores sobre la muestra solicitada y muestra aparte el resumen de temporada.

El contexto de un encuentro excluye el objetivo y observaciones posteriores al mínimo entre ahora e inicio. Una importación retrospectiva permite describir la temporada hoy; no reconstruye evidencia previa a cada partido. OpenFootball 2024/25 aporta datos reales, pero su adquisición de 2026 no genera un backtest histórico válido. La hora no acreditada se marca `time_precision=date`; el modelo y el riesgo se abstienen para esos objetivos. No se modifican fórmulas ni ejecuciones publicadas.

## Modelo Poisson 1.1.0

Se conserva el cálculo de goles independientes de 90 minutos. Solo utiliza resultados reglamentarios finalizados de la misma liga, temporada y modo, excluyendo el objetivo. El cutoff es min(instante de cálculo, inicio). `finished_at` debe precederlo; en datos reales también debe precederlo `source.updated_at`, evitando incorporar revisiones observadas más tarde. La demo sintética conserva su convención de disponibilidad simulada, siempre identificada y sin evidencia real de rendimiento.

Las publicaciones 1.0.0 anteriores no cambian. Nuevas publicaciones 1.1.0 incluyen contexto del objetivo (equipos, liga, temporada, inicio, cobertura), además de las observaciones, parámetros y fuentes originales. Cambiar versión o entradas produce otra ejecución, nunca reescribe la anterior.

Mínimos de implementación: 40 partidos de liga, 8 del local en casa y 8 del visitante fuera. No son umbrales de calibración ni confianza estadísticamente validados. Cada tasa se suaviza con tres observaciones estadísticas de la media de liga, sin inventar partidos de dominio.

```text
LH, LA = medias de goles local y visitante en liga
suavizado = (suma_goles + 3*media_liga)/(n+3)
lambda_home = GF_local_en_casa_suavizado * GC_visitante_fuera_suavizado / LH
lambda_away = GF_visitante_fuera_suavizado * GC_local_en_casa_suavizado / LA
P(H=i,A=j) = Poisson(i; lambda_home) * Poisson(j; lambda_away)
```

Medias degeneradas o tasas fuera de (0,8] causan abstención. La cuadrícula usa cuantiles 1−1e−12 y se normaliza. Sus regiones dan 1X2 y dobles oportunidades; total de goles usa Poisson suma; ambos marcan usa el producto de probabilidades de marcar. Se conservan once mercados y cinco marcadores puntuales. Goles esperados del modelo no son xG observados.

## Método de riesgo 1.0.0

Explica una publicación existente con ID, versión y muestra original. No vuelve a entrenar en una consulta. Un informe solicitado se almacena append-only y apunta a ese snapshot. Previews GET y consultas IA no se guardan.

El riesgo del evento es la probabilidad de no cumplirse la selección bajo sus reglas. Para los once mercados actuales, cada selección es binaria sobre un resultado reglamentario completado: `fallo=1−p`. El hecho de que el mercado 1X2 tenga tres alternativas no impide definir el suceso binario «gana local» frente a «no gana local». Push y anulaciones no están modelados y condicionan el alcance; mercados desconocidos no reciben este complemento.

La incertidumbre de esa probabilidad **no se cuantifica**. Se muestra «experimental / validación insuficiente». No hay índices, estrellas, intervalos ni categorías menor/mayor riesgo. Una p alta no recibe etiqueta de confianza. Los mínimos de muestra solo permiten ejecutar el modelo.

Evidencia: número de partidos elegibles, localía pertinente, periodo, antigüedad del último evento y última observación. La cobertura procede del contexto original cuando existe; snapshots antiguos no se reconstruyen retroactivamente. Las observaciones a favor/en contra cuentan cumplimientos/incumplimientos del mismo mercado en la unión sin duplicados de partidos del local en casa y visitante fuera. Describen la muestra, no estiman causalidad ni son la fórmula Poisson.

No evaluable si falta publicación, muestra pertinente, reglas, probabilidad interior finita o versión compatible; también si empezó/no está programado, o cambió la identidad/fecha respecto al contexto original. Modelos soportados: football-poisson 1.0.0 y 1.1.0; el anterior informa que carece de contexto completo. Ninguna clasificación de seguridad se deriva de ellos.

Comparaciones conservan orden y explican muestras/reglas; solo alternativas del mismo snapshot y familia son comparables numéricamente. No se ordenan como mejores. Se advierten solapamiento, dependencia e incompatibilidades. Nunca se estima probabilidad ni cuota justa conjunta.

## Cuota justa

Única fórmula de negocio en `services/odds.py`: `1/p`. Admite solo 0<p<1 y valores finitos; cero, uno, NaN, infinitos y recíprocos no representables producen ausencia de cuota. Toda aritmética conserva precisión; solo la interfaz redondea. Es una cuota teórica individual y de margen cero, no ofrecida por operadores. Comparar el modelo con su propia cuota da EV cero por construcción y no aporta evidencia independiente.

Cuotas manuales opcionales se identifican con origen y momento de ingreso al análisis; no son precios externos verificados. El producto y retornos son aritmética condicional. No se calcula overround a partir de un subconjunto de resultados.

## Evaluación y límites

Se evalúan publicaciones anteriores al inicio y resultados reglamentarios. Última versión elegible por partido evita contar recálculos como observaciones independientes. Brier multiclase = media de suma de errores cuadrados de las tres clases (rango 0–2); log loss usa probabilidad de la clase observada con recorte numérico. Calibración descriptiva en intervalos 0.1 desde 30 encuentros y 5 valores por intervalo; no son intervalos de confianza ni demuestran validación.

En la ficha de riesgo, métricas filtradas por liga, temporada, modelo, versión y modo. Siempre experimentales; métricas 1X2 no validan automáticamente otros mercados. Se preserva backtest de ventana creciente; importación retrospectiva real observa hoy los resultados y no inventa disponibilidad histórica. Hacen falta publicaciones prospectivas o snapshots verificables para evaluar el pasado legítimamente.

Independencia de goles, sin Dixon-Coles, ponderación temporal, lesiones/alineaciones ni incertidumbre paramétrica. No hay modelo conjunto ni NBA. Pruebas demo o métricas puntuales no prueban precisión, seguridad ni rentabilidad reales.

## Explorador descriptivo 1.0.0

Admite GF, GC o GF+GC de 90 minutos. Últimos 5/10/20 seleccionan primero encuentros finalizados y observados de temporada/localía; se excluyen después marcadores ausentes o finalizaciones no verificadas, sin completar con otros encuentros. Temporada usa todos los elegibles. Orden estable por fecha e ID; las barras se presentan del más antiguo al más reciente. Media, mediana, mínimo/máximo, n y recuentos se calculan en backend; sin muestra los estadísticos y la tasa son null.

Umbrales de media unidad entre 0.5 y 9.5: arriba si valor > umbral, abajo si valor < umbral. Los valores son goles enteros y no hay igualdad; la frecuencia es arriba/n, sin estimación de probabilidad futura ni conversión a cuota. La comparación comparte métrica/periodo/umbral y permite localías distintas; rivales/fechas pueden diferir, sin ranking de ventaja. Las observaciones posteriores al corte y el demo quedan fuera del análisis real. El asistente determinista explica estos resultados sin añadir porcentajes, inferencias de rentabilidad ni confianza.

## Comparación por equipos 1.1.0

El usuario elige dos equipos y la posición local/visitante para comparar, sin aportar una fecha ni crear un objetivo probabilístico. Se analizan observaciones disponibles ahora, de todas las temporadas/competiciones almacenadas de esos IDs; se informa de su alcance. Recientes selecciona los últimos cinco finalizados observados, luego excluye marcadores reglamentarios ausentes o finalización no verificada; los demás no sustituyen huecos. El historial completo y la localía se calculan aparte. Duelos directos usa ambas localías y todas las temporadas almacenadas, con victorias/goles desde el primer equipo elegido. No son una frecuencia predictiva, no se asigna ventaja por ese recuento ni se generan cuotas. Datos adquiridos hoy no se retrofechan. Una comparación manual no acredita un partido programado.

La versión descriptiva 1.1.0 añade cuatro indicadores definidos de antemano: GF+GC > 1.5, GF+GC > 2.5, GF > 0 y GC > 0 (ambos marcan), GC = 0 (portería a cero). Se calcula `count/n` sobre los resultados válidos; sin muestra, frequency=null, y un 0:0 verificado sí cuenta como portería a cero. Las listas de partidos que cumplen y no cumplen son disjuntas y cubren toda la muestra válida; excluidos no participan en ningún denominador. No se estima varianza, intervalo, confianza, ventaja ni cuota a partir de esos recuentos. La síntesis backend resume resultados y límites con IDs de evidencia; su versión es independiente de football-poisson y del método de riesgo.
