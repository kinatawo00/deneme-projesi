/* 1. dünya: Kuyunun dibi. Her bölüm tek bir fikri öğretir, sonra onu sınar. y aşağıdan yukarı. */
(function (root) {
  const W = 8, T = .45;
  function level(ad, f) {
    const lv = { ad, solids: [], hazards: [], caps: [], lamps: [], top: 0 }; let ph = 0;
    const box = (x0, x1, y0, y1) => lv.solids.push({ x0, x1, y0, y1, tall: y1 - y0 > 1 });
    const a = {
      sol: (w, y) => box(0, w, y, y + T), sag: (w, y) => box(W - w, W, y, y + T), ada: (x0, x1, y) => box(x0, x1, y, y + T),
      kapi: (y, c, g) => { const l = c - g / 2, r = c + g / 2; if (l > .3) box(0, l, y, y + T); if (r < W - .3) box(r, W, y, y + T); },
      blok: (yan, w, y0, y1) => yan === 'sol' ? box(0, w, y0, y1) : box(W - w, W, y0, y1),
      mayin: (x, y, r = .5) => lv.hazards.push({ k: 'mayin', x, y, r }),
      gezen: (x, y, mx, my, T, p = 0, r = .5) => lv.hazards.push({ k: 'mayin', x, y, r, mx, my, T, ph: p }),
      sarkac: (x, y, len, A, T, p = 0, r = .55) => lv.hazards.push({ k: 'sarkac', x, y, len, A, T, ph: p, r }),
      cark: (x, y, len, n, T, p = 0) => lv.hazards.push({ k: 'cark', x, y, len, n, T, ph: p }),
      diken: (x0, x1, y) => lv.hazards.push({ k: 'diken', x0, x1, y: y - .16 }),   // y: rafın alt yüzü
      tel: (y, T, p = 0) => lv.hazards.push({ k: 'tel', x0: .3, x1: 7.7, y, T, ph: p }),
      inci: (...q) => { for (const [x, y] of q) lv.caps.push({ x, y }); },
      yol: (n, x0, y0, x1, y1, e = 0) => { for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0; lv.caps.push({ x: x0 + (x1 - x0) * u + Math.sin(u * Math.PI) * e, y: y0 + (y1 - y0) * u }); } },
      fener: (x, y) => lv.lamps.push({ x, y }), can: y => { lv.top = y; },
    };
    f(a); lv.hazards.sort((p, q) => p.y - q.y); lv.solids.sort((p, q) => p.y0 - q.y0); return lv;
  }
  const L = [
    level('İlk itiş', a => {
      a.yol(4, 4, 2.6, 4, 6.8); a.kapi(9, 4, 4.4); a.yol(3, 4, 9.6, 2, 13);
      a.kapi(15.5, 2, 3.4); a.yol(4, 2, 16.4, 6, 20.6); a.kapi(23, 6, 3.4); a.fener(6.4, 26); a.yol(3, 6, 27, 4, 31);
      a.ada(2.6, 5.4, 33.5); a.yol(3, 1.3, 32.4, 1.3, 36); a.yol(3, 6.7, 32.4, 6.7, 36); a.kapi(41, 4, 3); a.yol(3, 4, 41.8, 4, 45); a.can(49);
    }),
    level('Sağ sol', a => {
      a.yol(3, 4, 2.6, 2.2, 5.6); a.sag(4.6, 7); a.yol(4, 1.8, 7.4, 6.2, 11.4, .4); a.sol(4.8, 13); a.yol(4, 6.4, 13.6, 1.8, 17.8, -.4); a.sag(4.9, 19.5); a.fener(1.3, 21);
      a.yol(3, 1.7, 22.6, 5.6, 26); a.sol(4.8, 27.5); a.sag(1.2, 27.5); a.yol(3, 5.8, 28.6, 3, 32); a.ada(3, 8, 34.5); a.yol(3, 1.5, 34, 1.5, 37); a.ada(0, 4.4, 41); a.fener(6.9, 42.5); a.yol(4, 6.2, 41.4, 2.4, 46.4);
      a.sag(5.2, 48); a.yol(3, 1.5, 48.6, 4, 52); a.can(56);
    }),
    level('Dar boğaz', a => {
      a.yol(3, 4, 2.6, 2.2, 6); a.blok('sag', 4.2, 8, 15.5); a.yol(5, 1.9, 8.6, 1.9, 15); a.fener(6.4, 17); a.yol(3, 3, 17.6, 5.8, 20.6); a.blok('sol', 4.4, 22.5, 30); a.mayin(7.6, 26.2, .42); a.yol(4, 5.9, 23, 5.9, 29.4);
      a.mayin(4, 34); a.yol(2, 1.6, 33, 1.6, 35); a.yol(2, 6.4, 33, 6.4, 35); a.blok('sol', 2.4, 38, 45); a.blok('sag', 2.6, 38, 45); a.yol(5, 3.9, 38.6, 3.9, 44.6); a.fener(1.2, 46.6); a.kapi(51, 6, 2.6); a.yol(3, 5.8, 51.8, 4, 55.6); a.can(59);
    }),
    level('Kırmızı can yakar', a => {
      a.yol(3, 4, 2.6, 4, 6); a.mayin(4, 9.5); a.yol(3, 1.8, 8.3, 1.8, 11); a.kapi(14.5, 4, 3.6); a.mayin(1.6, 18.6); a.mayin(6.4, 18.6); a.yol(3, 4, 17.4, 4, 20.4); a.fener(4, 22.6);
      a.sag(4.4, 26); a.mayin(5.6, 27.1, .45); a.yol(4, 1.8, 25.6, 2.4, 30.4); a.mayin(2.2, 32.6); a.mayin(4.8, 35.4); a.yol(3, 6.4, 32.4, 6.6, 36); a.mayin(7, 39.2); a.yol(3, 3.4, 38.6, 3.4, 41.2); a.fener(1.2, 42.4);
      a.kapi(45.5, 2.4, 3); a.mayin(5.4, 49.6); a.mayin(2.4, 53.2); a.yol(4, 2.2, 47.4, 5.6, 54.4); a.can(59);
    }),
    level('Sarkaç', a => {
      a.yol(3, 4, 2.6, 4, 6); a.sarkac(4, 14.5, 4, .75, 3.4); a.yol(3, 4, 11.6, 4, 14.6); a.kapi(19, 4, 3.4); a.fener(2.2, 20.6); a.sarkac(1.2, 28.5, 4, .6, 3, 1.5); a.yol(4, 6.2, 22.6, 6.2, 28.4);
      a.sol(3.4, 31.5); a.yol(3, 5.4, 32, 3, 36); a.sarkac(4, 43, 4.6, .8, 3.8, .8); a.yol(3, 4, 40.4, 4, 43); a.fener(6.8, 45); a.kapi(47.5, 2.2, 2.8); a.sarkac(5.8, 57, 4.4, .7, 3.2, 3); a.yol(4, 2, 49.6, 2.4, 55.4); a.can(61);
    }),
    level('Gezginler', a => {
      a.yol(3, 4, 2.6, 4, 6); a.gezen(4, 10, 2.8, 0, 3.6); a.yol(3, 4, 11.4, 2, 14.4); a.kapi(17, 2, 3); a.gezen(5, 21.5, 2.2, 0, 3); a.yol(3, 1.6, 20.4, 1.6, 23.4); a.fener(4, 25);
      a.gezen(2.6, 30, 0, 2, 3.2); a.gezen(5.4, 30, 0, 2, 3.2, 3.14); a.yol(3, 4, 27.8, 4, 32); a.kapi(36, 5.6, 2.8); a.gezen(4, 40.6, 2.8, 0, 3.2); a.gezen(4, 44.4, 2.8, 0, 3.2, 3.14); a.yol(3, 4, 39, 4, 46.4); a.fener(6.6, 48.4); a.sag(4.6, 51.5); a.gezen(1.8, 56, 1.2, 0, 2.2); a.yol(3, 5, 54, 5.6, 58); a.can(63);
    }),
    level('Çark', a => {
      a.yol(3, 4, 2.6, 4, 6); a.cark(4, 11.5, 2.3, 2, 5); a.yol(2, .9, 10.6, .9, 12.6); a.yol(2, 7.1, 10.6, 7.1, 12.6); a.kapi(18, 4, 3.2); a.fener(1.6, 19.4); a.cark(1.4, 25, 3.2, 2, 4.4); a.yol(3, 6.4, 23, 6.4, 27); a.cark(6.6, 32.4, 3.2, 2, -4.4); a.yol(3, 1.6, 30.4, 1.6, 34.4);
      a.kapi(38.5, 4, 2.8); a.fener(6.2, 40); a.cark(4, 46.5, 2.7, 3, 7.5); a.yol(4, 6.9, 43.6, 6.9, 49.4); a.sol(4.4, 52.5); a.mayin(4.2, 56.4, .45); a.yol(3, 6.2, 53, 5.8, 58); a.can(62);
    }),
    level('Kıvrım', a => {
      a.yol(3, 4, 2.6, 6, 6); a.blok('sol', 4.6, 8, 14); a.yol(4, 6.3, 8.6, 6.3, 13.6); a.blok('sag', 4.8, 18.5, 24.5); a.yol(4, 1.6, 18.8, 1.6, 24); a.fener(5.6, 25.9); a.sarkac(4, 33.4, 4, .7, 3.2, 1); a.yol(3, 4, 30.6, 4, 33.6);
      a.blok('sol', 2.6, 37, 43); a.blok('sag', 2.8, 37, 43); a.mayin(2.9, 40, .34); a.yol(4, 4.2, 37.4, 4.2, 42.6); a.fener(1.2, 44.4); a.blok('sag', 4.9, 48.5, 54.5); a.gezen(1.55, 51.5, .9, 0, 2.6, 0, .36); a.yol(3, 1.6, 48.2, 1.6, 54.8); a.kapi(59.5, 6, 2.6); a.yol(3, 5.8, 60.4, 4, 63.6); a.can(67);
    }),
    level('Hepsi bir arada', a => {
      a.yol(3, 4, 2.6, 2.2, 6); a.sag(4.6, 8); a.diken(3.6, 7.9, 8); a.gezen(4.6, 12.4, 2.4, 0, 3); a.yol(3, 1.7, 8.8, 4, 14.6); a.kapi(17.5, 5.8, 2.8); a.cark(1.6, 23.6, 3, 2, 4.4); a.yol(3, 6.5, 21.6, 6.5, 25.6); a.fener(3.2, 28);
      a.blok('sol', 4.4, 32, 38.5); a.mayin(7.7, 35, .4); a.yol(4, 5.9, 32.4, 5.9, 38); a.sarkac(3.6, 47, 4.2, .75, 3.3, 2); a.yol(3, 4.6, 41.6, 2, 45.6); a.fener(6.8, 48.6); a.kapi(52, 2.2, 2.4); a.diken(3.5, 7.9, 52); a.tel(56.6, 2.7); a.mayin(4, 60.4); a.yol(3, 1.8, 58.6, 1.8, 62); a.can(66);
    }),
    level('Dikenli tavan', a => {
      a.yol(3, 4, 2.6, 2, 5.6); a.sag(5, 8); a.diken(3.1, 7.9, 8); a.yol(3, 1.5, 7, 1.5, 9.8); a.yol(2, 4, 11.6, 6, 12.6); a.sol(5, 15); a.diken(.1, 4.9, 15); a.yol(2, 6.5, 14.4, 6.5, 16.8); a.fener(3, 16.4);
      a.kapi(22, 4, 2.6); a.diken(.1, 2.6, 22); a.diken(5.4, 7.9, 22); a.yol(3, 4, 20.4, 4, 24.4); a.mayin(4, 27.8); a.sag(5.2, 32); a.diken(2.9, 7.9, 32); a.yol(3, 1.4, 30.4, 1.4, 33.6); a.fener(6.6, 33.4);
      a.sol(5.4, 38.5); a.diken(.1, 5.3, 38.5); a.yol(3, 6.7, 37.4, 6.7, 40); a.gezen(4, 43.4, 2.6, 0, 3.4); a.kapi(48, 2.6, 2.4); a.diken(.1, 1.3, 48); a.diken(3.9, 7.9, 48); a.yol(3, 2.6, 47, 3.6, 51.4); a.can(56);
    }),
    level('Yıldırım teli', a => {
      a.yol(3, 4, 2.6, 4, 6); a.tel(10, 2.8); a.yol(3, 4, 11.4, 2.4, 14.8); a.kapi(17.5, 2.2, 3); a.tel(22, 2.6, .4); a.yol(3, 3, 19.6, 5, 24); a.fener(6.4, 25.4); a.sol(4.6, 29); a.mayin(2.6, 30.2, .45); a.tel(34, 2.6); a.tel(38.4, 2.6, .5); a.yol(3, 4, 32, 4, 36.6);
      a.kapi(43, 5.6, 2.8); a.fener(2, 44.4); a.sarkac(4, 53, 4, .75, 3.2); a.tel(56, 2.8, .2); a.yol(4, 4, 50, 4, 58.6); a.can(63);
    }),
    level('Gün ışığı', a => {
      a.yol(4, 4, 2.6, 6, 7); a.sol(4.8, 9); a.diken(.1, 4.7, 9); a.sag(4.8, 15.5); a.diken(3.3, 7.9, 15.5); a.yol(4, 6.4, 9.4, 1.6, 15.8, .5); a.gezen(4, 20.4, 2.8, 0, 3); a.gezen(4, 24, 2.8, 0, 3, 3.14); a.yol(3, 4, 18.6, 4, 26); a.fener(4, 27.6);
      a.blok('sag', 4.6, 32, 38.4); a.gezen(1.7, 35.2, 1, 0, 2.6, 0, .36); a.yol(3, 1.7, 32, 1.7, 38.6); a.cark(5.4, 44, 2.7, 3, -7); a.yol(3, 1.4, 41.6, 1.4, 46.4); a.kapi(50, 4, 2.4); a.diken(.1, 2.7, 50); a.diken(5.3, 7.9, 50); a.fener(6.6, 51.4);
      a.sarkac(2, 60, 4, .7, 3, 0); a.sarkac(6, 65, 4, .7, 3, 3.14); a.yol(4, 5.6, 55.4, 2.4, 63); a.tel(68, 2.6, .3); a.kapi(72.5, 2.4, 2.6); a.fener(5.6, 74); a.blok('sol', 2.5, 78, 84); a.blok('sag', 2.7, 78, 84); a.yol(5, 3.9, 78.4, 3.9, 83.6); a.mayin(2.2, 87.6); a.mayin(5.8, 87.6); a.yol(3, 4, 86, 4, 90); a.can(95);
    }),
  ];
  root.BOL = L;
})(typeof module !== 'undefined' ? module.exports : window);
