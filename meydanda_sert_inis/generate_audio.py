"""
Meydanda Sert İniş — 30 Saniye (24 fps, 720 kare) Senkronize Prosedürel Ses Tasarımı
Çıktı: 48 kHz Stereo 16-bit WAV (meydanda_sert_inis_audio.wav)
Senaryo ses direktifleri:
- 00:00-00:30: Pendik akşam uğultusu + Marmara meltemi
- f36-48 (1.50-2.00s): Güvercin kanat çırpmaları + yüksekten gelen keskin ıslık
- f48 (2.00s): Tok, yeri titreten beton kırılma gümbürtüsü + sıçrayan taş tıkırtıları
  + turkuaz elektrik arkı çıtırtısı + uzakta araba alarmı
- f226 (9.42s): Uzaylı ince buhar öksürüğü
- f248 & f257 (10.33s, 10.71s): Cılız iki kez çekirdek 'bzzzt' sesi
- f350-624 (14.6-26.0s): Gençlerin alaycı kıkırdama / kahkaha ritmi
- f532 (22.17s): Kuru, komik 'pıffft' buhar kaçağı sesi
- f636-720 (26.5-30.0s): Marmara Denizi yönünden uzak vapur düdüğü + 708-720 yumuşak kararma
"""

import argparse
import math
import os
import wave
import numpy as np

SR = 48000
DURATION = 30.0
N = int(SR * DURATION)


def _add(buf, start_sec, sig, pan=0.0):
    i0 = int(start_sec * SR)
    if i0 >= N:
        return
    i1 = min(N, i0 + len(sig))
    s = sig[: i1 - i0]
    gl = math.sqrt(0.5 * (1.0 - pan))
    gr = math.sqrt(0.5 * (1.0 + pan))
    buf[i0:i1, 0] += s * gl
    buf[i0:i1, 1] += s * gr


def _lowpass(x, cutoff_hz):
    rc = 1.0 / (2.0 * math.pi * cutoff_hz)
    dt = 1.0 / SR
    a = dt / (rc + dt)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += a * (x[i] - acc)
        y[i] = acc
    return y


def _bandpass_simple(x, low_hz, high_hz):
    return _lowpass(x, high_hz) - _lowpass(x, low_hz)


def generate_soundtrack(out_path):
    rng = np.random.default_rng(2026)
    buf = np.zeros((N, 2), dtype=np.float64)
    t_all = np.arange(N) / SR

    # 1. İstanbul / Pendik akşam uğultusu + Marmara meltemi (00:00 - 00:30)
    noise_l = rng.standard_normal(N)
    noise_r = rng.standard_normal(N)
    amb_l = _lowpass(noise_l, 260.0) * 0.22 + _lowpass(noise_l, 90.0) * 0.18
    amb_r = _lowpass(noise_r, 260.0) * 0.22 + _lowpass(noise_r, 90.0) * 0.18
    breeze = 0.65 + 0.35 * np.sin(2 * math.pi * 0.12 * t_all)
    buf[:, 0] += amb_l * breeze
    buf[:, 1] += amb_r * breeze

    # 2. Güvercin kanat çırpma (f37-55 = 1.54s - 2.30s)
    t_w = np.arange(int(0.85 * SR)) / SR
    flutter_env = (0.5 + 0.5 * np.sin(2 * math.pi * 11.5 * t_w)) ** 2 * np.exp(-t_w * 2.2)
    wing_sig = _bandpass_simple(rng.standard_normal(len(t_w)), 250, 1400) * flutter_env * 0.45
    _add(buf, 1.52, wing_sig, pan=-0.35)
    _add(buf, 1.62, wing_sig * 0.85, pan=0.4)

    # 3. Yüksekten gelen keskin ıslık (f36-48 = 1.50s - 2.00s)
    t_wh = np.arange(int(0.52 * SR)) / SR
    freq_wh = 2400.0 * np.exp(-2.1 * t_wh) + 320.0
    phase_wh = 2 * math.pi * np.cumsum(freq_wh) / SR
    whistle = np.sin(phase_wh) * (t_wh / 0.52) ** 1.4 * 0.26
    whistle += _bandpass_simple(rng.standard_normal(len(t_wh)), 900, 3200) * (t_wh / 0.52) * 0.18
    _add(buf, 1.49, whistle, pan=0.35)

    # 4. Tok beton kırılma gümbürtüsü (f48 = 2.00s)
    t_imp = np.arange(int(1.8 * SR)) / SR
    sub_freq = 125.0 * np.exp(-6.5 * t_imp) + 34.0
    sub_boom = np.sin(2 * math.pi * np.cumsum(sub_freq) / SR) * np.exp(-2.8 * t_imp) * 0.92
    crack = _lowpass(rng.standard_normal(len(t_imp)), 1800.0) * np.exp(-7.5 * t_imp) * 0.85
    rumble = _lowpass(rng.standard_normal(len(t_imp)), 180.0) * np.exp(-1.9 * t_imp) * 0.65
    _add(buf, 2.00, sub_boom + crack + rumble, pan=0.0)

    # 5. Etrafa sıçrayan taş tıkırtıları (2.15s - 3.60s)
    for k in range(22):
        st_t = 2.15 + rng.uniform(0.0, 1.35)
        dur_k = int(0.06 * SR)
        tk = np.arange(dur_k) / SR
        f_k = rng.uniform(900, 2600)
        clack = (np.sin(2 * math.pi * f_k * tk) * 0.3 + _bandpass_simple(rng.standard_normal(dur_k), 800, 3500)) * np.exp(-tk * 55.0)
        _add(buf, st_t, clack * rng.uniform(0.12, 0.32), pan=rng.uniform(-0.7, 0.7))

    # 6. Turkuaz elektrik arkı çıtırtıları (2.05s - 3.05s)
    t_arc = np.arange(int(1.0 * SR)) / SR
    arc_burst = (rng.random(len(t_arc)) > 0.992).astype(np.float64) * rng.standard_normal(len(t_arc))
    arc_sig = (_lowpass(arc_burst, 4500) * 1.4 + np.sin(2 * math.pi * 120.0 * t_arc) * 0.08) * np.exp(-t_arc * 2.2)
    _add(buf, 2.05, arc_sig * 0.45, pan=0.05)

    # 7. Uzakta çalan araba alarmları (2.60s - 5.20s)
    for beep_i in range(6):
        bt = 2.65 + beep_i * 0.42
        tb = np.arange(int(0.16 * SR)) / SR
        env = np.sin(math.pi * tb / 0.16)
        alarm = (np.sin(2 * math.pi * 1480 * tb) + 0.6 * np.sin(2 * math.pi * 1860 * tb)) * env * 0.032
        _add(buf, bt, alarm, pan=-0.65)

    # 8. Uzaylı ince buhar öksürüğü (f226 = 9.42s)
    t_cg = np.arange(int(0.45 * SR)) / SR
    env_cg = np.sin(math.pi * np.clip(t_cg / 0.14, 0, 1)) * np.exp(-t_cg * 7.5)
    cough = _bandpass_simple(rng.standard_normal(len(t_cg)), 600, 2600) * env_cg * 0.42
    _add(buf, 9.42, cough, pan=0.0)

    # 9. Göğüs çekirdeği cılız 2x bzzzt (f248 = 10.33s, f257 = 10.71s)
    for bz_t in (10.33, 10.71):
        tbz = np.arange(int(0.16 * SR)) / SR
        saw = 2.0 * ((tbz * 165.0) % 1.0) - 1.0
        bzz = _bandpass_simple(saw + rng.standard_normal(len(tbz)) * 0.4, 300, 3200) * np.exp(-tbz * 16.0) * 0.28
        _add(buf, bz_t, bzz, pan=0.0)

    # 10. Gençlerin gülme / kahkaha ritmi (f352 = 14.67s -> 26.0s)
    laugh_bursts = [
        (14.70, 5, 0.28, 0.35),   # 2. genç ilk patlama
        (16.60, 4, 0.16, -0.30),  # 1. genç kısık gülme
        (18.60, 5, 0.25, 0.30),   # 2. genç taklit kahkahası
        (23.10, 7, 0.34, 0.15),   # pıffft sonrası kopma
        (24.90, 5, 0.22, -0.20),  # nefes nefese devam
    ]
    for start_l, n_ha, amp, pan_l in laugh_bursts:
        for h in range(n_ha):
            ht = start_l + h * 0.21 + rng.uniform(-0.02, 0.02)
            th = np.arange(int(0.14 * SR)) / SR
            env_h = np.sin(math.pi * th / 0.14) ** 1.3
            f0 = (155.0 if pan_l > 0 else 190.0) - h * 5.0
            vox = (np.sin(2 * math.pi * f0 * th) + 0.5 * np.sin(2 * math.pi * f0 * 2.0 * th) + 0.3 * np.sin(2 * math.pi * f0 * 3.0 * th))
            breath = _bandpass_simple(rng.standard_normal(len(th)), 500, 2200) * 0.5
            ha_sig = _lowpass((vox * 0.22 + breath), 1400.0) * env_h * amp
            _add(buf, ht, ha_sig, pan=pan_l)

    # 11. Kuru, komik 'pıffft' buhar kaçağı sesi (f532 = 22.17s)
    t_pf = np.arange(int(0.42 * SR)) / SR
    env_pf = np.clip(t_pf / 0.015, 0, 1) * np.exp(-t_pf * 11.0)
    # Hafif komik alçalan rezonans + tıslama
    pf_tone = np.sin(2 * math.pi * np.cumsum(380.0 * np.exp(-4.5 * t_pf) + 110.0) / SR) * 0.16
    pf_hiss = _bandpass_simple(rng.standard_normal(len(t_pf)), 1200, 5200) * 0.72
    _add(buf, 22.17, (pf_tone + pf_hiss) * env_pf * 0.65, pan=0.12)

    # 12. Marmara Denizi yönünden uzak vapur düdüğü (26.4s - 29.3s)
    t_fh = np.arange(int(2.9 * SR)) / SR
    env_fh = np.clip(t_fh / 0.35, 0, 1) * np.clip((2.9 - t_fh) / 0.9, 0, 1)
    horn = (
        0.55 * np.sin(2 * math.pi * 138.6 * t_fh)
        + 0.42 * np.sin(2 * math.pi * 174.6 * t_fh)
        + 0.22 * np.sin(2 * math.pi * 277.2 * t_fh)
        + 0.12 * np.sin(2 * math.pi * 349.2 * t_fh)
    )
    horn = _lowpass(horn, 620.0) * env_fh * 0.18
    _add(buf, 26.40, horn, pan=-0.45)

    # 13. Kare 708-720 (29.50s - 30.00s) yumuşak fade-out + limiter
    fade_start = int(29.40 * SR)
    fade_len = N - fade_start
    buf[fade_start:, 0] *= np.linspace(1.0, 0.0, fade_len)
    buf[fade_start:, 1] *= np.linspace(1.0, 0.0, fade_len)

    # Soft clip & normalize
    buf = np.tanh(buf * 1.15)
    peak = np.max(np.abs(buf)) + 1e-9
    buf = (buf / peak * 0.92 * 32767.0).astype(np.int16)

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(buf.tobytes())
    print(f"[OK] 30s senkronize ses kaydedildi: {out_path} ({os.path.getsize(out_path) / 1024:.1f} KB)")


if __name__ == "__main__":
    import sys
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser()
    p.add_argument("--out", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "output", "meydanda_sert_inis_audio.wav"))
    args = p.parse_args(argv)
    generate_soundtrack(args.out)
