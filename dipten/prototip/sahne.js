/* Kuyu sahnesi: çizim, efekt, başarım. Işık önceden pişti (yapim/kuyu.py); gölge haritası, ek geçiş ve parlama hesabı yok.
   Oynanış z=0 düzleminde, x: 0..8 -> -4..4. Kare başına yeni dizi, nesne, fonksiyon üretilmez: çöp toplama takılması olmasın. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
import { X, buildLevel, dispose, malzemeler } from './ortam.js';
import { kahraman } from './kahraman.js';
import { reader } from './okuyucu.js';
import { CELL, Sprites } from './kareler.js';
import * as N from './model/nesneler.js';
const { hazardPos, wireState, spin } = window.GZ;

const FOV = 36, TAN = Math.tan(FOV / 2 * Math.PI / 180), HALKA = .22, LAMBA_Z = -1, DUVAR_Z = -.95; // duvara vuran ışık kavisli duvarın hep önünde durur
const enc = (x, w) => Math.min(w, 2 * (4.05 - Math.abs(x)) + 2.2);       // kenara yakınken ışık duvarla kesişmesin
const EN_COK_PIKSEL = 2.2e6;                                             // büyük ekranda çözünürlük tavanı
const gurultu = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export const TUR = { puf: 0, sicak: 1, tas: 2, kiv: 3 };                 // parçacık türleri

/* Görünmeyen örnekleri çizimden atar. Ağın ilk hali saklanır, kamera bir birim kayınca görünenler başa dizilir. */
class Ayiklayici {
  constructor(g) {
    this.l = []; this.son = 1e9;
    g.traverse(m => {
      if (!m.isInstancedMesh || m.userData.canli) return; if (!m.count) { m.visible = false; return; }
      const n = m.count, tum = m.instanceMatrix.array.slice(0, n * 16), y = new Float32Array(n * 2);
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const B = m.geometry.boundingSphere, r = B.radius + B.center.length();
      for (let i = 0; i < n; i++) { const k = i * 16, h = Math.hypot(tum[k + 1], tum[k + 5], tum[k + 9]) * r; y[i * 2] = tum[k + 13] - h; y[i * 2 + 1] = tum[k + 13] + h; }
      this.l.push({ m, n, tum, y });
    });
  }
  kare(y0, y1) {
    if (Math.abs(y0 - this.son) < 1) return; this.son = y0; y0 -= 1.2; y1 += 1.2;
    for (const { m, n, tum, y } of this.l) {
      const a = m.instanceMatrix.array; let k = 0;
      for (let i = 0; i < n; i++) if (y[i * 2 + 1] > y0 && y[i * 2] < y1) { for (let j = 0; j < 16; j++) a[k * 16 + j] = tum[i * 16 + j]; k++; }
      m.count = k; m.visible = k > 0; if (k) m.instanceMatrix.needsUpdate = true;
    }
  }
}

export async function createScene(canvas, onLoad = () => {}) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 4, 60); S.background = new THREE.Color(0x05080f);
  const M = await malzemeler(onLoad, R);
  // düz boya: ışık üç sert tona iner, gölge haritası ve yansıma yok
  const duz = (color, kose = true, ek = {}) => { const m = new THREE.MeshBasicMaterial({ color, vertexColors: kose, toneMapped: false, ...ek }); m.userData.duz = true;
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN;').replace('#include <project_vertex>', '#include <project_vertex>\nvec3 nn=normal;\n#ifdef USE_INSTANCING\nnn=mat3(instanceMatrix)*nn;\n#endif\nvN=mat3(modelMatrix)*nn;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat l=dot(normalize(vN),vec3(-.46,.70,.55)),e=fwidth(l)+.004;diffuseColor.rgb*=.34+.30*smoothstep(-.12-e,-.12+e,l)+.36*smoothstep(.36-e,.36+e,l);diffuseColor.rgb=mix(diffuseColor.rgb,min(vec3(1.),diffuseColor.rgb*1.5+.10),smoothstep(.93-e,.93+e,l));'); }; m.customProgramCacheKey = () => 'duz'; return m; };
  const red = duz(0xffffff), gold = duz(0xffffff), dull = duz(0xffffff), steel = duz(0x5a6c78, false);
  const link = new THREE.TorusGeometry(.1, .034, 6, 10), G = reader(N), ctx = { S, M, G, R, link, red, gold, dull, steel };
  const spr = new Sprites(700); S.add(spr.m);
  const K = kahraman(); S.add(K.root);                                   // karakter arayüzü: { root, noz:[iki uç], mouth, pose(o) }

  const O = new THREE.Object3D(), v = new THREE.Vector3(), yon = new THREE.Vector3(), hp = { x: 0, y: 0, a: 0 }, tekil = new Map(); // hesap artıkları, hep aynı nesneler
  let lv = null, W = null, ayik = null, tall = 16, birim = 46, sw = 1, sh = 1, px = 0, y0 = 0, y1 = 0, cakT = 0, cakX = 0, cakY = 0, leke = 1, acik = 0;
  const gor = y => y > y0 && y < y1;

  function build(L, idx) {
    if (W) dispose(S, W); lv = L; W = buildLevel(ctx, L, idx); ogeKur(L); W.yut = []; const wl = W.duvarL || 20; acik = Math.min(1, Math.max(0, (wl - 25) / 15)); leke = .5 + .5 * acik; spr.isi = Math.min(1, Math.max(.2, 1.15 - wl / 60)); // açık duvarda koyu leke artar, toplamalı ışık kısılır: karanlıkta ışık, aydınlıkta koyu benek okunur
    // Aynı malzeme hem tek hem örneklemeli ağda kullanılınca three her karede gölgelendirici anahtarını yeniden kurar; tek ağlar kopya kullanır.
    // Saydam ve iki yüzlü malzemeyi three iki kez çizer, her seferinde anahtarını yeniler: tek geçiş yeter.
    W.g.traverse(m => { if (m !== W.b && m !== W.k && !m.userData.canli) { m.matrixAutoUpdate = false; m.updateMatrix(); } if (m.material && m.material.transparent) m.material.forceSinglePass = true; if (m.isMesh && !m.isInstancedMesh && m.material.userData.duz) { let k = tekil.get(m.material); if (!k) { tekil.set(m.material, k = m.material.clone()); k.onBeforeCompile = m.material.onBeforeCompile; k.customProgramCacheKey = m.material.customProgramCacheKey; } k.color.copy(m.material.color); m.material = k; } });
    for (const m of [W.mI, W.cI, W.aI]) m.userData.canli = true; ayik = new Ayiklayici(W.g);
  }
  const koy = (I, i, x, y, z, rx, ry, rz, a, b, c) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz); O.scale.set(a, b, c); O.updateMatrix(); I.setMatrixAt(i, O.matrix); };
  const say = (I, n) => { I.count = n; I.visible = n > 0; if (n) I.instanceMatrix.needsUpdate = true; };

  function kandil(x, y, i, yanik, t) {
    const z = LAMBA_Z;
    if (yanik) { const f = Math.sin(t * 17 + i) * .5 + Math.sin(t * 29 + i * 2) * .5; spr.put(CELL.isik, x, y + .6, DUVAR_Z, enc(x, 5.4 + f * .25), 5.4 + f * .25, 0, 1, .6, .24, .34, 1); spr.put(CELL.alev, x, y + .62, z, .85 + f * .06, 1.35 + f * .1, Math.PI + f * .06, 1, .42, .08, .95); spr.put(CELL.alev, x, y + .46, z + .02, .5, .85 + f * .06, Math.PI - f * .05, 1, .86, .35, 1); }
    else { const b = .5 + .5 * Math.sin(t * 3.4 + i); spr.put(CELL.isik, x, y + .1, z, 1.3, 1, 0, 1, .4, .12, .22 + b * .2, 1); spr.put(CELL.alev, x, y + .75 + b * .08, z, .34, .5, Math.PI, 1, .8, .45, .2 + b * .2, 1); }
  }
  const kara = (x, y, w, h, r, a) => spr.put(CELL.isik, x, y, -.7, w, h, r, .04, .063, .094, a * leke);
  function gulleler(o, t) {
    let n = 0; for (let i = 0; i < W.balls.length; i++) { const h = W.balls[i]; if (!gor(h.y - (h.len || 0) * .5)) continue; const q = hazardPos(h, o.st, hp); kara(X(q.x), q.y, h.r * 3.4, h.r * 3.4, 0, .55); koy(W.mI, n++, X(q.x), q.y, 0, .35 + (h.k === 'mayin' ? t * .5 : 0), t * .7 + i, h.k === 'sarkac' ? q.a : 0, h.r, h.r, h.r); if (h.T) spr.put(CELL.isik, X(q.x), q.y, -.6, h.r * 4.4, h.r * 4.4, 0, 1, .16, .06, .3, 1); } say(W.mI, n);
    n = 0; for (const h of W.pen) { if (!gor(h.y) && !gor(h.y - h.len)) continue; const a = hazardPos(h, o.st, hp).a, m = Math.ceil(h.len / HALKA), s = Math.sin(a), c = -Math.cos(a), son = h.len - h.r * .7; for (let k = 0; k < m; k++) { const L = Math.min((k + .5) * HALKA, son); koy(W.cI, n++, X(h.x) + s * L, h.y + c * L, -.02, 0, k % 2 ? 1.57 : .25, a, 1, 1.35, 1); } } say(W.cI, n);
    n = 0; for (const h of W.sp) { if (h.y + h.len < y0 || h.y - h.len > y1) continue; const a = spin(h, o.st), m = Math.round(h.len), k = h.len / m; for (let i = 0; i < h.n; i++) { const q = a + 6.28319 * i / h.n, c = Math.cos(q), s = Math.sin(q); kara(X(h.x) + c * h.len * .5, h.y + s * h.len * .5, h.len * 1.1, .95 + .3 * acik, q, .5 + .15 * acik); for (let j = 0; j < m; j++) koy(W.aI, n++, X(h.x) + c * j * k, h.y + s * j * k, 0, 0, 0, q, k, 1, 1); } } say(W.aI, n);
  }
  function tel(h, o, t) {
    const s = wireState(h, o.st), f = Math.floor(t * 24), b = s === 2 ? 1 : s ? (Math.floor(t * 9) % 2 ? .8 : .25) : .08; let r = f * 31 + h.y * 10 | 0; kara(0, h.y, 9, 1, 0, .45);
    spr.put(CELL.isik, -3.5, h.y, .3, 1.7, 1.7, 0, 1, .2, .1, b, 1); spr.put(CELL.isik, 3.5, h.y, .3, 1.7, 1.7, 0, 1, .2, .1, b, 1);
    if (s === 1) for (let k = 0; k < 13; k++) spr.put(CELL.nokta, -3.2 + k * .533, h.y, .1, .09, .09, 0, 1, .25, .12, .5 * b + .2);
    if (s !== 2) return; spr.put(CELL.isik, 0, h.y, -.4, 10, 2.6, 0, 1, .15, .06, .5, 1);
    for (let c = 0; c < 2; c++) { let ax = -3.4, ay = h.y; for (let k = 1; k <= 14; k++) { const bx = -3.4 + 6.8 * k / 14, by = h.y + (k === 14 ? 0 : (gurultu(r++) - .5) * (c ? .6 : .3)), L = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax), mx = (ax + bx) / 2, my = (ay + by) / 2; spr.put(CELL.nokta, mx, my, .1, L * 2.2, c ? .1 : .24, a, 1, c ? .3 : .12, c ? .15 : .05, 1); if (!c) spr.put(CELL.nokta, mx, my, .12, L * 2.1, .09, a, 1, .85, .7, 1); ax = bx; ay = by; } }
  }
  function parcalar(P, n) {
    for (let i = 0; i < n; i++) { const p = P[i], k = p.t / p.life, a = Math.min(1, (1 - k) * 1.7) * p.a;
      if (p.k === TUR.kiv) spr.put(CELL.kivilcim, X(p.x), p.y, .3, p.r * (1 - k) * 3, p.r * (1 - k) * 3, p.x * 3 + k * 3, p.R, p.G, p.B, 1, .9);
      else if (p.k === TUR.tas) spr.put(CELL.nokta, X(p.x), p.y, .2, p.r * 2, p.r * 2, 0, p.R, p.G, p.B, a);
      else { const s = p.r * (.6 + k) * 2.4, h = p.k === TUR.sicak ? Math.max(0, 1 - k * 2.6) : 0; spr.put(CELL.puf, X(p.x), p.y, p.z, s, s, p.q, 1, 1 - h * .3, 1 - h * .68, a); } }
  }
  function alev(u, L) { // memeden çıkan üç katlı alev; v memenin yerinde kalır
    u.getWorldPosition(v); u.getWorldQuaternion(O.quaternion); yon.set(0, -1, 0).applyQuaternion(O.quaternion); const a = Math.atan2(yon.y, yon.x) + Math.PI / 2;
    spr.put(CELL.alev, v.x + yon.x * L * .42, v.y + yon.y * L * .42, v.z + .05, .52, L, a, 1, .32, .04, .85);
    spr.put(CELL.alev, v.x + yon.x * L * .302, v.y + yon.y * L * .302, v.z + .05, .34, L * .72, a, 1, .68, .1, .95);
    spr.put(CELL.alev, v.x + yon.x * L * .193, v.y + yon.y * L * .193, v.z + .05, .17, L * .46, a, 1, .97, .75, 1);
  }
  function depo(o, hx) { // tank: kahramanın yanında baklava dizisi; azalınca kehribara döner, büyür ve birlikte kırpar
    const g = o.gauge, az = o.dry || o.az, N = 7, yan = o.x < 1.7 ? 1 : -1, kir = az ? .5 + .5 * Math.sin(o.t * 21) : 0;
    for (let i = 0; i < N; i++) { const q = -.95 + i * .32, x = hx + yan * Math.cos(q) * 1.2, y = o.y + .05 + Math.sin(q) * 1.2; spr.put(CELL.isik, x, y, .49, .78, .78, 0, .04, .063, .094, .45 * g); }
    for (let i = 0; i < N; i++) { const q = -.95 + i * .32, x = hx + yan * Math.cos(q) * 1.2, y = o.y + .05 + Math.sin(q) * 1.2, f = Math.min(1, Math.max(0, o.fuel * N - i));
      if (f > .1 || az && i < 2) { const w = az ? .5 * (1 + (i < 2 ? .3 : .12) * kir) : .44 * Math.max(f, .6); spr.put(CELL.baklava, x, y, .505, w + .12, w + .12, 0, .04, .063, .094, g); if (az) spr.put(CELL.baklava, x, y, .51, w, w, 0, .94, .6 + .16 * kir, .19, g); else spr.put(CELL.baklava, x, y, .51, w, w, 0, 1, .914, .659, g); }
      else { spr.put(CELL.baklava, x, y, .505, .4, .4, 0, .94, .89, .76, .5 * g); spr.put(CELL.baklava, x, y, .51, .31, .31, 0, .04, .063, .094, .8 * g); } }
  }

  /* Etkileşimli öğeler (lv.props): menteşeli kapak, asılı kova, kırmızı gülle, esneyen dal. Durum o.dyn'de, öğe başına 4 sayı. Model yoksa sade geometri. */
  const model = (ad, yedek) => N.head[ad] ? G(ad) : yedek(), tahta = duz(0x6b4a2c, false), kova = duz(0x7d5a36, false, { side: THREE.DoubleSide }), dalM = duz(0x5d5138, false);
  const geoKapak = model('kapak', () => new RoundedBoxGeometry(1, .24, 1, 2, .05).translate(.5, 0, 0)), geoKova = model('kova', () => new THREE.CylinderGeometry(.98, .78, 1.7, 18, 1)), geoDal = model('dal', () => { const g = new THREE.CylinderGeometry(.05, .16, 1, 8, 12).rotateZ(-Math.PI / 2).translate(.5, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - .16 * (1 - p.getX(i)) - .05 * p.getX(i)); return g; });
  if (N.head.kapak) tahta.vertexColors = true, tahta.color.set(0xffffff); if (N.head.kova) kova.vertexColors = true, kova.color.set(0xffffff); if (N.head.dal) dalM.vertexColors = true, dalM.color.set(0xffffff);
  function ogeKur(L) {
    const q = L.props || [], say_ = f => q.reduce((n, p) => n + f(p), 0), I = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, Math.max(1, n)); o.count = 0; o.visible = false; o.frustumCulled = false; o.userData.canli = o.userData.keep = true; W.g.add(o); return o; };
    if (!q.length) return W.oge = null; const u = W.oge = { l: q, kapak: I(geoKapak, tahta, say_(p => p.k === 'kapak')), kova: I(geoKova, kova, say_(p => p.k === 'kova' && !p.kirmizi)), gulle: I(G('mayin'), red, say_(p => p.k === 'kova' && !!p.kirmizi)), zincir: I(link, steel, say_(p => p.k === 'kova' ? Math.ceil(p.len / HALKA) + 1 : 0)), aski: I(G('gobek'), gold, say_(p => p.k !== 'dal')), dal: new Map() };
    q.forEach((p, i) => { if (p.k !== 'dal') return; const g = geoDal.clone(), m = new THREE.Mesh(g, dalM), s = p.yan === 'sag' ? -1 : 1; m.position.set(s > 0 ? -4.02 : 4.02, p.y, 0); m.scale.set(p.w + .02, 1, 1); if (s < 0) m.rotation.y = Math.PI; m.frustumCulled = false; m.updateMatrix(); W.g.add(m); u.dal.set(i, { m, y: Float32Array.from({ length: g.attributes.position.count }, (_, k) => g.attributes.position.getY(k)), d: 9 }); });
  }
  function ogeler(o) {
    const u = W.oge, D = o.dyn; let nk = 0, nv = 0, ng = 0, nz = 0, na = 0; if (!u) return;
    for (let i = 0; i < u.l.length; i++) { const p = u.l[i], a = D[i * 4] || 0; if (!gor(p.y) && !gor(p.y - (p.len || 0))) { if (p.k === 'dal') u.dal.get(i).m.visible = false; continue; }
      if (p.k === 'kapak') { const s = p.yon || 1; koy(u.kapak, nk++, X(p.x), p.y, -.55, 0, s < 0 ? Math.PI : 0, a, p.len, 1, 2.3); koy(u.aski, na++, X(p.x), p.y, .62, 0, 0, 0, .5, .5, .5); }
      else if (p.k === 'kova') { const s = Math.sin(a), c = -Math.cos(a), x = X(p.x) + s * p.len, y = p.y + c * p.len, son = p.len - p.r * .8; koy(u.aski, na++, X(p.x), p.y, -.1, 0, 0, 0, .55, .55, .55); for (let k = 0; (k + .5) * HALKA < son; k++) { const L = (k + .5) * HALKA; koy(u.zincir, nz++, X(p.x) + s * L, p.y + c * L, -.02, 0, k % 2 ? 1.57 : .25, a, 1, 1.35, 1); }
        if (p.kirmizi) { kara(x, y, p.r * 3.4, p.r * 3.4, 0, .55); koy(u.gulle, ng++, x, y, 0, .35, o.t * .7 + i, a, p.r, p.r, p.r); } else koy(u.kova, nv++, x, y, 0, 0, 0, a, p.r, p.r, p.r); }
      else { const e = u.dal.get(i); e.m.visible = true; if (Math.abs(e.d - a) > .002) { e.d = a; const q = e.m.geometry.attributes.position; for (let k = 0; k < q.count; k++) { const t = q.getX(k); q.setY(k, e.y[k] - a * t * t); } q.needsUpdate = true; } } }
    say(u.kapak, nk); say(u.kova, nv); say(u.gulle, ng); say(u.zincir, nz); say(u.aski, na);
  }

  const api = {
    K, R, build, get W() { return W; }, get tall() { return tall; }, get birim() { return birim; }, bilgi: () => ({ cizim: R.info.render.calls, ucgen: R.info.render.triangles }),
    size(w, h, pr) { sw = w; sh = h; birim = Math.min(w, h * .6) / 8.5; tall = h / birim; cam.aspect = w / h; const p = Math.min(pr, Math.sqrt(EN_COK_PIKSEL / (w * h))); R.setDrawingBufferSize(w, h, p); return p; },
    // oynanış düzlemi ekrana doğrusal oturur, piksel hesabı kameradan bağımsız
    toScreenX: x => sw / 2 + X(x) * birim, toScreenY: (y, camY) => sh - (y - camY) * birim, toWorldX: ex => 4 + (ex - sw / 2) / birim, toWorldY: (ey, camY) => camY + (sh - ey) / birim,
    ring() { W.sv = 7; }, cak(x, y) { cakT = .16; cakX = X(x); cakY = y; }, yilanX: y => W.yilanX ? W.yilanX(y) : 4 + 2.2 * Math.sin(y * .42 + .6),
    topla(i) { if (K.topla && K.topla(lv.caps[i]) === false) return; W.yut.push({ t: 0, x: X(lv.caps[i].x), y: lv.caps[i].y }); },
    warm: () => R.compileAsync(S, cam).catch(() => {}),
    draw(o) {
      const t = o.t, dt = o.dt, hx = X(o.x), z = o.zoom, D = tall / 2 / TAN / z, cy = o.cam + tall / 2;
      // kamera kahramanla hafif yana kayar ama z=0 düzlemi yerinde kalır (eğik izdüşüm): derinlik var, dokunma hesabı şaşmaz
      px += ((o.sakin ? 0 : hx * .16) - px) * (1 - Math.exp(-dt * 5));
      cam.position.set(hx * (1 - 1 / z) + o.shX + px, cy + o.shY + (o.y - cy) * (1 - 1 / z), D); cam.near = Math.max(1, D - 6); cam.far = D + 9; cam.updateProjectionMatrix(); const pe = cam.projectionMatrix.elements; pe[8] = -pe[0] * px / D; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
      y0 = o.cam - 3; y1 = o.cam + tall + 3; spr.reset(); ayik.kare(y0, y1);

      const var_ = K.root.visible = gor(o.y); K.root.position.set(hx, o.y + .06 + o.bob, 0);
      if (var_) K.pose(o.pose); // duvara vuran ışığı W.tick gölgelendiriciyle verir

      for (let i = 0; i < lv.lamps.length; i++) { const h = lv.lamps[i]; if (gor(h.y)) kandil(X(h.x), h.y + .1, i, o.lit & (1 << i), t); }
      for (let i = 0; i < lv.caps.length; i++) { const h = lv.caps[i]; if (o.caps && o.caps[i] || !gor(h.y)) continue; const p = W.fly[i], x = X(h.x) + Math.sin(t * 1.7 + p) * .1, y = h.y + Math.sin(t * 2.3 + p * 2) * .1; spr.put(CELL.hale, x, y, -.05, .92, .92, 0, 1, 1, 1, 1); spr.put((t * 22 + i | 0) % 2 ? CELL.bocekA : CELL.bocekB, x, y, 0, .74 + .11 * acik, .74 + .11 * acik, Math.sin(t * 1.7 + p) * .25, 1, 1, 1, 1); }
      gulleler(o, t); ogeler(o); for (const h of W.wires) if (gor(h.y)) tel(h, o, t);
      if (W.bell.visible = !lv.harita && gor(lv.top)) { W.sv += (-W.sw * 46 - W.sv * 1.1) * dt; W.sw += W.sv * dt; W.b.rotation.z = W.sw * .5; W.k.rotation.z = W.sw * .85; W.b.position.set(Math.sin(W.sw * .5) * .8, .8 - Math.cos(W.sw * .5) * .8, 0); spr.put(CELL.isik, 0, lv.top + .7 - 1.1 * acik, -.9, 6, 6, 0, 1, .74, .3, .3 + .1 * Math.sin(t * 2.4), 1); }

      for (let i = o.izN - 1; i >= 0; i--) { const k = 1 - i / o.izN, w = .2 + .42 * k * k; spr.put(CELL.baklava, X(o.izX[i]), o.izY[i], -.2, w, w, 0, .94, .89, .76, .5 * k * k); } // en iyi uçuşun izi
      parcalar(o.parts, o.partN);
      if (o.jetK > .1 && var_) for (let i = 0; i < K.noz.length; i++) { alev(K.noz[i], (1.25 + o.pose.p * .55) * o.jetK * (.85 + Math.random() * .3) * (o.az && Math.sin(t * 55 + i * 2) > .1 ? .4 : 1)); spr.put(CELL.isik, v.x, v.y - .75, v.z + .1, 1.5, 1.5, 0, 1, .5, .15, .22 * o.jetK, 1); }
      for (const r of o.rings) if (r.t < .45) { const k = r.t / .45, s = (1 + (1 - (1 - k) ** 3) * 2.2) * r.s; spr.put(CELL.halka, X(r.x), r.y, .4, s, s, 0, 1, .78, .4, (1 - k) * .85); }
      if (o.gauge > .03) depo(o, hx);
      const T = tall + 4; for (let i = 0; i < 26; i++) { const y = ((i * 7.13 + t * (.1 + i % 3 * .06) - o.cam) % T + T) % T + o.cam - 2; spr.put(CELL.nokta, Math.sin(i * 12.9 + t * .15) * 3.9, y, -4 + i % 5, .05, .05, 0, 1, .85, .6, .4); } // toz
      if (W.yut.length) { // yakalanan ateşböceği ağza uçar
        K.mouth.getWorldPosition(v); for (const q of W.yut) { q.t += dt; const k = Math.min(1, q.t / .15), e = k * k, s = .74 * (1 - e * .7), x = q.x + (v.x - q.x) * e, y = q.y + (v.y - q.y) * e; spr.put(CELL.isik, x, y, .4, .9, .9, 0, 1, .72, .28, .14 * (1 - k), 1); spr.put(CELL.bocekA, x, y, .45, s, s, k * 4, 1, 1, 1, 1); } if (W.yut[0].t >= .15) W.yut.shift(); }
      if (cakT > 0) { cakT -= dt; const k = Math.max(0, cakT / .16); spr.put(CELL.isik, cakX, cakY, .5, 9, 9, 0, .8, .9, 1, k, 1); spr.put(CELL.kivilcim, cakX, cakY, .55, 5 * k, 5 * k, cakT * 40, 1, 1, 1, 1, 1); }
      o.tall = tall; W.tick && W.tick(o, spr, CELL, gor);
      spr.flush(); R.render(S, cam);
    } };
  return api;
}
