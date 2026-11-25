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

  function updateHeader() {
    var a = analysis();
    var p = cur();
    $('#docTitle').textContent = projectTitle(p, a.doc);
    $('#docMeta').textContent = fmtPages(a.stats.pages) + ' · ≈ ' + F.fmtDuration(a.stats.seconds) +
      ' · ' + a.stats.scenes.length + ' sahne';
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
  $$('.seg').forEach(function (seg) {
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      setSeg('#' + seg.id, b.getAttribute('data-v'));
      seg.dispatchEvent(new CustomEvent('segchange', { detail: b.getAttribute('data-v') }));
    });
  });

  function chipsHtml(items, attr) {
    return items.map(function (it) {
      return '<button data-' + attr + '="' + F.escapeHtml(it) + '">' + F.escapeHtml(it) + '</button>';
    }).join('');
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
    $('#charChips').innerHTML = chars.length ? chipsHtml(chars, 'char') : '<span class="empty-chip">Henüz karakter yok. Aşağıya bir ad yaz.</span>';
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
  function confirmAsk(title, ok) { return ask(title, '', { confirm: true, ok: ok || 'Evet' }); }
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
    currentView = v;
    $$('.view').forEach(function (el) { el.classList.toggle('active', el.id === 'view-' + v); });
    $$('#tabs button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === v); });
    if (v === 'preview') renderPreview();
    if (v === 'scenes') renderScenes();
    if (v === 'stats') renderStats();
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
        var nums = s.sceneNums ? '<span class="num">' + F.escapeHtml(String(n)) + '</span><span class="num r">' + F.escapeHtml(String(n)) + '</span>' : '';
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
    $('#pages').innerHTML = html || '<div class="empty">Önizlenecek bir şey yok. “Yaz” sekmesinden başla.</div>';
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
    setText((pre.length ? pre.join('\n') + '\n\n' : '') + body + '\n', 'Sahne ' + (d < 0 ? 'yukarı' : 'aşağı') + ' taşındı');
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
    ask('Sahne özeti', s.synopsis, { placeholder: 'Bu sahnede ne oluyor?' }).then(function (v) {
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
    $('#sceneSummary').textContent = sc.length
      ? sc.length + ' sahne · ' + places + ' mekân · ' + F.fmtEighths(totalE) + ' sayfa · ≈ ' + F.fmtDuration(st.seconds)
      : '';
    if (!sc.length) {
      $('#sceneList').innerHTML = '<div class="empty">Henüz sahne yok.<br>Sahne başlığı <b>İÇ.</b> ya da <b>DIŞ.</b> ile başlar.</div>';
      return;
    }
    $('#sceneList').innerHTML = sc.map(function (s, k) {
      var body = s.synopsis
        ? '<div class="syn">' + F.escapeHtml(s.synopsis) + '</div>'
        : (s.excerpt ? '<div class="exc">' + F.escapeHtml(s.excerpt) + '</div>' : '<div class="syn none">Boş sahne</div>');
      var chars = s.characters.length ? '<div class="card-chars">' + s.characters.map(function (c) { return '<span class="tag">' + F.escapeHtml(c) + '</span>'; }).join('') + '</div>' : '';
      return '<div class="card" data-k="' + k + '">' +
        '<div class="card-top"><span class="card-num">' + F.escapeHtml(String(s.number || k + 1)) + '</span>' +
        '<span class="card-head">' + F.escapeHtml(s.heading) + '</span>' +
        '<span class="card-len">' + F.fmtEighths(s.eighths) + ' sf · ' + F.fmtDuration(s.seconds) + '</span></div>' +
        '<div class="card-body">' + body + chars + '</div>' +
        '<div class="card-actions">' +
        '<button class="go" data-a="go">Git</button>' +
        '<button data-a="syn">Özet</button>' +
        '<button data-a="up" aria-label="Yukarı taşı"' + (k === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button data-a="down" aria-label="Aşağı taşı"' + (k === sc.length - 1 ? ' disabled' : '') + '>↓</button>' +
        '<button data-a="del">Sil</button>' +
        '</div></div>';
    }).join('');
  }
  $('#sceneList').addEventListener('click', function (e) {
    var card = e.target.closest('.card'); if (!card) return;
    var k = +card.getAttribute('data-k');
    var b = e.target.closest('button');
    var a = b ? b.getAttribute('data-a') : 'go';
    var s = analysis().stats.scenes[k];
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
  var PALETTE = ['var(--accent)', 'var(--hl-char)', 'var(--hl-note)', 'var(--hl-trans)', '#c9a227', 'var(--muted)'];

  function barRows(items, max) {
    return '<div class="bars">' + items.map(function (it) {
      var w = max ? Math.max(2, Math.round(it.value / max * 100)) : 0;
      return '<div class="bar-row"><span class="n">' + F.escapeHtml(it.name) + '</span>' +
        '<span class="b"><i style="width:' + w + '%"></i></span><span class="c">' + it.label + '</span></div>';
    }).join('') + '</div>';
  }

  function splitBar(entries) {
    var total = entries.reduce(function (n, e) { return n + e.value; }, 0) || 1;
    var bar = '<div class="split">' + entries.map(function (e, i) {
      return e.value ? '<i style="flex:' + e.value + ';background:' + PALETTE[i % PALETTE.length] + '"></i>' : '';
    }).join('') + '</div>';
    var legend = '<div class="legend">' + entries.map(function (e, i) {
      return '<span style="--c:' + PALETTE[i % PALETTE.length] + '">' + F.escapeHtml(e.name) + ' · ' + Math.round(e.value / total * 100) + '%</span>';
    }).join('') + '</div>';
    return bar + legend;
  }

  function renderStats() {
    var st = analysis().stats;
    var p = cur();
    var el = $('#statsBody');
    if (!st.words && !st.scenes.length) {
      el.innerHTML = '<div class="empty">Analiz için önce biraz yaz.</div>';
      return;
    }
    var sc = st.scenes;
    var avgE = sc.length ? Math.round(sc.reduce(function (n, s) { return n + s.eighths; }, 0) / sc.length) : 0;
    var dlgPct = st.words ? Math.round(st.dialogueWords / st.words * 100) : 0;
    var html = '<div class="tiles">' +
      '<div class="tile"><div class="k">Tahmini süre</div><div class="v">' + F.fmtDuration(st.seconds) + '</div><div class="s">1 sayfa ≈ 1 dakika</div></div>' +
      '<div class="tile"><div class="k">Sayfa</div><div class="v">' + st.pages.toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + '</div><div class="s">A4, 12 pt Courier</div></div>' +
      '<div class="tile"><div class="k">Sahne</div><div class="v">' + sc.length + '</div><div class="s">' + (sc.length ? 'ort. ' + F.fmtEighths(avgE) + ' sayfa' : '—') + '</div></div>' +
      '<div class="tile"><div class="k">Kelime</div><div class="v">' + st.words.toLocaleString('tr-TR') + '</div><div class="s">%' + dlgPct + ' diyalog</div></div>' +
      '</div>';

    // Hedef süre
    html += '<div class="block"><h3>Hedef süre</h3>';
    if (p.target > 0) {
      var pct = Math.round(st.seconds / (p.target * 60) * 100);
      html += '<div class="progress' + (pct > 100 ? ' over' : '') + '"><i style="width:' + Math.min(100, pct) + '%"></i></div>' +
        '<div class="note">' + F.fmtDuration(st.seconds) + ' / ' + p.target + ' dk · %' + pct +
        (pct > 110 ? ' — hedefi aşıyorsun, kısaltılabilecek sahnelere bak.' : pct >= 90 ? ' — hedefe çok yakın.' : '') +
        ' <button class="text-btn" data-act="target">Değiştir</button></div>';
    } else {
      html += '<div class="note">Kısa filmin kaç dakika olacak? Bir hedef belirlersen ilerlemeni burada görürsün. ' +
        '<button class="text-btn" data-act="target">Hedef belirle</button></div>';
    }
    html += '</div>';

    // Karakterler
    if (st.characters.length) {
      var maxW = Math.max.apply(null, st.characters.map(function (c) { return c.words; })) || 1;
      html += '<div class="block"><h3>Karakterler · diyalog payı</h3>' + barRows(st.characters.map(function (c) {
        return { name: c.name, value: c.words, label: c.blocks + ' replik · ' + c.scenes + ' sahne' };
      }), maxW) + '</div>';
    }

    // Diyalog / aksiyon
    if (st.words) {
      html += '<div class="block"><h3>Diyalog ve aksiyon dengesi</h3>' +
        splitBar([{ name: 'Diyalog', value: st.dialogueWords }, { name: 'Aksiyon', value: st.actionWords }]) +
        '<div class="note">Kısa filmlerde görüntüyle anlatım önemlidir; diyalog payı çok yüksekse bazı replikleri aksiyona çevirmeyi düşün.</div></div>';
    }

    // Sahne uzunlukları
    if (sc.length) {
      var maxL = Math.max.apply(null, sc.map(function (s) { return s.eighths; }));
      html += '<div class="block"><h3>Sahne uzunlukları</h3>' + barRows(sc.map(function (s, k) {
        return { name: (s.number || k + 1) + '. ' + (s.place || s.heading), value: s.eighths, label: F.fmtEighths(s.eighths) + ' sf' };
      }), maxL) + '</div>';
    }

    // Mekânlar (çekim planı için)
    var places = Object.keys(st.places);
    if (places.length) {
      places.sort(function (a, b) { return st.places[b] - st.places[a]; });
      var placeLen = {};
      sc.forEach(function (s) { if (s.place) placeLen[s.place] = (placeLen[s.place] || 0) + s.eighths; });
      var maxP = Math.max.apply(null, places.map(function (k) { return placeLen[k] || 0; })) || 1;
      html += '<div class="block"><h3>Mekânlar</h3>' + barRows(places.map(function (k) {
        return { name: k, value: placeLen[k] || 0, label: st.places[k] + ' sahne · ' + F.fmtEighths(placeLen[k] || 0) + ' sf' };
      }), maxP) + '<div class="note">Aynı mekândaki sahneler genelde aynı gün çekilir.</div></div>';
    }

    var io = Object.keys(st.io), times = Object.keys(st.times);
    if (io.length || times.length) {
      html += '<div class="block"><h3>İç / dış ve zaman</h3>';
      if (io.length) html += splitBar(io.map(function (k) { return { name: k, value: st.io[k] }; }));
      if (times.length) html += '<div class="kv" style="margin-top:12px">' + times.map(function (k) { return '<span class="tag">' + F.escapeHtml(k) + ' · ' + st.times[k] + '</span>'; }).join('') + '</div>';
      html += '</div>';
    }
    el.innerHTML = html;
  }
  $('#statsBody').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act="target"]'); if (b) askTarget();
  });

  function askTarget() {
    var p = cur();
    ask('Hedef süre (dakika)', p.target ? String(p.target) : '', { placeholder: 'ör. 10' }).then(function (v) {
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

  function renderProjects() {
    var list = store.projects.slice().sort(function (a, b) { return b.updated - a.updated; });
    $('#projectList').innerHTML = list.map(function (p) {
      var doc = F.parse(p.text);
      var st = F.stats(doc);
      return '<div class="proj' + (p.id === store.currentId ? ' on' : '') + '" data-id="' + p.id + '">' +
        '<button class="pm" data-a="open"><div class="pt">' + F.escapeHtml(projectTitle(p, doc)) + '</div>' +
        '<div class="ps">' + fmtPages(st.pages) + ' · ' + st.scenes.length + ' sahne · ' + timeAgo(p.updated) + '</div></button>' +
        '<button class="del" data-a="del" aria-label="Sil"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></div>';
    }).join('');
  }

  function switchProject(id) {
    saveNow();
    store.currentId = id;
    cache = { text: null };
    loadEditor();
    edScroll.scrollTop = 0;
    saveNow();
    showView(currentView);
  }

  $('#btnProjects').addEventListener('click', function () { renderProjects(); openSheet('#sheetProjects'); });
  $('#projectList').addEventListener('click', function (e) {
    var row = e.target.closest('.proj'); var b = e.target.closest('button');
    if (!row || !b) return;
    var id = row.getAttribute('data-id');
    if (b.getAttribute('data-a') === 'open') { closeSheet(); switchProject(id); return; }
    var p = store.projects.filter(function (x) { return x.id === id; })[0];
    confirmAsk('“' + projectTitle(p) + '” kalıcı olarak silinsin mi?', 'Sil').then(function (v) {
      if (v === null) return;
      store.projects = store.projects.filter(function (x) { return x.id !== id; });
      if (!store.projects.length) store.projects.push(makeProject('Adsız', template('Adsız')));
      if (store.currentId === id) store.currentId = store.projects[0].id;
      switchProject(store.currentId);
      toast('Senaryo silindi');
    });
  });
  $('#btnNewProject').addEventListener('click', function () {
    ask('Yeni senaryonun adı', '', { placeholder: 'ör. Son Tren', ok: 'Oluştur' }).then(function (v) {
      if (v === null) return;
      var name = v.trim() || 'Adsız';
      var p = makeProject(name, template(name));
      p.target = 10;
      store.projects.push(p);
      switchProject(p.id);
      showView('write');
      var end = ed.value.length;
      ed.focus(); ed.setSelectionRange(end, end);
    });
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
    } else if (act === 'rename') renameProject();
    else if (act === 'settings') openSettings();
    else if (act === 'help') openSheet('#sheetHelp');
  });

  function renameProject() {
    var p = cur();
    ask('Senaryonun adı', projectTitle(p)).then(function (v) {
      if (v === null || !v.trim()) return;
      v = v.trim();
      p.name = v;
      var lines = ed.value.split('\n');
      var doc = parsed();
      var replaced = false;
      for (var i = 0; i < doc.titleEnd; i++) {
        if (/^(title|başlık)\s*:/i.test(lines[i])) { lines[i] = lines[i].replace(/:.*$/, ': ' + v); replaced = true; break; }
      }
      if (replaced) setText(lines.join('\n'));
      else { saveNow(); updateHeader(); }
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
  $('#setTheme').addEventListener('segchange', function (e) { store.settings.theme = e.detail; applySettings(); saveNow(); });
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
  window.sahneToast = toast;

  // ---------------- Android köprüsü ----------------
  window.sahneBack = function () {
    if (closeSheet()) return true;
    if (document.activeElement === ed) { ed.blur(); return true; }
    if (currentView !== 'write') { showView('write'); return true; }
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
