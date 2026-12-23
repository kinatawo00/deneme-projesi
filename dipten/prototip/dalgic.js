/* Kahraman: ağır dalgıç. Hepsi geometri + malzeme, hazır model yok. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
const M = (o) => new THREE.MeshStandardMaterial(o);
export function weave(a = 236, b = 200, n = 128) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (((x >> 1) + (y >> 1)) % 2 ? a : b) + Math.random() * 18 - 9, i = (y * n + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = k; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); return t;
}
export function diver() {
  const w = weave(), suit = M({ color: 0xffb30f, roughness: .78, bumpMap: w, bumpScale: 1.2 }), suitD = M({ color: 0xb86f12, roughness: .9 }), brass = M({ color: 0xe08a52, metalness: 1, roughness: .24 }), brassD = M({ color: 0x9c5a2c, metalness: 1, roughness: .42 }),
    iron = M({ color: 0x3a4247, metalness: .85, roughness: .5 }), leather = M({ color: 0x4a2a1c, roughness: .7 }), glass = M({ color: 0x06222b, metalness: .2, roughness: .06, envMapIntensity: 1.6 }), eye = new THREE.MeshBasicMaterial({ color: 0xfff1c9 }), gauge = new THREE.MeshBasicMaterial({ color: 0x7dffd0 });
  const root = new THREE.Group(), roll = new THREE.Group(), yaw = new THREE.Group(); root.add(roll); roll.add(yaw);
  const add = (geo, mat, x = 0, y = 0, z = 0, p = yaw, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; p.add(m); return m; };
  const cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), sph = (r, a = 24, b = 18) => new THREE.SphereGeometry(r, a, b), tor = (r, t, a = 10, b = 28) => new THREE.TorusGeometry(r, t, a, b);
  // gövde: +x ileri bakış
  const belly = add(sph(.33), suit, 0, -.2, 0); belly.scale.set(1, 1.06, 1.05); add(sph(.27), suit, 0, .02, 0).scale.set(1.08, .8, 1.16);
  add(tor(.315, .05), leather, 0, -.27, 0, yaw, Math.PI / 2); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .2; add(new RoundedBoxGeometry(.12, .15, .08, 2, .02), iron, Math.sin(a) * .345, -.27, Math.cos(a) * .345, yaw, 0, a); }
  // yaka
  add(new THREE.LatheGeometry([[.0, .1], [.2, .1], [.27, .07], [.36, -.04], [.4, -.1], [.385, -.13], [.33, -.09]].map(p => new THREE.Vector2(p[0], p[1])), 32), brass, 0, .13, 0);
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; add(cyl(.026, .026, .06, 8), brassD, Math.sin(a) * .335, .13, Math.cos(a) * .335); }
  add(tor(.225, .035), brassD, 0, .25, 0, yaw, Math.PI / 2);
  // miğfer
  const head = new THREE.Group(); head.position.set(.01, .5, 0); yaw.add(head); add(sph(.335, 36, 28), brass, 0, 0, 0, head);
  add(cyl(.05, .07, .09, 12), brassD, -.02, .345, 0, head); add(tor(.055, .018, 8, 16), brassD, -.02, .41, 0, head);
  const port = (r, d, a, b, eyes) => { const g = new THREE.Group(); g.rotation.set(0, a, 0); const h = new THREE.Group(); h.rotation.z = b; g.add(h); head.add(g); add(cyl(r * 1.12, r * 1.22, .1, 28), brass, d, 0, 0, h, 0, 0, -Math.PI / 2); add(tor(r * 1.06, .035, 10, 32), brassD, d + .055, 0, 0, h, 0, Math.PI / 2); const gl = add(sph(r, 24, 16), glass, d + .015, 0, 0, h); gl.scale.x = .42; if (!eyes) for (const s of [-1, 1]) add(cyl(.011, .011, r * 2, 6), brassD, d + .075, 0, s * r * .33, h); for (let i = 0; i < 6; i++) { const q = i / 6 * 6.283; add(sph(.02, 8, 6), brass, d + .05, Math.sin(q) * r * 1.27, Math.cos(q) * r * 1.27, h); } return h; };
  const face = port(.225, .262, 0, .02, true); port(.1, .285, 1.25, 0); port(.1, .285, -1.25, 0); port(.085, .29, 0, 1.02);
  const eyes = []; for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CapsuleGeometry(.036, .075, 6, 12), eye); e.position.set(.372, .0, s * .078); e.scale.x = .35; face.add(e); eyes.push(e); }
  // tanklar + lüle + basınç camı
  const pack = new THREE.Group(); pack.position.set(-.36, .0, 0); yaw.add(pack); const noz = [];
  add(new RoundedBoxGeometry(.12, .34, .42, 3, .03), leather, .06, .02, 0, pack);
  for (const s of [-1, 1]) { add(new THREE.CapsuleGeometry(.135, .36, 10, 22), brassD, -.06, .04, s * .16, pack); for (const y of [-.1, .18]) add(tor(.14, .018, 8, 24), brass, -.06, y, s * .16, pack, Math.PI / 2); add(cyl(.03, .03, .1, 10), brass, -.06, .4, s * .16, pack); add(cyl(.06, .125, .17, 20), iron, -.06, -.36, s * .16, pack); add(tor(.125, .016, 8, 22), brass, -.06, -.44, s * .16, pack, Math.PI / 2); const n = new THREE.Object3D(); n.position.set(-.06, -.46, s * .16); pack.add(n); noz.push(n); }
  add(cyl(.036, .036, .4, 12), glass, -.17, .04, .31, pack); const level = add(cyl(.03, .03, .38, 10), gauge, -.17, .04, .325, pack); level.castShadow = false; for (const y of [-.18, .26]) add(cyl(.05, .05, .05, 12), brass, -.17, y, .31, pack);
  const hose = new THREE.CatmullRomCurve3([[-.42, .38, .16], [-.44, .62, .2], [-.3, .76, .24], [-.12, .7, .27], [-.05, .6, .3]].map(p => new THREE.Vector3(...p))); add(new THREE.TubeGeometry(hose, 24, .034, 8), iron, 0, 0, 0);
  // kollar bacaklar
  const limb = (x, y, z, up, lo, end) => { const a = new THREE.Group(); a.position.set(x, y, z); yaw.add(a); add(new THREE.CapsuleGeometry(up[0], up[1], 6, 14), suit, 0, -up[1] / 2, 0, a); const b = new THREE.Group(); b.position.y = -up[1]; a.add(b); add(new THREE.CapsuleGeometry(lo[0], lo[1], 6, 14), suit, 0, -lo[1] / 2, 0, b); end(b, -lo[1]); return { a, b }; };
  const hand = (b, y) => { add(tor(.082, .022, 8, 18), brass, 0, y + .01, 0, b, Math.PI / 2); add(sph(.095, 14, 12), leather, .01, y - .07, 0, b).scale.set(1, 1.1, .85); add(sph(.042, 10, 8), leather, .07, y - .05, 0, b); };
  const boot = (b, y) => { add(tor(.105, .022, 8, 18), brass, 0, y + .02, 0, b, Math.PI / 2); add(new RoundedBoxGeometry(.33, .15, .21, 3, .06), leather, .05, y - .08, 0, b); add(new RoundedBoxGeometry(.35, .055, .23, 2, .02), iron, .05, y - .165, 0, b); add(sph(.105, 14, 10, 0, 6.3, 0, 1.6), brass, .14, y - .11, 0, b).scale.set(.95, .85, 1.02); };
  const armL = limb(.02, .06, .33, [.088, .17], [.08, .15], hand), armR = limb(.02, .06, -.33, [.088, .17], [.08, .15], hand), legL = limb(.0, -.42, .15, [.115, .12], [.1, .1], boot), legR = limb(.0, -.42, -.15, [.115, .12], [.1, .1], boot);
  root.scale.setScalar(1.08);
  let yw = .9, kick = 0, fl = 0, sw = 0;
  return { root, noz, brass,
    kick() { kick = 1; }, flap() { fl = 1; },
    /* o: dir vy jet p ground dead blink rot sq t dt */
    pose(o) {
      const k = 1 - Math.exp(-o.dt * 14), L = (a, b) => a + (b - a) * k; kick *= Math.exp(-o.dt * 9); fl *= Math.exp(-o.dt * 11); sw += o.dt;
      const ty = o.dir > 0 ? -.62 : -Math.PI + .62; yw += (ty - yw) * (1 - Math.exp(-o.dt * 15)); yaw.rotation.y = yw;
      roll.rotation.z = o.dead ? o.rot : L(roll.rotation.z, -o.dir * (o.jet ? .3 : .1) + o.dir * Math.max(-.25, Math.min(.12, o.vy * .02)) + o.dir * kick * .75); yaw.scale.set(1 - o.sq * .5, 1 + o.sq * .5, 1 - o.sq * .5);
      const run = o.ground && !o.dead ? Math.sin(o.t * 17) : 0, fall = Math.max(0, Math.min(1, -o.vy / 9));
      const s = (m, z, x = 0) => { m.rotation.z = L(m.rotation.z, z); m.rotation.x = L(m.rotation.x, x); };
      s(armL.a, o.jet ? -.95 : run * .8 + .35 + fall * 1.3 - fl * 1.6, -.25 - fall * .9 - fl * .8); s(armL.b, .5 + fl * .3); s(armR.a, o.jet ? -.7 : -run * .8 + .5 + fall * 1.1 - fl * 1.6, .25 + fall * .9 + fl * .8); s(armR.b, .6);
      s(legL.a, o.jet ? -.35 : run * .9 + .35 + kick * .7 + fall * .3); s(legL.b, o.jet ? -.3 : -.75 + Math.abs(run) * .3 + kick * .75 - fl * .5); s(legR.a, o.jet ? -.6 : -run * .9 + .1 + kick * .5); s(legR.b, o.jet ? -.5 : -.95 + kick * .9 - fl * .4);
      const e = o.dead ? .12 : o.blink ? .1 : o.jet ? .72 : fall > .5 ? 1.25 : 1; for (const q of eyes) { q.scale.y = L(q.scale.y, e); q.position.y = L(q.position.y, o.vy > 1 ? .035 : fall > .3 ? -.045 : 0); }
      level.scale.y = Math.max(.02, o.p); level.position.y = .04 - .19 * (1 - o.p); gauge.color.set(o.p < .15 ? 0xff5a3c : 0x7dffd0);
    } };
}
