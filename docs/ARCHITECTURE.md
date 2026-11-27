# Arquitectura y decisiones

Next.js App Router y FastAPI siguen siendo proyectos independientes dentro de un único repositorio. Se conserva organización por capas en backend y features en frontend. No se introducen microservicios, colas, factories ni infraestructura NBA. Las rutas REST dependen de servicios; estos usan repositorios y funciones estadísticas. Los proveedores solo son consumidos por jobs, nunca por lecturas públicas o herramientas IA.

## Decisión de esta evolución

Se mantiene `repositories/store.py`: sus operaciones SQL existentes no justifican clases por consulta. Se trasladan a SQL los filtros, límites y paginación de partidos, y la selección de última publicación por partido; el orden usa fecha e ID. La búsqueda es literal, escapando comodines. La ventana diaria se calcula en America/Guayaquil y consulta límites UTC. La actualización mostrada procede del snapshot del proveedor, no del instante de reimportación.

El dominio nuevo tiene responsabilidad propia: `services/risk.py` explica publicaciones; `services/odds.py` es la única fórmula de cuota justa; `schemas/risk.py` fija contratos; `repositories/risk.py` guarda/lee informes append-only. GET y herramientas IA no escriben; POST `/risk/analyze` guarda la comparación solicitada en una transacción. No modifica ni recalcula publicaciones. Los informes incluyen versión del método, fecha, fuentes y FK al snapshot utilizado; un informe sin publicación conserva referencia nula y motivo de abstención.

`services/accumulators.py` reutiliza el análisis de riesgo para validar selecciones, cuota justa e incompatibilidades. No obtiene probabilidad conjunta por multiplicación. `ai/tools.py` expone el mismo resultado en lectura, y el prompt separa hechos, inferencias e incertidumbre. El control de cuota y SDK Responses existente se conserva.

Frontend: `/analisis` ofrece selección/comparación, paginación de encuentros, errores y estados vacíos. `/pronosticos` redirige para mantener enlaces anteriores. `features/risk/RiskCard` se comparte con `game-detail`; presenta resultados del backend sin otra fórmula de cuotas. Se elimina la pantalla antigua que solo enumeraba porcentajes y el módulo `chat-types.ts` que únicamente reexportaba símbolos. Los tipos se infieren de Zod; Pydantic, Zod y restricciones ORM siguen protegiendo fronteras distintas. Se descartan respuestas tardías tras editar selecciones o filtros.

## Datos y compatibilidad

`services/analysis.py` calcula rendimiento descriptivo desde resultados almacenados, sin depender de publicaciones ni del proveedor de red. `schemas/analysis.py` fija su contrato. Las consultas por competición/temporada y el calendario filtrado residen en Store; búsqueda y paginación del catálogo se ejecutan en SQL. Se conserva Store porque estas consultas comparten el mismo núcleo de persistencia; no se crean repositorios vacíos.

`features/analysis/` contiene la vista de competición y una comparación reutilizada en la ficha del encuentro. El backend calcula las estadísticas; el frontend selecciona localía y presenta resultados. Se elimina la forma duplicada de la ficha, dando prioridad al contexto deportivo, resultados y datos observados; riesgo y probabilidades permanecen como módulos secundarios.

El importador offline `jobs/import_openfootball.py` valida una fuente CC0 fijada y sus correspondencias explícitas. El dataset, manifiesto y licencia se conservan en `backend/data/openfootball/` y se incluyen en el paquete. No es un proveedor de respaldo automático ni se fusiona con API-Football por nombres. La migración incremental 004 registra su procedencia. Las lecturas reales abarcan proveedores distintos de demo; los detalles externos solo se solicitan para IDs API-Football.

`Game.time_precision` es aditivo y vale `exact` por defecto para snapshots anteriores. El historial nuevo usa `date`: el ancla UTC de almacenamiento no representa un kickoff verificado. Interfaz y forma respetan esa precisión; modelo y riesgo se abstienen para objetivos sin hora exacta. No se reescriben snapshots previos.

`catalog_entities` es el registro canónico de identidad y atributos de catálogo; `external_ids` relaciona proveedores sin fusiones por nombre. `games.payload` contiene el snapshot operativo. Las tablas tipadas PostgreSQL de catálogo/detalles/mercados son proyecciones por triggers: no son otro origen independiente. Se conserva este diseño porque simplificarlo ahora exigiría migrar referencias y lectores sin un beneficio probado para una sola liga. SQLite conserva el núcleo ORM y JSON; no simula RLS ni las proyecciones PostgreSQL.

La migración 003 añade `risk_assessments`, FK, índice, RLS y trigger de inmutabilidad. No se editan migraciones previas. SQLite añade esa tabla al abrir una base antigua y protege UPDATE/DELETE mediante triggers. Los snapshots históricos siguen con su modelo original; solo nuevas publicaciones usan Poisson 1.1.0. La inicialización demo no toca datos reales y live jamás inicializa demo por falta de clave.

La ingesta se limita a liga/temporada configuradas. El job `league` verifica plan/cobertura y consume equipos y fixtures de esa fuente; los jobs diarios usan la misma configuración. Las escrituras de identidad, catálogo, partidos y detalles mantienen upserts atómicos y restricciones únicas. Las ejecuciones completas no tienen exclusión distribuida: programarlas sin solapamiento.

## Seguridad y extensión

Se conserva loopback, TrustedHost, un origen CORS, guardia Origin para POST, token administrativo, errores saneados, presupuestos SQL y bloqueo de producción. El propietario HTTP del chat sigue siendo `local`: es un espacio compartido local, no autenticación multiusuario. Ninguna credencial llega al navegador. Las declaraciones `latest` del frontend se fijan a las versiones ya presentes en el lockfile, sin actualizar transitivas.

Para una feature nueva, añade esquema en su frontera, lógica en services y SQL en repositories únicamente si persiste o consulta datos; añade una ruta pequeña y una feature frontend cohesionada. Los cálculos estadísticos pertenecen a predictions y adaptadores a providers. Reutiliza componentes cuando tengan responsabilidad propia, no para dividir JSX arbitrariamente. NBA/rosters siguen reservados.

Pendiente de escala: el historial/evaluación y la selección del dataset de entrenamiento siguen leyendo colecciones completas; la búsqueda SQL SQLite usa `lower` y no ofrece todo el case folding Unicode de PostgreSQL. No se atribuye rendimiento de gran catálogo a esta implementación de una liga.

## Explorador y perfil local gratuito (2026-10-28)

`services/explorer.py` ofrece una consulta descriptiva independiente de proveedor/LLM y de los informes de riesgo. Reutiliza `eligible_results` y `summarize_performance` de analysis para mantener reglas de elegibilidad y resultados. Su contrato separado `schemas/explorer.py` representa filtros, puntos, exclusiones, muestra y temporada; no cambia el significado de window en el contrato anterior. Las consultas leen la temporada almacenada, tamaño aceptable para una liga; no se atribuye escalabilidad mundial.

`schemas/chat.py` ahora contiene el contrato de conversación y la consulta local tipada. Se extrajo de domain porque depende de los filtros del explorador, sin ciclos ni módulos de mera reexportación. `ai/local.py` utiliza servicios de dominio y plantillas deterministas; `ai/chat.py` selecciona local/openai/disabled antes de cualquier SDK. Ambos conservan aislamiento de conversaciones; el modo local usa las tablas existentes y una cuota propia. Las 14 herramientas cloud permanecen disponibles en su adaptador desactivado por defecto.

`external_services_enabled=false` bloquea API-Football antes de caché/presupuesto/red y OpenAI antes de reservar tokens. Tener claves no habilita servicios. Las lecturas públicas y el asistente local no obtienen datos de red. El lanzador stdlib en ops fuerza este perfil, SQLite y loopback, sin dependencias adicionales ni cambios a la configuración privada.

`features/explorer/` agrupa controles, gráfico SVG, informe y exportación. Los hooks de URL y capturas gestionan estado del navegador; la presentación consume indicadores backend, sin duplicar fórmulas. Las capturas completas, versionadas y validadas por Zod, se guardan en localStorage: ver una captura no la recalcula; reabrir filtros inicia una consulta nueva. Páginas con searchParams se envuelven en Suspense. No se añaden tablas, migraciones ni dependencias para este bloque.

## Entrada por equipos (2026-10-28)

`schemas/matchup.py` y `services/matchup.py` definen un informe descriptivo de dos identidades elegidas por el usuario. No construyen un Game hipotético ni invocan el modelo. Reutilizan elegibilidad y resumen de rendimiento; separan cinco encuentros seleccionados, resultados válidos, historial completo, localía y duelos directos. El corte es el instante de consulta, no una fecha pasada reconstruida. El catálogo y la comparación respetan modo/fútbol/observaciones; el informe abarca todas las temporadas/competiciones almacenadas, identificadas explícitamente.

Store incorpora team_games (filtro de equipos en SQL) y details_for_games (consulta conjunta de cobertura). No añade repositorios vacíos, persistencia ni migraciones. El catálogo materializa el historial de fútbol del modo activo para resolver los últimos nombres observados; es adecuado para la liga local actual, sin afirmar escalabilidad mundial. Los proveedores conservan sus identidades, sin fusiones por nombre.

`features/matchups/` agrupa formulario e informe en `/enfrentamientos`, accesible antes de Competiciones en el menú y desde la entrada principal del Dashboard. La consulta POST es de solo lectura y se ejecuta solo al pulsar el botón. Cambiar o intercambiar equipos invalida respuestas pendientes y retira el informe anterior; la URL conserva la selección iniciada y recargar no dispara otro análisis. Estadísticas proceden del backend, sin fórmulas duplicadas. No se cambian el explorador de competición, las publicaciones ni los adaptadores externos.

La versión descriptiva 1.1.0 calcula cuatro tendencias fijas y una síntesis con referencias de evidencia en el mismo servicio backend. `matchup-insights.tsx` presenta resumen, comparación y tendencias; `matchup-favorites.tsx` utiliza almacenamiento mínimo/versionado de dos IDs y modo mediante `use-saved-matchups.ts`, con validación y sincronización entre pestañas. `export-matchup.ts` serializa el resultado recibido; `lib/download.ts` comparte únicamente la descarga de texto con el explorador. No hay persistencia adicional en servidor, dependencia LLM ni copias de fórmulas estadísticas en cliente; el escalado de barras es presentación.

## Interfaz clara y navegación superior (2026-10-28)

El nuevo diseño utiliza tokens semánticos de color en globals.css y las features, controles compartidos en ui y surface-card en la capa components de Tailwind. Se retiran estructura/estilos de sidebar y decoración del campo anterior; Shell contiene cabecera y navegación superior adaptable, con estado activo, salto al contenido y manejo de Escape/foco. FocusGeometry es ornamentación SVG reutilizada y diferenciada de los gráficos de datos. Logo, favicon y textura se sirven desde public, sin recursos de red. Las series/gráficos usan variables de color; los cálculos y contratos no cambian. Convenciones, paleta y límites de revisión en DESIGN_SYSTEM.md.
