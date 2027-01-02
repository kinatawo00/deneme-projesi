/* Çizim motoru: gerçek perspektifli 3B şaft, dinamik ışıklar, prosedürel malzemeler, sprite yığını, bloom.
   Oyun düzlemi z=0'dadır; çarpışma kutuları ekranda birebir göründüğü yerdedir. */
(function (g) {
  'use strict';
  const H = g.H, S = H.shaders, M = H.motion, { clamp, lerp, damp } = H, mat = H.mat, TAU = Math.PI * 2;
  const F = 640, ZN = 560, ZF = -900, SPR_MAX = 900, SPS = 28;
  const lin = (h) => { const c = typeof h === 'string' ? H.hex(h) : h; return [c[0] * c[0], c[1] * c[1], c[2] * c[2]]; };
  const T3 = [0, 0, 0];

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas; this.quality = 'balanced'; this.qScale = 1; this.time = 0; this.viewH = 900;
      this.model = mat.id(); this.m2 = mat.id(); this.m3 = mat.id(); this.bones = []; for (let i = 0; i < 8; i++) this.bones.push(mat.id()); this.boneArr = new Float32Array(128);
      this.L = new Float32Array(24); this.LC = new Float32Array(18); this.lights = []; for (let i = 0; i < 40; i++) this.lights.push({ x: 0, y: 0, z: 0, r: 0, c: [0, 0, 0], w: 0 }); this.ln = 0;
      this.sprBuf = new ArrayBuffer(SPR_MAX * 4 * SPS); this.sf = new Float32Array(this.sprBuf); this.su = new Uint8Array(this.sprBuf); this.sn = 0;
      this.cur = this.palette(0); this.flash = 0; this.boltT = 3; this.veil = 1; this.shownBiome = 0; this.amb = []; this.shock = [{ t: 9 }, { t: 9 }]; this.hitFlash = 0; this.hitCol = [1, 1, 1]; this.fade = 1; this.stats = {};
      this.bands = new Map(); this.zoom = 0; this.heroLift = 0; this.wing = 0; this.preview = null; this.scarfB = null;
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
      canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.init(); if (this.onRestore) this.onRestore(); });
      this.init();
    }

    /* ---------- Kurulum ---------- */
    init() {
      this.bands = new Map(); this.pist = []; this.geoKey = 0; /* eski bağlamın ağları geçersizdir */
      this.G = new H.GL(this.canvas); const G = this.G, gl = this.gl = G.gl;
      this.res = [null, null, null, null, null, null]; this.heroMesh = {}; this.bands.clear(); this.t = null; this.progs = {};
      const nt = H.art.noiseTex(); this.noise = G.texData(nt.s, nt.s, nt.data); this.atlas = G.texCanvas(H.art.atlas(), { clamp: true });
      this.white = G.texData(1, 1, new Uint8Array([122, 122, 122, 0]), { mip: false }); this.flat = G.texData(1, 1, new Uint8Array([128, 128, 222, 128]), { mip: false });
      const q = new H.MeshBuilder(8); q.v(-0.5, 0, 0, 0, 0, 1, 1, 0, 0); q.v(0.5, 0, 0, 0, 0, 1, 1, 1, 0); q.v(0.5, 1, 0, 0, 0, 1, 1, 1, 1); q.v(-0.5, 1, 0, 0, 0, 1, 1, 0, 1); q.idx.push(0, 1, 2, 0, 2, 3); this.quad = G.mesh(q.data());
      const f = new H.MeshBuilder(8); f.v(-1, -1, 0, 0, 0, 1); f.v(3, -1, 0, 0, 0, 1); f.v(-1, 3, 0, 0, 0, 1); f.idx.push(0, 1, 2); this.full = G.mesh(f.data());
      const fg = new H.MeshBuilder(256); fg.mat('#0c0a0c', { metal: 0.2, tex: 0.4 }); fg.uvs = 1 / 200; for (const s of [0, 1]) { fg.push(); if (s) { fg.move(420, 0, 0); fg.scale(-1, 1, 1); } fg.push().move(-24, 0, 96); fg.lathe([[10, 0], [10, 760]], 14); for (const y of [90, 470]) fg.lathe([[10, y], [16, y + 5], [16, y + 26], [10, y + 32]], 14); fg.pop(); fg.box(-80, 300, 88, -8, 316, 104, 3); fg.pop(); } this.fgMesh = G.mesh(fg.data());
      gl.bindVertexArray && gl.bindVertexArray(null);
      this.sprVB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.sprVB); gl.bufferData(gl.ARRAY_BUFFER, this.sprBuf.byteLength, gl.DYNAMIC_DRAW);
      const id = new Uint16Array(SPR_MAX * 6); for (let i = 0; i < SPR_MAX; i++) { const k = i * 4; id.set([k, k + 1, k + 2, k, k + 2, k + 3], i * 6); } this.sprIB = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sprIB); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, id, gl.STATIC_DRAW);
      this.cloth = new H.MeshBuilder(256); this.clothMesh = { vb: gl.createBuffer(), ib: gl.createBuffer(), n: 0, type: gl.UNSIGNED_SHORT };
      this.buildPrograms(); this.resize(true);
    }
    buildPrograms() {
      const G = this.G, q = H.QUALITY[this.quality]; this.NL = q.lights;
      const pr = this.progs = {};
      pr.uber = G.program(S.uberV(''), S.uberF(q.lights)); pr.hero = G.program(S.uberV('#define BONES\n'), S.uberF(q.lights)); pr.ghost = G.program(S.uberV('#define BONES\n'), S.ghostF);
      pr.bg = G.program(S.fullV, S.bgF); pr.spr = G.program(S.sprV, S.sprF);
      for (const k of ['jet', 'spray', 'laser', 'column', 'wind', 'shield', 'field', 'cone', 'pursuit', 'portal']) pr[k] = G.program(S.flowV, S[k]);
      pr.bright = G.program(S.fullV, S.brightF); pr.down = G.program(S.fullV, S.downF); pr.up = G.program(S.fullV, S.upF); pr.comp = G.program(S.fullV, S.compF(q.bloom)); G.curProg = null;
    }
    setQuality(k) { if (k === this.quality) return; const nl = H.QUALITY[k].lights !== this.NL || H.QUALITY[k].bloom !== H.QUALITY[this.quality].bloom; this.quality = k; this.qScale = 1; if (this.lost) return; if (nl) this.buildPrograms(); this.resize(true); }
    resize(force) {
      const c = this.canvas, w = c.clientWidth || 360, h = c.clientHeight || 720, q = H.QUALITY[this.quality]; const dpr = Math.min(g.devicePixelRatio || 1, q.maxDpr) * this.qScale;
      const W = Math.max(2, Math.round(w * dpr)), Hh = Math.max(2, Math.round(h * dpr)); this.viewH = 420 * h / w;
      if (!force && c.width === W && c.height === Hh) return; c.width = W; c.height = Hh;
      const G = this.G; if (this.t) for (const k in this.t) G.freeTarget(this.t[k]);
      const t = this.t = { scene: G.target(W, Hh, { depth: true, ms: q.msaa }) }; if (!t.scene.ok) { G.freeTarget(t.scene); t.scene = G.target(W, Hh, { depth: true, ms: 0 }); }
      if (q.bloom) { let a = Math.max(8, W >> 2), b = Math.max(8, Hh >> 2); for (const k of ['b0', 'b1', 'b2', 'b3']) { t[k] = G.target(a, b); a = Math.max(4, a >> 1); b = Math.max(4, b >> 1); } t.u2 = G.target(t.b2.w, t.b2.h); t.u1 = G.target(t.b1.w, t.b1.h); t.u0 = G.target(t.b0.w, t.b0.h); }
    }

    /* ---------- Dünya kaynakları (adım adım yüklenebilir) ---------- */
    *biomeLoader(b) {
      if (this.res[b] && this.res[b].ready) return; const G = this.G, r = this.res[b] = this.res[b] || {}; const A = H.art;
      let m = A.material(b, true); yield; r.wA = G.texData(m.s, m.s, m.alb); r.wN = G.texData(m.s, m.s, m.nrm); yield;
      m = A.material(b, false); yield; r.mA = G.texData(m.s, m.s, m.alb); r.mN = G.texData(m.s, m.s, m.nrm); yield;
      r.far = G.texCanvas(A.layer(b, false)); yield; r.mid = G.texCanvas(A.layer(b, true)); yield;
      const s = H.models.shaft(b); r.shaft = G.mesh(s.mesh); r.lamps = s.lamps; yield; const p = H.models.props(b); r.props = {}; for (const k in p) if (p[k].i.length) r.props[k] = G.mesh(p[k]); r.ready = true;
    }
    /* henüz yüklenmemiş dünyanın yerine hazır olanı verir: çizim hiçbir koşulda durmaz */
    pick(b) { const r = this.res[b]; return r && r.ready ? r : this.res[this.shownBiome]; }
    loadAll() { for (let b = 0; b < 6; b++) this.loadBiome(b); this.ld = null; }
    loadBiome(b) { for (const _ of this.biomeLoader(b)); }
    /* menüdeyken diğer dünyaları kare kare hazırlar; bitince false */
    idleLoad(first) { if (this.lost) return false; if (!this.ld) { let b = first !== undefined && !(this.res[first] && this.res[first].ready) ? first : this.res.findIndex(r => !r || !r.ready); if (b < 0) return false; this.ld = this.biomeLoader(b); } if (this.ld.next().done) this.ld = null; return true; }
    hero(id) { return this.heroMesh[id] || (this.heroMesh[id] = this.G.mesh(H.models.hero(id))); }

    palette(b) {
      const B = H.BIOMES[b]; const K = [[1.15, 1.0], [1.05, 0.9], [1.0, 0.9], [1.0, 0.95], [1.1, 1.0], [0.92, 0.85]][b];
      const SUN = [[0.5, 0.92, 0.0, 0.9], [0.5, 0.30, 0.085, 0.55], [0.62, 0.14, 0.05, 0.8], [0.36, 0.2, 0.0, 0.35], [0.5, 0.7, 0.0, 0.5], [0.5, 0.26, 0.15, 0.85]][b];
      return { sky0: H.hex(B.sky[0]), sky1: H.hex(B.sky[1]), sky2: H.hex(B.sky[2]), rim: lin(B.rim), rimS: H.hex(B.rim), hot: H.hex(B.hot), core: H.hex(B.core), acc: H.hex(B.accent), amb: lin(B.amb).map(v => v * 2.5 * K[0]), gnd: lin(B.gnd).map(v => v * 1.15 * K[1]), key: lin(B.rim).map(v => v * 0.95), glow: b === 0 ? [0.95, 0.20, 0.04] : lin(B.accent).map(v => v * 0.8), sun: SUN, feat: [b === 3 ? 1 : 0, 0, 0, b === 5 ? 0.85 : b === 1 ? 0.6 : b === 2 ? 0.75 : 0] };
    }
    setBiome(b, snap) { this.target = this.palette(b); this.nextBiome = b; if (snap) { this.cur = this.palette(b); this.shownBiome = b; this.veil = 1; } if (!(this.res[b] && this.res[b].ready)) this.loadBiome(b); }
    blendBiome(dt) {
      const c = this.cur, t = this.target; if (!t) return; const k = 1 - Math.exp(-1.6 * dt);
      for (const n in t) for (let i = 0; i < t[n].length; i++) c[n][i] += (t[n][i] - c[n][i]) * k;
      if (this.shownBiome !== this.nextBiome) { this.veil -= dt * 1.4; if (this.veil <= 0) { this.veil = 0; this.shownBiome = this.nextBiome; } } else if (this.veil < 1) this.veil = Math.min(1, this.veil + dt * 0.8);
    }

    /* ---------- Bölüm geometrisi: bant başına bir ağ ---------- */
    clearLevel() { for (const b of this.bands.values()) this.G.freeMesh(b.mesh); this.bands.clear(); if (this.pist) for (const e of this.pist) this.G.freeMesh(e.mesh); this.pist = []; this.geoKey = 0; }
    addEntities(ents, biomeOf) {
      const groups = new Map(); for (const e of ents) if (e.t === 'beam' || e.t === 'wspike') { const k = Math.round((e.y) / 40); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
      for (const [k, list] of groups) { const b = biomeOf(list[0].y), m = new H.MeshBuilder(8192); let top = 1e9, bot = -1e9; for (const e of list) { if (e.t === 'beam') H.models.beam(m, e, b, k); else H.models.wallSpikes(m, e, b); top = Math.min(top, e.top); bot = Math.max(bot, e.bot); } const key = k + ':' + list[0].y; this.bands.set(key, { mesh: this.G.mesh(m.data()), b, top: top - 30, bot: bot + 40 }); }
      for (const e of ents) if (e.t === 'slider') { const b = biomeOf(e.y), m = new H.MeshBuilder(8192), q = e.gap / 2; for (const sd of [-1, 1]) H.models.beam(m, { x0: sd < 0 ? -q - 330 : q, x1: sd < 0 ? -q : q + 330, y0: -e.h / 2, y1: e.h / 2, y: 0, att: sd < 0 ? 'L' : 'R', sb: false, st: false }, b, 7); e.mesh = this.G.mesh(m.data()); e.biome = b; this.pist.push(e); }
      for (const e of ents) if (e.t === 'piston') { const b = biomeOf(e.y), m = new H.MeshBuilder(4096); H.models.beam(m, { x0: 0, x1: e.w, y0: -e.h / 2, y1: e.h / 2, y: 0, att: 'F', sb: false, st: false }, b, 5); e.mesh = this.G.mesh(m.data()); e.biome = b; this.pist.push(e); }
    }
    prune(py) { for (const [k, b] of this.bands) if (b.top > py + 1600) { this.G.freeMesh(b.mesh); this.bands.delete(k); } this.pist = this.pist.filter((e) => { if (e.y < py + 1600) return true; this.G.freeMesh(e.mesh); return false; }); }
    setLevel(level, key) {
      this.level = level;
      /* aynı bölümün tekrarı: geometri aynıdır, yeniden kurulmaz */
      if (key && key === this.geoKey) { let i = 0; for (const ty of ['slider', 'piston']) for (const e of level.ents) if (e.t === ty) { e.mesh = this.pist[i].mesh; e.biome = this.pist[i].biome; this.pist[i++] = e; } this.setBiome(level.biome, this.shownBiome !== level.biome || this.nextBiome !== level.biome); return; }
      this.clearLevel(); const f = this.biomeAt = level.endless ? (y) => Math.floor(Math.max(0, -y) / 2200) % 6 : () => level.biome; this.setBiome(level.biome, true); this.addEntities(level.ents, f); this.geoKey = key || 0; }

    /* ---------- Işıklar ---------- */
    light(x, y, z, r, c, k, w) { if (this.ln >= 40) return; const l = this.lights[this.ln++]; l.x = x; l.y = y; l.z = z; l.r = r; l.c[0] = c[0] * k; l.c[1] = c[1] * k; l.c[2] = c[2] * k; l.w = w; }
    packLights() { const A = this.lights, n = this.NL; for (let i = 0; i < Math.min(n, this.ln); i++) { let b = i; for (let j = i + 1; j < this.ln; j++) if (A[j].w > A[b].w) b = j; const t = A[i]; A[i] = A[b]; A[b] = t; } for (let i = 0; i < n; i++) { const l = i < this.ln ? A[i] : null; this.L[i * 4] = l ? l.x : 0; this.L[i * 4 + 1] = l ? l.y : 0; this.L[i * 4 + 2] = l ? l.z : 9999; this.L[i * 4 + 3] = l ? l.r : 1; for (let k = 0; k < 3; k++) this.LC[i * 3 + k] = l ? l.c[k] : 0; } }

    /* ---------- Sprite yığını ---------- */
    spr(id, x, y, z, w, h, rot, r, gg, b, a, add) {
      if (this.sn >= SPR_MAX || a <= 0.003) return; const c = Math.cos(rot) * 0.5, s = Math.sin(rot) * 0.5, f = this.sf, u = this.su; const ax = c * w, ay = s * w, bx = -s * h, by = c * h; const cx = (id % 8) / 8, cy = (id >> 3) / 4, e = 1 / 1024, e2 = 1 / 512; let o = this.sn++ * 28;
      const cr = r > 1 ? 255 : r * 255, cg = gg > 1 ? 255 : gg * 255, cb = b > 1 ? 255 : b * 255, ca = a > 1 ? 255 : a * 255, cd = add * 255;
      for (let i = 0; i < 4; i++) { const p = i === 1 || i === 2 ? 1 : -1, q = i > 1 ? 1 : -1; f[o] = x + p * ax + q * bx; f[o + 1] = y + p * ay + q * by; f[o + 2] = z; f[o + 3] = cx + (i === 1 || i === 2 ? 0.125 - e : e); f[o + 4] = cy + (i > 1 ? 0.25 - e2 : e2); const k = (o + 5) * 4; u[k] = cr; u[k + 1] = cg; u[k + 2] = cb; u[k + 3] = ca; u[k + 4] = cd; o += 7; }
    }
    line(x0, y0, x1, y1, z, w, c, a, add, id) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); this.spr(id === undefined ? 15 : id, (x0 + x1) / 2, (y0 + y1) / 2, z, l, w, Math.atan2(dy, dx), c[0], c[1], c[2], a, add); }
    flushSprites() {
      if (!this.sn) return; const G = this.G, gl = this.gl, u = G.use(this.progs.spr); this.camU(u); G.bind(0, this.atlas); gl.uniform1i(u.uTex, 0);
      G.setVao(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.sprVB); if (G.v2) gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.sf, 0, this.sn * 28); else gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(this.sprBuf, 0, this.sn * 28)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sprIB);
      gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.enableVertexAttribArray(3); gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, SPS, 0); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, SPS, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, SPS, 20); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, false, SPS, 24);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.drawElements(gl.TRIANGLES, this.sn * 6, gl.UNSIGNED_SHORT, 0); G.draws++; this.sn = 0;
    }

    camU(u) { const gl = this.gl; gl.uniform4fv(u.uCam, this.camV); gl.uniform4fv(u.uProj, this.projV); }
    /* yüzey programını kare sabitleriyle hazırlar */
    beginSurf(pr, hero) {
      const G = this.G, gl = this.gl, u = G.use(pr), c = this.cur; this.camU(u); gl.uniform3fv(u.uSky0, c.sky0); gl.uniform3fv(u.uSky1, c.sky1); gl.uniform3fv(u.uSky2, c.sky2); gl.uniform3fv(u.uAmb, c.amb); gl.uniform3fv(u.uGnd, c.gnd); gl.uniform3fv(u.uKey, c.key); gl.uniform3fv(u.uRim, c.rim); gl.uniform3fv(u.uGlow, c.glow);
      gl.uniform4fv(u.uL, this.L.subarray(0, this.NL * 4)); gl.uniform3fv(u.uLC, this.LC.subarray(0, this.NL * 3)); gl.uniform4f(u.uTint, 0, 0, 0, 0); gl.uniform2f(u.uFog, 34, 0.0036); gl.uniform1f(u.uTime, this.time); gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uNrm, 1); gl.uniform1f(u.uHero, hero || 0); return u;
    }
    tex(a, n) { this.G.bind(0, a); this.G.bind(1, n); }
    put(mesh, x, y, z, rz, ry, rx, s) { const gl = this.gl; gl.uniformMatrix4fv(this.U.uModel, false, mat.trs(this.model, x, y, z, rz || 0, ry || 0, rx || 0, s === undefined ? 1 : s)); this.G.drawMesh(mesh); }
    tint(c, a) { if (c) this.gl.uniform4f(this.U.uTint, c[0], c[1], c[2], a); else this.gl.uniform4f(this.U.uTint, 0, 0, 0, 0); }

    /* birim dörtgen akış: taban (x,y) → dir yönünde len, genişlik w */
    flow(name, x, y, z, ang, w, len, A, B, C, p0, p1, p2, blend) {
      const G = this.G, gl = this.gl, u = G.use(this.progs[name]); this.camU(u); G.bind(0, this.noise); gl.uniform1i(u.uNoise, 0); gl.uniform1f(u.uTime, this.time); gl.uniform4f(u.uA, A[0], A[1], A[2], 1); gl.uniform4f(u.uB, B[0], B[1], B[2], 1); gl.uniform4f(u.uC, C[0], C[1], C[2], 1); gl.uniform4f(u.uPr, p0 || 0, p1 === undefined ? 1 : p1, p2 || 0, 0);
      if (blend) gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniformMatrix4fv(u.uModel, false, mat.trs(this.model, x, y, z, ang, 0, 0, w, len, 1)); G.drawMesh(this.quad);
    }

    /* ================= Kare ================= */
    render(w, alpha, dt, o) {
      if (this.lost || !this.t) return; o = o || {}; const G = this.G, gl = this.gl; this.time = (this.time + dt) % 3600; G.draws = 0; G.tris = 0;
      const pl = w.pl, cam = w.cam, ia = w.hitstop > 0 ? 1 : alpha; const px = lerp(pl.px, pl.x, ia), py = lerp(pl.py, pl.y, ia); this.hx = px; this.hy = py;
      const zm = 1 + (this.zoom = Math.max(cam.zoom, 0)) * 0.05, shake = o.shake === false ? 0 : 1; const camX = lerp(cam.px, cam.x, ia) + cam.sx * shake, camY = lerp(cam.py, cam.y, ia) + cam.sy * shake; this.camTop = camY;
      const hw = 210 / zm, hh = this.viewH / 2 / zm; this.camV = [210 + camX, camY + this.viewH / 2, F, 0]; const wn = (F - ZN) / F, wf = (F - ZF) / F, B = (wf + wn) / (ZF - ZN), A = wf - B * ZF; this.projV = [1 / hw, 1 / hh, A, B];
      this.pursK = w.pursuitK; this.blendBiome(dt); this.updateFx(w, dt, o); this.collectLights(w, o); this.packLights();
      this.sn = 0; G.begin(this.t.scene); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); const s0 = this.cur.sky0; gl.clearColor(s0[0], s0[1], s0[2], 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.U = this.beginSurf(this.progs.uber); this.drawEntities(w, o); this.drawShaft(w); if (!o.noHero) this.drawHero(w, o);
      gl.depthMask(false); this.drawSky(w, camY, cam.off); /* en son: yalnızca açıkta kalan pikseller boyanır */
      gl.enable(gl.BLEND); this.drawFlows(w, o); this.drawSprites(w, dt, o); this.flushSprites(); gl.disable(gl.BLEND); gl.depthMask(true);
      this.U = this.beginSurf(this.progs.uber); this.drawForeground(camY);
      G.resolve(this.t.scene); gl.disable(gl.DEPTH_TEST); this.post(w);
      this.stats.draws = G.draws; this.stats.tris = G.tris;
    }
    /* dünya → ekran (0..1) */
    toScreen(x, y) { return [(x - this.camV[0]) * this.projV[0] * 0.5 + 0.5, (y - this.camV[1]) * this.projV[1] * 0.5 + 0.5]; }

    updateFx(w, dt, o) {
      this.flash = Math.max(0, this.flash - dt * 3.4); this.hitFlash = Math.max(0, this.hitFlash - dt * 4.5);
      if (this.shownBiome === 4) { this.boltT -= dt; if (this.boltT <= 0) { this.boltT = 2.6 + Math.random() * 4.5; this.flash = 0.75; this.bolt = { x: 90 + Math.random() * 240, s: Math.random() * 99, t: 0.32 }; if (this.onBolt) this.onBolt(); } } if (this.bolt) { this.bolt.t -= dt; if (this.bolt.t <= 0) this.bolt = null; }
      for (const s of this.shock) s.t += dt;
      const pl = w.pl; const want = pl.flapT < 0.34 || pl.thrust > 0.3 || w.state === 'title' || w.state === 'win' ? 1 : 0.12; this.wing = damp(this.wing, want, want > this.wing ? 16 : 6, dt);
      const n = H.QUALITY[this.quality].ambient; if (this.amb.length !== n) { this.amb.length = 0; for (let i = 0; i < n; i++) this.amb.push({ x: Math.random() * 420, y: Math.random(), z: -230 + Math.random() * 330, s: 0.5 + Math.random(), p: Math.random() * TAU }); }
    }
    addShock(x, y, k) { const s = this.shock[0].t > this.shock[1].t ? this.shock[0] : this.shock[1]; s.x = x; s.y = y; s.t = 0; s.k = k || 1; }

    collectLights(w, o) {
      this.ln = 0; const pl = w.pl, ch = H.CHARACTERS.find(c => c.id === (o.hero || 'diver')), glow = lin(ch.glow), t = this.time, c = this.cur, top = this.camTop - 80, bot = this.camTop + this.viewH + 80;
      if (pl.alive) { const fl = 0.92 + 0.08 * Math.sin(t * 13) * Math.sin(t * 7.1); this.light(this.hx, this.hy + 4, 46, 250 + pl.thrust * 60, glow, (1.0 + pl.thrust * 0.75 + (w.turboT > 0 || w.rushOn ? 0.9 : 0)) * fl, 99); if (o.title) this.light(this.hx + 90, this.hy - 150, 60, 420, c.rim, 0.75, 98); }
      else if (w.deathT < 0.5) this.light(this.hx, this.hy, 40, 340, [1, 0.42, 0.16], 2.6 * (1 - w.deathT * 2), 99);
      const MH = H.models.MODULE_H, i0 = Math.floor(top / MH), i1 = Math.floor(bot / MH); const mid = this.camTop + this.viewH * 0.5;
      const ew = (y, k) => k * (1 - Math.min(1, Math.abs(y - mid) / (this.viewH * 0.62)));
      for (let i = i0; i <= i1; i++) { if (i >= 0 && !o.title) continue; const r = this.res[this.biomeAt ? this.biomeAt(i * MH + MH / 2) : this.shownBiome]; if (!r || !r.ready) continue; for (const l of r.lamps) { const y = i * MH + l.y; const e = ew(y, 1); if (e > 0.02) this.light(l.x, y, l.z + 26, 170, c.glow, 0.85 * l.r * Math.min(1, e * 4), 2 + e); } }
      if (o.map) for (const n of o.map.nodes) { if (!n.lit || n.y < top || n.y > bot) continue; const e = ew(n.y, 1); if (e > 0) this.light(n.x, n.y, 30, 170, [1, 0.58, 0.2], 1.15 * Math.min(1, e * 3), 4 + e); }
      if (!w.level || o.title) return; for (const h of w.haz) { if (h.k === 'bolt' && h.t >= h.warn) this.light(h.x, this.hy, 40, 320, [1, 0.5, 0.62], 2.2, 30); else if (h.k === 'vine' && h.t >= h.warn) this.light(h.x, H.vineTip(h, this.camTop, this.viewH), 40, 150, lin(c.hot), 1.2, 9); }
      for (const e of w.level.ents) {
        if (e.bot < top || e.top > bot) continue; const k = ew(e.y, 1); if (k <= 0) continue;
        if (e.t === 'bolt') { M.cycle(e, w.time, T3); if (T3[0] === 2) this.light(e.x, e.y, 36, 230, [1, 0.5, 0.62], 2, 9 + k); }
        if (e.ray) this.light(e.x, e.y, 34, 220, [1, 0.8, 0.45], 1.5, 6 + k); if (e.t === 'rod') this.light(e.x, e.y - 40, 30, 180, [1, 0.6, 0.7], e.lit ? 1.8 : 0.4, 5 + k);
        if (e.t === 'gear') { this.light(e.x, e.y + (this.hy > e.y ? 1 : -1) * e.R, 44, 170, [1, 0.72, 0.4], 0.9, 4 + k); }
        if (e.t === 'flame') { M.cycle(e, w.time, T3); if (T3[0] === 2) this.light(210 + e.side * 50, e.y, 40, 240, [1, 0.42, 0.12], 1.9, 9 + k); else if (T3[0] === 1) this.light(e.side < 0 ? 40 : 380, e.y, 30, 110, [1, 0.42, 0.12], 0.8 * T3[1], 5 + k); }
        else if (e.t === 'laser') { M.cycle(e, w.time, T3); if (T3[0] === 2) this.light(clamp(this.hx, 60, 360), e.y, 36, 220, lin(c.hot), 1.9, 9 + k); }
        else if (e.t === 'mine') { M.mine(e, w.time, T3); this.light(T3[0], T3[1], 26, 90, lin(c.hot), 0.75, 3 + k); }
        else if (e.t === 'repulsor') this.light(e.x, e.y, 30, 150, e.sign > 0 ? [1, 0.3, 0.2] : [0.45, 0.3, 1], 0.9, 4 + k);
        else if (e.t === 'turbo' && !e.used) this.light(e.x, e.y, 26, 130, [0.25, 0.65, 1], 0.95, 4 + k);
        else if (e.t === 'checkpoint') this.light(210, e.y - 10, 20, 230, [1, 0.6, 0.22], e.lit ? 1.2 : 0.35, 4 + k);
        else if (e.t === 'chest' && !e.used) this.light(e.x, e.y - 6, 34, 90, [1, 0.7, 0.25], 0.6, 2.6 + k);
      }
      for (const r of w.rockets) if (r.st === 2) this.light(r.x, r.y, 26, 130, [1, 0.45, 0.15], 1.3, 8);
      if (w.pursuitOn) this.light(210, w.pursuitY - 20, 30, 330, lin(this.pursuitPal()[1]), 1.9, 20);
      if (this.flash > 0.02) this.light(210, this.camTop + 60, -60, 900, [1, 0.7, 0.8], this.flash * 1.3, 50);
    }

    drawSky(w, camY, off) {
      const G = this.G, gl = this.gl, u = G.use(this.progs.bg), c = this.cur, r = this.res[this.shownBiome]; if (!r || !r.ready) return;
      G.bind(0, r.far); G.bind(1, r.mid); G.bind(2, this.noise); gl.uniform1i(u.uFar, 0); gl.uniform1i(u.uMid, 1); gl.uniform1i(u.uNoise, 2);
      gl.uniform3fv(u.uSky0, c.sky0); gl.uniform3fv(u.uSky1, c.sky1); gl.uniform3fv(u.uSky2, c.sky2); gl.uniform3fv(u.uRim, c.rimS); gl.uniform3fv(u.uAcc, c.acc);
      const asp = this.viewH / 420; gl.uniform4f(u.uScr, (camY * 0.14 / 420 * 0.47) % 1, (camY * 0.34 / 420 * 0.40) % 1, off, 0); gl.uniform4fv(u.uSun, c.sun); gl.uniform4fv(u.uFeat, c.feat); gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uFlash, this.flash); gl.uniform1f(u.uVeil, this.veil); gl.uniform1f(u.uAsp, asp); gl.uniform1f(u.uSummit, w.level && !w.level.endless && w.state !== 'title' ? H.smooth((w.progress - 0.78) / 0.22) : 0); G.drawMesh(this.full);
    }

    drawShaft(w) {
      const MH = H.models.MODULE_H, D = 0.72; const cy = this.camV[1], hh = this.viewH / 2 / D + 20, title = w.state === 'title'; const i0 = Math.floor((cy - hh) / MH), i1 = Math.floor((cy + hh) / MH); let last = -1; const goal = w.level && isFinite(w.level.goalY) ? w.level.goalY : -Infinity;
      for (let i = i1; i >= i0; i--) { if (!title && i >= 0) continue; const y = i * MH; const r = this.pick(title ? this.shownBiome : this.biomeAt(y + MH / 2)); if (last !== r) { this.tex(r.wA, r.wN); last = r; } this.put(r.shaft, 0, y, 0); }
      if (!title && w.level) { const r0 = this.pick(this.biomeAt(0)); if (cy + hh > -80) { this.tex(r0.mA, r0.mN); this.put(r0.props.base, 0, 0, 0); } if (goal > -Infinity && goal > cy - hh - 100) { const r = this.res[w.level.biome]; this.tex(r.mA, r.mN); this.put(r.props.portal, 0, goal, 0); } }
    }
    drawForeground(camY) { const MH = 760, cy = this.camV[1], hh = this.viewH / 2; this.tex(this.white, this.flat); const i0 = Math.floor((cy - hh) / MH), i1 = Math.floor((cy + hh) / MH); this.tint([0.004, 0.003, 0.004], 0.35); for (let i = i0; i <= i1; i++) this.put(this.fgMesh, 0, i * MH, 0); this.tint(null); }

    drawEntities(w, o) {
      if (!w.level || o.title) return; const t = w.time, top = this.camTop - 40, bot = this.camTop + this.viewH + 40; let last = null; const use = (r) => { if (last !== r) { this.tex(r.mA, r.mN); last = r; } };
      for (const s of w.level.shards) { if (s.got || s.y < top || s.y > bot) continue; use(this.pick(this.biomeAt(s.y))); this.put(last.props.amber, s.x, s.y + Math.sin(t * 2.6 + s.ox * 0.1) * 2, 4, Math.sin(t * 1.4 + s.oy) * 0.18, t * 2.2 + s.ox, 0); }
      for (const b of this.bands.values()) { if (b.bot < top || b.top > bot) continue; use(this.pick(b.b)); this.put(b.mesh, 0, 0, 0); }
      for (const e of w.level.ents) {
        if (e.bot < top || e.top > bot || e.t === 'beam') continue; const r = this.pick(this.biomeAt(e.y)); use(r); const P = r.props;
        switch (e.t) {
          case 'piston': if (e.mesh) { this.put(P.rail, 0, e.y, 0); this.put(e.mesh, M.pistonX(e, t), e.y, 0); } break;
          case 'slider': if (e.mesh) { this.put(P.rail, 0, e.y, 0); this.put(e.mesh, M.sliderX(e, t), e.y, -5); } break;
          case 'gear': { const a = M.gearAngle(e, t), gl = this.gl; this.put(P['gear' + e.n], e.x, e.y, 0, a); this.put(P.bigGear, e.x, e.y, -150, -a * 1.5, 0, 0, 1.15); break; }
          case 'bolt': this.put(P.emitter, e.x, e.y0 - 4, -6, Math.PI / 2, 0, 0, 0.9); this.put(P.emitter, e.x, e.y1 + 4, -6, -Math.PI / 2, 0, 0, 0.9); break;
          case 'rod': this.put(P.mast, e.x, e.y, 0); this.put(P.orbRing, e.x, e.y - 30, -20, t * (e.lit ? 3 : 0.7), Math.sin(t) * 0.6, 1.1, 1.3); break;
          case 'saw': { const x = M.sawX(e, t), y = M.sawY(e, t); this.put(P.sawMount, x, e.ay ? y : e.y, 0); this.put(P.saw, x, y, 0, t * e.spin, 0, 0, e.r / 26); break; }
          case 'pendulum': { const a = M.pendAngle(e, t); this.put(P.pivot, e.x, e.y, 0); const gl = this.gl; gl.uniformMatrix4fv(this.U.uModel, false, mat.trs(this.model, e.x, e.y, 0, -a, 0, 0, 1, e.arm, 1)); this.G.drawMesh(P.rod); this.put(P.bob, e.x + Math.sin(a) * e.arm, e.y + Math.cos(a) * e.arm, 0, -a, 0, 0, e.r / 22); break; }
          case 'spinner': if (e.ray) { this.put(P.hubMount, e.x, e.y, 0); this.put(P.orb, e.x, e.y, 2, 0, t, 0, 1.15); this.put(P.orbRing, e.x, e.y, 2, M.spinAngle(e, t), 0, 0, 1.05); break; } { this.put(P.hubMount, e.x, e.y, 0); const a = M.spinAngle(e, t), rev = e.sp < 0; for (let k = 0; k < e.n; k++) { const gl = this.gl; gl.uniformMatrix4fv(this.U.uModel, false, mat.trs(this.model, e.x, e.y, 0, a + k * TAU / e.n, 0, rev ? 0 : Math.PI, e.arm / 64, e.big ? 1.5 : 1, 1)); this.G.drawMesh(P.blade); } this.put(P.hub, e.x, e.y, 0, a, 0, 0, e.big ? 1.7 : 1); break; }
          case 'mine': { M.mine(e, t, T3); this.put(P.mine, T3[0], T3[1], 0, t * 0.8 + e.ph, Math.sin(t + e.ph) * 0.5, 0, e.r / 18); break; }
          case 'repulsor': this.put(P.orb, e.x, e.y, 0, 0, t * 0.7, 0, 1 + Math.sin(t * 5) * 0.03); this.put(P.orbRing, e.x, e.y, 0, t * 0.9 * e.sign, Math.sin(t * 0.9) * 0.7, Math.cos(t * 0.7) * 0.7); break;
          case 'bumper': this.put(P.bumper, e.x, e.y, 0, 0, 0, 0, 1 + Math.max(0, e.hit) * 0.22 * Math.cos(e.hit * 14)); break;
          case 'crusher': { M.crusher(e, t, T3); const x = T3[0], sh = T3[1] === 1 ? Math.sin(t * 80) * 1.2 : 0; this.put(P.jaw, H.WALL_L + x, e.y + sh, 0); const gl = this.gl; gl.uniformMatrix4fv(this.U.uModel, false, mat.trs(this.model, H.WALL_R - x, e.y - sh, 0, 0, 0, 0, -1, 1, 1)); this.G.drawMesh(P.jaw); break; }
          case 'laser': this.put(P.emitter, H.WALL_L, e.y0, 0, Math.atan2(e.y1 - e.y0, 372)); { const gl = this.gl; mat.trs(this.model, H.WALL_R, e.y1, 0, Math.atan2(e.y1 - e.y0, 372), 0, 0, -1, 1, 1); gl.uniformMatrix4fv(this.U.uModel, false, this.model); this.G.drawMesh(P.emitter); } break;
          case 'flame': { const gl = this.gl; gl.uniformMatrix4fv(this.U.uModel, false, mat.trs(this.model, e.side < 0 ? H.WALL_L : H.WALL_R, e.y, 0, 0, 0, 0, -e.side, 1, 1)); this.G.drawMesh(P.nozzle); break; }
          case 'icicle': if (e.state < 3) { const j = e.state === 1 ? Math.sin(t * 90) * 1.8 : 0; if (e.state === 1) this.tint([1, 0.35, 0.3], 0.12 + 0.1 * Math.sin(t * 40)); this.put(P.icicle, e.x + j, e.y + e.fy, -4, 0, e.x); this.tint(null); } break;
          case 'turbo': { const k = e.used ? 1 - e.fx : 0; if (k < 1) { this.put(P.turbo, e.x, e.y, 0, t * 0.6, 0, 0.5 + Math.sin(t * 1.3) * 0.12, 1 + k * 0.8); for (let i = 0; i < 2; i++) this.put(P.chev, e.x, e.y + 6 - ((t * 22 + i * 13) % 26) + 6, 2, 0, 0, 0, 0.8); } break; }
          case 'chest': { if (!e.used) { const y = e.y + Math.sin(t * 2 + e.x) * 3; this.put(P.chest, e.x, y, 0, 0, Math.sin(t * 0.9 + e.x) * 0.5, 0.12); this.put(P.chestLid, e.x, y - 3, 0, 0, Math.sin(t * 0.9 + e.x) * 0.5, 0.12); } else if (e.fx > 0) this.put(P.chestLid, e.x, e.y - (1 - e.fx) * 60, 10, (1 - e.fx) * 5, 0, (1 - e.fx) * 4, e.fx); break; }
          case 'checkpoint': this.put(P.checkpoint, 0, e.y, 0); break;
        }
      }
      for (const k of w.rockets) if (k.st === 2) { use(this.res[this.shownBiome].ready ? this.res[this.shownBiome] : last); this.put(last.props.rocket, k.x, k.y, 4, k.side < 0 ? Math.PI : 0, 0, t * 6, 1.05); }
      /* final tehlikeleri */
      for (const h of w.haz) {
        if (h.k === 'slab') { const r = this.pick(3); use(r); this.put(r.props.slabL, h.x - h.w / 2, h.y, -15); this.put(r.props.slabR, h.x + h.w / 2, h.y, -15); }
        else if (h.k === 'vine' && h.t >= h.warn) { const r = this.pick(2); use(r); let y = H.vineTip(h, this.camTop, this.viewH); const y0 = y; for (let i = 0; y < bot + 60 && i < 16; i++, y += 88) this.put(i ? r.props.vine : r.props.vineTip, h.x + Math.sin((y - y0) * 0.011 + h.sd + t * 3) * 5, y, 0, Math.cos((y - y0) * 0.011 + h.sd) * 0.05, h.sd + i * 1.1, 0, 1.08); }
      }
      if (w.pursuitOn && w.pursuitK === 'vine' && w.pursuitY - 120 < bot) { const r = this.pick(2); use(r); for (let i = 0; i < 9; i++) { const x = 20 + i * 47.5, sw = Math.sin(t * 2.1 + i * 1.7), y = w.pursuitY - 62 - 26 * Math.sin(t * 1.6 + i * 2.3); this.put(r.props.vineTip, x + sw * 9, y, 14 - (i % 3) * 16, sw * 0.28, i + t * 0.3, 0, 1.15); this.put(r.props.vine, x + sw * 2, y + 92, 14 - (i % 3) * 16, sw * 0.1, i, 0, 1.25); } }
      if (o.map) this.drawTower(w, o, use, top, bot);
      if (this.shownBiome === 1) { const r = this.res[1]; use(r); this.put(r.props.bigGear, 130, this.camV[1] - ((this.camV[1] * 0.55) % 900) + 80, -420, t * 0.12); this.put(r.props.bigGear, 318, this.camV[1] - ((this.camV[1] * 0.55 + 450) % 900) + 260, -470, -t * 0.1); }
      if (this.shownBiome === 5) { const r = this.res[5]; use(r); for (let i = 0; i < 4; i++) { const y = this.camV[1] + (((i * 420 - this.camV[1] * 0.5) % 1680) + 1680) % 1680 - 840; this.put(r.props.rock, 110 + (i * 97) % 220, y + Math.sin(t * 0.5 + i) * 10, -380 - i * 30, 0, t * 0.15 + i, 0, 1.1 + (i % 3) * 0.4); } }
    }

    /* Harita: aynı kuyunun içinde fenerler, yol ve dünya kapıları */
    drawTower(w, o, use, top, bot) {
      const t = this.time; for (const n of o.map.nodes) { if (n.y < top - 60 || n.y > bot + 60) continue; const r = this.pick(this.biomeAt(n.y)); use(r); if (n.final) { this.put(r.props.portal, 0, n.gate, 0); } if (n.side) this.put(r.props.niche, n.x, n.y + 4, -16); this.put(n.lit ? r.props.lantOn : r.props.lantOff, n.x, n.y, n.side ? -10 : 0, Math.sin(t * 1.3 + n.y) * 0.05, 0.4 + Math.sin(t * 0.7 + n.y) * 0.15, 0, (n.final ? 1.5 : 1.12) * (n.now ? 1 + Math.sin(t * 3) * 0.03 : 1)); }
    }

    /* ---------- Kahraman ---------- */
    poseHero(w, id, o) {
      const pl = w.pl, t = this.time, B = this.bones, PIV = H.models.PIV; const mk = (i, rz, ry, rx, pv) => { const p = pv || PIV[i], m = mat.trs(this.m2, p[0], p[1], p[2], rz, ry, rx, 1); mat.mul(B[i], m, mat.trs(this.m3, -p[0], -p[1], -p[2], 0, 0, 0, 1)); };
      const v = clamp(pl.vy / 400, -1, 1), th = pl.thrust, gd = pl.ground, kick = Math.exp(-pl.flapT * 7), sw = Math.sin(t * 5.2) * 0.06, idle = Math.sin(t * 1.9);
      mk(0, 0, 0, 0); mk(1, idle * 0.02, pl.yaw * 0.25 + (o.title ? Math.sin(t * 0.6) * 0.16 : 0), -0.10 * v - 0.05);
      const dn = Math.max(0, v), yw = pl.yaw || 0; const aL = 0.20 + kick * 0.95 + dn * 0.95 + yw * 0.18 - gd * 0.05, aR = 0.04 + kick * 1.05 + dn * 1.05 - yw * 0.18 - gd * 0.05; mk(2, aL + sw, 0, -0.62 - th * 0.25 + dn * 0.5); mk(3, -aR + sw, 0, -0.18 - th * 0.3 + dn * 0.6);
      const leg = kick * 0.75; mk(4, 0.02 + dn * 0.26 + sw, 0, -0.34 - 0.1 * th - leg * 0.7 + dn * 0.3 + gd * 0.25 + Math.sin(t * 4.1) * 0.05); mk(5, -0.02 - dn * 0.22 + sw, 0, 0.14 + 0.12 * th + leg * 0.5 - dn * 0.5 - gd * 0.1 + Math.cos(t * 3.7) * 0.05);
      if (id === 'hawk') { const q = this.wing, f = Math.sin(t * 9) * 0.05 * q + kick * 0.35; mk(6, lerp(-0.85, 0.10, q) + f, lerp(0.7, 0.18, q), 0); mk(7, lerp(0.85, -0.10, q) - f, lerp(-0.7, -0.18, q), 0); }
      else if (id === 'automaton') { mk(6, t * (0.9 + th * 3), 0, 0, [0, -11, -6.6]); mk(7, 0, 0, 0); }
      else if (id === 'sovereign') { mk(6, t * 0.35, 0, 0, [0, -19, -3.4]); mk(7, 0, 0, 0); } else { mk(6, 0, 0, 0); mk(7, 0, 0, 0); }
      for (let i = 0; i < 8; i++) this.boneArr.set(B[i], i * 16);
    }
    heroMat(x, y, z, pl, s, yaw) { const roll = clamp(pl.vx / 320, -1, 1) * 0.30, k = 1.0 * s; return mat.trs(this.model, x, y - pl.ground * 11.5 * s, z, roll, yaw, clamp(pl.vy / 500, -1, 1) * -0.12, k * pl.sx, k * pl.sy, k * pl.sx); }
    drawHero(w, o) {
      const pl = w.pl, id = o.hero || 'diver'; if (!pl.alive && w.state !== 'title') return; const gl = this.gl, G = this.G, mesh = this.hero(id), r = this.res[this.shownBiome]; if (!r || !r.ready) return;
      this.poseHero(w, id, o); const big = o.title ? o.heroScale || 2.6 : 1;
      let x = this.hx, y = this.hy, z = 6, s = 1.1; if (o.title) { z = F * (1 - 1 / big); const k = 1 / big; x = this.camV[0] + ((o.heroX || 0)) * k; y = this.camV[1] + ((o.heroY || 0)) * k; y += Math.sin(this.time * 1.25) * 1.6; }
      this.hp = { x, y, z, s, big }; const yaw = (o.title ? (o.spin !== undefined ? o.spin : 0.35 + Math.sin(this.time * 0.45) * 0.4) : pl.yaw * 1.02); this.hyaw = yaw;
      this.tex(this.white, this.flat); if (o.title) { /* yakın plan ışıkları */ this.ln = 0; const ch = H.CHARACTERS.find(c => c.id === id); this.light(x - 40, y - 34, z + 44, 130, [1, 0.88, 0.76], 0.62, 9); this.light(x + 36, y - 12, z - 34, 120, this.cur.rim, 1.7, 8); this.light(x - 34, y + 10, z - 34, 110, this.cur.rim, 1.0, 7.5); this.light(x, y + 34, z + 4, 60, lin(ch.glow), 1.3, 7); this.packLights(); }
      this.U = this.beginSurf(this.progs.hero, 1); gl.uniform2f(this.U.uFog, 9999, 0); gl.uniformMatrix4fv(this.U.uBones, false, this.boneArr);
      if (!o.title) { const a = this.cur.amb; gl.uniform3f(this.U.uAmb, a[0] * 0.6 + 0.62, a[1] * 0.6 + 0.68, a[2] * 0.6 + 0.80); gl.uniform3f(this.U.uKey, 1.25, 1.18, 1.10); }
      gl.uniform4f(this.U.uSway, clamp(-pl.vx * 0.026, -7, 7), clamp(-pl.vy * 0.011, -8, 4), 0.55 + pl.thrust * 0.55, clamp(pl.vy * 0.0011 - 0.04, -0.34, 0.42)); gl.uniformMatrix4fv(this.U.uModel, false, this.heroMat(x, y, z, pl, s, yaw));
      if (w.invuln > 0 && w.shieldPop <= 0 && Math.sin(this.time * 38) > 0.2) this.tint([1, 0.75, 0.45], 0.45); G.drawMesh(mesh); this.tint(null);
      this.drawCloth(w, id, o);
    }
    drawCloth(w, id, o) {
      const gl = this.gl, m = this.cloth, ch = H.CHARACTERS.find(c => c.id === id), S0 = w.scarf, n = S0.length, pl = w.pl, big = this.hp.big, light = id === 'sovereign'; m.n = 0; m.idx.length = 0; m.bone = 0; m.sway = 0; m.metal = 0; m.rough = 0.75; m.tex = 0.12;
      const a = H.hex(ch.scarf[0]), b = H.hex(ch.scarf[1]); const dx = o.title ? this.hp.x - pl.x : this.hx - pl.x, dy = o.title ? this.hp.y - pl.y : this.hy - pl.y; const t = this.time;
      const at = (i) => S0[i]; const ribbons = 2;
      for (let q = 0; q < ribbons; q++) {
        const sd = q ? 1 : -1; let base = -1;
        for (let i = 0; i < n; i++) {
          const p = at(i), p0 = at(Math.max(0, i - 1)), p1 = at(Math.min(n - 1, i + 1)); let tx = p1.x - p0.x, ty = p1.y - p0.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const nx = -ty, ny = tx, k = i / (n - 1);
          const split = light ? 1 + k * 5 : Math.max(0, k - 0.45) * 7.5, wd = light ? 2.2 * (1 - k * 0.5) : (2.1 + 1.7 * Math.sin(Math.min(1, k * 1.6) * 1.57)) * (k > 0.8 ? 1 - (k - 0.8) * 3.4 : 1); const wob = Math.sin(t * 6.5 + i * 0.95 + q * 0.8) * 1.5 * k, c0 = sd * (split * 0.55) + wob, inn = c0 - sd * (light ? wd : 0.05), out = c0 + sd * wd;
          const zc = -5 - k * 7 + Math.sin(t * 5 + i * 0.8 + q) * 2.6 * k; const c = H.mix3(a, b, k * k); m.col = c; m.em = light ? 0.55 * (1 - k * 0.6) : 0;
          const f = Math.cos(t * 6.5 + i * 0.95 + q * 0.8) * 0.75; const X = (v) => o.title ? this.hp.x + (p.x + dx + nx * v - this.hp.x) : p.x + dx + nx * v;
          const i0 = m.v(X(inn), p.y + dy + ny * inn, zc + this.hp.z, f * nx, f * ny - 0.2, 0.75, 1, 0, k, 0); m.v(X(out), p.y + dy + ny * out, zc + this.hp.z + f * 1.6, f * nx + nx * sd * 0.4, f * ny - 0.1, 0.65, 0.82, 0.3, k, 0); if (i) { m.idx.push(i0 - 2, i0 - 1, i0 + 1, i0 - 2, i0 + 1, i0); }
        }
      }
      this.G.setVao(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.clothMesh.vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(m.buf, 0, m.n * H.STRIDE), gl.DYNAMIC_DRAW); if (this.clothMesh.n !== m.idx.length) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.clothMesh.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.idx), gl.STATIC_DRAW); this.clothMesh.n = m.idx.length; }
      this.U = this.beginSurf(this.progs.uber, 2); gl.uniform2f(this.U.uFog, 9999, 0); this.put(this.clothMesh, 0, 0, 0);
    }

    pursuitPal() { return [[[1, 0.93, 0.62], [1, 0.42, 0.10], [0.36, 0.05, 0.03]], [[1, 0.95, 0.86], [0.92, 0.62, 0.42], [0.38, 0.30, 0.27]], [[0.95, 1, 0.62], [0.55, 0.72, 0.18], [0.12, 0.22, 0.07]], [[1, 1, 1], [0.62, 0.86, 1], [0.16, 0.34, 0.56]], [[1, 0.86, 0.92], [1, 0.25, 0.36], [0.24, 0.05, 0.20]], [[1, 1, 0.88], [1, 0.76, 0.28], [0.72, 0.28, 0.08]]][this.pursK === 'vine' ? 2 : this.shownBiome === 5 ? 5 : 0]; }

    drawFlows(w, o) {
      const t = w.time, pl = w.pl, c = this.cur, top = this.camTop - 40, bot = this.camTop + this.viewH + 40; const FA = [1, 0.95, 0.75], FB = [1, 0.55, 0.16], FC = [0.75, 0.13, 0.03];
      const MH = H.models.MODULE_H; for (let i = Math.floor(top / MH); i <= Math.floor(bot / MH); i++) { if (i >= 0 && !o.title) continue; const r = this.res[o.title ? this.shownBiome : this.biomeAt(i * MH + 9)]; if (r && r.ready) for (const l of r.lamps) this.flow('cone', l.x, i * MH + l.y, l.z + 14, 0, 120, 210, c.rimS, c.acc, c.acc, 0.20 * l.r); }
      if (!o.title && w.level) {
        for (const e of w.level.ents) {
          if (e.bot < top || e.top > bot) continue;
          if (e.ray) { const a = M.spinAngle(e, t); for (let k = 0; k < 2; k++) { const q = a + k * Math.PI; this.flow('laser', e.x + Math.cos(q) * e.arm * 0.5 + Math.sin(q) * 17, e.y + Math.sin(q) * e.arm * 0.5 - Math.cos(q) * 17, 5, q, e.arm, 34, [1, 0.98, 0.86], [1, 0.72, 0.26], c.hot, 0.95); } }
          else if (e.t === 'bolt') { M.cycle(e, t, T3); if (T3[0]) this.flow('column', e.x, e.y0, -3, 0, e.w - 6, e.y1 - e.y0, [1, 1, 1], c.hot, c.hot, T3[0] === 2 ? 1.5 : 0.35 + 0.6 * T3[1]); }
          else if (e.t === 'updraft') { this.flow('column', e.x, e.y0, -14, 0, e.w, e.y1 - e.y0, [1, 1, 1], [0.62, 0.86, 1], c.rimS, 1); }
          else if (e.t === 'wind') { const gl = this.gl; this.flow('wind', 210, e.y0, -10, 0, 372, e.y1 - e.y0, [1, 1, 1], c.rimS, c.rimS, e.dir, 0.55); }
          else if (e.t === 'repulsor') this.flow('field', e.x, e.y - e.R, -6, 0, e.R * 2, e.R * 2, [1, 1, 1], e.sign > 0 ? [1, 0.42, 0.30] : [0.58, 0.46, 1], c.hot, e.sign, 1);
          else if (e.t === 'flame') { M.cycle(e, t, T3); const x = e.side < 0 ? H.WALL_L + 14 : H.WALL_R - 14, a = e.side < 0 ? -Math.PI / 2 : Math.PI / 2; if (T3[0] === 2) { const k = T3[1], ext = Math.min(1, k * 6) * (k > 0.9 ? (1 - k) * 10 : 1); this.flow('spray', x, e.y, 5, a, 74, (e.len - 6) * 1.05, FA, FB, FC, ext, 1.15); } else if (T3[0] === 1) this.flow('jet', x, e.y, 5, a, 15, 20 + T3[1] * 22, FA, FB, FC, 0.3, 0.7 + 0.5 * T3[1]); }
          else if (e.t === 'laser') { M.cycle(e, t, T3); if (T3[0] === 2) { const k = T3[1], a = Math.min(1, k * 14) * Math.min(1, (1 - k) * 9), ang = Math.atan2(e.y1 - e.y0, 344); const L = Math.hypot(344, e.y1 - e.y0); this.flow('laser', 210 + Math.sin(ang) * 17, e.y - Math.cos(ang) * 17, 4, ang, L, 34, [1, 0.96, 0.92], c.hot, c.hot, a * (0.9 + 0.1 * Math.sin(t * 70))); } }
          else if (e.t === 'checkpoint') { const s = e.lit ? 1 : 0.3; for (const x of [34, 386]) this.flow('jet', x, e.y - 8, -26, Math.PI, 26 * (0.6 + s * 0.5), 62 * s + 10, FA, FB, FC, x, 0.55 + s * 0.6); }
          else if (e.t === 'turbo' && !e.used) this.flow('column', e.x, e.y - 66, -4, 0, 44, 110, [0.9, 1, 1], [0.35, 0.8, 1], c.rimS, 0.9);
        }
        for (const h of w.haz) if (h.k !== 'slab' && h.t > 0) { const k = clamp(h.t / h.warn, 0, 1), on = h.t >= h.warn; if (!on || h.k === 'bolt') this.flow('column', h.x, top - 90, -3, 0, h.w, bot - top + 180, [1, 1, 1], h.k === 'vine' ? [0.75, 1, 0.3] : c.hot, c.hot, on ? 1.7 : 0.35 + 0.75 * k); }
        for (const r of w.rockets) if (r.st === 2) this.flow('jet', r.x + r.side * 17, r.y, 4, r.side < 0 ? Math.PI / 2 : -Math.PI / 2, 15, 46, FA, FB, FC, r.y * 0.01, 1.2);
        if (bot > -90) for (const x of [82, 338]) this.flow('jet', x, -50, -46, Math.PI, 30, 62, FA, FB, FC, x, 1);
        if (o.map) for (const n of o.map.nodes) if (n.final && n.gate > top - 420 && n.gate < bot + 300) this.flow('portal', 210, n.gate - 560, -90, 0, 640, 760, [1, 0.97, 0.86], c.rimS, c.rimS, n.lit ? 0.6 : 0.22);
        if (isFinite(w.level.goalY) && w.level.goalY > top - 420) this.flow('portal', 210, w.level.goalY - 560, -90, 0, 640, 760, [1, 0.97, 0.86], c.rimS, c.rimS, this.shownBiome === 5 ? 0.46 : this.shownBiome === 0 ? 0.85 : 0.95);
      }
      /* jetpack */
      if ((pl.alive || o.title) && this.hp && !o.noHero) {
        const ch = H.CHARACTERS.find(q => q.id === (o.hero || 'diver')), J = ch.jet.map(H.hex), h = this.hp, cy = Math.cos(this.hyaw), sy = Math.sin(this.hyaw), roll = clamp(pl.vx / 320, -1, 1) * 0.30, turbo = w.turboT > 0 || w.rushOn ? 1 : 0;
        const kick = Math.exp(-pl.flapT * 6) * 0.8; for (const s of [-1, 1]) {
          let pw = Math.max(pl.thrust, kick, turbo); if (!pl.surge && pl.dir) pw *= (s === -pl.dir ? 1 : 0.45); pw = Math.max(pw, pl.onGround || w.state === 'dying' ? 0.10 : 0.22);
          const N = H.models.NOZ, lx = s * N[0] * cy + N[2] * sy, lz = -s * N[0] * sy + N[2] * cy, ly = N[1], X = h.x + lx * Math.cos(roll) - ly * Math.sin(roll), Y = h.y - pl.ground * 11.5 + lx * Math.sin(roll) + ly * Math.cos(roll); const L = (16 + pw * 34 + turbo * 26);
          this.flow('jet', X, Y, h.z + lz, roll * 1.3, 5 + pw * 6.5, L, J[0], J[1], J[2], s * 0.37 + 0.5, 0.75 + pw * 0.65);
        }
        if (w.shield && !o.title) { const r = 27 + Math.sin(this.time * 3) * 0.7 + Math.max(0, w.shieldPop) * 14; this.flow('shield', h.x, h.y - r - 2, 20, 0, r * 2, r * 2, [1, 0.94, 0.75], [1, 0.60, 0.22], [1, 0.4, 0.1], 0.95); }
        for (const gh of w.ghosts) if (gh.t > 0 && !o.title) { const G = this.G, gl = this.gl, u = G.use(this.progs.ghost); this.camU(u); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1f(u.uTime, this.time); gl.uniform4f(u.uSway, 0, 0, 0, 0); gl.uniform4f(u.uTint, 0.35, 0.75, 1, gh.t * 1.6); gl.uniformMatrix4fv(u.uBones, false, this.boneArr); gl.uniformMatrix4fv(u.uModel, false, mat.trs(this.model, gh.x, gh.y, 2, clamp(gh.roll / 320, -1, 1) * 0.3, gh.yaw, 0, 1)); G.drawMesh(this.hero(o.hero || 'diver')); }
      }
      if (w.pursuitOn && w.pursuitY - 180 < bot && !o.title) { const P = this.pursuitPal(), y = lerp(w.pursuitY, w.pursuitY, 1); this.flow('pursuit', 210, y - 150, 26, 0, 620, Math.max(300, bot - y + 260), P[0], P[1], P[2], y, 1, w.pursuitK === 'vine' ? 1 : 0, true); }
    }

    drawSprites(w, dt, o) {
      const c = this.cur, t = w.time, T = this.time, top = this.camTop - 40, bot = this.camTop + this.viewH + 40, pl = w.pl, Z = H.art.SPR;
      /* ortam havası: gerçek derinlikte */
      const air = H.BIOMES[this.shownBiome].air, vh = this.viewH; for (const p of this.amb) {
        const k = F / (F - p.z), H2 = vh / k + 80; let y, x = p.x, s = p.s, rot = T * 0.6 + p.p, id = Z.ember, col = c.acc, a = 0.6, add = 1, w2 = 3.2 * s, h2 = 0;
        const sp = { ember: -34, dust: -8, pollen: -10, snow: 46, rain: 620, gold: -14 }[air]; y = ((p.y * H2 + T * sp * (0.6 + s * 0.6) - this.camTop) % H2 + H2) % H2; y = this.camV[1] - H2 / 2 + y; x = ((p.x + Math.sin(T * 0.6 * s + p.p) * 16 + (air === 'snow' ? T * 9 : air === 'rain' ? -T * 60 : 0)) % 440 + 440) % 440 - 10;
        const tw = 0.6 + 0.4 * Math.sin(T * 3 * s + p.p * 5);
        if (air === 'ember') { col = [1, 0.5 + s * 0.16, 0.2]; a = 0.85 * tw; } else if (air === 'dust') { a = 0.34 * tw; w2 = 2.4 * s; } else if (air === 'pollen') { col = [0.95, 1, 0.6]; a = 0.55 * tw; w2 = 4 * s; } else if (air === 'snow') { id = s > 1.05 ? Z.snow : Z.disc; col = [0.93, 0.98, 1]; a = 0.6; w2 = (s > 1.05 ? 6 : 3) * s; add = 0.3; } else if (air === 'rain') { id = Z.streak; col = [1, 0.78, 0.82]; a = 0.24; w2 = 40 * s; h2 = 1.8; rot = Math.PI / 2 + 0.1; } else { col = [1, 0.88, 0.5]; a = 0.6 * tw; w2 = 3 * s; }
        if (p.z > 40) { w2 *= 1.6; a *= 0.45; } this.spr(id, x, y, p.z, w2, h2 || w2, rot, col[0], col[1], col[2], a, add);
      }
      /* şimşek */
      if (this.bolt && this.shownBiome === 4) { const r = H.mulberry32(this.bolt.s * 1000 | 0); let x = this.bolt.x, y = this.camTop - 30; const a = Math.min(1, this.bolt.t * 6) * (Math.sin(T * 90) > -0.4 ? 1 : 0.3); for (let i = 0; i < 13; i++) { const nx = x + (r() - 0.5) * 72, ny = y + vh * 0.075; this.line(x, y, nx, ny, -300, 9, [1, 0.72, 0.8], a, 1); this.line(x, y, nx, ny, -300, 26, [1, 0.3, 0.5], a * 0.35, 1); if (r() < 0.3) this.line(nx, ny, nx + (r() - 0.5) * 120, ny + 60, -300, 5, [1, 0.6, 0.7], a * 0.7, 1); x = nx; y = ny; } }
      const MH = H.models.MODULE_H; for (let i = Math.floor(top / MH); i <= Math.floor(bot / MH); i++) { if (i >= 0 && !o.title) continue; const r = this.res[o.title ? this.shownBiome : this.biomeAt(i * MH + 9)]; if (r && r.ready) for (const l of r.lamps) { const f = 0.85 + 0.15 * Math.sin(T * 9 + l.y + i); this.spr(Z.glow, l.x, i * MH + l.y, l.z + 12, 120, 120, 0, c.acc[0], c.acc[1], c.acc[2], 0.34 * f * l.r, 1); } }
      if (o.title) { const h = this.hp, g2 = H.hex(H.CHARACTERS.find(q => q.id === (o.hero || 'diver')).glow); if (h) { const k = 1; this.spr(Z.glow, h.x, h.y, h.z - 60, 190, 190, 0, g2[0], g2[1], g2[2], 0.20, 1); } this.partSprites(w, Z); return; }

      if (w.level) {
        for (const s of w.level.shards) if (!s.got && s.y > top && s.y < bot) { const f = 0.8 + 0.2 * Math.sin(t * 4 + s.ox); this.spr(Z.glow, s.x, s.y, 0, 44, 44, 0, 1, 0.62, 0.2, 0.42 * f, 1); const g3 = (t * 0.7 + s.ox * 0.013) % 1; if (g3 < 0.16) this.spr(Z.star, s.x + 2, s.y - 4, 8, 22, 22, 0.3, 1, 0.95, 0.8, Math.sin(g3 / 0.16 * Math.PI), 1); }
        for (const e of w.level.ents) {
          if (e.bot < top || e.top > bot) continue; const hot = c.hot;
          switch (e.t) {
            case 'glass': if (!e.broken) { const w3 = e.x1 - e.x0, n = e.full ? 8 : 3; this.spr(Z.bar, (e.x0 + e.x1) / 2, e.y, -4, w3, 18, 0, 0.45, 0.78, 0.92, 0.30, 0.2); for (let i = 0; i < n; i++) this.spr(Z.glass, e.x0 + (i + 0.5) * w3 / n, e.y, -1, w3 / n, 18, 0, 0.75, 0.94, 1, 0.26, 0.7); this.line(e.x0, e.y - 9, e.x1, e.y - 9, 1, 3, [0.95, 1, 1], 0.85, 1, Z.bar); this.line(e.x0, e.y + 9, e.x1, e.y + 9, 1, 3, [0.7, 0.92, 1], 0.7, 1, Z.bar); const q = (t * 0.45) % 1.6; if (q < 1) this.spr(Z.glow, lerp(e.x0, e.x1, q), e.y, 3, 50, 16, 0.5, 1, 1, 1, 0.7, 1); } break;
            case 'bolt': { M.cycle(e, t, T3); if (T3[0] === 1) this.colWarn(e.x, e.y0 + 10, e.y1 - 10, T3[1], hot, t); else if (T3[0] === 2) this.arc(e.x, e.y0, e.y1, e.sd + Math.floor(t * 24), 1 - T3[1] * 0.5); break; }
            case 'rod': this.spr(Z.glow, e.x, e.y - 60, 4, e.lit ? 190 : 90, e.lit ? 190 : 90, 0, 1, 0.6, 0.75, e.lit ? 0.8 : 0.35 + 0.15 * Math.sin(t * 5), 1); if (e.lit) { this.spr(Z.flare, e.x, e.y - 72, 6, 120, 120, t * 2, 1, 0.9, 0.95, 0.8, 1); } else for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + t * 0.5; this.spr(Z.dash, e.x + Math.cos(a) * 64, e.y + Math.sin(a) * 64, 2, 13, 8, a + Math.PI / 2, 1, 0.75, 0.55, 0.55, 0.8); } break;
            case 'gear': for (let j = 0; j < e.n; j++) { const a = M.gearAngle(e, t) + j * TAU / e.n, al = Math.abs(Math.sin(a)) > 0.97 ? 1 : 0.3; this.spr(Z.glow, e.x + Math.cos(a) * e.R, e.y + Math.sin(a) * e.R, -6, 120, 120, 0, c.rimS[0], c.rimS[1], c.rimS[2], 0.42 * al, 1); } break;
            case 'spinner': if (e.ray) { this.spr(Z.flare, e.x, e.y, 10, 150, 150, t, 1, 0.9, 0.6, 0.9, 1); this.spr(Z.glow, e.x, e.y, -8, 300, 300, 0, 1, 0.75, 0.35, 0.22, 1); } break;
            case 'laser': { M.cycle(e, t, T3); if (T3[0] === 1) { const k = T3[1], n = 17, a = 0.35 + 0.65 * k; for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; this.spr(Z.dash, lerp(40, 380, f), lerp(e.y0, e.y1, f), 3, 15, 13, Math.atan2(e.y1 - e.y0, 372), hot[0], hot[1], hot[2], a * (0.75 + 0.25 * Math.sin(t * 26)), 0.6); } for (const s of [0, 1]) this.spr(Z.glow, s ? 382 : 38, s ? e.y1 : e.y0, 10, 26 + k * 46, 26 + k * 46, 0, hot[0], hot[1], hot[2], 0.5 + k * 0.5, 1); } else if (T3[0] === 2) for (const s of [0, 1]) this.spr(Z.flare, s ? 380 : 40, s ? e.y1 : e.y0, 12, 90, 90, t * 5, 1, 0.75, 0.65, 0.95, 1); break; }
            case 'mine': M.mine(e, t, T3); this.spr(Z.glow, T3[0], T3[1], -4, e.r * 4.6, e.r * 4.6, 0, hot[0], hot[1], hot[2], 0.42 + 0.14 * Math.sin(t * 7 + e.ph), 1); break;
            case 'repulsor': this.spr(Z.glow, e.x, e.y, -8, 100, 100, 0, e.sign > 0 ? 1 : 0.5, 0.35, e.sign > 0 ? 0.25 : 1, 0.5, 1); break;
            case 'bumper': this.spr(Z.glow, e.x, e.y, -12, 84, 84, 0, 0.4, 1, 0.5, 0.26 + Math.max(0, e.hit) * 0.6, 1); break;
            case 'saw': { const x = M.sawX(e, t); this.spr(Z.glow, x, M.sawY(e, t), -14, e.r * 4, e.r * 4, 0, hot[0], hot[1], hot[2], 0.28, 1); break; }
            case 'crusher': { M.crusher(e, t, T3); if (T3[1] === 1 || T3[1] === 2) { const a = 0.5 + 0.5 * Math.sin(t * 26); for (const s of [-1, 1]) this.spr(Z.glow, s < 0 ? H.WALL_L + T3[0] : H.WALL_R - T3[0], e.y, 6, 60, 74, 0, hot[0], hot[1], hot[2], 0.35 + a * 0.4, 1); } break; }
            case 'turbo': if (!e.used) this.spr(Z.glow, e.x, e.y, -6, 110, 110, 0, 0.35, 0.75, 1, 0.34, 1); else if (e.fx > 0) this.spr(Z.ring, e.x, e.y, 4, 90 * (2 - e.fx), 90 * (2 - e.fx), 0, 0.5, 0.9, 1, e.fx, 1); break;
            case 'chest': if (!e.used) { this.spr(Z.flare, e.x, e.y, -18, 96, 96, t * 0.4, 1, 0.8, 0.35, 0.5, 1); } break;
            case 'icicle': if (e.state === 1) this.spr(Z.warn, e.x, e.y + e.len + 22, 8, 22, 22, 0, 1, 0.5, 0.45, 0.5 + 0.5 * Math.sin(t * 34), 0.4); break;
            case 'checkpoint': if (e.fx > 0) this.line(24, e.y, 396, e.y, 4, 26, [1, 0.8, 0.4], e.fx, 1); this.line(30, e.y, 390, e.y, -30, 5, [1, 0.75, 0.35], e.lit ? 0.3 : 0.55 + 0.15 * Math.sin(t * 4), 1); break;
          }
        }
        for (const h of w.haz) { if (h.k === 'slab') { if (h.y < this.camTop + 30) this.spr(Z.warn, h.x, this.camTop + 120, 30, 34, 34, 0, 0.75, 0.95, 1, 0.6 + 0.4 * Math.sin(t * 20), 0.3); this.spr(Z.glow, h.x, h.y, -10, 190, 90, 0, 0.7, 0.92, 1, 0.3, 1); continue; } if (h.t <= 0) continue; if (h.t < h.warn) { this.colWarn(h.x, top, bot, h.t / h.warn, h.k === 'vine' ? [0.8, 1, 0.35] : c.hot, t); this.spr(Z.warn, h.x, h.k === 'vine' ? this.camTop + this.viewH - 70 : this.camTop + 110, 32, 32, 32, 0, 1, 0.8, 0.6, 0.6 + 0.4 * Math.sin(t * 24), 0.3); } else if (h.k === 'bolt') this.arc(h.x, top - 20, Math.min(bot, 0), h.sd + Math.floor(t * 26), 1.15); }
        if (w.phase && w.phase.k === 'bolt' || w.introK === 'bolt' && w.state === 'intro') this.stormEye(w, Z, t);
        if (o.map) this.towerSprites(o.map, Z, top, bot);
        for (const r of w.rockets) if (r.st < 2) { const L = r.st === 1, x = r.side < 0 ? this.camV[0] - 186 : this.camV[0] + 186, b = L ? (Math.sin(t * 44) > -0.2 ? 1 : 0.35) : 0.75 + 0.25 * Math.sin(t * 12), s = L ? 44 : 36; this.spr(Z.disc, x, r.y, 30, s, s, 0, 0.16, 0.02, 0.03, 0.85, 0); this.spr(Z.ring, x, r.y, 31, s * 1.12, s * 1.12, 0, 1, 0.26, 0.2, b, 0.3); this.spr(Z.warn, x, r.y, 32, s * 0.62, s * 0.62, 0, 1, 0.86, 0.8, b, 0.2); this.line(x - r.side * 24, r.y, x - r.side * (L ? 372 : 110 + 90 * r.t), r.y, 2, L ? 9 : 5, [1, 0.25, 0.2], L ? 0.55 * b : 0.3, 1); }
        if (o.recY) { const y = o.recY; if (y > top && y < bot) { const a = o.recHit ? 0.22 : 0.62 + 0.12 * Math.sin(t * 3); for (let i = 0; i < 9; i++) this.line(33 + i * 40, y, 55 + i * 40, y, -26, 5, [1, 0.85, 0.45], a, 1); for (const x of [27, 393]) this.spr(Z.flare, x, y, -20, 40, 40, 0.785, 1, 0.82, 0.42, a, 1); } }
      }
      /* hız çizgileri */
      const fl = Math.max(w.turboT > 0 ? 1 : w.rushOn ? 0.7 : 0, w.flow > 0.55 ? (w.flow - 0.55) * 1.1 : 0); if (fl > 0.03) for (let i = 0; i < 14; i++) { const q = (T * (1.6 + (i % 5) * 0.2) + i * 0.371) % 1, sd = i % 2 ? 1 : -1, x = 210 + sd * (128 + (i * 37) % 62); this.spr(Z.streak, x, this.camTop + q * (vh + 160) - 80, 24, 130, 2.6, Math.PI / 2, c.rimS[0], c.rimS[1], c.rimS[2], 0.38 * fl * Math.sin(q * Math.PI), 1); }
      if (pl.alive) { const g2 = H.hex(H.CHARACTERS.find(q => q.id === (o.hero || 'diver')).glow), k = 1 + pl.thrust * 0.25, dk = o.hero === 'diver' || o.hero === 'hawk' || !o.hero ? 0 : 1; if (dk) this.spr(Z.glow, this.hx, this.hy + 4, -22, 150, 190, 0, 0.02, 0.02, 0.05, 0.62, 0); this.spr(Z.glow, this.hx, this.hy, -20, 175 * k, 175 * k, 0, g2[0], g2[1], g2[2], (dk ? 0.12 : 0.30) + pl.thrust * 0.08, 1); if (w.shieldPop > 0) this.spr(Z.flare, this.hx, this.hy, 22, 190, 190, T * 2, 1, 0.8, 0.45, w.shieldPop * 1.4, 1); }
      if (w.state === 'play' && !w.level.noRing) this.chargeRing(w, dt);
      this.partSprites(w, Z);
      if (w.pursuitOn) { const P = this.pursuitPal()[0], y = w.pursuitY; for (let i = 0; i < 12; i++) { const q = (T * (0.5 + (i % 4) * 0.13) + i * 0.291) % 1, x = 30 + (i * 83 + Math.floor(T * 0.5 + i * 0.29) * 47) % 360; this.spr(Z.ember, x + Math.sin(T * 3 + i) * 8, y + 6 - q * 130, 28, 7 * (1 - q) + 1, 7 * (1 - q) + 1, 0, P[0], P[1], P[2], (1 - q) * 0.9, 1); } }
    }
    /* düşey uyarı sütunu: kesikli çizgiler */
    colWarn(x, y0, y1, k, c, t) { const Z = H.art.SPR, a = (0.3 + 0.7 * k) * (0.75 + 0.25 * Math.sin(t * 26)), n = Math.ceil((y1 - y0) / 24); for (let i = 0; i < n; i++) this.spr(Z.dash, x, y0 + (i + 0.5) * 24, 3, 15, 12, Math.PI / 2, c[0], c[1], c[2], a, 0.6); }
    /* kırık çizgili yıldırım */
    arc(x, y0, y1, seed, k) { const r = H.mulberry32(seed * 977 | 0), n = Math.max(4, Math.round((y1 - y0) / 42)); let a = x, b = y0; for (let i = 1; i <= n; i++) { const nx = i === n ? x : x + (r() - 0.5) * 44, ny = lerp(y0, y1, i / n); this.line(a, b, nx, ny, 8, 30, [1, 0.3, 0.48], 0.5 * k, 1); this.line(a, b, nx, ny, 9, 11, [1, 0.9, 0.95], k, 1); if (r() < 0.35) this.line(nx, ny, nx + (r() - 0.5) * 70, ny + 26, 8, 6, [1, 0.6, 0.75], 0.7 * k, 1); a = nx; b = ny; } this.spr(H.art.SPR.flare, x, y1, 10, 90, 60, 0, 1, 0.7, 0.8, 0.8 * k, 1); }
    /* fırtına gözü: pilotu izler, paratonerler yandıkça söner */
    stormEye(w, Z, t) { const k = 1 - w.rods / Math.max(1, w.rodN || 3), x = this.eyeX = damp(this.eyeX === undefined ? 210 : this.eyeX, 210 + (w.pl.x - 210) * 0.45, 2.5, 0.016), y = this.camTop + 158; if (k <= 0) return; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + t * (0.3 + (i % 3) * 0.12), rx = 78 + (i % 4) * 34, lit = Math.max(0, Math.sin(t * 3 + i * 2.1)) * 0.5; this.spr(i & 1 ? Z.smoke : Z.smoke2, x + Math.cos(a) * rx, y - 26 + Math.sin(a) * (20 + (i % 4) * 9), 18 - (i % 5) * 6, 170, 120, a, 0.2 + lit, 0.07 + lit * 0.25, 0.19 + lit * 0.5, 0.85 * (0.45 + 0.55 * k), 0); } this.spr(Z.disc, x, y, 24, 88, 46, 0, 0.1, 0.01, 0.05, 0.9, 0); this.spr(Z.glow, x, y, 25, 210, 120, 0, 1, 0.2, 0.35, 0.55 + 0.2 * Math.sin(t * 7), 1); const ex = x + clamp((w.pl.x - x) * 0.12, -20, 20); this.spr(Z.flare, ex, y, 27, 92, 92, t * 0.8, 1, 0.85, 0.9, 0.6 + 0.4 * k, 1); this.spr(Z.ring, ex, y, 26, 44, 40, 0, 1, 0.5, 0.6, 0.9, 1); }
    /* harita: yol noktaları ve fener ışıltısı */
    towerSprites(mp, Z, top, bot) { const t = this.time, N = mp.nodes; for (let i = 0; i < N.length; i++) { const n = N[i], m = N[i + 1]; if (m && Math.max(n.y, m.y) > top - 40 && Math.min(n.y, m.y) < bot + 40) { const L = Math.hypot(m.x - n.x, m.y - n.y), c = Math.floor(L / 17); for (let j = 2; j < c - 1; j++) { const k = j / c, bow = Math.sin(k * Math.PI) * (i % 2 ? 12 : -12), on = m.open; this.spr(on ? Z.ember : Z.disc, lerp(n.x, m.x, k) + bow, lerp(n.y, m.y, k), -4, on ? 9 : 5, on ? 9 : 5, 0, 1, on ? 0.76 : 0.72, on ? 0.38 : 0.62, on ? 0.6 + 0.3 * Math.sin(t * 2.4 - (i * 9 + j) * 0.7) : 0.3, on ? 1 : 0.2); } } if (n.y < top - 60 || n.y > bot + 60 || !n.lit) continue; const f = 0.85 + 0.15 * Math.sin(t * 7 + n.y), s = n.final ? 210 : 130; this.spr(Z.glow, n.x, n.y, -4, s, s, 0, 1, 0.62, 0.24, 0.55 * f, 1); if (n.now) { const q = (t * 0.6) % 1; this.spr(Z.ring, n.x, n.y, 6, 60 + q * 80, 60 + q * 80, 0, 1, 0.84, 0.5, (1 - q) * 0.8, 1); } } }
    /* kahramanın çevresindeki kalkan halkası: 24 çizgi, dolan kısmı yanar */
    chargeRing(w, dt) { const Z = H.art.SPR, c = w.charge / 100; if (c !== this.chLast) { this.chT = 1.6; this.chLast = c; } this.chT = Math.max(0, (this.chT || 0) - dt); if (w.shield || c <= 0 || !w.pl.alive) return; const a = 0.42 + 0.5 * Math.min(1, this.chT), n = 24, hot2 = c > 0.8 ? 0.15 * Math.sin(this.time * 9) : 0; for (let i = 0; i < n; i++) { const q = -Math.PI / 2 + i / n * TAU, on = i / n < c; this.spr(Z.bar, this.hx + Math.cos(q) * 31, this.hy + Math.sin(q) * 31, 21, 6, on ? 3.2 : 2, q + Math.PI / 2, 1, on ? 0.78 : 0.9, on ? 0.34 : 0.8, on ? a + hot2 : a * 0.24, on ? 0.7 : 0.3); } }
    partSprites(w, Z) {
      const L = lerp; for (let i = 0; i < w.pn; i++) {
        const p = w.parts[i], k = p.life / p.max; switch (p.kind) {
          case 0: { const sp = Math.hypot(p.vx, p.vy); this.spr(Z.streak, p.x, p.y, p.z + 10, p.size * 3 + sp * 0.055, p.size * 2.3, Math.atan2(p.vy, p.vx), p.r, p.g, p.b, Math.min(1, k * 1.8), 1); break; }
          case 1: this.spr(Z.ember, p.x, p.y, p.z + 6, p.size * 2.6 * (0.5 + k * 0.5), p.size * 2.6 * (0.5 + k * 0.5), 0, p.r, p.g * (0.45 + k * 0.55), p.b * k, k, 1); break;
          case 2: { const s = p.size * (3.4 - k * 2); this.spr(i & 1 ? Z.smoke : Z.smoke2, p.x, p.y, p.z, s * 2, s * 2, p.rot, p.r * 0.7 + this.cur.sky1[0] * 0.3, p.g * 0.7 + this.cur.sky1[1] * 0.3, p.b * 0.7 + this.cur.sky1[2] * 0.3, k * 0.34, 0.1); break; }
          case 3: this.spr(Z.shard, p.x, p.y, p.z, p.size * 2.6, p.size * 2.6 * Math.abs(Math.cos(p.rot * 1.7)), p.rot, p.r, p.g, p.b, Math.min(1, k * 2), 0.35); break;
          case 6: this.spr(Z.coin, p.x, p.y, 14, p.size * 3 * Math.max(0.15, Math.abs(Math.cos(p.rot))), p.size * 4, 0.2, p.r, p.g, p.b, Math.min(1, k * 3), 0.25); break;
        }
      }
      for (const r of w.rings) if (r.t < r.max) { const k = r.t / r.max, e = 1 - (1 - k) * (1 - k), s = L(r.r0, r.r1, e) * 2.12; this.spr(Z.ring, r.x, r.y, 8, s, s, 0, r.c[0], r.c[1], r.c[2], (1 - k) * 0.8 * r.w, 1); }
    }

    /* ---------- Son işlem ---------- */
    post(w) {
      const G = this.G, gl = this.gl, t = this.t, P = this.progs; const pass = (pr, dst, src, f) => { G.begin(dst); const u = G.use(pr); G.bind(0, src.tex); gl.uniform1i(u.uTex, 0); if (u.uPx) gl.uniform2f(u.uPx, 1 / src.w, 1 / src.h); if (f) f(u); G.drawMesh(this.full); };
      const bl = t.b0; if (bl) { pass(P.bright, t.b0, t.scene); pass(P.down, t.b1, t.b0); pass(P.down, t.b2, t.b1); pass(P.down, t.b3, t.b2); const up = (d, lo, hi, k) => pass(P.up, d, lo, (u) => { G.bind(1, hi.tex); gl.uniform1i(u.uTex2, 1); gl.uniform1f(u.uK, k); }); up(t.u2, t.b3, t.b2, 0.85); up(t.u1, t.u2, t.b1, 0.8); up(t.u0, t.u1, t.b0, 0.75); }
      G.begin(null); const u = G.use(P.comp); G.bind(0, t.scene.tex); gl.uniform1i(u.uTex, 0); if (bl) { G.bind(1, t.u0.tex); gl.uniform1i(u.uBloom, 1); }
      this.shock.forEach((s, i) => { const k = s.t / 0.55, q = i ? u.uW1 : u.uW0; if (k < 1) { const p = this.toScreen(s.x, s.y); gl.uniform4f(q, p[0], 1 - p[1], k * 0.62, (1 - k) * s.k); } else gl.uniform4f(q, 0, 0, 0, 0); });
      gl.uniform1f(u.uAsp, this.viewH / 420); gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uAb, Math.max(this.hitFlash * 0.7, w.state === 'dying' ? 0.6 : 0, w.turboT > 0 ? 0.4 : 0)); gl.uniform1f(u.uFade, this.fade); gl.uniform1f(u.uSat, w.state === 'dying' || w.state === 'dead' ? 0.62 : 1.08); gl.uniform3fv(u.uFlashC, this.hitCol); gl.uniform1f(u.uFlashA, this.hitFlash * 0.24); gl.uniform3f(u.uVig, 0.22, 0.17, 0.2); { const q = this.toScreen(this.hx, this.hy - 70), dk = w.level && w.level.mode === 'dark' && w.state !== 'win' ? (w.state === 'intro' ? H.smooth((w.introT - 0.7) / 1.2) : 1) : 0; gl.uniform4f(u.uDark, q[0], 1 - q[1], 0.44 + 0.012 * Math.sin(this.time * 7) * Math.sin(this.time * 3.1) + w.shieldPop * 0.3, dk * 0.985); } G.drawMesh(this.full);
    }

    /* Atölye kartları için küçük portreler */
    portrait(id, size) {
      const G = this.G, gl = this.gl, t = G.target(size, size, { depth: true, ms: 4 }); const w = { pl: { vx: 0, vy: -40, x: 0, y: 0, thrust: 0.3, ground: 0, flapT: 9, yaw: 0, sx: 1, sy: 1, alive: true }, invuln: 0, shieldPop: 0, state: 'title', scarf: Array.from({ length: 9 }, (_, i) => ({ x: -3 - i * 2.2, y: -7 + i * 4.4 })) };
      const cv = this.camV, pv = this.projV; const hw = 27; this.camV = [0, 0.5, F, 0]; const wn = (F - ZN) / F, wf = (F - ZF) / F, B = (wf + wn) / (ZF - ZN), A = wf - B * ZF; this.projV = [1 / hw, 1 / hw, A, B]; this.wing = 0.75; const time = this.time; this.time = 1.1;
      this.ln = 0; this.light(-34, -34, 46, 140, [1, 0.88, 0.76], 0.95, 9); this.light(36, -10, -30, 120, this.cur.rim, 2.0, 8); this.packLights();
      G.begin(t); gl.clearColor(0, 0, 0, 0); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.hx = this.hy = 0; this.tex(this.white, this.flat);
      this.poseHero(w, id, {}); this.U = this.beginSurf(this.progs.hero, 1); gl.uniform2f(this.U.uFog, 9999, 0); gl.uniformMatrix4fv(this.U.uBones, false, this.boneArr); gl.uniform4f(this.U.uSway, 0, 0, 0.4, 0); this.hp = { x: 0, y: 0, z: 0, s: 1, big: 1 }; gl.uniformMatrix4fv(this.U.uModel, false, mat.trs(this.model, 0, 0, 0, 0.04, -0.42, 0, 1)); gl.uniform4f(this.U.uTint, 0, 0, 0, 0); G.drawMesh(this.hero(id)); this.drawCloth(w, id, {}); G.resolve(t);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); const buf = new Uint8Array(size * size * 4); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, buf); G.freeTarget(t);
      const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), im = x.createImageData(size, size); for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const s = ((size - 1 - j) * size + i) * 4, d = (j * size + i) * 4; const m = Math.max(buf[s], buf[s + 1], buf[s + 2]); im.data[d] = buf[s]; im.data[d + 1] = buf[s + 1]; im.data[d + 2] = buf[s + 2]; im.data[d + 3] = m > 0 ? 255 : 0; } x.putImageData(im, 0, 0);
      this.camV = cv; this.projV = pv; this.time = time; this.ln = 0; return c.toDataURL('image/png');
    }
  }
  H.Renderer = Renderer;
})(typeof window !== 'undefined' ? window : globalThis);
