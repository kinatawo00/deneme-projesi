/* İnsan benzeri bot: aynı çekirdekle birkaç hamle ileriyi dener, en iyisini seçer,
   sonra parmağını sigma kadar YANLIŞ zamanda basıp bırakır. */
const { GZ } = require('../prototip/core.js'); const { P } = GZ;
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2831853 * r());
const near = (lv, y) => ({ ...lv, solids: lv.solids.filter(b => b.y1 > y - 9 && b.y0 < y + 16), hazards: lv.hazards.filter(h => h.y > y - 9 && h.y < y + 18), caps: [] });
function plan(r) { const a = []; let t = r() < .4 ? 0 : r() * .6; while (t < 1.7) { const d = r() < .5 ? .06 : .12 + r() * .75; a.push([t, t + d]); t += d + .07 + r() * .6; } return a; }
function rollout(s0, lv, a, H) {
  const s = { ...s0 }; let i = 0; const n = Math.round(H / P.DT);
  for (let k = 0; k < n; k++) { const t = k * P.DT; while (i < a.length && t >= a[i][1]) i++; GZ.step(s, lv, i < a.length && t >= a[i][0]); if (s.won) return 1e4 - k; if (s.dead) return -1000 + k; }
  return s.y + 0.12 * s.vy + (s.y < s.cam + 2 ? -6 : 0);
}
function run(lv, seed, sigma, o = {}) {
  const r = rng(seed), K = o.K || 46, H = 1.35, every = 0.2, s = GZ.newState(); let best = [[0, .06]], t0 = 0, next = 0; const Tmax = o.tmax || 90, trace = o.trace;
  let noisy = best;
  while (!s.dead && !s.won && s.t < Tmax) {
    if (s.t >= next) {
      const el = s.t - t0, keep = best.map(q => [q[0] - el, q[1] - el]).filter(q => q[1] > 0), near_ = near(lv, s.y);
      let bs = rollout(s, near_, keep, H) + .4, b = keep, bn = noisy.map(q => [q[0] - el, q[1] - el]).filter(q => q[1] > 0), sw = false;
      for (let k = 0; k < K; k++) { const c = plan(r), v = rollout(s, near_, c, H); if (v > bs) { bs = v; b = c; sw = true; } }
      best = b; t0 = s.t; next = s.t + every;
      noisy = sw ? b.map(q => { const a = Math.max(0, q[0] + gauss(r) * sigma); return [a, a + Math.max(.03, q[1] - q[0] + gauss(r) * sigma)]; }) : bn;
    }
    const t = s.t - t0, held = noisy.some(q => t >= q[0] && t < q[1]);
    const ev = trace ? [] : null; GZ.step(s, lv, held, ev); if (trace) trace(s, ev, held);
  }
  return s;
}
module.exports = { run, rng, gauss, GZ };
