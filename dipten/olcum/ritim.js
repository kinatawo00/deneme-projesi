/* Bölüm ritmi: insan modeliyle süre, ölüm yerleri, boş kalan süre, zorluk eğrisi. node ritim.js <bölüm|hepsi> <kaç oyuncu> */
const { insan, bitir, BOL, GZ } = require('./insan.js');
const olay = lv => { const a = []; for (const b of lv.solids) if (!(b.x0 > .1 && b.x1 < 7.9 && b.x1 - b.x0 < 1)) a.push(b.y0); for (const h of lv.hazards) a.push(h.k === 'sarkac' ? h.y - h.len : h.y); return a.sort((p, q) => p - q); };
const med = a => a.sort((p, q) => p - q)[a.length >> 1], one = i => {
  const lv = BOL[i], N = +process.argv[3] || 10, R = []; for (let k = 1; k <= N; k++) R.push(bitir(lv, k)); const D = {}; let tek = 0; for (const r of R) { if (!r.ol.length) tek++; for (const [w, y] of r.ol) { const z = w + '@' + Math.floor(y / 4) * 4; D[z] = (D[z] || 0) + 1; } }
  const e = [0, ...olay(lv), lv.top], g = e.slice(1).map((y, k) => [y - e[k], e[k]]).sort((p, q) => q[0] - p[0]).slice(0, 2);
  console.log(String(i + 1).padStart(2), lv.ad.padEnd(18), `boy ${lv.top}`, `ortanca süre ${med(R.map(r => r.sure)).toFixed(1)} sn`, `tek seferde ${tek}/${N}`, `ortalama ölüm ${(R.reduce((a, r) => a + r.ol.length, 0) / N).toFixed(1)}`, 'en boş', g.map(([d, y]) => `${d.toFixed(1)}u@${y.toFixed(0)}`).join(' '), 'ölüm', Object.entries(D).sort((p, q) => q[1] - p[1]).slice(0, 4).map(q => q.join('x')).join(' '), R.some(r => !r.bitti) ? 'BİTİREMEYEN VAR' : '');
};
if (process.argv[2] === 'hepsi') BOL.forEach((_, i) => one(i)); else one(+process.argv[2]);
