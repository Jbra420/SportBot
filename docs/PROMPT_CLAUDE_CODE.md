# SportBot — auditoría, simplificación y evolución hacia análisis de riesgo

Actúa como ingeniero senior full-stack y revisor de arquitectura. Trabaja sobre el proyecto existente, verifica lo que hay e implementa mejoras concretas. No te limites a una revisión teórica ni reescribas el sistema desde cero.

## 1. Contexto del producto y cambio de objetivo

SportBot es una plataforma web de análisis deportivo. La primera versión se construyó alrededor de fútbol, datos de API-Football, modelos probabilísticos, comparación de mercados y un asistente con IA. NBA está reservado para otra fase.

**La prioridad actual es analizar pronósticos, selecciones y mercados para explicar su riesgo relativo, incertidumbre y fundamento estadístico.** El producto debe ayudar a entender qué escenarios tienen mayor probabilidad de fallar según la evidencia disponible, cuáles presentan mejores condiciones de análisis y cuándo no existe información suficiente para concluir.

No queremos centrar la experiencia en publicar picks, recomendar apuestas o presentar resultados como seguros. El motor probabilístico puede seguir estimando probabilidades como insumo del análisis; cambiar el enfoque comercial no elimina la necesidad de modelar, validar y reconocer incertidumbre.

Queremos trabajar con equipos, competiciones, encuentros e historiales reales. Los datos ficticios quedan, si aportan valor, exclusivamente como fixtures de pruebas y demostración explícita. No se permite hacer parecer real una simulación cambiando sus nombres.

Las cuotas pueden calcularse automáticamente a partir del modelo. No tienen que coincidir con las de ninguna casa de apuestas. Deben identificarse como **cuotas teóricas o justas del modelo**, sin presentarlas como precios ofrecidos por operadores.

Esta aclaración de objetivo prevalece sobre textos anteriores que describan SportBot principalmente como un generador de pronósticos. Conserva los requisitos técnicos, de integridad y seguridad que siguen siendo aplicables, y actualiza la documentación del producto.

## 2. Ubicación y límites del trabajo

Repositorio obligatorio: `/Users/djbra420/Desktop/sportbot`, equivalente a `$HOME/Desktop/sportbot` en esta Mac. Confirma la ruta antes de actuar. No modifiques otros proyectos.

- Conserva un solo repositorio Git en la raíz y la independencia de backend y frontend.
- Inspecciona instrucciones locales, estado Git, archivos no versionados y cambios existentes. En la entrega previa el proyecto estaba inicializado pero el código seguía sin commit: verifica el estado actual y no asumas que Git puede recuperar archivos que todavía no rastrea.
- Conserva el trabajo previo. No uses reset/clean, borrados masivos, sudo ni sustituciones destructivas.
- No hagas push, despliegues, compras, contrataciones ni ejecutes migraciones destructivas sobre servicios remotos.
- Puedes reorganizar carpetas y simplificar módulos cuando haya una razón comprobable. La estructura original es un punto de partida; se autoriza corregirla manteniendo responsabilidades claras.
- No es necesario pedir aprobación por cada refactor reversible, extracción de componente o decisión técnica razonable. Avanza con autonomía dentro de este alcance.
- Si una dependencia externa impide avanzar, termina las partes independientes y explica exactamente qué falta. No solicites secretos mediante el chat.

## 3. Estado de partida que debes verificar

No confíes ciegamente en este resumen ni declares vigentes pruebas de otra sesión. Lee el código y vuelve a ejecutar una línea base.

Stack existente:

- Backend: Python 3.12+, FastAPI, Pydantic v2, pydantic-settings, SQLAlchemy, psycopg, httpx, numpy, scipy, pandas, SDK oficial de OpenAI, pytest y Ruff.
- Frontend: Next.js App Router, React, TypeScript, Tailwind, componentes locales shadcn/ui, Radix Slot, Recharts, Lucide, Zod, Vitest y Playwright.
- Persistencia: SQLite local para desarrollo sin cuentas; PostgreSQL previsto para Supabase mediante `DATABASE_URL`.
- Proveedores: API-Football real programado; demo ficticio; API-NBA reservado.
- IA: Responses API con doce herramientas internas de lectura, modelo configurable, fuentes, límites y conversaciones persistidas.

Organización actual:

```text
backend/app/
  api/v1/ core/ db/ schemas/ repositories/ services/
  providers/ predictions/ ai/ jobs/ main.py
backend/tests/
frontend/src/
  app/ components/ features/ hooks/ lib/ services/ types/
frontend/tests/ frontend/e2e/
supabase/migrations/ supabase/seed.sql
docs/ ops/
```

Pantallas existentes: `/`, `/competiciones`, `/partidos/[id]`, `/pronosticos`, `/combinadas`, `/asistente`, `/historial`, `/configuracion`.

Documentos iniciales: README y `docs/ARCHITECTURE.md`, `API.md`, `DATABASE.md`, `DEVELOPMENT.md`, `MODEL.md`, `OPERATIONS.md`, `ROADMAP.md`, `VERIFICATION.md`, `SOURCES.md`.

La verificación anterior registró 47 pruebas backend —42 sin PostgreSQL y 5 con PostgreSQL local—, 9 frontend y 4 recorridos Playwright, además de typecheck, lint y build. Son antecedentes, no resultados de tu ejecución. El build usa Webpack; Turbopack encontró una restricción de puertos internos. Playwright usa Chromium completo porque el headless shell falló con archivos ICU en esta Mac.

Las cuentas reales de API-Football, OpenAI y Supabase remoto no se validaron en aquella sesión. Se probaron transportes externos simulados y PostgreSQL local. No hay autenticación integrada; la API es local y rechaza `APP_ENV=production`. Hay plantillas systemd, sin scheduler activado.

## 4. Auditoría inicial con evidencia

Antes de editar, identifica qué está completo, parcialmente implementado, reservado o descrito únicamente en documentación. Contrasta el alcance original conservado en el proyecto y los requisitos de este documento.

Revisa especialmente:

1. Dependencias reales y versiones fijadas en ambos lockfiles; evita actualizaciones masivas aprovechando el refactor.
2. Dirección de dependencias entre rutas, dominio, repositorios, modelos, proveedores, IA y jobs.
3. Duplicación entre entidades SQLAlchemy, esquemas Pydantic, tipos TypeScript y validadores Zod. No confundas validación en distintas fronteras con redundancia: mantén la que proteja contratos reales e infiere tipos cuando sea razonable.
4. El repositorio central `repositories/store.py` y su tamaño/responsabilidades. Decide si conviene dividirlo por dominios usados, sin crear una interfaz o clase por cada consulta.
5. El catálogo genérico `catalog_entities`, sus snapshots JSON y las proyecciones relacionales mediante triggers PostgreSQL. Examina doble fuente de verdad, coherencia, coste de mantenimiento y diferencias con SQLite. Justifica qué conservar y qué simplificar.
6. Componentes grandes, CSS repetido y estilos contradictorios; separación de consultas, estado, cálculos y presentación; módulos que solo reexportan símbolos sin aportar una frontera útil.
7. Filtros realizados en memoria, límites artificiales del catálogo, paginación, búsqueda, concurrencia e inicialización.
8. Estados de error y datos ausentes, contratos REST, formatos de fechas, UTC y jornadas en `America/Guayaquil`.
9. Seguridad, secretos, CORS, autorización administrativa, presupuestos, protección de conversaciones y límites reales del chat.
10. Coherencia matemática, separación temporal, trazabilidad y pruebas que verifican comportamiento en lugar de detalles de implementación.

Crea `docs/AUDIT.md` con hallazgos concretos: severidad, archivo o módulo, evidencia, impacto y acción. No inventes defectos para justificar cambios. Una mejora cosmética no debe desplazar un error de datos, seguridad o integridad.

## 5. Simplificación y estructura objetivo

Busca una base clara para continuar las siguientes fases, con el menor número de conceptos que explique el sistema actual.

- Conserva el stack y reutiliza lo que funciona. No migres a microservicios, otra base, otro framework, colas, event sourcing o un monorepo complejo sin una necesidad demostrada.
- No añadas capas vacías, wrappers triviales, factories genéricas, herencias especulativas ni infraestructura para deportes no implementados.
- Mantén los límites que sí son necesarios: API, dominio, acceso a datos, proveedor externo, cálculo estadístico y herramientas IA.
- En backend, considera agrupación por dominio si reduce navegación y acoplamiento; evita alternar arbitrariamente entre organización por capas y por features. Explica la convención elegida.
- En frontend, mantén páginas App Router pequeñas, features cohesionadas y componentes compartidos solo cuando exista reutilización o responsabilidad propia.
- Centraliza configuración, formatos, acceso HTTP, validación, cálculos y constantes de dominio cuando elimine duplicación efectiva.
- No extraigas como componente cada fragmento JSX por motivos de longitud. Tampoco mantengas una pantalla que mezcle ingesta, fórmulas y renderizado.
- Evalúa las tablas y adaptadores futuros con criterio: algunas reservas son requisitos legítimos para NBA/jugadores. No las elimines automáticamente por estar vacías, y no implementes NBA completo ahora.
- Si cambias persistencia, usa migraciones incrementales y una estrategia comprobada de compatibilidad. No edites migraciones que pudieran estar aplicadas para fingir un historial nuevo.

Escribe una decisión breve en `docs/ARCHITECTURE.md` y aplica el refactor en pasos verificables. La documentación debe describir la estructura final, no acumular alternativas abandonadas.

## 6. Sustituir la experiencia ficticia por datos reales

Esta parte exige una transición real de datos, no reemplazar nombres en el demo.

1. Revisa la configuración disponible localmente sin imprimir claves, cadenas con contraseñas o valores privados en herramientas, logs o documentación. Usa credenciales existentes solo para las integraciones autorizadas del proyecto, con consultas limitadas por el presupuesto configurado.
2. Consulta documentación oficial vigente antes de modificar endpoints, parámetros, SDK o añadir dependencias. No inventes cobertura ni disponibilidad de la cuenta.
3. Empieza con una liga real seleccionada y configurable, no con todo el calendario mundial. Verifica temporada, cobertura y restricciones del plan.
4. Sincroniza equipos, competición, historial y próximos encuentros de la misma fuente. Usa identificadores internos y correspondencias externas idempotentes.
5. Mantén la distinción entre marcador final y goles de 90 minutos; no entrenes con prórrogas o tandas de penaltis como si fueran goles reglamentarios.
6. Conserva origen, fecha de observación, fecha del evento, actualización y cobertura. No inventes una fecha histórica de disponibilidad para permitir un backtest.
7. Evita duplicados al reimportar, actualizar o ejecutar varios escritores. Conserva la corrección de upserts atómicos y la prueba de concurrencia, o sustitúyelos por una solución igual de comprobada.
8. El historial ficticio existente debe conservar su etiqueta y quedar excluido del análisis real. No cambies equipos o nombres dentro de ejecuciones publicadas, ni conviertas snapshots demo en registros reales.
9. El modo real sin acceso debe mostrar configuración pendiente/error/ausencia de datos de forma explícita. El demo puede conservarse como opción deliberada de desarrollo, separado de la experiencia real y de sus métricas.

Si no hay credenciales, no finjas una integración exitosa ni eludas restricciones del proveedor. Puedes incorporar un catálogo o dataset histórico de equipos reales únicamente si encuentras una fuente legítima, verificable y con uso permitido, documentando su alcance y fecha. Eso no equivale a tener partidos actualizados. Si no puedes obtener datos adecuados, deja completa la ingesta, configuración y estados vacíos, y documenta el bloqueo exacto sin inventar resultados.

## 7. Referencias de plataformas y casas de pronósticos

Investiga ejemplos actuales de plataformas reconocidas de análisis deportivo, presentación de mercados y casas de apuestas para entender patrones de producto. Selecciona al menos tres referencias de categorías pertinentes, usando páginas oficiales o documentación pública verificable.

La investigación debe servir para mejorar navegación, organización de mercados, comparación de escenarios, presentación de cuotas, disponibilidad de información y explicación de riesgo. No declares una plataforma «la mejor» ni una fuente rentable sin evidencia, ni conviertas esta investigación en recomendaciones de dónde apostar.

Entrega `docs/PRODUCT_REFERENCES.md` con enlaces, fecha de consulta, criterio de selección, patrones útiles, limitaciones y cambios concretos que sí aplicarás a SportBot. No copies marca, diseño completo, contenido propietario ni picks. No hagas scraping no autorizado, no accedas a cuentas de terceros y no conectes casas de apuestas para operar. Esta investigación no convierte sus cuotas o sus recomendaciones en verdad estadística.

No construyas integraciones nuevas si la referencia solo se necesita para decisiones de UX.

## 8. Análisis de riesgo: comportamiento requerido

Implementa un flujo en el que el usuario pueda elegir partido, mercado y selección —y comparar varias selecciones— para obtener un análisis explicable. Reutiliza el motor actual cuando sea válido.

La ficha de análisis debe distinguir:

- Evento y mercado analizados, con reglas y horizonte: por ejemplo, resultado en 90 minutos.
- Probabilidad estimada y modelo/versión que la produjo.
- Probabilidad estimada de que la selección no se cumpla, cuando el mercado tenga una definición binaria sin otros desenlaces. No uses automáticamente `1-p` para mercados con push, anulación o múltiples resultados de liquidación no modelados.
- Cuota justa teórica, cuando proceda.
- Cantidad y pertinencia del historial, localía, cobertura, antigüedad y fuentes.
- Factores observados a favor y en contra que estén realmente sustentados.
- Información ausente y limitaciones del método.
- Estado de validación y calibración del modelo.
- Explicación breve de qué significa el riesgo y por qué el sistema se abstiene cuando corresponda.

**Separa dos dimensiones:** riesgo del evento según el modelo e incertidumbre de esa estimación. Una probabilidad alta con datos pobres no debe mostrarse como alta confianza o apuesta segura.

No inventes índices de confianza, notas 1–10, intervalos estadísticos ni puntuaciones agregadas. Si introduces categorías como menor/mayor riesgo, documenta definición, ámbito de comparación y umbrales. Si son reglas de producto, identifícalas como tales, no como límites científicamente validados. Cuando no haya calibración real, muestra «experimental / validación insuficiente» y evita una clasificación contundente.

No ordenes selecciones como «mejores» considerando solo la probabilidad puntual. Muestra la calidad de la evidencia, permite comparar escenarios compatibles y devuelve «no evaluable» cuando falte base. No fuerces un ranking si las muestras o mercados no son comparables.

## 9. Cuotas automáticas y combinadas

Implementa en backend un cálculo único y probado de cuota decimal justa: `cuota_justa = 1 / probabilidad`, para `0 < p < 1`. El frontend debe consumir ese resultado, no mantener una segunda fórmula de negocio.

- Usa la precisión completa para cálculos y redondea únicamente al presentar.
- Valida probabilidades fuera de rango, cero, uno, NaN y valores infinitos. No serialices Infinity ni presentes una probabilidad 1 como garantía.
- Indica que la cuota es teórica, de margen cero y derivada del modelo. No inventes cuotas comerciales ni un margen de operador.
- No fuerces que coincida con ninguna casa ni calibres el modelo para imitar una cuota externa.
- Con cuotas externas o manuales opcionales, identifica su origen y fecha. Distingue probabilidad implícita de estimada; si se calcula margen, exige el conjunto completo de resultados excluyentes del mercado.
- No presentes comparar el modelo con su propia cuota justa como evidencia independiente de valor: por construcción `p*(1/p)-1` es cero. No fabriques oportunidades de EV de esa identidad.

En combinadas, explica dependencias, incompatibilidades, número de selecciones y limitaciones de información. No multipliques probabilidades como si fueran independientes sin justificar y validar esa hipótesis. Si no hay modelo conjunto, la probabilidad y cuota justa conjuntas deben permanecer sin estimación.

Puedes conservar el producto aritmético de cuotas y el simulador de retornos existente como herramienta secundaria, correctamente etiquetada. El producto de cuotas justas individuales no se convierte automáticamente en cuota justa de la combinada. No lo uses para atribuirle una probabilidad conjunta fiable.

## 10. Interfaz y asistente alineados con el objetivo

Mantén un dashboard de trabajo, oscuro, azul, responsive y accesible. Prioriza encuentros y análisis por encima de elementos publicitarios. Conserva filtros, navegación móvil, carga, vacíos y recuperación de errores.

Revisa nombres, textos, tablas, ordenación, gráficos y CTA. La navegación puede evolucionar de «Pronósticos» a «Análisis de riesgo», manteniendo compatibilidad o redirecciones documentadas para rutas previas. No basta con renombrar la pantalla: implementa los datos y la explicación correspondientes.

El asistente debe consultar herramientas del backend, diferenciar hechos e inferencias, citar fuentes y actualizaciones, explicar riesgo y reconocer ausencias. No puede inventar porcentajes ni emitir garantías. Si explica categorías de riesgo, debe recibir la definición y el resultado del backend, no inventar otra clasificación por su cuenta.

Amplía las herramientas solo si lo requiere el flujo nuevo. Mantén validación, límites, presupuestos, aislamiento de conversaciones, modelo configurable y deshabilitación honesta sin credenciales. No envíes secretos ni todo el repositorio al modelo. No elimines el bloqueo de producción para aparentar un despliegue terminado.

## 11. Datos históricos y seguridad que debes preservar

Las ejecuciones publicadas permanecen inmutables: entradas, modelo, parámetros, fuentes y probabilidades originales. Un refactor o nuevo enfoque de riesgo no autoriza sobrescribirlas. Versiona el método de riesgo y guarda su vínculo con el snapshot probabilístico usado cuando corresponda.

No retrofeches publicaciones ni reinterpretes un dataset importado hoy como si hubiera estado disponible en una fecha anterior. Mantén evaluación temporal, Brier Score, log loss y calibración condicionada a suficiente muestra. Las pruebas demo no demuestran rendimiento con equipos reales.

Conserva RLS, restricciones únicas, claves foráneas, autorización administrativa y secretos exclusivamente servidor. No amplíes exposición de red ni permisos públicos como parte del refactor. No actives servicios remotos de pago ni publicación automática.

## 12. Orden de ejecución y verificación

Trabaja por etapas concretas, sin detenerte solo para entregar un plan:

1. Inspección, contratos existentes y pruebas de referencia.
2. Auditoría priorizada y estructura objetivo breve.
3. Corrección de problemas graves y refactor mínimo que los resuelva.
4. Ingesta real de una liga o preparación verificable de la conexión si faltan credenciales.
5. Análisis de riesgo, cuotas automáticas y adaptación de frontend/asistente.
6. Pruebas, revisión visual, documentación y punto de continuación.

Ejecuta los comandos del proyecto, ajustados a la estructura final:

- pytest y Ruff.
- Pruebas PostgreSQL con una base local desechable, cuando el entorno lo permita.
- Vitest, TypeScript typecheck, ESLint y build de producción.
- Playwright contra backend real: filtros, navegación, partido real o fixture explícito, riesgo, cuotas, combinadas, errores y móvil.

Añade pruebas de comportamientos nuevos y regresiones: identidad real sin duplicados, demo excluido, datos faltantes, cuota justa y bordes numéricos, ausencia de clasificaciones de confianza fabricadas, correlaciones, inmutabilidad y compatibilidad tras mover módulos. No sustituyas pruebas de integración por mocks para ocultar fallos. Usa bases y configuración de pruebas separadas de los datos del usuario.

Si falla una prueba, identifica si es una regresión o un cambio de contrato autorizado. No la borres ni la relajes solo para conseguir verde. No declares ejecutada una integración que únicamente esté programada o simulada.

Si el alcance no cabe en una sesión, termina un bloque funcional, conserva lo probado y escribe el siguiente paso exacto. No dejes una reestructuración a medias que impida iniciar el sistema.

## 13. Entrega y criterios de aceptación

Al terminar, entrega:

1. Hallazgos de auditoría por severidad y evidencia.
2. Cambios implementados: qué se simplificó, eliminó, conservó o movió, y por qué.
3. Árbol final y convenciones para añadir nuevas features.
4. Estado de datos reales, liga y fuentes utilizadas; qué requiere configuración externa.
5. Funcionamiento del análisis de riesgo, definiciones y límites.
6. Cuotas automáticas y explicación de su diferencia respecto de cuotas comerciales.
7. Referencias de producto verificables y patrones aplicados.
8. Resultados exactos de pruebas, build y revisión visual.
9. Comandos actualizados para arrancar, sincronizar y verificar.
10. Pendientes reales, riesgos técnicos y la siguiente tarea recomendada.

Actualiza README, arquitectura, API, base de datos, modelo, desarrollo, verificación y roadmap para que otra persona pueda continuar sin conocer esta conversación. La auditoría y las referencias deben quedar en los documentos indicados; evita duplicar todas las instrucciones en múltiples archivos.

La aceptación exige que el proyecto siga arrancando, que cada abstracción tenga una función justificable, que el dominio calcule las cuotas de forma única, que no haya datos ficticios disfrazados de reales, que la interfaz distinga probabilidad e incertidumbre y que las versiones históricas permanezcan intactas. La integración real solo se declara validada si se ejecutó con datos reales verificables.

**Empieza inspeccionando el repositorio y sus documentos. Después ejecuta la línea base, identifica las mejoras prioritarias y continúa implementando.**
