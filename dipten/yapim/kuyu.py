"""Kuyunun dokuları. Biçim numpy'de yükseklik alanı olarak kurulur (tek tek taşlar, kırıklar, sır pullar), Blender Cycles ile ışıklandırılır,
sonra SANAT.md'deki renk basamaklarına oturtulur. Oyun bunları ışıksız gösterir; telefon yorulmaz.
kullanım: KUYU_OUT=<klasör> python kuyu.py <görünüm> <ölçek 0-1> <örnek>      görünümler: dosyanın sonundaki GORUNUM sözlüğü"""
import bpy, sys, math, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as blur, map_coordinates
VIEW, SC, SPP = sys.argv[1], float(sys.argv[2]), int(sys.argv[3])
OUT = os.environ.get('KUYU_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '../prototip/doku'); os.makedirs(OUT, exist_ok=True)
TMP = os.path.join(os.environ.get('TMPDIR', '/tmp'), f'kuyu_{os.getpid()}'); THREADS = int(os.environ.get('KUYU_CEKIRDEK', '2'))

# ---------- sayı araçları ----------
def lin(c): c = np.asarray(c, float); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
def hx(h): return lin([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def sst(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def gur(h, w, beta, seed, lo=1.5, ax=1, ay=1): # iki yönde dikişsiz gürültü, ~birim sapma; ax/ay: o yönde uzatma
    r = np.random.default_rng(seed); f = np.fft.rfft2(r.standard_normal((h, w))); ky = np.fft.fftfreq(h)[:, None] * h * ay; kx = np.fft.rfftfreq(w)[None] * w * ax * h / w; k = np.hypot(kx, ky)
    a = 1 / np.maximum(k, lo) ** beta; a[0, 0] = 0; n = np.fft.irfft2(f * a, (h, w)); return n / n.std()
class Alan: # sol alt köşe (0,0), birim başına p piksel, y yukarı; satır 0 en altta
    def __init__(s, w, h, ppu): s.p = ppu * SC; s.w, s.h = w, h; s.W, s.H = round(w * s.p), round(h * s.p); s.X, s.Y = np.meshgrid((np.arange(s.W) + .5) / s.p, (np.arange(s.H) + .5) / s.p); s.z = np.zeros((s.H, s.W)); s.a = np.ones((s.H, s.W, 3)) * .3; s.r = np.ones((s.H, s.W)) * .8; s.m = np.ones((s.H, s.W))
    def n(s, beta, seed, lo=1.5, ax=1, ay=1): return gur(s.H, s.W, beta, seed, lo, ax, ay)
def kutu(X, Y, cx, cy, w, h, r=.05): qx, qy = np.abs(X - cx) - w / 2 + r, np.abs(Y - cy) - h / 2 + r; return -(np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r) # kenara içeriden uzaklık

# ---------- Cycles: yükseklik alanını ışıkla ----------
def pisir(A, isim, gunes=(-.55, 1.0, .85), guc=3.2, gok=.55, yumusak=.35, sar=True, spec=.4):
    os.makedirs(TMP, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; st = 2 if A.p > 40 else 1
    pad = int(min(A.H * .12, 1.6 * A.p)) // st * st if sar else 0; f = lambda q: np.concatenate([q[-pad:], q, q[:pad]]) if pad else q; Z = f(A.z); z = blur(Z, st * .5)[::st, ::st]; h, w = z.shape
    xs = (np.arange(w) * st + .5) / A.p; ys = (np.arange(h) * st + .5 - pad) / A.p; gx, gy = np.meshgrid(xs, ys); v = np.stack([gx, -z, gy], -1).reshape(-1, 3).astype('f4'); i = np.arange(h * w).reshape(h, w); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new('a'); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel().astype('i4')); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype='i4')); me.polygons.foreach_set('loop_total', np.full(len(q), 4, 'i4')); me.polygons.foreach_set('use_smooth', np.ones(len(q), bool)); me.update(calc_edges=True)
    uv = me.uv_layers.new(name='uv'); U = np.stack([gx / A.w, (gy + pad / A.p) / (A.h + 2 * pad / A.p)], -1).reshape(-1, 2)[q.ravel()]; uv.data.foreach_set('uv', U.ravel().astype('f4'))
    def img(k, d, renk): p = f'{TMP}/{k}.png'; q = np.clip(srgb(d) if renk else d, 0, 1)[::-1]; Image.fromarray((q * 255 + .5).astype('u1') if renk or k == 'r' else (q * 65535).astype('u2')).save(p); I = bpy.data.images.load(p); I.colorspace_settings.name = 'sRGB' if renk else 'Non-Color'; return I
    m = bpy.data.materials.new('m'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); b.inputs['Specular IOR Level'].default_value = spec
    def tx(I): t = N.new('ShaderNodeTexImage'); t.image = I; t.interpolation = 'Cubic'; return t.outputs[0]
    L.new(tx(img('a', f(A.a), 1)), b.inputs['Base Color']); L.new(tx(img('r', f(A.r), 0)), b.inputs['Roughness']); ince = Z - blur(Z, 1.6 * st); L.new(tx(img('b', .5 + ince / (.0001 + 8 * ince.std()), 0)), (bp := N.new('ShaderNodeBump')).inputs['Height']); bp.inputs['Strength'].default_value = .55; bp.inputs['Distance'].default_value = float(8 * ince.std()); L.new(bp.outputs[0], b.inputs['Normal'])
    me.materials.append(m); o = bpy.data.objects.new('a', me); S.collection.objects.link(o)
    wd = bpy.data.worlds.new('w'); S.world = wd; wd.use_nodes = True; bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[1].default_value = gok; bg.inputs[0].default_value = (.82, .92, 1, 1)
    d = bpy.data.lights.new('g', 'SUN'); d.energy = guc; d.angle = yumusak; l = bpy.data.objects.new('g', d); S.collection.objects.link(l); from mathutils import Vector; l.rotation_euler = Vector((-gunes[0], gunes[2], -gunes[1])).to_track_quat('-Z', 'Y').to_euler()
    c = bpy.data.cameras.new('c'); C = bpy.data.objects.new('c', c); S.collection.objects.link(C); c.type = 'ORTHO'; c.ortho_scale = max(A.w, A.h); C.location = (A.w / 2, -30, A.h / 2); C.rotation_euler = (math.pi / 2, 0, 0); c.clip_end = 80; S.camera = C
    r = S.render; r.resolution_x, r.resolution_y, r.resolution_percentage = A.W, A.H, 100; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '16'; r.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.max_bounces = 4; S.cycles.device = 'CPU'; r.threads_mode = 'FIXED'; r.threads = THREADS; r.filepath = f'{TMP}/o.exr'; S.view_settings.view_transform = 'Raw'; bpy.ops.render.render(write_still=True)
    I = bpy.data.images.load(f'{TMP}/o.exr'); I.colorspace_settings.name = 'Non-Color'; p = np.empty(A.W * A.H * 4, 'f4'); I.pixels.foreach_get(p); print('ışık', isim, A.W, A.H); return p.reshape(A.H, A.W, 4)[..., :3].astype(float)
LUM = np.array([.2126, .7152, .0722])
def basamak(p, durak, yuz=(4, 50, 97), oz=.35, m=None): # parlaklığı üç durağa oturt, kendi renk sapmasının 'oz' kadarı kalır
    l = p @ LUM; g = np.log(l + 1e-4); a = np.percentile(g[m > .5] if m is not None else g, yuz); c = [np.log(hx(h) + 1e-4) for h in durak]; t = np.clip((g - a[0]) / (a[1] - a[0]), -.6, 1); u = np.clip((g - a[1]) / (a[2] - a[1]), 0, 1.35)
    k = np.exp(np.where((g < a[1])[..., None], c[0] + (c[1] - c[0]) * t[..., None], c[1] + (c[2] - c[1]) * u[..., None])); return k * (p / (l[..., None] + 1e-4)) ** oz
def yaz(p, isim, m=None, ust=.62, kal=84): # karanlık dokuyu parlatıp saklar; oyun köşe rengiyle geri kısar (8 bit bantlaşma olmasın)
    k = ust / np.percentile(p.max(-1)[m > .5] if m is not None else p.max(-1), 99); q = srgb(p * k); a = [q[::-1]]
    if m is not None: a.append(np.clip(m, 0, 1)[::-1, :, None])
    Image.fromarray((np.concatenate(a, -1) * 255 + .5).astype('u1')).save(f'{OUT}/{isim}.webp', quality=kal, method=6, alpha_quality=90); print(isim, 'kazanç', round(k, 3), os.path.getsize(f'{OUT}/{isim}.webp') // 1024, 'KB')

# ---------- taş örgü ----------
def orgu(A, sira, tohum, wmin=.9, wmax=2.1, derz=.05, bas=.085, kir=.25, egim=.035, cik=.05, eksik=0, warp=.012, catlak=.10, puruz=1.):
    """sira: alttan üste sıra yükseklikleri (toplamı A.h'ye ölçeklenir; negatif = ince açık bant). A.z, A.a doldurur. Az pürüz, çok taş: her taş kendi değerinde düz bir yüz."""
    R = np.random.default_rng(tohum); X = A.X + A.n(1.9, tohum + 1, 5) * warp; Y = (A.Y + A.n(1.9, tohum + 2, 5) * warp * .8); k = A.h / sum(abs(q) for q in sira); n1, n2, n3 = A.n(2.1, tohum + 3, 6), A.n(1.25, tohum + 4, 20), A.n(2.6, tohum + 5, 5)
    A.z = -.13 + .01 * n1; ton = np.full(A.z.shape, .38) + .02 * n1; A.ic = np.zeros_like(A.z); y = 0
    for si, q in enumerate(sira):
        h = abs(q) * k; x = -R.uniform(0, 1.2)
        while x < A.w:
            w = R.uniform(1.6, 2.6) if q < 0 else R.uniform(wmin, wmax) * (.75 + .35 * h); cx, cy = x + w / 2, y + h / 2; x += w; of, tl, tx, ty, yok, cat, ks = R.uniform(-1, 1) * cik, R.uniform(.68, 1.32), *(R.uniform(-1, 1, 2) * egim), R.random() < eksik and q > 0, R.random(), R.uniform(0, 1, 4)
            for dy in (0, A.h, -A.h):
                c = cy + dy
                if c + h < -.3 or c - h > A.h + .3: continue
                j0, j1 = np.clip([(cx - w / 2 - .25) * A.p, (cx + w / 2 + .25) * A.p], 0, A.W).astype(int); i0, i1 = np.clip([(c - h / 2 - .25) * A.p, (c + h / 2 + .25) * A.p], 0, A.H).astype(int)
                if j1 <= j0 or i1 <= i0: continue
                s = np.s_[i0:i1, j0:j1]; dx, dc = X[s] - cx, Y[s] - c; e = kutu(X[s], Y[s], cx, c, w - derz, h - derz, .06) - kir * .06 * np.maximum(0, n1[s] - 1.1)
                for q4, (sx, sy) in zip(ks, ((-1, -1), (1, -1), (1, 1), (-1, 1))): # kopmuş köşe
                    if q4 < kir * .35: e = np.minimum(e, (w / 2 - dx * sx) * .7 + (h / 2 - dc * sy) * .7 - .16 - .3 * q4 + .02 * n1[s])
                ic = e > 0
                if yok: A.z[s] = np.where(ic, -.13 - .34 * sst(0, .2, e) + .05 * n1[s], A.z[s]); ton[s] = np.where(ic, .30, ton[s]); continue
                z = of + (.07 if q < 0 else 0) + bas * sst(0, .085, e) ** .7 - .085 + tx * dx + ty * dc + puruz * (.004 * n1[s] + .0007 * n2[s] + .016 * n3[s]); L = 0
                if cat < catlak: L = np.exp(-((dx * math.cos(cat * 90) + dc * math.sin(cat * 90) + .10 * n1[s]) / .016) ** 2); z = z - .05 * L
                pah = sst(.14, .04, h / 2 - dc) * .30 - sst(.12, .02, h / 2 + dc) * .18 # üst kenar ince açık, alt kenar koyu
                A.z[s] = np.where(ic, z, A.z[s]); ton[s] = np.where(ic, tl * (1 + .05 * n3[s] + .02 * n1[s] + pah - .3 * L) * (1.35 if q < 0 else 1), ton[s]); A.ic[s] = np.where(ic, 1, A.ic[s])
        y += h
    A.ton = ton; A.n1, A.n2, A.n3 = n1, n2, n3; A.a = np.clip(.26 * ton, .02, .8)[..., None] * np.array([.97, 1, 1.03])
def iz(A, n, tohum): # n tane dikey su izi: ilki uzun ve belirgin, gerisi silik; aşağı doğru dağılır
    R = np.random.default_rng(tohum); o = np.zeros_like(A.z); g = A.n(1.8, tohum, 5)
    for i in range(n): x, y, L, w, k = R.uniform(1.5, A.w - 1.5), R.uniform(0, A.h), (9 if i == 0 else R.uniform(2, 5)), (.42 if i == 0 else R.uniform(.12, .3)), (1 if i == 0 else R.uniform(.25, .5)); d = np.mod(y - A.Y, A.h); t = np.clip(d / L, 0, 1); o = np.maximum(o, k * sst(1, .3, np.abs(A.X - x + .07 * g + .1 * np.sin(A.Y * .8 + i)) / (w * (.7 + .6 * t))) * (d < L) * sst(0, .06, t) * sst(1, .35, t))
    return o
def notr(p, isim, ust=.72, oz=.35): # duvar dokusu renksiz saklanır; bölüm rengi köşeden gelir. ORT: oyundaki çarpan için doğrusal ortalama
    l = (p @ LUM)[..., None]; q = l * (1 - oz) + p * oz; q = q / q.mean((0, 1)) * q.mean(); a, b = np.percentile(l, (1, 99.3)); q = np.clip(q - a * .6, 0, None); yaz(q, isim, ust=ust, kal=82); k = ust / np.percentile(q.max(-1), 99); print('ORT', isim, round(float((np.clip(q * k, 0, 1) @ LUM).mean()), 4))

def duvar_a(): # Sarnıç: iri, yenmiş taş; eski suyun ıslaklığı ve kireci
    A = Alan(16, 16, 94); orgu(A, [.6, 1.15, .9, 1.35, -.25, 1.1, .7, 1.5, -.25, 1.15, .85, 1.25, .6, -.25, 1.3, 1.0, 1.15], 11, 1.5, 3.1); w = iz(A, 8, 40); A.r = np.clip(.6 - .3 * w, .2, .95); A.a *= (1 - .35 * w)[..., None]
    notr(pisir(A, 'duvar_a', spec=.45), 'duvar_a')
def duvar_b(): # Küplük: düzgün yontulmuş, sıkı örülmüş küçük taş
    A = Alan(16, 16, 94); orgu(A, [.7, 1.05, .8, 1.0, -.25, 1.1, .75, 1.0, .8, -.25, 1.15, .7, 1.05, -.25, .9, 1.1, .75, 1.0], 23, 1.2, 2.5, kir=.15, cik=.035, egim=.025, derz=.04, catlak=.05); k = iz(A, 6, 70); A.r[:] = .65; A.a *= (1 - .3 * k)[..., None]
    notr(pisir(A, 'duvar_b', spec=.4), 'duvar_b')
def duvar_c(): # Yarık: yerinden oynamış, köşesi kopmuş, yer yer düşmüş taşlar
    A = Alan(16, 16, 94); orgu(A, [1.1, .7, 1.4, .8, 1.15, -.25, 1.3, .65, 1.2, .9, -.25, 1.45, .7, 1.1, 1.2], 37, 1.3, 2.9, kir=.9, cik=.11, egim=.09, bas=.10, eksik=.06, catlak=.3, warp=.02); A.r[:] = .85
    notr(pisir(A, 'duvar_c', spec=.25), 'duvar_c')
def duvar_d(): # Kuyu ağzı: güneş yemiş kireçtaşı, oyuk oyuk; sıralar düzenli, bantlar geniş
    A = Alan(16, 16, 94); orgu(A, [.8, 1.0, .8, -.3, 1.1, .85, 1.0, .8, -.3, 1.0, 1.15, .8, -.3, .9, 1.05, .85, 1.0], 43, 1.4, 2.7, kir=.35, cik=.035, egim=.025, bas=.09); o = np.clip(A.n(1.1, 90, 40) - 1.7, 0, 1.2) * A.ic; A.z -= .035 * o; A.r[:] = .9; k = iz(A, 5, 95); A.a *= (1 - .25 * k)[..., None]
    notr(pisir(A, 'duvar_d', gok=.8, spec=.2), 'duvar_d')
def pul(A, u0, w, aralik, adim, renk, dokuk=.12, tohum=5): # balık sırtı sırlı pullar; renk(sutun, sira) -> doğrusal rgb
    R = np.random.default_rng(tohum); n = round(w / aralik); ns = round(A.h / adim); r = aralik * .66; n1, n2 = A.n(1.6, tohum + 1, 6), A.n(1.2, tohum + 2, 30); en = np.full(A.z.shape, 99); A.z = np.full(A.z.shape, -.055) + .012 * n2 + .02 * n1; A.a = np.ones(A.a.shape) * (.13 + .02 * n1)[..., None] * [.95, 1, 1.02]; A.r = np.full(A.z.shape, .9); A.p2 = np.zeros(A.z.shape)
    yok = R.random((ns, n + 1)) < dokuk * .55; yok |= blur(R.standard_normal((ns, n + 1)), 1.3, mode='wrap') > .42; ton = R.uniform(.72, 1.22, (ns, n + 1)); eg = R.uniform(-1, 1, (ns, n + 1, 2)) * .035
    for si in range(-3, ns + 3): # alttaki sıra üsttekinin üstüne biner
        s = si % ns; t = si % 2 * .5
        for k in range(n + 1 if t else n):
            cx, cy = u0 + (k + (0 if t else .5)) * aralik, (si + .8) * adim; j0, j1 = np.clip([(cx - r) * A.p - 1, (cx + r) * A.p + 2], 0, A.W).astype(int); i0, i1 = np.clip([(cy - r) * A.p - 1, (cy + r) * A.p + 2], 0, A.H).astype(int)
            if j1 <= j0 or i1 <= i0: continue
            q = np.s_[i0:i1, j0:j1]; dx, dy = A.X[q] - cx, A.Y[q] - cy; d = np.hypot(dx, dy * .92); ic = (d < r) & (si < en[q]) & (A.X[q] > u0) & (A.X[q] < u0 + w); en[q] = np.where(ic, si, en[q]); e = r - d - .012 * np.maximum(0, n2[q] - 1.2)
            if yok[s, k]: A.z[q] = np.where(ic, -.06 + .012 * n2[q] + .02 * n1[q], A.z[q]); A.a[q] = np.where(ic[..., None], (.13 + .02 * n1[q])[..., None] * [.95, 1, 1.02], A.a[q]); A.r[q] = np.where(ic, .9, A.r[q]); A.p2[q] = np.where(ic, 0, A.p2[q]); continue
            c = np.array(renk(k + (0 if t else .5) - n / 2, s)) * ton[s, k]; sir = sst(.022, .05, e); z = .035 * sst(.0, .07, e) + .03 - .10 * (dy / r + .3) * .35 + eg[s, k, 0] * dx + eg[s, k, 1] * dy + .015 * (1 - (d / r) ** 2)
            A.z[q] = np.where(ic, z, A.z[q]); A.a[q] = np.where(ic[..., None], hx('#8a6a2c') * .8 * (1 - sir[..., None]) + c * (1 + .10 * n1[q] + .35 * dy / r)[..., None] * sir[..., None], A.a[q]); A.r[q] = np.where(ic, .6 - .44 * sir, A.r[q]); A.p2[q] = np.where(ic, 1, A.p2[q])
def yilan(): # Şahmaran'ın gövdesi: 4.2 x 6; ortada 2.7 gövde (omurgada fildişi baklavalar, kenarda lacivert + altın), iki yanda duvara düşen yumuşak karanlık
    A = Alan(4.2, 6, 140); koyu, sir, fil = hx('#164a5a'), hx('#1f6f80'), hx('#cfc6a4'); R = np.random.default_rng(3); o = A.X - 2.1; u = 1.35 - np.abs(o); n = A.n(1.4, 9, 10)
    pul(A, .7, 2.8, .4, .2, lambda k, s: fil if R.random() < .13 and abs(k) > 1 else koyu if R.random() < .4 else sir, .15)
    y = np.mod(A.Y, 1.5) - .75; bd = np.abs(o) / .27 + np.abs(y) / .44; e = (1 - np.abs(bd - .78) / .22) * .1 # omurga baklavası
    B = bd < 1.34; A.z = np.where(B, np.where(e > 0, .05 + .035 * sst(0, .05, e), .02), A.z); A.a = np.where(B[..., None], np.where((e > 0)[..., None], fil * (1 + .08 * n)[..., None], np.where((bd < .56)[..., None], hx('#2a8a98'), hx('#0b1b2c'))), A.a); A.r = np.where(B, .25, A.r)
    i = (A.Y / .15).astype(int); f = (A.Y / .15) % 1; e = np.minimum(np.minimum(f, 1 - f) * .15, np.minimum(u, .14 - u)); tk = R.uniform(.7, 1.5, 40)[i % 40]; yk = R.random(80)[i % 40 + 40 * (o > 0)] < .08; lac = (u > 0) & (u < .14); alt = (u >= .14) & (u < .24)
    A.z = np.where(lac, np.where(yk, -.05, .03 * sst(0, .02, e) + .03), np.where(alt, .09 - 14 * (u - .19) ** 2, A.z)) + .003 * n; A.a = np.where(lac[..., None], np.where((yk | (e < .008))[..., None], [.05, .055, .06], hx('#0b1c30') * tk[..., None]), np.where(alt[..., None], hx('#b98a35') * (1 + .12 * n)[..., None], A.a)); A.r = np.where(lac | alt, np.where(yk & lac, .9, .3), A.r)
    A.z = np.where(u < 0, -.06, A.z); p = pisir(A, 'yilan', gunes=(-.25, .8, 1.1), guc=2.4, gok=.9, spec=.7); q = np.clip(np.abs(o) / 1.35, 0, 1); p = np.minimum(p, .22 + .25 * (p - .22)); p = p * (1 - .60 * q ** 2.2)[..., None] + (np.exp(-((o / 1.35 + .38) / .15) ** 2) * .035 * (.5 + A.p2))[..., None] * hx('#9cc0e0')
    A.m = np.where(u > 0, 1, .62 * sst(-.75, 0, u) ** 1.6); yaz(np.where((u < 0)[..., None], .002, p), 'yilan', A.m, .7, 86)
def taslar(A, tohum, sira, wmin, wmax, **k): orgu(A, sira, tohum, wmin, wmax, **k); A.a = np.clip(.30 * A.ton, .02, .8)[..., None] * np.array([.97, 1, 1.03]); return A
def raf_1(): # 1. dünyanın basacak yerleri, renksiz (bölge rengini oyun verir). 1024 sayfa: üstte ön bordür 8.4x.45, altında üst yüz 8.4x3, altta iki blok yüzü 5x6.6
    Sy = np.zeros((round(1304 * SC), round(1024 * SC), 3))
    def koy(p, x, y, m): h, w = p.shape[:2]; k = m / np.percentile(p.max(-1), 98); Sy[y:y + h, x:x + w] = np.clip(p * k, 0, 1)[::-1]
    c = lambda q: round(q * SC)
    A = Alan(8.4, .30, 120); n = A.n(1.5, 4, 8); t = .30; f = np.mod(A.X, t); k = np.floor(A.X / t).astype(int) % 40; e = np.minimum(np.minimum(f, t - f), np.minimum(A.Y, .30 - A.Y)) - .015; R = np.random.default_rng(6); yk = R.random(40)[k] < .15; ton = R.uniform(.8, 1.2, 40)[k]; ic = (e > 0) & ~yk # kare çini bordür. Üçgen dizisi yalnız dikenindir: üçgen = ölüm
    A.z = np.where(ic, .03 * sst(0, .04, e), np.where(e > 0, -.04, .012) + .005 * n); A.a = np.where(ic, .42 * ton, np.where(e > 0, .09, .60))[..., None] * np.ones(3); A.r = np.where(ic, .3, .8); koy(pisir(A, 'bordur', gunes=(-.3, .8, 1.1), sar=False), 0, 0, .8)
    A = Alan(8.4, .15, 120); n1, n2 = A.n(1.6, 8, 6), A.n(1.2, 9, 20); xs = np.cumsum(np.r_[0, R.uniform(.9, 1.6, 9)]); d = np.min([np.abs(A.X - q) for q in xs[1:]], 0); e = np.minimum(np.minimum(A.Y, .15 - A.Y) + .008 * n1, d - .012); A.z = .05 * sst(0, .035, e) + .004 * n2; A.a = np.clip(.62 + .05 * n1 - .3 * (e < .004), .1, .9)[..., None] * np.ones(3); koy(pisir(A, 'dudak', gunes=(-.3, 1, .8), sar=False), 0, c(40), .9)
    A = taslar(Alan(8.4, 3, 100), 21, [1.0, .9, 1.1], 1.3, 2.4, kir=.2, bas=.03, cik=.01, egim=.012, catlak=.05); q = pisir(A, 'ust', gunes=(-.6, .5, 1.2), sar=False); koy(q.mean() + (q - q.mean()) * .55, 0, c(64), .7)
    for i, (sd, sr) in enumerate(((31, [.8, 1.1, .9, 1.2, .75, 1.0, .85]), (37, [1.2, .7, .3, 1.1, .9, .3, 1.2, .9]))):
        A = taslar(Alan(5, 6.6, 98), sd, sr, 1.4, 2.6, kir=.3, bas=.08, cik=.04, egim=.03); e = 5 - A.X; A.z -= .4 * sst(.07, 0, e) ** 2; koy(pisir(A, 'blok', gunes=(-.5, 1, .9)), i * c(500), c(374), .7)
    A = Alan(9.18, 1.02, 108); p = 1.02; s = .354 * p; x, y = np.mod(A.X, p) - p / 2, A.Y - p / 2; n = A.n(1.6, 61, 8); R = np.random.default_rng(62) # kırık yıldız-haç çini kuşağı
    def yld(x, y, s): return np.minimum(np.maximum(np.abs(x), np.abs(y)) - s, (np.abs(x) + np.abs(y)) / 2 ** .5 - s)
    d = yld(x, y, s); hc = np.where(d < 0, (A.X // p) * 2, ((A.X + p / 2) // p) * 2 + 1 + 40 * (y > 0)).astype(int) % 97; yk = R.random(97)[hc] < .25; yk |= n + 1.4 * R.uniform(-1, 1, 97)[hc] > 1.9; ton = R.uniform(.8, 1.2, 97)[hc]; e = np.minimum(np.abs(d), np.minimum(A.Y, p - A.Y)) - .014; ic = (e > 0) & ~yk; m = np.where(d < 0, np.where(np.abs(d + .16) < .035, .10, np.where(d < -.27, .62, .42)), np.where(np.abs(d - .07) < .012, .5, .16))
    A.z = np.where(ic, .03 * sst(0, .03, e), -.03 + .008 * n); A.a = np.where(ic[..., None], (m * ton)[..., None], (.10 + .02 * n)[..., None]) * np.ones(3); A.r = np.where(ic, .3, .9); koy(pisir(A, 'kusak', gunes=(-.3, .9, 1), sar=False), 0, c(1028), .85)
    for (h, y0, sat, sd) in ((.44, 1144, 2, 71), (.88, 1194, 3, 75)): # kırılan kapağın tahtası: ön yüz ve üst yüz, lifli, uçları kıymıklı
        A = Alan(8.4, h, 120); R = np.random.default_rng(sd); lif, n1 = A.n(1.3, sd + 1, 3, ax=.05), A.n(1.7, sd + 2, 5); bh = h / sat; bi = np.clip((A.Y / bh).astype(int), 0, sat - 1); fy = A.Y - bi * bh; of = R.uniform(0, 2, sat)[bi]; bo = 2.1; ki = np.floor((A.X + of) / bo).astype(int); fx = np.mod(A.X + of, bo); e = np.minimum(np.minimum(fy, bh - fy), np.minimum(fx, bo - fx) + .025 * lif) - .012; ton = R.uniform(.75, 1.2, 60)[(ki + bi * 11) % 60]
        A.z = np.where(e > 0, .03 * sst(0, .03, e) + .006 * lif, -.06); civ = np.minimum(np.hypot(fx - .12, fy - bh / 2), np.hypot(bo - fx - .12, fy - bh / 2)); A.a = np.where(e > 0, .42 * ton * (1 + .10 * lif + .06 * n1), .03)[..., None] * np.ones(3); A.a = np.where((civ < .028)[..., None], .05, A.a); koy(pisir(A, 'tahta', gunes=(-.3, 1, .9), sar=False), 0, c(y0), .85)
    Image.fromarray((srgb(Sy) * 255 + .5).astype('u1')).save(f'{OUT}/raf_1.webp', quality=86, method=6); print('raf_1', os.path.getsize(f'{OUT}/raf_1.webp') // 1024, 'KB')
def sus(): # 1. dünyanın iri nesneleri, saydam 1024 sayfa. Yerler (px, üstten): çatlak 0,0 1020x144 · künk 0,150 340x340 · küp 344,150 360x440 · kırık küp 708,150 316x316 · kireç 0,980 1020x40 · incir 0,596 500x380 · kök 510,596 300x380
    from PIL import ImageDraw
    Sy = np.zeros((round(1024 * SC), round(1024 * SC), 4)); c = lambda q: round(q * SC)
    def koy(p, a, x, y): h, w = a.shape; Sy[y:y + h, x:x + w, :3] = np.clip(p, 0, 1)[::-1]; Sy[y:y + h, x:x + w, 3] = np.clip(a, 0, 1)[::-1]
    # çatlak: kopmuş iki kenar, içeriden soluk ışık
    A = Alan(17, 2.4, 60); R = np.random.default_rng(12); xs = np.r_[0, np.cumsum(R.uniform(.35, 1.1, 40))]; ys = R.uniform(-.34, .34, 41); n1, n2 = A.n(1.5, 5, 12), A.n(1.1, 6, 40); d = A.Y - 1.2 - np.interp(A.X, xs, ys); w1 = np.interp(A.X, xs + .3, R.uniform(.10, .34, 41)); w2 = np.interp(A.X, xs - .2, R.uniform(.10, .34, 41)); kal = sst(0, 2.2, A.X) * sst(17, 14.8, A.X); e = np.maximum(d - w1 * kal, -d - w2 * kal) + .012 * n1 # >0 taş
    dis = e - np.interp(A.X, xs + .5, R.uniform(.12, .42, 41)) * kal - .03 * n1; A.z = np.where(e > 0, np.where(dis > 0, 0, -.16 + .10 * e + .006 * n2), -.9); A.a = np.where(e > 0, np.where(dis > 0, .30, .17 + .01 * n1), .02)[..., None] * np.ones(3); p = pisir(A, 'catlak', sar=False, spec=.2); p = p / np.percentile(p.max(-1), 90) * .42
    ic = sst(0, .05, blur(-e, 1.2)); p = p * (1 - ic[..., None]) + hx('#b6b4cc')[None, None] * (ic * (.03 + .97 * sst(.03, .26, blur(-e, 2)) ** 1.3))[..., None]; koy(p, np.maximum(sst(.02, -.02, dis), .55 * sst(.3, 0, dis)) * sst(0, .5, A.X) * sst(17, 16.5, A.X), 0, 0)
    # künk: kama taşlardan yuvarlak ağız, dibi karanlık
    A = Alan(3.4, 3.4, 100); x, y = A.X - 1.7, A.Y - 1.7; rr = np.hypot(x, y); n1, n2, n3 = A.n(1.8, 15, 5), A.n(1.2, 16, 24), A.n(2.4, 17, 4); N = 13; t = (np.arctan2(x, y) / (2 * np.pi) + 1.04) * N; k = np.floor(t).astype(int) % N; f = t % 1; R = np.random.default_rng(18); dy = np.minimum(f, 1 - f) * 2 * np.pi * rr / N; ri, ro = 1.12, 1.52 + R.uniform(-.05, .08, N)[k]; e = np.minimum(np.minimum(dy - .03, rr - ri), ro - rr) + .012 * n1
    A.z = np.where(rr < ri, -.25 - 1.8 * sst(ri, ri - .5, rr), np.where(e > 0, .16 + R.uniform(-.03, .03, N)[k] + .07 * sst(0, .09, e) + .01 * n1 + .012 * n3, -.05)); ton = R.uniform(.78, 1.2, N)[k]; isl = sst(.28, 0, np.abs(x + .1 * n3 * .3)) * (y < -1.0); A.a = np.where(rr < ri, .05, np.where(e > 0, .30 * ton * (1 + .05 * n1), .12))[..., None] * np.array([.97, 1, 1.03]) * (1 - .55 * isl)[..., None]; A.r = .8 - .5 * isl
    p = pisir(A, 'kunk', sar=False, spec=.4); p = p / np.percentile(p.max(-1), 98) * .62; p = np.where((rr < ri)[..., None], p * sst(ri - .55, ri, rr)[..., None] ** 1.5 + .004, p); koy(p, np.maximum(rr < ro, .6 * sst(1.7, 1.5, rr)) * sst(1.70, 1.66, rr), 0, c(150))
    # küp: duvara gömülü, ağzı bize dönük; dudağından bal sızmış
    def kup(w, h, cx, cy, R0, sd, bal):
        A = Alan(w, h, 100); x, y = A.X - cx, A.Y - cy; rr = np.hypot(x, y); n1, n2, n3 = A.n(1.8, sd, 5), A.n(1.2, sd + 1, 24), A.n(2.4, sd + 2, 4); ag = R0 * .52; q = np.clip(rr / R0, 0, 1)
        A.z = np.where(rr < R0, .42 * np.sqrt(1 - q ** 2) + .012 * np.sin(rr * 34) * sst(.7, 1, q * 1.05) + .008 * n1, -.06); L = rr - ag * 1.16; A.z += .15 * np.sqrt(np.clip(1 - (L / (.17 * R0)) ** 2, 0, 1)); A.z = np.where(rr < ag, -.2 - 1.6 * sst(ag, ag * .55, rr), A.z); A.a = np.where(rr < ag, .04, .27 * (1 + .10 * n3 + .04 * n1))[..., None] * np.array([1.0, .96, .86]); A.r[:] = .55; b = np.zeros_like(rr)
        if bal: g = .06 * n3; yb = -y - ag; b = np.maximum.reduce([sst(.02, -.02, np.abs(x - o + g) - a * np.where(yb < l - 1.25 * a, .72 + .5 * sst(l - 3.4 * a, l - 1.3 * a, yb) + .5 * sst(.3, 0, yb), 1.22 * np.sqrt(np.clip(1 - ((yb - l + 1.25 * a) / (1.25 * a)) ** 2, 0, 1)))) * (yb < l) * (y < -ag * .72) for o, a, l in ((-.10, .17, 1.72), (.33, .09, 1.0), (-.50, .07, .62))]); A.z += .07 * blur(b, 3 * SC); A.a = A.a * (1 - b[..., None]) + hx('#7a5216') * .34 * b[..., None]; A.r = np.where(b > .5, .12, A.r)
        return A, x, y, rr, ag, n1, n3, b
    A, x, y, rr, ag, n1, n3, b = kup(3.6, 4.4, 1.8, 2.6, 1.55, 30, True); p = pisir(A, 'kup', sar=False, spec=.6); p = p / np.percentile(p[b < .5].max(-1), 98) * .60; p = np.where((rr < ag)[..., None], p * sst(ag * .5, ag, rr)[..., None] ** 1.4 + .004, p); koy(p, np.maximum(np.maximum(sst(1.56, 1.53, rr), b), .6 * sst(1.8, 1.5, rr)), c(344), c(150))
    # kırık küp: yarısı yok, içi görünür
    A, x, y, rr, ag, n1, n3, b = kup(3.16, 3.16, 1.58, 1.58, 1.42, 50, False); R = np.random.default_rng(52); kk = x * .8 + y * .6 - .05 - np.interp(-x * .6 + y * .8, np.linspace(-1.6, 1.6, 12), R.uniform(-.24, .24, 12)); ic = (kk > 0) & (rr < 1.42); et = (kk > 0) & (kk < .09) & (rr < 1.42)
    A.z = np.where(ic, -.9 * np.sqrt(np.clip(1 - (rr / 1.42) ** 2, 0, 1)) - .02, A.z); A.a = np.where(ic[..., None], .11 * np.array([1, .95, .85]) * (1 + .12 * n3)[..., None], A.a); A.z = np.where(et, .16 + .02 * n1, A.z); A.a = np.where(et[..., None], .40 * np.array([1, .95, .85]), A.a); p = pisir(A, 'kirik', sar=False, spec=.4); p = p / np.percentile(p.max(-1), 98) * .60; p = np.where(((rr < ag) & (kk < 0))[..., None], p * .3, p); koy(p, np.maximum(sst(1.43, 1.40, rr), .6 * sst(1.58, 1.4, rr)), c(708), c(150))
    # eski su çizgisi: soluk kireç
    A = Alan(17, .66, 60); n1, n2 = A.n(1.5, 70, 14, ay=.3), A.n(1.0, 71, 50); a = sst(.02, .16, A.Y + .05 * n1) * sst(.64, .40, A.Y + .07 * n1) * np.clip(.62 + .06 * n2 + .12 * n1, .1, 1); koy(np.ones(A.a.shape) * np.array([.50, .54, .55]) * (1 + .03 * n2)[..., None], a * .8, 0, c(980))
    # incir dalı ve kökler: yalnız koyu siluet
    def siluet(w, h, ciz): k = 4; I = Image.new('L', (round(w * SC) * k, round(h * SC) * k)); ciz(ImageDraw.Draw(I), SC * k); a = np.asarray(I.resize((round(w * SC), round(h * SC)), Image.LANCZOS)) / 255; return a[::-1]
    def dal(D, k, x, y, a, l, w, R, uc, kiv, cek=0): # kıvrılan, incelen dal; uçta uc(x, y, a)
        n = max(3, int(l / 6))
        for i in range(n): a += R.normal(0, kiv) + cek * (math.pi / 2 - a); r = w * (1 - .75 * i / n) / 2; x2, y2 = x + math.cos(a) * 6, y + math.sin(a) * 6; D.line([x * k, y * k, x2 * k, y2 * k], fill=255, width=max(1, round(2 * r * k))); D.ellipse([(x2 - r) * k, (y2 - r) * k, (x2 + r) * k, (y2 + r) * k], fill=255); x, y = x2, y2; uc(x, y, a, i / n, r * 2)
    def incir(D, k):
        R = np.random.default_rng(9); var = []
        def yap(x, y, a, s): # beş parmaklı incir yaprağı
            if not (s < x < 500 and s + 6 < y < 374 - s) or any(math.hypot(x - a1, y - b1) < 40 for a1, b1 in var): return
            var.append((x, y)); P = []
            for j in range(61): t = -2.5 + 5 * j / 60; r = s * (.52 + .48 * max(math.exp(-((t - q) / .36) ** 2) * (1 - .16 * abs(q)) for q in (-2.0, -1.0, 0, 1.0, 2.0))); P.append(((x + s * .25 * math.cos(a) + r * math.cos(a + t)) * k, (y + s * .25 * math.sin(a) + r * math.sin(a + t)) * k))
            D.polygon(P, fill=255)
        def ince(x, y, a, t, w):
            if t > .2 and R.random() < .5: b = a + R.choice([-1, 1]) * R.uniform(.5, 1.3); D.line([x * k, y * k, (x + 14 * math.cos(b)) * k, (y + 14 * math.sin(b)) * k], fill=255, width=round(1.6 * k)); yap(x + 14 * math.cos(b), y + 14 * math.sin(b), b + R.normal(0, .3) + .2, R.uniform(30, 44))
        def ana(x, y, a, t, w):
            if t > .12 and R.random() < .13: dal(D, k, x, y, a + R.choice([-1, 1]) * R.uniform(.5, .9), R.uniform(90, 170) * (1.1 - t), w * .6, R, ince, .09)
            if t > .6: ince(x, y, a, t, w)
        dal(D, k, 500, 250, math.pi + .30, 400, 17, R, ana, .035, 0); dal(D, k, 500, 262, math.pi - .28, 230, 11, R, ana, .04)
    def kok(D, k):
        R = np.random.default_rng(23)
        def alt(x, y, a, t, w):
            if R.random() < .06 and w > 1.4: dal(D, k, x, y, a + R.choice([-1, 1]) * R.uniform(.3, .7), R.uniform(50, 130), w * .6, R, alt, .09, .05)
        for x, l, w in ((40, 250, 6), (92, 340, 9), (150, 200, 5), (196, 300, 7), (250, 170, 5)): dal(D, k, x, 0, math.pi / 2 + R.normal(0, .1), l, w, R, alt, .075, .06)
    for w, h, f, x, y in ((500, 380, incir, 0, 596), (300, 380, kok, 510, 596)): a = siluet(w, h, f); koy(np.ones(a.shape + (3,)) * hx('#1a1c28'), a, c(x), c(y))
    q = srgb(Sy[..., :3]); Image.fromarray((np.concatenate([q, Sy[..., 3:]], -1) * 255 + .5).astype('u1')).save(f'{OUT}/sus.webp', quality=84, method=6, alpha_quality=88); print('sus', os.path.getsize(f'{OUT}/sus.webp') // 1024, 'KB')
def orgu_kisa(A): # dökülen sıvanın altından görünen taş
    B = Alan(A.w, A.h, A.p / SC); orgu(B, [.8] * 20, 221, 1.0, 1.7, kir=.3); return B.z, .62 * B.ton
def duvar_e(): # Değirmen: kireç sıvalı duvar, dikey ahşap dikmeler (kuyudan bir bakışta ayrılsın), aralarında çapraz payanda
    A = Alan(16, 16, 94); n1, n2, n3 = A.n(1.9, 201, 4), A.n(1.2, 202, 24), A.n(2.6, 203, 2); cat = np.abs(A.n(1.5, 204, 5)); mala = A.n(1.4, 205, 5, ax=.3); A.z = .02 * n3 + .012 * mala + .004 * n2; A.z -= .03 * np.exp(-(cat / .035) ** 2) * (n1 > .4); ton = 1 + .07 * n3 + .05 * mala + .03 * n1; ton -= .30 * np.exp(-(cat / .03) ** 2) * (n1 > .4)
    dok = sst(.05, .12, n1 + .5 * n3 - 2.05); tas = orgu_kisa(A); A.z = np.where(dok > .5, -.10 + tas[0], A.z); ton = ton * (1 - dok) + dok * tas[1]; R = np.random.default_rng(206); w = .46; lif = A.n(1.3, 207, 3, ay=.06); lif2 = A.n(1.3, 208, 3, ax=.06); dik = np.zeros_like(A.z)
    def agac(e, l, t): # e: kenara uzaklık, l: lif
        nonlocal ton
        ic = e > 0; A.z = np.where(ic, .13 + .05 * sst(0, .07, e) + .016 * l, np.where(e > -.10, A.z - .05 * sst(-.10, 0, e), A.z)); ton = np.where(ic, t * (1 + .16 * l), ton * (1 - .35 * sst(-.35, 0, e) * ~ic)); dik[ic] = 1
    for i in range(6): # 6 dikme / 16 birim: 2.67 arayla
        cx = (i + .5) * 16 / 6; dx = np.abs(A.X - cx + .03 * A.n(2.2, 210 + i, 2, ax=9))
        if i in (1, 4): # çapraz payanda, iki dikme arası
            for y0 in (2.0 + 5 * (i == 4), 10.0 + 3 * (i == 4)):
                u = (A.X - cx) / 2.667; ln = np.mod(A.Y - y0 - u * 3.4 + 8, 16) - 8; e = np.where((u > 0) & (u < 1), .17 - np.abs(ln) * .62, -1); agac(e, lif2, .30)
        agac(w / 2 - dx, lif, .27 + .04 * R.uniform(-1, 1))
        for yb in (1.5, 6.8, 12.1): civ = np.hypot(dx - .10, np.mod(A.Y - yb - i * 1.1 + 8, 16) - 8); ton = np.where(civ < .05, .06, ton)
    A.a = np.clip(.42 * ton, .02, .85)[..., None] * np.where(dik[..., None] > .5, np.array([1.12, .98, .80]), np.array([1, 1, 1])); A.r[:] = .9; notr(pisir(A, 'duvar_e', gok=.75, spec=.15), 'duvar_e', oz=.75)
def sus2(): # 2. dünyanın iri nesneleri, saydam 1024: çark dişlisi 0,0 480x480 · değirmen taşı 484,0 380x380 · un oluğu 0,490 300x420 · un çuvalları 304,490 420x340 · hava ızgarası 730,490 280x130
    Sy = np.zeros((round(1024 * SC), round(1024 * SC), 4)); c = lambda q: round(q * SC)
    def koy(p, a, x, y, u=.62, m=None): h, w = a.shape; k = u / np.percentile(p.max(-1)[(m if m is not None else a) > .5], 98); Sy[y:y + h, x:x + w, :3] = np.clip(p * k, 0, 1)[::-1]; Sy[y:y + h, x:x + w, 3] = np.clip(a, 0, 1)[::-1]
    ODUN = np.array([1.12, .98, .78])
    A = Alan(4.8, 4.8, 100); x, y = A.X - 2.4, A.Y - 2.4; rr = np.hypot(x, y); th = np.arctan2(y, x); n1, l1 = A.n(1.8, 301, 5), A.n(1.3, 302, 3, ax=.2, ay=.2); N = 18; t = np.mod(th / (2 * np.pi) * N, 1); dis = np.minimum(.17 - np.abs(t - .5) * 2 * np.pi * rr / N, np.minimum(2.34 - rr, rr - 1.8)); jant = np.minimum(1.95 - rr, rr - 1.42); A.z[:] = -.2; ton = np.full(A.z.shape, .3)
    def kat(e, h, k, l): nonlocal ton; ic = e > 0; A.z = np.where(ic, np.maximum(A.z, h + .06 * sst(0, .07, e) + .012 * l), A.z); ton = np.where(ic, k * (1 + .12 * l), ton); return ic
    m = kat(dis, .10, .36, l1)
    for a in range(3): ca, sa = np.cos(a * np.pi / 3 + .2), np.sin(a * np.pi / 3 + .2); m |= kat(np.minimum(.15 - np.abs(-x * sa + y * ca), 1.6 - rr), .06, .33, l1)
    m |= kat(jant, .16, .40 * (1 + .12 * (np.floor(np.mod(th, 2 * np.pi) / (np.pi / 3)) % 2 - .5)), l1); m |= kat(.42 - rr, .26, .30, l1); m |= kat(.16 - rr, .34, .10, n1); civ = np.min([np.hypot(x - 1.68 * np.cos(a * np.pi / 6), y - 1.68 * np.sin(a * np.pi / 6)) for a in range(12)], 0); ton = np.where(civ < .05, .07, ton)
    A.a = np.clip(ton, .02, .8)[..., None] * ODUN; A.r[:] = .8; koy(pisir(A, 'disli', sar=False, spec=.2), sst(.3, .7, blur(m * 1., .8)), 0, 0)
    A = Alan(3.8, 3.8, 100); x, y = A.X - 1.9, A.Y - 1.9; rr = np.hypot(x, y); th = np.arctan2(y, x); n1, n2 = A.n(1.8, 311, 5), A.n(1.2, 312, 30); se = np.floor(np.mod(th, 2 * np.pi) / (np.pi / 4)); a0 = se * np.pi / 4 + .1; q = np.mod((-x * np.sin(a0) + y * np.cos(a0)) / .22, 1); oy = sst(.18, .02, np.minimum(q, 1 - q)) * (rr > .62) * (rr < 1.62); A.z = np.where(rr < 1.75, .2 + .06 * sst(1.75, 1.66, rr) + .012 * n1 + .005 * n2 - .06 * oy, -.05); A.z = np.where(rr < .40, -.5, A.z); A.z = np.where((rr > .40) & (rr < .56), .30, A.z); A.a = np.clip(.36 * (1 + .06 * n1 + .05 * n2 - .35 * oy) * np.where(rr < .4, .15, 1), .02, .8)[..., None] * np.array([1, .98, .93]); koy(pisir(A, 'tas', sar=False, spec=.1), np.maximum(rr < 1.75, .6 * sst(1.9, 1.7, rr)), c(484), 0)
    A = Alan(3.0, 4.2, 100); x, y = A.X - 1.5, A.Y; n1, l1 = A.n(1.8, 321, 5), A.n(1.3, 322, 3, ay=.06); g = np.interp(y, [0, 1.5, 1.7, 4.0, 4.2], [.36, .36, .42, 1.36, 1.36]); e = np.minimum(g - np.abs(x), np.minimum(y - .45, 4.12 - y)); q = np.mod((x / g) * 2.5 + .5, 1); de = np.minimum(q, 1 - q) * g / 2.5; A.z = np.where(e > 0, .22 + .05 * sst(0, .07, e) - .03 * sst(.03, 0, de) + .012 * l1, -.05); ton = .34 * (1 + .14 * l1) * (1 - .5 * sst(.025, 0, de)); m = e > 0
    for y0 in (1.62, 3.0, 4.0): b = np.minimum(.09 - np.abs(y - y0), g + .10 - np.abs(x)); A.z = np.where(b > 0, .32, A.z); ton = np.where(b > 0, .16 + .02 * n1, ton); m |= b > 0
    un = (np.abs(x + .04 * n1) < .20 * sst(0, .3, y)) & (y < .55); ton = np.where(un, .95, ton); A.z = np.where(un, .15, A.z); A.a = np.clip(ton, .02, .9)[..., None] * np.where(un[..., None], 1, ODUN); koy(pisir(A, 'oluk', sar=False, spec=.2), sst(.3, .7, blur((m | un) * 1., .8)), 0, c(490), m=m * 1.)
    A = Alan(4.2, 3.4, 100); n1, n2, n3 = A.n(1.9, 331, 4), A.n(1.1, 332, 40), A.n(1.5, 333, 5, ax=.4); A.z[:] = -.1; ton = np.full(A.z.shape, .3); m = np.zeros(A.z.shape, bool)
    for cx, cy, w, h, k, ag in ((1.05, .95, 1.0, .92, 1.0, 1), (3.1, .90, 1.02, .88, .92, -1), (2.1, 2.1, 1.05, .90, 1.06, 1)):
        x, y = (A.X - cx) / w, (A.Y - cy) / h; q = (np.abs(x) ** 2.6 + np.abs(y) ** 2.6) ** (1 / 2.6) + .025 * n1; bx, by = (A.X - cx) - ag * .12, A.Y - cy - h * .98; bo = np.minimum(.20 - np.abs(bx) - .25 * np.maximum(0, -by) + .45 * np.maximum(0, by), .30 - np.abs(by)); ic = q < 1; z = .1 + .42 * np.sqrt(np.clip(1 - q ** 2.4, 0, 1)) + .03 * n3 * sst(1, .5, q); A.z = np.where(ic, z, np.where(bo > 0, .22 + .04 * np.sin(bx * 60), A.z)); ton = np.where(ic, .62 * k * (1 + .04 * n2 + .05 * n1), np.where(bo > 0, .5, ton)); ip = (np.abs(by) < .045) & (bo > 0); ton = np.where(ip, .2, ton); m |= ic | (bo > 0)
    A.a = np.clip(ton, .02, .8)[..., None] * np.array([1.05, 1, .88]); koy(pisir(A, 'cuval', sar=False, spec=.05), sst(.3, .7, blur(m * 1., .8)), c(304), c(490), .72)
    A = Alan(2.8, 1.3, 100); n1 = A.n(1.8, 341, 5); e = kutu(A.X, A.Y, 1.4, .65, 2.7, 1.2, .1); ice = kutu(A.X, A.Y, 1.4, .65, 2.3, .8, .06); q = np.mod((A.X - .25) / .46, 1); cb = sst(.12, .04, np.minimum(q, 1 - q) * .46) * (ice > 0); A.z = np.where(e > 0, .15 + .05 * sst(0, .06, e) + .01 * n1, -.05); A.z = np.where(ice > 0, -.6, A.z); A.z = np.where(cb > .5, .05, A.z); A.a = np.clip(np.where(ice > 0, np.where(cb > .5, .22, .03), .34 * (1 + .1 * n1)), .02, .8)[..., None] * ODUN; koy(pisir(A, 'izgara', sar=False, spec=.2), sst(0, .02, e), c(730), c(490))
    q = srgb(Sy[..., :3]); Image.fromarray((np.concatenate([q, Sy[..., 3:]], -1) * 255 + .5).astype('u1')).save(f'{OUT}/sus2.webp', quality=84, method=6, alpha_quality=88); print('sus2', os.path.getsize(f'{OUT}/sus2.webp') // 1024, 'KB')
GORUNUM = {k: v for k, v in globals().items() if callable(v) and k.split('_')[0] in ('duvar', 'yilan', 'raf', 'sus', 'kayis')}
if __name__ == '__main__': GORUNUM[VIEW]()
