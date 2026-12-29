#!/usr/bin/env node
/**
 * Capturas de los proyectos para el portafolio público y los prototipos del CRM.
 *
 * Las tarjetas enseñan una imagen, no la web dentro de un iframe. Con iframes,
 * el portafolio abría a la vez siete webs enteras (366 MB en once procesos; con
 * capturas, 94) y en el móvil se bloqueaba. Además dependía de que cada cliente
 * permitiera incrustar la suya: pmorais.pt, spondeu.com y dalilacarrilho.com lo
 * prohíben, y la tarjeta salía en blanco.
 *
 * Una captura envejece: cuando un proyecto cambie de aspecto, se repite.
 *
 *   node scripts/build-previews.mjs                 todas
 *   node scripts/build-previews.mjs oncore spondeu  solo esas
 *
 * `Images/Optimized/` se sirve como inmutable durante un año, así que cada
 * captura lleva su fecha en el nombre y el script cambia las referencias en el
 * HTML. Las viejas no se borran solas: `git rm` cuando nada las use.
 *
 * Necesita Google Chrome (`CHROME_PATH` para otra ruta) y `cwebp`.
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT, newPage, sleep } from './e2e/harness.mjs';

const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WIDTH = 1440;
const HEIGHT = 900;

/**
 * `date` fija el reloj de la página para sacarla sin su tema de temporada;
 * `hide` quita un aviso propio; `resize` mueve la ventana un píxel, porque sin
 * pantalla el lienzo de react-three-fiber no llega a medirse solo.
 */
const SITES = {
    // Portafolio público
    'paulo-morais': { url: 'https://pmorais.pt/' },
    'pura-vida-pets': { url: 'https://puravidapetscr.com/', date: '2027-03-10T15:00:00Z' },
    oncore: { url: 'https://oncorecrc.eu/' },
    spondeu: { url: 'https://spondeu.com/' },
    'dalila-carrilho': { url: 'https://dalilacarrilho.com/' },
    valtrix: { url: 'https://elysiumdr.eu/VALTRIX' },
    // Prototipos del CRM
    moyra: { url: 'https://moyracr.com/' },
    'selva-y-sal': { url: 'https://selva-y-sal.danielalonzzo.workers.dev/', hide: '.elysium-popup-overlay' },
    'demo-arbol': { url: 'https://elysiumdr.eu/Demo-arbol/', resize: true },
    'dr-johnny-piedra': { url: 'https://elysiumdr.eu/Dr-Johnny-Piedra/' },
    'vet-dr-valladares': { url: 'https://elysiumdr.eu/Vet-Dr-Valladares/' },
    'vet-villalobos': { url: 'https://elysiumdr.eu/Vet-Villalobos/' },
    novavet: { url: 'https://elysiumdr.eu/novavet/' },
    '3vet': { url: 'https://elysiumdr.pt/3vet/' },
    'vet-vale-dalvaro': { url: 'https://elysiumdr.eu/vet-vale-dalvaro/' }
};

/** Los avisos de cookies se ocultan, no se aceptan: solo estorban en la foto. */
const NOISE = [
    '#pm-cookie-banner', '#ely-cookie-banner', '#ely-consent-banner', '.cookie-banner', '.privacy-card',
    // Solo los <div> del cursor: la clase también la lleva <html> y escondería la página.
    'div[class*="ely-cursor"]', '.cur', '.magic-wrap', '.floating-whatsapp', '.fab-container', '.pvp-dock', '.concierge'
];

/** Las páginas que enseñan las capturas. */
const PAGES = ['', 'es/', 'pt/', '_national/com/', '_national/com/es/', '_national/com/pt/', '_national/cr/', '_national/es/', '_national/pt/']
    .map(folder => `${folder}portfolio.html`).concat('admin.html');

async function launch() {
    const profile = mkdtempSync(join(tmpdir(), 'elysium-previews-'));
    const port = 9500 + Math.floor(Math.random() * 400);
    // Con GPU: varias portadas son WebGL.
    const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
    for (let attempt = 0; attempt < 60; attempt += 1) {
        try { await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); return { proc, port }; } catch { await sleep(200); }
    }
    proc.kill('SIGKILL');
    throw new Error('Chrome no arrancó');
}

async function capture(slug, stamp) {
    const site = SITES[slug];
    const chrome = await launch();
    try {
        const page = await newPage(chrome, { width: WIDTH, height: HEIGHT });
        if (site.date) {
            const offset = Date.parse(site.date) - Date.now();
            await page.session.send('Page.addScriptToEvaluateOnNewDocument', {
                source: `(()=>{const D=Date,o=${offset};class F extends D{constructor(...a){a.length?super(...a):super(D.now()+o)}static now(){return D.now()+o}}window.Date=F})()`
            });
        }
        await page.goto(site.url, { settle: 7000 });
        const hidden = [...NOISE, ...(site.hide ? [site.hide] : [])].join(',');
        await page.eval(`(()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(`${hidden}{display:none!important}`)};document.head.append(s)})()`)
            // Una CSP sin estilos en línea no deja inyectar una hoja: uno a uno.
            .catch(() => {});
        await page.eval(`document.querySelectorAll(${JSON.stringify(hidden)}).forEach(node=>node.style.setProperty('display','none','important'))`);
        if (site.resize) {
            await page.setViewport(WIDTH, HEIGHT + 1);
            await page.setViewport(WIDTH, HEIGHT);
            await sleep(6000);
        }
        await sleep(1500);
        const png = join(mkdtempSync(join(tmpdir(), 'elysium-shot-')), `${slug}.png`);
        await page.screenshot(png);
        await page.close();
        const files = [720, 1440].map(width => {
            const name = `preview-${slug}-${stamp}-${width}.webp`;
            execFileSync('cwebp', ['-quiet', '-m', '6', '-q', width === 720 ? '80' : '78', '-resize', String(width), '0', png, '-o', join(ROOT, 'Images', 'Optimized', name)]);
            return name;
        });
        return files;
    } finally {
        chrome.proc.kill('SIGKILL');
    }
}

function relink(slug, stamp) {
    const pattern = new RegExp(`preview-${slug}-\\d{8}-(720|1440)\\.webp`, 'g');
    let changed = 0;
    for (const page of PAGES) {
        const file = join(ROOT, page);
        if (!existsSync(file)) continue;
        const html = readFileSync(file, 'utf8');
        const next = html.replace(pattern, `preview-${slug}-${stamp}-$1.webp`);
        if (next !== html) { writeFileSync(file, next); changed += 1; }
    }
    return changed;
}

const wanted = process.argv.slice(2);
for (const slug of wanted) if (!SITES[slug]) throw new Error(`No conozco «${slug}». Hay: ${Object.keys(SITES).join(', ')}`);
const queue = wanted.length ? wanted : Object.keys(SITES);
const stamp = new Date().toISOString().slice(0, 10).replaceAll('-', '');

// De tres en tres, cada una en su propio Chrome: con varias pestañas en el
// mismo, las portadas con WebGL salen troceadas.
await Promise.all(Array.from({ length: 3 }, async () => {
    for (let slug = queue.shift(); slug; slug = queue.shift()) {
        const [small] = await capture(slug, stamp);
        console.log(`${small} · ${relink(slug, stamp)} páginas`);
    }
}));
