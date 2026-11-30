# Pasarela Gemini con cupo controlado (fase 2)

Base común para las funciones de IA (fase 3: lectura del partido; fase 5: asistente). Gemini **interpreta datos ya almacenados y verificados**. No aporta marcadores, no calcula estadísticas y no sustituye fuentes. Esta fase no añade todavía ninguna función visible que gaste cupo.

## Activación

1. En Google AI Studio crea una clave de API y abre la página de límites de tu proyecto. Anota las solicitudes por minuto y por día del modelo que vayas a usar.
2. En `backend/.env` (nunca en el chat):

   ```
   GEMINI_ENABLED=true
   GEMINI_API_KEY=<tu clave>
   GEMINI_MODEL=gemini-3.5-flash-lite
   GEMINI_DAILY_REQUESTS=15
   GEMINI_REQUESTS_PER_MINUTE=4
   ```

   Pon los topes **por debajo** de lo que muestre AI Studio. Las cuotas diarias de Google se reinician a medianoche, hora del Pacífico, y SportBot usa la misma fecha.
3. Comprueba la conexión. Gasta exactamente 1 solicitud:

   ```bash
   cd "$HOME/Desktop/Proyectos personales/sportbot/backend"
   .venv/bin/python -m app.jobs.gemini_check
   ```

## Modelo

El predeterminado es `gemini-3.5-flash-lite`: estable, con razonamiento mínimo por defecto y el más ligero. `GEMINI_MODEL` admite otros, por ejemplo `gemini-3.6-flash` o `gemini-3.8-flash`. `GEMINI_THINKING_LEVEL` (`MINIMAL`/`LOW`/…) solo se envía si se define; `gemini-3.8-flash` no admite `MINIMAL`. No uses `gemini-2.5-flash`: desde el 1 de diciembre de 2026 se redirige a 3.5 Flash-Lite.

## Protecciones

| Protección | Comportamiento |
|---|---|
| Interruptor | Sin `GEMINI_ENABLED` y clave: 503 claro y ninguna petición de red |
| Tope diario local | Reserva atómica en SQL antes de cada solicitud, incluidos reintentos |
| Por minuto | Ventana deslizante local (`GEMINI_REQUESTS_PER_MINUTE`) |
| Tokens | Suma `totalTokenCount` real; al superar `GEMINI_DAILY_TOKENS` no envía más |
| Cuota agotada en Google | Un 429 diario detiene las llamadas localmente hasta medianoche (Pacífico) |
| 429 por minuto | Un solo reintento tras el `retryDelay` indicado (≤ 30 s) |
| Caché | Petición idéntica (propósito, modelo, instrucciones, datos y esquema) = 0 solicitudes durante `GEMINI_CACHE_HOURS` |
| Salida | JSON con `responseJsonSchema`, validado de nuevo con Pydantic; se descartan las respuestas truncadas, bloqueadas o fuera de esquema |
| Clave | Cabecera `x-goog-api-key`; nunca en URLs ni en logs |

**Privacidad:** en el plan gratuito Google puede usar el contenido enviado para mejorar sus productos. La pasarela solo se invoca desde servicios del backend con datos deportivos públicos (equipos, fechas, marcadores). No se envían datos personales.

## Interfaz y API

- La cabecera muestra «IA usadas/tope» solo si Gemini está activado. El color cambia cuando queda poco o se agota.
- **Configuración → Servicios gratuitos opcionales** muestra el estado, el uso del día, los tokens y la hora de reinicio de Gemini y football-data.org.
- `GET /api/v1/ai/status`: disponibilidad, modelo, solicitudes y tokens usados y tope, límite por minuto y `resets_at`.

## Fase 3: lectura del partido

En **Analizar equipos**, tras analizar, la tarjeta **Lectura del partido → Generar lectura** pide a Gemini de 3 a 5 claves descriptivas.

**Qué recibe Gemini:** un JSON compacto y público. Incluye los últimos 5 de cada equipo (resultados de 90 minutos, conteos, promedios y tendencias ya calculados), los duelos directos expresados por equipo («victorias de X», «victorias de Y», empates) y los próximos encuentros. Cada partido lleva una referencia corta (P1, P2…). No se envían fuentes, identificadores internos ni datos personales.

**Qué verifica SportBot antes de mostrar nada:**

- Cada clave cita referencias existentes; si no, se descarta.
- Cada cifra del texto aparece en los datos enviados; si no, se descarta.
- No hay lenguaje de pronóstico, probabilidad, apuestas, cuotas ni favoritos.
- El titular y la limitación pasan las mismas reglas; si fallan, se sustituyen por un texto neutro.
- Si quedan menos de 2 claves válidas, la lectura entera se descarta y no se guarda.

Los motivos de descarte se muestran en la propia tarjeta.

**Persistencia y coste:** la tabla `matchup_readings` es de solo inserción (en PostgreSQL, migración `202611300006`, con trigger de inmutabilidad). La huella combina versión del prompt, modelo y datos. Mientras los datos no cambien, la lectura se reutiliza sin gastar cupo. Tras **Actualizar forma** con partidos nuevos, la huella cambia y se puede generar una lectura nueva; la anterior se conserva.

**Interacción:** al pulsar una clave se resaltan y enfocan los partidos que la respaldan. Se indica «Generado por IA», el modelo, la hora, si fue reutilizada y el corte de datos. En modo demo la lectura no se ofrece.

**API:** `POST /api/v1/matchups/reading` con `{home_team, away_team}` devuelve `MatchupReading`. Sin Gemini responde 503 con el motivo.

**Límite conocido:** el validador comprueba cifras y citas, no el sentido completo de cada frase. Por eso los datos se envían sin ambigüedades (duelos por equipo) y el prompt prohíbe reinterpretar cifras. La primera versión confundió «derrotas» de un lado con las del otro; con `lectura-2` quedó corregido. Revisa siempre las claves junto a los partidos citados.

## Siguiente: fase 5

Asistente conversacional con Gemini sobre las herramientas de lectura existentes.
