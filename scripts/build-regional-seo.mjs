#!/usr/bin/env node
/**
 * Escribe en cada página compartida la canónica y el grupo hreflang que manda
 * `worker/regional-seo.js` (cada idioma, el dominio de su país). Toca solo tres
 * cosas del <head>: `<link rel="canonical">`, los `<link rel="alternate"
 * hreflang>` y `og:url`. Las páginas legales y las que no están en las nueve
 * copias no se tocan.
 *
 *   node scripts/build-regional-seo.mjs          escribe
 *   node scripts/build-regional-seo.mjs --check  falla si algún fichero difiere
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGAL_PAGES, SHARED_PAGES, SITES, canonicalFor, regionalAlternates } from '../worker/regional-seo.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');

export function pageFile(site, page) {
    return join(ROOT, SITES[site].dir, `${page || 'index'}.html`);
}

export function renderHead(html, site, page) {
    const canonical = canonicalFor(site, page);
    const lines = html.split('\n');
    const at = lines.findIndex(line => /<link rel="canonical" href="[^"]*">/.test(line));
    if (at < 0) throw new Error(`${site}/${page}: no canonical`);
    const indent = lines[at].match(/^\s*/)[0];
    const alternates = regionalAlternates(page)
        .map(({ hreflang, href }) => `${indent}<link rel="alternate" hreflang="${hreflang}" href="${href}">`);
    const kept = lines.filter((line, index) => index === at || !/<link rel="alternate" hreflang="[^"]*" href="[^"]*">/.test(line));
    const index = kept.findIndex(line => /<link rel="canonical"/.test(line));
    kept.splice(index, 1, `${indent}<link rel="canonical" href="${canonical}">`, ...alternates);
    return kept.join('\n').replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${canonical}$2`);
}

const stale = [];
for (const site of Object.keys(SITES)) {
    for (const page of SHARED_PAGES) {
        const file = pageFile(site, page);
        if (!existsSync(file)) throw new Error(`Missing ${file}`);
        const html = readFileSync(file, 'utf8');
        const next = renderHead(html, site, page);
        if (next === html) continue;
        stale.push(file.slice(ROOT.length + 1));
        if (!check) writeFileSync(file, next);
    }
}

// El sitemap de `.eu`: solo lo que `.eu` debe indexar. Las copias de `/es/` y
// `/pt/` de las páginas compartidas son de `.es` y `.pt` (están en sus sitemaps);
// las legales de `/es/` y `/pt/` sí son de `.eu`. Sin `lastmod`: un valor que no
// sigue los cambios reales hace que Google lo ignore para todo el sitio.
export function renderEuSitemap() {
    const link = ({ hreflang, href }) => `\n    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}"/>`;
    const url = (loc, alternates) => `  <url>\n    <loc>${loc}</loc>${alternates.map(link).join('')}\n  </url>`;
    const shared = SHARED_PAGES.map(page => url(canonicalFor('eu', page), regionalAlternates(page)));
    const legal = LEGAL_PAGES.flatMap(page => {
        const alternates = [
            { hreflang: 'en-GB', href: canonicalFor('eu', page) },
            { hreflang: 'es-ES', href: canonicalFor('eu/es', page) },
            { hreflang: 'pt-PT', href: canonicalFor('eu/pt', page) },
            { hreflang: 'x-default', href: canonicalFor('eu', page) }
        ];
        return ['eu', 'eu/es', 'eu/pt'].map(site => url(canonicalFor(site, page), alternates));
    });
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<!-- Generado por scripts/build-regional-seo.mjs: no se edita a mano. -->',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
        '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
        ...shared,
        ...legal,
        '</urlset>',
        ''
    ].join('\n');
}

const sitemapFile = join(ROOT, 'sitemap.xml');
const sitemap = renderEuSitemap();
if (readFileSync(sitemapFile, 'utf8') !== sitemap) {
    stale.push('sitemap.xml');
    if (!check) writeFileSync(sitemapFile, sitemap);
}

if (check && stale.length) {
    console.error(`Canónicas o hreflang desalineados con worker/regional-seo.js:\n  ${stale.join('\n  ')}\nEjecute: node scripts/build-regional-seo.mjs`);
    process.exit(1);
}
console.log(check ? 'OK' : `${stale.length} páginas actualizadas`);
