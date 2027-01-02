/* 96 bölümün matematiksel ve oynanmış doğrulaması.
   node tools/validate_levels.js          → geometri + ekonomi + bot (hepsi)
   node tools/validate_levels.js --fast   → bot olmadan */
'use strict';
const path = require('path'), js = path.join(__dirname, '../www/js/');
require(js + 'config.js'); require(js + 'design.js'); require(js + 'levels.js'); require(js + 'physics.js'); require(js + 'boss.js');
const H = globalThis.H, P = H.PHYSICS; const bot = require('./bot.js');
let err = 0, warn = 0; const E = (n, m) => { err++; console.log(`  HATA  Lv.${n}: ${m}`); }, W = (n, m) => { warn++; console.log(`  UYARI Lv.${n}: ${m}`); };
const T = [0, 0, 0];

function freeSpans(list) { list.sort((a, b) => a[0] - b[0]); let x = H.WALL_L, best = 0; for (const [a, b] of list) { best = Math.max(best, a - x); x = Math.max(x, b); } return Math.max(best, H.WALL_R - x); }

console.log('1) Geometri'); let gmin = 1e9, gmax = 0, smin = 1e9;
for (let n = 1; n <= 96; n++) {
  const L = H.createLevel(n), L2 = H.createLevel(n);
  if (JSON.stringify(L.ents) !== JSON.stringify(L2.ents)) E(n, 'deterministik değil');
  if (L.gapW < 96 || L.gapW > 138) E(n, `gapW ${L.gapW}`);
  gmin = Math.min(gmin, L.gapW); gmax = Math.max(gmax, L.gapW);
  let px = 210, py = 0;
  for (const b of L.bands) {
    if (!b.e && Math.abs(b.x - px) > (L.rush ? 0.52 : 0.64) * (py - b.y) + 1) E(n, `bant ${b.i} (${b.type}) yanal ${Math.abs(b.x - px).toFixed(0)}px`);
    if (b.gapW < 96) E(n, `bant ${b.i} (${b.type}) geçit ${b.gapW}px`);
    /* aynı bantta statik kirişlerin bıraktığı en geniş açıklık + omurga açık mı */
    const row = L.ents.filter(e => e.t === 'beam' && b.y > e.y0 - 1 && b.y < e.y1 + 1);
    const span = freeSpans(row.map(e => [e.x0, e.x1])); if (span < 92) E(n, `bant ${b.i} (${b.type}) kiriş açıklığı ${span.toFixed(0)}px`);
    if (row.some(e => b.x > e.x0 - P.HITBOX_R - 4 && b.x < e.x1 + P.HITBOX_R + 4)) E(n, `bant ${b.i} omurga kirişe değiyor`);
    px = b.x; py = b.y;
  }
  for (const e of L.ents) {
    if (e.t === 'piston' && H.SHAFT_W - e.w < L.gapW + 18) E(n, 'piston açıklığı dar');
    if (e.t === 'flame' && H.SHAFT_W - e.len - e.stub < L.gapW + 12) E(n, `alev açıklığı ${H.SHAFT_W - e.len - e.stub}`);
    if (e.t === 'laser' && (e.warn < 0.95 || e.period - e.fire < 1.2)) E(n, 'lazer penceresi dar');
    if (e.t === 'spinner' && (e.n > 3 || (n < 48 && e.n > 2))) E(n, 'pervane bıçağı');
    if (e.t === 'mine') { const b = L.bands.find(q => q.type === 'mine' && Math.abs(q.y - e.y) < 95); if (b) for (let t = 0; t < 9; t += 0.1) { H.motion.mine(e, t, T); if (Math.abs(T[1] - b.y) < 60 && Math.abs(T[0] - b.x) < b.gapW / 2 + e.r - 1) { E(n, 'mayın koridora giriyor'); break; } } }
  }
  for (const s of L.shards) if (L.ents.some(e => e.t === 'beam' && s.x > e.x0 && s.x < e.x1 && s.y > e.y0 && s.y < e.y1)) E(n, 'gömülü parça');
  smin = Math.min(smin, L.shardTotal);
  if (Math.ceil(L.shardTotal * 0.65) < 10) E(n, `parça az: ${L.shardTotal}`);
  const want = n === 96 ? 3 : L.boss || (n > 40 && L.mode !== 'race') ? 1 : 0; const cp = L.ents.filter(e => e.t === 'checkpoint').length; if (cp < want) E(n, `kontrol noktası ${cp}/${want}`);
  if (!L.idea || L.idea.length > 90) E(n, 'fikir cümlesi yok ya da uzun');
  for (const e of L.ents) { if (e.t === 'gear' && e.gw * e.R * 2 < 110) E(n, 'çark kapısı dar'); if (e.t === 'bolt' && (e.warn < 0.9 || e.period - e.fire < 1.2)) E(n, 'yıldırım penceresi dar'); if (e.t === 'slider' && e.gap < 104) E(n, `gezen kapı ${e.gap}px`); }
}
console.log(`   geçit ${gmin}–${gmax}px, en az parça ${smin}`);

console.log('2) Tek dokunuş fiziği');
{ const w = new H.World({ ents: [], shards: [], bands: [], goalY: -1e6, biome: 0, seed: 1 }, { fx: false }); w.pl.y = w.pl.py = -500; w.checkpoint = { x: 210, y: -500 }; w.state = 'play'; w.applyFlapImpulse(1); let y0 = w.pl.y, m = 0; for (let i = 0; i < 120; i++) { w.step(P.FIXED_DT); m = Math.max(m, y0 - w.pl.y); }
  const w2 = new H.World({ ents: [], shards: [], bands: [], goalY: -1e6, biome: 0, seed: 1 }, { fx: false }); w2.pl.y = w2.pl.py = -500; w2.checkpoint = { x: 210, y: -500 }; w2.state = 'play'; w2.tap(0); y0 = w2.pl.y; for (let i = 0; i < 84; i++) w2.step(P.FIXED_DT);
  console.log(`   dokunuş tepesi ${m.toFixed(0)}px · 0,7 sn dik çıkış ${(y0 - w2.pl.y).toFixed(0)}px`); if (m < 56 || m > 80) E(0, 'dokunuş tepesi aralık dışı'); }

console.log('3) Ekonomi'); { let a = [99, 0], b = [99, 0];
  for (let n = 1; n <= 96; n++) { const L = H.createLevel(n), chests = L.ents.filter(e => e.t === 'chest').length; const lo = Math.floor(Math.ceil(L.shardTotal * 0.65) * 0.1 + 1e-6);
    for (const am of [lo, Math.floor(L.shardTotal * 0.1) + chests, Math.floor((L.shardTotal * 0.1 + chests) * 1.6)]) {
      const f = H.stageReward(n, 3, true, am, 0).total, r = H.stageReward(n, 3, false, am, 0).total; a = [Math.min(a[0], f), Math.max(a[1], f)]; b = [Math.min(b[0], r), Math.max(b[1], r)];
      if (f < 6 || f > 10) E(n, `ilk 3★ ödül ${f}`); if (r < 4 || r > 7) E(n, `tekrar 3★ ödül ${r}`); } }
  console.log(`   ilk 3★ ${a[0]}–${a[1]} ◆ · tekrar 3★ ${b[0]}–${b[1]} ◆ · ölüm 0–5 ◆`); }

if (!process.argv.includes('--fast')) {
  console.log('4) Bot uçuşu (kalkansız, yükseltmesiz, vuruş alanı +3 px payla planlanır)'); const t0 = Date.now(); const fails = {}; let clean = 0, tot = 0, times = [];
  const from = +(process.argv.find(a => /^--dilim=/.test(a)) || '--dilim=1').slice(8), step = process.argv.some(a => /^--dilim=/.test(a)) ? 4 : 1; /* --dilim=1..4: dört parçada koşu */
  for (let n = from; n <= 96; n += step) {
    let ok = null, tries = 0; const causes = [];
    while (!ok && tries < 8) { tries++; const w = new H.World(H.createLevel(n), { fx: false }); w.time = tries * 1.37; const r = bot.play(w, { margin: tries > 4 ? 1.5 : 3 }); tot++; if (r.state === 'win') ok = r; else causes.push(r.cause || 'süre'); }
    causes.forEach(c => fails[c] = (fails[c] || 0) + 1);
    if (!ok) E(n, `bot geçemedi: ${causes.join(', ')}`); else { if (tries === 1) clean++; times.push(ok.time); if (process.argv.includes('-v')) console.log(`   Lv.${n} ${ok.time.toFixed(1)} sn, deneme ${tries} ${causes.join(',')}`); }
  }
  times.sort((x, y) => x - y);
  console.log(`   ilk denemede ${clean}/${times.length}, süre ${times[0].toFixed(0)}–${times[times.length - 1].toFixed(0)} sn, düşüş nedenleri ${JSON.stringify(fails)} (${((Date.now() - t0) / 1000).toFixed(0)} sn)`);
}
console.log(`\nSONUÇ: ${err} Hata, ${warn} Uyarı`); process.exit(err ? 1 : 0);
