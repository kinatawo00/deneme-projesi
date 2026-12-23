/* Saç: kökten uca rüzgârı gecikerek izleyen tutamlar. g3'ün çizgisi: düz krem dolgu, tek gölge tonu, ince mürekkep teller, kalın dış kontur.
   Tutam biçimi her karede yönlerin toplamından kurulur: kopmaz, dolanmaz, ışınlanınca patlamaz. Bir küme tek ağ, tek çizim. */
import * as THREE from 'three';
const N = 26, G = 9; // tutam başına boğum, rüzgâr zinciri uzunluğu
export const SAC_U = { sol: { value: 0 }, isi: { value: 0 } };
let mal; const malzeme = () => mal || (mal = new THREE.ShaderMaterial({ uniforms: SAC_U, side: THREE.DoubleSide, depthWrite: false, transparent: true,
  vertexShader: `attribute vec4 b; varying vec4 v; void main(){ v=b; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float sol,isi; varying vec4 v;
void main(){ float x=v.x,s=v.y,w=fwidth(x)*.8+.01; vec3 c=vec3(.0028,.0035,.008);
 if(v.z<8.){ vec3 a=vec3(1.,.93,.70),o=vec3(.90,.70,.37); if(v.z>.5){ a=vec3(.80,.57,.27); o=vec3(.60,.37,.14); }
  vec3 d=mix(a,o,smoothstep(-w,w,x-.48-.2*sin(s*5.+v.w)));
  float z=clamp(.11/w,0.,1.),k=(1.-smoothstep(.45,.95,s))*smoothstep(.03,.2,s),t=min(abs(x-.18-.3*sin(s*3.2+v.w)),abs(x+.40-.2*sin(s*4.1+v.w*2.)));
  d=mix(d,vec3(.05,.03,.022),(1.-smoothstep(.03*k,.03*k+w*1.2,t))*step(.02,k)*.8*z);
  d=mix(d,vec3(.05,.03,.022),smoothstep(.93-w,.93+w,abs(x))*(.35+.55*z)*smoothstep(.0,.1,s)); d+=d*vec3(.4,.16,.02)*isi*smoothstep(.3,1.,s); c=d; }
 c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(.55,.6,.75),sol); gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` }));
export const ruzgar = () => { const F = Array.from({ length: G + 1 }, () => ({ x: 0, y: -1, a: 0, b: 0 })); F.adim = (dt, x, y) => { const n = Math.max(1, Math.ceil(dt / .01)), h = dt / n; F[0].x = x; F[0].y = y; for (let q = 0; q < n; q++) for (let i = 1; i <= G; i++) { const f = F[i], p = F[i - 1]; f.a += ((p.x - f.x) * 560 - f.a * 32) * h; f.b += ((p.y - f.y) * 560 - f.b * 32) * h; f.x += f.a * h; f.y += f.b * h; } }; return F; };
// k: kök (başa göre), b boy, e en, y yana açılma (işaretli), d dalga, f faz, r 0 saç 1 arka saç, u uç kıvrımı
export function tutamlar(L) {
  const M = L.length, nv = M * (N + 1) * 4, P = new Float32Array(nv * 3), U = new Float32Array(nv * 4), I = [];
  for (let kat = 0; kat < 2; kat++) for (let l = 0; l < M; l++) for (let i = 0; i <= N; i++) { // önce bütün konturlar, sonra dolgular: tutamlar tek kütle okunur, aralarında ince çizgi kalır
    const n = ((kat * M + l) * (N + 1) + i) * 2; for (let s = 0; s < 2; s++) U.set([s * 2 - 1, i / N, kat ? L[l].r : 9, L[l].f], (n + s) * 4);
    if (i < N) I.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); }
  const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(P, 3); pa.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pa); g.setAttribute('b', new THREE.BufferAttribute(U, 4)); g.setIndex(I);
  const ag = new THREE.Mesh(g, malzeme()); ag.frustumCulled = false; const cx = new Float32Array(N + 1), cy = new Float32Array(N + 1);
  return { ag, kur(F, t, hiz, kok, boy = 1) { // kok(l) -> [x, y]
    for (let l = 0; l < M; l++) { const T = L[l], seg = T.b * boy / N; let [x, y] = kok(T); cx[0] = x; cy[0] = y;
      for (let i = 1; i <= N; i++) { const s = i / N, u = s * G, j = Math.min(G - 1, u | 0), k = u - j; let dx = F[j].x + (F[j + 1].x - F[j].x) * k, dy = F[j].y + (F[j + 1].y - F[j].y) * k; const q = Math.hypot(dx, dy) || 1; dx /= q; dy /= q; dx += T.y * (.55 + .75 * Math.sin(Math.min(1, s * 1.5) * 3.1416)) * (.25 + .75 * Math.abs(dy));
        const yon = dy > 0 ? -1 : 1, a = T.d * (.25 + 1.1 * s) * Math.sin(t * (3.2 + hiz * 3) - s * 6.4 + T.f) + yon * (T.u * Math.max(0, s - .52) ** 1.3 * 5.2 - Math.sign(T.u) * .55 * Math.sin(Math.min(1, s / .6) * 3.1416)), m = Math.hypot(dx, dy) || 1, c = Math.cos(a) / m, z = Math.sin(a) / m; x += (c * dx - z * dy) * seg; y += (z * dx + c * dy) * seg; cx[i] = x; cy[i] = y; }
      for (let i = 0; i <= N; i++) { const s = i / N, A = Math.max(0, i - 1), B = Math.min(N, i + 1); let ex = cx[B] - cx[A], ey = cy[B] - cy[A]; const q = Math.hypot(ex, ey) || 1; ex /= q; ey /= q; const en = T.e * (.85 + 1.2 * s * (1 - s)) * Math.pow(1 - s, .7) * Math.sqrt(Math.min(1, .12 + s * 5));
        for (let kat = 0; kat < 2; kat++) { const o = ((kat * M + l) * (N + 1) + i) * 6, w = kat ? en : en + .02, uz = kat ? 0 : i === N ? .03 : 0, X = cx[i] + ex * uz, Y = cy[i] + ey * uz; P[o] = X - ey * w; P[o + 1] = Y + ex * w; P[o + 2] = 0; P[o + 3] = X + ey * w; P[o + 4] = Y - ex * w; P[o + 5] = 0; } } }
    pa.needsUpdate = true; } };
}
