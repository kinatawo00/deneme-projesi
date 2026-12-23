/* Gerçek dokunmayla uçtan uca deneme: yönlendirme, basılı tutma, düşüş ve kandilden dönüş, bitiş, sığma, ses tepe değeri. */
const { ac, solve, BOL } = require('./oyna.js');
(async () => {
  const w = +process.argv[2] || 390, h = +process.argv[3] || 844, { p, son } = await ac({ w, h, t: 1 }), C = await p.context().newCDPSession(p), T = (t, x, y) => C.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y }] }), S = () => p.evaluate(() => ({ x: +__gz.s.x.toFixed(2), y: +__gz.s.y.toFixed(2), m: __gz.mode, d: __gz.s.dead }));
  const tas = () => p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return e.offsetParent !== null && r.width && (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1); }).map(e => e.id || e.className || e.tagName));
  console.log('menü taşan', await tas()); await p.tap('#basla'); await p.waitForTimeout(400); console.log('oyun taşan', await tas(), await S());
  await T('touchStart', w * .5, h * .8); await p.waitForTimeout(350); await T('touchMove', w * .25, h * .8); await p.waitForTimeout(500); const a = await S(); await T('touchMove', w * .75, h * .8); await p.waitForTimeout(500); const b = await S(); await T('touchEnd'); console.log('sol', a, 'sağ', b, a.x < 3.3 && b.x > 4.7 ? 'YÖN TAMAM' : 'YÖN HATALI');
  await p.waitForTimeout(300); console.log('ses hazır', await p.evaluate(() => [__gz.SES.hazir, __gz.SES.ctx && __gz.SES.ctx.state]));
  const r = solve(BOL[0]).rec; await p.evaluate(r => __gz.oynat(0, r), r); await p.waitForFunction(() => __gz.mode === 'bitti', null, { timeout: 45000 }).then(() => console.log('BİTİŞ TAMAM')).catch(() => console.log('BİTİŞ YOK')); await p.waitForTimeout(1900); console.log('son taşan', await tas(), await p.evaluate(() => document.getElementById('son').innerText.replace(/\n/g, ' '))); await son();
})();
