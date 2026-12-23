"""Karakter adayları: duruş hâlinde heykeller. Parça adının ilk harfi malzemeyi söyler: r mat, m metal, e kendinden ışıklı, f alev/duman."""
from sdf import *; import os
S = {}
def A(p): return np.c_[np.abs(p[:, 0]), p[:, 1:]]
def rep(h, p): return np.repeat(hexc(h)[None], len(p), 0)
def lerp3(a, b, t): return V(*a) + (V(*b) - V(*a)) * t
def bez(a, b, c, n=9): t = np.linspace(0, 1, n)[:, None]; return (1 - t) ** 2 * V(*a) + 2 * t * (1 - t) * V(*b) + t * t * V(*c)
def tube(p, pts, r0, r1, k=.0): d = None; n = len(pts) - 1; L = [cap(p, pts[i], pts[i + 1], r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n) for i in range(n)]; return np.min(L, axis=0)
def flame(base, tips, r, k=.06): # taban küresi + dil uçları
    def f(p):
        d = sph(p, base, r)
        for (c, e, w) in tips: d = smin(d, tube(p, bez(base, c, e), w, .006), k)
        return d
    return f
def fgrad(y0, y1, cols):
    def f(p, n): t = np.clip((p[:, 1] - y0) / (y1 - y0), 0, 1); c = mix(rep(cols[0], p), hexc(cols[1])[None], sst(.0, .5, t)); return mix(c, hexc(cols[2])[None], sst(.45, 1, t))
    return f
BX = ((-1.1, -1.35, -1.0), (1.1, 1.45, .8))
def put(name, part, f, color, tris=5000, vox=.013, box_=BX, ao=None, k=.6): S.setdefault(name, {})[part] = mesh(f, *box_, vox, tris, color, ao, k)

# ---------- 1 KOR ----------
rg = np.random.default_rng(8)
def rock(seed, c, r, sq=(1, 1, 1), n=30, j=.12):
    g = np.random.default_rng(seed); i = np.arange(n) + .5; ph = np.arccos(1 - 2 * i / n); th = np.pi * (1 + 5 ** .5) * i; N = np.c_[np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)] + g.normal(0, .16, (n, 3)); N /= np.linalg.norm(N, axis=1)[:, None]; R0 = r * (1 - g.uniform(0, j, n)); sq = V(*sq)
    def f(p, second=False):
        q = (p - V(*c)) / sq; D = q @ N.T - R0; 
        if second: s = np.partition(D, -2, axis=1); return s[:, -1] - s[:, -2]
        return D.max(1) * sq.min()
    return f
kb = rock(3, (0, 0, 0), .50, (1.02, .98, .9)); parts = [rock(11, (-.66, -.16, .16), .17), rock(12, (.70, .30, .12), .18), rock(13, (-.27, -.70, .02), .175, (1, .85, 1.25)), rock(14, (.25, -.80, -.12), .175, (1, .85, 1.25))]
def korface(p): # göz yarıkları ve ağız oyuğu
    x = A(p); q = rot(x, 'z', 20, (.19, .08, .4)); e = ell(q, (.19, .07, .45), (.125, .06, .2)); m = tube(p, [V(-.2, -.17, .46), V(-.07, -.235, .5), V(.08, -.235, .5), V(.24, -.13, .45)], .03, .03); return e, m
def kor(p): d = np.minimum.reduce([kb(p)] + [q(p) for q in parts]); e, m = korface(p); brow = rot(A(p), 'z', 22, (.2, .16, .4)); d = np.minimum(d, box(brow, (.2, .175, .40), (.17, .045, .09), .02)); return smax(smax(d, -e, .01), -m, .01)
def ckor(p, n):
    base = mix(rep('#15100f', p), hexc('#3c302c')[None], sst(-.3, .9, n[:, 1])); D = [kb] + parts; ds = np.array([q(p) for q in D]); w = ds.argmin(0); gap = np.array([q(p, True) for q in D])[w, np.arange(len(p))]; nz = .5 + .5 * np.sin(p[:, 0] * 9 + 2) * np.sin(p[:, 1] * 8 + 1) * np.sin(p[:, 2] * 7); hot = sst(.055, .012, gap) * sst(.28, .5, nz + (p[:, 1] < -.05) * .3); c = mix(base, hexc('#ff5a08')[None], hot); c = mix(c, hexc('#ffc23a')[None], sst(.02, .0, gap) * hot); e, m = korface(p); g = np.minimum(e, m); return mix(c, hexc('#ffd84a')[None], sst(.02, .004, np.abs(g)) * (p[:, 2] > .3))
put('kor', 'e_govde', kor, ckor, 14000, .0115)
put('kor', 'f_goz', lambda p: smax(np.minimum(*korface(p)), kb(p) + .035, .01), '#fff0a0', 1200, .01, ((-.4, -.35, .2), (.4, .25, .6)))
hair = flame((0, .30, -.04), [((-.1, .8, -.1), (.12, 1.32, -.12), .27), ((-.45, .55, -.05), (-.34, 1.0, -.1), .2), ((.42, .5, -.05), (.52, .93, -.12), .2), ((-.2, .7, .2), (-.16, 1.05, .1), .14), ((.25, .6, .22), (.26, 1.08, .12), .14)], .34); put('kor', 'f_alev', lambda p: smax(hair(p), -kb(p) + .0, .02), fgrad(.35, 1.2, ['#ffe36a', '#ff9a12', '#f0420a']), 5000)
put('kor', 'f_ic', flame((0, .34, .12), [((-.05, .6, .15), (.05, .92, .1), .19), ((-.25, .5, .12), (-.2, .72, .1), .12), ((.22, .5, .12), (.27, .7, .1), .12)], .22), '#fff4b0', 2500)
jt = lambda s, x, y: flame((x, y, 0), [((x - .02, y - .3, -.05), (x + .03 * s, y - .62, -.1), .13)], .13); put('kor', 'f_itis', lambda p: np.minimum(jt(1, -.27, -.86)(p), jt(-1, .25, -.95)(p)), fgrad(-.86, -1.35, ['#fff0a0', '#ffa51e', '#f0420a']), 2500, .013, ((-.6, -1.75, -.4), (.6, -.7, .4)))

# ---------- 2 İSKELET ----------
BO = '#efe3c4'
def skull(p):
    x = A(p); d = smin(ell(p, (0, .50, -.02), (.40, .36, .40)), ell(p, (0, .30, .12), (.27, .22, .25)), .1); d = smin(d, ell(x, (.25, .33, .22), (.1, .07, .1)), .06)
    q = rot(x, 'z', -12, (.155, .42, .3)); d = smax(d, -ell(q, (.16, .42, .38), (.115, .125, .19)), .03); d = smax(d, -np.minimum(cap(x, (.02, .315, .4), (.045, .26, .42), .03), sph(p, (0, .3, .42), .03)), .015); return d
def jaw(p):
    d = smin(ell(p, (0, .09, .14), (.235, .11, .215)), cap(A(p), (.22, .1, .06), (.26, .3, -.02), .05), .05); return smax(d, -ell(p, (0, .19, .14), (.19, .09, .2)), .02)
def teeth(p): a = np.arctan2(p[:, 0], p[:, 2] - .08); r = np.hypot(p[:, 0], p[:, 2] - .08); d = [box(np.c_[(a - t) * .245, p[:, 1], r], (0, y, .245), (.026, .038, .022), .012) for t in np.linspace(-.72, .72, 7) for y in (.115, .205)]; return np.min(d, axis=0)
def bone(p, a, b, r): a, b = V(*a), V(*b); u = (b - a) / np.linalg.norm(b - a); s = np.cross(u, V(0, 0, 1)); s = s / (np.linalg.norm(s) + 1e-9); d = cap(p, a, b, r); return np.min([smin(d, sph(p, c + s * e, r * 1.45), .03) for c in (a, b) for e in (-r * .9, r * .9)], axis=0)
def ribs(p):
    d = tube(p, [V(0, .02, -.06), V(0, -.2, -.1), V(0, -.42, -.06)], .05, .055)
    for i, (y, w) in enumerate(((-.05, .23), (-.14, .265), (-.23, .25), (-.31, .2))): q = p - V(0, y, .0) - np.c_[p[:, 0] * 0, -p[:, 2] * .28, p[:, 0] * 0]; r = np.hypot(np.hypot(q[:, 0] / w, q[:, 2] / (w * .78)) * w - w, q[:, 1]) - .03; d = np.minimum(d, r)
    d = smin(d, box(p, (0, -.17, .2), (.035, .14, .025), .02), .02); pel = smax(np.abs(ell(p, (0, -.46, .0), (.21, .13, .16))) - .035, p[:, 1] + .42, .02); return np.minimum(np.minimum(d, pel), cap(A(p), (.05, .0, .02), (.27, .0, -.02), .034))
def limbs(p):
    L = [((-.31, -.02, 0), (-.50, -.24, .08), .035), ((-.50, -.24, .08), (-.36, -.44, .24), .03), ((.31, -.02, 0), (.55, .12, .06), .035), ((.55, .12, .06), (.60, .40, .12), .03), ((-.12, -.52, .0), (-.26, -.76, .12), .04), ((-.26, -.76, .12), (-.30, -1.04, -.08), .034), ((.12, -.52, 0), (.20, -.80, .02), .04), ((.20, -.80, .02), (.16, -1.10, -.16), .034)]; d = np.min([bone(p, *q) for q in L], axis=0)
    for h, dr in (((-.35, -.47, .27), (-.02, -.13, .06)), ((.605, .44, .13), (.02, .15, .02))):
        for s in (-.055, 0, .055): h_ = V(*h) + V(s, 0, 0); d = np.minimum(d, tube(p, [h_, h_ + V(*dr) * .5, h_ + V(*dr) + V(s * .5, 0, 0)], .024, .02))
        d = smin(d, sph(p, h, .055), .03)
    for f in ((-.31, -1.08, -.04), (.16, -1.14, -.12)): d = np.minimum(d, smin(ell(p, V(*f) + V(0, -.02, .07), (.06, .04, .13)), sph(p, f, .055), .03))
    return d
sk = lambda p: np.minimum.reduce([skull(p), jaw(p), ribs(p), limbs(p)])
def cbone(p, n): c = rep(BO, p); d = np.maximum(sst(.05, -.02, ell(A(p), (.16, .42, .36), (.125, .135, .22))), sst(.02, 0, cap(A(p), (.02, .315, .4), (.045, .26, .42), .035))); c = mix(c, hexc('#1c1210')[None], d); cr = poly(p, [(-.2, .84, .1), (-.14, .74, .26), (-.2, .66, .3), (-.13, .6, .36)], .008); return mix(c, hexc('#5a4632')[None], sst(.008, 0, cr))
put('iskelet', 'r_kemik', sk, cbone, 22000, .0105, BX, sk, .8); put('iskelet', 'r_dis', teeth, '#fffaf0', 1500, .009, ((-.3, .03, -.1), (.3, .3, .4)))
put('iskelet', 'f_goz', lambda p: np.minimum(sph(p, (-.15, .41, .27), .042), sph(p, (.165, .425, .27), .042)), '#7dfff0', 500, .008, ((-.3, .3, .15), (.3, .5, .4)))
hat = lambda p: smin(smax(np.abs(ell(p, (0, .53, -.03), (.425, .385, .43))) - .025, -p[:, 1] + .60 + p[:, 2] * .12, .02), np.maximum(np.abs(ell(A(p), (.37, .42, -.06), (.09, .22, .13))) - .02, -(A(p)[:, 0] - .33)), .03)
put('iskelet', 'r_baslik', hat, '#6b3c1c', 4000, .013, BX, hat, .4)
gog = lambda p: np.minimum(tor(rot(A(p), 'x', -62, (.16, .77, .28)), (.16, .77, .28), .115, .035), smax(np.abs(ell(p, (0, .53, -.03), (.45, .41, .455))) - .02, np.abs(p[:, 1] - .72 - p[:, 2] * .14) - .035, .01)); put('iskelet', 'm_gozluk', gog, '#e0a03a', 3000, .011)
put('iskelet', 'e_cam', lambda p: ell(rot(A(p), 'x', -62, (.16, .77, .28)), (.16, .77, .28), (.11, .035, .11)), '#2f8fa0', 900, .011)
jp = lambda p: np.minimum(cap(A(p), (.17, .02, -.36), (.17, -.36, -.36), .155), box(p, (0, -.16, -.25), (.2, .18, .07), .03)); put('iskelet', 'm_tank', jp, '#b5522a', 2500, .013)
jt2 = lambda p: np.minimum.reduce([tor(A(p), (.17, -.04, -.36), .157, .022), tor(A(p), (.17, -.32, -.36), .157, .022), np.maximum(np.abs(np.hypot(A(p)[:, 0] - .17, p[:, 2] + .36) - (.09 - (p[:, 1] + .56) * .4)) - .02, np.abs(p[:, 1] + .56) - .09)]); put('iskelet', 'm_bilezik', jt2, '#e0a03a', 3000, .011)
scf = lambda p: np.minimum(smax(np.abs(ell(p, (0, -.02, .02), (.21, .12, .2))) - .045, np.abs(p[:, 1] + .015) - .06, .03), np.minimum(smax(tube(p, bez((-.1, -.02, -.16), (-.5, .12, -.4), (-.98, .02, -.42)), .07, .085), np.abs(p[:, 2] + .16 - (p[:, 0] + .1) * .4 - .03 * np.sin(p[:, 0] * 14)) - .022, .01), 9)); put('iskelet', 'r_atki', scf, '#1f9c8c', 3000, .012)

# ---------- 3 BOŞ ZIRH ----------
def helm(p): r = np.hypot(p[:, 0], p[:, 2] * .94); d = smax(r - (.335 + .03 * np.cos(p[:, 1] * 4)), np.abs(p[:, 1] - .40) - .33, .10); d = smin(d, ell(p, (0, .62, 0), (.34, .22, .35)), .05); q = A(p); d = smin(d, box(rot(p, 'x', 8, (0, .3, .33)), (0, .25, .335), (.035, .25, .06), .03), .05); return d
slit = lambda p: np.minimum(box(A(p), (.17, .44 , .3), (.135, .034, .3), .02), np.min([box(A(p), (.10 + i * .075, .22 - j * .085, .3), (.018, .03, .2), .01) for i in range(2) for j in range(2)], axis=0))
hs = lambda p: smax(np.maximum(helm(p), -(helm(p) + .05)), -slit(p), .008)
def chest(p): d = smin(ell(p, (0, -.10, .02), (.33, .27, .26)), ell(p, (0, -.32, .0), (.21, .16, .17)), .12); return smin(d, cap(p, (0, -.02, .26), (0, -.36, .19), .02), .06)
def paul(p): d = None; L = [(.42, .05, 0, .2, .15, .2), (.47, -.05, 0, .17, .12, .18), (.5, -.14, 0, .14, .1, .15)]; return np.min([np.maximum(np.abs(ell(A(p), (a, b, c), (r, s, t))) - .02, -(A(p)[:, 1] - b + .02)) for a, b, c, r, s, t in L], axis=0)
def alimb(p):
    d = np.minimum.reduce([cap(p, (-.50, -.16, .02), (-.56, -.32, .10), .075), cap(p, (-.57, -.34, .11), (-.46, -.54, .22), .10, .075), cap(p, (.50, -.14, .02), (.62, -.02, .10), .075), cap(p, (.64, 0, .11), (.68, .24, .16), .075, .105)]); d = np.minimum(d, np.minimum(ell(p, (-.44, -.62, .26), (.10, .11, .11)), ell(p, (.685, .36, .17), (.105, .12, .11))))
    for h, u in (((-.44, -.66, .33), 1), ((.685, .38, .26), 1)):
        for i in range(4): d = np.minimum(d, cap(p, V(*h) + V(-.066 + i * .044, .0, 0), V(*h) + V(-.066 + i * .044, -.06, -.01), .027))
    for hip, kn, an, ft in (((-.15, -.46, .0), (-.24, -.70, .13), (-.27, -1.0, -.04), (-.28, -1.09, .04)), ((.15, -.46, 0), (.21, -.74, .05), (.18, -1.05, -.14), (.18, -1.14, -.06))): d = np.minimum.reduce([d, cap(p, hip, kn, .105, .08), sph(p, V(*kn) + V(0, 0, .03), .1), cap(p, V(*kn) + V(0, -.05, 0), an, .082, .115), smax(ell(p, V(*ft) + V(0, 0, .05), (.105, .085, .19)), -(p[:, 1] - ft[1] + .06), .02)])
    return d
skirt = lambda p: np.min([np.maximum(np.abs(np.hypot(p[:, 0] / 1.15, p[:, 2]) - (.2 + (-.38 - p[:, 1]) * (.45 + .1 * i))) - .016, np.abs(p[:, 1] + .43 + i * .07) - .05) for i in range(2)], axis=0)
arm_ = lambda p: np.minimum.reduce([hs(p), chest(p), paul(p), alimb(p), skirt(p)])
put('zirh', 'm_celik', arm_, lambda p, n: mix(rep('#8f9fae', p), hexc('#3a4652')[None], sst(.02, -.03, helm(p) + .03) * (p[:, 1] > .05)), 24000, .0115, BX, arm_, .7)
tr = lambda p: np.minimum.reduce([smax(np.abs(helm(p)) - .022, np.abs(p[:, 1] - .10) - .03, .01), smax(np.abs(helm(p)) - .02, np.minimum(np.abs(p[:, 1] - .515), 9) - .022, .01), smax(np.abs(helm(p)) - .022, np.abs(p[:, 0]) - .026, .01), np.maximum(np.abs(np.maximum(np.abs(ell(A(p), (.42, .05, 0), (.2, .15, .2))) - .03, np.abs(A(p)[:, 1] - .045) - .022)), -9) if False else np.maximum(np.abs(ell(A(p), (.42, .05, 0), (.2, .15, .2))) - .03, np.abs(A(p)[:, 1] - .05) - .022), smax(np.abs(chest(p)) - .02, np.abs(p[:, 1] + .345) - .03, .01), sph(p, (0, -.345, .2), .055)]); put('zirh', 'm_altin', tr, '#f0b040', 9000, .011)
put('zirh', 'f_ic', lambda p: smax(helm(p) + .055, -(p[:, 1] - .1), .01), '#58e6ff', 1500, .015)
pl = lambda p: smin(tube(p, bez((0, .74, -.02), (0, 1.36, -.1), (-.62, 1.10, -.38), 14), .07, .11), tube(p, bez((-.62, 1.10, -.38), (-.86, .98, -.46), (-.92, .72, -.44)), .11, .01), .05); put('zirh', 'r_sorguc', lambda p: pl(p) + .012 * np.sin(p[:, 0] * 46 + p[:, 1] * 30), lambda p, n: mix(rep('#6a2ad0', p), hexc('#c46aff')[None], sst(-.2, .9, n[:, 1])), 4000, .013)
def cape(p): y = p[:, 1]; t = np.clip((.02 - y) / 1.0, 0, 1); z = -.26 - t * .42 - .05 * np.sin(p[:, 0] * 11 + t * 4) * (.3 + t); xc = -.22 * t * t; w = .30 + .26 * t; return smax(smax(np.abs(p[:, 2] - z) * .75 - .018, np.abs(p[:, 0] - xc) - w, .02), np.maximum(y - .02, -y - .98 + .05 * np.sin(p[:, 0] * 18)), .02)
put('zirh', 'r_pelerin', cape, lambda p, n: mix(rep('#2a1a78', p), hexc('#4a34c0')[None], sst(-.9, 0, p[:, 1])), 6000, .013)
put('zirh', 'f_itis', lambda p: np.minimum(flame((-.28, -1.18, .02), [((-.3, -1.45, 0), (-.27, -1.78, -.05), .10)], .1)(p), flame((.18, -1.23, -.1), [((.17, -1.5, -.12), (.2, -1.83, -.16), .10)], .1)(p)), fgrad(-1.18, -1.75, ['#eaffff', '#58e6ff', '#2a6aff']), 2500, .012, ((-.5, -1.95, -.4), (.5, -1.05, .3)))

# ---------- 4 CİN ----------
sm = [bez((0, -.30, 0), (.02, -.62, .05), (-.24, -.78, .0), 7), bez((-.24, -.78, 0), (-.52, -.95, -.02), (-.28, -1.12, .02), 7), bez((-.28, -1.12, .02), (-.05, -1.24, .02), (.05, -1.38, .0), 6)]; sp = np.concatenate([sm[0], sm[1][1:], sm[2][1:]])
def gbody(p):
    x = A(p); d = smin(ell(p, (0, -.02, .0), (.40, .25, .22)), ell(p, (0, -.24, .0), (.24, .2, .17)), .14); d = smin(d, ell(x, (.16, .05, .15), (.17, .13, .1)), .05); d = smin(d, sph(x, (.42, .07, -.01), .155), .06); d = smin(d, cap(p, (0, .15, -.02), (0, .3, .0), .11), .06); d = smin(d, tube(p, sp, .20, .035), .07)
    h = smin(ell(p, (0, .47, .02), (.25, .27, .25)), ell(p, (0, .32, .08), (.185, .13, .17)), .07); h = smin(h, ell(p, (0, .43, .27), (.05, .075, .07)), .03); h = smin(h, cap(x, (.24, .45, .0), (.33, .60, -.05), .055, .008), .03); d = smin(d, h, .03)
    for a, b, c in (((-.46, .04, .02), (-.66, -.18, .12), (-.42, -.34, .30)), ((.46, .06, 0), (.72, .10, .10), (.72, .42, .18))): d = smin(d, cap(p, a, b, .115, .085), .05); d = smin(d, cap(p, b, c, .10, .07), .04); d = smin(d, sph(p, V(*c) + V(0, .02 if c[1] > 0 else -.05, .03), .095), .03)
    for i in range(4): d = smin(d, cap(p, (.66 + i * .04, .5, .21), (.655 + i * .042, .60 - .03 * (i == 3), .20), .026), .012)
    d = smax(d, -tube(p, [V(-.07, .285, .25), V(.03, .275, .255), V(.12, .325, .22)], .014, .014), .015); return d
def cg(p, n): c = mix(rep('#3a22b8', p), hexc('#7a5cff')[None], sst(-.4, .8, n[:, 1])); c = mix(c, hexc('#29c8e8')[None], sst(-.42, -1.25, p[:, 1])); return mix(c, hexc('#180a50')[None], sst(.012, 0, tube(p, [V(-.07, .285, .25), V(.03, .275, .255), V(.12, .325, .22)], .014, .014)))
put('cin', 'e_govde', gbody, cg, 13000, .0125, ((-1, -1.5, -.6), (1, 1.1, .6)), gbody, .8)
put('cin', 'r_kil', lambda p: np.minimum.reduce([smax(ell(p, (0, .60, -.04), (.265, .19, .26)), -(p[:, 1] - .60 + p[:, 2] * .35), .02), sph(p, (0, .82, -.08), .08), tube(p, bez((0, .84, -.1), (-.05, 1.22, -.2), (-.42, 1.0, -.34)), .085, .01), box(rot(A(p), 'z', 24, (.11, .53, .24)), (.115, .535, .245), (.085, .022, .03), .015), tube(p, bez((0, .235, .22), (.01, .14, .29), (.05, .06, .24)), .055, .008)]), '#120a2a', 4500, .0115)
put('cin', 'f_goz', lambda p: ell(rot(A(p), 'z', 14, (.105, .455, .22)), (.105, .455, .225), (.06, .03, .035)), '#ffe45a', 600, .008, ((-.25, .35, .1), (.25, .55, .35)))
put('cin', 'm_altin', lambda p: np.minimum.reduce([tor(p, (0, .79, -.06), .075, .03), tor(A(p), (.27, .33, .02), .06, .014, 'z'), smax(np.abs(ell(p, (0, -.27, 0), (.25, .2, .18))) - .045, np.abs(p[:, 1] + .31) - .05, .02), sph(p, (0, -.31, .2), .06)] + [cap(p, a, b, r) for a, b, r in (((-.51, -.28, .22), (-.455, -.315, .27), .1), ((.72, .28, .15), (.72, .35, .165), .1), ((-.52, -.02, .05), (-.55, -.06, .065), .122), ((.56, .075, .04), (.60, .08, .055), .122))]), '#f5b431', 6000, .0115)
lam = lambda p: np.minimum.reduce([smin(ell(p, (.05, -1.44, 0), (.27, .12, .2)), tube(p, bez((.24, -1.44, 0), (.45, -1.44, 0), (.52, -1.28, 0)), .075, .04), .05), smax(ell(p, (.05, -1.56, 0), (.17, .05, .14)), -(p[:, 1] + 1.62), .01), tor(rot(p, 'x', 90, (-.27, -1.42, 0)), (-.27, -1.42, 0), .1, .025, 'y'), tor(p, (.05, -1.36, 0), .13, .025)]); put('cin', 'm_lamba', lam, '#f5b431', 4000, .0115, ((-.5, -1.7, -.3), (.65, -1.15, .3)))

# ---------- 5 SEMAVERLİ DEDE ----------
SK = '#e8a878'
def dhead(p): x = A(p); d = smin(ell(p, (0, .42, .02), (.29, .29, .28)), ell(p, (0, .27, .08), (.25, .17, .21)), .08); d = smin(d, ell(p, (0, .36, .33), (.095, .10, .11)), .04); d = smin(d, ell(x, (.30, .40, .0), (.05, .09, .07)), .03); return smin(d, ell(x, (.15, .33, .22), (.09, .07, .07)), .05)
def dhand(p): return np.minimum(smin(sph(p, (-.60, -.40, .24), .095), cap(p, (-.60, -.40, .28), (-.55, -.34, .34), .035), .03), smin(sph(p, (.66, .42, .14), .095), cap(p, (.66, .44, .14), (.67, .60, .13), .036), .03))
put('dede', 'r_ten', lambda p: np.minimum(dhead(p), dhand(p)), lambda p, n: mix(rep(SK, p), hexc('#e0603c')[None], np.maximum(sst(.13, .03, np.linalg.norm(p - V(0, .35, .41), axis=1)), sst(.14, .04, np.linalg.norm(A(p) - V(.18, .32, .27), axis=1)) * .7)), 7000, .0115, BX, dhead, .6)
def biy(p): x = A(p); return smin(tube(x, bez((.02, .255, .335), (.2, .235, .36), (.36, .32, .20), 8), .062, .012), ell(x, (.08, .245, .33), (.09, .05, .05)), .03)
put('dede', 'r_kil', lambda p: np.minimum.reduce([biy(p) + .006 * np.sin(p[:, 1] * 90), box(rot(A(p), 'z', -14, (.12, .515, .26)), (.125, .51, .27), (.085, .03, .035), .02), smax(np.abs(ell(p, (0, .42, -.02), (.31, .30, .30))) - .02, np.maximum(p[:, 1] - .5, p[:, 2] + .02), .02)]), '#f4f1ea', 5000, .0105)
put('dede', 'r_goz', lambda p: sph(A(p), (.105, .445, .265), .034), '#1a1210', 500, .008, ((-.2, .38, .2), (.2, .5, .35)))
kas = lambda p: np.minimum(smax(ell(rot(p, 'x', -8, (0, .6, 0)), (0, .60, .02), (.38, .17, .38)), -(p[:, 1] - .565 - p[:, 2] * .03), .03), smax(ell(p, (0, .585, .33), (.23, .045, .17)), -(p[:, 2] - .22), .02)); put('dede', 'r_kasket', kas, lambda p, n: mix(rep('#54606a', p), hexc('#38424a')[None], sst(.1, .3, np.sin(p[:, 0] * 60) * np.sin(p[:, 2] * 60))), 4000, .0115)
def shirt(p): d = ell(p, (0, -.16, .0), (.34, .34, .28)); return np.minimum.reduce([smin(d, cap(p, (-.3, .0, 0), (-.54, -.18, .10), .115, .095), .06), cap(p, (-.54, -.18, .1), (-.59, -.34, .2), .1, .075), smin(d, cap(p, (.3, .02, 0), (.56, .08, .08), .115, .095), .06), cap(p, (.56, .08, .08), (.65, .33, .13), .1, .075), smax(np.abs(ell(p, (0, .13, .02), (.17, .08, .16))) - .02, -9 + p[:, 1] * 0, .01)])
put('dede', 'r_gomlek', shirt, lambda p, n: mix(rep('#e6e0cc', p), hexc('#5d8fc0')[None], sst(.6, .75, np.sin(p[:, 0] * 48))), 7000, .0125, BX, shirt, .6)
vest = lambda p: smax(np.abs(ell(p, (0, -.17, 0), (.365, .36, .305))) - .02, np.maximum(np.maximum(p[:, 1] - .06, -p[:, 1] - .43), np.where(p[:, 2] > 0, .055 + np.maximum(0, p[:, 1] + .2) * .5 - np.abs(p[:, 0]), -9)), .015); put('dede', 'r_yelek', vest, '#6e3b22', 5000, .012, BX, vest, .5)
sal = lambda p: np.minimum(smin(smin(ell(p, (0, -.50, .0), (.33, .2, .27)), cap(p, (-.17, -.55, .02), (-.27, -.82, .10), .19, .10), .1), cap(p, (.17, -.55, .02), (.23, -.86, .0), .19, .10), .1), 9); put('dede', 'r_salvar', lambda p: sal(p) + .008 * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 14), '#2e3a5c', 5000, .0125, BX, sal, .6)
put('dede', 'r_corap', lambda p: np.minimum(cap(p, (-.27, -.84, .1), (-.29, -1.0, .0), .068), cap(p, (.23, -.88, 0), (.21, -1.03, -.12), .068)), lambda p, n: mix(rep('#f2ead8', p), hexc('#c8782a')[None], sst(.3, .5, np.sin(p[:, 1] * 80))), 1500, .011)
put('dede', 'r_lastik', lambda p: np.minimum(smax(ell(p, (-.29, -1.06, .06), (.10, .09, .19)), -(p[:, 1] + 1.12), .02), smax(ell(p, (.21, -1.09, -.06), (.10, .09, .19)), -(p[:, 1] + 1.15), .02)), '#17191c', 2000, .011)
def samo(p): q = p - V(0, -.02, -.50); r = np.hypot(q[:, 0], q[:, 2]); y = q[:, 1]; prof = .20 + .055 * np.sin((y + .28) * 5.6); d = np.maximum(np.abs(y) - .30, r - prof) * .8; d = smin(d, smax(r - .17, np.abs(y - .33) - .04, .01), .02); d = np.minimum(d, tor(q, (0, .27, 0), .225, .025)); d = np.minimum(d, tor(q, (0, -.27, 0), .20, .03)); d = np.minimum(d, tor(A(q), (.29, .08, 0), .07, .022, 'z')); return np.minimum(d, np.minimum(cap(A(q), (.14, -.34, 0), (.17, -.45, 0), .055, .08), box(p, (0, -.05, -.32), (.2, .2, .05), .02)))
put('dede', 'm_semaver', samo, '#f0b040', 6000, .0115); pot = lambda p: np.minimum.reduce([smin(ell(p, (0, .48, -.50), (.17, .13, .17)), tube(p, bez((-.14, .46, -.5), (-.27, .47, -.5), (-.31, .60, -.5)), .045, .022), .03), tor(p, (.19, .49, -.5), .07, .018, 'z'), sph(p, (0, .635, -.5), .035), tor(p, (0, .565, -.5), .11, .016)]); put('dede', 'r_demlik', pot, lambda p, n: mix(rep('#f7f3ea', p), hexc('#2456b8')[None], sst(.02, .0, np.abs(p[:, 1] - .47)) ), 3500, .011)
put('dede', 'f_itis', lambda p: flame((-.17, -.56, -.5), [((-.17, -.85, -.5), (-.15, -1.2, -.52), .10)], .1)(p) if False else np.minimum(flame((-.17, -.56, -.5), [((-.17, -.85, -.5), (-.15, -1.2, -.52), .10)], .1)(p), flame((.17, -.56, -.5), [((.17, -.85, -.5), (.19, -1.2, -.52), .10)], .1)(p)), fgrad(-.5, -1.2, ['#fff0a0', '#ffa51e', '#f0420a']), 2500, .012)
if __name__ == '__main__':
    o = os.path.join(os.environ.get('ADAY_OUT', '.')); os.makedirs(o, exist_ok=True)
    for k, P in S.items(): pack(P, f'{o}/{k}.js', k)
