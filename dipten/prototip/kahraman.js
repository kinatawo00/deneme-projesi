/* Kahraman: Belkıs. Beden tek çizim, ince bir ağa gerili (yapim/kiz.py); saç ve kuşak canlı tutamlar (sac.js).
   Hareketin tamamı hızdan doğar, klip yok: eğilme, bacak, kol, saç aynı fizikten okunur. */
import * as THREE from 'three';
import { V, I, NOK } from './model/kiz.js';
import { tutamlar } from './sac.js';
const BOY = 1.65, PX = BOY / (NOK.topuk[1] - NOK.bas[1]), MX = NOK.orta[0], MY = NOK.orta[1], YON = NOK.yon; // YON: çizimin baktığı taraf
const px = q => [(q[0] - MX) * PX, (MY - q[1]) * PX];
// k: kökün yeri [sırta doğru, yukarı], b boy, e en, y yelpaze, d dalga, f faz, r 0 saç 1 gölge saç 2 kuşak
const L = [
  { k: [.02, -.02], b: 1.05, e: .07, y: .30, d: .30, f: 1.0, r: 2 }, { k: [.03, .03], b: .80, e: .06, y: .62, d: .34, f: 3.1, r: 2 },
  { k: [.05, -.12], b: 1.35, e: .13, y: .02, d: .26, f: .4, r: 1 }, { k: [.07, .02], b: 1.40, e: .13, y: .58, d: .30, f: 2.2, r: 1 },
  { k: [.02, -.16], b: 1.15, e: .11, y: -.12, d: .28, f: 4.0, r: 0 }, { k: [.05, -.07], b: 1.62, e: .13, y: .16, d: .29, f: 5.2, r: 0 },
  { k: [.05, .00], b: 1.52, e: .125, y: .40, d: .31, f: 1.6, r: 0 }, { k: [.03, .06], b: 1.34, e: .11, y: .66, d: .34, f: 3.3, r: 0 }, { k: [.00, .10], b: 1.05, e: .085, y: .95, d: .40, f: .2, r: 0 } ];
function haleAgi() { // başının arkasındaki altın halka: ince çember + kısa ışınlar, tek çizim
  const P = [], C = [], ek = (r0, r1, c, a0 = 0, a1 = 6.2832, n = 40) => { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, k = [[r0, a], [r1, a], [r1, b], [r0, a], [r1, b], [r0, b]]; for (const [r, q] of k) { P.push(Math.cos(q) * r, Math.sin(q) * r, 0); C.push(...c); } } }, K = [.012, .016, .035], A = [1, .62, .10], isin = (g, u, c) => { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, x = Math.cos(a), y = Math.sin(a), r = .40, R = r + u * (i % 2 ? .6 : 1); P.push(x * r - y * g, y * r + x * g, 0, x * r + y * g, y * r - x * g, 0, x * R, y * R, 0); C.push(...c, ...c, ...c); } };
  isin(.062, .20, K); ek(.315, .455, K); isin(.030, .13, A); ek(.35, .42, A); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false, transparent: true }));
}
export function kahraman() {
  const n = V.length / 6, p = new Float32Array(n * 3), uv = new Float32Array(n * 2), w = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const q = i * 6; [p[i * 3], p[i * 3 + 1]] = px([V[q], V[q + 1]]); uv[i * 2] = V[q + 2]; uv[i * 2 + 1] = V[q + 3]; w[i * 2] = V[q + 4]; w[i * 2 + 1] = V[q + 5]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('w', new THREE.BufferAttribute(w, 2)); g.setIndex(I);
  const t = new THREE.TextureLoader().load('doku/kiz.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const v2 = q => ({ value: new THREE.Vector2(...px(q)) });
  const U = { map: { value: t }, bel: v2(NOK.bel), om: v2(NOK.omuz), kol: { value: 0 }, bac: { value: 0 }, dal: { value: 0 }, isi: { value: 0 }, sol: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 w; uniform vec2 bel,om; uniform float kol,bac,dal; varying vec2 u; varying float y;
vec2 don(vec2 p,vec2 c,float a){ float s=sin(a),k=cos(a); p-=c; return vec2(k*p.x-s*p.y,s*p.x+k*p.y)+c; }
void main(){ vec2 p=position.xy; y=p.y; p=don(p,om,kol*w.y); p=don(p,bel,bac*w.x); p.x+=sin(dal-w.x*4.)*.035*w.x; u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.); }`,
    fragmentShader: `uniform sampler2D map; uniform float isi,sol; varying vec2 u; varying float y;
void main(){ vec4 c=texture2D(map,u,-.6); if(c.a<.01) discard; c.rgb+=c.rgb*vec3(.55,.24,.02)*clamp((-.1-y)*1.1,0.,1.)*isi; c.rgb=mix(c.rgb,vec3(dot(c.rgb,vec3(.3,.6,.1)))*vec3(.55,.6,.75),sol); gl_FragColor=c;
#include <colorspace_fragment>
}` });
  const root = new THREE.Group(), don = new THREE.Group(), ag = new THREE.Mesh(g, m), T = tutamlar(L), nok = q => { const o = new THREE.Object3D(); o.position.set(...px(q), .05); don.add(o); return o; };
  root.add(T.ag, don); don.add(ag); ag.frustumCulled = false; ag.renderOrder = 6; T.ag.renderOrder = 5; const hale = haleAgi(); hale.renderOrder = 4; hale.position.set(...px(NOK.hale), 0); don.add(hale);
  const uc = nok(NOK.alev), mouth = nok(NOK.yuz), bs = px(NOK.basarka), bl = px(NOK.sirt), q = { yon: 1, yv: 0, eg: 0, ev: 0, kol: 0, kv: 0, bac: 0, bv: 0, yer: 0, gv: 0 }, kk = [0, 0];
  const yay = (a, b, h, K, C, dt) => { q[b] += ((h - q[a]) * K - q[b] * C) * dt; q[a] += q[b] * dt; }; let taraf = 1, son = 0;
  return { root, noz: [uc], mouth, mats: [m, T.ag.material],
    pose(o) { // vx vy jet p ground dead won rot t dt sq
      const D = Math.min(o.dt, .05), k = Math.max(1, Math.ceil(D / .008)), dt = D / k, { vx, vy } = o, hiz = Math.min(1, Math.hypot(vx, vy) / 9);
      if (Math.abs(vx) > 1.6 && !o.dead && Math.sign(vx) !== taraf && o.t - son > .09) { taraf = Math.sign(vx); son = o.t; }
      const X = Math.max(-1, Math.min(1, vx / 10)), eg = o.dead ? 0 : -X * (o.jet ? .42 : .55), bac = o.dead ? .3 : o.ground ? .04 : o.jet ? -.05 : vy < 0 ? Math.min(.5, -vy * .06) : .12;
      for (let i = 0; i < k; i++) { yay('yon', 'yv', taraf, 300, 30, dt); yay('yer', 'gv', o.ground ? .30 : 0, 420, 34, dt); yay('eg', 'ev', eg, 150, 17, dt); yay('bac', 'bv', bac + Math.abs(X) * .22, 110, 12, dt); yay('kol', 'kv', o.won ? 0 : o.jet ? 0 : NOK.kolin * (o.ground ? 1 : vy < 0 ? .55 : .8) + Math.sin(o.t * 2.6) * .05, 140, 14, dt); }
      const e = Math.sign(q.yon) * Math.max(.1, Math.abs(q.yon)), sx = e * YON * (1 - o.sq * .5), sy = 1 + o.sq, r = (o.dead ? o.rot : 0) + q.eg, c = Math.cos(r), s = Math.sin(r);
      don.scale.set(sx, sy, 1); don.rotation.z = r; don.position.y = q.yer; const st = o.dead ? 1 : 0, S = U.sol.value += (st - U.sol.value) * Math.min(1, D * 9); T.sol.value = S; U.isi.value += ((o.jet ? 1 : 0) - U.isi.value) * Math.min(1, D * 16); T.isi.value = U.isi.value * .6;
      U.kol.value = q.kol; U.bac.value = -q.bac * YON; hale.rotation.z = o.t * .35; hale.material.color.setScalar(1 - S * .75); U.dal.value = o.t * (3 + hiz * 5);
      // saçın gördüğü rüzgâr: hızın tersi + yerçekimi + sırta doğru hafif esinti
      const wx = -vx * .14 - e * (o.jet ? .42 : .35), wy = -vy * .16 - (o.jet ? .8 : .55);
      T.adim(D, o.t, wx, wy, l => { const a = L[l], b = a.r > 1 ? bl : bs, x = b[0] * sx - e * a.k[0], y = (b[1] + a.k[1]) * sy; kk[0] = c * x - s * y; kk[1] = s * x + c * y + q.yer; return kk; }, e < 0 ? -1 : 1, hiz);
    } };
}
