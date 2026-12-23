from sdf import *; import os
# dikenli gülle: r=1
t = (1 + 5 ** .5) / 2; D = [V(*q) / np.linalg.norm(q) for a in (-1, 1) for b in (-1, 1) for q in ((0, a, b * t), (a, b * t, 0), (b * t, 0, a))]
core = lambda p: np.minimum(sph(p, (0, 0, 0), .76), tor(p, (0, 0, 0), .765, .05, 'y'))
def mine(p):
    d = core(p)
    for n in D: d = np.minimum(d, cap(p, n * .7, n * .82, .15, .14)); d = np.minimum(d, cap(p, n * .8, n * 1.17, .115, .012))
    return d
def cmine(p, n):
    r = np.linalg.norm(p, axis=1); c = mix(np.repeat(hexc('#d8200f')[None], len(p), 0), hexc('#ff5a2a')[None], sst(-.3, .9, n[:, 1]) * .5); c = mix(c, hexc('#5c1010')[None], sst(.05, .03, np.abs(p[:, 1])) * sst(.79, .8, r)); return mix(c, hexc('#fff0dc')[None], sst(.84, .9, r))
# çark kolu: orijinden +x yönünde, birim boy 1 -> parça parça dizilir; göbek ayrı
def arm(p): # 0..1 arası tekrar eden parça
    d = cap(p, (-.02, 0, 0), (1.02, 0, 0), .075)
    for i in (.17, .5, .83):
        for s in (-1, 1): d = np.minimum(d, cap(p, (i, s * .05, 0), (i, s * .23, 0), .062, .008))
        d = np.minimum(d, cap(p, (i, 0, .05), (i, 0, .2), .062, .008)); d = np.minimum(d, tor(p, (i, 0, 0), .078, .022, 'x'))
    return d
def carm(p, n): r = np.hypot(p[:, 1], p[:, 2]); return mix(np.repeat(hexc('#d8200f')[None], len(p), 0), hexc('#fff0dc')[None], sst(.11, .15, r))
hub = lambda p: np.minimum(np.minimum(smax(np.hypot(p[:, 0], p[:, 1]) - .34, np.abs(p[:, 2]) - .16, .06), sph(p, (0, 0, .14), .17)), np.min([sph(p, (np.cos(a) * .25, np.sin(a) * .25, .16), .035) for a in np.arange(6) * 1.047], axis=0))
def strip(p): # tavan dikeni, 1 birim, uçlar aşağı: iri, ayrık, tümü kırmızı
    d = box(p, (.5, .095, 0), (.5, .06, .3), .02)
    for i in (1 / 6, .5, 5 / 6):
        for z in (-.18, .14): d = np.minimum(d, cap(p, (i, .05, z), (i, -.2, z), .125, .008))
    return d
def cstrip(p, n): y = p[:, 1]; c = mix(np.repeat(hexc('#a8180c')[None], len(p), 0), hexc('#e0260f')[None], sst(.05, -.04, y)); c = mix(c, hexc('#ff6a3c')[None], sst(-.13, -.18, y)); return mix(c, hexc('#5c1010')[None], sst(.03, .045, y))
def lid(p): # kapak: menteşe x=0, uç x=1; üç tahta, iki demir kuşak
    d = box(p, (.5, 0, 0), (.5, .10, .5), .03)
    for z in (-.167, .167): d = np.maximum(d, -box(p, (.5, .11, z), (.6, .03, .010), .005)); d = np.maximum(d, -box(p, (.5, -.11, z), (.6, .03, .010), .005)); d = np.maximum(d, -box(p, (.5, 0, .5), (.6, .008, .02), .004))
    for x in (.2, .8): d = np.minimum(d, box(p, (x, 0, 0), (.045, .12, .52), .015))
    return np.minimum(d, cap(p, (.0, 0, -.5), (.0, 0, .5), .11, .11))
def clid(p, n): dm = np.minimum(np.minimum(np.abs(p[:, 0] - .2), np.abs(p[:, 0] - .8)) - .05, p[:, 0] - .09); w = hexc('#a98a5e')[None] * (.86 + .22 * ((np.floor((p[:, 2] + .5) * 3) * 37) % 3 / 3))[:, None] * (1 + .06 * np.sin(p[:, 0] * 9 + 30 * p[:, 2]))[:, None]; return mix(w, hexc('#39404a')[None], sst(.005, -.005, dm))
def pail(p): # kova: fıçı tahtasından, iki çember, içi boş; merkez orijin, dıştan yarıçap 1
    r = np.hypot(p[:, 0], p[:, 2]); y = p[:, 1]; R = .86 + .07 * y
    d = smax(r - R, np.abs(y) - .80, .04); d = smax(d, -np.maximum(r - R + .13, -y - .66), .03)
    for h in (-.5, .45): d = np.minimum(d, np.maximum(np.abs(r - (.88 + .07 * h)) - .035, np.abs(y - h) - .085))
    t = np.hypot(np.abs(np.hypot(p[:, 0] / .9, (y - .78) / .42) - 1) * .5, p[:, 2]) - .05; return np.minimum(d, np.maximum(t, -(y - .74)))
def cpail(p, n): r = np.hypot(p[:, 0], p[:, 2]); y = p[:, 1]; a = np.arctan2(p[:, 2], p[:, 0]); st = np.floor(a * 14 / (2 * np.pi)); c = hexc('#9a7a50')[None] * (.80 + .3 * np.mod(st * .618, 1))[:, None]; dm = np.minimum(np.abs(y + .5), np.abs(y - .45)) - .09; c = mix(c, hexc('#39404a')[None], sst(.01, -.01, np.maximum(dm, .87 - r + .05 * y))); c = mix(c, hexc('#39404a')[None], sst(.79, .82, y) * (np.abs(p[:, 2]) < .09)); return mix(c, hexc('#0b1118')[None], sst(.80, .74, r) * (y > -.7))
bowl = lambda p: np.minimum.reduce([smax(np.abs(ell(p, (0, .12, 0), (.42, .40, .42))) - .035, p[:, 1] - .12, .02), tor(p, (0, .12, 0), .425, .045), cap(p, (0, -.3, 0), (0, -.52, 0), .05, .03), sph(p, (0, -.56, 0), .07), box(p, (0, -.02, -1.6), (.05, .06, 1.25), .02), box(p, (0, -.2, -.9), (.035, .04, .6), .02)])
coal = lambda p: smin(ell(p, (0, .0, 0), (.36, .1, .36)), np.min([sph(p, (np.cos(a * 2.4) * .2 * (a % 3) / 1.6, .07, np.sin(a * 2.4) * .2 * (a % 3) / 1.6), .09) for a in range(9)], axis=0), .02)
def bell(p):
    r = np.hypot(p[:, 0], p[:, 2]); y = p[:, 1]; u = np.clip((y + .75) / 1.35, 0, 1); prof = .34 + .46 * (1 - u) ** 2.6 - .34 * np.clip(u - .82, 0, 1) ** 1.2 * 3; d = np.maximum(np.maximum(np.abs(r - prof) - .05, y - .62), -y - .75) * .7
    d = smin(d, smax(ell(p, (0, .5, 0), (.36, .2, .36)), -y + .45, .02), .04); d = np.minimum(d, tor(p, (0, -.73, 0), .80, .055)); d = np.minimum(d, tor(p, (0, -.36, 0), .55, .025)); d = np.minimum(d, tor(p, (0, .3, 0), .385, .025)); return np.minimum(d, tor(p, (0, .8, 0), .14, .045, 'z'))
clap = lambda p: np.minimum(sph(p, (0, -.86, 0), .17), cap(p, (0, .3, 0), (0, -.8, 0), .035))
yoke = lambda p: np.minimum(box(p, (0, 1.0, 0), (4.3, .14, .16), .04), np.min([box(p, (s * .32, 1.0, 0), (.05, .18, .2), .02) for s in (-1, 1)] + [box(p, (s * 3.0, 1.0, 0), (.06, .18, .2), .02) for s in (-1, 1)], axis=0))
gold = '#e8a030'; P = {}
P['mayin'] = mesh(mine, (-1.3,) * 3, (1.3,) * 3, .028, 3600, cmine, mine, .5)
P['kol'] = mesh(arm, (-.12, -.3, -.12), (1.12, .3, .25), .014, 1500, carm); P['gobek'] = mesh(hub, (-.4, -.4, -.2), (.4, .4, .36), .014, 1400, '#5a686c', hub, .5)
P['diken'] = mesh(strip, (-.05, -.26, -.35), (1.05, .2, .35), .012, 800, cstrip, strip, .25)
P['kapak'] = mesh(lid, (-.15, -.16, -.56), (1.05, .16, .56), .014, 800, clid, lid, .4); P['kova'] = mesh(pail, (-1.02, -.9, -1.02), (1.02, 1.3, 1.02), .03, 900, cpail, pail, .5)
P['kase'] = mesh(bowl, (-.55, -.7, -3), (.55, .25, .55), .018, 2600, gold, bowl, .7); P['kor'] = mesh(coal, (-.42, -.15, -.42), (.42, .2, .42), .016, 700, '#2a201c')
P['can'] = mesh(bell, (-.95, -.85, -.95), (.95, 1.0, .95), .022, 4200, gold, bell, .5); P['tokmak'] = mesh(clap, (-.25, -1.1, -.25), (.25, .4, .25), .018, 600, '#4a565a'); P['kiris'] = mesh(yoke, (-4.4, .75, -.3), (4.4, 1.25, .3), .03, 1200, lambda p, n: mix(np.repeat(hexc('#6b3f1e')[None], len(p), 0), hexc(gold)[None], sst(.15, .17, np.maximum(np.abs(p[:, 1] - 1), np.abs(p[:, 2]) - .02))), yoke, .4)
pack(P, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../prototip/model/nesneler.js'), 'nesneler')
