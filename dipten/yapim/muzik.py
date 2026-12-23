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
    a = np.asarray(a); a = np.c_[a, a] if a.ndim == 1 else a
    if lv is not None: a = a * db(lv - rms(a))
    m = np.abs(a).max(); a = a * min(1, db(pk) / m) if lv is not None else a * db(pk) / m
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, f'{OUT}/{name}.mp3'], input=a.astype('<f4').tobytes(), check=True)
    f = np.abs(np.fft.rfft(a.mean(1))) ** 2; q = np.fft.rfftfreq(len(a), 1 / SR); print(f'{name:9s} {len(a)/SR:5.2f} sn  rms {rms(a):6.1f}  tepe {20*np.log10(np.abs(a).max()):5.1f}  ağırlık merkezi {(f*q).sum()/f.sum():6.0f} Hz')
    return a
def hum(L, dt=.012, dv=6): return [(max(0, t + rng.normal(0, dt)), d, n, v + rng.normal(0, dv)) for t, d, n, v in L]

# ---------------- MÜZİK: re dorian, 16 ölçü, 104 vuruş. Pizzicato + kontrbas + marimba, üstüne klarnet ----------------
BPM, BARS = 104, 16; N = int(round(BARS * 4 * 60 / BPM * SR)); D3 = 50
CH = [('Dm', 38, [62, 65, 69, 72]), ('Dm', 38, [62, 65, 69, 74]), ('G', 43, [59, 62, 67, 71]), ('G', 43, [62, 65, 67, 71]), ('Bb', 46, [58, 62, 65, 70]), ('F', 41, [60, 65, 69, 72]), ('C', 36, [60, 64, 67, 72]), ('A', 45, [61, 64, 67, 69])]
CH = CH + CH[:4] + [('Bb', 46, [58, 62, 65, 69]), ('C', 36, [60, 64, 67, 70]), ('Dm', 38, [62, 65, 69, 72]), ('A', 45, [61, 64, 67, 69])]
bass, pizz, mar, brush, shaker, strg = [], [], [], [], [], []
for b, (nm, root, vo) in enumerate(CH):
    t = b * 4; fifth = root + 7; nx = CH[(b + 1) % 16][1]
    bass += [(t, .9, root, 92), (t + 1.5, .4, root, 70), (t + 2, .9, fifth if fifth < 50 else fifth - 12, 84), (t + 3, .45, root + 12 if root < 41 else root, 72), (t + 3.5, .45, nx + (1 if nx < root else -1), 70)]
    for k, off in enumerate((.5, 1.5, 2.5, 3.5)): pizz += [(t + off, .3, n, 62 + 8 * (k % 2)) for n in vo[:3]]
    pat = [0, 2, 1, 3, 2, 1, 3, 2]; mar += [(t + i * .5, .5, vo[q] + (12 if (b % 4 == 3 and i > 4) else 0), 58 + 14 * (i % 4 == 0) + 6 * (i % 2)) for i, q in enumerate(pat) if not (b % 2 and i in (3,))]
    brush += [(t, .2, 36, 74), (t + 2, .2, 36, 58), (t + 2.5, .2, 36, 48)] + [(t + q, .2, 38, 44) for q in (1, 3)] + [(t + i * .5 + (.06 if i % 2 else 0), .1, 42, 34 + 12 * (i % 2 == 0)) for i in range(8)]
    shaker += [(t + i * .25, .1, 70, 38 + 20 * (i % 4 == 2)) for i in range(16)] + [(t + 1, .1, 39, 40), (t + 3, .1, 39, 44)] + ([(t + 3 + i * .25, .1, 47 - i, 60 + i * 6) for i in range(4)] if b % 4 == 3 else [])
    strg += [(t, 3.95, n, 58) for n in (vo[0], vo[1], vo[2])]
# ezgi: soru - cevap, iki sekiz ölçülük cümle; ikinci cümle tepeye çıkar
M1 = [(0, .75, 69), (.75, .25, 67), (1, .5, 69), (1.5, 1, 74), (2.5, .5, 72), (3, 1, 69), (4.5, .5, 65), (5, .5, 67), (5.5, .5, 69), (6, 1.5, 62), (8, .75, 67), (8.75, .25, 69), (9, .5, 71), (9.5, 1, 74), (10.5, .5, 71), (11, 1, 67), (12.5, .5, 65), (13, .5, 67), (13.5, .5, 71), (14, 1.5, 67),
      (16, .75, 70), (16.75, .25, 72), (17, .5, 74), (17.5, 1, 77), (18.5, .5, 74), (19, 1, 70), (20, .75, 69), (20.75, .25, 70), (21, .5, 72), (21.5, 1.5, 77), (24, .5, 76), (24.5, .5, 74), (25, .5, 72), (25.5, 1, 67), (27, 1, 72), (28, .5, 73), (28.5, .5, 76), (29, .5, 73), (29.5, 1.5, 69)]
M2 = [(0, .75, 69), (.75, .25, 67), (1, .5, 69), (1.5, 1, 74), (2.5, .5, 77), (3, 1, 76), (4, .5, 74), (4.5, .5, 72), (5, .5, 69), (5.5, 2, 74), (8, .75, 74), (8.75, .25, 76), (9, .5, 77), (9.5, 1, 79), (10.5, .5, 77), (11, 1, 74), (12, .5, 71), (12.5, .5, 74), (13, 2.2, 79),
      (16, .75, 77), (16.75, .25, 76), (17, .5, 74), (17.5, 1, 77), (18.5, .5, 81), (19, 1, 77), (20, .75, 76), (20.75, .25, 74), (21, .5, 72), (21.5, 1.5, 76), (24, .5, 74), (24.5, .5, 77), (25, .5, 74), (25.5, 1, 69), (26.5, .5, 72), (27, 1, 74), (28, .5, 73), (28.5, .5, 69), (29, .5, 73), (29.5, 1.5, 76)]
mel = [(t, d * .92, n, 84 + 8 * (t % 4 == 0)) for t, d, n in M1] + [(t + 32, d * .92, n, 88 + 8 * (t % 4 == 0)) for t, d, n in M2]
def stems():
    base = add(play(hum(bass), 32, BPM) * 1.15, play(hum(pizz, .008), 45, BPM, rev=.4) * .8, play(hum(brush, .006, 4), 40, BPM, bank=1) * .75)
    mari = play(hum(mar, .006), 12, BPM, rev=.45); hi = add(play(hum(shaker, .004, 4), 0, BPM, bank=1, rev=.3) * .7, play(strg, 48, BPM, rev=.6) * .55, play(hum([(t, d, n + 12, v - 22) for t, d, n, v in mel], .005), 11, BPM, rev=.5) * .45)
    lead = add(play(hum(mel, .008, 3), 71, BPM, rev=.5, cc=((1, 18),)) * .8, play(hum([(t, d, n - 12, v - 26) for t, d, n, v in mel], .012), 24, BPM, rev=.4) * .6)
    pad = int(.4 * SR)
    for n, a, lv in (('m_taban', base, -21), ('m_marimba', mari, -26), ('m_ezgi', lead, -23.5), ('m_ust', hi, -25)):
        a = filt(loop(a, N), 40, 'highpass'); save(n, np.concatenate([a[-pad:], a, a[:pad]]), lv, -2, '96k')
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
    n = noise(.32); n = filt(n, [180, 1500], 'bandpass') * env(len(n), .004, .055)[:, None]; th = sweep(210, 75, .32, 6) * env(int(.32 * SR), .002, .05)[:, None]; save('puf', n / np.abs(n).max() * .7 + th * .6, pk=-7) # dokunuş
    n = noise(.4); n = filt(n, [150, 700], 'bandpass') * env(len(n), .003, .07)[:, None]; th = sweep(160, 55, .4, 6) * env(int(.4 * SR), .001, .07)[:, None]; save('carp', add(n / np.abs(n).max() * .35 + th * .7, play([(0, .2, 41, 70)], 115, 120, rev=.2) * 1.1), pk=-6) # taşa çarpma
    n = noise(.25); n = filt(n, [200, 900], 'bandpass') * env(len(n), .006, .04)[:, None]; save('kon', n / np.abs(n).max() * .6 + sweep(120, 60, .25) * env(int(.25 * SR), .002, .04)[:, None] * .5, pk=-12)
    for i, q in enumerate([74, 76, 77, 81, 84, 86, 88, 89]): save(f'inci{i}', add(play([(0, .5, q, 92)], 9, 120, rev=.35), play([(0, .4, q - 12, 96)], 12, 120, rev=.3) * 1.2, play([(0, .3, q + 12, 40)], 10, 120, rev=.3) * .3)[:int(1.1 * SR)] * np.linspace(1, 0, int(1.1 * SR))[:, None] ** .6, pk=-9, br='80k')
    fl = filt(noise(.9), [160, 1200], 'bandpass'); e = env(len(fl), .05, .22)[:, None]; save('fener', add(fl / np.abs(fl).max() * e * .8, play([(.12, .5, 62, 80), (.3, .5, 69, 84), (.48, 1.4, 74, 92), (.48, 1.4, 77, 80)], 12, 104, rev=.5) * 1.3, play([(.48, 1.6, 81, 66)], 11, 104, rev=.6) * .8), pk=-6) # fener yakma
    save('kil', add(play([(0, .12, 86, 70), (.12, .3, 89, 80)], 45, 104, rev=.4), filt(noise(.3), [900, 3000], 'bandpass') * env(int(.3 * SR), .08, .05)[:, None] * .05), pk=-10) # kıl payı
    b = brown(1.1); b = filt(b, 1100, 'lowpass') * env(len(b), .003, .16)[:, None]; save('olum', add(b / np.abs(b).max() * .8, sweep(150, 38, .7, 5) * env(int(.7 * SR), .002, .16)[:, None] * .9, play([(.25, .3, 58, 92), (.55, .3, 57, 88), (.85, 1.1, 50, 96)], 58, 104, rev=.4) * .55), pk=-4)
    save('bos', add(filt(noise(.35), [250, 1100], 'bandpass') * env(int(.35 * SR), .004, .03)[:, None] * .25, play([(0, .15, 50, 60)], 45, 104) * .8), pk=-12)
    save('tik', play([(0, .2, 76, 60)], 115, 104, rev=.2)[:int(.3 * SR)], pk=-14)
    w = [(0, .4, 62), (.33, .4, 65), (.66, .4, 69), (1, 2.6, 74)]; hs = [(1, 2.6, n) for n in (62, 65, 69)] + [(0, 1, 50), (1, 2.6, 38)]
    save('bitis', add(play([(t, d, n, 96) for t, d, n in w] + [(1, 2.4, 69, 80)], 56, 118, rev=.5) * .6, play([(t, d, n + 12, 90) for t, d, n in w], 11, 118, rev=.5) * .8, play([(t, d, n, 84) for t, d, n in hs], 48, 118, rev=.5) * .9, play([(t, d, n, 96) for t, d, n in w], 12, 118, rev=.5), play([(1, 1, 49, 74), (0, .2, 36, 90), (1, .3, 36, 100)], 0, 118, bank=1, rev=.4) * .5), pk=-4)
    f = filt(noise(3), [120, 500], 'bandpass'); 
    drip = []; amb = filt(brown(8.4), [60, 420], 'bandpass'); amb = amb / np.std(amb) * .05
    for k in range(5): q = int(rng.uniform(.2, 7) * SR); f0 = rng.uniform(700, 1300); d = sweep(f0, f0 * 1.7, .1, -2) * env(int(.1 * SR), .002, .02)[:, None] * rng.uniform(.05, .12); amb[q:q + len(d)] += d; [amb.__setitem__(slice(q + e, q + e + len(d)), amb[q + e:q + e + len(d)] + d * .35 ** (i + 1)) for i, e in enumerate((7000, 15000))]
    x = int(.8 * SR); L = int(7.6 * SR); w = np.linspace(0, 1, x)[:, None]; amb = np.concatenate([amb[L:L + x] * (1 - w) + amb[:x] * w, amb[x:L]]); amb = np.concatenate([amb[-8820:], amb, amb[:8820]]); save('kuyu', amb, -36, -10, '64k')
if len(sys.argv) < 2 or sys.argv[1] == 'm': stems()
if len(sys.argv) < 2 or sys.argv[1] == 's': sfx()
