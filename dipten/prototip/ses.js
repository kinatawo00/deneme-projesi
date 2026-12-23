/* Ses tamamen kodla üretilir. Sol duvar DÜM, sağ duvar TEK: temeli oyuncunun sekmeleri çalar. */
(function (root) {
  let A = null, bus, lp, nz, hiss, hissF, on = true;
  const HZ = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16, 17, 19], D3 = 146.83, hz = n => D3 * 2 ** (HZ[n % 12] / 12) * (n >= 12 ? 2 : 1);
  function init() {
    if (A) { if (A.state === 'suspended') A.resume(); return; }
    const K = window.AudioContext || window.webkitAudioContext; if (!K) return; A = new K({ latencyHint: 'interactive' });
    lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 16000; const cmp = A.createDynamicsCompressor(); cmp.threshold.value = -14; bus = A.createGain(); bus.gain.value = on ? .58 : 0; lp.connect(cmp); cmp.connect(bus); bus.connect(A.destination);
    const b = A.createBuffer(1, A.sampleRate, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; nz = b;
    const s = A.createBufferSource(); s.buffer = b; s.loop = true; hissF = A.createBiquadFilter(); hissF.type = 'bandpass'; hissF.frequency.value = 3200; hissF.Q.value = .7; hiss = A.createGain(); hiss.gain.value = 0; s.connect(hissF); hissF.connect(hiss); hiss.connect(lp); s.start();
  }
  const at = d => A.currentTime + Math.max(0, d);
  function osc(type, f0, f1, dur, vol, t, tc = dur / 3) { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .6); g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + .004, tc); o.connect(g); g.connect(lp); o.start(t); o.stop(t + dur * 2); }
  function noise(f, q, dur, vol, t, type = 'bandpass') { const s = A.createBufferSource(), F = A.createBiquadFilter(), g = A.createGain(); s.buffer = nz; F.type = type; F.frequency.value = f; F.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + .002, dur / 3); s.connect(F); F.connect(g); g.connect(lp); s.start(t, Math.random() * .5); s.stop(t + dur * 2); }
  function pluck(f, vol, t, br = .5) { // Karplus-Strong tel
    const n = Math.round(A.sampleRate / f), N = Math.round(A.sampleRate * .9), b = A.createBuffer(1, N, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (i < n * br ? 1 : -.4); for (let i = n; i < N; i++) d[i] = (d[i - n] + d[i - n + 1 > 0 ? i - n + 1 : 0]) * .497;
    const s = A.createBufferSource(), g = A.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(lp); s.start(t); }
  const S = {
    init, get ok() { return !!A && A.state === 'running'; },
    set on(v) { on = v; if (bus) bus.gain.setTargetAtTime(v ? .58 : 0, A.currentTime, .02); }, get on() { return on; },
    wall(right, d) { const t = at(d); for (const [f, v] of right ? [[1240, .05], [1987, .035], [3120, .02]] : [[620, .06], [1013, .035], [1690, .02]]) osc('sine', f, f * .995, .4, v, t, .09); /* miğfer çınlar */ if (right) { osc('triangle', 420, 300, .09, .34, t, .025); noise(2600, 1.2, .06, .4, t); } else { osc('sine', 150, 52, .26, .95, t, .08); noise(500, .8, .03, .3, t); } },
    flap() { noise(700, .9, .09, .32, at(0)); osc('sine', 260, 420, .06, .07, at(0), .02); },
    hiss(v, p) { if (A) { hiss.gain.setTargetAtTime(v * .26, A.currentTime, .015); hissF.frequency.setTargetAtTime(1500 + p * 3400, A.currentTime, .03); } },
    cap(i) { pluck(hz(5 + i % 7) * 2, .55, at(0)); pluck(hz(5 + i % 7) * 3, .22, at(.03)); },
    near() { osc('triangle', 1900, 2500, .08, .16, at(0), .03); },
    empty() { noise(5200, 2, .12, .12, at(0)); },
    bonk() { osc('square', 190, 90, .1, .12, at(0), .03); noise(320, 1, .08, .5, at(0)); },
    dead() { const t = at(0); osc('sine', 330, 1200, .05, .5, t, .02); noise(1500, .4, .5, .7, t + .03); lp.frequency.cancelScheduledValues(t); lp.frequency.setTargetAtTime(420, t + .05, .06); },
    back() { if (A) { lp.frequency.cancelScheduledValues(A.currentTime); lp.frequency.setTargetAtTime(16000, A.currentTime, .08); } },
    won() { [0, 2, 4, 7, 9].forEach((n, i) => { pluck(hz(n) * 2, .6, at(i * .134)); pluck(hz(n), .5, at(i * .134)); }); },
    /* n: sekizlik sayacı, lay: yükseklikle açılan katman */
    grid(n, lay, d) { const t = at(d), k = n % 16; noise(8200, 1.5, .035, k % 2 ? .1 : .05, t);
      if (lay > 0) { const B = [0, , 0, , , 4, , 3, 0, , 1, , , 1, 0, ,][k]; if (B !== undefined) pluck(hz(B) / 2, .75, t, .7); }
      if (lay > 1) { const M = [7, , 8, 7, , 5, 4, , 5, , 4, 2, , 1, 0, ,][(k + (n % 32 > 15 ? 6 : 0)) % 16]; if (M !== undefined) pluck(hz(M) * 1, .34, t); }
      if (lay > 2 && [3, 6, 11, 14].includes(k)) noise(3000, 2, .05, .3, t); },
  };
  const guard = f => (...a) => { if (A) try { return f(...a); } catch (e) { } };
  for (const k of ['wall', 'flap', 'cap', 'near', 'empty', 'bonk', 'dead', 'back', 'won', 'grid']) S[k] = guard(S[k]);
  root.SES = S;
})(window);
