#!/usr/bin/env python3
"""Uygulama ikonlarını matematikle çizer. Yalnızca standart kitaplık kullanır.

Ön plan, Android'in 66/108 dairesel güvenli alanına sığar; arka plan tam taşmalıdır."""
import math, os, struct, zlib
from concurrent.futures import ProcessPoolExecutor

RES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'android', 'res')
DENS = [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]


def lerp(a, b, t): return a + (b - a) * t
def clamp(v, a=0.0, b=1.0): return a if v < a else b if v > b else v
def smooth(a, b, v): t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t)
def mix(a, b, t): return tuple(lerp(x, y, t) for x, y in zip(a, b))
def ramp(stops, t):
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1: return mix(c0, c1, clamp((t - t0) / (t1 - t0)))
    return stops[-1][1]


GOLD = [(0, (255, 246, 214)), (.38, (250, 196, 104)), (.72, (196, 116, 44)), (1, (104, 52, 20))]
NIGHT = [(0, (22, 20, 46)), (.42, (74, 28, 52)), (.75, (176, 62, 30)), (1, (246, 142, 54))]


def poly(x, y, pts):
    """Çokgene işaretli uzaklık (içeride negatif)."""
    d, s, n = 1e9, 1, len(pts)
    for i in range(n):
        (ax, ay), (bx, by) = pts[i], pts[i - 1]
        ex, ey, wx, wy = bx - ax, by - ay, x - ax, y - ay
        t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)); dx, dy = wx - ex * t, wy - ey * t
        d = min(d, dx * dx + dy * dy)
        c1, c2, c3 = y >= ay, y < by, ex * wy > ey * wx
        if (c1 and c2 and c3) or not (c1 or c2 or c3): s = -s
    return s * math.sqrt(d)


WING = [(0, -.42), (.60, .17), (.42, .22), (0, -.13), (-.42, .22), (-.60, .17)]
COLLAR = [(0, -.02), (.37, .32), (.235, .345), (0, .15), (-.235, .345), (-.37, .32)]
GEM = [(0, -.735), (.105, -.575), (0, -.415), (-.105, -.575)]


def background(u, v):
    """u, v: -1..1, tam taşmalı."""
    r = math.hypot(u, v)
    c = ramp(NIGHT, clamp(v * .5 + .5))
    g = math.exp(-((u * 1.25) ** 2 + (v - .34) ** 2) * 3.2)
    c = mix(c, (255, 176, 88), g * .62)
    a = math.atan2(u, -(v - .5)); ray = (.5 + .5 * math.cos(a * 18)) ** 3 * math.exp(-abs(v - .5) * 1.1) * .16
    c = mix(c, (255, 214, 150), ray)
    return mix(c, (10, 5, 10), smooth(.62, 1.45, r) * .72)


def emblem(u, v):
    """Madalyon. u, v: güvenli daire içinde -1..1. (r, g, b, a) döner."""
    px = .012; r = math.hypot(u, v); out = (0, 0, 0); al = 0.0

    def over(c, a):
        nonlocal out, al
        if a <= 0: return
        na = a + al * (1 - a); out = tuple((x * a + y * al * (1 - a)) / na for x, y in zip(c, out)); al = na

    # halka: dış çap 0.93, orta 0.84
    d = abs(r - .84) - .085
    inner = clamp((.80 - r) / px)
    if inner: over(mix((20, 11, 24), (96, 32, 26), clamp(v * .6 + .42)), inner * .62)
    a = clamp(.5 - d / px)
    if a:
        lit = .5 - .5 * (u * -.55 + v * .84) / max(r, .01) * (1 if r > .84 else -1) * (abs(r - .84) / .085)
        c = ramp(GOLD, clamp(.18 + (1 - lit) * .72)); ang = math.atan2(v, u)
        c = mix(c, (255, 250, 228), (.5 + .5 * math.cos(ang + 2.25)) ** 14 * .85); over(c, a)
        k = (ang / (2 * math.pi) * 24) % 1; over((92, 44, 16), clamp(.5 - (math.hypot((k - .5) * .22, r - .84) - .018) / px) * .85)
    over((58, 26, 10), clamp(.5 - (abs(r - .755) - .008) / px))

    # ikiz alev ve orta iz
    for ox, ln, w in ((-.125, .40, .070), (.125, .40, .070), (0, .30, .030)):
        t = (v - .27) / ln
        if 0 < t < 1:
            ww = w * (1 - t) ** .75 * (1 + .25 * math.sin(t * 9)); q = abs(u - ox) / ww if ww > .001 else 9
            if q < 1.7: over(ramp([(0, (255, 255, 240)), (.35, (255, 214, 110)), (.75, (255, 118, 40)), (1, (214, 44, 24))], clamp(t * .75 + q * .35)), clamp((1.7 - q) * 1.4) * (1 - t * t) * (.75 if ox == 0 else 1))

    # kanat gölgesi, kanat, yaka
    over((12, 5, 6), clamp(.5 - poly(u, v - .045, WING) / .06) * .55)
    d = poly(u, v, WING); a = clamp(.5 - d / px)
    if a:
        side = 0.0 if u < 0 else .17; edge = smooth(-.05, 0, d); c = ramp(GOLD, clamp((v + .42) / .64 * .62 + side + abs(u) * .12))
        c = mix(c, (255, 252, 232) if v < abs(u) * .98 - .30 else (92, 44, 16), edge * .75)
        k = abs((abs(u) * 5.2 + v * 1.2) % 1 - .5); c = mix(c, (120, 62, 24), clamp((.09 - k) * 9) * smooth(.10, .2, abs(u)) * .55); over(c, a)
    d = poly(u, v, COLLAR); a = clamp(.5 - d / px)
    if a:
        c = ramp([(0, (206, 134, 62)), (1, (82, 38, 14))], clamp((v + .02) / .36 + (.18 if u > 0 else 0))); over(mix(c, (255, 214, 140), smooth(-.022, 0, d) * (.8 if v < abs(u) * .92 + .03 else .1)), a)

    # kehribar elması
    g = math.exp(-(u * u + (v + .575) ** 2) * 46); over((255, 190, 90), g * .62)
    d = poly(u, v, GEM); a = clamp(.5 - d / px)
    if a:
        c = (255, 244, 200) if u < 0 and v < -.575 else (255, 206, 104) if v < -.575 else (255, 170, 56) if u < 0 else (222, 104, 22)
        over(mix(c, (255, 255, 240), smooth(-.02, 0, d) * .6), a)
    return out + (al,)


def pixel(kind, u, v):
    if kind == 'bg': return background(u, v) + (1.0,)
    if kind == 'fg':
        e = emblem(u / .66 * 1.03, v / .66 * 1.03); return e
    c = background(u * .9, v * .9); e = emblem(u / .93, v / .93); c = mix(c, e[:3], e[3])
    r = math.hypot(u, v)
    if kind == 'round': return c + (clamp((.985 - r) / .02),)
    q = .30; dx, dy = max(abs(u) - (.94 - q), 0), max(abs(v) - (.94 - q), 0); return c + (clamp((q - math.hypot(dx, dy)) / .02),)


def render(job):
    kind, size, path = job; raw = bytearray(); SS = 2 if size > 100 else 3
    for y in range(size):
        raw.append(0)
        for x in range(size):
            R = G = B = A = 0.0
            for j in range(SS):
                for i in range(SS):
                    r, g, b, a = pixel(kind, ((x + (i + .5) / SS) / size) * 2 - 1, ((y + (j + .5) / SS) / size) * 2 - 1); R += r * a; G += g * a; B += b * a; A += a
            if A > 0: raw += bytes((int(clamp(R / A, 0, 255)), int(clamp(G / A, 0, 255)), int(clamp(B / A, 0, 255)), int(A / (SS * SS) * 255 + .5)))
            else: raw += b'\0\0\0\0'
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f: f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b''))
    return path


def main():
    jobs = []
    for d, s in DENS:
        p = lambda n: os.path.join(RES, 'mipmap-' + d, n + '.png')
        jobs += [('square', s, p('ic_launcher')), ('round', s, p('ic_launcher_round')), ('bg', s * 9 // 4, p('ic_launcher_background')), ('fg', s * 9 // 4, p('ic_launcher_foreground'))]
    with ProcessPoolExecutor() as ex: n = len(list(ex.map(render, sorted(jobs, key=lambda j: -j[1]))))
    print(n, 'ikon üretildi')


if __name__ == '__main__': main()
