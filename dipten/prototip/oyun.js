import { createScene } from './sahne.js';
{
  const { P, step, newState, level: lv } = window.GZ, SES = window.SES, cv = document.getElementById('oyun');
  const ROOF = 104.6, CPS = [21, 37, 50, 67.5, 73, 88], calm = matchMedia('(prefers-reduced-motion: reduce)');
  const V = createScene(cv, lv, ROOF); let ratio = Math.min(devicePixelRatio || 1, 2), slow = 0;
  const size = () => V.size(innerWidth, innerHeight, ratio); addEventListener('resize', size); size();

  let s = newState(), prev = { ...s }, snap = null, mode = 'menu', held = false, buf = 0, acc = 0, last = 0, hitstop = 0, deadT = 0, juice = true, deaths = 0, clock = 0, runT = 0;
  let bot = null, botI = 0, stop = false; // olcum/bot.js kaydını oynatmak için
  let parts = [], rings = [], camY = -1.2, shX = 0, shY = 0, zoom = 1, sq = 0, sqV = 0, rot = 0, blinkT = 2, schedB = -1, gridN = 0;
  const $ = id => document.getElementById(id), fmt = v => v.toFixed(1).replace('.', ','), rnd = (a, b) => a + Math.random() * (b - a), buzz = v => { if (juice && navigator.vibrate) try { navigator.vibrate(v); } catch (e) { } };

  function foam(x, y, vx, vy, r, life = .5, o) { if (parts.length < 250) parts.push({ x, y, z: rnd(-.25, .35), vx, vy, r, t: 0, life, ...o }); }
  function start(fresh) {
    if (fresh) { snap = null; deaths = 0; runT = 0; }
    s = snap ? { ...snap, held: false, jet: false } : newState(); prev = { ...s }; mode = 'hazir'; parts = []; rings = []; camY = s.cam; sq = sqV = 0; rot = 0; schedB = -1; gridN = Math.ceil(s.t / (P.BEAT / 2)); SES.hiss(0, 0); $('son').hidden = true; $('menu').hidden = true; hud();
  }
  function hud() { $('kapak').textContent = s.got + '/' + lv.caps.length; $('kat').textContent = (s.y < 3 ? 'Dip' : Math.floor(s.y) + ' m'); }

  function on(e) {
    const x = s.x, y = s.y;
    if (e === 'flap') { V.D.flap(); sqV += 5; SES.flap(); if (juice) for (let i = 0; i < 3; i++) foam(x - s.dir * .3 + rnd(-.1, .1), y - .5, rnd(-1, 1), rnd(-6, -3), .13, .35); }
    else if (e === 'jet') { sqV += 6; buzz(6); }
    else if (e === 'empty') SES.empty();
    else if (e === 'wallL' || e === 'wallR') { const r = e === 'wallR' ? 1 : 0; sqV -= 8; V.D.kick(); shX += (r ? 1 : -1) * .13; buzz(8); if (Math.abs(schedB - s.t) > .13) SES.wall(r, 0); schedB = -1; if (juice) for (let i = 0; i < 9; i++) foam(x + (r ? .4 : -.4), y + rnd(-.2, .2), (r ? -1 : 1) * rnd(.5, 4), rnd(-4, 4), rnd(.06, .15), rnd(.2, .45));
      const cp = CPS.filter(q => q < s.y).pop(); if (cp && (!snap || snap.cp < cp)) snap = { ...s, cp }; }
    else if (e === 'bonk') { sqV -= 12; shY -= .16; SES.bonk(); buzz(12); if (juice) for (let i = 0; i < 7; i++) foam(x + rnd(-.4, .4), y + .5, rnd(-4, 4), rnd(-3, 0), rnd(.04, .09), .4, { dark: 1 }); }
    else if (e === 'land') { sqV -= 9; if (juice) for (let i = 0; i < 6; i++) foam(x + rnd(-.4, .4), y - .4, rnd(-3, 3), rnd(0, 1.5), rnd(.06, .13), .35); }
    else if (e === 'near') { rings.push({ x, y, t: 0, k: 'kil' }); SES.near(); buzz(10); if (juice) zoom = 1.035; }
    else if (e.startsWith('cap')) { SES.cap(s.got); rings.push({ x: lv.caps[+e.slice(3)].x, y: lv.caps[+e.slice(3)].y, t: 0, k: 'inci' }); buzz(5); hud(); }
    else if (e === 'dead') { deaths++; mode = 'oldu'; deadT = 0; hitstop = juice ? .075 : 0; SES.dead(); SES.hiss(0, 0); buzz([20, 30, 40]); shY += .4; zoom = juice ? 1.06 : 1; if (juice) { for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, v = rnd(2, 13); foam(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(.12, .4), rnd(.4, .9), { hot: i % 2 }); } } }
    else if (e === 'won') { mode = 'bitti'; SES.won(); SES.hiss(0, 0); buzz([15, 40, 15, 40, 60]); $('sonuc').innerHTML = [[fmt(runT) + ' sn', 'süre'], [s.got + '/' + lv.caps.length, 'inci'], [s.near, 'kıl payı'], [deaths, 'düşüş']].map(q => `<div><b>${q[0]}</b><span>${q[1]}</span></div>`).join(''); setTimeout(() => { $('son').hidden = false; }, 700); }
  }

  function music() { // sekme anı önceden bilinir: ses, duvara değmeden önce sıraya girer
    if (mode !== 'oyna') return; let b = P.W - P.R, a = P.R;
    for (const q of lv.solids) if (q.tall && s.y > q.y0 - .2 && s.y < q.y1 + .2) { if (q.x0 > 1) b = q.x0 - P.R; else a = q.x1 + P.R; }
    const d = (s.dir > 0 ? b - s.x : s.x - a) / P.VX; if (d < .09 && d > 0 && schedB < 0) { schedB = s.t + d; SES.wall(s.dir > 0, d); }
    const e = P.BEAT / 2; while (gridN * e < s.t + .09) { const w = gridN * e - s.t; if (w > -.02) SES.grid(gridN, s.y > 73 ? 3 : s.y > 37 ? 2 : s.y > 10 ? 1 : 0, w); gridN++; }
  }
  function frame(ts) {
    requestAnimationFrame(frame); if (stop) return; let dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; clock += dt;
    if (hitstop > 0) { hitstop -= dt; draw(1, 0); return; }
    if (mode === 'oyna') {
      acc += dt; runT += dt; while (acc >= P.DT && mode === 'oyna') { acc -= P.DT; prev = { ...s }; const ev = [], h = bot ? !!bot[botI++] : held || buf > 0; buf = Math.max(0, buf - P.DT); step(s, lv, h, ev); ev.forEach(on); }
      if (mode === 'oyna') { music(); SES.hiss(s.jet ? 1 : 0, s.p); if (s.jet && juice) for (let i = 0; i < 3; i++) foam(s.x - s.dir * .42 + rnd(-.12, .12), s.y - 1.15, -s.dir * rnd(.2, 2) + s.dir * 1.5, -rnd(5, 10) + s.vy * .3, rnd(.11, .24) * (.65 + s.p * .5), rnd(.4, .8), { hot: 1 }); hud(); }
    } else if (mode === 'oldu') { deadT += dt; if (deadT > (juice ? .5 : .25)) { SES.back(); start(false); } }
    draw(mode === 'oyna' ? acc / P.DT : 1, dt);
  }
  function draw(al, dt) {
    const x = prev.dir === s.dir ? prev.x + (s.x - prev.x) * al : s.x, y = prev.y + (s.y - prev.y) * al, live = mode === 'oyna';
    for (let i = 0; i < 2; i++) { sqV += (-260 * sq - 17 * sqV) * dt / 2; sq += sqV * dt / 2; } if (!juice) sq = 0; const q = Math.max(-.3, Math.min(.3, sq));
    camY += (Math.max(s.cam, camY) - camY) * (juice ? 1 - Math.exp(-dt * 13) : 1); shX *= Math.exp(-dt * 16); shY *= Math.exp(-dt * 12); zoom += (1 - zoom) * (1 - Math.exp(-dt * 7));
    if (mode === 'oldu') rot += dt * 9 * -s.dir; else rot = 0; blinkT -= dt; if (blinkT < -.11) blinkT = rnd(1.4, 4);
    for (const p of parts) { p.t += dt; p.vx *= Math.exp(-dt * 3); p.vy = p.vy * Math.exp(-dt * 2.6) + (p.dark ? -14 : 1.2) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < .15) p.x = .15, p.vx = Math.abs(p.vx) * .2; if (p.x > 7.85) p.x = 7.85, p.vx = -Math.abs(p.vx) * .2; if (p.y < .12) p.y = .12, p.vx *= 1.06; }
    parts = parts.filter(p => p.t < p.life); rings.forEach(r => { r.t += dt; }); rings = rings.filter(r => r.t < .45);
    const sh = juice && !calm.matches ? 1 : 0, bob = (mode === 'hazir' || mode === 'bitti') && !s.ground ? Math.sin(clock * 4) * .08 : 0;
    V.draw({ x, y, bob, cam: camY, sh: [shX * sh, shY * sh], zoom: sh ? zoom : 1, st: s.t, t: clock, dt, parts, rings, caps: s.caps,
      pose: { dir: s.dir, vy: juice ? s.vy : 0, jet: s.jet && live, p: s.p, ground: s.ground && live, dead: mode === 'oldu', blink: blinkT < 0, rot, sq: q, t: clock, dt } });
    const ip = $('ipucu'); ip.hidden = mode !== 'hazir'; if (!ip.hidden) { const [a, b] = V.toScreen(4, y + (s.y < 2 ? 2.3 : 1.9)); ip.textContent = s.y < 2 ? 'Dokun: başla' : 'Dokun: devam'; ip.style.transform = `translate(${a}px,${b}px) translate(-50%,-50%)`; }
    if (document.hasFocus() && dt > .03) { if (++slow > 45 && ratio > .8) { ratio = Math.max(.75, ratio * .8); slow = 0; size(); } } else slow = Math.max(0, slow - .3); // yavaş telefonda çözünürlük kendini ayarlar
  }

  function down(e) { if (e.target.closest && e.target.closest('button,a')) return; e.preventDefault(); SES.init(); if (mode === 'menu') { start(true); return; } if (mode === 'hazir') { mode = 'oyna'; acc = 0; SES.back(); } if (mode === 'oyna') { held = true; buf = .02; } }
  const up = () => { held = false; };
  addEventListener('pointerdown', down, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', up); addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.repeat || !['Space', 'ArrowUp', 'KeyW'].includes(e.code)) return; if (document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur(); e.preventDefault(); if (mode === 'bitti' && !$('son').hidden) return start(true); down({ target: {}, preventDefault() { } }); }); addEventListener('keyup', up);
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'oyna') { snap = snap || null; held = false; SES.hiss(0, 0); mode = 'hazir'; } });
  $('cila').onclick = e => { juice = !juice; e.currentTarget.setAttribute('aria-pressed', juice); parts = []; };
  $('ses').onclick = e => { SES.init(); SES.on = !SES.on; e.currentTarget.setAttribute('aria-pressed', SES.on); };
  $('basla').onclick = () => { SES.init(); start(true); }; $('yine').onclick = () => start(true);
  window.__gz = { V, get kam() { return camY; }, set kam(v) { camY = v; }, dondur(v) { stop = v; }, ciz(o) { Object.assign(s, o.s || {}); prev = { ...s }; mode = o.mode || 'oyna'; hud(); if (o.cam !== undefined) camY = s.cam = o.cam; parts = []; for (let i = 0; i < 24; i++) draw(1, .04); parts = o.parts || []; draw(1, .001); }, oynat(k) { start(true); bot = k; botI = 0; mode = 'oyna'; }, get s() { return s; }, get mode() { return mode; }, set snapAt(v) { snap = v; }, start, press: v => { held = v; if (v && mode === 'hazir') mode = 'oyna'; } };
  hud(); requestAnimationFrame(frame);
}
