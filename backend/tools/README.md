# elysium-tools

Las herramientas de la sección **Herramientas** del CRM que necesitan un
servidor. Hoy, dos:

- El **descargador de vídeos**. Recibe un enlace de YouTube, TikTok, Instagram,
  X, Facebook, Vimeo, Reddit… (todo lo que soporta
  [yt-dlp](https://github.com/yt-dlp/yt-dlp), más de 1.800 sitios) y entrega el
  fichero en MP4 o el audio en MP3/M4A.
- La **conversión de PDF a Word** del editor de PDF, con
  [pdf2docx](https://github.com/ArtifexSoftware/pdf2docx). El resto del editor
  —ordenar, girar, quitar y unir páginas— no pasa por aquí: ocurre en el
  navegador (`JS/admin-pdf.js`, con pdf.js y pdf-lib en `JS/vendor/`), y el
  documento no sale del ordenador de quien lo edita.

Es un servicio de Cloud Run **aparte** de `elysium-billing`, a propósito:
necesita Python, ffmpeg y Deno en la imagen, gigas de memoria mientras une vídeo
y audio y minutos de CPU por petición. Dentro del servicio del correo y la
agenda, una descarga grande podría dejar sin memoria la instancia que en ese
momento envía la confirmación de una reunión.

## Cómo llega el CRM hasta aquí

```
CRM (/admin) ──► Worker de Cloudflare ──► /api/tools/*  → elysium-tools   (ELYSIUM_TOOLS_ORIGIN)
                                      └─► /api/*        → elysium-billing (ELYSIUM_API_ORIGIN)
```

Mismo origen que el CRM: sin CORS y sin abrir hosts en la CSP. Sin
`ELYSIUM_TOOLS_ORIGIN` en `wrangler.jsonc`, `/api/tools/*` responde 503
`tools_not_configured` y la sección lo dice en vez de fallar.

## El flujo

1. `POST /api/tools/video/inspect` `{ url }` — yt-dlp analiza el enlace
   (`--dump-single-json`). Devuelve título, autor, duración, la miniatura como
   `data:` (Instagram y TikTok no dejan incrustar sus imágenes) y las calidades
   reales del vídeo: `v2160`…`v360`, `best` si la plataforma no dice tamaños,
   `audio-mp3` y `audio-m4a`. Una lista o un carrusel devuelve sus entradas.
2. `POST /api/tools/video/download` `{ url, option, item? }` — descarga y
   cuenta el progreso en NDJSON, una línea por evento: `accepted`, `queued`,
   `stage` (`starting`, `merging`, `extracting`, `finishing`…), `progress`,
   `ping` y, al final, `ready` o `error`.
3. `GET /api/tools/files/:token` — el fichero, como descarga del
   navegador. El token (192 bits) es la única autorización y caduca a los 15
   minutos, la hora que enseña el CRM. Si lo que espera en disco supera
   `TOOLS_STORAGE_BUDGET_MB`, se borra antes lo más antiguo, empezando por lo
   que ya se descargó.

El navegador nunca escribe argumentos de yt-dlp: elige una opción por su
identificador y `video.js` la traduce. Los vídeos salen en MP4 con H.264 y AAC
siempre que la plataforma los tenga —lo que abren QuickTime, Keynote, los
editores y las propias redes—. Cuando solo hay VP9 o AV1, se convierten (ver
«VP9 y AV1: conversión a H.264»).

Para Word, `POST /api/tools/pdf/convert?name=<nombre>` con el PDF tal cual
en el cuerpo (hasta 30 MB): `pdf_to_docx.py` lo convierte y cuenta el progreso
página a página, en el mismo NDJSON, hasta `ready` con el .docx en
`/api/tools/files/:token`. Avisa con `warning: scanned` si el PDF no tiene
texto (el Word llevará las páginas como imágenes) y rechaza los que piden
contraseña. El PDF se borra en cuanto existe el .docx. Pages no tiene un
formato abierto que se pueda escribir: abre el .docx directamente.

Las piezas: `workspace.js` (carpetas, colas, procesos y la entrega de
ficheros), `video.js` + `video-routes.js` y `pdf-routes.js` + `pdf_to_docx.py`.
Ojo: `*.py` está en el `.gitignore` de la raíz; `pdf_to_docx.py` se añade con
`git add -f`, como las demás herramientas del repositorio.

## Tres reglas que no se ven en el código

1. **`--max-instances 1`.** El fichero espera en el disco de la instancia que lo
   descargó (en Cloud Run, el disco es memoria). Con dos instancias, el
   `GET /files/:token` podría llegar a la que no lo tiene y responder 410.
2. **La descarga ocurre dentro de la petición.** Cloud Run solo da CPU mientras
   hay una petición abierta; por eso `/download` se mantiene abierta contando el
   progreso. Si el CRM cierra la conexión (cancelar, cerrar la pestaña), el
   servicio mata yt-dlp y su ffmpeg y borra la carpeta.
3. **No sale a la red interna.** Se rechazan IP privadas, `localhost`, nombres
   sin dominio y nombres que resuelven a una dirección privada (el servidor de
   metadatos de Google incluido). Además solo atiende a administradores, y corre
   con una cuenta de servicio propia sin más permisos que leer usuarios de
   Firebase Auth, leer su secreto y escribir en su propio bucket de
   sesiones de YouTube: ffmpeg procesa vídeos de Internet, y no conviene que lo
   haga con la cuenta por defecto, que es editora del proyecto entero.

## Despliegue

Una vez, la cuenta de servicio:

```bash
gcloud iam service-accounts create elysium-tools --project elysiumdr-eu --display-name "Elysium Tools"
gcloud projects add-iam-policy-binding elysiumdr-eu \
  --member serviceAccount:elysium-tools@elysiumdr-eu.iam.gserviceaccount.com \
  --role roles/firebaseauth.viewer
```

`roles/firebaseauth.viewer` es lo que necesita `verifyIdToken(token, true)` para
comprobar que la sesión no se ha revocado.

Cada despliegue (desde la raíz del repositorio):

```bash
gcloud run deploy elysium-tools --source backend/tools --region europe-west1 --project elysiumdr-eu \
  --service-account elysium-tools@elysiumdr-eu.iam.gserviceaccount.com \
  --allow-unauthenticated --execution-environment gen2 \
  --memory 32Gi --cpu 8 --concurrency 16 --max-instances 1 --timeout 3600 \
  --update-secrets TOOLS_PUBLIC_GATEWAY_KEY=tools-public-gateway-key:latest \
  --update-env-vars TOOLS_YOUTUBE_BUCKET=elysiumdr-eu-tools-youtube
```

`--update-*` y no `--set-*`: los `--set-*` borran lo que no se mencione.

El secreto de la pasarela se crea una vez, con la misma clave que el Worker
(`npx wrangler secret put TOOLS_PUBLIC_GATEWAY_KEY`), y la cuenta del servicio
necesita leerlo:

```bash
openssl rand -base64 48 | tr -d '\n' | gcloud secrets create tools-public-gateway-key --project elysiumdr-eu --data-file=-
gcloud secrets add-iam-policy-binding tools-public-gateway-key --project elysiumdr-eu \
  --member serviceAccount:elysium-tools@elysiumdr-eu.iam.gserviceaccount.com \
  --role roles/secretmanager.secretAccessor
```

Las sesiones de YouTube, también una vez: un bucket propio en el que solo
escribe la cuenta de servicio de este servicio, sin acceso público ni papelera
(una sesión desconectada se borra de verdad):

```bash
gcloud storage buckets create gs://elysiumdr-eu-tools-youtube --project elysiumdr-eu --location europe-west1 \
  --uniform-bucket-level-access --public-access-prevention --soft-delete-duration 0
gcloud storage buckets add-iam-policy-binding gs://elysiumdr-eu-tools-youtube \
  --member serviceAccount:elysium-tools@elysiumdr-eu.iam.gserviceaccount.com --role roles/storage.objectAdmin
```

`--allow-unauthenticated` porque quien llama es el Worker; la autorización la
hace el servicio con el token de Firebase. Después, la URL del servicio va en
`ELYSIUM_TOOLS_ORIGIN` de `wrangler.jsonc` y se publica el sitio.

**Actualizar yt-dlp es volver a desplegar.** La imagen instala siempre la
última versión. Cuando una plataforma deja de funcionar, lo primero es esto; la
versión instalada se ve en el pie del descargador.

## Variables

Todas opcionales.

| Variable | Para qué |
|---|---|
| `ADMIN_EMAILS` | Correos administradores, como en `elysium-billing`. Por defecto, `daniel.morales@elysiumdr.eu`. |
| `TOOLS_MAX_FILE_MB` | Tamaño máximo de un fichero, en MB decimales (como los enseña el CRM). 1000 por defecto; en producción, `1000000`: sin límite práctico (decisión del 4/11/2026). El tope real es la memoria de la instancia, donde esperan las partes y la unión. |
| `TOOLS_MAX_ACTIVE_DOWNLOADS` | Descargas a la vez; el resto espera en cola. 2 por defecto. |
| `TOOLS_STORAGE_BUDGET_MB` | Lo que puede esperar en disco a que el navegador lo recoja. 1500 por defecto; en producción, `12000`. |
| `YTDLP_COOKIES_FILE` | Ruta de un `cookies.txt` (formato Netscape) del servicio, solo para el CRM y solo cuando la persona no tiene sesión propia. En producción no se usa: YouTube va con la sesión de cada cuenta. |
| `TOOLS_YOUTUBE_BUCKET` | El bucket de las sesiones de YouTube (`elysiumdr-eu-tools-youtube`). Sin él, o sin la clave, «Cuenta de YouTube» no se ofrece. |
| `TOOLS_YOUTUBE_KEY` | Opcional: 32 bytes en base64 para cifrar las sesiones. Sin ella se derivan de `TOOLS_PUBLIC_GATEWAY_KEY`. Cambiar cualquiera de las dos deja ilegibles las sesiones guardadas (cada cuenta vuelve a conectar la suya). |
| `YTDLP_PROXY` | Configuración de red opcional de yt-dlp para usos autorizados; no resuelve por sí sola un bloqueo de la plataforma. |
| `YTDLP_JS_RUNTIMES` | Motor de JavaScript para YouTube. En la imagen, Deno; en local, `node`. |
| `FFMPEG_BIN`, `FFPROBE_BIN` | Los de la imagen por defecto. |
| `PDF_PYTHON` | El Python que tiene pdf2docx. En la imagen, `/opt/pdf/bin/python`. |
| `TOOLS_MAX_PDF_MB` | Tamaño máximo de un PDF para convertir. 30 por defecto (Cloud Run no acepta cuerpos de más de 32 MiB). |
| `TOOLS_PUBLIC_GATEWAY_KEY` | La clave que comparte con el Worker la vía pública. Sin ella, `/api/tools/public/*` responde 503. Va como secreto: `--set-secrets TOOLS_PUBLIC_GATEWAY_KEY=tools-public-gateway-key:latest`. |

Con 32 GiB (el máximo de Cloud Run, con 8 vCPU) cabe un 4K de unos 5 GB, que
mientras se une ocupa cerca del doble; el presupuesto de 12 GB deja sitio a una
descarga así en curso. Por encima de 32 MiB el fichero se entrega en streaming:
Cloud Run corta las respuestas HTTP/1 más grandes que declaran su tamaño.

## YouTube: la sesión de cada cuenta

Desde las IP de Google Cloud, YouTube contesta «Sign in to confirm you're not a
bot» (`bot_check`). Lo que resuelve ese aviso es lo que pide, una sesión
iniciada, y Google no ofrece a terceros un inicio de sesión que sirva para
descargar (el OAuth que usaba yt-dlp dejó de funcionar en 2024). Por eso la
sesión llega como la entiende yt-dlp: el cookies.txt de un navegador con la
sesión de YouTube iniciada. Lo explica `youtube-session.js`; en resumen:

1. **Cada cuenta Elysium conecta la suya**, en «Cuenta de YouTube» del
   descargador (CRM y tools.elysiumdr.eu, la misma por uid): `GET`, `PUT` y
   `DELETE` en `/api/tools/youtube/session` (CRM, con el token de un
   administrador) y en `/api/tools/public/youtube/session` (con el uid que
   comprobó el Worker). Nadie descarga con la sesión de otra persona.
2. **Solo cookies de youtube.com.** El navegador filtra el fichero antes de
   subirlo y el servicio vuelve a filtrar. Al conectar se comprueba con la
   portada de YouTube (`LOGGED_IN`) y se guarda el nombre y el @ de la cuenta.
3. **Cifradas y atadas al uid** (AES-256-GCM, el uid como dato autenticado) en
   `gs://elysiumdr-eu-tools-youtube/youtube/<uid>.json`. La clave se deriva con
   HKDF de `TOOLS_PUBLIC_GATEWAY_KEY` (otra clave, independiente), así que no
   hace falta un secreto más; `TOOLS_YOUTUBE_KEY`, si se define, manda. Nunca vuelven al
   navegador; yt-dlp las recibe en un `cookies.txt` de la carpeta del trabajo,
   con permisos 0600, que se borra al terminar. Lo que YouTube renueva en ese
   fichero se guarda.
4. **Los códigos:** `youtube_session_required` (YouTube sin sesión conectada),
   `youtube_session_expired` (yt-dlp avisó de que ya no vale: se marca
   caducada y se pide otra) y, con sesión y aun así bloqueado, `bot_check`.
   En la vía pública, sin sesión ni se intenta.

YouTube puede limitar las cuentas que descargan desde servidores: la interfaz
recomienda una cuenta secundaria y exportar desde una ventana privada (si el
navegador sigue usando esa sesión, la renueva y la exportada deja de valer).
`login_required` y `age_restricted` de las demás plataformas no cambian.

## Facebook: qué dirección abre desde aquí

A una IP de Google Cloud, Facebook le enseña el mismo video público en unas
direcciones y en otras le pide iniciar sesión (comprobado desde Cloud Run el
16/12/2026 con un directo ya terminado):

| Dirección | Respuesta |
|---|---|
| `/watch/?v=ID`, `/pagina/videos/ID`, `/reel/ID` | el video |
| `/share/v/CODIGO` (lo que da «Compartir»), `/share/r/…`, `/share/…` | 302 a `story.php` y de ahí al inicio de sesión |
| `/story.php?story_fbid=ID`, `/video.php?v=ID` | el inicio de sesión |

yt-dlp seguía el enlace compartido hasta la página de inicio de sesión y
contestaba «Unsupported URL»: parecía que Facebook no era compatible. Desde una
casa el mismo enlace funciona, así que **en local no se reproduce**.
`facebook-links.js` lee el identificador en la primera redirección y pide
siempre `/watch/?v=ID`. Solo sigue redirecciones dentro de Facebook; si no saca
un identificador, yt-dlp recibe el enlace original. Y si algo acaba aun así en
un inicio de sesión, el código es `login_required`, no `unsupported`.

**Los directos.** Uno terminado es un video normal, con MP4 completos hasta
1080p: la prueba, de 1 h 23 min, pesó 3,4 GB y tardó 96 s en descargarse y
unirse. Uno **en curso** no lo avisa yt-dlp (`is_live` llega vacío) y sus
formatos son solo los últimos segundos, así que se habría entregado un recorte
como si fuera el video entero. Lo delata la ruta `/live-dash/` de sus formatos
(`isLiveNow` en `video.js`), y responde `live`. No se graba en directo.

Facebook tampoco dice cuánto pesa cada calidad: se calcula con su bitrate y la
duración (en aquella prueba, con un error menor del 0,1 %).

## VP9 y AV1: conversión a H.264

YouTube, por encima de 1080p, y los `.webm` de otros sitios llegan en VP9 o AV1,
que QuickTime y Keynote no abren aunque vayan dentro de un `.mp4`.
`video-convert.js` mira el fichero ya descargado con ffprobe y, si hace falta,
lo pasa a H.264 sin preguntar. HEVC se queda como está: QuickTime sí lo abre.

- **El límite es la hora de Cloud Run**, y la conversión ocurre dentro de la
  petición: dispone de lo que quede de 55 minutos (`requestBudgetMs`). Un 4K a
  60 cuadros va, con `veryfast`, a la velocidad del video en un procesador bueno
  y a la mitad en uno malo, y Cloud Run no deja elegir. Por eso se empieza por
  la mejor calidad, se mira el ritmo real a los 30 segundos y, si no llega, se
  empieza otra vez con `superfast` y luego con `ultrafast`.
- **Si ni así llega, o el resultado pasa de 10 GB** (comparte memoria con el
  original), se entrega el original con `warning: not_converted` y la interfaz
  lo dice. Nunca se pierde la descarga.
- **De una en una** en todo el servicio: cada conversión ocupa todos los
  procesadores. La plaza de descarga se suelta antes, así que las demás
  descargas no esperan. En la cola se aguarda como mucho la mitad del tiempo
  que queda; después se entrega el original.
- **HDR:** se pide antes la versión SDR; si solo hay HDR, se adapta a SDR.
- El evento `progress` lleva `kind: convert`, y `ready`, `convertedFrom`.

## Pruebas

```bash
cd backend/tools && npm test
```

`server.test.js` recorre el flujo HTTP entero contra `test-fixtures/fake-yt-dlp.js`,
un yt-dlp de mentira que escribe lo mismo que el de verdad con las plantillas de
`video.js`, sin red. Para probar con el de verdad en local:

```bash
python3 -m venv /tmp/yt && /tmp/yt/bin/pip install "yt-dlp[default,curl-cffi]"
YTDLP_BIN=/tmp/yt/bin/yt-dlp YTDLP_JS_RUNTIMES=node PORT=8090 node backend/tools/server.js
```

(arranca con credenciales de Google por defecto: `gcloud auth application-default login`).

Y la conversión a Word, con su propio entorno:

```bash
python3 -m venv /tmp/pdf && /tmp/pdf/bin/pip install pdf2docx "pymupdf<2"
PDF_PYTHON=/tmp/pdf/bin/python PORT=8090 node backend/tools/server.js
```

## Licencias

pdf2docx es MIT. PyMuPDF, del que depende, es **AGPL-3.0** (o licencia
comercial de Artifex), y desde el 30/10/2026 la conversión es pública en
tools.elysiumdr.eu. Se usa **sin modificar**: la cláusula de red de la AGPL
(§13) obliga a ofrecer el código de una versión modificada a quien la usa por
la red, no de una intacta. Aun así la página de privacidad y condiciones del
subdominio nombra cada componente con su licencia y ofrece el código de
Elysium que trabaja con ellos a quien lo pida. **Si algún día se parchea
PyMuPDF, hay que publicar ese código antes de desplegar**, o comprar la licencia
comercial. Se fija por debajo de la 2.0, que arrastra onnxruntime y modelos de
maquetación que pdf2docx no usa. pdf.js (Apache-2.0) y pdf-lib (MIT) van en
`JS/vendor/` con su licencia al lado.

## La vía pública: tools.elysiumdr.eu

Las mismas herramientas para las cuentas Elysium (el Worker comprueba la
cuenta en `elysium-billing` antes de cada operación): `public-tools.js` monta
`/api/tools/public/*` con su propia instancia del descargador y del conversor.
Las rutas del CRM siguen detrás de `requireAdmin`. Quién llega y cómo:

1. **Solo desde las páginas del subdominio.** El Worker
   (`worker/tools-site.js`) atiende esa API únicamente en `tools.elysiumdr.eu`
   (en los demás dominios da 404), exige que el `Origin` sea el del propio
   subdominio y comprueba un token de **Cloudflare Turnstile** en cada POST,
   uno por operación. Después tira las cabeceras de quien llama (sesiones,
   cookies) y añade `X-Elysium-Public-Key` y `X-Elysium-Client-IP`.
2. **La clave de la pasarela** (`TOOLS_PUBLIC_GATEWAY_KEY`, 32 bytes o más) es
   la misma en Cloud Run (Secret Manager) y en el Worker (`wrangler secret`).
   Sin ella, la vía pública responde 503 `public_tools_disabled`; con otra,
   403. Nunca va en el HTML, en el JavaScript ni en el repositorio.
3. **Límites por visitante y hora:** 30 análisis, 10 descargas y 10
   conversiones (`limit_reached`, con `Retry-After`), y una operación de cada
   tipo a la vez: puede analizar un enlace mientras descarga otro, pero no
   lanzar varias descargas (`busy`). En total, seis a la vez. Se cuenta por un
   HMAC de la IP con la clave de la pasarela, en memoria y durante una hora; la
   IP no se guarda. Una IPv6 cuenta por su /64. Con una sola instancia, la
   cuenta es una, y empieza de cero al reiniciar.
4. **Solo las plataformas comprobadas** (`PUBLIC_PLATFORMS`): TikTok,
   Instagram, Facebook, Pinterest, Twitch, LinkedIn, Snapchat y Bluesky.
   YouTube (`SESSION_PLATFORMS`) solo con la sesión de YouTube de esa persona;
   sin ella responde `youtube_session_required` sin lanzar yt-dlp. No se
   promete en las páginas. Los enlaces cortos `pin.it` responden `short_link`.
   Esa lista, la de `scripts/tools/content.mjs` (lo que prometen las páginas) y
   la de `JS/tools-public.js` (los mensajes) tienen que coincidir: lo comprueba
   `scripts/tools.test.mjs`.
5. **Una red sin atajos.** El motor público no usa las cookies ni el proxy del
   servicio (solo la sesión de YouTube de cada persona), ni el extractor
   genérico de yt-dlp. Sale por `public-network.js`, un
   proxy local que resuelve y fija una IP pública en cada conexión, también
   tras las redirecciones: nada de redes privadas, metadatos ni puertos que no
   sean 80/443. DASH y HLS van con el descargador propio de yt-dlp, porque
   ffmpeg no pasaría por ese proxy, y las miniaturas no se piden.
6. **Tamaños:** 250 MB por video, PDF de 30 MB y 500 páginas para Word. Los
   ficheros caducan a los 15 minutos, como en el CRM.

La edición de páginas PDF ocurre en el navegador; solo «Convertir a Word» sube
el PDF, que se borra en cuanto existe el Word.
