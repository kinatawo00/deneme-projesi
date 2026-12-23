/* Ucuz yol denetimi: hiç düşünmeyen oyuncular bölümü geçebiliyor mu? Geçiyorsa bölüm hiçbir şey sormuyor demektir.
   Ayrıca yakıtın gerçekten sınırladığını ölçer. node ucuz.js [KOK] */
const path = require('path'), K = path.resolve(process.env.KOK || path.join(__dirname, '../prototip')), { GZ } = require(K + '/core.js'), { BOL } = require(K + '/bolumler.js'), { P, step, newState } = GZ;
const vur = (hz, d) => t => ((t * hz) % 1) < d;                       // hz vuruş/sn, d basılı oranı
const RIT = { surekli: () => true, tak8: vur(8, .5), tak5: vur(5, .5), tak4: vur(4, .5), tut7: vur(1 / 1.4, .7) };
exports.kos = (lv, h, txf, max = 60) => { const s = newState(lv); while (!s.dead && !s.won && s.t < max) step(s, lv, { h: h(s.t), tx: txf(s) }); return s; };
if (require.main === module) {
  const bos = { solids: [], hazards: [], caps: [], lamps: [], top: 1e4 }; console.log('boş kuyuda tırmanış hızı (birim/sn) ve en düşük depo:');
  for (const [n, h] of Object.entries(RIT)) { const s = newState(bos); let m = 1; while (s.t < 12 && !s.dead) { step(s, bos, { h: h(s.t), tx: 4 }); m = Math.min(m, s.p); } console.log(' ', n.padEnd(8), (s.y / s.t).toFixed(2), 'depo', m.toFixed(2), s.dead || ''); }
  console.log('sabit sütun + tek tempo ile geçilen bölümler (köşeden sıyrılma dahil):');
  BOL.forEach((lv, i) => { const g = []; let en = 0; for (const [n, h] of Object.entries(RIT)) for (let x = .5; x <= 7.5; x += .25) { const s = exports.kos(lv, h, () => x); en = Math.max(en, s.y / lv.top); if (s.won) g.push(n + '@' + x); } console.log(' ', String(i + 1).padStart(2), lv.ad.padEnd(18), g.length ? 'GEÇİLDİ ' + g.slice(0, 5).join(' ') + ' (' + g.length + ')' : 'geçilmedi, en uzak %' + Math.round(en * 100)); });
}
