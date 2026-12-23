/* Ses: yapim/muzik.py'nin ürettiği kayıtlar. Müzik dört katman, hepsi aynı anda çalar; yükseldikçe katmanlar açılır. */
(function (root) {
  const M = ['m_taban', 'm_marimba', 'm_ezgi', 'm_ust'], F = ['itis', 'puf', 'carp', 'kon', 'fener', 'kil', 'olum', 'bos', 'tik', 'bitis', 'kuyu', 'kir', 'kapak', 'kapan', 'dal', 'firlat', 'kova', 'su', 'az', 'basla', 'tel', 'cakma', 'uyari', 'olum_tel', 'olum_dus', 'hava', 'dong', 'surtme', ...Array.from({ length: 8 }, (_, i) => 'inci' + i)], LOOP = 73.846153846;
  const VOL = { puf: .42, carp: .5, kon: .4, fener: .8, kil: .5, olum: .8, bos: .7, tik: .8, bitis: .75, kir: .75, kapak: .6, kapan: .6, dal: .5, firlat: .7, kova: .6, su: .8, az: .9, basla: .55, cakma: .6, uyari: .8, olum_tel: .8, olum_dus: .75, dong: .95 };
  let D = {}, telIx = -1, telS = 0, telV = -1, telT = -1, havaV = -1; let A = null, buf = {}, mus, fx, lp, jet, jetF, G = {}, started = false, combo = 0, comboT = 0; const on = { ses: true, muzik: true };
  /* Çözme dokunuştan önce, dosya iner inmez: önce efektler (44,1 kHz), sonra müzik katmanları sırayla (32 kHz, bellek için) */
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, fxD = new OAC(1, 1, 44100), muD = new OAC(1, 1, 32000);
  const al = (n, D) => fetch(`ses/${n}.mp3`).then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then(a => new Promise((ok, no) => { const q = D.decodeAudioData(a, ok, no); if (q && q.catch) q.catch(no); })).then(b => { buf[n] = b; }).catch(() => { });
  const fxOk = Promise.all(F.map(n => al(n, fxD))), muOk = fxOk.then(async () => { for (const n of M) await al(n, muD); });
  const ramp = (p, v, t = .08) => p.setTargetAtTime(v, A.currentTime, t);
  function loopSrc(n, off, len, out) { const s = A.createBufferSource(); s.buffer = buf[n]; s.loop = true; s.loopStart = off; s.loopEnd = off + len; s.connect(out); return s; }
  async function init() {
    if (A) { if (A.state !== 'running') A.resume(); return; }
    A = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); A.resume();
    const cmp = A.createDynamicsCompressor(); cmp.threshold.value = -10; cmp.ratio.value = 4; cmp.release.value = .18; const lim = A.createDynamicsCompressor(), out = A.createGain(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0; lim.release.value = .08; out.gain.value = .8; cmp.connect(out); out.connect(lim); lim.connect(A.destination); mus = A.createGain(); fx = A.createGain(); lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; mus.gain.value = on.muzik ? .85 : 0; fx.gain.value = on.ses ? 1 : 0; mus.connect(lp); lp.connect(cmp); fx.connect(cmp);
    await fxOk;
    if (buf.itis) { jet = A.createGain(); jet.gain.value = 0; jetF = A.createBiquadFilter(); jetF.type = 'lowpass'; jetF.frequency.value = 700; const s = loopSrc('itis', .15, 1.6, jetF); jetF.connect(jet); jet.connect(fx); s.start(0, .15); root.SES._j = s; }
    if (buf.kuyu) { const g = A.createGain(); g.gain.value = .9; g.connect(fx); loopSrc('kuyu', .15, 7.6, g).start(0, .15); }
    for (const [n, l] of [['tel', 1.2], ['hava', 2.6]]) if (buf[n]) { const g = A.createGain(), f = A.createBiquadFilter(), q = loopSrc(n, .15, l, f); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 500; f.connect(g); g.connect(fx); q.start(0, .15); D[n] = [g, f]; }
    await muOk;
    if (M.every(n => buf[n])) { const t = A.currentTime + .06; for (const n of M) { const g = G[n] = A.createGain(); g.gain.value = 0; g.connect(mus); loopSrc(n, .2, LOOP, g).start(t, .2); } started = true; layers(level); }
  }
  let level = [1, 0, .6, 0]; function layers(l) { level = l; if (started) M.forEach((n, i) => ramp(G[n].gain, l[i], .7)); }
  function play(n, v = 1, rate = 1) { if (!A || !buf[n] || !on.ses) return; const s = A.createBufferSource(), g = A.createGain(); s.buffer = buf[n]; s.playbackRate.value = rate; g.gain.value = v * (VOL[n] || .7); s.connect(g); g.connect(fx); s.start(); }
  /* Çekirdek olayının sesi. e: olay adı, dead: ölüm sebebi, n: duvar/raf çarpmasında hız çarpanı */
  const rr = (a, b) => a + Math.random() * (b - a), AD = [['kir', 'kir'], ['kapan', 'kapan'], ['kapak', 'kapak'], ['kova', 'kova'], ['firlat', 'firlat'], ['dal', 'dal']], son = {};
  function olay(e, dead) {
    if (e === 'flap') play('puf', 1, rr(.94, 1.06)); else if (e === 'empty') play('bos'); else if (e === 'low') play('az'); else if (e === 'wallL' || e === 'wallR') play('carp', .55, rr(1.05, 1.2)); else if (e === 'bonk') play('carp', 1, rr(.94, 1.04)); else if (e === 'land') play('kon');
    else if (e === 'near') play('kil'); else if (e === 'su') play('su'); else if (e.startsWith('cap')) root.SES.fly(); else if (e.startsWith('lamp')) play('fener'); else if (e === 'won') { play('dong'); setTimeout(() => play('bitis'), 420); }
    else if (e === 'dead') { play(dead === 'tel' ? 'olum_tel' : dead === 'dusme' ? 'olum_dus' : dead === 'su' ? 'su' : 'olum'); if (dead === 'cark' || dead === 'diken') play('kapan', .9, 1.25); else if (dead === 'sarkac' || dead === 'gulle') play('kova', 1, .7); sus(); }
    else for (const [k, n] of AD) if (e.startsWith(k)) { const t = A ? A.currentTime : 0; if (t - (son[k] || -9) > .09) { son[k] = t; play(n, 1, rr(.93, 1.07)); } break; }
  }
  function sus() { for (const n in D) ramp(D[n][0].gain, 0, .04); telV = havaV = -1; telS = 0; }
  /* Kare başına bir kez, yalnız oynanırken: en yakın telin ve hava akımının sesi uzaklığa göre açılır */
  function ortam(s, lv, G) {
    if (!A || !D.tel || !D.hava) return; let best = 9, st = 0, ix = -1; const H = lv.hazards; for (let i = 0; i < H.length; i++) if (H[i].k === 'tel') { const d = Math.abs(H[i].y - s.y); if (d < best) { best = d; ix = i; st = G.wireState(H[i], s.t); } }
    const u = Math.max(0, 1 - best / 9), v = st === 2 ? .85 * u : st === 1 ? .6 * u : .05 * u; if (st === 2 && telS !== 2 && ix === telIx) play('cakma', u); const say = st === 1 && u > .15 ? Math.floor(s.t * 11) : -1; if (say !== telT) { telT = say; if (say >= 0) play('uyari', .35 + .65 * u, .96 + (say % 2) * .08); } telS = st; telIx = ix;
    if (Math.abs(v - telV) > .02) { telV = v; ramp(D.tel[0].gain, v, .03); ramp(D.tel[1].frequency, st === 2 ? 3200 : 520, .02); }
    let h = 0; if (lv.hava) for (const a of lv.hava) if (!a.T || G.havaDurum(a, s.t) === 2) { const dy = Math.max(a.y0 - s.y, s.y - a.y1, 0), dx = Math.max(a.x0 - s.x, s.x - a.x1, 0); h = Math.max(h, (dx + dy < .01 ? .9 : .4) * Math.max(0, 1 - (dx + dy) / 6)); }
    if (Math.abs(h - havaV) > .02) { havaV = h; ramp(D.hava[0].gain, h, .1); ramp(D.hava[1].frequency, 500 + h * 1100, .1); }
  }
  root.SES = { olay, ortam, sus, init, play, layers, on, get ctx() { return A; }, get hazir() { return started; },
    set(k, v) { on[k] = v; if (A) ramp((k === 'muzik' ? mus : fx).gain, v ? (k === 'muzik' ? .85 : 1) : 0, .03); },
    jet(v, p) { if (!jet) return; ramp(jet.gain, v ? .75 : 0, v ? .025 : .05); ramp(jetF.frequency, 520 + p * 900, .06); if (root.SES._j) ramp(root.SES._j.playbackRate, .88 + p * .22, .08); },
    fly() { const t = A ? A.currentTime : 0; combo = t - comboT < 1.6 ? Math.min(7, combo + 1) : 0; comboT = t; play('inci' + combo, .62); },
    under(v) { if (A) ramp(lp.frequency, v ? 480 : 18000, v ? .03 : .15); } };
})(window);
