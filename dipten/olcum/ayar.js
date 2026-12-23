const { run, GZ } = require('./bot.js');
const base = GZ.level;
for (const [i, idx, y] of [['utu1', base.hazards.findIndex(h => h.k === 'iron'), 45.4], ['utu2', base.hazards.map(h => h.k).lastIndexOf('iron'), 97]])
  for (let ph = 0; ph < 6.2; ph += .785) {
    const hz = base.hazards.map((h, j) => j === idx ? { ...h, ph, r: .5, A: .7 } : { ...h });
    const lv = { ...base, hazards: hz.filter(h => Math.abs(h.y - y) < 12), solids: base.solids.filter(b => Math.abs(b.y0 - y) < 12), caps: [], top: 1e9 };
    // odayı yalıt: kuşu 10u aşağıdan başlat
    const shift = y - 9, L2 = { solids: lv.solids.map(b => ({ ...b, y0: b.y0 - shift, y1: b.y1 - shift })).filter(b => b.y0 > 1), hazards: lv.hazards.map(h => ({ ...h, y: h.y - shift })).filter(h => h.y > 1), caps: [], top: 15 };
    let w = 0; for (let s = 0; s < 40; s++) if (run(L2, s + 1, .05, { tmax: 25 }).won) w++;
    console.log(i, ph.toFixed(2), w + '/40');
  }
