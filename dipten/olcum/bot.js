/* Ölçüm botu. 1) çöz: ışın araması ile bölümün geçilebildiğini kanıtlar. 2) oyna: önünü kısa görür, eli titrer, geç tepki verir. */
const { GZ } = require('../prototip/core.js'), { BOL } = require('../prototip/bolumler.js'); const { P, step, newState, hazardDist, propDist } = GZ;
const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());
const cp = s => ({ ...s }), HOP = 12, TX = [.6, 1.6, 2.6, 4, 5.4, 6.4, 7.4]; // 0,1 sn'lik kararlar
// tel: uyarıda da, söndükten hemen sonra da yanına girmek bedelli (insan söndüğünü görüp geçer, karesi karesine denk getirmez);
// beklemek bedava olduğundan 0,6 u daha uzakta bekler
const clear = (lv, s) => { let d = 9; for (const h of lv.hazards) if (Math.abs(h.y - s.y) < 6) d = Math.min(d, h.k === 'tel' ? Math.min(hazardDist(h, s.x, s.y, s.t), hazardDist(h, s.x, s.y, s.t + .4), hazardDist(h, s.x, s.y, s.t - .25)) - .6 : hazardDist(h, s.x, s.y, s.t)); if (lv.props) lv.props.forEach((p, i) => { d = Math.min(d, propDist(p, i, s)); }); return d; };
// Etkileşimli öğelerin kaba durumu: arama aynı yerde ama farklı kapak/kova/tahta durumundaki hamleleri birbirine karıştırmasın
const dunya = (lv, s) => { let k = s.hava >= 0 ? 'h' : ''; for (const b of s.kirik) k += b; if (lv.props) lv.props.forEach((p, i) => { if (Math.abs(p.y - s.y) < 6) k += ',' + Math.round(s.dyn[i * 4] * 3); }); return k; };
// Çıkışa kalan yol: katıların çevresinden dolanan ızgara uzaklığı. Kırılan tahta geçilir ama pahalı; kapak, kova, dal katı sayılmaz.
function yol(lv) {
  if (lv._yolB) return lv._yolB; const Q = .25, X = 33, Y = Math.ceil((lv.top + 3) / Q) + 1, D = new Float32Array(X * Y).fill(1e6), C = new Float32Array(X * Y).fill(1), R = P.R + .02;
  for (let i = 0; i < X; i++) if (i * Q < P.R - .01 || i * Q > P.W - P.R + .01) for (let j = 0; j < Y; j++) C[j * X + i] = 0;
  for (const b of lv.solids) for (let j = Math.max(0, Math.floor((b.y0 - R) / Q)); j < Y && j * Q < b.y1 + R; j++) for (let i = 0; i < X; i++) if (Math.hypot(i * Q - Math.max(b.x0, Math.min(b.x1, i * Q)), j * Q - Math.max(b.y0, Math.min(b.y1, j * Q))) < R) C[j * X + i] = b.kir ? (C[j * X + i] ? 1.5 * b.kir : 0) : 0;
  let q = []; for (let i = 0; i < X; i++) { const k = (Y - 1) * X + i; if (C[k]) { D[k] = 0; q.push(k); } }
  while (q.length) { const n = []; for (const k of q) { const i = k % X, j = k / X | 0; for (const [a, b, c] of [[1, 0, .6], [-1, 0, .6], [0, 1, 1.4], [0, -1, 1], [1, -1, 1.15], [-1, -1, 1.15], [1, 1, 1.5], [-1, 1, 1.5]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= X || v >= Y) continue; const m = v * X + u, d = D[k] + c * Q * C[m]; if (C[m] && d < D[m] - 1e-4) { D[m] = d; n.push(m); } } } q = n; }
  const f = (x, y) => { const i = Math.round(x / Q), j = Math.max(1, Math.min(Y - 2, Math.round(y / Q))); let e = 1e6; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) if (i + u >= 0 && i + u < X) e = Math.min(e, D[(j + v) * X + i + u] + Math.hypot(x - (i + u) * Q, y - (j + v) * Q)); return e; }; Object.defineProperty(lv, '_yolB', { value: f, enumerable: false }); return f;
}
// arama için bölümün yalnız yakın kısmı: böcek ve fener fiziği etkilemez, uzak katılar boşa hesaplanır
const dar = (lv, s) => ({ ...lv, caps: [], lamps: [], solids: lv.solids.filter(b => b.y1 > s.y - 9 && b.y0 < s.y + 22), hazards: lv.hazards.filter(h => h.y > s.y - 16 && h.y < s.y + 29) });
function search(lv, s0, depth, width, margin, sw = 0) { // sw: hamle değiştirmenin bedeli (insan parmağı boş yere oynatmaz)
  // en iyi hamle dizisi
  const tam = lv, kalan = yol(lv); lv = dar(lv, s0); const ni = s0.nearIx, nh = tam.hazards.length; s0 = { ...s0, nearIx: ni < 0 ? -1 : ni < nh ? lv.hazards.indexOf(tam.hazards[ni]) : ni - nh + lv.hazards.length }; let B = [{ s: s0, c: 0, a: null }]; let best = null;
  for (let k = 0; k < depth; k++) {
    const N = new Map();
    for (const n of B) for (const h of [false, true]) for (const tx of h ? TX : [n.a ? n.a.tx : n.s.tx]) { // parmak kalkıkken hedef sütun değişmez, oyunda da değişmez
      const s = cp(n.s); let pen = sw && n.a ? sw * ((n.a.tx !== tx) + (n.a.h !== h) * .5) : 0; const inp = { h, tx };
      for (let i = 0; i < HOP && !s.dead && !s.won; i++) { step(s, lv, inp); if (!(i & 3) && margin) { const d = clear(lv, s) - P.HURT; if (d < margin) pen += (margin - d) * (margin - d) / margin * 2; } }
      if (s.dead) continue; const c = n.c + pen, v = -kalan(s.x, s.y) - c - (s.p < .2 ? .4 : 0) - Math.max(0, s.cam + 1.5 - s.y) * 2 - Math.max(0, s.su + 2.5 - s.y), m = { s, c, v, a: { h, tx }, up: n }; if (s.won) { if (!best || !best.s.won || c < best.c) best = m; continue; }
      const key = (s.x * 2.5 | 0) + '|' + (s.y * 2.5 | 0) + '|' + (s.vy / 3 | 0) + '|' + (s.p * 3 | 0) + '|' + h + dunya(lv, s); const o = N.get(key); if (!o || o.v < v) N.set(key, m);
    }
    if (best && best.s.won) break; if (!N.size) { if (width < 400) return search(tam, s0, depth, width * 5, margin * .5, sw); return best; } B = [...N.values()].sort((a, b) => b.v - a.v).slice(0, width); if (!best || k === depth - 1 || true) best = B[0];
  }
  const path = []; for (let n = best; n && n.a; n = n.up) path.unshift(n.a); best.path = path; return best;
}
function solve(lv) { let s = newState(lv), T = 0, EN = 0, ET = 0; const rec = [], ev = []; // ileriye 1,6 sn bakıp 0,3 sn oyna. 1,5 sn yükselemezse (geri inip dalla fırlamak gibi) bir kez 3,4 sn ileri bakıp o yolu 2 sn oynar
  while (!s.dead && !s.won && T++ < 700) { if (s.y > EN + .4) { EN = s.y; ET = s.t; } const tik = s.t - ET > 1.5, b = search(lv, s, tik ? 34 : 16, tik ? 300 : 40, .25) || {}; if (tik) ET = s.t + 1; if (!b.path) return { won: false, y: s.y, why: 'çıkış yok', t: s.t }; for (const a of b.path.slice(0, tik ? 20 : 3)) for (let i = 0; i < HOP && !s.dead && !s.won; i++) { step(s, lv, a, ev); rec.push([a.h ? 1 : 0, a.tx]); } }
  return { won: s.won, t: s.t, y: s.y, near: s.near, got: s.got, why: s.dead, rec }; }
/* İnsan gibi oynayan bot. Değerler yaygın bilinen aralıklardan seçilmiş kabullerdir, gerçek oyuncuyla ayarlanmadı; sonuç bölümleri birbirine göre sıralar.
   gec .2 sn    görüp tepki verme gecikmesi (basit görsel tepki süresi kabaca 200-250 ms). Bot kendi uçuşunu bu süre ileri kestirir, karar gec sonra parmağa ulaşır.
   sig .045 sn  beklenen bir ana denk getirme hatası (kabul: standart sapma 30-50 ms).
   px .24 u     dokunma isabeti: parmağın hızdan bağımsız mutlak hatası (FFitts yasası, Bi, Li, Zhai 2013, bu payı ayrı bir dağılım olarak tanımlar); 1,5 mm kabul edildi. 70 mm ekranda 1u = 8 mm, kazanç 1,22 -> ~0,23u.
   tit .03 u    süren parmağın titremesi (~1 px). pay .5 u: tehlikenin bu kadar yakını bedelli. goz .12 u: kestirdiği yerin hatası.
   ara .1 sn    saniyede en çok 10 karar; sw parmağı boş yere oynatmayı pahalı kılar. */
function play(lv, seed, o = {}) {
  const r = rng(seed), gec = o.gec ?? .2, sig = o.sig ?? .045, px = o.px ?? .24, tit = o.tit ?? .03, goz = o.goz ?? .12, sw = o.sw ?? .25, s = newState(lv, o.at), q = []; let cur = { h: false, tx: s.x, k: -1 }, son = cur, next = 0, tap = 0, tapS = 0, EN = 0, ET = 0; const kare = o.iz || null;
  while (!s.dead && !s.won && s.t < 150) {
    if (s.t >= next) {
      const ileri = (g, z) => { const f = cp(s); f.x += gauss(r) * z; f.y += gauss(r) * z; let c = cur, j = 0; for (let t = s.t; t < s.t + g && !f.dead && !f.won; t += P.DT) { while (j < q.length && q[j].at <= t) c = q[j++]; step(f, lv, { h: c.h, tx: c.h ? c.tx : null }); } return f; };
      let f = ileri(gec, goz); if (f.dead) f = ileri(gec, 0); if (f.dead) f = ileri(.03, 0); // çarpacağını görürse son anda da olsa kaçmayı dener
      if (s.y > EN + .4) { EN = s.y; ET = s.t; } const tik = s.t - ET > 3; // 3 sn takılan insan bütün ekrana bakıp düşünür: ufuk uzar
      const b = f.dead || f.won ? null : search(lv, f, tik ? 34 : o.depth ?? 10, tik ? 60 : o.width ?? 10, o.pay ?? .5, sw), a = b && b.path && b.path[0];
      if (a && (a.h !== son.h || a.h && a.tx !== son.k)) { son = { at: Math.max(q.length ? q[q.length - 1].at + .03 : 0, s.t + gec + gauss(r) * sig), h: a.h, k: a.h ? a.tx : son.k, tx: !a.h || a.tx === son.k ? son.tx : a.tx + gauss(r) * px }; q.push(son); } next = s.t + (o.ara ?? .1);
    }
    while (q.length && q[0].at <= s.t) { const y = q.shift(); if (y.h && !cur.h) tap++; cur = y; } if ((Math.round(s.t * 120) & 7) === 0) tapS = gauss(r) * tit;
    const inp = { h: cur.h, tx: cur.h ? cur.tx + tapS : null }; step(s, lv, inp); kare && kare.push(inp);
  }
  return { won: s.won, y: s.y, t: s.t, why: s.dead, near: s.near, lit: s.lit, dok: tap / s.t };
}
module.exports = { GZ, BOL, solve, play, rng };
if (require.main === module) { const i = +process.argv[2], N = +process.argv[3] || 0, lv = BOL[i], a = solve(lv); let w = 0; const D = {}; for (let k = 0; k < N; k++) { const g = play(lv, k + 1); if (g.won) w++; else { const z = g.why + '@' + (g.y / 4 | 0) * 4; D[z] = (D[z] || 0) + 1; } }
  console.log(String(i + 1).padStart(2), lv.ad.padEnd(18), 'boy', lv.top, a.won ? 'ÇÖZÜLDÜ' : 'ÇÖZÜLEMEDİ y=' + a.y.toFixed(1) + ' ' + a.why, (a.t || 0).toFixed(1) + ' sn', 'hız', (a.y / a.t).toFixed(1), N ? `insan ${w}/${N} ` + JSON.stringify(Object.fromEntries(Object.entries(D).sort((p, q) => q[1] - p[1]).slice(0, 4))) : ''); }
