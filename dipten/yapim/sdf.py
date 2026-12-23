"""Küçük SDF heykel takımı: yumuşak birleşimli biçim -> ağ + köşe rengi + gölgeleme -> tarayıcı için ikili paket"""
import numpy as np, base64, json, struct
from skimage.measure import marching_cubes
import fast_simplification as fs
V = lambda *a: np.array(a, float)
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def rot(p, ax, deg, c=(0, 0, 0)):
    a = np.radians(deg); s, k = np.sin(a), np.cos(a); q = p - V(*c); x, y, z = q.T
    if ax == 'x': q = np.c_[x, k * y + s * z, -s * y + k * z]
    elif ax == 'y': q = np.c_[k * x - s * z, y, s * x + k * z]
    else: q = np.c_[k * x + s * y, -s * x + k * y, z]
    return q + V(*c)
def sph(p, c, r): return np.linalg.norm(p - V(*c), axis=1) - r
def ell(p, c, r):
    q = p - V(*c); r = V(*r); k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / r**2, axis=1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def cap(p, a, b, ra, rb=None):
    rb = ra if rb is None else rb; a, b = V(*a), V(*b); ba = b - a; h = np.clip((p - a) @ ba / (ba @ ba), 0, 1); return np.linalg.norm(p - a - h[:, None] * ba, axis=1) - (ra + (rb - ra) * h)
def box(p, c, b, r):
    q = np.abs(p - V(*c)) - V(*b) + r; return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def cyl(p, c, r, h, rr=.01): # y ekseni
    q = p - V(*c); d = np.c_[np.hypot(q[:, 0], q[:, 2]) - r + rr, np.abs(q[:, 1]) - h + rr]; return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - rr
def tor(p, c, R, r, ax='y'):
    q = p - V(*c); i = 'xyz'.index(ax); o = [j for j in range(3) if j != i]; return np.hypot(np.hypot(q[:, o[0]], q[:, o[1]]) - R, q[:, i]) - r
def poly(p, pts, r): return np.min([cap(p, a, b, r) for a, b in zip(pts, pts[1:])], axis=0)
def sst(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t[:, None]
def hexc(h): c = V(int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16)) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def chunk(f, p, n=400000): return np.concatenate([f(p[i:i + n]) for i in range(0, len(p), n)])
def mesh(f, lo, hi, vox, tris, color, ao=None, aoK=1., pivot=(0, 0, 0)):
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / vox).astype(int) + 1; g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * vox for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
    d = chunk(f, g).reshape(n); v, t, _, _ = marching_cubes(d, 0, spacing=(vox,) * 3); v = v + lo; t = t[:, ::-1]
    if len(t) > tris: v, t = fs.simplify(v.astype(np.float32), t.astype(np.int32), target_count=tris, agg=3)
    v = np.asarray(v, float); e = 2e-3; N = np.stack([f(v + V(*(e if i == j else 0 for j in range(3)))) - f(v - V(*(e if i == j else 0 for j in range(3)))) for i in range(3)], 1); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
    a, b, c = v[t[0]]; 
    if np.mean(np.einsum('ij,ij->i', np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), N[t[:, 0]])) < 0: t = t[:, ::-1]
    C = color(v, N) if callable(color) else np.repeat(hexc(color)[None], len(v), 0)
    if ao is not None:
        o = np.zeros(len(v)); w = 1.
        for i in range(1, 7): h = .035 * i; o += w * np.maximum(0, h - ao(v + N * h)); w *= .72
        C = C * np.clip(1 - o * 5.2 * aoK, .22, 1)[:, None] ** V(.85, 1, 1.05)
    return dict(v=v - V(*pivot), n=N, c=C, t=t)
def join(*ms):
    o, k = dict(v=[], n=[], c=[], t=[]), 0
    for m in ms:
        for q in 'vnc': o[q].append(m[q])
        o['t'].append(m['t'] + k); k += len(m['v'])
    return {q: np.concatenate(o[q]) for q in o}
def pack(parts, path, name):
    head, blob = {}, b''
    for k, m in parts.items():
        s = float(np.abs(m['v']).max()); f = [('p', np.round(m['v'] / s * 32767).astype('<i2')), ('n', np.round(m['n'] * 127).astype('i1')), ('c', np.round(np.clip(m['c'], 0, 1) ** (1 / 2.2) * 255).astype('u1')), ('i', m['t'].astype('<u2'))]
        assert len(m['v']) < 65536; head[k] = dict(s=s, nv=len(m['v']), nt=len(m['t']))
        for q, a in f:
            blob += b'\0' * (-len(blob) % 4); head[k][q] = len(blob); blob += a.tobytes()
    open(path, 'w').write(f'// yapim/{name}.py üretir, elle düzenleme\nexport const head = {json.dumps(head)};\nexport const data = "{base64.b64encode(blob).decode()}";\n'); print(name, {k: h['nt'] for k, h in head.items()}, len(blob) // 1024, 'KB')
