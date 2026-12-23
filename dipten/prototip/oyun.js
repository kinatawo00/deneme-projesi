/* Oyun döngüsü: durumlar, adımlar, olayların ses ve efekt karşılığı, uyarlanır çözünürlük. Fizik core.js'te, girdi girdi.js'te, ekranlar arayuz.js'te. */
import { createScene, TUR } from './sahne.js';
import { girdi } from './girdi.js';
import { arayuz } from './arayuz.js';
import { canli } from './canli.js';
const { P, step, newState, clamp } = window.GZ, { BOL, SES } = window, DUNYA = window.DUNYA || [{ ad: 'Kuyu', bas: 0, son: BOL.length - 1 }], cv = document.getElementById('oyun');
const rnd = (a, b) => a + Math.random() * (b - a), mq = matchMedia('(prefers-reduced-motion: reduce)');
const oku = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch (e) { return d; } }, yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
const set = oku('dipten.ayar', { ses: true, muzik: true, titresim: true, takip: true, kare: false, iz: true }), rec = oku('dipten.kayit', {}); // rec[i] = { t: en iyi süre, h: hedefler (1 bütün kandiller, 2 bütün böcekler, 4 hiç düşmeden) }
for (const i in rec) if (rec[i].h === undefined) { const B = BOL[i]; if (B) rec[i] = { t: rec[i].t, h: (rec[i].k >= B.lamps.length ? 1 : 0) | (rec[i].b >= B.caps.length ? 2 : 0) }; else delete rec[i]; } // eski kayıt
const buzz = v => { if (set.titresim && navigator.vibrate) try { navigator.vibrate(v); } catch (e) { } };
const V = await createScene(cv, u => document.getElementById('yuk').style.setProperty('--u', u));

// --- uyarlanır çözünürlük: yalnız sahne incelir, yazılar ve göstergeler keskin kalır ---
const DPR = Math.min(devicePixelRatio || 1, 2), EN_AZ = Math.min(1, DPR), C = oku('dipten.cizim', { r: DPR });
const kalite = {
  r: clamp(C.r || DPR, EN_AZ, DPR), n: 0, top: 0, kotu: 0, once: 0, bosa: 0, bekle: false, kilit: false, fps: 0, dip: 0, son: new Float32Array(240), i: 0, dolu: 0,
  kare(dt) { // dt: iki kare arası gerçek süre
    this.son[this.i++ % 240] = dt; this.dolu = Math.min(240, this.dolu + 1); this.top += dt; if (++this.n < 60) return;
    const ort = this.top / this.n; this.n = 0; this.top = 0; this.fps = 1 / ort; const d = this.son.slice(0, this.dolu).sort(); this.dip = 1 / d[Math.floor((this.dolu - 1) * .98)]; UI.akicilik(this);
    if (this.kilit) return; if (ort < .0185) { this.kotu = 0; this.once = 0; return; }
    if (this.once) { if (ort > this.once * .94 && ++this.bosa > 1) { this.kilit = true; this.r = DPR; this.bekle = true; return; } this.once = 0; } // çözünürlük düşürmek işe yaramadı: sorun ekran kartı değil (ör. pil tasarrufu 30 kare)
    if (++this.kotu > 1 && this.r > EN_AZ) { this.kotu = 0; this.once = ort; this.r = Math.max(EN_AZ, this.r * .86); this.bekle = true; if (ort > .024) this.uygula(); }
  },
  uygula() { if (!this.bekle) return; this.bekle = false; boyut(); yaz('dipten.cizim', { r: this.kilit ? DPR : this.r }); } // hafif yavaşlıkta bölüm başını bekler, oyun ortasında görüntü sıçramaz
};
let pr = 1; const boyut = () => { pr = V.size(innerWidth, innerHeight, kalite.r); };

let ix = 0, lv = BOL[0], s = newState(lv), snap = null, mode = 'menu', acc = 0, last = 0, stopT = 0, slow = 1, deadT = 0, tekrarBas = false, runT = 0, deaths = 0, clock = 0, puffT = 0, tipT = 0, bot = null, botI = 0, frozen = false;
let ox = 4, oy = 0, osu = -99, odyn = null, camY = 0, camD = 0, shX = 0, shY = 0, zoom = 1, sq = 0, sqV = 0, rot = 0, blinkT = 2, jetK = 0, gauge = 0;
let dynA = new Float64Array(0);

// --- parçacıklar: sabit havuz ---
const parts = Array.from({ length: 240 }, () => ({ x: 0, y: 0, z: 0, q: 0, vx: 0, vy: 0, r: 0, t: 0, life: 1, k: 0, a: 1, R: 1, G: 1, B: 1 })), rings = Array.from({ length: 6 }, () => ({ x: 0, y: 0, t: 9, s: 1 })); let pn = 0, rn = 0;
function foam(x, y, vx, vy, r, life, k = TUR.puf, a = .9, R = .36, G = .34, B = .3) { if (pn >= parts.length) return; const p = parts[pn++]; p.x = x; p.y = y; p.z = rnd(-.5, .1); p.q = rnd(0, 6); p.vx = vx; p.vy = vy; p.r = r; p.t = 0; p.life = life; p.k = k; p.a = a; p.R = R; p.G = G; p.B = B; }
function kivilcim(x, y, n, R, G, B, v = 5) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), q = rnd(.3, 1) * v; foam(x, y, Math.cos(a) * q, Math.sin(a) * q, rnd(.07, .15), rnd(.3, .6), TUR.kiv, 1, R, G, B); } }
function halka(x, y, s) { const r = rings[rn++ % rings.length]; r.x = x; r.y = y; r.t = 0; r.s = s; }
function toz(x, y, n, k, gx, gy, r0, r1, om) { for (let i = 0; i < n; i++) foam(x + rnd(-.4, .4), y + rnd(-.1, .1), rnd(-gx, gx), rnd(gy, 0), rnd(r0, r1), om, k); }

// --- durumlar ---
// en iyi uçuşun izi: saniyede 15 örnek, bölüm başına ~1-2 KB
const ozet = B => { let h = 7; const q = JSON.stringify([B.solids, B.hazards, B.props, B.hava, B.su, B.top]); for (let i = 0; i < q.length; i++) h = Math.imul(h ^ q.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }; // bölüm değişirse eski iz ve süre geçersiz
const IZ = 15, iz1 = { b: new Uint8Array(3 * IZ * 200), n: 0 }; let iz0 = null;
const izAl = i => { try { const q = localStorage.getItem('dipten.iz.' + i); return q && q.startsWith(ozet(BOL[i]) + '|') ? Uint8Array.from(atob(q.split('|')[1]), c => c.charCodeAt(0)) : null; } catch (e) { return null; } };
const izSakla = i => { try { localStorage.setItem('dipten.iz.' + i, ozet(BOL[i]) + '|' + btoa(String.fromCharCode(...iz1.b.subarray(0, iz1.n * 3)))); } catch (e) { } };
function izYaz() { while (iz1.n <= runT * IZ && iz1.n * 3 < iz1.b.length) { const j = iz1.n++ * 3, y = clamp(s.y * 100, 0, 65535) | 0; iz1.b[j] = s.x * 31; iz1.b[j + 1] = y >> 8; iz1.b[j + 2] = y & 255; } }
function izOku(t, k) { const n = iz0.length / 3, f = clamp(t * IZ, 0, n - 1), i = Math.min(n - 2, f | 0), u = f - i, a = i * 3, b = a + 3, y0 = iz0[a + 1] * 256 + iz0[a + 2], y1 = iz0[b + 1] * 256 + iz0[b + 2]; D.izX[k] = (iz0[a] + (iz0[b] - iz0[a]) * u) / 31; D.izY[k] = (Math.abs(y1 - y0) > 300 ? y0 : y0 + (y1 - y0) * u) / 100; }
function ac(i) { tekrarBas = false; iz1.n = 0; iz0 = set.iz && !bot ? izAl(i) : null; if (iz0 && iz0.length < 12) iz0 = null; ix = i; lv = BOL[i]; V.build(lv, i); yilan.kur(lv, i, V.W); snap = null; deaths = 0; runT = 0; camY = NaN; basa(); UI.bolum(i); }
function basa() { // bölüm başı ya da son yakılan kandil
  s = newState(lv, snap || undefined); if (snap) { s.lit = snap.lit; s.caps = snap.caps.slice(); s.got = snap.got; s.t = snap.t; }
  const c = camY; camY = s.cam; camD = c === c && !mq.matches ? clamp(c - s.cam, -30, 30) : 0; sakla(); mode = 'hazir'; pn = 0; sq = sqV = rot = jetK = 0; slow = 1; acc = 0; if (!tekrarBas) G.sifirla(); kalite.uygula(); SES.jet(0, 0); SES.under(false); muzik(); UI.oyun(); UI.sayac(s, lv); UI.ipucu(!snap && !deaths ? 'ilk' : 'dokun', ix); if (tekrarBas) basla();
}
function basla() { if (mode === 'oldu') { if (deadT > .18) tekrarBas = true; return; } if (!snap && s.t === 0) SES.play('basla'); tekrarBas = false; mode = 'oyna'; acc = 0; UI.basladi(); } // hazır ve moladan dönüşte dünya donuk, ilk dokunuş başlatır; ölürken basan da kaçırmaz
const sakla = () => { ox = s.x; oy = s.y; osu = s.su; odyn = s.dyn; };
function muzik() { if (mode === 'menu') return SES.layers([.9, 0, .8, 0]); const u = clamp(s.y / lv.top, 0, 1), l = s.lit ? 1 : 0; SES.layers([1, u > .12 || ix > 1 ? 1 : .3, l || u > .3 ? 1 : 0, u > .62 ? 1 : 0]); }

function olay(e) {
  if (e !== 'won') SES.olay(e, s.dead); // çan sesi kahraman çana değince
  const x = s.x, y = s.y, m = /^([a-zA-Z]+)(\d*)$/.exec(e), i = +m[2], p = lv.props && lv.props[i];
  switch (m[1]) {
    case 'flap': sqV += 4.5; for (let k = 0; k < 4; k++) foam(x + rnd(-.2, .2), y - .75, rnd(-1.6, 1.6) - s.vx * .1, rnd(-5, -2.5), rnd(.14, .2), rnd(.3, .45), TUR.sicak); break;
    case 'low': buzz(5); break;
    case 'empty': for (let k = 0; k < 5; k++) foam(x + rnd(-.2, .2), y - .7, rnd(-1, 1), rnd(-2, 0), rnd(.12, .2), .7, TUR.puf, .6); break;
    case 'wallL': case 'wallR': { const r = m[1] === 'wallR' ? 1 : -1; sqV -= 5; shX += r * .08; buzz(6); for (let k = 0; k < 5; k++) foam(x + r * .45, y + rnd(-.3, .3), -r * rnd(.5, 2.5), rnd(-2, 2), rnd(.07, .13), .4); break; }
    case 'bonk': sqV -= 9; shY -= .12; buzz(10); toz(x, y + .5, 8, TUR.tas, 3, -3, .04, .08, .5); break;
    case 'land': case 'dal': sqV -= 8; for (let k = 0; k < 6; k++) foam(x + rnd(-.4, .4), y - .4, rnd(-2.6, 2.6), rnd(0, .8), rnd(.08, .14), .4); break;
    case 'firlat': sqV += 9; buzz(12); halka(x, y - .4, .9); break;
    case 'kir': { const b = lv.solids.find(q => q.ki === i) || { x0: x - 1, x1: x + 1, y0: y, y1: y }; sqV -= 7; shY += .2; buzz([12, 20, 8]); for (let k = 0; k < 16; k++) foam(rnd(b.x0, b.x1), rnd(b.y0, b.y1), rnd(-4, 4), rnd(-1, 5), rnd(.06, .14), rnd(.5, .9), TUR.tas, 1, .45, .27, .13); for (let k = 0; k < 6; k++) foam(rnd(b.x0, b.x1), b.y0, rnd(-1.5, 1.5), rnd(-1, 1), rnd(.14, .24), .6, TUR.puf, .5); break; }
    case 'kapak': case 'kova': buzz(8); sqV -= 4; break;
    case 'kapan': if (p) for (let k = 0; k < 5; k++) foam(p.x + (p.yon || 1) * p.len * rnd(.2, 1), p.y, rnd(-1, 1), rnd(-.5, .8), rnd(.07, .12), .4); break;
    case 'hava': break;
    case 'su': shY -= .2; buzz([10, 40, 10]); UI.uyari('Su yükseliyor'); break;
    case 'near': halka(x, y, .8); buzz(10); kivilcim(x, y, 5, 1, .95, .7, 4); break;
    case 'cap': { const c = lv.caps[i]; V.topla(i); kivilcim(c.x, c.y, 5, 1, .9, .4, 3.2); UI.sayac(s, lv, true); break; }
    case 'lamp': { const c = lv.lamps[i]; snap = { x: c.x, y: c.y + 1.7, lit: s.lit, caps: s.caps, got: s.got, t: s.t, kirik: s.kirik }; buzz([8, 30, 14]); halka(c.x, c.y + .5, 1.7); kivilcim(c.x, c.y + .5, 16, 1, .7, .25, 6); if (!mq.matches) zoom = 1.025; UI.sayac(s, lv); muzik(); if (!set.kandil) { set.kandil = true; yaz('dipten.ayar', set); UI.uyari('Düşersen buradan başlarsın'); } break; }
    case 'dead': oldu(x, y); break;
    case 'won': kazandi();
  }
}
const sav = { x: 0, y: 0, vx: 0, vy: 0, d: 0, g: 0, tut: 0 }; // ölüm hareketi: neye çarptıysa ona göre
function oldu(x, y) {
  const n = s.dead; deaths++; mode = 'oldu'; deadT = 0; stopT = .07; SES.jet(0, 0); SES.under(true); buzz([20, 30, 40]); shY += .35; if (!mq.matches) zoom = 1.05; sav.x = sav.y = 0; sav.vx = 0; sav.vy = 4; sav.d = 11; sav.g = 30; sav.tut = 0; if (n === 'dusme') return;
  if (n === 'tel') { sav.vy = 2; sav.d = 0; sav.tut = .16; V.cak(x, y); kivilcim(x, y, 26, 1, .97, .8, 11); for (let i = 0; i < 6; i++) foam(x + rnd(-.3, .3), y, rnd(-1, 1), rnd(1, 3), rnd(.12, .2), .6, TUR.tas, .8, .1, .1, .12); return; } // çarpılma: çakma ve is
  if (n === 'diken') { sav.vy = 0; sav.g = 0; sav.d = 0; toz(x, y + .4, 9, TUR.tas, 3, -3, .05, .1, .5); kivilcim(x, y + .4, 8, .94, .89, .76, 6); return; } // takılı kalır
  if (n === 'su') { sav.vy = -2; sav.g = 2; sav.d = 2; for (let i = 0; i < 24; i++) foam(x + rnd(-.6, .6), y, rnd(-3, 3), rnd(3, 9), rnd(.05, .12), rnd(.4, .8), TUR.tas, .9, .62, .8, .88); return; }
  sav.vx = s.vx > .5 ? -9 : s.vx < -.5 ? 9 : x > 4 ? -9 : 9; sav.vy = 6; sav.d = sav.vx * 2; // gülle, kol: savrulur
  for (let i = 0; i < 18; i++) { const a = rnd(0, 6.28), v = rnd(1.5, 8); foam(x, y, Math.cos(a) * v + sav.vx * .4, Math.sin(a) * v, rnd(.14, .28), rnd(.4, .8), i % 3 ? TUR.puf : TUR.sicak); } kivilcim(x, y, 12, 1, .85, .5, 9);
}
const VUR = .15, son = { x: 0, y: 0, yon: 1, vurdu: false, c: 0, t: 0 }, yilan = canli((x, y) => foam(x, y, rnd(-.4, .4), rnd(-1, 0), rnd(.04, .09), rnd(.9, 1.4), TUR.tas, .9, .42, .38, .32), () => SES.play('surtme', .5)), yum = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }; // bitiş: çana çarpar, yukarı çıkıp gider
function kazandi() {
  mode = 'bitti'; deadT = 0; son.x = s.x; son.y = s.y; son.yon = s.x > 4 ? -1 : 1; son.vurdu = false; son.c = camY; son.t = 0; SES.sus();
  let k = 0; const n = lv.lamps.length, bn = lv.caps.length, o = rec[ix], z = ozet(lv), es = o && (!o.z || o.z === z) ? o.t : 1e9, y = !!o && runT < es; for (let i = 0; i < n; i++) k += s.lit >> i & 1; const h = (k === n ? 1 : 0) | (s.got === bn ? 2 : 0) | (deaths ? 0 : 4);
  rec[ix] = { z, t: +Math.min(es, runT).toFixed(2), h: (o ? o.h : 0) | h }; yaz('dipten.kayit', rec); if ((!o || y) && !bot) izSakla(ix); UI.bitis({ i: ix, h, k, n, b: s.got, bn, t: runT, rekor: y, olum: deaths, bekle: lv.son && !mq.matches ? 3450 : 800, tut: lv.son && !o ? 2000 : 600 });
}
function canCal() { son.vurdu = true; slow = .35; V.ring(); SES.olay('won'); SES.layers([lv.son ? 0 : .35, 0, 0, 0]); buzz([15, 40, 15, 40, 60]); halka(4, lv.top + .5, 3); kivilcim(4, lv.top + .3, 34, 1, .84, .35, 11); if (!mq.matches && !lv.son) { zoom = 1.05; shY += .25; } }
function durdur() { if (mode === 'dur') { mode = 'hazir'; UI.oyun(); UI.ipucu('dokun', ix); } else if (mode === 'oyna' || mode === 'hazir') { mode = 'dur'; G.birak(); SES.sus(); SES.jet(0, 0); UI.mola(); } }

// --- harita: kahraman sıradaki bölümün rafında bekler, yeni bölüm açılınca oraya uçar ---
const yer = { x: 4, y: 4, bx: 4, by: 4, hx: 4, hy: 4, u: 1 };
function harita(L, i) { lv = L; V.build(L, i); yilan.kur(L, i, V.W); s = newState(L); s.ground = false; snap = null; mode = 'menu'; pn = 0; camD = 0; shX = shY = sq = sqV = rot = jetK = gauge = 0; zoom = 1; kalite.uygula(); SES.sus(); SES.jet(0, 0); SES.under(false); muzik(); }
function haritaKon(x, y, bx, by) { yer.x = yer.bx = bx ?? x; yer.y = yer.by = bx === null ? y : by; yer.hx = x; yer.hy = y; yer.u = bx === null ? 1 : -.3; }
function haritaUc(x, y) { yer.bx = yer.x; yer.by = yer.y; yer.hx = x; yer.hy = y; yer.u = 0; }
function haritaKare(dt) {
  const L = Math.hypot(yer.hx - yer.bx, yer.hy - yer.by); if (yer.u < 1) yer.u = Math.min(1, yer.u + dt * (mq.matches ? 99 : Math.max(.9, 7 / (L + 1)))); const u = clamp(yer.u, 0, 1), e = u * u * (3 - 2 * u), x = yer.x;
  yer.x = yer.bx + (yer.hx - yer.bx) * e; yer.y = yer.by + (yer.hy - yer.by) * e; s.x = ox = yer.x; s.y = oy = yer.y; s.vx = dt ? clamp((yer.x - x) / dt, -9, 9) : 0; s.jet = u > 0 && u < 1; s.vy = s.jet ? 4 : 0;
}

// --- kare ---
function frame(ts) {
  requestAnimationFrame(frame); if (frozen) return; const real = (ts - last) / 1000 || 0; last = ts; if (real <= 0) return; const dt = Math.min(.05, real); clock += dt;
  if (mode === 'oyna' && !bot && real < .25) kalite.kare(real);
  if (stopT > 0) { stopT -= dt; draw(1, 0); return; }
  slow += (1 - slow) * (1 - Math.exp(-dt * (lv.son ? 6 : 1.6))); if (mode === 'bitti' && son.vurdu) son.t += dt;
  if (mode === 'menu') { UI.kare(dt); haritaKare(dt); }
  else if (mode === 'oyna') adimla(ts, real, dt);
  else if (mode === 'oldu') { deadT += dt; if (deadT > (tekrarBas ? .2 : .36)) basa(); }
  draw(mode === 'oyna' ? acc / P.DT : 1, dt * (mode === 'bitti' ? slow : 1));
}
const botGirdi = { h: false, tx: null };
function adimla(ts, real, dt) {
  acc += Math.min(.1, real); runT += dt; let q;
  while (acc >= P.DT && mode === 'oyna') {
    acc -= P.DT; sakla(); if (bot) { const b = bot[Math.min(botI++, bot.length - 1)]; botGirdi.h = !!b[0]; botGirdi.tx = b[1]; q = botGirdi; } else q = G.al(ts - acc * 1000);
    ev.length = 0; step(s, lv, q, ev); for (let i = 0; i < ev.length; i++) olay(ev[i]);
  }
  if (mode !== 'oyna') return; SES.jet(s.jet ? 1 : 0, s.p); SES.ortam(s, lv, window.GZ); if ((tipT += dt) > .3) { tipT = 0; muzik(); }
  izYaz(); puffT += s.jet ? dt : 0; while (puffT > .021) { puffT -= .021; iz(); }
}
const ev = [], iz = () => foam(s.x - s.vx * .02 + rnd(-.22, .22), s.y - 1.25, rnd(-.9, .9) - s.vx * .06, rnd(-5.5, -3) + s.vy * .25, rnd(.13, .23), rnd(.4, .75), TUR.sicak, .85);

const D = { x: 0, y: 0, bob: 0, cam: 0, shX: 0, shY: 0, zoom: 1, st: 0, t: 0, dt: 0, parts, partN: 0, rings, izN: 0, izX: new Float32Array(7), izY: new Float32Array(7), caps: null, lit: 0, jetK: 0, gauge: 0, fuel: 1, dry: false, az: false, sakin: false, s: null, dyn: dynA, su: -99, kirik: null, bitis: -1,
  pose: { vx: 0, vy: 0, jet: false, p: 1, ground: false, dead: false, won: false, blink: false, rot: 0, sq: 0, t: 0, dt: 0, look: [0, 0] } };
function draw(al, dt) {
  const live = mode === 'oyna', f = k => 1 - Math.exp(-dt * k), calm = mq.matches; let x = ox + (s.x - ox) * al, y = oy + (s.y - oy) * al;
  for (let i = 0; i < 2; i++) { sqV += (-250 * sq - 16 * sqV) * dt / 2; sq += sqV * dt / 2; }
  if (mode === 'menu') camY = UI.kay; else if (mode === 'bitti') { const h = lv.top + 1 - V.tall * .74; if (lv.son) { const q = son.t, yuz = lv.top + 5.85 - V.tall * .76, gok = lv.top + 1 + lv.son - V.tall * .74; camY = calm ? yuz : son.c + (yuz - son.c) * yum(q / .95) + (gok - yuz) * (yum((q - 2.5) / .8) - (q > 3.3 ? 1 - (1 - clamp((q - 3.3) / .9, 0, 1)) ** 3 : 0)); } else camY += (h - camY) * f(3.2); } else camY += (Math.max(s.cam, camY) - camY) * f(11);
  camD *= Math.exp(-dt * 13); if (Math.abs(camD) < .01) camD = 0; shX *= Math.exp(-dt * 14); shY *= Math.exp(-dt * 11); zoom += (1 - zoom) * f(6); const hang = (mode === 'hazir' || mode === 'menu') && !s.ground && !s.jet, uc = mode === 'menu' && s.jet;
  const cikis = mode === 'bitti'; jetK += ((s.jet && live || uc || cikis ? 1 : hang ? .55 : 0) - jetK) * f(28); if (uc && dt && Math.random() < dt * 40) iz();
  if (mode === 'oldu') { if (deadT > sav.tut) { sav.x += sav.vx * dt; sav.vy -= sav.g * dt; sav.y += sav.vy * dt; rot += sav.d * dt; } else sav.x = Math.sin(clock * 90) * .07; x += sav.x; y += sav.y; } else rot *= Math.exp(-dt * 9);
  if (cikis) { deadT += dt; if (!son.vurdu && deadT >= VUR) canCal(); const v = deadT - VUR; if (v < 0) { const u = deadT / VUR; x = son.x + (4 - son.yon * .3 - son.x) * u; y = son.y + (lv.top + .15 - son.y) * u; } else { x = 4 - son.yon * (.3 + 1.7 * (1 - Math.exp(-v * 5))); y = lv.top + .15 + (lv.son ? .5 * (1 - Math.exp(-v * 4)) + .12 * Math.sin(v * 3.4) : v * 2 + v * v * 26); if (dt && Math.random() < dt * 60) foam(x + rnd(-.2, .2), y - 1.2, rnd(-1, 1), rnd(-6, -3), rnd(.13, .23), .6, TUR.sicak, .85); } } if ((blinkT -= dt) < -.12) blinkT = rnd(1.6, 4.5);
  const k6 = Math.exp(-dt * 2.6); for (let i = 0; i < pn;) { const p = parts[i]; p.t += dt; if (p.t >= p.life) { parts[i] = parts[--pn]; parts[pn] = p; continue; } p.vx *= k6; p.vy = p.vy * k6 + (p.k === TUR.tas ? -14 : p.k === TUR.kiv ? -5 : 1.6) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y < .1) { p.y = .1; p.vx += rnd(-1, 1) * .4; } p.x = clamp(p.x, .1, 7.9); i++; }
  for (const r of rings) r.t += dt; const dolu = s.p >= .97; gauge += ((live && !dolu ? 1 : 0) - gauge) * f(dolu ? 4 : 14);
  D.x = x; D.y = y; D.bob = hang ? Math.sin(clock * 3.6) * .1 : 0; D.cam = camY + camD; D.shX = calm ? 0 : shX; D.shY = calm ? 0 : shY; D.zoom = calm ? 1 : zoom; D.st = s.t - (1 - al) * P.DT; D.t = clock; D.dt = dt; D.partN = pn; D.caps = s.caps; D.lit = s.lit; D.jetK = jetK; D.gauge = Math.min(1, gauge); D.fuel = s.p; D.dry = s.dry; D.az = live && s.p <= P.LOW; D.sakin = calm; D.s = s; D.kirik = s.kirik; D.bitis = cikis && son.vurdu ? son.t : -1; if (lv.son && D.bitis >= 0) yilan.son(V.W, son.t, x, y, D.cam, dt, calm); else if (live) yilan.bolum(V.W, y, D.cam, V.tall, dt); D.su = osu + (s.su - osu) * al;
  if (s.dyn && s.dyn.length) { if (dynA.length !== s.dyn.length) D.dyn = dynA = new Float64Array(s.dyn.length); const a = odyn && odyn.length === dynA.length ? odyn : s.dyn; for (let i = 0; i < dynA.length; i++) dynA[i] = i % 4 ? s.dyn[i] : a[i] + (s.dyn[i] - a[i]) * al; }
  const o = D.pose; o.vx = live || uc ? s.vx : 0; o.vy = live || uc ? s.vy : hang ? 1 : 0; o.jet = s.jet && (live || uc) || hang || cikis; o.p = s.p; o.ground = s.ground && !hang; o.dead = mode === 'oldu'; o.won = mode === 'bitti'; o.blink = blinkT < 0; o.rot = rot; o.sq = clamp(sq, -.26, .26); o.t = clock; o.dt = dt;
  if (live) { const tx = bot ? botGirdi.tx : G.tx; o.look[0] = clamp(((tx ?? 4) - x) / 3, -1, 1); o.look[1] = clamp(s.vy / 8, -1, 1); } else { o.look[0] = Math.sin(clock * .7) * .7; o.look[1] = .35 + Math.sin(clock * .43) * .3; }
  D.izN = iz0 && (live || mode === 'hazir') && runT * IZ < iz0.length / 3 + 8 ? 7 : 0; for (let i = 0; i < D.izN; i++) izOku(runT - i * .05, i);
  V.draw(D); if (mode !== 'menu') UI.kareOyun(y, D.cam, clamp(s.y / lv.top, 0, 1));
}

const G = girdi({ V, set, s: () => s, mod: () => mode, basla, durdur, dokun: () => SES.init() }); // basla: 'hazir' ve 'oldu' kiplerinde her basışta çağrılır
const UI = arayuz({ V, BOL, DUNYA, SES, set, rec, kalite, yaz, oku, mod: () => mode, ac, bastan() { ac(ix); }, durdur, harita, haritaKon, haritaUc, sakin: () => mq.matches, piksel: () => pr });
addEventListener('resize', () => { boyut(); UI.boyut(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'oyna') durdur(); if (SES.ctx) SES.ctx.suspend(); } else if (SES.ctx) SES.ctx.resume(); });
window.__gz = { V, SES, rec, UI, kalite, open: ac, get s() { return s; }, get mode() { return mode; }, get cam() { return camY; }, dondur(v) { frozen = v; }, oynat(i, k) { ac(i); bot = k; botI = 0; mode = 'oyna'; acc = 0; UI.basladi(); }, birak() { bot = null; },
  kare(i, k, n) { bot = null; ac(i); mode = 'oyna'; UI.basladi(); for (let j = 0; j < n && mode === 'oyna'; j++) { sakla(); botGirdi.h = !!k[j][0]; botGirdi.tx = k[j][1]; ev.length = 0; step(s, lv, botGirdi, ev); ev.forEach(olay); if (j % 2) { if (s.jet && j % 3 === 0) iz(); if (n - j < 90 || j % 30 === 1) draw(1, 1 / 60); else { camY = s.cam; for (let q = 0; q < pn; q++) parts[q].t += 1 / 60; } } } stopT = 0; bot = k; draw(1, .001); bot = null; } };
boyut(); UI.boyut(); UI.menu(); await V.warm(); draw(1, .001); UI.hazir(); requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
