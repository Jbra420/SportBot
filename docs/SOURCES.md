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
