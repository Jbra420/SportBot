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

## Siguiente: fase 3

«Lectura del partido»: el servicio enviará solo los últimos 5 de cada equipo y los duelos directos almacenados. Recibirá de 3 a 5 claves, cada una con los `game_id` que la respaldan. Un validador rechazará cifras que no estén en los datos y la lectura se guardará sin modificar, con modelo y versión.
