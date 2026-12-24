/* Prosedürel dokular: gürültü, dünya malzemeleri (renk+ışıma, normal+oyuk), ufuk katmanları, efekt atlası.
   Hepsi açılışta bir kez üretilir; oyunda hiç görsel dosyası yoktur. */
(function (g) {
  'use strict';
  const H = g.H, { clamp, lerp } = H, TAU = Math.PI * 2;
  const A = H.art = {};

  /* ---------- Döşenebilir gürültü ---------- */
  function lattice(size, freq, rng, out, amp, ridge) {
    const L = new Float32Array(freq * freq); for (let i = 0; i < L.length; i++) L[i] = rng();
    const step = freq / size;
    for (let y = 0; y < size; y++) {
      const fy = y * step, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = (y0 % freq) * freq, r1 = ((y0 + 1) % freq) * freq;
      for (let x = 0; x < size; x++) {
        const fx = x * step, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), c0 = x0 % freq, c1 = (x0 + 1) % freq;
        const a = L[r0 + c0] + (L[r0 + c1] - L[r0 + c0]) * sx, b = L[r1 + c0] + (L[r1 + c1] - L[r1 + c0]) * sx; let v = a + (b - a) * sy;
        if (ridge) v = 1 - Math.abs(v * 2 - 1);
        out[y * size + x] += v * amp;
      }
    }
  }
  function fbm(size, freq, oct, seed, ridge) {
    const o = new Float32Array(size * size), rng = H.mulberry32(seed); let a = 0.5, f = freq, sum = 0;
    for (let i = 0; i < oct; i++) { lattice(size, f, rng, o, a, ridge); sum += a; a *= 0.5; f *= 2; }
    for (let i = 0; i < o.length; i++) o[i] /= sum; return o;
  }
  let N1, N2, N3;
  function noises() { if (!N1) { N1 = fbm(512, 4, 6, 11); N2 = fbm(512, 8, 5, 23, true); N3 = fbm(512, 32, 3, 37); } }

  /* R bulut, G sırt, B ince, A yumuşak iri */
  A.noiseTex = function () {
    const s = 256, a = fbm(s, 4, 5, 101), b = fbm(s, 4, 5, 202, true), c = fbm(s, 16, 3, 303), d = fbm(s, 3, 2, 404), o = new Uint8Array(s * s * 4);
    for (let i = 0; i < s * s; i++) { o[i * 4] = clamp((a[i] - 0.25) * 2, 0, 1) * 255; o[i * 4 + 1] = clamp((b[i] - 0.3) * 1.6, 0, 1) * 255; o[i * 4 + 2] = clamp((c[i] - 0.2) * 1.7, 0, 1) * 255; o[i * 4 + 3] = clamp((d[i] - 0.2) * 1.7, 0, 1) * 255; }
    return { s, data: o };
  };

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  /* ================= Malzemeler =================
     Boyacı tek kanvasa çizer: R yükseklik, G albedo çarpanı, B ışıma. */
  const S = 512;
  const K = (h, a, e) => `rgb(${clamp(h, 0, 1) * 255 | 0},${clamp(a, 0, 1) * 255 | 0},${clamp(e || 0, 0, 1) * 255 | 0})`;
  function tiled(ctx, fn) { for (let oy = -S; oy <= S; oy += S) for (let ox = -S; ox <= S; ox += S) { ctx.save(); ctx.translate(ox, oy); fn(ctx); ctx.restore(); } }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };

  function bricks(c, rng, bw, bh, o) {
    c.fillStyle = K(o.mortar || 0.12, 0.42); c.fillRect(0, 0, S, S); const list = [];
    for (let j = 0; j < S / bh; j++) for (let i = 0; i < S / bw; i++) list.push([i * bw + (j % 2 ? bw / 2 : 0), j * bh, 0.5 + rng() * 0.22, 0.72 + rng() * 0.3, rng()]);
    tiled(c, () => { for (const b of list) { const e = o.glow && b[4] < o.glow; c.fillStyle = e ? K(0.05, 0.35, 0.42) : K(b[2], b[3]); rr(c, b[0] + 2, b[1] + 2, bw - 4, bh - 4, o.r || 4); c.fill(); } });
  }
  const rivetRow = (c, y, n, r, h, a) => { for (let i = 0; i < n; i++) { c.fillStyle = K(h - 0.25, a * 0.6); circ(c, (i + 0.5) * S / n, y + 1.5, r + 2); c.fillStyle = K(h, a); circ(c, (i + 0.5) * S / n, y, r); } };

  const WALLS = [
    function (c, rng) { bricks(c, rng, 128, 64, { r: 5, glow: 0.022 }); for (const y of [0, 256]) { c.fillStyle = K(0.3, 0.5); c.fillRect(0, y, S, 58); c.fillStyle = K(0.82, 0.86); c.fillRect(0, y + 4, S, 48); c.fillStyle = K(0.66, 0.75); c.fillRect(0, y + 14, S, 28); rivetRow(c, y + 10, 16, 5, 1, 1); rivetRow(c, y + 47, 16, 5, 1, 1); } },
    function (c, rng) {
      bricks(c, rng, 256, 128, { r: 3, mortar: 0.2 });
      tiled(c, () => { for (const [x, y, r] of [[128, 192, 88], [384, 448, 88]]) { for (let k = 0; k < 3; k++) { c.strokeStyle = K([0.95, 0.35, 0.85][k], [1, 0.6, 0.95][k]); c.lineWidth = [9, 5, 4][k]; c.beginPath(); c.arc(x, y, r - k * 15, 0, TAU); c.stroke(); } c.fillStyle = K(0.88, 0.98); for (let i = 0; i < 24; i++) { c.save(); c.translate(x, y); c.rotate(i / 24 * TAU); c.fillRect(-5, -r - 9, 10, 14); c.restore(); } for (let i = 0; i < 12; i++) { c.save(); c.translate(x, y); c.rotate(i / 12 * TAU); c.fillStyle = K(0.9, 1, i === 0 ? 0.6 : 0); c.fillRect(-2, -r + 34, 4, i % 3 ? 10 : 20); c.restore(); } } });
    },
    function (c, rng) {
      bricks(c, rng, 128, 85.34, { r: 13, mortar: 0.05 });
      const P = []; for (let i = 0; i < 9; i++) { const p = [[rng() * S, rng() * S]]; let a = 1.2 + rng(); for (let k = 0; k < 12; k++) { a += (rng() - 0.5) * 0.9; const q = p[p.length - 1]; p.push([q[0] + Math.cos(a) * 34, q[1] + Math.sin(a) * 34]); } P.push([p, 7 + rng() * 9]); }
      tiled(c, () => { c.lineCap = c.lineJoin = 'round'; for (const [p, w] of P) for (const [dw, h, a] of [[5, 0.3, 0.4], [0, 0.8, 0.62], [-w * 0.6, 1, 0.8]]) { c.strokeStyle = K(h, a); c.lineWidth = Math.max(1.5, w + dw); c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); } });
    },
    function (c, rng) {
      c.fillStyle = K(0.2, 0.55); c.fillRect(0, 0, S, S);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const x = i * 256, y = j * 128; c.fillStyle = K(0.55, 0.85 + rng() * 0.15); rr(c, x + 5, y + 5, 246, 118, 12); c.fill(); c.fillStyle = K(0.42, 0.75); rr(c, x + 22, y + 20, 212, 88, 8); c.fill(); if ((i + j) % 2) { c.fillStyle = K(0.3, 0.4, 0.55); c.fillRect(x + 44, y + 60, 168, 7); } else { for (let k = 0; k < 6; k++) { c.fillStyle = K(0.15, 0.4); c.fillRect(x + 44 + k * 30, y + 40, 14, 48); } } }
      for (let j = 0; j < 4; j++) rivetRow(c, j * 128 + 13, 12, 3.5, 0.8, 1);
    },
    function (c, rng) {
      c.fillStyle = K(0.05, 0.4); c.fillRect(0, 0, S, S); const cols = 8, L = []; for (let i = 0; i < cols; i++) { let y = 0; const w = S / cols; while (y < S) { const h = Math.min(S - y, 70 + rng() * 120); L.push([i * w, y, w, h, 0.4 + rng() * 0.5, 0.7 + rng() * 0.3]); y += h; } }
      for (const b of L) { c.fillStyle = K(b[4], b[5]); rr(c, b[0] + 2, b[1] + 2, b[2] - 4, b[3] - 4, 7); c.fill(); c.fillStyle = K(b[4] + 0.12, b[5]); c.fillRect(b[0] + b[2] * 0.36, b[1] + 6, b[2] * 0.28, b[3] - 12); }
      c.lineWidth = 6; for (const x of [96, 352]) { c.strokeStyle = K(1, 1); c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 180); c.lineTo(x + 64, 244); c.lineTo(x + 64, 400); c.lineTo(x, 464); c.lineTo(x, S); c.stroke(); c.fillStyle = K(1, 1, 0.7); circ(c, x + 64, 320, 8); }
    },
    function (c, rng) {
      c.fillStyle = K(0.4, 0.9); c.fillRect(0, 0, S, S);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const x = i * 256, y = j * 256; c.fillStyle = K(0.62, 0.98 - rng() * 0.08); rr(c, x + 6, y + 6, 244, 244, 4); c.fill(); c.fillStyle = K(0.36, 0.84); rr(c, x + 26, y + 26, 204, 204, 3); c.fill(); c.fillStyle = K(0.55, 0.94); rr(c, x + 34, y + 34, 188, 188, 3); c.fill();
        c.save(); c.beginPath(); c.rect(x + 34, y + 34, 188, 188); c.clip(); for (let k = 0; k < 13; k++) { const a = Math.PI + k / 12 * Math.PI; c.strokeStyle = K(0.95, 1); c.lineWidth = k % 2 ? 3 : 6; c.beginPath(); c.moveTo(x + 128 + Math.cos(a) * 34, y + 222 + Math.sin(a) * 34); c.lineTo(x + 128 + Math.cos(a) * 200, y + 222 + Math.sin(a) * 200); c.stroke(); } c.fillStyle = K(1, 1, 0.25); circ(c, x + 128, y + 222, 26); c.restore(); }
    }
  ];
  const METALS = [
    function (c, rng) { c.fillStyle = K(0.55, 0.85); c.fillRect(0, 0, S, S); for (let i = 0; i < 4; i++) { c.fillStyle = K(0.2, 0.4); c.fillRect(i * 128, 0, 4, S); c.fillStyle = K(0.6 + rng() * 0.1, 0.8 + rng() * 0.2); c.fillRect(i * 128 + 4, 0, 124, S); } for (let j = 0; j < 4; j++) { c.fillStyle = K(0.2, 0.4); c.fillRect(0, j * 128, S, 4); rivetRow(c, j * 128 + 18, 16, 5, 1, 1); rivetRow(c, j * 128 + 114, 16, 5, 1, 1); } },
    function (c, rng) { c.fillStyle = K(0.5, 0.9); c.fillRect(0, 0, S, S); for (let j = 0; j < 4; j++) { c.fillStyle = K(0.75, 1); c.fillRect(0, j * 128 + 8, S, 10); c.fillRect(0, j * 128 + 110, S, 10); for (let i = 0; i < 8; i++) { c.strokeStyle = K(0.85, 1); c.lineWidth = 4; c.beginPath(); c.arc(i * 64 + 32, j * 128 + 64, 20, 0, TAU); c.stroke(); c.fillStyle = K(0.95, 1); circ(c, i * 64 + 32, j * 128 + 64, 6); } } },
    function (c, rng) { bricks(c, rng, 128, 64, { r: 10, mortar: 0.15 }); },
    function (c, rng) { c.fillStyle = K(0.5, 0.92); c.fillRect(0, 0, S, S); for (let i = 0; i < 8; i++) { c.fillStyle = K(0.35, 0.7); c.fillRect(i * 64, 0, 5, S); } for (let j = 0; j < 8; j++) { c.fillStyle = K(0.4, 0.75); c.fillRect(0, j * 64, S, 4); } for (let k = 0; k < 40; k++) { c.fillStyle = K(0.8, 1); c.save(); c.translate(rng() * S, rng() * S); c.rotate(rng() * TAU); c.fillRect(-14, -1, 28, 2); c.restore(); } },
    function (c, rng) { c.fillStyle = K(0.4, 0.8); c.fillRect(0, 0, S, S); for (let j = 0; j < 8; j++) { c.fillStyle = K(0.55 + rng() * 0.2, 0.75 + rng() * 0.25); c.fillRect(0, j * 64 + 3, S, 58); } for (let i = 0; i < 4; i++) { c.fillStyle = K(0.95, 1); c.fillRect(i * 128 + 50, 0, 12, S); c.fillRect(i * 128 + 68, 0, 5, S); } },
    function (c, rng) { c.fillStyle = K(0.55, 0.96); c.fillRect(0, 0, S, S); for (let j = 0; j < 4; j++) { c.fillStyle = K(0.9, 1); c.fillRect(0, j * 128 + 6, S, 7); c.fillStyle = K(0.35, 0.85); c.fillRect(0, j * 128 + 15, S, 4); for (let i = 0; i < 8; i++) { c.fillStyle = K(0.88, 1); c.beginPath(); c.moveTo(i * 64 + 32, j * 128 + 34); c.lineTo(i * 64 + 52, j * 128 + 70); c.lineTo(i * 64 + 32, j * 128 + 106); c.lineTo(i * 64 + 12, j * 128 + 70); c.fill(); c.fillStyle = K(0.5, 0.9); c.beginPath(); c.moveTo(i * 64 + 32, j * 128 + 44); c.lineTo(i * 64 + 45, j * 128 + 70); c.lineTo(i * 64 + 32, j * 128 + 96); c.lineTo(i * 64 + 19, j * 128 + 70); c.fill(); } } }
  ];
  /* leke rengi, leke eşiği, gürültü yüksekliği, damar */
  const STAIN = [['#8a3a1c', 0.56, 0.16, 0.5], ['#3f8f80', 0.50, 0.12, 0.35], ['#4f7a30', 0.42, 0.24, 0.6], ['#cfeaff', 0.52, 0.16, 0.3], ['#7a3a66', 0.56, 0.2, 0.7], ['#c89a5a', 0.62, 0.07, 0.8]];

  A.material = function (b, wall) {
    noises();
    const cv = mk(S, S), c = cv.getContext('2d', { willReadFrequently: true }), rng = H.mulberry32(900 + b * 17 + (wall ? 1 : 0));
    (wall ? WALLS : METALS)[b](c, rng);
    const src = c.getImageData(0, 0, S, S).data, n = S * S, h = new Float32Array(n), t = new Float32Array(n), st = STAIN[b], sc = H.hex(st[0]);
    for (let i = 0; i < n; i++) h[i] = src[i * 4] / 255;
    /* pah: iki geçişli kutu bulanıklığı */
    const m = S - 1;
    for (let p = 0; p < 2; p++) { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; t[i] = (h[y * S + ((x - 1) & m)] + h[i] * 2 + h[y * S + ((x + 1) & m)]) * 0.25; } for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = (t[((y - 1) & m) * S + x] + t[y * S + x] * 2 + t[((y + 1) & m) * S + x]) * 0.25; }
    const alb = new Uint8Array(n * 4), nrm = new Uint8Array(n * 4), off = (b * 71 + (wall ? 130 : 0)) & m;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, q = ((y + off) & m) * S + ((x + off * 3) & m); const rough = N3[q], big = N1[q], vein = N2[q];
      t[i] = h[i] + (rough - 0.5) * st[2] * 1.6 + (big - 0.5) * st[2] - (vein > 0.86 ? (vein - 0.86) * st[3] * 2.2 : 0);
      let s = clamp((big + (1 - h[i]) * 0.22 + (rough - 0.5) * 0.3 - st[1]) * 5, 0, 1) * (wall ? 0.75 : 0.6);
      const a = src[i * 4 + 1] / 255 * (0.62 + 0.38 * clamp(h[i] * 1.7, 0, 1)) * (0.74 + rough * 0.5), k = i * 4;
      alb[k] = clamp(a * lerp(1, sc[0] * 1.9, s) * 0.5, 0, 1) * 255; alb[k + 1] = clamp(a * lerp(1, sc[1] * 1.9, s) * 0.5, 0, 1) * 255; alb[k + 2] = clamp(a * lerp(1, sc[2] * 1.9, s) * 0.5, 0, 1) * 255;
      alb[k + 3] = src[i * 4 + 2];
      nrm[k + 3] = clamp(0.25 + rough * 0.5 + s * 0.4, 0, 1) * 255; /* pürüz */
    }
    const str = wall ? 5.2 : 4.2;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, dx = (t[y * S + ((x + 1) & m)] - t[y * S + ((x - 1) & m)]) * str, dy = (t[((y + 1) & m) * S + x] - t[((y - 1) & m) * S + x]) * str, l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      nrm[i * 4] = (-dx * l * 0.5 + 0.5) * 255; nrm[i * 4 + 1] = (-dy * l * 0.5 + 0.5) * 255; nrm[i * 4 + 2] = clamp(0.35 + h[i] * 0.9, 0, 1) * 255; /* oyuk gölgesi */
    }
    return { s: S, alb, nrm };
  };

  /* ================= Ufuk katmanları =================
     R kenar ışığı, G sise yakınlık, B sıcak ışık, A örtü. 512×1024, dikeyde döşenir. */
  const LW = 512, LH = 1024;
  function gearPath(c, x, y, r, n, d, hole) { c.beginPath(); for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * TAU, q = (i % 4 < 2) ? r : r - d; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.moveTo(x + hole, y); c.arc(x, y, hole, 0, TAU, true); }
  function gear(c, x, y, r, n, D) { c.fillStyle = D.f; gearPath(c, x, y, r, n, r * 0.11, r * 0.74); c.fill('evenodd'); c.strokeStyle = D.f; c.lineWidth = r * 0.12; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); c.stroke(); } circ(c, x, y, r * 0.2); c.strokeStyle = D.rim; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r * 0.98, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.beginPath(); c.arc(x, y, r * 0.74, Math.PI * 0.1, Math.PI * 0.9); c.stroke(); }
  function rim(c, D, pts, w) { c.strokeStyle = D.rim; c.lineWidth = w || 2; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); }
  function tower(c, D, x, w, y, h) { c.fillStyle = D.f; c.fillRect(x - w / 2, y, w, h); rim(c, D, [[x - w / 2 + 1, y + h], [x - w / 2 + 1, y], [x + w / 2 - 1, y], [x + w / 2 - 1, y + h]], 1.6); }

  const LAYERS = [
    /* I: yüksek fırınlar, borular, zincirli potalar */
    function (c, D, rng, near) {
      const s = near ? 1.5 : 1;
      for (const [x, y, w] of near ? [[70, 120, 100], [440, 560, 120]] : [[60, 60, 64], [170, 420, 74], [330, 180, 70], [450, 640, 66], [250, 800, 60]]) {
        tower(c, D, x, w, y, 420 * s); c.fillStyle = D.f; c.beginPath(); c.moveTo(x - w * 0.72, y); c.lineTo(x - w * 0.5, y - 40 * s); c.lineTo(x + w * 0.5, y - 40 * s); c.lineTo(x + w * 0.72, y); c.fill(); c.fillRect(x - w * 0.28, y - 110 * s, w * 0.56, 80 * s); rim(c, D, [[x - w * 0.28, y - 40 * s], [x - w * 0.28, y - 110 * s], [x + w * 0.28, y - 110 * s], [x + w * 0.28, y - 40 * s]]);
        for (let k = 0; k < 7; k++) { c.fillStyle = D.f2; c.fillRect(x - w / 2 - 5, y + 30 + k * 56 * s, w + 10, 9); if (k % 2 === 0) for (let j = 0; j < 3; j++) { const wx = x - w * 0.28 + j * w * 0.28 - 4 * s, wy = y + 44 * s + k * 56 * s; c.fillStyle = rng() < 0.6 ? D.hot2 : D.f2; c.beginPath(); c.arc(wx + 4 * s, wy + 4 * s, 4 * s, Math.PI, 0); c.lineTo(wx + 8 * s, wy + 24 * s); c.lineTo(wx, wy + 24 * s); c.fill(); } }
      }
      c.strokeStyle = D.f; for (let i = 0; i < (near ? 2 : 4); i++) { const y = 140 + i * 230 + rng() * 60; c.lineWidth = 13 * s; c.beginPath(); c.moveTo(0, y); c.lineTo(140 + rng() * 80, y); c.quadraticCurveTo(260, y, 260, y + 70); c.lineTo(260, y + 120); c.quadraticCurveTo(260, y + 170, 330, y + 170); c.lineTo(LW, y + 170); c.stroke(); c.strokeStyle = D.rim; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, y - 6 * s); c.lineTo(150, y - 6 * s); c.stroke(); c.strokeStyle = D.f; }
      if (near) for (const [x, y] of [[250, 330], [180, 850]]) { c.lineWidth = 4; c.beginPath(); c.moveTo(x, y - 230); c.lineTo(x, y); c.stroke(); c.fillStyle = D.f; c.beginPath(); c.moveTo(x - 44, y); c.lineTo(x + 44, y); c.lineTo(x + 32, y + 62); c.lineTo(x - 32, y + 62); c.fill(); c.fillStyle = D.rim; c.fillRect(x - 40, y - 2, 80, 2); c.strokeStyle = D.f; c.lineWidth = 6; c.beginPath(); c.arc(x, y - 6, 40, Math.PI, 0); c.stroke(); }
    },
    /* II: saat kuleleri, dev dişliler, gül pencereler */
    function (c, D, rng, near) {
      if (!near) {
        for (const [x, y, w] of [[90, 220, 92], [400, 620, 100], [260, 40, 60]]) { tower(c, D, x, w, y, 380); c.fillStyle = D.f; c.beginPath(); c.moveTo(x - w * 0.62, y); c.lineTo(x, y - 130); c.lineTo(x + w * 0.62, y); c.fill(); rim(c, D, [[x - w * 0.62, y], [x, y - 130], [x + w * 0.62, y]]); c.fillStyle = D.lit; circ(c, x, y + 62, w * 0.34); c.strokeStyle = D.f; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y + 62); c.lineTo(x, y + 40); c.moveTo(x, y + 62); c.lineTo(x + 16, y + 70); c.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.fillStyle = D.f; circ(c, x + Math.cos(a) * w * 0.28, y + 62 + Math.sin(a) * w * 0.28, 2); } for (let k = 0; k < 4; k++) for (const d of [-1, 0, 1]) { c.fillStyle = D.hot2; rr(c, x + d * 22 - 4, y + 130 + k * 54, 8, 26, 4); c.fill(); } }
        gear(c, 250, 470, 90, 22, D); gear(c, 130, 830, 74, 18, D); gear(c, 210, 900, 40, 12, D);
      } else {
        gear(c, 40, 260, 170, 30, D); gear(c, 480, 760, 200, 34, D); gear(c, 330, 120, 74, 16, D);
        c.fillStyle = D.f; for (const x of [230, 262]) c.fillRect(x, 0, 7, LH); for (let i = 0; i < 32; i++) c.fillRect(230, i * 32, 38, 5);
      }
    },
    /* III: sera kubbeleri, kadim ağaçlar */
    function (c, D, rng, near) {
      if (!near) for (const [x, y, r] of [[130, 330, 150], [390, 820, 170]]) {
        c.strokeStyle = D.f; c.lineWidth = 6; for (let i = 0; i <= 6; i++) { const k = (i / 6 * 2 - 1) * r; c.beginPath(); c.ellipse(x, y, Math.abs(k), r * 1.15, 0, k < 0 ? Math.PI : -Math.PI / 2, k < 0 ? Math.PI * 1.5 : 0); c.stroke(); } for (let i = 0; i < 4; i++) { const a = i / 4 * 1.3; c.beginPath(); c.ellipse(x, y - Math.sin(a) * r * 1.15, Math.cos(a) * r, 9, 0, 0, TAU); c.stroke(); } c.strokeStyle = D.rim; c.lineWidth = 2.5; c.beginPath(); c.ellipse(x, y, r, r * 1.15, 0, Math.PI, TAU); c.stroke(); c.fillStyle = D.f; c.fillRect(x - r - 8, y, r * 2 + 16, 26); for (let i = 0; i < 9; i++) c.fillRect(x - r + i * r / 4 - 4, y, 8, 170); circ(c, x, y - r * 1.15 - 10, 12);
      }
      const trunk = (x, y, w, l, a, d) => { if (d < 0 || w < 1.6) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; c.strokeStyle = D.f; c.lineCap = 'round'; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2 + (rng() - 0.5) * l * 0.4, (y + y2) / 2, x2, y2); c.stroke(); if (d < 3) for (let i = 0; i < 9; i++) { c.fillStyle = rng() < 0.16 ? D.lit : D.f; c.save(); c.translate(x2 + (rng() - 0.5) * 56, y2 + (rng() - 0.5) * 44); c.rotate(rng() * TAU); c.beginPath(); c.ellipse(0, 0, 11, 4.2, 0, 0, TAU); c.fill(); c.restore(); } const n = d > 3 ? 2 : 3; for (let i = 0; i < n; i++) trunk(x2, y2, w * 0.66, l * 0.78, a + (rng() - 0.5) * 1.5, d - 1); };
      if (near) { trunk(-10, 560, 62, 150, -0.9, 5); trunk(LW + 10, 1020, 70, 160, -2.2, 5); trunk(LW, 420, 30, 90, -2.6, 4); } else { trunk(300, 560, 26, 90, -1.5, 4); trunk(40, 1000, 28, 90, -1.3, 4); }
    },
    /* IV: buz sütunları, kristaller */
    function (c, D, rng, near) {
      const shard = (x, y, w, h, up) => { c.fillStyle = D.f; c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w * 0.18, y - h * up); c.lineTo(x + w * 0.16, y - h * 0.92 * up); c.lineTo(x + w / 2, y); c.fill(); c.fillStyle = D.f2; c.beginPath(); c.moveTo(x - w * 0.18, y - h * up); c.lineTo(x + w * 0.05, y); c.lineTo(x - w / 2, y); c.fill(); rim(c, D, [[x - w / 2, y], [x - w * 0.18, y - h * up], [x + w * 0.16, y - h * 0.92 * up]], 2); };
      const n = near ? 5 : 9; for (let i = 0; i < n; i++) { const L = i % 2, x = near ? (L ? 440 + rng() * 60 : 10 + rng() * 60) : 30 + rng() * 450, y = i / n * LH + 160, k = near ? 1.7 : 1; for (let j = 0; j < 5; j++) shard(x + (j - 2) * 24 * k + rng() * 12, y, 38 * k, (110 + rng() * 170) * k * (1 - Math.abs(j - 2) * 0.24), 1); for (let j = 0; j < 5; j++) shard(x + (j - 2) * 24 * k + rng() * 12, y - 2, 34 * k, (50 + rng() * 80) * k, -1); }
      if (!near) for (const x of [180, 350]) { c.fillStyle = D.f; c.fillRect(x - 26, 0, 52, LH); for (let k = 0; k < 8; k++) { c.fillStyle = D.f2; c.fillRect(x - 32, k * 128, 64, 12); c.fillStyle = D.lit; c.fillRect(x - 14, k * 128 + 58, 28, 4); } rim(c, D, [[x - 26, 0], [x - 26, LH]]); }
    },
    /* V: yıldırım kuleleri, kablolar */
    function (c, D, rng, near) {
      const pylon = (x, y, w, h) => { c.strokeStyle = D.f; c.lineWidth = near ? 7 : 4.5; const T = (k) => w * (0.18 + 0.82 * k) / 2; c.beginPath(); c.moveTo(x - T(0), y); c.lineTo(x - T(1), y + h); c.moveTo(x + T(0), y); c.lineTo(x + T(1), y + h); const n = 8; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; c.moveTo(x - T(a), y + a * h); c.lineTo(x + T(b), y + b * h); c.moveTo(x + T(a), y + a * h); c.lineTo(x - T(b), y + b * h); c.moveTo(x - T(b), y + b * h); c.lineTo(x + T(b), y + b * h); } c.stroke(); c.fillStyle = D.f; c.fillRect(x - 3, y - 70, 6, 72); for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(x, y - 14 - i * 18, 17 - i * 3, 5, 0, 0, TAU); c.fill(); } c.fillStyle = D.hot; circ(c, x, y - 74, near ? 9 : 6); for (const d of [-1, 1]) { c.fillStyle = D.f; c.fillRect(x + (d < 0 ? -w * 0.62 : 0), y + h * 0.16, w * 0.62, 7); } };
      if (near) { pylon(90, 180, 130, 480); pylon(430, 700, 140, 500); } else { pylon(150, 120, 90, 380); pylon(380, 420, 96, 400); pylon(250, 800, 80, 330); }
      c.strokeStyle = D.f; c.lineWidth = 2.5; for (let i = 0; i < 8; i++) { const y = i * 128 + rng() * 40; c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(LW / 2, y + 90 + rng() * 70, LW, y - 20 + rng() * 50); c.stroke(); }
      for (let i = 0; i < (near ? 4 : 7); i++) { const x = rng() * LW, y = rng() * LH, w = 40 + rng() * 60; c.fillStyle = D.f; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w * 0.2, y - 16); c.lineTo(x + w, y - 4); c.lineTo(x + w * 0.4, y + 26); c.lineTo(x, y + 58); c.lineTo(x - w * 0.5, y + 30); c.fill(); rim(c, D, [[x - w, y], [x - w * 0.2, y - 16], [x + w, y - 4]]); }
    },
    /* VI: uçan tapınaklar */
    function (c, D, rng, near) {
      const temple = (x, y, w) => { c.fillStyle = D.f; const h = w * 0.62; c.beginPath(); c.moveTo(x - w * 0.62, y - h); c.lineTo(x, y - h - w * 0.26); c.lineTo(x + w * 0.62, y - h); c.fill(); rim(c, D, [[x - w * 0.62, y - h], [x, y - h - w * 0.26], [x + w * 0.62, y - h]], 2.5); c.fillRect(x - w * 0.58, y - h, w * 1.16, w * 0.07); const n = 6; for (let i = 0; i < n; i++) { const q = x - w * 0.5 + i * w / (n - 1); c.fillRect(q - w * 0.035, y - h, w * 0.07, h); c.fillStyle = D.rim; c.fillRect(q - w * 0.035, y - h * 0.9, 1.8, h * 0.8); c.fillStyle = D.f; } c.fillStyle = D.lit; c.fillRect(x - w * 0.09, y - h * 0.7, w * 0.18, h * 0.7); c.fillStyle = D.f; c.fillRect(x - w * 0.66, y, w * 1.32, w * 0.08); c.beginPath(); c.moveTo(x - w * 0.66, y + w * 0.08); c.lineTo(x + w * 0.66, y + w * 0.08); c.lineTo(x + w * 0.38, y + w * 0.34); c.lineTo(x + w * 0.1, y + w * 0.72); c.lineTo(x - w * 0.08, y + w * 0.5); c.lineTo(x - w * 0.34, y + w * 0.42); c.fill(); };
      if (near) { temple(80, 330, 200); temple(450, 860, 220); } else { temple(140, 190, 110); temple(370, 420, 130); temple(120, 690, 120); temple(400, 930, 100); }
      for (let i = 0; i < 6; i++) { const x = rng() * LW, y = rng() * LH, w = 14 + rng() * 26; c.fillStyle = D.f; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x + w, y - 4); c.lineTo(x + w * 0.3, y + w * 1.2); c.fill(); }
      if (!near) { c.strokeStyle = D.rim; c.lineWidth = 3; for (const r of [150, 162]) { c.beginPath(); c.arc(256, 560, r, 0, TAU); c.stroke(); } }
    }
  ];
  A.layer = function (b, near) {
    const cv = mk(LW, LH), c = cv.getContext('2d');
    const D = near ? { f: 'rgb(0,20,0)', f2: 'rgb(0,60,0)', rim: 'rgba(200,60,0,0.9)', hot: 'rgb(40,20,255)', hot2: 'rgb(30,20,170)', lit: 'rgb(150,60,90)' } : { f: 'rgb(0,70,0)', f2: 'rgb(0,105,0)', rim: 'rgba(150,120,0,0.85)', hot: 'rgb(60,60,230)', hot2: 'rgb(60,60,130)', lit: 'rgb(190,130,60)' };
    for (const oy of [-LH, 0, LH]) { c.save(); c.translate(0, oy); LAYERS[b](c, D, H.mulberry32(77 + b * 9 + (near ? 1 : 0)), near); c.restore(); }
    return cv;
  };

  /* ================= Efekt atlası (8×4 hücre, 128 px) ================= */
  A.SPR = { glow: 0, disc: 1, streak: 2, smoke: 3, smoke2: 4, star: 5, ring: 6, snow: 7, leaf: 8, feather: 9, coin: 10, shard: 11, glass: 12, warn: 13, flare: 14, bolt: 15, ember: 16, field: 17, bar: 18, dash: 19, frost: 20, ray: 21 };
  A.atlas = function () {
    const cv = mk(1024, 512), c = cv.getContext('2d'), rng = H.mulberry32(5);
    const cell = (i, fn) => { c.save(); c.translate((i % 8) * 128 + 64, (i >> 3) * 128 + 64); c.beginPath(); c.rect(-63, -63, 126, 126); c.clip(); fn(); c.restore(); };
    const rad = (r, st) => { const q = c.createRadialGradient(0, 0, 0, 0, 0, r); st.forEach(s => q.addColorStop(s[0], `rgba(255,255,255,${s[1]})`)); c.fillStyle = q; c.fillRect(-64, -64, 128, 128); };
    const P = A.SPR;
    cell(P.glow, () => rad(62, [[0, 1], [0.12, 0.72], [0.3, 0.34], [0.55, 0.11], [0.8, 0.025], [1, 0]]));
    cell(P.disc, () => rad(60, [[0, 1], [0.7, 1], [0.86, 0.5], [1, 0]]));
    cell(P.ember, () => rad(60, [[0, 1], [0.25, 1], [0.42, 0.42], [1, 0]]));
    cell(P.streak, () => { for (let i = 0; i < 26; i++) { const k = i / 25; c.fillStyle = `rgba(255,255,255,${0.09 * (1 - k * 0.4)})`; c.beginPath(); c.ellipse(0, 0, 60 * (1 - k * 0.55), 13 * (1 - k) + 1, 0, 0, TAU); c.fill(); } });
    for (const [id, sd] of [[P.smoke, 3], [P.smoke2, 8]]) cell(id, () => { const r = H.mulberry32(sd); for (let i = 0; i < 46; i++) { const a = r() * TAU, d = r() * 30, R = 14 + r() * 18, x = Math.cos(a) * d, y = Math.sin(a) * d, q = c.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(255,255,255,0.13)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(-64, -64, 128, 128); } });
    cell(P.star, () => { rad(30, [[0, 0.9], [0.4, 0.3], [1, 0]]); for (const a of [0, Math.PI / 2]) { c.save(); c.rotate(a); for (let i = 0; i < 16; i++) { c.fillStyle = `rgba(255,255,255,0.12)`; c.beginPath(); c.ellipse(0, 0, 62 - i * 3, 4.5 - i * 0.26, 0, 0, TAU); c.fill(); } c.restore(); } });
    cell(P.ring, () => rad(62, [[0, 0], [0.72, 0], [0.84, 0.16], [0.92, 1], [0.95, 0.85], [1, 0]]));
    cell(P.snow, () => { c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -48); c.moveTo(0, -26); c.lineTo(13, -39); c.moveTo(0, -26); c.lineTo(-13, -39); c.stroke(); c.restore(); } });
    cell(P.leaf, () => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-50, 0); c.quadraticCurveTo(0, -34, 50, 0); c.quadraticCurveTo(0, 34, -50, 0); c.fill(); });
    cell(P.feather, () => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-54, 6); c.quadraticCurveTo(-10, -30, 52, -14); c.quadraticCurveTo(20, 20, -54, 6); c.fill(); });
    cell(P.coin, () => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -46); c.lineTo(34, 0); c.lineTo(0, 46); c.lineTo(-34, 0); c.fill(); });
    cell(P.shard, () => { c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.moveTo(-40, 26); c.lineTo(10, -46); c.lineTo(42, 34); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 6; c.stroke(); });
    cell(P.glass, () => { c.fillStyle = 'rgba(255,255,255,0.75)'; for (const x of [-46, -8]) { c.beginPath(); c.moveTo(x, 63); c.lineTo(x + 34, -63); c.lineTo(x + 50, -63); c.lineTo(x + 16, 63); c.fill(); } });
    cell(P.warn, () => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-9, -46); c.lineTo(9, -46); c.lineTo(6, 16); c.lineTo(-6, 16); c.fill(); circ(c, 0, 36, 9); });
    cell(P.flare, () => { rad(62, [[0, 0.7], [0.1, 0.35], [0.4, 0.07], [1, 0]]); for (let i = 0; i < 12; i++) { c.save(); c.rotate(i / 12 * TAU + 0.13); const L = i % 3 ? 34 : 60; for (let k = 0; k < 8; k++) { c.fillStyle = 'rgba(255,255,255,0.1)'; c.beginPath(); c.ellipse(L / 2, 0, L / 2 * (1 - k * 0.08), 2.6 - k * 0.28, 0, 0, TAU); c.fill(); } c.restore(); } });
    cell(P.bolt, () => { for (let i = 0; i < 32; i++) { c.fillStyle = 'rgba(255,255,255,0.11)'; c.fillRect(-64, -(1 - i / 32) * 34, 128, (1 - i / 32) * 68); } });
    cell(P.field, () => rad(62, [[0, 0], [0.5, 0.05], [0.86, 0.26], [0.95, 0.7], [1, 0]]));
    cell(P.bar, () => { c.fillStyle = '#fff'; c.fillRect(-64, -64, 128, 128); });
    cell(P.dash, () => { c.fillStyle = '#fff'; c.fillRect(-44, -10, 88, 20); });
    cell(P.frost, () => { for (let i = 0; i < 60; i++) { c.strokeStyle = `rgba(255,255,255,${0.2 + rng() * 0.4})`; c.lineWidth = 1 + rng() * 2; const a = rng() * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 60, Math.sin(a) * 60); c.lineTo(Math.cos(a) * (20 + rng() * 30) + (rng() - 0.5) * 20, Math.sin(a) * (20 + rng() * 30)); c.stroke(); } });
    cell(P.ray, () => { const q = c.createLinearGradient(0, -64, 0, 64); q.addColorStop(0, 'rgba(255,255,255,0.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; for (let i = 0; i < 20; i++) { c.globalAlpha = 0.09; c.fillRect(-60 + i * 3, -64, 120 - i * 6, 128); } });
    return cv;
  };
})(typeof window !== 'undefined' ? window : globalThis);
