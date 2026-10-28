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
