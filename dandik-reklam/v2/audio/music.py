#!/usr/bin/env python3
"""Dandikfilmler reklam filmi — lo-fi / chiptune müzik.
80 BPM, bir ölçü = 3 sn. Her enstrüman ayrı MIDI olarak yazılır, FluidSynth
(FluidR3 GM) ile çalınır, sonra numpy ile lo-fi işlenip karıştırılır."""
import os, subprocess, random
import numpy as np
import mido

SR = 44100
BPM = 80
BEAT = 60 / BPM          # 0.75 sn
BAR = 4 * BEAT           # 3 sn
DUR = 101.5
OUT = os.path.dirname(os.path.abspath(__file__))
SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
random.seed(7)
rng = np.random.default_rng(7)

def nn(name):
    """'C4' -> 60"""
    names = {'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
    n = names[name[0]]; i = 1
    while name[i] in '#b':
        n += 1 if name[i] == '#' else -1; i += 1
    return n + 12 * (int(name[i:]) + 1)

# ---------------------------------------------------------------- kompozisyon
CHORDS = [  # Gm9, C13, Fmaj9, Dm9 (F majör ii-V-I-vi)
    dict(root='G2', fifth='D3', keys=['Bb3','D4','F4','A4'], pad=['G3','Bb3','D4','F4','A4']),
    dict(root='C2', fifth='G2', keys=['Bb3','D4','E4','A4'], pad=['C3','E3','Bb3','D4','A4']),
    dict(root='F2', fifth='C3', keys=['A3','C4','E4','G4'], pad=['F3','A3','C4','E4','G4']),
    dict(root='D2', fifth='A2', keys=['C4','E4','F4','A4'], pad=['D3','F3','A3','C4','E4']),
]
def chord(bar): return CHORDS[bar % 4]

# bölümler (ölçü aralıkları)
SECTIONS = {
    'intro':   (0, 2),    # 0-6 sn  gece şehir
    'home':    (2, 5),    # 6-15
    'walk':    (5, 7),    # 15-21
    'cinema':  (7, 11),   # 21-33
    'rate':    (11, 13),  # 33-39
    'tour':    (13, 21),  # 39-63
    'secret':  (21, 22),  # 63-66
    'sushi':   (22, 24),  # 66-72
    'heist':   (24, 27),  # 72-81
    'space':   (27, 29),  # 81-87
    'balcony': (29, 31),  # 87-93
    'end':     (31, 34),  # 93-102
}
def sec(bar):
    for k, (a, b) in SECTIONS.items():
        if a <= bar < b: return k
    return 'end'

tracks = {}  # ad -> (program, bank, channel, [(t, note, vel, dur)])
def tr(name, prog, ch=0, bank=0):
    if name not in tracks: tracks[name] = [prog, bank, ch, []]
    return tracks[name][3]
def hum(t, amt=.012): return t + rng.normal(0, amt)

swing = lambda b: b + (0.1 if (b * 2) % 2 == 1 else 0)   # 8'lik swing (beat cinsinden)

for bar in range(0, 34):
    s = sec(bar); c = chord(bar); t0 = bar * BAR
    # ---- Rhodes
    if s not in ('sushi', 'secret') and bar < 33:
        keys = tr('keys', 4)
        vel = {'intro':55,'space':45,'heist':40,'rate':50}.get(s, 62)
        hits = [(0, 1.6), (2.5, 1.2)] if s not in ('intro', 'space') else [(0, 3.9)]
        if s in ('tour', 'end', 'walk') and bar % 2 == 1: hits = [(0, 1.4), (1.5, .5), (2.5, 1.0), (3.5, .45)]
        if s == 'heist': hits = [(0, .3), (2, .3)]
        for hb, hd in hits:
            for i, n in enumerate(c['keys']):
                keys.append((hum(t0 + hb * BEAT + i * .018, .006), nn(n), vel + random.randint(-6, 6), hd * BEAT))
    if bar == 33:  # son akor
        for i, n in enumerate(['F2','C3','A3','C4','E4','G4','A4']):
            tr('keys', 4).append((t0 + i * .05, nn(n), 60, 4.0))
    # ---- bas
    if s not in ('intro', 'secret', 'space') and bar < 33:
        bass = tr('bass', 33)
        if s == 'heist':
            line = ['D2','F2','A2','G#2','A2','F2','D2','E2']
            for i, n in enumerate(line): bass.append((t0 + i * .5 * BEAT, nn(n), 82, .35 * BEAT))
        elif s == 'sushi':
            for b in (0, 1.5, 2.5): bass.append((t0 + b * BEAT, nn('D2') if b != 1.5 else nn('A2'), 85, .8 * BEAT))
        else:
            r, f = nn(c['root']), nn(c['fifth'])
            pat = [(0, r, 1.4), (1.75, r, .25), (2.5, f, .9), (3.5, r + 12 if bar % 2 else f + 2, .45)]
            if s == 'rate': pat = [(0, r, .4), (1, f, .4), (2, r, .4), (3, f, .4)]
            for b, n, d in pat: bass.append((hum(t0 + b * BEAT, .008), n, 90 + random.randint(-8, 4), d * BEAT))
    # ---- davul (kanal 10)
    dr = tr('drums', 0, ch=9, bank=128)
    K, SN, RIM, HH, OH, SH, CR = 36, 38, 37, 42, 46, 70, 49
    def hit(b, n, v): dr.append((hum(t0 + swing(b) * BEAT, .006), n, max(1, min(127, v + random.randint(-7, 7))), .2))
    if s in ('home', 'walk', 'cinema', 'tour', 'end', 'balcony') and bar < 33:
        soft = s == 'balcony'
        for b in (0, 2.5): hit(b, K, 70 if soft else 100)
        if bar % 2 == 1: hit(1.75, K, 60)
        for b in (1, 3): hit(b, RIM if soft else SN, 60 if soft else 88)
        for i in range(8):
            hit(i * .5, HH, (52 if i % 2 else 70) - (15 if soft else 0))
        if s in ('tour', 'end') and bar % 4 == 3: [hit(3 + k * .25, SN, 60 + k * 10) for k in range(4)]
        if s == 'tour' and bar % 4 == 0: hit(0, CR, 70)
    if s == 'rate':
        for i in range(8): hit(i * .5, HH, 55 if i % 2 else 66)
        for b in (1, 3): hit(b, RIM, 70)
    if s == 'heist':
        for b in (0, 2): hit(b, K, 72)
        for i in range(16): dr.append((t0 + i * .25 * BEAT, SH, 40 + (20 if i % 4 == 0 else 0), .1))
    if s == 'sushi':
        taiko = tr('taiko', 116)
        for b, v in ((0, 110), (1.5, 80), (2, 100), (3, 90), (3.5, 70)): taiko.append((t0 + b * BEAT, nn('C3'), v, .6))
    # ---- pad
    if s in ('intro', 'secret', 'space', 'end', 'rate'):
        pad = tr('pad', 89)
        notes = c['pad'] if s != 'secret' else ['D3','A3','D4','Eb4']
        for n in notes: pad.append((t0, nn(n), 50 if s != 'end' else 40, BAR * 1.02))
    # ---- celesta parıltıları
    if s in ('intro', 'space', 'secret') or (s == 'end' and bar >= 32):
        cel = tr('celesta', 8)
        pent = ['F5','G5','A5','C6','D6','F6','G6','A6']
        for i in range(6):
            cel.append((t0 + (i * .66 + random.random() * .2) * BEAT, nn(random.choice(pent)), 45 + random.randint(0, 20), .8))
    # ---- sushi: koto + shakuhachi
    if s == 'sushi':
        koto = tr('koto', 107); pen = ['D4','F4','G4','A4','C5','D5','F5','A5']
        for i in range(16):
            koto.append((t0 + i * .25 * BEAT, nn(pen[(i * 3 + bar) % len(pen)]), 70 + (20 if i % 4 == 0 else 0), .3))
        sh = tr('shaku', 77)
        mel = [('A4', 0, 1.5), ('G4', 1.5, .5), ('F4', 2, 1), ('D4', 3, 1)] if bar % 2 == 0 else [('C5', 0, 1), ('A4', 1, 1), ('G4', 2, .5), ('A4', 2.5, 1.5)]
        for n, b, d in mel: sh.append((t0 + b * BEAT, nn(n), 85, d * BEAT))
    # ---- soygun: pizzicato + vibrafon
    if s == 'heist':
        pz = tr('pizz', 45)
        mel = ['D4','F4','A4','G#4','A4','D5','C5','A4'] if bar % 2 == 0 else ['D5','C5','A4','F4','E4','F4','D4','R']
        for i, n in enumerate(mel):
            if n != 'R': pz.append((t0 + i * .5 * BEAT, nn(n), 88, .3))
    if s == 'rate':
        vib = tr('vibes', 11)
        for i, n in enumerate(['A4','C5','E5','G5'] if bar % 2 == 0 else ['F5','E5','D5','C5']):
            vib.append((t0 + i * BEAT, nn(n), 70, .7))

# orkestra vuruşları (sahnelerdeki tepkiler)
for t, ns in [(24.5, ['D3','A3','D4']), (66.0, ['D3','A3','D4','F4']), (79.6, ['C#3','G3','C#4'])]:
    for n in ns: tr('hit', 55).append((t, nn(n), 110, .6))

# ---------------------------------------------------------------- chiptune
MOTIF = [  # (beat, nota, süre) — 4 ölçü
    (0, 'A4', .5), (.5, 'C5', .5), (1, 'D5', 1), (2.5, 'C5', .5), (3, 'A4', .5), (3.5, 'G4', .5),
    (4, 'G4', 1.5), (5.5, 'A4', .5), (6, 'Bb4', 1.5),
    (8, 'A4', .5), (8.5, 'C5', .5), (9, 'D5', .75), (9.75, 'F5', .75), (10.5, 'E5', .5), (11, 'D5', .5), (11.5, 'C5', .5),
    (12, 'D5', 2), (14.5, 'A4', .5), (15, 'C5', .5), (15.5, 'D5', .5)]
lead = []  # (t, midi, dur)
def motif(bar0, oct=0, part=None):
    for b, n, d in MOTIF:
        if part == 'half' and b >= 8: continue
        lead.append((bar0 * BAR + b * BEAT, nn(n) + 12 * oct, d * BEAT))
motif(5, 0, 'half')           # yürüyüş
motif(13, 0); motif(17, 1)    # şehir turu
motif(29, -1, 'half')         # balkon (yumuşak, bir oktav aşağı)
motif(31, 0, 'half')          # kapanış
arps = []
for bar in list(range(13, 21)) + [31, 32]:
    c = chord(bar)
    for i in range(16):
        n = nn(c['keys'][i % 4]) + 12
        arps.append((bar * BAR + i * .25 * BEAT, n, .2 * BEAT))

def pulse(f, n, duty=.25):
    ph = (np.arange(n) * f / SR) % 1
    return np.where(ph < duty, 1.0, -1.0)

def chip(events, vol, duty=.25, vib=True):
    out = np.zeros(int(DUR * SR))
    for t, m, d in events:
        f = 440 * 2 ** ((m - 69) / 12)
        n = int((d + .08) * SR); i0 = int(t * SR)
        tt = np.arange(n) / SR
        fm = f * (1 + (.006 * np.sin(2 * np.pi * 5.5 * tt) * np.clip((tt - .12) * 6, 0, 1) if vib else 0))
        ph = np.cumsum(fm / SR) % 1
        w = np.where(ph < duty, 1.0, -1.0) * .6 + (2 * np.abs(2 * ph - 1) - 1) * .4
        envl = np.minimum(1, tt / .005) * np.exp(-tt * 1.2) * np.clip((d + .08 - tt) / .06, 0, 1)
        seg = w * envl * vol
        out[i0:i0 + n] += seg[:len(out) - i0]
    return out

# ---------------------------------------------------------------- MIDI -> wav
def render(name, prog, bank, ch, evs):
    mid = mido.MidiFile(ticks_per_beat=480); trk = mido.MidiTrack(); mid.tracks.append(trk)
    trk.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(BPM)))
    if ch != 9:
        trk.append(mido.Message('control_change', channel=ch, control=0, value=bank, time=0))
        trk.append(mido.Message('program_change', channel=ch, program=prog, time=0))
    msgs = []
    for t, n, v, d in evs:
        t = max(0, t)
        msgs.append((t, 1, mido.Message('note_on', channel=ch, note=n, velocity=int(v))))
        msgs.append((t + d, 0, mido.Message('note_off', channel=ch, note=n, velocity=0)))
    msgs.sort(key=lambda x: (x[0], x[1]))
    last = 0
    for t, _, m in msgs:
        tick = int(round(t / BEAT * 480)); m.time = tick - last; last = tick; trk.append(m)
    p = f'/tmp/dkf_{name}.mid'; w = f'/tmp/dkf_{name}.wav'
    mid.save(p)
    subprocess.run(['fluidsynth', '-ni', '-g', '0.8', '-r', str(SR), '-F', w, SF2, p], check=True, capture_output=True)
    import wave
    with wave.open(w) as f:
        a = np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16).reshape(-1, 2).astype(np.float64) / 32768
    out = np.zeros((int(DUR * SR), 2)); n = min(len(a), len(out)); out[:n] = a[:n]
    return out

# ---------------------------------------------------------------- efekt zinciri
def lp(x, fc):
    """tek kutuplu alçak geçiren (iki kez = 12 dB/okt)"""
    a = np.exp(-2 * np.pi * fc / SR)
    from scipy.signal import lfilter
    y = lfilter([1 - a], [1, -a], x, axis=0)
    return lfilter([1 - a], [1, -a], y, axis=0)
def hp(x, fc):
    return x - lp(x, fc)
def sat(x, k=1.6): return np.tanh(x * k) / np.tanh(k)
def crush(x, bits=10):
    q = 2 ** (bits - 1); return np.round(x * q) / q
def wow(x, depth=.0018, rate=.55):
    n = len(x); t = np.arange(n)
    d = depth * SR * (np.sin(2 * np.pi * rate * t / SR) + .4 * np.sin(2 * np.pi * 3.1 * t / SR + 1))
    idx = np.clip(t - d - depth * SR * 1.5, 0, n - 1)
    i0 = idx.astype(int); fr = (idx - i0)[:, None]; i1 = np.minimum(i0 + 1, n - 1)
    return x[i0] * (1 - fr) + x[i1] * fr
def reverb(x, mix=.25, room=1.4):
    """basit taramalı yankı: dağınık gecikmeler + alçak geçiren"""
    from scipy.signal import fftconvolve
    n = int(room * SR); t = np.arange(n) / SR
    ir = rng.normal(0, 1, (n, 2)) * np.exp(-t * 4.5 / room)[:, None]
    ir = lp(ir, 5000); ir[: int(.012 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0))
    y = np.stack([fftconvolve(x[:, i], ir[:, i])[: len(x)] for i in range(2)], 1)
    return x * (1 - mix) + y * mix * 1.4

def st(m, pan=0):
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    return np.stack([m * l, m * r], 1) * 1.41

def main():
    stems = {}
    for name, (prog, bank, ch, evs) in tracks.items():
        print('render', name, len(evs)); stems[name] = render(name, prog, bank, ch, evs)
    n = int(DUR * SR); tsec = np.arange(n) / SR
    mix = np.zeros((n, 2))
    # Rhodes: sıcak, lo-fi, hafif titrek
    k = stems['keys']; k = wow(sat(lp(k, 3800), 1.3)); mix += k * .9
    b = stems['bass']; b = sat(lp(b, 900), 1.8); mix += b * 1.05
    d = stems['drums']; d = crush(sat(lp(hp(d, 40), 6500), 2.2), 9)
    # "sidechain" hissi: vuruşlarda müzik hafif nefes alır
    duck = 1 - .18 * np.exp(-((tsec % BEAT) / .12))
    mix *= duck[:, None]
    mix += d * .85
    for nm, g, cut in (('pad', .55, 2600), ('celesta', .45, 9000), ('koto', .7, 7000), ('shaku', .55, 6000), ('taiko', .9, 3000), ('pizz', .8, 6000), ('vibes', .6, 7000), ('hit', .55, 5000)):
        if nm in stems: mix += lp(stems[nm], cut) * g
    # chiptune
    ld = chip(lead, .16, .25); ar = chip(arps, .045, .125, vib=False)
    ld = lp(crush(ld, 8), 7000)
    mix += st(ld, -.15) + st(lp(ar, 5000), .35)
    # yankı
    mix = reverb(mix, .22, 1.6)
    # kapanış: son akordan sonra yumuşak sönüm + vinil iğne kalkışı
    fade = np.clip((DUR - .6 - tsec) / 3.5, 0, 1)
    mix *= fade[:, None]
    fadein = np.clip(tsec / .8, 0, 1); mix *= fadein[:, None]
    # vinil cızırtı
    cr = np.zeros(n); idx = rng.integers(0, n, 2600); cr[idx] = rng.normal(0, 1, len(idx)) * rng.random(len(idx)) ** 3
    cr = hp(cr, 1500) * 1.2 + lp(rng.normal(0, .004, n), 3000)
    mix += st(cr) * .5 * np.clip((DUR - tsec) / 2, 0, 1)[:, None]
    # bant tozu: genel yumuşak tepe kesme
    mix = lp(mix, 11000)
    mix /= np.max(np.abs(mix)) / .89
    np.save('/tmp/dkf_music.npy', mix.astype(np.float32))
    write('/tmp/dkf_music.wav', mix)

def write(p, x):
    import wave
    x = np.clip(x, -1, 1); a = (x * 32767).astype(np.int16)
    with wave.open(p, 'wb') as f:
        f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes(a.tobytes())

if __name__ == '__main__':
    main()
