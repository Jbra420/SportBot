# Verificación ejecutada — referencias aplicadas al enfrentamiento

Fecha: **28 de octubre de 2026**, America/Guayaquil. Base funcional: `05a53dd`; al comenzar solo estaban pendientes los documentos de investigación Scouter/Pronostic.io de la conversación anterior, que se conservan y actualizan. No hay instrucciones AGENTS.md adicionales aplicables.

## Línea base y resultados

Antes de modificar código se ejecutaron pytest (**104 passed, 7 skipped**) y Vitest (**25 passed**, 9 archivos). Esta ampliación no utiliza servicios externos ni modifica el esquema SQL.

| Comprobación | Resultado ejecutado |
|---|---|
| pytest completo, SQLite temporal | **107 passed, 7 skipped**, 36.46s; aviso previo Starlette/httpx |
| Backend por equipos después de ajustar textos | **12 passed**, 4.43s |
| PostgreSQL | 7 pruebas omitidas al no configurar su URL en esta ejecución; no se presenta la validación de otra fase como nueva |
| Ruff | Check correcto y format --check: **51 archivos** ya formateados |
| Vitest final | **30 passed**, 9 archivos, 3.93s |
| TypeScript / ESLint | Salida 0 |
| Build final | Next.js 16.4.3, Webpack, todas las rutas previas; TypeScript incluido |
| Chromium, historial real | **11 passed**, 30.9s: los 10 recorridos anteriores y uno nuevo de síntesis/comparación/evidencia/favoritos/exportación |
| Chromium, equipos sobre build final | **4 passed**, 12.8s; repetidos tras ajustar plurales y regenerar capturas |
| Chromium, demo | **6 passed**, 18.6s; incluye riesgo/cuotas, combinadas, historial y preferencias |
| Chromium, real vacío | **1 passed**, 11.5s; sin sustitución por demo |
| Conservación | Hash de archivo y todas las filas/tablas de tres SQLite idénticos; **112 publicaciones** originales intactas |
| Compatibilidad | Dependencias, ambos lockfiles y migraciones sin cambios; git diff --check correcto |

Los recorridos de historial/demo/vacío suman **18 casos distintos**. Los cuatro por equipos se repitieron después sobre el build final; no se suman como casos nuevos. No se ejecutaron integraciones remotas reales.

## Flujo y evidencia

Historia comprobada: **selección de dos equipos → clic explícito → POST /matchups/analyze → SQLite temporal con los 380 partidos CC0 → contrato descriptivo 1.1.0 → resumen, comparación y tendencias → evidencia/exportación/favoritos**.

| Frontera | Evidencia |
|---|---|
| Interfaz → API | UUID de ambos equipos y POST explícito; cambiar/restaurar/recargar no analiza automáticamente |
| API → datos | Pruebas con importación CC0 y fixtures identificados; HTTP externo bloqueado en pruebas del servicio |
| Datos → contrato | Exclusión posterior a seleccionar los cinco, goles reglamentarios, nulos sin muestra, cero real, localías invertidas y referencias de evidencia |
| Contrato → interfaz | Síntesis del backend, tres alcances de comparación, cuatro indicadores fijos y enlaces a partidos; se mantienen errores/reintento y protección contra respuesta tardía |
| Exportación | JSON descargado idéntico al cuerpo original del POST; Markdown conserva corte, identidad, fuentes y evidencia |
| Favoritos | Persistencia al recargar, conservación de localías y modo, límite de 20 sin descartar entradas, datos incompatibles conservados |
| Red | Recorrido nuevo bloquea peticiones HTTP no loopback y comprueba cero solicitudes externas y cero errores de página |

Se revisaron visualmente `reference-summary-desktop.png`, `reference-comparison-desktop.png` y `reference-trends-mobile.png`. Tema claro consistente, valores y tamaños de muestra legibles, evidencia desplegable y ancho móvil de 390px sin desbordamiento. El recorrido de diseño previo comprueba también los anchos 320/390/768/1024/1440px. Las capturas de componentes ocultan la cabecera únicamente durante la captura; no se altera su comportamiento habitual. Se corrigieron plurales de los textos nuevos y se repitieron sus recorridos. No se declara una auditoría WCAG completa.

Revisión React aplicada: componentes por responsabilidad, hooks superiores y suscripciones con limpieza, almacenamiento mínimo/versionado y validado, botones con estados accesibles, gráficas decorativas con valores textuales y ausencia de nuevas consultas o dependencias de gráficos. Las reglas estadísticas se mantienen en backend; el cliente solo escala barras y formatea valores.

## Entorno, conservación y límites

El primer intento de navegador no pudo abrir el puerto 8000 dentro del sandbox. Tras autorizar servidores locales, se detectó un servidor ajeno a las pruebas en 3000 y se conservó. Se añadió `SPORTBOT_E2E_WEB_PORT`: las verificaciones usaron **3001** y un backend temporal en **8000**, con CORS limitado al origen de prueba, SQLite separados, claves vacías y servicios externos desactivados. No se reutilizó el servidor del usuario ni se modificó su `.env`. Los servidores de pruebas se cerraron al finalizar. Los avisos previos Starlette/httpx y NO_COLOR no se ocultaron.

`reference-data-preservation.json` conserva hashes antes/después y recuentos por tabla. Partidos: **1084/704/704**; publicaciones: **56/28/28**. La base principal sigue con 380 resultados reales de Premier League 2024/25 y 704 demo etiquetados. Los respaldos anteriores permanecen. No hubo descarga de datos nuevos, cuentas, compras, push, despliegue, dependencias ni migraciones. Los favoritos de prueba residen en contextos temporales del navegador.

Implementado: lectura explicable, comparación visual, cuatro tendencias con denominador y contraejemplos, navegación interna, favoritos de parejas y exportación trazable. Pendiente de ingesta/validación: temporada reciente, jugadores/xG/córners/bajas actuales, evaluación prospectiva y revisión del informe frente al resultado. API-Football/OpenAI reales, adaptador football-data.org y Ollama no se activan por este cambio. APP_ENV=production sigue bloqueado.

Uso en TEAM_MATCHUPS.md, contrato en API.md y decisiones de referencia en SCOUTER_PRONOSTIC_REVIEW.md.

---

# Fase anterior — rediseño claro

Fecha: **28 de octubre de 2026**, America/Guayaquil. Base inicial limpia: `097bbe1`. La modificación de esta fase se limita a presentación/navegación frontend, recursos SVG y documentación; backend, contratos, migraciones, dependencias, configuración privada y datos no cambian.

## Línea base y resultado de esta fase

Antes de editar se repitió Vitest: **25 passed**, 9 archivos. Respaldo consistente previo: `.backups/before-light-design-20261028-100744/`, 185 fuentes rastreadas y tres SQLite. Se preservan los respaldos anteriores.

| Comprobación | Resultado ejecutado |
|---|---|
| Vitest final | **25 passed**, 9 archivos |
| TypeScript / ESLint | Salida 0, sin avisos nuevos |
| Build | Next.js 16.4.3, Webpack, todas las rutas anteriores |
| Chromium con historial real | **10 passed**, 28.7s; los 9 recorridos previos y uno nuevo de diseño/navegación |
| Chromium demo | **6 passed**, 17.0s; filtros, riesgo/cuotas, combinadas, historial, preferencias y NBA reservado |
| Chromium live vacío | **1 passed**; disponibilidad pendiente sin sustitución demo |
| Contraste de la paleta | Texto principal/blanco 11.43:1, secundario/blanco 5.20:1, secundario/superficie 4.71:1, blanco/azul 6.74:1 |
| Datos del usuario | Todas las tablas/filas de tres SQLite idénticas al respaldo; **112 publicaciones originales** conservadas |
| Compatibilidad | Backend, supabase, package.json y ambos lockfiles idénticos a 097bbe1; diff --check correcto |

No se volvió a ejecutar pytest/PostgreSQL en esta fase exclusivamente visual. El último resultado backend, **111 passed**, corresponde a la fase anterior, reproducida abajo; no se presenta como una ejecución nueva. Los recorridos de navegador de esta fase sí arrancan FastAPI real con SQLite temporales y ejercitan el backend sin tocar las bases del usuario.

## Revisión funcional y visual

El recorrido nuevo comprueba tema light y fondo calculado, carga del símbolo SVG local, ruta activa aria-current, salto por teclado al contenido, todas las páginas principales, menú móvil abierto/cerrado, Escape con foco devuelto y cierre al navegar. Verifica movimiento reducido y ausencia de desbordamiento en 320/390/768/1024/1440 px, sin errores de página. Las pruebas anteriores conservan sus aserciones de datos, filtros, ausencia de cuotas conjuntas, snapshots guardados, fuentes, errores y permisos locales.

Se inspeccionaron las capturas finales de Dashboard, menú móvil, selector móvil, informe de enfrentamiento y explorador. La revisión inicial encontró el botón de intercambio ovalado y la superposición de la cabecera fija en capturas tomadas con scroll. Se corrigieron la forma/tamaño del botón, el ocultamiento y foco del enlace de salto, el margen de desplazamiento y el procedimiento de captura. Se repitieron los 17 recorridos sobre el build final. Los componentes capturados ocultan la cabecera solo durante la captura; la interfaz conserva su navegación fija.

Los textos/controles/gráficos usan colores semánticos claros; no se cambian métricas, probabilidades ni datos fuente. El tema conserva aviso demo, fecha histórica de 2025, limitaciones, estados vacíos y error/reintento. El logo, ilustración y textura son SVG originales locales; no hay peticiones para fuentes o imágenes externas. Movimiento reducido desactiva la decoración animada. La medición de colores no equivale a una auditoría WCAG completa.

`light-design-data-preservation.json` acredita igualdad de recuentos y hashes de todas las filas originales. Partidos **1084/704/704** y publicaciones **56/28/28** sin cambios. .env, SQLite y respaldos siguen ignorados; no se cambian favoritos del navegador. No se añadieron dependencias, compras, cuentas, modelos ni APIs. Los servidores temporales se cierran al finalizar. No hubo push ni despliegue.

Capturas: `light-dashboard-desktop.png`, `light-navigation-mobile.png`, `light-matchup-form-mobile.png`, y las capturas anteriores regeneradas con tema claro. Datos reales históricos y demo permanecen etiquetados. Sistema visual y convenciones en DESIGN_SYSTEM.md. El calendario actual y las integraciones externas siguen fuera de esta fase.

---

# Fase anterior — análisis por equipos (commit 097bbe1)

Cierre: **28 de octubre de 2026**, America/Guayaquil. Repositorio `/Users/djbra420/Desktop/sportbot`. Base previa limpia: commit `e244efa`, con explorador y asistente local. Su verificación anterior queda conservada en ese commit. Se inspeccionaron código, contratos e instrucciones; no hay AGENTS.md aplicable. No se añadió una integración externa.

## Línea base repetida antes de editar

- Backend: **95 passed, 7 skipped**, aviso existente Starlette/httpx.
- Frontend: **21 passed**.
- Respaldo consistente previo: `.backups/before-matchups-20261028-095007/`, 171 fuentes rastreadas y tres SQLite, ignorado por Git.

## Resultado actual

| Comprobación | Resultado ejecutado |
|---|---|
| pytest sin PostgreSQL | **104 passed, 7 skipped** |
| pytest con PostgreSQL local | **111 passed**, mismo aviso existente Starlette/httpx |
| PostgreSQL | 7 integraciones incluidas, con selección de equipos/duelos sobre el dataset real y rollback; 0 partidos OpenFootball después de revertir |
| Ruff | Check correcto; format --check **51 archivos**, incluidos app/tests y lanzador |
| Vitest | **25 passed**, 9 archivos |
| TypeScript / ESLint | Salida 0, sin avisos nuevos en la comprobación final |
| Build | Next.js 16.4.3, Webpack; incluye `/enfrentamientos` y todas las rutas previas |
| Playwright historial real | **9 passed**, 22.2s: 6 recorridos previos y 3 nuevos por equipos |
| Playwright demo | **6 passed**, 16.4s, con los mismos recuentos/validaciones de partidos anteriores |
| Playwright live vacío | **1 passed**, 9.2s: catálogo pendiente y nuevo flujo sin equipos, sin demo de sustitución |
| Conservación | Todas las tablas/filas de las tres SQLite idénticas al respaldo; **112 publicaciones originales** intactas |
| Compatibilidad | Migraciones 001–004 y ambos lockfiles idénticos a e244efa; diff --check correcto |

Entorno: Python 3.12.13, Node 25.1.0, npm 11.6.4, PostgreSQL 14.19. Sin nuevas dependencias, cuentas, claves, modelos descargados ni migraciones. Los avisos anteriores Starlette/httpx y NO_COLOR de Node no se ocultaron.

## Comportamiento nuevo comprobado

El usuario elige dos identidades de fútbol sin seleccionar una competición ni crear un fixture. El catálogo respeta modo y observaciones disponibles. POST /matchups/analyze es de solo lectura y no se ejecuta al cambiar selectores ni al recargar la página: requiere el botón. Validación de UUIDs, equipos distintos, ausencia y modo mediante 404/422.

Las nueve pruebas backend nuevas cubren muestra de cinco antes de excluir ausencias, temporadas múltiples, goles reglamentarios distintos del marcador final, nulos sin resultados verificados, localías invertidas, duelos directos de ambas localías, próximos separados, cobertura con items/observación válidos, otros deportes, futuras observaciones y separación demo. Una prueba HTTP compara todas las filas SQL antes/después: no escribe ni publica. Los transportes HTTP externos están bloqueados en esas pruebas.

La integración real verifica el dataset CC0: 20 equipos, 38 resultados por equipo, cinco recientes cada uno y dos duelos Liverpool/Arsenal, ambos empates. Los eventos conservan precisión date y fuente; no hay próximos confirmados ni se generan publicaciones reales retrospectivas. La prueba PostgreSQL reutiliza transacción exterior con savepoints y revierte la importación; consulta filtrada por equipos y cobertura compatibles con ambos dialectos.

Las cuatro pruebas nuevas de frontend comprueban el clic explícito, payload con los dos UUID, ceros observados, muestras insuficientes, ausencia de H2H, base vacía, validación, error/reintento y retirada del informe al cambiar equipo. La prueba de respuesta tardía resuelve la petición anterior dentro de act después de cambiar la selección y verifica que no aparece el informe obsoleto.

Los tres nuevos recorridos Chromium usan FastAPI real con los 380 encuentros importados en SQLite temporal. Comprueban entrada desde Dashboard, cinco enlaces por equipo, dos duelos directos, fechas de 2025 visibles, ausencia de un próximo partido confirmado, intercambio de equipos, URL/recarga sin consulta automática, error/reintento, navegación a ficha y ancho móvil 390px. El recorrido principal bloquea y registra solicitudes HTTP no loopback: ninguna petición externa ni error de página.

Los siete recorridos demo/vacío y los seis históricos anteriores siguen pasando. Los selectores de partidos se precisaron a “Analizar … contra …” para distinguirlos del nuevo enlace de navegación “Analizar equipos”; se conservan los recuentos y el comportamiento exigido.

## Revisión visual y correcciones

Se inspeccionaron `matchup-desktop.png` y `matchup-mobile.png`. El formulario es la entrada principal de la vista; los recientes de ambos equipos preceden a los duelos, calendario/cobertura y fuentes. Cada fila conserva fecha, competición, marcador de 90 minutos, resultado desde el equipo y momento observado. Último resultado utilizable de 2025 claramente separado del corte actual. Móvil sin desbordamiento del documento y tablas con desplazamiento propio; no se declara conformidad WCAG completa.

El primer recorrido Chromium no localizaba el select por etiqueta exacta aunque el catálogo cargaba; se añadió aria-label explícito y se repitieron los 16 recorridos sobre el build corregido. Un test inicial había contado tres localías para el fixture B, que solo recibe a A y C dos veces; se corrigió la expectativa con esos eventos explícitos, sin alterar la lógica ni relajar los recuentos. La comprobación final no tiene fallos.

## Datos preservados y límites

`matchup-data-preservation.json` compara recuentos y SHA-256 de todas las filas por tabla con el respaldo previo: **todo idéntico**, sin nuevas filas en bases del usuario. Partidos: **1084/704/704**; la principal conserva 380 reales y 704 demo. Publicaciones: **56/28/28**, con entradas, versión, fecha y probabilidades originales. Los respaldos anteriores también se conservan. `.env`, SQLite y copias privadas siguen ignorados por Git.

Implementado y probado: comparación de equipos con datos almacenados, historial completo/localía, últimos cinco, H2H, próximos/cobertura observados, fuentes, vacíos y corte. No se modifican el motor, cuotas, informes de riesgo, explorador ni asistente.

Sin implementar o validar externamente: calendario vigente, detalles de jugadores actuales, adaptador gratuito nuevo, Ollama, API-Football/OpenAI reales y Supabase/Auth remoto. No son requisitos de esta función local. El dataset termina en 2025; pulsar Analizar no lo actualiza. No hay probabilidades nuevas, calibración real ni modelo conjunto. APP_ENV=production sigue bloqueado.

Los servidores de pruebas se cierran; PostgreSQL temporal se detuvo conservando sus archivos. No hubo push, despliegue, compra ni activación remota. Uso y contrato en TEAM_MATCHUPS.md, arranque en LOCAL_FREE_PROFILE.md y siguiente mejora de datos en ROADMAP.md.
