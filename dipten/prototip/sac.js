/* Saç ve kuşak: kökten uca rüzgârı gecikerek izleyen kalın tutamlar. Tek ağ, tek çizim; çizgi ve ton gölgelendiricide.
   Tutam biçimi her karede yönlerin toplamından kurulur: kopmaz, dolanmaz, ışınlanınca patlamaz. */
import * as THREE from 'three';
const N = 14, G = 9; // tutam başına boğum, rüzgâr zinciri uzunluğu
// k: kök kayması (kafa çevresi), b: boy, e: en, y: yelpaze açısı, d: dalga genliği, f: faz, r: 0 saç 1 gölge saç 2 kuşak
export function tutamlar(L) {
  const M = L.length, nv = M * (N + 1) * 4, P = new Float32Array(nv * 3), U = new Float32Array(nv * 3), I = [], F = Array.from({ length: G + 1 }, () => ({ x: 0, y: -1, a: 0, b: 0 }));
  for (let kat = 0; kat < 2; kat++) for (let l = 0; l < M; l++) for (let i = 0; i <= N; i++) { // önce bütün konturlar, sonra bütün dolgular: tutamlar tek kütle okunur
    const n = (kat * M * (N + 1) + l * (N + 1) + i) * 2; for (let s = 0; s < 2; s++) { U[(n + s) * 3] = s * 2 - 1; U[(n + s) * 3 + 1] = i / N; U[(n + s) * 3 + 2] = kat ? L[l].r : 9; }
    if (i < N) I.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); }
  const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(P, 3); pa.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pa); g.setAttribute('b', new THREE.BufferAttribute(U, 3)); g.setIndex(I);
  const sol = { value: 0 }, isi = { value: 0 };
  const m = new THREE.ShaderMaterial({ uniforms: { sol, isi }, side: THREE.DoubleSide, depthWrite: false, transparent: true,
    vertexShader: `attribute vec3 b; varying vec3 v; void main(){ v=b; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float sol,isi; varying vec3 v;
void main(){ float x=v.x,s=v.y; vec3 c; float w=fwidth(x)*1.2+.02;
 if(v.z>8.) c=vec3(.012,.016,.035);
 else { vec3 a=vec3(1.,.93,.70),o=vec3(.93,.70,.33),k=vec3(.50,.27,.09); if(v.z>1.5){ a=vec3(.96,.40,.045); o=vec3(.72,.22,.02); k=vec3(.30,.07,.01); } else if(v.z>.5){ a=vec3(.86,.62,.29); o=vec3(.62,.38,.14); }
  c=mix(a,o,smoothstep(-.05-w,-.05+w,x-.25*sin(s*5.))); float t=abs(x-.34*sin(s*3.6+1.)); c=mix(k,c,smoothstep(.05,.05+w*1.6,t+step(.86,s)));
  if(v.z<.5) c=mix(c,vec3(1.,.985,.90),smoothstep(.16+w,.16,abs(x+.52))*smoothstep(.04,.16,s)*smoothstep(.8,.5,s)); c+=c*vec3(.45,.2,.03)*isi*smoothstep(.2,1.,s); }
 c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(.55,.6,.75),sol); gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` });
  const ag = new THREE.Mesh(g, m); ag.frustumCulled = false; const cx = new Float32Array(N + 1), cy = new Float32Array(N + 1);
  return { ag, sol, isi,
    // rx, ry: esen rüzgâr (dünya, birimsiz); kok(l) -> [x, y] kök noktası; arka: gövdenin sırtına bakan yön (-1/1)
    adim(dt, t, rx, ry, kok, arka, hiz) {
      const n = Math.max(1, Math.ceil(dt / .01)), h = dt / n; F[0].x = rx; F[0].y = ry;
      for (let q = 0; q < n; q++) for (let i = 1; i <= G; i++) { const f = F[i], p = F[i - 1], K = 620, C = 34; f.a += ((p.x - f.x) * K - f.a * C) * h; f.b += ((p.y - f.y) * K - f.b * C) * h; f.x += f.a * h; f.y += f.b * h; }
      for (let l = 0; l < M; l++) { const T = L[l], seg = T.b / N; let [x, y] = kok(l); cx[0] = x; cy[0] = y;
        for (let i = 1; i <= N; i++) { const s = i / N, u = s * G, j = Math.min(G - 1, u | 0), k = u - j; let dx = F[j].x + (F[j + 1].x - F[j].x) * k, dy = F[j].y + (F[j + 1].y - F[j].y) * k; const q = Math.hypot(dx, dy) || 1; dx /= q; dy /= q;
          const a = -arka * T.y * (1 - s * .75) * (dy > 0 ? -1 : 1) + T.d * (.25 + s) * Math.sin(t * (4.2 + hiz * 3) - s * 5.6 + T.f), c = Math.cos(a), z = Math.sin(a), w = 1 - s * .12; x += (c * dx - z * dy) * seg * w; y += (z * dx + c * dy) * seg * w; cx[i] = x; cy[i] = y; }
        for (let i = 0; i <= N; i++) { const s = i / N, A = Math.max(0, i - 1), B = Math.min(N, i + 1); let ex = cx[B] - cx[A], ey = cy[B] - cy[A]; const q = Math.hypot(ex, ey) || 1; ex /= q; ey /= q; const en = T.e * (T.r > 1 ? .55 + s * .6 - Math.max(0, s - .9) * 3 : (.42 + 2.7 * s * (1 - s)) * Math.pow(1 - s, .55) * 1.18);
          for (let kat = 0; kat < 2; kat++) { const o = ((kat * M + l) * (N + 1) + i) * 6, w = kat ? en : en + .046, uz = kat ? 0 : i === N ? .07 : 0, X = cx[i] + ex * uz, Y = cy[i] + ey * uz; P[o] = X - ey * w; P[o + 1] = Y + ex * w; P[o + 2] = 0; P[o + 3] = X + ey * w; P[o + 4] = Y - ex * w; P[o + 5] = 0; } } }
      pa.needsUpdate = true; } };
}
