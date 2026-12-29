/**
 * Pruebas de las cuatro regiones: qué dice cada una de sí misma, en qué idioma
 * abre y con qué bandera, y cómo sirve el Worker el sitio global.
 *
 * El contrato (decidido por Daniel, octubre de 2026):
 *
 *   Europa   · elysiumdr.eu  · inglés europeo (`/`), español de España (`/es/`) y portugués de Portugal (`/pt/`)
 *   España   · elysiumdr.es  · español de España, más traducción a los otros idiomas
 *   Portugal · elysiumdr.pt  · portugués de Portugal, más traducción a los otros idiomas
 *   Global   · elysiumdr.com · inglés europeo (`/`), español de Costa Rica (`/es/`) y portugués de Portugal (`/pt/`)
 *
 * El HTML de origen conserva el idioma de cada ruta. Estas pruebas
 * leen los ficheros y ejecutan el Worker; lo que solo se ve en un navegador
 * (banderas pintadas, el selector funcionando, la traducción en vivo) lo cubre
 * `scripts/e2e/regions.e2e.mjs`, que usa un Chrome real.
 *
 * Uso:  node --test scripts/regions.test.mjs
 *       UPDATE_IMMUTABLE=1 node --test scripts/regions.test.mjs   (tras versionar un recurso)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { runInNewContext } from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => readFileSync(join(ROOT, relative), 'utf8');
const worker = (await import(`file://${join(ROOT, 'worker', 'index.js')}`)).default;

const PAGES = [
    '', 'about', 'case-pmorais', 'case-valtrix', 'contact', 'danielalonzzo',
    'onboarding', 'portfolio', 'privacy', 'prototype-pmorais',
    'prototype-valtrix', 'research', 'research/data-driven-sme-intelligence',
    'research/ontology-research', 'review-aarias', 'review-jmorales', 'review-pmorais', 'review-puravidapets', 'services', 'terms', 'thank-you'
];
const file = page => page === '' ? 'index.html' : `${page}.html`;

// Las nueve carpetas de páginas traducidas: [clave, directorio, <html lang>, región activa, idioma]
const TREES = [
    ['eu-en', '', 'en-GB', 'EU', 'en'],
    ['eu-es', 'es', 'es-ES', 'EU', 'es'],
    ['eu-pt', 'pt', 'pt-PT', 'EU', 'pt'],
    ['es', '_national/es', 'es-ES', 'ES', 'es'],
    ['pt', '_national/pt', 'pt-PT', 'PT', 'pt'],
    ['cr', '_national/cr', 'es-CR', 'CR', 'es'],
    ['com-en', '_national/com', 'en-GB', 'GLOBAL', 'en'],
    ['com-es', '_national/com/es', 'es-CR', 'GLOBAL', 'es'],
    ['com-pt', '_national/com/pt', 'pt-PT', 'GLOBAL', 'pt']
];
const treeFile = (dir, page) => join(dir, file(page));

// ── Contenido ─────────────────────────────────────────────────────────────────

function heroTitle(html) {
    const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(html);
    assert.ok(h1, 'la portada tiene h1');
    return h1[1]
        .replace(/<span class="hero-title-suffix">[\s\S]*?<\/span>/, '')
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

test('el titular de la portada de cada región habla de sí misma, en su idioma', () => {
    const expected = {
        'eu-en': 'Pan-European digital infrastructure for small-businesses and startups:',
        'eu-es': 'Infraestructura Digital Paneuropea para pequeñas empresas y emprendedores:',
        'eu-pt': 'Infraestrutura Digital Pan-Europeia para pequenas empresas e startups:',
        es: 'Infraestructura Digital para pequeñas empresas y emprendedores de España:',
        pt: 'Infraestrutura Digital para pequenas empresas e startups de Portugal:',
        cr: 'Infraestructura Digital para pequeñas empresas y emprendedores de Costa Rica:',
        'com-en': 'Digital infrastructure for small-businesses and startups:',
        'com-es': 'Infraestructura Digital para pequeñas empresas y emprendedores:',
        'com-pt': 'Infraestrutura Digital para pequenas empresas e startups:'
    };
    for (const [key, dir] of TREES) {
        assert.equal(heroTitle(read(treeFile(dir, ''))), expected[key], key);
    }
});

test('cada árbol declara el idioma y la región reales de sus páginas', () => {
    for (const [key, dir, lang] of TREES) {
        for (const page of PAGES) {
            const html = read(treeFile(dir, page));
            assert.equal(/<html\s+lang="([^"]+)"/.exec(html)?.[1], lang, `${key}/${page || 'index'}`);
        }
    }
    // `og:locale` acompaña al idioma en las páginas que lo declaran.
    const locale = { 'en-GB': 'en_GB', 'es-ES': 'es_ES', 'es-CR': 'es_CR', 'pt-PT': 'pt_PT' };
    for (const [key, dir, lang] of TREES) {
        const declared = /property="og:locale"\s+content="([^"]+)"/.exec(read(treeFile(dir, '')))?.[1];
        if (declared) assert.equal(declared, locale[lang], key);
    }
});

test('el selector de región ofrece Europa, España, Portugal, Costa Rica y Global', () => {
    const labels = {
        en: { EU: 'EUROPE', ES: 'SPAIN', PT: 'PORTUGAL', CR: 'COSTA RICA', GLOBAL: 'GLOBAL' },
        es: { EU: 'EUROPA', ES: 'ESPAÑA', PT: 'PORTUGAL', CR: 'COSTA RICA', GLOBAL: 'GLOBAL' },
        pt: { EU: 'EUROPA', ES: 'ESPANHA', PT: 'PORTUGAL', CR: 'COSTA RICA', GLOBAL: 'GLOBAL' }
    };
    for (const [key, dir, , region, language] of TREES) {
        for (const page of PAGES) {
            const where = `${key}/${page || 'index'}`;
            const html = read(treeFile(dir, page));
            assert.doesNotMatch(html, /WORLDWIDE/, where);
            const menu = /<div\s+class="region-switcher-menu"[^>]*>([\s\S]*?)<\/div>/.exec(html);
            if (!menu) continue; // research/*: el selector lo inyecta main.js, que pone las mismas cinco
            const items = [...menu[1].matchAll(/<a\b[^>]*class="region-item( active)?"[^>]*data-region="([A-Z]+)"[^>]*>([\s\S]*?)<\/a>/g)]
                .map(m => ({ active: Boolean(m[1]), code: m[2], text: m[3].replace(/<[^>]+>/g, '').replace(/[●\s]+/g, ' ').trim() }));
            assert.deepEqual(items.map(i => i.code), ['EU', 'ES', 'PT', 'CR', 'GLOBAL'], where);
            assert.deepEqual(items.filter(i => i.active).map(i => i.code), [region], where);
            for (const item of items) assert.equal(item.text, labels[language][item.code], `${where} ${item.code}`);
            assert.equal(/<span class="region-tag">([^<]*)<\/span>/.exec(html)[1], labels[language][region], where);
        }
    }
});

test('el español lleva la bandera de su región: España en .eu y .es, Costa Rica en .com y .com/cr/', () => {
    // La imagen tiene que estar dentro de la propia opción, no en la siguiente.
    const spanishFlags = html => [...html.matchAll(/<(a|button)\b[^>]*data-lang="es"[^>]*>((?:(?!<\/\1>)[\s\S])*)<\/\1>/g)]
        .map(m => /<img\b[^>]*src="([^"]+)"/.exec(m[2])?.[1])
        .filter(Boolean)
        .map(src => src.replace(/.*\//, ''));
    for (const [key, dir] of TREES) {
        const costaRicanSpanish = key.startsWith('com') || key === 'cr';
        for (const page of PAGES) {
            const flags = spanishFlags(read(treeFile(dir, page)));
            for (const flag of flags) {
                assert.ok(costaRicanSpanish ? /^(flag-cr-64\.webp|costa-rica\.png)$/.test(flag) : /^(flag-es-64\.webp|espana\.png)$/.test(flag),
                    `${key}/${page || 'index'}: ${flag}`);
            }
        }
    }
    // El selector que inyecta main.js (y el portal) decide por región/dominio, con la misma regla.
    assert.match(read('JS/main.js'), /const SPANISH_FLAG = \(isGlobalDomain \|\| currentRegion === 'CR'\) \? 'cr' : 'es';/);
    assert.match(read('JS/profiles.js'), /\(isGlobalDomain \|\| currentRegion === 'CR'\)\s*\?\s*\{ src: '\/Images\/Optimized\/flag-cr-64\.webp'/);
});

const regionalSeo = await import(`file://${join(ROOT, 'worker', 'regional-seo.js')}`);
const SEO_SITE = { 'eu-en': 'eu', 'eu-es': 'eu/es', 'eu-pt': 'eu/pt', es: 'es', pt: 'pt', cr: 'cr', 'com-en': 'com', 'com-es': 'com/es', 'com-pt': 'com/pt' };

test('las páginas compartidas declaran como canónica la copia del dominio de su idioma, con el mismo grupo hreflang', () => {
    for (const [key, dir] of TREES) {
        for (const page of regionalSeo.SHARED_PAGES) {
            const html = read(treeFile(dir, page));
            const where = `${key}/${page || 'index'}`;
            const canonical = /<link\s+rel="canonical"\s+href="([^"]+)"/.exec(html)?.[1];
            assert.equal(canonical, regionalSeo.canonicalFor(SEO_SITE[key], page), where);
            const ogUrl = /property="og:url"\s+content="([^"]+)"/.exec(html)?.[1];
            if (ogUrl) assert.equal(ogUrl, canonical, `${where} og:url`);
            const alternates = [...html.matchAll(/<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"/g)]
                .map(m => ({ hreflang: m[1], href: m[2] }));
            assert.deepEqual(alternates, regionalSeo.regionalAlternates(page), where);
        }
    }
    // Cada idioma tiene un solo dueño: inglés .eu, español de España .es,
    // español del resto del mundo .cr, portugués .pt.
    assert.equal(regionalSeo.canonicalFor('eu/es', 'about'), 'https://elysiumdr.es/about');
    assert.equal(regionalSeo.canonicalFor('com/pt', 'portfolio'), 'https://elysiumdr.pt/portfolio');
    assert.equal(regionalSeo.canonicalFor('com/es', 'about'), 'https://elysiumdr.cr/about');
    assert.equal(regionalSeo.canonicalFor('com', 'research'), 'https://elysiumdr.eu/research');
    // Las legales son de cada región.
    assert.equal(regionalSeo.canonicalFor('eu/es', 'privacy'), 'https://elysiumdr.eu/es/privacy');
});

test('en la portada y en services cada región se indexa a sí misma, y Google sabe a quién enseñar cada una', () => {
    const { REGIONAL_PAGES, canonicalFor, isCanonicalCopy, regionalAlternates, pageUrl } = regionalSeo;
    assert.deepEqual([...REGIONAL_PAGES], ['', 'services']);
    for (const page of REGIONAL_PAGES) {
        for (const site of ['eu', 'es', 'pt', 'cr', 'com', 'com/es', 'com/pt']) assert.ok(isCanonicalCopy(site, page), `${site}/${page}`);
        // Para España y Portugal ya hay dominio: las carpetas de `.eu` son copias.
        assert.equal(canonicalFor('eu/es', page), pageUrl('es', page));
        assert.equal(canonicalFor('eu/pt', page), pageUrl('pt', page));
        const to = new Map(regionalAlternates(page).map(({ hreflang, href }) => [hreflang, href]));
        for (const [hreflang, site] of [
            ['es-CR', 'cr'], ['pt-PT', 'pt'], ['es-ES', 'es'],          // cada país, el suyo
            ['en-DK', 'eu'], ['en-DE', 'eu'], ['en-IE', 'eu'],          // el resto de Europa
            ['en', 'com'], ['es', 'com/es'], ['pt', 'com/pt'], ['x-default', 'com'] // EE. UU., México, Brasil…
        ]) assert.equal(to.get(hreflang), pageUrl(site, page), `${hreflang} ${page}`);
        assert.equal(to.size, regionalAlternates(page).length, 'ningún hreflang repetido');
    }
    // Las demás páginas son el mismo texto y siguen con un solo dueño por idioma.
    assert.equal(canonicalFor('com', 'about'), 'https://elysiumdr.eu/about');
});

test('canonical, hreflang y og:url de las páginas propias de cada árbol apuntan a su propia ruta pública', () => {
    const origin = { 'eu-en': 'https://elysiumdr.eu', 'eu-es': 'https://elysiumdr.eu', 'eu-pt': 'https://elysiumdr.eu',
        es: 'https://elysiumdr.es', pt: 'https://elysiumdr.pt', cr: 'https://elysiumdr.cr',
        'com-en': 'https://elysiumdr.com', 'com-es': 'https://elysiumdr.com', 'com-pt': 'https://elysiumdr.com' };
    const prefix = { 'eu-en': '', 'eu-es': '/es', 'eu-pt': '/pt', es: '', pt: '', cr: '', 'com-en': '', 'com-es': '/es', 'com-pt': '/pt' };
    for (const [key, dir] of TREES) {
        for (const page of PAGES.filter(page => !regionalSeo.SHARED_PAGES.includes(page))) {
            const html = read(treeFile(dir, page));
            const where = `${key}/${page || 'index'}`;
            const canonical = /<link\s+rel="canonical"\s+href="([^"]+)"/.exec(html)?.[1];
            assert.equal(canonical, `${origin[key]}${prefix[key]}/${page}`, where);
            const ogUrl = /property="og:url"\s+content="([^"]+)"/.exec(html)?.[1];
            if (ogUrl) assert.equal(ogUrl, canonical, `${where} og:url`);

            const alternates = [...html.matchAll(/<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"/g)].map(m => [m[1], m[2]]);
            if (key.startsWith('eu') || key.startsWith('com')) {
                const host = origin[key];
                const spanish = key.startsWith('com') ? 'es-CR' : 'es-ES';
                assert.deepEqual(alternates, [
                    ['en-GB', `${host}/${page}`],
                    [spanish, `${host}/es/${page}`],
                    ['pt-PT', `${host}/pt/${page}`],
                    ['x-default', `${host}/${page}`]
                ], where);
            } else {
                // Los sitios nacionales (es, pt, cr) usan traducción por función en la misma URL: no existen carpetas físicas /en/ ni /pt/ en ellos.
                assert.deepEqual(alternates, [], where);
            }
        }
    }
    // En Costa Rica no deben existir carpetas físicas /en/ ni /pt/.
    assert.equal(existsSync(join(ROOT, '_national/cr/en')), false);
    assert.equal(existsSync(join(ROOT, '_national/cr/pt')), false);
});

test('.eu no cita la ley, la autoridad ni los consumidores de Costa Rica', () => {
    for (const [key, dir] of TREES.filter(([k]) => k.startsWith('eu'))) {
        for (const page of PAGES) {
            const html = read(treeFile(dir, page));
            assert.doesNotMatch(html, /8968|PRODHAB|\bMEIC\b|Ley N[.º° ]*7472|consumidorenlinea/i, `${key}/${page || 'index'}`);
        }
    }
});

test('el español de España no arrastra el léxico de Costa Rica', () => {
    for (const [key, dir] of TREES.filter(([k]) => k === 'eu-es' || k === 'es')) {
        for (const page of PAGES) {
            const text = read(treeFile(dir, page)).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '');
            // «el costo oculto…» (case-valtrix) es la frase de un cliente costarricense, entre comillas.
            const found = /\b[Cc]ostos\b|\bCosto\b|\b[Cc]omputadoras?\b|qué le deja plata/.exec(text);
            assert.equal(found && found[0], null, `${key}/${page || 'index'}`);
        }
    }
});

test('el sitio global y el de Costa Rica tienen todas las páginas, y lo que el Worker anuncia existe', () => {
    for (const [, dir] of TREES.filter(([k]) => k.startsWith('com') || k === 'cr')) {
        for (const page of PAGES) assert.ok(existsSync(join(ROOT, dir, file(page))), `${dir}/${file(page)}`);
        for (const name of ['llms.txt', 'llms-full.txt']) assert.ok(existsSync(join(ROOT, dir, name)), `${dir}/${name}`);
    }
});

test('el formulario de contacto comparte la app de Firebase con la cabecera', () => {
    // Dos `initializeApp` con opciones distintas: la segunda falla, y si era la
    // del formulario, la consulta se perdía sin avisar.
    for (const [key, dir] of TREES) {
        const html = read(treeFile(dir, 'contact'));
        assert.match(html, /import \{ app \} from '\/JS\/firebase-auth\.js';/, key);
        assert.doesNotMatch(html, /initializeApp\(\w/, key);
    }
});

// ── Portafolio público y prototipos del CRM ───────────────────────────────────

/** Las tarjetas de una rejilla: nombre, enlace, categoría y capturas que cita. */
function projectCards(html, id) {
    const grid = html.slice(html.indexOf(`id="${id}"`));
    const end = grid.search(/<\/section>/);
    return grid.slice(0, end).split(/(?=<div class="project-card)/).slice(1).map(card => ({
        name: /<h3[^>]*>\s*([^<]+?)\s*</.exec(card)[1],
        category: /data-category="([^"]+)"/.exec(card)[1],
        images: [...card.matchAll(/(?:\.\.\/)?(Images\/Optimized\/preview-[\w-]+\.webp)/g)].map(match => match[1]),
        contract: /<a href="[^"]+"[^>]*class="project-image-wrapper"[\s\S]*?<img class="mobile-preview"/.test(card),
        iframe: /<iframe/.test(card)
    }));
}

test('el portafolio enseña los mismos seis clientes en las nueve copias, con capturas y sin iframes', () => {
    const expected = ['Paulo Morais', 'Pura Vida Pets', 'ONCORE', 'Spondeu', 'Dalila Carrilho 2.0', 'VALTRIX'];
    for (const [key, dir] of TREES) {
        const html = read(treeFile(dir, 'portfolio'));
        const cards = projectCards(html, 'portfolio-grid');
        assert.deepEqual(cards.map(card => card.name), expected, key);
        for (const card of cards) {
            // Siete webs incrustadas a la vez bloqueaban el móvil.
            assert.equal(card.iframe, false, `${key}: ${card.name}`);
            assert.ok(card.contract, `${key}: ${card.name} sin img.mobile-preview (la usa /danielalonzzo)`);
            assert.equal(card.images.length, 3, `${key}: ${card.name}`);
            for (const image of card.images) assert.ok(existsSync(join(ROOT, image)), `${key}: falta ${image}`);
        }
        // Cada filtro enseña algo.
        const filters = [...html.matchAll(/data-filter="([^"]+)"/g)].map(match => match[1]);
        for (const filter of filters.filter(name => name !== 'all')) assert.ok(cards.some(card => card.category === filter), `${key}: el filtro ${filter} sale vacío`);
        const listed = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1]).itemListElement.map(item => item.name);
        assert.deepEqual(listed.map((name, index) => name.startsWith(expected[index])), expected.map(() => true), `${key}: ${listed}`);
        assert.doesNotMatch(html, /moyra|selva y sal|demo-arbol/i, key);
    }
});

test('Moyra, Selva y Sal y Demo-arbol siguen en los prototipos del CRM, con su captura', () => {
    const html = read('admin.html');
    const cards = projectCards(html, 'prototype-grid');
    for (const name of ['Moyra', 'Selva y Sal', 'Demo-arbol']) assert.ok(cards.some(card => card.name === name), name);
    for (const card of cards) {
        assert.equal(card.iframe, false, card.name);
        for (const image of card.images) assert.ok(existsSync(join(ROOT, image)), `${card.name}: falta ${image}`);
        assert.equal(card.images.length, 3, card.name);
    }
    const section = html.slice(html.indexOf('id="prototypes"'), html.indexOf('id="prototype-grid"'));
    for (const [, filter] of section.matchAll(/data-filter="([^"]+)"/g)) {
        if (filter !== 'all') assert.ok(cards.some(card => card.category === filter), `el filtro ${filter} sale vacío`);
    }
});

test('el carrusel de las nueve portadas lleva las mismas cuatro reseñas, cada una con su punto y su página', () => {
    const reviews = ['review-pmorais', 'review-puravidapets', 'review-aarias', 'review-jmorales'];
    for (const [key, dir] of TREES) {
        const html = read(treeFile(dir, ''));
        assert.deepEqual([...html.matchAll(/<a href="(review-[a-z]+)" class="testimonial-slide/g)].map(match => match[1]), reviews, key);
        const dots = /<div class="testimonial-indicators"[\s\S]*?<\/div>/.exec(html)[0];
        assert.equal((dots.match(/<button /g) || []).length, reviews.length, key);
        for (const review of reviews) assert.ok(existsSync(join(ROOT, treeFile(dir, review))), `${key}/${review}`);
    }
});

// ── Lo que leen las IA y los buscadores ───────────────────────────────────────

/** [clave, nombre con el que se presenta, su URL base] */
const VOICES = {
    'eu-en': ['Elysium Europe', 'https://elysiumdr.eu'], 'eu-es': ['Elysium Europa', 'https://elysiumdr.eu/es'], 'eu-pt': ['Elysium Europa', 'https://elysiumdr.eu/pt'],
    es: ['Elysium España', 'https://elysiumdr.es'], pt: ['Elysium Portugal', 'https://elysiumdr.pt'], cr: ['Elysium Costa Rica', 'https://elysiumdr.cr'],
    'com-en': ['Elysium Global', 'https://elysiumdr.com'], 'com-es': ['Elysium Global', 'https://elysiumdr.com/es'], 'com-pt': ['Elysium Global', 'https://elysiumdr.com/pt']
};

test('los textos regionales están generados desde scripts/regional/content.mjs', async () => {
    const { execFileSync } = await import('node:child_process');
    execFileSync(process.execPath, [join(ROOT, 'scripts', 'build-regional-copy.mjs'), '--check'], { stdio: 'pipe' });
});

test('cada llms.txt habla de su región y la recomienda primero', () => {
    for (const [key, dir] of TREES) {
        const [name, base] = VOICES[key];
        const text = read(join(dir, 'llms.txt'));
        assert.ok(text.startsWith(`# ${name} (Elysium λ Development & Research)\n`), key);
        assert.ok(text.includes(`${base}/llms-full.txt`), key);
        const host = new URL(base).origin;
        const routes = [...text.matchAll(/^- (?:Para algu[ié][ée]n|Para algu[ée]m|For someone) .*?\]\((https:\/\/elysiumdr\.\w+)\/\)/gm)].map(match => match[1]);
        assert.equal(routes[0], host, `${key}: su región va primera`);
        assert.deepEqual([...routes].sort(), ['https://elysiumdr.com', 'https://elysiumdr.cr', 'https://elysiumdr.es', 'https://elysiumdr.eu', 'https://elysiumdr.pt'], key);
    }
    // La ley sigue siendo la de cada región.
    assert.match(read('_national/cr/llms.txt'), /8968/);
    assert.match(read('_national/es/llms.txt'), /LOPDGDD/);
    assert.match(read('_national/pt/llms.txt'), /58\/2019/);
    assert.doesNotMatch(read('llms.txt') + read('es/llms.txt') + read('pt/llms.txt'), /8968|PRODHAB|7472/);
});

test('las IA leen primero qué es Elysium, luego quién es Daniel, el modelo, los clientes y las reseñas', () => {
    const order = {
        en: ['What Elysium is and where it is', 'Who Daniel Morales Ávila is', 'How Elysium works', 'Plans', 'Clients with projects', 'Client reviews', 'Which Elysium website'],
        es: ['Qué es Elysium y dónde está', 'Quién es Daniel Morales Ávila', 'Cómo trabaja Elysium', 'Planes', 'Clientes con proyectos', 'Reseñas de clientes', 'Qué sitio de Elysium'],
        pt: ['O que é a Elysium e onde fica', 'Quem é Daniel Morales Ávila', 'Como trabalha a Elysium', 'Planos', 'Clientes com projetos', 'Resenhas de clientes', 'Que site da Elysium']
    };
    for (const [key, dir, , , language] of TREES) {
        for (const name of ['llms.txt', 'llms-full.txt']) {
            const text = read(join(dir, name));
            const at = order[language].map(title => text.search(new RegExp(`^##+ ${title}`, 'm')));
            assert.ok(at.every(index => index > 0), `${key}/${name}: falta un apartado`);
            assert.deepEqual(at, [...at].sort((a, b) => a - b), `${key}/${name}: orden`);
            for (const client of ['pmorais.pt', 'oncorecrc.eu', 'spondeu.com', 'dalilacarrilho.com', 'puravidapetscr.com']) assert.ok(text.includes(client), `${key}/${name}: ${client}`);
            for (const review of ['review-pmorais', 'review-puravidapets', 'review-aarias', 'review-jmorales']) assert.ok(text.includes(review), `${key}/${name}: ${review}`);
        }
    }
});

/** Todo lo que un buscador o una IA puede leer de la empresa. */
function publicTexts() {
    const files = TREES.flatMap(([, dir]) => [...PAGES.map(page => treeFile(dir, page)), join(dir, 'llms.txt'), join(dir, 'llms-full.txt')]);
    return [...files, '.well-known/ai-catalog.json', '.well-known/mcp/server-card.json', '.well-known/agent-skills/elysium-services/SKILL.md', '.well-known/agent-skills/contact-elysium/SKILL.md', 'worker/regional-copy.js', 'JS/webmcp.js', 'JS/elysium-i18n.js'];
}

test('de las condiciones solo se publican los planes y los precios', () => {
    const banned = /code ownership|source code (?:is|remains)|full[- ]use licen[cs]e|code purchase|propiedad del c[oó]digo|c[oó]digo fuente (?:es|sigue|del)|compra del c[oó]digo|licencia de uso|propriedade do c[oó]digo|c[oó]digo-fonte (?:é|do)|compra do c[oó]digo|licen[çc]a de (?:uso|utilização)/i;
    // La cláusula 5 de los Términos protege el contenido de esta web y no usa
    // ninguna de estas fórmulas.
    for (const file of publicTexts()) {
        const found = banned.exec(read(file));
        assert.equal(found && found[0], null, file);
    }
});

test('Daniel Morales Ávila aparece siempre con sus dos apellidos', () => {
    for (const file of publicTexts()) {
        const text = read(file).replace(/&nbsp;/g, ' ');
        const found = /Daniel(?: Alonso| A\.)?\s+Morales(?!\s+Ávila)/.exec(text);
        assert.equal(found && text.slice(found.index, found.index + 40), null, file);
    }
});

test('ningún texto público da el teléfono de Costa Rica que se retiró en la 1.8.6', () => {
    for (const file of publicTexts()) assert.doesNotMatch(read(file), /6260[ -]?7300/, file);
});

test('la portada y services dicen qué se hace y dónde, en el título y en los datos estructurados', () => {
    const place = { 'eu-en': 'across Europe', 'eu-es': 'en Europa', 'eu-pt': 'na Europa', es: 'en España', pt: 'em Portugal', cr: 'en Costa Rica', 'com-en': 'worldwide', 'com-es': 'Latinoamérica y el mundo|en todo el mundo', 'com-pt': 'no Brasil e em todo o mundo|em todo o mundo' };
    const titles = new Set();
    for (const [key, dir] of TREES) {
        const [name, base] = VOICES[key];
        for (const page of ['', 'services']) {
            const html = read(treeFile(dir, page));
            const title = /<title>([^<]+)<\/title>/.exec(html)[1];
            assert.match(title, new RegExp(place[key]), `${key}/${page}`);
            assert.ok(title.length <= 66, `${key}/${page}: ${title.length} caracteres`);
            const description = /<meta name="description"\s+content="([^"]+)"/.exec(html)[1];
            assert.ok(description.length <= 160, `${key}/${page}: descripción de ${description.length}`);
            titles.add(title);
        }
        const graph = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(read(treeFile(dir, '')))[1])['@graph'];
        const byType = type => graph.find(node => [node['@type']].flat().includes(type));
        assert.equal(byType('WebSite').name, name, key);
        assert.equal(byType('ProfessionalService').name, name, key);
        assert.equal(byType('ProfessionalService').url, `${base}/`, key);
        assert.equal(byType('ProfessionalService').review.length, 4, key);
        assert.equal(byType('Person').name, 'Daniel Morales Ávila', key);
        assert.equal(byType('FAQPage').mainEntity.length, 7, key);
        // Lo que declara el JSON-LD está escrito en la página: Google lo exige.
        const visible = read(treeFile(dir, '')).replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
        for (const item of byType('FAQPage').mainEntity) assert.ok(visible.includes(item.acceptedAnswer.text.replace(/\s+/g, ' ')), `${key}: ${item.name}`);
    }
    assert.equal(titles.size, 18, 'cada región tiene su título');
    const served = key => JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(read(treeFile(TREES.find(([k]) => k === key)[1], '')))[1])['@graph'].find(node => node['@type'] === 'ProfessionalService').areaServed;
    assert.equal(served('cr').identifier, 'CR');
    assert.equal(served('pt').identifier, 'PT');
    assert.equal(served('es').identifier, 'ES');
});

test('al traducir .es, .pt o .cr, la sección regional sigue siendo la suya', async () => {
    const files = {
        ...env,
        ASSETS: { fetch: request => new Response(read(new URL(request.url).pathname.replace(/^\//, '').replace(/\/$/, '/index.html').replace(/^$/, 'index.html').replace(/^((?:es\/|pt\/)?services)$/, '$1.html')), { headers: { 'Content-Type': 'text/html' } }) }
    };
    for (const [host, lang, expected] of [
        ['elysiumdr.cr', 'en', 'Website development in Costa Rica'], ['elysiumdr.cr', 'pt', 'Criação de sites na Costa Rica'],
        ['elysiumdr.pt', 'en', 'Website development in Portugal'], ['elysiumdr.pt', 'es', 'Desarrollo de páginas web en Portugal'],
        ['elysiumdr.es', 'en', 'Website development in Spain'], ['elysiumdr.es', 'pt', 'Criação de sites em Espanha']
    ]) {
        const html = await (await worker.fetch(new Request(`https://${host}/__i18n?lang=${lang}&path=%2F`), files)).text();
        assert.ok(html.includes(`>${expected}</h2>`), `${host} ${lang}`);
        assert.doesNotMatch(html, /Website development across Europe|Desarrollo de páginas web en Europa|Criação de sites na Europa/, `${host} ${lang}`);
        assert.equal((html.match(/id="regional-copy"/g) || []).length, 1, `${host} ${lang}`);
        const services = await (await worker.fetch(new Request(`https://${host}/__i18n?lang=${lang}&path=%2Fservices`), files)).text();
        assert.doesNotMatch(/<title>[^<]*<\/title>/.exec(services)[0], /Europ/, `${host} ${lang} services`);
    }
});

test('los contratos y las notas internas no se publican', () => {
    for (const list of ['.assetsignore', '.cloudflareignore', 'firebase.json']) {
        const text = read(list);
        for (const name of ['Estandares-y-contrato', 'changes.txt', 'README.txt']) assert.ok(text.includes(name), `${list}: falta ${name}`);
    }
});

// ── Recursos versionados: un fichero inmutable no se edita en sitio ───────────

const HOMEPAGES = [
    'index.html', 'es/index.html', 'pt/index.html', '_national/es/index.html', '_national/pt/index.html',
    '_national/cr/index.html',
    '_national/com/index.html', '_national/com/es/index.html', '_national/com/pt/index.html'
];

test('las portadas cargan los mismos bundles versionados, que existen y son inmutables', () => {
    const headers = read('_headers');
    const used = new Set();
    for (const page of HOMEPAGES) {
        const html = read(page);
        const css = /href="(?:\.\.\/)?CSS\/(home\.v\d+\.min\.css)"/.exec(html)?.[1];
        const js = /src="(?:\.\.\/)?JS\/(home\.v\d+\.min\.js)"/.exec(html)?.[1];
        const critical = /data-critical-css="(home-v\d+)"/.exec(html)?.[1];
        assert.ok(css && js && critical, page);
        used.add(`${css} ${js} ${critical}`);
        assert.ok(existsSync(join(ROOT, 'CSS', css)) && existsSync(join(ROOT, 'JS', js)), page);
        for (const asset of [`/CSS/${css}`, `/JS/${js}`]) {
            const block = new RegExp(`^${asset.replace(/[.]/g, '\\.')}\\n\\s+Cache-Control: public, max-age=31536000, immutable`, 'm');
            assert.match(headers, block, `${page}: ${asset} necesita su entrada inmutable en _headers`);
        }
    }
        assert.equal(used.size, 1, `las nueve portadas cargan el mismo bundle: ${[...used].join(' | ')}`);
    const expectedJs = /src="(?:\.\.\/)?JS\/(home\.v\d+\.min\.js)"/.exec(read('index.html'))[1];
    for (const page of HOMEPAGES.map(p => p.replace('index.html', 'services.html'))) {
        const serviceJs = /src="(?:\.\.\/)?JS\/(home\.v\d+\.min\.js)"/.exec(read(page))?.[1];
        assert.equal(serviceJs, expectedJs, `${page}: debe cargar el mismo bundle JS vigente que las portadas`);
    }
});

test('el bundle de portada incluye las cinco regiones (incluida Costa Rica)', () => {
    const js = /src="(?:\.\.\/)?JS\/(home\.v\d+\.min\.js)"/.exec(read('index.html'))[1];
    const bundle = read(`JS/${js}`);
    assert.match(bundle, /elysiumdr\.com/);
    assert.match(bundle, /flag-\$\{/);
    assert.match(bundle, /COSTA RICA/);
    assert.doesNotMatch(bundle, /WORLDWIDE/);
    assert.doesNotMatch(bundle, /G-PY4LMCTNG9/, 'la portada carga GA4 por su cuenta con google-analytics.js; no debe duplicarlo');
});

test('ningún recurso inmutable se ha editado sin cambiarle el nombre o el ?v=', () => {
    const manifestPath = join(ROOT, 'scripts', 'fixtures', 'immutable-assets.json');
    const tracked = {
        'CSS/home.v20261001.min.css': 'name', 'CSS/home-critical.v20261001.min.css': 'name',
        'JS/home.v20261001.min.js': 'name', 'JS/home.v20261104.min.js': 'name', 'JS/home.v2026110402.min.js': 'name', 'JS/home.v2026110403.min.js': 'name', 'JS/home.v2026110404.min.js': 'name', 'JS/home.v2026110405.min.js': 'name', 'JS/home.v20261123.min.js': 'name', 'CSS/components.css': 'query'
    };
    const digest = relative => createHash('sha256').update(readFileSync(join(ROOT, relative))).digest('hex');
    const current = Object.fromEntries(Object.keys(tracked).map(relative => [relative, digest(relative)]));
    if (process.env.UPDATE_IMMUTABLE === '1') {
        writeFileSync(manifestPath, `${JSON.stringify(current, null, 2)}\n`);
        return;
    }
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    for (const [relative, kind] of Object.entries(tracked)) {
        assert.equal(current[relative], manifest[relative],
            `${relative} cambió y se sirve como «immutable» (un año): los navegadores que ya lo tienen no lo volverán a pedir. `
            + (kind === 'name'
                ? 'Cree una copia con otro nombre (home.vAAAAMMDD…), cámbiela en las portadas y en _headers, y actualice el manifiesto.'
                : 'Cambie el ?v= de components.css en todas las páginas y actualice el manifiesto.')
            + ' Manifiesto: UPDATE_IMMUTABLE=1 node --test scripts/regions.test.mjs');
    }
});

test('todas las páginas interiores piden components.css con el mismo ?v=', () => {
    const tokens = new Set();
    for (const [, dir] of TREES) {
        for (const page of PAGES.filter(Boolean)) {
            const token = /CSS\/components\.css\?v=(\d+)/.exec(read(treeFile(dir, page)))?.[1];
            assert.ok(token, `${dir}/${page}`);
            tokens.add(token);
        }
    }
    assert.equal(tokens.size, 1, `tokens distintos: ${[...tokens].join(', ')}`);
});

// ── Worker: el sitio global ───────────────────────────────────────────────────

const env = {
    ASSETS: {
        fetch(request) {
            const assetUrl = new URL(request.url);
            const asked = assetUrl.pathname + assetUrl.search;
            const body = request.method === 'HEAD' ? null
                : assetUrl.pathname === '/robots.txt' ? 'User-agent: *\nAllow: /\nSitemap: https://elysiumdr.eu/sitemap.xml\n' : 'ok';
            return new Response(body, {
                status: 200,
                headers: { 'X-Asset': asked, 'Content-Type': asked.endsWith('.txt') ? 'text/plain' : 'text/html' }
            });
        }
    },
    ELYSIUM_API_ORIGIN: 'https://example.invalid'
};

async function call(url, { country = null, cookie = null } = {}) {
    const headers = new Headers();
    if (cookie) headers.set('Cookie', cookie);
    const request = new Request(url, { headers });
    if (country) request.cf = { country };
    const response = await worker.fetch(request, env);
    return {
        status: response.status,
        location: response.headers.get('Location'),
        asset: response.headers.get('X-Asset'),
        cacheControl: response.headers.get('Cache-Control'),
        body: await response.text()
    };
}

const COM = 'https://elysiumdr.com';

test('.com — el Worker sirve la portada base en inglés con cualquier país', async () => {
    for (const country of [null, 'ES', 'PT', 'CR', 'BR', 'FR', 'US']) {
        const r = await call(`${COM}/`, { country });
        assert.equal(r.status, 200, String(country));
        assert.equal(r.asset, '/_national/com/', String(country));
    }
});

test('.com — /es/ y /pt/ son carpetas físicas globales (Costa Rica vive en elysiumdr.cr)', async () => {
    for (const [from, asset] of [
        ['/es/', '/_national/com/es/'],
        ['/pt/', '/_national/com/pt/'],
        ['/es/about', '/_national/com/es/about'],
        ['/pt/services', '/_national/com/pt/services'],
        ['/es/research/ontology-research', '/_national/com/es/research/ontology-research'],
        ['/about', '/_national/com/about'],
        ['/es/llms.txt', '/_national/com/es/llms.txt'],
        ['/llms-full.txt', '/_national/com/llms-full.txt']
    ]) {
        const r = await call(`${COM}${from}`);
        assert.equal(r.status, 200, from);
        assert.equal(r.asset, asset, from);
    }
});

test('.com — las URL se canonizan como en .eu', async () => {
    for (const [from, to, status] of [
        ['/es', '/es/', 307],
        ['/pt', '/pt/', 307],
        ['/es/about/', '/es/about', 307],
        ['/about/', '/about', 307],
        ['/es/about.html', '/es/about', 301],
        ['/about.html', '/about', 301],
        ['/es/index.html', '/es/', 301],
        ['/index.html', '/', 301],
        ['/en/services', '/services', 301],
        ['/en', '/', 301]
    ]) {
        const r = await call(`${COM}${from}`);
        assert.equal(r.status, status, from);
        assert.equal(r.location, `${COM}${to}`, from);
    }
});

test('.com — lo que no está traducido sale de los assets compartidos', async () => {
    for (const path of ['/Dr-Johnny-Piedra/', '/profiles', '/CSS/components.css', '/Images/Optimized/flag-cr-64.webp', '/VALTRIX%20Engineering/']) {
        const r = await call(`${COM}${path}`);
        assert.equal(r.status, 200, path);
        assert.equal(r.asset, path, path);
    }
    const legacy = await call(`${COM}/es/profiles`);
    assert.equal(legacy.status, 308);
    assert.equal(legacy.location, `${COM}/profiles?lang=es`);

    const crProfiles = await call(`${COM}/cr/profiles`);
    assert.equal(crProfiles.status, 301);
    assert.equal(crProfiles.location, 'https://elysiumdr.cr/profiles');
});

test('.com — la base interna no es una URL pública y /__i18n no existe', async () => {
    for (const path of ['/_national/com/', '/_national/com/es/about', '/_national/cr/', '/%5Fnational/com/']) {
        assert.equal((await call(`${COM}${path}`)).status, 404, path);
    }
    assert.equal((await call(`${COM}/__i18n?lang=es&path=/`)).status, 404);
    assert.equal((await call(`${COM}/__i18n?lang=en&path=/services`)).status, 404);
    assert.equal((await call(`${COM}/__i18n?lang=en&path=/cr/services`)).status, 404);
});

test('.com — Elysium Patrimonio vive solo en .eu, pero la biblioteca se sirve aquí, en la región', async () => {
    const patrimonio = await call(`${COM}/Gestor-Patrimonios/`);
    assert.equal(patrimonio.status, 301);
    assert.equal(patrimonio.location, 'https://elysiumdr.eu/Gestor-Patrimonios/');
    const crPatrimonio = await call(`${COM}/cr/Gestor-Patrimonios/`);
    assert.equal(crPatrimonio.status, 301);
    assert.equal(crPatrimonio.location, 'https://elysiumdr.cr/Gestor-Patrimonios/');
    // La biblioteca no salta a `.eu`: seguiría en otra región y en otro idioma.
    const library = await call(`${COM}/library`);
    assert.notEqual(library.status, 301);
    assert.equal(library.location, null);
});

test('.com — su sitemap publica su portada, services y sus páginas legales, en las tres carpetas', async () => {
    const r = await call(`${COM}/sitemap.xml`);
    assert.equal(r.status, 200);
    assert.equal(r.asset, null);
    const locations = [...r.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    // El resto de páginas declara como canónica la de .eu, .cr o .pt (`regional-seo.js`).
    assert.deepEqual(locations.sort(), ['', 'es/', 'pt/'].flatMap(folder => [`${COM}/${folder}`, `${COM}/${folder}services`, `${COM}/${folder}privacy`, `${COM}/${folder}terms`]).sort());
    assert.doesNotMatch(r.body, /<loc>https:\/\/elysiumdr\.eu|\.txt<|onboarding|thank-you|_national|\/cr\//);
    assert.match(r.body, /<loc>https:\/\/elysiumdr\.com\/<\/loc>(?:<xhtml:link [^>]+\/>)*<xhtml:link rel="alternate" hreflang="es-CR" href="https:\/\/elysiumdr\.cr\/"\/>/);
    assert.match(r.body, /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/);
    assert.match(r.body, /<xhtml:link rel="alternate" hreflang="es-CR" href="https:\/\/elysiumdr\.com\/es\/privacy"\/>/);
    assert.match(r.body, /<xhtml:link rel="alternate" hreflang="x-default" href="https:\/\/elysiumdr\.com\/privacy"\/>/);
});

test('.eu — sus aterrizajes de Costa Rica, España y Portugal ya no se sirven: cada uno va a su región', async () => {
    for (const [from, to] of [
        ['https://elysiumdr.eu/es/infraestructura-digital-pymes-costa-rica', 'https://elysiumdr.cr/'],
        ['https://elysiumdr.com/es/infraestructura-digital-pymes-costa-rica', 'https://elysiumdr.cr/'],
        ['https://elysiumdr.eu/es/infraestructura-digital-pymes-espana', 'https://elysiumdr.es/'],
        ['https://elysiumdr.eu/pt/infraestrutura-digital-pme-portugal', 'https://elysiumdr.pt/']
    ]) {
        const r = await call(from);
        assert.equal(r.status, 301, from);
        assert.equal(r.location, to, from);
    }
});

test('el idioma se resuelve en el cliente, sin variar el HTML del Worker por Accept-Language', async () => {
    const request = new Request('https://elysiumdr.eu/', {
        headers: { 'Accept-Language': 'es-ES,es;q=0.9,pt;q=0.8', Cookie: 'elysium_lang_pref=es; langOverride=true' }
    });
    request.cf = { country: 'DE' };
    const response = await worker.fetch(request, env);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('X-Asset'), '/');
});

test('los europass viven en .eu: los otros dominios redirigen, .eu los sirve', async () => {
    for (const origin of ['https://elysiumdr.es', 'https://elysiumdr.pt', 'https://elysiumdr.cr', COM]) {
        const cv = await call(`${origin}/CV/PT%20europass.pdf`);
        assert.equal(cv.status, 301, origin);
        assert.equal(cv.location, 'https://elysiumdr.eu/CV/PT%20europass.pdf', origin);
    }
    assert.notEqual((await call('https://elysiumdr.eu/CV/PT%20europass.pdf')).status, 301);
});

test('las etiquetas de las páginas y el sitemap de .eu coinciden con worker/regional-seo.js', async () => {
    const { execFileSync } = await import('node:child_process');
    // `--check` falla (y la prueba con él) si alguien edita una canónica a mano.
    execFileSync(process.execPath, [join(ROOT, 'scripts', 'build-regional-seo.mjs'), '--check'], { stdio: 'pipe' });
    const sitemap = read('sitemap.xml');
    const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    assert.ok(locations.every(location => location.startsWith('https://elysiumdr.eu/')));
    // Lo compartido en inglés; de /es/ y /pt/ solo lo legal, que es de .eu.
    assert.ok(locations.every(location => !/\/(?:es|pt)\//.test(location) || /\/(?:privacy|terms)$/.test(location)), locations.join('\n'));
    assert.doesNotMatch(sitemap, /\.txt</);
});

test('robots.txt no bloquea páginas con noindex: Google tiene que poder leerlo', () => {
    assert.doesNotMatch(read('robots.txt'), /^Disallow:\s*\/(?:Demo-arbol|profiles|admin)/m);
});

test('VALTRIX (prototipo) y /mcp no se indexan en ningún dominio', async () => {
    for (const url of [
        'https://elysiumdr.eu/VALTRIX/precios',
        'https://elysiumdr.es/VALTRIX%20Engineering/',
        'https://elysiumdr.pt/VALTRIX%20Engineering/contacto',
        `${COM}/VALTRIX%20Engineering/metodologia`,
        'https://elysiumdr.eu/mcp'
    ]) {
        const response = await worker.fetch(new Request(url), env);
        assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, nofollow', url);
    }
    const page = await worker.fetch(new Request('https://elysiumdr.eu/services'), env);
    assert.equal(page.headers.get('X-Robots-Tag'), null);
});

test('el idioma del navegador cuenta para las personas, no para los rastreadores', async () => {
    const source = read('JS/elysium-regions.js');
    // Abre elysiumdr.cr con ese navegador, en inglés, y devuelve lo que decide el script.
    const visit = async userAgent => {
        const asked = [];
        let ready = null;
        const window = { location: { href: 'https://elysiumdr.cr/' }, localStorage: { getItem: () => null, setItem() {} } };
        const document = { currentScript: { dataset: { region: 'CR' } }, addEventListener(type, run) { if (type === 'DOMContentLoaded') ready = run; } };
        runInNewContext(source, { window, document, URL, navigator: { userAgent, language: 'en-US' }, fetch: async url => { asked.push(String(url)); return { status: 204 }; } });
        await ready();
        return { language: window.ElysiumSitePreferences.deviceLanguage, asked: asked.length };
    };
    const crawlers = [
        'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/140.0.0.0 Safari/537.36',
        'Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)', 'GoogleOther', 'AdsBot-Google (+http://www.google.com/adsbot.html)',
        'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/140.0.0.0 Safari/537.36',
        'Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)', 'Mozilla/5.0 (compatible; Baiduspider/2.0)'
    ];
    for (const crawler of crawlers) assert.deepEqual(await visit(crawler), { language: undefined, asked: 0 }, crawler);
    const people = [
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
        'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
        'Mozilla/5.0 (Linux; Android 13; CUBOT P80) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
    ];
    for (const person of people) assert.deepEqual(await visit(person), { language: 'en', asked: 1 }, person);
    // Sin idioma de dispositivo, `.es`, `.pt` y `.cr` se quedan en el suyo.
    assert.match(read('JS/elysium-i18n.js'), /if \(deviceLanguage !== undefined\) \{[\s\S]{0,160}\}\s*return \{ language: configuration\.nativeLanguage, source: 'native' \};/);
});
