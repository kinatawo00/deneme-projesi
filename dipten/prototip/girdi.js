/* Girdi: dokunma, fare, klavye. Her fizik adımı al(ms) ile kendi anındaki { h: basılı, tx: hedef sütun } durumunu alır.
   Olaylar zaman damgasıyla kuyruğa girer; bir adım en çok bir basma/bırakma tüketir. Böylece tek kareye sığan dokunuş da,
   iki kare arasındaki bırakıp yeniden basma da kaybolmaz ve 20 kare/sn'de de 60 kare/sn'deki uçuş çıkar.
   Birden çok parmakta son basan yönetir, kalkınca öncekine dönülür. */
const { P, clamp } = window.GZ, GAIN = 1.22; // kazanç: en uç sütunlar ekran kenarından ~62 px içeride (390 px'te), parmak kenara gitmeden varılır
const TITREK = .03;                           // duran parmağın ±1 px titremesi kahramana geçmez
const AYNI = .25;                             // aynı yere dokunma saçılması (~2 mm): bu kadar yakına yeni basış hedefi oynatmaz
export function girdi({ V, set, s, mod, basla, durdur, dokun }) {
  const q = { h: false, tx: null }, kuyruk = [], parmak = new Map(); let hedef = null; // hedef: son olayın sütunu (kuyrukta bekleyen dahil)
  const sutun = tx => { hedef = clamp(tx, P.R, P.W - P.R); return hedef; }, ekle = (t, h, tx) => kuyruk.push({ t, h, tx });
  const mutlak = e => 4 + (V.toWorldX(e.clientX) - 4) * GAIN, takip = e => set.takip || e.pointerType === 'mouse';
  const birakHepsi = () => { if (parmak.size || q.h || kuyruk.length) ekle(0, false, null); parmak.clear(); };
  const sil = () => { kuyruk.length = 0; q.h = false; };
  const ust = () => { let u = null; for (const f of parmak.values()) u = f; return u; };

  addEventListener('pointerdown', e => {
    if (e.target.closest && e.target.closest('button,.ekran') || mod() === 'bitti' || mod() === 'menu') return; e.preventDefault(); dokun();
    if (mod() === 'hazir' || mod() === 'oldu') { sil(); parmak.clear(); hedef = null; basla(); } if (mod() !== 'oyna' && mod() !== 'oldu') return;
    const f = { son: V.toWorldX(e.clientX), kay: 0, tx: 0 };
    if (takip(e)) { const m = mutlak(e); if (hedef !== null && mod() === 'oyna' && Math.abs(m - hedef) < AYNI) f.kay = hedef - m; f.tx = sutun(m + f.kay); } else f.tx = mod() === 'oldu' ? null : sutun(hedef !== null && parmak.size ? hedef : s().x);
    if (parmak.size) ekle(e.timeStamp, false, null); parmak.delete(e.pointerId); parmak.set(e.pointerId, f); ekle(e.timeStamp, true, f.tx);
  }, { passive: false });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && !parmak.size) { if (mod() === 'oyna') ekle(e.timeStamp, null, sutun(mutlak(e))); return; }
    const f = parmak.get(e.pointerId); if (!f) return; const x = V.toWorldX(e.clientX), d = x - f.son; f.son = x;
    if (takip(e)) { f.kay *= Math.max(0, 1 - Math.abs(d) * 1.5); const m = clamp(mutlak(e) + f.kay, P.R, P.W - P.R), u = m - (f.tx ?? m); f.tx = Math.abs(u) > 1 || f.tx === null ? m : f.tx + Math.sign(u) * Math.max(0, Math.abs(u) - TITREK); } else f.tx = clamp((f.tx ?? s().x) + d * 1.4, P.R, P.W - P.R);
    if (f === ust()) ekle(e.timeStamp, null, sutun(f.tx));
  }, { passive: true });
  const kalk = e => { if (!parmak.has(e.pointerId)) return; const f = parmak.get(e.pointerId), u = f === ust(); parmak.delete(e.pointerId); if (!parmak.size) ekle(e.timeStamp, false, null); else if (u && ust().tx !== null) ekle(e.timeStamp, null, sutun(ust().tx)); };
  addEventListener('pointerup', kalk); addEventListener('pointercancel', kalk); addEventListener('blur', birakHepsi); addEventListener('contextmenu', e => e.preventDefault());

  const tus = {}, YUKARI = ['Space', 'ArrowUp', 'KeyW'], YAN = ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'];
  const yan = e => { const d = (tus.ArrowRight || tus.KeyD ? 1 : 0) - (tus.ArrowLeft || tus.KeyA ? 1 : 0); ekle(e.timeStamp, null, sutun(d ? (d > 0 ? P.W : 0) : s().x + s().vx * .06)); };
  addEventListener('keydown', e => {
    if (e.code === 'Escape' || e.code === 'KeyP') return durdur(); if (!YUKARI.includes(e.code) && !YAN.includes(e.code) || !['hazir', 'oyna', 'oldu'].includes(mod())) return;
    e.preventDefault(); if (e.repeat) return; tus[e.code] = 1; dokun(); if (mod() !== 'oyna') { sil(); basla(); } if (YAN.includes(e.code)) yan(e); if (YUKARI.includes(e.code)) ekle(e.timeStamp, true, null);
  });
  addEventListener('keyup', e => { if (!tus[e.code]) return; delete tus[e.code]; if (YAN.includes(e.code)) yan(e); else if (!YUKARI.some(k => tus[k])) ekle(e.timeStamp, false, null); });

  return {
    al(ms) { // ms: bu fizik adımının ekran saatindeki anı. Saatler tutmuyorsa (100 ms'den çok ileride) olay bekletilmez
      let n = 0; while (n < kuyruk.length) { const e = kuyruk[n]; if (e.t > ms && e.t < ms + 100) break; if (e.tx !== null) q.tx = e.tx; n++; if (e.h !== null && e.h !== q.h) { q.h = e.h; break; } }
      if (n) kuyruk.splice(0, n); return q;
    },
    get tx() { return hedef; }, birak() { birakHepsi(); }, sifirla() { sil(); parmak.clear(); q.tx = null; hedef = null; },
  };
}
