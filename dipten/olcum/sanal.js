/* Sanal saat: oyunun kendi kodu, gerçek dokunma olayları, ama zaman elle ilerler. Ekran kartı olmayan makinede de
   oyun tam hızında (60 kare/sn) akıyormuş gibi davranır; zamanlamaya bağlı sonuçlar tekrarlanabilir olur.
   const o = await ac(); await o.bas(x, y); await o.git(.5); await o.kare('a'); await o.birak(); await o.son(); */
const { ac: acHam } = require('./oyna.js'), { execFileSync } = require('child_process'), path = require('path');
const PY = process.env.PY || '/tmp/claude-0/s/577411362005/scratchpad/v/bin/python', S = (process.env.CIKTI || '.') + '/';
const SAAT = () => {
  let t = 1000, rid = 0, q = [], tm = [], hiz = 1 / 60, tid = 1; const gercekST = window.setTimeout.bind(window), gercekRAF = window.requestAnimationFrame.bind(window);
  window.__olcu = { cizim: 0 }; let sanal = false;
  window.requestAnimationFrame = f => { if (!sanal) return gercekRAF(ts => sanal ? q.push(f) : f(ts)); q.push(f); return ++rid; };
  window.setTimeout = (f, ms = 0, ...a) => { if (!sanal || ms < 5) return gercekST(f, ms, ...a); tm.push({ at: t + ms, f, a, id: ++tid }); return -tid; };
  const cl = window.clearTimeout.bind(window); window.clearTimeout = i => { if (i < 0) tm = tm.filter(o => o.id !== -i); else cl(i); };
  // olay zamanı ve performance.now da sanal saatten okunur: girdi kendi anına göre işleniyor
  const pn = performance.now.bind(performance), ts0 = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp').get; performance.now = () => sanal ? t : pn(); Object.defineProperty(Event.prototype, 'timeStamp', { configurable: true, get() { return sanal ? (this.__t ??= t + .01) : ts0.call(this); } });
  addEventListener('pointerdown', e => e.timeStamp, true); addEventListener('pointerup', e => e.timeStamp, true); addEventListener('pointermove', e => e.timeStamp, true);
  window.__saat = { bekle: () => new Promise(r => gercekRAF(() => gercekRAF(r))), ac() { sanal = true; }, git(n, ciz, h = hiz) { const V = window.__gz.V, R = V.R, r = R.render; for (let i = 0; i < n; i++) { t += h * 1000; tm.filter(o => o.at <= t).forEach(o => o.f(...o.a)); tm = tm.filter(o => o.at > t); const k = q; q = []; R.render = ciz && i === n - 1 ? r : (...a) => { __saat.son = a; }; k.forEach(f => f(t)); } R.render = r; }, ciz() { if (__saat.son) window.__gz.V.R.render(...__saat.son); } };
};
exports.ac = async (o = {}) => {
  const { p, b, srv, son } = await acHam({ w: 390, h: 844, t: 1, ...o, init: undefined, once: SAAT }), w = o.w || 390, h = o.h || 844;
  const C = await p.context().newCDPSession(p); let el = new Map(); const yolla = t => C.send('Input.dispatchTouchEvent', { type: t, touchPoints: [...el].map(([id, q]) => ({ id, x: q[0], y: q[1] })) });
  await p.waitForTimeout(300); await p.evaluate(() => __saat.ac()); await p.waitForTimeout(250);
  const A = { p, b, srv, son, w, h, C, imler: [],
    git: (sn, ciz = false, fps = 60) => p.evaluate(([n, c, f]) => __saat.git(n, c, f), [Math.max(1, Math.round(sn * fps)), ciz, 1 / fps]),
    bas: async (x, y, id = 1) => { el.set(id, [x, y]); await yolla('touchStart'); }, kay: async (x, y, id = 1) => { el.set(id, [x, y]); await yolla('touchMove'); await p.evaluate(() => __saat.bekle()); /* tarayıcı kaydırmayı gerçek kareye hizalar */ }, birak: async (id = 1) => { el.delete(id); await yolla('touchEnd'); },
    // CDP tek parmağı kaldıramıyor: iki parmak denemesi tarayıcı içinde sahte PointerEvent ile yapılır
    parmak: (tur, id, x, y) => p.evaluate(([t, id, x, y]) => document.getElementById('oyun').dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', isPrimary: id === 100, clientX: x, clientY: y, bubbles: true, cancelable: true })), [tur, id, x, y]),
    iptal: async () => { el.clear(); await yolla('touchCancel'); },
    // perde ve pano geçişleri CSS ile gerçek zamanda akar: gerçek ve sanal saati birlikte ilerlet
    birlikte: async sn => { for (let t = 0; t < sn; t += .05) { await A.git(.05); await p.waitForTimeout(50); } await A.git(1 / 60, true); },
    dok: async sec => { const r = await p.evaluate(s => { const e = document.querySelector(s); if (!e || !e.offsetParent) return null; const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, sec); if (!r) throw new Error('düğme görünmüyor: ' + sec); await A.bas(r[0], r[1], 7); await A.birak(7); await p.waitForTimeout(60); await A.git(.034, true); },
    px: tx => { const c = Math.min(w, h * .6); return w / 2 + (tx - 4) / 1.22 * (c / 8.5); }, // oyundaki x için ekrandaki parmak yeri
    d: () => p.evaluate(() => { const s = __gz.s; return { m: __gz.mode, x: +s.x.toFixed(2), y: +s.y.toFixed(2), vy: +s.vy.toFixed(2), p: +s.p.toFixed(2), held: s.held, d: s.dead, t: +s.t.toFixed(2), got: s.got, lit: s.lit, cam: +s.cam.toFixed(2) }; }),
    kare: async ad => { await p.evaluate(() => __saat.ciz()); const f = S + ad + '.png'; await p.screenshot({ path: f }); A.imler.push(f); return f; },
    yan: ad => { const f = S + ad + '.png'; execFileSync(PY, [path.join(__dirname, 'yan.py'), f, ...A.imler]); A.imler = []; return f; },
    // node'da hazırlanmış girdi dizisini (120 Hz, [basılı, tx]) gerçek dokunmayla oynatır; at(t) her karede çağrılır
    oynat: async (rec, at, y = h * .82, bas0 = 0, n1 = 1e9) => { let on = false, lx = null; for (let i = bas0; i < rec.length && i < n1; i += 2) { const [H, tx] = rec[i + (i % 2)] || rec[i], x = A.px(tx); if (H && !on) { await A.bas(x, y); on = true; } else if (!H && on) { await A.birak(); on = false; } else if (H && x !== lx) await A.kay(x, y); lx = x; await A.git(1 / 60); if (at && await at((i + 2) / 120, i) === false) break; } if (on) await A.birak(); } };
  return A;
};
