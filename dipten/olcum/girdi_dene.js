/* girdi.js'i tarayıcısız dener: sahte olaylar + sahte kare saati. Aynı parmak hareketi 60, 30, 20, 12 kare/sn'de aynı uçuşu vermeli;
   tek kareye sığan dokunuş, ikinci parmak, ölürken basış kaybolmamalı. node girdi_dene.js */
const path = require('path'), { GZ } = require('../prototip/core.js'), { P, step, newState } = GZ; global.window = { GZ };
const L = { solids: [], hazards: [], caps: [], lamps: [], top: 1e9, floor: false }, PX = 390 / 8.5, ekran = tx => 195 + (tx - 4) / 1.22 * PX;
(async () => {
  const { girdi } = await import(path.resolve(__dirname, '../prototip/girdi.js')); let hata = 0; const bak = (ad, ok, ek = '') => { console.log(ok ? 'TAMAM ' : 'HATA  ', ad, ek); if (!ok) hata = 1; };
  function kos(fps, olaylar, sure, o = {}) { // olaylar: [ms, tür, parmak, tx]
    const D = {}; global.addEventListener = (t, f) => { (D[t] = D[t] || []).push(f); }; let s = newState(L, { x: 4, y: 50 }), mode = 'oyna', acc = 0; const V = { toWorldX: px => 4 + (px - 195) / PX }, flap = [], iz = [];
    const G = girdi({ V, set: { takip: o.takip ?? true }, s: () => s, mod: () => mode, basla() { if (mode === 'hazir') mode = 'oyna'; }, durdur() { }, dokun() { } }); const kare = 1000 / fps, faz = o.faz || 0; let i = 0; const h = new Map();
    for (let ts = faz + kare; ts < sure; ts += kare) {
      while (i < olaylar.length && olaylar[i][0] <= ts) { const [t, tur, id, tx] = olaylar[i++]; if (tx !== undefined) h.set(id, ekran(tx)); D['pointer' + tur].forEach(f => f({ timeStamp: t, pointerId: id, pointerType: 'touch', clientX: h.get(id), preventDefault() { }, target: {} })); }
      acc += Math.min(.1, kare / 1000); while (acc >= P.DT - 1e-9) { acc -= P.DT; const ev = [], an = ts - acc * 1000; s.cam = -99; step(s, L, { ...G.al(an) }, ev); if (ev.includes('flap')) flap.push(Math.round(an)); iz.push([an, s.x, s.y]); }
    } return { s, flap, iz, G }; }
  const at = (iz, t) => iz.reduce((a, b) => Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a);
  // rastgele ama aynı parmak hareketi
  let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, ol = []; let t = 100; while (t < 5800) { ol.push([t, 'down', 1, 1 + r() * 6]); const son = t + 25 + r() * 350; for (let u = t + 16; u < son; u += 16) ol.push([u, 'move', 1, ol[ol.length - 1][3] + (r() - .5) * .3]); ol.push([son, 'up', 1]); t = son + 25 + r() * 250; }
  const ref = kos(120, ol, 6000, { faz: 3 + 1000 / 120 }); for (const fps of [60, 30, 20, 12]) { const k = kos(fps, ol, 6000, { faz: 3 }); let e = 0; for (let u = 500; u < 5700; u += 50) { const a = at(ref.iz, u), b = at(k.iz, u); e = Math.max(e, Math.hypot(a[1] - b[1], a[2] - b[2])); } bak(fps + ' kare/sn, 120 ile en büyük konum farkı', e < .12 && k.flap.length === ref.flap.length, e.toFixed(3) + 'u, dokunuş ' + k.flap.length + '/' + ref.flap.length); }
  { const k = kos(20, [...Array(6)].flatMap((_, i) => [[205 + i * 300, 'down', 1, 4], [213 + i * 300, 'up', 1]]), 2200); bak('8 ms dokunuş, 20 kare/sn', k.flap.length === 6, k.flap.length + '/6'); }
  { const k = kos(60, [[100, 'down', 1, 2], [300, 'down', 2, 6], [420, 'up', 2], [600, 'move', 1, 1.5]], 900); bak('ikinci parmak kalkınca ilk parmak sürer', k.s.held && k.flap.length === 2 && Math.abs(k.s.x - 1.5) < .1, 'x=' + k.s.x.toFixed(2)); }
  { const k = kos(60, [[100, 'down', 1, 6.5], [160, 'up', 1]], 900); bak('kalkan parmağın sütununa varır', Math.abs(k.s.x - 6.5) < .02, 'x=' + k.s.x.toFixed(2)); }
  { const k = kos(60, [[100, 'down', 1, 4], [150, 'up', 1], [500, 'down', 1, 4.2], [550, 'up', 1]], 900); bak('aynı yere saçılan dokunuş hedefi oynatmaz', Math.abs(k.s.x - 4) < .02, 'x=' + k.s.x.toFixed(3)); }
  { const k = kos(60, [[100, 'down', 1, 4], ...[...Array(40)].map((_, i) => [150 + i * 16, 'move', 1, 4 + (i % 2 ? 1 : -1) * .013])], 900), x = k.iz.filter(a => a[0] > 200).map(a => a[1]); bak('±0,5 px titreyen parmak', Math.max(...x) - Math.min(...x) < .005, 'oynama ' + (Math.max(...x) - Math.min(...x)).toFixed(3) + 'u'); }
  { const k = kos(60, [[100, 'down', 1, 4], [200, 'move', 1, 6]], 700, { takip: false }); bak('kaydırdıkça kipi', k.s.x > 5.5, 'x=' + k.s.x.toFixed(2)); }
  process.exitCode = hata;
})();
