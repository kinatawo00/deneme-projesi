"""Kuyunun dokuları: Cycles ile gerçek ışık hesabı, dik (ortografik) karelere pişirilir. Oyun bunları ışıksız gösterir, telefon yorulmaz.
kullanım: python kuyu.py <görünüm> <ölçek 0-1> <örnek>"""
import bpy, sys, math, random, os
from mathutils import Vector
VIEW, SC, SPP = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); H = 20.0; ZB = -5.6; R = random.Random(11)
OUT = os.environ.get('KUYU_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '../prototip/doku'); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
# oyun ekseni (x, y yukarı, z öne) -> Blender (x, -z, y)
P = lambda x, y, z: Vector((x, -z, y))
def lin(h): c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return [*(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c), 1]
def mat(name, cols, rough=.85, bump=.5, scale=3, metal=0, moss=0, emit=None, var=.25):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    if emit: b.inputs['Emission Color'].default_value = lin(emit[0]); b.inputs['Emission Strength'].default_value = emit[1]; b.inputs['Base Color'].default_value = (0, 0, 0, 1); return m
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    geo = N.new('ShaderNodeNewGeometry'); oi = N.new('ShaderNodeObjectInfo'); add = N.new('ShaderNodeVectorMath'); add.operation = 'ADD'; mul = N.new('ShaderNodeVectorMath'); mul.operation = 'SCALE'; mul.inputs[3].default_value = 37; comb = N.new('ShaderNodeCombineXYZ'); L.new(oi.outputs['Random'], comb.inputs[0]); L.new(oi.outputs['Random'], comb.inputs[2]); L.new(comb.outputs[0], mul.inputs[0]); L.new(geo.outputs['Position'], add.inputs[0]); L.new(mul.outputs[0], add.inputs[1])
    n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = scale; n1.inputs['Detail'].default_value = 9; n1.inputs['Roughness'].default_value = .62; L.new(add.outputs[0], n1.inputs['Vector'])
    v = N.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = scale * 2.6; v.feature = 'DISTANCE_TO_EDGE' if False else 'F1'; L.new(add.outputs[0], v.inputs['Vector'])
    rp = N.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].position, e[1].position = .32, .7; e[0].color, e[1].color = lin(cols[0]), lin(cols[-1])
    if len(cols) == 3: q = e.new(.5); q.color = lin(cols[1])
    L.new(n1.outputs[0], rp.inputs[0]); hs = N.new('ShaderNodeHueSaturation'); mr = N.new('ShaderNodeMapRange'); mr.inputs[3].default_value = 1 - var; mr.inputs[4].default_value = 1 + var; L.new(oi.outputs['Random'], mr.inputs[0]); L.new(mr.outputs[0], hs.inputs['Value']); L.new(rp.outputs[0], hs.inputs['Color']); col = hs.outputs[0]
    if moss:
        n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = .8; n2.inputs['Detail'].default_value = 6; L.new(add.outputs[0], n2.inputs['Vector']); sp = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], sp.inputs[0]); ma = N.new('ShaderNodeMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = .10; L.new(sp.outputs[2], ma.inputs[0]); L.new(n2.outputs[0], ma.inputs[2]); r2 = N.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position = .62 - moss * .2; r2.color_ramp.elements[1].position = .74 - moss * .2; L.new(ma.outputs[0], r2.inputs[0]); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(r2.outputs[0], mx.inputs[0]); L.new(col, mx.inputs[6]); mx.inputs[7].default_value = lin('#4a6a2c'); col = mx.outputs[2]
    L.new(col, b.inputs['Base Color']); bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .12; mh = N.new('ShaderNodeMath'); mh.operation = 'MULTIPLY_ADD'; mh.inputs[1].default_value = .35; L.new(v.outputs['Distance'], mh.inputs[0]); L.new(n1.outputs[0], mh.inputs[2]); L.new(mh.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); return m
M = dict(tas=mat('tas', ['#3f6268', '#5f858a', '#86a6a0'], bump=.8, moss=.12), tas2=mat('tas2', ['#8f7f62', '#c2ad86', '#dcc9a0'], bump=.6, moss=.15), tugla=mat('tugla', ['#8a5a3c', '#b07a54', '#cf9c70'], bump=.7, moss=.12), derz=mat('derz', ['#14272b', '#20393e'], bump=.4), ahsap=mat('ahsap', ['#5a3218', '#8a5228', '#a86c38'], rough=.7, bump=.5, scale=2), pirinc=mat('pirinc', ['#c07a26', '#f0b050'], rough=.32, bump=.12, metal=1, var=.05), demir=mat('demir', ['#2c383c', '#56666a'], rough=.5, bump=.25, metal=.8, var=.1), patina=mat('patina', ['#1f6a62', '#3f9a88', '#b0703a'], rough=.5, bump=.25, metal=.5, var=.08), yaprak=mat('yaprak', ['#3c7a1c', '#78b030'], rough=.6, bump=.1, var=.45), isik=mat('isik', [], emit=('#ff9a2a', 1.25)), lamba=mat('lamba', [], emit=('#ffcf80', 26)))
_c = {}
def obj(me, m, loc, rot=(0, 0, 0), scale=(1, 1, 1)):
    if not me.materials: me.materials.append(M[m])
    o = bpy.data.objects.new('o', me); S.collection.objects.link(o); o.location = loc; o.rotation_euler = rot; o.scale = scale; return o
def prim(key, fn): # bir kez üret, sonra paylaş
    if key not in _c: fn(); o = bpy.context.object; bpy.ops.object.shade_smooth(); _c[key] = o.data; bpy.data.objects.remove(o)
    return _c[key]
def box(x, y, z, sx, sy, sz, m, bev=.055, jit=.02, rz=0, seg=3):
    a, b, c = sx / 2, sz / 2, sy / 2; me = bpy.data.meshes.new('k'); me.from_pydata([(i * a, j * b, k * c) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); me.polygons.foreach_set('use_smooth', [True] * 6)
    o = obj(me, m, P(x, y, z), (R.uniform(-jit, jit), rz + R.uniform(-jit, jit), R.uniform(-jit, jit))); q = o.modifiers.new('b', 'BEVEL'); q.width = min(bev, .45 * min(sx, sy, sz)); q.segments = seg; return o
def cyl(x, y, z, r, h, m, ax='y', v=24): return obj(prim(('c', r, h, m), lambda: bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=v)), m, P(x, y, z), {'y': (0, 0, 0), 'x': (0, math.pi / 2, 0), 'z': (math.pi / 2, 0, 0)}[ax])
def torus(x, y, z, R0, r, m, rot=(0, 0, 0)): return obj(prim(('t', R0, r, m), lambda: bpy.ops.mesh.primitive_torus_add(major_radius=R0, minor_radius=r, major_segments=40, minor_segments=12)), m, P(x, y, z), rot)
def ball(x, y, z, r, m): return obj(prim(('s', r, m), lambda: bpy.ops.mesh.primitive_uv_sphere_add(radius=r)), m, P(x, y, z))
def plane(x, y, z, w, h, m): me = bpy.data.meshes.new('d'); me.from_pydata([(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)], [], [(0, 1, 2, 3)]); return obj(me, m, P(x, y, z))
_leaf = None
def leaf(x, y, z, s, rx, ry, rz):
    global _leaf
    if not _leaf:
        me = bpy.data.meshes.new('yaprak'); v = [(0, 0, .5), (.28, .06, .16), (.34, .05, -.1), (.14, .0, -.34), (0, -.02, -.5), (-.14, .0, -.34), (-.34, .05, -.1), (-.28, .06, .16), (0, -.05, .05), (0, -.05, -.2)]; me.from_pydata(v, [], [(0, 8, 1), (1, 8, 2), (2, 8, 9), (2, 9, 3), (3, 9, 4), (4, 9, 5), (5, 9, 6), (6, 9, 8), (6, 8, 7), (7, 8, 0)]); me.materials.append(M['yaprak']); _leaf = me
    o = bpy.data.objects.new('y', _leaf); S.collection.objects.link(o); o.location = P(x, y, z); o.scale = (s,) * 3; o.rotation_euler = (rx, ry, rz)
def vine(x, y, z, L, w, n, dens=1):
    for i in range(n):
        t = R.random() ** .8; a = R.choice([-1, -.3, .4, 1]) * w * (1 - t * .6) * .5; leaf(x + a + R.gauss(0, .07) + math.sin(t * 6 + a * 5) * .06, y - t * L * (.55 + .45 * abs(math.sin(a * 9 + 1))), z + R.uniform(0, .16), R.uniform(.13, .25), R.uniform(-.5, .5), R.uniform(-.9, .9), R.uniform(-.5, .5))
def light(kind, loc, e, col, size=1, rot=None):
    d = bpy.data.lights.new('l', kind); l = bpy.data.objects.new('l', d); S.collection.objects.link(l); l.location = loc; d.energy = e; d.color = lin(col)[:3]
    if kind == 'AREA': l.data.shape = 'DISK'; l.data.size = size
    else: l.data.shadow_soft_size = size
    if rot is not None: l.rotation_euler = (Vector(rot) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return l
AR = [(1.5, 2.6), (-1.5, 12.6)]; AH, AW = 2.1, 1.15
def cut(y):
    y %= H
    for ax, ay in AR:
        d = y - ay
        if -.3 < d < AH + AW: hw = AW if d < AH else math.sqrt(max(0, AW ** 2 - (d - AH) ** 2)); return (ax - hw - .12, ax + hw + .12) if hw > .1 else (9, 9)
    return 9, 9
def well(k0, k1, side_only=None):
    rows = int(H / .8); rnd = [R.random() for _ in range(4000)]
    for k in range(k0, k1):
        R.seed(5)
        for r in range(rows):
            y = r * .8 + .4; Y = y + k * H; c0, c1 = cut(y); x = -4.9 + (r % 2) * .55
            while x < 4.9:
                w = R.uniform(.95, 1.9); d = R.uniform(0, .26); a = R.random()
                for p, q in ((x, min(x + w, c0)), (max(x, c1), x + w)):
                    if q - p > .16: box((p + q) / 2, Y, ZB - .45 - d + .3, q - p - .05, .745, .9, 'tas')
                x += w
            for p, q in ((-4.6, min(c0, 4.6)), (max(c1, -4.6), 4.6)):
                if q - p > .1 and c1 < 9 or p < 0 and c1 == 9: box((p + min(q, 4.6)) / 2, Y, ZB - .55, min(q, 4.6) - p, .83, .9, 'derz', jit=0, bev=.001, seg=1)
            for s in (-1, 1): box(s * 4.5, Y, -2.4, .7, .83, 6.3, 'derz', jit=0, bev=.001, seg=1)
            for s in (-1, 1):
                z = ZB + (r % 2) * .6
                while z < .72:
                    w = min(R.uniform(1., 1.8), .74 - z); 
                    if w > .14: box(s * (4.36 + R.uniform(0, .09)), Y, z + w / 2, .7, .745, w - .05, 'tas')
                    z += w
        for ax, ay in AR:
            Y = ay + k * H; plane(ax, Y + 1.35, ZB - 1.1, 2.6, 3.9, 'isik')
            for i in range(11): t = i / 10 * math.pi; box(ax + math.cos(t) * (AW + .2), Y + AH + math.sin(t) * (AW + .2), ZB + .2, .52, .40, .95, 'tas2', rz=-t)
            for s in (-1, 1):
                for i in range(3): box(ax + s * (AW + .2), Y + .32 + i * .7, ZB + .2, .52, .66, .95, 'tas2')
            box(ax, Y - .2, ZB + .38, 3.3, .34, 1.35, 'tas2')
            for i in (-1, 0, 1): cyl(ax + i * .56, Y + 1.5, ZB - .15, .055, 3.6, 'demir')
            for q in (.6, 1.8): cyl(ax, Y + q, ZB - .15, .05, 2.4, 'demir', 'x')
            vine(ax + R.choice([-1, 1]) * .9, Y + AH + AW + .35, ZB + .75, 1.5, 1.3, 90); vine(ax - 1.1, Y - .1, ZB + 1.0, 1.0, .8, 45)
        for y, x in ((8.3, -2.8), (18.4, 2.6), (6.2, 3.6)): vine(x, y + k * H, ZB + .35, 2.6, 1.5, 150)
        for y, z, s in ((5, -3.2, -1), (15.5, -2, 1), (11, -4.4, -1), (1.2, -3.8, 1), (9, -1.2, 1), (18, -1.0, -1)): 
            for i in range(80): t = R.random(); leaf(s * 3.97, y + k * H - t * 2.0, z + R.gauss(0, .28) * (1 - t * .5), R.uniform(.14, .25), R.uniform(-.5, .5), R.uniform(-.4, .4), s * math.pi / 2 + R.uniform(-.5, .5))
        for y, s in ((8.6, 1), (18.6, -1), (3.6, -1), (13.6, 1)):
            Y = y + k * H; n0 = len(S.collection.objects); box(s * 3.86, Y + .5, -1.7, .3, .14, .34, 'pirinc'); box(s * 3.72, Y + .32, -1.7, .1, .3, .1, 'pirinc'); box(s * 3.72, Y - .22, -1.7, .3, .08, .3, 'pirinc'); ball(s * 3.72, Y, -1.7, .15, 'lamba'); [setattr(o, 'visible_camera', False) for o in S.collection.objects[n0:]]; light('POINT', P(s * 3.3, Y, -1.3), 75, '#ff9438', .15)
        for ax, ay in AR: light('AREA', P(ax, k * H + ay + 1.5, ZB + 2.4), 60, '#ffb060', 1.8, P(ax, k * H + ay + 1.2, ZB)); light('AREA', P(ax * .3, k * H + ay + 1.8, ZB + .4), 150, '#ffab58', 1.6, P(-ax * 2.6, k * H + ay - 3.4, -2.5))
        light('AREA', P(-3.5, k * H + 14, 9), 620, '#ffe2b4', 5, P(1, k * H + 8, -5)); light('AREA', P(3, k * H + 4, 10), 330, '#a8e0e8', 7, P(0, k * H + 6, -5))
def world(col, e): w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = lin(col); b.inputs[1].default_value = e
def camera(cx, cy, cz, look, w, h, ppu, name, alpha=False, clip=None, up=None):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); S.collection.objects.link(o); c.type = 'ORTHO'; c.ortho_scale = max(w, h); o.location = P(cx, cy, cz); c.clip_start, c.clip_end = clip or (.1, 60); d = {'front': (math.pi / 2, 0, 0), 'left': (math.pi / 2, 0, math.pi / 2), 'top': (0, 0, 0), 'bottom': (math.pi, 0, 0)}[look]; o.rotation_euler = d; S.camera = o
    r = S.render; r.resolution_x, r.resolution_y, r.resolution_percentage = round(w * ppu * SC), round(h * ppu * SC), 100; r.film_transparent = alpha; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA' if alpha else 'RGB'; r.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.max_bounces = 5; S.cycles.device = 'CPU'; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Punchy'; S.view_settings.exposure = .45; r.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True); print('ok', name, r.resolution_x, r.resolution_y)
def key(): world('#8fc0c8', .55); light('AREA', P(-3, 9, 9), 800, '#ffe6c0', 5, P(1, 0, 0)); light('AREA', P(8, 3, 8), 320, '#a8dcea', 6, P(3, 0, 0))
if VIEW in ('arka', 'yan'):
    world('#7fb8c4', .30); well(-1, 2)
    if VIEW == 'arka': camera(0, H / 2, 6, 'front', 9.4, H, 102.4, 'arka', clip=(10.3, 60))
    if VIEW == 'yan': camera(0, H / 2, -2.45, 'left', 6.6, H, 102.4, 'yan', clip=(.1, 9))
if VIEW == 'raf': # 8.4 birimlik raf: ön (saydam, çimen ve sarmaşıkla), üst, alt
    key(); x = 0
    while x < 8.5: w = R.uniform(.9, 1.5); box(x + w / 2, .30, -.85, w - .03, .29, 3.2, 'tas2', .05, .006); x += w
    for i in range(3): box(4.25, .075, .52 - i * 1.15, 8.6, .15, .5, 'ahsap', .03, .003)
    box(4.25, .1, -.9, 8.6, .1, 3, 'ahsap', .02, 0)
    for i in range(9): cyl(.5 + i * .98, .075, .78, .035, .03, 'pirinc', 'z')
    for i in range(330): leaf(R.uniform(0, 8.5), .5 + R.uniform(-.03, .1), R.uniform(.4, .78), R.uniform(.08, .2), R.uniform(-.6, .2), R.uniform(-.6, .6), R.uniform(-1, 1))
    for x, L, n in ((.9, 1.2, 60), (2.6, .7, 36), (3.7, 1.35, 70), (5.4, .8, 40), (6.6, 1.2, 60), (7.8, .7, 36)): vine(x, .2, .8, L, .7, n)
    camera(4.2, -.2, 8, 'front', 8.4, 2.2, 100, 'raf_on', True); [setattr(o, 'hide_render', True) for o in S.collection.objects if o.data is _leaf]
    camera(4.2, 8, -.85, 'top', 8.4, 3.2, 60, 'raf_ust'); light('AREA', P(4, -8, 4), 900, '#7fb6c4', 6, P(4, 0, 0)); camera(4.2, -8, -.85, 'bottom', 8.4, 3.2, 60, 'raf_alt')
if VIEW == 'blok': # dikey tekrar eden tuğla blok 4.4 x 8
    key(); S.world.node_tree.nodes
    for k in (-1, 0, 1):
        R.seed(3)
        for r in range(10):
            box(2.2, r * .8 + .4 + k * 8, -.5, 4.6, .83, .9, 'derz', .001, 0, seg=1); x = -.6 * (r % 2) - .1
            while x < 4.5: w = R.uniform(1., 1.45); box(x + w / 2, r * .8 + .4 + k * 8, -.4 - R.uniform(0, .05), w - .045, .75, .9, 'tugla'); x += w
        for x, y in ((.9, 6.5), (3.3, 2.6)): vine(x, y + k * 8, .1, 2, .9, 80)
        light('AREA', P(-2, k * 8 + 8, 7), 330, '#ffe6c0', 4, P(2, k * 8 + 3, 0))
    camera(2.2, 4, 8, 'front', 4.4, 8, 92, 'blok')
if VIEW == 'susler': # tek saydam sayfa 10.24 x 10.24: boru, iki sarmaşık, fener, zincir
    key(); h = 9.4
    cyl(.9, 5.1, 0, .19, h, 'patina'); [cyl(.9, y, 0, .28, .17, 'demir') for y in (.55, 3.4, 6.6, 9.6)]; [cyl(.9 + math.cos(a) * .235, y + .0, math.sin(a) * .235 + .0, .03, .22, 'pirinc') for y in (.55, 3.4, 6.6, 9.6) for a in (.5, 1.2, 1.9, 2.6)]
    torus(.9, 2.2, .42, .36, .055, 'pirinc', (math.pi / 2, 0, 0)); [cyl(.9, 2.2, .42, .03, .7, 'pirinc', a) for a in 'xy']; cyl(.9, 2.2, .25, .06, .4, 'demir', 'z'); ball(.9, 2.2, .46, .08, 'pirinc'); vine(.9, 8.9, .25, 2.2, .7, 70)
    vine(3.3, 10, 0, 5.2, 1.7, 300); vine(5.8, 10, 0, 3.6, 1.6, 230); vine(3.3, 4.2, 0, 3, 1.4, 170)
    X, Y = 8.6, 8.6; box(X, Y + .62, 0, .8, .14, .3, 'pirinc'); cyl(X, Y + .45, 0, .04, .3, 'pirinc'); cyl(X, Y + .3, 0, .2, .08, 'pirinc'); cyl(X, Y - .34, 0, .2, .08, 'pirinc'); [cyl(X + math.cos(a) * .17, Y, math.sin(a) * .17, .018, .6, 'pirinc') for a in (.4, 1.3, 2.2, 3.3, 4.5, 5.5)]; ball(X, Y, 0, .13, 'lamba')
    for i in range(18): torus(6.9, .5 + i * .3, 0, .13, .04, 'demir', (math.pi / 2, 0, 0) if i % 2 else (math.pi / 2, 0, math.pi / 2)).scale = (1, 1.35, 1) if i % 2 else (1, 1.35, 1)
    camera(5.12, 5.12, 8, 'front', 10.24, 10.24, 100, 'susler', True)
if VIEW == 'zemin': # başlangıç zemini: üst 9.2 x 6.8, ön 9.2 x 3
    world('#7fb8c4', .5); light('AREA', P(-2, 9, 5), 900, '#ffd9a0', 4, P(0, 0, -2)); z = -5.8
    while z < .9:
        x = -4.9 + R.uniform(-.5, 0)
        while x < 4.8: w = R.uniform(1.0, 1.9); box(x + w / 2, -.3 - R.uniform(0, .05), z + .5, w - .06, .6, .94, 'tas'); x += w
        z += 1.0
    box(0, -.5, -2.4, 10, .6, 7, 'derz')
    for r in range(3):
        x = -5 + (r % 2) * .6
        while x < 5: w = R.uniform(1., 1.9); box(x + w / 2, -.95 - r * .8, .4 - R.uniform(0, .08), w - .05, .75, .9, 'tas'); x += w
    box(0, -1.8, .2, 10, 2.8, .9, 'derz')
    for i in range(140): leaf(R.choice([-1, 1]) * R.uniform(2.4, 4.6), .02, R.uniform(-5.4, .7), R.uniform(.12, .24), R.uniform(-1.4, -.6), R.uniform(-.6, .6), R.uniform(-1, 1))
    camera(0, 9, -2.45, 'top', 9.2, 6.8, 80, 'zemin_ust'); camera(0, -1.45, 9, 'front', 9.2, 3, 80, 'zemin_on', True)
