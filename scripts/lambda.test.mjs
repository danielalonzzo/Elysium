/**
 * La lambda viva: que ninguna página se quede con la λ plana, que la malla sea
 * la que se publica y que los movimientos no rompan la letra.
 *
 * Uso:  node --test scripts/lambda.test.mjs
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { MALLA, MOVIMIENTOS, Personaje, REPOSO, SITIOS, componer, elegir, leer, paleta, paseo, postura, velocidad } from '../JS/elysium-lambda.js';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const read = path => readFileSync(join(ROOT, path), 'utf8');
const ETIQUETA = '<script type="module" src="/JS/elysium-lambda.js"></script>';
const HUELLA = '4b194e3c2b98218be5f2cde73477981e6e457763a52abfc7d0eb5b4e2522e03a';
const ARCHIVO = MALLA.replace('../', '');
const bytes = readFileSync(join(ROOT, ARCHIVO));
const modelo = leer(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));

/** Páginas propias del sitio (los subsitios de clientes llevan la λ solo en el crédito). */
const paginas = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '*.html'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 })
    .split('\0').filter(path => path && existsSync(join(ROOT, path))
        && !/^(Prototipos|Estandares|Dr-Johnny-Piedra|VALTRIX Engineering|Demo-arbol|Vet-|vet-|3vet|novavet|proyecto|scripts)/.test(path) && path !== 'test-draw.html');
const SIMBOLO = /class="[^"]*\b(?:preloader-lambda|hero-symbol-bg|parallax-lambda|brand-symbol|portal-brand|research-empty-symbol|rv-done-mark|rv-logo-preview|ts-brand-mark|auth-brand-logo|splash-mark)\b[^"]*"[^>]*>(?:<span[^>]*>|[^λ]{0,600}<b>)?\s*λ/;

test('toda página con la λ como símbolo carga el módulo, una sola vez', () => {
    const conSimbolo = paginas.filter(path => SIMBOLO.test(read(path)));
    assert.ok(conSimbolo.length > 260, `solo ${conSimbolo.length} páginas con λ: ¿se ha quitado el texto del HTML?`);
    const sin = conSimbolo.filter(path => read(path).split(ETIQUETA).length !== 2);
    assert.deepEqual(sin, [], `añada antes de </body>: ${ETIQUETA}`);
});

test('la malla publicada existe, es ligera, lleva su nombre en los tres sitios y no se edita sin cambiarlo', () => {
    assert.ok(bytes.length < 80_000, `${bytes.length} bytes`);
    assert.ok(read('scripts/lambda/construir.py').includes(`'${ARCHIVO.split('/').pop()}'`), 'el constructor escribe otro nombre');
    assert.ok(read('_headers').includes(`/${ARCHIVO}\n  Cache-Control: public, max-age=31536000, immutable`), 'falta en _headers');
    assert.match(read('_headers'), /\/JS\/elysium-lambda\.js\n\s+Cache-Control: no-cache/);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), HUELLA, 'la malla cambió y se sirve como «immutable»: cámbiele la fecha del nombre y actualice HUELLA');
});

test('el módulo no pide nada fuera del sitio (las CSP de Tools y Patrimonio no lo permiten)', () => {
    const codigo = read('JS/elysium-lambda.js');
    assert.doesNotMatch(codigo, /https?:\/\//);
    assert.doesNotMatch(codigo, /\binnerHTML\b|\beval\(|new Function/);
});

test('en reposo la piel no deforma la letra', () => {
    const piel = new Float32Array(modelo.huesos.length * 12);
    componer({ ...REPOSO }, modelo, piel);
    const { punto, hueso, peso, caras } = modelo.malla;
    assert.equal(caras.total % 3, 0);
    let peor = 0;
    for (let v = 0; v < punto.total; v += 1) {
        const p = [0, 1, 2].map(i => punto.datos[v * 4 + i] / 32767);
        const q = [0, 0, 0];
        for (let k = 0; k < 4; k += 1) {
            const w = peso.datos[v * 4 + k] / 255, h = hueso.datos[v * 4 + k] * 12;
            for (let f = 0; f < 3; f += 1) q[f] += w * (piel[h + f * 4] * p[0] + piel[h + f * 4 + 1] * p[1] + piel[h + f * 4 + 2] * p[2] + piel[h + f * 4 + 3]);
        }
        peor = Math.max(peor, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]));
    }
    assert.ok(peor < 0.012, `un vértice se mueve ${peor.toFixed(4)} alturas de letra`);
});

test('cada movimiento da posturas válidas y los que terminan acaban de pie en su sitio', () => {
    const piel = new Float32Array(modelo.huesos.length * 12);
    for (const [nombre, { dura }] of Object.entries(MOVIMIENTOS)) {
        const largo = dura || 6;
        for (let t = 0; t <= largo + 0.001; t += largo / 60) {
            const p = postura(nombre, t);
            assert.deepEqual(Object.keys(p).sort(), Object.keys(REPOSO).sort(), `${nombre} usa una clave que no existe`);
            componer(p, modelo, piel);
            assert.ok(piel.every(Number.isFinite), `${nombre} en ${t.toFixed(2)} s`);
        }
        if (!dura) continue;
        for (const t of [0, dura]) {
            const p = postura(nombre, t);
            for (const clave of ['x', 'y', 'ax', 'ay', 'bx', 'by', 'hx', 'hy']) assert.ok(Math.abs(p[clave]) < 0.02, `${nombre}: ${clave} = ${p[clave]} en ${t} s`);
            assert.equal(Math.abs(p.vuelta % 360), 0, nombre);
        }
    }
});

test('al andar y al correr el pie apoyado no patina', () => {
    const dt = 0.004;
    for (const modo of ['andar', 'correr']) {
        for (let t = 0; t < 3; t += dt) {
            const a = postura(modo, t), b = postura(modo, t + dt);
            if (a.by === 0 && b.by === 0) assert.ok(Math.abs((b.bx - a.bx) / dt - velocidad(modo)) < 0.02, `${modo} en ${t.toFixed(2)} s`);
        }
    }
});

test('el paseo por la palabra sube, no se sale de ella y vuelve a su sitio', () => {
    const palabra = { desde: 0.9, hasta: 3.9, techo: 0.62 };
    for (let vez = 0; vez < 40; vez += 1) {
        const pasos = paseo(palabra), lambda = new Personaje(() => [{ hacer: 'quieto', segundos: 1e9 }]);
        const total = pasos.length;
        lambda.pedir(...pasos);
        let arriba = false;
        for (let i = 0; i < 60 * 40; i += 1) {
            lambda.avanzar(1 / 60);
            assert.ok(lambda.x > -0.01 && lambda.x <= palabra.hasta + 0.01, `x = ${lambda.x}`);
            assert.ok(lambda.y > -0.01 && lambda.y <= palabra.techo + 0.01, `y = ${lambda.y}`);
            arriba ||= Math.abs(lambda.y - palabra.techo) < 0.001;
        }
        assert.ok(arriba && total > 4);
        assert.ok(Math.abs(lambda.x) < 0.02 && Math.abs(lambda.y) < 0.02, `se quedó en ${lambda.x}, ${lambda.y}`);
    }
});

test('los guiones no repiten gesto y la paleta sale del color del sitio', () => {
    for (let i = 0; i < 50; i += 1) assert.notEqual(elegir({ a: 1, b: 1, c: 1 }, 'b'), 'b');
    assert.deepEqual(paleta('rgb(41, 151, 255)').base.map(v => Math.round(v * 255)), [41, 151, 255]);
    assert.equal(paleta('rgba(0, 0, 0, 0)'), paleta('rgb(255, 255, 255)'), 'transparente o blanca, platino');
    for (const [selector, cfg] of SITIOS) assert.ok(selector && cfg.papel && cfg.alto && cfg.aire.length === 4, selector);
});
