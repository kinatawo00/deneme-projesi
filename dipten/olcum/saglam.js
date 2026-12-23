/* Fizik sağlamlık denemesi: rastgele girdiyle NaN, duvara/rafa gömülme, sınır dışı hız, konum sıçraması, belirlenimsizlik, titreme arar.
   node saglam.js [tohum sayısı] [core.js yolu]. Tehlikeler kapalıdır ki kahraman uzun yaşasın; katılar gerçek bölümlerden + rastgele öğeli odalar. */
const path = require('path'), { GZ } = require(process.argv[3] ? path.resolve(process.argv[3]) : '../prototip/core.js'), { BOL } = require('../prototip/bolumler.js'), { P, step, newState } = GZ, N = +process.argv[2] || 40;
const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function oda(r) { const L = { solids: [], hazards: [], caps: [], lamps: [], hava: [], props: [], nkir: 0, top: 80 }; const q = (a, b) => a + r() * (b - a);
  for (let y = 4; y < 76; y += q(3, 5)) { const c = q(1.6, 6.4), g = q(1.6, 3), k = r() * 7 | 0;
    if (c - g / 2 > .3) L.solids.push({ x0: 0, x1: c - g / 2, y0: y, y1: y + .45 }); if (c + g / 2 < 7.7) L.solids.push({ x0: c + g / 2, x1: 8, y0: y, y1: y + .45 });
    if (k === 0) L.solids.push({ x0: Math.max(0, c - g / 2), x1: Math.min(8, c + g / 2), y0: y, y1: y + .3, kir: 1, ki: L.nkir++ });
    if (k === 1) L.props.push({ k: 'kapak', x: Math.max(.02, c - g / 2), y: y + .2, len: g / 2 - .02, yon: 1 }, { k: 'kapak', x: Math.min(7.98, c + g / 2), y: y + .2, len: g / 2 - .02, yon: -1 });
    if (k === 2) L.props.push({ k: 'kova', x: c, y: y + 3.4, len: q(1.5, 3), r: q(.4, .7), a0: q(-.8, .8) });
    if (k === 3) L.props.push({ k: 'dal', yan: r() < .5 ? 'sol' : 'sag', w: q(1.6, 4), y: y + 1.6 });
    if (k === 4) L.hava.push({ x0: c - 1, x1: c + 1, y0: y - 3, y1: y + 2, v: r() < .7 ? 9.5 : -4, T: r() < .5 ? 3 : 0 }); }
  return L; }
const bad = {}, say = (k, x) => { const b = bad[k] = bad[k] || { n: 0, ilk: [] }; b.n++; if (b.ilk.length < 3) b.ilk.push(x); }; let adim = 0, mv = 0, mdx = 0;
for (let q = 0; q < N; q++) for (let li = +(process.env.ODA ?? -4); li < BOL.length; li++) {
  const r = rng(q * 100 + li + 7), src = li < 0 ? oda(r) : BOL[li], lv = { ...src, hazards: [], su: null, top: 1e9 }; let s = newState(lv), z = null, h = false, tx = 4, nx = 0, titre = 0, sv = 0, sx = 0; const iz = li + '/' + q;
  for (let i = 0; i < 6000; i++) {
    if (i >= nx) { h = r() < .62; const k = r(); tx = k < .02 ? NaN : k < .04 ? undefined : k < .06 ? -50 : k < .08 ? 1e9 : r() * 8; nx = i + 2 + (r() * r() * 90 | 0); }
    if (i === 3000) z = { s: { ...s }, c: JSON.stringify(s), g: [] }; const o = { ...s }, ev = [], inp = { h, tx }; step(s, lv, inp, ev); adim++; s.cam = Math.max(-1.3, s.y - P.DROP); s.dead = null; if (z && i < 3240) z.g.push(inp);
    for (const k of ['x', 'y', 'vx', 'vy', 'p', 'tx', 'cam']) if (!Number.isFinite(s[k])) { say('sayı değil: ' + k, iz + '@' + i); s = newState(lv); }
    for (const v of s.dyn || []) if (!Number.isFinite(v)) { say('dyn sayı değil', iz); s = newState(lv); break; }
    if (s.x < P.R - 1e-6 || s.x > P.W - P.R + 1e-6 || s.y < P.R - 1e-6) say('sınır dışı', iz + '@' + i);
    if (Math.abs(s.vx) > 14.5 || s.vy > 13 || s.vy < P.VMIN - 1.5) say('hız', iz + '@' + i + ' ' + s.vx.toFixed(1) + ',' + s.vy.toFixed(1));
    const dk = Math.hypot(s.x - o.x, s.y - o.y); mdx = Math.max(mdx, dk); if (dk > .2) say('konum sıçraması', iz + '@' + i + ' ' + dk.toFixed(2));
    if (!ev.length && !(s.hava >= 0)) { const dv = Math.abs(s.vy - o.vy), dl = (lv.props || []).some((p, k) => p.k === 'dal' && (s.dyn[k * 4 + 2] || o.dyn[k * 4 + 2])); if (!dl && dv > .5 && o.vy > 0 && s.vy > 0 && s.vy - o.vy > .7) say('olaysız dikey hız sıçraması', iz + '@' + i + ' ' + o.vy.toFixed(1) + '->' + s.vy.toFixed(1)); mv = Math.max(mv, dv); }
    for (const b of lv.solids) { if (Math.abs(b.y0 - s.y) > 9 || b.kir && (!s.kirik || s.kirik[b.ki])) continue; const d = Math.hypot(s.x - Math.max(b.x0, Math.min(b.x1, s.x)), s.y - Math.max(b.y0, Math.min(b.y1, s.y))); if (d < P.R - .06) say('katıya gömülü', iz + '@' + i + ' ' + d.toFixed(2)); }
    const yon = v => Math.abs(v) < .002 ? 0 : Math.sign(v), a = yon(s.y - o.y), b = yon(s.x - o.x); titre *= .97; if (a && sv && a !== sv && !ev.includes('flap')) titre++; if (b && sx && b !== sx && h === o.held) titre += .5; if (a) sv = a; if (b) sx = b; if (titre > 6) { say('titreme', iz + '@' + i + ' x' + s.x.toFixed(2) + ' y' + s.y.toFixed(2)); titre = 0; }
    if (z && i === 3239) { const y = JSON.stringify(z.s); if (y !== z.c) say('kopya bozuldu', iz); const w = z.s; for (const e of z.g) { step(w, lv, e); w.cam = Math.max(-1.3, w.y - P.DROP); w.dead = null; } if (Math.abs(w.x - s.x) + Math.abs(w.y - s.y) > 1e-9) say('belirlenimsiz', iz); }
  }
}
// Parmağını hiç kaldırmayan oyuncu, depo kaçla başlarsa başlasın yerde 3 sn'den uzun donup kalmamalı
for (let k = 0; k <= 40; k++) for (const once of [0, 1]) { const lv = { solids: [], hazards: [], caps: [], lamps: [], top: 1e9 }, s = newState(lv); s.p = k / 40; s.held = !!once; let y = s.y, n = 0; for (let i = 0; i < 2400; i++) { step(s, lv, { h: true, tx: 4 }); s.cam = -9; n = Math.abs(s.y - y) < 1e-6 ? n + 1 : 0; y = s.y; if (n > 360) { say('yerde donma', 'p=' + s.p.toFixed(2) + ' baş ' + k / 40 + (once ? ' basılı' : '')); break; } } }
console.log(adim.toLocaleString('tr') + ' adım (' + Math.round(adim * P.DT / 60) + ' oyun dakikası), en büyük adım yolu ' + mdx.toFixed(3) + 'u, olaysız en büyük dikey hız farkı ' + mv.toFixed(2)); console.log(Object.keys(bad).length ? bad : 'KUSUR YOK'); process.exitCode = Object.keys(bad).length ? 1 : 0;
