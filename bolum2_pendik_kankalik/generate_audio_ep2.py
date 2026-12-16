"""
Meydanda Sert İniş – Bölüm 2: 60 Saniye (1.440 Kare @ 24 fps) Senkronize Ses Tasarımı
Bölüm 6 tablosuna birebir uyumlu:
- 00:00-00:08 (1-192): Sakin meydan akşamı, kıyafet silkme şaplakları, sakin çekirdek hummm, metal bot klank-klank
- 00:08-00:21 (193-504): Marmara dalga şıpırtıları, simit çıtırtısı (f310=12.92s), ding-humm parlaması, martı çığlığı (f405=16.88s)
- 00:21-00:37 (505-888): Sıcak kahvehane uğultusu, çay kazanı tıslaması, kaşık şıngırtısı (f590=24.58s),
  ŞLAK! okey taşı vuruşu + ıstaka devrilmesi (f675=28.12s), zarif çay yudumu (f845=35.21s)
- 00:37-00:52 (889-1248): Boğuk stadyum uğultusu, hızlı çekirdek nabzı, GOL patlaması + metal bot güm! + cıııv! (f1069=44.54s) + alkış
- 00:52-01:00 (1249-1440): Gece sahili dalgaları, yürüyüş + klank-klank, kedi miyav (f1290=53.75s), uzak vapur düdüğü (f1380=57.50s), fade out
"""

import argparse
import math
import os
import sys
import wave
import numpy as np

SR = 48000
DUR = 60.0
N = int(SR * DUR)


def _add(buf, t0, sig, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= N:
        return
    i1 = min(N, i0 + len(sig))
    s = sig[: i1 - i0]
    buf[i0:i1, 0] += s * math.sqrt(0.5 * (1.0 - pan))
    buf[i0:i1, 1] += s * math.sqrt(0.5 * (1.0 + pan))


def _lp(x, hz):
    a = (1.0 / SR) / ((1.0 / (2 * math.pi * hz)) + (1.0 / SR))
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += a * (x[i] - acc)
        y[i] = acc
    return y


def _bp(x, lo, hi):
    return _lp(x, hi) - _lp(x, lo)


def generate_ep2_audio(out_path):
    rng = np.random.default_rng(2027)
    buf = np.zeros((N, 2), dtype=np.float64)

    # 1. Sahne 1 (0-8s): Sakin akşam uğultusu + kıyafet silkme + çekirdek hum + klank-klank
    t1 = np.arange(int(8.0 * SR)) / SR
    amb1 = _lp(rng.standard_normal(len(t1)), 220.0) * 0.16
    _add(buf, 0.0, amb1, 0.0)
    # Kıyafet silkme 2 şaplak (4.0s, 4.4s)
    for st in (4.0, 4.42):
        ts = np.arange(int(0.12 * SR)) / SR
        _add(buf, st, _bp(rng.standard_normal(len(ts)), 300, 1400) * np.exp(-ts * 28.0) * 0.35, 0.2)
    # Sakin çekirdek hum (4.5s-8.0s)
    th = np.arange(int(3.5 * SR)) / SR
    _add(buf, 4.5, (np.sin(2 * math.pi * 110 * th) + 0.4 * np.sin(2 * math.pi * 220 * th)) * 0.06 * np.clip(th / 0.5, 0, 1), 0.0)
    # Metal bot klank-klank adımları (5.0s-7.8s)
    for k in range(6):
        tk = np.arange(int(0.09 * SR)) / SR
        klank = (np.sin(2 * math.pi * 780 * tk) * 0.25 + _bp(rng.standard_normal(len(tk)), 600, 2800) * 0.4) * np.exp(-tk * 38.0)
        _add(buf, 5.0 + k * 0.48, klank * 0.28, -0.1 if k % 2 == 0 else 0.1)

    # 2. Sahne 2 (8-21s): Marmara dalgaları + simit çıtırtısı (12.92s) + ding-humm + martı çığlığı (16.88s)
    t2 = np.arange(int(13.0 * SR)) / SR
    wave_env = 0.55 + 0.45 * np.sin(2 * math.pi * 0.22 * t2)
    _add(buf, 8.0, _lp(rng.standard_normal(len(t2)), 420.0) * wave_env * 0.18, -0.25)
    # Simit çıtırtısı (f310 = 12.92s)
    tc = np.arange(int(0.28 * SR)) / SR
    crunch = _bp(rng.standard_normal(len(tc)), 1200, 5500) * (np.sin(math.pi * tc / 0.28) ** 0.7) * 0.55
    _add(buf, 12.92, crunch, 0.0)
    # Neşeli çekirdek ding-humm (13.6s)
    td = np.arange(int(0.9 * SR)) / SR
    ding = (np.sin(2 * math.pi * 587 * td) * 0.35 + np.sin(2 * math.pi * 880 * td) * 0.25) * np.exp(-td * 4.2)
    _add(buf, 13.6, ding * 0.35, 0.0)
    # Martı çığlığı & kanat çırpışı (f405 = 16.88s)
    tg = np.arange(int(0.65 * SR)) / SR
    f_gull = 2600 - 900 * np.sin(math.pi * tg / 0.65)
    gull_s = np.sin(2 * math.pi * np.cumsum(f_gull) / SR) * np.sin(math.pi * tg / 0.65) * 0.28
    wing = _bp(rng.standard_normal(len(tg)), 300, 1400) * ((0.5 + 0.5 * np.sin(2 * math.pi * 10 * tg)) ** 2) * 0.35
    _add(buf, 16.88, gull_s + wing, 0.35)

    # 3. Sahne 3 (21-37s): Sıcak kahvehane uğultusu + kaşık şıngırtısı (24.58s) + ŞLAK! (28.12s) + çay yudumu (35.21s)
    t3 = np.arange(int(16.0 * SR)) / SR
    _add(buf, 21.0, _lp(rng.standard_normal(len(t3)), 320.0) * 0.14, 0.0)
    # Kaşık şıngırtısı (f590 = 24.58s)
    for ci in range(4):
        ts = np.arange(int(0.11 * SR)) / SR
        clink = (np.sin(2 * math.pi * 3400 * ts) + 0.5 * np.sin(2 * math.pi * 5100 * ts)) * np.exp(-ts * 32.0)
        _add(buf, 24.58 + ci * 0.18, clink * 0.22, 0.3)
    # Keskin tok ŞLAK! okey taşı vuruşu (f675 = 28.12s) + ıstaka devrilmesi (28.55s)
    tsl = np.arange(int(0.18 * SR)) / SR
    slak = (np.sin(2 * math.pi * 240 * tsl) * 0.6 + _bp(rng.standard_normal(len(tsl)), 900, 4200) * 0.9) * np.exp(-tsl * 36.0)
    _add(buf, 28.12, slak * 0.85, 0.0)
    for di in range(5):
        tdk = np.arange(int(0.08 * SR)) / SR
        _add(buf, 28.50 + di * 0.06, _bp(rng.standard_normal(len(tdk)), 600, 2600) * np.exp(-tdk * 45.0) * 0.32, rng.uniform(-0.2, 0.2))
    # Zarif çay yudumu (f845 = 35.21s)
    tsp = np.arange(int(0.45 * SR)) / SR
    _add(buf, 35.21, _bp(rng.standard_normal(len(tsp)), 700, 2400) * np.sin(math.pi * tsp / 0.45) * 0.20, 0.0)

    # 4. Sahne 4 (37-52s): Boğuk stadyum uğultusu + hızlı çekirdek nabzı + GOL patlaması (44.54s) + cıııv! + alkış
    t4 = np.arange(int(15.0 * SR)) / SR
    stad = _bp(rng.standard_normal(len(t4)), 140, 950) * 0.20
    _add(buf, 37.0, stad, 0.0)
    # Hızlı çekirdek nabzı (37.5s-43.5s)
    for pi in range(14):
        tp = np.arange(int(0.15 * SR)) / SR
        _add(buf, 37.5 + pi * 0.42, np.sin(2 * math.pi * 140 * tp) * np.exp(-tp * 18.0) * 0.22, 0.0)
    # GOL! (f1069 = 44.54s): Stadyum coşkusu + metal bot güm! + neşeli elektronik cıııv!
    tgo = np.arange(int(6.5 * SR)) / SR
    roar = _bp(rng.standard_normal(len(tgo)), 180, 1800) * np.clip(tgo / 0.25, 0, 1) * np.exp(-tgo * 0.35) * 0.55
    _add(buf, 44.54, roar, 0.0)
    tci = np.arange(int(0.55 * SR)) / SR
    ciiv = np.sin(2 * math.pi * np.cumsum(420 + 1800 * tci) / SR) * np.sin(math.pi * tci / 0.55) * 0.32
    _add(buf, 45.2, ciiv, 0.0)

    # 5. Sahne 5 (52-60s): Gece sahili dalgaları + adımlar + kedi miyav (53.75s) + uzak vapur düdüğü (57.50s) + fade out
    t5 = np.arange(int(8.0 * SR)) / SR
    _add(buf, 52.0, _lp(rng.standard_normal(len(t5)), 380.0) * 0.16, -0.2)
    for k in range(12):
        tk = np.arange(int(0.08 * SR)) / SR
        _add(buf, 52.3 + k * 0.52, _bp(rng.standard_normal(len(tk)), 650, 2600) * np.exp(-tk * 42.0) * 0.22, 0.0)
    # Kısa kedi miyav (f1290 = 53.75s)
    tm = np.arange(int(0.38 * SR)) / SR
    f_cat = 680 + 260 * np.sin(math.pi * tm / 0.38) - 180 * (tm / 0.38)
    meow = (np.sin(2 * math.pi * np.cumsum(f_cat) / SR) + 0.4 * np.sin(4 * math.pi * np.cumsum(f_cat) / SR)) * np.sin(math.pi * tm / 0.38) * 0.22
    _add(buf, 53.75, meow, 0.45)
    # Uzak derin vapur düdüğü (f1380 = 57.50s)
    tfh = np.arange(int(2.4 * SR)) / SR
    env_fh = np.clip(tfh / 0.3, 0, 1) * np.clip((2.4 - tfh) / 0.8, 0, 1)
    horn = _lp(0.55 * np.sin(2 * math.pi * 138.6 * tfh) + 0.42 * np.sin(2 * math.pi * 174.6 * tfh), 600.0) * env_fh * 0.22
    _add(buf, 57.50, horn, -0.4)

    # Kare 1428-1440 (59.5-60.0s) yumuşak fade-out + normalize
    fs = int(59.3 * SR)
    buf[fs:, 0] *= np.linspace(1.0, 0.0, N - fs)
    buf[fs:, 1] *= np.linspace(1.0, 0.0, N - fs)
    buf = np.tanh(buf * 1.1)
    buf = (buf / (np.max(np.abs(buf)) + 1e-9) * 0.92 * 32767.0).astype(np.int16)

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(buf.tobytes())
    print(f"[OK] 60s Bölüm 2 sesi kaydedildi: {out_path} ({os.path.getsize(out_path)/1024:.1f} KB)")


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser()
    p.add_argument("--out", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "output", "bolum2_audio.wav"))
    args = p.parse_args(argv)
    generate_ep2_audio(args.out)
