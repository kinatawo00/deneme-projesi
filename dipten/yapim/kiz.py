"""Kahraman. Kaynaklar Animagine XL 4.0 ile üretildi (OpenRAIL++): kaynak/beden.webp (gövde), kaynak/kiz_yuz.webp (baş ve hale).
Gövde saçından ayrılır, elbise safrana, pelerin petrole döner; baş g3'ten kesilir; hale tek yapraktan 12'ye çoğaltılır.
Uçuşan saç burada yok: prototip/sac.js canlı kurar. Çıktı: doku/kiz.webp, doku/kiz_bas.webp, doku/kiz_hale.webp, model/kiz.js"""
import numpy as np, json, os
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage import color
A = os.path.dirname(os.path.abspath(__file__)); O = A + '/../prototip/'; T = os.environ.get('CIKTI', '/tmp'); INK = np.array([9, 11, 22]) / 255
oku = lambda n: np.asarray(Image.open(A + '/kaynak/' + n).convert('RGB')).astype(float) / 255
def cokgen(P, W, H, yum=0, k=4): m = Image.new('L', (W * k, H * k)); [ImageDraw.Draw(m).polygon([(x * k, y * k) for x, y in q], fill=255) for q in P]; m = np.asarray(m.resize((W, H), Image.LANCZOS)).astype(float) / 255; return np.clip((nd.gaussian_filter(m, yum) - .5) * 4 + .5, 0, 1) if yum else m
def kontur(im, al, kal): d = nd.distance_transform_edt(al < .5); a = np.maximum(al, np.clip(kal - d, 0, 1)); return np.dstack([im * al[..., None] + INK * (1 - al[..., None]), a])
def kirp(r, boy, ad, q=90):
    ys, xs = np.nonzero(r[..., 3] > .02); b = [max(0, xs.min() - 3), max(0, ys.min() - 3), min(r.shape[1], xs.max() + 4), min(r.shape[0], ys.max() + 4)]; g = Image.fromarray((r[b[1]:b[3], b[0]:b[2]] * 255).astype('u1')); g = g.resize((round(g.width * boy / g.height), boy), Image.LANCZOS); g.save(O + 'doku/' + ad + '.webp', quality=q, method=6, alpha_quality=95, exact=True); g.save(T + '/' + ad + '.png'); print(ad, g.size, os.path.getsize(O + 'doku/' + ad + '.webp') // 1024, 'KB'); return [int(v) for v in b]
# --- gövde
im = oku('beden.webp'); H, W = im.shape[:2]; Y, X = np.mgrid[:H, :W]
IZ = [(396, 352), (436, 352), (444, 384), (480, 386), (497, 405), (513, 447), (532, 484), (566, 524), (608, 563), (631, 571), (668, 597), (666, 631), (637, 626), (613, 614), (603, 650), (603, 675), (624, 702), (661, 771), (684, 842), (698, 911), (696, 960), (639, 966), (624, 972), (619, 989), (593, 1009), (547, 1029), (518, 1032), (508, 1016), (438, 1030), (432, 1032), (424, 1077), (428, 1134), (428, 1174), (413, 1195), (399, 1189), (382, 1168), (389, 1117), (383, 1018), (336, 1016), (279, 1003), (227, 980), (198, 957), (198, 935), (153, 909), (106, 898), (103, 885), (141, 853), (192, 827), (212, 774), (226, 722), (241, 678), (231, 662), (221, 610), (223, 592), (170, 587), (164, 580), (187, 560), (212, 544), (238, 540), (262, 518), (288, 500), (303, 480), (322, 440), (338, 405), (357, 389), (390, 384)]
al = cokgen([IZ], W, H, 1.6); hsv = color.rgb2hsv(im); L = color.rgb2lab(im)[..., 0]; h, s_, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
el = ((X < 252) & (Y > 538) & (Y < 594)) | ((X > 585) & (Y > 566) & (Y < 634)); ten = el | ((Y > 945) & (X > 372) & (X < 438)) | ((Y < 353))
broş = np.hypot(X - 419, Y - 411) < 21; mavi = (h > .50) & (h < .72) & (s_ > .35) & ~broş; camg = (h > .44) & (h < .56) & (v > .62) & (s_ > .2) & ~broş; tur = (h > .055) & (h < .125) & (s_ > .45) & (v > .55)
serit = tur & (Y < 936) & (X > 296) & (X < 503) & ~((Y < 505) & ((X < 366) | (X > 484))); pel = tur & ~serit; kahve = (h < .1) & (s_ > .4) & (v > .2) & (v <= .55) & (Y > 440) & ((X < 330) | (X > 500) | (Y > 940))
def boya(im, m, renk, yum=.7): w = nd.gaussian_filter(m.astype(float), yum)[..., None]; return im * (1 - w) + np.array(renk) * w
beyaz = (s_ < .22) & (L > 62) & ~ten; im2 = im
im2 = boya(im2, beyaz & (Y < 560), (.93, .50, .07)); im2 = boya(im2, mavi & ~camg, (.965, .545, .085)); ic_ = mavi & (Y > 925) & (Y > 925 + (X - 210) * .24) & (X < 372); im2 = boya(im2, ic_, (.72, .33, .04)); yaka = mavi & (Y < 455) & (np.abs(X - 418) < 62 - np.maximum(0, Y - 392) * .55); im2 = boya(im2, yaka, (.80, .60, .16))
serit |= (X > 296) & (X < 392) & (Y > 800) & (Y < 928) & (h > .4) & (h < .57) & (v > .40) & (L > 42); im2 = boya(im2, serit, (.985, .87, .56)); im2 = boya(im2, pel, (.055, .27, .31)); im2 = boya(im2, kahve, (.03, .15, .19)); im2 = boya(im2, ten & (s_ < .3) & (L > 70), (.985, .86, .76))
# elbisenin sağ yarısına tek ton gölge (düz renk, keskin kenar)
elb = nd.binary_opening((mavi & ~camg & ~yaka), iterations=1); golge = elb & (((X > 470 + (Y - 540) * .12) & (Y > 545) & (X < 580)) | ((X > 566) & (Y < 730)) | ((X < 262 + (Y - 540) * .05) & (Y < 700) & (Y > 560))); im2 = boya(im2, golge, (.86, .43, .05), .6)
ink = np.clip((26 - L) / 14, 0, 1) * np.where(mavi, np.clip((17 - L) / 6, 0, 1), 1); ink = ink[..., None] * (~yaka | (L < 13))[..., None]; im2 = im2 * (1 - ink) + INK * ink
bk = kirp(kontur(im2, al, 8), 640, 'kiz')
# --- baş: yüz, taç, küpe, dik yaka
yz = oku('kiz_yuz.webp'); BAS = [[(424, 206), (445, 262), (500, 268), (548, 306), (588, 385), (628, 468), (645, 560), (634, 650), (606, 728), (560, 762), (500, 772), (330, 776), (285, 768), (235, 735), (206, 670), (196, 600), (206, 530), (228, 465), (252, 400), (284, 322), (340, 272), (402, 262)], [(318, 664), (308, 752), (283, 800), (300, 838), (395, 852), (492, 832), (504, 792), (478, 748), (494, 662)]]
ab = cokgen(BAS, W, H, 2.4); lb = color.rgb2lab(yz); hy = color.rgb2hsv(yz); yuz = ((X - 408) / 118) ** 2 + ((Y - 560) / 150) ** 2 < 1
arka = (hy[..., 0] > .42) & (hy[..., 0] < .66) & (hy[..., 2] < .62) & (Y > 330) & ~yuz; yz = boya(yz, arka | ((hy[..., 2] < .16) & (Y > 420) & (nd.uniform_filter((lb[..., 0] < 16).astype(float), 17) > .55) & ((X < 300) | (X > 500))), (.80, .60, .30), 1); yz = boya(yz, yuz & (hy[..., 1] < .12) & (lb[..., 0] > 86), (1., .925, .87), .8)
dudak = (np.hypot((X - 397) / 1.9, Y - 637) < 17) & (hy[..., 1] > .2) & (lb[..., 0] > 45); yz = boya(yz, dudak, (.88, .36, .26), .6)
kb = kirp(kontur(yz, ab, 15), 300, 'kiz_bas', 92)
# --- hale: en üstteki yaprak 12 kez
N = 620; yy, xx = np.mgrid[:N, :N]; x = (xx - N / 2 + .5) / (N / 2) * 384; y = (yy - N / 2 + .5) / (N / 2) * 384; r = np.hypot(x, y); s = np.pi / 6; a = (np.arctan2(x, -y) + s / 2) % s - s / 2; ham = oku('kiz_yuz.webp')
o = np.stack([nd.map_coordinates(ham[..., c], [374 - r * np.cos(a), 419 + r * np.sin(a)], order=1) for c in range(3)], 2); hh = color.rgb2hsv(o); sari = (hh[..., 0] > .07) & (hh[..., 0] < .17) & (hh[..., 1] > .45); hh[..., 2] = np.where(sari, np.clip(hh[..., 2] * 1.28, 0, 1), hh[..., 2]); hh[..., 1] = np.where(sari, np.clip(hh[..., 1] * 1.1, 0, 1), hh[..., 1]); o = color.hsv2rgb(hh)
hl = np.clip(358 - r, 0, 1) * np.clip(r - 172, 0, 1); kirp(kontur(o, hl, 13), 320, 'kiz_hale', 88)
# --- ağ: x, y, u, v, bacak, kol (işaretli), pelerin
nx, ny = 20, 34; px = np.linspace(bk[0], bk[2] - 1, nx + 1); py = np.linspace(bk[1], bk[3] - 1, ny + 1); V = []; I = []; dolu = nd.binary_dilation(al > .3, iterations=8)
def ss(q): q = np.clip(q, 0, 1); return q * q * (3 - 2 * q)
for yy_ in py:
    for xx_ in px:
        dx = xx_ - 417; k = ss((abs(dx) - 72 - max(0, yy_ - 560) * .35) / 90) * ss((735 - yy_) / 60); V += [round(float(q), 4) for q in (xx_, yy_, (xx_ - bk[0]) / (bk[2] - 1 - bk[0]), 1 - (yy_ - bk[1]) / (bk[3] - 1 - bk[1]), ss((yy_ - 520) / 670), k * np.sign(dx), ss((yy_ - 640) / 380) * ss((abs(dx) - 60) / 200) * np.sign(dx))]
for j in range(ny):
    for k in range(nx):
        if dolu[int(py[j]):int(py[j + 1]) + 1, int(px[k]):int(px[k + 1]) + 1].any(): n0 = j * (nx + 1) + k; I += [n0, n0 + nx + 1, n0 + 1, n0 + 1, n0 + nx + 1, n0 + nx + 2]
j = lambda q: json.dumps(q).replace(' ', ''); open(O + 'model/kiz.js', 'w').write('// yapim/kiz.py üretir, elle düzenleme. V: x, y (gövde pikseli), u, v, bacak, kol, pelerin\nexport const BAS = ' + j(kb) + ';\nexport const V = ' + j(V) + ';\nexport const I = ' + j(I) + ';\n'); print(len(I) // 3, 'üçgen')
