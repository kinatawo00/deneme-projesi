/* Kusurlu oynayan insan modeli + girdi kaydı. Ritim, zorluk ve film ölçümlerinin tek kapısı.
   Oyunla aynı kısıt: parmak kalkıkken hedef sütun DEĞİŞMEZ (oyunda da değişmez), yalnız dokununca yeni sütun verilir.
   Yolu görür (duvarların arasından yukarı uzaklık haritası), ama 1 sn ilerisini kabaca tartar, eli titrer, geç basar. */
const path = require('path'), K = path.resolve(process.env.KOK || path.join(__dirname, '../prototip')), { GZ } = require(K + '/core.js'), { BOL } = require(K + '/bolumler.js'), { P, step, newState, hazardDist } = GZ;
const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r()), Q = .25, NX = 33, TX = [.6, 1.5, 2.4, 3.2, 4, 4.8, 5.6, 6.5, 7.4];
const harita = lv => { if (lv._yol) return lv._yol; const NY = Math.ceil((lv.top + 3) / Q), D = new Float32Array(NX * NY).fill(1e6), dolu = (x, y) => x < P.R - .01 || x > 8 - P.R + .01 || lv.solids.some(b => { if (b.kir) return false; const dx = x - Math.max(b.x0, Math.min(b.x1, x)), dy = y - Math.max(b.y0, Math.min(b.y1, y)); return dx * dx + dy * dy < (P.R + .02) ** 2; });
  const F = new Uint8Array(NX * NY); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) F[j * NX + i] = dolu(i * Q, j * Q) ? 1 : 0; let q = []; for (let i = 0; i < NX; i++) { const k = (NY - 1) * NX + i; if (!F[k]) { D[k] = 0; q.push(k); } }
  while (q.length) { const n = []; for (const k of q) { const i = k % NX, j = k / NX | 0; for (const [a, b, c] of [[1, 0, .7], [-1, 0, .7], [0, 1, 1], [0, -1, 1], [1, 1, 1.25], [-1, 1, 1.25], [1, -1, 1.25], [-1, -1, 1.25]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= NX || v >= NY) continue; const m = v * NX + u, d = D[k] + c * Q; if (!F[m] && d < D[m] - 1e-4) { D[m] = d; n.push(m); } } } q = n; }
  const g = (x, y) => { const i = Math.round(x / Q), j = Math.min(NY - 1, Math.max(0, Math.round(y / Q))); let b = 1e6; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const m = (j + v) * NX + i + u; if (i + u >= 0 && i + u < NX && j + v >= 0 && j + v < NY) b = Math.min(b, D[m] + Math.hypot(u, v) * Q); } return b; }; Object.defineProperty(lv, '_yol', { value: g, enumerable: false }); return g; };
function dusun(lv, s0, o) { // o anki en iyi karar: { h, tx }
  const yol = harita(lv), hop = 14, kova = lv.props && lv.props.length && GZ.propDist && lv.props.some(p => p.kirmizi), near = lv.hazards.filter(h => Math.abs(h.y - s0.y) < 14); let B = [{ s: s0, c: 0, tx: s0.tx, a: null, ilk: null }], son = null;
  for (let k = 0; k < (o.depth ?? 8); k++) { const N = new Map();
    for (const n of B) for (const h of [0, 1]) for (const tx of h ? TX : [n.tx]) { if (h && Math.abs(tx - n.s.x) > 4) continue; const s = { ...n.s }; let c = n.c + (h && Math.abs(tx - n.tx) > .1 ? .05 : 0); for (let i = 0; i < hop && !s.dead && !s.won; i++) { step(s, lv, { h: !!h, tx }); if (!(i & 3)) for (const z of near) if (Math.abs(z.y - s.y) < 7) { const d = hazardDist(z, s.x, s.y, s.t) - P.HURT; if (d < .5) c += (.5 - d) * .8; } if (!(i & 3) && kova) for (let m = 0; m < lv.props.length; m++) { const d = GZ.propDist(lv.props[m], m, s) - P.HURT; if (d < .5) c += (.5 - d) * .8; } }
      if (s.dead) continue; const v = (s.won ? 99 : 0) - yol(s.x, s.y) - c - (s.p < .2 ? .5 : 0) - Math.max(0, s.cam + 1.2 - s.y) * 2, m = { s, c, v, tx, ilk: n.ilk || { h: !!h, tx } }, key = (s.x * 2 | 0) + '|' + (s.y * 2 | 0) + '|' + (s.vy / 4 | 0) + h, e = N.get(key); if (!e || e.v < v) N.set(key, m); }
    if (!N.size) break; B = [...N.values()].sort((a, b) => b.v - a.v).slice(0, o.width ?? 14); son = B[0]; if (son.s.won) break; }
  return son && son.ilk; }
exports.insan = (lv, seed, o = {}) => {
  const r = rng(seed), sig = o.sig ?? .05, px = o.px ?? .25, q = [], rec = [], at = o.at, s = at ? newState(lv, at) : newState(lv); if (at) { s.t = at.t; s.lit = at.lit; } const t0 = s.t; let cur = { h: false, tx: s.x }, next = t0;
  while (!s.dead && !s.won && s.t < t0 + 90) {
    if (s.t >= next) { const a = dusun(lv, s, o); if (a && (a.h !== cur.h || a.h && Math.abs(a.tx - cur.tx) > .3)) q.push({ at: s.t + (o.gec ?? .03) + Math.abs(gauss(r)) * sig, a: { h: a.h, tx: a.h ? a.tx + gauss(r) * px : null } }); next = s.t + .12; }
    while (q.length && q[0].at <= s.t) { const a = q.shift().a; const u = a.tx === null || Math.abs(a.tx - cur.tx) < .26 ? cur.tx : Math.max(P.R, Math.min(8 - P.R, a.tx)); cur = { h: a.h, tx: u }; } /* oyundaki girdi.js gibi: çok yakına yeni basış hedefi oynatmaz */ if (!rec.length && !cur.h) { if (next > t0 + 3) return { won: false, why: 'hiç basmadı', y: s.y, t: 0, rec, s }; next = s.t; q.length = 0; const a = dusun(lv, s, o) || { h: true, tx: s.x }; cur = { h: true, tx: a.tx }; } // oyun ilk dokunuşta başlar
    const ev = []; step(s, lv, cur, ev); rec.push([cur.h ? 1 : 0, cur.tx]); if (o.on) for (const e of ev) o.on(e, s, rec.length);
  }
  return { won: s.won, y: s.y, x: s.x, t: s.t - t0, why: s.dead, near: s.near, got: s.got, rec, s };
};
exports.cozucu = lv => { let b = null; for (let k = 1; k < 7; k++) { const g = exports.insan(lv, k, { sig: 0, px: 0, gec: 0, width: 40, depth: 11 + k }); if (g.won) return g; if (!b || g.y > b.y) b = g; } return b; };
// kandillerden dönerek bölümü bitirir: kaç kere ölür, ekranda ne kadar sürer, nerede ölür
exports.bitir = (lv, seed, o = {}) => { let at = null, sure = 0, ol = []; for (let k = 0; k < 40; k++) { let sn = at; const g = exports.insan(lv, seed * 100 + k, { ...o, at, on: (e, s) => { if (e.startsWith('lamp')) { const c = lv.lamps[+e.slice(4)]; sn = { x: c.x, y: c.y + 1.7, t: s.t, lit: s.lit, kirik: s.kirik && s.kirik.slice() }; } } }); sure += g.t + (g.won ? 0 : .55); at = sn; if (g.won) return { ol, sure, got: g.got, bitti: true }; ol.push([g.why || 'süre', +g.y.toFixed(1)]); } return { ol, sure, bitti: false }; };
Object.assign(exports, { GZ, BOL, rng, K });
