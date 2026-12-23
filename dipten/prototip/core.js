/* DIPTEN fizik çekirdeği. Çizim, ses, DOM yok: aynı dosyayı hem oyun hem ölçüm botu kullanır.
   Birim: u (kuyu genişliği 8u), y yukarı artar, sabit adım 120 Hz.
   Girdi: { h: parmak basılı mı, tx: parmağın gösterdiği x }. Karakter hep parmağın olduğu sütuna gider. */
(function (root) {
  const W = 8, R = 0.46;
  const P = {
    DT: 1 / 120, W, R,
    FLAP: 5.8, BURST: .11,          // dokunuş: düşüşü siler, BURST süresince sabit hız. Parmak 40 ms de kalsa 110 ms de, zıplama aynı boyda
    JET_A: 26, JET_V: 6.8,          // basılı tutunca BURST biter bitmez başlar: hız 5.8 -> 6.8, arada çukur yok
    G: 23, G_CUT: 26, APEX_V: 1.4, APEX_G: .65, VMIN: -9.2,
    STEER_K: 20, STEER_V: 13, STEER_A: 180, // parmağa gidiş: yakında üstel, uzakta sabit yavaşlama eğrisi; taşma olmaz
    STEER_YER: 7,                   // yerde/rafta yürüme hızı
    KOSE: .38, KOSE_T: .2,          // raf köşesi bu kadar kıl payıysa ve bu süre içinde değecekse kahraman kenardan sıyrılır
    TANK: 1.55, REFILL: 2.8, REST: 3.5, FLAP_COST: 0.18, ZAYIF: .5, DOLUM: .13, LOW: .32,  // tank FLAP_COST'tan azsa dokunuş zayıflar, bomboşken FLAP * ZAYIF; LOW: bitmeden ~0,5 sn önce 'low' olayı Basılı tutma, ilk dokunuşun payı düşünce tam depodan 1,3 sn sürer
    HURT: 0.3, NEAR: 0.36, DROP: 7, FALL: 1.2,   // DROP: kahraman ekran altından en çok bu kadar yukarıda; başparmağın üstünde kalsın
    LAMP_W: 0.75, LAMP_H: 2.7,      // alev bu kadar altındaki feneri yakar
    HAVA_A: 40, KIR: [0, 6.4, 8.2], KIR_KAL: .62,    // hava akımı ivmesi; tahtayı kıran hız: ince, demir kuşaklı
    KAPAK_H: .12, KAPAK_M: .3, KAPAK_MAX: 1.52,
    KOVA_M: .7, ALEV: 3.2,          // alevin itiş menzili
    DAL_K: 110, DAL_C: 3.5, FIRLAT: 10, FIRLAT_EK: 2.5, FIRLAT_T: .15, // dal: fırlatma hızı, esnedikçe eki, yerçekimsiz süresi
  };

  const tau = 2 * Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  function hazardPos(h, t, o = { x: 0, y: 0, a: 0 }) { // o verilirse üstüne yazar, nesne üretmez
    const a = Math.sin(tau * t / (h.T || 1) + (h.ph || 0)); o.a = 0;
    if (h.k === 'sarkac') { const q = h.A * a; o.x = h.x + Math.sin(q) * h.len; o.y = h.y - Math.cos(q) * h.len; o.a = q; }
    else if (h.k === 'mayin' && h.T) { o.x = h.x + (h.mx || 0) * a; o.y = h.y + (h.my || 0) * a; }
    else { o.x = h.x; o.y = h.y; }
    return o;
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

  /* --- Etkileşimli öğeler ---
     lv.solids {.., kir: 1 ince | 2 demir kuşaklı, ki: sıra}   alttan KIR[kir] hızıyla çarpınca kırılır; s.kirik[ki] = 1
     lv.hava   [{x0,x1,y0,y1,v,T?,ph?}]                        dikey akım; içinde yerçekimi yerine v'ye ivmelenir
     lv.su     {y0,v,ara,bas,ivme?,vmax?}                      yükselen su; s.su. ivme: her birimde hıza eklenen (dipsiz kip), vmax: tavan (5)
     lv.props  [{k,...}] durumları s.dyn içinde, öğe başına 4 sayı:
       kapak {x,y,len,yon}            menteşeli, yon +1 sağa -1 sola   dyn: açı (0 kapalı, yukarı artar), açısal hız, son çarpma anı
       kova  {x,y,len,r,kirmizi?,a0?} asılı; gövde ve alev iter        dyn: açı, açısal hız, son çarpma anı, yol veriyor mu
       dal   {yan,w,y}                duvardan çıkan esnek dal, y: üst  dyn: uçtaki çökme (aşağı +), hızı, üstünde mi            */
  const kapakUc = (p, a) => ({ x: p.x + (p.yon || 1) * Math.cos(a) * p.len, y: p.y + Math.sin(a) * p.len });
  const kovaPos = (p, a) => ({ x: p.x + Math.sin(a) * p.len, y: p.y - Math.cos(a) * p.len, a });
  const dalU = (p, x) => (p.yan === 'sag' ? W - x : x) / p.w;
  const dalY = (p, d, x) => { const u = clamp(dalU(p, x), 0, 1); return p.y - d * u * u; };
  function havaDurum(h, t) { if (!h.T) return 2; const q = (((t / h.T + (h.ph || 0)) % 1) + 1) % 1; return q >= .5 ? 2 : q >= .35 ? 1 : 0; } // 0 kapalı 1 uyarı 2 açık
  function propDist(p, i, s) { if (p.k !== 'kova' || !p.kirmizi) return 9; const q = kovaPos(p, s.dyn[i * 4]); return Math.hypot(s.x - q.x, s.y - q.y) - p.r; }

  function newState(lv, at) {
    const x = at ? at.x : 4, y = at ? at.y : R, n = lv.props ? lv.props.length : 0, dyn = new Float64Array(n * 4);
    for (let i = 0; i < n; i++) if (lv.props[i].k === 'kova') dyn[i * 4] = lv.props[i].a0 || 0;
    return { t: 0, x, y, vx: 0, vy: 0, tx: x, p: 1, held: false, jet: false, dry: false, burst: 0, bos: 9, ground: !at, cam: at ? at.y - P.DROP : -1.3, dead: null, won: false,
      near: 0, nearIx: -1, got: 0, caps: new Uint8Array(lv.caps.length), lit: 0, dyn, kirik: at && at.kirik ? at.kirik.slice() : new Uint8Array(lv.nkir || 0), hava: -1, su: lv.su ? (at ? at.y - 6 : lv.su.y0) : -99, suAc: !!at };
  }

  // Raf köşesinde affetme: parmak rafın ucunu kıl payı içeride (ya da gövde yarıçapı kadar dışarıda) gösteriyorsa kahraman kenarın dışından geçer.
  function hedef(s, lv) {
    let x = s.tx; if (s.vy < .5 && !s.jet) return x; const ust = s.y + R + Math.max(.3, s.vy * P.KOSE_T);
    for (const b of lv.solids) {
      if (b.y0 > ust || b.y1 < s.y || b.kir && s.kirik[b.ki]) continue;
      if (b.x1 < W - 2 * R && x > b.x1 - P.KOSE && x < b.x1 + R + .02 && s.x > b.x1 - P.KOSE - .3) x = b.x1 + R + .02;
      else if (b.x0 > 2 * R && x < b.x0 + P.KOSE && x > b.x0 - R - .02 && s.x < b.x0 + P.KOSE + .3) x = b.x0 - R - .02;
    }
    return x;
  }
  // Tek serbestlikli cisimle (menteşe, sarkaç) temas: jd = cismin açısı artınca temas noktasının n yönündeki hareketi.
  function temas(s, d, j, nx, ny, pen, jd, I, lo, hi) {
    const a = d[j], blok = jd > 0 ? a <= lo + 1e-6 : a >= hi - .03, w = blok ? 0 : jd * jd / I, l = pen / (1 + w);
    s.x += nx * l; s.y += ny * l; if (w) d[j] = clamp(a - jd * l / I, lo, hi);
    const vr = s.vx * nx + s.vy * ny - (blok ? 0 : d[j + 1] * jd); if (vr >= 0) return 0;
    const q = -vr / (1 + w), v0 = s.vy; s.vx += nx * q; s.vy = clamp(s.vy + ny * q, Math.min(v0, -3), Math.max(v0, 0)); if (w) d[j + 1] -= jd * q / I; return -vr;
  }
  function kutu(s, b, ev) { // daire-kutu
    if (b.y0 > s.y + 1 || b.y1 < s.y - 1 || b.kir && s.kirik[b.ki]) return;
    const cx = clamp(s.x, b.x0, b.x1), cy = clamp(s.y, b.y0, b.y1); let nx = s.x - cx, ny = s.y - cy, d = Math.hypot(nx, ny), px = s.x, py = s.y;
    if (d >= R) return;
    if (d < 1e-6) { const l = s.x - b.x0, r = b.x1 - s.x, u = b.y1 - s.y, o = s.y - b.y0, m = Math.min(b.x0 <= .01 ? 9 : l, b.x1 >= W - .01 ? 9 : r, u, o); nx = m === l ? -1 : m === r ? 1 : 0; ny = nx ? 0 : m === u ? 1 : -1; px += nx * (m + R); py += ny * (m + R); }
    else { nx /= d; ny /= d; px = cx + nx * R; py = cy + ny * R; }
    if (b.kir && ny < -.3 && s.vy >= P.KIR[b.kir]) { s.kirik = s.kirik.slice(); s.kirik[b.ki] = 1; s.vy *= P.KIR_KAL; s.burst = 0; ev && ev.push('kir' + b.ki); return; } // kırıp geçer: konum düzeltilmez
    s.x = px; s.y = py; const vn = s.vx * nx + s.vy * ny;
    if (vn < 0) {
      if (ny < -.8 && s.vy > 3) ev && ev.push('bonk'); else if (ny > .8 && s.vy < -4) ev && ev.push('land'); else if (Math.abs(nx) > .8 && Math.abs(s.vx) > 6) ev && ev.push(nx > 0 ? 'wallL' : 'wallR');
      const v0 = s.vy; s.vx -= vn * nx; s.vy -= vn * ny; s.vy = clamp(s.vy, Math.min(v0, 0), Math.max(v0, 0)); // köşeye yandan vurmak yükseltmez, aşağı fırlatmaz
      if (ny < -.8) { s.burst = 0; if (!s.jet) s.vy = Math.min(s.vy, 0); } // tavanda itiyorsa yüzeye yaslanıp kayar, zıplayıp durmaz
    }
    if (ny > .8) s.ground = true;
  }
  function props(s, lv, ev, dt, firlat) {
    const d = s.dyn = s.dyn.slice(); // kopya: {...s} ile alınan önceki durum bozulmaz
    for (let i = 0; i < lv.props.length; i++) {
      const p = lv.props[i], j = i * 4; if (Math.abs(p.y - s.y) > 16) continue;
      if (p.k === 'kapak') {
        const I = P.KAPAK_M * p.len * p.len / 3, yon = p.yon || 1; d[j + 1] += (-1.5 * P.G / p.len * Math.cos(Math.min(1.3, d[j])) - 1.5 * d[j + 1]) * dt; d[j] += d[j + 1] * dt;
        if (d[j] < 0) { if (d[j + 1] < -2 && ev) ev.push('kapan' + i); d[j] = 0; d[j + 1] = d[j + 1] < -2 ? -.25 * d[j + 1] : 0; } else if (d[j] > P.KAPAK_MAX) { d[j] = P.KAPAK_MAX; d[j + 1] = 0; }
        const c = Math.cos(d[j]) * yon, q = Math.sin(d[j]), r = clamp((s.x - p.x) * c + (s.y - p.y) * q, 0, p.len); let nx = s.x - p.x - c * r, ny = s.y - p.y - q * r; const l = Math.hypot(nx, ny), pen = R + P.KAPAK_H - l;
        if (pen > 0 && l > 1e-6) { nx /= l; ny /= l; const h = temas(s, d, j, nx, ny, pen, nx * -q * yon * r + ny * Math.abs(c) * r, I, 0, P.KAPAK_MAX); if (h > 3 && s.t - d[j + 2] > .3) ev && ev.push('kapak' + i); if (h > 0) d[j + 2] = s.t; if (ny > .8 && d[j] < .03) s.ground = true; }
      } else if (p.k === 'kova') {
        let al = -P.G / p.len * Math.sin(d[j]) - .35 * d[j + 1]; const q = kovaPos(p, d[j]), dy = s.y - q.y, dx = q.x - s.x;
        if (s.jet && dy > .3 && dy < P.ALEV + p.r && Math.abs(dx) < .95 + p.r) { const g = 1 - (dy - .3) / (P.ALEV + p.r); al += (Math.cos(d[j]) * (dx < 0 ? -1 : 1) * 26 - Math.sin(d[j]) * 20) * g / (p.len * P.KOVA_M); }
        d[j + 1] = clamp(d[j + 1] + al * dt, -6, 6); d[j] += d[j + 1] * dt; if (Math.abs(d[j]) > 1.4) { d[j] = clamp(d[j], -1.4, 1.4); d[j + 1] *= -.3; }
        if (!p.kirmizi) { const b = kovaPos(p, d[j]); let nx = s.x - b.x, ny = s.y - b.y; const l = Math.hypot(nx, ny), pen = R + p.r - l; if (Math.abs(d[j]) > 1.25) d[j + 3] = 1; else if (pen <= 0) d[j + 3] = 0; if (pen > 0 && l > 1e-6 && !d[j + 3]) { // en uca savrulan kova yol verir, kahramanı kıstırmaz
          nx /= l; ny /= l; const h = temas(s, d, j, nx, ny, Math.min(pen, .08), (nx * Math.cos(d[j]) + ny * Math.sin(d[j])) * p.len, P.KOVA_M * p.len * p.len, -1.4, 1.4); if (h > 2 && s.t - d[j + 2] > .25) ev && ev.push('kova' + i); if (h > 0) d[j + 2] = s.t; } }
      } else if (p.k === 'dal') {
        const u = dalU(p, s.x), uu = Math.max(.15, u * u), ayak = s.y - R;
        if (u > 1.12) d[j + 2] = 0;
        else if (d[j + 2]) { if (firlat || ayak > p.y && s.vy > 0) { d[j + 2] = 0; if (firlat || s.vy > 3.5) ev && ev.push('firlat' + i); d[j + 1] = -s.vy * .9; } }
        else if (s.vy < 0) { const y = dalY(p, d[j], s.x); if (ayak <= y && ayak - s.vy * dt * 2 + .04 >= y - Math.max(0, d[j + 1]) * dt) { d[j + 2] = 1; ev && ev.push('dal' + i); } }
        else if (s.vy > 2 && Math.abs(s.y - p.y) < .2 && d[j] > -.1) d[j + 1] = -s.vy * .5;   // alttan geçerken yalnız kıpırdar
        if (d[j + 2]) { d[j] = (p.y - ayak) / uu; d[j + 1] = -s.vy / uu; s.vy += (P.DAL_K / uu * (p.y - ayak) - P.DAL_C * s.vy) * dt; s.vy = Math.min(s.vy, P.FIRLAT + P.FIRLAT_EK); s.ground = true; }
        else { d[j + 1] += (-420 * d[j] - 5 * d[j + 1]) * dt; d[j] = clamp(d[j] + d[j + 1] * dt, -.8, 1.2); }
      }
    }
  }
  const dalda = (s, lv) => { for (let i = 0; i < lv.props.length; i++) if (lv.props[i].k === 'dal' && s.dyn[i * 4 + 2]) return lv.props[i]; return null; };

  function step(s, lv, inp, ev) {
    if (s.dead || s.won) return s;
    const dt = P.DT, h = !!inp.h, press = h && !s.held, np = lv.props ? lv.props.length : 0, dal = np ? dalda(s, lv) : null; let firlat = false; s.t += dt;
    if (inp.tx === +inp.tx) s.tx = clamp(inp.tx, R, W - R);   // null, undefined ve NaN: hedef değişmez
    let hv = null; if (lv.hava) { const o = s.hava; s.hava = -1; for (let i = 0; i < lv.hava.length; i++) { const a = lv.hava[i]; if (s.x > a.x0 && s.x < a.x1 && s.y > a.y0 && s.y < a.y1 && havaDurum(a, s.t) === 2) { hv = a; s.hava = i; if (o !== i) ev && ev.push('hava' + i); break; } } }
    // yatay: her an parmağın sütununa. Uzakta v = sqrt(2a(d - d0/2)), yakında v = K d; ikisi d0'da teğet
    { const e = hedef(s, lv) - s.x, m = Math.abs(e), a = P.STEER_A * .85, d0 = a / P.STEER_K / P.STEER_K, v = Math.min(m < d0 ? m * P.STEER_K : Math.sqrt(2 * a * (m - d0 / 2)), s.ground && !h ? P.STEER_YER : P.STEER_V), want = e < 0 ? -v : v; s.vx += clamp(want - s.vx, -P.STEER_A * dt, P.STEER_A * dt); }
    // dikey
    if (press) {
      if (dal) { firlat = true; s.vy = Math.max(s.vy, P.FIRLAT + P.FIRLAT_EK * clamp((dal.y - s.y + R) / .5, 0, 1)); s.burst = P.FIRLAT_T; }
      else { const v = P.FLAP * (P.ZAYIF + (1 - P.ZAYIF) * Math.min(1, s.p / P.FLAP_COST)); if (s.vy < v) { s.vy = v; s.burst = P.BURST; } } const p0 = s.p; s.p = Math.max(0, p0 - P.FLAP_COST); s.dry = s.p === 0; s.ground = false;
      if (ev) { ev.push('flap'); if (s.dry && p0 > 0) ev.push('empty'); else if (p0 > P.LOW && s.p <= P.LOW) ev.push('low'); }
    }
    if (h) s.bos = 0; const was = s.jet, bu = s.burst > 0, v = hv ? hv.v : 0; s.jet = h && !s.dry && s.p > 0; if (bu) s.burst -= dt;
    if (s.jet) {
      if (v > 0) s.p = Math.min(1, s.p + dt * P.REFILL); else if (!press) { const p0 = s.p; s.p = Math.max(0, s.p - dt / P.TANK); if (p0 > P.LOW && s.p <= P.LOW) ev && ev.push('low'); }
      if (s.p === 0) { s.dry = true; ev && ev.push('empty'); } if (!was) ev && ev.push('jet');
    } else if (h && (s.ground || v > 0)) { s.p = Math.min(1, s.p + dt * (s.ground ? P.REST : P.REFILL)); s.dry = s.p < .5; } // yerde parmağını kaldırmayan da donup kalmaz: yarı dolunca kendisi ateşler
    else if (!h && s.bos < P.DOLUM && !s.ground && v <= 0) s.bos += dt; else if (!h) s.p = Math.min(1, s.p + dt * (s.ground ? P.REST : P.REFILL));
    if (v > 0) s.vy = s.vy < v ? Math.min(v, s.vy + P.HAVA_A * dt) : Math.max(v, s.vy - P.G_CUT * dt);
    else {
      const tavan = v < 0 ? Math.max(.8, P.JET_V + v * 1.15) : P.JET_V;
      if (s.jet && s.vy <= tavan) { if (!bu) s.vy = Math.min(tavan, s.vy + P.JET_A * dt); }
      else if (s.jet && !bu) s.vy = Math.max(tavan, s.vy - (v < 0 ? P.HAVA_A : P.G_CUT) * dt);
      else if (!bu) { s.vy -= (v < 0 && s.vy > v ? P.HAVA_A : s.vy > P.APEX_V ? P.G_CUT : s.vy > -P.APEX_V ? P.G * P.APEX_G : P.G) * dt; if (s.vy < P.VMIN) s.vy = P.VMIN; }
    }
    s.held = h; s.x += s.vx * dt; s.y += s.vy * dt; s.ground = false;
    if (np) props(s, lv, ev, dt, firlat);
    for (const b of lv.solids) kutu(s, b, ev);
    if (s.x < R) { if (s.vx < -6) ev && ev.push('wallL'); s.x = R; s.vx = 0; } else if (s.x > W - R) { if (s.vx > 6) ev && ev.push('wallR'); s.x = W - R; s.vx = 0; }
    if (lv.floor !== false && s.y < R) { if (s.vy < -4) ev && ev.push('land'); s.y = R; s.vy = 0; s.ground = true; }
    if (s.ground && s.vy < 0 && !(np && dalda(s, lv))) s.vy = 0;

    const nh = lv.hazards.length;
    for (let i = 0; i < nh + np; i++) {
      let k, d; if (i < nh) { const z = lv.hazards[i]; if (Math.abs(z.y - s.y) > 7) continue; k = z.k; d = hazardDist(z, s.x, s.y, s.t); } else { k = 'gulle'; d = propDist(lv.props[i - nh], i - nh, s); }
      if (d < P.HURT) { s.dead = k; ev && ev.push('dead'); return s; }
      if (d < P.HURT + P.NEAR) s.nearIx = i;               // tehlikenin dibinde: henüz ödül yok
      else if (s.nearIx === i) { s.nearIx = -1; s.near++; s.p = Math.min(1, s.p + .3); ev && ev.push('near'); } // sağ çıktı
    }
    if (lv.su) { if (!s.suAc && s.y > lv.su.bas) { s.suAc = true; ev && ev.push('su'); } if (s.suAc) s.su = Math.max(s.su + Math.min(lv.su.vmax || 5, lv.su.v + (lv.su.ivme || 0) * Math.max(0, s.su - lv.su.y0)) * dt, s.y - lv.su.ara); if (s.y - .3 < s.su) { s.dead = 'su'; ev && ev.push('dead'); return s; } }
    for (let i = 0; i < lv.caps.length; i++) { const c = lv.caps[i]; if (!s.caps[i] && Math.abs(c.y - s.y) < .9 && Math.abs(c.x - s.x) < .9) { s.caps = s.caps.slice(); s.caps[i] = 1; s.got++; ev && ev.push('cap' + i); } }
    if (s.jet) for (let i = 0; i < lv.lamps.length; i++) { const c = lv.lamps[i], dy = s.y - c.y; if (!(s.lit & (1 << i)) && dy > .3 && dy < P.LAMP_H && Math.abs(c.x - s.x) < P.LAMP_W) { s.lit |= 1 << i; ev && ev.push('lamp' + i); } }
    if (s.y - P.DROP > s.cam) s.cam = s.y - P.DROP;
    if (s.y < s.cam - P.FALL) { s.dead = 'dusme'; ev && ev.push('dead'); return s; }
    if (s.y > lv.top - 1.15 && Math.abs(s.x - 4) < 1.5 || s.y > lv.top + .6) { s.won = true; ev && ev.push('won'); }
    return s;
  }
  root.GZ = { P, step, newState, hazardPos, hazardDist, wireState, spin, clamp, havaDurum, kapakUc, kovaPos, dalY, propDist };
})(typeof module !== 'undefined' ? module.exports : window);
