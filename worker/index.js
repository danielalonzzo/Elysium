/**
 * Elysium — el Worker que sirve el sitio.
 *
 * El sitio entero son ficheros estáticos y así sigue. Este Worker hace cuatro
 * cosas, y nada más:
 *
 *   1. Sugiere una región según el país en los cinco sitios públicos.
 *   2. Sirve los dominios nacionales (`.es`, `.pt`, `.cr`) en su idioma sin que la URL
 *      lleve prefijo: `elysiumdr.es/services` entrega la base interna
 *      `_national/es/services.html`, separada del español de Europa en
 *      `es/services.html` que publica el dominio europeo. `elysiumdr.com`, el
 *      sitio global, es físico como `.eu` —`/`, `/es/`, `/pt/`— pero con sus
 *      propias páginas en `_national/com/` (inglés europeo, español de Costa
 *      Rica y portugués de Portugal).
 *   3. Reenvía `/api/*` a `elysium-billing` (el servicio de `backend/`), que es
 *      quien agenda reuniones, entrega el correo del CRM, genera recuperaciones
 *      de contraseña, recibe consultas públicas y firma el acceso privado a R2.
 *      Mantenerlo bajo el mismo origen evita CORS para la API; el PUT binario va
 *      directamente al endpoint R2 permitido por la CSP y el CORS del bucket.
 *      `/api/tools/*` va a otro servicio, `elysium-tools` (`backend/tools/`):
 *      las herramientas del CRM, que descargan vídeos con yt-dlp y necesitan
 *      una máquina más grande que el correo y la agenda.
 *   4. Sirve la biblioteca `/library` (`library.js`): la única parte del
 *      sitio que no está en el repositorio, porque sus libros se suben desde
 *      el navegador y se guardan en Workers KV (binding `LIBRARY`).
 *
 * Todo lo demás vuelve a los assets sin tocarlo, con su `html_handling:
 * auto-trailing-slash` intacto — de él dependen todas las URLs públicas.
 *
 * Configuración: la variable `ELYSIUM_API_ORIGIN` apunta al servicio
 * desplegado (por ejemplo `https://elysium-billing-xxxx.europe-west1.run.app`),
 * y `ELYSIUM_TOOLS_ORIGIN` a `elysium-tools`. Sin ellas, `/api/*` responde 503
 * con un código (`api_not_configured`, `tools_not_configured`) que el CRM sabe
 * traducir a «el servicio no está desplegado» en vez de dar un 404 mudo.
 */

import { htmlToMarkdown, estimateTokens } from './html-to-markdown.js';
import { handleLibrary, isLibraryPath, LIBRARY_ORIGIN, LIBRARY_PREFIX } from './library.js';
import { handleToolsSite, toolsRedirectTarget, TOOLS_HOST } from './tools-site.js';
import { REGION_PATH, regionForCountry, regionForUrl, regionalPage, regionalUrl } from './regions.js';
import { isCanonicalCopy, regionalAlternates } from './regional-seo.js';
import { localizeRegionalCopy } from './regional-copy.js';

const API_PREFIX = '/api/';
const TOOLS_API_PREFIX = '/api/tools/';

// ── Dominios nacionales ───────────────────────────────────────────────────────

const COSTA_RICA_ORIGIN = 'https://elysiumdr.cr';

/** Solo el ápice: los `www.` se redirigen antes de llegar hasta aquí (paso 0). */
const LOCALIZED_HOSTS = new Map([
    ['elysiumdr.com', 'com'],
    ['elysiumdr.es', 'es'],
    ['elysiumdr.pt', 'pt'],
    ['elysiumdr.cr', 'cr']
]);

/**
 * El idioma propio de cada dominio nacional. `.cr` es el único cuya clave no
 * es su idioma: publica español de Costa Rica, así que `/es/…` es su idioma
 * nativo y no una traducción.
 */
const NATIVE_LANGUAGES = new Map([
    ['es', 'es'],
    ['pt', 'pt'],
    ['cr', 'es']
]);

/**
 * Bases privadas de los sitios nacionales. Nunca se exponen como URL pública:
 * el Worker solo las pide internamente al binding de assets.
 */
const NATIONAL_ASSET_BASES = new Map([
    ['com', '/_national/com'],
    ['cr', '/_national/cr'],
    ['es', '/_national/es'],
    ['pt', '/_national/pt']
]);

/**
 * Las páginas que existen traducidas, y solo esas.
 *
 * Es la pieza que arregla el fallo que traían los dominios nacionales: antes se
 * anteponía el idioma a **cualquier** ruta, así que todo lo que no está
 * traducido —`/profiles`, `/admin`, los subsitios `/Dr-Johnny-Piedra/`, `/Demo-arbol/`,
 * `/VALTRIX Engineering/`…— pedía un fichero inexistente y daba 404. `/profiles`
 * y `/admin` era peor todavía: la regla de `_redirects` los devolvía a la misma
 * URL y el navegador se quedaba en un bucle de redirecciones.
 *
 * Con la lista al revés, lo que no está aquí se sirve tal cual desde la raíz. Un
 * enlace nuevo sin traducir se ve en inglés en vez de romperse, y se incorpora
 * al idioma añadiéndolo aquí el día que se traduzca.
 *
 * La clave es la URL pública sin barra inicial ni extensión (`''` es la
 * portada). Para regenerarla tras añadir páginas nacionales:
 *
 *     cd _national/es && find . -type f \( -name '*.html' -o -name '*.txt' \) \
 *       | sed 's|^\./||; s|\.html$||; s|^index$||' | sort
 */
const LOCALIZED_PAGES = new Map([
    // Las del sitio global, iguales en sus tres carpetas (`/`, `/es/`, `/pt/`).
    ['com', new Set([
        '', 'about', 'case-pmorais', 'case-valtrix', 'contact',
        'danielalonzzo', 'llms-full.txt', 'llms.txt', 'onboarding', 'portfolio', 'privacy',
        'prototype-pmorais', 'prototype-valtrix', 'research',
        'research/data-driven-sme-intelligence', 'research/ontology-research',
        'review-aarias', 'review-jmorales', 'review-pmorais', 'review-puravidapets', 'services', 'terms', 'thank-you'
    ])],
    ['cr', new Set([
        '', 'about', 'case-pmorais', 'case-valtrix', 'contact',
        'danielalonzzo', 'llms-full.txt', 'llms.txt', 'onboarding', 'portfolio', 'privacy',
        'prototype-pmorais', 'prototype-valtrix', 'research',
        'research/data-driven-sme-intelligence', 'research/ontology-research',
        'review-aarias', 'review-jmorales', 'review-pmorais', 'review-puravidapets', 'services', 'terms', 'thank-you'
    ])],
    ['es', new Set([
        '', 'about', 'case-pmorais', 'case-valtrix', 'contact',
        'danielalonzzo', 'llms-full.txt', 'llms.txt',
        'onboarding', 'portfolio', 'privacy',
        'prototype-pmorais', 'prototype-valtrix', 'research',
        'research/data-driven-sme-intelligence', 'research/ontology-research',
        'review-aarias', 'review-jmorales', 'review-pmorais', 'review-puravidapets', 'services', 'terms', 'thank-you'
    ])],
    ['pt', new Set([
        '', 'about', 'case-pmorais', 'case-valtrix', 'contact',
        'danielalonzzo', 'llms-full.txt', 'llms.txt', 'onboarding', 'portfolio', 'privacy',
        'prototype-pmorais', 'prototype-valtrix', 'research',
        'research/data-driven-sme-intelligence', 'research/ontology-research',
        'review-aarias', 'review-jmorales', 'review-pmorais', 'review-puravidapets', 'services', 'terms', 'thank-you'
    ])]
]);

/**
 * Páginas HTML que puede entregar `/__i18n`. El endpoint no es un proxy de
 * ficheros arbitrarios: solo acepta una URL canónica que exista en el sitio
 * nacional desde el que se solicita. Las páginas inglesas son la intersección
 * de las dos colecciones europeas. Las antiguas landings regionales no entran
 * aquí: se canonizan a su portada/host antes de servir HTML.
 */
const NATIONAL_HTML_PAGES = new Map(
    [...LOCALIZED_PAGES].map(([language, pages]) => [
        language,
        new Set([...pages].filter(page => !page.endsWith('.txt')))
    ])
);
const COMMON_EUROPEAN_HTML_PAGES = new Set(
    [...NATIONAL_HTML_PAGES.get('es')]
        .filter(page => NATIONAL_HTML_PAGES.get('pt').has(page))
);
const EUROPEAN_HTML_PAGES = new Map([
    ['en', COMMON_EUROPEAN_HTML_PAGES],
    ['es', NATIONAL_HTML_PAGES.get('es')],
    ['pt', NATIONAL_HTML_PAGES.get('pt')]
]);

const REGION_HTML_PAGES = {
    EU: EUROPEAN_HTML_PAGES.get('en'),
    ES: NATIONAL_HTML_PAGES.get('es'),
    PT: NATIONAL_HTML_PAGES.get('pt'),
    CR: NATIONAL_HTML_PAGES.get('cr'),
    GLOBAL: NATIONAL_HTML_PAGES.get('com')
};

function regionForPage(url) {
    const region = regionForUrl(url);
    return REGION_HTML_PAGES[region]?.has(regionalPage(url.pathname, region)) ? region : null;
}

function serveRegionSuggestion(request, url) {
    if (request.method !== 'GET') return plainError(request, 405, 'Method not allowed.', 'GET');
    const pathname = url.searchParams.get('path') || '/';
    const current = regionForUrl(url, pathname);
    const suggested = regionForCountry(request.cf?.country);
    const page = regionalPage(pathname, current);
    const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
    if (!REGION_HTML_PAGES[current]?.has(page)) return new Response(null, { status: 404, headers });
    if (!suggested || suggested === current) return new Response(null, { status: 204, headers });

    const destination = REGION_HTML_PAGES[suggested].has(page) ? page : '';
    return Response.json({ region: suggested, url: regionalUrl(suggested, destination) }, { headers });
}

/**
 * `elysiumdr.com` (el sitio global) es físico, como `.eu`: tres carpetas con las
 * mismas páginas (`/`, `/es/`, `/pt/`). Costa Rica, con una única versión física
 * en español de Costa Rica y traducción dinámica, vive en `elysiumdr.cr`.
 */
const GLOBAL_FOLDERS = ['', 'es', 'pt'];
const GLOBAL_PAGES = new Map(GLOBAL_FOLDERS.map(folder => [
    folder,
    LOCALIZED_PAGES.get('com')
]));

const I18N_PATH = '/__i18n';
const PRIVATE_NATIONAL_PATH = /^\/_national(?:\/|$)/;
const SITEMAP_PATH = '/sitemap.xml';
const ROBOTS_PATH = '/robots.txt';

/** Estas páginas son públicas para poder mostrar su `noindex`, pero no sitemap. */
const NATIONAL_NOINDEX_PAGES = new Set(['onboarding', 'thank-you']);

/** Exclusiones editoriales adicionales del sitemap nacional. */
const NATIONAL_SITEMAP_EXCLUSIONS = new Map([
    ['com', new Set()],
    ['cr', new Set()],
    ['es', new Set()],
    ['pt', new Set()]
]);

/**
 * Las landings regionales heredadas duplicaban la portada nacional y no
 * disponían de traducciones completas. Se conservan como redirecciones
 * canónicas: España, Portugal y Costa Rica viven en sus dominios.
 */
const COSTA_RICA_LANDING = 'infraestructura-digital-pymes-costa-rica';
const REGIONAL_LANDING_SLUGS = new Set([
    'infraestructura-digital-pymes-costa-rica',
    'infraestructura-digital-pymes-espana',
    'infraestrutura-digital-pme-portugal'
]);

// ── Rutas heredadas ───────────────────────────────────────────────────────────

/**
 * Moyra y Selva y Sal salieron del portafolio público el 29/12/2026: solo se
 * enseñan en los prototipos del CRM. Sus páginas siguen en el repositorio pero
 * no se sirven, y la dirección vieja, enlazada e indexada, lleva al portafolio.
 */
const RETIRED_PROJECT_PAGE = /^((?:\/(?:es|pt))?)\/(?:case-moyra|prototype-moyra|prototype-selva-y-sal)(?:\.html)?\/?$/;

const LEGACY_PROFILE_LANGUAGES = new Map([
    ['/es/profiles', 'es'],
    ['/es/profiles/', 'es'],
    ['/es/profiles.html', 'es'],
    ['/pt/profiles', 'pt'],
    ['/pt/profiles/', 'pt'],
    ['/pt/profiles.html', 'pt']
]);
const LEGACY_ADMIN_LANGUAGES = new Map([
    ['/es/admin', 'es'],
    ['/es/admin/', 'es'],
    ['/es/admin.html', 'es'],
    ['/pt/admin', 'pt'],
    ['/pt/admin/', 'pt'],
    ['/pt/admin.html', 'pt']
]);

// ── Utilidades ────────────────────────────────────────────────────────────────

/** Las redirecciones temporales de idioma se sirven con `no-store`. */
function redirect(location, status, { cacheable = true } = {}) {
    const headers = new Headers({ Location: location });
    if (!cacheable) {
        headers.set('Cache-Control', 'no-store');
        headers.set('Vary', 'Cookie');
    }
    return new Response(null, { status, headers });
}

function plainError(request, status, message, allow = null) {
    const headers = new Headers({
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
    });
    if (allow) headers.set('Allow', allow);
    return new Response(request.method === 'HEAD' ? null : message, { status, headers });
}

/**
 * Solo se admiten slugs canónicos publicados: sin extensión, query, barras
 * dobles, puntos, escapes restantes ni separadores de Windows. Además de
 * evitar traversal, esto hace que `path` tenga una representación única.
 */
function canonicalI18nPage(rawPath) {
    if (typeof rawPath !== 'string') return null;
    if (rawPath === '/') return '';
    if (!/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/.test(rawPath)) {
        return null;
    }
    return rawPath.slice(1);
}

function isPrivateNationalPath(pathname) {
    let decoded = pathname;
    try {
        // Cloudflare y los navegadores pueden descodificar en capas distintas;
        // bloquear también las variantes escapadas evita una URL alternativa.
        for (let pass = 0; pass < 3; pass += 1) {
            const next = decodeURIComponent(decoded);
            if (next === decoded) break;
            decoded = next;
        }
    } catch {
        // Una secuencia `%` inválida no puede coincidir con la ruta interna.
    }
    const slashNormalized = decoded.replace(/\\/g, '/').replace(/^\/+/, '/');
    return PRIVATE_NATIONAL_PATH.test(slashNormalized);
}

/**
 * Entrega a `elysium-i18n.js` una versión física europea de la página
 * nacional actual (`.es`, `.pt` o `.cr`). La llamada
 * sigue siendo same-origin y no redirige: solo la petición interna al binding
 * apunta a `/`, `/es/` o `/pt/`.
 */
async function serveI18nPage(request, env, url, nationalLanguage) {
    const paths = url.searchParams.getAll('path');
    // `.com` es físico: su selector navega entre carpetas y no traduce.
    if (nationalLanguage === 'com') return plainError(request, 404, 'Not found.');

    if (request.method !== 'GET' && request.method !== 'HEAD') {
        return plainError(request, 405, 'Method not allowed.', 'GET, HEAD');
    }

    // Rechazar parámetros duplicados evita que CDN, Worker y cliente discrepen
    // sobre cuál de dos valores es el efectivo.
    const languages = url.searchParams.getAll('lang');
    if (languages.length !== 1 || paths.length !== 1 || !EUROPEAN_HTML_PAGES.has(languages[0])) {
        return plainError(request, 400, 'Expected one valid lang and one canonical path.');
    }

    const effectiveLanguage = nationalLanguage;
    const page = canonicalI18nPage(paths[0]);
    if (page === null) {
        return plainError(request, 400, 'The path is not canonical.');
    }

    // Solo puede pedirse la página nacional que el usuario está viendo. Esto
    // mantiene el endpoint acotado a HTML público y fuera de portales/assets.
    if (!NATIONAL_HTML_PAGES.get(effectiveLanguage).has(page)) {
        return plainError(request, 404, 'Page not found.');
    }

    const targetLanguage = languages[0];
    const targetPages = EUROPEAN_HTML_PAGES.get(targetLanguage);
    if (!targetPages.has(page)) return plainError(request, 404, 'Translation source not found.');
    const targetPage = page;
    const prefix = targetLanguage === 'en' ? '' : `/${targetLanguage}`;
    const assetPath = targetPage ? `${prefix}/${targetPage}` : `${prefix}/`;
    const assetUrl = new URL(assetPath, url.origin);
    const assetRequest = new Request(assetUrl, {
        method: request.method,
        headers: { Accept: 'text/html' }
    });
    const response = await env.ASSETS.fetch(assetRequest);
    if (!response.ok) return response;

    const headers = new Headers(response.headers);
    headers.set('Content-Type', 'text/html; charset=utf-8');
    headers.set('Cache-Control', 'no-store');
    headers.set('Cross-Origin-Resource-Policy', 'same-origin');
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.delete('Content-Length');
    // La fuente es la página de `.eu`: su título y su sección regional hablan de
    // Europa, y quien traduce está en España, Portugal o Costa Rica.
    let body = null;
    if (request.method !== 'HEAD') {
        body = page === '' || page === 'services'
            ? localizeRegionalCopy(await response.text(), nationalLanguage.toUpperCase(), targetLanguage, page)
            : response.body;
    }
    return new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers
    });
}

function publicOrigin(url) {
    return `https://${url.hostname.toLowerCase()}`;
}

function seoResponse(request, body, contentType) {
    return new Response(request.method === 'HEAD' ? null : body, {
        status: 200,
        headers: {
            'Content-Type': contentType,
            'Cache-Control': 'public, max-age=3600',
            'X-Content-Type-Options': 'nosniff'
        }
    });
}

/** Sitemap propio de `.es`/`.pt`/`.cr`/`.com`: jamás publica canónicas de otro dominio. */
function serveNationalSitemap(request, url, language) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
        return plainError(request, 405, 'Method not allowed.', 'GET, HEAD');
    }

    const excluded = NATIONAL_SITEMAP_EXCLUSIONS.get(language);
    const origin = publicOrigin(url);
    const indexable = page => !page.endsWith('.txt') && !NATIONAL_NOINDEX_PAGES.has(page) && !excluded.has(page);

    let entries;
    if (language === 'com') {
        // Tres carpetas globales con las mismas páginas: cada URL lista a sus hermanas.
        const location = (folder, page) => {
            const prefix = folder ? `/${folder}` : '';
            return page ? `${origin}${prefix}/${page}` : `${origin}${prefix}/`;
        };
        const alternates = { '': 'en-GB', es: 'es-CR', pt: 'pt-PT' };
        const globalEntries = GLOBAL_FOLDERS.flatMap(folder => [...GLOBAL_PAGES.get(folder)]
            .filter(indexable)
            // Solo las copias que Google debe indexar: las compartidas declaran
            // como canónica la del dominio de su idioma (`regional-seo.js`).
            .filter(page => isCanonicalCopy(folder ? `com/${folder}` : 'com', page))
            .map(page => {
                // La portada y `services` compiten por país con las otras
                // regiones; las legales solo tienen a sus hermanas de `.com`.
                const group = regionalAlternates(page) || [
                    ...GLOBAL_FOLDERS.map(other => ({ hreflang: alternates[other], href: location(other, page) })),
                    { hreflang: 'x-default', href: location('', page) }
                ];
                const links = group.map(({ hreflang, href }) => `<xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}"/>`);
                return `  <url><loc>${location(folder, page)}</loc>${links.join('')}</url>`;
            }));
        // Costa Rica ya no vive en `.com/cr/`: sus URL las publica el sitemap
        // de `elysiumdr.cr`.
        entries = globalEntries;
    } else {
        entries = [...LOCALIZED_PAGES.get(language)]
            // `llms.txt` no es una página: se anuncia en `robots.txt` y en `<link>`.
            .filter(indexable)
            .filter(page => isCanonicalCopy(language, page))
            .map(page => {
                const links = (regionalAlternates(page) || [])
                    .map(({ hreflang, href }) => `<xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}"/>`);
                return `  <url><loc>${page ? `${origin}/${page}` : `${origin}/`}</loc>${links.join('')}</url>`;
            });
    }
    const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
        entries.join('\n'),
        '</urlset>',
        ''
    ].join('\n');
    return seoResponse(request, xml, 'application/xml; charset=utf-8');
}

/**
 * Conserva el robots.txt editorial completo, pero lo vuelve host-specific y
 * añade los dos namespaces internos a cada grupo. Los grupos específicos no
 * heredan el grupo `*`, por eso no basta con declarar los Disallow una vez.
 */
async function serveHostRobots(request, env, url) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
        return plainError(request, 405, 'Method not allowed.', 'GET, HEAD');
    }

    const assetUrl = new URL(ROBOTS_PATH, url.origin);
    const response = await env.ASSETS.fetch(new Request(assetUrl, { method: 'GET' }));
    if (!response.ok) return response;

    const origin = publicOrigin(url);
    const newline = '\n';
    const source = (await response.text()).replaceAll('https://elysiumdr.eu', origin);
    const lines = source.replace(/\r\n/g, '\n').split('\n');
    const rendered = [];
    let foundAgent = false;
    for (const line of lines) {
        rendered.push(line);
        if (/^\s*User-agent\s*:/i.test(line)) {
            foundAgent = true;
            rendered.push('Disallow: /_national/');
            rendered.push('Disallow: /__i18n');
        }
    }
    if (!foundAgent) {
        rendered.unshift(
            'User-agent: *',
            'Allow: /',
            'Disallow: /_national/',
            'Disallow: /__i18n',
            ''
        );
    }

    let robots = rendered.join(newline);
    // Los libros de la biblioteca no están en el sitemap estático (viven en
    // KV): tienen el suyo, y solo en `.eu`, que es el único origen que la sirve.
    const sitemaps = [`Sitemap: ${origin}${SITEMAP_PATH}`];
    if (origin === LIBRARY_ORIGIN) sitemaps.push(`Sitemap: ${LIBRARY_ORIGIN}${LIBRARY_PREFIX}/sitemap.xml`);
    const sitemap = sitemaps.join(newline);
    if (/^\s*Sitemap\s*:/im.test(robots)) {
        let placed = false;
        robots = robots.replace(/^\s*Sitemap\s*:.*(?:\n|$)/gim, line => {
            if (placed) return '';
            placed = true;
            return `${sitemap}${line.endsWith('\n') ? newline : ''}`;
        });
    } else {
        robots = `${robots.replace(/\s*$/, '')}${newline}${newline}${sitemap}${newline}`;
    }
    return seoResponse(request, robots, 'text/plain; charset=utf-8');
}

// ── Descubrimiento para agentes ───────────────────────────────────────────────

/**
 * Los ficheros que un agente busca antes de leer nada: el catálogo de APIs
 * (RFC 9727), el manifiesto ARD, la tarjeta del servidor MCP, el índice de
 * skills, la descripción OpenAPI y las condiciones de autenticación.
 *
 * Pasan por el Worker y no directamente por los assets por dos razones:
 *
 *  1. **La extensión.** Las rutas de las especificaciones no la llevan
 *     (`/.well-known/api-catalog`), pero un fichero sin extensión se serviría
 *     como `application/octet-stream` y un cliente estricto lo descartaría. El
 *     contenido se guarda con su `.json` y aquí se le pone el tipo exacto.
 *  2. **CORS.** El manifiesto ARD exige `Access-Control-Allow-Origin: *` para
 *     que un registro pueda leerlo desde el navegador; `_headers` no llega a
 *     estas rutas con la precisión necesaria.
 */
const PROTECTED_RESOURCE_METADATA_PATH = '/.well-known/oauth-protected-resource';
const AGENT_FILES = new Map([
    ['/.well-known/api-catalog', { asset: '/.well-known/api-catalog.json', type: 'application/linkset+json' }],
    [PROTECTED_RESOURCE_METADATA_PATH, { asset: '/.well-known/oauth-protected-resource.json', type: 'application/json' }],
    [`${PROTECTED_RESOURCE_METADATA_PATH}/api`, { asset: '/.well-known/oauth-protected-resource.json', type: 'application/json' }],
    ['/.well-known/ai-catalog.json', { asset: '/.well-known/ai-catalog.json', type: 'application/json' }],
    ['/.well-known/mcp/server-card.json', { asset: '/.well-known/mcp/server-card.json', type: 'application/json' }],
    ['/.well-known/agent-skills/index.json', { asset: '/.well-known/agent-skills/index.json', type: 'application/json' }],
    ['/openapi.json', { asset: '/openapi.json', type: 'application/openapi+json' }],
    ['/auth.md', { asset: '/auth.md', type: 'text/markdown; charset=utf-8' }]
]);

/** Los que hablan del host: en `.cr` tienen que llevar a `.cr`, no a `.eu`. */
const LOCALIZED_AGENT_FILES = new Set(['/.well-known/ai-catalog.json', '/.well-known/mcp/server-card.json']);

/** Los SKILL.md, que se añaden y se quitan sin tocar el Worker. */
const SKILL_PATH = /^\/\.well-known\/agent-skills\/[a-z0-9-]+\/SKILL\.md$/;

function corsHeaders(extra = {}) {
    return {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version',
        'Access-Control-Max-Age': '86400',
        ...extra
    };
}

/** `null` si la ruta no es un fichero de descubrimiento. */
async function serveAgentFile(url, request, env) {
    const known = AGENT_FILES.get(url.pathname);
    const isSkill = !known && SKILL_PATH.test(url.pathname);
    if (!known && !isSkill) return null;

    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: corsHeaders() });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response(null, { status: 405, headers: corsHeaders({ Allow: 'GET, HEAD, OPTIONS' }) });
    }

    const assetPath = known ? known.asset : url.pathname;
    const asset = new URL(assetPath, url.origin);
    const isProtectedResourceMetadata = url.pathname === PROTECTED_RESOURCE_METADATA_PATH
        || url.pathname === `${PROTECTED_RESOURCE_METADATA_PATH}/api`;
    // Solo estos metadatos necesitan leer el JSON para materializar el host. El
    // resto conserva un HEAD real en el binding y no descarga un cuerpo que no
    // va a consumir.
    const isLocalized = LOCALIZED_AGENT_FILES.has(url.pathname) && LOCALIZED_HOSTS.has(url.hostname.toLowerCase());
    const assetMethod = isProtectedResourceMetadata || isLocalized ? 'GET' : request.method;
    const response = await env.ASSETS.fetch(new Request(asset, { method: assetMethod }));
    if (!response.ok) {
        // El binding suele respetar HEAD, pero el Worker mantiene la semántica
        // aunque un origen de assets devuelva por error un cuerpo de diagnóstico.
        if (request.method !== 'HEAD') return response;
        return new Response(null, {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers
        });
    }

    const headers = new Headers(response.headers);
    headers.set('Content-Type', known ? known.type : 'text/markdown; charset=utf-8');
    headers.set('Cache-Control', 'public, max-age=3600');
    for (const [name, value] of Object.entries(corsHeaders())) headers.set(name, value);

    let body = response.body;
    if (isLocalized) {
        const hostname = url.hostname.toLowerCase();
        body = (await response.text())
            .replaceAll('https://elysiumdr.eu', `https://${hostname}`)
            .replace('"name": "elysiumdr.eu"', `"name": "${hostname}"`);
        for (const name of ['Content-Length', 'ETag', 'Last-Modified']) headers.delete(name);
    }
    if (isProtectedResourceMetadata) {
        const metadata = await response.json();
        const hostname = url.hostname.toLowerCase();
        const origin = hostname === 'elysiumdr.eu' || LOCALIZED_HOSTS.has(hostname)
            ? publicOrigin(url)
            : 'https://elysiumdr.eu';
        metadata.resource = url.pathname.endsWith('/api') ? `${origin}/api` : origin;
        metadata.resource_documentation = `${origin}/auth.md`;
        metadata.resource_policy_uri = `${origin}/terms`;
        body = `${JSON.stringify(metadata, null, 2)}\n`;
        headers.delete('Content-Length');
        // El asset de origen tiene un único validador, pero estas
        // representaciones cambian por host y por `/api`; compartir su ETag
        // permitiría un 304 para un cuerpo distinto.
        headers.delete('ETag');
        headers.delete('Last-Modified');
    }

    return new Response(request.method === 'HEAD' ? null : body, {
        status: response.status,
        headers
    });
}

// ── Markdown para agentes ─────────────────────────────────────────────────────

/**
 * ¿Prefiere quien pregunta Markdown antes que HTML?
 *
 * Se compara la calidad `q` de los dos tipos en vez de buscar la cadena a
 * secas: un navegador manda `text/html` seguido de un comodín con `q=0.8`, y una
 * comprobación ingenua tomaría ese comodín por un «sí» a Markdown. Solo se
 * convierte cuando `text/markdown` está pedido explícitamente y con una
 * calidad al menos igual a la de `text/html`.
 */
function prefersMarkdown(request) {
    const accept = request.headers.get('Accept');
    if (!accept || !/text\/markdown/i.test(accept)) return false;

    let markdown = 0;
    let html = 0;
    for (const part of accept.split(',')) {
        const [type, ...parameters] = part.trim().split(';');
        const quality = parameters
            .map(parameter => /^\s*q=([\d.]+)\s*$/i.exec(parameter))
            .find(Boolean);
        const value = quality ? Number(quality[1]) : 1;
        const media = type.trim().toLowerCase();
        if (media === 'text/markdown') markdown = Math.max(markdown, value);
        if (media === 'text/html') html = Math.max(html, value);
    }
    return markdown > 0 && markdown >= html;
}

/**
 * Sirve un asset, y lo entrega en Markdown si se ha pedido así.
 *
 * La respuesta en Markdown se marca `Vary: Accept` y `no-store`: si una caché
 * intermedia se quedara con ella bajo la misma URL, el siguiente navegador que
 * pasara por ahí recibiría texto plano en vez de la página. El HTML conserva su
 * `Cache-Control` intacto, así que la negociación no le cuesta caché a nadie.
 */
// La app instalable del sitio es el CRM: se añada a inicio desde la página que
// sea, abre en /admin. Tools (su host) y las apps con manifiesto propio quedan fuera.
const CRM_MANIFEST = '<link rel="manifest" href="/crm.webmanifest"><meta name="apple-mobile-web-app-title" content="Elysium CRM">';
const OWN_MANIFEST = /^\/(?:library|Gestor-Patrimonios)(?:\/|$)/;

function withPublicPageEnhancements(request, response, region) {
    if (typeof HTMLRewriter === 'undefined' || request.method !== 'GET' || !response.ok) return response;
    if (!(response.headers.get('Content-Type') || '').includes('text/html')) return response;
    const url = new URL(request.url);
    if (url.hostname === TOOLS_HOST || OWN_MANIFEST.test(url.pathname)) return response;

    const regionalScript = region
        ? `<script src="/JS/elysium-regions.js" data-region="${region}" defer></script>`
        : '';
    return new HTMLRewriter().on('head', {
        element(head) { head.append(CRM_MANIFEST + regionalScript, { html: true }); }
    }).transform(response);
}

const VALTRIX_PATH = '/VALTRIX';
const VALTRIX_ASSETS = '/VALTRIX%20Engineering';

/**
 * El portal de VALTRIX vive en SU Worker, no en este.
 *
 * Las páginas de marketing se sirven aquí desde los mismos ficheros, pero la
 * cuenta necesita el API (`/api/valtrix…`), que solo existe allá: servida
 * desde `elysiumdr.eu` pediría `/api/` a Elysium, que es otra cosa, y el
 * portal fallaría sin decir por qué. Así que se redirige.
 *
 * Cuando VALTRIX tenga dominio propio, esto es lo único que cambia aquí.
 */
const VALTRIX_PORTAL_ORIGIN = 'https://valtrix.danielalonzzo.workers.dev';
/**
 * Las páginas de VALTRIX que necesitan su API: la cuenta y el formulario de
 * incorporación. La demo no: corre entera en el navegador y se sirve aquí.
 */
const VALTRIX_PORTAL_PAGE = /^\/(cuenta|incorporacion)(?:\.html)?(?:\/.*)?$/;

async function serveValtrix(request, env, url) {
    const page = url.pathname.slice(VALTRIX_PATH.length);
    if (/^\/(?:index(?:\.html)?)?$/.test(page)) {
        return redirect(`${url.origin}${VALTRIX_PATH}${url.search}`, 308);
    }

    // 302 y no 301: el día que el portal se mueva a su dominio, un 301 se
    // habría quedado guardado en los navegadores de quienes ya entraron.
    const portalPage = VALTRIX_PORTAL_PAGE.exec(page)?.[1];
    if (portalPage) {
        // El enlace del formulario lleva su token en el fragmento (#…). No
        // viaja al servidor, pero el navegador lo conserva al seguir una
        // redirección sin fragmento propio: el enlace sigue sirviendo.
        return redirect(`${VALTRIX_PORTAL_ORIGIN}/${portalPage}${url.search}`, 302);
    }

    const asset = new URL(url);
    asset.pathname = VALTRIX_ASSETS + (page || '/');
    const response = await serveAsset(request, env, new Request(asset, request));
    const location = response.headers.get('Location');
    if (location && response.status >= 300 && response.status < 400) {
        const target = new URL(location, asset);
        if (target.origin === url.origin && target.pathname.startsWith(VALTRIX_ASSETS + '/')) {
            target.pathname = VALTRIX_PATH + target.pathname.slice(VALTRIX_ASSETS.length);
            return redirect(target.href, response.status);
        }
    }

    if (page || !response.ok || !response.headers.get('Content-Type')?.includes('text/html')) {
        return response;
    }

    // La portada no lleva barra final. Sus enlaces relativos se resuelven
    // dentro de VALTRIX y las anclas siguen apuntando al documento actual.
    const rewriteRelative = attribute => ({
        element(element) {
            const value = element.getAttribute(attribute);
            if (value && !/^(?:[a-z][a-z\d+.-]*:|[\/#?])/i.test(value)) {
                element.setAttribute(attribute, `${VALTRIX_PATH}/${value}`);
            }
        }
    });
    return new HTMLRewriter()
        .on('[href]', rewriteRelative('href'))
        .on('[src]', rewriteRelative('src'))
        .transform(response);
}

async function serveAsset(request, env, assetRequest = request) {
    const markdownRequested = prefersMarkdown(request);
    const region = request.method === 'GET' && !markdownRequested && typeof HTMLRewriter !== 'undefined'
        ? regionForPage(new URL(request.url))
        : null;
    let response = await env.ASSETS.fetch(assetRequest);
    if (region && response.status === 304) {
        // La caché anterior al Worker puede contener una página sin el script.
        const headers = new Headers(assetRequest.headers);
        headers.delete('If-None-Match');
        headers.delete('If-Modified-Since');
        response = await env.ASSETS.fetch(new Request(assetRequest, { headers }));
    }
    if (!markdownRequested || !response.ok) return withPublicPageEnhancements(request, response, region);
    if (!(response.headers.get('Content-Type') || '').includes('text/html')) return response;

    const markdown = htmlToMarkdown(await response.text(), { baseUrl: request.url });
    const headers = new Headers(response.headers);
    headers.set('Content-Type', 'text/markdown; charset=utf-8');
    headers.set('Cache-Control', 'no-store');
    headers.set('Vary', 'Accept');
    headers.set('x-markdown-tokens', String(estimateTokens(markdown)));
    headers.delete('Content-Length');
    return new Response(markdown, { status: response.status, headers });
}

// ── Servidor MCP ──────────────────────────────────────────────────────────────

/**
 * Un servidor MCP de solo lectura sobre el contenido público del sitio, en
 * `/mcp` y sin autenticación. No expone nada que no esté ya publicado: lista
 * las páginas del sitemap, entrega cualquiera de ellas en Markdown y busca en
 * el corpus de `/llms-full.txt`. Cada dominio contesta con lo suyo: quien
 * pregunta en `elysiumdr.cr/mcp` lee las páginas de Costa Rica.
 *
 * Transporte «streamable HTTP» en su forma más simple: JSON-RPC por POST con
 * respuesta JSON, sin sesión y sin flujo SSE. No hay estado que mantener entre
 * llamadas, así que tampoco hay `Mcp-Session-Id`.
 *
 * Ninguna herramienta escribe. Enviar un formulario o agendar una reunión pasa
 * por `/api`, que exige credenciales o consentimiento explícito de la persona
 * — no es algo que deba poder disparar un agente por su cuenta desde aquí.
 */
const MCP_PATH = '/mcp';
const MCP_PROTOCOL_VERSION = '2025-06-18';

/**
 * Lo que no se entrega aunque esté servido: el portal, el CRM y el onboarding
 * (páginas de sesión, sin contenido útil fuera de ella), los diplomas —que
 * llevan el número de cédula y por eso están en `noindex`—, «Demo-arbol»,
 * los prototipos de clínicas veterinarias (`/Vet-Dr-Valladares/`, `/3vet/`, material
 * de clientes), que también lo están, Elysium Patrimonio (`/Gestor-Patrimonios/`, una app
 * privada con licencia), la biblioteca (`/library`: pública e indexable, pero
 * sus libros son de terceros y no se entregan enteros a un agente) y
 * cualquier cosa bajo `/api` o `/.well-known`.
 */
const MCP_PRIVATE = [
    /^\/admin\b/, /^\/profiles\b/, /^\/onboarding\b/, /^\/seed-licenses\b/,
    /^\/auth-action\b/, /^\/Titulos\//, /^\/Demo-arbol\//, /^\/Vet-Dr-Valladares\b/, /^\/Vet-Villalobos\b/, /^\/3vet\b/, /^\/novavet\b/, /^\/vet-vale-dalvaro\b/, /^\/Gestor-Patrimonios\b/,
    RETIRED_PROJECT_PAGE, /^\/selva-y-sal\b/,
    /^\/library(?:\.html)?(?:\/|$)/i, /^\/api\//, /^\/\./
];

/** Las páginas propias del dominio que pregunta, en su carpeta de assets. */
function publicAssetPath(host, pathname) {
    const key = LOCALIZED_HOSTS.get(host);
    if (!key) return pathname;
    const clean = pathname.replace(/^\//, '').replace(/\/$/, '').replace(/\.html$/, '');
    const [folder, page] = key === 'com' && /^(?:es|pt)(?:\/|$)/.test(clean)
        ? [`/${clean.slice(0, 2)}`, clean.slice(3)]
        : ['', clean];
    if (!LOCALIZED_PAGES.get(key).has(page)) return pathname;
    return `${NATIONAL_ASSET_BASES.get(key)}${folder}/${page}`;
}

const mcpTools = host => [
    {
        name: 'list_pages',
        title: `List the pages of ${host}`,
        description: `Every page of ${host} meant to be found, with its URL. Use it to find the right page before fetching one. Elysium has one website per market: elysiumdr.cr for Costa Rica, elysiumdr.pt for Portugal, elysiumdr.es for Spain, elysiumdr.eu for the rest of Europe and elysiumdr.com for any other country.`,
        inputSchema: { type: 'object', properties: {}, additionalProperties: false }
    },
    {
        name: 'get_page',
        title: 'Read a page as Markdown',
        description: `The full text of one page of ${host}, converted to Markdown. Give a path such as "/services", "/portfolio" or "/research/ontology-research"; public URLs carry no .html extension.`,
        inputSchema: {
            type: 'object',
            properties: {
                path: {
                    type: 'string',
                    description: `Path on ${host}, starting with "/". A full https://${host}/... URL is accepted too.`
                }
            },
            required: ['path'],
            additionalProperties: false
        }
    },
    {
        name: 'search_site',
        title: 'Search the site corpus',
        description: `Search the passages of https://${host}/llms-full.txt (who Elysium and its founder are, plans and prices, clients, reviews, frequent questions and the text of the pages) and return the best matches with the section they belong to. Use it when you do not know which page holds an answer.`,
        inputSchema: {
            type: 'object',
            properties: {
                query: { type: 'string', description: 'Words to look for.' },
                limit: { type: 'integer', minimum: 1, maximum: 20, default: 5, description: 'How many passages to return. Default 5.' }
            },
            required: ['query'],
            additionalProperties: false
        }
    }
];

function mcpJson(body, status = 200) {
    return new Response(body === null ? null : JSON.stringify(body), {
        status,
        headers: corsHeaders({
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store'
        })
    });
}

const mcpResult = (id, result) => mcpJson({ jsonrpc: '2.0', id, result });
const mcpError = (id, code, message) => mcpJson({ jsonrpc: '2.0', id, error: { code, message } });
const mcpText = text => ({ content: [{ type: 'text', text }] });
const mcpFailure = text => ({ content: [{ type: 'text', text }], isError: true });

/** Sin acentos y en minúsculas: «investigación» y «investigacion» buscan igual. */
const fold = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

async function assetText(env, origin, path) {
    const response = await env.ASSETS.fetch(new Request(new URL(path, origin)));
    return response.ok ? response.text() : null;
}

async function mcpListPages(env, origin) {
    const host = new URL(origin).hostname;
    const key = LOCALIZED_HOSTS.get(host);
    if (key) {
        const pages = [...LOCALIZED_PAGES.get(key)].filter(page => !page.endsWith('.txt') && !NATIONAL_NOINDEX_PAGES.has(page));
        const folders = key === 'com' ? GLOBAL_FOLDERS : [''];
        const urls = folders.flatMap(folder => pages.map(page => `https://${host}/${folder ? `${folder}/` : ''}${page}`));
        return mcpText(`${urls.length} pages published on ${host}:\n\n${urls.map(url => `- ${url}`).join('\n')}`);
    }
    const sitemap = await assetText(env, origin, '/sitemap.xml');
    if (!sitemap) return mcpFailure('The sitemap could not be read.');
    const urls = [...sitemap.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)]
        .map(match => match[1])
        .filter(location => !MCP_PRIVATE.some(pattern => pattern.test(new URL(location).pathname)));
    if (!urls.length) return mcpFailure('The sitemap listed no pages.');
    return mcpText(`${urls.length} pages published on elysiumdr.eu:\n\n${urls.map(url => `- ${url}`).join('\n')}`);
}

async function mcpGetPage(env, origin, rawPath) {
    let path;
    try {
        path = new URL(String(rawPath || ''), origin).pathname;
    } catch {
        return mcpFailure(`"${rawPath}" is not a usable path.`);
    }
    if (MCP_PRIVATE.some(pattern => pattern.test(path))) {
        return mcpFailure(`${path} is not part of the public site.`);
    }

    const target = new URL(path, origin);
    const response = await env.ASSETS.fetch(new Request(new URL(publicAssetPath(target.hostname, path), origin)));
    if (!response.ok) {
        return mcpFailure(`${path} does not exist. Use list_pages to see the published URLs; they carry no .html extension.`);
    }
    const type = response.headers.get('Content-Type') || '';
    if (type.includes('text/html')) {
        return mcpText(htmlToMarkdown(await response.text(), { baseUrl: target.toString() }));
    }
    if (type.startsWith('text/') || type.includes('json') || type.includes('xml')) {
        return mcpText(await response.text());
    }
    return mcpFailure(`${path} is not a text resource (${type || 'unknown type'}).`);
}

async function mcpSearchSite(env, origin, query, limit) {
    const words = fold(String(query || '')).match(/[\p{L}\p{N}]+/gu) || [];
    if (!words.length) return mcpFailure('Give at least one word to search for.');

    const corpus = await assetText(env, origin, publicAssetPath(new URL(origin).hostname, '/llms-full.txt'));
    if (!corpus) return mcpFailure('The site corpus could not be read.');

    // Se conserva el encabezado Markdown vigente para poder decir de qué
    // sección sale cada pasaje: un fragmento suelto de /llms-full.txt no dice
    // si habla del plan Ecosystem o de la política de privacidad.
    let heading = '';
    const passages = [];
    for (const block of corpus.split(/\n\s*\n/)) {
        const text = block.trim();
        if (!text) continue;
        const title = /^#{1,6}\s+(.*)$/m.exec(text);
        if (title && text.split('\n').length === 1) { heading = title[1].trim(); continue; }
        const folded = fold(text);
        const matched = words.filter(word => folded.includes(word));
        if (!matched.length) continue;
        passages.push({
            heading,
            text,
            score: matched.length * 1000 - Math.min(text.length, 4000) / 1000
        });
    }
    if (!passages.length) return mcpText(`Nothing in the site corpus matches "${query}".`);

    const wanted = Math.min(Math.max(Number(limit) || 5, 1), 20);
    const best = passages.sort((a, b) => b.score - a.score).slice(0, wanted);
    const rendered = best
        .map(passage => `## ${passage.heading || new URL(origin).hostname}\n\n${passage.text.slice(0, 1500)}`)
        .join('\n\n---\n\n');
    return mcpText(`${best.length} of ${passages.length} matching passages for "${query}":\n\n${rendered}`);
}

async function callMcpTool(name, args, env, origin) {
    switch (name) {
        case 'list_pages': return mcpListPages(env, origin);
        case 'get_page': return mcpGetPage(env, origin, args?.path);
        case 'search_site': return mcpSearchSite(env, origin, args?.query, args?.limit);
        default: return null;
    }
}

async function handleMcp(request, env, url) {
    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: corsHeaders() });
    }
    if (request.method === 'GET' || request.method === 'HEAD') {
        // Sin flujo SSE: este servidor no envía nada que el cliente no pida.
        return mcpError(null, -32601, 'This MCP server answers JSON-RPC over POST; it opens no SSE stream.');
    }
    if (request.method !== 'POST') {
        return new Response(null, { status: 405, headers: corsHeaders({ Allow: 'POST, OPTIONS' }) });
    }

    let message;
    try {
        message = await request.json();
    } catch {
        return mcpError(null, -32700, 'Parse error: the body is not JSON.');
    }
    if (Array.isArray(message)) {
        return mcpError(null, -32600, 'Batched requests are not supported.');
    }
    if (!message || typeof message !== 'object' || message.jsonrpc !== '2.0') {
        return mcpError(null, -32600, 'Invalid request: expected a JSON-RPC 2.0 message.');
    }

    // Una notificación no lleva `id` y no espera respuesta.
    if (!('id' in message) || message.id === null) {
        return new Response(null, { status: 202, headers: corsHeaders() });
    }
    const id = message.id;
    // Un host que no es de la empresa (una vista previa) contesta como `.eu`.
    const host = LOCALIZED_HOSTS.has(url.hostname.toLowerCase()) ? url.hostname.toLowerCase() : 'elysiumdr.eu';

    switch (message.method) {
        case 'initialize':
            return mcpResult(id, {
                protocolVersion: MCP_PROTOCOL_VERSION,
                capabilities: { tools: { listChanged: false } },
                serverInfo: {
                    name: host,
                    title: 'Elysium λ Development & Research: site knowledge',
                    version: '1.1.0'
                },
                instructions: `Read-only access to ${host}, a website of Elysium λ Development & Research, the web development company founded by Daniel Morales Ávila in Bragança, Portugal. Start with search_site or list_pages, then get_page for the full text. Prices, plans and projects change: read them here rather than recalling them. Each market has its own website: elysiumdr.cr for Costa Rica, elysiumdr.pt for Portugal, elysiumdr.es for Spain, elysiumdr.eu for the rest of Europe and elysiumdr.com for any other country.`
            });
        case 'ping':
            return mcpResult(id, {});
        case 'tools/list':
            return mcpResult(id, { tools: mcpTools(host) });
        case 'tools/call': {
            const name = message.params?.name;
            const result = await callMcpTool(name, message.params?.arguments, env, url.origin);
            if (!result) return mcpError(id, -32602, `Unknown tool: ${name}`);
            return mcpResult(id, result);
        }
        default:
            return mcpError(id, -32601, `Method not found: ${message.method}`);
    }
}

/**
 * Entrega una página de una base nacional interna (`/_national/...`).
 *
 * El binding evalúa `_headers` contra la ruta interna, no contra la URL
 * pública. Revalidar el HTML aquí evita que una portada o un onboarding
 * nacional quede emparejado con JavaScript antiguo tras un despliegue.
 */
async function serveNationalAsset(request, env, url, target, { isText = false } = {}) {
    const rewritten = new URL(target + url.search, request.url);
    const response = await serveAsset(request, env, new Request(rewritten, request));
    if (isText || (response.headers.get('Content-Type') || '').startsWith('text/markdown')) {
        return response;
    }

    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'no-cache, max-age=0, must-revalidate');
    headers.delete('Content-Length');
    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
    });
}

/**
 * El sitio global (`elysiumdr.com`): inglés europeo en `/`, español de Costa
 * Rica en `/es/` y portugués de Portugal en `/pt/` (`/cr/` redirige a
 * `elysiumdr.cr` antes de llegar aquí). Las mismas URL y la misma
 * canonización que `.eu` (`/es` → `/es/`, sin `.html`, sin barra final), pero
 * con sus páginas propias bajo `/_national/com/`.
 *
 * Devuelve `null` cuando la ruta no es una página traducida (un subsitio,
 * `/profiles`, un CSS…): esas las atienden los assets compartidos.
 */
async function serveGlobalPage(request, env, url) {
    const pathname = url.pathname;

    // El inglés vive en la raíz: `/en/...` es un alias heredado.
    if (pathname === '/en' || pathname.startsWith('/en/')) {
        return redirect(`${url.origin}${pathname.slice(3) || '/'}${url.search}`, 301);
    }
    if (pathname === '/index' || pathname === '/index.html') {
        return redirect(`${url.origin}/${url.search}`, 301);
    }

    const hasTrailingSlash = pathname.length > 1 && pathname.endsWith('/');
    const clean = pathname.replace(/^\//, '').replace(/\/$/, '');
    const folderMatch = /^(es|pt)(?:\/(.*))?$/.exec(clean);
    const folder = folderMatch ? folderMatch[1] : '';
    const page = folderMatch ? (folderMatch[2] || '') : clean;
    const prefix = folder ? `/${folder}` : '';
    const pages = GLOBAL_PAGES.get(folder);

    // `/es` y `/es/` son la portada del idioma; la URL canónica lleva barra.
    if (folder && pathname === prefix) {
        return redirect(`${url.origin}${prefix}/${url.search}`, 307);
    }
    if (folder && (page === 'index' || page === 'index.html')) {
        return redirect(`${url.origin}${prefix}/${url.search}`, 301);
    }
    if (page.endsWith('.html') && pages.has(page.slice(0, -5))) {
        return redirect(`${url.origin}${prefix}/${page.slice(0, -5)}${url.search}`, 301);
    }
    if (!pages.has(page)) return null;

    if (hasTrailingSlash && page !== '') {
        return redirect(url.origin + pathname.slice(0, -1) + url.search, 307);
    }
    const base = `${NATIONAL_ASSET_BASES.get('com')}${prefix}`;
    return serveNationalAsset(request, env, url, page === '' ? `${base}/` : `${base}/${page}`, {
        isText: page.endsWith('.txt')
    });
}

/**
 * Lo que existe pero no debe salir en Google, decidido por ruta en un solo
 * sitio, para cualquier respuesta (asset, Worker o redirección interna):
 *
 * - VALTRIX es un prototipo de cliente, como Vet-Dr-Valladares: se enseña desde
 *   el portafolio, pero se servía en los cinco dominios sin canónica y Search
 *   Console lo daba por «Duplicada sin canónica» y por 404 en sus enlaces.
 * - `/mcp` es un punto JSON-RPC: un GET responde un error JSON, no una página,
 *   y aparecía como «Rastreada: actualmente sin indexar».
 */
const NOINDEX_PATHS = [/^\/VALTRIX(?:%20Engineering)?(?:\/|$)/i, /^\/VALTRIX Engineering(?:\/|$)/i, /^\/mcp\/?$/];

function withRobotsPolicy(url, response) {
    if (!NOINDEX_PATHS.some(pattern => pattern.test(url.pathname))) return response;
    const headers = new Headers(response.headers);
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
    async fetch(request, env, ctx) {
        return withRobotsPolicy(new URL(request.url), await routeRequest(request, env, ctx));
    }
};

async function routeRequest(request, env, ctx) {
        const url = new URL(request.url);
        const host = url.hostname.toLowerCase();

        // 0. `www` no es una dirección distinta, es la misma escrita de otra
        //    forma. Al ápice, y una sola vez: si `www` sirviera el sitio en vez
        //    de redirigir, cada página existiría en dos URLs y el buscador
        //    tendría que adivinar cuál indexar. Va primero para que el resto del
        //    Worker solo tenga que razonar sobre tres hosts.
        if (host.startsWith('www.')) {
            return redirect(`https://${host.slice(4)}${url.pathname}${url.search}`, 301);
        }

        // Elysium Tools tiene su propio host, con sus páginas, su sitemap y su
        // API pública (ver `tools-site.js`).
        if (host === TOOLS_HOST) return handleToolsSite(request, env, url, { serveAsset });

        if (host === 'elysiumdr.eu') {
            if (url.pathname === VALTRIX_PATH || url.pathname.startsWith(VALTRIX_PATH + '/')) {
                return serveValtrix(request, env, url);
            }
            if (url.pathname === VALTRIX_ASSETS || url.pathname === VALTRIX_ASSETS + '/') {
                return redirect(`${url.origin}${VALTRIX_PATH}${url.search}`, 308);
            }
        }

        const nationalLanguage = LOCALIZED_HOSTS.get(host) || null;
        const isPublicHost = host === 'elysiumdr.eu' || Boolean(nationalLanguage);

        if (url.pathname === REGION_PATH) {
            return isPublicHost ? serveRegionSuggestion(request, url) : plainError(request, 404, 'Not found.');
        }

        // Costa Rica vivía en `elysiumdr.com/cr/` y desde el 23/11/2026 tiene
        // dominio propio, `elysiumdr.cr`. `/cr` y `/cr/*` de `.com` van allí
        // con 301, con la misma ruta sin el prefijo y el mismo query string;
        // en `.cr`, un enlace viejo que conserve el prefijo se resuelve igual.
        // Solo el segmento `cr` exacto: `/crm.webmanifest` o `/cr-algo` no
        // son la sección y siguen su camino.
        if ((host === 'elysiumdr.com' || host === 'elysiumdr.cr') && /^\/cr(?:\/|$)/.test(url.pathname)) {
            return redirect(`${COSTA_RICA_ORIGIN}${url.pathname.slice(3) || '/'}${url.search}`, 301);
        }

        // `/tools` en cualquier dominio de la empresa lleva al subdominio, en su
        // idioma. Las páginas viven en `tools/` pero solo se sirven allí.
        const toolsTarget = toolsRedirectTarget(url.pathname, nationalLanguage);
        if (toolsTarget) return redirect(toolsTarget, 301);

        // La página personal se llamaba `/daniel-morales` y pasó a
        // `/danielalonzzo` (17/11/2026). La vieja está enlazada desde correos ya
        // enviados e indexada, así que se conserva con un 301 en los cinco
        // sitios, con el prefijo de carpeta que traiga (`/es`, `/pt`).
        // Va aquí y no en `_redirects` porque en `.es`, `.pt` y `.com` el Worker
        // sirve las páginas sin pasar por los assets.
        const legacyProfile = isPublicHost
            && /^((?:\/(?:es|pt))?)\/daniel-morales(?:\.html)?\/?$/.exec(url.pathname);
        if (legacyProfile) {
            return redirect(`${url.origin}${legacyProfile[1]}/danielalonzzo${url.search}`, 301);
        }

        const retiredProject = isPublicHost && RETIRED_PROJECT_PAGE.exec(url.pathname);
        if (retiredProject) {
            return redirect(`${url.origin}${retiredProject[1]}/portfolio${url.search}`, 301);
        }

        // Elysium Patrimonio vive en un solo origen. En `.es` o `.pt` sería otra
        // app a ojos del navegador: otro service worker, otra caché sin conexión
        // y otra sesión de Firebase, y el dominio tendría que estar autorizado en
        // Auth. El fragmento (`#/metas`) lo conserva el navegador al redirigir.
        if (nationalLanguage && /^\/Gestor-Patrimonios(?:\/|$)/.test(url.pathname)) {
            return redirect(`https://elysiumdr.eu${url.pathname}${url.search}`, 301);
        }

        // Los europass son los mismos PDF en los cinco dominios y un PDF no
        // puede declarar su canónica: Search Console los daba por duplicados
        // sin canónica. Viven en `.eu`.
        if (nationalLanguage && /^\/CV\//.test(url.pathname)) {
            return redirect(`https://elysiumdr.eu${url.pathname}${url.search}`, 301);
        }

        // La biblioteca (`/library`, ver `worker/library.js`) se sirve en los
        // cinco dominios: quien la abre desde `.es`, `.pt`, `.cr` o `.com` sigue en su
        // región y en su idioma (antes saltaba a `.eu`, en la región y el idioma
        // equivocados). Va antes que la localización para que ningún dominio
        // nacional la busque en `_national/`. Los libros son los mismos y `.eu`
        // sigue siendo el canónico; los otros cuatro son un espejo `noindex`.
        if (isLibraryPath(url.pathname)) return handleLibrary(request, env, url, ctx);

        // `/p` fue un duplicado temporal de portfolio. Canonizarlo en el mismo
        // host evita que los dominios nacionales sirvan la copia inglesa y que
        // el selector de idioma quede sin propietario.
        const legacyPortfolio = /^\/(?:(en|es|pt)\/)?p(?:\.html)?\/?$/.exec(url.pathname);
        if (isPublicHost && legacyPortfolio) {
            const requestedPrefix = legacyPortfolio[1];
            const prefix = host === 'elysiumdr.eu' && ['es', 'pt'].includes(requestedPrefix)
                ? `/${requestedPrefix}`
                : '';
            const target = new URL(`${prefix}/portfolio`, url.origin);
            url.searchParams.forEach((value, key) => target.searchParams.append(key, value));
            const nativeLang = NATIVE_LANGUAGES.get(nationalLanguage) || nationalLanguage;
            const isForeignNationalLanguage = Boolean(nationalLanguage) && nationalLanguage !== 'com'
                && ['en', 'es', 'pt'].includes(requestedPrefix)
                && requestedPrefix !== nativeLang;
            if (isForeignNationalLanguage) target.searchParams.set('lang', requestedPrefix);
            return redirect(target.toString(), isForeignNationalLanguage ? 302 : 301, {
                cacheable: !isForeignNationalLanguage
            });
        }

        // Las landings España/Portugal/Costa Rica ya tienen sus secciones regionales.
        if (isPublicHost) {
            const landingMatch = /^\/(?:(?:en|es|pt|cr)\/)?([^/]+?)(?:\.html)?\/?$/.exec(url.pathname);
            const landing = landingMatch && landingMatch[1];
            if (landing && REGIONAL_LANDING_SLUGS.has(landing)) {
                if (landing === COSTA_RICA_LANDING) {
                    const target = new URL(`${COSTA_RICA_ORIGIN}/`);
                    target.search = url.search;
                    return redirect(target.toString(), 301);
                }
                const targetHost = landing === 'infraestructura-digital-pymes-espana'
                    ? 'elysiumdr.es'
                    : 'elysiumdr.pt';
                const target = new URL(`https://${targetHost}/`);
                target.search = url.search;
                if (host !== targetHost || url.pathname !== '/') {
                    return redirect(target.toString(), 301);
                }
            }
        }

        if (isPublicHost && url.pathname === ROBOTS_PATH) {
            return serveHostRobots(request, env, url);
        }
        if (nationalLanguage && url.pathname === SITEMAP_PATH) {
            return serveNationalSitemap(request, url, nationalLanguage);
        }

        // Las bases nacionales existen solo como destino de una reescritura al
        // binding. Nunca hay una URL pública alternativa que pueda indexarse.
        if (isPrivateNationalPath(url.pathname)) {
            return plainError(request, 404, 'Not found.');
        }

        // Fuente HTML para la traducción dinámica de `.es`, `.pt` y `.cr`. En
        // `.eu` y en `.com` no existe porque
        // sus idiomas son páginas físicas y el selector navega entre carpetas.
        if (url.pathname === I18N_PATH) {
            if (!nationalLanguage) return plainError(request, 404, 'Not found.');
            return serveI18nPage(request, env, url, nationalLanguage);
        }
        if (url.pathname.startsWith(`${I18N_PATH}/`)) {
            return plainError(request, 404, 'Not found.');
        }

        // 0.b Descubrimiento para agentes y servidor MCP. Van antes que nada:
        //      son comunes a los dominios públicos y no llevan prefijo de idioma.
        const agentFile = await serveAgentFile(url, request, env);
        if (agentFile) return agentFile;
        if (url.pathname === MCP_PATH) return handleMcp(request, env, url);

        // Inglés vive en la raíz del sitio europeo.
        const isEuropeanHost = host === 'elysiumdr.eu';
        if (isEuropeanHost && /^\/en(?:\/index(?:\.html)?)?\/?$/.test(url.pathname)) {
            const target = new URL('/', url.origin);
            url.searchParams.forEach((value, key) => target.searchParams.append(key, value));
            target.searchParams.set('lang', 'en');
            return redirect(target.toString(), 301);
        }
        if (isEuropeanHost && url.pathname.startsWith('/en/')) {
            const rest = url.pathname.slice(3);
            return redirect(`https://${host}${rest || '/'}${url.search}`, 301);
        }

        // 2. Dominios nacionales: el idioma lo pone el dominio, no la URL.
        //    `/api/*` se queda fuera: el formulario de contacto y el onboarding
        //    de `elysiumdr.es` llaman a su propio origen —la CSP es
        //    `connect-src 'self'`— y tienen que acabar en el proxy de abajo, no
        //    en un fichero estático.
        const language = url.pathname.startsWith(API_PREFIX) ? null : nationalLanguage;
        if (language === 'com') {
            // El sitio global es físico (`/`, `/es/`, `/pt/`): lo que no es una
            // página suya sigue el camino de `.eu`, que son los assets compartidos.
            const globalResponse = await serveGlobalPage(request, env, url);
            if (globalResponse) return globalResponse;
        } else if (language) {
            const pages = LOCALIZED_PAGES.get(language);
            const hasTrailingSlash = url.pathname.length > 1 && url.pathname.endsWith('/');
            const page = url.pathname.replace(/^\//, '').replace(/\/$/, '');

            // `html_handling` no puede canonizar estos nombres por nosotros:
            // el fichero nacional real vive bajo `/_national`. Resolverlos aquí
            // evita que `/index.html` o `/services.html` caigan por accidente en
            // los HTML ingleses de la raíz compartida.
            if (url.pathname === '/index' || url.pathname === '/index.html') {
                return redirect(url.origin + '/' + url.search, 301);
            }
            if (page.endsWith('.html')) {
                const extensionless = page.slice(0, -5);
                if (pages.has(extensionless)) {
                    return redirect(`${url.origin}/${extensionless}${url.search}`, 301);
                }
            }

            if (pages.has(page)) {
                // `/research/` y `/research` son la misma página: una sola URL
                // canónica, la de sin barra, igual que hace `html_handling`.
                if (hasTrailingSlash) {
                    return redirect(url.origin + url.pathname.slice(0, -1) + url.search, 307);
                }
                const base = NATIONAL_ASSET_BASES.get(language);
                return serveNationalAsset(request, env, url, page === '' ? `${base}/` : `${base}/${page}`, {
                    isText: page.endsWith('.txt')
                });
            }

            // En los dominios nacionales el idioma nunca vive en una carpeta.
            // Los prefijos heredados se convierten al mismo path + `?lang`:
            // se conserva la página y, sobre todo, nunca se cambia de región.
            const prefixed = /^\/(en|es|pt)(?:\/|$)/.exec(url.pathname);
            if (prefixed) {
                const prefix = prefixed[1];
                const nativeLanguage = NATIVE_LANGUAGES.get(language);
                const rest = url.pathname.slice(prefix.length + 1) || '/';
                const target = new URL(rest, url.origin);
                url.searchParams.forEach((value, key) => target.searchParams.append(key, value));
                if (prefix === nativeLanguage) target.searchParams.delete('lang');
                else target.searchParams.set('lang', prefix);
                return redirect(target.toString(), prefix === nativeLanguage ? 301 : 302, {
                    cacheable: prefix === nativeLanguage
                });
            }

            // Todo lo demás —subsitios, `/profiles`, `/admin`, CSS, imágenes—
            // se sirve desde la raíz, compartido entre todos los dominios.
            return serveAsset(request, env);
        }

        // Durante la consolidación existió una SPA separada en /admin/.
        // Los marcadores antiguos vuelven al único CRM sin perder el query.
        if (url.pathname === '/admin/' || url.pathname === '/admin/index.html') {
            const target = new URL('/admin', url);
            target.search = url.search;
            return Response.redirect(target, 308);
        }

        const legacyProfileLanguage = LEGACY_PROFILE_LANGUAGES.get(url.pathname);
        if (legacyProfileLanguage) {
            const target = new URL('/profiles', url);
            target.protocol = 'https:';
            target.search = url.search;
            target.searchParams.set('lang', legacyProfileLanguage);
            return Response.redirect(target, 308);
        }

        const legacyAdminLanguage = LEGACY_ADMIN_LANGUAGES.get(url.pathname);
        if (legacyAdminLanguage) {
            const target = new URL('/admin', url);
            target.protocol = 'https:';
            target.search = url.search;
            target.searchParams.set('lang', legacyAdminLanguage);
            return Response.redirect(target, 308);
        }

        if (!url.pathname.startsWith(API_PREFIX)) {
            return serveAsset(request, env);
        }

        // Las herramientas del CRM tienen su propio servicio (ver arriba).
        const tools = url.pathname === '/api/tools' || url.pathname.startsWith(TOOLS_API_PREFIX);
        // La API pública de las herramientas solo existe en su host, detrás de
        // Turnstile. Aquí no hay forma de llegar a ella.
        if (url.pathname.startsWith('/api/tools/public/') || url.pathname === '/api/tools/public') {
            return Response.json({ error: 'Not found.', code: 'not_found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
        }
        const origin = String((tools ? env.ELYSIUM_TOOLS_ORIGIN : env.ELYSIUM_API_ORIGIN) || '')
            .trim()
            .replace(/\/$/, '');
        if (!origin) {
            return Response.json(
                tools
                    ? { error: 'The Elysium tools service is not deployed.', code: 'tools_not_configured' }
                    : { error: 'The Elysium platform service is not deployed.', code: 'api_not_configured' },
                { status: 503, headers: { 'Cache-Control': 'no-store' } }
            );
        }

        const target = new URL(url.pathname + url.search, origin);

        // Se reenvía tal cual: el método, las cabeceras (Authorization,
        // Idempotency-Key) y el cuerpo sin tocar. La respuesta tampoco se lee:
        // el progreso de una descarga de vídeo llega línea a línea y la propia
        // descarga puede pesar un giga.
        const upstream = new Request(target, request);
        // Las cabeceras de la pasarela pública solo las pone `tools-site.js`;
        // si llegan por aquí, son de fuera y se tiran.
        for (const header of ['X-Elysium-Public-Key', 'X-Elysium-Client-IP', 'X-Elysium-User', 'X-Turnstile-Token']) {
            upstream.headers.delete(header);
        }
        upstream.headers.set('X-Forwarded-Host', url.host);
        upstream.headers.set('X-Forwarded-Proto', url.protocol.replace(':', ''));

        try {
            const response = await fetch(upstream);
            // Una respuesta de API nunca debe quedarse en caché por delante.
            const headers = new Headers(response.headers);
            if (!headers.has('Cache-Control')) headers.set('Cache-Control', 'no-store');
            // RFC 9728 permite que el recurso anuncie sus metadatos desde el
            // desafío Bearer. El backend no conoce necesariamente el host
            // público que usó el cliente, pero el Worker sí; conserva cualquier
            // desafío más específico que ya haya enviado el upstream.
            if (response.status === 401 && !headers.has('WWW-Authenticate')) {
                const resourceMetadata = `${publicOrigin(url)}${PROTECTED_RESOURCE_METADATA_PATH}/api`;
                headers.set('WWW-Authenticate', `Bearer resource_metadata="${resourceMetadata}"`);
            }
            return new Response(response.body, {
                status: response.status,
                statusText: response.statusText,
                headers
            });
        } catch (error) {
            return Response.json(
                {
                    error: tools ? 'The Elysium tools service did not answer.' : 'The Elysium platform service did not answer.',
                    code: tools ? 'tools_unreachable' : 'api_unreachable',
                    detail: String(error?.message || error)
                },
                { status: 502, headers: { 'Cache-Control': 'no-store' } }
            );
        }
}
