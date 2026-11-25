/* Sahne — kısa film senaryo editörü */
(function () {
  'use strict';
  var F = window.Fountain;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var native = window.Android || null;

  // ---------------- Depolama ----------------
  var KEY = 'sahne.v1';

  var SAMPLE = [
    'Title: Son Tren',
    'Credit: Yazan',
    'Author: Sahne Örnek',
    'Draft date: Kasım 2026',
    '',
    '# Açılış',
    '',
    'DIŞ. KÜÇÜK İSTASYON - GECE',
    '',
    '= Elif son treni kaçırır, peronda yalnız kalır.',
    '',
    'Boş bir peron. Tek bir lamba titreyerek yanıyor. Uzakta bir trenin *son* düdüğü duyulur.',
    '',
    'ELİF (20\'ler, sırt çantalı, nefes nefese) koşarak perona girer. Trenin arka ışıkları karanlıkta kaybolur.',
    '',
    'ELİF',
    '(soluk soluğa)',
    'Hayır, hayır, hayır...',
    '',
    'Bankın üzerine çöker. Telefonuna bakar: %3 şarj.',
    '',
    '[[Telefon ekranı yakın plan mı olsun?]]',
    '',
    'İÇ. İSTASYON BEKLEME SALONU - GECE',
    '',
    '= Gişedeki yaşlı adamla tanışma.',
    '',
    'Daracık bir salon. Duvarda durmuş bir saat: 23.47. Gişenin arkasında HASAN (70\'ler) radyo dinliyor.',
    '',
    'ELİF',
    'Affedersiniz, bir sonraki tren ne zaman?',
    '',
    'HASAN',
    '(radyonun sesini kısmadan)',
    'Sabah altıda.',
    '',
    'ELİF',
    'Altıda mı?! Burada bekleyebilir miyim?',
    '',
    'HASAN',
    'Salon herkesin, kızım.',
    '',
    'Elif köşedeki sobanın yanına oturur. Hasan bir bardak çay uzatır.',
    '',
    'ELİF',
    'Teşekkür ederim.',
    '',
    'HASAN ^',
    'Afiyet olsun.',
    '',
    'HASAN (DEVAM)',
    'Bu saatte gelen herkes bir şeyden kaçıyordur.',
    '',
    'ELİF',
    'Ben kaçmıyorum.',
    '',
    'HASAN',
    'Ben de bekçi değilim.',
    '',
    'İkisi de gülümser.',
    '',
    'KES:',
    '',
    'DIŞ. KÜÇÜK İSTASYON - ŞAFAK',
    '',
    '= Sabah treni gelir; Elif binmez.',
    '',
    'Gökyüzü pembeleşiyor. Tren perona yanaşır. Kapılar açılır.',
    '',
    'Elif çantasını omzuna alır, bir adım atar... ve durur. Salonun penceresine bakar. Hasan elindeki bardağı kaldırır.',
    '',
    'ELİF (D.S.)',
    'Bazen kaçırdığın tren, binmen gereken trendir.',
    '',
    'Kapılar kapanır. Elif peronda kalır.',
    '',
    '> SON <',
    ''
  ].join('\n');

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function todayTR() {
    try { return new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return ''; }
  }

  function template(name) {
    return 'Title: ' + name + '\nCredit: Yazan\nAuthor: \nDraft date: ' + todayTR() + '\n\n';
  }

  function makeProject(name, text) {
    return { id: uid(), name: name, text: text, target: 0, created: Date.now(), updated: Date.now() };
  }

  function freshStore() {
    var p = makeProject('Son Tren (örnek)', SAMPLE);
    p.target = 3;
    return { projects: [p], currentId: p.id, view: 'write',
      settings: { font: 16, theme: 'auto', sceneNums: true, titlePage: true } };
  }

  function loadStore() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.projects && s.projects.length) {
        s.settings = Object.assign({ font: 16, theme: 'auto', sceneNums: true, titlePage: true }, s.settings || {});
        if (!s.projects.some(function (p) { return p.id === s.currentId; })) s.currentId = s.projects[0].id;
        return s;
      }
    } catch (e) { /* ilk açılış ya da bozuk veri */ }
    return freshStore();
  }

  var store = loadStore();
  var saveTimer = null;

  function saveNow() {
    clearTimeout(saveTimer); saveTimer = null;
    try { localStorage.setItem(KEY, JSON.stringify(store)); }
    catch (e) { toast('Kaydedilemedi: depolama alanı dolu olabilir'); }
  }
  function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); }
  function cur() { return store.projects.filter(function (p) { return p.id === store.currentId; })[0]; }

  // ---------------- Analiz önbelleği ----------------
  var cache = { text: null, doc: null, stats: null };
  function analysis() {
    var text = cur().text;
    if (cache.text !== text) {
      var doc = F.parse(text);
      cache = { text: text, doc: doc, stats: null };
    }
    if (!cache.stats) cache.stats = F.stats(cache.doc);
    return cache;
  }
  function parsed() {
    var text = cur().text;
    if (cache.text !== text) cache = { text: text, doc: F.parse(text), stats: null };
    return cache.doc;
  }

  function fmtPages(p) {
    if (p <= 0) return '0 sayfa';
    if (p < 1) return F.fmtEighths(Math.max(1, Math.round(p * 8))) + ' sayfa';
    return p.toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' sayfa';
  }

  function projectTitle(p, doc) {
    doc = doc || F.parse(p.text);
    var t = (doc.title.title || doc.title['başlık'] || '').replace(/[*_]/g, '').trim();
    return t || p.name || 'Adsız';
  }

  // ---------------- Düzenleyici ----------------
  var ed = $('#ed'), hl = $('#hl'), edScroll = $('#edScroll');
  var CLS = { scene_heading: 't-scene', character: 't-char', parenthetical: 't-paren', dialogue: 't-dialog',
    transition: 't-trans', note: 't-note', synopsis: 't-syn', section: 't-sec', page_break: 't-break',
    centered: 't-center', lyrics: 't-paren', action: '' };

  function renderHL() {
    var text = ed.value;
    var doc = parsed();
    var lines = text.split('\n');
    var cls = new Array(lines.length);
    for (var i = 0; i < doc.titleEnd && i < lines.length; i++) cls[i] = 't-title';
    doc.tokens.forEach(function (t) {
      var c = CLS[t.type] || '';
      for (var k = t.line; k <= t.endLine; k++) cls[k] = c;
    });
    var inBone = false;
    var out = new Array(lines.length);
    for (var j = 0; j < lines.length; j++) {
      var line = lines[j];
      var c = cls[j] || '';
      if (inBone || line.indexOf('/*') >= 0) {
        if (inBone || line.trim().indexOf('/*') === 0) c = 't-boneyard';
        if (line.indexOf('*/') >= 0) inBone = false; else if (line.indexOf('/*') >= 0) inBone = true;
      }
      var h = F.escapeHtml(line).replace(/\[\[[\s\S]*?\]\]/g, function (m) { return '<span class="t-note">' + m + '</span>'; });
      out[j] = '<span class="' + c + '">' + h + '</span>';
    }
    hl.innerHTML = out.join('\n') + '\n ';
  }

  var metaTimer = null;
  function onEdit() {
    var p = cur();
    p.text = ed.value;
    p.updated = Date.now();
    saveSoon();
    renderHL();
    clearTimeout(metaTimer);
    metaTimer = setTimeout(updateHeader, 250);
  }

  var lastMeta = '';
  function updateHeader() {
    var a = analysis();
    var p = cur();
    $('#docTitle').textContent = projectTitle(p, a.doc);
    $('#docEyebrow').textContent = dayEyebrow();
    var meta = '<b>≈ ' + F.fmtDuration(a.stats.seconds) + '</b> · ' + fmtPages(a.stats.pages) + ' · ' + a.stats.scenes.length + ' sahne';
    var el = $('#docMeta');
    if (meta !== lastMeta) {
      el.innerHTML = meta;
      if (lastMeta) bump(el);
      lastMeta = meta;
    }
  }

  // "PAZAR AKŞAMI" gibi, günün saatine göre etiket
  function dayEyebrow() {
    var d = new Date();
    var days = ['PAZAR', 'PAZARTESİ', 'SALI', 'ÇARŞAMBA', 'PERŞEMBE', 'CUMA', 'CUMARTESİ'];
    var h = d.getHours();
    var part = h < 5 ? 'GECESİ' : h < 11 ? 'SABAHI' : h < 15 ? 'ÖĞLESİ' : h < 18 ? 'İKİNDİSİ' : h < 22 ? 'AKŞAMI' : 'GECESİ';
    return days[d.getDay()] + ' ' + part;
  }

  // ---------------- Hareket yardımcıları ----------------
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function replay(el, cls) {
    if (!el || reduceMotion) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  }
  function bump(el) { replay(el, 'bump'); }
  function pop(el) { replay(el, 'pop'); }
  var lastBuzz = 0;
  function buzz(ms) {
    var now = Date.now();
    if (now - lastBuzz < 40) return;
    lastBuzz = now;
    try { if (navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) { /* desteklenmiyor */ }
  }
  // Sırayla belirme: yalnızca gezinmede
  function riseChildren(container) {
    if (reduceMotion) return;
    Array.prototype.forEach.call(container.children, function (c, i) {
      c.style.setProperty('--i', i);
      c.classList.add('rise');
    });
  }

  ed.addEventListener('input', onEdit);
  ed.addEventListener('focus', function () { document.body.classList.add('typing'); });
  ed.addEventListener('blur', function () { document.body.classList.remove('typing'); });

  function loadEditor() {
    ed.value = cur().text;
    renderHL();
    updateHeader();
  }

  // Seçimi hatırla (alt sayfa açılınca odak kaybolur)
  var savedSel = null;
  function rememberSel() { savedSel = [ed.selectionStart, ed.selectionEnd]; }
  function restoreSel() {
    ed.focus({ preventScroll: true });
    if (savedSel) ed.setSelectionRange(savedSel[0], savedSel[1]);
  }

  function insertText(text, caretBack) {
    // execCommand, geri al (undo) geçmişini korur
    var ok = false;
    try { ok = document.execCommand('insertText', false, text); } catch (e) { ok = false; }
    if (!ok) {
      var s = ed.selectionStart, e2 = ed.selectionEnd;
      ed.value = ed.value.slice(0, s) + text + ed.value.slice(e2);
      ed.setSelectionRange(s + text.length, s + text.length);
      onEdit();
    }
    if (caretBack) { var pos = ed.selectionStart - caretBack; ed.setSelectionRange(pos, pos); }
  }

  function breakBefore() {
    var before = ed.value.slice(0, ed.selectionStart);
    if (!before.trim()) return '';
    if (/\n[ \t]*\n[ \t]*$/.test(before)) return '';
    if (/\n[ \t]*$/.test(before)) return '\n';
    return '\n\n';
  }
  function breakAfter() {
    var after = ed.value.slice(ed.selectionEnd);
    if (!after) return '';
    if (/^[ \t]*\n[ \t]*\n/.test(after)) return '';
    if (/^[ \t]*\n/.test(after)) return '\n';
    return '\n\n';
  }

  // Hızlı çubuk: dokunma klavyeyi kapatmasın
  $('#quickbar').addEventListener('mousedown', function (e) { e.preventDefault(); });
  $('#quickbar').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var q = b.getAttribute('data-q');
    if (q === 'scene') { rememberSel(); openSceneSheet(); }
    else if (q === 'char') { rememberSel(); openCharSheet(); }
    else if (q === 'trans') { rememberSel(); openTransSheet(); }
    else if (q === 'paren') {
      ed.focus({ preventScroll: true });
      var before = ed.value.slice(0, ed.selectionStart);
      var lineStart = before.lastIndexOf('\n') + 1;
      var needNl = before.slice(lineStart).trim() !== '';
      insertText((needNl ? '\n' : '') + '()', 1);
    }
    else if (q === 'note') { ed.focus({ preventScroll: true }); insertText('[[]]', 2); }
    else if (q === 'undo') { ed.focus({ preventScroll: true }); document.execCommand('undo'); }
    else if (q === 'redo') { ed.focus({ preventScroll: true }); document.execCommand('redo'); }
    else if (q === 'done') { ed.blur(); }
  });

  // ---------------- Alt sayfalar ----------------
  var openSheetEl = null;
  function openSheet(id) {
    closeSheet(true);
    openSheetEl = $(id);
    openSheetEl.classList.add('on');
    $('#scrim').classList.add('on');
  }
  function closeSheet(silent) {
    if (!openSheetEl) return false;
    openSheetEl.classList.remove('on');
    openSheetEl = null;
    if (!silent) $('#scrim').classList.remove('on');
    if (askResolve) { var r = askResolve; askResolve = null; r(null); }
    return true;
  }
  $('#scrim').addEventListener('click', function () { closeSheet(); });

  function segValue(id) { var b = $(id + ' button.on'); return b ? b.getAttribute('data-v') : ''; }
  function setSeg(id, v) {
    $$(id + ' button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === String(v)); });
  }
  ['#scenePrefix', '#charExt', '#setFont', '#setTheme', '#newTpl', '#newTarget'].forEach(function (id) {
    var seg = $(id);
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      setSeg(id, b.getAttribute('data-v'));
      pop(b); buzz();
      seg.dispatchEvent(new CustomEvent('segchange', { detail: b.getAttribute('data-v') }));
    });
  });

  function chipsHtml(items, attr) {
    return items.map(function (it) {
      return '<button class="chip press" data-' + attr + '="' + F.escapeHtml(it) + '">' + F.escapeHtml(it) + '</button>';
    }).join('');
  }

  var ICONS = {
    page: '<svg viewBox="0 0 24 24"><path d="M7 3.5h7l4.5 4.5v10.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM14 3.5V8h4.5M8.5 12.5h7M8.5 16h5"/></svg>',
    clap: '<svg viewBox="0 0 24 24"><path d="M4 9.5h16v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9zM4 9.5l-.4-2.6a1.5 1.5 0 0 1 1.2-1.7l12.6-2.4a1.5 1.5 0 0 1 1.8 1.2l.5 2.6L4 9.5zM8.5 5l2.3 3.6M13.5 4l2.3 3.6"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M5 20V12M12 20V5M19 20v-5"/></svg>'
  };
  function emptyHtml(icon, title, sub) {
    return '<div class="empty">' + ICONS[icon] + '<div class="t">' + title + '</div><div class="s">' + sub + '</div></div>';
  }

  // --- Sahne ekle ---
  var TIMES = ['GÜNDÜZ', 'GECE', 'SABAH', 'AKŞAM', 'ÖĞLE', 'ŞAFAK', 'SÜREKLİ'];
  var sceneTime = '';
  function openSceneSheet() {
    var st = analysis().stats;
    var places = Object.keys(st.places).sort(function (a, b) { return st.places[b] - st.places[a]; });
    $('#placeChips').innerHTML = places.length ? chipsHtml(places, 'place') : '';
    var times = TIMES.slice();
    Object.keys(st.times).forEach(function (t) { if (times.indexOf(t) < 0) times.push(t); });
    $('#timeChips').innerHTML = chipsHtml(times, 'time');
    $('#scenePlace').value = '';
    sceneTime = '';
    openSheet('#sheetScene');
  }
  $('#placeChips').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    $('#scenePlace').value = b.getAttribute('data-place');
  });
  $('#timeChips').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    sceneTime = sceneTime === b.getAttribute('data-time') ? '' : b.getAttribute('data-time');
    $$('#timeChips button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-time') === sceneTime); });
    pop(b); buzz();
  });
  $('#btnSceneInsert').addEventListener('click', function () {
    var place = F.upperTR($('#scenePlace').value.trim()) || 'MEKÂN';
    var head = segValue('#scenePrefix') + ' ' + place + (sceneTime ? ' - ' + sceneTime : '');
    closeSheet();
    showView('write');
    restoreSel();
    var bb = breakBefore(), aft = breakAfter();
    insertText(bb + head + '\n\n' + (aft ? '\n' : ''), aft ? 1 : 0);
  });
  $('#scenePlace').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#btnSceneInsert').click(); });

  // --- Karakter ekle ---
  function openCharSheet() {
    var chars = analysis().stats.characters.map(function (c) { return c.name; });
    $('#charChips').innerHTML = chars.length ? chipsHtml(chars, 'char') : '<span class="none">Henüz karakter yok. Aşağıya ilk adı yaz.</span>';
    $('#charNew').value = '';
    setSeg('#charExt', '');
    openSheet('#sheetChar');
  }
  function insertCharacter(name) {
    name = F.upperTR(name.trim());
    if (!name) return;
    var ext = segValue('#charExt');
    closeSheet();
    showView('write');
    restoreSel();
    var after = breakAfter();
    insertText(breakBefore() + name + (ext ? ' ' + ext : '') + '\n' + (after ? '\n\n' : ''), after ? 2 : 0);
  }
  $('#charChips').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (b) insertCharacter(b.getAttribute('data-char'));
  });
  $('#btnCharInsert').addEventListener('click', function () { insertCharacter($('#charNew').value); });
  $('#charNew').addEventListener('keydown', function (e) { if (e.key === 'Enter') insertCharacter($('#charNew').value); });

  // --- Geçiş ---
  var TRANS = ['KES:', 'KESME:', 'KARARMA:', 'AÇILMA:', 'CUT TO:', 'FADE OUT.', '> SON <'];
  function openTransSheet() {
    $('#transChips').innerHTML = chipsHtml(TRANS, 'tr');
    openSheet('#sheetTrans');
  }
  $('#transChips').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    closeSheet();
    restoreSel();
    insertText(breakBefore() + b.getAttribute('data-tr') + '\n\n');
  });

  // --- Metin sor / onay ---
  var askResolve = null;
  function ask(title, value, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      $('#askTitle').textContent = title;
      $('#askEyebrow').textContent = opts.eyebrow || (opts.confirm ? 'EMİN MİSİN?' : '');
      $('#askOk').classList.toggle('danger', !!opts.danger);
      $('#askOk').classList.toggle('pri', !opts.danger);
      var input = $('#askInput');
      $('#askFieldWrap').style.display = opts.confirm ? 'none' : '';
      input.value = value || '';
      input.placeholder = opts.placeholder || '';
      $('#askOk').textContent = opts.ok || 'Tamam';
      openSheet('#sheetAsk');
      askResolve = resolve;
      if (!opts.confirm) setTimeout(function () { input.focus(); input.select(); }, 230);
    });
  }
  function confirmAsk(title, ok) { return ask(title, '', { confirm: true, ok: ok || 'Evet', danger: true }); }
  $('#askOk').addEventListener('click', function () {
    var r = askResolve; askResolve = null;
    var v = $('#askInput').value;
    closeSheet();
    if (r) r(v);
  });
  $('#askCancel').addEventListener('click', function () { closeSheet(); });
  $('#askInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#askOk').click(); });

  // ---------------- Görünümler ----------------
  var currentView = 'write';
  function showView(v) {
    var changed = currentView !== v;
    currentView = v;
    $$('.view').forEach(function (el) {
      var on = el.id === 'view-' + v;
      el.classList.toggle('active', on);
      if (on && changed) replay(el, 'enter');
    });
    $$('#tabs button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === v); });
    document.body.classList.toggle('lib', v === 'library');
    if (v === 'library') { renderLibrary(); if (changed) riseChildren($('#libList')); }
    if (v === 'preview') renderPreview();
    if (v === 'scenes') { renderScenes(); if (changed) riseChildren($('#sceneList')); }
    if (v === 'stats') { renderStats(); if (changed) riseChildren($('#statsBody')); }
    if (store.view !== v) { store.view = v; saveSoon(); }
  }
  $('#tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (b) showView(b.getAttribute('data-view'));
  });

  // ---------------- Önizleme / PDF ----------------
  var TITLE_ALIASES = { 'başlık': 'title', 'yazan': 'credit', 'senaryo': 'credit', 'yazar': 'author', 'yazarlar': 'authors',
    'kaynak': 'source', 'tarih': 'draft date', 'taslak tarihi': 'draft date', 'iletişim': 'contact', 'notlar': 'notes' };

  function titlePageHtml(title) {
    var t = {};
    Object.keys(title).forEach(function (k) { t[TITLE_ALIASES[k] || k] = title[k]; });
    if (!t.title) return '';
    var main = '<div class="tp-title">' + F.inline(t.title) + '</div>';
    if (t.credit) main += '<div>' + F.inline(t.credit) + '</div>';
    var au = t.author || t.authors;
    if (au) main += (t.credit ? '<div style="margin-top:1em">' : '<div>') + F.inline(au) + '</div>';
    if (t.source) main += '<div>' + F.inline(t.source) + '</div>';
    var foot = [t['draft date'], t.contact, t.copyright].filter(Boolean).map(F.inline).join('<br><br>');
    return '<div class="page titlepage"><div class="tp-main">' + main + '</div><div class="tp-foot">' + foot + '</div></div>';
  }

  function elHtml(tok, sceneNo) {
    var s = store.settings;
    switch (tok.type) {
      case 'scene_heading':
        var n = tok.number || sceneNo;
        var nums = s.sceneNums ? '<span class="sn">' + F.escapeHtml(String(n)) + '</span><span class="sn r">' + F.escapeHtml(String(n)) + '</span>' : '';
        return '<p class="el scene">' + nums + F.inline(tok.text) + '</p>';
      case 'action': return '<p class="el action">' + F.inline(tok.text) + '</p>';
      case 'character': return '<p class="el char">' + F.inline(tok.text) + '</p>';
      case 'parenthetical': return '<p class="el paren">' + F.inline(tok.text) + '</p>';
      case 'dialogue': return '<p class="el dialog">' + F.inline(tok.text) + '</p>';
      case 'transition': return '<p class="el trans">' + F.inline(tok.text) + '</p>';
      case 'centered': return '<p class="el center">' + F.inline(tok.text) + '</p>';
      case 'lyrics': return '<p class="el lyrics">' + F.inline(tok.text) + '</p>';
      default: return '';
    }
  }

  function pagesHtml() {
    var a = analysis();
    var doc = a.doc;
    var pages = F.paginate(doc);
    var html = store.settings.titlePage ? titlePageHtml(doc.title) : '';
    var printed = doc.tokens.some(function (t) { return F.tokenHeight(t) > 0; });
    if (!printed) return html;
    var sceneNo = 0;
    pages.forEach(function (pg, pi) {
      var chunks = []; // { html, charGroup }
      for (var i = 0; i < pg.length; i++) {
        var tok = pg[i];
        if (tok.type === 'scene_heading') sceneNo++;
        if (tok.type === 'character') {
          var g = elHtml(tok);
          while (i + 1 < pg.length && (pg[i + 1].type === 'dialogue' || pg[i + 1].type === 'parenthetical')) { i++; g += elHtml(pg[i]); }
          var prev = chunks[chunks.length - 1];
          if (tok.dual && prev && prev.charGroup) {
            prev.html = '<div class="el dual"><div>' + prev.html + '</div><div>' + g + '</div></div>';
            prev.charGroup = false;
          } else {
            chunks.push({ html: g, charGroup: true });
          }
          continue;
        }
        var h = elHtml(tok, sceneNo);
        if (h) chunks.push({ html: h, charGroup: false });
      }
      // Birleşik diyalog bloklarını tek "el" gibi davranması için sar
      var body = chunks.map(function (c) { return c.charGroup ? '<div class="el grp">' + c.html + '</div>' : c.html; }).join('');
      html += '<div class="page">' + (pi > 0 ? '<div class="pno">' + (pi + 1) + '.</div>' : '') + body + '</div>';
    });
    return html;
  }

  function renderPreview() {
    var html = pagesHtml();
    $('#pages').innerHTML = html || emptyHtml('page', 'Sayfa henüz boş', '“Yaz” sekmesinde ilk sahneni yazınca burada gerçek senaryo sayfası olarak görünür.');
  }

  function exportPdf() {
    $('#printRoot').innerHTML = pagesHtml();
    var name = projectTitle(cur());
    if (native && native.printPdf) native.printPdf(name);
    else window.print();
  }

  // ---------------- Sahneler ----------------
  function trimBlank(arr) {
    var a = arr.slice();
    while (a.length && a[a.length - 1].trim() === '') a.pop();
    return a;
  }

  function setText(text, msg) {
    ed.value = text;
    onEdit();
    updateHeader();
    if (currentView === 'scenes') renderScenes();
    if (msg) toast(msg);
  }

  function moveScene(k, d) {
    var sc = analysis().stats.scenes;
    var j = k + d;
    if (j < 0 || j >= sc.length) return;
    var lines = ed.value.split('\n');
    var pre = trimBlank(lines.slice(0, sc[0].line));
    var blocks = sc.map(function (s) { return trimBlank(lines.slice(s.line, s.endLine)); });
    var t = blocks[k]; blocks[k] = blocks[j]; blocks[j] = t;
    var body = blocks.map(function (b) { return b.join('\n'); }).join('\n\n');
    setText((pre.length ? pre.join('\n') + '\n\n' : '') + body + '\n', 'Sahne ' + (j + 1) + '. sıraya taşındı');
    var row = $('#sceneList .srow[data-k="' + j + '"]');
    if (row) { pop(row.querySelector('.n')); buzz(); }
  }

  function deleteScene(k) {
    var s = analysis().stats.scenes[k];
    confirmAsk('“' + s.heading + '” sahnesi silinsin mi?', 'Sil').then(function (v) {
      if (v === null) return;
      var lines = ed.value.split('\n');
      lines.splice(s.line, s.endLine - s.line);
      setText(lines.join('\n'), 'Sahne silindi');
    });
  }

  function editSynopsis(k) {
    var s = analysis().stats.scenes[k];
    ask('Bu sahnede ne oluyor?', s.synopsis, { placeholder: 'Tek cümle yeter', eyebrow: 'SAHNE ÖZETİ', ok: 'Kaydet' }).then(function (v) {
      if (v === null) return;
      v = v.trim();
      var lines = ed.value.split('\n');
      if (s.synopsisLine >= 0) {
        if (v) lines[s.synopsisLine] = '= ' + v;
        else {
          lines.splice(s.synopsisLine, 1);
          if (lines[s.synopsisLine] !== undefined && lines[s.synopsisLine].trim() === '' && lines[s.synopsisLine - 1].trim() === '') lines.splice(s.synopsisLine, 1);
        }
      } else if (v) {
        var add = ['', '= ' + v];
        if (lines[s.line + 1] !== undefined && lines[s.line + 1].trim() !== '') add.push('');
        Array.prototype.splice.apply(lines, [s.line + 1, 0].concat(add));
      }
      setText(lines.join('\n'), 'Özet kaydedildi');
    });
  }

  function goToLine(line) {
    showView('write');
    var lines = ed.value.split('\n');
    var pos = 0;
    for (var i = 0; i < line && i < lines.length; i++) pos += lines[i].length + 1;
    var span = hl.children[line];
    edScroll.scrollTop = span ? Math.max(0, span.offsetTop - 70) : 0;
    ed.focus({ preventScroll: true });
    ed.setSelectionRange(pos, pos);
  }

  function renderScenes() {
    var st = analysis().stats;
    var sc = st.scenes;
    var places = Object.keys(st.places).length;
    var totalE = sc.reduce(function (n, s) { return n + s.eighths; }, 0);
    $('#scenesTitle').textContent = sc.length ? sc.length + ' sahne, ' + places + ' mekân' : 'Sahneler';
    $('#sceneSummary').textContent = sc.length ? F.fmtEighths(totalE) + ' sayfa · ≈ ' + F.fmtDuration(st.seconds) + ' · sıralamak için bir sahneye dokun' : '';
    if (!sc.length) {
      $('#sceneList').innerHTML = emptyHtml('clap', 'Henüz sahne yok', 'Sahne başlığı İÇ. ya da DIŞ. ile başlar. Aşağıdan ilk sahneni ekleyebilirsin.');
      return;
    }
    $('#sceneList').innerHTML = sc.map(function (s, k) {
      var desc = s.synopsis
        ? '<div class="d syn">' + F.escapeHtml(s.synopsis) + '</div>'
        : (s.excerpt ? '<div class="d">' + F.escapeHtml(s.excerpt) + '</div>' : '<div class="d">Boş sahne</div>');
      var who = s.characters.length ? '<div class="who">' + s.characters.map(function (c) { return '<span>' + F.escapeHtml(c) + '</span>'; }).join('') + '</div>' : '';
      return '<button class="srow row-press" data-k="' + k + '">' +
        '<span class="n">' + F.escapeHtml(String(s.number || k + 1)) + '</span>' +
        '<div><div class="h">' + F.escapeHtml(s.heading) + '</div>' + desc + who + '</div>' +
        '<div class="len"><b>' + F.fmtEighths(s.eighths) + '</b><small>' + F.fmtDuration(s.seconds) + '</small></div>' +
        '</button>';
    }).join('');
  }

  var actScene = -1;
  $('#sceneList').addEventListener('click', function (e) {
    var row = e.target.closest('.srow'); if (!row) return;
    actScene = +row.getAttribute('data-k');
    var sc = analysis().stats.scenes;
    var s = sc[actScene];
    $('#actEyebrow').textContent = 'SAHNE ' + (s.number || actScene + 1) + ' · ' + F.fmtEighths(s.eighths) + ' SAYFA';
    $('#actTitle').textContent = s.heading;
    $('#sheetSceneAct [data-sa="up"]').disabled = actScene === 0;
    $('#sheetSceneAct [data-sa="down"]').disabled = actScene === sc.length - 1;
    $('#sheetSceneAct [data-sa="up"]').style.opacity = actScene === 0 ? .35 : '';
    $('#sheetSceneAct [data-sa="down"]').style.opacity = actScene === sc.length - 1 ? .35 : '';
    openSheet('#sheetSceneAct');
  });
  $('#sheetSceneAct').addEventListener('click', function (e) {
    var b = e.target.closest('[data-sa]'); if (!b || b.disabled) return;
    var a = b.getAttribute('data-sa'), k = actScene;
    var s = analysis().stats.scenes[k];
    closeSheet();
    if (!s) return;
    if (a === 'go') goToLine(s.line);
    else if (a === 'syn') editSynopsis(k);
    else if (a === 'up') moveScene(k, -1);
    else if (a === 'down') moveScene(k, 1);
    else if (a === 'del') deleteScene(k);
  });
  $('#btnAddScene').addEventListener('click', function () {
    showView('write');
    var end = ed.value.length;
    ed.focus({ preventScroll: true });
    ed.setSelectionRange(end, end);
    edScroll.scrollTop = edScroll.scrollHeight;
    rememberSel();
    openSceneSheet();
  });

  // ---------------- Analiz ----------------
  function bars(items, max) {
    return '<div class="bars">' + items.map(function (it) {
      var w = max ? Math.max(3, Math.round(it.value / max * 100)) : 0;
      return '<div class="bar"><span class="n">' + F.escapeHtml(it.name) + '</span>' +
        '<span class="b"><i class="grow" style="width:' + w + '%"></i></span><span class="c">' + it.label + '</span></div>';
    }).join('') + '</div>';
  }

  // İki ya da üç parça: lacivert, kiremit değil (kiremit sadece sayılar için), çizgi rengi
  var SPLIT = ['var(--pri)', 'var(--line-strong)', 'var(--muted)'];
  function splitBar(entries) {
    var total = entries.reduce(function (n, e) { return n + e.value; }, 0) || 1;
    var bar = '<div class="split">' + entries.map(function (e, i) {
      return e.value ? '<i class="grow" style="flex:' + e.value + ';background:' + SPLIT[i % SPLIT.length] + '"></i>' : '';
    }).join('') + '</div>';
    var legend = '<div class="legend">' + entries.map(function (e, i) {
      return '<span style="--c:' + SPLIT[i % SPLIT.length] + '">' + F.escapeHtml(e.name) + ' · %' + Math.round(e.value / total * 100) + '</span>';
    }).join('') + '</div>';
    return bar + legend;
  }

  function section(eyebrow, inner) {
    return '<div class="section"><div class="eyebrow">' + eyebrow + '</div>' + inner + '</div>';
  }

  function renderStats() {
    var st = analysis().stats;
    var p = cur();
    var el = $('#statsBody');
    if (!st.words && !st.scenes.length) {
      el.innerHTML = emptyHtml('chart', 'Analiz için biraz yaz', 'Birkaç sahne yazınca süreyi, karakterlerin diyalog payını ve mekânları burada görürsün.');
      return;
    }
    var sc = st.scenes;
    var avgE = sc.length ? Math.round(sc.reduce(function (n, s) { return n + s.eighths; }, 0) / sc.length) : 0;
    var dlgPct = st.words ? Math.round(st.dialogueWords / st.words * 100) : 0;

    // Öne çıkan blok: tahmini süre ve hedef
    var feat = '<div class="feat"><div class="eyebrow">TAHMİNİ EKRAN SÜRESİ</div>' +
      '<div class="big">' + F.fmtDuration(st.seconds) + '</div>';
    if (p.target > 0) {
      var pct = Math.round(st.seconds / (p.target * 60) * 100);
      var msg = pct > 110 ? 'Hedefi aşıyorsun; uzun sahnelere bir göz at.' : pct >= 90 ? 'Hedefe çok yakınsın.' : 'Hedefe doğru ilerliyorsun.';
      feat += '<div class="track"><i class="grow" style="width:' + Math.min(100, pct) + '%"></i></div>' +
        '<div class="m">' + p.target + ' dk hedefin %' + pct + '’i · ' + msg + '</div>' +
        '<button class="go press" data-act="target">Hedefi değiştir</button>';
    } else {
      feat += '<div class="m">1 sayfa yaklaşık 1 dakika. Kısa filmin kaç dakika olsun?</div>' +
        '<button class="go press" data-act="target">Hedef belirle</button>';
    }
    feat += '</div>';

    var grid = '<div class="stats">' +
      '<div class="stat"><span>Sayfa</span><strong>' + st.pages.toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + '</strong></div>' +
      '<div class="stat"><span>Sahne</span><strong>' + sc.length + '</strong></div>' +
      '<div class="stat"><span>Ort. sahne</span><strong>' + (sc.length ? F.fmtEighths(avgE) : '—') + '</strong></div>' +
      '<div class="stat"><span>Kelime</span><strong>' + st.words.toLocaleString('tr-TR') + '</strong></div>' +
      '<div class="stat hl"><span>Diyalog</span><strong>%' + dlgPct + '</strong></div>' +
      '<div class="stat"><span>Karakter</span><strong>' + st.characters.length + '</strong></div>' +
      '</div>';

    var html = '<div class="page-head"><div class="eyebrow">ANALİZ</div><h1>Senaryonun nabzı</h1></div>' + feat + grid;

    if (st.characters.length) {
      var maxW = Math.max.apply(null, st.characters.map(function (c) { return c.words; })) || 1;
      html += section('KARAKTERLER · DİYALOG PAYI', bars(st.characters.map(function (c) {
        return { name: c.name, value: c.words, label: '<b>' + c.blocks + '</b> replik · ' + c.scenes + ' sahne' };
      }), maxW));
    }

    if (st.words) {
      html += section('DİYALOG VE AKSİYON', splitBar([{ name: 'Diyalog', value: st.dialogueWords }, { name: 'Aksiyon', value: st.actionWords }]) +
        '<div class="hint-line">Kısa filmde görüntü anlatır. Diyalog payı yüksekse bazı replikleri aksiyona çevirmeyi dene.</div>');
    }

    if (sc.length) {
      var maxL = Math.max.apply(null, sc.map(function (s) { return s.eighths; }));
      html += section('SAHNE UZUNLUKLARI', bars(sc.map(function (s, k) {
        return { name: (s.number || k + 1) + '. ' + (s.place || s.heading), value: s.eighths, label: '<b>' + F.fmtEighths(s.eighths) + '</b> sf' };
      }), maxL));
    }

    var places = Object.keys(st.places);
    if (places.length) {
      places.sort(function (a, b) { return st.places[b] - st.places[a]; });
      var placeLen = {};
      sc.forEach(function (s) { if (s.place) placeLen[s.place] = (placeLen[s.place] || 0) + s.eighths; });
      var maxP = Math.max.apply(null, places.map(function (k) { return placeLen[k] || 0; })) || 1;
      html += section('MEKÂNLAR · ÇEKİM PLANI', bars(places.map(function (k) {
        return { name: k, value: placeLen[k] || 0, label: '<b>' + st.places[k] + '</b> sahne · ' + F.fmtEighths(placeLen[k] || 0) + ' sf' };
      }), maxP) + '<div class="hint-line">Aynı mekândaki sahneler genelde aynı gün çekilir.</div>');
    }

    var io = Object.keys(st.io), times = Object.keys(st.times);
    if (io.length || times.length) {
      var inner = '';
      if (io.length) inner += splitBar(io.map(function (k) { return { name: k, value: st.io[k] }; }));
      if (times.length) inner += '<div class="chips" style="margin-top:14px">' + times.map(function (k) { return '<span class="chip">' + F.escapeHtml(k) + ' <b>' + st.times[k] + '</b></span>'; }).join('') + '</div>';
      html += section('İÇ / DIŞ VE ZAMAN', inner);
    }
    el.innerHTML = html;
  }
  $('#statsBody').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act="target"]'); if (b) askTarget();
  });

  function askTarget() {
    var p = cur();
    ask('Kısa filmin kaç dakika olsun?', p.target ? String(p.target) : '', { placeholder: 'ör. 10', eyebrow: 'HEDEF SÜRE', ok: 'Kaydet' }).then(function (v) {
      if (v === null) return;
      var n = parseInt(v, 10);
      p.target = n > 0 && n <= 240 ? n : 0;
      saveNow();
      if (currentView === 'stats') renderStats();
    });
  }

  // ---------------- Senaryolar ----------------
  function timeAgo(t) {
    var d = (Date.now() - t) / 1000;
    if (d < 60) return 'az önce';
    if (d < 3600) return Math.floor(d / 60) + ' dk önce';
    if (d < 86400) return Math.floor(d / 3600) + ' saat önce';
    if (d < 86400 * 30) return Math.floor(d / 86400) + ' gün önce';
    return new Date(t).toLocaleDateString('tr-TR');
  }

  function projById(id) { return store.projects.filter(function (x) { return x.id === id; })[0]; }

  // Başlık sayfasındaki "Title:" satırını yeni adla değiştirir (varsa)
  function withTitle(text, name) {
    var lines = text.split('\n');
    var doc = F.parse(text);
    for (var i = 0; i < doc.titleEnd; i++) {
      if (/^(title|başlık)\s*:/i.test(lines[i])) { lines[i] = lines[i].replace(/:.*$/, ': ' + name); return lines.join('\n'); }
    }
    return text;
  }

  function renderLibrary() {
    var list = store.projects.slice().sort(function (a, b) { return b.updated - a.updated; });
    var c = cur();
    var a = analysis();
    $('#libEyebrow').textContent = dayEyebrow();
    $('#libSub').textContent = list.length + ' senaryo · hepsi bu telefonda saklanır';

    var meta = '≈ ' + F.fmtDuration(a.stats.seconds) + ' · ' + a.stats.scenes.length + ' sahne';
    var track = '';
    if (c.target > 0) {
      var pct = Math.round(a.stats.seconds / (c.target * 60) * 100);
      meta += ' · ' + c.target + ' dk hedefin %' + pct + '’i';
      track = '<div class="track"><i class="grow" style="width:' + Math.min(100, pct) + '%"></i></div>';
    }
    $('#libFeat').innerHTML = '<div class="feat">' +
      '<div class="eyebrow">KALDIĞIN YER · ' + timeAgo(c.updated).toLocaleUpperCase('tr-TR') + '</div>' +
      '<div class="t">' + F.escapeHtml(projectTitle(c, a.doc)) + '</div>' +
      '<div class="m">' + meta + '</div>' + track +
      '<button class="go press" data-lib="continue">Yazmaya devam et</button></div>';

    $('#libList').innerHTML = list.map(function (p) {
      var doc = F.parse(p.text);
      var st = F.stats(doc);
      return '<div class="lrow" data-id="' + p.id + '">' +
        '<button class="pm row-press" data-a="open"><div class="pt">' + (p.id === store.currentId ? '<i></i>' : '') + F.escapeHtml(projectTitle(p, doc)) + '</div>' +
        '<div class="ps">' + st.scenes.length + ' sahne · ' + fmtPages(st.pages) + ' · ' + timeAgo(p.updated) + '</div></button>' +
        '<span class="dur">' + F.fmtDuration(st.seconds) + '</span>' +
        '<button class="more press" data-a="more" aria-label="Seçenekler"><svg viewBox="0 0 24 24"><circle class="f" cx="5.5" cy="12" r="1.5"/><circle class="f" cx="12" cy="12" r="1.5"/><circle class="f" cx="18.5" cy="12" r="1.5"/></svg></button></div>';
    }).join('');
  }

  function switchProject(id) {
    saveNow();
    store.currentId = id;
    cache = { text: null };
    lastMeta = '';
    loadEditor();
    edScroll.scrollTop = 0;
    saveNow();
    showView(currentView);
  }

  function openProject(id) {
    if (id !== store.currentId) switchProject(id);
    showView('write');
  }

  $('#libFeat').addEventListener('click', function (e) {
    if (e.target.closest('[data-lib="continue"]')) showView('write');
  });

  var actProject = null;
  $('#libList').addEventListener('click', function (e) {
    var row = e.target.closest('.lrow'); var b = e.target.closest('button');
    if (!row) return;
    var id = row.getAttribute('data-id');
    if (!b || b.getAttribute('data-a') === 'open') { openProject(id); return; }
    actProject = id;
    var p = projById(id);
    $('#paEyebrow').textContent = 'SENARYO · ' + timeAgo(p.updated).toLocaleUpperCase('tr-TR');
    $('#paTitle').textContent = projectTitle(p);
    openSheet('#sheetProjAct');
  });

  $('#sheetProjAct').addEventListener('click', function (e) {
    var b = e.target.closest('[data-pa]'); if (!b) return;
    var a = b.getAttribute('data-pa'), id = actProject;
    var p = projById(id);
    closeSheet();
    if (!p) return;
    if (a === 'open') openProject(id);
    else if (a === 'rename') renameProject(id);
    else if (a === 'copy') {
      var name = projectTitle(p) + ' (kopya)';
      var c = makeProject(name, withTitle(p.text, name));
      c.target = p.target;
      store.projects.push(c);
      saveNow();
      renderLibrary();
      toast('Kopyası oluşturuldu');
    } else if (a === 'del') {
      confirmAsk('“' + projectTitle(p) + '” kalıcı olarak silinsin mi?', 'Sil').then(function (v) {
        if (v === null) return;
        store.projects = store.projects.filter(function (x) { return x.id !== id; });
        if (!store.projects.length) store.projects.push(makeProject('Adsız', template('Adsız')));
        if (store.currentId === id) {
          var next = store.projects.slice().sort(function (x, y) { return y.updated - x.updated; })[0];
          switchProject(next.id);
        } else { saveNow(); renderLibrary(); }
        toast('Senaryo silindi');
      });
    }
  });

  // --- Yeni senaryo ---
  var TPL_HINT = {
    blank: 'Sadece başlık sayfası. İlk sahneyi sen kurarsın.',
    skeleton: 'Giriş, kırılma, gelişme ve son için basılmayan notlarla başlar. Her bölümün altına sahnelerini yazarsın.'
  };
  function skeleton(name) {
    return template(name) +
      '# Giriş\n\n= Kahramanını ve dünyasını tanıt. Neyi istiyor, neyi eksik?\n\n' +
      '# Kırılma\n\n= Bir şey olur ve her şey değişir.\n\n' +
      '# Gelişme\n\n= Kahraman bir engelle karşılaşır, bir seçim yapmak zorunda kalır.\n\n' +
      '# Son\n\n= Seçim yapılır. Kahraman artık başka biri. Son görüntü ne?\n\n';
  }
  $('#newTpl').addEventListener('segchange', function (e) { $('#newTplHint').textContent = TPL_HINT[e.detail]; });
  $('#btnNewProject').addEventListener('click', function () {
    $('#newName').value = '';
    setSeg('#newTpl', 'blank'); setSeg('#newTarget', '10');
    $('#newTplHint').textContent = TPL_HINT.blank;
    openSheet('#sheetNew');
    setTimeout(function () { $('#newName').focus(); }, 260);
  });
  function createProject() {
    var name = $('#newName').value.trim() || 'Adsız';
    var tpl = segValue('#newTpl');
    var p = makeProject(name, tpl === 'skeleton' ? skeleton(name) : template(name));
    p.target = parseInt(segValue('#newTarget'), 10) || 0;
    store.projects.push(p);
    closeSheet();
    switchProject(p.id);
    showView('write');
    var lines = ed.value.split('\n');
    var pos = ed.value.length;
    if (tpl === 'skeleton') {
      // imleç "Giriş" notunun altına
      var k = lines.indexOf('# Kırılma');
      pos = 0; for (var i = 0; i < k - 1; i++) pos += lines[i].length + 1;
      pos -= 1; // "Giriş" notunun satır sonu: Enter'a basınca yeni sahne açılır
    }
    ed.focus(); ed.setSelectionRange(pos, pos);
    done('Yeni senaryo hazır');
  }
  $('#btnNewCreate').addEventListener('click', createProject);
  $('#newName').addEventListener('keydown', function (e) { if (e.key === 'Enter') createProject(); });
  $('#btnImport').addEventListener('click', function () {
    if (native && native.openFile) native.openFile(); else $('#fileInput').click();
  });

  // ---------------- Menü ----------------
  $('#btnMore').addEventListener('click', function () { openSheet('#sheetMore'); });
  $('#sheetMore').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var act = b.getAttribute('data-act');
    closeSheet();
    var p = cur();
    var fname = projectTitle(p).replace(/[\\/:*?"<>|]+/g, '').trim() || 'senaryo';
    if (act === 'pdf') exportPdf();
    else if (act === 'save') {
      var content = F.toPortableFountain(p.text);
      if (native && native.saveFile) native.saveFile(fname + '.fountain', 'text/plain', content);
      else downloadFile(fname + '.fountain', content);
    } else if (act === 'share') {
      if (native && native.shareText) native.shareText(projectTitle(p), F.toPortableFountain(p.text));
      else if (navigator.share) navigator.share({ title: projectTitle(p), text: p.text }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(p.text).then(function () { toast('Panoya kopyalandı'); });
    } else if (act === 'open') {
      if (native && native.openFile) native.openFile();
      else $('#fileInput').click();
    } else if (act === 'rename') renameProject(store.currentId);
    else if (act === 'settings') openSettings();
    else if (act === 'help') openSheet('#sheetHelp');
  });

  function renameProject(id) {
    var p = projById(id);
    ask('Yeni adı ne olsun?', projectTitle(p), { eyebrow: 'AD', ok: 'Kaydet' }).then(function (v) {
      if (v === null || !v.trim()) return;
      v = v.trim();
      p.name = v;
      if (id === store.currentId) setText(withTitle(ed.value, v));
      else { p.text = withTitle(p.text, v); saveNow(); }
      updateHeader();
      if (currentView === 'library') renderLibrary();
    });
  }

  function downloadFile(name, content) {
    var blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  function importText(name, text) {
    if (text == null) return;
    var base = String(name || 'İçe aktarılan').replace(/\.(fountain|spmd|txt)$/i, '');
    var p = makeProject(base, String(text).replace(/\r\n?/g, '\n'));
    store.projects.push(p);
    switchProject(p.id);
    showView('write');
    toast('“' + projectTitle(p) + '” açıldı');
  }
  window.sahneOnFileOpened = importText;

  var fileInput = document.createElement('input');
  fileInput.type = 'file'; fileInput.id = 'fileInput'; fileInput.accept = '.fountain,.txt,.spmd,text/plain';
  fileInput.style.display = 'none';
  document.body.appendChild(fileInput);
  fileInput.addEventListener('change', function () {
    var f = fileInput.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () { importText(f.name, r.result); fileInput.value = ''; };
    r.readAsText(f);
  });

  // ---------------- Ayarlar ----------------
  function applySettings() {
    var s = store.settings;
    document.documentElement.style.setProperty('--ed-size', s.font + 'px');
    if (s.theme === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', s.theme);
    if (native && native.setBarColor) {
      var bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
      var dark = s.theme === 'dark' || (s.theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      try { native.setBarColor(bg, dark); } catch (e) { /* eski sürüm */ }
    }
  }
  function openSettings() {
    var s = store.settings;
    setSeg('#setFont', s.font);
    setSeg('#setTheme', s.theme);
    $('#setSceneNums').checked = !!s.sceneNums;
    $('#setTitlePage').checked = !!s.titlePage;
    $('#setTarget').value = cur().target || '';
    openSheet('#sheetSettings');
  }
  $('#setFont').addEventListener('segchange', function (e) { store.settings.font = +e.detail; applySettings(); renderHL(); saveNow(); });
  $('#setTheme').addEventListener('segchange', function (e) {
    store.settings.theme = e.detail;
    if (document.startViewTransition && !reduceMotion) document.startViewTransition(applySettings);
    else applySettings();
    saveNow();
  });
  $('#setSceneNums').addEventListener('change', function (e) { store.settings.sceneNums = e.target.checked; saveNow(); });
  $('#setTitlePage').addEventListener('change', function (e) { store.settings.titlePage = e.target.checked; saveNow(); });
  $('#setTarget').addEventListener('change', function (e) {
    var n = parseInt(e.target.value, 10); cur().target = n > 0 && n <= 240 ? n : 0; saveNow();
  });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySettings);

  // ---------------- Bildirim ----------------
  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }
  // Kaydedildi: ortada halka + kiremit tik, kısa titreşim
  function done(msg) {
    var wrap = $('#doneWrap');
    wrap.innerHTML = '<div class="done"><svg viewBox="0 0 80 80"><circle class="c" cx="40" cy="40" r="36"/><path class="t" d="M26 41l9 9 19-20"/></svg><b>' + F.escapeHtml(msg) + '</b></div>';
    try { if (navigator.vibrate) navigator.vibrate([20, 60, 30]); } catch (e) { /* yok */ }
    var card = wrap.firstChild;
    setTimeout(function () { card.classList.add('out'); }, reduceMotion ? 900 : 1450);
    setTimeout(function () { if (wrap.firstChild === card) wrap.innerHTML = ''; }, reduceMotion ? 1000 : 1750);
  }
  window.sahneToast = function (msg) { if (msg === 'Kaydedildi') done('Kaydedildi, afiyet olsun'); else toast(msg); };

  // ---------------- Android köprüsü ----------------
  window.sahneBack = function () {
    if (closeSheet()) return true;
    if (document.activeElement === ed) { ed.blur(); return true; }
    if (currentView !== 'write' && currentView !== 'library') { showView('write'); return true; }
    return false;
  };
  window.sahneFlush = function () { cur().text = ed.value; saveNow(); };
  window.addEventListener('pagehide', window.sahneFlush);
  document.addEventListener('visibilitychange', function () { if (document.hidden) window.sahneFlush(); });

  // ---------------- Başlat ----------------
  applySettings();
  loadEditor();
  showView(store.view || 'write');
  saveNow();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(renderHL);
})();
