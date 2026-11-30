# SportBot · Prisma (sistema visual vigente)

Rediseño aplicado el 30 de noviembre de 2026. Sustituye al «cuaderno de observación» claro (descrito más abajo como historial). Dirección visionaria y retro-futurista: luz espectral sobre un vacío profundo y geometría sagrada, inspirada en la luminosidad de Alex Grey sin reproducir ninguna obra. Prototipo y hoja de identidad en el lienzo de diseño privado del proyecto.

## Logo «Prisma»

Un hexágono (el gajo del balón) contiene un prisma. Por un lado entra un haz de datos y por el otro salen **cinco rayos: los últimos cinco partidos**. `public/brand-symbol.svg` es el favicon estático; `PrismaMark` es la versión en línea (`live` anima el haz y los rayos y sirve también de indicador de carga). Wordmark: SPORTBOT en Unbounded con espaciado ancho; lema «La forma, en espectro».

## Paleta y tipografía

| Token | Valor | Uso |
|---|---|---|
| `--background` | #07060F | Vacío |
| `--surface` / `--surface-solid` | rgba(20,17,46,.82) / #120F2A | Tarjetas |
| `--foreground` | #EDEBFF | Texto (17:1) |
| `--muted` | #A9A4D6 | Secundario (8,5:1) |
| `--primary` | #39E6FF | Acciones e IA; texto sobre él `--on-primary` #07060F |
| `--win` / `--draw` / `--loss` | #FFC857 / #8B6CFF / #FF4FD8 | Resultados, siempre con letra G/E/P |
| `--violet`, `--magenta`, `--gold`, `--teal` | espectro | Geometría y acentos |

Tipografías autoalojadas por `next/font` en el build: **Unbounded** (títulos), **Inter** (texto) e **IBM Plex Mono** (cifras y etiquetas). El primer `npm run build` necesita red para descargarlas; después quedan en `.next/cache`.

## Movimiento con significado (solo SVG + CSS)

| Componente | Qué muestra |
|---|---|
| `FormAura` | Anillo de 5 arcos coloreados por la racha (el más reciente arriba) y resplandor según los puntos; `aria-label` con la racha en texto |
| `Meridians` | Un arco de luz por duelo directo, con el color del ganador; juntos dibujan una vesica |
| `Lattice` | Retícula de semilla de la vida visible solo alrededor del puntero (una máscara CSS y un `requestAnimationFrame`); textura estática en pantallas táctiles |
| Barrido de fósforo | Barrido tipo CRT una sola vez al cargar |
| `PrismaMark live` | Logo animado e indicador de carga; esqueletos con barrido espectral |
| Citas iluminadas | Las claves de la IA encienden sus partidos |

Todo se detiene con `prefers-reduced-motion`; la retícula y el barrido desaparecen. Sin librerías nuevas, WebGL ni vídeo. CSS compilado: ~78 KB (15 KB comprimido).

## Escudos

`Team.crest` solo acepta URLs de `https://crests.football-data.org/` (PNG/SVG). El backend las toma de football-data.org al actualizar y del comando de vínculo, y las propaga a todos los partidos del equipo verificado, incluido el historial CC0. El navegador las carga en diferido (`loading="lazy"`, sin referrer, caché de 30 días del CDN). `TeamCrest` muestra un monograma si no hay escudo o falla la carga. Los escudos son marcas de los clubes: **no se guardan en el repositorio**.

---

# Historial · cuaderno de observación (tema claro anterior)

Rediseño implementado el 28 de octubre de 2026. La nueva instrucción del usuario sustituye el tema oscuro anterior por una interfaz clara, creativa y tranquila en azul, blanco y gris. El producto sigue siendo una plataforma de análisis deportivo local.

## Dirección visual

La referencia artística solicitada se traduce en geometría concéntrica, simetría, líneas orgánicas y una textura de papel discreta. El símbolo original combina ojo, balón y compás: observar el encuentro desde distintos ángulos. La ornamentación se reserva para identidad y cabeceras; no se utiliza como gráfica de datos ni indicador de confianza. No se descargaron obras, marcas, imágenes o fuentes externas.

El logo vectorial local está en frontend/public/brand-symbol.svg y se usa en cabecera, pie y favicon. FocusGeometry es una ilustración SVG propia reutilizada en la entrada principal y selección de equipos. paper-grain.svg añade una trama suave mediante un filtro SVG local. No se necesita un servicio de generación, API de pago ni conexión de red para renderizar estos elementos.

## Paleta y tipografía

| Función | Color |
|---|---|
| Fondo | #f7f8fa |
| Tarjetas | #ffffff |
| Superficie secundaria | #f0f4f7 |
| Texto principal | #243c50 |
| Texto secundario | #5d6f7d |
| Azul principal | #345f84 |
| Bordes | #dce4ea |
| Aviso ocre discreto | #80643d |
| Estado positivo | #376e61 |
| Estado negativo | #9b5359 |

Tipografía de interfaz: Avenir Next/Inter y fuentes del sistema disponibles, sin descargas ni Google Fonts. La cabecera editorial del Dashboard usa Georgia y cursiva para distinguir exploración de lectura numérica. Los datos mantienen tipografía de interfaz y cifras tabulares. El nombre SportBot se conserva con un tratamiento tipográfico nuevo.

Contraste calculado de pares sólidos: texto principal/blanco 11.43:1, secundario/blanco 5.20:1, secundario/superficie secundaria 4.71:1 y blanco/azul principal 6.74:1. Son mediciones de la paleta, no una declaración de conformidad WCAG completa para todas las combinaciones, estados o gráficos.

## Navegación e interacción

- Cabecera superior fija y navegación horizontal en escritorio; menú desplegable en móvil, sin barra lateral.
- Ruta activa con aria-current y contraste de fondo/borde; Configuración accesible desde el icono de la cabecera.
- Menú móvil con botón de apertura/cierre, aria-expanded, cierre por Escape y devolución del foco; los enlaces cierran el menú al navegar.
- Enlace para saltar al contenido, foco visible y márgenes de desplazamiento para la cabecera fija.
- Dashboard con una entrada principal clara: Seleccionar equipos. Explorar historial es secundaria; se conservan filtros, calendario y módulos existentes.
- Selector de enfrentamiento con tres pasos, tarjetas local/visitante, nombres/identificadores visibles, intercambio y botón principal. La guía indica la fase de interacción, sin puntuar calidad ni confianza del análisis.
- Tarjetas, tablas, vacíos, avisos, informes, asistente y configuración comparten el tema claro. El mensaje de antigüedad, demo y datos ausentes conserva su significado.
- Cambios suaves en hover/foco, entrada de títulos y rotación muy lenta de la geometría. prefers-reduced-motion desactiva animaciones y transiciones.

## Convenciones de implementación

Los tokens viven en globals.css y @theme: text-ink, text-muted, text-primary, bg-surface, bg-surface-muted, border-border y colores semánticos de estado. Las features utilizan esos nombres, evitando reutilizar colores de texto preparados para fondo oscuro. Card utiliza surface-card en @layer components para admitir las variantes de las features. Button/Input comparten estados y foco.

Los gráficos consumen variables --chart-grid, --chart-label, --chart-blue, --chart-neutral y --chart-line; cambian su presentación y tooltips, sin recalcular datos. El umbral del explorador sigue definido por backend; el trazo discontinuo y su etiqueta lo identifican sin depender únicamente del color. No se modifican cálculos, reglas, contratos ni probabilidades.

No se añadieron dependencias. El backend, las migraciones, los lockfiles y la configuración privada permanecen iguales. El historial y las capturas guardadas por el usuario no se migran ni borran por el cambio visual. Respaldo previo: .backups/before-light-design-20261028-100744; comparación por tabla en light-design-data-preservation.json.

## Revisión

Pruebas reproducibles en VERIFICATION.md. El nuevo recorrido design.spec.ts comprueba tema, carga del logo local, rutas, foco, menú, Escape, movimiento reducido y anchos 320/390/768/1024/1440. Los recorridos de datos reales, demo y base vacía preservan los comportamientos anteriores. Las capturas completas se toman desde el inicio; las de componentes ocultan solo la cabecera superpuesta durante la captura para inspeccionar sus bordes y controles completos.

Capturas de referencia: light-dashboard-desktop.png, light-navigation-mobile.png, light-matchup-form-mobile.png, matchup-desktop.png y local-explorer-desktop.png. Los datos de los informes siguen siendo historial real de Premier League 2024/25; las capturas demo mantienen su aviso explícito.

## Mejoras rápidas (27 de noviembre de 2026)

- Dashboard sin partidos en la fecha: oculta los contadores en cero y muestra los últimos cinco resultados almacenados de la primera competición con historial, rotulados como historial y no como jornada actual. La columna lateral ofrece las parejas favoritas guardadas en el navegador (hasta cinco, filtradas por modo real/demo).
- Racha G/E/P (FormStrip) en «Últimos 5» del enfrentamiento, del más reciente al más antiguo. La letra transmite el resultado; el color solo lo refuerza. Cada ficha incluye texto accesible con marcador, localía, rival y fecha. El resultado de cada partido se resalta con color semántico.
- Navegación: Análisis de riesgo y Combinadas pasan a un grupo «Experimental» (details/summary nativo, cierre con Escape o clic exterior), con la nota «Modelo experimental · validación insuficiente». El selector Fútbol/NBA de la cabecera se retira; sigue en el Dashboard.
- Aviso de datos global: solo en el Dashboard o cuando no hay partidos almacenados; el estado sigue visible en la cabecera. La configuración API (liga/temporada) solo se menciona si los servicios externos están habilitados.
- Playwright arranca uvicorn con `python -m`, para que el entorno no dependa de la ruta absoluta en la que se creó el venv.
