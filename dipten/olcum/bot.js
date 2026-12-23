/* Ölçüm botu. 1) çöz: ışın araması ile bölümün geçilebildiğini kanıtlar. 2) oyna: önünü kısa görür, eli titrer, geç tepki verir. */
const { GZ } = require('../prototip/core.js'), { BOL } = require('../prototip/bolumler.js'); const { P, step, newState, hazardDist } = GZ;
const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());
const cp = s => ({ ...s }), HOP = 12, TX = [.6, 1.6, 2.6, 4, 5.4, 6.4, 7.4]; // 0,1 sn'lik kararlar
const clear = (lv, s) => { let d = 9; for (const h of lv.hazards) if (Math.abs(h.y - s.y) < 6) d = Math.min(d, hazardDist(h, s.x, s.y, s.t)); return d; };
function search(lv, s0, depth, width, margin) { // en iyi hamle dizisi
  let B = [{ s: s0, c: 0, a: null }]; let best = null;
  for (let k = 0; k < depth; k++) {
    const N = new Map();
    for (const n of B) for (const h of [false, true]) for (const tx of TX) {
      if (Math.abs(tx - n.s.x) > 4.6) continue; const s = cp(n.s); let pen = 0; const inp = { h, tx };
      for (let i = 0; i < HOP && !s.dead && !s.won; i++) { step(s, lv, inp); if (!(i & 3) && margin) { const d = clear(lv, s) - P.HURT; if (d < margin) pen += (margin - d) * 2; } }
      if (s.dead) continue; const c = n.c + pen, v = s.y - c - (s.p < .2 ? .4 : 0) - Math.max(0, s.cam + 1.5 - s.y) * 2, m = { s, c, v, a: { h, tx }, up: n }; if (s.won) { if (!best || !best.s.won || c < best.c) best = m; continue; }
      const key = (s.x * 2.5 | 0) + '|' + (s.y * 2.5 | 0) + '|' + (s.vy / 3 | 0) + '|' + (s.p * 3 | 0) + '|' + h; const o = N.get(key); if (!o || o.v < v) N.set(key, m);
    }
    if (best && best.s.won) break; if (!N.size) { if (width < 400) return search(lv, s0, depth, width * 5, margin * .5); return best; } B = [...N.values()].sort((a, b) => b.v - a.v).slice(0, width); if (!best || k === depth - 1 || true) best = B[0];
  }
  const path = []; for (let n = best; n && n.a; n = n.up) path.unshift(n.a); best.path = path; return best;
}
function solve(lv) { let s = newState(lv), T = 0; const rec = [], ev = []; // ileriye 1,6 sn bakıp 0,3 sn oyna
  while (!s.dead && !s.won && T++ < 700) { const b = search(lv, s, 16, 40, .25) || {}; if (!b.path) return { won: false, y: s.y, why: 'çıkış yok', t: s.t }; for (const a of b.path.slice(0, 3)) for (let i = 0; i < HOP && !s.dead && !s.won; i++) { step(s, lv, a, ev); rec.push([a.h ? 1 : 0, a.tx]); } }
  return { won: s.won, t: s.t, y: s.y, near: s.near, got: s.got, why: s.dead, rec }; }
function play(lv, seed, o = {}) { // insan: ~sig sn zaman hatası, px u konum hatası, kısa görüş
  const r = rng(seed), sig = o.sig ?? .05, px = o.px ?? .28, s = newState(lv, o.at), q = []; let cur = { h: false, tx: 4 }, plan = [], T = 0, next = 0;
  while (!s.dead && !s.won && s.t < 120) {
    if (s.t >= next) { const b = search(lv, s, o.depth ?? 10, o.width ?? 10, .3); const a = b && b.path && b.path[0]; if (a) { const at = s.t + Math.max(0, gauss(r) * sig + sig * .5); if (a.h !== cur.h || Math.abs(a.tx - cur.tx) > .01) q.push({ at, a: { h: a.h, tx: a.tx + gauss(r) * px } }); } next = s.t + .1; }
    while (q.length && q[0].at <= s.t) cur = q.shift().a; step(s, lv, cur);
  }
  return { won: s.won, y: s.y, t: s.t, why: s.dead, near: s.near };
}
module.exports = { GZ, BOL, solve, play, rng };
if (require.main === module) { const i = +process.argv[2], N = +process.argv[3] || 0, lv = BOL[i], a = solve(lv); let w = 0; const D = {}; for (let k = 0; k < N; k++) { const g = play(lv, k + 1); if (g.won) w++; else { const z = g.why + '@' + (g.y / 4 | 0) * 4; D[z] = (D[z] || 0) + 1; } }
  console.log(String(i + 1).padStart(2), lv.ad.padEnd(18), 'boy', lv.top, a.won ? 'ÇÖZÜLDÜ' : 'ÇÖZÜLEMEDİ y=' + a.y.toFixed(1) + ' ' + a.why, (a.t || 0).toFixed(1) + ' sn', 'hız', (a.y / a.t).toFixed(1), N ? `insan ${w}/${N} ` + JSON.stringify(Object.fromEntries(Object.entries(D).sort((p, q) => q[1] - p[1]).slice(0, 4))) : ''); }
