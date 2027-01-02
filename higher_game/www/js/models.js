/* Prosedürel 3B modeller: şaft modülleri, kirişler, engeller, 5 kahraman.
   Birimler dünya pikseli; +y aşağı, +z kameraya doğru. */
(function (g) {
  'use strict';
  const H = g.H, { lerp, WALL_L, WALL_R } = H, TAU = Math.PI * 2;
  const MB = () => new H.MeshBuilder(4096);
  const mul = (c, k) => { c = typeof c === 'string' ? H.hex(c) : c; return [c[0] * k, c[1] * k, c[2] * k]; };
  const mix = (a, b, t) => H.mix3(typeof a === 'string' ? H.hex(a) : a, typeof b === 'string' ? H.hex(b) : b, t);
  const M = H.models = { MODULE_H: 520, DEPTH: 250 };

  function gearPoly(r, n, d, tw) { const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, s = TAU / n; const q = tw || 0; p.push([Math.cos(a) * (r - d), Math.sin(a) * (r - d)], [Math.cos(a + s * 0.2 + q) * r, Math.sin(a + s * 0.2 + q) * r], [Math.cos(a + s * 0.48 + q) * r, Math.sin(a + s * 0.48 + q) * r], [Math.cos(a + s * 0.68) * (r - d), Math.sin(a + s * 0.68) * (r - d)]); } return p; }
  function gear(m, r, n, z0, z1, col, o) {
    o = o || {}; const d = o.d || r * 0.17; m.mat(col, { metal: 0.85, rough: 0.35, tex: o.tex === undefined ? 0.6 : o.tex });
    /* göbek açıklıkları için dişli halka + kollar */
    const N = Math.max(24, n * 2), base = m.n; const ri = r * 0.68, ro = r - d * 0.6;
    m.push(); for (let i = 0; i < n; i++) { const a = i / n * TAU, s = TAU / n * 0.52; const c0 = [Math.cos(a), Math.sin(a)], c1 = [Math.cos(a + s), Math.sin(a + s)], k = 0.9, c2 = [Math.cos(a + s * 0.82), Math.sin(a + s * 0.82)], c3 = [Math.cos(a + s * 0.18), Math.sin(a + s * 0.18)]; m.extrude([[c0[0] * ro * k, c0[1] * ro * k], [c0[0] * ro, c0[1] * ro], [c3[0] * r, c3[1] * r], [c2[0] * r, c2[1] * r], [c1[0] * ro, c1[1] * ro], [c1[0] * ro * k, c1[1] * ro * k]], z0 + 0.4, z1 - 0.4, 0.7); }
    ringBand(m, ri, ro, z0, z1, N, Math.min(1.4, r * 0.06));
    const arms = o.arms || 5; for (let i = 0; i < arms; i++) { m.push().rotZ(i / arms * TAU); m.box(r * 0.12, -r * 0.075, z0 + 0.6, ri + 1, r * 0.075, z1 - 0.8, 0.8); m.pop(); }
    ringBand(m, r * 0.07, r * 0.25, z0 - 0.5, z1 + 1.2, 16, 1); m.pop(); return base;
  }
  /* ringBand'in yay hâli */
  function arcBand(m, ri, ro, z0, z1, a0, a1, N, bev) {
    const zf = z1 - bev; for (let i = 0; i < N; i++) {
      const a = lerp(a0, a1, i / N), b = lerp(a0, a1, (i + 1) / N), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), P = (c, s, r, z) => [c * r, s * r, z], mx = Math.cos((a + b) / 2), my = Math.sin((a + b) / 2);
      m.quad(P(ca, sa, ri + bev, z1), P(cb, sb, ri + bev, z1), P(cb, sb, ro - bev, z1), P(ca, sa, ro - bev, z1), [0, 0, 1]);
      m.quad(P(ca, sa, ro - bev, z1), P(cb, sb, ro - bev, z1), P(cb, sb, ro, zf), P(ca, sa, ro, zf), [mx * 0.7, my * 0.7, 0.7]); m.quad(P(ca, sa, ri, zf), P(cb, sb, ri, zf), P(cb, sb, ri + bev, z1), P(ca, sa, ri + bev, z1), [-mx * 0.7, -my * 0.7, 0.7]);
      m.quad(P(ca, sa, ro, zf), P(cb, sb, ro, zf), P(cb, sb, ro, z0), P(ca, sa, ro, z0), [mx, my, 0], [1, 1, 0.5, 0.5]); m.quad(P(ca, sa, ri, z0), P(cb, sb, ri, z0), P(cb, sb, ri, zf), P(ca, sa, ri, zf), [-mx, -my, 0], [0.4, 0.4, 0.95, 0.95]);
    }
  }
  function ringBand(m, ri, ro, z0, z1, N, bev) {
    const zf = z1 - bev;
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU, b = (i + 1) / N * TAU, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), P = (c, s, r, z) => [c * r, s * r, z]; const mx = Math.cos((a + b) / 2), my = Math.sin((a + b) / 2);
      m.quad(P(ca, sa, ri + bev, z1), P(cb, sb, ri + bev, z1), P(cb, sb, ro - bev, z1), P(ca, sa, ro - bev, z1), [0, 0, 1]);
      m.quad(P(ca, sa, ro - bev, z1), P(cb, sb, ro - bev, z1), P(cb, sb, ro, zf), P(ca, sa, ro, zf), [mx * 0.7, my * 0.7, 0.7]);
      m.quad(P(ca, sa, ri, zf), P(cb, sb, ri, zf), P(cb, sb, ri + bev, z1), P(ca, sa, ri + bev, z1), [-mx * 0.7, -my * 0.7, 0.7]);
      m.quad(P(ca, sa, ro, zf), P(cb, sb, ro, zf), P(cb, sb, ro, z0), P(ca, sa, ro, z0), [mx, my, 0], [1, 1, 0.6, 0.6]);
      m.quad(P(ca, sa, ri, z0), P(cb, sb, ri, z0), P(cb, sb, ri, zf), P(ca, sa, ri, zf), [-mx, -my, 0], [0.5, 0.5, 0.9, 0.9]);
    }
  }
  const col2 = (r, h, seg) => { const p = []; for (let i = 0; i <= 8; i++) p.push([r * (1 - 0.06 * Math.abs(i / 8 - 0.4)), h * i / 8]); return p; };

  /* ================= Şaft modülü ================= */
  M.shaft = function (b) {
    const B = H.BIOMES[b], m = MB(), MH = M.MODULE_H, D = M.DEPTH, rng = H.mulberry32(300 + b), lamps = [];
    const wall = H.hex(B.wall), trim = H.hex(B.trim), dark = mul(wall, 0.62); m.uvs = 1 / 210;
    const W = (k, o) => m.mat(mul(wall, k), Object.assign({ metal: 0.05, rough: 0.8, tex: 1 }, o)), T = (k, o) => m.mat(mul(trim, k || 1), Object.assign({ metal: 0.85, rough: 0.35, tex: 0.35 }, o));

    for (const side of [0, 1]) {
      m.push(); if (side) { m.move(420, 0, 0); m.scale(-1, 1, 1); }
      /* ön ayak */
      W(0.72); m.box(-90, 0, -34, WALL_L - 1, MH, 0, 3, 0.7);
      T(0.62); m.box(WALL_L - 6.5, 0, -10, WALL_L, MH, 3, 1.6, 0.5);
      /* girintili panel (derinlik boyunca kararma/aydınlanma) */
      W(1); const px = 4, zs = [-34, -96, -118, -196, -D];
      for (let k = 0; k < 4; k++) for (let r = 0; r < 4; r++) { const y0 = r * MH / 4, y1 = y0 + MH / 4, t = r % 2 ? 1 : 0.62, u = r % 2 ? 0.62 : 1; m.quad([px, y0, zs[k]], [px, y0, zs[k + 1]], [px, y1, zs[k + 1]], [px, y1, zs[k]], [1, 0, 0], [t, t, u, u]); }
      /* gömme ayaklar */
      W(0.92); m.box(-20, 0, -120, WALL_L + 1, MH, -96, 3); m.box(-20, 0, -D - 6, WALL_L + 2, MH, -196, 4);
      /* kornişler */
      for (const y of [0, MH / 2]) {
        W(0.8); m.box(-20, y - 13, -D, WALL_L + 3, y + 13, -3, 3); T(0.8); m.box(-20, y - 17, -D, WALL_L + 7, y - 11, -4, 2); T(0.5); m.box(-20, y + 10, -D, WALL_L + 5, y + 15, -5, 2);
      }
      /* dünya süsleri */
      const n = (z0, z1) => (z0 + z1) / 2;
      const lamp = (x, y, z, r, em) => { lamps.push({ x: side ? 420 - x : x, y, z, r: em || 1 }); };
      if (b === 0) {
        T(0.75, { tex: 0.7 }); for (const [z, r] of [[-150, 9], [-172, 5.5]]) { m.push().move(WALL_L - 8, 0, z); m.lathe([[r, 0], [r, MH]], 12); for (let k = 0; k < 8; k++) m.lathe([[r, k * 65 + 28], [r + 2.6, k * 65 + 29], [r + 2.6, k * 65 + 35], [r, k * 65 + 36]], 12); m.pop(); }
        for (const y of [120, 380]) { m.mat('#ff8a3a', { em: 0.95, tex: 0 }); for (let k = 0; k < 4; k++) m.box(px, y - 36 + k * 20, -86, px + 2, y - 26 + k * 20, -46, 0); W(0.55); m.box(px, y - 46, -90, px + 8, y - 40, -42, 1); m.box(px, y + 44, -90, px + 8, y + 50, -42, 1); for (let k = 0; k < 5; k++) m.box(px + 1, y - 44, -88 + k * 11, px + 5, y + 46, -85 + k * 11, 0.6); lamp(px + 12, y, -62, 1); }
      } else if (b === 1) {
        for (const [y, r, z] of [[130, 44, -66], [395, 34, -60], [330, 26, -160]]) { m.push().move(px + 7, y, z).rotY(Math.PI / 2); gear(m, r, Math.round(r / 2.6), -4, 5, mul(trim, 0.8)); m.pop(); }
        m.push().move(px + 4, 130, -158).rotY(Math.PI / 2); ringBand((T(0.95), m), 26, 34, -3, 8, 28, 2); m.mat('#ffe2a8', { em: 0.62, tex: 0 }); m.push().rotX(Math.PI / 2); m.disc(27, 2, 28, 1); m.pop(); T(0.25); for (let i = 0; i < 12; i++) { m.push().rotZ(i / 12 * TAU); m.box(20, -1, 2, 25, 1, 4, 0); m.pop(); } m.box(-1.3, -20, 3, 1.3, 2, 5, 0); m.push().rotZ(1.9); m.box(-1.3, -14, 3, 1.3, 2, 5, 0); m.pop(); m.pop(); lamp(px + 20, 130, -158, 0.9);
      } else if (b === 2) {
        for (let v = 0; v < 7; v++) { const z = -44 - rng() * 190, y0 = rng() * MH, L = 90 + rng() * 150, pts = []; let q = 0; for (let i = 0; i <= 9; i++) { q += (rng() - 0.5) * 7; pts.push([WALL_L - 2 + Math.sin(i * 1.3 + v) * 3, y0 + i / 9 * L, z + q]); } m.mat(mix('#2f4a24', '#5d7a34', rng()), { metal: 0, rough: 0.9, tex: 0.4 }); m.tube(pts, (t) => 2.8 * (1 - t * 0.6), 6); for (let i = 1; i < 10; i++) for (const s of [-1, 1]) leaf(m, pts[i][0] + 2, pts[i][1], pts[i][2] + s * 3, 11 + rng() * 6, s, rng); }
        for (const y of [150, 420]) { T(0.7); m.tube([[px, y - 62, -66], [px + 22, y - 66, -66], [px + 24, y - 44, -66]], 1.4, 6); m.push().move(px + 24, y - 32, -66); m.lathe([[1.5, -13], [7, -9], [8, -7]], 10); m.lathe([[7, 7], [5, 10], [0, 12]], 10); m.mat('#f3ffb0', { em: 1, tex: 0 }); m.sphere(5.6, 10); m.pop(); lamp(px + 24, y - 32, -66, 1); }
      } else if (b === 3) {
        for (const [y, z, k] of [[256, -64, 1], [520, -150, 1.2], [256, -164, 0.8]]) for (let i = 0; i < 7; i++) { const h = (28 + rng() * 58) * k; m.push().move(px + 6 + rng() * 10, y - 12, z + (i - 3) * 9).rotX((i - 3) * 0.13 + (rng() - 0.5) * 0.2).rotZ(0.12 + rng() * 0.25); m.mat(mix('#6fa8cc', '#d8f2ff', rng()), { em: 0.13, metal: 0.35, rough: 0.12, tex: 0.1 }); m.crystal(6, 5 + rng() * 5, h, 0.86); m.pop(); }
        for (const y of [128, 388]) { m.mat('#9fe6ff', { em: 0.95, tex: 0 }); m.box(px, y - 40, -70, px + 3, y + 40, -62, 0); T(0.6); m.box(px, y - 48, -76, px + 6, y - 40, -56, 1.5); m.box(px, y + 40, -76, px + 6, y + 48, -56, 1.5); lamp(px + 12, y, -66, 0.8); }
      } else if (b === 4) {
        T(0.95, { rough: 0.25 }); for (const y of [40, 300]) { m.push().move(px + 10, y, -64); m.cyl(4, 0, 180, 10); for (let k = 0; k < 11; k++) { m.push().move(0, 14 + k * 15, 0).rotX(Math.PI / 2); m.torus(8, 3, 16, 6); m.pop(); } m.mat('#ff8a9a', { em: 1, tex: 0 }); m.push().move(0, -8, 0); m.sphere(7, 12); m.pop(); m.pop(); lamp(px + 14, y - 8, -64, 1); T(0.95, { rough: 0.25 }); }
        m.mat('#2a1830', { metal: 0.1, rough: 0.6, tex: 0.3 }); for (let i = 0; i < 4; i++) { const z = -130 - i * 16, p = []; for (let k = 0; k <= 10; k++) p.push([px + 6 + Math.sin(k / 10 * Math.PI) * 12, k * 26 + i * 40, z]); m.tube(p, 2, 6); }
      } else {
        for (const y of [150, 410]) { W(0.75); m.box(px, y - 86, -90, px + 3, y + 76, -44, 0); T(1); m.push().move(px + 3, y - 60, -67).rotY(Math.PI / 2); for (let i = 0; i <= 10; i++) { m.push().rotZ(Math.PI + i / 10 * Math.PI); m.box(9, -0.9, 0, i % 2 ? 17 : 23, 0.9, 2.5, 0.6); m.pop(); } m.push().rotX(Math.PI / 2); m.disc(7, 2, 16, 1); m.pop(); m.pop(); m.push().move(px + 12, y + 62, -67); T(0.9); m.lathe([[3, 0], [9, -4], [11, -12], [12, -13]], 14); m.mat('#fff0b8', { em: 1, tex: 0 }); m.lathe([[9, -12], [6, -20], [2.5, -29], [0, -34]], 10); m.pop(); lamp(px + 14, y + 40, -67, 1.1); }
      }
      m.pop();
    }

    /* arka kemer: ufuk katmanlarının görüldüğü açıklık */
    const z0 = -D - 14, z1 = -D + 8;
    for (const x of [44, 376]) { W(0.85); m.push().move(x, 0, -D - 4); m.lathe(col2(15, MH), 18, { flute: 0.045, fluteN: 12 }); T(0.7); for (const y of [0, MH / 2]) { m.lathe([[15, y + 13], [19, y + 16], [19, y + 22], [15, y + 26]], 18); m.lathe([[15, y - 26], [21, y - 20], [21, y - 13], [15, y - 9]], 18); } m.pop(); }
    const arch = (fn, n) => { const p = [[28, -12], [392, -12], [392, 132], [364, 132]]; for (let i = 0; i <= n; i++) { const t = i / n, q = fn(t); p.push([364 - t * 308, q]); } p.push([28, 132]); return p; };
    W(0.8);
    if (b === 0) { m.extrude(arch(t => 132 - 92 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), 22), z0, z1, 3); T(0.6); m.tube(Array.from({ length: 23 }, (_, i) => { const a = Math.PI * i / 22; return [210 - Math.cos(a) * 154, 132 - Math.sin(a) * 92, z1 + 1]; }), 3.4, 6); T(0.8); for (let i = 1; i < 12; i++) { m.push().move(28 + i * 30.3, 4, z1); m.sphere(3.4, 8); m.pop(); } }
    else if (b === 1) { m.extrude(arch(t => { const u = Math.abs(2 * t - 1); return 132 - 112 * Math.pow(1 - Math.pow(u, 1.7), 0.72); }, 24), z0, z1, 3); T(0.7); m.push().move(210, 66, z1 - 6); ringBand(m, 30, 37, -4, 6, 32, 2); for (let i = 0; i < 12; i++) { m.push().rotZ(i / 12 * TAU); m.box(8, -1.2, -2, 31, 1.2, 3, 0.6); m.pop(); } ringBand(m, 5, 9, -3, 6, 16, 1); m.pop(); }
    else if (b === 2) { m.extrude(arch(t => 132 - 100 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), 22), z0, z1, 3); T(0.55); for (let k = 1; k < 6; k++) m.tube(Array.from({ length: 17 }, (_, i) => { const a = Math.PI * i / 16; return [210 - Math.cos(a) * 154 * (1 - k * 0.0) + (k - 3) * 0, 132 - Math.sin(a) * (100 - k * 16), z1 - 4]; }), 1.6, 5); for (let v = 0; v < 10; v++) { const x = 60 + rng() * 300, y0 = 30 + rng() * 30, L = 40 + rng() * 110; m.mat(mix('#2f4a24', '#5d7a34', rng()), { metal: 0, rough: 0.9, tex: 0.3 }); m.tube([[x, y0, z1 + 4], [x + 3, y0 + L * 0.5, z1 + 5], [x - 2, y0 + L, z1 + 4]], 1.5, 5, { sway: t => t * 0.6 }); for (let i = 1; i < 6; i++) leaf(m, x, y0 + i / 6 * L, z1 + 6, 11, i % 2 ? 1 : -1, rng); } }
    else if (b === 3) { const r2 = H.mulberry32(9); m.extrude(arch(t => 132 - 86 * Math.pow(Math.sin(Math.PI * t), 0.5) - (Math.round(t * 22) % 2 ? 16 * r2() : 0), 22), z0, z1, 3); for (let i = 0; i < 17; i++) { const x = 60 + i * 18.7, t = (364 - x) / 308; m.push().move(x, 126 - 86 * Math.pow(Math.sin(Math.PI * t), 0.5), z1 - 3); m.mat(mix('#8fc4e4', '#e6f8ff', rng()), { em: 0.12, metal: 0.3, rough: 0.12, tex: 0 }); m.crystal(5, 4 + rng() * 3, 26 + rng() * 44, 0.12); m.pop(); } }
    else if (b === 4) { m.extrude(arch(t => 132 - 96 * (t < 0.16 ? t / 0.16 : t > 0.84 ? (1 - t) / 0.16 : 1), 12), z0, z1, 3); T(0.7); for (let i = 0; i < 10; i++) { const x = 66 + i * 29; m.tube([[x, 2, z1 + 2], [x + 14, 32, z1 + 2], [x + 29, 2, z1 + 2]], 2, 5); } }
    else { m.extrude(arch(t => 132 - 98 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), 24), z0, z1, 3); T(1); m.tube(Array.from({ length: 25 }, (_, i) => { const a = Math.PI * i / 24; return [210 - Math.cos(a) * 154, 132 - Math.sin(a) * 98, z1 + 1]; }), 3, 6); m.push().move(210, 18, z1 + 1); for (let i = 0; i < 16; i++) { m.push().rotZ(i / 16 * TAU); m.box(11, -1.3, 0, i % 2 ? 19 : 27, 1.3, 3, 0.6); m.pop(); } m.push().rotX(Math.PI / 2); m.sphere(10, 14, 0.5); m.pop(); m.pop(); for (let i = 0; i < 22; i++) m.box(34 + i * 16, -6, z1, 43 + i * 16, 4, z1 + 4, 1); }
    return { mesh: m.data(), lamps };
  };
  function leaf(m, x, y, z, s, side, rng) {
    m.push().move(x, y, z).rotZ(side * (0.5 + rng() * 0.8)).rotY(rng() * 1.6 - 0.8); const c = mix('#4a7a2c', '#a8c84a', rng() * rng()); m.mat(c, { metal: 0, rough: 0.7, tex: 0.1, sway: 0.35 });
    m.quad([0, 0, 0], [side * s * 0.45, -s * 0.28, 1.5], [side * s, 0, 0], [side * s * 0.45, s * 0.28, 1.5], [0, -0.2, 1], [0.7, 1, 1.15, 0.9]); m.pop();
  }

  /* ================= Kiriş ================= */
  function spikes(m, x0, x1, y, up, B, z) {
    const n = Math.max(2, Math.round((x1 - x0) / 11)), s = (x1 - x0) / n, hot = H.hex(B.hot);
    for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) { const h = (row ? 9 : 11) + (i % 2 ? 1.5 : 0); m.push().move(x0 + (i + 0.5) * s, y, (z || 0) - 8 - row * 20); m.mat(mix(mul(B.metal, 0.5), hot, 0.35), { metal: 0.9, rough: 0.25, tex: 0.15 }); const q = up ? -1 : 1; m.lathe([[s * 0.44, 0, 0, 0.0], [s * 0.2, q * h * 0.58, 0, 0.28], [0.15, q * h, 0, 1]], 5); m.pop(); }
  }
  M.beam = function (m, e, b, seed) {
    const B = H.BIOMES[b], { x0, x1, y0, y1 } = e, w = x1 - x0, h = y1 - y0, D = 58, rng = H.mulberry32((seed || 0) + (x0 * 7 + y0 * 3 | 0));
    const metal = H.hex(B.metal), trim = H.hex(B.trim); m.uvs = 1 / 130;
    const BM = (k, o) => m.mat(mul(metal, k), Object.assign({ metal: 0.7, rough: 0.45, tex: 1 }, o)), T = (k, o) => m.mat(mul(trim, k), Object.assign({ metal: 0.95, rough: 0.28, tex: 0.4 }, o)), hot = (k) => m.mat(B.hot, { em: k === undefined ? 1 : k, tex: 0, metal: 0 });
    const gapL = e.att !== 'L', gapR = e.att !== 'R';
    /* gövde */
    BM(0.82); m.box(x0, y0 + 3, -D, x1, y1 - 3, -4, 1.5, 0.45);
    BM(1.05); m.box(x0, y0, -D - 2, x1, y0 + 7, 0, 2, 0.5); BM(0.75); m.box(x0, y1 - 6, -D - 2, x1, y1, 0, 1.6, 0.4);
    const n = Math.max(1, Math.round(w / 36)); for (let i = 1; i < n; i++) { const x = x0 + w * i / n; BM(0.95); m.box(x - 2.5, y0 + 6, -5, x + 2.5, y1 - 5, -1, 1); }
    /* açıklığa bakan başlık */
    for (const s of [gapL ? 0 : -1, gapR ? 1 : -1]) { if (s < 0) continue; const a = s ? x1 - 13 : x0, c = s ? x1 : x0 + 13; T(0.86); m.box(a, y0 - 1.2, -D - 3, c, y1 + 0.6, 2.2, 2.6, 0.5); T(0.55); m.box(a + 3.4, y0 + 5, 1.6, c - 3.4, y1 - 6, 3.2, 1); hot(1); if (s) m.box(x1 - 1.6, y0 + 2, -D + 6, x1 + 0.5, y1 + 0.8, 3, 0.4, 1); else m.box(x0 - 0.5, y0 + 2, -D + 6, x0 + 1.6, y1 + 0.8, 3, 0.4, 1); }
    /* ölümcül alt kenar */
    hot(1); m.box(x0 + (gapL ? 0 : 2), y1 - 1.9, -3, x1 - (gapR ? 0 : 2), y1 + 0.9, 2.4, 0.5, 1); BM(0.5); for (let q = 0; q < Math.round(w / 24); q++) { const xx = x0 + 8 + q * 24; if (xx + 10 < x1) m.box(xx, y1 - 1, -D + 4, xx + 9, y1 + 0.5, -10, 0.4, 0.6); }
    /* güvenli üst yüz: soğuk ışıklı ince şerit */
    if (!e.st) { m.mat(B.rim, { em: 0.34, tex: 0, metal: 0 }); m.box(x0 + 4, y0 - 0.5, -2, x1 - 4, y0 + 0.9, 1.2, 0.3, 1); }

    if (h > 40) { /* büyük blok: çerçeve + madalyon */
      BM(0.6); m.box(x0 + 14, y0 + 13, -5, x1 - 14, y1 - 12, -1.8, 1); if (w > 60) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.min(h * 0.3, w * 0.22, 20); m.push().move(cx, cy, -2); emblem(m, b, r, B, trim); m.pop(); }
      for (const [x, y] of [[x0 + 19, y0 + 18], [x1 - 19, y0 + 18], [x0 + 19, y1 - 17], [x1 - 19, y1 - 17]]) { T(0.9); m.push().move(x, y, -1.5); m.sphere(2.3, 8); m.pop(); }
    }
    else for (let i = 0; i < n; i++) {
      const c = x0 + w * (i + 0.5) / n, cy = (y0 + y1) / 2 + 0.5;
      if (w / n < 22) continue;
      if (b === 0) { if (i % 2 === 0) { m.mat('#ff7a2e', { em: 0.6, tex: 0 }); for (let k = -1; k <= 1; k++) m.box(c - 8, cy - 1 + k * 4.4, -5, c + 8, cy + 1 + k * 4.4, -3.2, 0); } else { T(0.8); m.push().move(c, 0, -2).rotZ(Math.PI / 2); m.pop(); for (const d of [-7, 0, 7]) { m.push().move(c + d, cy, -4); m.sphere(2.2, 8); m.pop(); } } }
      else if (b === 1) { m.push().move(c, cy, -4).rotZ(i * 0.4); gear(m, 9, 10, 0, 3.4, mul(trim, 0.95), { tex: 0.2 }); m.pop(); }
      else if (b === 2) { BM(1.2); m.box(c - 10, cy - 5, -5, c + 10, cy + 5, -2.4, 1.6); }
      else if (b === 3) { m.mat('#9fe6ff', { em: 0.5, tex: 0 }); m.box(c - 9, cy - 1, -5, c + 9, cy + 1, -3, 0); }
      else if (b === 4) { T(1, { rough: 0.2 }); for (const d of [-6, 0, 6]) m.box(c + d - 1.8, y0 + 1, -D, c + d + 1.8, y1 - 0.5, 1.4, 1.2); }
      else { T(1); m.push().move(c, cy, -3.5); m.extrude([[0, -7], [9, 0], [0, 7], [-9, 0]], 0, 2.4, 1); m.pop(); }
    }
    /* doğal örtü */
    if (b === 2) { for (let i = 0; i < w / 15; i++) { const x = x0 + 4 + rng() * (w - 8), L = 14 + rng() * 34; m.mat(mix('#35522a', '#648238', rng()), { metal: 0, rough: 0.9, tex: 0.2 }); m.tube([[x, y0 + 2, -30], [x + 2, y0 + L * 0.5, -46], [x, y1 + L, -48]], 1.2, 4, { sway: t => t * t * 0.7 }); for (let k = 0; k < 3; k++) leaf(m, x, y1 + L * (0.3 + k * 0.33), -46, 9, k % 2 ? 1 : -1, rng); } for (let i = 0; i < w / 10; i++) { const x = x0 + 3 + rng() * (w - 6); m.push().move(x, y0 + 1, -4 - rng() * 44); m.mat(mix('#4f7a2c', '#9cbf4a', rng()), { metal: 0, rough: 0.95, tex: 0.3 }); m.sphere(3.4 + rng() * 3.4, 7, 0.55); m.pop(); } }
    if (b === 3) { for (let i = 0; i < w / 9; i++) { const x = x0 + 4 + i * 9 + rng() * 3; if (x > x1 - 4) break; m.push().move(x, y0 + 1, -6 - rng() * 40); m.mat('#e9f6ff', { metal: 0, rough: 0.9, tex: 0.1 }); m.sphere(5 + rng() * 3.4, 8, 0.45); m.pop(); if (!e.sb && rng() < 0.6) { m.push().move(x, y1 - 1, -20 - rng() * 30); m.mat('#bfe8ff', { em: 0.08, metal: 0.2, rough: 0.1, tex: 0 }); m.crystal(5, 2.2, 9 + rng() * 14, 0.1); m.pop(); } } }
    if (e.sb) spikes(m, x0 + 5, x1 - 5, y1 - 1, false, B); if (e.st) spikes(m, x0 + 5, x1 - 5, y0 + 1, true, B);
  };
  function emblem(m, b, r, B, trim) {
    if (b === 1) return gear(m, r, 14, 0, 5, mul(trim, 1), { tex: 0.2 });
    m.mat(trim, { metal: 0.9, rough: 0.3, tex: 0.2 }); ringBand(m, r * 0.8, r, 0, 4.5, 28, 1.2);
    if (b === 0) { m.mat('#ff8a3a', { em: 0.9, tex: 0 }); m.push().rotX(Math.PI / 2); m.disc(r * 0.8, 1, 24, 1); m.pop(); m.mat(mul(trim, 0.45), { metal: 0.8, tex: 0.2 }); for (let i = -2; i <= 2; i++) m.box(i * r * 0.32 - 1.4, -r * 0.8, 1, i * r * 0.32 + 1.4, r * 0.8, 3.4, 0.6); }
    else if (b === 2) { for (let i = 0; i < 8; i++) { m.push().rotZ(i / 8 * TAU); m.mat(i % 2 ? '#8fb048' : '#d8e48a', { metal: 0.1, tex: 0.1 }); m.extrude([[0, 0], [r * 0.3, -r * 0.16], [r * 0.72, 0], [r * 0.3, r * 0.16]], 0, 3, 0.8); m.pop(); } }
    else if (b === 3) { m.mat('#c8efff', { em: 0.35, tex: 0 }); for (let i = 0; i < 6; i++) { m.push().rotZ(i / 6 * TAU); m.box(0, -1.2, 0, r * 0.78, 1.2, 3, 0.6); m.box(r * 0.4, -5, 0, r * 0.4 + 2, 5, 2.4, 0.4); m.pop(); } }
    else if (b === 4) { m.mat('#ff7a8a', { em: 0.9, tex: 0 }); m.extrude([[r * 0.18, -r * 0.7], [-r * 0.42, r * 0.1], [-r * 0.06, r * 0.1], [-r * 0.2, r * 0.7], [r * 0.42, -r * 0.14], [r * 0.06, -r * 0.14]], 0, 3, 0.6); }
    else { for (let i = 0; i < 16; i++) { m.push().rotZ(i / 16 * TAU); m.box(r * 0.42, -1, 0, i % 2 ? r * 0.62 : r * 0.78, 1, 3, 0.5); m.pop(); } m.mat('#ffe9a8', { em: 0.6, tex: 0 }); m.push().rotX(Math.PI / 2); m.sphere(r * 0.34, 14, 0.5); m.pop(); }
  }
  M.wallSpikes = function (m, e, b) {
    const B = H.BIOMES[b], n = Math.round(e.h / 11), x = e.side < 0 ? WALL_L : WALL_R, s = -e.side; m.uvs = 1 / 130;
    m.mat(mul(B.metal, 0.8), { metal: 0.7 }); m.box(Math.min(x, x + s * 4), e.y - e.h / 2 - 5, -40, Math.max(x, x + s * 4), e.y + e.h / 2 + 5, 2, 1.4);
    for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) { m.push().move(x + s * 3, e.y - e.h / 2 + (i + 0.5) * e.h / n, -6 - row * 20).rotZ(-s * Math.PI / 2); m.mat(mix(mul(B.metal, 0.5), H.hex(B.hot), 0.35), { metal: 0.9, rough: 0.25, tex: 0.15 }); m.lathe([[4.4, 0, 0, 0], [2.1, 7, 0, 0.3], [0.15, 12.5, 0, 1]], 5); m.pop(); }
  };

  /* ================= Hareketli engeller ve nesneler ================= */
  M.props = function (b) {
    const B = H.BIOMES[b], metal = H.hex(B.metal), trim = H.hex(B.trim), P = {}; const mkm = (fn) => { const m = MB(); m.uvs = 1 / 90; fn(m); return m.data(); };
    const steel = mix(metal, '#c8ccd4', 0.55), hot = B.hot;
    P.saw = mkm(m => { /* birim yarıçap 1 → r ile ölçeklenir (r=26 temel) */
      const n = 16, r = 26, p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, s = TAU / n; p.push([Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8], [Math.cos(a + s * 0.12) * r, Math.sin(a + s * 0.12) * r], [Math.cos(a + s * 0.3) * r * 0.99, Math.sin(a + s * 0.3) * r * 0.99]); }
      m.mat(steel, { metal: 1, rough: 0.22, tex: 0.5 }); m.extrude(p, -3, 3, 2.2, { steep: 0.7 });
      m.mat(hot, { em: 1, tex: 0 }); for (let i = 0; i < n; i++) { const a = i / n * TAU + TAU / n * 0.16; m.push().rotZ(a); m.box(r * 0.86, -0.9, 1.4, r * 1.0, 0.9, 3, 0.2); m.pop(); }
      m.mat(mul(steel, 0.5), { metal: 0.9, tex: 0.6 }); ringBand(m, r * 0.5, r * 0.62, 0, 4.4, 28, 1); m.mat(trim, { metal: 0.95, rough: 0.25 }); ringBand(m, 1, r * 0.3, 0, 7, 20, 2); for (let i = 0; i < 6; i++) { m.push().rotZ(i / 6 * TAU).move(r * 0.41, 0, 3.6); m.sphere(1.7, 8); m.pop(); }
    });
    P.sawMount = mkm(m => { m.mat(mul(metal, 0.6), { metal: 0.7 }); m.box(-400, -5, -34, 400, 5, -24, 2); m.mat(mul(trim, 0.6), { metal: 0.9 }); m.box(-15, -13, -30, 15, 13, -14, 3); m.push().move(0, 0, -16).rotX(Math.PI / 2); m.cyl(5, 0, 14, 12); m.pop(); });
    P.pivot = mkm(m => { m.mat(mul(metal, 0.7), { metal: 0.7 }); m.box(-400, -6, -40, 400, 6, -26, 2); m.mat(trim, { metal: 0.95, rough: 0.3 }); ringBand(m, 5, 13, -28, -8, 22, 2); m.mat(mul(trim, 0.5), { metal: 0.9 }); m.push().move(0, 0, -10); m.sphere(6, 12); m.pop(); });
    P.rod = mkm(m => { m.mat(mul(steel, 0.75), { metal: 0.95, rough: 0.3 }); m.box(-2.6, 0, -14, 2.6, 1, -8, 1); }); /* y=0..1 ölçeklenir */
    P.bob = mkm(m => { const r = 22; m.mat(mul(metal, 0.62), { metal: 0.9, rough: 0.35, tex: 0.8 }); m.push().rotX(Math.PI / 2); m.sphere(r * 0.82, 22); m.pop(); m.mat(trim, { metal: 0.95, rough: 0.25, tex: 0.2 }); m.push().rotX(0.5); m.push().rotX(Math.PI / 2); m.torus(r * 0.83, 2.4, 26, 6); m.pop(); m.pop();
      const dirs = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; dirs.push([Math.cos(a), Math.sin(a), 0]); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; dirs.push([Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.78]); } dirs.push([0, 0, 1]);
      for (const d of dirs) { m.push().move(d[0] * r * 0.76, d[1] * r * 0.76, d[2] * r * 0.76); m.rotZ(Math.atan2(d[1], d[0]) - Math.PI / 2); m.rotX(Math.asin(d[2])); m.mat(mix(mul(steel, 0.6), H.hex(hot), 0.3), { metal: 0.95, rough: 0.2, tex: 0 }); m.lathe([[4, 0, 0, 0], [1.8, r * 0.15, 0, 0.3], [0.1, r * 0.3, 0, 1]], 6); m.pop(); } });
    P.blade = mkm(m => { /* +x yönünde, uzunluk 64 */ const L = 64; m.mat(steel, { metal: 1, rough: 0.2, tex: 0.5 }); m.extrude([[6, -5], [L * 0.35, -6.5], [L * 0.86, -5], [L, 1], [L * 0.8, 5], [L * 0.3, 6], [6, 5]], -4, 4, 2.4); m.mat(hot, { em: 1, tex: 0 }); m.extrude([[L * 0.18, -6.6], [L * 0.5, -7], [L * 0.87, -5.6], [L + 1, 1], [L * 0.86, -3.8], [L * 0.5, -5]], 0, 3.4, 0.2); m.mat(trim, { metal: 0.95, rough: 0.3 }); m.box(8, -3, 3, 24, 3, 6, 1); });
    P.hub = mkm(m => { gear(m, 13, 12, -8, 8, mul(trim, 0.95)); m.mat(hot, { em: 0.9, tex: 0 }); m.push().move(0, 0, 8).rotX(Math.PI / 2); m.sphere(4, 12, 0.6); m.pop(); });
    P.hubMount = mkm(m => { m.mat(mul(metal, 0.55), { metal: 0.7 }); m.box(-400, -4.5, -42, 400, 4.5, -32, 2); m.push().move(0, 0, -34).rotX(Math.PI / 2); m.cyl(7, 0, 26, 14); m.pop(); });
    P.mine = mkm(m => { const r = 18; m.mat(mul(metal, 0.45), { metal: 0.9, rough: 0.35, tex: 0.6 }); m.push().rotX(Math.PI / 2); m.sphere(r * 0.7, 18); m.pop(); m.mat(hot, { em: 1, tex: 0 }); m.torus(r * 0.71, 1.5, 28, 6); m.push().rotY(Math.PI / 2); m.torus(r * 0.71, 1.2, 28, 6); m.pop(); m.push().move(0, 0, r * 0.62).rotX(Math.PI / 2); m.sphere(3.6, 10, 0.5); m.pop(); m.mat(steel, { metal: 0.95, rough: 0.25, tex: 0 }); for (let i = 0; i < 8; i++) { m.push().rotZ(i / 8 * TAU + 0.39).move(0, r * 0.62, 0); m.lathe([[3, 0, 0, 0], [2.1, r * 0.2, 0, 0], [0.3, r * 0.4, 0, 0.8]], 7); m.pop(); } });
    P.orb = mkm(m => { m.mat(mul(metal, 0.35), { metal: 0.95, rough: 0.15, tex: 0.3 }); m.push().rotX(Math.PI / 2); m.sphere(12, 24); m.pop(); m.mat(hot, { em: 1, tex: 0 }); m.torus(12.4, 1.1, 32, 6); });
    P.orbRing = mkm(m => { m.mat(trim, { metal: 1, rough: 0.2, tex: 0.2 }); ringBand(m, 19, 23, -2.4, 2.4, 40, 1); for (let i = 0; i < 4; i++) { m.push().rotZ(i / 4 * TAU); m.box(22, -3, -4, 27, 3, 4, 1); m.pop(); } });
    P.bumper = mkm(m => { const r = 19; m.mat('#2c4a34', { metal: 0.6, rough: 0.4 }); ringBand(m, r * 0.72, r, -9, 5, 32, 3); m.mat('#7dff9a', { em: 0.8, tex: 0 }); m.torus(r * 0.97, 1.7, 36, 6); m.mat('#3fae66', { em: 0.28, metal: 0.1, rough: 0.2, tex: 0 }); m.push().move(0, 0, 0).rotX(Math.PI / 2); m.sphere(r * 0.74, 22, 0.62); m.pop(); m.mat('#d6ffe0', { em: 0.9, tex: 0 }); m.push().move(0, 0, 11); m.extrude([[0, -7], [7, 1], [3, 1], [3, 6], [-3, 6], [-3, 1], [-7, 1]], 0, 2, 0.4); m.pop(); });
    P.piston = mkm(m => { }); /* boyut bölüme bağlı: M.beam ile üretilir */
    P.rail = mkm(m => { m.mat(mul(steel, 0.55), { metal: 0.95, rough: 0.25 }); for (const y of [-6, 6]) { m.push().move(WALL_L - 4, y, -44).rotZ(-Math.PI / 2); m.cyl(3, 0, 380, 10); m.pop(); } });
    P.jaw = mkm(m => { /* sağ ucu x=0; sola uzanır */ const h = 40; m.mat(mul(metal, 0.85), { metal: 0.8 }); m.box(-190, -h / 2 + 8, -44, -26, h / 2 - 8, -10, 3); m.mat(mul(steel, 0.8), { metal: 1, rough: 0.2 }); for (const y of [-7, 7]) { m.push().move(-190, y, -8).rotZ(-Math.PI / 2); m.cyl(3.4, 0, 165, 10); m.pop(); } m.mat(metal, { metal: 0.8 }); m.box(-30, -h / 2, -56, -5, h / 2, 0, 3); m.mat(trim, { metal: 0.95, rough: 0.3 }); m.box(-26, -h / 2 - 1, -40, -19, h / 2 + 1, 2, 1.4); m.mat(mul(steel, 0.9), { metal: 1, rough: 0.25 }); for (let i = 0; i < 4; i++) { const y = -h / 2 + 5 + i * 10; m.extrude([[-6, y - 5], [0, y], [-6, y + 5]], -48, 0, 1); } m.mat(hot, { em: 1, tex: 0 }); m.box(-9, -h / 2 + 1, 0, -6.6, h / 2 - 1, 2, 0.3); });
    P.emitter = mkm(m => { /* sol duvar lazer başlığı */ m.mat(mul(metal, 0.8), { metal: 0.8 }); m.box(-6, -15, -26, 8, 15, 4, 3); m.mat(trim, { metal: 0.95, rough: 0.25 }); m.push().rotZ(-Math.PI / 2).move(0, 6, -8); m.lathe([[10, 0], [10, 5], [7, 9], [7, 12]], 16); m.mat(hot, { em: 1, tex: 0 }); m.lathe([[5.5, 9], [5, 13], [0, 15]], 12); m.pop(); });
    P.nozzle = mkm(m => { m.mat(mul(metal, 0.75), { metal: 0.8 }); m.box(-6, -19, -34, 7, 19, 2, 3); m.push().rotZ(-Math.PI / 2).move(0, 4, -12); m.mat(trim, { metal: 0.95, rough: 0.3 }); m.lathe([[13, 0], [14, 4], [9, 9], [11, 17], [12, 18]], 18); m.mat(mul(metal, 0.3), { metal: 0.6 }); m.lathe([[11, 18], [7, 10], [0, 10]], 18); m.pop(); m.mat(mul(trim, 0.7), { metal: 0.9 }); m.tube([[0, 17, -10], [2, 30, -10], [-8, 40, -10]], 3, 8); });
    P.icicle = mkm(m => { m.mat('#c4ecff', { em: 0.16, metal: 0.4, rough: 0.08, tex: 0.1 }); m.push(); m.crystal(7, 9.5, 48, 0.12); m.pop(); m.push().move(-6, 0, -4); m.crystal(6, 5, 26, 0.12); m.pop(); m.push().move(6, 0, -3); m.crystal(6, 5, 20, 0.12); m.pop(); m.mat(hot, { em: 0.9, tex: 0 }); m.push().move(0, 36, 0); m.crystal(5, 1.7, 9, 0.35); m.pop(); });
    P.rocket = mkm(m => { /* burun -x */ m.push().rotZ(Math.PI / 2); m.mat('#d8d2c8', { metal: 0.6, rough: 0.35, tex: 0.3 }); m.lathe([[4, -13], [6.4, -9], [6.6, 2], [6, 12], [4.6, 15]], 16); m.mat(hot, { em: 0.35, metal: 0.4, tex: 0 }); m.lathe([[0, 25], [2.6, 21], [4.6, 15]], 16); m.mat(trim, { metal: 0.95 }); m.lathe([[6.8, 6], [7.2, 7], [7.2, 9], [6.8, 10]], 16); m.mat(mul(hot, 0.8), { metal: 0.5, tex: 0 }); for (let i = 0; i < 4; i++) { m.push().rotY(i * Math.PI / 2 + 0.6); m.extrude([[5, -13], [12, -18], [12, -9], [6, -1]], -0.8, 0.8, 0.3); m.pop(); } m.mat('#3a3030', { metal: 0.8 }); m.lathe([[3, -13], [4.6, -17]], 12); m.pop(); });
    P.turbo = mkm(m => { m.mat('#2a4a66', { metal: 0.9, rough: 0.25, tex: 0.2 }); ringBand(m, 22, 28, -5, 5, 44, 2); m.mat('#8fe0ff', { em: 1, tex: 0 }); m.torus(21.6, 1.5, 44, 6); for (let i = 0; i < 4; i++) { m.push().rotZ(i * Math.PI / 2 + Math.PI / 4); m.mat(trim, { metal: 0.95, rough: 0.25 }); m.box(24, -5, -7, 33, 5, 7, 2); m.mat('#8fe0ff', { em: 1, tex: 0 }); m.box(27, -2, 6.5, 30, 2, 8, 0.3); m.pop(); } });
    P.chev = mkm(m => { m.mat('#a8ecff', { em: 1, tex: 0 }); m.extrude([[0, -7], [11, 4], [11, 9], [0, -1], [-11, 9], [-11, 4]], -1.5, 1.5, 0.4); });
    P.chest = mkm(m => { m.mat('#5a3420', { metal: 0.1, rough: 0.7, tex: 0.6 }); m.box(-15, -2, -11, 15, 12, 10, 2); m.mat('#f0b850', { metal: 1, rough: 0.25, tex: 0.2 }); for (const x of [-13, 0, 13]) m.box(x - 2.4, -3, -12, x + 2.4, 13, 11.4, 1); m.box(-16, 9, -12, 16, 13, 11.6, 1.2); m.box(-16, -4, -12, 16, -1, 11.6, 1); m.mat('#fff0b0', { em: 0.9, tex: 0 }); m.push().move(0, 3.5, 11.5); m.extrude([[0, -4.5], [3.6, 0], [0, 4.5], [-3.6, 0]], 0, 2, 0.6); m.pop(); });
    P.chestLid = mkm(m => { m.push().rotZ(Math.PI / 2); m.mat('#6a3e26', { metal: 0.1, rough: 0.7, tex: 0.6 }); m.lathe([[11, -15], [11.4, 0], [11, 15]], 14, { a0: Math.PI / 2, a1: Math.PI * 1.5 }); m.mat('#f0b850', { metal: 1, rough: 0.25, tex: 0.2 }); for (const x of [-13, 0, 13]) m.lathe([[12.6, x - 2.4], [12.6, x + 2.4]], 14, { a0: Math.PI / 2, a1: Math.PI * 1.5 }); m.pop(); });
    P.amber = mkm(m => { m.mat('#ff9c24', { em: 0.30, metal: 0.35, rough: 0.05, tex: 0 }); m.crystal(6, 6.3, 19, 0.44); m.mat('#fff0c0', { em: 1, tex: 0 }); m.crystal(4, 1.6, 7, 0.5); });
    P.checkpoint = mkm(m => { for (const s of [-1, 1]) { m.push().move(210 + s * 176, 0, -30); m.mat(mul(metal, 0.9), { metal: 0.6 }); m.box(-14, 4, -10, 14, 12, 12, 2); m.mat(trim, { metal: 0.95, rough: 0.3 }); m.lathe([[3, 4], [4, 0], [11, -6], [13, -12], [14, -13]], 16); m.mat(mul(metal, 0.5), { metal: 0.8 }); m.lathe([[12, -12], [3, -8], [0, -8]], 16); m.pop(); } m.mat(trim, { metal: 0.95, rough: 0.3, tex: 0.3 }); m.tube(Array.from({ length: 21 }, (_, i) => { const a = Math.PI * i / 20; return [210 - Math.cos(a) * 172, 6 + Math.sin(a) * 26, -44]; }), 2.4, 6); });
    /* dev çark halkası: n kapılı; kapı ortası yerel 0 açısında. Kenarlar kızgın, kapı başlıkları altın */
    for (const n of [2, 3, 4]) P['gear' + n] = mkm(m => {
      const Rm = 158, ri = Rm - 13, ro = Rm + 13, s = TAU / n, gw = 0.46, N = Math.round(60 / n); m.uvs = 1 / 130;
      for (let q = 0; q < n; q++) {
        const a0 = q * s + gw, a1 = (q + 1) * s - gw;
        m.mat(mul(metal, 0.95), { metal: 0.85, rough: 0.38, tex: 0.9 }); arcBand(m, ri, ro, -46, 0, a0, a1, N, 2.4);
        m.mat(mul(trim, 0.9), { metal: 0.95, rough: 0.28, tex: 0.4 }); arcBand(m, Rm - 4, Rm + 4, -4, 3, a0, a1, N, 1.2);
        m.mat(hot, { em: 1, tex: 0 }); arcBand(m, ri - 1, ri + 1.1, -3, 2.2, a0, a1, N, 0.3); arcBand(m, ro - 1.1, ro + 1, -3, 2.2, a0, a1, N, 0.3);
        const tn = Math.floor((a1 - a0) / 0.16); for (let i = 0; i < tn; i++) { const a = a0 + (i + 0.5) * (a1 - a0) / tn; m.push().rotZ(a); m.mat(mul(trim, 0.72), { metal: 0.95, rough: 0.3, tex: 0.4 }); m.box(ro - 1, -6, -40, ro + 6, 6, -3, 1.8); m.box(ri + 4, -1.6, -3, ro - 4, 1.6, 1.4, 0.6); m.pop(); }
        for (const a of [a0, a1]) { const d = a === a0 ? 1 : -1; m.push().rotZ(a); m.mat(trim, { metal: 0.98, rough: 0.22, tex: 0.2 }); m.box(ri - 3, d > 0 ? 0 : -11, -50, ro + 3, d > 0 ? 11 : 0, 5, 2.4); m.mat(hot, { em: 1, tex: 0 }); m.box(ri - 2, d > 0 ? -1.4 : -0.6, -44, ro + 2, d > 0 ? 0.6 : 1.4, 4, 0.3, 1); m.pop(); }
      }
    });
    /* inen buz kütlesi: iki yarım, boşluğa bakan uç x=0 */
    for (const sd of [-1, 1]) P[sd < 0 ? 'slabL' : 'slabR'] = mkm(m => {
      const rng = H.mulberry32(sd + 40), bx = (a, c, y0, y1, z, q) => m.box(Math.min(a * sd, c * sd), y0, -46, Math.max(a * sd, c * sd), y1, z, q); m.uvs = 1 / 90;
      for (let x = 0; x < 380;) { const w = 34 + rng() * 40; m.mat(mix('#4f86b8', '#a9d2ef', rng()), { metal: 0.3, rough: 0.16, tex: 0.45, em: 0 }); bx(x + 0.6, x + w - 0.6, -18 - rng() * 9, 15 + rng() * 3, -2 + rng() * 9, 5); x += w; }
      for (let x = 7; x < 372; x += 13 + rng() * 8) { const l = 10 + rng() * 12; m.push().move(x * sd, 13, -12 + rng() * 10); m.mat(mix('#a9d2ef', hot, 0.5), { metal: 0.2, rough: 0.1, tex: 0, em: 0.1 }); m.lathe([[5.5, 0, 0, 0], [3.2, l * 0.5, 0, 0.5], [0.1, l, 0, 1]], 6); m.pop(); }
      m.mat(hot, { em: 1, tex: 0 }); bx(-0.6, 1.6, -15, 15, 4, 0.3); bx(0, 380, 14.5, 17, 3, 0.3);
    });
    /* sarmaşık: 90 birimlik kıvrık gövde parçası ve dikenli uç */
    const vine = (m, top) => { const A = H.hex('#3d6a2a'), C = H.hex('#7aa53c'); m.uvs = 1 / 60; for (let q = 0; q < 3; q++) { const f = q / 3 * TAU, pts = []; for (let i = 0; i <= 8; i++) { const k = i / 8, r = top ? 11 * (0.06 + k * 0.94) : 11; pts.push([Math.cos(f + k * TAU) * r, k * 92, Math.sin(f + k * TAU) * r]); } m.mat(mix(A, C, q / 2), { metal: 0.05, rough: 0.7, tex: 0.5 }); m.tube(pts, top ? 5.2 : 7.4, 7); }
      const rng = H.mulberry32(top ? 5 : 9); for (let i = 0; i < 9; i++) { const k = (i + 0.5) / 9, sd = i % 2 ? 1 : -1, r = top ? 6 + 14 * k : 19; m.push().move(sd * r * 0.8, k * 92, 4).rotZ(-sd * Math.PI / 2 + sd * 0.5); m.mat(mix('#31501f', hot, 0.55), { metal: 0.3, rough: 0.3, tex: 0 }); m.lathe([[3.4, 0, 0, 0], [1.6, 7, 0, 0.35], [0.1, 13, 0, 1]], 5); m.pop(); if (i % 3 === 0) { m.mat(mix('#4f7a2c', '#a4c850', rng()), { metal: 0, rough: 0.8, tex: 0.1 }); leaf(m, sd * r, k * 92, 8, 13, sd, rng); } }
      if (top) { m.mat(hot, { em: 1, tex: 0 }); m.push().move(0, -16, 0); m.crystal(5, 3.2, 26, 0.7); m.pop(); } };
    P.vine = mkm(m => vine(m, false)); P.vineTip = mkm(m => vine(m, true));
    /* paratoner */
    P.mast = mkm(m => { m.mat(mul(metal, 0.7), { metal: 0.9, rough: 0.3, tex: 0.5 }); m.box(-400, -4, -46, 400, 4, -36, 2); m.push().move(0, 0, -30); m.lathe([[3, 62], [3.4, 8], [6, 4], [6, -4], [3, -8], [2, -58], [0.2, -74]], 12); m.pop(); m.mat(trim, { metal: 1, rough: 0.2, tex: 0.1 }); for (const y of [-34, -16, 22, 42]) { m.push().move(0, y, -30).rotX(Math.PI / 2); ringBand(m, 7, 14 - Math.abs(y) * 0.08, -2, 2, 22, 0.8); m.pop(); } });
    /* harita feneri: duvar kolu, kafes ve cam */
    const lant = (m, lit, big) => { const k = big || 1; m.push(); m.scale(k, k, k); m.mat(mul(trim, lit ? 1 : 0.55), { metal: 0.95, rough: 0.28, tex: 0.3 }); m.push(); m.lathe([[0, -25], [2, -24], [3, -21], [10, -17], [13, -14], [13, -12.4], [10, -12]], 8); m.lathe([[10, 12], [13, 12.6], [13, 15], [8, 18], [3, 21], [0, 23]], 8); m.pop(); for (let i = 0; i < 4; i++) { m.push().rotY(i * Math.PI / 2 + Math.PI / 4); m.box(9.4, -12.5, -0.9, 11.4, 12.6, 0.9, 0.4); m.pop(); } m.torus(3.4, 0.9, 14, 5);
      if (lit) { m.mat('#ffdf9a', { em: 1, tex: 0 }); m.lathe([[0, -8], [3.2, -3], [4.4, 3], [2.6, 8], [0, 9]], 12); m.mat('#ffb35c', { em: 0.55, metal: 0.2, rough: 0.1, tex: 0 }); m.lathe([[8.4, 11.6], [8.9, 0], [8.4, -11.8]], 8); } else { m.mat('#2a2a34', { metal: 0.5, rough: 0.12, tex: 0 }); m.lathe([[8.4, 11.6], [8.9, 0], [8.4, -11.8]], 8); } m.pop(); };
    /* yan oda: duvara oyulmuş kemerli niş */
    P.niche = mkm(m => { m.mat('#050405', { metal: 0, rough: 1, tex: 0 }); m.box(-31, -18, -7, 31, 46, -5, 0.2); arcBand(m, 0.5, 31, -7, -5, -Math.PI, 0, 14, 0.2); m.mat(mul(metal, 0.9), { metal: 0.6, rough: 0.5, tex: 0.8 }); arcBand(m, 30, 40, -8, 6, -Math.PI, 0, 16, 2); m.box(-40, -18.2, -8, -30, 46, 6, 2); m.box(30, -18.2, -8, 40, 46, 6, 2); m.mat(trim, { metal: 0.95, rough: 0.28, tex: 0.3 }); m.box(-45, 44, -8, 45, 52, 12, 2); m.box(-5, -62, -6, 5, -46, 10, 2); arcBand(m, 29, 31.5, -4, 8, -Math.PI, 0, 16, 0.6); });
    P.lantOn = mkm(m => lant(m, true)); P.lantOff = mkm(m => lant(m, false));
    P.portal = mkm(m => { portal(m, b, B, metal, trim); });
    P.base = mkm(m => { base(m, b, B, metal, trim); });
    P.bigGear = mkm(m => { gear(m, 120, 30, -8, 8, mul(trim, 0.55), { arms: 6 }); });
    P.rock = mkm(m => { const r = H.mulberry32(4); m.mat(mul(metal, 0.8), { metal: 0, rough: 0.9 }); m.crystal(7, 20, 46, 0.22); m.push().move(12, 3, 5).rotZ(0.3); m.crystal(6, 11, 26, 0.2); m.pop(); });
    return P;
  };
  function portal(m, b, B, metal, trim) {
    /* zirve kapısı: y=0 kapı eşiği, yukarı doğru açılır */
    m.uvs = 1 / 130;
    for (const s of [0, 1]) { m.push(); if (s) { m.move(420, 0, 0); m.scale(-1, 1, 1); } m.mat(mul(metal, 1.05), { metal: 0.5 }); m.box(-40, -170, -70, 40, 30, -8, 4); m.box(-40, 6, -76, 52, 30, 0, 4); m.box(-40, -190, -76, 54, -164, 0, 4); m.mat(trim, { metal: 0.95, rough: 0.25, tex: 0.3 }); m.box(-40, 2, -78, 56, 8, 3, 2); m.box(-40, -168, -78, 58, -162, 3, 2); m.push().move(47, -164, -20); m.lathe([[8, 0], [6.4, 12], [6, 90], [7, 150], [9, 166]], 16); m.pop(); m.mat('#ffe9b0', { em: 0.9, tex: 0 }); m.box(24, -150, -8, 28, -6, -6, 0.5); m.pop(); }
    m.mat(mul(metal, 1.1), { metal: 0.5 }); const p = [[40, -190], [380, -190], [380, -166], [366, -166]]; for (let i = 0; i <= 26; i++) { const a = Math.PI * i / 26; p.push([210 + Math.cos(a) * 156, -166 - Math.sin(a) * 0 - Math.sin(a) * 0]); }
    const P2 = []; for (let i = 0; i <= 30; i++) { const a = Math.PI * i / 30; P2.push([210 - Math.cos(a) * 186, -186 - Math.sin(a) * 120]); } for (let i = 30; i >= 0; i--) { const a = Math.PI * i / 30; P2.push([210 - Math.cos(a) * 154, -186 - Math.sin(a) * 92]); }
    m.extrude(P2, -70, -4, 4); m.mat(trim, { metal: 0.98, rough: 0.2, tex: 0.2 }); m.tube(Array.from({ length: 31 }, (_, i) => { const a = Math.PI * i / 30; return [210 - Math.cos(a) * 154, -186 - Math.sin(a) * 92, -2]; }), 4, 8);
    m.push().move(210, -292, 2); for (let i = 0; i < 24; i++) { m.push().rotZ(i / 24 * TAU); m.box(24, -1.8, -4, i % 2 ? 36 : 48, 1.8, 2, 0.8); m.pop(); } ringBand(m, 16, 24, -8, 6, 32, 2); m.mat('#fff2c0', { em: 1, tex: 0 }); m.push().rotX(Math.PI / 2); m.sphere(15, 20, 0.5); m.pop(); m.pop();
  }
  function base(m, b, B, metal, trim) {
    /* kalkış platformu: üst yüz y=0 */
    m.uvs = 1 / 130; m.mat(mul(metal, 0.85), { metal: 0.6 }); m.box(-60, 14, -260, 480, 420, -20, 4); m.box(WALL_L - 60, 0, -258, WALL_R + 60, 20, -2, 3);
    m.mat(mul(metal, 1.1), { metal: 0.7 }); m.push().move(210, 0, -70); m.lathe([[0, -0.5], [74, -0.5], [78, 2], [78, 10], [90, 12], [90, 26]], 44); m.pop();
    m.mat(trim, { metal: 0.95, rough: 0.25, tex: 0.3 }); m.push().move(210, 0, -70); m.lathe([[79, 1.5], [81, 3], [81, 7], [79, 9]], 44); m.pop(); m.mat(B.accent, { em: 0.95, tex: 0 }); m.push().move(210, 0, -70); m.lathe([[78.6, 13], [91, 13], [91, 15.4], [78, 15.4]], 44); m.pop(); m.push().move(210, -1.2, -70).rotX(Math.PI / 2); ringBand(m, 34, 37, -0.6, 0.6, 40, 0.2); m.pop();
    for (const s of [-1, 1]) { m.push().move(210 + s * 128, 0, -46); m.mat(mul(metal, 0.9), { metal: 0.7 }); m.box(-12, -34, -12, 12, 4, 12, 3); m.mat(trim, { metal: 0.95, rough: 0.25 }); m.box(-14, -38, -14, 14, -32, 14, 2); m.lathe([[4, -38], [11, -46], [13, -54]], 14); m.pop(); }
    for (let i = 0; i < 9; i++) { m.mat(mul(metal, 0.95), { metal: 0.6 }); m.box(24 + i * 44, 30, -21, 24 + i * 44 + 8, 400, -12, 2); } for (let i = 0; i < 4; i++) { m.mat(mul(trim, 0.6), { metal: 0.9 }); m.box(-60, 60 + i * 84, -21, 480, 70 + i * 84, -10, 2); }
    for (const x of [100, 320]) { m.push().move(x, 118, -18); gear(m, 34, 16, 0, 9, mul(trim, 0.75)); m.pop(); }
  }

  /* ================= Kahramanlar =================
     İnce uzun, pelerinli silüetler. Baş/boy oranı ~1:5,5.
     Kemikler: 0 gövde · 1 baş · 2/3 kollar · 4/5 bacaklar · 6/7 özel (kanat, çark, taç) */
  M.PIV = [[0, 0, 0], [0, -13, 0], [-4.4, -11, 0], [4.4, -11, 0], [-1.7, 3, 0], [1.7, 3, 0], [-2.6, -9.5, -3], [2.6, -9.5, -3]];
  M.NOZ = [3.3, 6.5, -4.6];
  const sm = H.smooth;
  /* pelerin/etek: kıvrımlı koni. open: önde bırakılan açıklık (rad) */
  function drape(m, c0, c1, trim, o) {
    const A = Math.PI / 2 + (o.open || 0) / 2, B = Math.PI * 2.5 - (o.open || 0) / 2, n = o.n || 9, fl = o.fl === undefined ? 0.13 : o.fl, sz = o.sz || 0.8, hem = o.hem === undefined ? 1.1 : o.hem, C0 = typeof c0 === 'string' ? H.hex(c0) : c0, C1 = typeof c1 === 'string' ? H.hex(c1) : c1, TR = trim ? H.hex(trim) : null, zoff = o.z || 0, tw = o.trim || 0.045;
    const f = (u, v) => { const a = A + (B - A) * u, t = Math.pow(v, o.p || 1.25), k = Math.cos(a * n + v * 1.4) + 0.45 * Math.cos(a * (n * 2 + 1) - v * 2.2), r = (o.r0 + (o.r1 - o.r0) * t) * (1 + fl * v * k); const back = Math.max(0, -Math.sin(a)); return [Math.cos(a) * r, o.y0 + (o.y1 - o.y0) * v + hem * v * v * k * 0.5 + (o.tail || 0) * v * v * back - (o.front || 0) * v * v * (1 - back), Math.sin(a) * r * sz + zoff - v * v * (o.sweep || 0)]; };
    m.surf(f, o.seg || 56, o.rows || 14, { cz: zoff, sway: (u, v) => Math.pow(v, 1.5) * (o.sway === undefined ? 1 : o.sway), col: (u, v) => { if (TR && v > 1 - tw) return TR; const a = A + (B - A) * u; const fold = 0.86 + 0.20 * Math.cos(a * n + v * 1.4) * v; const q = H.mix3(C0, C1, v); return [q[0] * fold, q[1] * fold, q[2] * fold]; } });
    if (TR && o.edges) for (const u of [0.004, 0.996]) { m.push(); m.mat(TR, { metal: 0.95, rough: 0.25, tex: 0 }); const P = []; for (let i = 0; i <= 14; i++) P.push(f(u, i / 14)); m.tube(P, 0.32, 5, { sway: t => Math.pow(t, 1.5) * (o.sway === undefined ? 1 : o.sway) }); m.pop(); }
  }
  const body = (m, col, o) => { o = o || {}; const w = o.w || 1; m.mat(col, Object.assign({ metal: 0.15, rough: 0.55, tex: 0 }, o)); m.lathe([[1.2, -14.4], [1.5, -13.2], [2.6 * w, -12.6], [4.5 * w, -11.6], [4.9 * w, -10.2], [4.5 * w, -7.4], [3.4 * w, -3.4], [2.7 * w, -0.6], [2.9 * w, 1.6], [3.5 * w, 3.8], [3.1 * w, 5.6], [1.2, 6.6]], 28, { sz: 0.66 }); };
  /* akıcı kol: omuzdan parmak ucuna tek hat */
  function arms(m, col, cuff, o) {
    o = o || {}; const r = o.r || 1.05; for (const s of [-1, 1]) { m.bone = s < 0 ? 2 : 3; const P = [[4.1, -11, 0], [5.5, -9.2, -0.2], [6.5, -6.2, -0.4], [7.1, -3.2, -0.2], [7.6, -0.4, 0.6], [8.0, 2.4, 1.5], [8.2, 4.4, 2], [8.3, 6.4, 2.2]].map(p => [p[0] * s, p[1], p[2]]);
      m.mat(col, { metal: o.metal || 0.15, rough: o.rough || 0.55, tex: 0 }); m.tube(P, t => r * (t < 0.1 ? 1.35 : t < 0.55 ? 1.25 - t * 0.55 : t < 0.8 ? 0.92 - (t - 0.55) * 0.5 : Math.max(0.16, 0.95 - (t - 0.8) * 4)), 10); if (cuff) { m.mat(cuff, { metal: 0.95, rough: 0.2, tex: 0 }); m.tube([[7.25 * s, -2.4, 0], [7.55 * s, -0.4, 0.6], [7.9 * s, 1.8, 1.3]], t => r * (1.0 + 0.28 * t), 10); } }
  }
  /* sivri burunlu ince bacaklar */
  function legs(m, col, boot, trim, o) {
    o = o || {}; for (const s of [-1, 1]) { m.bone = s < 0 ? 4 : 5; const P = []; for (let i = 0; i <= 12; i++) { const t = i / 12; P.push([s * (1.75 + Math.sin(t * 3.1) * 0.35 - t * 0.35), 3.2 + t * 21.5, Math.sin(t * 3.14) * 0.9 + (t > 0.86 ? (t - 0.86) * 7 : 0)]); }
      const R = (t) => (t < 0.4 ? 1.95 - t * 1.7 : t < 0.6 ? 1.27 + Math.sin((t - 0.4) / 0.2 * 3.14) * 0.22 : t < 0.86 ? 1.27 - (t - 0.6) * 1.9 : 0.8 * (1 - (t - 0.86) / 0.17)) * (o.k || 1); m.mat(col, { metal: o.metal || 0.1, rough: 0.6, tex: 0 }); m.tube(P.slice(0, 8), t => R(t * 7 / 12), 10); m.mat(boot, { metal: o.bm || 0.5, rough: 0.35, tex: 0 }); m.tube(P.slice(6), t => R(0.5 + t * 0.5) * 1.14 + 0.05, 10); m.mat(trim, { metal: 0.95, rough: 0.2, tex: 0 }); m.push().move(P[6][0], P[6][1], P[6][2]); m.lathe([[1.5, -0.45], [1.86, -0.12], [1.84, 0.15], [1.5, 0.4]], 16); m.pop(); }
  }
  function pack(m, col, noz) { m.bone = 0; for (const s of [-1, 1]) { m.push().move(s * 3.3, 0, -4.6); m.mat(col, { metal: 0.9, rough: 0.25, tex: 0 }); m.lathe([[0, -9.6], [0.9, -8.8], [1.6, -6.6], [1.9, -2], [1.6, 2], [1.2, 3.6]], 12); m.mat(noz, { metal: 1, rough: 0.2, tex: 0 }); m.lathe([[1.1, 3.4], [2, 6], [2.15, 6.8], [1.7, 6.6]], 14); m.mat('#ff9a3a', { em: 0.8, tex: 0 }); m.disc(1.6, 6.3, 12, 1); m.pop(); } }
  const ring = (m, col, y, r, h, sz) => { m.mat(col, { metal: 0.98, rough: 0.18, tex: 0 }); m.lathe([[r * 0.96, y - h], [r + 0.35, y - h * 0.4], [r + 0.35, y + h * 0.4], [r * 0.96, y + h]], 28, { sz: sz || 0.7 }); };
  /* oval maske/vizör: ön yüzeye oturan yumuşak kabuk */
  const shell = (m, w, h, d, z, shape) => m.surf((u, v) => { const a = u * TAU, r = Math.sin(v * Math.PI / 2), q = shape ? shape(a) : 1; return [Math.cos(a) * w * r * q, Math.sin(a) * h * r * (Math.sin(a) > 0 && shape ? 1 : 1), z + Math.cos(v * Math.PI / 2) * d]; }, 32, 8, { face: true });

  const HERO = {
    /* FENER DALGICI — gece mavisi pelto, cam gibi tek vizör, kızıl atkı */
    diver(m) {
      const ink = '#22364c', coat = '#4180ab', coat2 = '#1b4468', gold = '#b9843c';
      m.bone = 0; body(m, ink); drape(m, coat, coat2, gold, { y0: -11.8, r0: 4.9, y1: 13.5, r1: 9.6, open: 1.5, n: 7, fl: 0.13, tail: 7, front: 3, sweep: 2.4, edges: true, p: 1.35, trim: 0.03 });
      ring(m, gold, 0.4, 2.95, 0.7); m.mat('#ffbe6a', { em: 0.9, tex: 0 }); m.push().move(0, -8.6, 3.1); m.crystal(4, 0.85, 3, 0.5); m.pop();
      /* dik yaka */
      m.mat(coat, { metal: 0.1, rough: 0.6, tex: 0 }); m.surf((u, v) => { const a = Math.PI / 2 + 0.55 + (TAU - 1.1) * u, r = 3.4 + v * 1.5; return [Math.cos(a) * r, -11.8 - v * 4.6 - Math.max(0, -Math.sin(a)) * v * 1.2, Math.sin(a) * r * 0.85]; }, 30, 5, {});
      pack(m, '#26394c', gold);
      m.bone = 1; m.push().move(0, -18.6, 0.2); m.mat('#1a2836', { metal: 0.9, rough: 0.12, tex: 0 }); m.surf((u, v) => { const a = u * TAU, p = v * Math.PI, r = Math.sin(p) * (1 + 0.10 * Math.cos(p)); return [Math.cos(a) * r * 4.25, -Math.cos(p) * 5.1, Math.sin(a) * r * 4.7 - (1 - v) * 0.7]; }, 30, 18, {});
      m.mat('#ff8a2c', { em: 0.74, metal: 0, rough: 0.05, tex: 0 }); m.push().move(0, 0.35, 0.9); shell(m, 3.3, 3.15, 4.15, 0); m.pop(); m.mat(gold, { metal: 1, rough: 0.14, tex: 0 }); m.push().move(0, 0.35, 1.95).scale(1, 0.955, 1); m.torus(3.42, 0.34, 40, 8); m.pop(); m.tube([[0, -5.2, 1.4], [0, -5.75, -0.6], [0, -4.6, -3.2]], 0.3, 6); m.pop();
      arms(m, ink, gold); legs(m, ink, '#1d2c3c', gold);
      /* bilekten sarkan küçük fener */
      m.bone = 3; m.push().move(8.4, 9.6, 2.2); m.mat(gold, { metal: 1, rough: 0.2, tex: 0 }); m.tube([[0, -3.4, 0], [0, -1.9, 0]], 0.14, 4); m.lathe([[0, -2], [0.8, -1.6], [1.45, -0.7], [1.5, -0.45]], 8); m.lathe([[1.45, 2.3], [1.55, 2.7], [0.9, 3.3], [0, 3.5]], 8); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; m.push().move(Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3); m.box(-0.11, -0.5, -0.11, 0.11, 2.4, 0.11, 0); m.pop(); } m.mat('#ffcf80', { em: 1, tex: 0 }); m.push().move(0, 0.9, 0); m.sphere(1.0, 10, 1.3); m.pop(); m.pop();
    },
    /* KIZIL ŞAHİN — geniş telekli kanatlar, geriye akan ibik */
    hawk(m) {
      const dark = '#24141a', red = '#8a1a22', wine = '#4a1018', gold = '#b9803a';
      m.bone = 0; body(m, dark, { metal: 0.3 }); m.mat(red, { metal: 0.75, rough: 0.24, tex: 0 }); m.surf((u, v) => { const a = (u - 0.5) * 2.5 + Math.PI / 2, t = v; const w = (4.95 - t * 2.1) * (1 + 0.05 * Math.sin(t * 9)); return [Math.cos(a) * w * (1 - t * t * 0.25), -12 + t * 12.4 + Math.abs(u - 0.5) * -5 * t, Math.sin(a) * w * 0.72 + 0.2]; }, 24, 12, {});
      m.mat(gold, { metal: 1, rough: 0.16, tex: 0 }); m.tube([[-4.4, -11.4, 1.6], [-1.4, -7.4, 3.5], [0, -5.4, 3.7], [1.4, -7.4, 3.5], [4.4, -11.4, 1.6]], 0.26, 5); ring(m, gold, 0.8, 2.95, 0.5);
      /* telekli kuyruk eteği */
      for (let L = 0; L < 2; L++) for (let i = 0; i < 9; i++) { const a = Math.PI * 1.5 + (i - 4) * 0.36; m.push().move(Math.cos(a) * 2.6, 2.6, Math.sin(a) * 2).rotY(-a + Math.PI / 2 + Math.PI).rotX(-0.22 - L * 0.12); plume(m, 1.5, 15 - L * 4.5 - Math.abs(i - 4) * 1.1, L ? red : wine, L ? '#d0452e' : red, 1, 0.8); m.pop(); }
      pack(m, wine, gold);
      m.bone = 1; m.push().move(0, -18.3, 0); m.mat(red, { metal: 0.8, rough: 0.2, tex: 0 }); m.surf((u, v) => { const a = u * TAU, p = v * Math.PI, r = Math.sin(p), f = Math.max(0, Math.sin(a)); return [Math.cos(a) * r * 3.55 * (1 - f * 0.12), -Math.cos(p) * 4.4 + f * r * 0.7, Math.sin(a) * r * 4.3 + f * f * r * 0.7]; }, 28, 18, {});
      m.mat('#0c0609', { metal: 0.5, rough: 0.3, tex: 0 }); m.push().move(0, 0.7, 1.2); shell(m, 2.9, 2.2, 3.75, 0); m.pop();
      /* gaga siperliği */
      m.mat(gold, { metal: 1, rough: 0.14, tex: 0 }); m.surf((u, v) => { const a = (u - 0.5) * 2.4 + Math.PI / 2, t = v; return [Math.cos(a) * 3.05 * Math.pow(1 - t, 0.8) * (1 - 0.25 * Math.sin(t * 3.14)), -3.4 + t * 6.6 - Math.abs(Math.cos(a)) * (1 - t) * 1.2, 3.3 + Math.sin(a) * 1.5 * (1 - t * 0.2) + Math.sin(t * 2.6) * 0.75]; }, 16, 10, { face: true });
      for (const s of [-1, 1]) { m.mat('#ffd070', { em: 1, tex: 0 }); m.push().move(s * 1.75, 0.35, 4.6).rotZ(s * 0.42); m.extrude([[-1.15, 0.1], [0.7, -0.5], [1.35, 0.05], [-0.4, 0.45]], 0, 0.5, 0.05); m.pop(); }
      for (let i = 0; i < 5; i++) { m.push().move((i - 2) * 0.75, -3.4, -1.4).rotZ((i - 2) * 0.2).rotX(-Math.PI + 0.62 + Math.abs(i - 2) * 0.1); plume(m, 0.85, 12.5 - Math.abs(i - 2) * 2.6, red, gold, 0.5, 0.35); m.pop(); } m.pop();
      arms(m, dark, red, { metal: 0.3 }); legs(m, dark, red, gold, { bm: 0.75 });
      for (const s of [-1, 1]) { m.bone = s < 0 ? 6 : 7; m.push().move(s * 2.6, -9.5, -3.4); if (s < 0) m.scale(-1, 1, 1);
        /* birincil telekler + iki kat örtü */
        for (let i = 0; i < 10; i++) { const t = i / 9; m.push().move(1 + t * 9.5 * (1 - t * 0.25), -2.4 - Math.sin(t * 2.4) * 3.4, -i * 0.12).rotZ(-lerp(0.42, 1.62, t)); plume(m, 1.75, lerp(15, 30, sm(t)), mix(wine, '#14070b', 0.25), red, 0, 0.55); m.pop(); }
        for (let i = 0; i < 9; i++) { const t = i / 8; m.push().move(0.6 + t * 9.6 * (1 - t * 0.2), -2.6 - Math.sin(t * 2.4) * 3.6, 0.7 - i * 0.05).rotZ(-lerp(0.36, 1.56, t)); plume(m, 1.5, lerp(9, 16, t), red, '#c8402c', 0, 0.45); m.pop(); }
        m.mat(gold, { metal: 1, rough: 0.16, tex: 0 }); const P = []; for (let i = 0; i <= 10; i++) { const t = i / 10; P.push([t * 10.6 * (1 - t * 0.2), -2.7 - Math.sin(t * 2.4) * 3.8, 1.1]); } m.tube(P, t => 0.95 * (1 - t * 0.7), 8); m.pop(); }
    },
    /* SAATÇİ OTOMATI — porselen maske, tek mercek, ince çark hâlesi */
    automaton(m) {
      const coat = '#1f3430', coat2 = '#122320', brass = '#a87a3c', bone = '#b3a78f', em = '#54f0b4';
      m.bone = 0; body(m, '#1c2826', { metal: 0.2 }); drape(m, coat, coat2, brass, { y0: -0.4, r0: 2.9, y1: 17, r1: 6.4, open: 2.3, n: 6, fl: 0.10, tail: 6, front: 5, edges: true, p: 1.1, trim: 0.03 });
      /* yelek ve göğüste görünen zemberek */
      m.mat(brass, { metal: 1, rough: 0.2, tex: 0 }); m.push().move(0, -7.6, 3.05); ringBand(m, 1.75, 2.25, -0.4, 0.6, 28, 0.25); m.mat(em, { em: 0.55, tex: 0 }); m.push().rotX(Math.PI / 2); m.disc(1.8, 0.05, 20, 1); m.pop(); gear(m, 1.45, 9, 0.1, 0.45, '#e6c07a', { tex: 0 }); m.pop(); for (let i = 0; i < 3; i++) { m.push().move(0, -4.6 + i * 1.5, 2.75 - i * 0.2); m.sphere(0.34, 8); m.pop(); } ring(m, brass, 0, 2.95, 0.45); for (const s of [-1, 1]) { m.push().move(s * 4.7, -11, 0); m.sphere(1.65, 14); m.pop(); }
      m.mat(bone, { metal: 0.1, rough: 0.3, tex: 0 }); m.surf((u, v) => { const a = Math.PI / 2 + 0.35 + (TAU - 0.7) * u, r = 2.2 + v * 1.7 + Math.cos(a * 11) * 0.16 * v; return [Math.cos(a) * r, -13.4 - (1 - v) * 1.4 + v * 0.9, Math.sin(a) * r * 0.8]; }, 60, 4, {});
      pack(m, '#5e4526', brass);
      m.bone = 1; m.push().move(0, -18.8, 0); m.mat(brass, { metal: 0.98, rough: 0.2, tex: 0 }); m.surf((u, v) => { const a = u * TAU, p = v * Math.PI, r = Math.sin(p); return [Math.cos(a) * r * 3.5, -Math.cos(p) * 4.6, Math.sin(a) * r * 3.9 - 0.3]; }, 28, 16, {}); m.lathe([[1, 4.2], [1.2, 5], [1, 5.6], [1.25, 6.2]], 14);
      m.mat(bone, { metal: 0.05, rough: 0.16, tex: 0 }); m.push().move(0, 0.2, 0.35); shell(m, 3.25, 4.35, 3.95, 0, a => 1 - 0.20 * Math.max(0, Math.sin(a))); m.pop(); m.mat('#5a4a34', { metal: 0.4, tex: 0 }); m.tube([[0, 1.5, 4.25], [0.02, 3.3, 3.35]], 0.09, 4);
      m.push().move(0, -0.75, 3.6); m.mat(brass, { metal: 1, rough: 0.12, tex: 0 }); m.push().rotX(Math.PI / 2); m.lathe([[1.95, -0.6], [2.1, 0.4], [1.95, 1.3], [1.6, 1.45]], 26); m.mat(em, { em: 1, tex: 0 }); m.push().move(0, 0.75, 0); m.sphere(1.5, 18, 0.45); m.pop(); m.pop(); m.pop();
      /* silindir şapka: ince uzun */
      m.push().move(0, -3.2, -0.7).rotX(0.14); m.mat(coat, { metal: 0.15, rough: 0.35, tex: 0 }); m.lathe([[0, -7.4], [2.75, -7.3], [2.95, -7], [2.65, -3], [2.75, -0.2]], 26); m.lathe([[2.7, -0.4], [4.7, -0.15], [4.8, 0.1], [2.7, 0.2]], 28); m.mat(brass, { metal: 1, rough: 0.16, tex: 0 }); m.lathe([[2.78, -1.5], [2.9, -1.3], [2.9, -0.6], [2.8, -0.35]], 26); m.pop(); m.pop();
      arms(m, coat, brass, { r: 0.95 }); for (const s of [-1, 1]) { m.bone = s < 0 ? 2 : 3; m.push().move(s * 6.8, -4.6, -0.3); m.mat(brass, { metal: 1, rough: 0.18, tex: 0 }); m.sphere(1.15, 12); m.pop(); } legs(m, coat2, '#2a2118', brass, { k: 0.86, bm: 0.3 });
      m.bone = 6; m.push().move(0, -11, -6.6); m.mat(brass, { metal: 1, rough: 0.2, tex: 0 }); ringBand(m, 12.6, 13.9, -0.5, 0.5, 64, 0.35); for (let i = 0; i < 28; i++) { m.push().rotZ(i / 28 * TAU); m.extrude([[13.7, -0.75], [15.4, -0.42], [15.4, 0.42], [13.7, 0.75]], -0.45, 0.45, 0.2); m.pop(); } for (let i = 0; i < 6; i++) { m.push().rotZ(i / 6 * TAU); m.extrude([[2, -0.5], [8, -0.28], [12.8, -0.62], [12.8, 0.62], [8, 0.28], [2, 0.5]], -0.3, 0.3, 0.15); m.pop(); } ringBand(m, 5.4, 6.1, -0.45, 0.45, 40, 0.2); ringBand(m, 0.6, 2.3, -0.8, 0.9, 20, 0.3); m.pop();
    },
    /* BUZUL ŞÖVALYESİ — sivri miğfer, geriye kıvrılan kristal boynuzlar, uzun kar pelerini */
    knight(m) {
      const navy = '#1a2c46', steel = '#6d89a6', pale = '#a4bbd0', ice = '#8fd4ff', cape = '#54779c';
      m.bone = 0; body(m, navy, { metal: 0.5, rough: 0.35 }); drape(m, cape, '#a9c4dc', pale, { y0: -12, r0: 5, y1: 17.5, r1: 10.4, open: 2.5, n: 8, fl: 0.14, tail: 7, front: 4, sweep: 3.4, p: 1.3, trim: 0.05, edges: true });
      m.mat(steel, { metal: 0.96, rough: 0.14, tex: 0 }); m.surf((u, v) => { const a = (u - 0.5) * 2.7 + Math.PI / 2, w = 5.05 - v * 1.9 + Math.sin(v * 3.1) * 0.35, k = Math.pow(1 - Math.abs(u - 0.5) * 2, 3); return [Math.cos(a) * w, -12.2 + v * 9.4 + k * v * 2.6, Math.sin(a) * w * 0.7 + k * 0.7 + 0.2]; }, 28, 10, {}); for (let k = 0; k < 3; k++) ring(m, k % 2 ? steel : pale, -1.8 + k * 1.5, 2.85 + k * 0.14, 0.62, 0.7); m.mat(ice, { em: 0.95, tex: 0 }); m.push().move(0, -7.8, 4.3); m.crystal(4, 0.7, 3.8, 0.45); m.pop();
      for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + (i - 2.5) * 0.52; m.push().move(Math.cos(a) * 2.9, 2.4, Math.sin(a) * 2.1).rotY(-a + Math.PI / 2).rotX(0.12); m.mat(i % 2 ? steel : navy, { metal: 0.92, rough: 0.18, tex: 0, sway: 0.12 }); m.extrude([[-1.25, 0], [1.25, 0], [1.5, 4.6], [0, 8], [-1.5, 4.6]], -0.2, 0.35, 0.3); m.pop(); }
      for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) { m.push().move(s * (4.9 + k * 0.75), -11.6 + k * 1.35, 0).rotZ(s * (0.35 + k * 0.28)); m.mat(k ? steel : pale, { metal: 0.96, rough: 0.13, tex: 0 }); m.surf((u, v) => { const a = u * TAU, p = v * Math.PI * 0.55; return [Math.cos(a) * Math.sin(p) * (2.5 - k * 0.25), -Math.cos(p) * 1.9, Math.sin(a) * Math.sin(p) * (2.7 - k * 0.3)]; }, 20, 8, {}); m.pop(); } for (let k = 0; k < 4; k++) { m.push().move(s * (5.1 + k * 0.5), -12.8 + k * 0.7, -1.2 + k * 0.4).rotZ(s * (0.25 + k * 0.34)); m.mat(ice, { em: 0.16, metal: 0.4, rough: 0.08, tex: 0 }); m.crystal(5, 0.72 - k * 0.08, 6.6 - k * 1.1, 0.84); m.pop(); } }
      pack(m, navy, steel);
      m.bone = 1; m.push().move(0, -18.4, 0.1); m.mat(pale, { metal: 0.97, rough: 0.1, tex: 0 }); m.surf((u, v) => { const a = u * TAU, p = v * Math.PI, r = Math.pow(Math.sin(p), 0.85), f = Math.max(0, Math.sin(a)), j = v > 0.5 ? (v - 0.5) * 2 : 0; return [Math.cos(a) * r * 3.6 * (1 - f * j * 0.38), -Math.cos(p) * (v < 0.5 ? 5.2 : 4.6) + f * j * 1.0, Math.sin(a) * r * 4.0 + f * f * r * 1.0]; }, 36, 20, {});
      m.mat('#0a1220', { metal: 0.4, rough: 0.3, tex: 0 }); m.push().move(0, -0.4, 4.62); m.extrude([[-3, -0.95], [0, -0.3], [3, -0.95], [2.7, 0.35], [0.5, 0.95], [0.32, 4], [-0.32, 4], [-0.5, 0.95], [-2.7, 0.35]], -1.6, 0.35, 0.1); m.pop(); m.mat(ice, { em: 1, tex: 0 }); m.push().move(0, -0.4, 5.0); m.extrude([[-2.45, -0.5], [0, 0.05], [2.45, -0.5], [2.2, 0.1], [0, 0.6], [-2.2, 0.1]], -0.6, 0.12, 0.04); m.pop(); m.mat(steel, { metal: 1, rough: 0.12, tex: 0 }); m.tube([[0, -1.2, 4.9], [0, -4.2, 3], [0, -5.6, -0.4], [0, -4.4, -3.4]], t => 0.42 * (1 - t * 0.3), 6);
      for (const s of [-1, 1]) { m.mat('#a9dcff', { em: 0.12, metal: 0.5, rough: 0.07, tex: 0 }); const P = [[2.9, -2.4, -0.4], [5, -3.6, -0.9], [6.9, -6, -1.4], [7.6, -9.4, -1.9], [6.8, -12.8, -2.5], [5.2, -15.4, -3]].map(p => [p[0] * s, p[1], p[2]]); m.tube(P, t => 1.0 * (1 - t * 0.95), 7); m.tube([[6.6 * s, -5.6, -1.3], [9.2 * s, -7.6, -1.4], [10 * s, -10, -1.6]], t => 0.55 * (1 - t * 0.95), 6); m.tube([[7.5 * s, -9.6, -1.9], [9.3 * s, -12, -2], [9.4 * s, -13.8, -2.1]], t => 0.42 * (1 - t * 0.95), 6); } m.pop();
      arms(m, navy, steel, { metal: 0.5, r: 1.1 }); legs(m, navy, steel, pale, { bm: 0.95 });
    },
    /* GÜNEŞ İMPARATORU — katlı fildişi cübbe, altın geometrik maske, ışın tacı */
    sovereign(m) {
      const ivory = '#a39580', ivory2 = '#bba888', under = '#5a2a40', gold = '#c08830', night = '#2c1630';
      m.bone = 0; body(m, ivory, { metal: 0.05, rough: 0.5 }); drape(m, under, night, gold, { y0: 0, r0: 2.8, y1: 25, r1: 6.4, open: 0, n: 7, fl: 0.12, p: 1.1, trim: 0.03, hem: 0.8 }); drape(m, ivory, ivory2, gold, { y0: -11.8, r0: 4.8, y1: 18.5, r1: 10.8, open: 1.15, n: 9, fl: 0.13, tail: 9, front: 3, sweep: 2.8, p: 1.45, trim: 0.05, edges: true });
      m.mat(gold, { metal: 1, rough: 0.15, tex: 0 }); ring(m, gold, 0.3, 2.95, 0.8); for (let i = 0; i < 15; i++) { const a = Math.PI / 2 + (i - 7) * 0.27, L = 4.6 - Math.abs(i - 7) * 0.12 + (i % 2) * 1.1; m.push().move(Math.cos(a) * 2.6, -12.8, Math.sin(a) * 2.1).rotY(-a + Math.PI / 2).rotX(0.72); m.mat(i % 2 ? gold : '#fbe2a0', { metal: 1, rough: 0.15, tex: 0 }); m.extrude([[-0.42, 0], [0.42, 0], [0.62, L * 0.8], [0, L], [-0.62, L * 0.8]], -0.1, 0.22, 0.12); m.pop(); } m.mat('#fff0b0', { em: 0.95, tex: 0 }); m.push().move(0, -6.4, 3.7); m.crystal(4, 0.75, 2.6, 0.5); m.pop(); m.mat(gold, { metal: 1, rough: 0.15, tex: 0, sway: 0.14 }); m.push().move(0, 1.4, 3.1); m.extrude([[-0.95, 0], [0.95, 0], [0.8, 11], [0, 13], [-0.8, 11]], -0.1, 0.3, 0.15); m.pop();
      pack(m, '#6a4a2c', gold);
      m.bone = 1; m.push().move(0, -18.4, 0); m.mat(ivory, { metal: 0.05, rough: 0.5, tex: 0 }); m.surf((u, v) => { const a = Math.PI / 2 + 0.5 + (TAU - 1.0) * u, p = 0.12 + v * 2.55, r = Math.sin(p) + Math.max(0, v - 0.75) * 0.9; return [Math.cos(a) * r * 4.1, -Math.cos(p) * 5.2, Math.sin(a) * r * 4.2 - 0.2]; }, 30, 14, {}); m.mat(night, { metal: 0.1, rough: 0.6, tex: 0 }); m.sphere(3.5, 18, 1.22);
      m.mat(gold, { metal: 1, rough: 0.1, tex: 0 }); m.push().move(0, 0.1, 2.0); m.extrude([[0, -5], [2.1, -3.9], [2.95, -1.2], [2.5, 1.8], [1.1, 4.1], [0, 5.3], [-1.1, 4.1], [-2.5, 1.8], [-2.95, -1.2], [-2.1, -3.9]], -0.4, 1.9, 1.35); m.mat('#fff6d0', { em: 1, tex: 0 }); for (const s of [-1, 1]) { m.push().move(s * 1.12, -0.7, 1.72).rotZ(s * 0.22); m.extrude([[-0.85, 0], [0, -0.3], [0.85, 0], [0, 0.3]], 0, 0.35, 0.03); m.pop(); } m.push().move(0, -2.8, 1.85); m.extrude([[0, -0.75], [0.42, 0], [0, 0.75], [-0.42, 0]], 0, 0.3, 0.03); m.pop(); m.pop(); m.pop();
      for (const s of [-1, 1]) { m.bone = s < 0 ? 2 : 3; m.mat(ivory, { metal: 0.05, rough: 0.5, tex: 0 }); m.surf((u, v) => { const a = u * TAU, x = 4.3 + v * 4.0, y = -11 + v * 12.5, r = 1.25 + v * v * 2.2; return [s * (x + Math.cos(a) * r * 0.75), y + Math.max(0, Math.sin(a)) * 0 + v * v * Math.max(0, -Math.sin(a)) * 3.4, 0.4 + v * 1.1 + Math.sin(a) * r]; }, 22, 10, { cx: s * 6.4, cz: 0.6, sway: (u, v) => v * v * 0.35, col: (u, v) => v > 0.93 ? H.hex(gold) : H.mix3(H.hex(ivory), H.hex(ivory2), v) }); m.mat(gold, { metal: 1, rough: 0.2, tex: 0 }); m.tube([[7.7 * s, -0.6, 1.2], [8.2 * s, 3, 2], [8.4 * s, 5.6, 2.4]], t => 0.85 * (1 - t * 0.8), 8); }
      m.bone = 6; m.push().move(0, -19, -3.4); m.mat(gold, { metal: 0.8, rough: 0.15, em: 0.42, tex: 0 }); m.torus(8.4, 0.34, 56, 6); m.torus(7.2, 0.16, 52, 5); for (let i = 0; i < 24; i++) { m.push().rotZ(i / 24 * TAU); const L = i % 6 === 0 ? 17.5 : i % 2 ? 11.2 : 13.8, w = i % 6 === 0 ? 0.62 : 0.4; m.extrude([[8.9, -w], [L, 0], [8.9, w]], -0.2, 0.2, 0.1); m.pop(); } for (let i = 0; i < 4; i++) { m.push().rotZ(i / 4 * TAU).move(17.9, 0, 0); m.sphere(0.55, 8); m.pop(); } m.pop();
    }
  };
  /* tek telek: hafif kavisli, uca doğru sivrilen yaprak. +y yönünde uzar */
  function plume(m, w, L, c0, c1, sway, metal) { const A = typeof c0 === 'string' ? H.hex(c0) : c0, B = typeof c1 === 'string' ? H.hex(c1) : c1; m.mat(A, { metal, rough: 0.3, tex: 0 }); m.surf((u, v) => { const k = u * 2 - 1, q = w * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.88)), 0.55) * (1 - v * 0.25); return [k * q + v * v * w * 0.5, v * L, 0.5 * (1 - k * k) * w * 0.5 + v * v * 0.6]; }, 4, 9, { face: true, sway: (u, v) => v * sway * 0.6, col: (u, v) => H.mix3(A, B, Math.pow(v, 1.6) * 0.75 + Math.abs(u - 0.5) * 0.35) }); }
  M.hero = function (id) { const m = MB(); m.uvs = 1 / 40; HERO[id](m); return m.data(); };
})(typeof window !== 'undefined' ? window : globalThis);
