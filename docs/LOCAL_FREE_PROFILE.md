# SportBot en esta computadora, sin API de pago

Estado: 28 de octubre de 2026. El perfil local utiliza SQLite, el historial real incluido y cálculos en Python. No requiere OpenAI, API-Football, Supabase, cuentas externas ni un modelo de lenguaje instalado. No se añadieron dependencias.

## Arranque habitual

Desde la raíz del proyecto, con las dependencias de README ya instaladas:

```bash
cd "$HOME/Desktop/Proyectos personales/sportbot"
python3 ops/run_local.py --check
python3 ops/run_local.py
```

Abre [SportBot](http://localhost:3000). Ctrl+C cierra los dos procesos iniciados por el lanzador. Para reutilizar un build existente: `python3 ops/run_local.py --skip-build`; vuelve a compilar después de cambiar código frontend.

El lanzador comprueba dependencias y puertos, requiere una conexión SQLite y fuerza `EXTERNAL_SERVICES_ENABLED=false`, `ASSISTANT_MODE=local`, `DATA_PROVIDER_MODE=live` y `APP_ENV=development`. Si no encuentra encuentros reales, importa explícitamente el dataset CC0 incluido; si ya hay historial, no lo reimporta. No instala paquetes, sustituye bases, modifica `.env` ni detiene procesos ajenos. Los errores de importación/build impiden continuar el arranque.

También puedes iniciar backend/frontend por separado, como explica README. Los nuevos valores predeterminados desactivan los servicios externos. `APP_ENV=production` sigue bloqueado: el frontend compilado se sirve localmente, mientras la API conserva sus controles para un único espacio en loopback. No hay autenticación multiusuario.

La instalación inicial de paquetes y Chromium de pruebas puede necesitar Internet; el funcionamiento cotidiano descrito utiliza archivos locales. Las guardias de proveedores bloquean sus peticiones aunque existan claves antiguas en `.env` mientras los servicios externos estén desactivados. No constituyen un cortafuegos del sistema operativo.

## Funciones implementadas

El flujo principal empieza por los equipos: **Dashboard → Seleccionar equipos** o **Analizar equipos**. Elige local/visitante y pulsa **Analizar enfrentamiento**. Reúne últimos cinco, duelos directos e historial sin tener que elegir una liga previamente. Las lecturas no actualizan proveedores, crean encuentros ni publican pronósticos. Detalles en [TEAM_MATCHUPS.md](TEAM_MATCHUPS.md).

El informe incluye resumen explicable, comparación visual, tendencias con evidencia y exportación Markdown/JSON. Las parejas favoritas se guardan únicamente en el navegador, separadas por modo; restaurarlas no ejecuta consultas. Todo funciona con SQLite y los resultados almacenados, sin servicios externos, modelos descargados ni API de pago. El dataset histórico no se vuelve actual al pulsar Analizar.

En **Competiciones → Premier League → Analizar competición**, el explorador permite:

- Elegir goles a favor, recibidos o totales, localía y últimos 5/10/20 encuentros o temporada.
- Consultar media, mediana, rango, resultados válidos y frecuencia por encima/debajo de un umbral de media unidad entre 0.5 y 9.5.
- Abrir el encuentro de cada barra y comparar otro equipo con la misma métrica, periodo y umbral, eligiendo su localía.
- Conservar filtros en la URL, incluida la comparación, tabla y calendario de la vista de competición.
- Guardar hasta 20 capturas de análisis en este navegador, ver el informe original sin recalcularlo, reabrir sus filtros para una consulta nueva y exportar JSON o Markdown con fuente, corte y versión.
- Pedir **Explicar esta muestra** al asistente local con filtros validados por el backend.

Primero se selecciona la ventana de encuentros finalizados y observados de la localía elegida; después se excluyen marcadores reglamentarios ausentes o no verificados. No se rellenan con cero ni se sustituyen por encuentros anteriores. La temporada se resume aparte. Los resultados sin muestra son nulos, y las ausencias y denominadores se muestran.

Una frecuencia histórica como 3/5 no estima una probabilidad futura. El explorador no transforma frecuencias en cuotas. El modelo probabilístico y la fórmula única de cuota justa del módulo de riesgo permanecen separados y experimentales.

## Qué sabe hacer el asistente gratuito

`ASSISTANT_MODE=local` utiliza consultas guiadas, cálculos y plantillas deterministas. Responde sobre competiciones disponibles, partidos almacenados para hoy, fuentes/cobertura, método y la muestra seleccionada en el explorador. Consulta los mismos servicios del backend y conserva conversaciones en las tablas existentes. Tiene un límite independiente de 120 solicitudes por hora UTC del espacio local.

No es un modelo generativo: una pregunta fuera de las consultas admitidas recibe ayuda honesta. No entiende cualquier instrucción, navega por Internet ni inventa datos. No necesita una clave ni consume tokens externos. La interfaz distingue este modo del adaptador OpenAI existente. No se activó este último ni se verificó una cuenta externa.

## Datos y habilidades sin pago

| Capacidad | Solución para esta etapa | Estado y límite |
|---|---|---|
| Historial y análisis de equipos | SQLite + [OpenFootball](https://github.com/openfootball/football.json/blob/master/README.md?plain=1), CC0 | Implementado: Premier League 2024/25, 380 encuentros/20 equipos fijados por revisión y hash. Sin hora acreditada, solo fecha. No es calendario vigente. |
| Gráficos, filtros, informes y comparaciones | Servicios Python y componentes propios | Implementado y probado; no hay licencia de un proveedor necesaria para calcular sobre el dataset incluido. |
| Conversación guiada | Plantillas + consultas tipadas al backend | Implementado; menor flexibilidad lingüística que un LLM, con resultados verificables y sin coste por petición. |
| Calendario más reciente sin suscripción | Evaluar nuevas temporadas de OpenFootball o [football-data.org](https://www.football-data.org/pricing) | Investigación, sin adaptador nuevo ni cuenta validada. OpenFootball publica archivos periódicos, sin garantía de actualidad. football-data.org anuncia plan gratuito con 12 competiciones, datos de marcadores/calendario con retraso y 10 peticiones/minuto; requiere registro/token. [Cobertura](https://www.football-data.org/coverage), [políticas](https://docs.football-data.org/general/v4/policies.html). Verificar condiciones antes de conectarlo. |
| Eventos, alineaciones y métricas más detalladas | Evaluar [StatsBomb Open Data](https://github.com/hudl/open-data) | Investigación únicamente: competiciones seleccionadas, no toda liga/temporada; revisar licencia, atribución y correspondencias. No se importó, no equivale a cobertura actual ni se presume CC0. |
| Lenguaje natural flexible sin API de pago | Ollama local, después de medir esta Mac y elegir un modelo/licencia | Opcional futuro; runtime/modelo no instalados ni evaluados. Su [API local](https://github.com/ollama/ollama/blob/main/docs/api/introduction.mdx) puede ejecutarse en localhost; [FAQ](https://docs.ollama.com/faq) documenta `OLLAMA_NO_CLOUD=1`. Requiere descarga inicial, RAM/disco/cómputo y evaluación. No se conectó automáticamente. |

La mejor siguiente inversión es **actualizar una sola liga y acreditar sus fechas/observaciones**, antes de ampliar mercados o instalar un LLM. El modelo de lenguaje puede explicar datos; no aporta estadísticas deportivas que no tengamos. Para añadir una temporada gratuita hay que fijar origen/licencia/hash, revisar identidades y zona horaria, validar resultados y comprobar idempotencia sin tocar publicaciones anteriores. Los snapshots adquiridos hoy no acreditan disponibilidad antes de partidos pasados.

Tiros, córners, lesiones, minutos, jugadores y NBA siguen pendientes de cobertura y contratos propios. No hay estimación conjunta validada de combinadas, calibración real ni garantía predictiva. El historial de 2024/25 permite investigación descriptiva, no evaluar retrospectivamente pronósticos nunca publicados.

## Conservación y respaldo

Los favoritos se guardan en `localStorage`, clave `sportbot.saved-explorations.v1`, máximo 20 capturas y 2 millones de caracteres serializados. Son específicos del navegador/origen; borrar sus datos los elimina. El código conserva contenido incompatible y muestra el error en vez de sobrescribirlo. Exporta los informes para respaldarlos. No hay sincronización entre dispositivos ni importación de favoritos implementada.

La SQLite y las publicaciones históricas permanecen en sus ubicaciones. Respaldo previo de esta fase: `.backups/before-local-explorer-20261027/`, ignorado por Git, con fuentes y tres copias SQLite consistentes. La comparación de filas se registra en `local-data-preservation.json`. Los respaldos del mismo disco no protegen de un fallo físico; una copia externa queda a cargo del usuario.

Resultados ejecutados y límites exactos en [VERIFICATION.md](VERIFICATION.md). Capturas de revisión: [escritorio](local-explorer-desktop.png), [móvil](local-explorer-mobile.png) y [asistente](local-assistant-desktop.png).
