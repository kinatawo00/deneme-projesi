/* yapim/sdf.py paketini açar: konum, normal, köşe rengi */
import * as THREE from 'three';
export function reader({ head, data }) { // yapim/sdf.py paketini açar
  const bin = Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer, memo = {};
  return k => {
    if (memo[k]) return memo[k]; const h = head[k], g = new THREE.BufferGeometry(), p = new Int16Array(bin, h.p, h.nv * 3), f = new Float32Array(p.length); for (let i = 0; i < p.length; i++) f[i] = p[i] / 32767 * h.s;
    const c = new Uint8Array(bin, h.c, h.nv * 3), cf = new Float32Array(c.length); for (let i = 0; i < c.length; i++) cf[i] = Math.pow(c[i] / 255, 2.2);
    g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bin, h.n, h.nv * 3), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(cf, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, h.i, h.nt * 3), 1)); return memo[k] = g;
  };
}
