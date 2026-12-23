/* Kuyunun kurulumu: pişmiş duvarlar, süs, taşlar, tehlikelerin ve kandillerin ağları. Her bölüm açılışında bir kez çalışır.
   Kare başına iş burada değil, sahne.js'te. */
import * as THREE from 'three';
export const X = x => x - 4, ZB = -5.5, H = 20;
export const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const BEAM = [0, 0, .484, 1], GLOW = [.512, 0, 1, 1];
/* Dörtgen yığını: aynı dokulu her şey tek ağda, tek çizim */
class Quads {
  constructor() { this.p = []; this.u = []; this.c = []; this.i = []; }
  // köşeler sırayla: sol alt, sağ alt, sağ üst, sol üst; uv: [u0,v0,u1,v1]
  add(q, uv, col = 1, colB = col) { const n = this.p.length / 3; for (const v of q) this.p.push(...v); const [a, b, c, d] = uv; this.u.push(a, b, c, b, c, d, a, d); for (const k of [colB, colB, col, col]) { const r = Array.isArray(k) ? k : [k, k, k]; this.c.push(...r); } this.i.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  front(x0, x1, y0, y1, z, uv, c, cb) { this.add([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], uv, c, cb); }
  mesh(m, order = 0) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); const o = new THREE.Mesh(g, m); o.renderOrder = order; return o; }
}

export function dispose(S, W) { S.remove(W.g); W.g.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
export function buildLevel({ S, M, G, curb, link, kesme, pir, red, gold, dull, steel }, L, idx) {
    const O = new THREE.Object3D(), g = new THREE.Group(), r = rng(idx * 97 + 5), top = L.top + 24, u = idx / 11; const W = { g, ends: [] }; S.add(g); const off = (idx * 7.3) % H;
    // derinlik: aşağısı serin ve loş, yukarısı ılık ve aydınlık
    const c0 = [.80 + u * .22, .86 + u * .14, .98 + u * .02], sh = (k, y) => c0.map(q => q * k);
    const qa = new Quads(), qy = new Quads(), ql = new Quads(), qs = new Quads();
    for (let y = -off; y < top; y += H) {
      qa.front(-4.7, 4.7, y, y + H, ZB, [0, 0, 1, 1], sh(.74));
      for (const s of [-1, 1]) { const vo = s > 0 ? .5 : 0, uz = z => (.85 - z) / 6.6, f = .74, b = ZB, x = s * 4.02; qy.add(s < 0 ? [[x, y, f], [x, y, b], [x, y + H, b], [x, y + H, f]] : [[x, y, f], [x, y, b], [x, y + H, b], [x, y + H, f]], [uz(f), vo, uz(b + .75), vo + 1], sh(.86), sh(.86));
        const o = x + s * 5.9, n = qy.p.length / 3; qy.p.push(x, y, f, o, y, f, o, y + H, f, x, y + H, f); qy.u.push(uz(.72), vo + .25, uz(-4.9), vo + .25, uz(-4.9), vo + 1.25, uz(.72), vo + 1.25); for (const k of [.62, .04, .04, .62]) qy.c.push(...sh(k)); qy.i.push(n, n + 1, n + 2, n, n + 2, n + 3); }
      for (const [ax, ay] of [[1.5, 2.6], [-1.5, 12.6]]) { ql.front(ax - 2.7, ax + 2.7, y + ay - 1.6, y + ay + 4.6, ZB + .25, GLOW, .26); const d = -Math.sign(ax) * .62, c = Math.cos(d), n = Math.sin(d), bx = ax, by = y + ay + 1.6, L = 9.5; for (const [w, k] of [[2.9, .15], [1.5, .13]]) ql.add([[bx + n * L - c * w, by - c * L - n * w, -2.6], [bx + n * L + c * w, by - c * L + n * w, -2.6], [bx + c * w * .5, by + n * w * .5, ZB + .4], [bx - c * w * .5, by - n * w * .5, ZB + .4]], BEAM, k); }
      for (const [ly, s] of [[8.6, 1], [18.6, -1], [3.6, -1], [13.6, 1]]) { const x = s * 3.62, z = -1.7; qs.front(x - .5, x + .5, y + ly - .5, y + ly + .82, z, [.791, .791, .889, .920], 1); ql.front(x - 1.7, x + 1.7, y + ly - 1.7, y + ly + 1.7, z + .05, GLOW, .5); }
    }
    for (let y = 1 + r() * 3, i = idx; y < top; y += 8 + r() * 4, i++) { const s = i % 2 ? 1 : -1, x = s * (3.0 + r() * .5); qs.front(x - .8, x + .8, y - 5, y + 4.6, ZB + .7, [.01, .03, .166, .967], .8); }
    const vin = [[.225, .44, .42, .99], [.48, .60, .655, .99], [.235, .10, .41, .43]]; for (let y = 3; y < top; y += 2.4 + r() * 2.6) { const s = r() < .5 ? -1 : 1, k = vin[r() * 3 | 0], h = (k[3] - k[1]) * 10.24, w = (k[2] - k[0]) * 10.24, d = r(), z = -4.6 + d * 3.8, x = s * (3.55 - (1 - d) * r() * 1.6); qs.front(x - w / 2, x + w / 2, y - h, y, z, r() < .5 ? k : [k[2], k[1], k[0], k[3]], .5 + d * .4); }
    g.add(qa.mesh(M.arka), qy.mesh(M.yan), qs.mesh(M.sus, 2), ql.mesh(M.isik, 3));
    // zemin
    const zu = new Quads(), zo = new Quads(); zu.add([[-4.6, 0, .85], [4.6, 0, .85], [4.6, 0, -5.8], [-4.6, 0, -5.8]], [0, .02, 1, 1], sh(1.0)); for (let x = -13.8; x < 13; x += 9.2) { zo.front(x, x + 9.2, -2.9, .02, .85, [0, .03, 1, .985], sh(x === -4.6 ? 1 : .3), sh(.35)); } zo.front(-14, 14, -9, -2.9, .85, [0, .05, 0, .05], 0); g.add(zu.mesh(M.zu), zo.mesh(M.zo));
    // taşlar
    const on = new Quads(), us = new Quads(), al = new Quads(), bl = new Quads(), go = new Quads(), ks = [];
    for (const b of L.solids) {
      const x0 = b.x0 <= .01 ? -4.02 : X(b.x0), x1 = b.x1 >= 7.99 ? 4.02 : X(b.x1), w = x1 - x0, zf = .75, zb = -2.45, uo = (r() * (8.4 - w)) / 8.4, u1 = uo + w / 8.4;
      go.front(x0 - .9, x1 + .9, b.y0 - (b.tall ? .6 : 1.7), b.y1 + (b.tall ? .3 : .35), ZB + .12, [0, 0, 1, 1]);
      if (b.tall) { const h = b.y1 - b.y0, v0 = r(), k = 1.0; bl.front(x0, x1, b.y0, b.y1, zf, [.02, v0, .02 + w / 4.4 * .96, v0 + h / 8], sh(.98)); { const L = x0 < -4, e = L ? x1 : x0, q = L ? -1 : 1; ks.push([e + q * .16, (b.y0 + b.y1) / 2, .32, h + .1, .4], [(x0 + x1) / 2 - q * .03, b.y1 - .15, w + .14, .34, .5], [(x0 + x1) / 2 - q * .03, b.y0 + .15, w + .14, .34, .5]); } for (const [x, s] of [[x0, -1], [x1, 1]]) if (Math.abs(x) < 3.9) bl.add([[x, b.y0, zf], [x, b.y0, zb], [x, b.y1, zb], [x, b.y1, zf]], [0, v0, .7, v0 + h / 8], sh(.62)); }
      else {
        on.front(x0, x1, b.y0 - 1.10, b.y0 + 1.10, zf + .01, [uo, 0, u1, 1], sh(1.75), sh(1.35)); for (const [x, s] of [[x0, -1], [x1, 1]]) if (Math.abs(x) < 3.9) { al.add([[x, b.y0, zf], [x, b.y0, zb], [x, b.y1, zb], [x, b.y1, zf]], [.02, .1, .4, .3], sh(1.25)); }
      }
      us.add([[x0, b.y1, zf], [x1, b.y1, zf], [x1, b.y1, zb], [x0, b.y1, zb]], [uo, .02, u1, .98], sh(1.2), sh(1.7)); al.add([[x0, b.y0, zb], [x1, b.y0, zb], [x1, b.y0, zf], [x0, b.y0, zf]], [uo, .02, u1, .98], sh(.8), sh(.42));
    }
    M.alt.side = M.blok.side = THREE.DoubleSide; g.add(go.mesh(M.golge, 1), bl.mesh(M.blok), us.mesh(M.ust), al.mesh(M.alt), on.mesh(M.on, 4));
    // tehlikeler
    const inst = (geo, m, n) => { const I = new THREE.InstancedMesh(geo, m, Math.max(1, n)); I.count = n; I.frustumCulled = false; I.userData.keep = true; g.add(I); return I; }, hz = L.hazards, by = k => hz.filter(h => h.k === k);
    W.balls = hz.filter(h => h.k === 'mayin' || h.k === 'sarkac'); W.mI = inst(G('mayin'), red, W.balls.length); W.pen = by('sarkac'); W.cI = inst(link, steel, W.pen.reduce((a, h) => a + Math.ceil(h.len / .22), 0));
    W.sp = by('cark'); W.aN = W.sp.reduce((a, h) => a + h.n * Math.round(h.len), 0); W.aI = inst(G('kol'), red, W.aN); W.hI = inst(G('gobek'), gold, W.sp.length + W.pen.length); let q = 0; for (const h of [...W.sp, ...W.pen]) { O.position.set(X(h.x), h.y, 0); O.rotation.set(0, 0, 0); O.scale.setScalar(h.k === 'cark' ? 1 : .6); O.updateMatrix(); W.hI.setMatrixAt(q++, O.matrix); }
    const st = by('diken'), sN = st.reduce((a, h) => a + Math.max(1, Math.round(h.x1 - h.x0)), 0), dI = inst(G('diken'), red, sN); q = 0; for (const h of st) { const n = Math.max(1, Math.round(h.x1 - h.x0)), w = (h.x1 - h.x0) / n; for (let i = 0; i < n; i++) { O.position.set(X(h.x0 + i * w), h.y + .06, .15); O.rotation.set(0, 0, 0); O.scale.set(w, 1.15, 1.6); O.updateMatrix(); dI.setMatrixAt(q++, O.matrix); } }
    const kI2 = inst(curb, kesme, ks.length); ks.forEach(([x, y, w, h, d], i) => { O.position.set(x, y, .75 - d / 2 + .1); O.rotation.set(0, 0, 0); O.scale.set(w, h, d); O.updateMatrix(); kI2.setMatrixAt(i, O.matrix); });
    for (const b of L.solids) if (!b.tall) { const e = b.x0 <= .01 ? [X(b.x1) - .07] : b.x1 >= 7.99 ? [X(b.x0) + .07] : [X(b.x0) + .07, X(b.x1) - .07]; for (const x of e) W.ends.push([x, (b.y0 + b.y1) / 2]); } const eI = inst(curb, pir, W.ends.length); W.ends.forEach(([x, y], i) => { O.position.set(x, y, -.8); O.scale.set(.17, .5, 3.2); O.updateMatrix(); eI.setMatrixAt(i, O.matrix); });
    // sarkaç kirişi, tel başlıkları
    const bar = inst(new THREE.CylinderGeometry(.11, .11, 8.1, 12).rotateZ(Math.PI / 2), steel, W.pen.length); W.pen.forEach((h, i) => { O.position.set(0, h.y, -.35); O.rotation.set(0, 0, 0); O.scale.setScalar(1); O.updateMatrix(); bar.setMatrixAt(i, O.matrix); });
    W.wires = by('tel'); const wh = inst(G('gobek'), gold, W.wires.length * 2); W.wires.forEach((h, i) => [-1, 1].forEach((s, k) => { O.position.set(s * 3.86, h.y, 0); O.rotation.set(0, -s * Math.PI / 2, 0); O.scale.setScalar(1.35); O.updateMatrix(); wh.setMatrixAt(i * 2 + k, O.matrix); }));
    // kandiller ve bitiş çanı
    const kI = inst(G('kase'), gold, L.lamps.length), oI = inst(G('kor'), dull, L.lamps.length); L.lamps.forEach((h, i) => { O.position.set(X(h.x), h.y - .1, -1.15); O.rotation.set(.12, 0, 0); O.scale.setScalar(1.1); O.updateMatrix(); kI.setMatrixAt(i, O.matrix); oI.setMatrixAt(i, O.matrix); });
    W.bell = new THREE.Group(); W.bell.position.set(0, L.top + 1.0, 0); W.b = new THREE.Mesh(G('can'), gold); W.k = new THREE.Mesh(G('tokmak'), steel); const ky = new THREE.Mesh(G('kiris'), dull); for (const o of [W.b, W.k, ky]) o.userData.keep = true; W.b.position.y = W.k.position.y = -.0; W.bell.add(W.b, W.k, ky); g.add(W.bell); W.sw = 0; W.sv = 0; W.tongue = null;
    W.fly = L.caps.map(() => r() * 6.28);
    return W;
  }
