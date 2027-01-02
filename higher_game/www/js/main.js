/* Oyun akışı: ekranlar, girdi, sabit adımlı döngü, ekonomi ve yaşam döngüsü. */
(function (g) {
  'use strict';
  const H = g.H, S = H.storage, A = H.audio, doc = document, $ = (id) => doc.getElementById(id), { clamp, lerp } = H;
  const app = $('app'), root = doc.documentElement, STEP = 1 / 120;
  const use = (id, c) => '<svg' + (c ? ' class="' + c + '"' : '') + '><use href="#i-' + id + '"/></svg>', GEM = use('gem'), GEMD = use('gemd');
  let R = null, D = S.load();

  /* ================= Durum ================= */
  let screen = '', back = 'title', world = null, titleW = null, menuBiome = 0, seeHero = D.character, gTab = 'up';
  let raf = 0, lastT = 0, acc = 0, alpha = 1, hidden = false, dirty = true, frameNo = 0;
  let num = 1, endless = false, deadT = 0, winInfo = null, usedPack = false, prevProg = 0, prevEnd = 0, plays = 0;
  const timers = []; /* oyun zamanıyla çalışır; arka planda kendiliğinden durur */
  const later = (t, fn, tag) => timers.push({ t, fn, tag: tag || 'ui' });
  const clearTimers = (tag) => { for (let i = timers.length - 1; i >= 0; i--) if (!tag || timers[i].tag === tag) timers.splice(i, 1); };

  /* ================= Yerleşim ================= */
  function layout() {
    const W = g.innerWidth, Hh = g.innerHeight; if (!W || !Hh) return; const w = Math.min(W, Math.round(Hh * 0.64)); app.style.width = w + 'px'; root.style.fontSize = (w / 26.25) + 'px';
    app.classList.toggle('short', Hh / w < 1.86); if (R) { R.resize(); if (world) world.viewH = R.viewH; if (titleW) titleW.viewH = R.viewH; if (screen === 'map') { mapW.viewH = R.viewH; fillMap(); } } dirty = true;
  }

  /* ================= Ekranlar ================= */
  const MENU = { title: 1, map: 1, hangar: 1, settings: 1 };
  function show(n) {
    const was = screen; screen = n; const hudOn = n === 'play' || n === 'paused';
    for (const s of ['title', 'map', 'hangar', 'settings', 'play', 'paused', 'dead', 'win']) $('s-' + s).classList.toggle('on', s === n || (s === 'play' && hudOn));
    dirty = true; A.setMode(n === 'play' ? 'play' : n === 'paused' || n === 'dead' ? 'duck' : n === 'win' ? 'duck' : 'menu');
    if (MENU[n] && !MENU[was]) enterMenu(); if (was === 'map' && n !== 'map' && MENU[n]) leaveMap(); if (n === 'title') fillTitle(); if (n === 'map') fillMap(); if (n === 'hangar') fillHangar(); if (n === 'settings') fillSettings();
    if (n !== 'play') input.clear();
  }
  function cut(fn) { const f = $('fade'); f.classList.add('on'); void f.offsetWidth; fn(); g.requestAnimationFrame(() => g.requestAnimationFrame(() => f.classList.remove('on'))); }
  function enterMenu() {
    world = null; clearTimers(); hidePops(); const b = nextLevel() <= 96 ? H.createLevel(nextLevel()).biome : 5; menuBiome = b; R.clearLevel(); R.level = null; R.biomeAt = () => menuBiome; R.setBiome(b, true); A.setBiome(b);
    if (!titleW) { titleW = new H.World({ ents: [], shards: [], bands: [], goalY: -1e9, biome: b, seed: 7 }, { title: true, viewH: R.viewH }); for (let i = 0; i < 240; i++) titleW.step(STEP); } acc = 0;
  }
  function setMenuBiome(b) { if (b === menuBiome) return; menuBiome = b; R.setBiome(b, true); dirty = true; }
  function goBack() {
    if (screen === 'title') return 'exit'; A.sfx('ui'); if (screen === 'map' && $('mSheet').classList.contains('on')) { closeCard(); return 'ok'; }
    if (screen === 'play') pause(); else if (screen === 'paused') resume(); else if (screen === 'dead' || screen === 'win') cut(() => show('title')); else show('title'); return 'ok';
  }

  /* ================= Metinler ================= */
  const nextLevel = () => Math.min(96, D.unlocked), biomeOf = (n) => Math.floor((n - 1) / 16);
  const set = (el, v) => { if (el.textContent !== String(v)) el.textContent = v; };
  function amberAll() { doc.querySelectorAll('.amber').forEach((e) => set(e, D.amber)); }
  function toggles() { doc.querySelectorAll('[data-t]').forEach((e) => e.classList.toggle('off', !D.settings[e.dataset.t])); }

  function fillTitle() {
    seeHero = D.character; const n = nextLevel(), b = biomeOf(n), B = H.BIOMES[b], done = D.stars[96]; setMenuBiome(b); root.style.setProperty('--acc', B.accent); set($('tStars'), S.totalStars()); amberAll(); toggles();
    set($('tWorld'), 'Dünya ' + B.roman + ' · ' + trCase(B.name)); set($('tGo'), D.unlocked > 1 ? 'DEVAM ET' : 'TIRMANIŞA BAŞLA'); set($('tGoSub'), done ? '96 bölüm tamam. Yıldızları topla' : 'Bölüm ' + n + ' · ' + H.LEVEL_NAMES[n - 1]);
    set($('tBest'), D.bestEndless ? 'Rekor ' + D.bestEndless + ' m' : ''); $('dForge').classList.toggle('dot', S.canUpgradeAny());
    let q = null; for (const a of D.quests.active) { const d = H.QUESTS[a.i], k = a.p / d.n; if (!q || k > q.k) q = { a, d, k }; } const e = $('tQuest'); set(e.querySelector('span'), q.d.t); e.querySelector('i').style.transform = 'scaleX(' + clamp(q.k, 0, 1) + ')'; e.querySelector('b').innerHTML = '+' + q.d.r + GEM;
  }
  const trCase = (s) => s.toLocaleLowerCase('tr').replace(/(^|\s)(\S)/g, (m, a, c) => a + c.toLocaleUpperCase('tr'));

  /* ================= Kule haritası: kuyunun kendisi, bölümler duvardaki fenerler ================= */
  const WH = 2600, TOP = 15600 + 190, tower = $('mTower'); let nodes = null, mapW = null, mapB = -1, mapK = 1, mapTop = -1, mapRest = 0;
  function buildNodes() {
    const cur = nextLevel(); nodes = []; for (let n = 1; n <= 96; n++) { const w = biomeOf(n), i = (n - 1) % 16, base = -w * WH, mode = H.LEVEL_MODE[n - 1], final = i === 15, side = !!mode && !final; nodes.push({ n, mode, final, side, x: final ? 210 : side ? (i % 2 ? 352 : 68) : Math.round(210 + Math.sin(i * 1.15 + w) * 88), y: base - (final ? 2356 : 222 + i * 134), gate: base - 2230, lit: !!D.stars[n] || n === cur, now: n === cur, open: S.isUnlocked(n) }); }
  }
  const starRow = (s) => '<span>' + [1, 2, 3].map((k) => use('star', k <= s ? 'y' : '')).join('') + '</span>';
  function fillMap(at) {
    buildNodes(); closeCard(); set($('mStars'), S.totalStars()); mapK = app.clientWidth / 420; const Y = (y) => ((y + TOP) * mapK).toFixed(1) + 'px';
    let h = ''; H.BIOMES.forEach((B, w) => { let st = 0; for (let i = 1; i <= 16; i++) st += D.stars[w * 16 + i] || 0; h += '<div class="pq" style="top:' + Y(-w * WH - 64) + '"><small>Dünya ' + B.roman + '</small><h3>' + trCase(B.name) + '</h3><p>' + st + '/48 yıldız</p></div>'; });
    for (const d of nodes) { const m = H.MODES[d.mode]; h += '<button class="nd' + (d.open ? '' : ' lk') + (d.final ? ' fin' : '') + (d.now ? ' now' : '') + '" style="left:' + (d.x * mapK).toFixed(1) + 'px;top:' + Y(d.y) + '" data-a="node" data-v="' + d.n + '" aria-label="Bölüm ' + d.n + ' ' + H.LEVEL_NAMES[d.n - 1] + '"><b>' + (d.final ? H.LEVEL_NAMES[d.n - 1] : d.n) + '</b>' + (d.open ? starRow(D.stars[d.n] || 0) : '<span>' + use('lock') + '</span>') + (m ? '<em>' + use(m.icon) + m.tag + '</em>' : '') + '</button>'; }
    $('mNodes').innerHTML = h; $('mNodes').style.height = ((TOP + 230) * mapK).toFixed(0) + 'px';
    if (!mapW) { mapW = new H.World({ endless: true, ents: [], shards: [], bands: [], phases: [], goalY: -Infinity, biome: 0, seed: 7 }, { viewH: R.viewH }); mapW.state = 'map'; }
    const c = nodes[nextLevel() - 1]; mapW.mx = c.x + (c.x > 210 ? -52 : 52); mapW.my = c.y - 4; mapW.viewH = R.viewH; for (let i = 0; i < 40; i++) mapW.step(STEP);
    for (const q of mapW.scarf) { q.x = q.px = mapW.pl.x; q.y = q.py = mapW.pl.y; }
    R.biomeAt = (y) => clamp(Math.floor(-y / WH), 0, 5); mapB = -1; mapTop = -1; goNode(at || nextLevel()); mapTick();
  }
  function goNode(n) { const d = nodes[n - 1]; tower.scrollTop = (d.y + TOP) * mapK - app.clientHeight * 0.56; }
  function leaveMap() { closeCard(); const b = biomeOf(nextLevel()); R.biomeAt = () => menuBiome; menuBiome = b; R.setBiome(b, true); }
  /* kaydırma konumu → kamera */
  function mapTick() {
    const st = tower.scrollTop, top = st / mapK - TOP, mid = top + R.viewH * 0.52, b = clamp(Math.floor(-mid / WH), 0, 5), moved = Math.abs(st - mapTop) > 0.4; mapTop = st; const c = mapW.cam; c.x = c.px = 0; c.y = c.py = top; c.off = 0;
    if (b !== mapB) { const r = R.res[b]; if (mapB < 0 || (r && r.ready)) { R.setBiome(b, mapB < 0); mapB = b; menuBiome = b; } const B = H.BIOMES[b]; root.style.setProperty('--acc', B.accent); set($('mW'), 'Dünya ' + B.roman); set($('mName'), trCase(B.name)); $('mTabs').innerHTML = H.BIOMES.map((q, i) => '<button data-a="mtab" data-v="' + i + '" class="' + (i === b ? 'on' : '') + (S.isUnlocked(i * 16 + 1) ? '' : ' lk') + '">' + q.roman + '</button>').join(''); }
    const d = nodes[nextLevel() - 1]; $('mHere').classList.toggle('on', Math.abs(d.y - mid) > R.viewH * 0.62); return moved;
  }
  function openCard(n) {
    const B = H.BIOMES[biomeOf(n)], name = H.LEVEL_NAMES[n - 1], m = H.MODES[H.LEVEL_MODE[n - 1]], b = D.best[n], s = D.stars[n] || 0, mk = s === 3 ? 7 : b ? b.m : s ? 1 : 0, tot = H.createLevel(n).shardTotal;
    set($('lNo'), 'Bölüm ' + n + ' · ' + trCase(B.name)); set($('lName'), name); set($('lIdea'), H.DESIGN[n - 1][1]); const t = $('lTag'); t.classList.toggle('on', !!m); if (m) { t.querySelector('use').setAttribute('href', '#i-' + m.icon); set(t.querySelector('b'), m.name); }
    $('lCrit').innerHTML = [['Zirveye ulaş', 1], [Math.ceil(tot * 0.65) + ' kehribar topla', 2], ['Hiç hasar alma', 4]].map((c) => '<li class="' + (mk & c[1] ? 'y' : '') + '">' + use('star') + c[0] + '</li>').join('');
    const p = D.bestProg[n] || 0; set($('lBest'), b ? 'En iyi: ' + b.t.toFixed(1).replace('.', ',') + ' sn · ' + b.s + '/' + tot + ' kehribar' : s ? 'Tamamlandı' : p > 0.02 ? 'Şimdiye kadar: yolun %' + Math.floor(p * 100) + '’i' : 'Henüz denenmedi'); $('lGo').dataset.v = n; $('mSheet').classList.add('on');
  }
  function closeCard() { $('mSheet').classList.remove('on'); }

  const por = {};
  function fillHangar() {
    amberAll(); root.style.setProperty('--acc', H.BIOMES[menuBiome].accent); $('gTabs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === gTab)); const ch = H.CHARACTERS.find((c) => c.id === seeHero); set($('cName'), ch.name); set($('cLine'), ch.line);
    let h = ''; const body = $('gBody'), sc = body.scrollTop;
    if (gTab === 'up') {
      const full = D.shieldPacks >= H.SHIELD_PACK_MAX; h += '<div class="item"><div class="ic">' + use('shield') + '</div><div class="tx"><b>Başlangıç Kalkanı · ' + D.shieldPacks + '/' + H.SHIELD_PACK_MAX + '</b><p>Koşuya kalkanla başla</p><button class="auto' + (D.autoShield ? ' y' : '') + '" data-a="auto">OTO: ' + (D.autoShield ? 'AÇIK' : 'KAPALI') + '</button></div><button class="buy" data-a="buyShield"' + (full || D.amber < H.SHIELD_PACK_COST ? ' disabled' : '') + '>' + (full ? 'DOLU' : 'AL · ' + H.SHIELD_PACK_COST + (D.amber < H.SHIELD_PACK_COST ? GEM : GEMD)) + '</button></div>';
      for (const k of H.UPGRADE_KEYS) { const U = H.UPGRADES[k], l = D.upgrades[k], c = S.upgradeCost(k), f = (v) => (k === 'magnet' ? v : v.toFixed(2).replace('.', ',')) + U.unit; h += '<div class="item"><div class="ic">' + use(k) + '</div><div class="tx"><b>' + U.name + '</b><p>' + (c === null ? 'En üst seviye · ' + f(U.values[l]) : f(U.values[l]) + ' → ' + f(U.values[l + 1])) + '</p><div class="pips">' + [0, 1, 2, 3, 4].map((i) => '<i class="' + (i < l ? 'y' : '') + '"></i>').join('') + '</div></div><button class="buy" data-a="upgrade" data-v="' + k + '"' + (c === null || c > D.amber ? ' disabled' : '') + '>' + (c === null ? 'TAM' : c + (c > D.amber ? GEM : GEMD)) + '</button></div>'; }
      h += '<p class="sub">ZİRVE GÖREVLERİ</p>'; for (const a of D.quests.active) { const d = H.QUESTS[a.i]; h += '<div class="quest" style="margin-top:.5rem">' + use('scroll') + '<div><span>' + d.t + ' · ' + Math.min(a.p, d.n) + '/' + d.n + '</span><u><i style="transform:scaleX(' + clamp(a.p / d.n, 0, 1) + ')"></i></u></div><b>+' + d.r + GEM + '</b></div>'; }
    } else for (const c of H.CHARACTERS) {
      if (!por[c.id]) por[c.id] = R.portrait(c.id, 176); const own = S.owns(c), sel = D.character === c.id;
      h += '<div class="chr' + (seeHero === c.id ? ' see' : '') + '" data-a="see" data-v="' + c.id + '"><div class="por"><img alt="" src="' + por[c.id] + '"></div><div class="tx"><b>' + c.name + '</b><p>' + (own ? c.line : 'Ya da ' + c.stars + ' yıldızla ücretsiz (' + S.totalStars() + '/' + c.stars + ')') + '</p></div>' + (own ? '<button class="buy sel" data-a="wear" data-v="' + c.id + '">' + (sel ? use('check') : 'SEÇ') + '</button>' : '<button class="buy" data-a="buyChar" data-v="' + c.id + '"' + (D.amber < c.amber ? ' disabled' : '') + '>' + c.amber + (D.amber < c.amber ? GEM : GEMD) + '</button>') + '</div>';
    }
    body.innerHTML = h; body.scrollTop = sc;
  }

  function fillSettings() {
    const s = D.settings; root.style.setProperty('--acc', H.BIOMES[menuBiome].accent); const v = Math.round(s.volume * 100); $('vol').value = v; $('vol').style.setProperty('--v', v + '%'); set($('volV'), '%' + v);
    doc.querySelectorAll('.tg').forEach((e) => { const on = e.dataset.k === 'freeRoam' ? D.freeRoam : s[e.dataset.k]; e.classList.toggle('y', !!on); e.setAttribute('aria-pressed', !!on); }); $('qSeg').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === s.quality));
    const t = D.stats, km = t.metres >= 1000 ? (t.metres / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(t.metres) + ' m'; $('stats').innerHTML = [[km, 'tırmanış'], [t.wins, 'zirve'], [t.deaths, 'düşüş'], [t.shards, 'parça']].map((q) => '<div><b>' + q[0] + '</b><span>' + q[1] + '</span></div>').join(''); disarm();
  }
  let armed = 0; function disarm() { armed = 0; const b = $('bReset'); b.classList.remove('arm'); set(b, 'İLERLEMEYİ SIFIRLA'); }

  /* ================= Koşu ================= */
  let recY = 0, recHit = false; /* önceki en iyi yükseklik çizgisi */
  const hud = { sh: -1, alt: -1, m: -1, t: -1 }, seenCine = {};
  function start(n, opt) {
    opt = opt || {}; endless = n === 0; num = n; clearTimers(); hidePops(); winInfo = null; plays++;
    const lv = endless ? H.createEndlessLevel() : H.createLevel(n); usedPack = false; if ((opt.shield || D.autoShield) && D.shieldPacks > 0) { D.shieldPacks--; usedPack = true; S.save(); }
    world = new H.World(lv, { emit, viewH: R.viewH, shield: usedPack, up: { magnet: S.upgradeValue('magnet'), reactor: S.upgradeValue('reactor'), reactorLv: D.upgrades.reactor, turbo: S.upgradeValue('turbo'), turboLv: D.upgrades.turbo, alchemy: S.upgradeValue('alchemy') } });
    if (endless) R.loadAll(); R.setLevel(lv, n); acc = 0; prevProg = D.bestProg[n] || 0; prevEnd = D.bestEndless; recHit = false; recY = endless ? (prevEnd > 30 ? -prevEnd * H.PX_PER_M : 0) : prevProg > 0.06 && prevProg < 0.97 ? lv.goalY * prevProg : 0; A.setBiome(lv.biome); A.restart(); root.style.setProperty('--acc', H.BIOMES[lv.biome].accent);
    app.classList.toggle('endless', endless); set($('hNum'), endless ? 'SONSUZ İRTİFA' : 'BÖLÜM ' + n); set($('hName'), endless ? H.BIOMES[lv.biome].short : H.LEVEL_NAMES[n - 1]); set($('hTotal'), endless ? '' : '/' + lv.shardTotal);
    hud.sh = hud.alt = hud.m = hud.t = -1; const be = $('gBest'); be.style.display = !endless && prevProg > 0.03 && prevProg < 1 ? 'block' : 'none'; be.style.left = prevProg * 100 + '%';
    $('gCps').innerHTML = endless ? '' : lv.ents.filter((e) => e.t === 'checkpoint').map((e) => '<i style="left:' + (e.y / lv.goalY * 100).toFixed(1) + '%"></i>').join(''); $('hTime').classList.toggle('on', !!lv.raceT); $('hTime').classList.remove('low'); $('hRods').innerHTML = world.rodN ? Array(world.rodN + 1).join(use('rod')) : '';
    const kind = lv.boss || lv.mode; if (kind && !seenCine[n]) { seenCine[n] = 1; cineCard(lv, kind); world.startIntro(kind); } else { cineOff(); readyCard(lv, false); } show('play'); hudTick();
  }
  function cineCard(lv, kind) { const m = H.MODES[lv.boss ? 'boss' : lv.mode]; waitUi(false); app.classList.add('cining'); set($('cTag'), lv.boss ? 'FİNAL · ' + H.BIOMES[lv.biome].name : m.name.toLocaleUpperCase('tr')); set($('cTitle'), lv.boss ? H.BOSS[kind].name : lv.name); set($('cIdea'), lv.boss ? lv.idea : m.rule); $('cIcon').firstChild.setAttribute('href', '#i-' + m.icon); const c = $('cine'); c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); A.sfx('cine'); }
  function cineOff() { $('cine').classList.remove('on'); app.classList.remove('cining'); }
  function readyCard(lv, cp) {
    const B = H.BIOMES[world.biome]; set($('rWorld'), cp ? 'KONTROL NOKTASI' : endless ? (D.bestEndless ? 'REKORUN ' + D.bestEndless + ' M' : 'ZİRVESİ YOK') : lv.isBoss ? 'FİNAL · ' + B.name : lv.mode ? H.MODES[lv.mode].name.toLocaleUpperCase('tr') : B.name); set($('rTitle'), endless ? 'Sonsuz İrtifa' : cp ? 'Buradan Devam' : H.LEVEL_NAMES[num - 1]); set($('rIdea'), endless || cp ? '' : lv.idea); { const m = !endless && H.MODES[lv.boss ? 'boss' : lv.mode]; $('rIcon').firstChild.setAttribute('href', '#i-' + (m ? m.icon : 'gem')); $('rIcon').setAttribute('class', m ? 'mod' : ''); }
    let it = null; if (!cp && lv.intro && H.TYPE_NAMES[lv.intro] && (D.seenTypes[lv.intro] || 0) < 3) it = H.TYPE_NAMES[lv.intro]; $('rIntro').classList.toggle('on', !!it); if (it) { set($('rIntro').querySelector('b'), trCase(it[0])); set($('rIntro').querySelector('p'), it[1]); if (!cp) { D.seenTypes[lv.intro] = (D.seenTypes[lv.intro] || 0) + 1; S.save(); } }
    $('rZones').classList.toggle('on', !cp && (!D.tutorial || (num === 1 && !D.stars[1]))); set($('rTap'), cp ? 'Dokun, devam et' : 'Dokun ve yüksel'); waitUi(true);
  }
  function waitUi(on) { $('ready').classList.toggle('on', on); app.classList.toggle('waiting', on); }
  function retry(shield) {
    if (world && world.state !== 'dead') return; if (world.checkpoint && !endless) { hidePops(); clearTimers(); world.respawn(); if (shield || D.autoShield) { if (D.shieldPacks > 0) { D.shieldPacks--; world.shield = true; S.save(); } } readyCard(world.level, true); acc = 0; show('play'); return; }
    cut(() => start(num, { shield }));
  }
  function pause() { if (screen !== 'play') return; if (world.state === 'intro') world.skipIntro(); if (world.state === 'dying' || world.state === 'win') return; set($('pLv'), endless ? 'Sonsuz İrtifa' : 'Bölüm ' + num + ' · ' + H.LEVEL_NAMES[num - 1]); world.release(); toggles(); show('paused'); }
  function resume() { if (screen !== 'paused') return; acc = 0; show('play'); }
  function pay(n) { D.amber += n; }
  /* Koşudan çıkarken toplanan kehribar kaybolmaz (en çok 5). */
  function settle() { if (!world || world.state === 'win') return 0; const n = Math.max(0, Math.min(5, world.amberEarned | 0) - world.amberPaid); world.amberPaid += n; pay(n); bank(); return n; }
  function bank() { const w = world; if (!w) return; const m = w.metres - (w._m || 0), t = w.runTime - (w._t || 0); w._m = w.metres; w._t = w.runTime; D.stats.metres += Math.max(0, m); D.stats.time += t; if (endless) { if (w.metres > D.bestEndless) D.bestEndless = w.metres; quest('endless', w.metres); } else { const p = w.progress > 0 ? clamp(w.best / -w.level.goalY, 0, 1) : 0; if (p > (D.bestProg[num] || 0)) D.bestProg[num] = Math.round(p * 1000) / 1000; } S.save(); }
  function quest(k, n) { const d = S.questProgress(k, n); for (const q of d) { toast('GÖREV TAMAMLANDI · +' + q.r); A.sfx('quest'); } }

  const CAUSE = { beam: 'Kirişin parlayan kenarına çarptın.', spike: 'Dikene değdin.', wspike: 'Duvar dikenine değdin.', saw: 'Testere yakaladı.', pendulum: 'Gürz seni savurdu.', spinner: 'Pervaneye girdin.', laser: 'Ark lazeri ateşlendi.', flame: 'Alevin içinde kaldın.', icicle: 'Buz sarkıtı düştü.', mine: 'Plazma mayınına değdin.', repulsor: 'Manyetik çekirdeğe değdin.', crusher: 'Pres kapandı.', rocket: 'Roket isabet etti.', pursuit: 'Magma seni yuttu.', ray: 'Işık koluna değdin.', gear: 'Çarkın dişine takıldın.', bolt: 'Yıldırım çarptı.', vine: 'Sarmaşık seni yakaladı.', slab: 'Buz kütlesi üstüne indi.', time: 'Süre doldu.' };
  function onDead() {
    const w = world, got = settle(); D.stats.deaths++; S.save(); const p = clamp(w.best / -w.level.goalY, 0, 1), m = w.metres, rec = endless ? m > prevEnd && prevEnd > 0 : p > prevProg && prevProg > 0;
    set($('dTitle'), w.checkpoint && !endless ? 'Kontrol Noktası Hazır' : !endless && p > 0.8 ? 'Zirveye Ramak Kaldı' : rec ? 'Yeni Kişisel Rekor' : 'Motor Kesildi'); set($('dCause'), w.cause === 'pursuit' && w.pursuitK === 'vine' ? CAUSE.vine : CAUSE[w.cause] || 'Motor sustu.'); set($('dLv'), endless ? 'Sonsuz İrtifa' : 'Bölüm ' + num + ' · ' + H.LEVEL_NAMES[num - 1]);
    const ref = endless ? Math.max(prevEnd, m, 1) : 1, k = endless ? m / ref : p; const bar = $('dBar'); bar.style.transition = 'none'; bar.style.transform = 'scaleX(0)'; void bar.offsetWidth; bar.style.transition = ''; later(0.12, () => { bar.style.transform = 'scaleX(' + k + ')'; }); set($('dPct'), endless ? m + ' m' : '%' + Math.floor(p * 100)); const db = $('dBest'), bk = endless ? prevEnd / ref : prevProg; db.style.left = clamp(bk, 0, 0.995) * 100 + '%'; db.style.display = bk > 0.02 ? 'block' : 'none';
    set($('dGot'), '+' + got); set($('dSh'), w.shards); set($('dTot'), D.amber); set($('dGo'), w.checkpoint && !endless ? 'DEVAM ET' : 'ANINDA TEKRAR'); set($('dGoSub'), w.checkpoint && !endless ? 'Kontrol noktasından' : ''); const sb = $('dShield'); sb.style.display = D.shieldPacks > 0 && !D.autoShield ? '' : 'none'; set(sb.querySelector('span'), 'KALKANLA TEKRAR BAŞLA · ' + D.shieldPacks); $('dForge2').classList.toggle('glow', S.canUpgradeAny());
    waitUi(false); deadT = 0; prevProg = Math.max(prevProg, p); prevEnd = Math.max(prevEnd, m); show('dead');
  }
  function onWin() {
    const w = world, lv = w.level, clean = w.shieldBreaks === 0 && w.checkpointDeaths === 0, rich = w.shards >= lv.shardTotal * 0.65, st = 1 + (rich ? 1 : 0) + (clean ? 1 : 0), first = !D.stars[num], rw = H.stageReward(num, st, first, w.amberEarned, w.amberPaid);
    { const b = D.best[num], t = Math.round(w.runTime * 10) / 10, m = 1 | (rich ? 2 : 0) | (clean ? 4 : 0); D.best[num] = { t: b ? Math.min(b.t, t) : t, s: b ? Math.max(b.s, w.shards) : w.shards, m: b && st < (D.stars[num] || 0) ? b.m : m }; }
    pay(rw.total); if (st > (D.stars[num] || 0)) D.stars[num] = st; if (num >= D.unlocked && num < 96) D.unlocked = num + 1; D.stats.wins++; D.tutorial = true; D.bestProg[num] = 1; bank(); quest('levels', 1); if (clean) quest('flawless', 1); S.save(); winInfo = { st, rich, clean, rw, first }; input.clear(); later(1.15, winCard, 'run');
  }
  function winCard() {
    const { st, rich, clean, rw } = winInfo, w = world; set($('wLv'), 'Bölüm ' + num + ' · ' + H.LEVEL_NAMES[num - 1]); set($('wTitle'), num === 96 ? 'Güneşe Ulaştın' : w.level.isBoss ? 'Dünya Tamamlandı' : st === 3 ? 'Kusursuz Tırmanış' : 'Zirve Aşıldı');
    const sv = $('wStars').children; for (let i = 0; i < 3; i++) sv[i].classList.remove('y'); $('wCrit').innerHTML = [['Tamamla', 1], [w.shards + '/' + w.level.shardTotal + ' parça', rich], ['Hasarsız', clean]].map((c) => '<li class="' + (c[1] ? 'y' : '') + '">' + use('check') + c[0] + '</li>').join('');
    set($('wCoin'), 0); $('wCoin').parentNode.classList.add('spin'); set($('wBrk'), ''); set($('wNext'), num === 96 ? 'SONSUZ İRTİFA' : 'SONRAKİ BÖLÜM'); set($('wNextSub'), num === 96 ? '' : 'Bölüm ' + (num + 1) + ' · ' + H.LEVEL_NAMES[num]); $('wForge').classList.toggle('glow', S.canUpgradeAny()); show('win');
    let t = 0.32; for (let i = 0; i < st; i++) { later(t, () => { sv[i].classList.add('y'); A.sfx('star', i); w.shake(5); }); t += i === 0 ? 0.19 : 0.32; } t += 0.22;
    const n = Math.min(14, Math.max(1, rw.total)); for (let i = 1; i <= n; i++) later(t + i * 0.055, () => { set($('wCoin'), Math.round(rw.total * i / n)); A.sfx('coin', i); }); later(t + n * 0.055 + 0.1, () => { $('wCoin').parentNode.classList.remove('spin'); set($('wBrk'), 'Koşu ' + rw.run + ' + bölüm ' + rw.stage + (rw.ace ? ' + yıldız ' + rw.ace : '')); });
  }

  /* ================= Olaylar ================= */
  const OWN = { near: 1, start: 1, surge: 1, kick: 1, apex: 1, glass: 1, glassBump: 1, bump: 1, turbo: 1, turboBreak: 1, shieldFull: 1, shieldBreak: 1, checkpoint: 1, rocketBoom: 1, laserWarn: 1, laserFire: 1, flameWarn: 1, flameFire: 1, crushWarn: 1, crushSlam: 1, icicleShake: 1, icicleDrop: 1, icicleBreak: 1, surgeWarn: 1, vineWarn: 1, vineHit: 1, boltWarn: 1, boltHit: 1, slabWarn: 1, gearTick: 1, rod: 1, tick: 1, chest: 1, die: 1, win: 1, firework: 1, land: 1 };
  function emit(t, a, b, c, d) {
    const pl = world ? world.pl : null; if (OWN[t]) A.sfx(t);
    switch (t) {
      case 'start': waitUi(false); break;
      case 'introEnd': cineOff(); readyCard(world.level, false); break;
      case 'boltHit': R.flash = Math.max(R.flash, 0.7); R.addShock(a || pl.x, pl.y, 0.5); break;
      case 'rod': R.flash = 1; R.addShock(pl.x, pl.y, 1.4); $('hRods').querySelectorAll('svg').forEach((e, i) => e.setAttribute('class', i < a ? 'y' : '')); if (a === b) { R.hitFlash = 1; R.hitCol = [1, 0.9, 0.95]; later(0.5, () => pop('FIRTINA DİNDİ!', 210, pl.y - 60, 'gold'), 'run'); } break;
      case 'checkpoint': $('gCps').querySelectorAll('i').forEach((e) => { if (parseFloat(e.style.left) / 100 <= world.progress + 0.03) e.className = 'y'; }); break;
      case 'flap': A.sfx('flap', { pan: a }); break;
      case 'wall': if (a > 0.35) A.sfx('wall'); break;
      case 'shard': A.sfx('shard', a); D.stats.shards++; hudBump($('hShard')); quest('shards', 1); break;
      case 'chest': D.stats.chests++; quest('chests', 1); R.addShock(pl.x, pl.y, 0.5); break;
      case 'rocketWarn': case 'rocketLock': case 'rocketFire': { const r = world.rockets[world.rockets.length - 1]; A.sfx(t, { pan: r ? r.side : 0 }); break; }
      case 'popup': pop(a, b, c, d); break;
      case 'glass': R.addShock(pl.x, pl.y, 0.7); break;
      case 'turbo': R.addShock(pl.x, pl.y, 1); break;
      case 'shieldBreak': R.addShock(pl.x, pl.y, 1); R.hitFlash = 0.7; R.hitCol = [1, 0.62, 0.3]; break;
      case 'die': R.addShock(pl.x, pl.y, 1.3); R.hitFlash = 1; R.hitCol = [1, 0.32, 0.2]; hidePops(); break;
      case 'dead': onDead(); break;
      case 'win': R.hitFlash = 0.8; R.hitCol = [1, 0.9, 0.65]; hidePops(); waitUi(false); onWin(); break;
      case 'biome': A.setBiome(a); R.setBiome(a); set($('hName'), H.BIOMES[a].short); root.style.setProperty('--acc', H.BIOMES[a].accent); toast(trCase(H.BIOMES[a].name), 1); break;
      case 'extend': R.addEntities(a, R.biomeAt); R.prune(pl.y); break;
    }
  }

  /* ================= HUD ================= */
  function hudBump(e) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
  const elS = $('hShards'), elA = $('gAlt'), elM = $('gMark'), elD = $('hMet').firstChild, elT = $('hTime');
  let altH = 0;
  function hudTick() {
    const w = world; if (recY && !recHit && w.state === 'play' && w.pl.y < recY) { recHit = true; pop('YENİ REKOR!', 210, w.pl.y - 26, 'gold'); A.sfx('record'); R.addShock(w.pl.x, w.pl.y, 0.6); } if (w.shards !== hud.sh) set(elS, hud.sh = w.shards); if (endless) { const m = w.metres; if (m !== hud.m) set(elD, hud.m = m); }
    const p = endless ? (w.best % 2200) / 2200 : w.progress; if (Math.abs(p - hud.alt) > 0.002) { hud.alt = p; elA.style.transform = 'scaleX(' + p.toFixed(3) + ')'; if (!altH || frameNo % 120 === 0) altH = elA.parentNode.clientWidth; elM.style.transform = 'translateX(' + (p * altH).toFixed(1) + 'px) rotate(45deg)'; }
    if (w.leftMax) { const t = Math.ceil(w.left * 10); if (t !== hud.t) { hud.t = t; set(elT.lastChild, (t / 10).toFixed(1).replace('.', ',')); elT.classList.toggle('low', w.left < 6 && w.state === 'play'); } }
  }
  /* yüzen yazılar: önceden ayrılmış düğümler */
  const pops = []; for (let i = 0; i < 8; i++) { const d = doc.createElement('div'); $('pops').appendChild(d); pops.push({ el: d, t: 9, x: 0, y: 0, w: 0 }); } let popI = 0;
  function pop(txt, x, y, cls) { let p = pops[popI = (popI + 1) % 8]; let ty = y - 34; for (let i = 0; i < 5; i++) { let hit = false; for (const q of pops) if (q !== p && q.t < 0.8) { const k = 1 - q.t / 1.05, qy = q.y - 44 * (1 - k * k * k); if (Math.abs(qy - ty) < 25) { ty = qy - 27; hit = true; } } if (!hit) break; } p.el.className = cls || (txt.indexOf('ZİRVE') === 0 ? 'blue' : 'gold'); p.el.innerHTML = txt.replace('◆', GEM); p.t = 0; p.x = clamp(x, 100, 320); p.y = ty; p.w = p.el.offsetWidth; }
  function hidePops() { for (const p of pops) { p.t = 9; p.el.style.opacity = 0; } }
  function popTick(dt) { for (const p of pops) if (p.t < 1.05) { p.t += dt; const k = p.t / 1.05, s = R.toScreen(p.x, p.y - 44 * (1 - Math.pow(1 - k, 3))), sc = p.t < 0.12 ? lerp(0.5, 1.12, p.t / 0.12) : p.t < 0.2 ? lerp(1.12, 1, (p.t - 0.12) / 0.08) : 1; p.el.style.transform = 'translate(' + (s[0] * app.clientWidth - p.w / 2).toFixed(1) + 'px,' + (s[1] * app.clientHeight).toFixed(1) + 'px) scale(' + sc.toFixed(3) + ')'; p.el.style.opacity = k > 1 ? 0 : k > 0.65 ? (1 - k) / 0.35 : 1; } }
  function toast(t, plain) { const d = doc.createElement('div'); d.className = 'toast'; d.innerHTML = t + (plain ? '' : GEM); const T = $('toasts'); while (T.children.length > 2) T.removeChild(T.firstChild); T.appendChild(d); later(3.1, () => { if (d.parentNode) d.parentNode.removeChild(d); }, 'toast'); }

  /* ================= Girdi ================= */
  const input = {
    pts: new Map(), keys: new Set(),
    zone(x) { const r = app.getBoundingClientRect(), n = (x - r.left) / r.width; return n < 0.38 ? -1 : n > 0.62 ? 1 : 0; },
    dir() { let l = false, r = false, c = false; const f = (z) => { if (z < 0) l = true; else if (z > 0) r = true; else c = true; }; this.pts.forEach(f); this.keys.forEach((k) => f(KEY[k])); return c || (l && r) ? 0 : l ? -1 : r ? 1 : null; },
    press() { if (screen === 'play' && world) world.tap(this.dir()); },
    change() { if (screen !== 'play' || !world) return; const d = this.dir(); if (d === null) world.release(); else if (world.hold !== null) world.setHold(d); },
    clear() { this.pts.clear(); this.keys.clear(); if (world) world.release(); }
  };
  const KEY = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1, Space: 0, KeyW: 0, ArrowUp: 0 };
  const T = $('touch');
  T.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); A.unlock(); input.pts.set(e.pointerId, input.zone(e.clientX)); try { T.setPointerCapture(e.pointerId); } catch (x) { /* eski WebView */ } input.press(); });
  T.addEventListener('pointermove', (e) => { if (!input.pts.has(e.pointerId)) return; const z = input.zone(e.clientX); if (z !== input.pts.get(e.pointerId)) { input.pts.set(e.pointerId, z); input.change(); } });
  const up = (e) => { if (input.pts.delete(e.pointerId)) input.change(); }; T.addEventListener('pointerup', up); T.addEventListener('pointercancel', up);
  doc.addEventListener('contextmenu', (e) => e.preventDefault());
  g.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { if (!e.repeat) { A.unlock(); goBack(); } return; } if (e.code === 'KeyR' && !e.repeat) { if (screen === 'dead') retry(); else if (screen === 'play' && world.state === 'play') { settle(); cut(() => start(num)); } return; }
    if (KEY[e.code] === undefined || (e.target && e.target.type === 'range')) return; if (screen === 'dead' && !e.repeat && deadT > 0.4 && KEY[e.code] === 0) { e.preventDefault(); retry(); return; } if (screen !== 'play') return; e.preventDefault(); if (e.repeat) return; A.unlock(); input.keys.add(e.code); input.press();
  });
  g.addEventListener('keyup', (e) => { if (input.keys.delete(e.code)) input.change(); });

  /* ================= Düğmeler ================= */
  const afterRun = (fn) => { if (world && screen !== 'win') settle(); cut(fn); };
  const ACT = {
    continue: () => cut(() => start(nextLevel())), endless: () => cut(() => start(0)), level: (v, el) => { v = +v; if (!S.isUnlocked(v)) { A.sfx('deny'); el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); return 1; } cut(() => start(v)); },
    map: () => (world ? afterRun(() => show('map')) : show('map')), hangar: () => (world ? afterRun(() => show('hangar')) : show('hangar')), settings: () => show('settings'), home: () => show('title'), quit: () => afterRun(() => show('title')),
    pause, resume, restart: () => { if (screen === 'paused') settle(); cut(() => start(num)); }, retry: () => { if (deadT > H.PHYSICS.RESTART_LOCK) retry(false); }, retryShield: () => { if (deadT > H.PHYSICS.RESTART_LOCK) retry(true); }, next: () => cut(() => start(num >= 96 ? 0 : num + 1)),
    mtab: (v) => { goNode(+v * 16 + 1); }, mhere: () => { goNode(nextLevel()); }, mclose: closeCard, node: (v, el) => { v = +v; if (!S.isUnlocked(v)) { A.sfx('deny'); el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); return 1; } openCard(v); }, gtab: (v) => { gTab = v; if (v === 'up') seeHero = D.character; $('gBody').scrollTop = 0; fillHangar(); }, see: (v) => { seeHero = v; fillHangar(); },
    wear: (v) => { D.character = seeHero = v; S.save(); fillHangar(); }, buyChar: (v) => { const c = H.CHARACTERS.find((q) => q.id === v); if (D.amber < c.amber || S.owns(c)) return; D.amber -= c.amber; D.owned.push(v); D.character = seeHero = v; S.save(); A.sfx('buy'); fillHangar(); return 1; },
    upgrade: (v) => { const c = S.upgradeCost(v); if (c === null || c > D.amber) return; D.amber -= c; D.upgrades[v]++; S.save(); A.sfx('buy'); fillHangar(); return 1; }, buyShield: () => { if (D.amber < H.SHIELD_PACK_COST || D.shieldPacks >= H.SHIELD_PACK_MAX) return; D.amber -= H.SHIELD_PACK_COST; D.shieldPacks++; S.save(); A.sfx('buy'); fillHangar(); return 1; }, auto: () => { D.autoShield = !D.autoShield; S.save(); fillHangar(); },
    tMusic: () => flip('music'), tSfx: () => flip('sfx'), set: (v, el) => { const k = el.dataset.k; if (k === 'freeRoam') { D.freeRoam = !D.freeRoam; S.save(); fillSettings(); } else flip(k); }, quality: (v) => { D.settings.quality = v; S.save(); R.setQuality(v); guard.reset(); fillSettings(); }, test: () => { A.sfx('chest'); return 1; },
    reset: () => { if (!armed) { armed = 1; $('bReset').classList.add('arm'); set($('bReset'), 'EMİN MİSİN? TEKRAR DOKUN'); A.sfx('deny'); clearTimers('arm'); later(3, disarm, 'arm'); return 1; } S.reset(); D = S.data; seeHero = D.character; disarm(); fillSettings(); toast('İlerleme sıfırlandı', 1); }
  };
  function flip(k) { D.settings[k] = !D.settings[k]; S.save(); A.applySettings(D.settings); toggles(); if (screen === 'settings') fillSettings(); $('fps').style.display = D.settings.showFps ? 'block' : 'none'; }
  app.addEventListener('click', (e) => { const b = e.target.closest ? e.target.closest('[data-a]') : null; if (!b || b.disabled) return; A.unlock(); if (!ACT[b.dataset.a](b.dataset.v, b)) A.sfx('ui'); });
  $('s-dead').addEventListener('pointerdown', (e) => { if (e.target.closest('.card') || deadT < H.PHYSICS.RESTART_LOCK) return; e.preventDefault(); A.unlock(); retry(false); });
  $('vol').addEventListener('input', (e) => { A.unlock(); D.settings.volume = e.target.value / 100; e.target.style.setProperty('--v', e.target.value + '%'); set($('volV'), '%' + e.target.value); A.applySettings(D.settings); }); $('vol').addEventListener('change', () => { S.save(); A.sfx('shard', 3); });
  doc.addEventListener('pointerdown', () => A.unlock(), { passive: true });

  /* ================= Uyarlanır kalite ================= */
  const guard = { ema: 60, low: 0, reset() { this.ema = 60; this.low = 0; }, tick(dt) { this.ema += (1 / Math.max(dt, 0.004) - this.ema) * 0.06; if (this.ema < 52) this.low += dt; else this.low = Math.max(0, this.low - dt * 2); if (this.low > 1.8 && R.qScale > 0.65) { R.qScale = R.qScale > 0.9 ? 0.8 : 0.64; R.resize(true); this.ema = 60; this.low = 0; } } };

  /* ================= Döngü ================= */
  const opt = { hero: 'diver', shake: true }, mapO = { map: { nodes: null }, hero: 'diver', shake: false };
  function frame(ts) {
    raf = g.requestAnimationFrame(frame); if (R.lost) return; let dt = (ts - lastT) / 1000; lastT = ts; if (!(dt > 0)) dt = 0.016; const real = dt; if (dt > 0.05) dt = 0.05; frameNo++;
    for (let i = 0; i < timers.length; i++) { const t = timers[i]; t.t -= dt; if (t.t <= 0) { timers.splice(i--, 1); t.fn(); } }
    A.pump(); opt.shake = D.settings.shake;
    if (world && !MENU[screen]) {
      if (screen === 'paused') { A.frame({ air: false }); if (dirty) { dirty = false; R.render(world, 1, 0, gameOpt()); } return; }
      acc += dt; let n = 0; while (acc >= STEP && n++ < 6) { const w = world; w.step(STEP); acc -= STEP; if (world !== w) { acc = 0; break; } } if (n > 6) acc = 0; alpha = clamp(acc / STEP, 0, 1); if (screen === 'dead') deadT += dt;
      const w = world, pl = w.pl; if (!w) return; R.render(w, alpha, dt, gameOpt()); if (screen === 'play') { hudTick(); popTick(dt); if (w.state === 'play' && real < 0.2) guard.tick(real); }
      A.frame({ thrust: w.state === 'play' || w.state === 'win' ? pl.thrust : 0, wind: w.state === 'play' ? clamp(Math.max((Math.abs(pl.vy) - 330) / 300, w.inDraft || 0), 0, 1) : 0, intensity: w.state === 'play' ? Math.max(w.flow, w.phase ? 0.85 : 0, w.leftMax ? 0.8 : 0, w.rushOn ? 1 : 0, w.progress > 0.78 ? 0.85 : 0, w.turboT > 0 ? 1 : 0, w.pursuitOn ? 0.65 : 0) : 0.2 });
    } else if (screen === 'map' && mapW) {
      for (let q = Math.min(dt, 0.034); q > 0; q -= STEP) mapW.step(STEP); const moved = mapTick(); mapRest = moved ? 12 : mapRest - 1;
      if (mapRest > 0 || frameNo % 2 === 0 || dirty) { dirty = false; mapO.map.nodes = nodes; mapO.hero = D.character; R.render(mapW, 1, mapRest > 0 ? dt : dt * 2, mapO); }
      A.frame({ air: true }); if (frameNo % 2 === 0) R.idleLoad(mapB < 5 ? mapB + 1 : 4);
    } else if (titleW) {
      titleW.step(Math.min(dt, STEP * 2)); if (dt > STEP * 2) titleW.step(Math.min(dt - STEP * 2, STEP * 2)); const slow = screen === 'settings';
      if (!slow || frameNo % 2 === 0 || dirty) { dirty = false; opt.title = true; opt.hero = seeHero; opt.noHero = slow; const vh = R.viewH; if (screen === 'hangar') { opt.heroScale = Math.min(3.1, vh * 0.0032); opt.heroY = -vh * 0.5 + vh * 0.205; } else { opt.heroScale = Math.min(3.5, vh * 0.0037); opt.heroY = vh * 0.005; } opt.heroX = 0; opt.spin = undefined; R.render(titleW, 1, slow ? dt * 2 : dt, opt); }
      A.frame({ air: true }); if (frameNo > 30 && frameNo % 3 === 0) R.idleLoad(menuBiome);
    }
    if (frameNo > 8) A.bakeSome(screen === 'play' ? 3 : 9); if (D.settings.showFps && frameNo % 15 === 0) { fpsE += (1 / real - fpsE) * 0.5; set($('fps'), Math.round(fpsE) + ' FPS'); }
  }
  let fpsE = 60;
  function gameOpt() { opt.title = false; opt.hero = D.character; opt.noHero = false; opt.spin = undefined; opt.recY = recY; opt.recHit = recHit; return opt; }

  /* ================= Yaşam döngüsü ================= */
  function sleep() { if (hidden) return; hidden = true; if (screen === 'play') pause(); input.clear(); if (world) bank(); else S.save(); if (raf) g.cancelAnimationFrame(raf); raf = 0; A.suspend(); }
  function wake() { if (!hidden) return; hidden = false; A.resume(); lastT = g.performance.now(); acc = 0; dirty = true; if (!raf) raf = g.requestAnimationFrame(frame); }
  g.onAppBackground = sleep; g.onAppForeground = wake; g.onAndroidBack = goBack;
  doc.addEventListener('visibilitychange', () => (doc.hidden ? sleep() : wake()));
  g.addEventListener('blur', () => { if (screen === 'play') pause(); if (!g.AndroidBridge) { A.suspend(); } }); g.addEventListener('focus', () => { if (!hidden) A.resume(); }); g.addEventListener('pagehide', sleep); g.addEventListener('resize', layout);

  /* ================= Açılış ================= */
  function boot() {
    try { R = new H.Renderer($('cv')); } catch (e) { const d = doc.createElement('div'); d.id = 'fatal'; d.textContent = 'Bu cihaz oyunun 3B grafiklerini (WebGL) açamadı. Android System WebView güncellemesi sorunu çözebilir.'; app.appendChild(d); return; }
    A.applySettings(D.settings); layout(); R.setQuality(D.settings.quality); R.resize(true); $('fps').style.display = D.settings.showFps ? 'block' : 'none';
    R.onRestore = () => { for (const k in por) delete por[k]; if (world) { R.setLevel(world.level); if (world.biome !== world.level.biome) R.setBiome(world.biome, true); } else if (screen === 'map') { mapB = -1; mapTick(); } else { R.biomeAt = () => menuBiome; R.setBiome(menuBiome, true); } dirty = true; }; R.onBolt = () => { if (screen === 'play' || screen === 'title') A.sfx('thunder'); };
    show('title'); lastT = g.performance.now(); raf = g.requestAnimationFrame(frame);
  }
  H.game = { get world() { return world; }, get screen() { return screen; }, get R() { return R; }, get running() { return !!raf; }, start, show, input };
  boot();
})(window);
