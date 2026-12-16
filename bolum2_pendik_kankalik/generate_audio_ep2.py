"""
Meydanda Sert İniş – Bölüm 2 v2: 45 Saniyelik Hızlı Kurgu Senkronize Ses Tasarımı (48 kHz Stereo WAV)
- 00.0-06.0s (f1-144): Akşam meydanı, toz silkme, ritmik klank-klank yürüyüş
- 06.0-15.0s (f145-360): Marmara dalgaları, 9.8s simit çıtırtısı + ding-humm, 12.6s martı çığlığı
- 15.0-26.0s (f361-624): Kahvehane uğultusu, 17.5s çay kaşığı, 20.0s (f480) Okey ŞLAK!, 24.6s çay yudumu
- 26.0-37.0s (f625-888): Tribün uğultusu, hızlanan çekirdek nabzı, 31.5s (f757) GOL! + cıııv!
- 37.0-45.0s (f889-1080): Gece sahil yürüyüşü, 39.2s kedi miyavlaması, 42.0s uzak vapur düdüğü + Fade Out
"""

import argparse
import os
import wave
import numpy as np

SR = 48000
DUR = 45.0
N = int(SR * DUR)


def _add(buf, t0, sig, pan=0.0, gain=1.0):
    i0 = int(t0 * SR)
    if i0 >= N or i0 + len(sig) <= 0:
        return
    a = max(0, -i0)
    b = min(len(sig), N - i0)
    seg = sig[a:b] * gain
    l_g = np.sqrt(0.5 * (1.0 - pan))
    r_g = np.sqrt(0.5 * (1.0 + pan))
    buf[i0 + a : i0 + b, 0] += seg * l_g
    buf[i0 + a : i0 + b, 1] += seg * r_g


def _lp(x, k=16):
    ker = np.ones(k) / k
    return np.convolve(x, ker, mode="same")


def generate_ep2_audio(out_wav):
    rng = np.random.default_rng(2026)
    buf = np.zeros((N, 2), dtype=np.float64)
    t_all = np.arange(N) / SR

    # 1. Dış mekan akşam & Marmara dalgaları (0-15s ve 37-45s)
    sea = _lp(rng.normal(0, 1, N), 42) * (0.06 + 0.03 * np.sin(2 * np.pi * 0.25 * t_all))
    env_out = np.zeros(N)
    env_out[: int(15.0 * SR)] = 1.0
    env_out[int(37.0 * SR) :] = 1.0
    buf[:, 0] += sea * env_out
    buf[:, 1] += np.roll(sea, 900) * env_out

    # 2. Sahne 1: Toz silkme (1.8s) + ritmik klank-klank yürüyüş (2.6s-5.8s)
    for pt in (1.7, 2.0):
        t = np.linspace(0, 0.12, int(SR * 0.12))
        pat = _lp(rng.normal(0, 1, len(t)), 14) * np.exp(-t * 28)
        _add(buf, pt, pat, pan=0.1, gain=0.22)
    for st in np.arange(2.6, 5.8, 0.42):
        t = np.linspace(0, 0.08, int(SR * 0.08))
        klank = (np.sin(2 * np.pi * 320 * t) + 0.5 * np.sin(2 * np.pi * 680 * t)) * np.exp(-t * 42)
        _add(buf, st, klank, pan=0.0, gain=0.16)

    # 3. Sahne 2: Simit çıtırtısı (f236 = 9.83s) + çekirdek ding-humm (10.1s) + martı (f300 = 12.5s)
    t = np.linspace(0, 0.26, int(SR * 0.26))
    crunch = rng.normal(0, 1, len(t)) * (np.exp(-t * 18) + 0.6 * np.exp(-np.abs(t - 0.08) * 35))
    _add(buf, 9.83, crunch, pan=0.0, gain=0.24)
    t = np.linspace(0, 0.9, int(SR * 0.9))
    ding = (np.sin(2 * np.pi * 880 * t) * np.exp(-t * 6) + 0.5 * np.sin(2 * np.pi * 440 * t) * np.exp(-t * 3.5))
    _add(buf, 10.10, ding, pan=0.0, gain=0.20)
    for mt in (12.45, 12.82):
        t = np.linspace(0, 0.30, int(SR * 0.30))
        f0 = 1950 - 700 * (t / 0.30) + 120 * np.sin(2 * np.pi * 18 * t)
        gull = np.sin(2 * np.pi * np.cumsum(f0) / SR) * np.sin(np.pi * t / 0.30)
        _add(buf, mt, gull, pan=0.25, gain=0.22)

    # 4. Sahne 3-4: Kahvehane uğultusu (15.0s-37.0s)
    i1, i2 = int(15.0 * SR), int(37.0 * SR)
    kh = _lp(rng.normal(0, 1, i2 - i1), 28) * 0.055
    buf[i1:i2, 0] += kh
    buf[i1:i2, 1] += np.roll(kh, 600)

    # Çay kaşığı şıngırtısı (17.5s)
    for ct in (17.5, 17.7, 17.9):
        t = np.linspace(0, 0.14, int(SR * 0.14))
        clink = (np.sin(2 * np.pi * 3650 * t) + 0.4 * np.sin(2 * np.pi * 5400 * t)) * np.exp(-t * 28)
        _add(buf, ct, clink, pan=-0.15, gain=0.18)

    # Okey taşı ŞLAK! (f480 = 20.00s) + seken taşlar!
    t = np.linspace(0, 0.16, int(SR * 0.16))
    slak = (rng.normal(0, 1, len(t)) * np.exp(-t * 48) + np.sin(2 * np.pi * 175 * t) * np.exp(-t * 32))
    _add(buf, 20.00, slak, pan=0.0, gain=0.72)
    for bt in (20.07, 20.12, 20.18):
        t = np.linspace(0, 0.05, int(SR * 0.05))
        clack = rng.normal(0, 1, len(t)) * np.exp(-t * 70)
        _add(buf, bt, clack, pan=0.1, gain=0.24)

    # Çay yudumu (f592 = 24.67s)
    t = np.linspace(0, 0.42, int(SR * 0.42))
    sip = _lp(rng.normal(0, 1, len(t)), 10) * np.sin(np.pi * t / 0.42)
    _add(buf, 24.55, sip, pan=0.0, gain=0.16)

    # 5. Sahne 4: Tribün uğultusu + hızlanan çekirdek nabzı (26.0s-31.5s) + GOL! (f757 = 31.54s)
    t_m = np.linspace(0, 5.5, int(SR * 5.5))
    crowd = _lp(rng.normal(0, 1, len(t_m)), 18) * (0.04 + 0.09 * (t_m / 5.5))
    _add(buf, 26.0, crowd, pan=0.0, gain=1.0)
    pt = 26.2
    dt = 0.50
    while pt < 31.4:
        t = np.linspace(0, 0.10, int(SR * 0.10))
        pulse = np.sin(2 * np.pi * 135 * t) * np.exp(-t * 24)
        _add(buf, pt, pulse, pan=0.0, gain=0.24)
        pt += dt
        dt = max(0.16, dt * 0.88)

    # GOL patlaması + neşeli cıııv! (31.54s)
    t_g = np.linspace(0, 4.8, int(SR * 4.8))
    roar = _lp(rng.normal(0, 1, len(t_g)), 12) * np.exp(-t_g * 0.48)
    _add(buf, 31.54, roar, pan=0.0, gain=0.50)
    t_c = np.linspace(0, 0.60, int(SR * 0.60))
    f_c = 520 + 1300 * (t_c / 0.60)
    ciiv = np.sin(2 * np.pi * np.cumsum(f_c) / SR) * np.sin(np.pi * t_c / 0.60)
    _add(buf, 31.65, ciiv, pan=0.0, gain=0.30)

    # 6. Sahne 5: Gece sahil yürüyüşü (37.0s-44.2s) + kedi miyav (39.2s) + vapur düdüğü (42.0s)
    for st in np.arange(37.2, 44.2, 0.42):
        t = np.linspace(0, 0.07, int(SR * 0.07))
        step = np.sin(2 * np.pi * 260 * t) * np.exp(-t * 45)
        _add(buf, st, step, pan=0.0, gain=0.11)
    t_cat = np.linspace(0, 0.42, int(SR * 0.42))
    f_cat = 720 + 260 * np.sin(np.pi * t_cat / 0.42) - 180 * (t_cat / 0.42)
    meow = (np.sin(2 * np.pi * np.cumsum(f_cat) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(f_cat) / SR)) * np.sin(np.pi * t_cat / 0.42)
    _add(buf, 39.2, meow, pan=0.35, gain=0.20)
    t_fh = np.linspace(0, 2.2, int(SR * 2.2))
    horn = (np.sin(2 * np.pi * 116 * t_fh) + 0.5 * np.sin(2 * np.pi * 174 * t_fh)) * np.sin(np.pi * t_fh / 2.2)
    _add(buf, 42.0, horn, pan=-0.35, gain=0.16)

    # Son 1.0 saniye yumuşak Fade Out
    fo = int(SR * 1.0)
    buf[-fo:, 0] *= np.linspace(1.0, 0.0, fo)
    buf[-fo:, 1] *= np.linspace(1.0, 0.0, fo)

    buf = np.tanh(buf * 1.15) * 0.92
    pcm = (buf * 32767.0).astype(np.int16)
    os.makedirs(os.path.dirname(os.path.abspath(out_wav)), exist_ok=True)
    with wave.open(out_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f"[OK] 45s Bölüm 2 v2 sesi kaydedildi: {out_wav} ({os.path.getsize(out_wav)/1024:.1f} KB)")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--out", default="bolum2_audio_v2.wav")
    args = p.parse_args()
    generate_ep2_audio(args.out)
