/* Bölümü gerçek dokunmayla, sanal saatte oynar ve ardışık kareleri yan yana koyar.
   node film.js <bölüm 0..11> <tohum|c> <başlangıç sn> <aralık sn> <kare sayısı> [ad]      c = çözücü, sayı = insan gibi oynayan
   'son' başlangıcı: ölümden (ya da bitişten) önceki kareler. */
const { ac } = require('./sanal.js'), { insan, cozucu, BOL } = require('./insan.js');
(async () => {
  const [i, kim, bas, ara, n, ad] = process.argv.slice(2), lv = BOL[+i], r = kim === 'c' ? cozucu(lv) : insan(lv, +kim), T = r.rec.length / 120, A = +ara, N = +n, B = bas === 'son' ? Math.max(0, T - A * (N - 3)) : +bas;
  console.log(lv.ad, kim, r.won ? 'geçti' : 'öldü: ' + r.why, 'y=' + r.y.toFixed(1), T.toFixed(1) + ' sn');
  const o = await ac(); await o.p.evaluate(i => __gz.open(i), +i); await o.git(.05); let k = 0;
  await o.oynat(r.rec, async t => { if (t >= B + k * A - .001 && k < N) { await o.kare('_' + k++); } return k < N; });
  while (k < N) { await o.git(A - .0166); await o.kare('_' + k++); }
  console.log('sayfa', JSON.stringify(await o.d()), o.yan(ad || 'film')); await o.son();
})();
