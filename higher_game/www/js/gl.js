/* İnce WebGL katmanı + prosedürel 3B ağ modelleme araçları. Harici kütüphane yok. */
(function (g) {
  'use strict';
  const H = g.H;

  /* ================= Ağ kurucu =================
     Köşe (32 bayt): konum f32×3 · normal i8×3 + metal i8 · renk u8×3 + ışıma u8 · uv f32×2 · ek u8×4 (kemik, salınım, pürüz, doku) */
  const STRIDE = 32;
  class MeshBuilder {
    constructor(cap) {
      this.cap = cap || 2048; this.buf = new ArrayBuffer(this.cap * STRIDE);
      this.views(); this.n = 0; this.idx = []; this.stack = [];
      this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
      this.col = [0.5, 0.5, 0.5]; this.em = 0; this.metal = 0.3; this.rough = 0.6; this.sway = 0; this.bone = 0; this.tex = 1; this.uvs = 1 / 128;
    }
    views() { this.f = new Float32Array(this.buf); this.i8 = new Int8Array(this.buf); this.u8 = new Uint8Array(this.buf); }
    grow() { const nb = new ArrayBuffer(this.buf.byteLength * 2); new Uint8Array(nb).set(this.u8); this.buf = nb; this.cap *= 2; this.views(); }
    /* malzeme: renk (hex ya da [r,g,b]), ışıma, metal, pürüz, doku karışımı */
    mat(c, o) { this.col = typeof c === 'string' ? H.hex(c) : c; o = o || {}; this.em = o.em || 0; this.metal = o.metal === undefined ? 0.3 : o.metal; this.rough = o.rough === undefined ? 0.6 : o.rough; this.tex = o.tex === undefined ? 1 : o.tex; this.sway = o.sway || 0; return this; }
    push() { this.stack.push(this.m.slice()); return this; }
    pop() { this.m = this.stack.pop(); return this; }
    mul(b) {
      const a = this.m, r = new Array(12);
      for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) r[c * 3 + k] = a[k] * b[c * 3] + a[3 + k] * b[c * 3 + 1] + a[6 + k] * b[c * 3 + 2];
      for (let k = 0; k < 3; k++) r[9 + k] = a[k] * b[9] + a[3 + k] * b[10] + a[6 + k] * b[11] + a[9 + k];
      this.m = r; return this;
    }
    move(x, y, z) { return this.mul([1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z || 0]); }
    scale(x, y, z) { return this.mul([x, 0, 0, 0, y === undefined ? x : y, 0, 0, 0, z === undefined ? x : z, 0, 0, 0]); }
    rotX(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([1, 0, 0, 0, c, s, 0, -s, c, 0, 0, 0]); }
    rotY(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([c, 0, -s, 0, 1, 0, s, 0, c, 0, 0, 0]); }
    rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([c, s, 0, -s, c, 0, 0, 0, 1, 0, 0, 0]); }

    v(x, y, z, nx, ny, nz, shade, uu, vv, sway, em) {
      if (this.n >= this.cap) this.grow();
      const m = this.m, o = this.n * 8, b = this.n * STRIDE, F = this.f;
      const X = m[0] * x + m[3] * y + m[6] * z + m[9], Y = m[1] * x + m[4] * y + m[7] * z + m[10], Z = m[2] * x + m[5] * y + m[8] * z + m[11];
      let NX = m[0] * nx + m[3] * ny + m[6] * nz, NY = m[1] * nx + m[4] * ny + m[7] * nz, NZ = m[2] * nx + m[5] * ny + m[8] * nz;
      const l = Math.hypot(NX, NY, NZ) || 1; NX /= l; NY /= l; NZ /= l;
      F[o] = X; F[o + 1] = Y; F[o + 2] = Z;
      this.i8[b + 12] = NX * 127; this.i8[b + 13] = NY * 127; this.i8[b + 14] = NZ * 127; this.i8[b + 15] = this.metal * 127;
      const s = shade === undefined ? 1 : shade, c = this.col;
      this.u8[b + 16] = Math.min(255, c[0] * s * 255); this.u8[b + 17] = Math.min(255, c[1] * s * 255); this.u8[b + 18] = Math.min(255, c[2] * s * 255);
      this.u8[b + 19] = Math.min(255, (em === undefined ? this.em : em) * 255);
      if (uu === undefined) { const ax = Math.abs(NX), ay = Math.abs(NY), az = Math.abs(NZ); if (az >= ax && az >= ay) { uu = X; vv = Y; } else if (ax > ay) { uu = Z; vv = Y; } else { uu = X; vv = Z; } uu *= this.uvs; vv *= this.uvs; }
      F[o + 5] = uu; F[o + 6] = vv;
      this.u8[b + 28] = this.bone; this.u8[b + 29] = (sway === undefined ? this.sway : sway) * 255; this.u8[b + 30] = this.rough * 255; this.u8[b + 31] = this.tex * 255;
      return this.n++;
    }
    tri(a, b, c) { this.idx.push(a, b, c); }
    /* düz yüz; normal köşelerden hesaplanır, n verilirse o kullanılır */
    quad(a, b, c, d, n, sh) {
      if (!n) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; }
      const s = sh || [1, 1, 1, 1];
      const i = this.v(a[0], a[1], a[2], n[0], n[1], n[2], s[0]); this.v(b[0], b[1], b[2], n[0], n[1], n[2], s[1]); this.v(c[0], c[1], c[2], n[0], n[1], n[2], s[2]); this.v(d[0], d[1], d[2], n[0], n[1], n[2], s[3]);
      this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
    }
    /* ön yüzü pahlı kutu (z1 = kameraya yakın). dark: arkaya doğru kararma */
    box(x0, y0, z0, x1, y1, z1, bev, dark) {
      const b = Math.min(bev || 0, (x1 - x0) / 2, (y1 - y0) / 2), zf = z1 - b, k = dark === undefined ? 0.6 : dark;
      this.quad([x0 + b, y0 + b, z1], [x1 - b, y0 + b, z1], [x1 - b, y1 - b, z1], [x0 + b, y1 - b, z1], [0, 0, 1]);
      if (b > 0) {
        const q = 0.7071;
        this.quad([x0, y0, zf], [x1, y0, zf], [x1 - b, y0 + b, z1], [x0 + b, y0 + b, z1], [0, -q, q]);
        this.quad([x0 + b, y1 - b, z1], [x1 - b, y1 - b, z1], [x1, y1, zf], [x0, y1, zf], [0, q, q]);
        this.quad([x0, y0, zf], [x0 + b, y0 + b, z1], [x0 + b, y1 - b, z1], [x0, y1, zf], [-q, 0, q]);
        this.quad([x1 - b, y0 + b, z1], [x1, y0, zf], [x1, y1, zf], [x1 - b, y1 - b, z1], [q, 0, q]);
      }
      this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, zf], [x0, y0, zf], [0, -1, 0], [k, k, 1, 1]);
      this.quad([x0, y1, zf], [x1, y1, zf], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [1, 1, k, k]);
      this.quad([x0, y0, z0], [x0, y0, zf], [x0, y1, zf], [x0, y1, z0], [-1, 0, 0], [k, 1, 1, k]);
      this.quad([x1, y0, zf], [x1, y0, z0], [x1, y1, z0], [x1, y1, zf], [1, 0, 0], [1, k, k, 1]);
      return this;
    }
    /* y ekseni etrafında döndürme: prof = [[r, y], ...] (yukarıdan aşağı), yumuşak normaller */
    lathe(prof, seg, o) {
      o = o || {}; const a0 = o.a0 || 0, a1 = o.a1 === undefined ? Math.PI * 2 : o.a1, sx = o.sx || 1, sz = o.sz || 1, fl = o.flute || 0, fn = o.fluteN || 0;
      const N = prof.length, base = this.n, row = seg + 1;
      for (let j = 0; j < N; j++) {
        const p = prof[Math.max(0, j - 1)], q = prof[Math.min(N - 1, j + 1)]; let nr = -(q[1] - p[1]), ny = q[0] - p[0]; nr = -nr; ny = -ny; const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
        const sw = prof[j][2], em = prof[j][3];
        for (let i = 0; i <= seg; i++) {
          const a = a0 + (a1 - a0) * i / seg, c = Math.cos(a), s = Math.sin(a), r = prof[j][0] * (1 + fl * Math.cos(a * fn) * (sw === undefined ? 1 : sw));
          this.v(c * r * sx, prof[j][1], s * r * sz, c * nr / sx, ny, s * nr / sz, undefined, i / seg * 2, prof[j][1] * this.uvs, sw, em);
        }
      }
      for (let j = 0; j < N - 1; j++) for (let i = 0; i < seg; i++) { const k = base + j * row + i; this.idx.push(k, k + 1, k + row + 1, k, k + row + 1, k + row); }
      return this;
    }
    sphere(r, seg, sy, o) { const P = [], n = Math.max(4, seg >> 1); for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; P.push([Math.sin(a) * r, -Math.cos(a) * r * (sy || 1)]); } return this.lathe(P, seg, o); }
    cyl(r, y0, y1, seg, r2) { const q = r2 === undefined ? r : r2; this.lathe([[r, y0], [q, y1]], seg); this.disc(r, y0, seg, -1); return this.disc(q, y1, seg, 1); }
    disc(r, y, seg, ny) { const c = this.v(0, y, 0, 0, ny, 0); for (let i = 0; i <= seg; i++) { const a = i / seg * 6.28319; this.v(Math.cos(a) * r, y, Math.sin(a) * r, 0, ny, 0); } for (let i = 0; i < seg; i++) this.idx.push(c, c + 1 + i, c + 2 + i); return this; }
    /* xy düzleminde halka (z = eksen) */
    torus(R, r, seg, side, o) {
      o = o || {}; const base = this.n, a0 = o.a0 || 0, a1 = o.a1 === undefined ? 6.28319 : o.a1;
      for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j <= side; j++) { const b = j / side * 6.28319, cb = Math.cos(b), sb = Math.sin(b); this.v(c * (R + r * cb), s * (R + r * cb), r * sb * (o.flat || 1), c * cb, s * cb, sb, undefined, i / seg * 6, j / side); } }
      const row = side + 1; for (let i = 0; i < seg; i++) for (let j = 0; j < side; j++) { const k = base + i * row + j; this.idx.push(k, k + 1, k + row + 1, k, k + row + 1, k + row); }
      return this;
    }
    tube(pts, r, side, o) {
      const base = this.n, N = pts.length, rr = typeof r === 'function' ? r : () => r; o = o || {};
      for (let i = 0; i < N; i++) {
        const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = (b[2] || 0) - (a[2] || 0); const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
        let ux = -ty, uy = tx, uz = 0; let ul = Math.hypot(ux, uy); if (ul < 0.05) { ux = 1; uy = 0; ul = 1; } ux /= ul; uy /= ul;
        const wx = ty * uz - tz * uy, wy = tz * ux - tx * uz, wz = tx * uy - ty * ux, q = rr(i / (N - 1));
        for (let j = 0; j <= side; j++) { const t = j / side * 6.28319, c = Math.cos(t), s = Math.sin(t), nx = ux * c + wx * s, ny = uy * c + wy * s, nz = uz * c + wz * s; this.v(p[0] + nx * q, p[1] + ny * q, (p[2] || 0) + nz * q, nx, ny, nz, undefined, undefined, undefined, o.sway ? o.sway(i / (N - 1)) : undefined); }
      }
      const row = side + 1; for (let i = 0; i < N - 1; i++) for (let j = 0; j < side; j++) { const k = base + i * row + j; this.idx.push(k, k + 1, k + row + 1, k, k + row + 1, k + row); }
      return this;
    }
    /* 2B çokgeni z yönünde kalınlaştırır; pah ile. poly: [[x,y]...] */
    extrude(poly, z0, z1, bev, o) {
      o = o || {}; const n = poly.length; let area = 0; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
      const P = area < 0 ? poly.slice().reverse() : poly, nr = [];
      for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; nr.push([dy / l, -dx / l]); }
      const ins = P.map((p, i) => { const a = nr[(i + n - 1) % n], b = nr[i]; let mx = a[0] + b[0], my = a[1] + b[1]; const d = Math.max(0.45, (mx * mx + my * my) / 2); return [p[0] - mx / d * bev, p[1] - my / d * bev]; });
      const F = bev ? ins : P, zf = z1 - (bev || 0) * (o.steep || 1), base = this.n;
      for (const p of F) this.v(p[0], p[1], z1, 0, 0, 1);
      for (const t of triangulate(F)) this.idx.push(base + t[0], base + t[1], base + t[2]);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = P[i], b = P[j], q = nr[i];
        if (bev) this.quad([a[0], a[1], zf], [b[0], b[1], zf], [F[j][0], F[j][1], z1], [F[i][0], F[i][1], z1], [q[0] * 0.75, q[1] * 0.75, 0.66]);
        if (!o.open) this.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], zf], [a[0], a[1], zf], [q[0], q[1], 0], [0.6, 0.6, 1, 1]);
      }
      return this;
    }
    /* parametrik yüzey: fn(u,v) → [x,y,z]; normaller sonlu farkla, eksenden dışa dönük */
    surf(fn, nu, nv, o) {
      o = o || {}; const base = this.n, e = 1e-3, save = this.col, sem = this.em; const cx = o.cx || 0, cz = o.cz || 0;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, p = fn(u, v), a = fn(u + e, v), a2 = fn(u - e, v), b = fn(u, Math.min(1, v + e)), b2 = fn(u, Math.max(0, v - e));
        const ux = a[0] - a2[0], uy = a[1] - a2[1], uz = a[2] - a2[2], vx = b[0] - b2[0], vy = b[1] - b2[1], vz = b[2] - b2[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz);
        if (l < 1e-12) { nx = p[0] - cx; ny = v < 0.5 ? -1 : 1; nz = p[2] - cz; } else if (o.face ? nz < 0 : nx * (p[0] - cx) + nz * (p[2] - cz) < 0) { nx = -nx; ny = -ny; nz = -nz; }
        if (o.col) this.col = o.col(u, v); this.v(p[0], p[1], p[2], nx, ny, nz, 1, u * 2, v * 2, o.sway ? o.sway(u, v) : undefined, o.em ? o.em(u, v) : undefined);
      }
      this.col = save; this.em = sem; const row = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = base + j * row + i; this.idx.push(k, k + 1, k + row + 1, k, k + row + 1, k + row); }
      return this;
    }
    /* yassı yüzlü kristal */
    crystal(n, r, h, waist, o) {
      o = o || {}; const w = waist === undefined ? 0.4 : waist, tw = o.tw || 0;
      const top = [0, -h * w, 0], bot = [0, h * (1 - w), 0], ring = [];
      for (let i = 0; i < n; i++) { const a = i / n * 6.28319 + tw; ring.push([Math.cos(a) * r, 0, Math.sin(a) * r]); }
      for (let i = 0; i < n; i++) {
        const a = ring[i], b = ring[(i + 1) % n];
        for (const [p, q, s, sh] of [[top, a, b, 1.12], [bot, b, a, 0.82]]) {
          const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = s[0] - p[0], vy = s[1] - p[1], vz = s[2] - p[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const cx = (p[0] + q[0] + s[0]), cz = (p[2] + q[2] + s[2]); if (nx * cx + nz * cz < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const k = this.v(p[0], p[1], p[2], nx, ny, nz, sh); this.v(q[0], q[1], q[2], nx, ny, nz, sh); this.v(s[0], s[1], s[2], nx, ny, nz, sh); this.idx.push(k, k + 1, k + 2);
        }
      }
      return this;
    }
    data() { return { v: this.buf.slice(0, this.n * STRIDE), i: this.n < 65536 ? new Uint16Array(this.idx) : new Uint32Array(this.idx), n: this.n }; }
  }

  function triangulate(P) {
    const n = P.length, V = P.map((_, i) => i), out = []; let guard = 0;
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    while (V.length > 3 && guard++ < n * n) {
      let cut = false;
      for (let i = 0; i < V.length; i++) {
        const ia = V[(i + V.length - 1) % V.length], ib = V[i], ic = V[(i + 1) % V.length], a = P[ia], b = P[ib], c = P[ic];
        if (cross(a, b, c) <= 1e-9) continue; let ok = true;
        for (const k of V) { if (k === ia || k === ib || k === ic) continue; const p = P[k]; if (cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0) { ok = false; break; } }
        if (ok) { out.push([ia, ib, ic]); V.splice(i, 1); cut = true; break; }
      }
      if (!cut) V.splice(0, 1);
    }
    if (V.length === 3) out.push([V[0], V[1], V[2]]);
    return out;
  }

  /* ================= GL sarmalayıcı ================= */
  const ATTR = { aPos: 0, aNrm: 1, aCol: 2, aUV: 3, aExt: 4 };
  class GL {
    constructor(canvas) {
      const opt = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
      let gl = canvas.getContext('webgl2', opt); this.v2 = !!gl;
      if (!gl) gl = canvas.getContext('webgl', opt) || canvas.getContext('experimental-webgl', opt);
      if (!gl) throw new Error('WebGL yok');
      this.gl = gl; this.uint = this.v2 || gl.getExtension('OES_element_index_uint'); this.curProg = null; this.tb = [null, null, null, null]; this.vao = null; const ov = this.v2 ? null : gl.getExtension('OES_vertex_array_object'); this.vx = this.v2 ? { make: () => gl.createVertexArray(), bind: (v) => gl.bindVertexArray(v), del: (v) => gl.deleteVertexArray(v) } : ov ? { make: () => ov.createVertexArrayOES(), bind: (v) => ov.bindVertexArrayOES(v), del: (v) => ov.deleteVertexArrayOES(v) } : null; this.draws = 0; this.tris = 0;
      const an = gl.getExtension('EXT_texture_filter_anisotropic'); this.aniso = an ? [an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))] : null;
      gl.disable(gl.CULL_FACE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    program(vs, fs) {
      const gl = this.gl, mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o) + '\n' + s.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n')); return o; };
      const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
      for (const a in ATTR) gl.bindAttribLocation(p, ATTR[a], a);
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }
    use(pr) { if (this.curProg !== pr) { this.gl.useProgram(pr.p); this.curProg = pr; } return pr.u; }
    /* doku önbelleği: aynı dokuyu yeniden bağlamak süreçler arası çağrı demektir */
    dropTex() { this.tb.fill(null); this.gl.activeTexture(this.gl.TEXTURE0); }
    setVao(v) { if (this.vx && this.vao !== v) { this.vx.bind(v); this.vao = v; } }
    texData(w, h, data, o) {
      this.dropTex(); const gl = this.gl, t = gl.createTexture(); o = o || {}; gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); this.texParams(o); return t;
    }
    texCanvas(c, o) {
      this.dropTex(); const gl = this.gl, t = gl.createTexture(); o = o || {}; gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); this.texParams(o); return t;
    }
    texParams(o) {
      const gl = this.gl, w = o.clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (o.mip === false) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      else { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso[0], this.aniso[1]); }
    }
    bind(unit, t) { if (this.tb[unit] === t) return; this.tb[unit] = t; const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }
    mesh(d) {
      this.setVao(null); const gl = this.gl, vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, d.v, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.i, gl.STATIC_DRAW);
      return { vb, ib, n: d.i.length, type: d.i instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
    }
    freeMesh(m) { if (m) { if (m.vao) { this.setVao(null); this.vx.del(m.vao); } this.gl.deleteBuffer(m.vb); this.gl.deleteBuffer(m.ib); } }
    bindMesh(m) {
      if (m.vao) { this.setVao(m.vao); return; } if (this.vx) { m.vao = this.vx.make(); this.setVao(m.vao); }
      const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
      gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.enableVertexAttribArray(3); gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0); gl.vertexAttribPointer(1, 4, gl.BYTE, true, STRIDE, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, STRIDE, 16); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, STRIDE, 20); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, false, STRIDE, 28);
    }
    drawMesh(m) { this.bindMesh(m); this.gl.drawElements(this.gl.TRIANGLES, m.n, m.type, 0); this.draws++; this.tris += m.n / 3; }
    /* ms > 0: MSAA renderbuffer + çözülmüş doku */
    target(w, h, o) {
      this.dropTex(); const gl = this.gl; o = o || {}; const t = { w, h, ms: this.v2 ? (o.ms || 0) : 0 };
      t.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texImage2D(gl.TEXTURE_2D, 0, this.v2 ? gl.RGBA8 : gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      t.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); t.draw = t.fb;
      if (o.depth) {
        const maxS = this.v2 ? gl.getParameter(gl.MAX_SAMPLES) : 0; t.ms = Math.min(t.ms, maxS);
        if (t.ms > 1) {
          t.draw = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.draw);
          t.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, t.rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, t.ms, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, t.rb);
        }
        t.db = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, t.db);
        if (t.ms > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, t.ms, gl.DEPTH_COMPONENT24, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, this.v2 ? gl.DEPTH_COMPONENT24 : gl.DEPTH_COMPONENT16, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.db);
      }
      t.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; return t;
    }
    begin(t) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.draw : null); gl.viewport(0, 0, t ? t.w : gl.drawingBufferWidth, t ? t.h : gl.drawingBufferHeight); }
    resolve(t) {
      if (t.ms > 1) {
        const gl = this.gl; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.draw); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fb); gl.blitFramebuffer(0, 0, t.w, t.h, 0, 0, t.w, t.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      }
    }
    freeTarget(t) { if (!t) return; const gl = this.gl; gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); if (t.draw !== t.fb) gl.deleteFramebuffer(t.draw); if (t.rb) gl.deleteRenderbuffer(t.rb); if (t.db) gl.deleteRenderbuffer(t.db); }
  }

  /* 3×4 model matrisi yardımcıları (sütun öncelikli mat4, Float32Array) */
  const mat = {
    id: () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
    /* T · Rz · Ry · Rx · S */
    trs(o, x, y, z, rz, ry, rx, sx, sy, sz) {
      if (sy === undefined) sy = sz = sx;
      const cz = Math.cos(rz), sZ = Math.sin(rz), cy = Math.cos(ry), sY = Math.sin(ry), cx = Math.cos(rx), sX = Math.sin(rx);
      o[0] = cz * cy * sx; o[1] = sZ * cy * sx; o[2] = -sY * sx; o[3] = 0;
      o[4] = (cz * sY * sX - sZ * cx) * sy; o[5] = (sZ * sY * sX + cz * cx) * sy; o[6] = cy * sX * sy; o[7] = 0;
      o[8] = (cz * sY * cx + sZ * sX) * sz; o[9] = (sZ * sY * cx - cz * sX) * sz; o[10] = cy * cx * sz; o[11] = 0;
      o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
    },
    mul(o, a, b) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
  };

  H.MeshBuilder = MeshBuilder; H.GL = GL; H.mat = mat; H.STRIDE = STRIDE;
})(typeof window !== 'undefined' ? window : globalThis);
