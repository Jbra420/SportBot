# Verificación ejecutada — evolución a análisis de riesgo

Fecha: **27 de octubre de 2026**, America/Guayaquil. Repositorio confirmado `/Users/djbra420/Desktop/sportbot`. Estos resultados se ejecutaron en esta sesión; no son una repetición de la entrega anterior.

## Línea base antes de implementar

| Comprobación | Resultado |
|---|---|
| pytest SQLite | 42 passed, 5 skipped, un aviso Starlette/httpx |
| PostgreSQL local separado | 5 passed; migraciones 001/002 y seed aplicados con ON_ERROR_STOP |
| Ruff | All checks passed |
| Vitest | 9 passed, 4 archivos |
| TypeScript / ESLint | Salida 0 en ambos |
| Build | Next.js 16.4.3, Webpack, salida 0 |
| Playwright | 4 passed en 15.0s, FastAPI + build, SQLite aislada |

La configuración original de E2E apuntaba a la base del usuario. La línea base usó una copia temporal de configuración y pruebas, con base nueva y capturas fuera de docs; después se corrigió la configuración permanente. El sandbox bloqueó inicialmente memoria compartida y puertos locales. PostgreSQL y navegador se ejecutaron con permiso para loopback, sin exponer la red.

## Resultado final

| Comprobación | Resultado |
|---|---|
| pytest completo con PostgreSQL | **72 passed**, un aviso existente Starlette/httpx |
| pytest sin PostgreSQL | **66 passed, 6 skipped**, un aviso existente |
| PostgreSQL específico | **6 passed**: esquema/RLS, proyecciones, permisos anon, inmutabilidad, detalles y riesgo/consultas SQL |
| Ruff check | All checks passed |
| Ruff format --check | 37 archivos ya formateados |
| Vitest | **12 passed**, 5 archivos |
| TypeScript | tsc --noEmit, salida 0 |
| ESLint | eslint ., salida 0 |
| Build de producción | Next.js 16.4.3 con Webpack, salida 0; /analisis y redirección /pronosticos compiladas |
| Playwright demo explícito | **6 passed** en 18.4s contra FastAPI y build reales |
| Playwright live sin credenciales | **1 passed** en 8.7s contra backend live y base vacía |
| CLI real sin clave | `runner league` devuelve error saneado API_FOOTBALL_KEY no configurada y salida 1; sin llamada externa ni fallback |
| Conservación | Las tres SQLite originales conservan todas sus tablas/filas idénticas al respaldo; migraciones 001/002 y versiones de ambos locks sin cambios |

Entorno efectivo: **Python 3.12.13, Node 25.1.0, npm 11.6.4, PostgreSQL 14.19**. El Node usado en esta sesión difiere del 22.20 registrado previamente. Dependencias backend contrastadas entre instalación y uv.lock: FastAPI 0.162.0, Pydantic 2.14.1, pydantic-settings 2.16.1, SQLAlchemy 2.0.55, psycopg 3.3.6, httpx 0.28.1, numpy 2.5.4, scipy 1.18.1, pandas 2.3.3, OpenAI 2.54.0, pytest 9.1.1 y Ruff 0.17.3. No se actualizaron esas versiones.

## Conductas nuevas verificadas

- Cuota justa de precisión completa y ausencia para cero, uno, negativos, >1, NaN, infinitos, booleanos y recíproco no representable. Identidad p*(1/p)−1=0 comprobada, sin atribuirle valor independiente.
- Riesgo separado de incertidumbre, evidencia de localía, abstención sin historial/publicación, mercado con liquidación no modelada, cambio de evento e inicio ya ocurrido. Ninguna puntuación de confianza fabricada.
- Comparación conserva orden, distingue alternativas del mismo snapshot de muestras distintas, explica incompatibilidades y deja probabilidad/cuota conjunta nulas.
- Informe guardado con FK y método; UPDATE rechazado en SQLite y PostgreSQL; lecturas IA/GET no publican. Una publicación concurrente no convierte un ID efímero en referencia falsa.
- Live sin clave no inicializa demo; métricas y registros separados por modo. Ingesta de una liga con fixture de proveedor, identidades estables, reimportación sin duplicados, cuota/caché y fuente observada; no es validación de cuenta real.
- Diferencia final/prórroga/penaltis frente a goles reglamentarios; corte de revisiones observadas después del cutoff; compatibilidad aditiva de SQLite y conservación de snapshots.

Los siete recorridos de navegador cubren filtros, búsqueda/vacíos, navegación, ficha y forma, asistente sin configurar, historial, preferencia compacta, NBA reservado, combinadas 2×1.5 con retorno 30/beneficio20, error503 y reintento, redirección, no evaluable, riesgo/cuota backend, informes guardados y móvil390px. El recorrido live comprueba catálogo vacío y configuración pendiente, sin ficción.

## Revisión visual e incidencias resueltas

Se revisaron visualmente `risk-card-desktop.png`, `risk-card-mobile.png` y `live-pending.png`, generados por el navegador. Las fichas distinguen porcentajes, cuota teórica, incertidumbre y muestra; tipografía y columnas se adaptan a390px. La prueba detectó desbordamiento transitorio en las barras Recharts al redimensionar: se acotó el contenedor del gráfico y desactivó su animación, sin ocultar desbordamientos globales. La misma comprobación de ancho pasó después.

Capturas adicionales: `dashboard-desktop.png`, `dashboard-mobile.png`, `risk-desktop.png`, `risk-mobile.png`. Todas las pantallas con partidos usan demo explícito; la captura live muestra ausencia de datos. No son maquetas ni pruebas de cobertura real. Las capturas no demuestran por sí solas conformidad WCAG completa.

## Preservación y límites externos

Antes de editar se guardaron fuentes y respaldos SQLite consistentes en `/private/tmp/sportbot-before-risk-20261027`. Publicaciones originales: backend/sportbot.db **56**, backend/sportbot.bootstrap.db **28**, frontend/sportbot.db **28**. Todas permanecen intactas. `data-preservation-check.json` incluye recuentos y hashes por tabla, sin contenido privado. Ese respaldo temporal requiere una copia permanente para conservación a largo plazo.

Git sigue sin commits, con archivos sin rastrear; por eso `git diff --check` no representa una revisión completa de cambios. No se hizo reset/clean, borrado de datos, push ni despliegue. Se conservan las migraciones previas y los datos sintéticos con su etiqueta original.

Bloqueado por configuración: API-Football con cuenta/plan reales, OpenAI con modelo real y Supabase remoto/Auth. No había .env local ni variables de credenciales disponibles en el alcance revisado. El código y los transportes simulados no se declaran integraciones reales validadas. El alcance inicial configurable es Premier League39/2024 (histórico); falta comprobar acceso y seleccionar temporada vigente si el plan la admite. No se importó dataset alternativo ni se disfrazó ficción.

Quedan sin implementar calibración real validada, incertidumbre paramétrica, modelo conjunto, autenticación multiusuario, correcciones auditadas de resultados y NBA. No se activó scheduler. Los procesos temporales de E2E se cerraron automáticamente; la instancia PostgreSQL creada para esta verificación se detiene al cerrar el trabajo, conservando sus archivos de prueba.

Comandos vigentes: README, DEVELOPMENT y OPERATIONS. La siguiente ejecución real precisa configurar la clave localmente y ejecutar `python -m app.jobs.runner league`, contrastar la respuesta y acumular publicaciones prospectivas antes de evaluar rendimiento.
