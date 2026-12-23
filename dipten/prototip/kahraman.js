/* Kahraman: güneş tanrıçası. Katmanlar arkadan öne: hale, arka saç, gövde (ince ağa gerili), ön saç, baş.
   Klip yok: eğilme, kol, etek, pelerin, saç ve başın dönüşü hep hızdan doğar (yapim/kiz.py, sac.js). */
import * as THREE from 'three';
import { V, I, BAS } from './model/kiz.js';
import { tutamlar, ruzgar, SAC_U } from './sac.js';
const PX = 1.62 / 843, MX = 417, MY = 700, BO = .66, px = (x, y) => [(x - MX) * PX, (MY - y) * PX]; // 843: çeneden ayak ucuna; BO: başın gövdeye oranı
const ARKA = [], ON = [];
for (const s of [-1, 1]) { const a = s > 0 ? .8 : 0, t = (x, y, b, e, ac, f, r, u, d = .22) => ({ k: [s * x, y], b, e, y: s * ac, d, f: f + a, r, u: s * u });
  ARKA.push(t(.05, .02, 1.55, .135, .02, 1.1, 1, .5), t(.13, .03, 1.50, .125, .26, 1.7, 1, .7), t(.17, .10, 1.45, .062, .72, 2.5, 0, 1.5), t(.19, .06, 1.75, .072, .58, 1.9, 0, 1.2), t(.20, .00, 1.60, .070, .46, 1.3, 0, -1.1), t(.19, -.06, 1.95, .078, .36, .7, 0, 1.0), t(.17, -.12, 1.70, .070, .25, .1, 0, -.9), t(.14, -.16, 1.85, .066, .13, -.6, 0, 1.3));
  ON.push(t(.21, -.15, 1.35, .050, .20, .4 + a, 0, s > 0 ? -1.5 : 1.3), t(.235, -.10, 1.05, .036, .42, 1.5, 0, 1.6)); }
const DOKU = n => { const t = new THREE.TextureLoader().load('doku/' + n + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export function kahraman() {
  const n = V.length / 7, p = new Float32Array(n * 3), uv = new Float32Array(n * 2), w = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const q = i * 7; [p[i * 3], p[i * 3 + 1]] = px(V[q], V[q + 1]); uv[i * 2] = V[q + 2]; uv[i * 2 + 1] = V[q + 3]; for (let k = 0; k < 3; k++) w[i * 3 + k] = V[q + 4 + k]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('w', new THREE.BufferAttribute(w, 3)); g.setIndex(I);
  const FS = `uniform sampler2D map; uniform float isi,sol; varying vec2 u; varying float y;
void main(){ vec4 c=texture2D(map,u,-.7); if(c.a<.01) discard; c.rgb+=c.rgb*vec3(.5,.2,.02)*step(.5,clamp((-.25-y)*1.4,0.,1.)*isi+.0)*.6; c.rgb=mix(c.rgb,vec3(dot(c.rgb,vec3(.3,.6,.1)))*vec3(.55,.6,.75),sol); gl_FragColor=c;
#include <colorspace_fragment>
}`, U = { map: { value: DOKU('kiz') }, kol: { value: new THREE.Vector2() }, bac: { value: 0 }, pel: { value: new THREE.Vector2() }, t: { value: 0 }, isi: SAC_U.isi, sol: SAC_U.sol };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fragmentShader: FS, side: THREE.DoubleSide, vertexShader: `attribute vec3 w; uniform vec2 pel,kol; uniform float bac,t; varying vec2 u; varying float y;
vec2 don(vec2 p,vec2 c,float a){ float s=sin(a),k=cos(a); p-=c; return vec2(k*p.x-s*p.y,s*p.x+k*p.y)+c; }
void main(){ vec2 p=position.xy; y=p.y; float s=sign(w.y); p=don(p,vec2(s*.14,.55),(s>0.?kol.y:kol.x)*w.y); p.x+=.055*sin((p.y+.1)*3.4)*smoothstep(.75,.3,p.y); p=don(p,vec2(0.,.34),bac*w.x); float k=abs(w.z);
p+=vec2(w.z*pel.x*.35+pel.x*k*.2,pel.y*k)+vec2(sin(t*5.2+position.y*5.+s)*.045,cos(t*4.6+position.x*6.)*.04)*k; p.x+=sin(t*4.-w.x*4.)*.02*w.x; u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.); }` });
  const duz = (doku, W, H) => new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({ uniforms: { map: { value: DOKU(doku) }, isi: { value: 0 }, sol: SAC_U.sol }, transparent: true, depthWrite: false, side: THREE.DoubleSide, fragmentShader: FS, vertexShader: 'varying vec2 u; varying float y; void main(){ u=uv; y=0.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }' }));
  const root = new THREE.Group(), don = new THREE.Group(), ag = new THREE.Mesh(g, m), bk = PX * BO, bas = new THREE.Group(), yuz = duz('kiz_bas', (BAS[2] - BAS[0]) * bk, (BAS[3] - BAS[1]) * bk), hale = duz('kiz_hale', 1.46, 1.46), A = tutamlar(ARKA), O = tutamlar(ON), F = ruzgar();
  // baş boynun dibinden (yaka) döner: g3'te çene (392, 695), yaka altı (400, 790)
  const boyun = px(418, 392), CX = (BAS[0] + BAS[2]) / 2, CY = (BAS[1] + BAS[3]) / 2; bas.position.set(...boyun, 0); yuz.position.set((CX - 402) * bk, (796 - CY) * bk, 0); bas.add(yuz); don.add(hale, ag, bas); root.add(don, A.ag, O.ag);
  hale.renderOrder = 12; A.ag.renderOrder = 13; ag.renderOrder = 14; O.ag.renderOrder = 15; yuz.renderOrder = 16; // parıltı ve duman (10) hep arkasında: yüzü yanmaz
  ag.frustumCulled = false;
  const nok = (x, y) => { const o = new THREE.Object3D(); o.position.set(x, y, .05); don.add(o); return o; }, uc = nok(px(412, 1190)[0], px(412, 1175)[1]), kafa = [boyun[0], boyun[1] + .48], mouth = nok(kafa[0], kafa[1] - .1);
  const q = { eg: 0, ev: 0, kol: 0, kv: 0, kol2: 0, kv2: 0, bac: 0, bv: 0, yer: 0, gv: 0, bx: 0, bv2: 0, py: 0, pv: 0 }, yay = (a, b, h, K, C, dt) => { q[b] += ((h - q[a]) * K - q[b] * C) * dt; q[a] += q[b] * dt; }, kk = [0, 0]; let ilk = true, sy0 = 0; const kis = v => Math.max(-1, Math.min(1, v));
  return { root, noz: [uc], mouth, mats: [m],
    pose(o) { // vx vy jet p ground dead won rot t dt sq look
      const D = Math.min(o.dt, .05), k = Math.max(1, Math.ceil(D / .008)), dt = D / k, { vx, vy } = o, hiz = Math.min(1, Math.hypot(vx, vy) / 9), X = kis(vx / 10), dus = Math.min(1, Math.max(0, -vy / 8));
      if (ilk || Math.abs(root.position.y - sy0) > 1.2 || !o.dt && o.ground) { ilk = false; q.yer = o.ground ? .48 : 0; q.gv = 0; } sy0 = root.position.y; // doğuşta ve ışınlanınca hemen yere bas
      const kol = o.dead ? .9 : o.won ? 1.25 : o.jet ? -.30 : o.ground ? -.22 : -.05 + dus * .95;
      for (let i = 0; i < k; i++) { yay('eg', 'ev', o.dead ? 0 : -X * .46, 150, 17, dt); yay('kol', 'kv', kol + Math.sin(o.t * 2.4) * .05, 130, 13, dt); yay('kol2', 'kv2', (o.dead || o.won ? kol : o.jet ? 1.05 - Math.max(0, X) * .5 : o.ground ? -.1 : kol + .25) + Math.sin(o.t * 2.1 + 1) * .06, 110, 13, dt); yay('bac', 'bv', o.dead ? .3 : -X * .34, 90, 11, dt); yay('yer', 'gv', o.ground ? .48 : 0, 420, 34, dt); yay('bx', 'bv2', X, 170, 20, dt); yay('py', 'pv', o.dead ? .2 : o.jet ? -.10 : dus * .42, 90, 11, dt); }
      const sx = 1 - o.sq * .5, sy = 1 + o.sq, r = (o.dead ? o.rot : 0) + q.eg, c = Math.cos(r), s = Math.sin(r); don.scale.set(sx, sy, 1); don.rotation.z = r; don.position.y = q.yer;
      SAC_U.sol.value += ((o.dead ? 1 : 0) - SAC_U.sol.value) * Math.min(1, D * 9); SAC_U.isi.value += ((o.jet ? 1 : 0) - SAC_U.isi.value) * Math.min(1, D * 16);
      U.kol.value.set(q.kol, q.kol2); U.bac.value = q.bac; U.t.value = o.t; U.pel.value.set(-X * .5, q.py);
      // baş gidilen yöne döner: hale ters yana kayar, derinlik oradan okunur
      const by = kis(-vy / 12) * .03; bas.position.x = boyun[0] + q.bx * .035; bas.position.y = boyun[1] - by; bas.rotation.z = -q.eg * .55 - q.bx * .05; yuz.scale.x = 1 - Math.abs(q.bx) * .07; hale.position.set(kafa[0] - q.bx * .06, kafa[1] + .03 + by, 0); hale.rotation.z = o.t * .22;
      F.adim(D, -vx * .15 + Math.sin(o.t * 1.3) * .06, -vy * .17 - (o.jet ? .85 : .5)); const kok = T => { const x = (kafa[0] + q.bx * .02 + T.k[0]) * sx, y = (kafa[1] + T.k[1]) * sy; kk[0] = c * x - s * y; kk[1] = s * x + c * y + q.yer; return kk; }; const sb = 1 - .3 * kis(Math.max(0, F[4].y) * 1.4); A.kur(F, o.t, hiz, kok, sb); O.kur(F, o.t, hiz, kok, sb);
    } };
}
