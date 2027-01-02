/* Bölüm derleyici: design.js'teki 96 elle yazılmış akışı geometriye çevirir + Sonsuz İrtifa üreteci.
   Her engelin zamana bağlı konumu burada saf fonksiyondur (H.motion); fizik, çizim,
   doğrulayıcı ve test botu aynı fonksiyonları okur. */
(function (g) {
  'use strict';
  const H = g.H;
  const { clamp, lerp, WALL_L: L0, WALL_R: R0, SHAFT_W } = H;
  const TAU = Math.PI * 2;

  /* Mekaniklerin ilk göründüğü bölüm */
  const INTRO = {
    gate: 1, center_pillar: 2, updraft: 3, chimney: 4, piston: 5, saw: 6, glass: 8, bumper: 11,
    flamethrower: 13, pendulum: 17, spinner: 19, crusher: 22, wind: 33, mine: 36, laser: 41, icicle: 49, slider: 53, repulsor: 65, bolt: 66
  };
  H.TYPE_NAMES = {
    center_pillar: ['MONOLİT', 'İki yanı da açık. Parlayan taraf ödüllü.'],
    updraft: ['TERMAL AKIM', 'Sıcak hava sütunu seni yukarı taşır.'],
    chimney: ['BACA', 'Dar ve uzun. Dik çıkışla geç.'],
    piston: ['HİDROLİK PİSTON', 'Kiriş kayar, boşluk yer değiştirir.'],
    saw: ['TESTERE', 'İki yanından da geçebilirsin.'],
    rocket: ['ROKET', 'Kırmızı işaret kilitlenince hizadan çık.'],
    glass: ['CAM PANEL', 'Hızlı çarp, parçala. Yavaşsan geri sektirir.'],
    wall_spikes: ['DUVAR DİKENİ', 'Artık her duvar güvenli değil.'],
    bumper: ['TAMPON', 'Zararsız. Üstüne git, yukarı fırlatır.'],
    flamethrower: ['ALEV MAKİNESİ', 'Pilot alev yanınca karşı tarafa geç.'],
    pendulum: ['SARKAÇ', 'Gürz geri dönerken geç.'],
    spinner: ['PERVANE', 'Bıçakların arkasından takip et.'],
    crusher: ['PRES', 'Titremeye başladıysa bekle.'],
    wind: ['YAN RÜZGÂR', 'Rüzgâra karşı itki ver.'],
    mine: ['PLAZMA MAYINI', 'Yörüngelerin arasındaki koridoru kullan.'],
    laser: ['ARK LAZERİ', 'Kesikli çizgi uyarıdır. Dolu çizgi öldürür.'],
    icicle: ['BUZ SARKITI', 'Titreyince altından çekil.'],
    repulsor: ['MANYETİK KÜRE', 'Seni iter ya da çeker. Çekirdeğine dokunma.'],
    gear: ['DEV ÇARK', 'Saniyede bir diş döner. Kapısı altına gelince gir.'],
    slider: ['GEZEN KAPI', 'Boşluk kayar. Onunla birlikte yürü.'],
    bolt: ['YILDIRIM', 'Kesikli sütun uyarıdır. Parlayınca orada olma.'],
    ray: ['IŞIK KOLU', 'Döndüğü yöne, kolun önünden dolan.']
  };
  H.INTRO = INTRO;

  const CLASS = {
    gate: 0, center_pillar: 0, updraft: 0, bumper: 0, glass: 0,
    chimney: 1, piston: 1, saw: 1, wind: 1, pendulum: 1, icicle: 1, mine: 1,
    laser: 2, crusher: 2, flamethrower: 2, spinner: 2, repulsor: 2, slider: 1, bolt: 2
  };
  /* Her dünyanın kendi karakteri var */
  const FAVOR = [
    { flamethrower: 2.2, piston: 1.6, saw: 1.4, updraft: 1.5 },
    { pendulum: 2.4, spinner: 1.9, crusher: 1.7, piston: 1.4 },
    { wind: 1.9, mine: 1.9, bumper: 1.9, laser: 1.2, updraft: 1.4 },
    { icicle: 2.6, glass: 2.2, saw: 1.4, wind: 1.4 },
    { laser: 2.2, repulsor: 2.0, wind: 1.7, mine: 1.4 },
    { crusher: 1.5, repulsor: 1.5, spinner: 1.5, laser: 1.5, glass: 1.3, pendulum: 1.3 }
  ];

  /* ---------- Zamana bağlı konumlar ---------- */
  const M = H.motion = {
    pistonX(e, t) { return L0 + (SHAFT_W - e.w) * (0.5 + 0.5 * Math.sin(t * e.sp + e.ph)); },
    sawX(e, t) { return e.ax ? e.x + e.ax * Math.sin(t * e.sp + e.ph) : e.x; },
    sawY(e, t) { return e.ay ? e.y + e.ay * Math.sin(t * e.sp + e.ph) : e.y; },
    /* hareketli engelin t anındaki geçidi (bot ve ipucu çizimi için) */
    passX(b, t) {
      const e = b.e; if (!e) return b.x; if (e.t === 'slider') return this.sliderX(e, t);
      if (e.t === 'piston') { const a = this.pistonX(e, t) - L0, c = SHAFT_W - a - e.w; return a > c ? L0 + a / 2 : R0 - c / 2; }
      if (e.t === 'gear') { const s = b.y > e.y ? 1 : -1; let best = 9, q = 210; for (let i = 0; i < e.n; i++) { const g2 = this.gearAngle(e, t) + i * TAU / e.n, d = Math.abs(Math.atan2(Math.sin(g2 - s * Math.PI / 2), Math.cos(g2 - s * Math.PI / 2))); if (d < best) { best = d; q = e.x + Math.cos(g2) * e.R; } } return q; }
      return b.x;
    },
    sliderX(e, t) { return 210 + e.amp * Math.sin(t * e.sp + e.ph); },
    /* dev çark saat gibi tik tik döner: her saniyenin son üçte birinde 30° kayar */
    gearAngle(e, t) { const k = t / e.tick + e.ph, i = Math.floor(k); return e.a0 + e.dir * (TAU / 12) * (i + H.smooth(clamp((k - i - 0.66) / 0.34, 0, 1))); },
    pendAngle(e, t) { return e.amp * Math.sin(t * e.sp + e.ph); },
    mine(e, t, out) { const a = t * e.sp + e.ph; out[0] = e.cx + Math.cos(a) * e.ox; out[1] = e.cy + Math.sin(a) * e.oy; return out; },
    spinAngle(e, t) { return e.ph + t * e.sp; },
    /* faz: 0 açık, 1 uyarı, 2 kapanıyor, 3 kapalı, 4 açılıyor */
    crusher(e, t, out) {
      const p = (((t * e.sp + e.ph) % 1) + 1) % 1;
      let ext, st;
      if (p < 0.42) { ext = 0.26; st = 0; }
      else if (p < 0.62) { ext = 0.26 + 0.02 * Math.sin(t * 70) * ((p - 0.42) / 0.2); st = 1; }
      else if (p < 0.74) { const k = (p - 0.62) / 0.12; ext = lerp(0.26, 0.88, k * k * k); st = 2; }
      else if (p < 0.84) { ext = 0.88; st = 3; }
      else { const k = (p - 0.84) / 0.16; ext = lerp(0.88, 0.26, H.smooth(k)); st = 4; }
      out[0] = ext * (SHAFT_W / 2); out[1] = st; out[2] = p; return out;
    },
    /* döngüsel ateşleme: 0 boşta, 1 uyarı (k 0..1), 2 ateş (k 0..1) */
    cycle(e, t, out) {
      const p = (((t + e.ph) % e.period) + e.period) % e.period;
      const idle = e.period - e.warn - e.fire;
      if (p < idle) { out[0] = 0; out[1] = p / Math.max(0.01, idle); }
      else if (p < idle + e.warn) { out[0] = 1; out[1] = (p - idle) / e.warn; }
      else { out[0] = 2; out[1] = (p - idle - e.warn) / e.fire; }
      return out;
    }
  };

  /* ---------- Parametre eğrisi ---------- */
  function params(num) {
    const ch = Math.floor((num - 1) / 16), idx = (num - 1) % 16, isBoss = idx === 15;
    const globalT = (num - 1) / 95, globalCurve = Math.pow(globalT, 0.82);
    const intraRamp = (idx / 15) * 0.14 - (idx === 0 && ch > 0 ? 0.04 : 0);
    const diff = clamp(globalCurve * 0.78 + intraRamp + (isBoss ? 0.06 : 0), 0, 1);
    return {
      num, ch, idx, isBoss, diff, globalCurve,
      bandSpacing: Math.round(lerp(210, 188, diff)),
      gapW: Math.round(lerp(138, 103, diff)),
      speedScale: lerp(1.0, 1.42, diff),
      pursuitSpd: Math.round(lerp(122, 162, ch / 5)),
      rocketInt: lerp(4.6, 2.6, clamp((num - 7) / 89, 0, 1)),
      rocketSpd: Math.round(lerp(315, 445, clamp((num - 7) / 89, 0, 1))),
      rocketWarn: lerp(1.18, 0.96, clamp((num - 7) / 89, 0, 1))
    };
  }
  H.levelParams = params;

  /* ---------- Bant kurucu ---------- */
  const BEAM_H = 26, LANES = [86, 210, 334];

  function beam(out, x0, x1, y, h, p, att, opt) {
    if (x1 - x0 < 12) return null;
    const lv = p.num;
    const b = { t: 'beam', x0, x1, y0: y - h / 2, y1: y + h / 2, y, att,
      sb: opt && opt.noSpike ? false : lv >= 4 && out.rng() < 0.42 + p.diff * 0.3,
      st: opt && opt.noSpike ? false : lv >= 16 && out.rng() < 0.25 + p.diff * 0.35 };
    if (x1 - x0 < 34) { b.sb = false; b.st = false; }
    out.ents.push(b);
    return b;
  }
  function gatePair(out, gx, gapW, y, h, p, opt) {
    beam(out, L0, gx - gapW / 2, y, h, p, 'L', opt);
    beam(out, gx + gapW / 2, R0, y, h, p, 'R', opt);
  }

  const BUILD = {
    gate(o, p, b) { gatePair(o, b.x, b.gapW, b.y, BEAM_H, p); },
    center_pillar(o, p, b) {
      const w = b.pw, cx = b.pcx, h = 58 + Math.round(o.rng() * 16);
      beam(o, cx - w / 2, cx + w / 2, b.y, h, p, 'F', { noSpike: p.num < 10 });
      const side = b.x < cx ? 1 : -1;
      const far = side > 0 ? (cx + w / 2 + R0) / 2 : (cx - w / 2 + L0) / 2;
      o.shards.push({ x: far, y: b.y - 14 }, { x: far, y: b.y + 14 });
    },
    chimney(o, p, b) {
      gatePair(o, b.x, b.gapW, b.y, b.h, p, { noSpike: p.num < 24 });
      for (let i = -1; i <= 1; i++) o.shards.push({ x: b.x, y: b.y + i * 28 });
    },
    piston(o, p, b) {
      const w = SHAFT_W - b.gapW - 22 - Math.round(Math.max(0, 0.4 - p.diff) * 110), r = o.rng();
      o.ents.push(b.e = { t: 'piston', y: b.y, h: BEAM_H, w, sp: lerp(0.5, 0.78, p.diff) * p.speedScale, ph: (b.ph === undefined ? r : b.ph) * TAU });
    },
    saw(o, p, b) {
      const s1 = 36 + Math.round(o.rng() * 16), s2 = 36 + Math.round(o.rng() * 16), f = b.f || '', mv = f.indexOf('m') >= 0, vt = f.indexOf('v') >= 0;
      if (!mv) { beam(o, L0, L0 + s1, b.y, BEAM_H, p, 'L', { noSpike: true }); beam(o, R0 - s2, R0, b.y, BEAM_H, p, 'R', { noSpike: true }); }
      const ph = o.rng(), e = { t: 'saw', x: mv ? 210 : b.pcx, y: b.y, r: Math.round(lerp(23, 28, p.diff)) + (mv ? 5 : 0), ax: mv ? 118 : !vt && p.num >= 24 ? 14 : 0, sp: (mv ? 0.95 : vt ? 1.15 : 1.3) * p.speedScale, ph: (b.ph === undefined ? ph : b.ph) * TAU, spin: (o.rng() < 0.5 ? -1 : 1) * 7 };
      if (vt) e.ay = 46;
      o.ents.push(e);
    },
    pendulum(o, p, b) {
      if (p.num >= 20) {
        const s = 32 + Math.round(o.rng() * 14);
        beam(o, L0, L0 + s, b.y, BEAM_H, p, 'L', { noSpike: true });
        beam(o, R0 - s, R0, b.y, BEAM_H, p, 'R', { noSpike: true });
      }
      const arm = Math.round(lerp(80, 98, o.rng()));
      o.ents.push({ t: 'pendulum', x: 210, y: b.y - arm * 0.62, arm, r: Math.round(lerp(20, 24, p.diff)), amp: lerp(0.82, 1.0, p.diff), sp: lerp(1.75, 2.0, p.diff) * lerp(1, p.speedScale, 0.6), ph: (b.ph === undefined ? o.rng() : b.ph) * TAU });
    },
    updraft(o, p, b) {
      gatePair(o, b.x, b.gapW + 8, b.y, BEAM_H, p);
      const f = Math.round(lerp(1100, 1340, p.diff));
      o.ents.push({ t: 'updraft', x: b.x, w: 84, y0: b.y - 40, y1: b.y + 165, y: b.y + 60, force: f });
    },
    glass(o, p, b) {
      gatePair(o, b.x, b.gapW, b.y, BEAM_H, p, { noSpike: p.num < 20 });
      o.ents.push({ t: 'glass', x0: b.x - b.gapW / 2, x1: b.x + b.gapW / 2, y: b.y, h: 10 });
    },
    wind(o, p, b) {
      gatePair(o, b.x, b.gapW + 14, b.y, BEAM_H, p, { noSpike: p.num < 40 });
      const dir = (b.x > 210 ? -1 : 1) * (b.f && b.f.indexOf('f') >= 0 ? -1 : 1);
      o.ents.push({ t: 'wind', y0: b.y + 8, y1: b.y + 164, y: b.y + 86, dir, force: Math.round(lerp(250, 390, p.diff)) });
    },
    icicle(o, p, b) {
      gatePair(o, b.x, b.gapW, b.y, BEAM_H, p, { noSpike: true });
      const roomL = b.x - b.gapW / 2 - L0, roomR = R0 - b.x - b.gapW / 2;
      const left = roomL > roomR;
      const ix = left ? b.x - b.gapW / 2 - Math.min(22, roomL / 2) : b.x + b.gapW / 2 + Math.min(22, roomR / 2);
      o.ents.push({ t: 'icicle', x: ix, y: b.y + BEAM_H / 2, len: 42, r: 9 });
    },
    laser(o, p, b) {
      const period = lerp(2.90, 2.35, p.diff), fire = lerp(0.78, 0.92, p.diff);
      const tilt = b.f !== undefined ? (b.f.indexOf('d') >= 0 ? (b.i % 2 ? -1 : 1) * 40 : 0) : p.num >= 55 && o.rng() < 0.45 ? (o.rng() < 0.5 ? -1 : 1) * (30 + o.rng() * 22) : 0;
      o.ents.push({ t: 'laser', y: b.y, y0: b.y - tilt, y1: b.y + tilt, period, warn: 0.95, fire, ph: (b.ph === undefined ? o.rng() : b.ph) * period });
    },
    repulsor(o, p, b) {
      const pull = b.f !== undefined ? b.f.indexOf('p') >= 0 : o.rng() < 0.35;
      o.ents.push({ t: 'repulsor', x: b.pcx, y: b.y, R: Math.round(lerp(96, 122, o.rng())), r: 16, sign: pull ? -1 : 1, force: pull ? 520 : 900 });
    },
    bumper(o, p, b) {
      const s = 40 + Math.round(o.rng() * 18);
      beam(o, L0, L0 + s, b.y, BEAM_H, p, 'L', { noSpike: true });
      beam(o, R0 - s, R0, b.y, BEAM_H, p, 'R', { noSpike: true });
      const cx = clamp(b.x + (b.x > 210 ? -1 : 1) * 78, L0 + s + 30, R0 - s - 30);
      o.ents.push({ t: 'bumper', x: cx, y: b.y + 6, r: 19 });
      const jx = o.rng() - 0.5; if (b.i % 6 !== 2) o.ents.push({ t: 'bumper', x: clamp(b.x + jx * 40, L0 + s + 24, R0 - s - 24), y: b.y + 74, r: 19 });
    },
    mine(o, p, b) {
      const n = p.diff > 0.45 ? 3 : 2, r = Math.round(lerp(17, 20, p.diff)), orb = 18;
      const need = b.gapW / 2 + orb + r + 2;
      const spots = [];
      if (b.x - need > L0 + orb + r) spots.push(b.x - need);
      if (b.x + need < R0 - orb - r) spots.push(b.x + need);
      if (b.x - need - 78 > L0 + orb + r) spots.push(b.x - need - 78);
      if (b.x + need + 78 < R0 - orb - r) spots.push(b.x + need + 78);
      for (let i = 0; i < Math.min(n, spots.length); i++)
        o.ents.push({ t: 'mine', cx: spots[i], cy: b.y + (i - 0.5) * 16, ox: orb, oy: 30, y: b.y, r, sp: (o.rng() < 0.5 ? -1 : 1) * 1.5 * p.speedScale, ph: o.rng() * TAU });
      if (spots.length < 2) o.ents.push({ t: 'mine', cx: spots[0], cy: b.y + 92, ox: orb, oy: 20, y: b.y + 92, r, sp: 1.5 * p.speedScale, ph: o.rng() * TAU });
    },
    crusher(o, p, b) {
      o.ents.push({ t: 'crusher', y: b.y, h: 40, sp: lerp(0.36, 0.52, p.diff) * lerp(1, p.speedScale, 0.35), ph: b.ph === undefined ? o.rng() : b.ph });
    },
    flamethrower(o, p, b) {
      const side = b.x > 210 ? -1 : 1; /* alevin çıktığı duvar */
      const stub = b.stub, len = SHAFT_W - stub - (b.gapW + 14);
      if (side < 0) beam(o, R0 - stub, R0, b.y, BEAM_H, p, 'R', { noSpike: true });
      else beam(o, L0, L0 + stub, b.y, BEAM_H, p, 'L', { noSpike: true });
      const fire = lerp(1.05, 1.25, p.diff);
      const period = fire + 0.85 + lerp(1.5, 1.05, p.diff);
      o.ents.push({ t: 'flame', y: b.y, side, len, stub, h: 22, warn: 0.85, fire, period, ph: b.ph === undefined ? o.rng() * 3 : b.ph * period });
    },
    spinner(o, p, b) {
      const big = b.f && b.f.indexOf('h') >= 0;
      if (big) o.ents.push({ t: 'spinner', big: true, x: 210, y: b.y, arm: 150, n: 1, sp: (b.x > 210 ? -1 : 1) * 0.85 * p.speedScale, ph: o.rng() * TAU });
      else o.ents.push({ t: 'spinner', x: b.pcx, y: b.y, arm: Math.round(lerp(56, 72, p.diff)), n: p.num >= 48 ? 3 : 2, sp: (o.rng() < 0.5 ? -1 : 1) * 1.55 * p.speedScale, ph: o.rng() * TAU });
    },
    /* dönen ışık kolu: kuyu boyu iki karşıt ışın, geçiş tarafına doğru döner */
    ray(o, p, b) { o.ents.push({ t: 'spinner', ray: true, x: 210, y: b.y, arm: 170, n: 2, sp: (b.x > 210 ? -1 : 1) * lerp(0.4, 0.5, p.diff), ph: o.rng() * Math.PI }); },
    /* gezen kapı: iki kiriş arasındaki boşluk kayar */
    slider(o, p, b) { const gap = Math.max(112, b.gapW + 10); o.ents.push(b.e = { t: 'slider', y: b.y, h: BEAM_H, gap, amp: SHAFT_W / 2 - gap / 2 - 14, sp: lerp(0.62, 0.84, p.diff), ph: (b.ph === undefined ? o.rng() : b.ph) * TAU }); },
    /* yıldırım sütunları: serbest şerit dışındaki iki şeride birlikte düşer */
    bolt(o, p, b) {
      const period = lerp(2.7, 2.2, p.diff), ph = (b.ph === undefined ? o.rng() : b.ph) * period;
      for (const x of LANES) if (Math.abs(x - b.x) > 30) o.ents.push({ t: 'bolt', x, w: 92, y: b.y, y0: b.y - 84, y1: b.y + 84, period, warn: 0.95, fire: 0.36, ph, sd: x * 7 + (b.i | 0) * 31 });
    },
    gear(o, p, b) {
      const n = b.n, R1 = 158;
      o.ents.push(b.e = { t: 'gear', x: 210, y: b.y, R: R1, th: 26, n, gw: 0.46, tick: lerp(1.25, 0.98, p.diff), dir: b.i % 2 ? -1 : 1, a0: Math.PI / 2, ph: Math.floor(o.rng() * 12) });
      if (b.f && b.f.indexOf('h') >= 0) o.ents.push({ t: 'saw', x: 210, y: b.y, r: 25, ax: 0, sp: 1, ph: 0, spin: 6 });
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.31; o.shards.push({ x: 210 + Math.cos(a) * 92, y: b.y + Math.sin(a) * 92 }); }
    }
  };

  /* Bandın geçiş noktasını (omurga) türüne göre çöz; erişilemezse null. */
  function resolveBand(o, p, type, y, prevX, maxReach) {
    const gapW = p.gapW, rng = o.rng;
    const drift = () => {
      const lo = Math.max(L0 + gapW / 2 + 18, prevX - maxReach), hi = Math.min(R0 - gapW / 2 - 18, prevX + maxReach);
      /* kenarlara değil karşı tarafa akış: bölüm zikzak çizer */
      let r = rng(); r = prevX > 210 ? r * r * 0.9 + r * 0.1 : 1 - (r * r * 0.9 + r * 0.1);
      return Math.round(lerp(lo, hi, r));
    };
    const b = { y, gapW, type, x: 0 };
    const sidePass = (cx, half, stub) => {
      const xl = (L0 + stub + cx - half) / 2, xr = (R0 - stub + cx + half) / 2;
      const dl = Math.abs(xl - prevX), dr = Math.abs(xr - prevX);
      const pick = Math.abs(dl - dr) < 30 ? (rng() < 0.5 ? xl : xr) : dl < dr ? xl : xr;
      if (Math.abs(pick - prevX) > maxReach) return false;
      b.x = Math.round(pick); return true;
    };
    switch (type) {
      case 'center_pillar': {
        b.pw = Math.round(lerp(96, 134, rng() * 0.6 + p.diff * 0.4));
        const slack = (SHAFT_W - b.pw) / 2 - 98;
        b.pcx = Math.round(210 + (rng() * 2 - 1) * Math.min(24, slack));
        if (!sidePass(b.pcx, b.pw / 2, 0)) return null;
        b.gapW = Math.round(Math.min(136, b.x < b.pcx ? b.pcx - b.pw / 2 - L0 : R0 - b.pcx - b.pw / 2));
        return b;
      }
      case 'chimney': b.h = Math.round(lerp(78, 96, p.diff)); b.x = drift(); return b;
      case 'bolt': b.x = LANES.reduce((a, x) => (Math.abs(x - prevX) <= maxReach && (a === null || rng() < 0.5) ? x : a), null); return b.x === null ? null : b;
      case 'slider': b.x = 210; return Math.abs(prevX - 210) <= maxReach ? b : null;
      case 'saw': b.pcx = Math.round(210 + (rng() * 2 - 1) * 14); b.gapW = 98; return sidePass(b.pcx, 40, 46) ? b : null;
      case 'spinner': b.pcx = Math.round(210 + (rng() * 2 - 1) * 12); b.gapW = 98; return sidePass(b.pcx, lerp(56, 72, p.diff), 0) ? b : null;
      case 'repulsor': b.pcx = Math.round(210 + (rng() * 2 - 1) * 30); return sidePass(b.pcx, 34, 0) ? b : null;
      case 'pendulum': b.gapW = 98; return sidePass(210, 60, 40) ? b : null;
      case 'crusher': if (Math.abs(prevX - 210) > maxReach) return null; b.x = 210; return b;
      case 'flamethrower': {
        b.stub = 22 + Math.round(rng() * 12);
        const xl = L0 + b.stub + (gapW + 14) / 2, xr = R0 - b.stub - (gapW + 14) / 2;
        const pick = Math.abs(xl - prevX) < Math.abs(xr - prevX) ? xl : xr;
        if (Math.abs(pick - prevX) > maxReach) return null;
        b.x = Math.round(pick); return b;
      }
      case 'wind': { b.x = Math.round(clamp(drift(), L0 + gapW / 2 + 30, R0 - gapW / 2 - 30)); return Math.abs(b.x - prevX) <= maxReach ? b : null; }
      default: b.x = drift(); return b;
    }
  }

  function pickType(o, p, i, prev, prev2, unlockedAt, forced) {
    if (forced) return forced;
    if (i === 0) return p.num < 3 ? 'gate' : o.rng() < 0.5 ? 'gate' : 'center_pillar';
    const fav = FAVOR[p.ch]; let sum = 0; const w = [];
    for (const k in INTRO) {
      if (INTRO[k] > unlockedAt) continue;
      if (k === prev || k === prev2) continue;
      if (CLASS[k] === 2 && CLASS[prev] === 2) continue;
      if (k === 'chimney' && prev === 'glass') continue;
      let v = k === 'gate' ? 1.5 : 1;
      v *= fav[k] || 1;
      if (CLASS[k] === 0) v *= lerp(1.25, 0.75, p.diff);
      if (CLASS[k] === 2) v *= lerp(0.7, 1.15, p.diff);
      sum += v; w.push(k, v);
    }
    let r = o.rng() * sum;
    for (let j = 0; j < w.length; j += 2) { r -= w[j + 1]; if (r <= 0) return w[j]; }
    return 'gate';
  }

  /* Bir bandı ve onunla önceki bant arasındaki akışı üretir. */
  function addBand(o, p, i, unlockedAt, forced, prevBand, isCheckpointGap) {
    const y = prevBand ? prevBand.y - p.bandSpacing : -250;
    const prevX = prevBand ? prevBand.x : 210;
    const maxReach = Math.min(138, p.bandSpacing * 0.62);
    let type = pickType(o, p, i, o.pt, o.pt2, unlockedAt, forced);
    let b = resolveBand(o, p, type, y, prevX, maxReach);
    let guard = 0;
    while (!b && guard++ < 6) { type = pickType(o, p, i, type, o.pt, unlockedAt, null); b = resolveBand(o, p, type, y, prevX, maxReach); }
    if (!b) { type = 'gate'; b = resolveBand(o, p, type, y, prevX, maxReach); }
    b.type = type; b.i = i; b.reach = maxReach;
    o.pt2 = o.pt; o.pt = type;
    BUILD[type](o, p, b);
    o.bands.push(b);

    const yPrev = prevBand ? prevBand.y : -60;
    const span = yPrev - y, at = (k) => ({ x: lerp(prevX, b.x, H.smooth(k)), y: lerp(yPrev, y, k) });

    if (!isCheckpointGap) {
      if (i % 6 === 2) o.ents.push({ t: 'turbo', x: b.x, y: y + span * 0.52, r: 27 });
      else {
        /* kehribar izi: ideal uçuş çizgisini gösterir */
        const n = 2 + (o.rng() < 0.55 ? 1 : 0) + (p.num < 9 ? 1 : 0);
        for (let s = 0; s < n; s++) { const q = at(0.3 + 0.42 * (n === 1 ? 0.5 : s / (n - 1))); o.shards.push(q); }
      }
      if (i % 5 === 3 && p.num >= 2) {
        const dir = b.x > 210 ? -1 : 1;
        o.ents.push({ t: 'chest', x: clamp((i % 6 === 2 ? b.x : at(0.5).x) + dir * 92, L0 + 30, R0 - 30), y: y + span * (prevBand && prevBand.type === 'pendulum' ? 0.36 : 0.5), r: 17 });
      }
      if (p.num >= 10 && i > 0 && i % 5 !== 3 && o.rng() < 0.22 + p.diff * 0.3) {
        const left = at(0.5).x > 210, h = 54;
        const wy = y + span * 0.5, dist = left ? at(0.5).x - L0 : R0 - at(0.5).x;
        const clear = span * 0.5 - h / 2 - (type === 'chimney' ? b.h / 2 : BEAM_H / 2);
        if (dist > 52 + p.gapW * 0.5 && clear > 14) o.ents.push({ t: 'wspike', side: left ? -1 : 1, y: wy, h, d: 13 });
      }
    }
    return b;
  }

  function bounds(e) {
    switch (e.t) {
      case 'beam': e.top = e.y0 - 12; e.bot = e.y1 + 14; break;
      case 'gear': e.top = e.y - e.R - 24; e.bot = e.y + e.R + 24; break;
      case 'bolt': e.top = e.y0 - 12; e.bot = e.y1 + 12; break;
      case 'saw': e.top = e.y - 46 - (e.ay || 0); e.bot = e.y + 46 + (e.ay || 0); break;
      case 'rod': e.top = e.y - 70; e.bot = e.y + 70; break;
      case 'pendulum': e.top = e.y - 20; e.bot = e.y + e.arm + e.r + 8; break;
      case 'updraft': case 'wind': e.top = e.y0; e.bot = e.y1; break;
      case 'laser': e.top = Math.min(e.y0, e.y1) - 20; e.bot = Math.max(e.y0, e.y1) + 20; break;
      case 'repulsor': e.top = e.y - e.R; e.bot = e.y + e.R; break;
      case 'spinner': e.top = e.y - e.arm - 8; e.bot = e.y + e.arm + 8; break;
      case 'mine': e.top = e.cy - e.oy - 26; e.bot = e.cy + e.oy + 26; break;
      case 'icicle': e.top = e.y - 4; e.bot = e.y + 60; break;
      default: e.top = e.y - 46; e.bot = e.y + 46;
    }
  }

  function cleanShards(o, from) {
    const keep = [];
    for (let i = 0; i < o.shards.length; i++) {
      const s = o.shards[i];
      if (i < from) { keep.push(s); continue; }
      s.x = clamp(s.x, L0 + 16, R0 - 16);
      let ok = true;
      for (const e of o.ents) {
        if (e.t === 'beam' && s.x > e.x0 - 12 && s.x < e.x1 + 12 && s.y > e.y0 - 12 && s.y < e.y1 + 12) ok = false;
        else if (e.t === 'wspike' && Math.abs(s.y - e.y) < e.h / 2 + 10 && (e.side < 0 ? s.x < L0 + 30 : s.x > R0 - 30)) ok = false;
        else if ((e.t === 'chest' || e.t === 'turbo' || e.t === 'bumper') && Math.hypot(s.x - e.x, s.y - e.y) < e.r + 14) ok = false;
        else if (e.t === 'repulsor' && Math.hypot(s.x - e.x, s.y - e.y) < 40) ok = false;
        if (!ok) break;
      }
      for (let j = keep.length - 1; ok && j >= 0 && j > keep.length - 8; j--) if (Math.hypot(keep[j].x - s.x, keep[j].y - s.y) < 17) ok = false;
      if (ok) keep.push(s);
    }
    o.shards = keep;
  }

  /* ================= Elle yazılmış bölümlerin derlenmesi ================= */
  const CODE = { ga: 'gate', pi: 'center_pillar', ch: 'chimney', ps: 'piston', sa: 'saw', gl: 'glass', bu: 'bumper', fl: 'flamethrower', pe: 'pendulum', sp: 'spinner', cr: 'crusher', wi: 'wind', mi: 'mine', la: 'laser', ic: 'icicle', re: 'repulsor', up: 'updraft', ge: 'gear', bo: 'bolt', sl: 'slider', ra: 'ray' };
  /* türün bant çizgisinden yukarı ve aşağı kapladığı yer: aralıklar buna göre açılır */
  const EXT = { gate: [13, 13], center_pillar: [37, 37], chimney: [48, 48], piston: [13, 13], saw: [28, 28], glass: [13, 13], bumper: [19, 95], flamethrower: [13, 13], pendulum: [80, 58], spinner: [72, 72], crusher: [20, 20], wind: [13, 112], mine: [52, 52], laser: [13, 13], icicle: [13, 52], repulsor: [56, 56], updraft: [13, 118], gear: [176, 176], bolt: [88, 88], slider: [13, 13], ray: [160, 160] };
  const CLEAR = 104, TOKEN = /^([a-z]{2})(-?\d)?([a-z]*)(?:@([\d.]+))?(?:\/([\d.]+))?$/;
  const SHAPES = ['o', 'w', 'v', 'd'];

  function shape(o, k, x, y, chest) {
    const S = (dx, dy) => o.shards.push({ x: x + dx, y: y + dy });
    if (k === 'o') for (let i = 0; i < 10; i++) S(Math.cos(i / 10 * TAU) * 56, Math.sin(i / 10 * TAU) * 56);
    else if (k === 'd') for (let i = 0; i < 12; i++) { const q = i / 3 | 0, f = (i % 3) / 3, P = [[0, -62], [58, 0], [0, 62], [-58, 0], [0, -62]]; S(lerp(P[q][0], P[q + 1][0], f), lerp(P[q][1], P[q + 1][1], f)); }
    else if (k === 'v') for (let r = 0; r < 2; r++) for (let i = -2; i <= 2; i++) S(i * 27, -34 + r * 46 + Math.abs(i) * 19);
    else for (let i = 0; i < 9; i++) S(Math.sin(i * 0.8) * 74, 76 - i * 19);
    if (chest) o.ents.push({ t: 'chest', x, y, r: 17 });
  }

  function place(o, p, tk, prevX) {
    const b = { y: 0, x: 210, gapW: p.gapW, type: tk.type, f: tk.f, ph: tk.ph, i: o.bands.length, n: tk.n }, sg = tk.pos < 0 ? -1 : 1, room = 186 - p.gapW / 2 - 18;
    const side = (cx, half, stub) => { b.x = Math.round(sg < 0 ? (L0 + stub + cx - half) / 2 : (R0 - stub + cx + half) / 2); };
    switch (tk.type) {
      case 'center_pillar': b.pw = Math.round(lerp(96, 134, o.rng() * 0.6 + p.diff * 0.4)); b.pcx = Math.round(210 - sg * Math.min(18, (SHAFT_W - b.pw) / 2 - 98)); side(b.pcx, b.pw / 2, 0); b.gapW = Math.round(Math.min(136, sg < 0 ? b.pcx - b.pw / 2 - L0 : R0 - b.pcx - b.pw / 2)); break;
      case 'saw': b.pcx = Math.round(210 - sg * 8); b.gapW = 98; if (tk.f.indexOf('m') >= 0) b.x = 210; else side(b.pcx, 40, 46); break;
      case 'spinner': b.pcx = Math.round(210 - sg * 9); b.gapW = 98; if (tk.f.indexOf('h') >= 0) { b.pcx = 210; b.x = 210 + sg * 104; } else side(b.pcx, lerp(56, 72, p.diff), 0); break;
      case 'repulsor': b.pcx = Math.round(210 - sg * 24); side(b.pcx, 34, 0); break;
      case 'pendulum': b.gapW = 98; side(210, 60, 40); break;
      case 'ray': b.x = 210 + sg * 104; break;
      case 'bolt': b.x = LANES[tk.pos < 0 ? 0 : tk.pos > 0 ? 2 : 1]; break;
      case 'flamethrower': b.stub = 22 + Math.round(o.rng() * 12); b.x = Math.round(sg < 0 ? L0 + b.stub + (p.gapW + 14) / 2 : R0 - b.stub - (p.gapW + 14) / 2); break;
      case 'piston': case 'laser': b.x = Math.round(lerp(prevX, 210, 0.5)); break; /* her yerinden geçilir */
      case 'crusher': case 'slider': case 'gear': b.x = 210; break;
      case 'chimney': b.h = Math.round(lerp(78, 96, p.diff)); /* düşer */
      default: b.x = Math.round(210 + clamp(tk.pos / 4, -1, 1) * (tk.type === 'wind' ? room - 12 : room));
    }
    return b;
  }

  H.createLevel = function (num) {
    const d = H.DESIGN[num - 1], op = d[3] || {}, p = params(num), rng = H.mulberry32(num * 7919 + 4241), rush = op.mode === 'rush';
    const o = { rng, ents: [], shards: [], bands: [], pt: null, pt2: null }, phases = [], types = {};
    let cy = -60, cx = 210, up = 0, chest = false, spikes = false, rest = 0, lastTurbo = false, phase = null, trail = 0;
    /* tam turboda hız sabittir: aralık hızla birlikte açılır */
    const base = rush ? lerp(236, 268, p.diff) : p.bandSpacing, v = rush ? lerp(380, 432, p.diff) : 0;
    const closePhase = () => { if (phase) { phase.y1 = cy - 40; phases.push(phase); phase = null; } };
    const path = (x0, y0, x1, y1, n) => { for (let s = 0; s < n; s++) { const k = 0.3 + 0.42 * (n === 1 ? 0.5 : s / (n - 1)); o.shards.push({ x: lerp(x0, x1, H.smooth(k)), y: lerp(y0, y1, k) }); } };
    for (const w of d[2].split(' ')) {
      const c = w[0], inRush = rush || (phase && phase.k === 'rush');
      if (c === '$') { chest = true; continue; }
      if (c === '=') { spikes = true; continue; }
      if (c === '%') { closePhase(); if (w !== '%end') phase = { k: w.slice(1), y0: cy - 30, y1: 0 }; continue; }
      if (c === '_') { const y = cy - up - 210; path(cx, cy - up, lerp(cx, 210, 0.6), y, 3); cy = y; cx = lerp(cx, 210, 0.6); up = 0; continue; }
      if (c === '~') { const y = cy - up - 128; shape(o, SHAPES.indexOf(w[1]) >= 0 ? w[1] : SHAPES[rest++ % 4], 210, y, w.indexOf('$') > 0); cy = y; cx = 210; up = 72; lastTurbo = false; continue; }
      if (c === '#') { const y = cy - up - 96; o.ents.push({ t: 'checkpoint', y, x: clamp(cx, 120, 300) }); cy = y; up = 26; continue; }
      if (c === '*') { const y = cy - up - 120; o.ents.push({ t: 'rod', x: 210, y, r: 30 }); o.bands.push({ x: 210, y, gapW: 130, type: 'rod', i: o.bands.length, reach: 138 }); cy = y; cx = 210; up = 70; continue; }
      if (c === '!') {
        const y = cy - up - 92; o.ents.push({ t: 'turbo', x: lerp(cx, 210, 0.5), y, r: 27 }); const g3 = w[1] === 'g';
        for (let i = 0; i < 12; i++) o.shards.push({ x: 210 + Math.sin(i * 0.62) * 62 * Math.min(1, i / 3), y: y - 52 - i * 30 });
        if (g3) for (let i = 0; i < 3; i++) o.ents.push({ t: 'glass', x0: L0, x1: R0, y: y - 128 - i * 112, h: 10, full: true });
        cy = y - 430; cx = 210; up = 0; lastTurbo = true; continue;
      }
      const m = TOKEN.exec(w); if (!m || !CODE[m[1]]) throw new Error('Bölüm ' + num + ': ' + w);
      const tk = { type: CODE[m[1]], pos: m[2] === undefined ? 0 : +m[2], f: m[3], ph: m[4] === undefined ? undefined : +m[4] };
      if (tk.type === 'gear') tk.n = tk.pos;
      const b = place(o, p, tk, cx), tight = m[3].indexOf('t') >= 0 ? 0.82 : m[3].indexOf('w') >= 0 ? 1.35 : 1, ex = EXT[tk.type].slice();
      if (tk.type === 'saw' && m[3].indexOf('v') >= 0) ex[0] = ex[1] = 72; if (tk.type === 'spinner' && m[3].indexOf('h') >= 0) ex[0] = ex[1] = 146; if (tk.type === 'laser' && m[3].indexOf('d') >= 0) ex[0] = ex[1] = 52;
      const big = ex[0] > 120, dx = Math.abs(b.x - cx);
      let sp = Math.max(base * tight * (m[5] ? +m[5] : 1) * (up > 60 ? 0.9 : 1), up + CLEAR + ex[1] * (inRush ? 1.2 : 1), (big ? ex[1] : 0) + dx / (inRush ? 0.5 : 0.62) * 1.02, dx / (inRush ? 0.5 : 0.62) * 1.02);
      if (!o.bands.length) sp = Math.max(sp, 210 + (tk.type === 'gate' ? 0 : ex[1] * 0.8));
      b.y = Math.round(cy - sp); b.reach = sp * 0.62 + 1; b.type = tk.type; types[tk.type] = 1;
      BUILD[tk.type](o, p, b);
      const yb = b.y + ex[1] * (big ? 0.9 : 0.35), yt = cy - up * 0.6, mid = (yb + yt) / 2;
      if (tk.type === 'gear') { o.bands.push({ x: 210, y: b.y + 158, gapW: 120, type: 'gear', i: b.i, reach: b.reach, big: true, e: b.e }); b.y2 = b.y; o.bands.push({ x: 210, y: b.y - 158, gapW: 120, type: 'gear', i: b.i + 1, reach: 200, big: true, e: b.e }); }
      else o.bands.push(b);
      path(cx, yt, b.x, yb, 2 + (rng() < 0.55 ? 1 : 0) + (num < 9 ? 1 : 0) + (chest ? -1 : 0)); trail++;
      if (chest) { const dir = (cx + b.x) / 2 > 210 ? -1 : 1; o.ents.push({ t: 'chest', x: clamp((cx + b.x) / 2 + dir * 96, L0 + 30, R0 - 30), y: mid, r: 17 }); chest = false; }
      if (spikes) { const h = clamp(yt - yb - 30, 44, 92); for (const s of [-1, 1]) o.ents.push({ t: 'wspike', side: s, y: mid, h, d: 13 }); spikes = false; }
      cy = b.y; cx = b.x; up = ex[0]; lastTurbo = false;
    }
    closePhase();
    const goalY = Math.round(cy - (lastTurbo ? 60 : up + 150)); if (phases.length && phases[phases.length - 1].k === 'rush') phases[phases.length - 1].y1 = goalY - 400;
    cleanShards(o, 0); o.ents.forEach(bounds);
    const h = -goalY;
    return Object.assign(p, {
      endless: false, biome: p.ch, goalY, ents: o.ents, shards: o.shards, bands: o.bands, types: Object.keys(types), idea: d[1], name: d[0],
      mode: op.mode || '', boss: op.boss || '', phases, rush: v, hasPursuit: false, hasRockets: !!op.r, rocketInt: p.rocketInt * (op.r || 1),
      raceT: op.mode === 'race' ? Math.round(h / lerp(290, 330, p.diff)) : 0, raceGain: 0.15,
      intro: H.FIRST[num] || null, shardTotal: o.shards.length, seed: num
    });
  };
  /* her mekaniğin elle yazılmış bölümlerde ilk göründüğü yer (tanıtım kartı için) */
  H.FIRST = {}; { const seen = { gate: 1 }; H.DESIGN.forEach((d, i) => { for (const w of d[2].split(' ')) { const m = TOKEN.exec(w), t = m && CODE[m[1]]; if (t && !seen[t]) { seen[t] = 1; if (!H.FIRST[i + 1]) H.FIRST[i + 1] = t; } } }); H.FIRST[7] = 'rocket'; H.FIRST[10] = 'wall_spikes'; }

  /* ---------- Sonsuz İrtifa ---------- */
  function endlessParams(alt) {
    const d = clamp(alt / 15000, 0, 1), diff = Math.pow(d, 0.8);
    const biome = Math.floor(alt / 2200) % 6;
    const virtualLv = Math.round(lerp(1, 80, Math.pow(d, 0.72)));
    return {
      num: virtualLv, ch: biome, idx: 0, isBoss: false, diff, bandSpacing: Math.round(lerp(208, 176, diff)), gapW: Math.round(lerp(136, 96, diff)),
      speedScale: lerp(1, 1.42, diff), rocketInt: lerp(5.0, 2.6, diff), rocketSpd: Math.round(lerp(315, 445, diff)), rocketWarn: lerp(1.18, 0.96, diff)
    };
  }
  H.endlessParams = endlessParams;

  H.createEndlessLevel = function (seed) {
    seed = seed === undefined ? (Math.random() * 1e9) | 0 : seed;
    const lv = Object.assign(endlessParams(0), {
      endless: true, biome: 0, goalY: -Infinity, ents: [], shards: [], bands: [], hasRockets: true, hasPursuit: false, intro: null, shardTotal: 0, seed
    });
    lv._o = { rng: H.mulberry32(seed), ents: lv.ents, shards: lv.shards, bands: lv.bands, pt: null, pt2: null };
    lv._i = 0;
    H.extendEndlessLevel(lv, 0);
    return lv;
  };

  /* Oyuncunun 2200 px üstüne kadar bant ekler; eklenen varlıkları döndürür. */
  H.extendEndlessLevel = function (lv, py) {
    const o = lv._o, added = [];
    let last = lv.bands.length ? lv.bands[lv.bands.length - 1] : null;
    while (!last || last.y > py - 2200) {
      const alt = last ? -last.y : 0, p = endlessParams(alt);
      const n0 = o.ents.length, s0 = o.shards.length;
      last = addBand(o, p, lv._i, p.num, null, last, false);
      last.ch = p.ch;
      lv._i++;
      cleanShards(o, s0);
      for (let i = n0; i < o.ents.length; i++) { bounds(o.ents[i]); added.push(o.ents[i]); }
    }
    lv.ents = o.ents; lv.shards = o.shards; lv.bands = o.bands;
    return added;
  };
  /* Geride kalan varlıkları bellekten düşürür */
  H.pruneEndlessLevel = function (lv, py) {
    const o = lv._o, lim = py + 1500;
    if (!o.ents.length || o.ents[0].bot < lim + 1200) return;
    o.ents = lv.ents = o.ents.filter(e => e.top < lim);
    o.shards = lv.shards = o.shards.filter(s => s.y < lim);
    o.bands = lv.bands = o.bands.filter(b => b.y < lim);
  };
})(typeof window !== 'undefined' ? window : globalThis);
