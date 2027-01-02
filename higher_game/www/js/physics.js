/* 120 Hz sabit adımlı simülasyon. DOM ve çizimden habersizdir: olayları `emit` ile bildirir,
   Node altında da çalışır (tools/validate_levels.js bölümleri burada botla oynatır). */
(function (g) {
  'use strict';
  const H = g.H;
  const P = H.PHYSICS, M = H.motion;
  const { clamp, lerp, WALL_L, WALL_R } = H;
  const R = P.HITBOX_R;
  const PMAX = 240, RINGS = 10, SCARF = 9;

  const TMP = [0, 0, 0];

  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    TMP[0] = ax + dx * t; TMP[1] = ay + dy * t;
    return Math.hypot(px - TMP[0], py - TMP[1]);
  }

  class World {
    constructor(level, opt) {
      opt = opt || {};
      this.level = level;
      this.emitFn = opt.emit || null;
      this.up = Object.assign({ magnet: 68, reactor: 1, turbo: 0.58, turboLv: 0, reactorLv: 0, alchemy: 1 }, opt.up);
      this.rng = H.mulberry32((level.seed | 0) ^ 0x51ed);
      this.viewH = opt.viewH || 900;
      this.fxOn = opt.fx !== false;
      this.time = 0; this.state = opt.title ? 'title' : 'ready';
      this.hitstop = 0; this.slow = 1;
      this.biome = level.biome;

      this.pl = {
        x: 210, y: -R, px: 210, py: -R, vx: 0, vy: 0, ground: 1, onGround: true,
        thrust: 0, dir: 0, surge: false, yaw: 0, sx: 1, sy: 1, lastWall: 0, wallT: 9, alive: true, flapT: 9, land: 0
      };
      this.hold = null; this.holdT = 0;
      this.shield = !!opt.shield; this.charge = 0; this.invuln = 0; this.shieldPop = 0;
      this.turboT = 0; this.turboMax = 1;
      this.flowTime = 0; this.flow = 0;
      this.shards = 0; this.chests = 0; this.amberEarned = 0; this._amberFrac = 0; this.amberPaid = 0;
      this.shieldBreaks = 0; this.checkpointDeaths = 0; this.checkpoint = null;
      this.best = 0; this.runTime = 0; this.deathT = 0; this.winT = 0; this.cause = '';
      this.rockets = []; this.rocketT = 1.6;
      this.pursuitY = 460; this.pursuitOn = false;
      this.combo = 0; this.comboT = 0;
      this.haz = []; this.phase = null; this.bT = 9; this.sgT = 6; this.bN = 0; this.rods = 0; this.rodN = level.ents.filter((e) => e.t === 'rod').length; this.pursuitK = 'lava'; this.introT = 0;
      this.rushOn = !!level.rush && !level.phases.length; this.rushV = level.rush || 430; this.left = this.leftMax = level.raceT || 0; this.cpLeft = 0;

      this.cam = { x: 0, y: -this.viewH * 0.74, px: 0, py: -this.viewH * 0.74, shake: 0, sx: 0, sy: 0, zoom: 0, off: 0 };
      this.cam.y = this.cam.py = this.camTarget();

      /* Sıfır GC havuzları */
      this.parts = new Array(PMAX);
      for (let i = 0; i < PMAX; i++) this.parts[i] = { x: 0, y: 0, z: 0, vx: 0, vy: 0, life: 0, max: 1, size: 1, r: 1, g: 1, b: 1, kind: 0, rot: 0, vr: 0, grav: 0, drag: 0, bounce: false };
      this.pn = 0;
      this.rings = [];
      for (let i = 0; i < RINGS; i++) this.rings.push({ x: 0, y: 0, t: 1, max: 1, r0: 0, r1: 0, c: [1, 1, 1], w: 1 });
      this.ri = 0;
      this.ghosts = [];
      for (let i = 0; i < 6; i++) this.ghosts.push({ x: 0, y: 0, t: 0, yaw: 0, roll: 0 });
      this.gi = 0; this.gt = 0;

      this.scarf = [];
      for (let i = 0; i < SCARF; i++) this.scarf.push({ x: 210, y: -R + i * 4, px: 210, py: -R + i * 4 });

      for (const e of level.ents) this.initEnt(e);
      for (const s of level.shards) { s.got = false; s.ox = s.x; s.oy = s.y; }
    }

    initEnt(e) {
      e.dead = false; e.fx = 0;
      if (e.t === 'icicle') { e.state = 0; e.timer = 0; e.vy = 0; e.fy = 0; }
      if (e.t === 'glass') e.broken = false;
      if (e.t === 'chest' || e.t === 'turbo') e.used = false;
      if (e.t === 'checkpoint' || e.t === 'rod') e.lit = false;
      if (e.t === 'bumper') e.hit = 0;
      if (e.t === 'laser' || e.t === 'flame' || e.t === 'crusher' || e.t === 'bolt' || e.t === 'gear') e.phase = -1;
    }

    emit(type, a, b, c, d) { if (this.emitFn) this.emitFn(type, a, b, c, d); }

    /* ---------------- Girdi ---------------- */
    tap(dir) {
      if (this.state === 'intro') { this.skipIntro(); return; }
      if (this.state === 'ready') { this.state = 'play'; this.emit('start'); }
      if (this.state !== 'play') return;
      this.hold = dir; this.holdT = 0;
      this.applyFlapImpulse(dir);
    }
    setHold(dir) { if (this.hold !== dir) { this.hold = dir; } }
    release() { this.hold = null; this.holdT = 0; }

    applyFlapImpulse(dir) {
      const pl = this.pl;
      if (this.rushOn) { /* tam turbo: yalnız yön */
        pl.vx = dir === 0 ? pl.vx * 0.2 : pl.vx * 0.25 + dir * 205; pl.onGround = false; pl.flapT = 0; pl.dir = dir; pl.sx = 0.86; pl.sy = 1.12;
        this.burst(pl.x - dir * 8, pl.y + 8, 5, 0, 150, [0.6, 0.88, 1], { dirx: -dir, size: 1.3 }); this.emit('flap', dir); return;
      }
      let vy = dir === 0 ? P.SURGE_FLAP_VY : P.FLAP_VY, vx = dir * P.FLAP_VX, pop = null;
      if (dir !== 0 && pl.wallT < P.WALLKICK_WINDOW && pl.lastWall === -dir) {
        vy *= P.WALLKICK_VY; vx *= P.WALLKICK_VX; pop = 'kick'; pl.wallT = 9;
        this.burst(pl.x - dir * R, pl.y, 14, 0, 260, [1, 0.85, 0.6], { bounce: true, dirx: dir, size: 1.5 });
      } else if (dir !== 0 && Math.abs(pl.vy) < P.APEX_RHYTHM_VEL && !pl.onGround && pl.flapT > 0.2) {
        vy *= 1.05; pop = 'apex';
        this.burst(pl.x, pl.y + 8, 8, 0, 170, [0.55, 0.82, 1], { size: 1.3 });
      }
      if (dir === 0) pl.vx *= 0.45; else pl.vx = pl.vx * 0.22 + vx;
      pl.vy = Math.min(pl.vy, 0) * 0.12 + vy;
      if (this.turboT > 0) pl.vy = Math.min(pl.vy, -485);
      pl.onGround = false; pl.flapT = 0; pl.sx = 0.80; pl.sy = 1.22; pl.dir = dir;
      this.ring(pl.x, pl.y + 14, 4, dir === 0 ? 34 : 26, 0.26, [1, 0.78, 0.5], 0.8);
      const n = dir === 0 ? 9 : 6;
      this.burst(pl.x - dir * 4, pl.y + 14, n, 0, 150, [1, 0.72, 0.36], { diry: 1, size: 1.4, bounce: true });
      this.smoke(pl.x - dir * 4, pl.y + 16, 3);
      this.emit(dir === 0 ? 'surge' : 'flap', dir);
      if (pop) { this.emit(pop); this.emit('popup', pop === 'kick' ? 'SEKMELİ ÇIKIŞ!' : 'ZİRVE RİTMİ!', pl.x, pl.y); }
    }

    /* ---------------- Ana adım ---------------- */
    step(dt) {
      const pl = this.pl, cam = this.cam;
      pl.px = pl.x; pl.py = pl.y; cam.px = cam.x; cam.py = cam.y;
      if (this.hitstop > 0) { this.hitstop -= dt; this.stepCamera(dt, true); return; }
      dt *= this.slow;
      this.time += dt;
      this.stepParticles(dt);
      if (this.state === 'map') { const pl2 = this.pl; pl2.x = this.mx + Math.sin(this.time * 0.9) * 3; pl2.y = this.my + Math.sin(this.time * 1.7) * 5; pl2.px = pl2.x; pl2.py = pl2.y; pl2.vx = Math.cos(this.time * 0.9) * 20; pl2.vy = -20; pl2.ground = 0; pl2.thrust = 0.4 + 0.1 * Math.sin(this.time * 2); pl2.surge = true; pl2.dir = 0; this.animate(dt); pl2.ground = 0; this.stepScarf(dt); return; }
      if (this.state === 'title') { this.stepTitle(dt); this.stepScarf(dt); return; }

      if (this.state === 'intro') { this.stepIntro(dt); this.stepShards(dt); }
      else if (this.state === 'play') {
        this.runTime += dt;
        this.stepPlayer(dt);
        this.stepEntities(dt);
        if (this.state === 'play') this.stepRockets(dt);
        if (this.state === 'play') this.stepBoss(dt);
        if (this.state === 'play') this.stepPursuit(dt);
        if (this.state === 'play' && this.leftMax) this.stepRace(dt);
        this.stepShards(dt);
        this.stepProgress();
      } else if (this.state === 'ready') {
        if (this.checkpoint) { pl.y = this.checkpoint.y + Math.sin(this.time * 2.2) * 3; pl.thrust = 0.35; pl.vy = 0; pl.vx = 0; }
        this.stepShards(dt);
      } else if (this.state === 'dying') {
        this.deathT += dt;
        pl.vy = Math.min(pl.vy + 900 * dt, 420); pl.vx *= Math.exp(-1.5 * dt);
        pl.x = clamp(pl.x + pl.vx * dt, WALL_L + R, WALL_R - R); pl.y += pl.vy * dt;
        pl.thrust = 0;
        this.stepRockets(dt);
        if (this.deathT > 0.30) { this.state = 'dead'; this.slow = 1; this.emit('dead'); }
      } else if (this.state === 'win') {
        this.winT += dt;
        pl.vx += (210 - pl.x) * 9 * dt; pl.vx *= Math.exp(-4 * dt);
        pl.vy = H.damp(pl.vy, this.winT < 1.1 ? -230 : -16, 3, dt);
        pl.x += pl.vx * dt; pl.y += pl.vy * dt; pl.thrust = H.damp(pl.thrust, this.winT < 1.1 ? 1 : 0.45, 6, dt); pl.dir = 0; pl.surge = true;
        this.stepWinFx(dt);
      }
      this.animate(dt);
      this.stepScarf(dt);
      this.stepCamera(dt, false);
    }

    stepTitle(dt) {
      const pl = this.pl, cam = this.cam;
      pl.x = 210; pl.ground = 0; pl.onGround = false;
      pl.vy = -26; pl.y += pl.vy * dt; pl.vx = Math.sin(this.time * 0.6) * 40;
      pl.thrust = 0.42 + 0.12 * Math.sin(this.time * 1.7); pl.dir = 0; pl.surge = true;
      cam.x = Math.sin(this.time * 0.21) * 9; cam.y = pl.y - this.viewH * 0.5;
      if (this.fxOn && this.rng() < dt * 16) this.exhaust(0.4);
    }

    stepPlayer(dt) {
      const pl = this.pl;
      pl.wallT += dt; pl.flapT += dt; pl.land = Math.max(0, pl.land - dt);
      if (this.invuln > 0) this.invuln -= dt;
      if (this.shieldPop > 0) this.shieldPop -= dt;
      if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }

      /* itki */
      let want = 0;
      if (this.hold !== null) { this.holdT += dt; if (this.holdT >= P.HOLD_DELAY) want = 1; }
      pl.thrust += clamp(want - pl.thrust, -9 * dt, 13 * dt);
      pl.surge = this.hold === 0;
      let ax = 0, ay;
      if (this.turboT > 0) ay = 0;
      else if (pl.vy > 0) ay = pl.vy < P.APEX_VEL && !want ? P.GRAVITY_APEX : P.GRAVITY_DOWN;
      else ay = pl.vy > -P.APEX_VEL && !want ? P.GRAVITY_APEX : P.GRAVITY_UP;
      if (want) {
        pl.dir = this.hold; pl.onGround = false;
        if (this.hold === 0) ay += P.SURGE_AY * pl.thrust; else { ay += P.JET_AY * pl.thrust; ax += this.hold * P.JET_AX * pl.thrust; }
        if (this.fxOn) this.exhaust(1);
      }

      /* turbo */
      if (this.turboT > 0) {
        this.turboT -= dt;
        pl.vy = Math.min(pl.vy, -485 - this.up.turboLv * 18);
        this.gt -= dt;
        if (this.gt <= 0) { this.gt = 0.045; const gh = this.ghosts[this.gi = (this.gi + 1) % 6]; gh.x = pl.x; gh.y = pl.y; gh.t = 0.3; gh.yaw = pl.yaw; gh.roll = pl.vx; }
        if (this.turboT <= 0) pl.vy = Math.max(pl.vy, -430);
      }
      for (const gh of this.ghosts) if (gh.t > 0) gh.t -= dt;

      if (this.rushOn) { /* hız sabit, yerçekimi yok */
        ay = 0; ax = this.hold ? this.hold * P.JET_AX * 1.25 : 0; pl.thrust = Math.max(pl.thrust, 0.85); pl.surge = true; pl.onGround = false;
        pl.vy = H.damp(pl.vy, -this.rushV, 7, dt); this.gt -= dt;
        if (this.gt <= 0) { this.gt = 0.05; const gh = this.ghosts[this.gi = (this.gi + 1) % 6]; gh.x = pl.x; gh.y = pl.y; gh.t = 0.22; gh.yaw = pl.yaw; gh.roll = pl.vx; }
      }
      /* alan kuvvetleri */
      for (const e of this.level.ents) {
        if (e.bot < pl.y - 40 || e.top > pl.y + 40) continue;
        if (e.t === 'updraft') {
          if (Math.abs(pl.x - e.x) < e.w / 2 && pl.y > e.y0 && pl.y < e.y1) { ay -= e.force; this.inDraft = 1; }
        } else if (e.t === 'wind') {
          if (pl.y > e.y0 && pl.y < e.y1) { ax += e.dir * e.force; this.inDraft = Math.max(this.inDraft, 0.7); }
        } else if (e.t === 'repulsor') {
          const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
          if (d < e.R) { const f = e.sign * e.force * (1 - d / e.R); ax += dx / d * f; ay += dy / d * f * 0.7; }
        }
      }
      this.inDraft = Math.max(0, (this.inDraft || 0) - dt * 4);

      pl.vx += ax * dt; pl.vy += ay * dt;
      pl.vx *= Math.exp(-((this.rushOn ? this.hold === 0 : pl.surge && want) ? P.SURGE_DAMP_X : pl.onGround ? 9 : P.AIR_DRAG_X) * dt);
      pl.vx = clamp(pl.vx, -P.MAX_VX, P.MAX_VX);
      const top = this.turboT > 0 ? -600 : (pl.surge || (this.inDraft > 0.8)) ? P.MAX_SURGE_RISE : P.MAX_RISE;
      if (pl.vy < top) pl.vy = Math.min(top, pl.vy + 2400 * dt);
      pl.vy = Math.min(pl.vy, P.MAX_FALL);
      pl.x += pl.vx * dt; pl.y += pl.vy * dt;

      /* dış duvarlar */
      const hitL = pl.x < WALL_L + R, hitR = pl.x > WALL_R - R;
      if (hitL || hitR) {
        const s = hitL ? -1 : 1;
        pl.x = hitL ? WALL_L + R : WALL_R - R;
        if (pl.vx * s > 60) {
          this.emit('wall', Math.abs(pl.vx) / P.MAX_VX);
          this.burst(pl.x + s * R, pl.y, 5, 0, 130, [1, 0.8, 0.55], { dirx: -s, size: 1.1, bounce: true });
          this.flowTime = Math.max(0, this.flowTime - 1.5);
        }
        pl.vx = -pl.vx * P.WALL_BOUNCE; pl.wallT = 0; pl.lastWall = s;
      }
      /* zemin */
      pl.onGround = false;
      if (pl.y > -R && !this.checkpoint) this.landOn(-R);

      /* akış ritmi */
      if (pl.vy < -85) this.flowTime = Math.min(6, this.flowTime + dt); else if (pl.vy > 60) this.flowTime = Math.max(0, this.flowTime - dt * 1.4);
      this.flow = H.damp(this.flow, this.flowTime / 6, 4, dt);
    }

    landOn(y) {
      const pl = this.pl;
      pl.y = y;
      if (pl.vy > 170) { pl.sx = 1.24; pl.sy = 0.78; this.smoke(pl.x, pl.y + R, 4); this.emit('land', pl.vy); }
      pl.vy = pl.vy > 130 ? -pl.vy * 0.16 : 0;
      pl.onGround = true;
    }

    /* Katı dikdörtgenle çarpışma. Alt ve yan yüzler ölümcül, düz üst yüz güvenlidir. */
    hitRect(x0, y0, x1, y1, e, cause) {
      const pl = this.pl;
      const cx = clamp(pl.x, x0, x1), cy = clamp(pl.y, y0, y1);
      const dx = pl.x - cx, dy = pl.y - cy;
      if (dx * dx + dy * dy >= R * R) return false;
      /* üstten iniş */
      if (pl.py + R <= y0 + 5 && pl.vy >= -20) {
        if (e.st && pl.x > x0 - 2 && pl.x < x1 + 2) return this.hurt('spike', 0, -1, 0, y0 - R);
        if (pl.x > x0 - 6 && pl.x < x1 + 6) { this.landOn(y0 - R); return true; }
      }
      /* Celeste köşe kaydırma */
      if (pl.vy < 0 && pl.py - R >= y1 - 6 && !(x0 <= WALL_L + 1 && x1 >= WALL_R - 1)) {
        const overL = pl.x + R - x0, overR = x1 - (pl.x - R);
        if (overL > 0 && overL <= P.CORNER_SLIP && x0 > WALL_L + 22) { pl.x = x0 - R - 0.1; if (pl.vx > 0) pl.vx = 0; this.emit('slip'); return true; }
        if (overR > 0 && overR <= P.CORNER_SLIP && x1 < WALL_R - 22) { pl.x = x1 + R + 0.1; if (pl.vx < 0) pl.vx = 0; this.emit('slip'); return true; }
      }
      let nx, ny;
      const d = Math.hypot(dx, dy);
      if (d > 0.01) { nx = dx / d; ny = dy / d; }
      else {
        const l = pl.x - x0, r = x1 - pl.x, t = pl.y - y0, b = y1 - pl.y, m = Math.min(l, r, t, b);
        nx = m === l ? -1 : m === r ? 1 : 0; ny = m === t ? -1 : m === b ? 1 : 0;
      }
      const ox = cx + nx * R, oy = cy + ny * R;
      return this.hurt(cause || 'beam', nx, ny, d > 0.01 ? ox : nx ? (nx < 0 ? x0 - R : x1 + R) : 0, d > 0.01 ? oy : ny ? (ny < 0 ? y0 - R : y1 + R) : 0);
    }

    /* Ölümcül temas. Kalkan, turbo zırhı veya dokunulmazlık varsa yalnızca iter. */
    hurt(cause, nx, ny, px, py) {
      const pl = this.pl;
      if (this.state !== 'play') return true;
      const solid = cause === 'beam' || cause === 'spike' || cause === 'crusher' || cause === 'slab';
      const push = (k) => {
        if (solid) {
          if (px) pl.x = clamp(px, WALL_L + R, WALL_R - R); if (py) pl.y = py;
          const vn = pl.vx * nx + pl.vy * ny;
          if (vn < 0) { pl.vx -= nx * vn * (1 + k); pl.vy -= ny * vn * (1 + k); }
        } else { pl.vx += nx * 170 * k; pl.vy = pl.vy * 0.4 + ny * 170 * k; }
      };
      if (this.invuln > 0) { push(0.35); return true; }
      if (this.turboT > 0) {
        this.turboT = 0; this.invuln = 0.45; push(0.4);
        this.burst(pl.x, pl.y, 14, 0, 240, [1, 0.85, 0.5], { bounce: true, size: 1.5 });
        this.shake(5); this.emit('turboBreak'); return true;
      }
      if (this.shield) {
        this.shield = false; this.shieldBreaks++; this.charge = 0;
        this.invuln = P.SHIELD_INVULN + this.up.reactorLv * P.SHIELD_INVULN_PER_LV;
        this.hitstop = P.HITSTOP_SHIELD; this.shieldPop = 0.5;
        push(0.5);
        if (cause === 'pursuit') { pl.vy = -520; this.pursuitY += 190; }
        this.ring(pl.x, pl.y, 14, 96, 0.5, [1, 0.72, 0.36], 1.4);
        this.burst(pl.x, pl.y, 26, 0, 330, [1, 0.7, 0.35], { bounce: true, size: 1.9 });
        this.shake(9); this.emit('shieldBreak'); return true;
      }
      this.die(cause); return true;
    }

    die(cause) {
      const pl = this.pl;
      this.state = 'dying'; this.deathT = 0; this.cause = cause; pl.alive = false;
      this.hitstop = P.HITSTOP_DEATH; this.slow = 0.55; this.hold = null;
      if (cause !== 'pursuit') { pl.vy = -170; pl.vx *= -0.4; }
      this.ring(pl.x, pl.y, 8, 150, 0.6, [1, 0.45, 0.25], 1.8);
      this.burst(pl.x, pl.y, 34, 0, 380, [1, 0.62, 0.3], { bounce: true, size: 2.1 });
      this.burst(pl.x, pl.y, 14, 1, 160, [1, 0.35, 0.2], { size: 5 });
      this.smoke(pl.x, pl.y, 9);
      this.shake(15); this.emit('die', cause);
    }

    /* ---------------- Engeller ---------------- */
    stepEntities(dt) {
      const pl = this.pl, t = this.time, ents = this.level.ents;
      const seeTop = this.cam.y - 60, seeBot = this.cam.y + this.viewH + 60;
      for (let i = 0; i < ents.length; i++) {
        const e = ents[i];
        if (e.top > seeBot + 300 || e.bot < seeTop - 100) continue;
        const near = pl.y > e.top - 40 && pl.y < e.bot + 40;
        switch (e.t) {
          case 'beam':
            if (!near) break;
            if (this.hitRect(e.x0, e.y0, e.x1, e.y1, e)) break;
            if (e.sb && pl.y > e.y1 && pl.x > e.x0 + 2 && pl.x < e.x1 - 2 && pl.y - R * 0.8 < e.y1 + 8) this.hurt('spike', 0, 1, 0, e.y1 + 8 + R);
            break;
          case 'piston': {
            if (!near) break;
            const x = M.pistonX(e, t);
            this.hitRect(x, e.y - e.h / 2, x + e.w, e.y + e.h / 2, e);
            break;
          }
          case 'crusher': {
            M.crusher(e, t, TMP); const ext = TMP[0], st = TMP[1];
            if (st !== e.phase) { if (this.visible(e.y)) { if (st === 1) this.emit('crushWarn'); if (st === 3) { this.emit('crushSlam'); this.shake(3); this.burst(210, e.y, 10, 0, 200, [1, 0.8, 0.5], { bounce: true, size: 1.4 }); } } e.phase = st; }
            if (near) {
              this.hitRect(WALL_L, e.y - e.h / 2, WALL_L + ext, e.y + e.h / 2, e);
              if (this.state === 'play') this.hitRect(WALL_R - ext, e.y - e.h / 2, WALL_R, e.y + e.h / 2, e);
            }
            break;
          }
          case 'saw': {
            const x = M.sawX(e, t), y = M.sawY(e, t); if (near) this.hitCircle(x, y, e.r - 2, 'saw', e);
            if (this.fxOn && this.visible(e.y) && this.rng() < dt * 5) this.burst(x + (this.rng() - 0.5) * e.r, y + e.r * 0.8, 1, 0, 90, [1, 0.7, 0.35], { size: 1 });
            break;
          }
          case 'pendulum': {
            if (!near) break;
            const a = M.pendAngle(e, t); this.hitCircle(e.x + Math.sin(a) * e.arm, e.y + Math.cos(a) * e.arm, e.r - 2, 'pendulum', e); break;
          }
          case 'spinner': {
            if (!near) break;
            const a = M.spinAngle(e, t);
            for (let k = 0; k < e.n; k++) {
              const q = a + k * Math.PI * 2 / e.n;
              const d = segDist(pl.x, pl.y, e.x, e.y, e.x + Math.cos(q) * e.arm, e.y + Math.sin(q) * e.arm);
              if (d < R + (e.ray ? 2.5 : 4)) { const nx = (pl.x - TMP[0]) / (d || 1), ny = (pl.y - TMP[1]) / (d || 1); this.hurt(e.ray ? 'ray' : 'spinner', nx, ny); break; }
            }
            break;
          }
          case 'mine': M.mine(e, t, TMP); if (near) this.hitCircle(TMP[0], TMP[1], e.r - 3, 'mine', e); break;
          case 'repulsor': if (near) this.hitCircle(e.x, e.y, e.r, 'repulsor'); break;
          case 'wspike':
            if (!near || Math.abs(pl.y - e.y) > e.h / 2 + 2) break;
            if (e.side < 0 ? pl.x - R * 0.85 < WALL_L + e.d : pl.x + R * 0.85 > WALL_R - e.d) { this.hurt('spike', -e.side, 0); pl.vx = -e.side * Math.max(140, Math.abs(pl.vx)); }
            break;
          case 'laser': {
            M.cycle(e, t, TMP); const st = TMP[0];
            if (st !== e.phase) { if (this.visible(e.y) && e.phase >= 0) this.emit(st === 1 ? 'laserWarn' : st === 2 ? 'laserFire' : 'laserEnd'); e.phase = st; }
            if (st === 2 && near) {
              const d = segDist(pl.x, pl.y, WALL_L, e.y0, WALL_R, e.y1);
              if (d < R + 2.5) this.hurt('laser', 0, pl.y < e.y ? -1 : 1);
            }
            break;
          }
          case 'slider': {
            if (!near) break; const x = M.sliderX(e, t), g2 = e.gap / 2, y0 = e.y - e.h / 2, y1 = e.y + e.h / 2;
            if (!this.hitRect(WALL_L - 400, y0, x - g2, y1, e) && this.state === 'play') this.hitRect(x + g2, y0, WALL_R + 400, y1, e);
            break;
          }
          case 'gear': {
            const tk = Math.floor(t / e.tick + e.ph + 0.34); if (tk !== e.phase) { if (e.phase >= 0 && this.visible(e.y + (pl.y > e.y ? e.R * 0.8 : 0))) { this.emit('gearTick'); this.shake(1.6); } e.phase = tk; }
            if (!near) break; const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1, off = d - e.R;
            if (Math.abs(off) < e.th / 2 + R) { const s = Math.PI * 2 / e.n; let a = (Math.atan2(dy, dx) - M.gearAngle(e, t)) % s; if (a < 0) a += s; if (a > s / 2) a = s - a; if (a > e.gw - R * 0.8 / e.R) { const k = off < 0 ? -1 : 1; this.hurt('gear', dx / d * k, dy / d * k); } }
            break;
          }
          case 'bolt': {
            M.cycle(e, t, TMP); const st = TMP[0];
            if (st !== e.phase) { if (this.visible(e.y) && e.phase >= 0 && st) this.emit(st === 1 ? 'boltWarn' : 'boltHit', e.x); e.phase = st; }
            if (st === 2 && near && pl.y > e.y0 - 4 && pl.y < e.y1 + 4 && Math.abs(pl.x - e.x) < e.w / 2 - 6 + R * 0.6) this.hurt('bolt', pl.x < e.x ? -1 : 1, 0);
            break;
          }
          case 'rod':
            if (!e.lit && near && Math.hypot(pl.x - e.x, pl.y - e.y) < 78) {
              e.lit = true; e.fx = 1; this.rods++; this.haz.length = 0; this.bT = 2.6; this.addCharge(50, true); this.cam.zoom = 1; this.shake(8);
              this.ring(e.x, e.y, 20, 230, 0.8, [1, 0.7, 0.8], 1.6); this.burst(e.x, e.y, 26, 0, 330, [1, 0.8, 0.9], { size: 1.8 });
              this.emit('rod', this.rods, this.rodN); this.emit('popup', this.rods + '/' + this.rodN + ' PARATONER', e.x, e.y - 20, 'gold');
            }
            break;
          case 'flame': {
            M.cycle(e, t, TMP); const st = TMP[0], k = TMP[1];
            if (st !== e.phase) { if (this.visible(e.y) && e.phase >= 0 && st) this.emit(st === 1 ? 'flameWarn' : 'flameFire'); e.phase = st; }
            if (st === 2 && near) {
              const len = e.len * Math.min(1, k * 6) * (k > 0.9 ? (1 - k) * 10 : 1);
              const x0 = e.side < 0 ? WALL_L : WALL_R - len, x1 = e.side < 0 ? WALL_L + len : WALL_R;
              const cx = clamp(pl.x, x0, x1), dy = Math.abs(pl.y - e.y);
              if (Math.abs(pl.x - cx) < R * 0.7 && dy < e.h / 2 + R * 0.6) this.hurt('flame', 0, pl.y < e.y ? -1 : 1);
            }
            break;
          }
          case 'glass': {
            if (e.broken || !near) break;
            if (pl.x > e.x0 - 4 && pl.x < e.x1 + 4 && Math.abs(pl.y - e.y) < R + e.h / 2) {
              if (pl.vy < -175 || pl.thrust > 0.25 || this.turboT > 0) {
                e.broken = true; e.fx = 0.4; this.hitstop = P.HITSTOP_GLASS; this.addCharge(10, true);
                for (let k = 0; k < 20; k++) this.spawn(3, e.x0 + this.rng() * (e.x1 - e.x0), e.y, (this.rng() - 0.5) * 240, -90 - this.rng() * 260, 0.5 + this.rng() * 0.5, 2.5 + this.rng() * 4.5, 0.86, 0.96, 1, { grav: 700, vr: 14, z: (this.rng() - 0.5) * 50 });
                this.ring(pl.x, e.y, 6, 60, 0.3, [0.8, 0.95, 1], 0.8);
                this.shake(4); this.emit('glass');
              } else if (pl.py > e.y) { pl.y = e.y + R + e.h / 2; pl.vy = Math.max(70, -pl.vy * 0.4); this.emit('glassBump'); }
              else { pl.y = e.y - R - e.h / 2; pl.vy = -90; this.emit('glassBump'); }
            }
            break;
          }
          case 'bumper': {
            if (e.hit > 0) e.hit -= dt * 3; if (e.cd > 0) e.cd -= dt;
            if (!near) break;
            const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
            if (d < R + e.r + 2 && !(e.cd > 0)) {
              /* üstten ve yandan seker; alttan gelince içinden geçip fırlatır. Bir temas bir kez sayılır. */
              const nx = dx / d; e.cd = 0.42; if (dy < 0) { pl.x = e.x + nx * (R + e.r + 3); pl.y = e.y + dy / d * (R + e.r + 3); }
              pl.vx = dy < 0 ? nx * 230 : pl.vx * 0.55 + nx * 50; pl.vy = Math.min(-340, -Math.abs(pl.vy) * 0.8);
              if (e.hit <= 0) { this.addCharge(6, true); this.emit('popup', 'SEKTİRME!', pl.x, pl.y - 10, 'green'); }
              e.hit = 1; pl.sx = 1.2; pl.sy = 0.8;
              this.ring(e.x, e.y, e.r, 60, 0.34, [0.6, 1, 0.6], 1);
              this.burst(pl.x - nx * R, pl.y, 10, 0, 220, [0.65, 1, 0.6], { size: 1.5 });
              this.shake(3); this.emit('bump');
            }
            break;
          }
          case 'icicle': this.stepIcicle(e, dt, near); break;
          case 'turbo':
            if (!e.used && near && Math.hypot(pl.x - e.x, pl.y - e.y) < e.r + 8) {
              e.used = true; e.fx = 1; this.turboT = this.turboMax = this.up.turbo;
              pl.vy = Math.min(pl.vy, -485 - this.up.turboLv * 18); pl.sx = 0.72; pl.sy = 1.34;
              this.ring(e.x, e.y, 14, 90, 0.45, [0.6, 0.9, 1], 1.3);
              this.burst(e.x, e.y, 18, 0, 260, [0.6, 0.9, 1], { size: 1.7 });
              this.shake(5); this.cam.zoom = 1; this.emit('turbo');
            }
            break;
          case 'chest':
            if (!e.used && near && Math.hypot(pl.x - e.x, pl.y - e.y) < e.r + R + 3) {
              e.used = true; e.fx = 1; this.chests++;
              this.addAmber(1);
              this.addCharge(10, true); this.cam.zoom = 1;
              for (let k = 0; k < 18; k++) this.spawn(6, e.x, e.y, (this.rng() - 0.5) * 260, -120 - this.rng() * 230, 0.7 + this.rng() * 0.5, 2.4 + this.rng() * 1.8, 1, 0.8, 0.34, { grav: 720, bounce: true, vr: 10 });
              this.ring(e.x, e.y, 10, 74, 0.42, [1, 0.84, 0.42], 1.2);
              this.shake(4); this.emit('chest'); this.emit('popup', '+1 ◆ HAZİNE!', e.x, e.y - 14, 'gold');
            }
            break;
          case 'checkpoint':
            if (!e.lit && pl.y < e.y) {
              e.lit = true; e.fx = 1; this.checkpoint = { x: e.x, y: e.y - 6 };
              this.ring(e.x, e.y, 20, 210, 0.7, [1, 0.8, 0.45], 1.2);
              this.emit('checkpoint'); this.emit('popup', 'KONTROL NOKTASI', 210, e.y - 26, 'gold');
            }
            break;
        }
        if (e.fx > 0) e.fx = Math.max(0, e.fx - dt * 2);
        if (this.state !== 'play') return;
      }
    }

    stepIcicle(e, dt, near) {
      const pl = this.pl;
      if (e.state === 0) { if (pl.y - e.y < 310 && pl.y > e.y - 10) { e.state = 1; e.timer = 0.48; this.emit('icicleShake'); } }
      else if (e.state === 1) { e.timer -= dt; if (e.timer <= 0) { e.state = 2; this.emit('icicleDrop'); } }
      else if (e.state === 2) {
        e.vy = Math.min(560, e.vy + 1150 * dt); e.fy += e.vy * dt;
        e.bot = e.y + e.fy + 60;
        const tip = e.y + e.fy + e.len;
        let smash = tip > this.cam.y + this.viewH + 60 || tip > -2;
        for (const b of this.level.ents) if (b.t === 'beam' && b.y > e.y + 20 && e.x > b.x0 && e.x < b.x1 && tip > b.y0 && tip < b.y1 + 14) { smash = true; break; }
        if (smash) {
          e.state = 3; this.emit('icicleBreak');
          for (let k = 0; k < 12; k++) this.spawn(3, e.x, tip, (this.rng() - 0.5) * 220, -60 - this.rng() * 190, 0.5 + this.rng() * 0.4, 2 + this.rng() * 3.6, 0.8, 0.94, 1, { grav: 700, vr: 14 });
          return;
        }
      }
      if (e.state < 3) {
        const y0 = e.y + e.fy;
        const d = segDist(pl.x, pl.y, e.x, y0 + 4, e.x, y0 + e.len - 6);
        if (d < R + 3.5) { const s = pl.x < e.x ? -1 : 1; this.hurt('icicle', s, 0.3); }
      }
    }

    hitCircle(x, y, r, cause, e) {
      const pl = this.pl, dx = pl.x - x, dy = pl.y - y, d = Math.hypot(dx, dy);
      if (d < r + R) { if (e) e.nm = 2; this.hurt(cause, dx / (d || 1), dy / (d || 1)); } else if (e) this.nearMiss(e, d - r - R);
    }
    /* Kıl payı: hareketli bir tehlikeye 11 birimden yakın geçip sağ çıkınca kalkan dolar. Her tehlike bir kez sayılır. */
    nearMiss(e, gap) {
      if (e.nm === 2 || this.state !== 'play') return;
      if (gap < 11) { if (this.invuln <= 0 && this.turboT <= 0) e.nm = 1; }
      else if (e.nm === 1 && gap > 24) {
        e.nm = 2; const pl = this.pl; this.nearMisses = (this.nearMisses || 0) + 1; this.addCharge(9, true);
        this.ring(pl.x, pl.y, 12, 46, 0.3, [0.75, 0.95, 1], 0.9); this.burst(pl.x, pl.y, 8, 0, 190, [0.8, 0.95, 1], { size: 1.3 });
        this.emit('near'); this.emit('popup', 'KIL PAYI!', pl.x, pl.y - 14, 'blue');
      }
    }
    visible(y) { return y > this.cam.y - 20 && y < this.cam.y + this.viewH + 20; }

    /* ---------------- Roketler ---------------- */
    stepRockets(dt) {
      const lv = this.level, pl = this.pl;
      const live = this.state === 'play' && lv.hasRockets && (lv.endless ? -pl.y > 650 : pl.y > lv.goalY + 260);
      if (live) {
        this.rocketT -= dt;
        if (this.rocketT <= 0 && this.rockets.length === 0 && this.runTime > 2.2) {
          this.rocketT = lv.rocketInt * (0.88 + this.rng() * 0.24);
          const side = pl.x > 210 ? -1 : 1; /* uzak taraftan gelir: tepki süresi daima en uzun */
          this.rockets.push({ side, y: pl.y - 68, st: 0, t: 0, warn: lv.rocketWarn, x: side < 0 ? -30 : 450, v: lv.rocketSpd });
          this.emit('rocketWarn');
        }
      }
      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const r = this.rockets[i]; r.t += dt;
        if (r.st === 0) { r.y = H.damp(r.y, pl.y - 68, 9, dt); if (r.t > r.warn * 0.55) { r.st = 1; this.emit('rocketLock'); } }
        else if (r.st === 1) { if (r.t > r.warn) { r.st = 2; this.emit('rocketFire'); } }
        else {
          r.x -= r.side * r.v * dt;
          if (this.fxOn && this.rng() < dt * 70) {
            this.spawn(2, r.x + r.side * 18, r.y, r.side * 40, -10, 0.5, 5, 0.5, 0.42, 0.4, { drag: 2 });
            this.spawn(0, r.x + r.side * 17, r.y, r.side * (90 + this.rng() * 90), (this.rng() - 0.5) * 60, 0.25, 1.5, 1, 0.7, 0.3, {});
          }
          if (this.state === 'play') {
            const d = segDist(pl.x, pl.y, r.x - 11, r.y, r.x + 11, r.y);
            if (d < R + 5.5) {
              this.hurt('rocket', pl.x < r.x ? -1 : 1, -0.4);
              this.burst(r.x, r.y, 20, 0, 300, [1, 0.6, 0.3], { bounce: true, size: 1.8 }); this.smoke(r.x, r.y, 6);
              this.emit('rocketBoom'); this.rockets.splice(i, 1); continue;
            }
          }
          if (r.x < -70 || r.x > 490) this.rockets.splice(i, 1);
        }
      }
    }

    stepPursuit(dt) {
      if (!this.pursuitOn) return;
      const d = this.pursuitY - this.pl.y;
      let v = this.level.pursuitSpd * this.pursuitMul(); if (d > 290) v *= 1.45; else if (d < 130) v *= 0.85;
      if (d > 620) this.pursuitY = this.pl.y + 620;
      this.pursuitY -= v * dt;
      if (this.pl.y + R > this.pursuitY + 6) this.hurt('pursuit', 0, -1);
    }

    /* ---------------- Zamana karşı ---------------- */
    stepRace(dt) {
      const a = Math.ceil(this.left); this.left -= dt; if (this.left <= 0) { this.left = 0; this.die('time'); return; }
      if (Math.ceil(this.left) !== a && a <= 6) this.emit('tick', a);
    }

    /* ---------------- Kehribar ---------------- */
    addAmber(units) {
      this._amberFrac += units * this.up.alchemy;
      const w = Math.floor(this._amberFrac + 1e-6); this._amberFrac -= w; this.amberEarned += w; return w;
    }
    addCharge(n, flat) {
      if (this.shield) return;
      this.charge = Math.min(100, this.charge + n * (flat ? 1 : this.up.reactor));
      if (this.charge >= 100) {
        this.shield = true; this.charge = 0; this.shieldPop = 0.5;
        this.ring(this.pl.x, this.pl.y, 50, 18, 0.35, [1, 0.8, 0.45], 1.2);
        this.emit('shieldFull'); this.emit('popup', 'KÖZ KALKANI!', this.pl.x, this.pl.y - 20, 'gold');
      }
    }
    stepShards(dt) {
      const pl = this.pl, list = this.level.shards, mag = this.up.magnet;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (s.got || s.y > pl.y + 700 || s.y < pl.y - 900) continue;
        const dx = pl.x - s.x, dy = pl.y - s.y, d = Math.hypot(dx, dy);
        if (this.state !== 'play') continue;
        if (d < mag) { const f = (1 - d / mag) * 620 + 150; s.pull = Math.min(1, (s.pull || 0) + dt * 5); s.x += dx / d * f * s.pull * dt; s.y += dy / d * f * s.pull * dt; }
        if (d < R + 11) {
          s.got = true; this.shards++;
          this.combo = Math.min(12, this.combo + 1); this.comboT = 1.3;
          this.addAmber(0.1); this.addCharge(P.SHARD_CHARGE); if (this.leftMax) this.left = Math.min(this.leftMax, this.left + this.level.raceGain);
          this.burst(s.x, s.y, 5, 0, 120, [1, 0.78, 0.36], { size: 1.3 });
          this.emit('shard', this.combo, s.x, s.y);
        }
      }
    }

    stepProgress() {
      const lv = this.level, pl = this.pl, alt = Math.max(0, -pl.y);
      if (alt > this.best) this.best = alt;
      if (lv.endless) {
        const b = Math.floor(this.best / 2200) % 6;
        if (b !== this.biome) { this.biome = b; this.emit('biome', b); }
        const p = H.endlessParams(this.best); lv.rocketInt = p.rocketInt; lv.rocketSpd = p.rocketSpd; lv.rocketWarn = p.rocketWarn;
        const add = H.extendEndlessLevel(lv, pl.y);
        if (add.length) { for (const e of add) this.initEnt(e); for (const s of lv.shards) if (s.got === undefined) { s.got = false; s.ox = s.x; s.oy = s.y; } this.emit('extend', add); }
        H.pruneEndlessLevel(lv, pl.y);
      } else if (pl.y < lv.goalY) {
        this.state = 'win'; this.winT = 0; this.hold = null; this.turboT = 0; this.rockets.length = 0; this.haz.length = 0; this.pursuitOn = false; this.rushOn = false;
        this.ring(pl.x, pl.y, 10, 240, 0.9, [1, 0.88, 0.55], 1.6); this.shake(6); this.emit('win');
      }
    }
    get progress() { return this.level.endless ? 0 : clamp(-this.pl.y / -this.level.goalY, 0, 1); }
    get metres() { return Math.floor(this.best / H.PX_PER_M); }

    stepWinFx(dt) {
      if (!this.fxOn || this.winT > 2.2) return;
      if (this.rng() < dt * 9) {
        const x = this.rng() < 0.5 ? 90 + this.rng() * 60 : 270 + this.rng() * 60, y = this.pl.y - 60 - this.rng() * 200, n = 11;
        for (let k = 0; k < n; k++) { const a = k / n * 6.283 + this.rng(), v = 90 + this.rng() * 110; this.spawn(0, x, y, Math.cos(a) * v, Math.sin(a) * v - 40, 0.8 + this.rng() * 0.5, 1.8, 1, 0.8, 0.42, { grav: 190, drag: 1.2 }); }
        this.emit('firework');
      }
    }

    /* Kontrol noktasından devam: toplananlar durur, geçici tehlikeler sıfırlanır. */
    respawn() {
      const pl = this.pl, c = this.checkpoint;
      this.checkpointDeaths++;
      pl.x = pl.px = c.x; pl.y = pl.py = c.y; pl.vx = pl.vy = 0; pl.alive = true; pl.thrust = 0; pl.ground = 0; pl.sx = pl.sy = 1; pl.wallT = 9;
      this.state = 'ready'; this.slow = 1; this.hitstop = 0; this.hold = null; this.turboT = 0; this.invuln = 0; this.flowTime = 0; this.flow = 0;
      this.rockets.length = 0; this.rocketT = 2.2; this.pursuitOn = false; this.pursuitY = c.y + 460; this.shield = false; this.charge = 0;
      this.haz.length = 0; this.phase = null; this.rushOn = false;
      for (const e of this.level.ents) { e.nm = 0; if (e.t === 'icicle') { e.state = 0; e.vy = 0; e.fy = 0; } }
      for (const n of this.scarf) { n.x = n.px = pl.x; n.y = n.py = pl.y; }
      this.cam.y = this.cam.py = this.camTarget(); this.cam.shake = 0;
      this.ring(pl.x, pl.y, 90, 14, 0.5, [1, 0.8, 0.45], 1.2);
    }

    /* ---------------- Kamera ---------------- */
    camTarget() {
      const pl = this.pl, ready = this.state === 'ready' || this.state === 'intro';
      const look = ready ? 0 : clamp(-pl.vy * 0.16, -24, this.viewH * 0.08);
      return pl.y - this.viewH * (ready ? 0.74 : 0.72) - look;
    }
    stepCamera(dt, frozen) {
      const cam = this.cam, pl = this.pl;
      if (!frozen) {
        const k = this.state === 'win' ? 3 : pl.vy > 0 ? 7 : 10;
        cam.y = H.damp(cam.y, this.state === 'win' ? pl.y - this.viewH * 0.44 : this.camTarget(), k, dt);
        if (this.state === 'intro') cam.y = this.camTarget() - 880 * this.introPan();
        cam.y = Math.min(cam.y, -this.viewH * 0.72);
        const off = clamp((pl.x - 210) / 176, -1, 1);
        cam.off = H.damp(cam.off, off, 5, dt); cam.x = cam.off * 13;
        cam.zoom = Math.max(0, cam.zoom - dt * 3.2);
      }
      if (cam.shake > 0.05) {
        cam.shake *= Math.exp(-7.5 * dt);
        const a = this.rng() * 6.283; cam.sx = Math.cos(a) * cam.shake * 0.62; cam.sy = Math.sin(a) * cam.shake * 0.62;
      } else cam.sx = cam.sy = 0;
    }
    shake(v) { this.cam.shake = Math.min(18, Math.max(this.cam.shake, v)); }

    animate(dt) {
      const pl = this.pl;
      pl.yaw = H.damp(pl.yaw, clamp(pl.vx / 245, -1, 1), 11, dt);
      pl.sx = H.damp(pl.sx, 1, 10, dt); pl.sy = H.damp(pl.sy, 1, 10, dt);
      pl.ground = H.damp(pl.ground, pl.onGround || ((this.state === 'ready' || this.state === 'intro') && !this.checkpoint) ? 1 : 0, 18, dt);
    }

    /* ---------------- Verlet atkı ---------------- */
    stepScarf(dt) {
      const pl = this.pl, S = this.scarf, seg = 5.2;
      if (dt <= 0) return;
      const ax = pl.x - pl.yaw * 2.5, ay = pl.y - 12.5 - pl.ground * 11;
      const wind = Math.sin(this.time * 5.1) * 130 + Math.sin(this.time * 8.7 + 1) * 70;
      S[0].x = ax; S[0].y = ay;
      const back = -pl.yaw * 260, lift = pl.vy < 0 ? 340 : -160 + pl.vy * -0.9;
      const damp = Math.pow(0.86, dt * 60);
      for (let i = 1; i < SCARF; i++) {
        const n = S[i], vx = (n.x - n.px) * damp, vy = (n.y - n.py) * damp, k = i / SCARF;
        n.px = n.x; n.py = n.y;
        n.x += vx + (back + wind * (0.4 + k)) * dt * dt;
        n.y += vy + (260 + lift + (pl.thrust * 260)) * dt * dt;
      }
      for (let it = 0; it < 3; it++) {
        S[0].x = ax; S[0].y = ay;
        for (let i = 1; i < SCARF; i++) {
          const a = S[i - 1], b = S[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - seg) / d;
          if (i === 1) { b.x -= dx * f; b.y -= dy * f; } else { a.x += dx * f * 0.5; a.y += dy * f * 0.5; b.x -= dx * f * 0.5; b.y -= dy * f * 0.5; }
        }
      }
    }

    /* ---------------- Parçacık havuzu (O(1) swap-back) ---------------- */
    spawn(kind, x, y, vx, vy, life, size, r, gg, b, o) {
      if (!this.fxOn || this.pn >= PMAX) return;
      const p = this.parts[this.pn++];
      p.kind = kind; p.x = x; p.y = y; p.z = o.z || 0; p.vx = vx; p.vy = vy; p.life = p.max = life; p.size = size; p.r = r; p.g = gg; p.b = b;
      p.rot = this.rng() * 6.283; p.vr = o.vr ? (this.rng() - 0.5) * 2 * o.vr : 0; p.grav = o.grav || 0; p.drag = o.drag || 0; p.bounce = !!o.bounce;
    }
    burst(x, y, n, kind, v, c, o) {
      if (!this.fxOn) return;
      for (let i = 0; i < n; i++) {
        let a = this.rng() * 6.283, s = v * (0.35 + this.rng() * 0.75), vx = Math.cos(a) * s, vy = Math.sin(a) * s;
        if (o.dirx) vx = Math.abs(vx) * o.dirx; if (o.diry) { vy = Math.abs(vy) * o.diry; vx *= 0.6; }
        this.spawn(kind, x, y, vx, vy, 0.28 + this.rng() * 0.42, o.size * (0.7 + this.rng() * 0.6), c[0], c[1], c[2], { grav: kind === 0 ? 480 : 60, drag: 1.5, bounce: o.bounce });
      }
    }
    smoke(x, y, n) { if (this.fxOn) for (let i = 0; i < n; i++) this.spawn(2, x + (this.rng() - 0.5) * 8, y, (this.rng() - 0.5) * 60, 10 + this.rng() * 40, 0.5 + this.rng() * 0.4, 5 + this.rng() * 5, 0.62, 0.55, 0.52, { drag: 2.4, z: -8 }); }
    exhaust(k) {
      const pl = this.pl;
      if (this.rng() < 0.30 * k) this.spawn(1, pl.x - pl.yaw * 5 + (this.rng() - 0.5) * 7, pl.y + 20, -pl.vx * 0.12 + (this.rng() - 0.5) * 30, 130 + this.rng() * 110, 0.22 + this.rng() * 0.2, 2.2 + this.rng() * 2, 1, 0.62, 0.28, { drag: 1.6, z: -4 });
      if (this.rng() < 0.12 * k) this.spawn(2, pl.x - pl.yaw * 5, pl.y + 26, (this.rng() - 0.5) * 36, 70 + this.rng() * 50, 0.7, 6, 0.5, 0.44, 0.42, { drag: 2, z: -10 });
    }
    stepParticles(dt) {
      const A = this.parts;
      for (let i = 0; i < this.pn; i++) {
        const p = A[i]; p.life -= dt;
        if (p.life <= 0) { const l = --this.pn; A[i] = A[l]; A[l] = p; i--; continue; }
        p.vy += p.grav * dt; if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        if (p.bounce) {
          if (p.x < WALL_L + 1 && p.vx < 0) { p.x = WALL_L + 1; p.vx *= -0.55; } else if (p.x > WALL_R - 1 && p.vx > 0) { p.x = WALL_R - 1; p.vx *= -0.55; }
          if (p.vy > 0) for (const e of this.level.ents) if (e.t === 'beam' && p.x > e.x0 && p.x < e.x1 && p.y > e.y0 && p.y < e.y0 + 9) { p.y = e.y0; p.vy *= -0.45; p.vx *= 0.7; break; }
        }
      }
      for (const r of this.rings) if (r.t < r.max) r.t += dt;
    }
    ring(x, y, r0, r1, dur, c, w) {
      const r = this.rings[this.ri = (this.ri + 1) % RINGS];
      r.x = x; r.y = y; r.r0 = r0; r.r1 = r1; r.t = 0; r.max = dur; r.c = c; r.w = w || 1;
    }
  }

  H.World = World;
})(typeof window !== 'undefined' ? window : globalThis);
