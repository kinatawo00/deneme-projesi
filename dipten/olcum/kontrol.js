/* Soru 1: kısa itiş tek başına mı, tam itiş tek başına mı, ikisi birden mi? Aynı rastgele kuleler, aynı bot, aynı el titremesi.
   Soru 2: boşluk genişliği zorluğu ne kadar düzgün çeviriyor? */
const { run, rng, GZ } = require('./bot.js'); const { L } = GZ; const fs = require('fs');
function tower(seed, gw, mode, rooms = 12) {
  const r = rng(seed * 7919), s = [], h = []; let y = 7;
  for (let i = 0; i < rooms; i++) {
    s.push(...L.gate(y, r() * (8 - gw), gw));
    const k = r(), hy = y + 3.1;
    if (k < .4) h.push({ k: 'cactus', x: r() < .5 ? 1 : 7, y: hy, r: .55 });
    else if (k < .7) h.push({ k: 'wire', x0: .2, x1: 7.8, y: hy, beats: 4, ph: Math.floor(r() * 4) });
    y += 5.6;
  }
  return { solids: s, hazards: h, caps: [], top: y, mode };
}
module.exports = { tower };
if (require.main === module) {
  const { fork } = require('child_process'), os = require('os');
  if (process.argv[2] === 'isci') {
    process.on('message', j => { if (!j) process.exit(); Object.assign(GZ.P, j.P || {}); let w = 0, t = 0, d = {};
      for (let i = j.a; i < j.b; i++) { const q = run(tower(i, j.gw, j.mode), i, j.sg, { tmax: 90 }); if (q.won) { w++; t += q.t; } else d[q.dead || 'süre'] = (d[q.dead || 'süre'] || 0) + 1; }
      process.send({ id: j.id, w, t, d }); });
  } else {
    const jobs = JSON.parse(fs.readFileSync(process.argv[2])), N = +process.argv[3], parts = [], res = jobs.map(j => ({ ...j, w: 0, t: 0, d: {} }));
    jobs.forEach((j, id) => { for (let a = 1; a <= N; a += 20) parts.push({ ...j, id, a, b: Math.min(N + 1, a + 20) }); });
    let live = 0; for (let c = 0; c < os.cpus().length; c++) { const k = fork(__filename, ['isci']); live++; const nx = () => k.send(parts.shift() || 0);
      k.on('message', m => { const q = res[m.id]; q.w += m.w; q.t += m.t; for (const e in m.d) q.d[e] = (q.d[e] || 0) + m.d[e]; nx(); }); k.on('exit', () => { if (!--live) { for (const q of res) { q.N = N; q.win = +(q.w / N).toFixed(3); q.time = +(q.t / q.w).toFixed(1); delete q.t; console.log(JSON.stringify(q)); } if (process.argv[4]) fs.writeFileSync(process.argv[4], JSON.stringify(res, null, 1)); } }); nx(); }
  }
}
