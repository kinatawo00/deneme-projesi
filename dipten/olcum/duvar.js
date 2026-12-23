/* Bölümleri yan yana: her bölümün aynı oranına en yakın kandilin hizasından kare. Hangi bölümler aynı görünüyor?
   node duvar.js <oran 0..1> <ad> [bölümler, 0'dan] */
const { ac } = require('./sanal.js'), { BOL } = require('./insan.js');
(async () => { const u = +process.argv[2], L = (process.argv[4] || BOL.map((_, i) => i).join(',')).split(',').map(Number), o = await ac();
  for (const i of L) { const lv = BOL[i], c = u < .03 ? null : u > .97 ? { x: 2.5, y: lv.top - 5 } : lv.lamps.reduce((a, b) => Math.abs(b.y - lv.top * u) < Math.abs(a.y - lv.top * u) ? b : a, lv.lamps[0]); await o.p.evaluate(i => __gz.open(i), i); await o.git(.05); if (c) await o.p.evaluate(c => { const s = __gz.s; s.ground = false; s.x = c.x; s.y = c.y + 1.7; s.cam = s.y - GZ.P.DROP; }, c); await o.git(.6, true); await o.p.evaluate(() => document.getElementById('ipucu').style.opacity = 0); await o.kare('_d' + i); }
  console.log(o.yan(process.argv[3])); await o.son(); })();
