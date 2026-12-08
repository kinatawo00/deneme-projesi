#!/usr/bin/env python3
"""Dandikfilmler reklam filmi — ses efektleri ve final karışım."""
import subprocess, wave
import numpy as np
from scipy.signal import lfilter, fftconvolve
import mido

SR = 44100; DUR = 101.5; N = int(DUR * SR)
rng = np.random.default_rng(11)
T = lambda d: np.arange(int(d * SR)) / SR

def lp(x, fc, order=2):
    a = np.exp(-2 * np.pi * fc / SR)
    for _ in range(order): x = lfilter([1 - a], [1, -a], x, axis=0)
    return x
def hp(x, fc): return x - lp(x, fc)
def bp(x, lo, hi): return hp(lp(x, hi), lo)
def adsr(n, a=.005, r=.1, hold=None):
    t = np.arange(n) / SR; d = n / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.clip((d - t) / max(r, 1e-4), 0, 1)
    return e
def noise(d): return rng.normal(0, 1, int(d * SR))
def sine(f, d, ph=0):
    t = T(d)
    if callable(f): return np.sin(2 * np.pi * np.cumsum(f(t)) / SR + ph)
    return np.sin(2 * np.pi * f * t + ph)

mix = np.zeros((N, 2))
def put(t, x, g=1.0, pan=0.0):
    if x.ndim == 1:
        l = np.cos((pan + 1) * np.pi / 4) * 1.41; r = np.sin((pan + 1) * np.pi / 4) * 1.41
        x = np.stack([x * l, x * r], 1)
    i = int(t * SR); n = min(len(x), N - i)
    if n > 0: mix[i:i + n] += x[:n] * g

def room(x, mix_=.2, dur=.8):
    n = int(dur * SR); t = np.arange(n) / SR
    ir = rng.normal(0, 1, n) * np.exp(-t * 6 / dur); ir = lp(ir, 4000); ir /= np.sqrt((ir ** 2).sum())
    return x * (1 - mix_) + fftconvolve(x, ir)[: len(x) + n // 2][: len(x)] * mix_ * 1.5

# ------------------------------------------------------------- ses tasarımı
def whoosh(d=.6, up=True, lo=300, hi=4000):
    n = noise(d); t = T(d); k = t / d
    out = np.zeros_like(n)
    # kayan bant geçiren: parça parça
    seg = 24; L = len(n) // seg
    for i in range(seg):
        kk = (i + .5) / seg; f = lo * (hi / lo) ** (kk if up else 1 - kk)
        s_ = slice(i * L, (i + 1) * L + 400)
        out[s_] += bp(n[s_], f * .6, f * 1.4)[: len(out[s_])] * np.hanning(len(out[s_]))
    return out * np.sin(np.pi * k) ** 1.5 * .8

def ding():   # uygulamanın kendi bildirim sesi: 880 + 1320 Hz
    out = np.zeros(int(.6 * SR))
    for f, d0 in ((880, 0), (1320, .13)):
        x = sine(f, .45) * np.exp(-T(.45) * 9) * np.minimum(1, T(.45) / .01)
        i = int(d0 * SR); out[i:i + len(x)] += x
    return out * .5
def buzz():   # telefon titreşimi
    d = .5; t = T(d); x = np.sign(np.sin(2 * np.pi * 150 * t)) * (np.sin(2 * np.pi * 22 * t) > -.2)
    x = lp(x, 900) * adsr(len(t), .01, .05) * ((t < .2) | (t > .3))
    return x * .35
def crunch(d=.9):
    x = np.zeros(int(d * SR))
    for _ in range(26):
        i = rng.integers(0, len(x) - 3000); g = rng.random() ** 2
        b = bp(noise(.05), 1200, 6000) * np.exp(-T(.05) * 80) * g; x[i:i + len(b)] += b
    return x * .5
def orch_sting():
    d = 1.6; t = T(d); x = np.zeros(len(t))
    for f in (73.4, 110, 146.8, 220, 293.6, 440, 587):
        x += np.sign(np.sin(2 * np.pi * f * t * (1 + .002 * rng.normal()))) * .12
    x = lp(x, 2500) * np.exp(-t * 3.5) * np.minimum(1, t / .004)
    x += lp(noise(d), 300) * np.exp(-t * 6) * .8
    return x * .6
def slide_whistle(up=True, d=.7):
    f = lambda t: 500 * (3 ** (t / d if up else 1 - t / d)) * (1 + .02 * np.sin(2 * np.pi * 7 * t))
    return sine(f, d) * adsr(int(d * SR), .03, .1) * .35
def kiss():
    x = bp(noise(.08), 800, 3000) * np.exp(-T(.08) * 60)
    y = sine(lambda t: 900 + 1400 * t / .15, .15) * np.exp(-T(.15) * 25) * .4
    z = np.zeros(int(.9 * SR)); z[:len(x)] += x; z[1500:1500 + len(y)] += y
    for i, f in enumerate((1568, 2093, 2637)):
        c = sine(f, .5) * np.exp(-T(.5) * 7) * .18; j = int((.12 + i * .09) * SR); z[j:j + len(c)] += c
    return z
def snore():
    d = 1.3; t = T(d); x = bp(noise(d), 80, 600) * (np.sin(2 * np.pi * 34 * t) * .5 + .5) * np.sin(np.pi * np.clip(t / .9, 0, 1)) ** 2
    return x * .45
def clink():
    d = 1.2; t = T(d); x = np.zeros(len(t))
    for f, g, dec in ((2630, 1, 5), (3950, .7, 7), (5210, .5, 9), (6770, .3, 12)):
        x += np.sin(2 * np.pi * f * t) * g * np.exp(-t * dec)
    x[: int(.002 * SR)] *= np.linspace(0, 1, int(.002 * SR))
    x2 = np.zeros(len(x)); x2[int(.06 * SR):] = x[: -int(.06 * SR)] * .7
    return (x + x2) * .16
def coin():
    out = np.zeros(int(.5 * SR))
    for i, f in enumerate((988, 1319)):
        d = .08 if i == 0 else .35; t = T(d); x = np.sign(np.sin(2 * np.pi * f * t)) * np.exp(-t * (4 if i else 1)) * .18
        j = int(i * .08 * SR); out[j:j + len(x)] += x
    return out
def win_jingle():
    out = np.zeros(int(1.2 * SR)); notes = [523, 659, 784, 1047, 784, 1047]
    for i, f in enumerate(notes):
        d = .12 if i < 5 else .45; t = T(d); x = np.sign(np.sin(2 * np.pi * f * t)) * .12 * np.exp(-t * 3)
        j = int(i * .11 * SR); out[j:j + len(x)] += x
    return lp(out, 6000)
def scratch():
    d = .5; t = T(d); sp = np.sin(2 * np.pi * 4 * t)
    x = bp(noise(d), 300, 2500) * np.abs(sp) * .5 + sine(lambda tt: 300 + 250 * np.sin(2 * np.pi * 4 * tt), d) * .2 * np.abs(sp)
    return x * adsr(len(t), .01, .05)
def spray():
    d = .45; return hp(noise(d), 3500) * adsr(int(d * SR), .02, .15) * .3
def page():
    d = .25; t = T(d); return bp(noise(d), 1500, 7000) * np.exp(-((t - .08) / .05) ** 2) * .4
def jet(d=3.0):
    t = T(d); n = noise(d); x = np.zeros_like(n); L = len(n) // 30
    for i in range(30):
        k = (i + .5) / 30; f = 300 + 2500 * np.sin(np.pi * k) ** 2; s_ = slice(i * L, (i + 1) * L + 600)
        x[s_] += lp(n[s_], f)[: len(x[s_])] * np.hanning(len(x[s_]))
    whine = sine(lambda tt: 2800 + 600 * np.sin(np.pi * tt / d), d) * .05
    return (x * .6 + whine) * np.sin(np.pi * t / d) ** 2
def water(d):
    n = noise(d); x = bp(n, 400, 5000) * .15
    for _ in range(int(d * 30)):
        i = rng.integers(0, len(x) - 2000); f = 600 + rng.random() * 1500
        b = sine(lambda tt: f * (1 + 3 * tt), .03) * np.exp(-T(.03) * 120) * .2; x[i:i + len(b)] += b
    return x * np.minimum(1, T(d) / .3) * np.clip((d - T(d)) / .3, 0, 1)
def plunk():
    d = .4; t = T(d); x = sine(lambda tt: 1200 * np.exp(-tt * 9) + 300, d) * np.exp(-t * 12) * .4
    x += bp(noise(d), 800, 5000) * np.exp(-((t - .05) / .03) ** 2) * .4
    return x
def sparkle(n=7, base=1568):
    out = np.zeros(int(1.6 * SR)); sc = [1, 1.122, 1.26, 1.498, 1.682, 2, 2.245, 2.52]
    for i in range(n):
        f = base * sc[i % len(sc)]; d = .7; x = sine(f, d) * np.exp(-T(d) * 6) * .12
        j = int(i * .07 * SR); out[j:j + len(x)] += x
    return out
def creak():
    d = 1.1; t = T(d)
    f = lambda tt: 90 + 40 * np.sin(2 * np.pi * 1.3 * tt) + 20 * rng.normal(size=len(tt))
    x = np.sign(sine(f, d)) * .5; x = bp(x, 300, 2500) * np.sin(np.pi * t / d) * .35
    return x
def thud(f0=60):
    d = .5; t = T(d); return sine(lambda tt: f0 + 120 * np.exp(-tt * 30), d) * np.exp(-t * 9) * .9 + lp(noise(d), 500) * np.exp(-t * 25) * .4
def stamp():
    a = thud(80) * .9; b = bp(noise(.2), 200, 2000) * np.exp(-T(.2) * 30) * .5
    a[:len(b)] += b; return a
def alarm(d=1.5):
    t = T(d); f = np.where((t * 2.6) % 1 < .5, 880, 660)
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * .12
    return lp(x, 3000) * adsr(len(t), .01, .2)
def gong():
    d = 3.0; t = T(d); x = np.zeros(len(t))
    for f, g, dec in ((110, 1, 1.2), (164, .6, 1.5), (232, .5, 1.8), (347, .35, 2.2), (521, .25, 3), (733, .15, 4)):
        x += np.sin(2 * np.pi * f * t * (1 + .004 * np.sin(2 * np.pi * 3 * t))) * g * np.exp(-t * dec)
    return x * np.minimum(1, t / .01) * .35
def crickets(d):
    out = np.zeros(int(d * SR))
    for k in range(3):
        f = 4200 + k * 350; per = .9 + k * .23
        for s0 in np.arange(rng.random() * .5, d - .3, per):
            for c in range(3):
                x = sine(f, .035) * np.hanning(int(.035 * SR)) * .05; j = int((s0 + c * .05) * SR); out[j:j + len(x)] += x
    return out
def birds(d):
    out = np.zeros(int(d * SR))
    for s0 in np.arange(.2, d - .4, .55):
        if rng.random() < .35: continue
        f0 = 2400 + rng.random() * 1600; dd = .12 + rng.random() * .1
        x = sine(lambda tt: f0 * (1 + .25 * np.sin(2 * np.pi * 18 * tt)) * (1 + .3 * tt / dd), dd) * np.hanning(int(dd * SR)) * .07
        j = int((s0 + rng.random() * .2) * SR); out[j:j + len(x)] += x
    return out
def steps(t0, t1, rate=2.6, g=.25):
    for k in np.arange(t0, t1, 1 / rate):
        x = lp(noise(.06), 900) * np.exp(-T(.06) * 60) * g; put(k + rng.normal(0, .01), x, 1, rng.uniform(-.4, .4))
def projector(d):
    t = T(d); x = bp(noise(d), 1500, 6000) * (np.sin(2 * np.pi * 24 * t) > .6) * .05 + lp(noise(d), 200) * .05
    return x * np.minimum(1, t / .5) * np.clip((d - t) / .5, 0, 1)
def tea_pour():
    d = 1.4; t = T(d); return bp(noise(d), 600, 3500) * (.6 + .4 * np.sin(2 * np.pi * 9 * t)) * np.sin(np.pi * t / d) * .18
def applause(d=2.2):
    out = np.zeros(int(d * SR))
    for _ in range(int(d * 60)):
        i = rng.integers(0, len(out) - 1500); b = bp(noise(.02), 900, 5000) * np.exp(-T(.02) * 200) * rng.random()
        out[i:i + len(b)] += b
    return out * np.sin(np.pi * np.arange(len(out)) / len(out)) * .35
def city(d):
    t = T(d); return lp(noise(d), 350) * .05 + bp(noise(d), 200, 900) * .02 * (1 + np.sin(2 * np.pi * .3 * t))

# ------------------------------------------------------------- zaman çizelgesi
put(0, crickets(6.0), .9); put(0, city(6.2), .8)
put(5.4, whoosh(.8, True), .5)
put(7.6, buzz(), .8, .2); put(7.75, ding(), .55, .2)
put(9.45, slide_whistle(True, .35), .25, -.2)
put(10.4, applause(.8), .25, .3)
put(11.8, whoosh(.4, False), .35)
put(13.1, ding() * .5, .2, .1)
put(14.7, whoosh(.5, True), .4)
put(15, city(6.0), 1.0); put(15, crickets(6.0), .6); steps(15.1, 20.8, 2.6, .18)
put(20.6, whoosh(.6, True, 200, 2500), .4)
put(21, projector(12), 1.0)
put(23.0, crunch(1.2), .55, .2); put(21.3, crunch(.6), .3, -.2)
put(24.45, orch_sting(), .5)
put(26.0, slide_whistle(True, .5), .3, -.3); put(26.5, slide_whistle(False, .5), .3, -.3)
put(27.5, kiss(), .6, .1)
put(29.0, snore(), .55, .4)
put(30.5, applause(1.8), .55)
put(32.0, sparkle(5, 1047), .5)
put(33.0, whoosh(.5, True), .5)
for i in range(3): put(34.2 + i, coin() * .6, .5, -.2 + i * .2)
put(37.5, stamp(), .75)
# şehir turu
put(39.0, whoosh(.35, True), .45); put(40.5, clink(), .7, .1); put(40.8, applause(.8), .2)
put(42.0, whoosh(.35, False), .45); put(42.3, applause(2.4), .35, .2)
put(45.0, whoosh(.35, True), .45); put(45.2, coin(), .4); put(46.6, win_jingle(), .5)
put(48.0, whoosh(.35, False), .45); put(48.1, scratch(), .45)
put(51.0, whoosh(.35, True), .45); put(51.3, spray(), .55, .2); put(51.9, spray(), .45, .2)
put(54.0, whoosh(.35, False), .45); put(54.4, page(), .6); put(55.2, page(), .5); put(55.6, snore() * .6, .4, -.3)
put(57.0, whoosh(.35, True), .45); put(57.1, jet(3.0), .7)
put(60.0, whoosh(.35, False), .45); put(60, water(3.0), .8, .2); put(60, birds(3.0), .9)
put(61.15, plunk(), .7); put(61.9, sparkle(7, 1568), .6)
# gizli oda
put(63.0, creak(), .7, -.3); steps(63.2, 64.8, 3.0, .2)
put(64.5, sparkle(8, 1175), .55)
# sushi
put(66.0, gong(), .7); put(66.0, thud(50), .8)
put(66.75, stamp(), .5)
put(68.6, whoosh(.4, True), .35); put(68.9, crunch(.5), .4, -.2)
put(70.3, slide_whistle(True, .3), .25, .1)
for t in (70.9, 71.1, 71.3): put(t, sine(2900, .1) * np.exp(-T(.1) * 10) * .25, .7)   # hakem düdüğü
# soygun
steps(72.0, 76.4, 2.2, .12)
put(76.5, whoosh(.6, False, 150, 1500), .35)
put(78.6, whoosh(.3, True), .3)
put(79.6, alarm(1.4), .7)
for t in (80.1, 80.3, 80.5): put(t, sine(2900, .12) * np.exp(-T(.12) * 8) * .3, .7)
# gözlemevi -> Satürn
for i in range(5): put(81.6 + i * .18, bp(noise(.03), 2000, 6000) * np.exp(-T(.03) * 90) * .3, .5)
put(83.2, whoosh(1.0, True, 150, 6000), .6)
put(84.0, sparkle(8, 1397), .45)
# balkon
put(87.0, birds(6.0), 1.0); put(88.4, tea_pour(), .7); put(89.6, clink() * .6, .5)
# kapanış
put(93.55, stamp(), .7); put(93.6, sparkle(8, 1568), .55); put(94.0, ding(), .4)

np.save('/tmp/dkf_sfx.npy', mix.astype(np.float32))

# ------------------------------------------------------------- final karışım
mus = np.load('/tmp/dkf_music.npy').astype(np.float64)
n = min(len(mus), N); out = mus[:n] * .78 + mix[:n] * .95
# yumuşak limiter
out = np.tanh(out * 1.1) / np.tanh(1.1)
out /= np.max(np.abs(out)) / .95
a = (np.clip(out, -1, 1) * 32767).astype(np.int16)
with wave.open('/tmp/dkf_mix.wav', 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes(a.tobytes())
print('ok')
