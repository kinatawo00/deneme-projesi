/* Altı final: her dünyanın kendi sınavı. World'e eklenen yöntemler; DOM'dan ve çizimden habersizdir.
   Geçici tehlikeler `haz` listesinde durur: {k, x, w, t, warn, live}. Bot ve çizim aynı listeyi okur. */
(function (g) {
  'use strict';
  const H = g.H, { clamp, WALL_L, WALL_R } = H, R = H.PHYSICS.HITBOX_R, W = H.World.prototype;
  const LANE = [84, 210, 336];

  W.phaseAt = function (y) { const P = this.level.phases; if (P) for (const p of P) if (y < p.y0 && y > p.y1) return p; return null; };

  W.enterPhase = function (p) {
    this.phase = p; this.haz.length = 0; this.bT = 1.3; this.sgT = 6; this.bN = 0; const k = p && p.k;
    const chase = k === 'lava' || k === 'vine';
    if (chase && !this.pursuitOn) { this.pursuitOn = true; this.pursuitY = this.pl.y + 470; this.pursuitK = k; } else if (!chase) this.pursuitOn = false;
    if (chase) this.pursuitK = k;
    this.rushOn = k === 'rush'; if (k) this.emit('phase', k);
  };

  W.stepBoss = function (dt) {
    const lv = this.level; if (!lv.phases || !lv.phases.length) return;
    const p = this.phaseAt(this.pl.y); if (p !== this.phase && !(this.phase && p === null && this.pl.y > this.phase.y0)) this.enterPhase(p);
    if (p) { this.bT -= dt; const f = this['boss_' + p.k]; if (f) f.call(this, dt, p); }
    this.stepHaz(dt);
  };

  /* Magma: 6 sn'de bir gürler, sonra kabarır */
  W.boss_lava = function (dt) {
    const a = this.sgT; this.sgT -= dt;
    if (a > 1.1 && this.sgT <= 1.1) { this.emit('surgeWarn'); this.shake(6); this.emit('popup', 'MAGMA KABARIYOR!', 210, this.pl.y - 70, 'red'); }
    if (this.sgT < 1.1 && this.sgT > 0) this.shake(2.2);
    if (this.sgT < -1.9) this.sgT = 6.4;
  };
  W.pursuitMul = function () { return this.pursuitK === 'lava' ? (this.sgT < 0 ? (this.sgT > -0.9 ? 2.3 : 0.35) : 1) : 0.9; };

  /* sıradaki geçişlerin yatay yerleri: şeridi orada kapatmak haksızlık olur */
  W.nextXs = function (y, n) { const o = []; for (const b of this.level.bands) if (b.y < y + 30) { o.push(b); if (o.length >= n) break; } return o; };
  W.boss_vine = function () {
    if (this.bT > 0) return; const pl = this.pl, nx = this.nextXs(pl.y, 2).filter((b) => pl.y - b.y < 430); let best = -1, bd = 1e9;
    for (let i = 0; i < 3; i++) { if (nx.some((b) => Math.abs(b.x - LANE[i]) < 72)) continue; const d = Math.abs(LANE[i] - pl.x) + this.rng() * 30; if (d < bd) { bd = d; best = i; } }
    this.bT = 2.5 + this.rng() * 0.8; if (best < 0) { this.bT = 0.5; return; }
    this.haz.push({ k: 'vine', x: LANE[best], w: 58, t: 0, warn: 1.0, live: 1.25, sd: this.rng() * 99 }); this.emit('vineWarn');
  };

  /* Çöken tavan: boşluklu buz kütleleri üstüne doğru iner */
  W.boss_slab = function (dt, p) {
    if (this.bT > 0) return; const y = this.cam.y - 70; if (y < p.y1 + 40) { this.bT = 0.4; return; }
    const last = this.haz.length ? this.haz[this.haz.length - 1].x : this.pl.x, r = this.rng(); let x = last + (r < 0.5 ? -1 : 1) * (70 + this.rng() * 75); if (x < 96 || x > 324) x = last - (x - last);
    this.haz.push({ k: 'slab', x: clamp(x, 96, 324), y, py: y, w: 128, h: 36, v: 128 + this.level.diff * 46, t: 0, sd: this.rng() * 99 }); this.bT = 2.5 - this.level.diff * 0.35; this.emit('slabWarn');
  };

  /* Fırtına: nişanlı çift vuruş, iki şerit birden, yürüyen sıra */
  W.boss_bolt = function () {
    if (this.bT > 0) return; const n = this.bN++, pl = this.pl, k = (this.rods + n) % 3, B = (x, w, d) => this.haz.push({ k: 'bolt', x, w, t: -d, warn: 0.95, live: 0.34, sd: this.rng() * 99 });
    if (k === 0) { B(pl.x, 62, 0); B(clamp(pl.x + (pl.x > 210 ? -1 : 1) * 96, 60, 360), 62, 0.55); }
    else if (k === 1) { const free = this.rng() * 3 | 0; for (let i = 0; i < 3; i++) if (i !== free) B(LANE[i], 92, 0); }
    else { const s = this.rng() < 0.5 ? 1 : -1; for (let i = 0; i < 5; i++) B(210 + s * (i - 2) * 76, 58, i * 0.24); }
    this.bT = 2.9 - this.rods * 0.25; this.emit('boltWarn');
  };

  W.stepHaz = function (dt) {
    const pl = this.pl, A = this.haz, demo = this.state === 'intro';
    for (let i = A.length - 1; i >= 0; i--) {
      const h = A[i], t0 = h.t; h.t += dt;
      if (h.k === 'slab') {
        h.py = h.y; h.y += h.v * dt; if (h.y > this.cam.y + this.viewH + 80 || h.y > -30) { if (h.y > -30) { this.shake(4); this.emit('crushSlam'); } A.splice(i, 1); continue; }
        if (this.fxOn && this.rng() < dt * 16) this.spawn(3, WALL_L + this.rng() * 372, h.y + 20, (this.rng() - 0.5) * 30, 40, 0.7, 2.5, 0.85, 0.95, 1, { grav: 420, vr: 9 });
        if (demo || Math.abs(pl.y - h.y) > 60) continue;
        if (!this.hitRect(WALL_L, h.y - h.h / 2, h.x - h.w / 2, h.y + h.h / 2, h, 'slab') && this.state === 'play') this.hitRect(h.x + h.w / 2, h.y - h.h / 2, WALL_R, h.y + h.h / 2, h, 'slab');
        if (this.state !== 'play') return; continue;
      }
      const on = h.t >= h.warn; if (on && t0 < h.warn) { this.emit(h.k === 'vine' ? 'vineHit' : 'boltHit', h.x); this.shake(h.k === 'vine' ? 3 : 5); }
      if (h.t > h.warn + h.live) { A.splice(i, 1); continue; }
      if (!on || demo) continue; const dx = Math.abs(pl.x - h.x);
      if (h.k === 'vine') { const tip = H.vineTip(h, this.cam.y, this.viewH); if (dx < h.w / 2 - 6 + R && pl.y + R > tip) this.hurt('vine', pl.x < h.x ? -1 : 1, 0); }
      else if (dx < h.w / 2 - 8 + R * 0.6) this.hurt('bolt', pl.x < h.x ? -1 : 1, 0);
      if (this.state !== 'play') return;
    }
  };
  /* filizin ucu: hızla çıkar, sonra çekilir */
  H.vineTip = function (h, camY, vh) { const q = h.t - h.warn, a = Math.min(1, q / 0.28), b = clamp((h.live - q) / 0.25, 0, 1); return camY + vh + 60 - (vh + 120) * H.smooth(a) * H.smooth(b); };

  /* ---------------- Sinematik giriş ---------------- */
  W.startIntro = function (kind) { this.state = 'intro'; this.introT = 0; this.introK = kind; this.haz.length = 0; this.introN = 0; };
  W.skipIntro = function () { if (this.state !== 'intro') return; this.state = 'ready'; this.haz.length = 0; this.pursuitOn = false; this.emit('introEnd'); };
  H.INTRO_T = 3.3;
  W.stepIntro = function (dt) {
    this.introT += dt; const t = this.introT, k = this.introK;
    if (t > (k === 'slab' ? 1.2 : 0.9) && this.introN === 0) {
      this.introN = 1; const y = this.cam.y;
      if (k === 'vine' || k === 'sun') for (const i of [0, 2]) this.haz.push({ k: 'vine', x: LANE[i], w: 58, t: i * -0.12, warn: 0.5, live: 1.1, sd: i * 9 });
      if (k === 'bolt' || k === 'sun') for (let i = 0; i < 3; i++) this.haz.push({ k: 'bolt', x: LANE[[1, 0, 2][i]], w: 70, t: -i * 0.34, warn: 0.45, live: 0.3, sd: i * 17 });
      if (k === 'slab') this.haz.push({ k: 'slab', x: 210, y: y - 60, py: y - 60, w: 128, h: 36, v: 300, t: 0, sd: 5 });
      if (k === 'lava') { this.shake(9); this.emit('surgeWarn'); } if (k === 'clock') this.emit('gearTick');
    }
    if (k === 'lava' || (k === 'sun' && t > 2)) { /* magma bir nefes alır: kabarır, sonra çekilir */
      const q = H.smooth((t - 0.9) / 0.7) * (1 - H.smooth((t - 2.1) / 0.8)); this.pursuitOn = q > 0.01; this.pursuitK = 'lava'; this.pursuitY = this.cam.y + this.viewH + 130 - 470 * q; if (q > 0.3) this.shake(2);
    }
    this.stepHaz(dt); if (t > H.INTRO_T) this.skipIntro();
  };
  W.introPan = function () { const t = this.introT; return H.smooth(t / 1.15) * (1 - H.smooth((t - 2.35) / 0.95)); };
})(typeof window !== 'undefined' ? window : globalThis);
