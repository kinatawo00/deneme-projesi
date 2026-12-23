/* Duvardaki yılanın canlanışı. Bölümlerde seyrek ve bir kez kımıldar; son bölümde çan çalınca gövdeden bir ışık geçer, yüz gözünü açar.
   Çizim ortam.js'te: W.goz(satır, ayna) 0 kapalı 1 yarı 2 karşıya 3 yana 4 aşağı, W.tac(t, k), W.kay(birim, ters), W.dalga(y, güç). Olmayan atlanır. */
const yum = u => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
// bölüm sırası -> { sure, kay: gövdenin toplam kayması (birim), dalga, toz, hiz: sürekli kayma }
const KIMILTI = { 2: { sure: 1.6, dalga: 1 }, 4: { sure: .25, kay: .375 }, 5: { sure: .9, kay: 1.5, toz: 6 }, 7: { sure: .7, kay: .4, ters: 1 }, 8: { sure: 1.6, kay: 3 }, 10: { sure: 1e9, hiz: .35 } };
export function canli(tas, ses) { // tas(x, y): duvardan dökülen küçük parça
  let L = null, K = null, t = -1, goz = -1, ayna = 0, yan = 0, kirp = 0, dok = 0;
  const bak = (W, n, a = 0) => { if (n === goz && a === ayna) return; goz = n; ayna = a; W.goz && W.goz(n, a); };
  return {
    kur(lv, i, W) { L = lv; K = lv.harita || lv.dunya ? null : KIMILTI[i]; t = -1; goz = -1; dok = 0; kirp = 5; if (lv.son || lv.harita) bak(W, 0); },
    bolum(W, y, cam, tall, dt) {
      if (!K || !dt) return; if (t < 0) { if (y < L.top * .4) return; t = 0; ses(); if (K.toz) for (let i = 0; i < K.toz; i++) tas(1 + Math.random() * 6, cam + tall * (.5 + Math.random() * .5)); }
      if (t > K.sure + .1) return; t += dt; const u = yum(t / K.sure);
      if (K.kay && W.kay) W.kay(K.kay * u, K.ters); if (K.hiz && W.kay) W.kay(K.hiz * t); if (K.dalga && W.dalga) W.dalga(cam - 2 + (tall + 4) * Math.min(1, t / K.sure), Math.sin(Math.PI * Math.min(1, t / K.sure)));
    },
    /* q: çandan sonra geçen gerçek süre */
    son(W, q, x, y, cam, dt, sakin) {
      if (sakin) { bak(W, 2); return; }
      if (W.dalga) { const u = (q - .15) / .8; W.dalga(cam + (L.top + 3 - cam) * Math.min(1, Math.max(0, u)), u > 0 && u < 1 ? 1 : 0); } while (dok < 12 && q > .15 + dok * .065) { tas(1 + Math.random() * 6, cam + (L.top + 3 - cam) * dok / 12); dok++; }
      if (q >= 1.27 && W.tac) W.tac(q - 1.27, q < 1.87 ? yum((q - 1.27) / .6) : .35 + .65 * Math.exp(-(q - 1.87) * 1.6));
      yan = Math.abs(x - 4) < .7 ? 4 : 3; const a = x > 4 ? 1 : 0;
      if (q < 1.15) bak(W, 0); else if (q < 1.27) bak(W, 1); else if (q < 1.9) bak(W, 2); else if (q >= 2.35 && q < 2.44) bak(W, 0); else { if (q > 4) { kirp -= dt; if (kirp < -.09) kirp = 4 + Math.random() * 2; } bak(W, kirp < 0 ? 0 : yan, a); }
    } };
}
