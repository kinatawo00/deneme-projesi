/* Hareketli kareler: duman, alev, parıltı, ateşböceği, kıvılcım. Hepsi tek örneklemeli ağ, tek çizim. */
import * as THREE from 'three';
export const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
export const CELL = { puf: 0, isik: 1, halka: 2, alev: 3, bocekA: 4, bocekB: 5, nokta: 6, kivilcim: 7, baklava: 8, hale: 9 };
function spriteSheet() {
  const c = paint(1024, 768, g => {
    // vitray çizgisi: düz alan, sert kenarlı ikinci ton, mürekkep kontur. Bulanık geçiş yok
    const INK = '#0e0e13', at = (i, f) => { g.save(); g.beginPath(); g.rect((i % 4) * 256 + 2, (i >> 2) * 256 + 2, 252, 252); g.clip(); g.translate((i % 4) * 256 + 128, (i >> 2) * 256 + 128); g.lineJoin = g.lineCap = 'round'; f(); g.restore(); }, dai = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); };
    at(0, () => { const B = [[0, 8, 74], [-44, 22, 46], [46, 18, 48], [-18, -40, 48], [30, -34, 42]]; for (const [x, y, r] of B) dai(x, y, r + 7, INK); for (const [x, y, r] of B) dai(x, y, r, '#a9b7bd'); g.globalCompositeOperation = 'source-atop'; for (const [x, y, r] of B) dai(x - 13, y - 15, r - 4, '#fff'); g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.arc(-20, -2, 26, 2.4, 5); g.moveTo(44, 8); g.arc(30, 8, 20, 0, 2.2); g.stroke(); });
    at(1, () => { for (const [r, a] of [[124, .10], [84, .16], [48, .34]]) dai(0, 0, r, `rgba(255,255,255,${a})`); });
    at(2, () => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 104, 0, 6.3); g.stroke(); });
    at(3, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-34, -100); g.bezierCurveTo(-66, -44, -58, -6, -34, 34); g.quadraticCurveTo(-26, 12, -20, 4); g.bezierCurveTo(-22, 50, -10, 88, 6, 122); g.bezierCurveTo(8, 84, 16, 50, 22, 18); g.quadraticCurveTo(28, 28, 32, 50); g.bezierCurveTo(60, 0, 66, -44, 34, -100); g.quadraticCurveTo(0, -124, -34, -100); g.fill(); });
    for (const k of [0, 1]) at(4 + k, () => { const el = (x, y, a, b, r, c, w) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 6.3); g.fillStyle = c; g.fill(); if (w) { g.strokeStyle = INK; g.lineWidth = w; g.stroke(); } };
      for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.rotate(k ? .5 : -.35); el(50, -28, 46, 22, -.35, '#dff4f0', 9); g.strokeStyle = '#2f8f93'; g.lineWidth = 4; g.beginPath(); g.moveTo(16, -18); g.lineTo(80, -40); g.moveTo(36, -24); g.lineTo(62, -16); g.stroke(); g.restore(); }
      el(0, -34, 22, 18, 0, '#7a4d22', 9); el(0, 22, 36, 44, 0, '#ffb81f', 10); g.save(); g.beginPath(); g.ellipse(0, 22, 31, 39, 0, 0, 6.3); g.clip(); el(-13, 10, 21, 34, 0, '#fff3b8'); g.fillStyle = INK; g.fillRect(-40, -4, 80, 9); g.restore(); dai(-9, -38, 5, '#fff'); dai(9, -38, 5, '#fff'); });
    at(8, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -112); g.lineTo(86, 0); g.lineTo(0, 112); g.lineTo(-86, 0); g.fill(); });
    at(6, () => { dai(0, 0, 60, '#fff'); });
    at(7, () => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 26 : i % 4 ? 70 : 112, a = i * Math.PI / 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });
    at(9, () => { dai(0, 0, 122, INK); dai(0, 0, 114, '#d9a243'); dai(0, 0, 105, INK); dai(0, 0, 99, '#16294a'); }); // ateşböceğinin yuvası: ince altın halka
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
