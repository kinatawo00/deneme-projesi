"""Dipten müziği ve efektleri. Notalar burada, sesler FluidR3_GM (MIT) örneklerinden; gürültü katmanları numpy."""
import numpy as np, subprocess, struct, os, tempfile, sys
from scipy import signal as sg
SR = 44100; SF = '/usr/share/sounds/sf2/FluidR3_GM.sf2'; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../prototip/ses'); os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(4)
def midi(notes, prog, bpm, bank=0, cc=()): # notes: (vuruş, süre, nota, hız)
    ev = [(0, 0, bytes([0xC0 if bank == 0 else 0xC9, prog]))]; ch = 9 if bank else 0
    for c, v in cc: ev.append((0, 1, bytes([0xB0 | ch, c, v])))
    for t, d, n, v in notes: ev += [(round(t * 480), 3, bytes([0x90 | ch, n, int(max(1, min(127, v)))])), (round((t + d) * 480), 2, bytes([0x80 | ch, n, 0]))]
    ev.sort(key=lambda e: e[:2]); o = b'\0\xff\x51\x03' + int(6e7 / bpm).to_bytes(3, 'big'); p = 0
    def vl(x): b = [x & 127]; x >>= 7
    for t, _, m in ev:
        x = t - p; p = t; b = [x & 127]; x >>= 7
        while x: b.append(x & 127 | 128); x >>= 7
        o += bytes(b[::-1]) + m
    o += b'\x83\x60\xff\x2f\0'; return b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(o)) + o
def play(notes, prog, bpm=112, bank=0, rev=.25, cc=()):
    with tempfile.TemporaryDirectory() as d:
        open(d + '/a.mid', 'wb').write(midi(notes, prog, bpm, bank, cc)); subprocess.run(['fluidsynth', '-ni', '-q', '-g', '.7', '-r', str(SR), '-o', f'synth.reverb.level={rev}', '-o', 'synth.reverb.room-size=.55', '-o', 'synth.reverb.damp=.35', '-o', 'synth.chorus.active=0', '-O', 'float', '-T', 'raw', '-F', d + '/a.raw', SF, d + '/a.mid'], check=True, capture_output=True); return np.fromfile(d + '/a.raw', '<f4').reshape(-1, 2)
def fit(a, n): return np.pad(a, ((0, max(0, n - len(a))), (0, 0)))[:n]
def add(*L): n = max(map(len, L)); return sum(fit(a, n) for a in L)
def loop(a, n): # kuyruğu başa sar: dikişsiz döngü
    o = np.zeros((n, 2)); 
    for i in range(0, len(a), n): o += fit(a[i:i + n], n)
    return o
def filt(a, f, t, o=2): return sg.sosfilt(sg.butter(o, f, t, fs=SR, output='sos'), a, axis=0)
def db(x): return 10 ** (x / 20)
def rms(a): return 20 * np.log10(np.sqrt(np.mean(a ** 2)) + 1e-9)
def save(name, a, lv=None, pk=-3, br='112k'):
    a = np.asarray(a, float); a = a[:, None] if a.ndim == 1 else a; ch = a.shape[1]
    if lv is not None: a = a * db(lv - rms(a))
    m = np.abs(a).max(); a = a * min(1, db(pk) / m) if lv is not None else a * db(pk) / m
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, f'{OUT}/{name}.mp3'], input=a.astype('<f4').tobytes(), check=True)
    f = np.abs(np.fft.rfft(a.mean(1))) ** 2; q = np.fft.rfftfreq(len(a), 1 / SR); print(f'{name:9s} {len(a)/SR:5.2f} sn  rms {rms(a):6.1f}  tepe {20*np.log10(np.abs(a).max()):5.1f}  ağırlık merkezi {(f*q).sum()/f.sum():6.0f} Hz')
    return a
def kirp(a, esik=-52): # sessiz kuyruğu at, 60 ms'de kapat
    a = np.c_[a, a] if a.ndim == 1 else a; w = 441; e = np.array([np.abs(a[i:i + w]).max() for i in range(0, len(a), w)]); k = np.nonzero(e > e.max() * db(esik))[0]; n = min(len(a), (k[-1] + 2) * w); a = a[:n].copy(); f = min(n, 2646); a[-f:] *= np.linspace(1, 0, f)[:, None]; return a
def tek(name, a, pk, br='72k'): return save(name, kirp(a).mean(1, keepdims=True), pk=pk, br=br)
def hum(L, dt=.012, dv=6): return [(max(0, t + rng.normal(0, dt)), d, n, v + rng.normal(0, dv)) for t, d, n, v in L]

# ---------------- MÜZİK: re dorian, 32 ölçü (A 16 + B 16), 104 vuruş. Pizzicato + kontrbas + marimba, üstüne klarnet ----------------
BPM, BARS = 104, 32; N = int(round(BARS * 4 * 60 / BPM * SR)); D3 = 50
CH = [('Dm', 38, [62, 65, 69, 72]), ('Dm', 38, [62, 65, 69, 74]), ('G', 43, [59, 62, 67, 71]), ('G', 43, [62, 65, 67, 71]), ('Bb', 46, [58, 62, 65, 70]), ('F', 41, [60, 65, 69, 72]), ('C', 36, [60, 64, 67, 72]), ('A', 45, [61, 64, 67, 69])]
CH = CH + CH[:4] + [('Bb', 46, [58, 62, 65, 69]), ('C', 36, [60, 64, 67, 70]), ('Dm', 38, [62, 65, 69, 72]), ('A', 45, [61, 64, 67, 69])]
# B kısmı: göreli majöre açılır (Bb - F - C - Dm), ikinci yarısı gergin (Eb, A) ve A'ya geri düşer
CHB = [('Bb', 46, [58, 62, 65, 70]), ('F', 41, [57, 60, 65, 69]), ('C', 36, [60, 64, 67, 72]), ('Dm', 38, [62, 65, 69, 74]), ('Bb', 46, [58, 62, 65, 69]), ('F', 41, [57, 60, 65, 72]), ('Gm', 43, [58, 62, 67, 70]), ('A', 45, [57, 61, 64, 69]),
       ('Dm', 38, [57, 62, 65, 69]), ('Am', 45, [57, 60, 64, 69]), ('Eb', 39, [58, 63, 67, 70]), ('Bb', 46, [58, 62, 65, 70]), ('Gm', 43, [58, 62, 67, 74]), ('Eb', 39, [58, 63, 67, 75]), ('A', 45, [57, 61, 64, 67]), ('A', 45, [61, 64, 67, 73])]
CH = CH + CHB
bass, pizz, mar, brush, shaker, strg = [], [], [], [], [], []
for b, (nm, root, vo) in enumerate(CH):
    t = b * 4; fifth = root + 7; nx = CH[(b + 1) % BARS][1]; B = b >= 16; yarim = 24 <= b < 28
    bass += [(t, .9, root, 92), (t + 1.5, .4, root, 70), (t + 2, .9, fifth if fifth < 50 else fifth - 12, 84), (t + 3, .45, root + 12 if root < 41 else root, 72), (t + 3.5, .45, nx + (1 if nx < root else -1), 70)]
    for k, off in enumerate((0, .75, 1.5, 2.5, 3.25) if B else (.5, 1.5, 2.5, 3.5)): pizz += [(t + off, .3, n, 62 + 8 * (k % 2)) for n in vo[:3]]
    pat = [3, 1, 2, 3, 0, 2, 1, 2] if B else [0, 2, 1, 3, 2, 1, 3, 2]; mar += [(t + i * .5, .5, vo[q] + (12 if (b % 4 == 3 and i > 4) else 0), 58 + 14 * (i % 4 == 0) + 6 * (i % 2)) for i, q in enumerate(pat) if not (b % 2 and i in (3,))]
    if yarim: brush += [(t, .2, 36, 70), (t + 3, .2, 38, 36)]; strg += [(t, 3.95, n, 66) for n in vo[:3]]; continue   # nefes: davul çekilir
    brush += [(t, .2, 36, 74), (t + 2, .2, 36, 58), (t + 2.5, .2, 36, 48)] + [(t + q, .2, 38, 44) for q in (1, 3)] + [(t + i * .5 + (.06 if i % 2 else 0), .1, 42, 34 + 12 * (i % 2 == 0)) for i in range(8)]
    shaker += [(t + i * .25, .1, 70, 38 + 20 * (i % 4 == 2)) for i in range(16)] + [(t + 1, .1, 39, 40), (t + 3, .1, 39, 44)] + ([(t + 3 + i * .25, .1, 47 - i, 60 + i * 6) for i in range(4)] if b % 4 == 3 else [])
    strg += [(t, 3.95, n, 58) for n in (vo[0], vo[1], vo[2])]
# ezgi: soru - cevap, iki sekiz ölçülük cümle; ikinci cümle tepeye çıkar
M1 = [(0, .75, 69), (.75, .25, 67), (1, .5, 69), (1.5, 1, 74), (2.5, .5, 72), (3, 1, 69), (4.5, .5, 65), (5, .5, 67), (5.5, .5, 69), (6, 1.5, 62), (8, .75, 67), (8.75, .25, 69), (9, .5, 71), (9.5, 1, 74), (10.5, .5, 71), (11, 1, 67), (12.5, .5, 65), (13, .5, 67), (13.5, .5, 71), (14, 1.5, 67),
      (16, .75, 70), (16.75, .25, 72), (17, .5, 74), (17.5, 1, 77), (18.5, .5, 74), (19, 1, 70), (20, .75, 69), (20.75, .25, 70), (21, .5, 72), (21.5, 1.5, 77), (24, .5, 76), (24.5, .5, 74), (25, .5, 72), (25.5, 1, 67), (27, 1, 72), (28, .5, 73), (28.5, .5, 76), (29, .5, 73), (29.5, 1.5, 69)]
M2 = [(0, .75, 69), (.75, .25, 67), (1, .5, 69), (1.5, 1, 74), (2.5, .5, 77), (3, 1, 76), (4, .5, 74), (4.5, .5, 72), (5, .5, 69), (5.5, 2, 74), (8, .75, 74), (8.75, .25, 76), (9, .5, 77), (9.5, 1, 79), (10.5, .5, 77), (11, 1, 74), (12, .5, 71), (12.5, .5, 74), (13, 2.2, 79),
      (16, .75, 77), (16.75, .25, 76), (17, .5, 74), (17.5, 1, 77), (18.5, .5, 81), (19, 1, 77), (20, .75, 76), (20.75, .25, 74), (21, .5, 72), (21.5, 1.5, 76), (24, .5, 74), (24.5, .5, 77), (25, .5, 74), (25.5, 1, 69), (26.5, .5, 72), (27, 1, 74), (28, .5, 73), (28.5, .5, 69), (29, .5, 73), (29.5, 1.5, 76)]
# B ezgisi: uzun nefesli, sorusu yukarı, cevabı aşağı; son dört ölçü tırmanıp başa bağlanır
M3 = [(0, 2, 74), (2, 1, 77), (3, 1, 74), (4, 1.5, 72), (5.5, .5, 69), (6, 2, 72), (8, 1, 76), (9, .5, 74), (9.5, .5, 72), (10, 2, 79), (12, 2.5, 77), (15, .5, 74), (15.5, .5, 76), (16, 2, 77), (18, 1, 74), (19, 1, 70), (20, 1.5, 69), (21.5, .5, 70), (22, 2, 72), (24, 1, 74), (25, 1, 70), (26, 1, 67), (27, 1, 70), (28, 3.2, 69),
      (33, .5, 62), (33.5, .5, 65), (34, 2, 69), (37, .5, 60), (37.5, .5, 64), (38, 2, 69), (41, .5, 63), (41.5, .5, 67), (42, 2, 70), (45, .5, 65), (45.5, .5, 70), (46, 2, 74), (48, .75, 74), (48.75, .25, 72), (49, 1, 70), (50, 1, 74), (51, 1, 79), (52, .75, 79), (52.75, .25, 77), (53, 1, 75), (54, 1, 79), (55, 1, 82), (56, 1, 81), (57, .5, 79), (57.5, .5, 76), (58, 1, 73), (59, 1, 76), (60, .5, 81), (60.5, .5, 79), (61, .5, 76), (61.5, .5, 73), (62, 1.6, 69)]
mel = [(t, d * .92, n, 84 + 8 * (t % 4 == 0)) for t, d, n in M1] + [(t + 32, d * .92, n, 88 + 8 * (t % 4 == 0)) for t, d, n in M2] + [(t + 64, d * .95, n, 86 + 6 * (t % 4 == 0)) for t, d, n in M3]
def stems():
    base = add(play(hum(bass), 32, BPM) * 1.15, play(hum(pizz, .008), 45, BPM, rev=.4) * .8, play(hum(brush, .006, 4), 40, BPM, bank=1) * .75)
    mari = play(hum(mar, .006), 12, BPM, rev=.45); hi = add(play(hum(shaker, .004, 4), 0, BPM, bank=1, rev=.3) * .7, play(strg, 48, BPM, rev=.6) * .55, play(hum([(t, d, n + 12, v - 22) for t, d, n, v in mel], .005), 11, BPM, rev=.5) * .45)
    lead = add(play(hum(mel, .008, 3), 71, BPM, rev=.5, cc=((1, 18),)) * .8, play(hum([(t, d, n - 12, v - 26) for t, d, n, v in mel], .012), 24, BPM, rev=.4) * .6)
    pad = int(.4 * SR)
    for n, a, lv in (('m_taban', base, -21), ('m_marimba', mari, -26), ('m_ezgi', lead, -23.5), ('m_ust', hi, -25)):
        a = filt(loop(a, N), 40, 'highpass'); a = a if n == 'm_ust' else a.mean(1, keepdims=True); save(n, np.concatenate([a[-pad:], a, a[:pad]]), lv, -2, '88k' if n == 'm_ust' else '64k')
    print('döngü', N / SR, 'sn, pay', pad / SR)

# ---------------- EFEKTLER ----------------
t_ = lambda s: np.arange(int(s * SR)) / SR
def env(n, a, d): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / d)
def noise(s): return rng.normal(0, 1, (int(s * SR), 2))
def brown(s): a = np.cumsum(noise(s), 0); return filt(a, 30, 'highpass') / 30
def sweep(f0, f1, s, k=3): t = t_(s); f = f1 + (f0 - f1) * np.exp(-t * k / s); p = 2 * np.pi * np.cumsum(f) / SR; return np.c_[np.sin(p), np.sin(p)]
def sfx():
    # itiş döngüsü: kahverengi gürültü + derin uğultu + hafif hava; tiz cızırtı yok
    L = int(1.6 * SR); a = filt(filt(brown(2.4), 900, 'lowpass'), 70, 'highpass'); b = filt(noise(2.4), [500, 1900], 'bandpass') * .10; t = t_(2.4); fl = 1 + .16 * np.sin(2 * np.pi * 17.5 * t) + .1 * np.sin(2 * np.pi * 28.75 * t); hum_ = (np.sin(2 * np.pi * 62.5 * t) + .5 * np.sin(2 * np.pi * 125 * t)) * .16
    a = a / np.std(a) * .5; b = b / np.std(b) * .13; j = (a + b) * fl[:, None] + hum_[:, None]; x = int(.8 * SR); w = np.linspace(0, 1, x)[:, None]; j = np.concatenate([j[L:L + x] * np.cos(w * np.pi / 2) + j[:x] * np.sin(w * np.pi / 2), j[x:L]]); j = np.concatenate([j[-8820:], j, j[:8820]]); save('itis', np.tanh(j * .8), -20, -6)
    n = noise(.32); n = filt(n, [180, 1500], 'bandpass') * env(len(n), .004, .055)[:, None]; th = sweep(210, 75, .32, 6) * env(int(.32 * SR), .002, .05)[:, None]; tek('puf', n / np.abs(n).max() * .7 + th * .6, pk=-7) # dokunuş
    n = noise(.4); n = filt(n, [150, 700], 'bandpass') * env(len(n), .003, .07)[:, None]; th = sweep(160, 55, .4, 6) * env(int(.4 * SR), .001, .07)[:, None]; tek('carp', add(n / np.abs(n).max() * .35 + th * .7, play([(0, .2, 41, 70)], 115, 120, rev=.2) * 1.1), pk=-6) # taşa çarpma
    n = noise(.25); n = filt(n, [200, 900], 'bandpass') * env(len(n), .006, .04)[:, None]; tek('kon', n / np.abs(n).max() * .6 + sweep(120, 60, .25) * env(int(.25 * SR), .002, .04)[:, None] * .5, pk=-12)
    for i, q in enumerate([74, 76, 77, 81, 84, 86, 88, 89]): save(f'inci{i}', add(play([(0, .5, q, 92)], 9, 120, rev=.35), play([(0, .4, q - 12, 96)], 12, 120, rev=.3) * 1.2, play([(0, .3, q + 12, 40)], 10, 120, rev=.3) * .3)[:int(1.1 * SR)] * np.linspace(1, 0, int(1.1 * SR))[:, None] ** .6, pk=-9, br='80k')
    fl = filt(noise(.9), [160, 1200], 'bandpass'); e = env(len(fl), .05, .22)[:, None]; tek('fener', add(fl / np.abs(fl).max() * e * .8, play([(.12, .5, 62, 80), (.3, .5, 69, 84), (.48, 1.4, 74, 92), (.48, 1.4, 77, 80)], 12, 104, rev=.5) * 1.3, play([(.48, 1.6, 81, 66)], 11, 104, rev=.6) * .8), pk=-6) # fener yakma
    tek('kil', add(play([(0, .12, 86, 70), (.12, .3, 89, 80)], 45, 104, rev=.4), filt(noise(.3), [900, 3000], 'bandpass') * env(int(.3 * SR), .08, .05)[:, None] * .05), pk=-10) # kıl payı
    b = brown(1.1); b = filt(b, 1100, 'lowpass') * env(len(b), .003, .16)[:, None]; tek('olum', add(b / np.abs(b).max() * .8, sweep(150, 38, .7, 5) * env(int(.7 * SR), .002, .16)[:, None] * .9, play([(.25, .3, 58, 92), (.55, .3, 57, 88), (.85, 1.1, 50, 96)], 58, 104, rev=.4) * .55), pk=-4)
    tek('bos', add(filt(noise(.35), [250, 1100], 'bandpass') * env(int(.35 * SR), .004, .03)[:, None] * .25, play([(0, .15, 50, 60)], 45, 104) * .8), pk=-12)
    tek('tik', play([(0, .2, 76, 60)], 115, 104, rev=.2)[:int(.3 * SR)], pk=-14)
    w = [(0, .4, 62), (.33, .4, 65), (.66, .4, 69), (1, 2.6, 74)]; hs = [(1, 2.6, n) for n in (62, 65, 69)] + [(0, 1, 50), (1, 2.6, 38)]
    tek('bitis', add(play([(t, d, n, 96) for t, d, n in w] + [(1, 2.4, 69, 80)], 56, 118, rev=.5) * .6, play([(t, d, n + 12, 90) for t, d, n in w], 11, 118, rev=.5) * .8, play([(t, d, n, 84) for t, d, n in hs], 48, 118, rev=.5) * .9, play([(t, d, n, 96) for t, d, n in w], 12, 118, rev=.5), play([(1, 1, 49, 74), (0, .2, 36, 90), (1, .3, 36, 100)], 0, 118, bank=1, rev=.4) * .5), pk=-4)
    f = filt(noise(3), [120, 500], 'bandpass'); 
    drip = []; amb = filt(brown(8.4), [60, 420], 'bandpass'); amb = amb / np.std(amb) * .05
    for k in range(5): q = int(rng.uniform(.2, 7) * SR); f0 = rng.uniform(700, 1300); d = sweep(f0, f0 * 1.7, .1, -2) * env(int(.1 * SR), .002, .02)[:, None] * rng.uniform(.05, .12); amb[q:q + len(d)] += d; [amb.__setitem__(slice(q + e, q + e + len(d)), amb[q + e:q + e + len(d)] + d * .35 ** (i + 1)) for i, e in enumerate((7000, 15000))]
    x = int(.8 * SR); L = int(7.6 * SR); w = np.linspace(0, 1, x)[:, None]; amb = np.concatenate([amb[L:L + x] * (1 - w) + amb[:x] * w, amb[x:L]]); amb = np.concatenate([amb[-8820:], amb, amb[:8820]]); save('kuyu', amb, -36, -10, '64k')
def tahta(s, f, d): n = filt(noise(s), [f * .6, f * 2.2], 'bandpass') * env(int(s * SR), .001, d)[:, None]; return n / np.abs(n).max()
def dongu(j, L, x): w = np.linspace(0, 1, x)[:, None]; j = np.concatenate([j[L:L + x] * np.cos(w * np.pi / 2) + j[:x] * np.sin(w * np.pi / 2), j[x:L]]); return np.concatenate([j[-8820:], j, j[:8820]])
def koy(a, b, t): i = int(t * SR); o = np.zeros((max(len(a), i + len(b)), 2)); o[:len(a)] += a; o[i:i + len(b)] += b; return o
def sfx2():
    # tahta: kırılma (üç çıtırtı + gövde), kapak açılış ve kapanış, dal
    k = tahta(.5, 700, .035)
    for q, f, v in ((.035, 1100, .6), (.075, 520, .8), (.14, 900, .35), (.21, 1300, .2)): k = koy(k, tahta(.25, f, .022) * v, q)
    tek('kir', add(k, sweep(170, 70, .4, 6) * env(int(.4 * SR), .001, .06)[:, None] * .8, play([(0, .2, 48, 90)], 115, 120, rev=.3) * 1.2), -5)
    t = t_(.42); gic = np.sin(2 * np.pi * np.cumsum(190 + 90 * t / .42 + 14 * np.sin(2 * np.pi * 31 * t)) / SR) * np.sin(np.pi * t / .42) ** 1.5; gic = filt(np.c_[gic, gic] ** 3, 1600, 'lowpass')
    tek('kapak', koy(gic * .35, tahta(.3, 420, .04) * .9, .02), -9); tek('kapan', add(tahta(.35, 330, .05), sweep(140, 62, .3, 6) * env(int(.3 * SR), .001, .05)[:, None] * .8), -8)
    tek('dal', add(gic * .3, tahta(.25, 260, .03) * .9), -11); t = t_(.5); f = 150 + 190 * (1 - np.exp(-t * 11)) + 26 * np.sin(2 * np.pi * 19 * t) * np.exp(-t * 7); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), .003, .12); w = filt(noise(.5), [300, 1600], 'bandpass') * env(len(t), .05, .09)[:, None]
    tek('firlat', add(np.c_[y, y] * .8, w / np.abs(w).max() * .4, play([(0, .3, 50, 100), (.12, .4, 62, 90)], 45, 120, rev=.4)), -6)
    # kova: boş teneke; su: çarpma ve kabarcık
    tek('kova', add(play([(0, .3, 57, 96), (.07, .3, 62, 50)], 113, 120, rev=.4), tahta(.2, 900, .02) * .25, sweep(210, 120, .2) * env(int(.2 * SR), .001, .03)[:, None] * .4), -9)
    n = noise(.9); n = filt(n, [250, 2200], 'bandpass') * (env(len(n), .008, .10) + .25 * env(len(n), .16, .16))[:, None]; su = n / np.abs(n).max() * .8
    for i in range(9): d = .06; f0 = rng.uniform(260, 620); su = koy(su, sweep(f0, f0 * 1.9, d, -2) * env(int(d * SR), .004, .018)[:, None] * rng.uniform(.12, .3), .16 + i * .07)
    tek('su', add(su, sweep(130, 48, .5, 5) * env(int(.5 * SR), .002, .1)[:, None] * .7), -5)
    # depo azalıyor: iki yumuşak tık; bölüm başı: re - sol - la, pizzicato ve marimba
    tek('az', play([(0, .1, 69, 74), (.22, .1, 65, 74)], 115, 120, rev=.2), -13)
    tek('basla', add(play([(0, .3, 62, 88), (.25, .3, 67, 90), (.5, .8, 69, 98)], 45, 104, rev=.45), play([(0, .3, 50, 80), (.25, .3, 55, 80), (.5, .9, 57, 92), (.5, .9, 74, 60)], 12, 104, rev=.45)), -8)
    # tel: uğultu + çıtırtı döngüsü (uyarıda boğuk, çakınca açık), çakma anı, telde ölüm
    L = int(1.2 * SR); t = t_(1.8); bz = sum(np.sin(2 * np.pi * 50 * k * t + k) / k ** .9 for k in (1, 2, 3, 4, 6, 8, 10)) * (1 + .3 * np.sin(2 * np.pi * 12.5 * t)); cr = filt(noise(1.8) * (rng.random(len(t)) > .9975)[:, None] * 6, [500, 2600], 'bandpass'); save('tel', dongu(np.c_[bz, bz] / np.std(bz) * .3 + cr / np.std(cr) * .16, L, int(.6 * SR)).mean(1, keepdims=True), -20, -5, '64k')
    q = filt(noise(.07), [2000, 4600], 'bandpass') * env(int(.07 * SR), .0008, .009)[:, None]; tek('uyari', q, -9)
    z = filt(noise(.5) * (.4 + .6 * (np.sin(2 * np.pi * 62 * t_(.5)) > 0))[:, None], [260, 2600], 'bandpass') * env(int(.5 * SR), .002, .09)[:, None]; z = z / np.abs(z).max(); tek('cakma', add(z * .7, sweep(240, 70, .3, 5) * env(int(.3 * SR), .001, .06)[:, None]), -8)
    tek('olum_tel', add(z, koy(z * .5, z * .6, .11), sweep(190, 45, .6, 4) * env(int(.6 * SR), .001, .15)[:, None] * .8, play([(.3, .3, 58, 92), (.6, 1, 51, 96)], 58, 104, rev=.4) * .5), -4)
    t = t_(.75); f = 520 * np.exp(-t * 1.9); y = np.sin(2 * np.pi * np.cumsum(f * (1 + .012 * np.sin(2 * np.pi * 7 * t))) / SR) * np.sin(np.pi * np.minimum(1, t / .75)) ** .7; tek('olum_dus', koy(filt(np.c_[y, y] * .35, 1500, 'lowpass'), sweep(120, 40, .5, 5) * env(int(.5 * SR), .001, .12)[:, None], .7), -6)
    # hava akımı döngüsü; bitiş çanı
    L = int(2.6 * SR); h = filt(brown(3.4), [140, 900], 'bandpass'); t = t_(3.4); h = h / np.std(h) * (1 + .22 * np.sin(2 * np.pi * t / 1.3))[:, None]; save('hava', dongu(h, L, int(.8 * SR)).mean(1, keepdims=True), -22, -7, '56k')
    b = add(play([(0, 5, 50, 118)], 14, 60, rev=.7), play([(0, 5, 62, 70)], 14, 60, rev=.7) * .6, play([(0, 1, 38, 90)], 117, 60, rev=.5) * .5)[:int(4.2 * SR)]; b *= np.linspace(1, 0, len(b))[:, None] ** .8; tek('dong', b, -4, '80k')
def surtme(): # taş üstünde kayan pul: boğuk gövde + art arda pul tıkırtısı, yavaşlayarak biter
    D = 1.7; t = t_(D); z = np.sin(np.pi * np.minimum(1, t / D)) ** .6; r = filt(brown(D), [70, 420], 'bandpass')[:len(t)]; y = r / np.std(r) * .22 * (z * (1 + .5 * np.sin(2 * np.pi * np.cumsum(17 - 7 * t / D) / SR)))[:, None]; q = .04
    while q < D - .12: y = koy(y, tahta(.09, rng.uniform(620, 1150), .008) * .34 * np.sin(np.pi * q / D), q); q += .05 + .035 * q / D + rng.uniform(0, .012)
    tek('surtme', y, -9)
if len(sys.argv) < 2 or sys.argv[1] == 'm': stems()
if len(sys.argv) < 2 or sys.argv[1] == 's': sfx()
if len(sys.argv) < 2 or sys.argv[1] in ('s', 's2'): sfx2()
if len(sys.argv) < 2 or sys.argv[1] in ('s', 's3'): surtme()
