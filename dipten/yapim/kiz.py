"""Kahramanın bedeni: kaynak/beden.webp (Animagine XL 4.0 ile üretildi, OpenRAIL++) -> kesme, koyu kontur, ağ ve ağırlıklar.
Saç ve kuşak burada yok, prototip/sac.js onları canlı kurar. Noktalar (baş arkası, bel, topuk, omuz) NOK'ta elle verilir.
Çıktı: prototip/doku/kiz.webp + prototip/model/kiz.js"""
import numpy as np, json, os
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage import color
A = os.path.dirname(os.path.abspath(__file__)); O = A + '/../prototip/'; NOK = json.load(open(A + '/kaynak/beden.json')); T = os.environ.get('CIKTI', '/tmp')
im = np.asarray(Image.open(A + '/kaynak/beden.webp').convert('RGB')).astype(float) / 255; H, W = im.shape[:2]; Y, X = np.mgrid[:H, :W]
def cokgen(P, k=4): m = Image.new('L', (W * k, H * k)); ImageDraw.Draw(m).polygon([(x * k, y * k) for x, y in P], fill=255); return np.asarray(m.resize((W, H), Image.LANCZOS)).astype(float) / 255
al = np.clip((nd.gaussian_filter(cokgen(NOK['iz']), 3.2) - .5) * 4 + .1, 0, 1); lab = color.rgb2lab(im); L = lab[..., 0]
for q in NOK['oyuk']: c = np.clip(nd.gaussian_filter(cokgen(q), 2) * 1.6, 0, 1)[..., None]; im = im * (1 - c) + np.array([.16, .07, .05]) * c
# saç açık sarı, elbise safran, ten sıcak
hsv = color.rgb2hsv(im); el_yuz = ((X > 505) & (Y < 372) & (X < 562)) | ((Y < 245) & (X > 565)) | ((Y > 640) & (Y < 705) & (X < 418)); kum = (hsv[..., 0] > .06) & (hsv[..., 0] < .17) & (hsv[..., 1] > .38) & ~(el_yuz & (Y < 372) & (X < 562))
sac = (hsv[..., 1] < .3) & (Y < 640) & (X < 530) & ~el_yuz; sac = nd.binary_opening(sac & (L > 30)); m = nd.gaussian_filter(nd.binary_dilation(sac, iterations=2).astype(float), .8)[..., None] * (~el_yuz)[..., None] * (hsv[..., 1] < .42)[..., None]
t = np.clip((L - 20) / 74, 0, 1)[..., None]; ton = np.array([[.30, .17, .07], [.80, .60, .30], [.99, .91, .69], [1., .98, .87]]); k = np.clip(t * 3, 0, 2.999); i = k.astype(int)[..., 0]; f = k - i[..., None]; im = im * (1 - m) + (ton[i] * (1 - f) + ton[i + 1] * f) * m
h2 = hsv.copy(); h2[..., 0] = hsv[..., 0] - .031; h2[..., 1] = np.clip(hsv[..., 1] * 1.28, 0, .93); h2[..., 2] = np.clip(hsv[..., 2] * 1.12, 0, 1); m = nd.gaussian_filter(kum.astype(float), .7)[..., None]; im = im * (1 - m) + color.hsv2rgb(h2) * m
kem = cokgen(NOK['kemer'])[..., None] * (hsv[..., 1] > .3)[..., None]; im = im * (1 - kem) + np.clip(im.mean(2, keepdims=True) * np.array([1.85, 1.5, .78]), 0, 1) * kem
tn = nd.gaussian_filter((el_yuz & (L > 72) & (hsv[..., 1] < .2)).astype(float), .8)[..., None]; im = im * (1 - tn) + np.clip(im * [1.0, .885, .78], 0, 1) * tn
boy = NOK['topuk'][1] - NOK['bas'][1]; kal = boy * .010; d = nd.distance_transform_edt(al < .5); kon = np.clip(kal - d, 0, 1); K = np.array([10, 13, 26]) / 255

rgb = im * al[..., None] + K * (1 - al[..., None]); a = np.maximum(al, kon); ys, xs = np.nonzero(a > .02); x0, x1, y0, y1 = max(0, xs.min() - 4), min(W, xs.max() + 5), max(0, ys.min() - 4), min(H, ys.max() + 5)
out = Image.fromarray((np.dstack([rgb, a])[y0:y1, x0:x1] * 255).astype('u1')); s = 720 / out.height; out = out.resize((round(out.width * s), 720), Image.LANCZOS); out.save(O + 'doku/kiz.webp', quality=88, method=6, alpha_quality=92, exact=True); out.save(T + '/kiz.png')
nx, ny = 18, 34; px = np.linspace(x0, x1 - 1, nx + 1); py = np.linspace(y0, y1 - 1, ny + 1); bel, om, el = NOK['bel'], NOK['omuz'], NOK.get('el'); V = []; I = []
def ss(q): q = np.clip(q, 0, 1); return q * q * (3 - 2 * q)
for y in py:
    for x in px:
        wb = ss((y - bel[1]) / (NOK['topuk'][1] - bel[1])); wk = 0.
        if el: e = np.array(el) - om; t = np.dot([x - om[0], y - om[1]], e) / np.dot(e, e); u = abs((x - om[0]) * e[1] - (y - om[1]) * e[0]) / np.hypot(*e); wk = ss(t * 1.6) * ss(1.7 - u / (boy * .09)) * ss((x - NOK['kolx']) / 24)
        V += [round(float(q), 4) for q in (x, y, (x - x0) / (x1 - x0), 1 - (y - y0) / (y1 - y0), wb, wk)]
for j in range(ny):
    for k in range(nx):
        if (a[int(py[j]):int(py[j + 1]) + 1, int(px[k]):int(px[k + 1]) + 1] > .02).any(): n0 = j * (nx + 1) + k; I += [n0, n0 + nx + 1, n0 + 1, n0 + 1, n0 + nx + 1, n0 + nx + 2]
j = lambda q: json.dumps(q).replace(' ', '')
open(O + 'model/kiz.js', 'w').write('// yapim/kiz.py üretir, elle düzenleme. V: x, y (kaynak piksel), u, v, bacak, kol\nexport const NOK = ' + j({k: NOK[k] for k in NOK if k not in ('iz', 'oyuk', 'kolx', 'kemer')}) + ';\nexport const V = ' + j(V) + ';\nexport const I = ' + j(I) + ';\n'); print(out.size, len(I) // 3, 'üçgen', os.path.getsize(O + 'doku/kiz.webp') // 1024, 'KB')
