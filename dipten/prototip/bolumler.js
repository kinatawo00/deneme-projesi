/* Bölümler. Her bölüm tek bir fikri öğretir, sınar, sonra büker; araya nefes ve riskli-ödüllü bir ikinci yol girer.
   y aşağıdan yukarı. a.g(n): "buradan n birim yukarı çık, bundan sonraki yükseklikler oraya göre". */
(function (root) {
  const W = 8, T = .45;
  function level(ad, bolge, f, o = {}) {
    const lv = { ad, bolge, solids: [], hazards: [], caps: [], lamps: [], props: [], hava: [], nkir: 0, top: 0, ...o }; let b = 0;
    const box = (x0, x1, y0, y1, k) => lv.solids.push({ x0, x1, y0: y0 + b, y1: y1 + b, tall: y1 - y0 > 1, ...k }), hz = h => lv.hazards.push({ ...h, y: h.y + b });
    const a = {
      g: n => { b += n; }, sol: (w, y) => box(0, w, y, y + T), sag: (w, y) => box(W - w, W, y, y + T), box, ada: (x0, x1, y) => box(x0, x1, y, y + T),
      kapi: (y, c, g) => { const l = c - g / 2, r = c + g / 2; if (l > .3) box(0, l, y, y + T); if (r < W - .3) box(r, W, y, y + T); },
      blok: (yan, w, y0, y1) => yan === 'sol' ? box(0, w, y0, y1) : box(W - w, W, y0, y1), duvar: (x0, x1, y0, y1) => box(x0, x1, y0, y1),
      bogaz: (c, g, y0, y1) => { box(0, c - g / 2, y0, y1); box(c + g / 2, W, y0, y1); },              // iki yandan sıkışan geçit
      mayin: (x, y, r = .5) => hz({ k: 'mayin', x, y, r }),
      gezen: (x, y, mx, my, T, p = 0, r = .5) => hz({ k: 'mayin', x, y, r, mx, my, T, ph: p }),
      sarkac: (x, y, len, A, T, p = 0, r = .55) => hz({ k: 'sarkac', x, y, len, A, T, ph: p, r }),
      cark: (x, y, len, n, T, p = 0) => hz({ k: 'cark', x, y, len, n, T, ph: p }),
      diken: (x0, x1, y) => hz({ k: 'diken', x0, x1, y: y - .16 }),   // y: rafın alt yüzü
      tel: (y, T, p = 0) => hz({ k: 'tel', x0: .3, x1: 7.7, y, T, ph: p }),
      tahta: (x0, x1, y, kir = 1) => box(x0, x1, y, y + .34, { kir, ki: lv.nkir++ }),
      hava: (x0, x1, y0, y1, v = 9.5, T, ph) => lv.hava.push({ x0, x1, y0: y0 + b, y1: y1 + b, v, ...(T ? { T, ph: ph || 0 } : {}) }),
      kapak: (x, y, len, yon) => lv.props.push({ k: 'kapak', x, y: y + b, len, yon }), cift: (c, y, g) => { a.kapi(y, c, g); a.kapak(c - g / 2, y + .3, g / 2 - .03, 1); a.kapak(c + g / 2, y + .3, g / 2 - .03, -1); }, // kapaklı kapı
      kova: (x, y, len, r = .6, a0 = 0) => lv.props.push({ k: 'kova', x, y: y + b, len, r, a0 }), gulle: (x, y, len, r = .5, a0 = 0) => lv.props.push({ k: 'kova', x, y: y + b, len, r, a0, kirmizi: 1 }),
      dal: (yan, w, y) => lv.props.push({ k: 'dal', yan, w, y: y + b }),
      su: (v, ara, bas, ivme = 0, vmax = 5, y0 = -3) => { lv.su = { y0: y0 + b, v, ara, bas: bas + b, ivme, vmax }; },
      inci: (...q) => { for (const [x, y] of q) lv.caps.push({ x, y: y + b }); },
      yol: (n, x0, y0, x1, y1, e = 0) => { for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0; lv.caps.push({ x: x0 + (x1 - x0) * u + Math.sin(u * Math.PI) * e, y: b + y0 + (y1 - y0) * u }); } },
      fener: (x, y) => lv.lamps.push({ x, y: y + b }), can: y => { lv.top = y + b; },
    };
    f(a); lv.hazards.sort((p, q) => p.y - q.y); lv.solids.sort((p, q) => p.y0 - q.y0); if (!lv.props.length) delete lv.props; if (!lv.hava.length) delete lv.hava; return lv;
  }
  const L = [
    /* ---------- 1. DÜNYA: KUYU ---------- Sarnıç */
    level('İlk itiş', 0, a => {
      a.yol(4, 4, 2.6, 4, 7); a.kapi(9, 4, 4.4); a.yol(3, 4, 10.4, 2, 13.6); a.kapi(16, 2, 3.4); a.yol(4, 2, 17, 6, 21); a.kapi(23.5, 6, 3.4); a.fener(6, 25.4);
      a.g(28); a.bogaz(4, 3.4, 2, 8.5); a.yol(6, 4, 2.4, 4, 9.8); a.ada(2.4, 5.6, 14); a.yol(3, 1.2, 12.6, 1.2, 16.2); a.yol(3, 6.8, 12.6, 6.8, 16.2);     // tek nefeslik boğaz, sonra ilk seçim
      a.g(20); a.duvar(3.5, 4.5, 1, 7.4); a.sol(1.5, 3.4); a.yol(5, 2.5, 1.4, 2.5, 7.2); a.yol(2, 6.2, 2, 6.2, 6); a.kapi(12, 6, 3.2); a.fener(6, 14);                  // dar kol daha çok böcek
      a.g(17); a.yol(4, 5.6, 0, 2.4, 4.4, -.6); a.kapi(7, 2.2, 3); a.yol(4, 2.4, 8.2, 5.8, 12.4, .5); a.kapi(15, 5.6, 2.8); a.yol(4, 5.4, 16.2, 4, 21); a.can(26);
    }, { ipucu: ['Parmağın nerede, kahraman orada', 'Basılı tut, yüksel. Bırak, süzül.'] }),
    level('Sağ sol', 0, a => {
      a.yol(3, 4, 2.6, 2.2, 5.6); a.sag(4.6, 7); a.yol(4, 1.8, 7.6, 6.2, 11.6, .4); a.sol(4.8, 13.2); a.yol(4, 6.4, 13.8, 1.8, 18, -.4); a.sag(4.9, 19.7); a.fener(1.5, 21.4);
      a.g(24); a.sol(5, 2.6); a.inci([6.9, 2.8]); a.sag(5, 7.2); a.inci([1.1, 7.4]); a.sol(5, 11.8); a.inci([6.9, 12]); a.sag(5, 16.4); a.yol(3, 1.2, 16.6, 1.2, 19.4);     // aynı söz, daha hızlı
      a.g(21); a.ada(2.3, 5.7, 3.4); a.sol(2.7, 8.2); a.yol(3, 1.1, 4.6, 1.1, 7); a.yol(3, 6.9, 3.4, 6.9, 7.4); a.sag(4.6, 13); a.fener(1.7, 14.8);                         // sol cep çıkmaz ama böcekli
      a.g(18); for (let i = 0; i < 4; i++) { i % 2 ? a.sag(5.7, 1.6 + i * 4) : a.sol(5.7, 1.6 + i * 4); a.inci([i % 2 ? 1.1 : 6.9, 1.9 + i * 4], [4, 3.7 + i * 4]); }
      a.g(18); a.fener(6.8, -.6); a.yol(4, 6.4, 1.6, 2, 6, -.5); a.kapi(8.4, 2.2, 2.6); a.yol(4, 2.4, 9.6, 4, 14); a.can(18.5);
    }, { ipucu: ['Basılı tutarken parmağını kaydır'] }),
    level('Dar boğaz', 0, a => {
      a.yol(3, 4, 2.6, 2.2, 6); a.blok('sag', 4.4, 8, 14.4); a.yol(5, 1.8, 8.6, 1.8, 14.2); a.fener(5.6, 16.4); a.yol(3, 3, 16.6, 5.8, 19.6); a.blok('sol', 4.6, 21, 27.4); a.yol(5, 6.3, 21.4, 6.3, 27);
      a.g(30); a.bogaz(4, 2.4, 1.5, 7.9); a.yol(5, 4, 2, 4, 7.6); a.blok('sag', 5.2, 11, 15.4); a.inci([1.4, 12], [1.4, 14.4]); a.blok('sol', 5.2, 18, 22.4); a.inci([6.6, 19], [6.6, 21.4]); a.fener(6.6, 23.6);         // S kıvrımı
      a.g(26); a.duvar(2.9, 5.4, 2, 8.4); a.sol(1.1, 5); a.inci([2, 3.4], [2, 5.2], [2, 7], [2, 8.8]); a.inci([6.7, 5.2]); a.kapi(12.4, 4, 2.8); a.yol(3, 4, 11, 4, 14.6);                               // çatal: sol dar ve dolu
      a.g(17); a.bogaz(3, 2.1, 1, 7.4); a.bogaz(3.7, 2.1, 9.2, 15.6); a.yol(6, 3, 1.6, 3, 7.4); a.inci([1, 8.3], [6.6, 8.3]); a.yol(5, 3.7, 9.6, 3.7, 15.4); a.fener(5.8, 17.4);                              // tek depo yetmez: ortadaki cepte soluklan
      a.g(19); a.yol(4, 5, .6, 4, 6); a.can(11);
    }, { ipucu: ['Duvarlar ve raflar yalnızca durdurur'] }),
    /* ---------- Küplük */
    level('Kırmızı can yakar', 1, a => {
      a.yol(4, 4, 2.6, 4, 8); a.mayin(4, 11.4); a.yol(3, 1.8, 10.2, 1.8, 13); a.yol(3, 6.2, 10.2, 6.2, 13); a.kapi(16, 4, 3.8); a.mayin(1.2, 20); a.mayin(6.8, 20); a.yol(3, 4, 18, 4, 21); a.fener(4, 23);
      a.g(26); a.mayin(1.5, 3.4); a.mayin(3.4, 7); a.mayin(5.3, 10.6); a.yol(3, 6.4, 2, 6.8, 6); a.yol(3, 3.2, 9, 1.8, 13, -.3); a.kapi(16, 2, 3); a.mayin(4.4, 19.4); a.yol(3, 1.9, 17, 1.9, 20.6);                         // çapraz merdiven
      a.g(23); a.fener(3, 1); a.bogaz(4, 4.4, 5, 11); a.bogaz(4, 4.4, 12.6, 18.6); a.mayin(2.3, 7.4, .45); a.mayin(5.7, 10.4, .45); a.mayin(2.3, 14.2, .45); a.mayin(5.7, 17.2, .45); a.inci([4.6, 7.4], [3.4, 10.4], [4.6, 14.2], [3.4, 17.2]);   // dibinden geçmek depo doldurur
      a.g(22); a.fener(4, .6); a.mayin(2.1, 6); a.mayin(5.9, 6); a.mayin(4, 8.4); a.inci([4, 4.4], [3.5, 6], [4.5, 6]); a.yol(2, .8, 6, .8, 8.4);  a.kapi(13, 5.6, 2.8); a.mayin(5.6, 16.6); a.yol(3, 3.4, 15.8, 3.4, 18.6); // ortadaki tuzak: girip yandan çıkılır
      a.g(21.5); a.kapi(2.4, 2.2, 2.8); a.mayin(4, 8.6); a.mayin(7, 11.8); a.mayin(4, 15); a.yol(5, 2.3, 6, 5.6, 13, 0); a.inci([2.4, 15.4]); a.fener(4, 19);
      a.g(21.5); a.yol(4, 4, .8, 4, 5); a.mayin(1.6, 8); a.mayin(6.4, 8); a.yol(3, 4, 7, 4, 10); a.can(14);
    }, { ipucu: ['Kırmızı can yakar', 'Dibinden geçersen depon dolar'] }),
    level('Sarkaç', 1, a => {
      a.yol(3, 4, 2.6, 4, 6); a.sarkac(4, 14.6, 4, .75, 3.4); a.yol(3, 4, 11.6, 4, 14.6); a.kapi(19, 4, 3.4); a.fener(4, 20.8);
      a.g(23); a.sarkac(1.4, 7, 4, .6, 3, 1.5); a.yol(4, 6.2, .8, 6.2, 6); a.sol(3.4, 9.6); a.yol(3, 5.6, 10, 3, 13.6); a.sarkac(6.6, 18.6, 4.2, .6, 3, 0); a.yol(3, 2, 13.8, 1.8, 18); a.kapi(21.4, 2.2, 3); a.fener(2.2, 23.2);
      a.g(26); a.sarkac(2.2, 7.4, 4, .62, 3.2, 0); a.sarkac(5.8, 12, 4, .62, 3.2, 3.14); a.yol(3, 5.8, 2.4, 5.4, 6); a.yol(3, 2.4, 8, 2.2, 11.8); a.ada(2.8, 5.2, 15.4); a.inci([4, 16.8]);                                          // karşıt iki sarkaç
      a.g(19); a.bogaz(4, 4.8, 1.4, 7.8); a.sarkac(4, 8.6, 3.4, .62, 2.8, 1); a.yol(3, 2.4, 3.6, 5.6, 3.6, .6); a.inci([4, 7.4]); a.fener(4, 10.4);                                                                               // böcekler sarkacın yolunda
      a.g(14); a.sarkac(4, 7.4, 4, .78, 3.4, 0); a.sarkac(4, 11.6, 4, .78, 3.4, -.9); a.sarkac(4, 15.8, 4, .78, 3.4, -1.8); a.yol(6, 6.8, 2, 6.8, 13.4, -.5); a.kapi(18.8, 5.8, 2.8); a.fener(5.8, 20.6);                               // dalga: arkasına takıl
      a.g(24); a.sarkac(2.6, 5.6, 2.4, .9, 2.1, 0, .5); a.kapi(6.8, 2.6, 2.6); a.yol(3, 2.6, 8.2, 5, 11); a.sarkac(5.4, 15.4, 2.8, .85, 2.3, 1, .5); a.yol(3, 1.6, 12, 1.6, 15); a.kapi(17, 5.4, 2.6); a.yol(3, 5.2, 18.4, 4, 21.4); a.can(26);
    }, { ipucu: ['Gidişini bekle, arkasından geç'] }),
    level('Gezginler', 1, a => {
      a.yol(3, 4, 2.6, 4, 6); a.gezen(4, 9.6, 2.7, 0, 3.6); a.yol(3, 4, 11, 2, 14); a.kapi(17, 2, 3); a.gezen(5, 21.5, 2.2, 0, 3); a.yol(3, 1.6, 20.4, 1.6, 23.4); a.fener(4, 25);
      a.g(28); a.gezen(2, 5, 0, 1.9, 3.6); a.gezen(6, 5, 0, 1.9, 3.6, 3.14); a.yol(4, 4, 2, 4, 8); a.kapi(12, 5.6, 2.8); a.gezen(3.6, 9.8, 2.2, 0, 3.8, 1, .45); a.yol(3, 5.4, 13.6, 4, 16.6); a.fener(3.4, 18);
      a.g(20); a.gezen(4, 3, 2.9, 0, 4, 0); a.gezen(4, 6.2, 2.9, 0, 4, -.8); a.gezen(4, 9.4, 2.9, 0, 4, -1.6); a.gezen(4, 12.6, 2.9, 0, 4, -2.4); a.yol(6, 1.4, 2, 6.6, 13.4); a.ada(2.6, 5.4, 16.6); a.inci([4, 18]);                    // katar: açılan yarıktan çapraz çık
      a.g(20); a.fener(6.4, 0); a.bogaz(4, 3, 3, 9); a.bogaz(4, 3, 11.4, 17.4); a.gezen(4, 10.2, 0, 6.6, 7); a.inci([1.2, 10.2], [6.8, 10.2]); a.yol(3, 4, 4, 4, 8); a.yol(3, 4, 12.6, 4, 16.6);                                           // asansör: cebe çekil, arkasından git
      a.g(20); a.fener(4, .2); a.gezen(2.4, 6, 1.6, 1.6, 3); a.gezen(5.6, 6, -1.6, 1.6, 3, 1.57); a.inci([4, 6], [4, 7.4]); a.yol(2, .8, 5, .8, 7.6); a.yol(2, 7.2, 5, 7.2, 7.6); a.kapi(11.4, 4, 2.8); a.yol(3, 4, 13, 4, 16);
      a.gezen(1.8, 18.6, 1.3, 0, 2.2); a.gezen(6.2, 18.6, 1.3, 0, 2.2, 3.14); a.yol(2, 4, 18, 4, 20); a.can(26);
    }, { ipucu: ['Yolu boşalınca geç'] }),
    /* ---------- Yarık */
    level('Çark', 2, a => {
      a.yol(3, 4, 2.6, 4, 6); a.cark(4, 13.5, 2.4, 1, 6.5); a.yol(3, .9, 12, .9, 15); a.yol(3, 7.1, 12, 7.1, 15); a.kapi(19, 4, 3.4); a.fener(4, 20.8);
      a.g(24); a.cark(1.2, 5, 3.1, 2, 5); a.yol(3, 6.5, 3, 6.5, 7); a.cark(6.8, 12.8, 3.1, 2, -5); a.yol(3, 1.5, 10.6, 1.5, 14.6); a.kapi(18.6, 4, 2.8); a.fener(4, 20.4);
      a.g(24); a.cark(4, 6.4, 3.4, 1, 3.8); a.yol(5, 6.6, 2.4, 6.6, 9.4, .4); a.ada(3, 5, 12.6); a.cark(4, 18.6, 2.8, 3, 7.5); a.inci([2.9, 16], [5.1, 16], [2.9, 21.2], [5.1, 21.2]); a.yol(3, 7.2, 16.6, 7.2, 20.6);                    // tek kol: akrep gibi, arkasından dön
      a.g(24); a.fener(4, .6); a.cark(2, 6.6, 2.1, 2, 4.2, 0); a.cark(6, 6.6, 2.1, 2, -4.2, 0); a.yol(4, 4, 3.6, 4, 9.6); a.cark(2, 12.4, 2.1, 2, -4.2, 1.57); a.cark(6, 12.4, 2.1, 2, 4.2, 1.57); a.yol(3, 4, 11.4, 4, 14.4);           // dişli çifti: ortadan, ikisi açılınca
      a.g(17.5); a.kapi(1.4, 2.4, 2.8); a.fener(2.4, 3); a.bogaz(4, 5.4, 6, 12.4); a.cark(2, 9.2, 2.3, 2, 4.2); a.cark(6, 14.8, 2.3, 2, -4.2, .8); a.yol(3, 5.8, 7, 5.8, 11); a.yol(3, 1.8, 13, 1.8, 16.4); a.kapi(19, 4, 2.6); a.yol(3, 4, 20.4, 4, 23.4); a.can(28);
    }, { ipucu: ['Dönüşün arkasına takıl'] }),
    level('Su yükseliyor', 2, a => {
      a.su(3, 5.6, 14, .02, 4.6); a.yol(3, 4, 2.6, 2, 6); a.sag(5, 7.4); a.yol(3, 1.6, 8, 5.6, 11); a.sol(5, 12.6); a.yol(3, 6.4, 13, 4, 16.6);                                                                                            // sakin başla; çatlak açılınca su gelir
      a.g(18.5); a.kapi(1.5, 4, 3); a.yol(4, 4, 2.6, 6.4, 7.4); a.blok('sol', 4.8, 7, 12.4); a.yol(3, 6.4, 8.6, 6.4, 12); a.blok('sag', 4.8, 15.4, 20.8); a.yol(4, 4.6, 13.6, 1.6, 20, -.6); a.fener(1.6, 21.6);
      a.g(24.5); a.duvar(3.4, 4.6, 1.6, 8); a.sag(2, 4.6); a.yol(4, 1.7, 1.8, 1.7, 8); a.inci([5.3, 3.6], [5.3, 5], [6.6, 6.6], [6.6, 7.8]); a.sol(4.4, 11.6); a.yol(3, 6.2, 11, 6.2, 14); a.sag(4.4, 16); a.mayin(5.4, 19.8); a.mayin(.9, 13.8, .42); a.yol(3, 1.8, 16.4, 2, 20.6);
      a.g(23); a.fener(2.4, .4); a.bogaz(3, 2.6, 3.4, 9.4); a.yol(4, 3, 3.8, 3, 9); a.bogaz(5, 2.6, 12, 18); a.yol(5, 3.4, 10.4, 5, 17.6, .2);  a.mayin(2, 21.4); a.mayin(6, 21.4); a.inci([4, 21.4], [4, 22.8]);
      a.g(25); a.sol(5.4, 1); a.sag(5.4, 5); a.sol(5.4, 9); a.sag(5.4, 13); a.mayin(4.4, 7.2, .42); a.mayin(3.6, 11.2, .42); a.inci([6.8, 1.2], [1.2, 5.2], [6.8, 9.2], [1.2, 13.2]); a.fener(1.4, 15); a.gezen(4, 20, 2.6, 0, 3.4); a.yol(3, 4, 21.6, 4, 24.6);
      a.g(27); a.kapi(1.4, 5.6, 2.6); a.yol(3, 5.4, 2.8, 2.6, 6); a.kapi(8, 2.4, 2.6); a.yol(5, 2.6, 9.4, 4, 16); a.gezen(4, 13, 2.7, 0, 3.4); a.can(21);
    }, { ipucu: ['Su gelince arkana bakma'] }),
    level('Kökler', 2, a => {
      a.yol(3, 4, 2.6, 2, 6); a.dal('sol', 3.2, 7.4); a.yol(4, 1.6, 9, 1.6, 14.4); a.kapi(16.4, 2, 3); a.dal('sag', 3.2, 20.4); a.yol(4, 6.4, 22, 6.4, 27.4); a.fener(6.2, 27.8);                                                             // düş, esne, fırla
      a.g(31); a.dal('sol', 3, 1.4); a.gezen(4, 6, 2.8, 0, 2.6); a.yol(3, 1.8, 4, 1.8, 8.6); a.dal('sag', 3, 10.6); a.gezen(4, 15.4, 2.8, 0, 2.6, 1.5); a.yol(3, 6.2, 13, 6.2, 18); a.kapi(20.4, 4, 3); a.fener(4, 22.2);                          // fırlayıp gezginin arasından
      a.g(25.5); a.dal('sol', 2.6, 1.6); a.dal('sag', 2.6, 1.6); a.mayin(4, 5.2); a.mayin(4, 8.6); a.yol(4, 1.4, 4, 1.4, 9.4); a.yol(2, 6.6, 5, 6.6, 8); a.sarkac(4, 17, 4.2, .72, 3.2); a.yol(3, 4, 14.6, 4, 17); a.fener(1.4, 19.4);
      a.g(22.5); a.bogaz(2.4, 3.2, 2, 8.4); a.dal('sol', 2.4, 1.2); a.mayin(3.8, 5.4, .42); a.yol(4, 1.8, 3.4, 1.8, 8.8); a.cark(5.4, 15, 2.5, 2, 4.6); a.yol(3, 1.4, 12, 1.4, 16.6); a.dal('sag', 2.8, 20.4); a.inci([6.6, 22], [6.6, 24], [6.6, 26]); a.fener(3.4, 22.4);
      a.g(28.5); a.kapi(1, 6.2, 2.8); a.dal('sag', 2.6, 4); a.sarkac(3, 11, 4, .6, 3, 0); a.gezen(4.4, 14.6, 2.4, 0, 3); a.yol(4, 6.6, 6, 6.6, 12); a.kapi(18.4, 2.4, 2.8); a.dal('sol', 3, 21.6); a.yol(4, 2, 23.4, 3.6, 29); a.can(33.5);
    }, { ipucu: ['Köke kon, esnerken dokun'] }),
    /* ---------- Kuyu ağzı */
    level('Dikenli tavan', 3, a => {
      a.yol(3, 4, 2.6, 2, 5.6); a.sag(5, 8); a.diken(3.1, 7.9, 8); a.yol(3, 1.5, 7, 1.5, 9.8); a.yol(2, 4, 11.6, 6, 12.8); a.gezen(4, 12, 2.6, 0, 3.4, 0, .45); a.sol(5, 15.4); a.diken(.1, 4.9, 15.4); a.yol(2, 6.5, 14.8, 6.5, 17); a.fener(4, 18.4);
      a.g(21); a.cift(4, 2, 2.8); a.yol(3, 4, .4, 4, 4.6); a.kapi(8.4, 4, 2.6); a.diken(.1, 2.6, 8.4); a.diken(5.4, 7.9, 8.4); a.yol(3, 4, 6.8, 4, 10.6); a.mayin(4, 12.6); a.sag(5.2, 15); a.diken(2.9, 7.9, 15); a.yol(3, 1.4, 13.6, 1.4, 16.6); a.fener(5, 17.6);              // kapak arkandan kapanır, düşüşü tutar
      a.g(20.5); a.sol(5.4, 2.4); a.diken(.1, 5.3, 2.4); a.yol(3, 6.7, 1.4, 6.7, 4); a.gezen(4, 7.6, 2.6, 0, 3.4); a.sag(5.4, 11.4); a.diken(2.7, 7.9, 11.4); a.inci([1.3, 10.6], [1.3, 12.8]); a.sol(5.4, 16); a.diken(.1, 5.3, 16); a.inci([6.7, 15.2], [6.7, 17.4]); a.fener(5.6, 18.6);
      a.g(21.5); a.cift(2.6, 2, 2.8); a.mayin(5, 5.8); a.yol(3, 2.4, 4, 2.4, 7.4); a.duvar(3.5, 4.5, 9, 15.4); a.diken(3.5, 4.5, 9); a.kapi(18.6, 4, 2.6); a.diken(.1, 2.6, 18.6); a.diken(5.4, 7.9, 18.6); a.mayin(1.1, 12, .42); a.inci([2.4, 10], [2.6, 12], [2.4, 14.4]); a.inci([6.2, 12]);
      a.g(22); a.fener(4, 0); a.sarkac(4, 8.6, 3.8, .7, 3.2); a.yol(3, 4, 7, 4, 9.6); a.cift(5.6, 12, 2.8); a.diken(.1, 4, 12); a.sag(4.6, 17.6); a.diken(3.5, 7.9, 17.6); a.yol(3, 5.4, 13.4, 1.8, 16.6); a.kapi(23, 2.6, 2.4); a.diken(.1, 1.3, 23); a.diken(3.9, 7.9, 23); a.yol(4, 2.6, 21.6, 3.8, 27.4); a.can(32);
    }, { ipucu: ['Tavana sürtme, dikenli'] }),
    level('İp ve kova', 3, a => {
      a.yol(3, 4, 2.6, 4, 6); a.kapi(8, 4, 3); a.kova(4, 12.6, 3.4, .7); a.yol(3, 4, 10.6, 4, 14.4); a.fener(4, 16); a.gulle(4, 24, 4, .55); a.yol(3, 1.6, 18.6, 1.6, 22); a.yol(3, 6.4, 18.6, 6.4, 22);                                    // kova itilir; kızıl gülleyi alevin savurur
      a.g(26); a.kapi(1.4, 2.4, 2.8); a.gulle(2.4, 8.6, 3.6, .55); a.yol(3, 5, 3.4, 5.4, 7.6); a.kapi(12, 5.6, 2.8); a.kova(5.6, 16.8, 3.8, .7); a.yol(3, 5.6, 13.6, 5.6, 17.6); a.gulle(2.2, 22.4, 3.8, .55); a.yol(3, 6, 19, 6, 23); a.fener(4, 24.4);
      a.g(27.5); a.bogaz(4, 4.6, 2, 8.4); a.gulle(4, 9.4, 4.4, .5); a.inci([2.4, 3.6], [2.4, 5.6], [2.4, 7.6]); a.gulle(2.4, 17, 3.4, .5); a.gulle(5.6, 17, 3.4, .5); a.yol(4, 4, 11, 4, 17); a.fener(4, 19);                                    // ikisinin ortasından: alevin aralarına
      a.g(22); a.cift(4, 1.6, 2.8); a.sarkac(4, 9.8, 4, .72, 3.2); a.kova(1.6, 13.6, 3, .6); a.yol(3, 1.6, 6, 1.6, 9); a.kapi(15.4, 6, 2.8); a.gulle(6, 21, 3.4, .5); a.yol(3, 3.6, 17.4, 3.6, 21.6); a.fener(2, 22.6);
      a.g(25.5); a.gezen(4, 3.6, 2.7, 0, 3.2); a.kapi(8, 2.2, 2.8); a.gulle(2.2, 15.2, 3.2, .42); a.gulle(5.8, 18.6, 3.2, .45); a.yol(5, 5.4, 9.6, 2.4, 17.6, .4); a.diken(.1, 3.6, 21); a.sol(3.7, 21); a.yol(4, 6, 19.6, 4.4, 25); a.can(30);
    }, { ipucu: ['Kızıl gülleyi alevin savurur', 'Ateşini nereye tuttuğuna bak'] }),
    level('Gün ışığı', 3, a => {
      a.yol(4, 4, 2.6, 6, 7); a.sol(4.8, 9); a.diken(.1, 4.7, 9); a.sag(4.8, 15.5); a.diken(3.3, 7.9, 15.5); a.yol(4, 6.4, 9.6, 1.6, 15.8, .5); a.gezen(4, 20.6, 2.8, 0, 3); a.gezen(4, 24.4, 2.8, 0, 3, 3.14); a.yol(3, 4, 18.6, 4, 26); a.fener(4, 27.8);
      a.g(31); a.bogaz(4, 3.4, 1.6, 7.8); a.mayin(2.6, 4.8, .4); a.yol(4, 4.6, 2, 4.6, 7.6); a.cark(4, 14.4, 2.3, 2, -6); a.yol(3, 1, 12, 1, 16.8); a.yol(3, 7, 12, 7, 16.8); a.kapi(20.4, 4, 2.6); a.diken(.1, 2.6, 20.4); a.diken(5.4, 7.9, 20.4); a.fener(4, 22.2);
      a.g(26); a.dal('sol', 3, 2); a.sarkac(2.2, 11, 4, .65, 3, 0); a.sarkac(5.8, 15.6, 4, .65, 3, 3.14); a.yol(3, 6, 5, 5.6, 9.6); a.yol(3, 2.4, 11.6, 2.2, 15.4); a.cift(4, 19, 2.8); a.fener(4, 21.4);                                          // birinci perde biter: kapak kapanır
      a.g(25.5); a.gulle(4, 7, 4, .55); a.yol(3, 1.6, 2, 1.6, 6); a.kapi(10.4, 6, 2.8); a.cark(1.2, 16.4, 3.2, 2, 4.4); a.yol(3, 6.4, 14.4, 6.4, 18.4); a.cark(6.8, 23.6, 3.2, 2, -4.4); a.yol(3, 1.6, 21.6, 1.6, 25.6); a.kapi(29, 2.4, 2.8); a.fener(2.4, 30.8);
      a.g(34); a.duvar(3.4, 4.6, 1.6, 8); a.duvar(3.4, 4.6, 10.4, 16.8); a.gezen(1.7, 5, 1, 0, 2.6, 0, .36); a.gezen(6.3, 13.6, 1, 0, 2.6, 0, .36); a.yol(4, 1.7, 2, 1.7, 8); a.inci([6.3, 3], [6.3, 7]); a.yol(3, 1.7, 11, 1.7, 16); a.inci([6.3, 12], [5.5, 13.6], [6.3, 15.4]); a.fener(4, 19.4);     // iki kez seç
      a.g(22.5); a.gezen(4, 3, 2.9, 0, 4, 0); a.gezen(4, 6.2, 2.9, 0, 4, -.8); a.gezen(4, 9.4, 2.9, 0, 4, -1.6); a.yol(5, 1.4, 2, 6.4, 10); a.sag(5, 14); a.diken(3.1, 7.9, 14); a.sol(5, 19.6); a.diken(.1, 4.9, 19.6); a.yol(4, 1.5, 13.6, 6.5, 19.4, .3); a.fener(4, 22.4);
      a.g(26); a.dal('sag', 3, 1.4); a.sarkac(4, 9.4, 4, .78, 3.4, 0); a.sarkac(4, 13.6, 4, .78, 3.4, -.9); a.yol(4, 6.8, 4.4, 6.8, 11.6, -.4); a.bogaz(3.9, 2.6, 17, 23); a.yol(5, 3.9, 17.4, 3.9, 22.8); a.fener(6.2, 25);
      a.g(28.5); a.mayin(2.2, 3); a.mayin(5.8, 3); a.mayin(4, 6.4); a.mayin(1.4, 9.4); a.mayin(6.6, 9.4); a.inci([4, 3.6], [2.6, 6.4], [5.4, 6.4], [4, 9.4]); a.yol(6, 4, 12, 4, 21, 1.4); a.can(27);                                             // son düzlük: gün ışığına doğru
    }, { son: 9.5, ipucu: ['Kuyunun ağzı göründü'] }),
  ];
  const D2 = []; // 2. dünya (Değirmen) hazırlanıyor
  root.BOL = [...L, ...D2]; root.BOL.forEach((l, i) => { l.no = i; l.dunya = i < 12 ? 0 : 1; });
  root.DUNYA = [{ ad: 'Kuyu', bas: 0, son: 11 }];
})(typeof module !== 'undefined' ? module.exports : window);
