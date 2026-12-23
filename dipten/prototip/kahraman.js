/* Kurbağa: rijit parçalar + yaylı eklemler. Ayakta duran animasyon klibi yok, her hareket hızdan ve itişten doğar. */
import * as THREE from 'three';
import * as K from './model/kurbaga.js';
export function reader({ head, data }) { // yapim/sdf.py paketini açar
  const bin = Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer, memo = {};
  return k => {
    if (memo[k]) return memo[k]; const h = head[k], g = new THREE.BufferGeometry(), p = new Int16Array(bin, h.p, h.nv * 3), f = new Float32Array(p.length); for (let i = 0; i < p.length; i++) f[i] = p[i] / 32767 * h.s;
    const c = new Uint8Array(bin, h.c, h.nv * 3), cf = new Float32Array(c.length); for (let i = 0; i < c.length; i++) cf[i] = Math.pow(c[i] / 255, 2.2);
    g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bin, h.n, h.nv * 3), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(cf, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, h.i, h.nt * 3), 1)); return memo[k] = g;
  };
}
const geo = reader(K);
export function frog() {
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), skin = std({ roughness: .42 }), cloth = std({ roughness: .85, side: THREE.DoubleSide }), metal = std({ metalness: .85, roughness: .26, envMapIntensity: 1.5 }), tankM = std({ metalness: .55, roughness: .32, envMapIntensity: 1.3 });
  const root = new THREE.Group(), turn = new THREE.Group(), sq = new THREE.Group(); root.add(turn); turn.add(sq);
  const add = (g, m, p, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; }, grp = (p, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); p.add(o); return o; };
  add(geo('body'), skin, sq); add(geo('strap'), cloth, sq); add(geo('metal'), metal, sq); add(geo('tank'), tankM, sq); const scarf = add(geo('scarf'), cloth, sq, 0, -.02, 0);
  // gözler
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .18 }), iris = new THREE.MeshStandardMaterial({ color: 0xffb21a, roughness: .25, emissive: 0x7a3c00, emissiveIntensity: .5 }), black = new THREE.MeshStandardMaterial({ color: 0x0b0f0a, roughness: .12 }), spark = new THREE.MeshBasicMaterial({ color: 0xffffff }), lidM = new THREE.MeshStandardMaterial({ color: 0x4b9f18, roughness: .45 });
  const cap = (r, a) => new THREE.SphereGeometry(r, 24, 10, 0, 6.2832, 0, a).rotateX(Math.PI / 2), eyes = [-1, 1].map(s => {
    const e = grp(sq, s * .30, .615, .205), ball = grp(e, 0, 0, 0); add(new THREE.SphereGeometry(.178, 26, 20), white, e);
    add(cap(.1815, .66), iris, ball); add(cap(.1845, .47), black, ball); add(new THREE.SphereGeometry(.03, 10, 8), spark, e, -.04, .075, .165); add(new THREE.SphereGeometry(.014, 8, 6), spark, e, .045, -.02, .182);
    const lid = add(new THREE.SphereGeometry(.194, 26, 12, 0, 6.2832, 0, Math.PI / 2), lidM, e), low = add(new THREE.SphereGeometry(.192, 26, 12, 0, 6.2832, 0, Math.PI / 2), lidM, e); return { ball, lid, low, s };
  });
  // ağız: gülüş gövdede oyulu; itişte ağzı açılır
  const mouth = grp(sq, 0, .075, .475), mIn = add(new THREE.SphereGeometry(.13, 20, 14), new THREE.MeshStandardMaterial({ color: 0x5a1420, roughness: .6 }), mouth), tongue = add(new THREE.SphereGeometry(.085, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff7d86, roughness: .4 }), mouth, 0, -.05, .035); mIn.scale.set(1.25, .9, .45); tongue.scale.set(1.15, .6, .5);
  // uzuvlar
  const gT = geo('thigh'), gS = geo('shin'), gU = geo('upper'), gF = geo('fore');
  const legs = [-1, 1].map(s => { const h = grp(sq, s * .27, -.42, .0); add(gT, skin, h); const k = grp(h, 0, -.28, 0); add(gS, skin, k); return { h, k, s, a: 0, v: 0, b: 0, w: 0 }; });
  const arms = [-1, 1].map(s => { const h = grp(sq, s * .37, -.06, .08); add(gU, skin, h); const k = grp(h, 0, -.2, 0); add(gF, skin, k); return { h, k, s, a: 0, v: 0 }; });
  const noz = [-1, 1].map(s => grp(sq, s * .2, -.62, -.5));
  // atkı kuyruğu: dünya uzayında ip
  const NS = 7, SEG = .15, pts = Array.from({ length: NS }, () => new THREE.Vector3()), old = pts.map(p => p.clone()), tg = new THREE.BufferGeometry(), tp = new Float32Array(NS * 2 * 3), tc = new Float32Array(NS * 2 * 3), ti = []; for (let i = 0; i < NS - 1; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const cA = new THREE.Color(0x2450c8), cB = new THREE.Color(0xf4f0ff); for (let i = 0; i < NS * 2; i++) (i >= NS * 2 - 2 ? cB : cA).toArray(tc, i * 3); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); tg.setIndex(ti); const tail = new THREE.Mesh(tg, cloth); tail.frustumCulled = false; root.add(tail); let first = true; const an = new THREE.Vector3(), d = new THREE.Vector3(), w0 = new THREE.Vector3();
  const spr = (o, a, v, to, k, c, dt) => { o[v] += ((to - o[a]) * k - o[v] * c) * dt; o[a] += o[v] * dt; };
  const st = { yaw: 0, yv: 0, lean: 0, lv: 0, pit: 0, pv: 0, mo: 0, lid: .2, lx: 0, ly: 0 };
  return { root, noz, sq, mouth, mats: { skin, cloth, metal, tankM },
    pose(o) { // o: vx vy ax jet ground dead won t dt sq look:[x,y] blink
      const n = Math.max(1, Math.ceil(o.dt / .009)), dt = Math.min(o.dt, .05) / n, vx = o.vx / 10, vy = o.vy / 9;
      for (let i = 0; i < n; i++) {
        spr(st, 'yaw', 'yv', o.dead ? st.yaw : Math.max(-1, Math.min(1, vx * 1.5)) * .8, 120, 17, dt); spr(st, 'lean', 'lv', o.dead ? 0 : -Math.max(-1, Math.min(1, vx)) * .5, 150, 15, dt); spr(st, 'pit', 'pv', o.jet ? .2 : vy < 0 ? -.1 : .05, 90, 14, dt);
        for (const l of legs) { const sw = o.ground ? 0 : Math.sin(o.t * (o.jet ? 26 : 5) + l.s) * (o.jet ? .07 : .1); spr(l, 'a', 'v', o.ground ? -.95 : (o.jet ? .5 : -vy * -.35 - .15) + sw, 110, 9, dt); spr(l, 'b', 'w', o.ground ? 1.5 : o.jet ? .25 : vy < -.1 ? 1.2 : .55, 110, 10, dt); }
        for (const a of arms) spr(a, 'a', 'v', o.won ? 2.7 + Math.sin(o.t * 14) * .2 : o.ground ? .3 : o.jet ? .28 : vy < -.05 ? 1.3 + Math.min(1, -vy) * .8 + Math.sin(o.t * 17 + a.s) * .16 : .75, 130, 12, dt);
      }
      turn.rotation.set(0, st.yaw, 0); sq.rotation.set(st.pit, 0, st.lean * Math.cos(st.yaw)); turn.rotation.z = o.dead ? o.rot : st.lean * .25; sq.scale.set(1 - o.sq * .5, 1 + o.sq, 1 - o.sq * .5);
      for (const l of legs) { l.h.rotation.set(l.a, l.s * (o.ground ? .7 : .1), l.s * (o.ground ? .5 : .16)); l.k.rotation.set(l.b, 0, -l.s * .1); }
      for (const a of arms) { a.h.rotation.set(o.ground ? -.5 : o.jet ? .5 : -.2, 0, a.s * a.a); a.k.rotation.set(-.55, 0, a.s * (.1 + a.a * .12)); }
      st.lx += ((o.look ? o.look[0] : 0) - st.lx) * Math.min(1, o.dt * 14); st.ly += ((o.look ? o.look[1] : 0) - st.ly) * Math.min(1, o.dt * 14);
      const L = o.dead ? .0 : o.blink ? 1.5 : o.jet ? .3 : vy < -.45 ? -.1 : .2; st.lid += (L - st.lid) * Math.min(1, o.dt * 30);
      for (const e of eyes) { e.ball.rotation.set(-st.ly * .5, st.lx * .55 - st.yaw * .25, 0); e.lid.rotation.set(-.75 + st.lid, 0, e.s * (o.jet ? .3 : -.06)); e.low.rotation.set(Math.PI + .72 - Math.max(0, st.lid - .9) * .5 - (o.won ? .5 : 0), 0, 0); }
      const M = o.dead ? 1.25 : o.won ? 1 : o.jet ? .75 : vy < -.55 ? .8 : 0; st.mo += (M - st.mo) * Math.min(1, o.dt * 18); mouth.visible = st.mo > .06; mouth.scale.set(.55 + st.mo * .5, st.mo, 1);
      scarf.rotation.y = st.yaw * -.2;
      // atkı
      root.updateMatrixWorld(true); an.set(.12, -.02, -.4); sq.localToWorld(an); w0.copy(root.position); if (first || an.distanceTo(pts[0]) > 3) { first = false; pts.forEach((p, i) => { p.copy(an); p.y -= i * SEG; old[i].copy(p); }); }
      const h = Math.min(o.dt, .033); pts[0].copy(an); for (let i = 1; i < NS; i++) { const p = pts[i]; d.copy(p).sub(old[i]).multiplyScalar(.93); old[i].copy(p); p.add(d); p.y -= 9 * h * h; p.x += Math.sin(o.t * 9 - i * .9) * .0035 * (1 + Math.abs(vx) * 2); p.z -= .01 * h; }
      for (let k = 0; k < 6; k++) for (let i = 1; i < NS; i++) { d.copy(pts[i]).sub(pts[i - 1]); const l = d.length() || 1; d.multiplyScalar((l - SEG) / l); if (i === 1) pts[i].sub(d); else { d.multiplyScalar(.5); pts[i].sub(d); pts[i - 1].add(d); } }
      for (let i = 0; i < NS; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(NS - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, w = .055 + i * .012; const p = pts[i]; tp.set([p.x - dy / l * w - w0.x, p.y + dx / l * w - w0.y, p.z - w0.z, p.x + dy / l * w - w0.x, p.y - dx / l * w - w0.y, p.z + .05 - w0.z], i * 6); }
      tg.attributes.position.needsUpdate = true; tg.computeVertexNormals(); if (o.dt > 0) tail.position.set(0, 0, 0);
    } };
}
