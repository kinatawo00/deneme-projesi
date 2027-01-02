/* Ses: tamamı matematikle üretilen çalgılar, 6 dünyaya bestelenmiş uyarlanır müzik, efektler ve titreşim.
   Çalgılar bir kez belleğe pişirilir; çalma sırasında yalnızca örnek tetiklenir, işlemci yükü düşük kalır. */
(function (g) {
  'use strict';
  const H = g.H, SR = 44100, TAU = Math.PI * 2, clamp = H.clamp;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  /* ================= Pişirilmiş çalgılar ================= */
  const rnd = H.mulberry32(771);
  const noise = () => rnd() * 2 - 1;
  function make(sec, fn, fade) {
    const n = Math.floor(sec * SR), o = new Float32Array(n), f = Math.floor((fade || 0.012) * SR); fn(o, n);
    for (let i = 0; i < f; i++) o[n - 1 - i] *= i / f;
    return o;
  }
  function norm(o, peak) { let m = 1e-6; for (let i = 0; i < o.length; i++) { const a = Math.abs(o[i]); if (a > m) m = a; } const k = peak / m; for (let i = 0; i < o.length; i++) o[i] *= k; return o; }
  /* durum değişkenli süzgeç: lp/bp/hp */
  function svf() { let l = 0, b = 0; return function (x, fc, q, mode) { const f = 2 * Math.sin(Math.PI * Math.min(fc, 7000) / SR); l += f * b; const h = x - l - q * b; b += f * h; return mode === 1 ? b : mode === 2 ? h : l; }; }

  const BAKE = {
    kick: () => norm(make(0.42, (o, n) => { let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += (50 + 110 * Math.exp(-t * 32) + 90 * Math.exp(-t * 170)) / SR; o[i] = Math.tanh(Math.sin(ph * TAU) * 2.6) * Math.exp(-t * 11) * Math.min(1, t * 900) + noise() * 0.22 * Math.exp(-t * 260); } }), 0.95),
    snare: () => norm(make(0.34, (o, n) => { const f = svf(), f2 = svf(); let p = 0, p2 = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += (182 + 60 * Math.exp(-t * 60)) / SR; p2 += 276 / SR; const nz = f2(f(noise(), 5200, 0.9, 0), 900, 1.1, 2); o[i] = (Math.sin(p * TAU) * 0.55 + Math.sin(p2 * TAU) * 0.2) * Math.exp(-t * 26) + nz * 0.62 * Math.exp(-t * 17); } }), 0.8),
    rim: () => norm(make(0.09, (o, n) => { for (let i = 0; i < n; i++) { const t = i / SR; o[i] = (Math.sin(t * TAU * 1720) + 0.6 * Math.sin(t * TAU * 2410)) * Math.exp(-t * 95) + noise() * 0.3 * Math.exp(-t * 300); } }), 0.7),
    hat: () => norm(make(0.07, (o, n) => { const f = svf(); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = f(noise(), 6800, 0.8, 2) * Math.exp(-t * 70); } }), 0.6),
    ohat: () => norm(make(0.3, (o, n) => { const f = svf(); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = f(noise(), 6400, 0.7, 2) * Math.exp(-t * 14); } }), 0.55),
    shaker: () => norm(make(0.13, (o, n) => { const f = svf(); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = f(noise(), 5200, 0.6, 1) * Math.sin(Math.min(1, t / 0.035) * 1.57) * Math.exp(-t * 26); } }), 0.5),
    tom: () => norm(make(0.55, (o, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += (82 + 46 * Math.exp(-t * 22)) / SR; o[i] = Math.tanh(Math.sin(p * TAU) * 1.3) * Math.exp(-t * 7) + noise() * 0.12 * Math.exp(-t * 60); } }), 0.85),
    crash: () => norm(make(1.9, (o, n) => { const f = svf(), f2 = svf(); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = f(noise(), 4800, 0.7, 2) * Math.exp(-t * 3.1) + f2(noise(), 3100, 0.5, 1) * 0.35 * Math.exp(-t * 5) + Math.sin(t * TAU * 3170 + 3 * Math.sin(t * TAU * 1430)) * 0.10 * Math.exp(-t * 4); } }, 0.3), 0.6),
    rise: () => norm(make(2, (o, n) => { const f = svf(); for (let i = 0; i < n; i++) { const t = i / n; o[i] = f(noise(), 300 + 4200 * t * t, 0.45, 1) * t * t * t; } }, 0.02), 0.55),
    anvil: () => norm(make(0.9, (o, n) => { const F = [523, 1187, 1864, 2713, 3622], D = [5, 7, 9, 13, 18], A = [0.5, 0.8, 0.6, 0.4, 0.25]; for (let i = 0; i < n; i++) { const t = i / SR; let s = 0; for (let k = 0; k < 5; k++) s += Math.sin(t * TAU * F[k]) * A[k] * Math.exp(-t * D[k]); o[i] = s + noise() * 0.4 * Math.exp(-t * 120); } }), 0.55),
    bass: () => norm(make(0.62, (o, n) => { const f = svf(), f2 = svf(); let p = 0, p2 = 0, s = 0; const w = hz(33) / SR; for (let i = 0; i < n; i++) { const t = i / SR; p = (p + w * 1.003) % 1; p2 = (p2 + w * 0.997) % 1; s += w; const saw = (p * 2 - 1) * 0.5 + (p2 * 2 - 1) * 0.5, fc = 260 + 1900 * Math.exp(-t * 9); const v = f2(f(saw, fc, 0.62, 0), fc * 1.6, 1.1, 0); o[i] = Math.tanh((v * 0.9 + Math.sin(s * TAU) * 0.24) * 1.6) * Math.min(1, t * 260) * Math.exp(-t * 3.4); } }, 0.05), 0.85),
    /* telli çalgı (arp/kalimba arası) */
    pluck: (m) => norm(make(1.5, (o, n) => { const f0 = hz(m), N = Math.floor(SR / f0 - 0.5), d = new Float32Array(N); let lp = 0; for (let i = 0; i < N; i++) { lp += (noise() - lp) * 0.42; d[i] = lp; } let p = 0, last = 0; const dec = Math.pow(0.001, 1 / (f0 * 2.3)); for (let i = 0; i < n; i++) { const v = d[p]; d[p] = (v * 0.5 + last * 0.5) * dec; last = v; p = (p + 1) % N; const t = i / SR; o[i] = v + Math.sin(t * TAU * f0) * 0.24 * Math.exp(-t * 7); } }, 0.2), 0.7),
    /* cam çan / celesta */
    bell: () => norm(make(2.0, (o, n) => { const f = hz(72); for (let i = 0; i < n; i++) { const t = i / SR; o[i] = (Math.sin(t * TAU * f + 1.1 * Math.exp(-t * 9) * Math.sin(t * TAU * f * 4)) * Math.exp(-t * 3) + 0.24 * Math.sin(t * TAU * f * 2.002) * Math.exp(-t * 4.5) + 0.10 * Math.sin(t * TAU * f * 5.4) * Math.exp(-t * 13)) * Math.min(1, t * 700); } }, 0.2), 0.6),
    /* nefesli solo */
    flute: () => norm(make(2.2, (o, n) => { const f = svf(); let p = 0; for (let i = 0; i < n; i++) { const t = i / SR, vib = 1 + 0.0052 * Math.sin(t * TAU * 5.1) * clamp((t - 0.18) * 4, 0, 1); p += hz(72) * vib / SR; const a = Math.min(1, t * 22), s = Math.sin(p * TAU) + 0.22 * Math.sin(2 * p * TAU) + 0.10 * Math.sin(3 * p * TAU); o[i] = (s + f(noise(), 2100, 0.5, 1) * (0.05 + 0.20 * Math.exp(-t * 26))) * a * (1 - 0.18 * Math.exp(-t * 5)); } }, 0.05), 0.6),
    /* sıcak synth solo */
    lead: () => norm(make(2.2, (o, n) => { const f = svf(); let a = 0, b = 0.37, c = 0; for (let i = 0; i < n; i++) { const t = i / SR, vib = 1 + 0.0048 * Math.sin(t * TAU * 5.4) * clamp((t - 0.22) * 4, 0, 1), w = hz(72) * vib / SR; a = (a + w * 1.0035) % 1; b = (b + w * 0.9965) % 1; c += w; const s = ((a * 2 - 1) + (b * 2 - 1)) * 0.42 + Math.sin(c * TAU) * 0.5; o[i] = f(s, 1150 + 2300 * Math.exp(-t * 7), 0.85, 0) * Math.min(1, t * 80); } }, 0.05), 0.6),
    /* korno benzeri yaylı/üflemeli */
    brass: () => norm(make(2.2, (o, n) => { const f = svf(); const ph = [0.1, 0.45, 0.8], dt = [1.004, 1, 0.996]; for (let i = 0; i < n; i++) { const t = i / SR; let s = 0; for (let k = 0; k < 3; k++) { ph[k] = (ph[k] + hz(60) * dt[k] / SR) % 1; s += ph[k] * 2 - 1; } const e = Math.min(1, t * 14); o[i] = f(s / 3, 360 + 1900 * e * Math.exp(-t * 1.9), 0.9, 0) * e; } }, 0.05), 0.65)
  };
  const PLUCK_BASES = [45, 50, 55, 60, 65, 70, 75, 81];

  /* Dikişsiz döngülü geniş yastık ses: frekanslar döngü boyuna tam oturur. */
  function bakePad(m) {
    const L = 3, n = L * SR, out = [new Float32Array(n), new Float32Array(n)], f0 = hz(m);
    for (let c = 0; c < 2; c++) {
      const det = c ? [-0.0061, -0.0019, 0.0034, 0.0072] : [-0.0070, -0.0031, 0.0021, 0.0058], ph = [0.13 + c * 0.2, 0.41, 0.66, 0.9 - c * 0.3], w = det.map((d) => Math.max(1, Math.round(f0 * (1 + d) * L)) / n);
      let a = 0, b = 0, e = 0; const k = clamp(f0 * 4.2 / SR * TAU * 0.5, 0.02, 0.34);
      for (let pass = 0; pass < 2; pass++) for (let i = pass ? 0 : n - 6000; i < n; i++) { let s = 0; for (let q = 0; q < 4; q++) { const v = (ph[q] + i * w[q]) % 1; s += v * 2 - 1; } a += (s * 0.25 - a) * k; b += (a - b) * k; e += (b - e) * k * 1.6; if (pass) out[c][i] = e; }
    }
    norm(out[0], 0.6); norm(out[1], 0.6); return out;
  }
  function bakeNoiseLoop() { const n = SR * 3, o = new Float32Array(n); let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const w = noise(); a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; c = 0.57 * c + w * 1.0527; o[i] = (a + b + c + w * 0.1848) * 0.12; } const f = 4000; for (let i = 0; i < f; i++) { const k = i / f; o[i] = o[i] * k + o[n - f + i] * (1 - k); } return o.slice(0, n - f); }
  function bakeIR() { const n = Math.floor(SR * 2.3), L = [new Float32Array(n), new Float32Array(n)]; for (let c = 0; c < 2; c++) { let lp = 0, hp = 0; for (let i = 0; i < n; i++) { const t = i / SR, k = 0.62 * Math.exp(-t * 1.5) + 0.05; lp += (noise() - lp) * k; hp += (lp - hp) * 0.02; L[c][i] = (lp - hp) * Math.exp(-t * 2.9) * Math.min(1, t * 90); } for (const [d, a] of c ? [[0.013, 0.5], [0.031, 0.36], [0.047, 0.25]] : [[0.017, 0.5], [0.026, 0.38], [0.053, 0.24]]) L[c][Math.floor(d * SR)] += a; } return L; }

  /* ================= Efekt örnekleri ================= */
  const modes = (F, D, A, t) => { let s = 0; for (let k = 0; k < F.length; k++) s += Math.sin(t * TAU * F[k]) * A[k] * Math.exp(-t * D[k]); return s; };
  const FX = {
    flap: () => norm(make(0.24, (o, n) => { const f = svf(); let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += (78 + 95 * Math.exp(-t * 34)) / SR; const e = Math.min(1, t * 160) * Math.exp(-t * 17); o[i] = f(noise(), 340 + 1700 * Math.exp(-t * 19), 0.7, 0) * e * 0.9 + Math.sin(p * TAU) * 0.55 * Math.exp(-t * 22); } }), 0.7),
    surge: () => norm(make(0.5, (o, n) => { const f = svf(); let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += (58 + 110 * Math.exp(-t * 18)) / SR; const e = Math.min(1, t * 90) * Math.exp(-t * 7.5); o[i] = f(noise(), 280 + 2300 * Math.exp(-t * 8), 0.6, 0) * e + Math.sin(p * TAU) * 0.6 * Math.exp(-t * 11); } }), 0.8),
    thud: () => norm(make(0.2, (o, n) => { const f = svf(); let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += (74 + 60 * Math.exp(-t * 50)) / SR; o[i] = Math.sin(p * TAU) * Math.exp(-t * 26) + f(noise(), 900, 0.8, 0) * 0.5 * Math.exp(-t * 55); } }), 0.8),
    clink: () => norm(make(0.34, (o, n) => { for (let i = 0; i < n; i++) { const t = i / SR; o[i] = modes([1310, 2170, 3480], [16, 20, 28], [0.5, 0.4, 0.3], t) + noise() * 0.4 * Math.exp(-t * 130); } }), 0.5),
    glass: () => norm(make(0.95, (o, n) => { const f = svf(), P = []; for (let k = 0; k < 16; k++) P.push([rnd() * rnd() * 0.32, 1900 + rnd() * 5200, 10 + rnd() * 20, 0.2 + rnd() * 0.5]); for (let i = 0; i < n; i++) { const t = i / SR; let s = f(noise(), 4200, 0.6, 2) * 0.7 * Math.exp(-t * 30); for (const q of P) if (t > q[0]) s += Math.sin((t - q[0]) * TAU * q[1]) * q[3] * Math.exp(-(t - q[0]) * q[2]) * 0.4; o[i] = s; } }), 0.75),
    boom: () => norm(make(1.0, (o, n) => { const f = svf(); let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += (36 + 70 * Math.exp(-t * 12)) / SR; o[i] = Math.tanh((f(noise(), 320 + 3600 * Math.exp(-t * 7), 0.7, 0) * 2.6 * Math.exp(-t * 5) + Math.sin(p * TAU) * 0.75 * Math.exp(-t * 6)) * 1.3); } }, 0.1), 0.9),
    whoosh: () => norm(make(0.75, (o, n) => { const f = svf(); for (let i = 0; i < n; i++) { const t = i / SR, e = Math.sin(Math.min(1, t / 0.75) * Math.PI); o[i] = f(noise(), 260 + 2600 * e * e, 0.5, 1) * e * e; } }), 0.7),
    zap: () => norm(make(0.55, (o, n) => { let p = 0; const f = svf(); for (let i = 0; i < n; i++) { const t = i / SR; p = (p + (96 + 24 * Math.sin(t * 190)) / SR) % 1; o[i] = f((p * 2 - 1) * 0.6 + noise() * 0.35, 900 + 2600 * Math.exp(-t * 10), 0.5, 1) * Math.min(1, t * 120) * Math.exp(-t * 4.5); } }, 0.06), 0.6),
    charge: () => norm(make(0.7, (o, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += (330 + 520 * t * t) / SR; o[i] = (Math.sin(p * TAU) + 0.25 * Math.sin(p * TAU * 2)) * Math.min(1, t * 6) * (0.55 + 0.45 * Math.sin(t * TAU * 17)) * 0.6; } }, 0.05), 0.5),
    fire: () => norm(make(0.9, (o, n) => { const f = svf(); let lp = 0; for (let i = 0; i < n; i++) { const t = i / SR; lp += (rnd() - lp) * 0.002; o[i] = f(noise(), 420 + 900 * lp, 0.8, 0) * Math.min(1, t * 14) * Math.exp(-t * 2.6); } }, 0.2), 0.7),
    slam: () => norm(make(0.55, (o, n) => { for (let i = 0; i < n; i++) { const t = i / SR; o[i] = Math.sin(TAU * (54 * t + 1.2 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 11) + modes([410, 1030, 1790, 2620], [13, 17, 22, 30], [0.35, 0.3, 0.2, 0.14], t) + noise() * 0.4 * Math.exp(-t * 80); } }), 0.8),
    ice: () => norm(make(0.28, (o, n) => { for (let i = 0; i < n; i++) { const t = i / SR, g2 = Math.sin(t * TAU * 31) > 0.3 ? 1 : 0.15; o[i] = modes([2350, 3710], [9, 13], [0.4, 0.3], t) * g2; } }), 0.4),
    beep: () => norm(make(0.13, (o, n) => { for (let i = 0; i < n; i++) { const t = i / SR; o[i] = (Math.sin(t * TAU * 740) + 0.35 * Math.sin(t * TAU * 1480)) * Math.min(1, t * 300) * Math.exp(-t * 20); } }), 0.5),
    tick: () => norm(make(0.05, (o, n) => { for (let i = 0; i < n; i++) { const t = i / SR; o[i] = (Math.sin(t * TAU * 1240) + 0.4 * Math.sin(t * TAU * 2480)) * Math.exp(-t * 120); } }), 0.45),
    spring: () => norm(make(0.42, (o, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += (210 + 330 * (1 - Math.exp(-t * 14)) + 26 * Math.sin(t * TAU * 21) * Math.exp(-t * 6)) / SR; o[i] = (Math.sin(p * TAU) + 0.3 * Math.sin(p * TAU * 2)) * Math.min(1, t * 200) * Math.exp(-t * 9); } }), 0.6)
  };

  /* ================= Besteler =================
     Derece: 0 kök, 7 bir oktav. Ezgi: [adım, derece, süre] (16'lık), her satır 32 adım. */
  const mel = (s) => s.split(' ').map((q) => q.split(',').map(Number));
  const SONGS = [
    { bpm: 126, root: 50, sc: [0, 2, 3, 5, 7, 8, 10], lead: 'lead', chords: [0, 5, 2, 6, 0, 5, 3, 4], extra: 'anvil', feel: 'drive',
      mel: ['0,4,6 6,3,2 8,2,4 12,4,4 16,5,6 22,4,2 24,2,4 28,0,4', '0,4,6 6,4,2 8,6,4 12,7,4 16,6,8 24,3,4 28,1,4', '0,4,6 6,3,2 8,2,4 12,4,4 16,5,6 22,7,2 24,9,8', '0,7,6 6,5,2 8,3,4 12,5,4 16,4,14'].map(mel), arp: [0, 2, 4, 7, 4, 2, 4, 7],
      chB: [5, 6, 0, 0, 5, 6, 2, 4], leadB: 'brass', melB: ['0,9,6 6,8,2 8,7,8 16,8,6 22,9,2 24,10,8', '0,11,6 6,10,2 8,9,8 16,7,12', '0,9,6 6,10,2 8,12,8 16,10,6 22,9,2 24,8,8', '0,11,8 8,9,8 16,11,14'].map(mel) },
    { bpm: 128, root: 52, sc: [0, 2, 3, 5, 7, 9, 10], lead: 'pluck', chords: [0, 3, 0, 3, 2, 6, 3, 4], extra: 'rim', feel: 'clock',
      mel: ['0,4,3 3,4,3 6,6,2 8,4,3 11,5,3 14,4,2 16,3,6 22,6,2 24,5,8', '0,4,3 3,4,3 6,6,2 8,7,3 11,6,3 14,4,2 16,5,6 22,3,2 24,5,8', '0,6,4 4,4,4 8,2,4 12,4,4 16,3,4 20,1,4 24,3,8', '0,5,4 4,3,4 8,5,4 12,7,4 16,8,6 22,6,2 24,4,8'].map(mel), arp: [0, 4, 2, 4, 7, 4, 2, 4],
      chB: [2, 3, 0, 0, 2, 3, 6, 6], leadB: 'flute', melB: ['0,9,4 4,11,4 8,9,8 16,10,4 20,12,4 24,10,8', '0,11,6 6,9,2 8,7,8 16,9,6 22,8,2 24,7,8', '0,9,4 4,11,4 8,13,8 16,12,6 22,11,2 24,10,8', '0,8,8 8,10,8 16,13,14'].map(mel) },
    { bpm: 124, root: 54, sc: [0, 2, 3, 5, 7, 8, 10], lead: 'flute', chords: [0, 5, 2, 6, 3, 5, 2, 6], extra: 'shaker', feel: 'dream',
      mel: ['0,4,8 8,2,4 12,4,4 16,5,12 28,4,4', '0,4,8 8,6,4 12,7,4 16,6,14', '0,7,8 8,5,4 12,3,4 16,5,8 24,7,8', '0,9,8 8,8,4 12,7,4 16,8,8 24,6,8'].map(mel), arp: [0, 2, 4, 7, 9, 7, 4, 2],
      chB: [5, 6, 0, 4, 5, 6, 0, 0], leadB: 'bell', melB: ['0,9,12 12,10,4 16,8,14', '0,7,8 8,9,8 16,8,8 24,6,8', '0,12,12 12,11,4 16,10,14', '0,11,8 8,9,8 16,7,14'].map(mel) },
    { bpm: 130, root: 48, sc: [0, 2, 3, 5, 7, 8, 10], lead: 'bell', chords: [0, 5, 2, 6, 0, 5, 3, 4], extra: 'ice', feel: 'crystal',
      mel: ['0,7,6 6,6,2 8,4,8 16,5,6 22,4,2 24,2,8', '0,4,6 6,3,2 8,2,4 12,4,4 16,3,6 22,1,2 24,6,8', '0,7,6 6,8,2 8,9,8 16,9,6 22,7,2 24,5,8', '0,5,4 4,7,4 8,10,8 16,8,8 24,6,4 28,4,4'].map(mel), arp: [7, 4, 9, 4, 7, 2, 4, 2],
      chB: [3, 0, 5, 4, 3, 0, 6, 6], leadB: 'flute', melB: ['0,10,6 6,9,2 8,7,8 16,9,6 22,8,2 24,7,8', '0,9,8 8,12,8 16,11,8 24,8,8', '0,10,6 6,11,2 8,12,8 16,11,6 22,9,2 24,7,8', '0,8,6 6,9,2 8,10,8 16,13,14'].map(mel) },
    { bpm: 134, root: 43, sc: [0, 1, 3, 5, 7, 8, 10], lead: 'lead', chords: [0, 1, 0, 6, 0, 1, 5, 1], extra: 'tom', feel: 'storm',
      mel: ['0,7,3 3,7,3 6,8,2 8,7,8 16,10,4 20,8,4 24,12,8', '0,11,3 3,11,3 6,12,2 8,11,8 16,10,4 20,8,4 24,6,8', '0,7,3 3,7,3 6,8,2 8,9,4 12,11,4 16,12,8 24,10,8', '0,12,6 6,11,2 8,9,8 16,10,8 24,8,8'].map(mel), arp: [0, 0, 7, 0, 4, 0, 5, 4],
      chB: [5, 6, 0, 0, 5, 6, 1, 1], leadB: 'brass', melB: ['0,12,6 6,11,2 8,9,8 16,10,6 22,11,2 24,13,8', '0,14,4 4,11,4 8,9,8 16,7,3 19,7,3 22,8,2 24,9,8', '0,12,6 6,13,2 8,14,8 16,13,8 24,10,8', '0,12,8 8,10,8 16,8,14'].map(mel) },
    { bpm: 132, root: 45, sc: [0, 2, 3, 5, 7, 8, 10], lead: 'brass', chords: [0, 5, 2, 6, 5, 6, 0, 0], extra: 'snare', feel: 'hero',
      mel: ['0,7,4 4,11,8 12,10,2 14,9,2 16,9,6 22,10,2 24,7,8', '0,11,4 4,13,8 12,12,2 14,11,2 16,10,6 22,11,2 24,8,8', '0,12,4 4,12,8 12,14,4 16,15,6 22,16,2 24,13,8', '0,16,4 4,14,4 8,11,8 16,11,4 20,13,4 24,14,8'].map(mel), arp: [0, 4, 7, 9, 7, 4, 7, 9],
      chB: [2, 6, 5, 5, 2, 6, 3, 4], leadB: 'lead', melB: ['0,11,6 6,12,2 8,13,8 16,13,6 22,12,2 24,10,8', '0,12,8 8,9,4 12,10,4 16,12,14', '0,11,6 6,12,2 8,13,8 16,15,6 22,14,2 24,13,8', '0,14,8 8,12,8 16,13,8 24,15,8'].map(mel) }
  ];
  const deg = (S, d) => S.root + S.sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  /* Parça akışı: her satır 8 ölçü. m: ezgi (A/B), d: davul (1 tam, 2 yarım tempo), h: eşlik sesi, c: karşı ezgi, e: taban enerji */
  const FORM = [{ m: 'A', d: 1, e: 0 }, { m: 'A', d: 1, h: 1, c: 1, e: 0.12 }, { m: 'B', d: 1, c: 1, e: 0.22 }, { m: 'A', d: 2, brk: 1, e: 0 }, { m: 'B', d: 1, h: 1, c: 1, e: 0.3 }, { m: 'A', d: 1, h: 1, oct: 1, e: 0.35 }];
  /* Ezgi tek parça halinde oktav kaydırılır; notalar ayrı ayrı katlanınca çizgisi bozuluyordu. */
  const tune = (S) => { const f = (M) => { let a = 0, n = 0; for (const p of M) for (const q of p) { a += deg(S, q[1]) * q[2]; n += q[2]; } return 12 * Math.round((74 - a / n) / 12); }; S.tA = f(S.mel); S.tB = f(S.melB); };
  /* m'nin altındaki en yakın akor sesi */
  const under = (S, ch, m, gap) => { let best = m - 12; for (let k = -21; k < 28; k += 7) for (const q of [0, 2, 4]) { const v = deg(S, ch + q + k); if (v <= m - gap && v > best) best = v; } return best; };
  const near = (m, lo, hi) => { while (m < lo) m += 12; while (m > hi) m -= 12; return m; };

  SONGS.forEach(tune);
  const GAIN = { play: 0.40, menu: 0.30, duck: 0.19, off: 0 };
  const ENV = [ /* dünya ortam rüzgârı: bant frekansı, seviye */ [240, 0.10], [420, 0.07], [620, 0.06], [900, 0.10], [340, 0.15], [520, 0.07]];

  class Audio {
    constructor() {
      this.raw = {}; this.buf = {}; this.ready = false; this.ctx = null; this.mode = 'menu'; this.biome = 0; this.intensity = 0; this.iSm = 0; this.step = 0; this.next = 0; this.last = {}; this.suspended = false;
      this.set = { volume: 0.8, music: true, sfx: true, haptics: true }; this.sh = { thrust: 0, wind: 0 };
      const q = this.queue = []; for (const k in BAKE) if (k !== 'pluck') q.push(() => { this.raw[k] = [BAKE[k]()]; });
      for (const m of PLUCK_BASES) q.push(() => { this.raw['p' + m] = [BAKE.pluck(m)]; }); for (const m of [48, 60, 72]) q.push(() => { this.raw['pad' + m] = bakePad(m); });
      for (const k in FX) q.push(() => { this.raw['fx_' + k] = [FX[k]()]; }); q.push(() => { this.raw.noise = [bakeNoiseLoop()]; }); q.push(() => { this.raw.ir = bakeIR(); });
    }
    /* Boş zamanda parça parça hazırlanır; açılışı bekletmez. */
    bakeSome(ms) { const t = Date.now(); while (this.queue.length && Date.now() - t < ms) this.queue.shift()(); if (!this.queue.length && this.ctx && !this.ready) this.upload(); return this.queue.length; }
    upload() { for (const k in this.raw) { const d = this.raw[k], b = this.ctx.createBuffer(d.length, d[0].length, SR); for (let c = 0; c < d.length; c++) b.getChannelData(c).set(d[c]); this.buf[k] = b; } this.raw = {}; this.graph2(); this.ready = true; }

    /* İlk dokunuşta çağrılır. */
    unlock() {
      if (!this.ctx) { const C = g.AudioContext || g.webkitAudioContext; if (!C) return; try { this.attach(new C({ latencyHint: 'interactive' })); } catch (e) { return; } }
      if (this.ctx.state !== 'running' && !this.suspended && this.ctx.resume) { const p = this.ctx.resume(); if (p && p.catch) p.catch(function () {}); }
    }
    attach(ctx) {
      this.ctx = ctx; const G = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; }; this.G = G;
      const lim = this.lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 9; lim.attack.value = 0.003; lim.release.value = 0.16; lim.connect(ctx.destination);
      this.master = G(0, lim); this.sfxBus = G(0.58, this.master); this.loopBus = G(1, this.sfxBus); this.musicBus = G(0, this.master);
      this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 6000; this.tone.Q.value = 0.4; this.tone.connect(this.musicBus);
      this.side = G(1, this.tone); this.drums = G(0.92, this.tone); this.lead = G(1, this.tone);
      this.bassF = ctx.createBiquadFilter(); this.bassF.type = 'lowpass'; this.bassF.frequency.value = 700; this.bassF.Q.value = 0.8; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 58; hp.Q.value = 0.5; this.bassF.connect(hp); hp.connect(this.side);
      this.padF = ctx.createBiquadFilter(); this.padF.type = 'lowpass'; this.padF.frequency.value = 1100; this.padF.Q.value = 0.3; this.padF.connect(this.side);
      /* yankı: 0.235 sn, sıcak */
      const d = ctx.createDelay(1), f = ctx.createBiquadFilter(), fb = G(0.24); d.delayTime.value = 0.235; f.type = 'lowpass'; f.frequency.value = 2100; this.echo = G(0.26); this.echo.connect(d); d.connect(f); f.connect(fb); fb.connect(d); f.connect(this.tone);
      this.applySettings(this.set); if (!this.queue.length) this.upload();
    }
    graph2() {
      const ctx = this.ctx, G = this.G; const cv = ctx.createConvolver(); cv.normalize = true; cv.buffer = this.buf.ir; this.rev = G(1, cv); this.revOut = G(1.25, this.tone); cv.connect(this.revOut); this.revS = null;
      const cv2 = ctx.createConvolver(); cv2.buffer = this.buf.ir; this.sfxRev = G(1, cv2); cv2.connect(G(0.9, this.sfxBus));
      const loop = (type, fq, q) => { const s = ctx.createBufferSource(); s.buffer = this.buf.noise; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = fq; f.Q.value = q; const a = G(0, this.loopBus); s.connect(f); f.connect(a); s.start(0, Math.random() * 2); return { f, a }; };
      this.jet = loop('lowpass', 420, 0.9); this.jetHi = loop('bandpass', 1500, 0.7); this.wind = loop('bandpass', 700, 0.6); this.air = loop('bandpass', 240, 0.8);
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 72; this.hum = G(0, this.loopBus); o.connect(this.hum); o.start(); this.humO = o;
    }
    applySettings(s) { this.set = s; if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(Math.pow(clamp(s.volume, 0, 1), 1.5) * 1.05, t, 0.03); this.sfxBus.gain.setTargetAtTime(s.sfx ? 0.58 : 0, t, 0.03); this.fadeMusic(0.12); }
    fadeMusic(k) { if (this.ctx) this.musicBus.gain.setTargetAtTime(this.set.music ? GAIN[this.mode] * 1.7 : 0, this.ctx.currentTime, k); }
    setMode(m) { if (m === this.mode) return; const was = this.mode; this.mode = m; if (m === 'play' && was === 'menu') { this.step = 0; this.cycle = 0; } this.fadeMusic(m === 'duck' ? 0.08 : 0.3); if (this.ctx) this.tone.frequency.setTargetAtTime(m === 'duck' ? 900 : m === 'menu' ? 4200 : 9500, this.ctx.currentTime, 0.18); }
    /* yeni koşu: parça kaldığı yerden akar, ezgi her denemede başa sarmaz */
    restart() { this.iSm *= 0.4; }
    setBiome(b) { if (b === this.biome) return; this.biome = b; this.step = 0; this.cycle = 0; }
    suspend() { this.suspended = true; if (this.ctx && this.ctx.state === 'running') { this.master.gain.cancelScheduledValues(0); this.master.gain.value = 0; const p = this.ctx.suspend(); if (p && p.catch) p.catch(function () {}); } }
    resume() { this.suspended = false; if (this.ctx) { const c = this.ctx, p = c.state !== 'running' ? c.resume() : null, go = () => { this.next = 0; this.applySettings(this.set); }; if (p && p.then) p.then(go, function () {}); else go(); } }

    /* ---------- Örnek tetikleme ---------- */
    hit(name, t, vol, rate, to, o) {
      const b = this.buf[name]; if (!b) return null; const c = this.ctx, s = c.createBufferSource(); s.buffer = b; if (rate !== 1) s.playbackRate.value = rate; const v = c.createGain(); s.connect(v); let out = v;
      if (o && o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); v.connect(p); out = p; } out.connect(to); if (o) { if (o.rev && this.rev) { const r = c.createGain(); r.gain.value = o.rev; out.connect(r); r.connect(o.sfx ? this.sfxRev : this.rev); } if (o.echo) { const e = c.createGain(); e.gain.value = o.echo; out.connect(e); e.connect(this.echo); } }
      if (o && o.dur) { const a = o.att || 0.002, r = o.rel || 0.09; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + a); v.gain.setValueAtTime(vol, t + Math.max(a, o.dur)); v.gain.linearRampToValueAtTime(0, t + Math.max(a, o.dur) + r); if (o.loop) s.loop = true; s.start(t); s.stop(t + Math.max(a, o.dur) + r + 0.02); }
      else { v.gain.value = vol; s.start(t); } return s;
    }
    note(inst, m, t, dur, vol, o) {
      o = o || {}; if (inst === 'pluck') { let b = PLUCK_BASES[0]; for (const q of PLUCK_BASES) if (Math.abs(q - m) < Math.abs(b - m)) b = q; return this.hit('p' + b, t, vol, Math.pow(2, (m - b) / 12), o.to || this.lead, o); }
      if (inst === 'pad') { let b = 48; for (const q of [60, 72]) if (Math.abs(q - m) < Math.abs(b - m)) b = q; return this.hit('pad' + b, t, vol, Math.pow(2, (m - b) / 12), o.to || this.padF, Object.assign({ dur, loop: true }, o)); }
      const base = inst === 'bass' ? 33 : inst === 'brass' ? 60 : 72; return this.hit(inst, t, vol, Math.pow(2, (m - base) / 12), o.to || this.lead, inst === 'bell' ? o : Object.assign({ dur }, o));
    }

    /* ---------- Sıralayıcı ---------- */
    pump() { if (!this.ready || this.suspended || !this.ctx || this.ctx.state !== 'running') return; const now = this.ctx.currentTime; if (!this.set.music) { this.next = 0; return; } if (this.next < now - 0.05) this.next = now + 0.06; this.schedule(now + (this.horizon || 0.14)); }
    schedule(until) { while (this.next < until) { const S = SONGS[this.biome], d = 60 / S.bpm / 4; this.playStep(S, this.step, this.next, d); this.next += d; this.step++; if (this.step >= 128) { this.step = 0; this.cycle = (this.cycle || 0) + 1; } } }
    playStep(S, st, t, d) {
      const play = this.mode !== 'menu', I = this.iSm += (this.intensity - this.iSm) * 0.05, bar = st >> 4, s16 = st & 15, s32 = st & 31, ph = (st >> 5) & 3, cy = (this.cycle || 0) % FORM.length, F = play ? FORM[cy] : FORM[(this.cycle || 0) & 1 ? 2 : 0], B = F.m === 'B', ch = (B ? S.chB : S.chords)[bar], hum = 0.94 + 0.12 * (((st * 7919 + cy * 104729) % 97) / 97), tn = this.intensityTone(I);
      if (s16 === 0 && this.padF.frequency) { this.padF.frequency.setTargetAtTime((play ? 850 : 1050) + clamp(tn + F.e, 0, 1.1) * 1500, t, 0.5); this.bassF.frequency.setTargetAtTime(1000 + tn * 1700, t, 0.3); }
      /* yastık: dörtlü akor, yakın sesler */
      if (s16 === 0) { const L = d * 16; [0, 2, 4, S.feel === 'dream' || S.feel === 'hero' ? 8 : 6].forEach((k, i) => { if (i === 3 && !play && S.feel === 'storm') return; const m = near(deg(S, ch + k), 53, 69); this.note('pad', m, t, L * 0.94, (play ? 0.115 : 0.17), { att: play ? 0.12 : 0.5, rel: 0.5, rev: 0.35, pan: (i - 1.5) * 0.4 }); }); if (!play) this.note('pad', near(deg(S, ch), 36, 47), t, L * 0.94, 0.13, { att: 0.5, rel: 0.6 }); }

      if (!play) { /* menü: seyrek arp ve uzaktan ezgi */
        if (s16 % 2 === 0) { const k = S.arp[(st >> 1) & 7], q = (st >> 1) & 7; if (q !== 3 && q !== 6) this.note('pluck', near(deg(S, ch + k), 57, 80), t, 0, 0.42 * (s16 === 0 ? 1.2 : 0.85), { rev: 0.4, echo: 0.8, pan: Math.sin(st * 0.7) * 0.5 }); }
        for (const n of (B ? S.melB : S.mel)[ph]) if (n[0] === s32 && (ph & 1 || (this.cycle || 0) & 2)) this.note(S.lead === 'bell' ? 'bell' : 'flute', deg(S, n[1]) + (B ? S.tB : S.tA), t, n[2] * d * 0.92, 0.17, { att: 0.04, rel: 0.2, rev: 0.7, echo: 0.5 });
        return; }

      const half = F.d === 2 && I < 0.7, full = !half || ph > 0, f = S.feel, dr = this.drums, fill = st >= 120;
      if (st === 0 && cy !== 3) this.hit('crash', t, cy === 0 ? 0.20 : 0.28, 1, dr, { pan: -0.25, rev: 0.3 });
      if (st === 112 && (cy === 1 || cy === 3 || cy === 4)) this.hit('rise', t, 0.30, 2 / (d * 16), dr, { rev: 0.3 });
      /* davullar */
      if (full) {
        let k = s16 % 4 === 0 ? 1 : 0; if (f === 'dream') k = s16 === 0 || s16 === 10 || (s16 === 8 && I > 0.3) ? 1 : 0; if (f === 'clock') k = s16 === 0 || s16 === 6 || s16 === 8 || (s16 === 14 && I > 0.35) ? 1 : 0;
        if (I > 0.35 && (s32 === 27 || s32 === 14) && f !== 'clock') k = 0.75;
        if (half) k = s16 === 0 || (s16 === 10 && ph > 1) ? 0.9 : 0; if (fill && cy === 3) k = 0;
        if (k) { this.hit('kick', t, 0.46 * k, 1, dr); const q = this.side.gain; q.cancelScheduledValues(t); q.setValueAtTime(0.46, t); q.linearRampToValueAtTime(1, t + 0.2); }
        if (half ? s16 === 8 : s16 === 4 || s16 === 12) this.hit('snare', t, f === 'dream' ? 0.36 : 0.52, f === 'dream' ? 1.12 : f === 'storm' ? 0.88 : 1, dr, { rev: 0.35 }); else if (!half && (s32 === 31 || s32 === 23 || (s32 === 7 && cy > 0))) this.hit('snare', t, 0.10 + 0.07 * I, 1.08, dr, { rev: 0.2 });
        const h16 = !half && I + F.e > 0.3; if (s16 % 2 === 0 || h16) this.hit('hat', t, (s16 % 4 === 2 ? 0.40 : s16 % 2 ? 0.15 : 0.22) * (0.8 + 0.2 * Math.sin(st * 1.7)) * hum, 0.97 + (st % 3) * 0.03, dr, { pan: 0.25 }); if (s16 === 14 && bar % 2) this.hit('ohat', t, 0.22, 1, dr, { pan: 0.25 });
      } else if (s16 % 4 === 0) this.hit('hat', t, 0.2, 1, dr, { pan: 0.25 });
      if (fill) { const k = st - 120, P = [[0, 2, 4, 6], [0, 3, 4, 6, 7], [0, 1, 2, 4, 6], [0, 2, 4, 5, 6, 7], [0, 3, 6], [0, 1, 2, 3, 4, 5, 6, 7]][cy].indexOf(k); if (P >= 0) this.hit(cy === 3 ? 'snare' : 'tom', t, (cy === 3 ? 0.12 + k * 0.035 : 0.32) * hum, cy === 3 ? 1.1 : 1.5 - k * 0.09, dr, { rev: 0.4, pan: (k - 3.5) * 0.13 }); }
      /* dünya rengi */
      if (S.extra === 'anvil' && s32 === 12) this.hit('anvil', t, 0.15, 0.75, dr, { rev: 0.8, pan: -0.5 }); if (S.extra === 'rim' && [0, 3, 6, 10, 12].indexOf(s16) >= 0) this.hit('rim', t, s16 === 0 ? 0.24 : 0.15, s16 % 6 ? 0.9 : 1.12, dr, { pan: s16 % 2 ? -0.6 : 0.6, rev: 0.25 }); if (S.extra === 'shaker') this.hit('shaker', t, s16 % 4 === 2 ? 0.34 : 0.17, 1, dr, { pan: -0.35 });
      if (S.extra === 'ice' && (s32 === 6 || s32 === 21)) this.note('bell', deg(S, ch + 4) + 36, t, 0, 0.05, { rev: 0.9, echo: 0.6, pan: 0.5 }); if (S.extra === 'tom' && [0, 3, 6, 11, 14].indexOf(s16) >= 0) this.hit('tom', t, 0.20, s16 === 11 ? 1.2 : 0.85, dr, { rev: 0.25, pan: s16 === 11 ? 0.4 : -0.3 }); if (S.extra === 'snare' && full && s32 >= 26 && s32 % 2 === 0) this.hit('snare', t, 0.12 + (s32 - 26) * 0.014, 1.1, dr, { rev: 0.4 });
      /* bas */
      const br = near(deg(S, ch), 33, 44); let bn = null;
      if (half) { if (s16 === 0) bn = br; else if (s16 === 10) bn = br + 7; } else if (f === 'dream') { if ([0, 6, 10, 14].indexOf(s16) >= 0) bn = s16 === 14 ? br + 12 : br; } else if (f === 'clock') { if ([0, 3, 6, 8, 11, 14].indexOf(s16) >= 0) bn = s16 === 6 || s16 === 14 ? br + 12 : br; } else if (s16 % 4 !== 0 || f === 'storm' || f === 'hero') bn = s16 % 4 === 2 || (f === 'hero' && s16 % 8 === 7) ? br + 12 : br;
      if (bn !== null && (full || s16 % 8 === 0)) this.note('bass', bn, t, d * (half ? 7 : f === 'dream' ? 3 : 0.92), s16 % 4 === 2 ? 0.25 : 0.29, { to: this.bassF, rel: 0.05 });
      /* arpej */
      const as = f === 'dream' || f === 'hero' ? 1 : 2; if (s16 % 2 === 0 || I > 0.45 || as === 1) { const k = S.arp[(as === 1 ? st : st >> 1) & 7]; this.note(f === 'crystal' ? 'bell' : 'pluck', near(deg(S, ch + k) + 12, 60, 83), t, 0, (s16 % 4 === 0 ? 0.32 : 0.21) * (f === 'crystal' ? 0.5 : 1) * (0.75 + 0.45 * I) * hum * (half ? 1.25 : B ? 0.8 : 1), { echo: 0.45, rev: 0.16, pan: Math.sin(st * 0.79) * 0.6 }); }
      /* ezgi */
      const M = (B ? S.melB : S.mel)[ph], Ld = B ? S.leadB : S.lead, tr = B ? S.tB : S.tA, LV = { pluck: 0.75, bell: 0.38, flute: 0.30, lead: 0.34, brass: 0.34 };
      if (!F.brk || ph > 1 || I > 0.7) for (const n of M) {
        const m0 = deg(S, n[1]) + tr, dur = n[2] * d * 0.9;
        if (n[0] === s32) {
          const o = { rev: 0.32, echo: 0.6, rel: 0.12, att: Ld === 'flute' ? 0.03 : Ld === 'brass' ? 0.02 : 0.008 }; this.note(F.brk ? 'bell' : Ld, m0, t, dur, (F.brk ? 0.30 : LV[Ld]) * hum, o);
          if (F.oct || I > 0.75) this.note(Ld === 'bell' ? 'flute' : 'bell', m0 + 12, t, dur, 0.11, { rev: 0.5, echo: 0.4 });
          if (F.h && n[2] >= 4) this.note(Ld === 'flute' ? 'lead' : 'flute', under(S, ch, m0, 3), t, dur, 0.13, { rev: 0.4, att: 0.04, rel: 0.2, pan: -0.3 });
          if ((cy === 4 || cy === 5) && s32 % 16 === 0) this.note('brass', near(deg(S, ch), 50, 61), t, d * 14, 0.13, { rev: 0.4, att: 0.06, rel: 0.3, pan: 0.25 });
        }
        /* karşı ezgi: uzun notaların boşluğunda kısa bir cevap */
        if (F.c && n[2] >= 8) { const q = s32 - n[0] - 4; if (q >= 0 && q < 4 && n[0] + n[2] > s32) this.note('pluck', near(deg(S, ch + [4, 2, 4, 7][q]) + 24, 72, 86), t, 0, 0.26 * hum, { echo: 0.7, rev: 0.3, pan: 0.45 }); }
      }
    }
    intensityTone(I) { return clamp(I, 0, 1); }

    /* ---------- Sürekli katmanlar ---------- */
    frame(o) {
      if (!this.ready || this.suspended) return; const t = this.ctx.currentTime, th = o.thrust || 0, w = o.wind || 0, E = ENV[this.biome]; this.intensity = o.intensity || 0;
      if (Math.abs(th - this.sh.thrust) > 0.02 || (th === 0 && this.sh.thrust !== 0)) { this.sh.thrust = th; this.jet.a.gain.setTargetAtTime(th * 0.42, t, 0.045); this.jet.f.frequency.setTargetAtTime(260 + th * 420, t, 0.06); this.jetHi.a.gain.setTargetAtTime(th * 0.075, t, 0.05); this.hum.gain.setTargetAtTime(th * 0.055, t, 0.05); this.humO.frequency.setTargetAtTime(66 + th * 18, t, 0.12); }
      if (Math.abs(w - this.sh.wind) > 0.03 || (w === 0 && this.sh.wind !== 0)) { this.sh.wind = w; this.wind.a.gain.setTargetAtTime(w * 0.42, t, 0.12); this.wind.f.frequency.setTargetAtTime(480 + w * 700, t, 0.15); }
      const q = o.air === false ? 0 : 1; if (q !== this.sh.air || this.biome !== this.sh.b) { this.sh.air = q; this.sh.b = this.biome; this.air.f.frequency.setTargetAtTime(E[0], t, 0.4); this.air.a.gain.setTargetAtTime(E[1] * q, t, 0.4); }
    }

    /* ---------- Tek seferlik efektler ---------- */
    fx(n, vol, rate, o) { this.hit('fx_' + n, this.ctx.currentTime + ((o && o.at) || 0), vol, rate, this.sfxBus, Object.assign({ sfx: 1 }, o)); }
    tone1(inst, m, vol, at, o) { this.note(inst, m, this.ctx.currentTime + (at || 0), (o && o.dur) || 0.5, vol, Object.assign({ to: this.sfxBus, sfx: 1, rev: 0.25 }, o)); }
    sfx(n, a) {
      this.haptic(n, a); if (!this.ready || !this.set.sfx || this.suspended || this.ctx.state !== 'running') return; const now = this.ctx.currentTime, gap = GAP[n] === undefined ? 0.03 : GAP[n]; if (now - (this.last[n] || -9) < gap) return; this.last[n] = now;
      const r = 0.95 + Math.random() * 0.1, S = SONGS[this.biome], T = (d) => near(deg(S, d) + 24, 69, 93), pan = a && a.pan ? a.pan * 0.6 : 0, P5 = [0, 2, 4, 6, 7];
      switch (n) {
        case 'start': this.fx('surge', 0.9, 0.85, { rev: 0.3 }); break;
        case 'flap': this.fx('flap', 0.62, r, { pan }); break;
        case 'surge': this.fx('surge', 0.62, r * 1.05); break;
        case 'kick': this.fx('flap', 0.5, 1.25); this.fx('clink', 0.3, r, { rev: 0.2 }); this.tone1('pluck', T(4), 0.4, 0.02); break;
        case 'apex': this.tone1('bell', T(7), 0.3, 0, { rev: 0.4 }); break;
        case 'wall': this.fx('thud', 0.38, r); break;
        case 'land': this.fx('thud', 0.32, r * 0.86); break;
        case 'shard': { const k = Math.min(9, a || 0), d = P5[k % 5] + 7 * Math.floor(k / 5); this.tone1('bell', T(0) + deg(S, d) - deg(S, 0), 0.30, 0, { rev: 0.22 }); this.tone1('pluck', T(0) + deg(S, d) - deg(S, 0), 0.22, 0); break; }
        case 'chest': this.fx('slam', 0.4, 1.5); [0, 2, 4, 7, 9].forEach((d, i) => this.tone1('bell', T(0) + deg(S, d) - deg(S, 0), 0.30, 0.04 + i * 0.055, { rev: 0.4 })); break;
        case 'glass': this.fx('glass', 0.62, r, { rev: 0.25 }); this.fx('thud', 0.4, 1.2); break;
        case 'near': this.fx('whoosh', 0.34, 1.7, { pan }); this.tone1('bell', T(4), 0.16, 0.04, { rev: 0.4 }); break;
        case 'record': [0, 2, 4, 7].forEach((d, i) => this.tone1('bell', T(d), 0.24, i * 0.07, { rev: 0.4 })); break;
        case 'glassBump': this.fx('clink', 0.55, r * 0.8); break;
        case 'bump': this.fx('spring', 0.5, r); break;
        case 'turbo': this.fx('whoosh', 0.7, 1, { rev: 0.3 }); this.fx('surge', 0.7, 0.8); [0, 4, 7, 11].forEach((d, i) => this.tone1('pluck', T(0) + deg(S, d) - deg(S, 0), 0.34, i * 0.045)); break;
        case 'shieldFull': [0, 4, 7].forEach((d, i) => this.tone1('flute', T(0) - 12 + deg(S, d) - deg(S, 0), 0.20, i * 0.07, { dur: 0.35, rel: 0.4, rev: 0.5 })); break;
        case 'shieldBreak': case 'turboBreak': this.fx('glass', 0.55, 0.72, { rev: 0.35 }); this.fx('boom', 0.5, 1.25); break;
        case 'checkpoint': [0, 2, 4, 7].forEach((d, i) => this.tone1('brass', near(deg(S, d) + 12, 57, 76), 0.24, i * 0.09, { dur: 0.4, rel: 0.4, rev: 0.5 })); this.fx('fire', 0.4, 1.1); break;
        case 'rocketWarn': this.fx('beep', 0.85, 1, { pan }); this.fx('beep', 0.75, 1, { pan, at: 0.18 }); break;
        case 'rocketLock': this.fx('beep', 1.05, 1.34, { pan }); this.fx('beep', 1.05, 1.34, { pan, at: 0.09 }); break;
        case 'rocketFire': this.fx('whoosh', 0.62, 1.15, { pan }); break;
        case 'rocketBoom': this.fx('boom', 0.55, 1.2, { pan }); break;
        case 'laserWarn': this.fx('charge', 0.42, 1); break;
        case 'laserFire': this.fx('zap', 0.9, r); break;
        case 'flameWarn': this.fx('clink', 0.42, 0.72); this.fx('clink', 0.42, 0.72, { at: 0.13 }); break;
        case 'flameFire': this.fx('fire', 0.55, 1); break;
        case 'crushWarn': this.fx('clink', 0.55, 0.55); break;
        case 'crushSlam': this.fx('slam', 0.46, r * 0.9, { rev: 0.2 }); break;
        case 'surgeWarn': this.fx('boom', 0.5, 0.5, { rev: 0.5 }); this.fx('fire', 0.4, 0.6, { at: 0.2 }); break;
        case 'vineWarn': this.fx('whoosh', 0.34, 0.6); this.fx('tick', 0.6, 0.6, { at: 0.12 }); break;
        case 'vineHit': this.fx('whoosh', 0.6, 0.85); this.fx('thud', 0.55, 0.7); break;
        case 'boltWarn': this.fx('charge', 0.4, 1.25); break;
        case 'boltHit': this.fx('zap', 0.85, 0.8 * r); this.fx('boom', 0.42, 1.0, { rev: 0.5 }); break;
        case 'slabWarn': this.fx('ice', 0.7, 0.6); this.fx('thud', 0.35, 0.6, { at: 0.1 }); break;
        case 'gearTick': this.fx('clink', 0.34, 0.5, { rev: 0.35 }); this.fx('thud', 0.26, 1.2); break;
        case 'rod': this.fx('zap', 0.8, 1.3); [0, 4, 7, 12].forEach((d, i) => this.tone1('brass', near(deg(S, 0) + 12 + d, 57, 80), 0.24, i * 0.07, { dur: 0.35, rel: 0.5, rev: 0.6 })); break;
        case 'tick': this.fx('tick', 1, 1.1); this.fx('beep', 0.4, 0.8); break;
        case 'cine': this.fx('boom', 0.5, 0.6, { rev: 0.7 }); [0, 7].forEach((d, i) => this.tone1('brass', near(deg(S, 0) + d, 43, 56), 0.28, 0.5 + i * 0.24, { dur: 1.1, rel: 0.9, rev: 0.7 })); break;
        case 'icicleShake': this.fx('ice', 0.95, 1); break;
        case 'icicleDrop': this.fx('whoosh', 0.5, 1.5); break;
        case 'icicleBreak': this.fx('glass', 0.42, 1.3); break;
        case 'die': this.fx('boom', 0.8, 0.95, { rev: 0.4 }); this.fx('slam', 0.5, 0.7); [4, 2, 0].forEach((d, i) => this.tone1('brass', near(deg(S, d), 45, 60), 0.26, 0.12 + i * 0.16, { dur: 0.3, rel: 0.5, rev: 0.6 })); break;
        case 'win': [0, 2, 4, 7, 9, 11].forEach((d, i) => { this.tone1('brass', near(deg(S, d) + 12, 55, 79), 0.24, i * 0.10, { dur: i > 4 ? 0.9 : 0.25, rel: 0.6, rev: 0.6 }); this.tone1('bell', T(0) + deg(S, d) - deg(S, 0), 0.2, i * 0.10, { rev: 0.5 }); }); break;
        case 'thunder': this.fx('boom', 0.30, 0.55, { rev: 0.7, at: 0.25 }); break;
        case 'firework': this.fx('boom', 0.22, 1.6 + Math.random() * 0.5, { rev: 0.5 }); break;
        case 'star': { const m = [69, 74, 81][a || 0]; this.fx('slam', 0.42, 1 + (a || 0) * 0.15, { rev: 0.3 }); this.tone1('bell', m, 0.46, 0, { rev: 0.5 }); this.tone1('bell', m + 7, 0.24, 0.03, { rev: 0.5 }); break; }
        case 'coin': this.tone1('bell', 81 + (a || 0) % 14 * 0.5, 0.30, 0, { rev: 0.1 }); break;
        case 'buy': [0, 4, 7, 12, 16].forEach((d, i) => this.tone1('pluck', 67 + d, 0.42, i * 0.06, { rev: 0.35 })); this.fx('clink', 0.3, 1.2); break;
        case 'quest': [0, 7, 12].forEach((d, i) => this.tone1('bell', 72 + d, 0.26, i * 0.09, { rev: 0.5 })); break;
        case 'deny': this.fx('thud', 0.4, 0.8); break;
        case 'ui': this.fx('tick', 0.95, r); break;
      }
    }
    haptic(n) { const h = HAP[n]; if (!h || !this.set.haptics) return; const t = Date.now(); if (t - (this.hT || 0) < 28 && h[1] < 150) return; this.hT = t; try { if (g.AndroidBridge && g.AndroidBridge.vibrate) g.AndroidBridge.vibrate(h[0], h[1]); else if (g.navigator && g.navigator.vibrate && this.ctx) g.navigator.vibrate(h[0]); } catch (e) { /* titreşim yoksa sessizce geç */ } }
  }
  const GAP = { flap: 0.045, wall: 0.09, land: 0.12, shard: 0.03, laserFire: 0.12, laserWarn: 0.2, flameFire: 0.2, boltHit: 0.1, boltWarn: 0.2, vineWarn: 0.2, gearTick: 0.3, crushSlam: 0.12, crushWarn: 0.2, firework: 0.09 };
  /* [ms, şiddet 0–255] */
  const HAP = { start: [22, 120], flap: [8, 46], surge: [12, 70], kick: [16, 120], wall: [9, 60], land: [8, 50], shard: [6, 40], chest: [28, 150], glass: [30, 170], bump: [18, 120], turbo: [45, 190], shieldFull: [22, 110], shieldBreak: [60, 230], turboBreak: [40, 200], checkpoint: [40, 150], rocketLock: [14, 100], boltHit: [24, 140], vineHit: [20, 120], surgeWarn: [60, 130], rod: [40, 190], tick: [10, 70], rocketBoom: [30, 160], crushSlam: [12, 70], die: [90, 255], star: [26, 180], buy: [24, 130], quest: [20, 110], deny: [14, 60], ui: [7, 40] };

  H.Audio = Audio; H.audio = new Audio(); H.SONGS = SONGS;
})(typeof window !== 'undefined' ? window : globalThis);
