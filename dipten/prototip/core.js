/* DIPTEN fizik çekirdeği. Çizim, ses, DOM yok: aynı dosyayı hem oyun hem ölçüm botu kullanır.
   Birim: u (kuyu genişliği 8u), y yukarı artar, sabit adım 120 Hz.
   Girdi: { h: parmak basılı mı, tx: parmağın gösterdiği x }. Karakter hep parmağın olduğu sütuna gider. */
(function (root) {
  const W = 8, R = 0.46;
  const P = {
    DT: 1 / 120, W, R,
    FLAP: 5.6,                      // dokunuş: düşüşü siler, hep aynı zıplama (Flappy)
    JET_A: 26, JET_V: 6.8,          // basılı tutunca kalkış ivmesi ve tavan hız (Jetpack)
    G: 18, G_CUT: 22, APEX_V: 1.4, APEX_G: 0.6, VMIN: -8.8,
    STEER_K: 11, STEER_V: 10.5, STEER_A: 90, // parmağa gidiş: yakınken yumuşar, uzakken hızlanır
    TANK: 1.3, REFILL: 0.95, REST: 3.5, FLAP_COST: 0.05, RELIGHT: 0.12,
    HURT: 0.3, NEAR: 0.36, DROP: 5.4, FALL: 1.2,
    LAMP_W: 0.75, LAMP_H: 2.7,      // alev bu kadar altındaki feneri yakar
  };

  const tau = 2 * Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  function hazardPos(h, t) {
    const a = Math.sin(tau * t / (h.T || 1) + (h.ph || 0));
    if (h.k === 'sarkac') { const q = h.A * a; return { x: h.x + Math.sin(q) * h.len, y: h.y - Math.cos(q) * h.len, a: q }; }
    if (h.k === 'mayin' && h.T) return { x: h.x + (h.mx || 0) * a, y: h.y + (h.my || 0) * a };
    return h;
  }
  const spin = (h, t) => tau * t / h.T + (h.ph || 0);
  function wireState(h, t) { const q = (((t / h.T + (h.ph || 0)) % 1) + 1) % 1; return q >= .55 ? 2 : q >= .3 ? 1 : 0; } // 0 kapalı 1 uyarı 2 çarpar
  const segD = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, u = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(px - ax - u * dx, py - ay - u * dy); };
  function hazardDist(h, x, y, t) { // yüzeye uzaklık
    if (h.k === 'tel') return wireState(h, t) === 2 ? segD(x, y, h.x0, h.y, h.x1, h.y) - .1 : 9;
    if (h.k === 'diken') return segD(x, y, h.x0 + .12, h.y, h.x1 - .12, h.y) - .16;
    if (h.k === 'cark') { let d = 9; const a = spin(h, t); for (let i = 0; i < h.n; i++) { const q = a + tau * i / h.n; d = Math.min(d, segD(x, y, h.x, h.y, h.x + Math.cos(q) * h.len, h.y + Math.sin(q) * h.len) - .15); } return d; }
    const q = hazardPos(h, t); return Math.hypot(x - q.x, y - q.y) - h.r;
  }

  function newState(lv, at) {
    const x = at ? at.x : 4, y = at ? at.y : R;
    return { t: 0, x, y, vx: 0, vy: 0, tx: x, p: 1, held: false, jet: false, dry: false, ground: !at, cam: at ? at.y - P.DROP : -1.3, dead: null, won: false,
      near: 0, nearIx: -1, got: 0, caps: new Uint8Array(lv.caps.length), lit: 0 };
  }

  function step(s, lv, inp, ev) {
    if (s.dead || s.won) return s;
    const dt = P.DT, h = inp.h, press = h && !s.held; s.t += dt;
    if (inp.tx !== null && inp.tx !== undefined) s.tx = clamp(inp.tx, R, W - R);
    // yatay: parmağa git
    if (!(s.ground && !h)) { const want = clamp((s.tx - s.x) * P.STEER_K, -P.STEER_V, P.STEER_V); s.vx += clamp(want - s.vx, -P.STEER_A * dt, P.STEER_A * dt); } else s.vx *= .85;
    // dikey
    if (press) { if (s.vy < P.FLAP) s.vy = P.FLAP; s.p = Math.max(0, s.p - P.FLAP_COST); s.dry = false; s.ground = false; ev && ev.push('flap'); }
    const was = s.jet; s.jet = h && !s.dry && s.p > 0;
    if (s.jet) { if (s.vy < P.JET_V) s.vy = Math.min(P.JET_V, s.vy + P.JET_A * dt); if (!press) s.p = Math.max(0, s.p - dt / P.TANK); if (s.p === 0) { s.dry = true; ev && ev.push('empty'); } if (!was) ev && ev.push('jet'); }
    else { s.vy -= (s.vy > P.APEX_V ? P.G_CUT : s.vy > -P.APEX_V ? P.G * P.APEX_G : P.G) * dt; if (s.vy < P.VMIN) s.vy = P.VMIN; if (!h) s.p = Math.min(1, s.p + dt * (s.ground ? P.REST : P.REFILL)); }
    s.held = h;
    s.x += s.vx * dt; s.y += s.vy * dt; const g0 = s.ground; s.ground = false;
    if (s.x < R) { if (s.vx < -6) ev && ev.push('wallL'); s.x = R; s.vx = 0; } else if (s.x > W - R) { if (s.vx > 6) ev && ev.push('wallR'); s.x = W - R; s.vx = 0; }
    // taş: daire-kutu; köşeye değince kendiliğinden sıyrılır
    for (const b of lv.solids) {
      if (b.y0 > s.y + 1 || b.y1 < s.y - 1) continue;
      const cx = clamp(s.x, b.x0, b.x1), cy = clamp(s.y, b.y0, b.y1); let nx = s.x - cx, ny = s.y - cy, d = Math.hypot(nx, ny);
      if (d >= R) continue;
      if (d < 1e-6) { const l = s.x - b.x0, r = b.x1 - s.x, u = b.y1 - s.y, o = s.y - b.y0, m = Math.min(b.x0 <= .01 ? 9 : l, b.x1 >= W - .01 ? 9 : r, u, o); nx = m === l ? -1 : m === r ? 1 : 0; ny = nx ? 0 : m === u ? 1 : -1; s.x += nx * (m + R); s.y += ny * (m + R); }
      else { nx /= d; ny /= d; s.x = cx + nx * R; s.y = cy + ny * R; }
      const vn = s.vx * nx + s.vy * ny;
      if (vn < 0) { if (ny < -.8 && s.vy > 3) ev && ev.push('bonk'); else if (ny > .8 && s.vy < -4) ev && ev.push('land'); else if (Math.abs(nx) > .8 && Math.abs(s.vx) > 6) ev && ev.push(nx > 0 ? 'wallL' : 'wallR'); s.vx -= vn * nx; s.vy -= vn * ny; if (s.vy > P.JET_V) s.vy = P.JET_V; if (ny < -.8 && s.vy > -1.5) s.vy = -1.5; }
      if (ny > .8) s.ground = true;
    }
    if (lv.floor !== false && s.y < R) { if (s.vy < -4) ev && ev.push('land'); s.y = R; s.vy = 0; s.ground = true; }
    if (s.ground && s.vy < 0) s.vy = 0;

    for (let i = 0; i < lv.hazards.length; i++) {
      const z = lv.hazards[i]; if (Math.abs(z.y - s.y) > 7) continue;
      const d = hazardDist(z, s.x, s.y, s.t);
      if (d < P.HURT) { s.dead = z.k; ev && ev.push('dead'); return s; }
      if (d < P.HURT + P.NEAR) s.nearIx = i;               // tehlikenin dibinde: henüz ödül yok
      else if (s.nearIx === i) { s.nearIx = -1; s.near++; s.p = Math.min(1, s.p + .3); ev && ev.push('near'); } // sağ çıktı
    }
    for (let i = 0; i < lv.caps.length; i++) { const c = lv.caps[i]; if (!s.caps[i] && Math.abs(c.y - s.y) < .9 && Math.abs(c.x - s.x) < .9) { s.caps = s.caps.slice(); s.caps[i] = 1; s.got++; ev && ev.push('cap' + i); } }
    if (s.jet) for (let i = 0; i < lv.lamps.length; i++) { const c = lv.lamps[i], dy = s.y - c.y; if (!(s.lit & (1 << i)) && dy > .3 && dy < P.LAMP_H && Math.abs(c.x - s.x) < P.LAMP_W) { s.lit |= 1 << i; ev && ev.push('lamp' + i); } }
    if (s.y - P.DROP > s.cam) s.cam = s.y - P.DROP;
    if (s.y < s.cam - P.FALL) { s.dead = 'dusme'; ev && ev.push('dead'); return s; }
    if (s.y > lv.top - 1.15 && Math.abs(s.x - 4) < 1.5 || s.y > lv.top + .6) { s.won = true; ev && ev.push('won'); }
    return s;
  }
  root.GZ = { P, step, newState, hazardPos, hazardDist, wireState, spin, clamp };
})(typeof module !== 'undefined' ? module.exports : window);
