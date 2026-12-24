/* HIGHer — sabitler, dünyalar, ekonomi. Bütün modüller tek bir `H` ad alanını paylaşır. */
(function (g) {
  'use strict';
  const H = g.H || (g.H = {});

  H.VERSION = '4.5';

  /* ---- Dünya koordinatları (yukarı = negatif Y) ---- */
  H.WORLD_W = 420;
  H.WALL_L = 24;
  H.WALL_R = 396;
  H.SHAFT_W = 372;
  H.PX_PER_M = 10;

  H.PHYSICS = {
    FIXED_DT: 1 / 120,
    GRAVITY_UP: 1060, GRAVITY_APEX: 700, GRAVITY_DOWN: 1220, APEX_VEL: 95,
    MAX_FALL: 515, MAX_RISE: -465, MAX_SURGE_RISE: -565, MAX_VX: 320,
    AIR_DRAG_X: 2.55, SURGE_DAMP_X: 7.4,
    FLAP_VY: -362, FLAP_VX: 188, SURGE_FLAP_VY: -402,
    HOLD_DELAY: 0.082, JET_AY: -1870, JET_AX: 765, SURGE_AY: -2260,
    VISUAL_R: 16, HITBOX_R: 10.2, CORNER_SLIP: 6.2, WALL_BOUNCE: 0.48,
    SHIELD_CHARGE_MAX: 100, SHARD_CHARGE: 10, GRAZE_CHARGE: 0,
    SHIELD_INVULN: 0.85, SHIELD_INVULN_PER_LV: 0.14,
    HITSTOP_SHIELD: 0.078, HITSTOP_DEATH: 0.075, HITSTOP_GLASS: 0.028,
    RESTART_LOCK: 0.28,
    WALLKICK_WINDOW: 0.18, WALLKICK_VY: 1.12, WALLKICK_VX: 1.32,
    APEX_RHYTHM_VEL: 85
  };

  /* ---- 6 dünya ----
     sky: üst→orta→alt; rim: kenar ışığı; hot: ölümcül kenar;
     key: yönlü ışık; amb/gnd: gök ve zemin ortam ışığı; metal: gövde renkleri */
  H.BIOMES = [
    { key: 'kul', roman: 'I', name: 'KÜL DÖKÜMHANESİ', short: 'Kül', boss: 'Yükselen Magma',
      sky: ['#150F1C', '#5E2A2C', '#F08A3C'], rim: '#F6A558', hot: '#FF4B2B', core: '#FFD9A0',
      amb: '#525c84', gnd: '#8e3c18', wall: '#5a5058', metal: '#665558', trim: '#b57a42', accent: '#FFB35C', air: 'ember' },
    { key: 'saat', roman: 'II', name: 'PASLI SAAT KULESİ', short: 'Saat', boss: 'Kızgın Buhar',
      sky: ['#0C1E22', '#285656', '#94C2B6'], rim: '#ADE0CE', hot: '#EA5E3F', core: '#FFD2B0',
      amb: '#2c5058', gnd: '#5c8a78', wall: '#48625f', metal: '#6b6048', trim: '#c4924a', accent: '#F2C879', air: 'dust' },
    { key: 'sera', roman: 'III', name: 'SİS SERASI', short: 'Sera', boss: 'Spor Sisi',
      sky: ['#102116', '#376340', '#CFE08E'], rim: '#DCF09C', hot: '#EA4D4D', core: '#FFE0C8',
      amb: '#2c5650', gnd: '#8a9c44', wall: '#55664e', metal: '#5b6852', trim: '#a8a058', accent: '#E6F2A0', air: 'pollen' },
    { key: 'buzul', roman: 'IV', name: 'BUZUL SİLOSU', short: 'Buzul', boss: 'Buzul Tipisi',
      sky: ['#0B1728', '#2D587E', '#C4E2F2'], rim: '#D2EEFF', hot: '#FF5468', core: '#FFE3E8',
      amb: '#2e5378', gnd: '#7fb0d0', wall: '#56758f', metal: '#6d8399', trim: '#bfe0f0', accent: '#BFEAFF', air: 'snow' },
    { key: 'firtina', roman: 'V', name: 'KIZIL FIRTINA', short: 'Fırtına', boss: 'Fırtına Arkı',
      sky: ['#0E0A20', '#4A2046', '#E2544F'], rim: '#FA8B7A', hot: '#FF3647', core: '#FFD0D8',
      amb: '#40468a', gnd: '#7c2c46', wall: '#50466a', metal: '#565070', trim: '#b86a50', accent: '#FFA08C', air: 'rain' },
    { key: 'gunes', roman: 'VI', name: 'GÜNEŞ KULESİ', short: 'Güneş', boss: 'Güneş Patlaması',
      sky: ['#261C38', '#8B5F6B', '#FAE198'], rim: '#FDE9A8', hot: '#FF4F38', core: '#FFF0C8',
      amb: '#64587c', gnd: '#c8925e', wall: '#94827f', metal: '#9d8c86', trim: '#d8a84e', accent: '#FFE9A8', air: 'gold' }
  ];

  /* ---- Bölüm adları ---- */
  H.LEVEL_NAMES = [
    'İlk Kıvılcım', 'Köz Merdiveni', 'Sıcak Nefes', 'Dar Boğaz', 'Kayan Kiriş', 'Diş Sesi', 'Kırmızı İşaret', 'İnce Cam', 'Kor Yağmuru', 'Diken Duvar', 'Yaylı Kat', 'Pota Altı', 'Demir Ustası', 'Alev Dili', 'Son Körük', 'Magmanın Nefesi',
    'İlk Tik', 'Ağır Gürz', 'Dönen Kanat', 'Paslı Zincir', 'Yelkovan', 'Çelik Çene', 'Rakkas', 'Kurma Kolu', 'On İki Basamak', 'Dişli Boğazı', 'Zembereğin İçi', 'Akrep Yolu', 'Kırık Kadran', 'Çan Odası', 'Gece Yarısı', 'Kızgın Buhar',
    'Nemli Taş', 'Yan Esinti', 'Uçan Tohum', 'Sarmaşık Kapı', 'Cam Kubbe', 'Kök Dolambacı', 'Çiy Damlası', 'Kayıp Bahçe', 'Kırmızı Çizgi', 'Mantar Rafı', 'Sis Perdesi', 'Eğrelti Kuyusu', 'Yaprak Fırtınası', 'Zehirli Çiçek', 'Eski Ağaç', 'Spor Sisi',
    'Kırağı', 'Ağlayan Tavan', 'Buz Dişi', 'Kuzey Işığı', 'Donmuş Vana', 'Cam Orman', 'Mavi Sessizlik', 'Çatlak Zemin', 'Kar Körlüğü', 'Derin Silo', 'Soğuk Demir', 'Kristal Geçit', 'Ayaz Vakti', 'Buzul Kalbi', 'Beyaz Nefes', 'Buzul Tipisi',
    'İlk Gök Gürültüsü', 'Mıknatıs Alanı', 'Gerilim Hattı', 'Bakır Yağmuru', 'Kızıl Bulut', 'Ters Akım', 'Paratoner', 'Kopuk Tel', 'Yük Boşalması', 'Fırtınanın Gözü', 'İyon Kokusu', 'Bobin Kulesi', 'Kırmızı Şafak', 'Şimşek Aralığı', 'Son Sigorta', 'Fırtına Arkı',
    'Altın Eşik', 'Yüzen Tapınak', 'Güneş Saati', 'İnce Hava', 'Sütunlar Arası', 'Işık Merdiveni', 'Unutulmuş Tanrılar', 'Taç Yaprağı', 'Bulut Üstü', 'Kutsal Çark', 'Öğle Vakti', 'Gölgesiz Yer', 'Bin Basamak', 'Son Kapı', 'Zirvenin Eşiği', 'Güneş Patlaması'
  ];

  /* ---- Atölye ---- */
  H.SHIELD_PACK_COST = 8;
  H.SHIELD_PACK_MAX = 9;
  H.UPGRADES = {
    magnet:  { name: 'Kehribar Mıknatısı', desc: 'Parçaları daha uzaktan çeker', unit: ' px', values: [68, 96, 126, 158, 192, 228], costs: [6, 14, 24, 38, 56] },
    reactor: { name: 'Kalkan Reaktörü', desc: 'Kalkan hızlı dolar, daha uzun korur', unit: '×', values: [1, 1.25, 1.5, 1.8, 2.15, 2.5], costs: [8, 16, 28, 44, 64] },
    turbo:   { name: 'Turbo Enjektörü', desc: 'Turbo halkası daha uzun sürer', unit: ' sn', values: [0.58, 0.70, 0.82, 0.94, 1.08, 1.24], costs: [8, 18, 30, 48, 70] },
    alchemy: { name: 'Kehribar Çarpanı', desc: 'Parça ve sandık değerini artırır', unit: '×', values: [1, 1.1, 1.2, 1.32, 1.45, 1.6], costs: [10, 20, 34, 52, 76] }
  };
  H.UPGRADE_KEYS = ['magnet', 'reactor', 'turbo', 'alchemy'];

  /* ---- Karakterler ---- */
  H.CHARACTERS = [
    { id: 'diver', name: 'Fener Dalgıcı', line: 'Kuyunun dibinden ışığa çıkan ilk kişi.', amber: 0, stars: 0, scarf: ['#d8322a', '#7d1016'], jet: ['#fff0c4', '#ff9a3a', '#d8401a'], glow: '#ffbe6a' },
    { id: 'hawk', name: 'Kızıl Şahin', line: 'Her sıçrayışta çelik kanatlarını açar.', amber: 25, stars: 12, scarf: ['#f2b65a', '#8e2a14'], jet: ['#fff0d0', '#ff6a3a', '#c01c1c'], glow: '#ff9668' },
    { id: 'automaton', name: 'Saatçi Otomatı', line: 'Bin yıldır kurulu, hiç geç kalmadı.', amber: 50, stars: 35, scarf: ['#2c8f7c', '#0f3f3c'], jet: ['#eafff0', '#6ae0b0', '#1f8a78'], glow: '#8af0c4' },
    { id: 'knight', name: 'Buzul Şövalyesi', line: 'Zırhı erimeyen buzdan dövüldü.', amber: 90, stars: 75, scarf: ['#e8f4ff', '#5a86b8'], jet: ['#f0fbff', '#6ac4ff', '#2a62d8'], glow: '#a4dcff' },
    { id: 'sovereign', name: 'Güneş İmparatoru', line: 'Tacı söndüğünde gün batar.', amber: 145, stars: 140, scarf: ['#fff0b0', '#f2a53a'], jet: ['#fffbe8', '#ffd86a', '#ff9a2a'], glow: '#ffe49a' }
  ];

  /* ---- Zirve Görevleri ---- */
  H.QUESTS = [
    { k: 'shards', n: 18, r: 2, t: '18 Kehribar parçası topla' },
    { k: 'levels', n: 1, r: 2, t: '1 bölüm tamamla' },
    { k: 'chests', n: 2, r: 3, t: '2 hazine sandığı kır' },
    { k: 'flawless', n: 1, r: 4, t: '1 bölümü hasarsız bitir' },
    { k: 'endless', n: 100, r: 3, t: 'Sonsuz İrtifa’da 100 m aş', best: true },
    { k: 'shards', n: 36, r: 3, t: '36 Kehribar parçası topla' },
    { k: 'levels', n: 3, r: 4, t: '3 bölüm tamamla' },
    { k: 'chests', n: 4, r: 4, t: '4 hazine sandığı kır' },
    { k: 'flawless', n: 2, r: 5, t: '2 bölümü hasarsız bitir' },
    { k: 'endless', n: 180, r: 4, t: 'Sonsuz İrtifa’da 180 m aş', best: true }
  ];

  H.QUALITY = {
    high: { name: 'YÜKSEK', maxDpr: 1.75, ambient: 34, msaa: 4, bloom: true, lights: 6 },
    balanced: { name: 'DENGELİ', maxDpr: 1.45, ambient: 28, msaa: 4, bloom: true, lights: 5 },
    fps: { name: 'MAX FPS', maxDpr: 1.10, ambient: 16, msaa: 2, bloom: false, lights: 3 }
  };

  /* ---- Ortak matematik ---- */
  H.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  H.lerp = (a, b, t) => a + (b - a) * t;
  H.smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  H.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  H.hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  H.mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  H.mulberry32 = function (a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };

  /* Bölüm ödülü tek yerde hesaplanır: oyun ve ekonomi denetimi aynı kodu kullanır. */
  H.stageReward = function (levelNum, stars, firstClear, amberEarned, alreadyPaid) {
    const run = Math.max(0, Math.min(4, amberEarned | 0) - (alreadyPaid | 0));
    const stage = firstClear ? (levelNum >= 49 ? 4 : 3) : 1;
    const ace = stars === 3 ? 2 : stars === 2 ? 1 : 0;
    const total = Math.min(Math.max(0, 10 - (alreadyPaid | 0)), run + stage + ace);
    return { run, stage, ace, total };
  };
})(typeof window !== 'undefined' ? window : globalThis);
