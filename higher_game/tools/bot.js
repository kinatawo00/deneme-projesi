/* Test pilotu: oyuncunun göreceği bilgiyle (0,16 sn'de bir karar) ışın araması yapar.
   Gerçek H.World üzerinde oynar; arama için hafif bir ileri model kullanır. */
'use strict';
const H = globalThis.H, P = H.PHYSICS, M = H.motion, L0 = H.WALL_L, R0 = H.WALL_R;
const T = [0, 0, 0];
const seg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? H.clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
const rect = (x, y, x0, y0, x1, y1, r) => { const dx = x - H.clamp(x, x0, x1), dy = y - H.clamp(y, y0, y1); return dx * dx + dy * dy < r * r; };

function lethal(w, near, s, t, r, rockets, t0) {
  const x = s.x, y = s.y;
  for (const e of near) {
    if (y < e.top - r - 60 || y > e.bot + r + 60) continue;
    switch (e.t) {
      case 'beam':
        if (rect(x, y, e.x0, e.y0, e.x1, e.y1 + (e.sb ? 8 : 0), r)) { if (s.py + P.HITBOX_R <= e.y0 + 5 && s.vy >= -20 && !e.st) { s.y = e.y0 - r; s.vy = 0; } else return true; } break;
      case 'piston': { const px = M.pistonX(e, t); if (rect(x, y, px, e.y - e.h / 2, px + e.w, e.y + e.h / 2, r)) { if (s.py + P.HITBOX_R <= e.y - e.h / 2 + 5 && s.vy >= -20) { s.y = e.y - e.h / 2 - r; s.vy = 0; } else return true; } break; }
      case 'crusher': { M.crusher(e, t, T); const k = T[0]; if (rect(x, y, L0, e.y - e.h / 2, L0 + k, e.y + e.h / 2, r) || rect(x, y, R0 - k, e.y - e.h / 2, R0, e.y + e.h / 2, r)) return true; break; }
      case 'saw': if (Math.hypot(x - M.sawX(e, t), y - M.sawY(e, t)) < e.r - 2 + r) return true; break;
      case 'pendulum': { const a = M.pendAngle(e, t); if (Math.hypot(x - e.x - Math.sin(a) * e.arm, y - e.y - Math.cos(a) * e.arm) < e.r - 2 + r) return true; break; }
      case 'spinner': { const a = M.spinAngle(e, t); for (let k = 0; k < e.n; k++) { const q = a + k * 6.28319 / e.n; if (seg(x, y, e.x, e.y, e.x + Math.cos(q) * e.arm, e.y + Math.sin(q) * e.arm) < r + 4) return true; } break; }
      case 'slider': { const q = M.sliderX(e, t), a = e.y - e.h / 2, b = e.y + e.h / 2; if (rect(x, y, L0 - 400, a, q - e.gap / 2, b, r) || rect(x, y, q + e.gap / 2, a, R0 + 400, b, r)) return true; break; }
      case 'gear': { const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy); if (Math.abs(d - e.R) < e.th / 2 + r) { const s2 = 6.28319 / e.n; let a = (Math.atan2(dy, dx) - M.gearAngle(e, t)) % s2; if (a < 0) a += s2; if (a > s2 / 2) a = s2 - a; if (a > e.gw - r * 0.8 / e.R) return true; } break; }
      case 'bolt': M.cycle(e, t, T); if (T[0] === 2 && y > e.y0 - 6 && y < e.y1 + 6 && Math.abs(x - e.x) < e.w / 2 - 6 + r * 0.6) return true; break;
      case 'mine': M.mine(e, t, T); if (Math.hypot(x - T[0], y - T[1]) < e.r - 3 + r) return true; break;
      case 'repulsor': if (Math.hypot(x - e.x, y - e.y) < e.r + r) return true; break;
      case 'wspike': if (Math.abs(y - e.y) < e.h / 2 + 2 && (e.side < 0 ? x - r < L0 + e.d : x + r > R0 - e.d)) return true; break;
      case 'laser': M.cycle(e, t, T); if (T[0] === 2 && seg(x, y, L0, e.y0, R0, e.y1) < r + 2.5) return true; break;
      case 'flame': { M.cycle(e, t, T); if (T[0] === 2) { const x0 = e.side < 0 ? L0 : R0 - e.len, x1 = x0 + e.len; if (x > x0 - r && x < x1 + r && Math.abs(y - e.y) < e.h / 2 + r) return true; } break; }
      case 'glass': if (!e.broken && x > e.x0 - 4 && x < e.x1 + 4 && Math.abs(y - e.y) < r + 5 && s.vy > -175 && !s.th) { if (s.py > e.y) { s.vy = 70; s.y = e.y + r + 5; } else { s.vy = -90; } } break;
      case 'icicle': if (e.state === 1 || e.state === 2) { const dt = Math.max(0, t - t0 - (e.state === 1 ? e.timer : 0)), fy = e.fy + e.vy * dt + 575 * dt * dt; if (Math.abs(x - e.x) < r + 4 && y > e.y + fy - r && y < e.y + fy + e.len + r) return true; } else if (e.state === 0 && Math.abs(x - e.x) < r + 4 && y < e.y + e.len + r && y > e.y - r) return true; break;
    }
  }
  for (const h of w.haz) {
    const q = h.t + t - t0; if (h.k === 'slab') { const hy = h.y + h.v * (t - t0); if (rect(x, y, L0, hy - h.h / 2, h.x - h.w / 2, hy + h.h / 2, r) || rect(x, y, h.x + h.w / 2, hy - h.h / 2, R0, hy + h.h / 2, r)) return true; }
    else if (q > h.warn - 0.02 && q < h.warn + h.live && Math.abs(x - h.x) < h.w / 2 - (h.k === 'vine' ? 6 : 8) + r) return true;
  }
  for (const k of rockets) {
    let dt = t - t0; const left = k.st < 2 ? k.warn - k.t : 0; if (dt < left) continue; dt -= left;
    const rx = k.x - k.side * k.v * dt; if (Math.abs(y - k.y) < r + 6 && Math.abs(x - rx) < r + 12) return true;
  }
  return false;
}
const ACT = [[1, -1], [1, 1], [1, 0], [0, 0], [2, -1], [2, 1], [2, 0]]; /* tür: 0 bırak 1 tut 2 dokun */
function roll(w, near, s, a, dur, t, r, t0) {
  const dt = 1 / 60; const n = Math.round(dur / dt); const kind = a[0], dir = a[1];
  const n0 = s.hd, vx0 = s.vx, vy0 = s.vy; s = { x: s.x, y: s.y, py: s.y, vx: s.vx, vy: s.vy, th: s.th, hd: s.hd };
  if (kind === 2 || (kind === 1 && s.hd !== dir)) { s.vx = dir === 0 ? s.vx * 0.45 : s.vx * 0.22 + dir * P.FLAP_VX; s.vy = Math.min(s.vy, 0) * 0.12 + (dir === 0 ? P.SURGE_FLAP_VY : P.FLAP_VY); }
  if (w.rushOn) { s.vx = kind === 2 || (kind === 1 && n0 !== dir) ? (dir === 0 ? vx0 * 0.2 : vx0 * 0.25 + dir * 205) : vx0; s.vy = vy0; }
  s.hd = kind === 1 ? dir : null;
  for (let i = 0; i < n; i++) {
    t += dt; s.py = s.y; const on = kind === 1 && (s.th || i * dt > 0.08);
    let ax = 0, ay = s.vy > 0 ? (s.vy < 95 && !on ? 700 : 1220) : (s.vy > -95 && !on ? 700 : 1060);
    if (on) { if (dir === 0) ay -= 2260; else { ay -= 1870; ax = dir * 765; } }
    for (const e of near) {
      if (e.t === 'updraft') { if (Math.abs(s.x - e.x) < e.w / 2 && s.y > e.y0 && s.y < e.y1) ay -= e.force; }
      else if (e.t === 'wind') { if (s.y > e.y0 && s.y < e.y1) ax += e.dir * e.force; }
      else if (e.t === 'repulsor') { const dx = s.x - e.x, dy = s.y - e.y, d = Math.hypot(dx, dy) || 1; if (d < e.R) { const f = e.sign * e.force * (1 - d / e.R); ax += dx / d * f; ay += dy / d * f * 0.7; } }
    }
    s.th = on; if (w.rushOn) { ay = 0; ax = kind === 1 ? dir * 956 : 0; s.vy = H.damp(s.vy, -w.rushV, 7, dt); }
    s.vx = H.clamp((s.vx + ax * dt) * Math.exp(-(on && dir === 0 ? 7.4 : 2.55) * dt), -320, 320); s.vy = H.clamp(s.vy + ay * dt, dir === 0 && on ? -565 : -465, 515);
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.x < L0 + 10.2) { s.x = L0 + 10.2; s.vx *= -0.48; } if (s.x > R0 - 10.2) { s.x = R0 - 10.2; s.vx *= -0.48; }
    if (s.y > -10.2) { s.y = -10.2; s.vy = 0; }
    if (lethal(w, near, s, t, r, w.rockets, t0)) return null;
    if (w.pursuitOn && s.y > w.pursuitY - w.level.pursuitSpd * 1.45 * (w.pursuitK === 'lava' && w.sgT < 0.9 ? 2.3 : 1) * (t - t0) - 24) return null;
  }
  return s;
}
function targetX(w, y) { const b = w.level.bands; for (let i = 0; i < b.length; i++) if (b[i].y < y + 6) return b[i]; return null; }
function plan(w, r, W, depth, segT) {
  const pl = w.pl, t0 = w.time;
  const near = w.level.ents.filter(e => e.top < pl.y + 260 && e.bot > pl.y - 700);
  let beam = [{ s: { x: pl.x, y: pl.y, vx: pl.vx, vy: pl.vy, th: pl.thrust > 0.6, hd: w.hold }, a: null, v: 0 }], best = null;
  for (let d = 0; d < depth; d++) {
    const nx = [];
    for (const n of beam) for (const a of ACT) {
      const s = roll(w, near, n.s, a, segT, t0 + d * segT, r, t0); if (!s) continue;
      const b = targetX(w, s.y); let v = -s.y; if (b) v -= Math.max(0, Math.abs(s.x - M.passX(b, t0 + (d + 1) * segT)) - 12) * (Math.abs(s.y - b.y) < 150 ? 1.15 : 0.35);
      nx.push({ s, a: n.a || a, v });
    }
    if (!nx.length) break;
    nx.sort((p, q) => q.v - p.v);
    const cells = {}; beam = [];
    for (const n of nx) { const k = ((n.s.x / 14) | 0) + ':' + ((n.s.y / 14) | 0) + ':' + ((n.s.vy / 160) | 0); if (cells[k]) continue; cells[k] = 1; beam.push(n); if (beam.length >= W) break; }
    best = beam[0];
  }
  return best ? best.a : [2, 0];
}
/* Bölümü oynatır. margin: vuruş alanına eklenen güvenlik payı (px). */
function play(w, o) {
  o = Object.assign({ margin: 3, maxT: 120, W: 14, depth: 5, seg: 0.16 }, o);
  const dt = P.FIXED_DT; let next = 0, clock = 0;
  w.tap(0);
  while (w.state === 'play' && clock < o.maxT) {
    if (clock >= next) {
      next = clock + o.seg;
      let a = plan(w, P.HITBOX_R + o.margin, o.W, o.depth, o.seg);
      if (a[0] === 0) w.release(); else if (a[0] === 2) { w.tap(a[1]); w.release(); } else if (w.hold !== a[1]) w.tap(a[1]);
    }
    w.step(dt); clock += dt; if (o.onStep) o.onStep(w, clock);
  }
  return { state: w.state, time: clock, cause: w.cause };
}
module.exports = { play, plan };
