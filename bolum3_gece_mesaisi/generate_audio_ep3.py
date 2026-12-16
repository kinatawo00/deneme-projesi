"""
Meydanda Sert İniş – Bölüm 3: 50 Saniyelik Senkronize Ses Tasarımı (48 kHz Stereo WAV)
- 00.0-12.0s (f1-288): Döner cızırtısı, kâğıt hışırtısı, lavaş ısırığı (8.5s), acı sos buhar & kahkaha
- 12.0-22.5s (f289-540): Marmara dalgaları, f345 (14.4s) sinyal darbesi biiip-vummm!, derin sub-bass gemi uğultusu & huzme pad
- 22.5-34.5s (f541-828): Duygusal huzme pad, kumaş sürtünmesi, omuz pat, f804 (33.5s) deklanşör çıt!
- 34.5-43.0s (f829-1032): Yükseliş uğultusu, f928 (38.7s) komik sessizlik, f950 (39.6s) ince huzme vıııız! + tık! + f1012 (42.2s) vuuuup!
- 43.0-50.0s (f1033-1200): Sıcak kahkaha (43.8s), yürüyüş adımları, uzak vapur düdüğü (47.0s), f1172 (48.8s) kristal çın + Fade Out
"""

import argparse
import os
import wave
import numpy as np

SR = 48000
DUR = 50.0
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


def generate_ep3_audio(out_wav):
    rng = np.random.default_rng(3026)
    buf = np.zeros((N, 2), dtype=np.float64)
    t_all = np.arange(N) / SR

    # 1. Sahne 1 (0-12s): Döner ocağı cızırtısı + buzdolabı uğultusu
    i12 = int(12.0 * SR)
    sizzle = (rng.normal(0, 1, i12) * 0.035 + 0.025 * np.sin(2 * np.pi * 100 * t_all[:i12]))
    buf[:i12, 0] += sizzle
    buf[:i12, 1] += np.roll(sizzle, 400)

    # Kâğıt hışırtısı (5.2s), lavaş ısırığı (8.5s), acı sos nefes & buhar (9.0s), 2. ısırık (10.8s)
    t = np.linspace(0, 0.35, int(SR * 0.35))
    _add(buf, 5.2, rng.normal(0, 1, len(t)) * np.sin(np.pi * t / 0.35), pan=0.1, gain=0.16)
    t = np.linspace(0, 0.24, int(SR * 0.24))
    _add(buf, 8.5, rng.normal(0, 1, len(t)) * np.exp(-t * 20), pan=0.0, gain=0.28)
    t = np.linspace(0, 0.55, int(SR * 0.55))
    puff = _lp(rng.normal(0, 1, len(t)), 8) * np.exp(-t * 5.0)
    _add(buf, 9.0, puff, pan=0.0, gain=0.32)
    t = np.linspace(0, 0.22, int(SR * 0.22))
    _add(buf, 10.8, rng.normal(0, 1, len(t)) * np.exp(-t * 22), pan=0.0, gain=0.25)

    # 2. Sahne 2-5 (12-50s): Karanlık Marmara dalgaları
    sea = _lp(rng.normal(0, 1, N - i12), 45) * (0.065 + 0.025 * np.sin(2 * np.pi * 0.22 * t_all[i12:]))
    buf[i12:, 0] += sea
    buf[i12:, 1] += np.roll(sea, 950)

    # f345 (14.38s): Keskin elektronik sinyal darbesi (biiip-vummm!)
    t = np.linspace(0, 1.4, int(SR * 1.4))
    sig_snd = (np.sin(2 * np.pi * 1180 * t) * np.exp(-t * 5.5) + 0.6 * np.sin(2 * np.pi * 165 * t) * np.exp(-t * 2.0))
    _add(buf, 14.38, sig_snd, pan=0.0, gain=0.42)

    # f373-924 (15.5s-38.5s): Derin sub-bass kurtarma gemisi uğultusu + duygusal armonik huzme pad'i
    t_sh = np.linspace(0, 23.0, int(SR * 23.0))
    env_sh = np.minimum(1.0, t_sh / 2.2) * np.minimum(1.0, (23.0 - t_sh) / 0.8)
    sub = (0.45 * np.sin(2 * np.pi * 58 * t_sh) + 0.25 * np.sin(2 * np.pi * 116 * t_sh) +
           0.18 * np.sin(2 * np.pi * 220 * t_sh) + 0.12 * np.sin(2 * np.pi * 330 * t_sh)) * env_sh
    _add(buf, 15.5, sub, pan=0.0, gain=0.28)

    # f655 (27.3s): Omza iki hafif vuruş
    for pt in (27.2, 27.55):
        t = np.linspace(0, 0.10, int(SR * 0.10))
        _add(buf, pt, _lp(rng.normal(0, 1, len(t)), 16) * np.exp(-t * 32), pan=0.15, gain=0.22)

    # f804 (33.50s): Net telefon deklanşör çıt! sesi
    t = np.linspace(0, 0.09, int(SR * 0.09))
    shutter = (rng.normal(0, 1, len(t)) * np.exp(-t * 80) + 0.5 * np.sin(2 * np.pi * 2800 * t) * np.exp(-t * 60))
    _add(buf, 33.50, shutter, pan=-0.1, gain=0.55)

    # f950-996 (39.58s-41.50s): İnce huzme vıııız! ayran çekişi + küçük kapak tık! + f1012 (42.16s) vuuuup! ışık sıçraması
    t_ab = np.linspace(0, 1.9, int(SR * 1.9))
    f_ab = 480 + 360 * (t_ab / 1.9)
    ab_snd = np.sin(2 * np.pi * np.cumsum(f_ab) / SR) * np.sin(np.pi * t_ab / 1.9)
    _add(buf, 39.58, ab_snd, pan=0.15, gain=0.26)
    t = np.linspace(0, 0.06, int(SR * 0.06))
    _add(buf, 41.55, np.sin(2 * np.pi * 1600 * t) * np.exp(-t * 70), pan=0.1, gain=0.35)
    t_w = np.linspace(0, 0.75, int(SR * 0.75))
    f_w = 240 + 2600 * (t_w / 0.75) ** 2
    warp = (np.sin(2 * np.pi * np.cumsum(f_w) / SR) + 0.4 * rng.normal(0, 1, len(t_w))) * np.exp(-t_w * 3.5)
    _add(buf, 42.10, warp, pan=0.0, gain=0.45)

    # Sahne 5: Sıcak dostluk kahkahası (43.8s), uzaklaşan adımlar (46.0-49.2s), vapur düdüğü (46.8s), kristal çın (f1172 = 48.83s)
    for lt in (43.8, 44.05, 44.32, 44.60):
        t = np.linspace(0, 0.16, int(SR * 0.16))
        la = (np.sin(2 * np.pi * 240 * t) + 0.5 * np.sin(2 * np.pi * 480 * t)) * np.sin(np.pi * t / 0.16)
        _add(buf, lt, la, pan=0.15, gain=0.16)
    for st in np.arange(46.0, 49.2, 0.42):
        t = np.linspace(0, 0.07, int(SR * 0.07))
        _add(buf, st, _lp(rng.normal(0, 1, len(t)), 14) * np.exp(-t * 45), pan=-0.1, gain=0.14)
    t_fh = np.linspace(0, 2.2, int(SR * 2.2))
    horn = (np.sin(2 * np.pi * 112 * t_fh) + 0.5 * np.sin(2 * np.pi * 168 * t_fh)) * np.sin(np.pi * t_fh / 2.2)
    _add(buf, 46.8, horn, pan=-0.35, gain=0.18)
    t_ch = np.linspace(0, 0.9, int(SR * 0.9))
    chime = (np.sin(2 * np.pi * 2093 * t_ch) + 0.5 * np.sin(2 * np.pi * 3136 * t_ch)) * np.exp(-t_ch * 5.0)
    _add(buf, 48.83, chime, pan=0.2, gain=0.28)

    # Son 0.8s Fade Out
    fo = int(SR * 0.8)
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
    print(f"[OK] 50s Bölüm 3 sesi kaydedildi: {out_wav} ({os.path.getsize(out_wav)/1024:.1f} KB)")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--out", default="bolum3_audio.wav")
    args = p.parse_args()
    generate_ep3_audio(args.out)
