# Documentación oficial consultada

Consultada el 27 de octubre de 2026 antes de instalar dependencias y construir los adaptadores:

- [Next.js: instalación y scripts App Router](https://nextjs.org/docs/app/getting-started/installation). Instalación manual, requisito Node, scripts separados y alternativa Webpack.
- [Tailwind CSS: integración Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs). Plugin PostCSS y CSS global.
- [shadcn/ui: instalación manual](https://ui.shadcn.com/docs/installation/manual). Componentes locales, utilidades cn, variantes y configuración components.json. Los componentes básicos se adaptaron a esta interfaz.
- [FastAPI: settings y variables](https://fastapi.tiangolo.com/advanced/settings/). Pydantic Settings y separación del entorno backend.
- [SQLAlchemy 2.0: documentación oficial](https://docs.sqlalchemy.org/en/20/intro.html). ORM, transacciones y dialectos.
- [SciPy: distribución Poisson](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.poisson.html). pmf, sf y ppf usados por el motor.
- [API-Football v3](https://www.api-football.com/documentation_v3). Base https://v3.football.api-sports.io, header x-apisports-key y recursos leagues/fixtures/teams/injuries/lineups.
- [API-Football: guía de cobertura](https://www.api-football.com/news/post/how-to-get-started-with-api-football-the-complete-beginners-guide). Cobertura por liga/temporada y datos opcionales. La guía se consultó para contrastar las secciones que la documentación principal no renderizó en el lector.
- [Supabase: conexión PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres). Cadena de conexión y session pooler.
- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security). RLS y restricciones por usuario.
- [OpenAI: function calling con Responses](https://developers.openai.com/api/docs/guides/function-calling). Esquemas function, devolución function_call_output y conservación de output entre rondas.

Las versiones realmente instaladas figuran en `backend/uv.lock` y `frontend/package-lock.json`. La disponibilidad del modelo y las restricciones del plan de datos pertenecen a la cuenta del usuario y no se deducen de estos documentos.

## Auditoría y evolución a riesgo (consulta repetida 2026-10-27)

- [API-Football: documentación v3](https://www.api-football.com/documentation_v3): status, parámetros league/season/date/timezone, estados de fixture y desglose fulltime/extratime/penalty. El lector no extrajo la variante con guion; se contrastó la página oficial con underscore y las guías oficiales. El presupuesto interno cuenta conservadoramente también /status aunque el proveedor indica que esa consulta no descuenta cuota diaria.
- [API-Football: flujo de una liga](https://www.api-football.com/news/post/how-to-get-all-data-from-a-league-with-api-football), publicado 2026-10-26: liga, temporada, equipos y fixtures; advierte restricciones temporales del plan gratuito. Se usa un alcance histórico configurable; no se deduce el acceso de la cuenta.
- Referencias UX: [Opta Analyst](https://theanalyst.com/competition/premier-league), [Sofascore](https://www.sofascore.com/) y [Smarkets](https://help.smarkets.com/hc/en-gb/articles/214058369-How-to-calculate-implied-probability-in-betting). Criterios, limitaciones y cambios aplicados en PRODUCT_REFERENCES.md. No son datasets importados.

No hubo claves locales disponibles para validar API-Football/OpenAI/Supabase remoto. No se descargó ni rebautizó ficción como datos reales.

## Piloto de historial real (2026-10-27)

- [OpenFootball football.json](https://github.com/openfootball/football.json): fuente de resultados reales, dedicada al dominio público mediante CC0. Consulta del archivo y licencia desde GitHub; no se hizo scraping de sitios de terceros.
- [Dataset Premier League 2024/25, revisión fijada](https://github.com/openfootball/football.json/blob/6a225eabc8be1f7e354faa55befe790fea93332d/2024-25/en.1.json): 380 encuentros, 20 equipos; copia exacta con SHA-256 y blob SHA en backend/data/openfootball/manifest.json.
- [Licencia CC0 de la misma revisión](https://github.com/openfootball/football.json/blob/6a225eabc8be1f7e354faa55befe790fea93332d/LICENSE.md): copia local junto al dataset.

Esta fase sí incorpora historial real. No acredita calendario actual, conexión API-Football, datos opcionales ni disponibilidad previa a los encuentros. La fuente no declara zona horaria del campo time; se conserva el archivo original y solo se publica la fecha. El manifiesto registra adquisición y revisión; el commit de origen no se interpreta como momento histórico de disponibilidad dentro de SportBot.

## Alternativas para el perfil sin pago (consulta 2026-10-28)

- [OpenFootball README](https://github.com/openfootball/football.json/blob/master/README.md?plain=1): datos públicos CC0 y proceso periódico de generación de JSON; no acredita actualización diaria de todos los resultados ni servicio en vivo. La copia ya importada sigue fijada por hash, sin descarga automática nueva.
- [football-data.org: precios](https://www.football-data.org/pricing), [cobertura](https://www.football-data.org/coverage), [políticas](https://docs.football-data.org/general/v4/policies.html): plan gratuito, competiciones y límites. Alternativa investigada; no se creó cuenta ni implementó/validó adaptador. Las estadísticas detalladas y cuotas no se presuponen incluidas.
- [StatsBomb Open Data](https://github.com/hudl/open-data): competiciones seleccionadas y archivos de eventos/alineaciones, con licencia y atribución que revisar antes de integrar. Investigación, sin importación ni declaración CC0.
- [Ollama FAQ](https://docs.ollama.com/faq) y [API local oficial](https://github.com/ollama/ollama/blob/main/docs/api/introduction.mdx): ejecución en localhost y desactivación de funciones cloud. Alternativa futura para lenguaje natural; no instalado, descargado ni evaluado en esta Mac. El asistente implementado usa plantillas deterministas.

La selección y sus límites prácticos están en LOCAL_FREE_PROFILE.md. No se compró acceso ni se activaron servicios externos.

## Referencias adicionales de producto (consulta 2026-10-28)

- [Scouter: sitio oficial](https://scouter-app.co/) y [captura oficial de Edge](https://scouter-app.co/assets/img/screens/edge-light.png): lectura de evidencia y organización de información. No se instaló la app ni se validaron funciones Pro o exactitud.
- Pronostic.io: [portada](https://pronostic.io/home), [metodología](https://pronostic.io/como-funciona), [archivo público](https://pronostic.io/analisis) y [ficha pública revisada](https://pronostic.io/analisis/club-tijuana-vs-atlas-1550976). Referencias de explicación y revisión de resultados; sin acceso privado, importación de datos ni validación de rendimiento.

Decisiones, funciones aplicadas y límites en SCOUTER_PRONOSTIC_REVIEW.md. La ampliación posterior implementa patrones de interfaz y explicación con datos propios de SportBot; estas referencias no se utilizan como proveedores ni alteran los datos históricos.
