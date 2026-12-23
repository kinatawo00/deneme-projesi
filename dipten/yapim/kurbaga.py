from sdf import *; import os
G, GD, GL, BEL, OR = hexc('#58b31c'), hexc('#2c7a1e'), hexc('#93d62c'), hexc('#fdeeb0'), hexc('#ff8a14')
EYE = .30, .60, .13
def body(p, groove=True):
    x = np.c_[np.abs(p[:, 0]), p[:, 1:]]
    d = ell(p, (0, -.17, 0), (.41, .43, .36)); d = smin(d, ell(p, (0, .26, .03), (.60, .345, .47)), .16)
    d = smin(d, sph(x, EYE, .205), .07); d = smin(d, ell(x, (.40, .13, .22), (.2, .15, .2)), .1)      # göz çukuru, yanak
    if groove: d = smax(d, -poly(x, SMILE, .019), .02)  # gülüş
    return d
def surf(x, y): # öne doğru yüzey
    z = np.linspace(.8, 0, 1600); d = body(np.c_[np.full(1600, x), np.full(1600, y), z], False); return z[np.argmax(d < 0)]
SMILE = [(x, .088 + x * x * .62, surf(x, .088 + x * x * .62) + .002) for x in np.linspace(0, .47, 14)]
def cbody(p, n):
    x = np.abs(p[:, 0]); c = mix(np.repeat(G[None], len(p), 0), GL[None], sst(.1, .7, p[:, 1]) * sst(-.2, .8, n[:, 1]) * .8)
    c = mix(c, GD[None], sst(.05, -.35, p[:, 2]) * .75)
    b = np.maximum(sst(.05, -.05, np.hypot(x / .33, (p[:, 1] + .22) / .36) - 1) * sst(.0, .16, p[:, 2]), sst(.02, -.03, p[:, 1] - .088 - x * x * .62) * sst(-.04, .05, p[:, 1] + .02) * sst(.12, .3, p[:, 2]))
    c = mix(c, BEL[None], b)
    for sx, sy, sz, r in [(.0, .6, -.1, .09), (-.17, .57, -.28, .07), (.2, .55, -.3, .08), (.44, .42, -.18, .07), (-.46, .4, -.14, .08), (-.05, .4, -.44, .1), (.12, .555, .1, .045), (-.13, .53, .27, .06), (.04, .585, .2, .05), (.10, .50, .33, .035), (-.02, .47, .38, .03)]: c = mix(c, GD[None], sst(r, r * .7, np.linalg.norm(p - V(sx, sy, sz), axis=1)) * .85)
    c = mix(c, hexc('#ff9a7a')[None], sst(.13, .02, np.hypot(x - .43, p[:, 1] - .10)) * sst(.1, .25, p[:, 2]) * .55)
    m = poly(np.c_[x, p[:, 1:]], SMILE, .019); return mix(c, hexc('#24401a')[None], sst(.014, .0, m))
# --- uzuvlar: eklem noktası orijinde, aşağı sarkar ---
thigh = lambda p: smin(ell(p, (0, -.10, 0), (.135, .19, .15)), sph(p, (0, -.27, 0), .085), .06)
def shin(p):
    d = cap(p, (0, 0, 0), (0, -.24, -.01), .082, .055); d = smin(d, ell(p, (0, -.275, .05), (.075, .045, .11)), .05)
    for a in (-32, 0, 32): s, k = np.sin(np.radians(a)), np.cos(np.radians(a)); e = (s * .27, -.285, .06 + k * .20); d = smin(d, cap(p, (0, -.28, .06), e, .035, .028), .04); d = smin(d, sph(p, e, .047), .02)
    q = p - V(0, -.288, .06); fan = np.maximum(np.hypot(q[:, 0], q[:, 2]) - .2, np.maximum(np.abs(q[:, 1]) - .012, np.abs(q[:, 0]) * .8 - q[:, 2] - .02)); return smin(d, fan, .025)
upper = lambda p: cap(p, (0, 0, 0), (0, -.2, 0), .078, .06)
def fore(p):
    d = cap(p, (0, 0, 0), (0, -.17, .0), .06, .05); d = smin(d, ell(p, (0, -.2, .01), (.07, .055, .05)), .03)
    for a in (-38, 0, 38): s, k = np.sin(np.radians(a)), np.cos(np.radians(a)); e = (s * .12, -.21 - k * .1, .02); d = smin(d, cap(p, (0, -.21, .01), e, .026), .025); d = smin(d, sph(p, e, .04), .015)
    return d
def limb(tip):
    def f(p, n): c = np.repeat(G[None], len(p), 0); c = mix(c, GD[None], sst(.0, -.1, p[:, 2]) * .5); return mix(c, OR[None], sst(*tip, p[:, 1]))
    return f
# --- sırt takımı ---
def pack_(p):
    x = np.c_[np.abs(p[:, 0]), p[:, 1:]]; d = cap(x, (.2, .12, -.5), (.2, -.3, -.5), .165); d = np.minimum(d, box(p, (0, -.08, -.42), (.2, .2, .1), .05)); return d
def trim(p):
    x = np.c_[np.abs(p[:, 0]), p[:, 1:]]; d = tor(x, (.2, .06, -.5), .165, .024); d = np.minimum(d, tor(x, (.2, -.26, -.5), .165, .024)); d = np.minimum(d, cyl(x, (.2, .3, -.5), .045, .05)); d = np.minimum(d, sph(x, (.2, .37, -.5), .058))
    q = x - V(.2, -.5, -.5); r = np.hypot(q[:, 0], q[:, 2]); noz = np.maximum(np.abs(r - (.10 - q[:, 1] * .42)) - .02, np.abs(q[:, 1]) - .1); d = np.minimum(d, noz); return np.minimum(d, tor(x, (.2, -.6, -.5), .142, .024))
def strap(p):
    x = np.c_[np.abs(p[:, 0]), p[:, 1:]]; b = body(p); y = np.abs(x[:, 0] - .245 - .06 * np.sin(p[:, 1] * 5)) - .042; d = smax(np.abs(b - .012) - .016, np.maximum(y, np.maximum(p[:, 1] - .02, -p[:, 1] - .42)), .012)
    belt = smax(np.abs(b - .012) - .018, np.abs(p[:, 1] + .36) - .045, .012); return np.minimum(d, belt)
buckle = lambda p: smax(np.abs(body(p) - .03) - .022, box(p, (0, -.36, .36), (.085, .07, .2), .03), .012)
def full(p): return np.minimum.reduce([body(p), pack_(p), trim(p), strap(p)])
AO = full
def sc(p):
    w = .005 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 5 + p[:, 1] * 60); d = 9
    for y, r, t in ((.005, .0, .062), (-.075, .015, .055)): q = p - V(0, y, .02) - np.c_[p[:, 0] * 0, -p[:, 2] * .16, p[:, 0] * 0]; e = np.hypot(q[:, 0] / (.43 + r), q[:, 2] / (.405 + r)); k = (np.hypot((e - 1) * .42, q[:, 1]) - t - w) * .8; d = k if np.isscalar(d) else smin(d, k, .006)
    d = smin(d, ell(p, (.21, -.09, .41), (.085, .075, .07)), .02); d = smin(d, box(rot(p, 'z', 18, (.21, -.09, .41)), (.17, -.24, .43), (.055, .13, .018), .018), .02); return smin(d, box(rot(p, 'z', -14, (.21, -.09, .41)), (.27, -.2, .43), (.05, .1, .018), .018), .02)
def cscarf(p, n): return np.repeat(hexc('#2450c8')[None], len(p), 0)
P = {}
P['body'] = mesh(body, (-.75, -.7, -.6), (.75, .9, .68), .0125, 9000, cbody, AO)
P['thigh'] = mesh(thigh, (-.25, -.45, -.25), (.25, .2, .25), .0125, 700, limb((-2, -3)), thigh, .5)
P['shin'] = mesh(shin, (-.3, -.45, -.2), (.3, .16, .42), .009, 1500, limb((-.17, -.25)), shin, .6)
P['upper'] = mesh(upper, (-.15, -.35, -.15), (.15, .15, .15), .0125, 400, limb((-2, -3)))
P['fore'] = mesh(fore, (-.25, -.42, -.15), (.25, .12, .2), .009, 1200, limb((-.13, -.2)), fore, .6)
P['strap'] = mesh(strap, (-.6, -.5, -.6), (.6, .1, .6), .0125, 3000, '#6b3a1e', full, .5)
P['metal'] = join(mesh(trim, (-.45, -.7, -.75), (.45, .5, -.25), .0095, 3600, '#f0b040', AO, .8), mesh(buckle, (-.15, -.48, .2), (.15, -.24, .5), .009, 500, '#f0b040'))
P['tank'] = mesh(pack_, (-.45, -.55, -.75), (.45, .4, -.25), .0125, 1600, '#d6703a', AO, .9)
P['scarf'] = mesh(sc, (-.6, -.45, -.6), (.6, .2, .6), .0115, 3000, cscarf, full, .4)
pack(P, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../prototip/model/kurbaga.js'), 'kurbaga')
