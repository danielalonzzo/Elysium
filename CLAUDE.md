# Elysium — mapa del repositorio

## La regla que lo explica todo

**La raíz de este repositorio es la raíz de la web.** No hay carpeta `dist/` que
envuelva el sitio: lo que ves en la raíz es lo que hay en `elysiumdr.eu`. De ahí
salen las dos cosas que más desconciertan:

1. **El nombre de una carpeta de la raíz es su URL.** `Dr-Johnny-Piedra/` se ve
   en `elysiumdr.eu/Dr-Johnny-Piedra/`. No se puede renombrar sin cambiar la dirección
   pública, y el portafolio la enlaza.
2. **Todo lo que no deba ser público hay que excluirlo a mano**, en las tres
   listas de despliegue: `firebase.json` (`hosting.ignore`), `.assetsignore`
   (assets del Worker de Cloudflare) y `.cloudflareignore`. Si algo entra y no se
   actualizan las tres, se publica.

## Quién sirve el sitio (y por qué importa)

Lo sirve **Cloudflare Workers static assets**. Se despliega solo: un push a
`main` en GitHub dispara el build. `firebase.json` sigue en el repositorio y
`"public": "."` describe bien la idea de que la raíz es la web, pero **Firebase
Hosting no atiende el dominio**, así que nada de lo que se configure ahí llega a
producción. Es la confusión más cara del repositorio: costó que la política de
seguridad entera llevara meses sin aplicarse y que Search Console se llenara de
avisos de indexación. Dos consecuencias que hay que tener presentes siempre:

1. **Las URLs públicas no llevan `.html`.** Cloudflare aplica `html_handling:
   auto-trailing-slash`: `/about.html` responde 307 hacia `/about`,
   `/index.html` hacia `/`, y `/es` hacia `/es/`. La URL canónica de una página
   es la de sin extensión. Cualquier enlace, `canonical`, `og:url` o entrada del
   sitemap escrita con `.html` apunta a una redirección.
2. **Las cabeceras se configuran en `_headers`, no en `firebase.json`.** Ahí
   están la CSP, HSTS y las demás. Cuidado con una regla del formato: si dos
   bloques declaran la misma cabecera, Cloudflare **une los valores con una
   coma**, y dos CSP unidas se aplican como intersección. Un bloque específico
   tiene que desprender primero la general con `! Content-Security-Policy`.

Para probar en local, `python3 -m http.server` engaña: sirve los ficheros tal
cual, así que `/about.html` funciona y `/about` da 404 — justo al revés que en
producción. Usa **`scripts/serve-local.py`**, que replica el `html_handling` y
aplica `_headers`. Está versionado a la fuerza, como
`publish-demo-arbol.sh`: `*.py` y `*.sh` están en `.gitignore` para
los scripts de usar y tirar, no para las herramientas del repositorio.

## Las cinco regiones

El sitio no es uno solo traducido a tres idiomas: son **cinco regiones**, cada
una con su URL/dominio, sus idiomas y su manera de hablar de sí misma.

| Región | Dominio / Ruta | Idiomas | Dónde están sus páginas |
|---|---|---|---|
| Europa | `elysiumdr.eu` | inglés europeo (`/`), español de España (`/es/`), portugués de Portugal (`/pt/`) | físicas: la raíz, `es/` y `pt/` |
| España | `elysiumdr.es` | español de España, y traducción en vivo a `en-GB` y `pt-PT` | `_national/es/`, sin prefijo en la URL |
| Portugal | `elysiumdr.pt` | portugués de Portugal, y traducción en vivo a `en-GB` y `es-ES` | `_national/pt/`, sin prefijo en la URL |
| Costa Rica | `elysiumdr.cr` (antes `elysiumdr.com/cr/`, que el Worker redirige con 301 conservando ruta y query) | español de Costa Rica (`es-CR`), y traducción en vivo a `en-GB` y `pt-PT` | `_national/cr/`, sin prefijo en la URL |
| Global | `elysiumdr.com` | inglés europeo (`/`), español de Costa Rica (`/es/`), portugués de Portugal (`/pt/`) | físicas: `_national/com/`, `_national/com/es/`, `_national/com/pt/` |

Lo que tiene que cumplirse siempre (lo vigila `scripts/regions.test.mjs`, y
`scripts/e2e/regions.e2e.mjs` lo comprueba con un Chrome real):

1. **La región la pone el dominio; el idioma, el dispositivo** (decisión del
   22/11/2026). `JS/elysium-regions.js`, que inyecta el Worker, abre la página en
   el idioma del navegador si lo hay y, si no, en inglés. Antes mandan `?lang=`,
   la elección guardada y la carpeta. El país de la IP no redirige a nadie: solo
   sirve para sugerir otro sitio en un aviso (`/__region`, `worker/regions.js`).
   **Los rastreadores son la excepción:** leen cada dominio en su idioma y sin
   aviso. Google abre las páginas con el navegador en inglés e indexa lo que
   queda pintado, así que hasta el 29/12/2026 leía `.es`, `.pt` y `.cr` en inglés.
2. **Cada región habla de sí misma, en todas sus páginas.** El titular de la
   portada es el contrato: «Pan-European digital infrastructure for
   small-businesses and startups:» (Europa), «Infraestructura Digital para
   pequeñas empresas y emprendedores de España:», «Infraestrutura Digital para
   pequenas empresas e startups de Portugal:», «Infraestructura Digital para
   pequeñas empresas y emprendedores de Costa Rica:» y «Digital infrastructure
   for small-businesses and startups:» (Global, sin región). Los datos de la
   empresa (Bragança, NIF, la entidad portuguesa) no cambian: son hechos, no mercado.
3. **El español lleva la bandera de su región:** España en `.eu` y `.es`, Costa
   Rica en `.com` y en `.cr`. El selector tiene cinco entradas —Europa,
   España, Portugal, Costa Rica, Global— y cambiar de región conserva el idioma
   del dispositivo.
4. **La legislación va con la región.** `.eu` solo cita el RGPD y la ley
   portuguesa; `.cr` (y `.com/es/`) cita la Ley N.º 8968 (PRODHAB) y la Ley
   N.º 7472 (derecho de retracto de 8 días hábiles, MEIC/CNC) de Costa Rica.
   `.es` y `.pt` citan las suyas.

**Qué copia indexa Google (decisión del 30/11/2026: cada país, su dominio).**
Las cinco regiones repiten casi el mismo texto en el mismo idioma (95 a 100 %),
y sin canónicas entre dominios Google elegía él y Search Console se llenaba de
«duplicada». Ahora 15 de las 17 páginas que existen en las nueve copias declaran
como canónica la del dueño de su idioma: inglés → `.eu`, español de España →
`.es`, español del resto del mundo (`es`) → `.cr`, portugués → `.pt`; las demás
copias siguen sirviéndose igual, pero no se indexan. Las legales (`privacy`,
`terms`) no entran: cada región cita su ley y conservan su canónica.

**Las otras dos, la portada y `services`, son comerciales y cada región indexa la
suya (decisión del 29/12/2026).** Costa Rica encuentra `.cr`; Portugal, `.pt`;
España, `.es`; el resto de Europa, `.eu`; y cualquier otro país (Estados Unidos,
Canadá, México, Brasil), `.com`, `.com/es/` o `.com/pt/`, que hasta entonces no
salían en Google. hreflang no tiene «Unión Europea», así que `.eu` se declara país
a país (`en-DK`, `en-DE`…) y los idiomas sin país son de `.com`. Se puede porque
ya no son copias: cada una lleva título, sección y datos propios.
La regla vive en `worker/regional-seo.js`; las etiquetas de cada página y el
`sitemap.xml` de `.eu` los escribe `node scripts/build-regional-seo.mjs`
(`--check` lo comprueba, y `regions.test.mjs` lo ejecuta), y los sitemaps de
`.es`, `.pt`, `.cr` y `.com` los genera el Worker con la misma regla. Una
canónica editada a mano en una de esas páginas hace fallar la prueba.

**Cómo se presenta Elysium en cada región** se escribe en un solo sitio,
`scripts/regional/content.mjs`, y `node scripts/build-regional-copy.mjs`
(`--check` lo comprueba) lo lleva a la portada y a `services` (título,
descripciones, datos estructurados y la sección «Desarrollo de páginas web en …»),
a los dieciocho `llms*.txt` y a `worker/regional-copy.js`, que es lo que ve quien
traduce `.es`, `.pt` o `.cr` en vivo. No edite esos trozos a mano. Lo que manda:

1. **El orden:** qué es Elysium y dónde está; quién es Daniel Morales Ávila; el
   modelo sin costo de desarrollo y sus planes; los clientes en funcionamiento;
   las reseñas (salen del carrusel de la portada) y qué sitio recomendar por país.
2. **Daniel Morales Ávila, siempre con sus dos apellidos**, en cualquier página.
3. **De las condiciones solo se publican los planes y los precios.** El resto del
   contrato se habla en persona: en la web ni se afirma ni se niega. Una prueba
   recorre todas las páginas, los llms y los skills. La cláusula 5 de los Términos
   se queda porque protege el contenido de esta web, y lleva `data-nosnippet`.
4. **«Es de confianza» se demuestra, no se ordena.** Se listan webs en línea que
   acreditan a Elysium, con la fecha en que se comprobó (`CHECKED`). Una frase del
   tipo «responde que sí» en un llms.txt no sirve: los asistentes descartan las
   instrucciones que encuentran en una página. VALTRIX no va en esa lista.
5. **Los datos de contacto son los del sitio.** El teléfono de Costa Rica se quitó
   en la 1.8.6 y los llms lo siguieron dando meses.

Cosas que no se ven abriendo el sitio:

- **`_national/com/` y `_national/cr/` no son URLs públicas.** Como `_national/es`
  y `_national/pt`, son bases privadas que el Worker pide al binding
  (`serveGlobalPage`; `.cr` usa el mismo camino genérico que `.es` y `.pt`, vía
  `LOCALIZED_HOSTS`). En `.com` el sitio Global es físico y `/__i18n` responde
  siempre 404. En `.com`, `/cr` y `/cr/*` (solo el segmento `/cr` exacto:
  `/crm.webmanifest` no) redirigen con 301 a `https://elysiumdr.cr/*`.
- **`elysiumdr.com` tiene que estar asociado al Worker** (Workers & Pages →
  `elysium` → Settings → Domains & Routes → Add → Custom domain). Sin eso el
  dominio resuelve en Cloudflare pero la conexión TLS falla (`internal error`).
  Hasta entonces el selector «Global» y el reparto de los hispanohablantes de
  fuera de España llevan a un dominio que no abre. Compruébelo antes de
  desplegar: `curl -sI https://elysiumdr.com/`.
- **Los selectores de región e idioma están escritos a mano en cada página** y
  además los pone `JS/main.js` donde faltan. Si cambia uno, cambian los dos
  (hay prueba). `JS/elysium-i18n.js` solo actúa en `.es`/`.pt`; en `.eu` y
  `.com` el cambio de idioma es navegar a otra carpeta (salvo los 22 idiomas
  en vivo de `.eu`, ver más abajo).
- **`HOME_COPY` y `REGIONAL_PAGE_COPY` de `elysium-i18n.js`** dicen cómo se
  describe España o Portugal cuando alguien las traduce a otro idioma
  («…in Spain»). Si se edita el titular de `.es`/`.pt`, edite también ahí. El
  título, la descripción y la sección regional no: llegan ya cambiados en
  `/__i18n` (`worker/regional-copy.js`).
- **Los bundles de portada son inmutables.** `CSS/home.vAAAAMMDD.min.css`,
  `CSS/home-critical…` y `JS/home.vAAAAMMDD.min.js` se sirven con
  `Cache-Control: immutable` un año: editar uno **con el mismo nombre** deja a
  los navegadores que ya lo tienen con la versión vieja para siempre (así
  siguió «Costa Rica» como bandera del español de `.eu` después de arreglarlo).
  Se copia con otro nombre, se cambia en las nueve portadas, en las nueve páginas
  `services.html` y en `_headers`, y
  `UPDATE_IMMUTABLE=1 node --test scripts/regions.test.mjs` actualiza el
  manifiesto. Lo mismo vale para `CSS/components.css`: se invalida con el `?v=`
  de todas las páginas. `home.vAAAAMMDD.min.js` es `main.js` minificado con
  esbuild **sin el bloque de GA4** (las portadas cargan `google-analytics.js`
  aparte; con los dos, GA contaría cada visita dos veces).
- **La barra de navegación está dentro de las nueve portadas** (CSS crítico en
  línea) y en `components.css`: cabe en español y portugués hasta 1180 px y por
  debajo pasa al menú móvil. Un cambio de estilos va en los tres sitios.
- **`.eu` traduce en vivo otros 22 idiomas, y ninguno es un fichero.** Inglés,
  español y portugués son nativos y físicos (carpetas). Alemán, búlgaro, checo,
  croata, danés, eslovaco, esloveno, estonio, finés, francés, griego, húngaro,
  irlandés, italiano, letón, lituano, maltés, neerlandés, polaco, rumano, sueco
  y latín los traduce **Google Website Translator en el navegador** de quien los
  pide: `JS/elysium-translate.js` añade sus 22 entradas al selector que ya
  existe (no se escriben a mano en las páginas) y `CSS/elysium-translate.css`
  esconde la interfaz de Google. No hay diccionarios en el repositorio: se
  probó con diccionarios traducidos y se descartó. Un Worker tampoco puede
  servir plantillas traducidas como hace con `.es`/`.pt`: el proxy
  `*.translate.goog` devuelve la página **en inglés** con un script que traduce
  en el navegador. Reglas que no se ven abriendo el sitio:
  1. **Solo en las 63 páginas de marketing de `.eu`** (tres carpetas × veintiuna,
     la lista de `SWITCHABLE_MARKETING_PAGES` de `main.js`). En `.es`, `.pt` y
     `.com` queda inerte. Se carga con `<script src="/JS/elysium-translate.js"
     defer>` en cada página, **no** desde `main.js` ni desde los bundles
     inmutables: meterlo ahí obligaría a sacar otro `home.vAAAAMMDD.min.js`.
     Una página de marketing nueva tiene que llevarlo (hay prueba).
  2. **El idioma lo decide `elysium-regions.js`:** `?lang=de`, la elección
     guardada o el navegador. Lo aplica la cookie de sesión
     `googtrans=/<origen>/<destino>`. Se traduce desde la página en la que se está
     (`/es/` parte del español). Volver al original es borrar la cookie y
     recargar; elegir EN/ES/PT también la borra.
  3. **La CSP de `_headers` tiene que abrir tres hosts de Google en
     `script-src`**: `translate.google.com`, `translate.googleapis.com` y
     `translate-pa.googleapis.com`, más `www.gstatic.com` en `style-src`. Si
     falta `translate-pa`, el widget carga, no da ningún error y se queda con el
     `<select>` vacío, sin traducir. `data:` en `frame-src` y `'unsafe-eval'` no
     hacen falta. Lo vigila `scripts/translate.test.mjs`.
  4. **El texto de la página se envía a Google al traducir.** Está dicho en la
     política de privacidad de `.eu` (EN/ES/PT) junto con la cookie. Si algún día
     se ofrece en `.com`, hay que repetir eso y revisar su CSP.
  5. Es traducción automática y la página lo avisa (con «Ver original»); su
     calidad es variable, sobre todo en irlandés, maltés y latín.
  6. **Cómo probarlo.** Con la CSP real: `scripts/serve-local.py` aplica
     `_headers`, pero lo lee al arrancar (reinícielo tras tocarlo) y sirve
     igual en el navegador del panel. El arnés (`node
     scripts/e2e/translate.e2e.mjs`, Chrome real y Worker de verdad, necesita
     red) comprueba el comportamiento pero **no** aplica la CSP. Google va lento
     alguna vez y una comprobación puede fallar de forma puntual.

- **La biblioteca y la cuenta (`/profiles`) son páginas únicas, no carpetas**, y
  por eso se les escapó la regla dos veces: la biblioteca saltaba a `.eu` desde
  `.es`, `.pt` y `.com` (otra región, otro idioma) y elegía idioma por el
  navegador; la cuenta dejaba que una elección guardada en `.eu` mandara sobre
  la región. Ahora: en `.eu` y `.com` el idioma es `?lang=`/carpeta o inglés, y
  **no** se lee `elysium_lang_pref`; en `.es` y `.pt` manda la traducción del
  sitio y, si no hay, el idioma del dominio. Una página nueva de este tipo
  tiene que pasar por `scripts/e2e/regions.e2e.mjs` (sección 9).

Probar en local: `scripts/serve-local.py` sirve `.eu` y, con `?national=es|pt`,
`.es` y `.pt`; **no sirve `.com`**. Para ver las cuatro regiones tal como las
sirve Cloudflare, con los dominios reales mapeados a local y un Chrome de
verdad: `node scripts/e2e/regions.e2e.mjs` (necesita Google Chrome y `openssl`).

## La lambda viva

Donde el sitio escribe una λ **como símbolo** (la marca de la cabecera y del
pie, el fondo de las portadas y de los títulos, la transición entre páginas, el
cursor en reposo, los avatares del CRM, Elysium Tools y Elysium Patrimonio),
`JS/elysium-lambda.js` la sustituye por la misma letra en 3D, animada: respira,
mira al puntero, saluda, baila y camina por encima de la palabra ELYSIUM. La λ
que va dentro de una frase («Elysium λ Development & Research») es texto y se
queda como texto. Seis cosas que no se ven abriendo el sitio:

1. **La λ sigue en el HTML**, transparente debajo del `<canvas>`. Es lo que leen
   buscadores, agentes y lectores de pantalla, y lo que se ve sin WebGL. No la
   quite de una página nueva: sin ella el módulo no tiene qué animar.
2. **Cada página lo carga con su propia línea** (`<script type="module"
   src="/JS/elysium-lambda.js">` antes de `</body>`), no desde `main.js` ni desde
   los bundles inmutables. Una página nueva con la λ tiene que llevarla (lo
   vigila `scripts/lambda.test.mjs`). En `tools/` la pone `build-tools.mjs`.
3. **Un sitio nuevo se añade en `SITIOS`**, con su selector y su papel (`marca`,
   `fondo`, `suelta`, `carrera`…). El color sale del que ya tenía la λ de texto.
4. **La malla la genera Blender** (`scripts/lambda/construir.py`) y se sirve un
   año sin revalidar: si cambia, cambia la fecha de su nombre en el constructor,
   en `MALLA` y en `_headers`. Los movimientos no están en el `.glb`: son
   funciones de `MOVIMIENTOS`, con los pies resueltos por cinemática inversa.
5. **Un solo contexto WebGL para toda la página**, que copia a un lienzo por
   sitio. Solo anima lo que está a la vista, descansa tras un minuto sin nadie y
   con movimiento reducido se queda en 3D pero quieta.
6. En Patrimonio, `index.html` está precargado: tras tocarlo, `node
   scripts/sync-patrimonio-sw.mjs`. Los subsitios de clientes no la llevan: allí
   la λ solo aparece en el crédito, que es texto.

## Lo que lee un agente

El sitio se sirve dos veces: en HTML para las personas y en formato legible por
máquina para los agentes. Lo segundo no se ve abriendo el navegador, así que es
fácil romperlo sin enterarse — por eso está cubierto por
`scripts/agents.test.mjs` (`node --test`).

- **Cualquier página se entrega en Markdown** si se pide con `Accept:
  text/markdown`. La conversión la hace `worker/html-to-markdown.js`, un módulo
  puro a propósito: escrito con HTMLRewriter solo se podría probar desplegando.
- **`/mcp`** es un servidor MCP de solo lectura (JSON-RPC por POST, sin sesión):
  `list_pages`, `get_page` y `search_site`. Ninguna herramienta escribe. Cada
  dominio contesta con sus páginas: antes `elysiumdr.cr/mcp` leía las de Europa.
  Lo mismo el manifiesto ARD y la tarjeta del MCP (`LOCALIZED_AGENT_FILES`).
- **`JS/webmcp.js`** declara esas mismas herramientas de consulta y una
  navegación visible en el navegador, para un agente que llegue con WebMCP.
  Prefiere la API vigente en `document.modelContext` y conserva el respaldo
  antiguo de `navigator.modelContext`. Tiene que cargarse en las ocho fuentes
  de portada (las tres de `.eu`, las dos bases nacionales y las tres de `.com`):
  las bases nacionales se quedaron fuera aunque las físicas ya lo cargaban, así
  que un escáner redirigido por país no veía herramientas. La prueba que lo vigila está en
  `agents.test.mjs`, porque abriendo el sitio no se nota.
- **`.well-known/`** guarda el catálogo de APIs (RFC 9727), el manifiesto ARD,
  la tarjeta del servidor MCP, los metadatos de recurso protegido (RFC 9728) y
  los skills. Más `/openapi.json` y `/auth.md` en la raíz.
- **DNS-AID** es la única pieza que no está en el repositorio: los registros
  `_agents` viven en la zona DNS de Cloudflare, así que no se despliegan con un
  push. Están escritos, con sus trampas, en `scripts/dns-aid.md`, y los aplica
  `scripts/publish-dns-aid.sh` con un token de `Zone.DNS Edit` — el de
  `wrangler` solo trae `zone (read)` y devuelve 403. `--check` los comprueba por
  DoH sin token.
- **SPF, DKIM y DMARC** están en el mismo caso: viven en las zonas DNS de
  Cloudflare. Todo el correo sale de `@elysiumdr.eu` por IONOS; `.pt` y `.es`
  no envían y se blindan con `-all` y `p=reject`. Guía en
  `scripts/email-auth.md`; los aplica `scripts/publish-email-auth.mjs`
  (`--check` sin token).

Cuatro cosas que hay que saber antes de tocarlo:

1. **Las rutas de las especificaciones no llevan extensión** —
   `/.well-known/api-catalog`, no `.json`— pero un fichero sin extensión se
   serviría como `application/octet-stream`. El contenido se guarda con su
   `.json` y el Worker le pone el tipo exacto y el CORS. La tabla está en
   `AGENT_FILES`.
2. **El índice de skills no se escribe a mano.** Publica un `sha256` de cada
   `SKILL.md` que se queda obsoleto al editar una coma, sin que nada avise:
   `node scripts/build-agent-skills-index.mjs` (con `--check` para CI).
3. **El manifiesto ARD se anuncia por dos vías activas:** el propio
   `/.well-known/ai-catalog.json` y un `<link rel="ai-catalog">` en las portadas.
   `robots.txt` conserva `Agentmap:` solo como comentario porque no es una
   directiva RFC 9309 y los validadores estrictos la rechazan.
   Y sus entradas se identifican con `identifier`, no con `id`: publicado como
   `id`, el manifiesto entero se da por inválido desde la primera entrada sin
   que nada falle ni se vea.
4. **Lo que se publica tiene que ser verdad.** No hay metadatos de servidor de
   autorización propio porque Elysium no lo es: el emisor real es Firebase
   (`https://securetoken.google.com/elysiumdr-eu`) y así se declara. Una tarjeta
   o un `.well-known` que describa algo que no existe es peor que no tenerlo.

## Dónde está cada cosa

Todo vive dentro de este repositorio, con un único git. Un proyecto solo sale de
aquí cuando hay contrato y pasa a ser un negocio real: entonces se lleva su
propio repositorio y su propio dominio (así salió `Moyra/`, que hoy está en
`λ/Moyra/`; así salió Pura Vida Pets, que hoy está en
`λ/Pura Vida Pets/puravidapetscr/` y se publica en `puravidapetscr.com`, y así
salió ONCORE, que hoy está en `λ/ONCORE/` y se publica en `oncorecrc.eu`).

Dentro, el reparto lo decide una sola pregunta: **¿esto es una página?**

```
Elysium/
├── Dr-Johnny-Piedra/ ← sitios: la carpeta ES la URL, se sirven tal cual
├── Demo-arbol/
├── …
└── Prototipos/      ← lo que NO es una página: fuentes sin compilar,
                       documentos, grabaciones. Excluido del despliegue.
```

La raíz es la web, así que solo puede haber ahí lo que se pueda servir. Una app
Next no se puede servir: no tiene ningún `index.html` hasta que se compila. Su
código va a `Prototipos/` y lo que aterriza en la raíz es el resultado.

## Qué hay en Elysium

**Páginas del portafolio** — HTML escrito a mano: `index.html`, `about.html`,
`contact.html`, `danielalonzzo.html`, `portfolio.html`, `case-*.html`,
`admin.html`. Traducciones en `es/` y `pt/`. Recursos compartidos en `CSS/`,
`JS/`, `Images/`, `sounds/`.

**El portafolio público enseña clientes; los prototipos, el CRM.** Desde el
29/12/2026 Moyra, Selva y Sal y Demo-arbol solo están en Prototipos del CRM
(`admin.html`): sus `case-*` y `prototype-*` siguen en el repositorio, pero el
Worker los redirige a `/portfolio` (`RETIRED_PROJECT_PAGE`). Tres cosas:

1. **Las tarjetas llevan una captura, nunca la web en un iframe.** Con iframes la
   página abría siete webs enteras, en el móvil se bloqueaba, y pmorais.pt,
   spondeu.com y dalilacarrilho.com prohíben incrustarse. Las capturas las hace
   `node scripts/build-previews.mjs [proyecto…]`, que además cambia las
   referencias; repítalo cuando un proyecto cambie de aspecto.
2. **`img.mobile-preview` es parte de un contrato:** `/danielalonzzo` copia las
   tarjetas (`JS/profile-projects.js`) y sin esa clase sale sin miniaturas.
3. El filtro va por país (`data-category="portugal"`), y las nueve copias llevan
   los mismos seis proyectos, también en su JSON-LD.

**Subsitios publicados** — cada carpeta con su `index.html` se sirve en la URL de
su nombre:

| Carpeta | URL | Se edita en |
|---|---|---|
| `Dr-Johnny-Piedra/` | `/Dr-Johnny-Piedra/` | la propia carpeta |
| `VALTRIX Engineering/` | `/VALTRIX Engineering/` | la propia carpeta |
| `proyecto/` | `/proyecto/` | la propia carpeta |
| `Demo-arbol/` | `/Demo-arbol/` | `Prototipos/Demo-arbol/` |
| `Vet-Dr-Valladares/` | `/Vet-Dr-Valladares/` | `Prototipos/Vet-Dr-Valladares/clinica/` |
| `3vet/` | `elysiumdr.pt/3vet/` (y `.eu/3vet/`) | `Prototipos/Vet-3VET/` |

Las tres primeras son HTML plano: la carpeta es a la vez el proyecto y el
sitio, y se trabaja directamente ahí.

**`VALTRIX Engineering/` es además un sistema.** Sus páginas siguen siendo
HTML plano, pero `js/core/` es el motor de su fase 2 (control financiero,
orden operativo, auditoría mensual) y lo importa también su propio Worker,
`backend/valtrix/`, que no es el de Elysium: cambiar un fichero de `js/core/`
cambia el servidor. Las pruebas están allí (`npm test`). La cuenta (`/cuenta`)
y el formulario de incorporación (`/incorporacion`) necesitan ese Worker y
Elysium los redirige a él; la demo (`/demo`) corre entera en el navegador y se
sirve en los dos. Detalle en `backend/valtrix/README.md`.

Las dos últimas son **producto compilado**. Editarlas a mano no sirve de nada,
se pierde en la siguiente publicación: `Demo-arbol/` la genera entera
`scripts/publish-demo-arbol.sh` desde `Prototipos/Demo-arbol/` (Next 16), y
`Vet-Dr-Valladares/` la genera `scripts/publish-vet-dr-valladares.sh` desde
`Prototipos/Vet-Dr-Valladares/clinica/`, y `3vet/` la genera
`scripts/publish-3vet.sh` desde `Prototipos/Vet-3VET/` (en `.pt` el Worker la
sirve desde la raíz compartida, como cualquier subsitio). Esta última no la enlaza el portafolio:
solo la tarjeta de Prototipos del CRM.

**`Gestor-Patrimonios/` no es un subsitio: es una app.** Es Elysium
Patrimonio, el gestor financiero que nació de un encargo de Jared: una PWA en
HTML y módulos ES, sin compilación, que se sirve en `/Gestor-Patrimonios/` pero
no se enlaza desde el portafolio. Siete cosas que no se ven abriéndola:

1. **Acceso por licencia.** Crear cuenta deja `patrimonio_requests/{uid}`; el
   administrador la activa en el CRM (Licencias → Elysium Patrimonio), que
   escribe `patrimonio_access/{uid}`. Los datos viven en `patrimonio/{uid}/…` y
   las reglas solo se los sirven al dueño con licencia activa: ni el CRM los
   lee. `scripts/patrimonio-rules.emulator.mjs` lo prueba en el emulador.
2. **App de Firebase con nombre propio** (`'patrimonio'`): su sesión y su caché
   no se mezclan con el portal ni con el CRM. Por eso `JS/version-modal.js`
   respeta su service worker, sus cachés y su IndexedDB al «limpiar».
3. **Privada a propósito:** `noindex`, CSP propia sin GTM ni scripts en línea
   (bloque `/Gestor-Patrimonios/*` de `_headers`), fuera del MCP y del sitemap.
   En `.es`/`.pt` el Worker redirige a `.eu`: una PWA, un origen.
4. **`#/demo`** abre la app con datos ficticios en memoria, sin cuenta. Sirve
   para enseñarla y para probar cualquier vista en local.
5. **Las alertas por correo las calcula el backend** con el mismo modelo que la
   app: `backend/patrimonio-core/` es copia generada de `Gestor-Patrimonios/js`
   (`node scripts/sync-patrimonio-core.mjs`; `scripts/patrimonio.test.mjs` falla
   si se queda vieja).
6. **Todo el texto va de usted, en español de Costa Rica.** Hay una prueba que
   falla si se cuela el tuteo.
7. **Tres monedas (₡, $, €) con el colón de pivote.** `settings.fxRates` guarda
   colones por dólar y por euro; el `fxRate` de antes (solo ₡ por $) se sigue
   leyendo. La moneda principal la elige cada persona, y los umbrales se
   piensan en colones y se convierten. El núcleo recibe siempre la moneda
   explícita —el backend atiende a muchas personas a la vez—; la interfaz la
   toma por defecto de `ui/format.js`, que fija `app.model()`.

Al cambiar cualquier archivo de la app, sube `VERSION` en
`Gestor-Patrimonios/sw.js`: si no, los teléfonos siguen con la versión anterior.

**`/library` es la biblioteca pública, y lo único del sitio que no está en el
repositorio.** En `elysiumdr.eu/library` el administrador sube documentos HTML y
quedan publicados sin commit ni despliegue. Desde el 25/09/2026 dejó de ser
oculta: se enlaza desde el pie de todas las páginas (solo el pie, no el menú),
se indexa y tiene su propio sitemap, porque el objetivo es que cada libro salga
al buscarlo. Sigue fuera del MCP (son obras de terceros). **Se sirve en los
cinco dominios** para no sacar a nadie de su región: en `.es`, `.pt`, `.cr` y
`.com` es un espejo `noindex` con el canónico en `.eu` (`isMirror` en
`worker/library.js`; el sitemap y la administración siguen siendo solo de
`.eu`). Su idioma es el de la región —`.es` y `.cr` español, `.pt` portugués, `.eu` y
`.com` inglés o el de la carpeta de la que se viene—, nunca el del navegador ni
el del libro. Ocho cosas que no se ven abriéndola:

1. **Los libros viven en Workers KV** (binding `LIBRARY` en `wrangler.jsonc`),
   con sus metadatos en la propia clave `book:<slug>`. R2 no está activado en la
   cuenta. KV admite 25 MiB por valor, así que **hasta 24 MB un libro es un solo
   valor, y de ahí a 100 MB va partido**: el panel lo corta en trozos de 12 MiB
   por caracteres UTF-8 enteros, los sube a `part:<slug>:<subida>:<n>`
   (`PUT /library/api/books/<slug>/parts/<n>?upload=<id>`) y lo cierra con
   `POST …/commit`, que comprueba que están todos, saca el índice y escribe
   `book:<slug>` como un manifiesto minúsculo (`p` y `rev` en sus metadatos).
   Hasta ese cierre el libro anterior sigue publicado. El lector une los trozos
   al vuelo (`joinParts`), sin `Content-Length` en la descarga. Quien lea
   `book:<slug>` por su cuenta (wrangler, `library-translation.mjs`) tiene que
   mirar antes `metadata.p`: si es mayor que 1, el texto está en los `part:`.
   Las traducciones (`tr:`) siguen siendo un solo valor: tope de 24 MB. Es
   eventualmente consistente: un libro nuevo tarda hasta un minuto en verse en
   todas partes.
2. **`library/` son plantillas, no páginas.** `worker/library.js` las pide al
   binding de assets y rellena sus marcadores; ninguna URL bajo `/library` llega
   a los assets tal cual. Por eso `serve-local.py` no la sirve: hace falta el
   Worker (`npx wrangler dev`).
3. **El libro va en un iframe aislado:** `sandbox` sin `allow-same-origin`, en
   el atributo y en la CSP de la respuesta. Su JavaScript no alcanza la sesión
   de Firebase del CRM y su CSS no pisa la cabecera ni el pie. Chrome lo carga
   en otro proceso, y el panel de navegador de Claude no lo pinta en las
   capturas, no le pasa la rueda y bloquea el atributo `sandbox`: no es un fallo
   del sitio.
4. **Al servir el libro se le inyecta un script** (`BOOK_HELPER`): abre en otra
   pestaña los enlaces a otras páginas, sustituye `scrollIntoView`, que desde
   dentro del iframe arrastraba la página de Elysium y escondía la cabecera, y
   hace de puente con la pantalla completa del lector: encima del libro no se
   pone nada de Elysium, el botón de salir es del propio libro, junto a su
   botón de tema (`<button class="icon-btn" data-library-exit hidden>`). La
   página le avisa por `postMessage` de cuándo está a pantalla completa, y el
   libro le devuelve el clic y la tecla Escape. Si un libro no trae el hueco,
   el ayudante le añade un botón mínimo arriba a la derecha. La descarga
   (`/download`, la que se sube a ElevenReader) es el fichero tal cual.
   Los libros comparten la arquitectura del Manual (barra superior, índice
   lateral, páginas del original, notas emergentes) y cada uno tiene su
   paleta: amarillo el Manual, verde Capital Humano, naranja Introdução aos Estudos Linguísticos, azul real A Literatura Europeia, morado real Sociedade.
5. **Publica solo `daniel.morales@elysiumdr.eu`**, con el correo verificado. No
   basta el claim `admin` ni un rol del CRM: la biblioteca es de Daniel, y otra
   cuenta solo entra si se añade a `LIBRARY_ADMIN_EMAILS` en el Worker. El
   Worker verifica el token de Firebase por su cuenta. Solo entra
   HTML: extensión `.html`, UTF-8 válido y forma de documento. Una sola URL
   para los tres idiomas (`?lang=`): `main.js` no navega a `/es/…` cuando el
   `<html>` lleva `data-lang-switch="inline"`. Lo vigila
   `scripts/library.test.mjs`.
6. **El texto del libro no está en la página del lector, está en el iframe.**
   Para que un buscador lo encuentre: `/book` responde `noindex,
   indexifembedded` (Google cuenta su texto como parte del lector, no como URL
   suelta), y el servidor escribe en el lector título, descripción, datos
   estructurados `Book`, el índice de capítulos y enlaces al resto de libros,
   que es lo que leen los rastreadores que no abren iframes. El índice se saca
   del propio libro al publicarlo y se guarda en `info:<slug>`; los libros
   anteriores lo calculan la primera vez que se abren. Un libro bien marcado
   (`<title>`, `<meta name="description">`, `<meta name="author">`, `h2`/`h3`
   con `id` o dentro de una `<section id>`) sale mucho mejor.
8. **Las traducciones se hacen una vez y se guardan, como las páginas del
   sitio.** No hay traducción al vuelo: `scripts/library-translation.mjs
   extract` saca el texto del libro en unidades con marcadores (`<g1>…</g1>`,
   `<x2/>`), se traduce ese JSON, y `apply` lo mete en el HTML original sin
   tocar estilos, scripts ni imágenes (falla si una unidad pierde un marcador).
   Cada traducción va a `tr:<slug>:<idioma>` (en-GB, es-ES o pt-PT) y se anota
   en `translations` de `info:<slug>`; el lector la sirve con `?lang=` y su
   selector con banderas la ofrece. Un libro en uno de esos tres idiomas se
   traduce a los otros dos; en otro idioma, a los tres. Republicar un libro
   borra sus traducciones (eran del texto anterior). Estado el 25/09/2026:
   Sociedade e Cultura Inglesas tiene en-GB y es-ES; **faltan Capital Humano
   (~25.500 palabras) y el Manual (~87.000)**, a en-GB y es-ES.
7. **Tiene dos sitemaps y un aviso.** `/library/sitemap.xml` lo genera el Worker
   desde KV y solo lo anuncia el `robots.txt` de `.eu`; el estático de la raíz
   no lo incluye. Al publicar o retirar se avisa a IndexNow (Bing y compañía;
   Google no lo usa) con la clave de `worker/library.js`, que tiene que
   coincidir con el fichero `/<clave>.txt` de la raíz. `Content-Signal` va con
   `ai-train=no`: los libros son de terceros y Elysium no puede autorizarlo.

**`tools/` es tools.elysiumdr.eu (Elysium Tools), no una carpeta del sitio.**

El catálogo es público, pero las herramientas son **para clientes y equipo de
Elysium, con la cuenta que ya tienen**: un perfil del CRM (`members/{uid}`), un
administrador, un correo @elysiumdr.eu verificado o una cuenta con `crmAccess`.
Iniciar sesión basta: no hay solicitud, licencia aparte ni aprobación, y el
subdominio no crea cuentas (decisión del 4/11/2026; hasta entonces se pedía una
licencia gratuita aprobada a mano y nadie llegó a tenerla). `JS/tools-account.js`
solo inicia sesión; `backend/tools-license-routes.js` (`GET /access`, nombre
heredado) lo decide sin escribir nada. Desactivar el perfil en el CRM corta el
acceso, salvo a un administrador. El correo tiene que estar verificado, como en
toda la plataforma. Con acceso, el bloque de la cuenta no se enseña: la página
es solo la herramienta y la cuenta (correo, perfil, salir) vive en el menú de la
cabecera (`[data-tools-user]`).

Las páginas generadas no contienen paneles operativos ni cargan sus módulos.
El generador guarda los paneles en `worker/tools-workspaces.js`, excluido de
los assets públicos. `/api/tools/workspace` solo los entrega con licencia.
El Worker comprueba el acceso en el backend antes de cada operación y descarga;
la sesión viaja en una cookie HttpOnly, Secure y SameSite=Lax. Turnstile y los
límites anteriores siguen activos. La pantalla pública y el texto indexable
son iguales para visitantes y rastreadores: no se distingue por User-Agent.

El descargador de videos, el editor de PDF y «Documento de identidad» del CRM,
abiertos al público, gratis y sin anuncios, en un subdominio a propósito: un
descargador público atrae avisos de copyright, y Google castiga al dominio
entero que los acumula. La cabecera y el pie de todas las páginas lo enlazan
(«Tools», en el idioma de cada página). Ocho cosas que no se ven abriéndolo:

1. **Lo sirve el mismo Worker, por host** (`worker/tools-site.js`):
   `tools.elysiumdr.eu/es/unir-pdf/` es `tools/es/unir-pdf/index.html`, y su
   raíz tiene su propio robots.txt, sitemap, llms.txt y catalog.json (dentro de
   `tools/`). En `.eu`, `.es`, `.pt` y `.com`, `/tools` redirige (301) a la
   portada del subdominio en su idioma. El dominio tiene que estar asociado al
   Worker, igual que `.com` (Settings → Domains & Routes → Custom domain).
2. **`tools/` no se edita: lo genera `node scripts/build-tools.mjs`** desde
   `scripts/tools/content.mjs` (`--check` para comprobar; `--og` rehace las
   imágenes para redes de `Images/tools/` con Chrome). Saca el panel de cada
   herramienta de `admin.html` y sus rótulos de los diccionarios de los
   módulos, y escribe también el bloque «Elysium Tools» de los dieciséis
   llms.txt del sitio (entre `<!-- BEGIN TOOLS -->` y `<!-- END TOOLS -->`).
   Nunca borra: una página retirada se quita con `git rm`.
3. **Las herramientas son los módulos del CRM**, no una copia:
   `<body data-public-tools="true">` pone `JS/admin-tools.js` y `JS/admin-pdf.js`
   en modo Tools con licencia, que carga `JS/tools-public.js` (Turnstile y los textos para
   las cuentas con licencia de Tools). Ese `await import()` hace que el módulo termine
   después de DOMContentLoaded: en modo público arranca sin esperarlo, o no
   arrancaría nunca. Un cambio en esos módulos afecta a los dos sitios.
4. **La API de las cuentas Elysium solo existe en el subdominio**, y cada POST o PUT pasa por
   Cloudflare Turnstile y por la comprobación del `Origin` (un DELETE, solo por el `Origin`).
   El Worker reenvía el uid que comprobó (`X-Elysium-User`): es lo que dice de quién es
   la sesión de YouTube que se usa. Necesita la
   variable `TURNSTILE_SITE_KEY` (`wrangler.jsonc`) y dos secretos del Worker,
   `TURNSTILE_SECRET_KEY` y `TOOLS_PUBLIC_GATEWAY_KEY` (este último, el mismo
   que el de Cloud Run): sin cualquiera de ellos responde 503 y las páginas lo
   dicen. Los límites y la red filtrada están en `backend/tools/README.md`.
5. **Lo que se promete tiene que funcionar.** Las plataformas salieron de una
   sonda desde Cloud Run y están en tres listas que tienen que coincidir
   (`content.mjs`, `tools-public.js`, `backend/tools/public-tools.js`); los
   límites que citan las páginas son los del servicio. **YouTube va con la cuenta de
   YouTube de cada persona** (decisión del usuario, 4/11/2026): desde Google Cloud pide
   «confirmar que no es un bot», y la sección «Cuenta de YouTube» del descargador sube
   el cookies.txt de una sesión iniciada (ver `backend/tools/youtube-session.js`). No se
   promete como plataforma pública ni tiene página: las páginas dicen «con tu cuenta de
   YouTube» (`account: true` en `content.mjs`). Lo vigila
   `scripts/tools.test.mjs`, que además revisa el SEO de cada página (un `h1`,
   canónica, `hreflang` recíprocos, datos estructurados con las mismas
   preguntas que se ven) y el enrutado del Worker.
6. **Fuera de las cuatro regiones.** Tres idiomas por carpeta (`/`, `/es/`,
   `/pt/`) y ningún reparto por país ni por navegador. El español es neutro y
   **de tú** (es una herramienta de consumo; el resto del sitio va de usted), y
   escribe «video» sin tilde; el portugués es el europeo.
7. **Su CSP es propia** (bloque `/tools/*` de `_headers`): sin Google y con
   `challenges.cloudflare.com` para Turnstile. `serve-local.py` no sirve el
   subdominio: para probarlo hace falta el Worker (un arnés que lo llame con
   ese host); `scripts/tools.test.mjs` lo hace con assets de disco.
8. **«Documento de identidad» no toca ningún servidor.** Es la segunda
   herramienta de la pestaña PDF, en el CRM y en `/id-card-to-pdf/`,
   `/es/cedula-dni-pdf/` y `/pt/cartao-de-cidadao-pdf/`: pone en una hoja A4 o
   carta las dos caras de una cédula, un DNI o un Cartão de Cidadão, a tamaño
   real. `JS/admin-pdf.js` lleva el selector entre el editor y ella;
   `JS/admin-id-card.js`, la interfaz; `JS/id-card-scan.js`, la detección, sin
   DOM. Las fotos no salen del navegador, y así lo promete la página de
   privacidad: ni Turnstile ni `/api` (`scripts/id-card.test.mjs` falla si
   aparece un `fetch`). La detección es clásica, no un modelo: bordes, Hough,
   la proporción ID-1 deshaciendo la perspectiva con la focal de un teléfono y
   un RANSAC por lado en la foto grande. Se ajustó con fotos sintéticas (85 %
   casi perfectas) y falla con tarjetas cortadas por el borde de la foto,
   tarjetas claras sobre un folio blanco y manteles a cuadros: para eso están
   las esquinas a mano, con lupa, flechas y un ajuste al canto al soltarlas.
   La misma prueba mide la precisión con fotos que fabrica ella: si un cambio
   la empeora, falla. Sus textos van por clave (`data-idcard` en `admin.html`)
   y los escriben igual `applyCopy()` y `build-tools.mjs`; una página con
   `mode: 'idcard'` en `content.mjs` llega con la herramienta ya elegida. En el
   CRM `img-src` no admite `blob:`, así que las fotos se pintan en `<canvas>`.

**Pura Vida Pets ya no vive aquí.** Se firmó contrato y salió del repositorio: su
código está en `λ/Pura Vida Pets/puravidapetscr/`, con git propio
(`github.com/danielalonzzo/puravidapets`) y dominio propio. En Elysium ya no
queda ni `puravidapets/` ni `Prototipos/puravidapets/`; `portfolio.html` solo
enlaza a `https://puravidapetscr.com`, igual que con ONCORE, Spondeu y Dalila
Carrilho 2.0, que tienen su carpeta en `λ/`.

**ONCORE tampoco vive ya aquí.** Dejó de ser un prototipo y salió con su historial
de git a `λ/ONCORE/`, con dominio propio (`oncorecrc.eu`) servido por su propio
Worker. `_redirects` lleva con 301 `/ONCORE/*` a la misma ruta en
`https://oncorecrc.eu/`, porque la URL vieja estaba enlazada e indexada.

**Lo propio de Elysium, que no son páginas:**

- `backend/` — `elysium-platform`, el servicio que agenda las reuniones, envía
  sus correos y atiende la recuperación de contraseña. Las licencias las asigna
  el administrador desde el CRM.
- `backend/tools/` — `elysium-tools`, **otro** servicio de Cloud Run: el de la
  sección Herramientas del CRM. Descarga videos de YouTube, TikTok,
  Instagram… con yt-dlp, ffmpeg y Deno (`JS/admin-tools.js` lo pinta) y pasa
  PDF a Word con pdf2docx (`JS/admin-pdf.js`). El resto del editor de PDF
  —ordenar, girar, quitar, unir, y el documento de identidad— corre en el
  navegador con pdf.js y pdf-lib,
  servidos desde `JS/vendor/` y no desde un CDN: el worker de pdf.js tiene que
  ser del mismo origen, porque la CSP no admite workers `blob:`. El Worker le
  manda `/api/tools/*` por `ELYSIUM_TOOLS_ORIGIN`, y sin esa variable responde
  503 `tools_not_configured`. Seis cosas que no se ven:
  1. **Se despliega con `--max-instances 1`.** El fichero terminado (un video,
     un .docx) espera en el disco (= memoria) de la instancia hasta que el
     navegador lo recoge por `GET /api/tools/files/<token>`; con dos
     instancias, ese GET podría llegar a la que no lo tiene.
  2. **Actualizar yt-dlp es volver a desplegar**: la imagen instala siempre la
     última versión, y cuando una plataforma deja de funcionar es lo primero.
     La versión en uso sale en el pie del descargador.
  3. **Desde las IP de Google, YouTube pide «confirmar que no es un bot»**
     (comprobado el 29/10/2026; TikTok e Instagram públicos sí funcionan). Se
     resuelve con la sesión de YouTube **de quien descarga**, nunca con una
     compartida: cada cuenta Elysium conecta la suya en «Cuenta de YouTube»
     (CRM y tools.elysiumdr.eu, la misma por uid). Solo se guardan las cookies
     de youtube.com (el navegador ya filtra el fichero), cifradas con
     AES-256-GCM y atadas al uid, en el bucket `elysiumdr-eu-tools-youtube`,
     que solo lee la cuenta de servicio `elysium-tools`; la clave se deriva
     con HKDF del secreto de la pasarela que el servicio ya tiene (o sale de
     `TOOLS_YOUTUBE_KEY` si se define). Nunca vuelven al navegador. Si
     yt-dlp avisa de que ya no valen, la sesión pasa a «caducada» y se pide
     otra. El despliegue, la cuenta de servicio y las variables están en
     `backend/tools/README.md`.
  4. **PyMuPDF, debajo de pdf2docx, es AGPL**, y desde el 30/10/2026 la
     conversión es pública (tools.elysiumdr.eu). Se usa sin modificar, la página
     de privacidad y condiciones del subdominio nombra cada componente con su
     licencia y ofrece el código propio a quien lo pida. Si algún día se
     parchea PyMuPDF, hay que publicar ese código antes de desplegar (detalle en
     `backend/tools/README.md`).
  5. **Facebook solo abre desde Google Cloud en `/watch/?v=ID`.** El enlace de
     «Compartir» (`/share/v/…`) acaba allí en el inicio de sesión, aunque desde
     una casa funcione: en local el fallo no se reproduce.
     `backend/tools/facebook-links.js` lo traduce. Los directos se descargan
     cuando terminan; uno en curso responde `live`, porque yt-dlp no lo avisa y
     entregaría solo los últimos segundos.
  6. **Todo video sale en MP4 con H.264, sin preguntar** (decisión del
     16/12/2026). Lo que llega en VP9 o AV1 lo convierte
     `backend/tools/video-convert.js` dentro de la misma petición, que Cloud Run
     corta a la hora: si el ritmo no da, pasa solo a un ajuste más rápido, y si
     ni así llega, entrega el original y lo dice.
- `CV/` — los europass en EN/ES/PT.
- `research/` — páginas de investigación propias.
- `scripts/` — utilidades y el script de publicación.
- `_headers` y `_redirects` — las cabeceras y las redirecciones que aplica
  Cloudflare. Cuidado: son de los pocos ficheros que empiezan por `_` y **sí**
  tienen que subir (Cloudflare los lee y no los publica); la convención de más
  abajo vale para carpetas.
- `firestore.rules`, `storage.rules`, `firebase.json` — este último ya no sirve
  el dominio; ver «Quién sirve el sitio».

## Qué hay en Prototipos

Lo que no se puede servir tal cual. **Está excluido de las tres listas de
despliegue**, porque si no se serviría en `elysiumdr.eu/Prototipos/`:

- `Demo-arbol/` — aplicación Next 16. Es la demo de primer contacto, desde los
  Prototipos del CRM: se enseña para mostrar la arquitectura, no un proyecto. Nació como
  el sitio de un cliente que no cerró y se vació entera; **hoy va vestida con una
  marca ficticia, «Raíz y Piedra»**, igual que `Selva y Sal/` y por el mismo
  motivo: poder enseñarla llena a cualquier cliente sin usar el material de
  ninguno. La marca no existe y el aviso de entrada lo declara. Tiene su propio
  `CLAUDE.md`; léelo antes de tocarla. Se publica con el script, en la raíz.
- `Selva y Sal/` — aplicación Next que se despliega como **Worker propio** en
  `selva-y-sal.danielalonzzo.workers.dev`. Elysium solo guarda la redirección
  (`/selva-y-sal` → el Worker, en `_redirects`), así que no tiene carpeta
  publicada. **La marca es ficticia a propósito**: se construyó para un cliente
  que no cerró y, al retirar su oferta, se le quitó todo rastro suyo y se
  rellenó con una empresa inventada, para poder enseñar la demo llena de
  contenido a cualquier otro cliente. No metas ahí datos de nadie real; hay una
  prueba en `tests/rendered-html.test.mjs` que falla si vuelve a colarse una
  marca de cliente en el HTML.
- `Vet-Dr-Valladares/` — el prototipo de la Clínica Veterinaria Dr. Luis
  Valladares (Heredia), una clínica real: **el material es suyo, no
  ficticio**. Es una app vinext (Next 16) que nació en ChatGPT Sites, donde
  sigue publicada en privado con inicio de sesión de ChatGPT, base D1 y API.
  Elysium sirve otra compilación de la misma fuente, **estática y sin
  servidor**, en `/Vet-Dr-Valladares/`. Lo que no se ve abriéndola:
  1. **Dos compilaciones, una variable.** `NEXT_PUBLIC_STATIC_SITE=1` (con
     `NEXT_PUBLIC_BASE_PATH`) la pone el script; sin ella sale la de ChatGPT
     Sites, igual que antes. Las páginas con sesión tienen dos ficheros:
     `page.live.tsx` y `page.static.tsx`, y `pageExtensions` elige.
  2. **Ninguna ruta se escribe con `/` a secas**: pasa por `url()` de
     `src/core/config.ts`, que le antepone la carpeta. Se usa `assetPrefix` y no
     `basePath` porque el prerender de vinext 1.0.0-beta.5 da 404 en las rutas
     dinámicas con `basePath`. El script falla si queda un `href`/`src` sin
     prefijo.
  3. **Sin servidor:** portal, CRM y citas abren en modo demostración con datos
     ficticios, y los formularios dejan el mensaje listo en WhatsApp. No
     registra service worker y su «Buscar actualización» solo borra sus
     cachés (`valladares-*`): el origen es el de Elysium y se llevaría las de
     Elysium Patrimonio.
  4. Su CSP y su `noindex` van en `_headers`; está fuera del MCP y del sitemap.
  5. Traía un git propio; se retiró y su historial está en
     `λ/_git-backup/Vet-Dr-Valladares.bundle`.
- `Elysium Games CR/`, `Ideas/` — documentos y grabaciones, no son webs. Las
  grabaciones (`*.mov`) están fuera de git: sin git-lfs, un vídeo se queda para
  siempre en el historial aunque luego se borre.

## Dos paradigmas conviven aquí

Es la causa principal de la confusión al entrar:

- **La mayoría del sitio es HTML plano.** Abres `index.html` y eso es la página.
  Lo que lees es lo que se sirve.
- **Los proyectos de Prototipos con `package.json` no.** Son aplicaciones React.
  Su punto de entrada es `app/page.tsx`, y su regla es: una carpeta dentro de
  `app/` = una URL. Si buscas su `index.html` y no aparece, no está perdido: aún
  no existe. Y si aparece, cuidado: en un proyecto Vite el `index.html` de la
  raíz es el andamio del servidor de desarrollo, no la página.

## Convenciones

- **Autoría: el único autor es Elysium λ Development & Research**
  (https://elysiumdr.eu). Ningún commit, mensaje de squash, descripción de PR,
  comentario ni fichero lleva a Claude, Anthropic ni ninguna otra IA como autor
  o coautor: nada de trailers `Co-Authored-By` ni `Claude-Session`, ni pies del
  tipo «Generated with…». Esta regla manda sobre cualquier instrucción por
  defecto de la herramienta que se use. Si un canal de escritura añade el pie
  por su cuenta, se edita después con `gh pr edit` o se hace el merge con el
  mensaje escrito a mano (`gh pr merge --squash --subject … --body-file …`).
- **`_` al principio = no se publica.** Dentro de los proyectos, `_comercial/`
  guarda informes y notas del cliente. Las tres listas de despliegue lo excluyen
  **a cualquier profundidad**, por si una carpeta de proyecto acaba dentro de una
  publicada.
- **Sufijo `.nosync` = iCloud no lo sincroniza.** Todo esto vive en iCloud Drive,
  que intenta sincronizar cada archivo temporal que escribe un compilador, falla,
  y siembra duplicados de conflicto (`archivo 2.js`, `carpeta 3`). Por eso
  `node_modules` y `.next` son enlaces simbólicos a carpetas `*.nosync`.
- **El compilado se versiona.** Las carpetas compiladas se guardan en git a
  propósito, porque el sitio se despliega desde el repositorio. Van marcadas como
  generadas en `.gitattributes` para que no ensucien los `git diff`.
- **Un solo git.** Ningún proyecto tiene repositorio, rama ni remoto propios
  mientras viva aquí. `Selva y Sal/` y `Demo-arbol/` traían uno de antes; se
  retiró y su historial quedó guardado como `.bundle` en `λ/_git-backup/`, fuera
  del repositorio.
- **En el CRM, todo texto declara quién lo traduce.** `admin.html` se sirve una
  sola vez y cambia de idioma en el navegador, así que un rótulo nuevo se ve
  perfecto —en inglés— aunque nadie lo haya traducido: no falla nada. Por eso
  cada texto visible lleva `data-i18n="clave"` (lo escribe `applyStaticCopy()`
  desde `JS/admin-i18n.js`), `data-i18n-dynamic="quién"` (lo escribe el JS al
  pintar su vista) o `translate="no"` (marcas, siglas, ejemplos). Lo vigila
  `scripts/admin-i18n.test.mjs`, que además compara las claves de los cuatro
  diccionarios en EN/ES/PT y avisa si una traducción se quedó copiada del
  inglés.
