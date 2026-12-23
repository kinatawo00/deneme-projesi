/* Ses: yapim/muzik.py'nin ürettiği kayıtlar. Müzik dört katman, hepsi aynı anda çalar; yükseldikçe katmanlar açılır. */
(function (root) {
  const M = ['m_taban', 'm_marimba', 'm_ezgi', 'm_ust'], F = ['itis', 'puf', 'carp', 'kon', 'fener', 'kil', 'olum', 'bos', 'tik', 'bitis', 'kuyu', ...Array.from({ length: 8 }, (_, i) => 'inci' + i)], LOOP = 36.923076923;
  const VOL = { puf: .42, carp: .5, kon: .4, fener: .8, kil: .5, olum: .8, bos: .7, tik: .8, bitis: .9 };
  let A = null, raw = {}, buf = {}, mus, fx, lp, jet, jetF, G = {}, started = false, combo = 0, comboT = 0; const on = { ses: true, muzik: true };
  for (const n of [...M, ...F]) raw[n] = fetch(`ses/${n}.mp3`).then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).catch(() => null);
  const ramp = (p, v, t = .08) => p.setTargetAtTime(v, A.currentTime, t);
  function loopSrc(n, off, len, out) { const s = A.createBufferSource(); s.buffer = buf[n]; s.loop = true; s.loopStart = off; s.loopEnd = off + len; s.connect(out); return s; }
  async function init() {
    if (A) { if (A.state !== 'running') A.resume(); return; }
    A = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); A.resume();
    const cmp = A.createDynamicsCompressor(); cmp.threshold.value = -10; cmp.ratio.value = 4; cmp.release.value = .18; cmp.connect(A.destination); mus = A.createGain(); fx = A.createGain(); lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; mus.gain.value = on.muzik ? .85 : 0; fx.gain.value = on.ses ? 1 : 0; mus.connect(lp); lp.connect(cmp); fx.connect(cmp);
    await Promise.all([...F, ...M].map(async n => { const a = await raw[n]; if (a) try { buf[n] = await A.decodeAudioData(a); } catch (e) { } }));
    if (buf.itis) { jet = A.createGain(); jet.gain.value = 0; jetF = A.createBiquadFilter(); jetF.type = 'lowpass'; jetF.frequency.value = 700; const s = loopSrc('itis', .15, 1.6, jetF); jetF.connect(jet); jet.connect(fx); s.start(0, .15); root.SES._j = s; }
    if (buf.kuyu) { const g = A.createGain(); g.gain.value = .9; g.connect(fx); loopSrc('kuyu', .15, 7.6, g).start(0, .15); }
    if (M.every(n => buf[n])) { const t = A.currentTime + .06; for (const n of M) { const g = G[n] = A.createGain(); g.gain.value = 0; g.connect(mus); loopSrc(n, .2, LOOP, g).start(t, .2); } started = true; layers(level); }
  }
  let level = [1, 0, .6, 0]; function layers(l) { level = l; if (started) M.forEach((n, i) => ramp(G[n].gain, l[i], .7)); }
  function play(n, v = 1, rate = 1) { if (!A || !buf[n] || !on.ses) return; const s = A.createBufferSource(), g = A.createGain(); s.buffer = buf[n]; s.playbackRate.value = rate; g.gain.value = v * (VOL[n] || .7); s.connect(g); g.connect(fx); s.start(); }
  root.SES = { init, play, layers, on, get ctx() { return A; }, get hazir() { return started; },
    set(k, v) { on[k] = v; if (A) ramp((k === 'muzik' ? mus : fx).gain, v ? (k === 'muzik' ? .85 : 1) : 0, .03); },
    jet(v, p) { if (!jet) return; ramp(jet.gain, v ? .75 : 0, v ? .025 : .05); ramp(jetF.frequency, 520 + p * 900, .06); if (root.SES._j) ramp(root.SES._j.playbackRate, .88 + p * .22, .08); },
    fly() { const t = A ? A.currentTime : 0; combo = t - comboT < 1.6 ? Math.min(7, combo + 1) : 0; comboT = t; play('inci' + combo, .62); },
    under(v) { if (A) ramp(lp.frequency, v ? 480 : 18000, v ? .03 : .15); } };
})(window);
