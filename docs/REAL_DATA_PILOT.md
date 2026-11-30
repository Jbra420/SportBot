# Piloto deportivo con historial real

Entregado el 27 de octubre de 2026. SportBot es una plataforma de análisis deportivo. Esta fase completa la consulta de una competición y la comparación de equipos; riesgo y cuotas siguen disponibles como módulos secundarios.

## Implementado y ejecutado

- Premier League 2024/25: **380 partidos reales, 20 equipos, 38 encuentros por equipo (19 en casa y 19 fuera)**.
- Fuente: [OpenFootball football.json, revisión 6a225eab](https://github.com/openfootball/football.json/blob/6a225eabc8be1f7e354faa55befe790fea93332d/2024-25/en.1.json), licencia [CC0-1.0](https://github.com/openfootball/football.json/blob/6a225eabc8be1f7e354faa55befe790fea93332d/LICENSE.md). Dataset original y licencia acompañan al repositorio.
- Ruta `/competiciones/fcb18477-2b06-5786-9ac7-3fac12feae06`: temporada, comparación de dos equipos, localía independiente, forma reciente, tabla descriptiva y calendario paginado con filtro por equipo/estado.
- Contexto previo en cada partido, con exclusión del objetivo y observaciones posteriores. El riesgo y las probabilidades aparecen después de los datos deportivos.
- Búsqueda de catálogo en SQL; contratos Pydantic/Zod; herramienta IA de lectura para rendimiento y fuentes (ejecución OpenAI pendiente).
- Importación local ejecutada en backend/sportbot.db. Hay 1084 partidos: los 704 demo previos permanecen aislados y se añaden 380 reales. Las otras dos SQLite conservan sus 704 partidos cada una.

## Precisión y límites

El archivo contiene fecha y hora, pero no declara zona horaria. Se conserva intacto y se normaliza como **solo fecha** (`time_precision=date`). `starts_at` usa un ancla técnica a las 12:00 UTC; la interfaz nunca presenta esa hora como kickoff confirmado. Esta decisión evita inventar offsets o cortes precisos para un modelo previo al partido.

La adquisición verificada es **2026-10-27T21:09:41.636972Z**. Se conserva en `source.updated_at` y en la primera finalización observada. El commit original de 2025 no acredita que SportBot conociera esos resultados entonces. No se publican pronósticos ni se calcula rendimiento retrospectivo ficticio con este dataset. Los resultados de temporada pueden describirse hoy, pero el contexto previo de esos encuentros queda sin muestra verificable.

La muestra permite contar resultados de 90 minutos, goles, rachas y localía. No aporta xG observados, tiros, posesión, lesiones, suspensiones, alineaciones, plantillas ni calendario actual. No se interpreta cero registros como ausencia de bajas. La tabla es alfabética y descriptiva, sin puntos ni afirmación de clasificación oficial.

No se fusiona OpenFootball con API-Football por nombres. Sus IDs son específicos de cada fuente; cualquier correspondencia adicional exige revisión explícita. La futura sincronización API-Football conserva su propio alcance y cobertura.

## Reproducir y conservar

Desde backend, con DATA_PROVIDER_MODE=live y DATABASE_URL local elegida:

```bash
.venv/bin/python -m app.jobs.import_openfootball
```

El comando no usa red ni clave. Valida hash, calendario, equipo/identidad y marcadores antes de escribir; registra ejecución y es idempotente. Los recursos se incluyen también en el paquete backend. El manifiesto guarda SHA-256 `c3d18f552d83382cd4b6b21127adbbfe38e7f8618ddc979fb5404f2df07d0a75` y la revisión de origen.

Respaldo de fuentes y las tres SQLite: `.backups/before-competition-pilot-20261027-160100/`, excluido de Git. Commit de base: `ebcba74`. `competition-data-preservation.json` acredita que todas las filas originales permanecen sin cambios, incluidas **112 publicaciones (56/28/28)**. Las migraciones 001–003 y ambos lockfiles permanecen intactos.

## Probado y pendiente

Resultados exactos y capturas en VERIFICATION.md. Se prueba el dataset real fijado, sin atribuir esas pruebas a una conexión API-Football. Los tests de proveedor con transporte simulado siguen etiquetados como fixtures.

Bloqueos externos: falta API_FOOTBALL_KEY para verificar plan/temporada/cobertura y calendario actualizado; falta configurar y validar OpenAI; Supabase/Auth remotos siguen pendientes. No se han contratado servicios, activado scheduler, hecho push ni desplegado.

Siguiente paso: conectar una única liga y temporada admitida por API-Football, contrastar identidades/fechas/resultados, confirmar reimportación idempotente y sincronizar encuentros próximos. Después, acumular predicciones publicadas antes del inicio y evaluar resultados prospectivos por versión. Ese orden aporta evidencia medible antes de mejorar o ampliar modelos.


## Süper Lig 2025/26 (dataset parcial, 30 de noviembre de 2026)

- **Fuente:** `openfootball/football.json`, archivo `2025-26/tr.1.json`, commit `0d15b452ab561042631ae2f9f94ea7a5eaa0ef4a` (29 de mayo de 2026), CC0-1.0. El blob de git (`538e940…`) coincide con el publicado por GitHub. SHA-256 en `backend/data/openfootball/tr-2025-26/manifest.json`.
- **Cobertura:** 306 partidos y 18 equipos con calendario íntegro (34 por equipo). Solo **90** tienen marcador estándar `{"ft": [l, v]}`, hasta noviembre de 2025. Otros 9 traen una lista `[0, 0]` en formato no estándar y 207 no tienen marcador: ninguno de esos 216 se importa ni se rellena. El manifiesto exige exactamente 90 resultados verificables.
- **Identidades:** Galatasaray (football-data 610) y Fenerbahçe (613) ya existían por la Champions. Se vinculan en `verified_links` tras revisión manual, no por nombre. El resto, Beşiktaş incluido, son identidades nuevas.
- **Limitaciones:** es historial de la temporada anterior y no hay datos turcos gratuitos de 2026/27. football-data.org no incluye la Süper Lig en el plan gratuito ni tiene a Beşiktaş en sus competiciones accesibles, así que Beşiktaş no tiene escudo oficial (se muestra el monograma BJK).
