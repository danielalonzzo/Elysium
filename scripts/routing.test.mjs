/**
 * Pruebas del enrutado de `worker/index.js`.
 *
 * El enrutado es la pieza más fácil de romper sin enterarse: un fallo aquí no
 * se ve al abrir la portada, se ve tres clics después y solo desde un país
 * concreto. Ya pasó dos veces —los dominios nacionales daban 404 en todo lo que
 * no estaba traducido, y `/profiles` y `/admin` entraban en bucle infinito de
 * redirecciones— y ninguna de las dos se notó desde el navegador de casa.
 *
 * Se prueba el módulo real con un `env.ASSETS` falso que, en vez de servir el
 * fichero, anota qué ruta se le pidió. Así se comprueba la decisión del Worker
 * (a qué asset va, a dónde redirige, con qué código) sin desplegar nada. El
 * país llega en `request.cf.country`, igual que en producción.
 *
 * No cubre lo que decide Cloudflare por su cuenta: `html_handling`
 * (auto-trailing-slash), `_redirects` ni `_headers`.
 *
 * Uso:  node --test scripts/routing.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WORKER = join(ROOT, 'worker', 'index.js');
const worker = (await import(`file://${WORKER}`)).default;

// env.ASSETS falso: devuelve 200 y anota qué ruta se le pidió.
const env = {
    ASSETS: {
        fetch(request) {
            const assetUrl = new URL(request.url);
            const asked = assetUrl.pathname + assetUrl.search;
            const robotsFixture = [
                'User-agent: *',
                'Allow: /',
                'Disallow: /Demo-arbol/',
                '',
                'User-agent: GPTBot',
                'Allow: /',
                'Disallow: /Demo-arbol/',
                '',
                'Sitemap: https://elysiumdr.eu/sitemap.xml',
                ''
            ].join('\n');
            const body = request.method === 'HEAD'
                ? null
                : assetUrl.pathname === '/robots.txt' ? robotsFixture : 'ok';
            const contentType = assetUrl.pathname === '/robots.txt'
                ? 'text/plain'
                : assetUrl.pathname === '/sitemap.xml' ? 'application/xml' :
                    asked.endsWith('.txt') ? 'text/plain' : 'text/html';
            return new Response(body, {
                status: 200,
                headers: {
                    'X-Asset': asked,
                    'X-Asset-Method': request.method,
                    'Content-Type': contentType
                }
            });
        }
    },
    ELYSIUM_API_ORIGIN: 'https://example.invalid'
};

async function call(url, { country = null, cookie = null, method = 'GET', headers: extraHeaders = {} } = {}) {
    const headers = new Headers(extraHeaders);
    if (cookie) headers.set('Cookie', cookie);
    const request = new Request(url, { headers, method });
    if (country) request.cf = { country };
    const response = await worker.fetch(request, env);
    return {
        status: response.status,
        location: response.headers.get('Location'),
        asset: response.headers.get('X-Asset'),
        assetMethod: response.headers.get('X-Asset-Method'),
        cacheControl: response.headers.get('Cache-Control'),
        setCookie: response.headers.get('Set-Cookie'),
        contentType: response.headers.get('Content-Type'),
        allow: response.headers.get('Allow'),
        body: await response.text()
    };
}

// ── Sugerencia de región ─────────────────────────────────────────────────────

const EU = 'https://elysiumdr.eu/';
const HOMES = {
    EU,
    ES: 'https://elysiumdr.es/',
    PT: 'https://elysiumdr.pt/',
    CR: 'https://elysiumdr.cr/',
    GLOBAL: 'https://elysiumdr.com/'
};

function regionLookup(page) {
    const source = new URL(page);
    const endpoint = new URL('/__region', source);
    endpoint.searchParams.set('path', source.pathname);
    return endpoint.href;
}

test('cada sitio sirve su propia portada y solo sugiere la región correspondiente', async () => {
    for (const [from, page] of Object.entries(HOMES)) {
        for (const [country, destination] of [
            ['PL', 'EU'], ['GB', 'EU'], ['NO', 'EU'], ['CH', 'EU'], ['CY', 'EU'],
            ['ES', 'ES'], ['PT', 'PT'], ['CR', 'CR'], ['CA', 'GLOBAL'], ['MX', 'GLOBAL'], ['BR', 'GLOBAL']
        ]) {
            const context = `${country} en ${page}`;
            const html = await call(page, { country });
            assert.equal(html.status, 200, context);
            assert.equal(html.location, null, context);

            const result = await call(regionLookup(page), { country });
            assert.equal(result.status, from === destination ? 204 : 200, context);
            assert.equal(result.location, null, context);
            assert.equal(result.cacheControl, 'private, no-store', context);
            if (from !== destination) {
                assert.deepEqual(JSON.parse(result.body), { region: destination, url: HOMES[destination] }, context);
            }
        }
    }
});

test('sin un país disponible se mantiene el sitio sin sugerir otro', async () => {
    for (const country of [null, 'XX', 'T1']) {
        const r = await call(regionLookup(EU), { country });
        assert.equal(r.status, 204);
    }
});

test('la sugerencia enlaza a la misma página pública en la región recomendada', async () => {
    const source = 'https://elysiumdr.eu/es/research/ontology-research?lang=es';
    assert.equal((await call(source, { country: 'CR' })).location, null);
    const r = await call(regionLookup(source), { country: 'CR' });
    assert.deepEqual(JSON.parse(r.body), {
        region: 'CR',
        url: 'https://elysiumdr.cr/research/ontology-research'
    });
    assert.equal((await call(regionLookup('https://elysiumdr.com/cr/admin'), { country: 'PT' })).status, 404);
    assert.equal((await call(regionLookup(EU), { country: 'PT', method: 'POST' })).status, 405);
});

test('los enlaces explícitos de idioma no cambian de dominio ni crean una cookie de región', async () => {
    for (const query of ['lang=de', 'lang=es', 'lang=pt', 'lang=en', 'override=true', 'region=EU']) {
        const r = await call(`${EU}?${query}`, { country: 'ES' });
        assert.equal(r.status, 200, query);
        assert.equal(r.location, null, query);
        assert.equal(r.setCookie, null, query);
    }
});

test('.eu — /en/services se canoniza a /services', async () => {
    const r = await call('https://elysiumdr.eu/en/services');
    assert.equal(r.status, 301);
    assert.equal(r.location, 'https://elysiumdr.eu/services');
});

test('.eu — los alias de la portada inglesa conservan el idioma sin cambiar de dominio', async () => {
    for (const from of [
        'https://elysiumdr.eu/en',
        'https://elysiumdr.eu/en/',
        'https://elysiumdr.eu/en/index',
        'https://elysiumdr.eu/en/index.html'
    ]) {
        const r = await call(from, { country: 'ES' });
        assert.equal(r.status, 301, from);
        assert.equal(r.location, 'https://elysiumdr.eu/?lang=en', from);
    }
});

test('.eu — www va al ápice', async () => {
    const r = await call('https://www.elysiumdr.eu/', { country: 'ES' });
    assert.equal(r.status, 301);
    assert.equal(r.location, 'https://elysiumdr.eu/');
});

// ── Dominios nacionales ──────────────────────────────────────────────────────

const NATIONAL_PAGES = new Map([
    ['es', [
        '', 'about', 'case-pmorais', 'case-valtrix', 'contact',
        'danielalonzzo', 'llms-full.txt', 'llms.txt',
        'onboarding', 'portfolio', 'privacy',
        'prototype-pmorais', 'prototype-valtrix', 'research',
        'research/data-driven-sme-intelligence', 'research/ontology-research',
        'review-aarias', 'review-jmorales', 'review-pmorais', 'review-puravidapets', 'services', 'terms', 'thank-you'
    ]],
    ['pt', [
        '', 'about', 'case-pmorais', 'case-valtrix', 'contact',
        'danielalonzzo', 'llms-full.txt', 'llms.txt', 'onboarding', 'portfolio', 'privacy',
        'prototype-pmorais', 'prototype-valtrix', 'research',
        'research/data-driven-sme-intelligence', 'research/ontology-research',
        'review-aarias', 'review-jmorales', 'review-pmorais', 'review-puravidapets', 'services', 'terms', 'thank-you'
    ]]
]);

function nationalAsset(language, page) {
    return page ? `/_national/${language}/${page}` : `/_national/${language}/`;
}

function nationalFile(language, page) {
    const filename = !page ? 'index.html' : page.endsWith('.txt') ? page : `${page}.html`;
    return join(ROOT, '_national', language, filename);
}

function nationalPageIsNoindex(language, page) {
    if (page.endsWith('.txt')) return false;
    return /\bnoindex\b/i.test(readFileSync(nationalFile(language, page), 'utf8'));
}

test('.es — la portada sirve el español', async () => {
    const r = await call('https://elysiumdr.es/');
    assert.equal(r.status, 200);
    assert.equal(r.asset, '/_national/es/');
    assert.equal(r.cacheControl, 'no-cache, max-age=0, must-revalidate');
});

test('.es — todas las páginas nacionales salen de la base privada española', async () => {
    for (const page of NATIONAL_PAGES.get('es')) {
        const path = page ? `/${page}` : '/';
        const r = await call(`https://elysiumdr.es${path}`);
        assert.equal(r.status, 200, page || 'index');
        assert.equal(r.asset, nationalAsset('es', page), page || 'index');
        assert.equal(existsSync(nationalFile('es', page)), true, page || 'index');
    }
});

test('.es — lo que no está traducido se sirve de la raíz, no da 404', async () => {
    for (const path of [
        '/profiles', '/admin', '/auth-action', '/Demo-arbol/',
        '/Dr-Johnny-Piedra/', '/proyecto/', '/VALTRIX%20Engineering/',
        '/Vet-Dr-Valladares/', '/selva-y-sal', '/CSS/base.css',
        '/Images/logo.png', '/JS/main.js', '/favicon.svg'
    ]) {
        const r = await call(`https://elysiumdr.es${path}`);
        assert.equal(r.status, 200, path);
        assert.equal(r.asset, path, path);
    }
});

test('.es/.pt — Elysium Patrimonio vive solo en .eu (un origen: una PWA, una sesión)', async () => {
    for (const [from, to] of [
        ['https://elysiumdr.es/Gestor-Patrimonios/', 'https://elysiumdr.eu/Gestor-Patrimonios/'],
        ['https://elysiumdr.pt/Gestor-Patrimonios/js/app.js?v=1', 'https://elysiumdr.eu/Gestor-Patrimonios/js/app.js?v=1'],
        ['https://elysiumdr.es/Gestor-Patrimonios', 'https://elysiumdr.eu/Gestor-Patrimonios']
    ]) {
        const r = await call(from);
        assert.equal(r.status, 301, from);
        assert.equal(r.location, to, from);
    }
    const eu = await call('https://elysiumdr.eu/Gestor-Patrimonios/');
    assert.equal(eu.status, 200);
    assert.equal(eu.asset, '/Gestor-Patrimonios/');
});

test('.es/.pt — index.html y los HTML localizados canonizan a la URL nacional', async () => {
    for (const [from, to] of [
        ['https://elysiumdr.es/index.html?ref=old', 'https://elysiumdr.es/?ref=old'],
        ['https://elysiumdr.es/services.html', 'https://elysiumdr.es/services'],
        ['https://elysiumdr.es/research/ontology-research.html', 'https://elysiumdr.es/research/ontology-research'],
        ['https://elysiumdr.pt/index', 'https://elysiumdr.pt/'],
        ['https://elysiumdr.pt/services.html', 'https://elysiumdr.pt/services']
    ]) {
        const r = await call(from);
        assert.equal(r.status, 301, from);
        assert.equal(r.location, to, from);
        assert.equal(r.asset, null, from);
    }
});

test('.es — /profiles ya no entra en bucle de redirecciones', async () => {
    const r = await call('https://elysiumdr.es/profiles?subscribe=basic_maintenance');
    assert.equal(r.status, 200);
    assert.equal(r.asset, '/profiles?subscribe=basic_maintenance');
});

test('.es — el prefijo /es/ se canoniza a la raíz del dominio', async () => {
    const r = await call('https://elysiumdr.es/es/services');
    assert.equal(r.status, 301);
    assert.equal(r.location, 'https://elysiumdr.es/services');
});

test('.es — el prefijo propio exacto y su query se canonizan dentro de .es', async () => {
    assert.equal((await call('https://elysiumdr.es/es')).location, 'https://elysiumdr.es/');
    assert.equal(
        (await call('https://elysiumdr.es/es/research?from=legacy')).location,
        'https://elysiumdr.es/research?from=legacy'
    );
});

test('.es — un prefijo portugués conserva ruta e idioma dentro de España', async () => {
    const r = await call('https://elysiumdr.es/pt/portfolio');
    assert.equal(r.status, 302);
    assert.equal(r.location, 'https://elysiumdr.es/portfolio?lang=pt');
    assert.equal(r.cacheControl, 'no-store');
});

test('.es — un prefijo inglés conserva ruta e idioma dentro de España', async () => {
    const r = await call('https://elysiumdr.es/en/services');
    assert.equal(r.status, 302);
    assert.equal(r.location, 'https://elysiumdr.es/services?lang=en');
});

test('.es — la barra final se canoniza', async () => {
    const r = await call('https://elysiumdr.es/research/');
    assert.equal(r.status, 307);
    assert.equal(r.location, 'https://elysiumdr.es/research');
});

test('.pt — la portada sirve el portugués', async () => {
    const r = await call('https://elysiumdr.pt/');
    assert.equal(r.asset, '/_national/pt/');
    assert.equal(r.cacheControl, 'no-cache, max-age=0, must-revalidate');
});

test('.pt — todas las páginas nacionales salen de la base privada portuguesa', async () => {
    for (const page of NATIONAL_PAGES.get('pt')) {
        const path = page ? `/${page}` : '/';
        const r = await call(`https://elysiumdr.pt${path}`);
        assert.equal(r.status, 200, page || 'index');
        assert.equal(r.asset, nationalAsset('pt', page), page || 'index');
        assert.equal(existsSync(nationalFile('pt', page)), true, page || 'index');
    }
});

test('.pt — las páginas compartidas siguen en la raíz', async () => {
    assert.equal((await call('https://elysiumdr.pt/profiles')).asset, '/profiles');
    assert.equal((await call('https://elysiumdr.pt/Dr-Johnny-Piedra/')).asset, '/Dr-Johnny-Piedra/');
});

test('.pt — un prefijo español conserva ruta e idioma dentro de Portugal', async () => {
    const r = await call('https://elysiumdr.pt/es/about');
    assert.equal(r.status, 302);
    assert.equal(r.location, 'https://elysiumdr.pt/about?lang=es');
});

test('.pt — un prefijo inglés conserva ruta e idioma dentro de Portugal', async () => {
    const r = await call('https://elysiumdr.pt/en/services');
    assert.equal(r.status, 302);
    assert.equal(r.location, 'https://elysiumdr.pt/services?lang=en');
});

test('.pt — el prefijo propio se canoniza sin salir de .pt', async () => {
    assert.equal(
        (await call('https://elysiumdr.pt/pt/services?from=legacy')).location,
        'https://elysiumdr.pt/services?from=legacy'
    );
    assert.equal((await call('https://elysiumdr.pt/pt')).location, 'https://elysiumdr.pt/');
});

test('.pt — www va al ápice conservando la ruta', async () => {
    const r = await call('https://www.elysiumdr.pt/services');
    assert.equal(r.status, 301);
    assert.equal(r.location, 'https://elysiumdr.pt/services');
});

test('las landings regionales heredadas tienen una sola región canónica', async () => {
    for (const [from, to] of [
        [
            'https://elysiumdr.es/infraestructura-digital-pymes-costa-rica?src=old',
            'https://elysiumdr.cr/?src=old'
        ],
        [
            'https://elysiumdr.eu/es/infraestructura-digital-pymes-costa-rica',
            'https://elysiumdr.cr/'
        ],
        [
            'https://elysiumdr.com/es/infraestructura-digital-pymes-costa-rica.html',
            'https://elysiumdr.cr/'
        ],
        [
            'https://elysiumdr.com/es/infraestructura-digital-pymes-costa-rica',
            'https://elysiumdr.cr/'
        ],
        [
            // Primero la sección vieja pasa al dominio nuevo conservando la ruta…
            'https://elysiumdr.com/cr/infraestructura-digital-pymes-costa-rica',
            'https://elysiumdr.cr/infraestructura-digital-pymes-costa-rica'
        ],
        [
            // …y allí la landing heredada va a la portada.
            'https://elysiumdr.cr/infraestructura-digital-pymes-costa-rica',
            'https://elysiumdr.cr/'
        ],
        [
            'https://elysiumdr.es/infraestructura-digital-pymes-espana.html?src=old',
            'https://elysiumdr.es/?src=old'
        ],
        [
            'https://elysiumdr.pt/infraestrutura-digital-pme-portugal/',
            'https://elysiumdr.pt/'
        ],
        [
            'https://elysiumdr.eu/es/infraestructura-digital-pymes-espana',
            'https://elysiumdr.es/'
        ],
        [
            'https://elysiumdr.eu/pt/infraestrutura-digital-pme-portugal',
            'https://elysiumdr.pt/'
        ]
    ]) {
        const r = await call(from);
        assert.equal(r.status, 301, from);
        assert.equal(r.location, to, from);
        assert.equal(r.asset, null, from);
    }

    // Costa Rica vive en su dominio, desde su base privada y sin prefijo.
    const costaRica = await call('https://elysiumdr.cr/');
    assert.equal(costaRica.status, 200);
    assert.equal(costaRica.asset, '/_national/cr/');
});

test('elysiumdr.cr se sirve como .es y .pt: base privada sin prefijo, idioma nativo español', async () => {
    for (const [url, asset] of [
        ['https://elysiumdr.cr/services', '/_national/cr/services'],
        ['https://elysiumdr.cr/research/ontology-research', '/_national/cr/research/ontology-research'],
        ['https://elysiumdr.cr/llms.txt', '/_national/cr/llms.txt'],
        ['https://elysiumdr.cr/llms-full.txt', '/_national/cr/llms-full.txt'],
        ['https://elysiumdr.cr/danielalonzzo', '/_national/cr/danielalonzzo']
    ]) {
        const r = await call(url);
        assert.equal(r.status, 200, url);
        assert.equal(r.asset, asset, url);
    }
    // Lo que no es una página traducida sale de la raíz compartida.
    for (const [url, asset] of [
        ['https://elysiumdr.cr/CSS/base.css', '/CSS/base.css'],
        ['https://elysiumdr.cr/favicon-32.png', '/favicon-32.png'],
        ['https://elysiumdr.cr/crm.webmanifest', '/crm.webmanifest']
    ]) {
        const r = await call(url);
        assert.equal(r.status, 200, url);
        assert.equal(r.asset, asset, url);
    }
    for (const [from, to, status] of [
        // `/es/` es el idioma nativo de `.cr`: se quita, sin `?lang=`.
        ['https://elysiumdr.cr/es/services?x=1', 'https://elysiumdr.cr/services?x=1', 301],
        ['https://elysiumdr.cr/en/services', 'https://elysiumdr.cr/services?lang=en', 302],
        ['https://elysiumdr.cr/pt/', 'https://elysiumdr.cr/?lang=pt', 302],
        ['https://elysiumdr.cr/services.html', 'https://elysiumdr.cr/services', 301],
        ['https://elysiumdr.cr/index.html', 'https://elysiumdr.cr/', 301],
        // Un enlace viejo con el prefijo de `.com/cr/` pegado sobre el dominio nuevo.
        ['https://elysiumdr.cr/cr/services?x=1', 'https://elysiumdr.cr/services?x=1', 301],
        ['https://elysiumdr.cr/cr', 'https://elysiumdr.cr/', 301],
        ['https://www.elysiumdr.cr/about', 'https://elysiumdr.cr/about', 301],
        ['https://elysiumdr.cr/es/p', 'https://elysiumdr.cr/portfolio', 301],
        ['https://elysiumdr.cr/tools', 'https://tools.elysiumdr.eu/es/', 301],
        ['https://elysiumdr.com/cr/sitemap.xml', 'https://elysiumdr.cr/sitemap.xml', 301]
    ]) {
        const r = await call(from);
        assert.equal(r.status, status, from);
        assert.equal(r.location, to, from);
    }
    const internal = await call('https://elysiumdr.cr/_national/cr/services');
    assert.equal(internal.status, 404);
});

test('elysiumdr.com/cr y /cr/* redirigen (301) a elysiumdr.cr con la misma ruta y el mismo query string', async () => {
    for (const [from, to] of [
        ['https://elysiumdr.com/cr', 'https://elysiumdr.cr/'],
        ['https://elysiumdr.com/cr/', 'https://elysiumdr.cr/'],
        ['https://elysiumdr.com/cr/services?x=1', 'https://elysiumdr.cr/services?x=1'],
        ['https://elysiumdr.com/cr/?region=CR', 'https://elysiumdr.cr/?region=CR'],
        ['https://elysiumdr.com/cr/research/ontology-research', 'https://elysiumdr.cr/research/ontology-research'],
        ['https://elysiumdr.com/cr/llms.txt', 'https://elysiumdr.cr/llms.txt'],
        ['https://elysiumdr.com/cr/sitemap.xml', 'https://elysiumdr.cr/sitemap.xml'],
        ['https://elysiumdr.com/cr/library?region=CR', 'https://elysiumdr.cr/library?region=CR'],
        ['https://www.elysiumdr.com/cr/about', 'https://elysiumdr.com/cr/about']
    ]) {
        for (const method of ['GET', 'HEAD']) {
            const r = await call(from, { method });
            assert.equal(r.status, 301, `${method} ${from}`);
            assert.equal(r.location, to, `${method} ${from}`);
            assert.equal(r.asset, null, `${method} ${from}: no debe tocar los assets`);
        }
    }
});

test('solo el segmento /cr exacto se redirige: /crm.webmanifest y las rutas que empiezan por «cr» sin barra no', async () => {
    for (const path of ['/crm.webmanifest', '/cr-test', '/crx', '/cr.html', '/crm', '/CR/']) {
        const r = await call(`https://elysiumdr.com${path}`);
        assert.ok(!(r.status === 301 && (r.location || '').startsWith('https://elysiumdr.cr')), `${path} no debe ir a elysiumdr.cr`);
    }
    const manifest = await call('https://elysiumdr.com/crm.webmanifest');
    assert.equal(manifest.status, 200);
    assert.equal(manifest.asset, '/crm.webmanifest');
    // En .es, .pt y .eu `/cr` no es nada especial.
    for (const origin of ['https://elysiumdr.es', 'https://elysiumdr.pt', 'https://elysiumdr.eu']) {
        const r = await call(`${origin}/cr/services`);
        assert.notEqual(r.location, 'https://elysiumdr.cr/services', origin);
    }
});

test('elysiumdr.cr publica su propio sitemap y robots sin prefijo /cr/', async () => {
    const sitemap = await call('https://elysiumdr.cr/sitemap.xml');
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.body, /<loc>https:\/\/elysiumdr\.cr\/<\/loc>/);
    assert.match(sitemap.body, /<loc>https:\/\/elysiumdr\.cr\/services<\/loc>/);
    assert.doesNotMatch(sitemap.body, /\/cr\//);
    assert.doesNotMatch(sitemap.body, /<loc>https:\/\/elysiumdr\.com/);
    assert.doesNotMatch(sitemap.body, /onboarding|thank-you/);

    const robots = await call('https://elysiumdr.cr/robots.txt');
    assert.equal(robots.status, 200);
    assert.match(robots.body, /Sitemap: https:\/\/elysiumdr\.cr\/sitemap\.xml/);

    const global = await call('https://elysiumdr.com/sitemap.xml');
    assert.doesNotMatch(global.body, /elysiumdr\.com\/cr\//, 'Costa Rica ya no se publica en el sitemap de .com');
});

test('la traducción dinámica de elysiumdr.cr pide la página sin prefijo', async () => {
    const ok = await call('https://elysiumdr.cr/__i18n?lang=en&path=%2Fservices');
    assert.equal(ok.status, 200);
    assert.equal(ok.asset, '/services');
    const pt = await call('https://elysiumdr.cr/__i18n?lang=pt&path=%2F');
    assert.equal(pt.status, 200);
    assert.equal(pt.asset, '/pt/');
    const prefixed = await call('https://elysiumdr.cr/__i18n?lang=en&path=%2Fcr%2Fservices');
    assert.equal(prefixed.status, 404);
});

test('/p y sus variantes se canonizan a portfolio sin cambiar de región', async () => {
    for (const [from, to, status = 301] of [
        ['https://elysiumdr.eu/p', 'https://elysiumdr.eu/portfolio'],
        ['https://elysiumdr.eu/es/p.html?x=1', 'https://elysiumdr.eu/es/portfolio?x=1'],
        ['https://elysiumdr.eu/pt/p/', 'https://elysiumdr.eu/pt/portfolio'],
        ['https://elysiumdr.es/p.html', 'https://elysiumdr.es/portfolio'],
        ['https://elysiumdr.pt/es/p', 'https://elysiumdr.pt/portfolio?lang=es', 302],
        ['https://elysiumdr.es/pt/p?from=legacy', 'https://elysiumdr.es/portfolio?from=legacy&lang=pt', 302]
    ]) {
        const r = await call(from);
        assert.equal(r.status, status, from);
        assert.equal(r.location, to, from);
    }
});

test('los proyectos retirados del portafolio llevan al portafolio, en su región y su idioma', async () => {
    for (const origin of ['https://elysiumdr.eu', 'https://elysiumdr.es', 'https://elysiumdr.pt', 'https://elysiumdr.cr', 'https://elysiumdr.com']) {
        for (const page of ['case-moyra', 'prototype-moyra', 'prototype-selva-y-sal']) {
            const r = await call(`${origin}/${page}.html?from=old`);
            assert.equal(r.status, 301, `${origin}/${page}`);
            assert.equal(r.location, `${origin}/portfolio?from=old`, `${origin}/${page}`);
            assert.equal(r.asset, null, `${origin}/${page}`);
        }
    }
    assert.equal((await call('https://elysiumdr.eu/es/case-moyra')).location, 'https://elysiumdr.eu/es/portfolio');
    assert.equal((await call('https://elysiumdr.com/pt/prototype-moyra')).location, 'https://elysiumdr.com/pt/portfolio');
    // El CRM sí los enseña: sus demos siguen respondiendo.
    assert.notEqual((await call('https://elysiumdr.eu/Demo-arbol/')).status, 301);
    assert.notEqual((await call('https://elysiumdr.eu/selva-y-sal')).location, 'https://elysiumdr.eu/portfolio');
});

// ── SEO por host ────────────────────────────────────────────────────────────

test('.es/.pt — sitemap solo contiene canónicas indexables del mismo dominio', async () => {
    for (const [language, host] of [['es', 'elysiumdr.es'], ['pt', 'elysiumdr.pt']]) {
        const origin = `https://${host}`;
        const r = await call(`${origin}/sitemap.xml`);
        assert.equal(r.status, 200, host);
        assert.equal(r.asset, null, host);
        assert.equal(r.contentType, 'application/xml; charset=utf-8', host);
        assert.match(r.body, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset\b/, host);

        const excludedByRegion = new Set();
        const expected = NATIONAL_PAGES.get(language)
            // `llms.txt` no es una página: se anuncia en robots.txt, no en el sitemap.
            .filter(page => !page.endsWith('.txt'))
            .filter(page => !nationalPageIsNoindex(language, page) && !excludedByRegion.has(page))
            .map(page => page ? `${origin}/${page}` : `${origin}/`);
        const locations = [...r.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);

        assert.deepEqual(locations, expected, host);
        assert.equal(locations.length, 19, host);
        assert.equal(locations.every(location => location.startsWith(`${origin}/`)), true, host);
        // Los hreflang sí nombran los otros dominios: es el grupo de cada página.
        assert.doesNotMatch(r.body, /<loc>https:\/\/elysiumdr\.eu|\/_national\/|\/__i18n/, host);
        assert.match(r.body, new RegExp(`<loc>${origin}/about</loc><xhtml:link rel="alternate" hreflang="en" href="https://elysiumdr\\.eu/about"/>`), host);
        // Las comerciales se reparten por país: el inglés sin país es de Global.
        assert.match(r.body, new RegExp(`<loc>${origin}/services</loc>(?:<xhtml:link [^>]+/>)*<xhtml:link rel="alternate" hreflang="en" href="https://elysiumdr\\.com/services"/>`), host);
        assert.doesNotMatch(r.body, /elysiumdr\.(?:eu|es|pt|cr)\/(?:es|pt)\//, host);
        assert.doesNotMatch(r.body, /\/(?:onboarding|thank-you)<\/loc>/, host);
    }
});

test('.eu — su sitemap físico permanece intacto', async () => {
    const r = await call('https://elysiumdr.eu/sitemap.xml');
    assert.equal(r.status, 200);
    assert.equal(r.asset, '/sitemap.xml');
    assert.equal(r.body, 'ok');
});

test('sitemap nacional admite HEAD, no POST', async () => {
    const head = await call('https://elysiumdr.es/sitemap.xml', { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(head.contentType, 'application/xml; charset=utf-8');
    assert.equal(head.body, '');

    const post = await call('https://elysiumdr.pt/sitemap.xml', { method: 'POST' });
    assert.equal(post.status, 405);
    assert.equal(post.allow, 'GET, HEAD');
});

test('robots.txt es host-specific y bloquea solo los namespaces internos en cada grupo', async () => {
    for (const host of ['elysiumdr.eu', 'elysiumdr.es', 'elysiumdr.pt']) {
        const r = await call(`https://${host}/robots.txt`);
        assert.equal(r.status, 200, host);
        assert.equal(r.asset, null, host);
        assert.equal(r.contentType, 'text/plain; charset=utf-8', host);
        assert.match(r.body, new RegExp(`^Sitemap: https://${host.replaceAll('.', '\\.')}\/sitemap\\.xml$`, 'm'), host);
        assert.equal((r.body.match(/^User-agent:/gm) || []).length, 2, host);
        assert.equal((r.body.match(/^Disallow: \/_national\/$/gm) || []).length, 2, host);
        assert.equal((r.body.match(/^Disallow: \/__i18n$/gm) || []).length, 2, host);
        assert.match(r.body, /^Allow: \/$/m, host);
        assert.doesNotMatch(r.body, /^Disallow: \/$/m, host);
        if (host !== 'elysiumdr.eu') assert.doesNotMatch(r.body, /elysiumdr\.eu/, host);
        // La biblioteca solo existe en .eu, y sus libros viven en KV: su
        // sitemap va aparte y solo lo anuncia ese dominio.
        if (host === 'elysiumdr.eu') assert.match(r.body, /^Sitemap: https:\/\/elysiumdr\.eu\/library\/sitemap\.xml$/m, host);
        else assert.doesNotMatch(r.body, /library\/sitemap/, host);
        assert.equal((r.body.match(/^Sitemap:/gm) || []).length, host === 'elysiumdr.eu' ? 2 : 1, host);
    }
});

test('robots.txt admite HEAD, no POST', async () => {
    const head = await call('https://elysiumdr.pt/robots.txt', { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(head.asset, null);
    assert.equal(head.body, '');

    const post = await call('https://elysiumdr.eu/robots.txt', { method: 'POST' });
    assert.equal(post.status, 405);
    assert.equal(post.allow, 'GET, HEAD');
});

// ── Bases nacionales privadas y fuente same-origin para i18n ───────────────────

test('/_national nunca es una URL pública, ni siquiera escapada', async () => {
    for (const origin of ['https://elysiumdr.eu', 'https://elysiumdr.es', 'https://elysiumdr.pt']) {
        for (const path of [
            '/_national', '/_national/', '/_national/es/', '/_national/pt/services',
            '/%5fnational/es/', '/%255fnational%252fpt%252fservices'
        ]) {
            const r = await call(origin + path);
            assert.equal(r.status, 404, `${origin}${path}`);
            assert.equal(r.asset, null, `${origin}${path}`);
            assert.equal(r.cacheControl, 'no-store', `${origin}${path}`);
        }
    }
    assert.equal((await call('https://elysiumdr.eu/_nationality')).status, 200);
});

test('/__i18n entrega cada idioma europeo sin navegar ni cambiar el host nacional', async () => {
    const targets = new Map([
        ['en', '/services'],
        ['es', '/es/services'],
        ['pt', '/pt/services']
    ]);

    for (const origin of ['https://elysiumdr.es', 'https://elysiumdr.pt']) {
        for (const [lang, asset] of targets) {
            const params = new URLSearchParams({ lang, path: '/services' });
            const r = await call(`${origin}/__i18n?${params}`);
            assert.equal(r.status, 200, `${origin} ${lang}`);
            assert.equal(r.asset, asset, `${origin} ${lang}`);
            assert.equal(r.location, null, `${origin} ${lang}`);
            assert.equal(r.contentType, 'text/html; charset=utf-8', `${origin} ${lang}`);
            assert.equal(r.cacheControl, 'no-store', `${origin} ${lang}`);
        }
    }
});

test('/__i18n resuelve las tres portadas físicas europeas', async () => {
    for (const [lang, asset] of [['en', '/'], ['es', '/es/'], ['pt', '/pt/']]) {
        const params = new URLSearchParams({ lang, path: '/' });
        assert.equal((await call(`https://elysiumdr.es/__i18n?${params}`)).asset, asset, lang);
        assert.equal((await call(`https://elysiumdr.pt/__i18n?${params}`)).asset, asset, lang);
    }
});

test('/__i18n conserva rutas comunes anidadas', async () => {
    const path = '/research/ontology-research';
    for (const [lang, asset] of [
        ['en', path], ['es', `/es${path}`], ['pt', `/pt${path}`]
    ]) {
        const params = new URLSearchParams({ lang, path });
        assert.equal((await call(`https://elysiumdr.pt/__i18n?${params}`)).asset, asset, lang);
    }
});

test('/__i18n no mezcla landings regionales con la portada de otro idioma', async () => {
    for (const [origin, path] of [
        ['https://elysiumdr.es', '/infraestructura-digital-pymes-espana'],
        ['https://elysiumdr.es', '/infraestructura-digital-pymes-costa-rica'],
        ['https://elysiumdr.pt', '/infraestrutura-digital-pme-portugal']
    ]) {
        const params = new URLSearchParams({ lang: 'en', path });
        const r = await call(`${origin}/__i18n?${params}`);
        assert.equal(r.status, 404, `${origin}${path}`);
        assert.equal(r.asset, null, `${origin}${path}`);
    }
});

test('/__i18n solo acepta una combinación exacta y segura de lang/path', async () => {
    const invalidQueries = [
        '',
        'lang=en',
        'path=%2Fservices',
        'lang=fr&path=%2Fservices',
        'lang=en&lang=pt&path=%2Fservices',
        'lang=en&path=%2Fservices&path=%2Fabout',
        'lang=en&path=services',
        'lang=en&path=%2Fservices%2F',
        'lang=en&path=%2F..%2Fprivacy',
        'lang=en&path=%2F%252e%252e%2Fprivacy',
        'lang=en&path=%2F%255c..%255cprivacy',
        'lang=en&path=%2F%2Fevil.example'
    ];
    for (const query of invalidQueries) {
        const r = await call(`https://elysiumdr.es/__i18n?${query}`);
        assert.equal(r.status, 400, query);
        assert.equal(r.asset, null, query);
    }
});

test('/__i18n no expone páginas arbitrarias ni recursos que no sean HTML', async () => {
    for (const path of ['/admin', '/profiles', '/css/base', '/llms']) {
        const params = new URLSearchParams({ lang: 'en', path });
        const r = await call(`https://elysiumdr.es/__i18n?${params}`);
        assert.equal(r.status, 404, path);
        assert.equal(r.asset, null, path);
    }
});

test('/__i18n solo existe en .es, .pt y .cr, y solo admite GET o HEAD', async () => {
    const query = new URLSearchParams({ lang: 'en', path: '/services' });
    assert.equal((await call(`https://elysiumdr.eu/__i18n?${query}`)).status, 404);
    assert.equal((await call(`https://elysiumdr.es/__i18n/extra?${query}`)).status, 404);
    assert.equal((await call(`https://elysiumdr.com/__i18n?${query}`)).status, 404);

    const crQuery = new URLSearchParams({ lang: 'en', path: '/cr/services' });
    assert.equal((await call(`https://elysiumdr.com/__i18n?${crQuery}`)).status, 404);
    const crRes = await call(`https://elysiumdr.cr/__i18n?${query}`);
    assert.equal(crRes.status, 200);
    assert.equal(crRes.asset, '/services');
    assert.equal((await call(`https://elysiumdr.cr/__i18n?lang=en&path=%2Fservices%2F`)).status, 400);

    const post = await call(`https://elysiumdr.es/__i18n?${query}`, { method: 'POST' });
    assert.equal(post.status, 405);
    assert.equal(post.allow, 'GET, HEAD');
    assert.equal(post.asset, null);

    const head = await call(`https://elysiumdr.pt/__i18n?${query}`, { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(head.asset, '/services');
    assert.equal(head.assetMethod, 'HEAD');
    assert.equal(head.body, '');
});

// ── Rutas heredadas, solo en .eu ─────────────────────────────────────────────

test('.eu — /es/profiles sigue redirigiendo al portal con idioma', async () => {
    const r = await call('https://elysiumdr.eu/es/profiles');
    assert.equal(r.status, 308);
    assert.equal(r.location, 'https://elysiumdr.eu/profiles?lang=es');
});

test('.eu — /admin/ vuelve al CRM', async () => {
    const r = await call('https://elysiumdr.eu/admin/?x=1');
    assert.equal(r.status, 308);
    assert.equal(r.location, 'https://elysiumdr.eu/admin?x=1');
});

test('.eu — los idiomas siguen accesibles por prefijo', async () => {
    assert.equal((await call('https://elysiumdr.eu/es/services')).asset, '/es/services');
    assert.equal((await call('https://elysiumdr.eu/pt/services')).asset, '/pt/services');
});

// ── La API sigue saliendo por el proxy en todos los dominios ─────────────────

test('/api/ no lo toca la localización: llega al backend desde cualquier dominio', async () => {
    for (const origin of ['https://elysiumdr.es', 'https://elysiumdr.pt', 'https://elysiumdr.eu']) {
        const response = await worker.fetch(new Request(`${origin}/api/contact`), {
            ...env,
            ELYSIUM_API_ORIGIN: ''
        });
        // Sin origen configurado el proxy responde 503 `api_not_configured`.
        // Lo que importa es que la petición llegue ahí y no a un asset.
        assert.equal(response.status, 503, origin);
        assert.equal((await response.json()).code, 'api_not_configured', origin);
    }
});

// ── Las herramientas del CRM tienen su propio servicio ───────────────────────

test('/api/tools/ va a elysium-tools y el resto de /api/ sigue en elysium-billing', async t => {
    const upstream = [];
    t.mock.method(globalThis, 'fetch', async request => {
        upstream.push({ url: request.url, method: request.method, authorization: request.headers.get('Authorization') });
        return new Response('{"ok":true}', { headers: { 'Content-Type': 'application/json' } });
    });
    const routed = { ...env, ELYSIUM_TOOLS_ORIGIN: 'https://tools.example.invalid/' };

    await worker.fetch(new Request('https://elysiumdr.eu/api/tools/video/inspect?x=1', {
        method: 'POST',
        headers: { Authorization: 'Bearer abc' },
        body: '{"url":"https://youtu.be/x"}'
    }), routed);
    await worker.fetch(new Request('https://elysiumdr.eu/api/tools/video/files/tok'), routed);
    await worker.fetch(new Request('https://elysiumdr.eu/api/capabilities'), routed);
    // Solo el prefijo exacto: `/api/toolsx` no es de las herramientas.
    await worker.fetch(new Request('https://elysiumdr.eu/api/toolsx'), routed);

    assert.deepEqual(upstream, [
        { url: 'https://tools.example.invalid/api/tools/video/inspect?x=1', method: 'POST', authorization: 'Bearer abc' },
        { url: 'https://tools.example.invalid/api/tools/video/files/tok', method: 'GET', authorization: null },
        { url: 'https://example.invalid/api/capabilities', method: 'GET', authorization: null },
        { url: 'https://example.invalid/api/toolsx', method: 'GET', authorization: null }
    ]);
});

test('/api/tools/ sin servicio desplegado responde 503 tools_not_configured', async t => {
    const upstream = t.mock.method(globalThis, 'fetch', async () => new Response('{}'));
    for (const origin of ['https://elysiumdr.eu', 'https://elysiumdr.es', 'https://elysiumdr.com']) {
        const response = await worker.fetch(new Request(`${origin}/api/tools/capabilities`), env);
        assert.equal(response.status, 503, origin);
        assert.equal(response.headers.get('Cache-Control'), 'no-store', origin);
        assert.equal((await response.json()).code, 'tools_not_configured', origin);
    }
    assert.equal(upstream.mock.callCount(), 0);
});

test('el proxy no lee la respuesta: el progreso de una descarga llega línea a línea', async t => {
    let push;
    const body = new ReadableStream({ start(controller) { push = controller; } });
    t.mock.method(globalThis, 'fetch', async () => new Response(body, {
        headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store, no-transform' }
    }));
    const response = await worker.fetch(
        new Request('https://elysiumdr.eu/api/tools/video/download', { method: 'POST', body: '{}' }),
        { ...env, ELYSIUM_TOOLS_ORIGIN: 'https://tools.example.invalid' }
    );
    assert.equal(response.headers.get('Cache-Control'), 'no-store, no-transform');
    const reader = response.body.getReader();
    push.enqueue(new TextEncoder().encode('{"type":"accepted"}\n'));
    // La primera línea llega antes de que el upstream termine.
    assert.equal(new TextDecoder().decode((await reader.read()).value), '{"type":"accepted"}\n');
    push.close();
    assert.equal((await reader.read()).done, true);
});

test('un fallo de red hacia elysium-tools se distingue del de la API', async t => {
    t.mock.method(globalThis, 'fetch', async () => { throw new Error('connection refused'); });
    const response = await worker.fetch(
        new Request('https://elysiumdr.eu/api/tools/video/inspect', { method: 'POST', body: '{}' }),
        { ...env, ELYSIUM_TOOLS_ORIGIN: 'https://tools.example.invalid' }
    );
    assert.equal(response.status, 502);
    assert.equal((await response.json()).code, 'tools_unreachable');
});

// ── Desafío OAuth de la API ─────────────────────────────────────────────────────

test('los 401 de /api anuncian los metadatos OAuth del host público', async t => {
    t.mock.method(globalThis, 'fetch', async () => new Response('Authentication required.', {
        status: 401
    }));

    for (const host of ['elysiumdr.eu', 'elysiumdr.es', 'elysiumdr.pt']) {
        const response = await worker.fetch(new Request(`https://${host}/api/capabilities`), env);
        assert.equal(response.status, 401, host);
        assert.equal(
            response.headers.get('WWW-Authenticate'),
            `Bearer resource_metadata="https://${host}/.well-known/oauth-protected-resource/api"`,
            host
        );
    }
});

test('el proxy conserva el WWW-Authenticate que ya trae el upstream', async t => {
    const upstreamChallenge = 'Bearer realm="elysium", error="invalid_token"';
    t.mock.method(globalThis, 'fetch', async () => new Response('Invalid token.', {
        status: 401,
        headers: { 'WWW-Authenticate': upstreamChallenge }
    }));

    const response = await worker.fetch(
        new Request('https://elysiumdr.eu/api/capabilities'),
        env
    );
    assert.equal(response.status, 401);
    assert.equal(response.headers.get('WWW-Authenticate'), upstreamChallenge);
});

// ── www ────────────────────────────────────────────────────────────────────────────

test('www — los cuatro dominios redirigen a su propio ápice', async () => {
    for (const [from, to] of [
        ['https://www.elysiumdr.eu/about', 'https://elysiumdr.eu/about'],
        ['https://www.elysiumdr.com/es/about', 'https://elysiumdr.com/es/about'],
        ['https://www.elysiumdr.es/services', 'https://elysiumdr.es/services'],
        ['https://www.elysiumdr.pt/portfolio', 'https://elysiumdr.pt/portfolio']
    ]) {
        const r = await call(from);
        assert.equal(r.status, 301, from);
        assert.equal(r.location, to, from);
    }
});

test('www — el query sobrevive a la redirección', async () => {
    const r = await call('https://www.elysiumdr.es/profiles?subscribe=basic_maintenance');
    assert.equal(r.location, 'https://elysiumdr.es/profiles?subscribe=basic_maintenance');
});

test('www — nunca sirve contenido: no hay dos URLs para la misma página', async () => {
    for (const url of [
        'https://www.elysiumdr.eu/', 'https://www.elysiumdr.es/', 'https://www.elysiumdr.pt/',
        'https://www.elysiumdr.com/'
    ]) {
        assert.equal((await call(url)).asset, null, url);
    }
});

test('/VALTRIX — el portal vive en su propio Worker, las páginas no', async () => {
    // La cuenta necesita el API de VALTRIX, que solo existe en su Worker.
    // Servida desde elysiumdr.eu pediría `/api/` a Elysium, que es otra cosa,
    // y fallaría sin decir por qué.
    for (const path of ['/VALTRIX/cuenta', '/VALTRIX/cuenta.html']) {
        const r = await call(`https://elysiumdr.eu${path}`);
        assert.equal(r.status, 302, path);
        assert.equal(r.location, 'https://valtrix.danielalonzzo.workers.dev/cuenta', path);
    }

    const conQuery = await call('https://elysiumdr.eu/VALTRIX/cuenta?x=1');
    assert.equal(conQuery.location, 'https://valtrix.danielalonzzo.workers.dev/cuenta?x=1');

    // El formulario de incorporación también usa el API de VALTRIX.
    for (const path of ['/VALTRIX/incorporacion', '/VALTRIX/incorporacion.html']) {
        const r = await call(`https://elysiumdr.eu${path}`);
        assert.equal(r.status, 302, path);
        assert.equal(r.location, 'https://valtrix.danielalonzzo.workers.dev/incorporacion', path);
    }

    // El resto del sitio se sigue sirviendo aquí, desde los mismos ficheros.
    // La demo también: corre entera en el navegador, sin API.
    for (const path of ['/VALTRIX/precios.html', '/VALTRIX/metodologia.html', '/VALTRIX/demo']) {
        const r = await call(`https://elysiumdr.eu${path}`);
        assert.notEqual(r.status, 302, path);
    }
});

// ── La página personal cambió de dirección ───────────────────────────────────

test('/daniel-morales redirige (301) a /danielalonzzo en los cinco sitios, con su carpeta', async () => {
    const cases = [
        ['https://elysiumdr.eu/daniel-morales', 'https://elysiumdr.eu/danielalonzzo'],
        ['https://elysiumdr.eu/daniel-morales.html', 'https://elysiumdr.eu/danielalonzzo'],
        ['https://elysiumdr.eu/es/daniel-morales', 'https://elysiumdr.eu/es/danielalonzzo'],
        ['https://elysiumdr.eu/pt/daniel-morales/', 'https://elysiumdr.eu/pt/danielalonzzo'],
        ['https://elysiumdr.es/daniel-morales', 'https://elysiumdr.es/danielalonzzo'],
        ['https://elysiumdr.pt/daniel-morales.html', 'https://elysiumdr.pt/danielalonzzo'],
        ['https://elysiumdr.com/daniel-morales', 'https://elysiumdr.com/danielalonzzo'],
        ['https://elysiumdr.com/es/daniel-morales', 'https://elysiumdr.com/es/danielalonzzo'],
        ['https://elysiumdr.cr/daniel-morales', 'https://elysiumdr.cr/danielalonzzo'],
        ['https://elysiumdr.eu/daniel-morales?ref=correo', 'https://elysiumdr.eu/danielalonzzo?ref=correo']
    ];
    for (const [from, to] of cases) {
        const r = await call(from, { country: 'ES' });
        assert.equal(r.status, 301, from);
        assert.equal(r.location, to, from);
    }
    // Las fotos conservan su nombre: no se tocan.
    const foto = await call('https://elysiumdr.eu/Images/daniel-morales-avatar.png');
    assert.notEqual(foto.status, 301);
});

test('/danielalonzzo se sirve en los cinco sitios', async () => {
    for (const [url, asset] of [
        ['https://elysiumdr.eu/danielalonzzo', null],
        ['https://elysiumdr.es/danielalonzzo', '/_national/es/danielalonzzo'],
        ['https://elysiumdr.pt/danielalonzzo', '/_national/pt/danielalonzzo'],
        ['https://elysiumdr.com/danielalonzzo', '/_national/com/danielalonzzo'],
        ['https://elysiumdr.cr/danielalonzzo', '/_national/cr/danielalonzzo']
    ]) {
        const r = await call(url);
        assert.equal(r.status, 200, url);
        if (asset) assert.equal(r.asset, asset, url);
    }
});
