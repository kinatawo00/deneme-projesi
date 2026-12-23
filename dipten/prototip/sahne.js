/* Kuyu sahnesi. Işık önceden pişti (yapim/kuyu.py); burada gölge haritası, ek geçiş ve parlama hesabı yok.
   Oynanış z=0 düzleminde, x: 0..8 -> -4..4 */
import * as THREE from 'three';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
import { X, ZB, rng, buildLevel, dispose } from './ortam.js';
import { frog, reader } from './kahraman.js';
import * as N from './model/nesneler.js';
const { P, hazardPos, wireState, spin } = window.GZ;
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };

/* Hareketli kareler: duman, alev, parıltı, ateşböceği. Hepsi tek örneklemeli ağ. */
const CELL = { puf: 0, isik: 1, halka: 2, alev: 3, bocekA: 4, bocekB: 5, nokta: 6, kivilcim: 7 };
function spriteSheet() {
  const c = paint(1024, 512, g => {
    const at = (i, f) => { g.save(); g.translate((i % 4) * 256 + 128, (i >> 2) * 256 + 128); f(); g.restore(); }, rad = (r, s) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); s.forEach(([o, k]) => q.addColorStop(o, k)); return q; };
    at(0, () => { g.fillStyle = '#fff'; g.beginPath(); for (const [x, y, r] of [[0, 8, 78], [-44, 22, 50], [46, 18, 52], [-18, -40, 52], [30, -34, 46]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.3); } g.fill(); g.globalCompositeOperation = 'source-atop'; const q = g.createLinearGradient(-60, -90, 50, 100); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.45, 'rgba(150,178,196,.10)'); q.addColorStop(1, 'rgba(96,126,150,.75)'); g.fillStyle = q; g.fillRect(-128, -128, 256, 256); g.globalCompositeOperation = 'source-over'; });
    at(1, () => { g.fillStyle = rad(126, [[0, 'rgba(255,255,255,1)'], [.18, 'rgba(255,255,255,.62)'], [.45, 'rgba(255,255,255,.2)'], [.75, 'rgba(255,255,255,.05)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(-128, -128, 256, 256); });
    at(2, () => { g.strokeStyle = '#fff'; g.lineWidth = 11; g.beginPath(); g.arc(0, 0, 104, 0, 6.3); g.stroke(); });
    at(3, () => { const q = g.createLinearGradient(0, -110, 0, 118); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.5, 'rgba(255,255,255,.85)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(-34, -104); g.bezierCurveTo(-72, -40, -46, 30, 0, 120); g.bezierCurveTo(46, 30, 72, -40, 34, -104); g.quadraticCurveTo(0, -122, -34, -104); g.fill(); });
    for (const k of [0, 1]) at(4 + k, () => { g.fillStyle = 'rgba(214,240,255,.75)'; for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.rotate(k ? .5 : -.35); g.beginPath(); g.ellipse(44, -26, 46, 22, -.35, 0, 6.3); g.fill(); g.restore(); } g.fillStyle = '#3a2a1c'; g.beginPath(); g.ellipse(0, -30, 21, 19, 0, 0, 6.3); g.fill(); g.fillStyle = '#5b3a22'; g.beginPath(); g.ellipse(0, -8, 23, 22, 0, 0, 6.3); g.fill(); g.fillStyle = '#fff2a0'; g.beginPath(); g.ellipse(0, 26, 29, 32, 0, 0, 6.3); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-7, 20, 10, 13, 0, 0, 6.3); g.fill(); g.beginPath(); g.arc(-9, -34, 6, 0, 6.3); g.arc(9, -34, 6, 0, 6.3); g.fill(); });
    at(6, () => { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 60, 0, 6.3); g.fill(); });
    at(7, () => { g.fillStyle = rad(110, [[0, '#fff'], [1, 'rgba(255,255,255,0)']]); g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 16 : 112, a = i * Math.PI / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
class Sprites {
  constructor(max) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4); this.c = new Float32Array(max * 4); this.n = 0; this.max = max; this.at = [['iA', this.a], ['iB', this.b], ['iC', this.c]].map(([k, v]) => { const q = new THREE.InstancedBufferAttribute(v, 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return q; });
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: spriteSheet() } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 iA,iB,iC;varying vec2 u;varying vec4 c;varying float ad;void main(){float s=sin(iB.z),k=cos(iB.z);vec2 p=position.xy*iB.xy;p=vec2(k*p.x-s*p.y,s*p.x+k*p.y);float f=floor(iB.w);ad=fract(iB.w)*2.;u=(vec2(mod(f,4.),1.-floor(f/4.))+uv2())/vec2(4.,2.);c=iC;gl_Position=projectionMatrix*viewMatrix*vec4(iA.xyz+vec3(p,0.),1.);}'.replace('uv2()', '(position.xy+.5)'),
      fragmentShader: 'uniform sampler2D map;varying vec2 u;varying vec4 c;varying float ad;void main(){vec4 t=texture2D(map,u);float a=t.a*c.a;gl_FragColor=vec4(t.rgb*c.rgb*a,a*(1.-ad));\n#include <colorspace_fragment>\n}' })); this.m.frustumCulled = false; this.m.renderOrder = 10; this.g = g;
  }
  reset() { this.n = 0; }
  // add: 0 düz, 1 ışık gibi toplanır
  put(cell, x, y, z, w, h, r, R, G, B, A, add = 0) { if (this.n >= this.max || A <= .004) return; const i = this.n++ * 4; this.a[i] = x; this.a[i + 1] = y; this.a[i + 2] = z; this.b[i] = w; this.b[i + 1] = h; this.b[i + 2] = r; this.b[i + 3] = cell + add * .5 - (add ? .0001 : 0); this.c[i] = R; this.c[i + 1] = G; this.c[i + 2] = B; this.c[i + 3] = A; }
  flush() { this.g.instanceCount = this.n; for (const q of this.at) { q.clearUpdateRanges(); q.addUpdateRange(0, this.n * 4); q.needsUpdate = true; } }
}

export async function createScene(canvas, onLoad) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  const S = new THREE.Scene(), FOV = 36, cam = new THREE.PerspectiveCamera(FOV, 1, 4, 60); S.background = new THREE.Color(0x07161a);
  const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .5; pm.dispose();
  S.add(new THREE.HemisphereLight(0xd4f0ee, 0x4a3a2a, 1.05)); const sun = new THREE.DirectionalLight(0xffe4b8, 2.5); sun.position.set(-4, 7, 8); const rim = new THREE.DirectionalLight(0xa4ecff, 2.1); rim.position.set(3, 4, -6); S.add(sun, rim);
  const names = ['arka', 'yan', 'susler', 'raf_on', 'raf_ust', 'raf_alt', 'blok', 'zemin_ust', 'zemin_on'], T = {}, TL = new THREE.TextureLoader(); let done = 0;
  await Promise.all(names.map(async n => { const t = await TL.loadAsync(`doku/${n}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; if (n === 'arka' || n === 'yan' || n === 'blok') t.wrapT = THREE.RepeatWrapping; T[n] = t; onLoad && onLoad(++done / names.length); }));
  const flat = (t, o = {}) => new THREE.MeshBasicMaterial({ map: t, vertexColors: true, toneMapped: false, ...o }), see = { transparent: true, depthWrite: false };
  const M = { arka: flat(T.arka), yan: flat(T.yan, { side: THREE.DoubleSide }), sus: flat(T.susler, see), on: flat(T.raf_on, see), ust: flat(T.raf_ust), alt: flat(T.raf_alt), blok: flat(T.blok), zu: flat(T.zemin_ust), zo: flat(T.zemin_on), golge: null, isik: null };
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  M.golge = new THREE.MeshBasicMaterial({ map: tex(paint(128, 64, (g, w, h) => { g.filter = 'blur(9px)'; g.fillStyle = '#000'; g.fillRect(22, 18, w - 44, h - 36); })), transparent: true, depthWrite: false, opacity: .62 });
  M.isik = new THREE.MeshBasicMaterial({ map: tex(paint(256, 256, g => { // sol yarı: huzme, sağ yarı: yumuşak ışık
    const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, 'rgba(255,190,110,0)'); q.addColorStop(.14, 'rgba(255,190,110,.75)'); q.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = q; g.fillRect(0, 0, 124, 256); g.globalCompositeOperation = 'destination-in'; const p = g.createLinearGradient(0, 0, 124, 0); p.addColorStop(0, 'rgba(0,0,0,0)'); p.addColorStop(.4, '#000'); p.addColorStop(.6, '#000'); p.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = p; g.fillRect(0, 0, 124, 256); g.globalCompositeOperation = 'source-over';
    g.save(); g.beginPath(); g.rect(130, 0, 126, 256); g.clip(); g.translate(193, 128); g.scale(1, 2); const r = g.createRadialGradient(0, 0, 0, 0, 0, 62); r.addColorStop(0, 'rgba(255,196,110,1)'); r.addColorStop(.4, 'rgba(255,176,90,.34)'); r.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = r; g.fillRect(-64, -64, 128, 128); g.restore(); })), vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const G = reader(N), std = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), red = std({ roughness: .34, metalness: .15, envMapIntensity: 1.2 }), gold = std({ roughness: .28, metalness: .8, envMapIntensity: 1.7 }), dull = std({ roughness: .7 }), steel = new THREE.MeshStandardMaterial({ color: 0x55646a, roughness: .45, metalness: .7 });
  const curb = new RoundedBoxGeometry(1, 1, 1, 2, .09), kesme = new THREE.MeshStandardMaterial({ color: 0xb9a582, roughness: .85 }), pir = new THREE.MeshStandardMaterial({ color: 0xe0a03c, roughness: .3, metalness: .8, envMapIntensity: 1.6 });
  const link = new THREE.TorusGeometry(.1, .034, 6, 10), spr = new Sprites(700); S.add(spr.m);
  const D = frog(); S.add(D.root); const O = new THREE.Object3D(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const tongue = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, 1, 8).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: 0xff6d7c, roughness: .35 })), tip = new THREE.Mesh(new THREE.SphereGeometry(.1, 12, 10), tongue.material); tongue.visible = tip.visible = false; S.add(tongue, tip);

  let lv = null, W = null, tall = 16, sw = 1, sh = 1;
  const ctx = { S, M, G, curb, link, kesme, pir, red, gold, dull, steel };
  function build(L, idx) { if (W) dispose(S, W); lv = L; W = buildLevel(ctx, L, idx); }
  const wall = new THREE.Vector3();
  const api = { D, R, get tall() { return tall; }, build, bilgi: () => ({ cizim: R.info.render.calls, ucgen: R.info.render.triangles }),
    size(w, h, pr) { sw = w; sh = h; const c = Math.min(w, h * .6); tall = h / (c / 8.5); cam.aspect = w / h; R.setPixelRatio(pr); R.setSize(w, h, false); },
    toScreen(x, y) { v.set(X(x), y, 0).project(cam); return [(v.x + 1) / 2 * sw, (1 - v.y) / 2 * sh]; },
    toWorldX(px) { const c = Math.min(sw, sh * .6); return 4 + (px - sw / 2) / (c / 8.5); },
    ring() { W.sv = 5.5; }, lick(i) { W.tongue = { i, t: 0, x: X(lv.caps[i].x), y: lv.caps[i].y }; }, warm() { R.compile(S, cam); },
    draw(o) {
      const cy = o.cam + tall / 2, dist = tall / 2 / Math.tan(FOV / 2 * Math.PI / 180) / o.zoom, hx = X(o.x); cam.position.set(o.sh[0] + hx * (1 - 1 / o.zoom), cy + o.sh[1] + (o.y - cy) * (1 - 1 / o.zoom), dist); cam.near = dist - 6; cam.far = dist + 9; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const y0 = o.cam - 3, y1 = o.cam + tall + 3, vis = y => y > y0 && y < y1, t = o.t; spr.reset(); D.root.position.set(hx, o.y + .06 + (o.bob || 0), 0); D.root.scale.setScalar(o.pop || 1); D.pose(o.pose);
      // duvardaki gölge ve itiş ışığı
      spr.put(CELL.isik, hx + .9, o.y - 1.1, ZB + .3, 3.6, 3.6, 0, 0, .02, .03, .5); if (o.jetK > .02) { const f = o.jetK * (.85 + Math.random() * .3); spr.put(CELL.isik, hx, o.y - 1.6, ZB + .32, 8, 8, 0, 1, .55, .2, .34 * f, 1); }
      // kandiller
      lv.lamps.forEach((h, i) => { if (!vis(h.y)) return; const x = X(h.x), lit = o.lit & (1 << i), y = h.y + .1, z = -1.0; if (lit) { const f = Math.sin(t * 17 + i) * .5 + Math.sin(t * 29) * .5; spr.put(CELL.isik, x, y + .6, z - .1, 6.5 + f * .3, 6.5 + f * .3, 0, 1, .62, .22, .55, 1); spr.put(CELL.alev, x, y + .62, z, .85 + f * .06, 1.35 + f * .1, Math.PI + f * .06, 1, .42, .08, .95); spr.put(CELL.alev, x, y + .46, z + .02, .5, .85 + f * .06, Math.PI - f * .05, 1, .86, .35, 1); } else { const b = .5 + .5 * Math.sin(t * 3.4 + i); spr.put(CELL.isik, x, y + .1, z, 1.3, 1.0, 0, 1, .4, .12, .22 + b * .2, 1); spr.put(CELL.alev, x, y + .75 + b * .08, z, .34, .5, Math.PI, 1, .8, .45, .2 + b * .2, 1); } });
      // ateşböcekleri
      lv.caps.forEach((h, i) => { if (o.caps[i] || !vis(h.y)) return; const p = W.fly[i], x = X(h.x) + Math.sin(t * 1.7 + p) * .1, y = h.y + Math.sin(t * 2.3 + p * 2) * .1, b = .8 + .2 * Math.sin(t * 4 + p); spr.put(CELL.isik, x, y - .06, -.05, 1.7, 1.7, 0, 1, .85, .3, .55 * b, 1); spr.put((t * 22 + i | 0) % 2 ? CELL.bocekA : CELL.bocekB, x, y, 0, .74, .74, Math.sin(t * 1.7 + p) * .25, 1, 1, 1, 1); });
      // gülleler, sarkaç, çark, tel
      W.balls.forEach((h, i) => { const q = hazardPos(h, o.st); O.position.set(X(q.x), q.y, 0); O.rotation.set(.35 + (h.k === 'mayin' ? t * .5 : 0), t * .7 + i, h.k === 'sarkac' ? q.a : 0); O.scale.setScalar(h.r * 1.0); O.updateMatrix(); W.mI.setMatrixAt(i, O.matrix); if (h.T && vis(q.y)) spr.put(CELL.isik, X(q.x), q.y, -.6, h.r * 4.4, h.r * 4.4, 0, 1, .16, .06, .3, 1); }); W.mI.instanceMatrix.needsUpdate = true;
      let n = 0; for (const h of W.pen) { const q = hazardPos(h, o.st), m = Math.ceil(h.len / .22), s = Math.sin(q.a), c = -Math.cos(q.a); for (let k = 0; k < m; k++) { const L = (k + .5) * .22; O.position.set(X(h.x) + s * Math.min(L, h.len - h.r * .7), h.y + c * Math.min(L, h.len - h.r * .7), -.02); O.rotation.set(0, k % 2 ? 1.57 : .25, q.a); O.scale.set(1, 1.35, 1); O.updateMatrix(); W.cI.setMatrixAt(n++, O.matrix); } } if (n) W.cI.instanceMatrix.needsUpdate = true;
      n = 0; for (const h of W.sp) { const a = spin(h, o.st), m = Math.round(h.len), k = h.len / m; for (let i = 0; i < h.n; i++) for (let j = 0; j < m; j++) { const q = a + 6.28319 * i / h.n; O.position.set(X(h.x) + Math.cos(q) * j * k, h.y + Math.sin(q) * j * k, 0); O.rotation.set(0, 0, q); O.scale.set(k, 1, 1); O.updateMatrix(); W.aI.setMatrixAt(n++, O.matrix); } } if (n) W.aI.instanceMatrix.needsUpdate = true;
      for (const h of W.wires) { if (!vis(h.y)) continue; const s = wireState(h, o.st), f = Math.floor(t * 24), r = rng(f * 31 + h.y * 10 | 0), b = s === 2 ? 1 : s ? (Math.floor(t * 9) % 2 ? .8 : .25) : .08; for (const e of [-1, 1]) spr.put(CELL.isik, e * 3.5, h.y, .3, 1.7, 1.7, 0, 1, .2, .1, b, 1); if (s === 1) for (let k = 0; k < 13; k++) spr.put(CELL.nokta, -3.2 + k * .533, h.y, .1, .09, .09, 0, 1, .25, .12, .5 * b + .2); if (s === 2) { spr.put(CELL.isik, 0, h.y, -.4, 10, 2.6, 0, 1, .15, .06, .5, 1); for (let c = 0; c < 2; c++) { let px = -3.4, py = h.y; for (let k = 1; k <= 14; k++) { const nx = -3.4 + 6.8 * k / 14, ny = h.y + (k === 14 ? 0 : (r() - .5) * (c ? .6 : .3)), L = Math.hypot(nx - px, ny - py), a = Math.atan2(ny - py, nx - px); spr.put(CELL.nokta, (px + nx) / 2, (py + ny) / 2, .1, L * 2.2, c ? .1 : .24, a, 1, c ? .3 : .12, c ? .15 : .05, 1); if (!c) spr.put(CELL.nokta, (px + nx) / 2, (py + ny) / 2, .12, L * 2.1, .09, a, 1, .85, .7, 1); px = nx; py = ny; } } } }
      // çan
      if (vis(lv.top)) { W.sv += (-W.sw * 46 - W.sv * 1.1) * o.dt; W.sw += W.sv * o.dt; W.b.rotation.z = W.sw * .5; W.k.rotation.z = W.sw * .85; W.b.position.set(Math.sin(W.sw * .5) * .8, .8 - Math.cos(W.sw * .5) * .8, 0); spr.put(CELL.isik, 0, lv.top + .7, -.9, 6, 6, 0, 1, .74, .3, .3 + .1 * Math.sin(t * 2.4), 1); }
      // duman, alev
      for (const p of o.parts) { const k = p.t / p.life, s = p.r * (.6 + k * 1.0) * 2.4, a = Math.min(1, (1 - k) * 1.7) * (p.a || .9), h = p.hot ? Math.max(0, 1 - k * 2.6) : 0; if (p.k === 'kiv') spr.put(CELL.kivilcim, X(p.x), p.y, .3, p.r * (1 - k) * 3, p.r * (1 - k) * 3, p.x * 3 + k * 3, p.c[0], p.c[1], p.c[2], 1, .9); else if (p.dark) spr.put(CELL.nokta, X(p.x), p.y, .2, p.r * 2, p.r * 2, 0, .36, .34, .3, a); else spr.put(CELL.puf, X(p.x), p.y, p.z || 0, s, s, p.q || 0, 1, 1 - h * .3, 1 - h * .68, a); }
      if (o.jetK > .1) for (let i = 0; i < 2; i++) { D.noz[i].getWorldPosition(v); D.noz[i].getWorldQuaternion(O.quaternion); wall.set(0, -1, 0).applyQuaternion(O.quaternion); const a = Math.atan2(wall.y, wall.x) + Math.PI / 2, L = (1.25 + o.pose.p * .55) * o.jetK * (.85 + Math.random() * .3); for (const [w, l, cr, cg, cb, al] of [[.52, 1, 1, .32, .04, .85], [.34, .72, 1, .68, .1, .95], [.17, .46, 1, .97, .75, 1]]) spr.put(CELL.alev, v.x + wall.x * L * l * .42, v.y + wall.y * L * l * .42, v.z + .05, w, L * l, a, cr, cg, cb, al); spr.put(CELL.isik, v.x, v.y - .3, v.z + .1, 2.2, 2.2, 0, 1, .5, .15, .5 * o.jetK, 1); }
      for (const r of o.rings) { const k = r.t / .45, s = (1 + (1 - (1 - k) ** 3) * 2.2) * (r.s || 1); spr.put(CELL.halka, X(r.x), r.y, .4, s, s, 0, 1, .92, .6, (1 - k) * .9); }
      // tank göstergesi: kurbağanın yanında yay
      if (o.gauge > .03) for (let i = 0; i < 9; i++) { const q = 2.35 + i * .2, f = o.fuel * 9 - (8 - i) > .15, w = f ? .17 : .11; spr.put(CELL.nokta, hx + Math.cos(q) * 1.22, o.y + .1 + Math.sin(q) * 1.22, .5, w + .06, w + .06, 0, .03, .1, .12, .55 * o.gauge); spr.put(CELL.nokta, hx + Math.cos(q) * 1.22, o.y + .1 + Math.sin(q) * 1.22, .51, w, w, 0, ...(o.dry ? [1, .45, .1] : f ? [.55, 1, .85] : [.4, .55, .55]), (f || o.dry ? 1 : .5) * o.gauge); }
      // havada toz
      for (let i = 0; i < 26; i++) { const y = ((i * 7.13 + t * (.1 + i % 3 * .06) - o.cam) % (tall + 4) + tall + 4) % (tall + 4) + o.cam - 2; spr.put(CELL.nokta, Math.sin(i * 12.9 + t * .15) * 3.9, y, -4 + i % 5, .05, .05, 0, 1, .85, .6, .4); }
      // dil
      const q = W.tongue; tongue.visible = tip.visible = false; if (q) { q.t += o.dt; const k = q.t / .16, e = Math.sin(Math.min(1, k) * Math.PI); if (k >= 1) W.tongue = null; else { D.mouth.getWorldPosition(v); v.z += .12; wall.set(v.x + (q.x - v.x) * e, v.y + (q.y - v.y) * e, .3); tongue.position.copy(v); wall.sub(v); const L = wall.length(); if (L > .05) { tongue.scale.set(1, L, 1); tongue.quaternion.setFromUnitVectors(up, wall.normalize()); tip.position.copy(v).addScaledVector(wall, L); tongue.visible = tip.visible = true; } if (k > .45) spr.put(CELL.bocekA, tip.position.x, tip.position.y, .45, .5, .5, 0, 1, 1, 1, 1); } }
      spr.flush(); R.render(S, cam);
    } };
  return api;
}
