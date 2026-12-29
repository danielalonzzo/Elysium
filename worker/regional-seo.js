/**
 * Qué copia de cada página es la oficial para Google.
 *
 * Las cinco regiones repiten casi el mismo texto en el mismo idioma: el español
 * de España está en `.es` y en `.eu/es/`, el portugués en `.pt`, `.eu/pt/` y
 * `.com/pt/`, el español de Costa Rica en `.cr` y `.com/es/`, y el inglés en
 * `.eu` y `.com` (coinciden entre el 95 y el 100 %). Google solo indexa una
 * copia y, sin canónicas entre dominios, elegía él: Search Console se llenaba de
 * «Duplicada: Google ha elegido una versión canónica diferente».
 *
 * Decisión del 30/11/2026: **cada país, su dominio**. Inglés → `.eu`, español
 * de España → `.es`, portugués → `.pt`, español de Costa Rica (y del resto del
 * mundo hispanohablante, que el Worker ya mandaba a `.com/es/`) → `.cr`. Las
 * demás copias siguen sirviéndose igual a quien llega, pero declaran como
 * canónica la del dueño de su idioma, y todas llevan el mismo grupo hreflang.
 *
 * Cambio del 29/12/2026: **en las páginas comerciales, cada región compite con la
 * suya**. La portada y `services` llevan título, sección y datos propios de cada
 * región (`scripts/regional/content.mjs`), así que ya no son copias. Quien busca
 * en Costa Rica encuentra `.cr`; en Portugal, `.pt`; en España, `.es`; en el resto
 * de Europa, `.eu`; y en cualquier otro país, `.com`, que hasta ahora no se
 * indexaba. Todo lo demás (reseñas, casos, investigación…) sigue con la regla de
 * arriba: es el mismo texto y Google solo quiere una copia.
 *
 * Las páginas legales no entran: cada región cita su legislación, y apuntar la
 * política de privacidad de `.eu` a la de `.es` sería apuntar a otro texto
 * legal. Conservan su canónica propia.
 *
 * Este módulo lo usan el Worker (sitemaps) y `scripts/build-regional-seo.mjs`
 * (las etiquetas de cada página); `scripts/regional-seo.test.mjs` comprueba que
 * los ficheros dicen lo mismo que la regla.
 */

/** Páginas que existen en las nueve copias y se reparten por idioma. */
export const SHARED_PAGES = Object.freeze([
    '', 'about', 'case-pmorais', 'case-valtrix', 'contact',
    'danielalonzzo', 'portfolio', 'prototype-pmorais',
    'prototype-valtrix', 'research', 'research/data-driven-sme-intelligence',
    'research/ontology-research', 'review-aarias', 'review-jmorales', 'review-pmorais', 'review-puravidapets', 'services'
]);

/** De las anteriores, las comerciales: cada región indexa la suya. */
export const REGIONAL_PAGES = Object.freeze(['', 'services']);

/** Cada región tiene la suya: canónica propia. */
export const LEGAL_PAGES = Object.freeze(['privacy', 'terms']);

/**
 * Las nueve copias. `dir` es la carpeta del repositorio, `base` la URL pública y
 * `group` el idioma en el que compite.
 */
export const SITES = Object.freeze({
    'eu': { dir: '.', base: 'https://elysiumdr.eu', group: 'en' },
    'eu/es': { dir: 'es', base: 'https://elysiumdr.eu/es', group: 'es-ES' },
    'eu/pt': { dir: 'pt', base: 'https://elysiumdr.eu/pt', group: 'pt' },
    'com': { dir: '_national/com', base: 'https://elysiumdr.com', group: 'en' },
    'com/es': { dir: '_national/com/es', base: 'https://elysiumdr.com/es', group: 'es' },
    'com/pt': { dir: '_national/com/pt', base: 'https://elysiumdr.com/pt', group: 'pt' },
    'es': { dir: '_national/es', base: 'https://elysiumdr.es', group: 'es-ES' },
    'pt': { dir: '_national/pt', base: 'https://elysiumdr.pt', group: 'pt' },
    'cr': { dir: '_national/cr', base: 'https://elysiumdr.cr', group: 'es' }
});

/**
 * El dueño de cada idioma, en el orden en que se escriben los hreflang.
 * `es` sin región es el español de Costa Rica: lo recibe todo hispanohablante
 * que no esté en España, igual que hace el reparto por país del Worker.
 */
export const LANGUAGE_OWNERS = Object.freeze([
    ['en', 'eu'],
    ['es-ES', 'es'],
    ['es', 'cr'],
    ['pt', 'pt']
]);
const OWNER_BY_GROUP = new Map(LANGUAGE_OWNERS);
const DEFAULT_SITE = 'eu';

/**
 * hreflang no tiene «Unión Europea»: se nombra país a país. Son los veintisiete,
 * más el resto del Espacio Económico Europeo, Suiza y el Reino Unido, que es a
 * quienes el selector ya sugiere `.eu` (`regions.js`).
 */
const EUROPEAN_COUNTRIES = Object.freeze([
    'AT', 'BE', 'BG', 'CH', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GB', 'GR', 'HR', 'HU',
    'IE', 'IS', 'IT', 'LI', 'LT', 'LU', 'LV', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK'
]);

/**
 * A quién enseña Google cada copia de una página comercial. Los idiomas sin país
 * son de Global: es la respuesta para Estados Unidos, Canadá, México o Brasil.
 */
export const REGIONAL_OWNERS = Object.freeze([
    ['es-CR', 'cr'],
    ['es-ES', 'es'],
    ['pt-PT', 'pt'],
    ...EUROPEAN_COUNTRIES.map(country => [`en-${country}`, 'eu']),
    ['en', 'com'],
    ['es', 'com/es'],
    ['pt', 'com/pt']
]);
const REGIONAL_DEFAULT_SITE = 'com';
/** `.eu/es/` y `.eu/pt/` siguen siendo copias: para España y Portugal hay dominio. */
const REGIONAL_COPIES = new Map([['eu/es', 'es'], ['eu/pt', 'pt']]);

export function pageUrl(site, page) {
    const { base } = SITES[site];
    return page ? `${base}/${page}` : `${base}/`;
}

/** El grupo hreflang de una página compartida, con `x-default`. */
export function regionalAlternates(page) {
    if (!SHARED_PAGES.includes(page)) return null;
    const regional = REGIONAL_PAGES.includes(page);
    return [
        ...(regional ? REGIONAL_OWNERS : LANGUAGE_OWNERS).map(([hreflang, site]) => ({ hreflang, href: pageUrl(site, page) })),
        { hreflang: 'x-default', href: pageUrl(regional ? REGIONAL_DEFAULT_SITE : DEFAULT_SITE, page) }
    ];
}

/** La canónica que declara `page` servida desde `site`. */
export function canonicalFor(site, page) {
    if (!SITES[site]) throw new Error(`Unknown site ${site}`);
    if (!SHARED_PAGES.includes(page)) return pageUrl(site, page);
    if (REGIONAL_PAGES.includes(page)) return pageUrl(REGIONAL_COPIES.get(site) ?? site, page);
    return pageUrl(OWNER_BY_GROUP.get(SITES[site].group), page);
}

/** ¿Es esta copia la que Google debe indexar? (lo que entra en un sitemap) */
export function isCanonicalCopy(site, page) {
    return canonicalFor(site, page) === pageUrl(site, page);
}
