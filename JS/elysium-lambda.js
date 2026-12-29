/*
 * Developed by Elysium λ Development & Research
 *
 * La lambda viva: allí donde el sitio escribe una λ como símbolo (la marca de
 * la cabecera y del pie, el fondo de las portadas, la transición entre páginas,
 * los avatares…) la sustituye por la misma letra en 3D, que respira, mira al
 * puntero, saluda, camina por encima de la palabra ELYSIUM y hace piruetas.
 *
 * La letra ya es un personaje: el gancho es la cabeza y los dos trazos, las
 * piernas. La λ del alfabeto es la pose de contacto de un paso, así que cada
 * movimiento sale de ella y vuelve a ella.
 *
 * Cómo está hecho:
 *   - La malla (54 KB) la genera scripts/lambda/construir.py con Blender.
 *   - Los movimientos se calculan aquí, en cada fotograma: posturas que se
 *     mezclan y pies resueltos por cinemática inversa. Sin librerías.
 *   - Un solo contexto WebGL pinta todas las lambdas de la página y las copia a
 *     un <canvas> por sitio: el navegador limita cuántos contextos puede haber.
 *   - La λ de texto no se quita del HTML: solo se vuelve transparente. Es lo que
 *     leen buscadores, agentes y lectores de pantalla, y lo que se ve si no hay
 *     WebGL o si algo falla.
 *   - Solo anima lo que está a la vista, con la pestaña activa y con alguien
 *     delante. Con movimiento reducido se queda en 3D, pero quieta.
 *
 * Un sitio nuevo se añade en SITIOS. Lo que aparece después de cargar (ventanas,
 * vistas del CRM) lo recoge solo un MutationObserver.
 */

/** Se sirve un año sin revalidar: una malla nueva lleva otra fecha en el nombre. */
export const MALLA = '../Images/lambda/elysium-lambda.v20261229.glb';

const RAD = Math.PI / 180;
const VUELTA = Math.PI * 2;

const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
const suave = (t) => { const u = limitar(t, 0, 1); return u * u * (3 - 2 * u); };
const tramo = (u, a, b) => suave((u - a) / (b - a));
const campana = (u) => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u));
const azar = (a, b) => a + Math.random() * (b - a);
/** Sube de 0 a 1 entre `a` y `b`, se mantiene y baja entre `c` y `d`. */
const meseta = (u, a, b, c, d) => tramo(u, a, b) * (1 - tramo(u, c, d));

/* ── Modelo ────────────────────────────────────────────────────────────── */

const TIPOS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5126: Float32Array };
const PARTES = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 };

export function leer(buffer) {
    const cabecera = new DataView(buffer);
    if (cabecera.getUint32(0, true) !== 0x46546c67) throw new Error('No es un .glb');
    const largo = cabecera.getUint32(12, true);
    const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, largo)));
    const base = 28 + largo;
    function acceso(indice) {
        const a = doc.accessors[indice], vista = doc.bufferViews[a.bufferView], Tipo = TIPOS[a.componentType];
        const ancho = vista.byteStride ? vista.byteStride / Tipo.BYTES_PER_ELEMENT : PARTES[a.type];
        return {
            datos: new Tipo(buffer, base + (vista.byteOffset || 0), a.count * ancho),
            tipo: a.componentType, partes: PARTES[a.type], normal: Boolean(a.normalized), paso: vista.byteStride || 0, total: a.count
        };
    }
    const inversas = acceso(doc.skins[0].inverseBindMatrices).datos;
    const reposo = {};
    doc.skins[0].joints.forEach((nodo, i) => { reposo[doc.nodes[nodo].name] = [-inversas[i * 16 + 12], -inversas[i * 16 + 13], 0]; });
    const { attributes, indices } = doc.meshes[0].primitives[0];
    return {
        huesos: Object.keys(reposo), reposo,
        malla: { punto: acceso(attributes.POSITION), normal: acceso(attributes.NORMAL), hueso: acceso(attributes.JOINTS_0), peso: acceso(attributes.WEIGHTS_0), caras: acceso(indices) }
    };
}

/* ── Posturas ──────────────────────────────────────────────────────────── *
 * Una postura es un diccionario plano de números: ir de una a otra es
 * interpolar. Ángulos en grados; distancias en alturas de letra. La lambda
 * mira hacia la izquierda (-x), así que un ángulo positivo la inclina hacia
 * delante y un giro positivo la vuelve hacia quien mira. */

export const REPOSO = Object.freeze({
    giro: 0, vuelta: 0, x: 0, y: 0, s: 1,      // cuerpo entero: guiñada, voltereta, sitio y estirón
    hx: 0, hy: 0,                              // cadera
    t: 0, c: 0, k: 0,                          // torso, cuello y cabeza, cada uno sobre el anterior
    ty: 0, ky: 0,                              // giro del torso y de la cabeza hacia quien mira
    ax: 0, ay: 0, az: 0, aa: 0,                // pie largo: tobillo respecto al reposo y ángulo
    bx: 0, by: 0, bz: 0, ba: 0                 // pie corto
});
const CLAVES = Object.keys(REPOSO);

/** Medio paso, centro del paso y fracción del ciclo con el pie en el suelo. */
const PASO = { andar: { medio: 0.245, centro: -0.03, apoyo: 0.54, alto: 0.085, ciclo: 0.96 }, correr: { medio: 0.27, centro: 0.01, apoyo: 0.36, alto: 0.2, ciclo: 0.5 } };
/** Tobillos en reposo, en x. Los del modelo, para no depender de él aquí. */
const PIE_A = 0.218, PIE_B = -0.292;

/** Alturas de letra por segundo a las que el pie apoyado no patina. */
export const velocidad = (modo) => (2 * PASO[modo].medio) / (PASO[modo].apoyo * PASO[modo].ciclo);

function pisada(p, { medio, centro, apoyo, alto }) {
    const u = p - Math.floor(p);
    if (u < apoyo) return { x: centro - medio + 2 * medio * (u / apoyo), y: 0, q: u / apoyo, aire: 0 };
    const q = (u - apoyo) / (1 - apoyo);
    return { x: centro + medio - 2 * medio * suave(q), y: alto * Math.sin(Math.PI * q), q, aire: 1 };
}

/** Cada movimiento: cuánto dura (0 = en bucle) y su postura en el segundo `t`, con `u` de 0 a 1. */
export const MOVIMIENTOS = {
    quieto: { dura: 0, f: (t) => ({
        giro: 13 + 15 * Math.sin(t * 0.62), hy: 0.005 - 0.006 * Math.sin(t * 1.9), t: 1.4 * Math.sin(t * 0.95),
        c: 1.6 * Math.sin(t * 0.95 - 0.5), k: 3.2 * Math.sin(t * 0.95 - 1), s: 1 + 0.007 * Math.sin(t * 1.9)
    }) },
    andar: { dura: 0, f: (t) => {
        const f = t / PASO.andar.ciclo, b = pisada(f, PASO.andar), a = pisada(f + 0.5, PASO.andar), doble = Math.sin(VUELTA * 2 * f);
        return {
            hy: 0.004 - 0.022 * Math.cos(VUELTA * 2 * f), t: 5 + 2 * doble, c: 1.5 * doble, k: 5 * Math.sin(VUELTA * 2 * f - 0.9), ty: 9 * Math.sin(VUELTA * f),
            ax: a.x - PIE_A, ay: a.y, az: -0.05, aa: a.aire ? 26 * campana(a.q) : 0,
            bx: b.x - PIE_B, by: b.y, bz: 0.05, ba: b.aire ? 22 * campana(b.q) : 0
        };
    } },
    correr: { dura: 0, f: (t) => {
        const f = t / PASO.correr.ciclo, b = pisada(f, PASO.correr), a = pisada(f + 0.5, PASO.correr), rebote = Math.cos(VUELTA * 2 * (f - 0.18));
        return {
            y: 0.045 - 0.045 * rebote, hy: -0.025 - 0.02 * rebote, t: 17 + 3 * rebote, c: -5 + 3 * rebote, k: -4 + 7 * Math.sin(VUELTA * 2 * f), ty: 15 * Math.sin(VUELTA * f), s: 1.01 - 0.025 * rebote,
            ax: a.x - PIE_A, ay: a.y, az: -0.05, aa: a.aire ? 48 * campana(a.q) : 0,
            bx: b.x - PIE_B, by: b.y, bz: 0.05, ba: b.aire ? 40 * campana(b.q) : 0
        };
    } },
    salto: { dura: 1.05, f: (t, u) => {
        const agacha = meseta(u, 0, 0.2, 0.26, 0.34) + 0.85 * meseta(u, 0.66, 0.72, 0.76, 1), vuelo = limitar((u - 0.29) / 0.39, 0, 1);
        const aire = campana(vuelo);
        return {
            giro: 16, y: 0.46 * 4 * vuelo * (1 - vuelo), hy: -0.16 * agacha, t: 15 * agacha - 7 * aire, c: 8 * agacha - 6 * aire, k: 10 * agacha - 14 * aire, s: 1 - 0.09 * agacha + 0.07 * aire,
            ax: -0.03 * aire, ay: 0.09 * aire, aa: -16 * aire, bx: 0.04 * aire, by: 0.11 * aire, ba: 14 * aire
        };
    } },
    mortal: { dura: 1.45, f: (t, u) => {
        const agacha = meseta(u, 0, 0.18, 0.24, 0.3) + 0.9 * meseta(u, 0.7, 0.76, 0.8, 1), vuelo = limitar((u - 0.26) / 0.45, 0, 1);
        const aire = meseta(vuelo, 0, 0.3, 0.72, 1);
        return {
            giro: 14, y: 0.82 * 4 * vuelo * (1 - vuelo), vuelta: -360 * tramo(vuelo, 0.02, 0.98), hy: -0.17 * agacha, t: 17 * agacha + 14 * aire, c: 8 * agacha + 16 * aire, k: 8 * agacha + 18 * aire, s: 1 - 0.1 * agacha,
            ax: -0.1 * aire, ay: 0.24 * aire, aa: 18 * aire, bx: 0.1 * aire, by: 0.24 * aire, ba: 16 * aire
        };
    } },
    pirueta: { dura: 1.9, f: (t, u) => {
        const eje = meseta(u, 0.1, 0.26, 0.78, 0.94);
        return {
            giro: 16 - 34 * meseta(u, 0, 0.14, 0.16, 0.3) + 720 * tramo(u, 0.16, 0.86), y: 0.05 * eje, s: 1 + 0.05 * eje, hx: -0.02 * eje, t: 3 * eje, k: -8 * eje, hy: 0.05 * eje - 0.07 * meseta(u, 0.02, 0.1, 0.14, 0.22) - 0.05 * meseta(u, 0.84, 0.9, 0.92, 1),
            bx: 0.262 * eje, ax: -0.11 * eje, ay: 0.24 * eje, aa: -30 * eje
        };
    } },
    saludo: { dura: 2.1, f: (t, u) => {
        const alza = meseta(u, 0.06, 0.24, 0.78, 0.98), agita = Math.sin(VUELTA * 3 * limitar((u - 0.22) / 0.58, 0, 1)) * alza;
        return {
            giro: 14 + 22 * alza, hx: 0.045 * alza, hy: 0.02 * alza, t: -9 * alza + 2 * agita, c: -2 * alza, k: 9 * alza + 5 * agita,
            ax: -0.17 * alza, bx: -0.2 * alza - 0.02 * agita, by: 0.37 * alza + 0.085 * agita, ba: -46 * alza - 14 * agita, bz: 0.04 * alza
        };
    } },
    reverencia: { dura: 2.3, f: (t, u) => {
        const baja = meseta(u, 0.04, 0.34, 0.6, 0.96);
        return { giro: 14 + 30 * baja, hx: 0.06 * baja, hy: -0.035 * baja, t: 34 * baja, c: 26 * baja, k: 20 * baja, ax: 0.05 * baja };
    } },
    arabesco: { dura: 3, f: (t, u) => {
        const alza = meseta(u, 0.05, 0.3, 0.74, 0.96), pulso = Math.sin(t * 6.4) * alza;
        return {
            giro: 14 * (1 - alza) + 8 * alza + 3 * pulso, hx: -0.015 * alza, hy: 0.058 * alza, t: 52 * alza + 1.6 * pulso, c: -16 * alza, k: -22 * alza - 2 * pulso,
            bx: 0.262 * alza, ax: 0.2 * alza, ay: 0.46 * alza + 0.012 * pulso, aa: 52 * alza
        };
    } },
    estirar: { dura: 2.4, f: (t, u) => {
        const alto = meseta(u, 0.05, 0.34, 0.56, 0.72), sacude = meseta(u, 0.68, 0.74, 0.82, 1) * Math.sin(t * 34);
        return { giro: 14 - 8 * alto, s: 1 + 0.11 * alto, t: -7 * alto + 3 * sacude, c: -9 * alto + 4 * sacude, k: -20 * alto + 8 * sacude, hx: 0.008 * sacude };
    } },
    bailar: { dura: 3.6, f: (t, u) => {
        const entra = meseta(u, 0, 0.08, 0.9, 1), f = t / 0.9, lado = Math.sin(VUELTA * f), golpe = Math.abs(Math.sin(VUELTA * f));
        return {
            giro: 16 + 24 * lado * entra, hx: 0.055 * lado * entra, hy: (-0.07 + 0.05 * golpe) * entra, t: -11 * lado * entra, c: 9 * lado * entra, k: 13 * Math.sin(VUELTA * f - 0.7) * entra,
            ay: 0.1 * Math.max(0, -lado) * entra, aa: 18 * Math.max(0, -lado) * entra, by: 0.1 * Math.max(0, lado) * entra, ba: -16 * Math.max(0, lado) * entra
        };
    } },
    buscar: { dura: 3.4, f: (t, u) => {
        const entra = meseta(u, 0, 0.12, 0.88, 1), va = Math.sin(VUELTA * tramo(u, 0.1, 0.9));
        return { giro: 14 + 30 * va * entra, ky: 46 * va * entra, hy: -0.045 * entra, t: 9 * entra, c: 6 * entra, k: 10 * entra * Math.cos(VUELTA * u * 2) };
    } },
    asomarse: { dura: 2, f: (t, u) => {
        const baja = meseta(u, 0.05, 0.3, 0.68, 0.96);
        return { giro: 14 + 8 * baja, hx: 0.03 * baja, hy: -0.05 * baja, t: 27 * baja, c: 24 * baja, k: 30 * baja + 5 * Math.sin(t * 7) * baja };
    } },
    dormir: { dura: 0, f: (t) => {
        const aire = Math.sin(t * 1.25);
        return { giro: 20, hx: 0.03, hy: -0.055 + 0.012 * aire, t: 20 - 2.5 * aire, c: 24 - 3 * aire, k: 26 - 4 * aire, s: 0.985 + 0.012 * aire };
    } },
    festejo: { dura: 1.9, f: (t, u) => {
        const v = u < 0.5 ? u * 2 : u * 2 - 1, vuelo = limitar((v - 0.25) / 0.5, 0, 1), aire = campana(vuelo), agacha = meseta(v, 0, 0.16, 0.2, 0.3) + meseta(v, 0.72, 0.8, 0.84, 1);
        return {
            giro: 14 + 360 * (u < 0.5 ? 0 : tramo(vuelo, 0, 1)), y: (u < 0.5 ? 0.3 : 0.5) * 4 * vuelo * (1 - vuelo), hy: -0.13 * agacha, s: 1 - 0.07 * agacha + 0.05 * aire, t: 10 * agacha - 10 * aire, k: 8 * agacha - 18 * aire,
            ax: 0.08 * aire, ay: 0.12 * aire, aa: -24 * aire, bx: -0.08 * aire, by: 0.16 * aire, ba: -20 * aire
        };
    } }
};

/** Postura completa de un movimiento: lo que no diga, en reposo. */
export function postura(nombre, t) {
    const { dura, f } = MOVIMIENTOS[nombre];
    return { ...REPOSO, ...f(dura ? Math.min(t, dura) : t, dura ? limitar(t / dura, 0, 1) : 0) };
}

/* ── Esqueleto ─────────────────────────────────────────────────────────── */

/** Matriz de giro (por filas) que lleva el marco (d0, z) al marco (d, z). */
function alinear(d0, d) {
    const marco = ([x, y, z]) => {
        const l = Math.hypot(x, y, z) || 1, a = [x / l, y / l, z / l];
        let n = [-a[2] * a[0], -a[2] * a[1], 1 - a[2] * a[2]];
        const ln = Math.hypot(...n) || 1;
        n = n.map((v) => v / ln);
        return [a, n, [a[1] * n[2] - a[2] * n[1], a[2] * n[0] - a[0] * n[2], a[0] * n[1] - a[1] * n[0]]];
    };
    const de = marco(d0), a = marco(d), m = new Array(9);
    for (let f = 0; f < 3; f += 1) for (let c = 0; c < 3; c += 1) m[f * 3 + c] = a[0][f] * de[0][c] + a[1][f] * de[1][c] + a[2][f] * de[2][c];
    return m;
}
/** Giro en el plano de la letra (`z`) y, después, hacia quien mira (`y`). */
function girar(z, y = 0) {
    const c = Math.cos(z * RAD), s = Math.sin(z * RAD), cy = Math.cos(y * RAD), sy = Math.sin(y * RAD);
    return [cy * c, -cy * s, sy, s, c, 0, -sy * c, sy * s, cy];
}
const por = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const mas = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const menos = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/**
 * De la postura a las matrices de la piel (tres filas por hueso). Devuelve
 * también dónde quedan la cabeza y los pies, en alturas de letra.
 */
export function componer(p, modelo, piel) {
    const { reposo: r, huesos } = modelo;
    const pose = {};
    const cadera = mas(r.cadera, [p.hx, p.hy, 0]);
    pose.raiz = [girar(0), [0, 0, 0]];
    pose.cadera = [girar(p.t * 0.3, p.ty * 0.3), cadera];
    pose.torso = [girar(p.t, p.ty), cadera];
    const cuello = mas(cadera, por(pose.torso[0], menos(r.cuello, r.cadera)));
    pose.cuello = [girar(p.t + p.c, p.ty + p.ky * 0.4), cuello];
    pose.cabeza = [girar(p.t + p.c + p.k, p.ty + p.ky), mas(cuello, por(pose.cuello[0], menos(r.cabeza, r.cuello)))];

    // Piernas: dos huesos y la rodilla siempre hacia delante.
    [['A', p.ax, p.ay, p.az, p.aa], ['B', p.bx, p.by, p.bz, p.ba]].forEach(([l, x, y, z, angulo]) => {
        const rodilla0 = r['pierna_' + l], tobillo0 = r['pie_' + l];
        const l1 = Math.hypot(...menos(rodilla0, r.cadera)), l2 = Math.hypot(...menos(tobillo0, rodilla0));
        const va = menos(mas(tobillo0, [x, y, z]), cadera), lejos = Math.hypot(...va) || 1e-6;
        const d = limitar(lejos, Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.9998), eje = va.map((v) => v / lejos);
        const delante = [-eje[1] * -1, -eje[0], 0];      // perpendicular al eje, en el plano de la letra
        const signo = delante[0] > 0 ? -1 : 1, largo = Math.hypot(delante[0], delante[1]) || 1;
        const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sen = Math.sqrt(Math.max(0, 1 - cos * cos));
        const muslo = eje.map((v, i) => l1 * (v * cos + (signo * delante[i] / largo) * sen));
        const rodilla = mas(cadera, muslo), tobillo = mas(cadera, eje.map((v) => v * d));
        pose['muslo_' + l] = [alinear(menos(rodilla0, r.cadera), muslo), cadera];
        pose['pierna_' + l] = [alinear(menos(tobillo0, rodilla0), menos(tobillo, rodilla)), rodilla];
        pose['pie_' + l] = [girar(angulo), tobillo];
    });

    // El cuerpo entero: estirón desde el suelo, voltereta por la cintura, guiñada y sitio.
    const ancho = 1 / Math.sqrt(p.s), alto = p.s, cg = Math.cos(p.giro * RAD), sg = Math.sin(p.giro * RAD);
    const cv = Math.cos(p.vuelta * RAD), sv = Math.sin(p.vuelta * RAD), centro = 0.5 * alto;
    const mundo = ([x, y, z], punto) => {
        const X = x * ancho, Y = y * alto - (punto ? centro : 0), Z = z * ancho;
        const vx = X * cv - Y * sv, vy = X * sv + Y * cv + (punto ? centro : 0);
        return [vx * cg + Z * sg + (punto ? p.x : 0), vy + (punto ? p.y : 0), -vx * sg + Z * cg];
    };
    huesos.forEach((hueso, i) => {
        const [m, t] = pose[hueso];
        const ejes = [0, 1, 2].map((c) => mundo([m[c], m[c + 3], m[c + 6]], false));
        const sitio = mundo(menos(t, por(m, r[hueso])), true);
        for (let f = 0; f < 3; f += 1) piel.set([ejes[0][f], ejes[1][f], ejes[2][f], sitio[f]], i * 12 + f * 4);
    });
    return { cabeza: mundo(pose.cabeza[1], true), pie_A: mundo(pose.pie_A[1], true), pie_B: mundo(pose.pie_B[1], true) };
}

/* ── Personaje: qué hace en cada momento ───────────────────────────────── */

/** De perfil, con la cara un poco vuelta: hacia la izquierda y hacia la derecha. */
const PERFIL = 24;
const haciaDonde = (rumbo) => (rumbo < 0 ? PERFIL : 180 - PERFIL);

export class Personaje {
    /** `guion()` da los pasos siguientes: { hacer, veces | segundos } , { ir, modo } o { saltar: [x, y] }. */
    constructor(guion) {
        this.guion = guion;
        this.cola = [];
        this.paso = null;
        this.t = 0;
        this.x = 0;
        this.y = 0;
        this.rumbo = -1;
        this.actual = { ...REPOSO };
        this.desde = null;
        this.mezcla = 1;
        this.fundido = 0.4;
        this.mirada = { giro: 0, ky: 0, k: 0 };
    }

    /** Deja lo que estaba haciendo y pasa a esto. */
    pedir(...pasos) { this.cola = pasos; this.paso = null; }

    empezar(paso) {
        this.paso = paso;
        this.t = 0;
        this.desde = { ...this.actual };
        // Una voltereta o una pirueta terminada es la misma postura que sin ella.
        this.desde.vuelta %= 360;
        this.desde.giro = ((this.desde.giro + 180) % 360 + 360) % 360 - 180;
        if (this.desde.giro < -100) this.desde.giro += 360;
        this.mezcla = 0;
        this.fundido = paso.fundido ?? (paso.ir !== undefined ? 0.26 : 0.34);
        if (paso.ir !== undefined && Math.abs(paso.ir - this.x) > 0.02) this.rumbo = paso.ir > this.x ? 1 : -1;
        if (paso.saltar) {
            this.salida = [this.x, this.y];
            if (Math.abs(paso.saltar[0] - this.x) > 0.02) this.rumbo = paso.saltar[0] > this.x ? 1 : -1;
        }
    }

    /** Avanza y devuelve la postura. Distancias en alturas de letra. */
    avanzar(dt, mirar = null) {
        if (!this.paso) {
            if (!this.cola.length) this.cola = this.guion(this);
            this.empezar(this.cola.shift());
        }
        const { paso } = this;
        this.t += dt;
        let meta, acaba = false;
        if (paso.ir !== undefined) {
            const modo = paso.modo || 'andar', falta = paso.ir - this.x;
            meta = postura(modo, this.t);
            meta.giro = haciaDonde(this.rumbo);
            this.x += Math.sign(falta) * Math.min(Math.abs(falta), velocidad(modo) * dt * suave(this.t / 0.3));
            acaba = Math.abs(falta) < 0.01;
        } else if (paso.saltar) {
            const u = limitar(this.t / 1.05, 0, 1), vuelo = limitar((u - 0.29) / 0.39, 0, 1), [x, y] = paso.saltar;
            meta = postura('salto', this.t);
            meta.giro = haciaDonde(this.rumbo);
            const [x0, y0] = this.salida, alto = Math.max(0.34, y - y0 + 0.22);
            this.x = x0 + (x - x0) * vuelo;
            this.y = y0 + (y - y0) * vuelo;
            meta.y = 4 * vuelo * (1 - vuelo) * (alto - Math.max(0, y - y0) / 2);
            acaba = u >= 1;
        } else {
            const { dura } = MOVIMIENTOS[paso.hacer];
            meta = postura(paso.hacer, this.t);
            // En lo alto de la palabra sigue mirando hacia donde iba.
            if (paso.rumbo === 1) meta.giro = 180 - meta.giro;
            acaba = this.t >= (dura ? dura * (paso.veces || 1) : paso.segundos || 4);
        }

        this.mezcla = Math.min(1, this.mezcla + dt / this.fundido);
        const w = suave(this.mezcla), mira = paso.hacer && this.libre ? mirar : null, k = 1 - Math.exp(-6 * dt);
        this.mirada.giro += ((mira ? mira.giro : 0) - this.mirada.giro) * k;
        this.mirada.ky += ((mira ? mira.ky : 0) - this.mirada.ky) * k;
        this.mirada.k += ((mira ? mira.k : 0) - this.mirada.k) * k;
        CLAVES.forEach((clave) => { this.actual[clave] = this.desde[clave] + (meta[clave] - this.desde[clave]) * w; });
        if (acaba) this.paso = null;
        return { ...this.actual, x: this.x + this.actual.x, y: this.y + this.actual.y, giro: this.actual.giro + this.mirada.giro, ky: this.actual.ky + this.mirada.ky, k: this.actual.k + this.mirada.k };
    }

    /** ¿Está descansando y puede atender a otra cosa? */
    get libre() { return !this.paso || this.paso.hacer === 'quieto' || this.paso.hacer === 'dormir'; }
}

const GESTOS = { saludo: 3, salto: 3, pirueta: 3, estirar: 2, bailar: 2, reverencia: 1.5, arabesco: 1.5, mortal: 1.5, buscar: 1.5 };

/** Un gesto al azar, distinto del último. */
export function elegir(pesos, ultimo, suerte = Math.random()) {
    const nombres = Object.keys(pesos).filter((nombre) => nombre !== ultimo);
    let resta = suerte * nombres.reduce((suma, nombre) => suma + pesos[nombre], 0);
    return nombres.find((nombre) => (resta -= pesos[nombre]) <= 0) || nombres[0];
}

function rutina(gestos, descanso) {
    let ultimo = null;
    return () => {
        ultimo = elegir(gestos, ultimo);
        return [{ hacer: 'quieto', segundos: azar(descanso[0], descanso[1]), fundido: 0.5 }, { hacer: ultimo }];
    };
}

/** El paseo por encima de la palabra: sube de un salto, la recorre y vuelve. */
export function paseo({ desde, hasta, techo }) {
    const largo = hasta - desde, lejos = azar(0.75, 1), punta = desde + largo * lejos;
    const arriba = [{ hacer: 'asomarse', rumbo: 1 }, { hacer: 'pirueta', rumbo: 1 }, { hacer: 'bailar' }, { hacer: 'saludo' }, { hacer: 'buscar' }];
    return [
        { saltar: [desde, techo] },
        { ir: punta },
        arriba[Math.floor(Math.random() * arriba.length)],
        { hacer: 'quieto', segundos: azar(0.8, 1.8) },
        { ir: desde, modo: Math.random() < 0.35 ? 'correr' : 'andar' },
        { saltar: [0, 0] },
        { hacer: 'quieto', segundos: 3, fundido: 0.5 }
    ];
}

/* ── Color ─────────────────────────────────────────────────────────────── */

const mezclar = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const PLATINO = { luz: [1, 1, 1], base: [0.76, 0.8, 0.87], sombra: [0.2, 0.27, 0.42], canto: [0.86, 0.94, 1] };

/** El dorado de Elysium Patrimonio: allí la λ es un degradado, no un color. */
const ORO = { luz: [1, 0.95, 0.76], base: [0.86, 0.7, 0.28], sombra: [0.36, 0.24, 0.05], canto: [1, 0.9, 0.62] };

/** La paleta sale del color que ya tenía la λ de texto en ese sitio. */
export function paleta(css) {
    const n = (String(css).match(/[\d.]+/g) || []).map(Number);
    if (n.length < 3 || n[3] === 0) return PLATINO;
    const base = n.slice(0, 3).map((v) => v / 255);
    if (Math.min(...base) > 0.62) return PLATINO;
    return { luz: mezclar(base, [1, 1, 1], 0.74), base, sombra: mezclar(base.map((v) => v * 0.3), [0, 0.03, 0.2], 0.35), canto: mezclar(base, [0.8, 0.95, 1], 0.55) };
}

/* ── Pintor ────────────────────────────────────────────────────────────── */

const VERTICES = (n) => `
attribute vec3 punto; attribute vec3 normal; attribute vec4 hueso; attribute vec4 peso;
uniform vec4 piel[${n * 3}]; uniform vec4 vista; uniform vec2 lienzo; uniform float engorde;
varying vec3 n; varying float hondo; varying float arriba;
vec4 fila(int k) {
    return piel[int(hueso.x) * 3 + k] * peso.x + piel[int(hueso.y) * 3 + k] * peso.y
         + piel[int(hueso.z) * 3 + k] * peso.z + piel[int(hueso.w) * 3 + k] * peso.w;
}
void main() {
    vec4 a = fila(0), b = fila(1), c = fila(2), p = vec4(punto + normal * engorde, 1.);
    vec3 v = vec3(dot(a, p), dot(b, p), dot(c, p));
    n = vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(c.xyz, normal));
    hondo = v.z;
    arriba = v.y;
    // Perspectiva corta alrededor del centro del cuerpo: el giro se nota.
    float cerca = 1. / (1. - v.z * .3);
    vec2 px = vista.xy + vec2(vista.w + (v.x - vista.w) * cerca, -(.5 + (v.y - .5) * cerca)) * vista.z;
    gl_Position = vec4(px / lienzo * vec2(2., -2.) + vec2(-1., 1.), -v.z * .5, 1.);
}`;

const FRAGMENTOS = `
precision mediump float;
varying vec3 n; varying float hondo; varying float arriba;
uniform vec3 luz; uniform vec3 base; uniform vec3 sombra; uniform vec3 canto; uniform float alfa;
void main() {
    vec3 m = normalize(n), foco = vec3(-.44, .72, .537);
    float k = dot(m, foco) * .5 + .5;
    vec3 c = mix(sombra, base, smoothstep(.12, .8, k));
    // Más clara hacia la cabeza y más honda hacia los pies.
    c = mix(c, mix(sombra, luz, smoothstep(0., 1.05, arriba)), .2);
    c = mix(c, luz, smoothstep(.8, 1., k) * .5);
    // Reflejos de estudio: un foco y una ventana larga, como en un esmalte.
    vec3 r = reflect(vec3(0., 0., -1.), m);
    c += luz * pow(max(dot(r, foco), 0.), 26.) * .7;
    c += luz * smoothstep(.42, .6, r.x) * (1. - smoothstep(.82, .97, r.x)) * smoothstep(-.3, .5, r.y) * .3;
    float borde = 1. - max(m.z, 0.);
    c = mix(c, canto, borde * borde * borde * .4);
    c *= mix(.6, 1., smoothstep(-.16, .03, hondo));
    gl_FragColor = vec4(min(c, 1.), 1.) * alfa;
}`;

export class Pintor {
    constructor(modelo, alPerderse) {
        const canvas = document.createElement('canvas');
        const opciones = { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true };
        const gl = canvas.getContext('webgl2', opciones) || canvas.getContext('webgl', opciones);
        if (!gl) throw new Error('Sin WebGL');
        this.canvas = canvas;
        this.gl = gl;
        canvas.width = canvas.height = 1;
        canvas.addEventListener('webglcontextlost', () => { this.perdido = true; alPerderse(); });
        const p = gl.createProgram();
        [[gl.VERTEX_SHADER, VERTICES(modelo.huesos.length)], [gl.FRAGMENT_SHADER, FRAGMENTOS]].forEach(([tipo, texto]) => {
            const s = gl.createShader(tipo);
            gl.shaderSource(s, texto);
            gl.compileShader(s);
            gl.attachShader(p, s);
        });
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('WebGL: ' + gl.getProgramInfoLog(p));
        gl.useProgram(p);
        this.sitio = {};
        ['piel', 'vista', 'lienzo', 'engorde', 'luz', 'base', 'sombra', 'canto', 'alfa'].forEach((nombre) => { this.sitio[nombre] = gl.getUniformLocation(p, nombre); });
        ['punto', 'normal', 'hueso', 'peso'].forEach((nombre) => {
            const dato = modelo.malla[nombre], lugar = gl.getAttribLocation(p, nombre);
            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ARRAY_BUFFER, dato.datos, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(lugar);
            gl.vertexAttribPointer(lugar, dato.partes, dato.tipo, dato.normal, dato.paso, 0);
        });
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, modelo.malla.caras.datos, gl.STATIC_DRAW);
        this.total = modelo.malla.caras.total;
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);
        gl.enable(gl.SCISSOR_TEST);
        gl.clearColor(0, 0, 0, 0);
    }

    /** Pinta en `destino` (contexto 2D). Medidas en píxeles CSS. */
    pintar(destino, { ancho, alto, densidad, x, y, escala, centro, colores, alfa, engorde }, piel) {
        const { gl, canvas, sitio } = this;
        const w = destino.canvas.width, h = destino.canvas.height;
        // Las pequeñas se pintan al doble y se reducen: a 20 píxeles, el borde lo agradece.
        const doble = w * h < 260000 ? 2 : 1, W = w * doble, H = h * doble;
        if (canvas.width < W || canvas.height < H) { canvas.width = Math.max(canvas.width, W); canvas.height = Math.max(canvas.height, H); }
        gl.viewport(0, 0, W, H);
        gl.scissor(0, 0, W, H);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform4fv(sitio.piel, piel);
        gl.uniform4f(sitio.vista, x, y, escala, centro);
        gl.uniform2f(sitio.lienzo, ancho, alto);
        gl.uniform1f(sitio.engorde, engorde);
        ['luz', 'base', 'sombra', 'canto'].forEach((tono) => gl.uniform3fv(sitio[tono], colores[tono]));
        gl.uniform1f(sitio.alfa, alfa);
        gl.drawElements(gl.TRIANGLES, this.total, gl.UNSIGNED_SHORT, 0);
        destino.clearRect(0, 0, w, h);
        destino.imageSmoothingQuality = 'high';
        destino.drawImage(canvas, 0, canvas.height - H, W, H, 0, 0, w, h);
    }
}

/* ── Sitios ────────────────────────────────────────────────────────────── *
 * Selector de la λ de texto y papel que hace ahí. El primero que encaja manda.
 *   alto     altura de la letra 3D respecto al cuerpo de la fuente
 *   aire     lo que sobresale el lienzo por cada lado, en alturas de letra */

const MARCA = { papel: 'marca', alto: 0.96, aire: [0.75, 0.75, 0.75, 0.2] };
const SUELTA = { papel: 'suelta', alto: 0.92, aire: [0.55, 0.95, 0.55, 0.2] };
const AVATAR = { papel: 'suelta', alto: 0.98, aire: [0.4, 0.5, 0.4, 0.2], calma: true };
const FONDO = { papel: 'fondo', alto: 0.76, aire: [0.4, 0.3, 0.4, 0.14], alfa: 0.17, tono: PLATINO };

export const SITIOS = [
    ['.preloader-lambda', { papel: 'carrera', alto: 0.86, aire: [0.4, 0.4, 0.4, 0.2], tono: PLATINO }],
    ['.hero-symbol-bg.lambda-animate', { papel: 'perdida', alto: 0.8, aire: [0.7, 0.5, 0.7, 0.14], tono: PLATINO }],
    ['.hero-symbol-bg, .parallax-lambda', FONDO],
    ['.brand-symbol.footer-lambda', SUELTA],
    ['.nav-brand .brand-symbol, .brand-symbol, .portal-brand > span:first-child', MARCA],
    ['.research-empty-symbol', { ...SUELTA, papel: 'buscando' }],
    ['.rv-done-mark', { ...SUELTA, papel: 'festejo' }],
    ['.ts-brand-mark, .auth-brand-logo, .welcome-lambda, .ely-brand-symbol, .rv-logo-preview, .portal-brand-mark', { ...SUELTA, alto: 1.02, aire: [0.4, 0.6, 0.4, 0.2] }],
    ['.sidebar-admin-avatar, .mail-avatar, .admin-profile-preview', AVATAR],
    ['.brand-mark b, .splash-mark b', { ...AVATAR, alto: 0.92, tono: ORO }],
    ['.ely-lambda', { papel: 'cursor', alto: 0.95, aire: [0.5, 0.5, 0.5, 0.2] }]
];
const TODOS = SITIOS.map(([selector]) => selector).join(',');

const GUIONES = {
    marca: null,        // el suyo depende de la palabra que tenga al lado
    suelta: () => rutina(GESTOS, [4, 9]),
    fondo: () => rutina({ saludo: 1, reverencia: 1, estirar: 1, buscar: 1, arabesco: 0.6 }, [9, 18]),
    carrera: () => () => [{ ir: -1e6, modo: 'correr', fundido: 0.12 }],
    perdida: () => rutina({ buscar: 4, saludo: 2, asomarse: 2, salto: 1, estirar: 1, bailar: 1 }, [1.5, 3.5]),
    buscando: () => rutina({ buscar: 4, asomarse: 2, saludo: 1, estirar: 1 }, [2, 5]),
    festejo: () => { const sigue = rutina(GESTOS, [3, 7]); let hecho = false; return () => { if (hecho) return sigue(); hecho = true; return [{ hacer: 'festejo' }]; }; },
    cursor: () => rutina({ saludo: 2, salto: 2, pirueta: 2, estirar: 1 }, [1.6, 3.6])
};

/* ── Página ────────────────────────────────────────────────────────────── */

function arrancar() {
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)');
    const puestos = new Map();
    let pintor = null, modelo = null, piel = null, cargando = false, muerto = false;
    let reloj = 0, actividad = 0, cuadro = 0, antes = 0, puntero = null, revisar = 0;

    const pluma = document.createElement('canvas').getContext('2d');
    const estaVacia = (el) => el.textContent.trim() === 'λ' && !el.querySelector('img');

    /** Dónde está la λ de texto dentro de su caja, y cuánto mide la 3D. */
    function medirTexto(nodo, estilo) {
        const rango = document.createRange();
        rango.selectNodeContents(nodo);
        const caja = rango.getBoundingClientRect();
        pluma.font = `${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
        const m = pluma.measureText(nodo.data.trim());
        const sube = m.fontBoundingBoxAscent || parseFloat(estilo.fontSize) * 0.95, baja = m.fontBoundingBoxDescent || parseFloat(estilo.fontSize) * 0.25;
        return { caja, base: caja.top + caja.height * (sube / (sube + baja)), mayuscula: m.actualBoundingBoxAscent };
    }

    class Puesto {
        constructor(casa, papel) {
            this.casa = casa;
            this.cfg = papel;
            this.texto = [...casa.childNodes].find((nodo) => nodo.nodeType === 3 && nodo.data.includes('λ'));
            this.colores = papel.tono || paleta(getComputedStyle(casa).color);
            this.visible = false;
            this.estilos = [];
            this.canvas = document.createElement('canvas');
            this.canvas.setAttribute('aria-hidden', 'true');
            this.canvas.className = 'elysium-lambda-3d';
            this.ctx = this.canvas.getContext('2d');
            Object.assign(this.canvas.style, { position: 'absolute', pointerEvents: 'none', maxWidth: 'none', margin: '0', padding: '0', border: '0', background: 'none', display: 'block' });
            this.personaje = new Personaje(papel.papel === 'marca' ? this.guionMarca() : GUIONES[papel.papel]());
            if (papel.papel === 'marca' || papel.calma) this.personaje.cola = [{ hacer: 'quieto', segundos: azar(2, 4) }];
            if (papel.papel === 'fondo') this.personaje.cola = [{ hacer: 'quieto', segundos: azar(6, 12) }];
            this.medir();
            this.poner();
            this.oidos = new AbortController();
            this.escuchar();
        }

        poner() {
            const { casa } = this;
            if (getComputedStyle(casa).position === 'static') this.estilo('position', 'relative');
            this.estilo('color', 'transparent');
            this.estilo('-webkit-text-fill-color', 'transparent');
            this.estilo('text-shadow', 'none');
            if (/text/.test(getComputedStyle(casa).webkitBackgroundClip || getComputedStyle(casa).backgroundClip)) this.estilo('background-image', 'none');
            if (this.cfg.papel === 'fondo' || this.cfg.papel === 'perdida') this.estilo('opacity', '1');
            // La figura suelta responde al toque aunque en el CSS sea un fondo.
            if (this.cfg.papel === 'perdida') { this.estilo('pointer-events', 'auto'); this.estilo('cursor', 'pointer'); }
            casa.appendChild(this.canvas);
            if (this.cfg.papel === 'fondo' && !quieto.matches) this.canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-out' });
            visor.observe(casa);
        }

        estilo(nombre, valor) {
            this.estilos.push([nombre, this.casa.style.getPropertyValue(nombre), this.casa.style.getPropertyPriority(nombre)]);
            this.casa.style.setProperty(nombre, valor, 'important');
        }

        /** Devuelve la λ de texto a su sitio. */
        quitar() {
            this.oidos.abort();
            visor.unobserve(this.casa);
            this.canvas.remove();
            this.estilos.reverse().forEach(([nombre, valor, prioridad]) => { if (valor) this.casa.style.setProperty(nombre, valor, prioridad); else this.casa.style.removeProperty(nombre); });
            if (this.casa.getAttribute('style') === '') this.casa.removeAttribute('style');
            puestos.delete(this.casa);
        }

        medir() {
            const { casa, cfg } = this;
            const caja = casa.getBoundingClientRect();
            if (!caja.width || !this.texto?.isConnected) return false;
            const estilo = getComputedStyle(casa), cuerpo = parseFloat(estilo.fontSize);
            // Una transición puede tener la caja a escala: se mide como si no.
            const zoom = casa.offsetWidth ? caja.width / casa.offsetWidth : 1;
            const { caja: letra, base } = medirTexto(this.texto, estilo);
            this.escala = cuerpo * cfg.alto;
            const S = this.escala;
            let cx = ((letra.left + letra.right) / 2 - caja.left) / zoom - casa.clientLeft;
            const suelo = (base - caja.top) / zoom - casa.clientTop;
            let [izquierda, arriba, derecha, abajo] = [(0.36 + cfg.aire[0]) * S, (1 + cfg.aire[1]) * S, (0.36 + cfg.aire[2]) * S, cfg.aire[3] * S];
            this.palabra = cfg.papel === 'marca' ? this.medirPalabra(letra, base, zoom) : null;
            if (this.palabra) {
                // El pie largo no pisa la E: donde el hueco es estrecho, se aparta.
                const corre = Math.max(0, 0.37 + 4 / S - this.palabra.borde);
                cx -= corre * S;
                ['desde', 'hasta'].forEach((punto) => { this.palabra[punto] += corre; });
                derecha = Math.max(derecha, (this.palabra.hasta + 0.7) * S);
                arriba = Math.max(arriba, (this.palabra.techo + 1.75) * S);
            }
            const ancho = Math.ceil(izquierda + derecha), alto = Math.ceil(arriba + abajo);
            const densidad = Math.min(window.devicePixelRatio || 1, S > 200 ? 1.5 : 3);
            this.plano = { ancho, alto, densidad, x: izquierda, y: arriba, escala: S, colores: this.colores, alfa: cfg.alfa || 1, engorde: 0.012 * limitar((34 - S) / 16, 0, 1) };
            Object.assign(this.canvas.style, { left: `${(cx - izquierda).toFixed(2)}px`, top: `${(suelo - arriba).toFixed(2)}px`, width: `${ancho}px`, height: `${alto}px` });
            const w = Math.round(ancho * densidad), h = Math.round(alto * densidad);
            if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
            return true;
        }

        /** La palabra que tiene al lado (ELYSIUM), si se puede caminar por ella. */
        medirPalabra(letra, base, zoom) {
            const nodo = this.casa.nextSibling;
            if (!nodo || nodo.nodeType !== 3 || !/^[A-Z]{4,}$/.test(nodo.data.trim())) return null;
            const { caja, base: suelo, mayuscula } = medirTexto(nodo, getComputedStyle(this.casa.parentElement));
            const centro = (letra.left + letra.right) / 2, S = this.escala * zoom;
            if (caja.top > base || caja.width < S * 2) return null;
            return { borde: (caja.left - centro) / S, desde: (caja.left - centro) / S + 0.3, hasta: (caja.right - centro) / S - 0.32, techo: (base - suelo) / S + (mayuscula * zoom) / S - 0.01 };
        }

        guionMarca() {
            const suelta = rutina(GESTOS, [3.5, 8]);
            let turno = 0, toca = 2;
            return () => {
                turno += 1;
                if (this.palabra && turno >= toca) { toca = turno + 2 + Math.floor(Math.random() * 3); return paseo(this.palabra); }
                return suelta();
            };
        }

        escuchar() {
            const zona = this.casa.closest('a, button') || this.casa, senal = { signal: this.oidos.signal, passive: true };
            zona.addEventListener('pointerenter', () => {
                if (quieto.matches || !this.personaje.libre || this.personaje.y > 0.05 || reloj < (this.saludar || 0) || this.cfg.papel === 'fondo') return;
                this.saludar = reloj + 6;
                this.personaje.pedir({ hacer: elegir({ salto: 2, saludo: 2, pirueta: 1 }, null) });
            }, senal);
            if (zona === this.casa) zona.addEventListener('click', () => { if (!quieto.matches) this.personaje.pedir({ hacer: elegir({ mortal: 3, pirueta: 2, festejo: 2, arabesco: 1 }, null) }); }, senal);
        }

        /** ¿Hay que pintarla ahora? */
        get activa() {
            if (!this.visible || !this.plano) return false;
            if (this.cfg.papel === 'carrera') return Boolean(this.casa.closest('.is-leaving, .is-active, .is-visible')) || !this.casa.closest('#elysium-preloader');
            if (this.cfg.papel === 'cursor') return Boolean(this.casa.closest('.is-idle'));
            return true;
        }

        /** Hacia dónde queda el puntero, si pasa cerca. */
        mirar() {
            if (!puntero || reloj - puntero.cuando > 3) return null;
            if (!this.sitio || reloj - this.sitio.cuando > 0.4) { const c = this.canvas.getBoundingClientRect(); this.sitio = { x: c.left + this.plano.x, y: c.top + this.plano.y, cuando: reloj }; }
            const S = this.plano.escala, grande = this.cfg.papel === 'fondo';
            const dx = puntero.x - (this.sitio.x + this.personaje.x * S), dy = this.sitio.y - (this.personaje.y + 0.85) * S - puntero.y;
            const lejos = Math.hypot(dx, dy), alcance = grande ? 1400 : Math.max(260, S * 4);
            if (lejos > alcance) return null;
            const lado = limitar(dx / (grande ? 520 : 170), -1, 1), alto = limitar(dy / (grande ? 420 : 170), -1, 1);
            return { giro: 22 + 30 * lado, ky: 12 + 26 * lado, k: -20 * alto };
        }

        pintar(dt) {
            const p = this.personaje.avanzar(dt, dt ? this.mirar() : null);
            // El que corre en la transición no se va de su sitio.
            if (this.cfg.papel === 'carrera') { this.personaje.x = 0; p.x = 0; }
            componer(p, modelo, piel);
            pintor.pintar(this.ctx, { ...this.plano, centro: p.x }, piel);
        }

        /** Sin movimiento: la letra en tres cuartos, una vez. */
        posar() {
            componer({ ...REPOSO, giro: this.cfg.papel === 'fondo' ? 24 : 16 }, modelo, piel);
            pintor.pintar(this.ctx, { ...this.plano, centro: 0 }, piel);
        }
    }

    const visor = new IntersectionObserver((entradas) => {
        entradas.forEach((entrada) => { const puesto = puestos.get(entrada.target); if (puesto) puesto.visible = entrada.isIntersecting; });
        mover();
    }, { rootMargin: '80px' });

    /** Busca lambdas nuevas y suelta las que ya no están o han cambiado. */
    function buscar() {
        revisar = 0;
        if (muerto) return;
        [...puestos.values()].forEach((puesto) => { if (!puesto.canvas.isConnected || !estaVacia(puesto.casa)) puesto.quitar(); });
        const nuevas = [...document.querySelectorAll(TODOS)].filter((el) => !puestos.has(el) && estaVacia(el));
        if (!nuevas.length) return;
        if (!modelo) { cargar(); return; }
        nuevas.forEach((casa) => {
            const [, papel] = SITIOS.find(([selector]) => casa.matches(selector));
            const puesto = new Puesto(casa, papel);
            puestos.set(casa, puesto);
            if (puesto.plano) puesto.posar();
        });
        mover();
    }

    async function cargar() {
        if (cargando) return;
        cargando = true;
        try {
            const url = new URL(MALLA, import.meta.url);
            const respuesta = await fetch(url);
            if (!respuesta.ok) throw new Error(url + ' → ' + respuesta.status);
            const leido = leer(await respuesta.arrayBuffer());
            pintor = new Pintor(leido, rendirse);
            piel = new Float32Array(leido.huesos.length * 12);
            modelo = leido;
            buscar();
        } catch (_) {
            rendirse();   // Se queda la λ de texto, que nunca se quitó.
        }
    }

    function rendirse() {
        muerto = true;
        [...puestos.values()].forEach((puesto) => puesto.quitar());
        vigia.disconnect();
        window.cancelAnimationFrame(cuadro);
        cuadro = 0;
    }

    /* Sin nadie delante durante un rato, descansa: la página deja de gastar batería. */
    const NADIE = 60;
    let par = 0;
    function tic(ahora) {
        cuadro = 0;
        const dt = limitar((ahora - antes) / 1000, 0, 0.05);
        antes = ahora;
        reloj += dt;
        par += 1;
        let quedan = 0;
        puestos.forEach((puesto) => {
            if (!puesto.activa) { puesto.debe = 0; return; }
            quedan += 1;
            // Las grandes van a la mitad de fotogramas: se mueven despacio.
            puesto.debe = (puesto.debe || 0) + dt;
            if (puesto.plano.escala > 200 && par % 2) return;
            puesto.pintar(puesto.debe);
            puesto.debe = 0;
        });
        if (quedan && reloj - actividad < NADIE) cuadro = window.requestAnimationFrame(tic);
    }
    function mover() {
        if (cuadro || muerto || !modelo || document.hidden || quieto.matches) return;
        antes = window.performance.now();
        cuadro = window.requestAnimationFrame(tic);
    }
    function despertar() { actividad = reloj; mover(); }

    function remedir() { puestos.forEach((puesto) => { if (puesto.medir()) puesto.posar(); }); mover(); }

    const vigia = new MutationObserver((cambios) => {
        if (cambios.some((c) => c.type === 'attributes')) mover();
        if (!revisar && cambios.some((c) => c.type === 'childList')) { revisar = 1; queueMicrotask(buscar); }
    });
    vigia.observe(document.body, { childList: true, subtree: true });
    // La transición entre páginas y el cursor en reposo se encienden con una clase.
    const encender = () => document.querySelectorAll('#elysium-preloader, .ely-cursor').forEach((el) => vigia.observe(el, { attributes: true, attributeFilter: ['class'] }));

    window.addEventListener('pointermove', (evento) => {
        if (evento.pointerType !== 'touch') puntero = { x: evento.clientX, y: evento.clientY, cuando: reloj };
        despertar();
    }, { passive: true });
    ['scroll', 'keydown', 'touchstart'].forEach((tipo) => window.addEventListener(tipo, despertar, { passive: true, capture: tipo === 'scroll' }));
    document.addEventListener('visibilitychange', () => { window.cancelAnimationFrame(cuadro); cuadro = 0; despertar(); });
    window.addEventListener('pageshow', despertar);
    let espera = 0;
    window.addEventListener('resize', () => { window.clearTimeout(espera); espera = window.setTimeout(remedir, 120); }, { passive: true });
    quieto.addEventListener('change', () => { if (quieto.matches) { window.cancelAnimationFrame(cuadro); cuadro = 0; } remedir(); });
    if (document.fonts) document.fonts.ready.then(() => { if (modelo) remedir(); });

    encender();
    buscar();
    // Los paneles y las ventanas pueden abrirse con otro tamaño del que tenían al medir.
    const tamano = new ResizeObserver((entradas) => entradas.forEach(({ target }) => { const puesto = puestos.get(target); if (puesto && puesto.medir()) { if (quieto.matches) puesto.posar(); } }));
    const observadas = new WeakSet();
    const vigilar = () => puestos.forEach((_, casa) => { if (!observadas.has(casa)) { observadas.add(casa); tamano.observe(casa); } });
    window.setInterval(() => { if (!document.hidden) { vigilar(); encender(); } }, 1500);
}

/* Es un adorno: espera a que la página esté lista y el navegador, libre. No
 * espera a `load` sin límite: en el lector, el iframe de un libro grande lo
 * retrasa mucho. */
if (typeof document !== 'undefined' && !window.__elysiumLambda) {
    window.__elysiumLambda = true;
    let llamado = false;
    const pronto = () => {
        if (llamado) return;
        llamado = true;
        if (window.requestIdleCallback) window.requestIdleCallback(arrancar, { timeout: 1500 }); else window.setTimeout(arrancar, 200);
    };
    if (document.readyState === 'complete') pronto();
    else { window.addEventListener('load', pronto, { once: true }); window.setTimeout(pronto, 2500); }
}
