/* Hareketli kareler: duman, alev, parıltı, ateşböceği, kıvılcım. Hepsi tek örneklemeli ağ, tek çizim. */
import * as THREE from 'three';
export const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
export const CELL = { puf: 0, isik: 1, halka: 2, alev: 3, bocekA: 4, bocekB: 5, nokta: 6, kivilcim: 7, baklava: 8 };
function spriteSheet() {
  const c = paint(1024, 768, g => {
    const at = (i, f) => { g.save(); g.translate((i % 4) * 256 + 128, (i >> 2) * 256 + 128); f(); g.restore(); }, rad = (r, s) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); s.forEach(([o, k]) => q.addColorStop(o, k)); return q; };
    at(0, () => { g.fillStyle = '#fff'; g.beginPath(); for (const [x, y, r] of [[0, 8, 78], [-44, 22, 50], [46, 18, 52], [-18, -40, 52], [30, -34, 46]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.3); } g.fill(); g.globalCompositeOperation = 'source-atop'; const q = g.createLinearGradient(-60, -90, 50, 100); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.45, 'rgba(150,178,196,.10)'); q.addColorStop(1, 'rgba(96,126,150,.75)'); g.fillStyle = q; g.fillRect(-128, -128, 256, 256); g.globalCompositeOperation = 'source-over'; });
    at(1, () => { g.fillStyle = rad(126, [[0, 'rgba(255,255,255,1)'], [.18, 'rgba(255,255,255,.62)'], [.45, 'rgba(255,255,255,.2)'], [.75, 'rgba(255,255,255,.05)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(-128, -128, 256, 256); });
    at(2, () => { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 104, 0, 6.3); g.stroke(); });
    at(3, () => { const q = g.createLinearGradient(0, -110, 0, 118); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.5, 'rgba(255,255,255,.85)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(-34, -104); g.bezierCurveTo(-72, -40, -46, 30, 0, 120); g.bezierCurveTo(46, 30, 72, -40, 34, -104); g.quadraticCurveTo(0, -122, -34, -104); g.fill(); });
    for (const k of [0, 1]) at(4 + k, () => { g.fillStyle = 'rgba(214,240,255,.75)'; for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.rotate(k ? .5 : -.35); g.beginPath(); g.ellipse(44, -26, 46, 22, -.35, 0, 6.3); g.fill(); g.restore(); } g.fillStyle = '#3a2a1c'; g.beginPath(); g.ellipse(0, -30, 21, 19, 0, 0, 6.3); g.fill(); g.fillStyle = '#5b3a22'; g.beginPath(); g.ellipse(0, -8, 23, 22, 0, 0, 6.3); g.fill(); g.fillStyle = '#fff2a0'; g.beginPath(); g.ellipse(0, 26, 29, 32, 0, 0, 6.3); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-7, 20, 10, 13, 0, 0, 6.3); g.fill(); g.beginPath(); g.arc(-9, -34, 6, 0, 6.3); g.arc(9, -34, 6, 0, 6.3); g.fill(); });
    at(8, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -112); g.lineTo(86, 0); g.lineTo(0, 112); g.lineTo(-86, 0); g.fill(); });
    at(6, () => { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 60, 0, 6.3); g.fill(); });
    at(7, () => { g.fillStyle = rad(110, [[0, '#fff'], [1, 'rgba(255,255,255,0)']]); g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 16 : 112, a = i * Math.PI / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class Sprites {
  constructor(max) { this.isi = 1;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.max = max; this.n = 0; this.ur = { start: 0, count: 0 }; this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4); this.c = new Float32Array(max * 4);
    this.at = [['iA', this.a], ['iB', this.b], ['iC', this.c]].map(([k, v]) => { const q = new THREE.InstancedBufferAttribute(v, 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return q; });
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { map: { value: spriteSheet() } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iA,iB,iC;varying vec2 u;varying vec4 c;varying float ad;
void main(){float s=sin(iB.z),k=cos(iB.z);vec2 p=position.xy*iB.xy;p=vec2(k*p.x-s*p.y,s*p.x+k*p.y);float f=floor(iB.w);ad=fract(iB.w)*2.;
u=(vec2(mod(f,4.),2.-floor(f/4.))+position.xy+.5)/vec2(4.,3.);c=iC;gl_Position=projectionMatrix*viewMatrix*vec4(iA.xyz+vec3(p,0.),1.);}`,
      fragmentShader: `uniform sampler2D map;varying vec2 u;varying vec4 c;varying float ad;
void main(){vec4 t=texture2D(map,u);float a=t.a*c.a;gl_FragColor=vec4(t.rgb*c.rgb*a,a*(1.-ad));
#include <colorspace_fragment>
}` }));
    this.m.frustumCulled = false; this.m.renderOrder = 10; this.g = g;
  }
  reset() { this.n = 0; }
  // add: 0 düz, 1 ışık gibi toplanır
  put(cell, x, y, z, w, h, r, R, G, B, A, add = 0) {
    if (add === 1) A *= this.isi; if (this.n >= this.max || A <= .004) return; const i = this.n++ * 4, { a, b, c } = this;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; b[i] = w; b[i + 1] = h; b[i + 2] = r; b[i + 3] = cell + add * .5 - (add ? .0001 : 0); c[i] = R; c[i + 1] = G; c[i + 2] = B; c[i + 3] = A;
  }
  flush() { this.g.instanceCount = this.n; this.ur.count = this.n * 4; for (const q of this.at) { q.updateRanges[0] = this.ur; q.needsUpdate = true; } }
}
