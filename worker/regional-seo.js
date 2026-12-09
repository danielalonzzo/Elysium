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
    '', 'about', 'case-moyra', 'case-pmorais', 'case-valtrix', 'contact',
    'danielalonzzo', 'portfolio', 'prototype-moyra', 'prototype-pmorais',
    'prototype-valtrix', 'research', 'research/data-driven-sme-intelligence',
    'research/ontology-research', 'review-aarias', 'review-pmorais', 'review-puravidapets', 'services'
]);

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

export function pageUrl(site, page) {
    const { base } = SITES[site];
    return page ? `${base}/${page}` : `${base}/`;
}

/** El grupo hreflang de una página compartida, con `x-default`. */
export function regionalAlternates(page) {
    if (!SHARED_PAGES.includes(page)) return null;
    return [
        ...LANGUAGE_OWNERS.map(([hreflang, site]) => ({ hreflang, href: pageUrl(site, page) })),
        { hreflang: 'x-default', href: pageUrl(DEFAULT_SITE, page) }
    ];
}

/** La canónica que declara `page` servida desde `site`. */
export function canonicalFor(site, page) {
    if (!SITES[site]) throw new Error(`Unknown site ${site}`);
    if (!SHARED_PAGES.includes(page)) return pageUrl(site, page);
    return pageUrl(OWNER_BY_GROUP.get(SITES[site].group), page);
}

/** ¿Es esta copia la que Google debe indexar? (lo que entra en un sitemap) */
export function isCanonicalCopy(site, page) {
    return canonicalFor(site, page) === pageUrl(site, page);
}
