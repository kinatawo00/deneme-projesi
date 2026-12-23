import { createScene } from './sahne.js';
const { P, step, newState, clamp } = window.GZ, { BOL, SES } = window, $ = id => document.getElementById(id), cv = $('oyun');
const rnd = (a, b) => a + Math.random() * (b - a), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, buzz = v => { if (set.titresim && navigator.vibrate) try { navigator.vibrate(v); } catch (e) { } };
const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch (e) { return d; } }, save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
const set = load('dipten.ayar', { ses: true, muzik: true, titresim: true, takip: true }), rec = load('dipten.kayit', {}); // rec[i] = {k: kandil, b: böcek, t: süre}
const V = await createScene(cv, u => { $('yuk').style.setProperty('--u', u); });

let ratio = Math.min(devicePixelRatio || 1, 2), ix = 0, lv = BOL[0], s = newState(lv), prev = { ...s }, snap = null, mode = 'menu';
let held = false, tx = null, anchor = null, acc = 0, last = 0, stopT = 0, slow = 1, deadT = 0, runT = 0, deaths = 0, clock = 0, puffT = 0, bot = null, botI = 0, frozen = false;
let parts = [], rings = [], camY = 0, shX = 0, shY = 0, zoom = 1, sq = 0, sqV = 0, rot = 0, blinkT = 2, jetK = 0, gauge = 0, tipT = 0, frames = 0, frameT = 0, fpsS = 0, fpsN = 0;
const size = () => V.size(innerWidth, innerHeight, ratio); addEventListener('resize', size); size();

const TIPS = [['Parmağın nerede, kurbağa orada', 'Basılı tut, yüksel. Bırak, süzül.'], ['Parmağını kaydırarak yönlendir'], ['Raflar yalnızca durdurur'], ['Kırmızı can yakar']];
function open(i) { ix = i; lv = BOL[i]; V.build(lv, i); snap = null; deaths = 0; runT = 0; start(); V.warm(); $('ad').textContent = `${i + 1}. ${lv.ad}`; }
function start() {
  s = snap ? newState(lv, snap) : newState(lv); if (snap) { s.lit = snap.lit; s.caps = snap.caps.slice(); s.got = snap.got; s.t = snap.t; } prev = { ...s }; mode = 'hazir'; parts = []; rings = []; camY = s.cam; sq = sqV = rot = 0; jetK = 0; held = false; tx = null; slow = 1; acc = 0; SES.jet(0, 0); SES.under(false); music(); panel(null); hud();
  const t = !snap && deaths < 3 ? TIPS[ix] : null; $('ipucu').innerHTML = (t || [snap ? 'Dokun, kandilden devam et' : 'Dokun, başla']).map(q => `<p>${q}</p>`).join('');
}
function panel(id) { for (const p of ['menu', 'son', 'dur']) $(p).hidden = p !== id; $('ust').hidden = id === 'menu'; if (id) $('ipucu').hidden = true; document.body.classList.toggle('panel', !!id); }
function hud() { $('bocek').textContent = `${s.got}/${lv.caps.length}`; $('kandil').innerHTML = lamps(s.lit, lv.lamps.length); }
const lamps = (m, n) => Array.from({ length: n }, (_, i) => `<i class="${m & (1 << i) ? 'yan' : ''}"></i>`).join('');
function music() { const u = clamp(s.y / lv.top, 0, 1), l = s.lit ? 1 : 0; SES.layers(mode === 'menu' ? [.9, 0, .8, 0] : [1, u > .12 || ix > 1 ? 1 : .3, l || u > .3 ? 1 : 0, u > .62 ? 1 : 0]); }

function foam(x, y, vx, vy, r, life, o) { if (parts.length < 240) parts.push({ x, y, z: rnd(-.5, .1), q: rnd(0, 6), vx, vy, r, t: 0, life, ...o }); }
const spark = (x, y, n, c, v = 5) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), q = rnd(.3, 1) * v; foam(x, y, Math.cos(a) * q, Math.sin(a) * q, rnd(.07, .15), rnd(.3, .6), { k: 'kiv', c }); } };
function on(e) {
  const x = s.x, y = s.y;
  if (e === 'flap') { sqV += 4.5; SES.play('puf', 1, rnd(.94, 1.06)); for (let i = 0; i < 4; i++) foam(x + rnd(-.2, .2), y - .75, rnd(-1.6, 1.6) - s.vx * .1, rnd(-5, -2.5), rnd(.14, .2), rnd(.3, .45), { hot: 1 }); }
  else if (e === 'empty') { SES.play('bos'); gauge = 1.6; for (let i = 0; i < 5; i++) foam(x + rnd(-.2, .2), y - .7, rnd(-1, 1), rnd(-2, 0), rnd(.12, .2), .7, { dark: 0, a: .6 }); }
  else if (e === 'wallL' || e === 'wallR') { const r = e === 'wallR' ? 1 : -1; sqV -= 5; shX += r * .08; SES.play('carp', .55, rnd(1.05, 1.2)); buzz(6); for (let i = 0; i < 5; i++) foam(x + r * .45, y + rnd(-.3, .3), -r * rnd(.5, 2.5), rnd(-2, 2), rnd(.07, .13), .4); }
  else if (e === 'bonk') { sqV -= 9; shY -= .12; SES.play('carp', 1, rnd(.94, 1.04)); buzz(10); for (let i = 0; i < 8; i++) foam(x + rnd(-.5, .5), y + .5, rnd(-3, 3), rnd(-3, 0), rnd(.04, .08), .5, { dark: 1 }); }
  else if (e === 'land') { sqV -= 8; SES.play('kon'); for (let i = 0; i < 6; i++) foam(x + rnd(-.4, .4), y - .4, rnd(-2.6, 2.6), rnd(0, .8), rnd(.08, .14), .4); }
  else if (e === 'near') { rings.push({ x, y, t: 0, s: .8 }); SES.play('kil'); buzz(10); spark(x, y, 5, [1, .95, .7], 4); }
  else if (e.startsWith('cap')) { const i = +e.slice(3), c = lv.caps[i]; V.lick(i); SES.fly(); spark(c.x, c.y, 5, [1, .9, .4], 3.2); hud(); }
  else if (e.startsWith('lamp')) { const c = lv.lamps[+e.slice(4)]; snap = { x: c.x, y: c.y + 1.7, lit: s.lit, caps: s.caps, got: s.got, t: s.t }; SES.play('fener'); buzz([8, 30, 14]); rings.push({ x: c.x, y: c.y + .5, t: 0, s: 1.7 }); spark(c.x, c.y + .5, 16, [1, .7, .25], 6); zoom = calm ? 1 : 1.025; hud(); music(); }
  else if (e === 'dead') { deaths++; mode = 'oldu'; deadT = 0; stopT = .07; SES.jet(0, 0); SES.play('olum'); SES.under(true); buzz([20, 30, 40]); shY += .35; zoom = calm ? 1 : 1.05; if (s.dead !== 'dusme') { for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), v = rnd(1.5, 8); foam(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(.16, .34), rnd(.45, .9), { hot: i % 3 === 0 }); } spark(x, y, 12, [1, .85, .5], 9); } }
  else if (e === 'won') won();
}
function won() {
  mode = 'bitti'; slow = .3; V.ring(); SES.jet(0, 0); SES.play('bitis'); SES.layers([.35, 0, 0, 0]); buzz([15, 40, 15, 40, 60]); rings.push({ x: 4, y: lv.top + .5, t: 0, s: 3 }); spark(4, lv.top + .3, 34, [1, .84, .35], 11); zoom = calm ? 1 : 1.04; deadT = 0;
  const k = [...lamps(s.lit, 9).matchAll(/yan/g)].length, o = rec[ix] || { k: 0, b: 0, t: 1e9 }; rec[ix] = { k: Math.max(o.k, k), b: Math.max(o.b, s.got), t: Math.min(o.t, runT) }; save('dipten.kayit', rec);
  $('sonad').textContent = ix === 11 ? 'Dünya bitti!' : 'Dong!'; $('sonk').innerHTML = lamps(s.lit, lv.lamps.length); const fps = fpsN ? Math.round(fpsN / fpsS) : 60;
  $('sonuc').innerHTML = [[`${s.got}/${lv.caps.length}`, 'ateşböceği'], [runT.toFixed(1).replace('.', ',') + ' sn', 'süre'], [deaths, 'düşüş'], [fps, 'kare/sn']].map(q => `<div><b>${q[0]}</b><span>${q[1]}</span></div>`).join(''); $('sonraki').hidden = ix >= BOL.length - 1; setTimeout(() => { if (mode === 'bitti') panel('son'); }, 1500);
}

function frame(ts) {
  requestAnimationFrame(frame); if (frozen) return; const real = (ts - last) / 1000 || 0; last = ts; let dt = Math.min(.05, real); clock += dt;
  if (real > .002 && real < .25 && mode === 'oyna') { fpsS += real; fpsN++; }
  frameT += real; if (++frames >= 45) { if (!bot && document.visibilityState === 'visible' && frameT / frames > .0195 && frameT / frames < .2 && ratio > 1) { ratio = Math.max(1, ratio * .82); size(); } frames = 0; frameT = 0; } // yavaş telefonda çözünürlük kendini ayarlar
  if (stopT > 0) { stopT -= dt; draw(1, 0); return; }
  slow += (1 - slow) * (1 - Math.exp(-dt * 1.6)); const g = mode === 'bitti' ? slow : 1;
  if (mode === 'oyna') {
    acc += dt; runT += dt;
    while (acc >= P.DT && mode === 'oyna') { acc -= P.DT; prev = { ...s }; const ev = [], b = bot && bot[Math.min(botI++, bot.length - 1)]; step(s, lv, b ? { h: !!b[0], tx: b[1] } : { h: held, tx }, ev); ev.forEach(on); }
    if (mode === 'oyna') { SES.jet(s.jet ? 1 : 0, s.p); tipT += dt; if (tipT > .3) { tipT = 0; music(); } puffT += dt * (s.jet ? 1 : 0); while (puffT > .021) { puffT -= .021; foam(s.x - s.vx * .02 + rnd(-.22, .22), s.y - 1.25, rnd(-.9, .9) - s.vx * .06, rnd(-5.5, -3) + s.vy * .25, rnd(.13, .23), rnd(.4, .75), { hot: 1, a: .85 }); } }
  } else if (mode === 'oldu') { deadT += dt; if (deadT > .55) start(); }
  draw(mode === 'oyna' ? acc / P.DT : 1, dt * g);
}
function draw(al, dt) {
  const L = (a, b) => a + (b - a) * al, x = L(prev.x, s.x), live = mode === 'oyna'; let y = L(prev.y, s.y);
  for (let i = 0; i < 2; i++) { sqV += (-250 * sq - 16 * sqV) * dt / 2; sq += sqV * dt / 2; } const q = clamp(sq, -.26, .26);
  camY += (Math.max(s.cam, camY) - camY) * (1 - Math.exp(-dt * 11)); shX *= Math.exp(-dt * 14); shY *= Math.exp(-dt * 11); zoom += (1 - zoom) * (1 - Math.exp(-dt * 6)); jetK += ((s.jet && live ? 1 : mode === 'hazir' && !s.ground ? .55 : 0) - jetK) * (1 - Math.exp(-dt * 28));
  if (mode === 'oldu') { rot += dt * 11 * (s.vx > 0 ? -1 : 1); y += deadT * 4 - deadT * deadT * 15; } else rot *= Math.exp(-dt * 9); if (mode === 'bitti') { deadT += dt; y += Math.sin(Math.min(1.6, deadT * 2)) * .5; } blinkT -= dt; if (blinkT < -.12) blinkT = rnd(1.6, 4.5);
  for (const p of parts) { p.t += dt; p.vx *= Math.exp(-dt * 2.6); p.vy = p.vy * Math.exp(-dt * 2.6) + (p.dark ? -14 : p.k ? -5 : 1.6) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y < .1) { p.y = .1; p.vx += rnd(-1, 1) * .4; } p.x = clamp(p.x, .1, 7.9); }
  parts = parts.filter(p => p.t < p.life); for (const r of rings) r.t += dt; rings = rings.filter(r => r.t < .45); gauge += ((live && s.p < .97 ? 1 : 0) - gauge) * (1 - Math.exp(-dt * (s.p < .97 ? 14 : 4)));
  const k = calm ? 0 : 1, wait = mode === 'hazir' || mode === 'menu', hang = wait && !s.ground; let look = [clamp(((tx ?? 4) - x) / 3, -1, 1), clamp(s.vy / 8, -1, 1)]; if (wait) look = [Math.sin(clock * .7) * .7, .35 + Math.sin(clock * .43) * .3];
  V.draw({ x, y, bob: hang ? Math.sin(clock * 3.6) * .1 : 0, cam: camY, sh: [shX * k, shY * k], zoom: k ? zoom : 1, st: s.t, t: clock, dt, parts, rings, caps: s.caps, lit: s.lit, jetK, gauge: Math.min(1, gauge), fuel: s.p, dry: s.dry,
    pose: { vx: live ? s.vx : 0, vy: live ? s.vy : hang ? 1 : 0, jet: (s.jet && live) || hang, p: s.p, ground: s.ground && !hang, dead: mode === 'oldu', won: mode === 'bitti', blink: blinkT < 0, rot, sq: q, t: clock, dt, look } });
  const ip = $('ipucu'); if (mode === 'hazir') { ip.hidden = false; const [a, b] = V.toScreen(4, y + 3.4); ip.style.transform = `translate(${a}px,${b}px) translate(-50%,-50%)`; } else ip.hidden = true;
  $('yol').style.setProperty('--y', clamp(s.y / lv.top, 0, 1));
}

// --- girdi ---
const GAIN = 1.22, abs = e => 4 + (V.toWorldX(e.clientX) - 4) * GAIN; let pid = null;
function point(e) { if (set.takip || e.pointerType === 'mouse') tx = abs(e); else if (anchor) tx = anchor.x + (V.toWorldX(e.clientX) - anchor.p) * 1.4; if (tx !== null) { const c = clamp(tx, P.R, P.W - P.R); if (anchor && c !== tx) anchor.p += (tx - c) / 1.4; tx = c; } }
function down(e) {
  if (e.target.closest && e.target.closest('button,.pano')) return; e.preventDefault && e.preventDefault(); SES.init(); if (mode === 'hazir') { mode = 'oyna'; acc = 0; } if (mode !== 'oyna') return;
  pid = e.pointerId; anchor = { p: V.toWorldX(e.clientX), x: clamp(s.x, P.R, P.W - P.R) }; point(e); held = true;
}
const up = e => { if (e && e.pointerId !== undefined && e.pointerId !== pid) return; held = false; anchor = null; };
addEventListener('pointerdown', down, { passive: false }); addEventListener('pointermove', e => { if (e.pointerType === 'mouse' ? mode === 'oyna' : held && e.pointerId === pid) point(e); }, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', () => up()); addEventListener('contextmenu', e => e.preventDefault());
const keys = {}; function keyTx() { const d = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); tx = d ? (d > 0 ? P.W - P.R : P.R) : s.x + s.vx * .06; }
addEventListener('keydown', e => { if (e.code === 'Escape') return pause(); if (!['Space', 'ArrowUp', 'KeyW', 'ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code) || document.body.classList.contains('panel')) return; e.preventDefault(); if (e.repeat) return; keys[e.code] = 1; SES.init(); if (mode === 'hazir') { mode = 'oyna'; acc = 0; } keyTx(); if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) held = true; });
addEventListener('keyup', e => { if (!keys[e.code]) return; delete keys[e.code]; keyTx(); if (!keys.Space && !keys.ArrowUp && !keys.KeyW) held = false; });
let back = 'hazir'; function pause() { if (mode === 'dur') { mode = back; panel(null); acc = 0; return; } if (mode === 'oyna' || mode === 'hazir') { back = mode; mode = 'dur'; held = false; SES.jet(0, 0); panel('dur'); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'oyna') pause(); if (SES.ctx) SES.ctx.suspend(); } else if (SES.ctx) SES.ctx.resume(); });

// --- menü ---
function menu() { mode = 'menu'; SES.jet(0, 0); const next = Math.min(BOL.length - 1, BOL.findIndex((_, i) => !rec[i]) < 0 ? 0 : BOL.findIndex((_, i) => !rec[i])); if (ix !== next || s.y > 1) { ix = next; lv = BOL[ix]; V.build(lv, ix); } s = newState(lv); prev = { ...s }; camY = s.cam; parts = []; snap = null; $('basla').textContent = next ? `Devam: ${next + 1}. ${lv.ad}` : 'Başla'; $('basla').dataset.i = next;
  $('liste').innerHTML = BOL.map((b, i) => `<button data-i="${i}" aria-label="${i + 1}. ${b.ad}"><b>${i + 1}</b><span>${rec[i] ? lamps((1 << rec[i].k) - 1, b.lamps.length) : ''}</span></button>`).join(''); panel('menu'); music(); }
const AY = [['ses', 'Ses'], ['muzik', 'Müzik'], ['titresim', 'Titreşim']]; function ayar() { document.querySelectorAll('.ayar').forEach(d => { d.innerHTML = AY.map(([k, a]) => `<button data-k="${k}" aria-pressed="${set[k]}">${a}</button>`).join('') + `<button data-k="takip" class="genis">Kontrol: ${set.takip ? 'parmağı takip eder' : 'kaydırdıkça gider'}</button>`; }); SES.set('ses', set.ses); SES.set('muzik', set.muzik); }
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; SES.init(); SES.play('tik'); if (b.dataset.k) { set[b.dataset.k] = !set[b.dataset.k]; save('dipten.ayar', set); ayar(); } else if (b.dataset.i !== undefined) open(+b.dataset.i); });
$('durdur').onclick = pause; $('surdur').onclick = pause; $('bastan').onclick = $('tekrar').onclick = () => { snap = null; deaths = 0; runT = 0; start(); }; $('sonraki').onclick = () => open(ix + 1); document.querySelectorAll('.menuye').forEach(b => { b.onclick = menu; });
window.__gz = { V, SES, rec, open, get s() { return s; }, get mode() { return mode; }, get cam() { return camY; }, dondur(v) { frozen = v; }, oynat(i, k) { open(i); bot = k; botI = 0; mode = 'oyna'; acc = 0; }, birak() { bot = null; },
  kare(i, k, n) { open(i); mode = 'oyna'; for (let j = 0; j < n; j++) { prev = { ...s }; const ev = []; step(s, lv, { h: !!k[j][0], tx: k[j][1] }, ev); tx = k[j][1]; ev.forEach(on); if (j % 2) { if (s.jet && j % 3 === 0) foam(s.x + rnd(-.22, .22), s.y - 1.25, rnd(-.9, .9), rnd(-5.5, -3) + s.vy * .25, rnd(.13, .23), rnd(.4, .75), { hot: 1, a: .85 }); if (n - j < 90 || j % 30 === 1) draw(1, 1 / 60); else { camY = s.cam; for (const p of parts) p.t += 1 / 60; } } } stopT = 0; draw(1, .001); } };
ayar(); V.build(lv, 0); menu(); V.warm(); $('yuk').remove(); requestAnimationFrame(frame);
