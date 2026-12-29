"""
Developed by Elysium λ Development & Research

La lambda de Elysium en 3D: la malla y su esqueleto.

Todo sale de este archivo. El .blend que se guarda es una salida más, para
abrirlo y mirarlo, y se regenera en cada ejecución.

  1. La letra son dos líneas centrales con su grosor: el trazo largo (cabeza,
     torso, pierna y pie) y la pierna corta. No es el glifo de ninguna
     tipografía: es un dibujo propio, el mismo en todos los sistemas.
  2. Cada línea se vuelve un sólido de sección «squircle», plano por delante y
     redondeado en los cantos, y los dos se funden en la cadera sin arista. Se
     calcula como un campo de distancias, así que las normales son exactas.
  3. El esqueleto son once huesos. El reparto de pesos sale de la distancia
     recorrida sobre cada línea, no de la heurística de calor de Blender.

Los movimientos no van aquí: los calcula JS/elysium-lambda.js en cada
fotograma, con los pies resueltos por cinemática inversa.

Uso, desde la raíz del repositorio (Blender 4.3):

  /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/lambda/construir.py
  … -- --prueba DIR      además deja un render de control en DIR

Unidades: la letra mide 1 de alto y pisa el suelo en y = 0. En el .glb, x va a
la derecha, y hacia arriba y z hacia quien mira. Mira hacia -x: la cabeza es el
gancho de arriba.
"""

import json
import math
import os
import struct
import sys

import bmesh
import bpy
import numpy as np
import pyopenvdb as vdb

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
# Se sirve como «immutable» un año: si la malla cambia, cambia la fecha del nombre
# (aquí, en JS/elysium-lambda.js y en _headers).
GLB = os.path.join(RAIZ, 'Images', 'lambda', 'elysium-lambda.v20261229.glb')
BLEND = os.path.join(AQUI, 'elysium-lambda.blend')

VOXEL = 0.0105
EXPONENTE = 3.3        # 2 es un tubo redondo; hacia 8, una barra cuadrada
FONDO = 1.0            # medio fondo / medio ancho
FUNDIDO = 0.055        # radio del empalme en la cadera
TRIANGULOS = 3200


def argumento(nombre):
    cola = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return cola[cola.index(nombre) + 1] if nombre in cola else None


def bezier(a, b, c, d, n):
    t = np.linspace(0, 1, n)[:, None]
    a, b, c, d = (np.asarray(p, float) for p in (a, b, c, d))
    return a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * t ** 2 * (1 - t) + d * t ** 3


def suave(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


# ── La letra ──────────────────────────────────────────────────────────────────

CADERA = np.array([-0.012, 0.590])
TOBILLO_A = np.array([0.218, 0.098])
TOBILLO_B = np.array([-0.292, 0.070])

LARGO = np.vstack([
    bezier((-0.300, 0.904), (-0.236, 0.976), (-0.130, 0.972), (-0.092, 0.838), 90)[:-1],
    bezier((-0.092, 0.838), (-0.070, 0.762), (-0.040, 0.666), CADERA, 60)[:-1],
    bezier(CADERA, (0.060, 0.418), (0.150, 0.216), TOBILLO_A, 90)[:-1],
    bezier(TOBILLO_A, (0.240, 0.050), (0.276, 0.034), (0.334, 0.042), 40),
])
# Arranca dentro del trazo largo, corrida hacia su lado: si llegara al eje, el
# empalme abultaría también la espalda.
CORTO = bezier(CADERA + (-0.024, -0.030), (-0.112, 0.408), (-0.216, 0.232), (-0.302, 0.051), 120)


def recorrido(linea):
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(linea, axis=0), axis=1))]


S_LARGO, S_CORTO = recorrido(LARGO), recorrido(CORTO)


def paso_por(linea, s, punto):
    return float(s[int(np.argmin(np.hypot(*(linea - punto).T)))])


GROSOR_LARGO = np.interp(
    S_LARGO,
    [0, paso_por(LARGO, S_LARGO, (-0.092, 0.838)), paso_por(LARGO, S_LARGO, CADERA), paso_por(LARGO, S_LARGO, TOBILLO_A), S_LARGO[-1]],
    [0.041, 0.054, 0.058, 0.049, 0.036])
GROSOR_CORTO = np.interp(S_CORTO, [0, 0.11, S_CORTO[-1]], [0.026, 0.047, 0.051])


def trazo(p, linea, grosor):
    """Distancia al sólido de un trazo y por dónde de la línea cae cada punto."""
    mejor = np.full(len(p), 1e9)
    donde = np.zeros(len(p), int)
    for i, ((x, y), r) in enumerate(zip(linea, grosor)):
        plano = np.hypot(p[:, 0] - x, p[:, 1] - y)
        d = (plano ** EXPONENTE + (np.abs(p[:, 2]) / FONDO) ** EXPONENTE) ** (1 / EXPONENTE) - r
        cerca = d < mejor
        mejor[cerca], donde[cerca] = d[cerca], i
    return mejor, donde


def campo(p):
    a, ia = trazo(p, LARGO, GROSOR_LARGO)
    b, ib = trazo(p, CORTO, GROSOR_CORTO)
    h = np.clip(0.5 + 0.5 * (a - b) / FUNDIDO, 0, 1)
    return a + (b - a) * h - FUNDIDO * h * (1 - h), h, ia, ib


def gradiente(p, e=0.0016):
    g = np.stack([campo(p + d)[0] - campo(p - d)[0] for d in np.eye(3) * e], 1)
    return g / np.maximum(1e-9, np.linalg.norm(g, axis=1))[:, None], np.linalg.norm(g, axis=1) / (2 * e)


def ajustar(p, veces=4):
    """Pega los vértices a la superficie exacta."""
    for _ in range(veces):
        n, largo = gradiente(p)
        p = p - n * (campo(p)[0] / np.maximum(0.3, largo))[:, None]
    return p


# ── Esqueleto ─────────────────────────────────────────────────────────────────

def en(linea, s, donde):
    return np.array([np.interp(donde, s, linea[:, 0]), np.interp(donde, s, linea[:, 1])])


SA_CADERA, SA_TOBILLO = paso_por(LARGO, S_LARGO, CADERA), paso_por(LARGO, S_LARGO, TOBILLO_A)
SA_CUELLO, SA_CABEZA = SA_CADERA * 0.70, SA_CADERA * 0.43
SA_RODILLA = (SA_CADERA + SA_TOBILLO) / 2
SB_TOBILLO = paso_por(CORTO, S_CORTO, TOBILLO_B)
SB_RODILLA = SB_TOBILLO / 2

HUESOS = [
    ('raiz', None, np.zeros(2)),
    ('cadera', 'raiz', CADERA),
    ('torso', 'cadera', CADERA),
    ('cuello', 'torso', en(LARGO, S_LARGO, SA_CUELLO)),
    ('cabeza', 'cuello', en(LARGO, S_LARGO, SA_CABEZA)),
    ('muslo_A', 'cadera', CADERA),
    ('pierna_A', 'muslo_A', en(LARGO, S_LARGO, SA_RODILLA)),
    ('pie_A', 'pierna_A', TOBILLO_A),
    ('muslo_B', 'cadera', CADERA),
    ('pierna_B', 'muslo_B', en(CORTO, S_CORTO, SB_RODILLA)),
    ('pie_B', 'pierna_B', TOBILLO_B),
]
NOMBRES = [h[0] for h in HUESOS]


def repartir(p):
    _, h, ia, ib = campo(p)
    sa, sb = S_LARGO[ia], S_CORTO[ib]
    w = np.zeros((len(p), len(HUESOS)))

    def cadena(s, tramos, parte):
        """`tramos`: (hueso, dónde acaba, medio ancho de la mezcla)."""
        resto = parte.copy()
        for hueso, fin, mezcla in tramos[:-1]:
            sigue = suave((s - fin + mezcla) / (2 * mezcla))
            w[:, NOMBRES.index(hueso)] += resto * (1 - sigue)
            resto = resto * sigue
        w[:, NOMBRES.index(tramos[-1][0])] += resto

    cadena(sa, [('cabeza', SA_CABEZA, .075), ('cuello', SA_CUELLO, .070), ('torso', SA_CADERA - .050, .050),
                ('cadera', SA_CADERA + .035, .045), ('muslo_A', SA_RODILLA, .110), ('pierna_A', SA_TOBILLO, .045), ('pie_A', 0, 0)], 1 - h)
    cadena(sb, [('cadera', .045, .060), ('muslo_B', SB_RODILLA, .110), ('pierna_B', SB_TOBILLO, .035), ('pie_B', 0, 0)], h)
    orden = np.argsort(-w, axis=1)[:, :4]
    peso = np.take_along_axis(w, orden, 1)
    entero = np.floor(peso / peso.sum(1, keepdims=True) * 255 + .5).astype(int)
    entero[:, 0] += 255 - entero.sum(1)
    orden[entero == 0] = 0
    return orden.astype(np.uint8), entero.astype(np.uint8)


# ── Malla ─────────────────────────────────────────────────────────────────────

def esculpir():
    borde = 0.10
    lo = np.array([-0.40, -0.02, -0.12]) - borde / 2
    hi = np.array([0.42, 1.02, 0.12]) + borde / 2
    n = np.ceil((hi - lo) / VOXEL).astype(int) + 1
    ejes = [lo[i] + np.arange(n[i]) * VOXEL for i in range(3)]
    p = np.stack(np.meshgrid(*ejes, indexing='ij'), -1).reshape(-1, 3)
    valores = np.concatenate([campo(trozo)[0] for trozo in np.array_split(p, 12)]).reshape(n)
    rejilla = vdb.FloatGrid(background=3 * VOXEL)
    rejilla.copyFromArray(np.clip(valores, -3 * VOXEL, 3 * VOXEL).astype(np.float32))
    puntos, cuadros = rejilla.convertToQuads(isovalue=0.0)
    puntos = ajustar(np.asarray(puntos, float) * VOXEL + lo)

    me = bpy.data.meshes.new('lambda')
    me.from_pydata(puntos.tolist(), [], [tuple(int(i) for i in c) for c in cuadros])
    ob = bpy.data.objects.new('lambda', me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    simplificar = ob.modifiers.new('Simplificar', 'DECIMATE')
    simplificar.ratio = TRIANGULOS / (2 * len(cuadros))
    simplificar.use_symmetry = True
    simplificar.symmetry_axis = 'Z'
    bpy.ops.object.modifier_apply(modifier='Simplificar')
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    v = np.array([tuple(x.co) for x in bm.verts])
    c = np.array([[x.index for x in f.verts] for f in bm.faces])
    bm.free()
    v = ajustar(v)
    normales = gradiente(v)[0]
    # Caras mirando hacia fuera, según el campo y no según el conversor.
    cara = np.cross(v[c[:, 1]] - v[c[:, 0]], v[c[:, 2]] - v[c[:, 0]])
    dentro = (cara * normales[c].mean(1)).sum(1) < 0
    c[dentro] = c[dentro][:, ::-1]
    return ob, v, normales, c


def en_orden(v, c):
    """Reordena los vértices según se usan: se comprime mejor y pinta antes."""
    centro = v[c].mean(1)
    c = c[np.lexsort((centro[:, 0], np.round(centro[:, 1] / .04)))]
    vistos, nuevo = {}, []
    for i in c.ravel():
        if i not in vistos:
            vistos[i] = len(nuevo)
            nuevo.append(i)
    return np.array(nuevo), np.vectorize(vistos.get)(c)


# ── Salidas ───────────────────────────────────────────────────────────────────

def exportar(v, normales, c, huesos, pesos):
    piezas, vistas, accesos = [], [], []
    assert np.abs(v).max() < 1, 'La letra no cabe en enteros normalizados'

    def acceso(datos, tipo, componente, objetivo, **mas):
        crudo = datos.tobytes()
        crudo += b'\0' * (-len(crudo) % 4)
        vista = {'buffer': 0, 'byteOffset': sum(map(len, piezas)), 'byteLength': len(crudo)}
        if objetivo:
            vista['target'] = objetivo
        if objetivo == 34962:
            vista['byteStride'] = datos.shape[1] * datos.itemsize
        piezas.append(crudo)
        vistas.append(vista)
        accesos.append({'bufferView': len(vistas) - 1, 'componentType': componente, 'count': len(datos), 'type': tipo, **mas})
        return len(accesos) - 1

    punto = np.zeros((len(v), 4), np.int16)
    punto[:, :3] = np.round(v * 32767)
    lado = np.zeros((len(v), 4), np.int8)
    lado[:, :3] = np.round(normales * 127)
    atributos = {
        'POSITION': acceso(punto, 'VEC3', 5122, 34962, normalized=True, min=punto[:, :3].min(0).tolist(), max=punto[:, :3].max(0).tolist()),
        'NORMAL': acceso(lado, 'VEC3', 5120, 34962, normalized=True),
        'JOINTS_0': acceso(huesos, 'VEC4', 5121, 34962),
        'WEIGHTS_0': acceso(pesos, 'VEC4', 5121, 34962, normalized=True),
    }
    indices = acceso(c.astype(np.uint16).reshape(-1, 1), 'SCALAR', 5123, 34963)

    sitio = {n: np.array([*xy, 0.0]) for n, _, xy in HUESOS}
    inversa = np.tile(np.eye(4, dtype=np.float32), (len(HUESOS), 1, 1))
    for i, n in enumerate(NOMBRES):
        inversa[i, 3, :3] = -sitio[n]
    inversas = acceso(inversa.reshape(-1, 16), 'MAT4', 5126, None)

    nodos = [{'name': n} for n in NOMBRES]
    for n, padre, _ in HUESOS:
        i = NOMBRES.index(n)
        nodos[i]['translation'] = [round(float(x), 6) for x in sitio[n] - (sitio[padre] if padre else 0)]
        if padre:
            nodos[NOMBRES.index(padre)].setdefault('children', []).append(i)
    nodos.append({'name': 'lambda', 'mesh': 0, 'skin': 0})

    binario = b''.join(piezas)
    doc = {
        'asset': {'version': '2.0', 'generator': 'scripts/lambda/construir.py', 'copyright': 'Elysium λ Development & Research'},
        'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
        'scene': 0, 'scenes': [{'nodes': [0, len(nodos) - 1]}], 'nodes': nodos,
        'materials': [{'name': 'azul', 'pbrMetallicRoughness': {'baseColorFactor': [0.022, 0.309, 1.0, 1.0], 'metallicFactor': 0.25, 'roughnessFactor': 0.28}}],
        'meshes': [{'name': 'lambda', 'primitives': [{'attributes': atributos, 'indices': indices, 'material': 0}]}],
        'skins': [{'joints': list(range(len(HUESOS))), 'inverseBindMatrices': inversas, 'skeleton': 0}],
        'accessors': accesos, 'bufferViews': vistas, 'buffers': [{'byteLength': len(binario)}],
    }
    texto = json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode()
    texto += b' ' * (-len(texto) % 4)
    os.makedirs(os.path.dirname(GLB), exist_ok=True)
    with open(GLB, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(texto) + len(binario)))
        f.write(struct.pack('<II', len(texto), 0x4E4F534A) + texto)
        f.write(struct.pack('<II', len(binario), 0x004E4942) + binario)
    print(f'GLB: {len(v)} vértices, {len(c)} triángulos, {os.path.getsize(GLB)} bytes')


def guardar_blend(ob, v, c, huesos, pesos):
    """La misma malla, de pie en Blender (z arriba) y atada a su esqueleto."""
    de_pie = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)
    me = bpy.data.meshes.new('lambda')
    me.from_pydata(de_pie.tolist(), [], c.tolist())
    for cara in me.polygons:
        cara.use_smooth = True
    material = bpy.data.materials.new('azul')
    material.use_nodes = True
    bsdf = material.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.022, 0.309, 1.0, 1)
    bsdf.inputs['Metallic'].default_value = 0.25
    bsdf.inputs['Roughness'].default_value = 0.28
    bsdf.inputs['Coat Weight'].default_value = 0.6
    me.materials.append(material)
    ob.data = me
    armadura = bpy.data.objects.new('esqueleto', bpy.data.armatures.new('esqueleto'))
    bpy.context.scene.collection.objects.link(armadura)
    bpy.context.view_layer.objects.active = armadura
    bpy.ops.object.mode_set(mode='EDIT')
    hijos = {}
    for n, padre, xy in HUESOS:
        hijos.setdefault(padre, []).append(xy)
    puntas = {'cabeza': LARGO[0], 'pie_A': LARGO[-1], 'pie_B': CORTO[-1] - (0, .03), 'raiz': np.array([0, .12]), 'cadera': CADERA + (0, .08)}
    for n, padre, xy in HUESOS:
        b = armadura.data.edit_bones.new(n)
        fin = puntas.get(n)
        if fin is None:
            fin = hijos[n][0]
        b.head, b.tail = (xy[0], 0, xy[1]), (fin[0], 0, fin[1])
        if padre:
            b.parent = armadura.data.edit_bones[padre]
    bpy.ops.object.mode_set(mode='OBJECT')
    grupos = [ob.vertex_groups.new(name=n) for n in NOMBRES]
    for i, (h, w) in enumerate(zip(huesos, pesos)):
        for hueso, valor in zip(h, w):
            if valor:
                grupos[hueso].add([i], valor / 255, 'REPLACE')
    ob.parent = armadura
    ob.modifiers.new('Esqueleto', 'ARMATURE').object = armadura
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=BLEND, compress=True)


def render(carpeta):
    esc = bpy.context.scene
    os.makedirs(carpeta, exist_ok=True)
    mundo = bpy.data.worlds.new('estudio')
    mundo.use_nodes = True
    mundo.node_tree.nodes['Background'].inputs[0].default_value = (0.012, 0.03, 0.085, 1)
    esc.world = mundo
    for sitio, fuerza, talla in (((-1.6, -2.2, 2.6), 90, 1.6), ((2.2, -1.2, 1.2), 40, 1.2), ((.6, 2.0, 1.8), 70, 1.0)):
        luz = bpy.data.objects.new('luz', bpy.data.lights.new('luz', 'AREA'))
        luz.data.energy, luz.data.size, luz.location = fuerza, talla, sitio
        esc.collection.objects.link(luz)
        meta = luz.constraints.new('TRACK_TO')
        meta.target = bpy.data.objects['lambda']
        meta.track_axis, meta.up_axis = 'TRACK_NEGATIVE_Z', 'UP_Y'
    camara = bpy.data.objects.new('camara', bpy.data.cameras.new('camara'))
    esc.collection.objects.link(camara)
    esc.camera = camara
    camara.data.lens = 70
    esc.render.engine = 'CYCLES'
    esc.cycles.samples = 48
    esc.render.resolution_x = esc.render.resolution_y = 720
    for nombre, giro in (('frente', 0), ('tres-cuartos', 32), ('perfil', 80)):
        a = math.radians(giro)
        camara.location = (3.0 * math.sin(a), -3.0 * math.cos(a), .75)
        d = np.array([0, 0, .5]) - np.array(camara.location)
        camara.rotation_euler = (math.atan2(math.hypot(d[0], d[1]), -d[2]), 0, math.atan2(-d[0], d[1]))
        esc.render.filepath = os.path.join(carpeta, nombre + '.png')
        bpy.ops.render.render(write_still=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
objeto, V, N, C = esculpir()
orden, C = en_orden(V, C)
V, N = V[orden], N[orden]
H, W = repartir(V)
exportar(V, N, C, H, W)
guardar_blend(objeto, V, C, H, W)
if argumento('--prueba'):
    render(argumento('--prueba'))
