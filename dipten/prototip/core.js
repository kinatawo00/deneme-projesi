/* DIPTEN fizik çekirdeği. Çizim, ses, DOM yok: aynı dosyayı hem oyun hem ölçüm botu kullanır.
   Birim: u (kuyu genişliği 8u). y yukarı doğru artar. Sabit adım: 120 Hz. */
(function (root) {
  const BPM = 112, BEAT = 60 / BPM, W = 8, R = 0.42;
  const P = {
    DT: 1 / 120, BPM, BEAT, W, R,
    CROSS: 2 * BEAT,                 // bir duvardan ötekine tam 2 vuruş
    VX: (W - 2 * R) / (2 * BEAT),    // yatay hız ritimden türer, elle ayarlanmaz
    NARROW: 2 * R + (W - 2 * R) / 2, // dar kuyu: geçiş tam 1 vuruş
    G: 27, APEX_V: 1.6, APEX_G: 0.55, VMIN: -12.5,
    FLAP: 7.4,                       // kısa itiş: hızı SIFIRLAYIP bunu verir (Flappy)
    HOLD_T: 0.12, JET_V: 10.4, JET_A: 62, JET_CUT: 7.0, TANK: 0.6, REFILL: 0.45, REST: 0.6,
    HURT: 0.27, NEAR: 0.38,          // vurulan daire görünen gövdenin yaklaşık yarısı
    LIP: 0.36, BUFFER: 0.1, DROP: 5.9,
  };

  const solid = (x0, x1, y0, y1) => ({ x0, x1, y0, y1, tall: y1 - y0 > 1 });
  const L = {
    ledge: (x0, x1, y) => [solid(x0, x1, y, y + 0.45)],
    gate: (y, gx, gw) => [gx > 0.05 && solid(0, gx, y, y + 0.45), gx + gw < W - 0.05 && solid(gx + gw, W, y, y + 0.45)].filter(Boolean),
    narrow: (side, y0, y1) => [side === 'L' ? solid(P.NARROW, W, y0, y1) : solid(0, W - P.NARROW, y0, y1)],
  };

  function hazardPos(h, t) { // zamanla hareket eden her şey vuruşa kilitli
    if (h.k === 'iron') {
      const a = h.A * Math.sin((2 * Math.PI * t) / (h.beats * BEAT) + (h.ph || 0));
      return { x: h.x + Math.sin(a) * h.len, y: h.y - Math.cos(a) * h.len, a };
    }
    return h;
  }
  function wireState(h, t) { // 0 kapalı, 1 uyarı, 2 çarpıyor
    const n = h.beats, b = (((t / BEAT + (h.ph || 0)) % n) + n) % n;
    return b >= n / 2 ? 2 : b >= n / 2 - 0.75 ? 1 : 0;
  }

  function newState() {
    return { t: 0, x: R, y: R, dir: 1, vy: 0, p: 1, held: false, heldT: 0, jet: false, ground: true,
      cam: -1.2, dead: null, won: false, near: 0, caps: 0, got: 0, lip: false, nearIx: -1 };
  }

  /* inp: held bu adımda parmak ekranda mı. Kenar (press) çekirdekte bulunur. ev: olay dizisi (opsiyonel) */
  function step(s, lv, held, ev) {
    if (s.dead || s.won) return s;
    const dt = P.DT, mode = lv.mode || 'both';
    s.t += dt;
    const press = held && !s.held;
    if (press) s.heldT = 0; else if (held) s.heldT += dt;
    if (press && mode !== 'hold') { s.vy = Math.max(s.vy, P.FLAP); s.ground = false; ev && ev.push('flap'); }
    const wantJet = held && mode !== 'tap' && (mode === 'hold' || s.heldT >= P.HOLD_T);
    const wasJet = s.jet;
    s.jet = wantJet && s.p > 0;
    if (s.jet) {
      s.vy = Math.min(P.JET_V, s.vy + P.JET_A * dt); s.p = Math.max(0, s.p - dt / P.TANK); s.ground = false;
      if (!wasJet) ev && ev.push('jet');
      if (s.p === 0) ev && ev.push('empty');
    } else {
      if (wasJet && s.vy > P.JET_CUT) s.vy = P.JET_CUT;
      if (!s.lip) s.vy -= P.G * (Math.abs(s.vy) < P.APEX_V ? P.APEX_G : 1) * dt;
      if (s.vy < P.VMIN) s.vy = P.VMIN;
    }
    s.held = held;

    const px = s.x, py = s.y;
    s.x += s.dir * P.VX * dt; s.y += s.vy * dt;
    s.ground = false; s.lip = false;
    let hit = null;
    if (s.x > W - R) { s.x = 2 * (W - R) - s.x; hit = 1; } else if (s.x < R) { s.x = 2 * R - s.x; hit = -1; }
    const hw = R * 0.6;
    for (const b of lv.solids) {
      if (b.y0 > s.y + 2 || b.y1 < s.y - 2) continue;
      const below = py + R <= b.y0 + 1e-6, above = py - R >= b.y1 - 1e-6;
      if (b.tall && !below && !above) { // dar kuyunun yan yüzü duvardır
        if (s.y + R * 0.6 > b.y0 && s.y - R * 0.6 < b.y1) {
          if (s.dir > 0 && px <= b.x0 - R + 1e-6 && s.x > b.x0 - R) { s.x = 2 * (b.x0 - R) - s.x; hit = 1; }
          else if (s.dir < 0 && px >= b.x1 + R - 1e-6 && s.x < b.x1 + R) { s.x = 2 * (b.x1 + R) - s.x; hit = -1; }
        }
        continue;
      }
      if (s.x + hw <= b.x0 || s.x - hw >= b.x1) continue;
      if (s.y + R <= b.y0 || s.y - R >= b.y1) continue;
      if (below && s.vy > 0) {
        const left = s.dir > 0 ? b.x1 - (s.x - hw) : (s.x + hw) - b.x0; // kenara kalan yol
        s.y = b.y0 - R;
        if (left < P.LIP) s.lip = true;                    // köşe affı: hız korunur, kenardan sıyrılır
        else { s.vy = -2.2; ev && ev.push('bonk'); }
      } else if (above && s.vy <= 0) {
        if (s.vy < -4) ev && ev.push('land');
        s.y = b.y1 + R; s.vy = 0; s.ground = true; s.p = Math.min(1, s.p + dt * P.REST);
      } else if (s.y > (b.y0 + b.y1) / 2) { s.y = b.y1 + R; if (s.vy < 0) s.vy = 0; }
      else { s.y = b.y0 - R; if (s.vy > 0) s.vy = -1; }
    }
    if (s.y < R) { if (s.vy < -4) ev && ev.push('land'); s.y = R; s.vy = 0; s.ground = true; s.p = Math.min(1, s.p + dt * P.REST); }
    if (hit) { s.dir = -hit; s.p = Math.min(1, s.p + P.REFILL); ev && ev.push(hit > 0 ? 'wallR' : 'wallL'); }

    for (let i = 0; i < lv.hazards.length; i++) {
      const h = lv.hazards[i];
      if (Math.abs(h.y - s.y) > 6) continue;
      let d;
      if (h.k === 'wire') {
        if (wireState(h, s.t) !== 2) { if (s.nearIx === i) s.nearIx = -1; continue; }
        const cx = Math.max(h.x0, Math.min(h.x1, s.x)); d = Math.hypot(s.x - cx, s.y - h.y) - 0.1;
      } else { const q = hazardPos(h, s.t); d = Math.hypot(s.x - q.x, s.y - q.y) - h.r; }
      if (d < P.HURT) { s.dead = h.k; ev && ev.push('dead'); return s; }
if (d < P.HURT + P.NEAR) s.nearIx = i;               // yakın bölgede: henüz ödül yok
      else if (s.nearIx === i) { s.nearIx = -1; s.near++; s.p = Math.min(1, s.p + 0.25); ev && ev.push('near'); } // sağ çıktı
    }
    for (let i = 0; i < lv.caps.length; i++) {
      const c = lv.caps[i];
      if (Math.abs(c.y - s.y) < 0.85 && Math.abs(c.x - s.x) < 0.85 && !(s.caps & (1 << i))) { s.caps |= 1 << i; s.got++; ev && ev.push('cap' + i); }
    }
    if (s.y - P.DROP > s.cam) s.cam = s.y - P.DROP;
    if (s.y < s.cam - 0.9) { s.dead = 'fall'; ev && ev.push('dead'); }
    if (s.y > lv.top) { s.won = true; ev && ev.push('won'); }
    return s;
  }

  /* Deneme bölümü: her oda bir öncekinin öğrettiğini sınar */
  const lv = (() => {
    const s = [], h = [], c = [], cap = (x, y) => c.push({ x, y });
    cap(4, 3.2); cap(6.4, 4.6);
    s.push(...L.gate(7.5, 3.2, 4.8)); cap(5.4, 9.2);
    s.push(...L.gate(13, 0, 4.4)); cap(2.0, 14.6);
    s.push(...L.gate(18.5, 2.4, 3.4)); cap(4.1, 20.2);
    h.push({ k: 'cactus', x: 1.1, y: 24.6, r: 0.55 }); s.push(...L.ledge(0, 2.0, 23.6));
    h.push({ k: 'cactus', x: 6.9, y: 29.6, r: 0.55 }); s.push(...L.ledge(5.6, 8, 28.6)); cap(2.0, 29.2);
    s.push(...L.gate(34.5, 4.6, 3.4)); cap(6.3, 36);
    h.push({ k: 'iron', x: 4, y: 45.4, len: 3.6, A: 0.7, beats: 4, ph: 3.14, r: 0.5 }); cap(4, 44.4);
    s.push(...L.gate(49.5, 0, 3.2));
    s.push(...L.narrow('L', 53, 66)); cap(2.2, 56); cap(2.2, 60); cap(2.2, 64);
    s.push(...L.gate(71, 3.0, 3.2));
    h.push({ k: 'wire', x0: 0.2, x1: 7.8, y: 76.5, beats: 4 }); cap(4, 78.4);
    h.push({ k: 'wire', x0: 0.2, x1: 7.8, y: 81.5, beats: 4, ph: 2 });
    s.push(...L.gate(86.5, 4.8, 3.2)); h.push({ k: 'cactus', x: 1.6, y: 87.5, r: 0.55 });
    h.push({ k: 'iron', x: 4, y: 97, len: 3.8, A: 0.7, beats: 4, ph: 2.35, r: 0.5 }); cap(1.6, 95);
    s.push(...L.gate(101, 2.6, 2.8)); cap(4, 102.6);
    return { solids: s, hazards: h, caps: c, top: 108 };
  })();

  root.GZ = { P, L, solid, step, newState, hazardPos, wireState, level: lv };
})(typeof module !== 'undefined' ? module.exports : window);
