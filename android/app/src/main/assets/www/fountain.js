/*
 * Sahne — Fountain ayrıştırıcı, sayfa hesabı ve istatistik.
 * Fountain sözdizimi: https://fountain.io/syntax
 * Türkçe eklentiler: "İÇ." / "DIŞ." / "İÇ/DIŞ." sahne başlıkları ve
 * "KES:", "KESME:" gibi Türkçe geçişler tanınır.
 */
(function (root) {
  'use strict';

  var SCENE_RE = /^(INT\.?\/EXT|INT|EXT|EST|I\/E)[.\s]|^(İÇ\/DIŞ|İÇ-DIŞ|İÇ|IÇ|DIŞ)\./;
  var TURKISH_SCENE_RE = /^(İÇ\/DIŞ|İÇ-DIŞ|İÇ|IÇ|DIŞ)\./;
  var TRANSITIONS = ['KES:', 'KESME:', 'GEÇİŞ:', 'KARARMA.', 'KARARMA:', 'AÇILMA:', 'FADE IN:', 'FADE OUT.', 'FADE TO BLACK.'];
  var TITLE_KEYS = ['title', 'credit', 'author', 'authors', 'source', 'draft date', 'date', 'contact', 'notes', 'copyright', 'revision',
    'başlık', 'yazan', 'yazar', 'yazarlar', 'senaryo', 'kaynak', 'tarih', 'taslak tarihi', 'iletişim', 'notlar'];

  // Standart senaryo sayfası (12 pt Courier): satır başına karakter genişlikleri.
  var WIDTH = { action: 61, scene_heading: 61, transition: 61, centered: 61, character: 38, dialogue: 35, parenthetical: 26, lyrics: 35 };
  var LINES_PER_PAGE = 55;

  function upperTR(s) { return s.toLocaleUpperCase('tr-TR'); }

  function sceneMatch(t) {
    return SCENE_RE.test(t.toUpperCase()) || SCENE_RE.test(upperTR(t));
  }

  function isUpper(s) {
    var core = s.replace(/\(.*?\)/g, '').replace(/\^\s*$/, '').trim();
    if (!/\p{L}/u.test(core)) return false;
    return core === core.toUpperCase() || core === upperTR(core);
  }

  function characterName(text) {
    return text.replace(/^@/, '').replace(/\^\s*$/, '').replace(/\(.*?\)/g, '').trim();
  }

  function isBlank(lines, k) {
    return k < 0 || k >= lines.length || lines[k].trim() === '';
  }

  function parseTitle(lines) {
    var title = {}, order = [];
    var first = -1;
    for (var k = 0; k < lines.length; k++) { if (lines[k].trim() !== '') { first = k; break; } }
    if (first < 0) return { title: title, order: order, end: 0 };
    var m = /^([\p{L} ]+):\s*(.*)$/u.exec(lines[first]);
    if (!m) return { title: title, order: order, end: 0 };
    var key0 = m[1].trim();
    var known = TITLE_KEYS.indexOf(key0.toLocaleLowerCase('tr-TR')) >= 0 || TITLE_KEYS.indexOf(key0.toLowerCase()) >= 0;
    if (!known && isUpper(key0)) return { title: title, order: order, end: 0 };

    var key = null, i = first;
    for (; i < lines.length; i++) {
      var line = lines[i];
      if (line.trim() === '') break;
      var km = /^([\p{L} ]+):\s*(.*)$/u.exec(line);
      if (km && !/^\s/.test(line)) {
        key = km[1].trim().toLocaleLowerCase('tr-TR');
        title[key] = km[2].trim();
        order.push(key);
      } else if (key) {
        title[key] = (title[key] ? title[key] + '\n' : '') + line.trim();
      }
    }
    return { title: title, order: order, end: i };
  }

  /**
   * Metni öğelere (token) ayırır. Her öğe: { type, text, line, endLine, ... }
   * line / endLine: metindeki 0 tabanlı satır aralığı (endLine dahil).
   */
  function parse(src) {
    var text = String(src == null ? '' : src).replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
    // Boneyard /* ... */ — satır sayısını koruyarak sil
    text = text.replace(/\/\*[\s\S]*?\*\//g, function (m) { return m.replace(/[^\n]/g, ''); });
    var lines = text.split('\n');
    var tp = parseTitle(lines);
    var tokens = [];
    var inDialogue = false;
    var last = null;

    function push(tok) { tokens.push(tok); last = tok; return tok; }

    for (var i = tp.end; i < lines.length; i++) {
      var raw = lines[i];
      var t = raw.trim();
      if (t === '') { inDialogue = false; last = null; continue; }
      var prevBlank = i === tp.end || isBlank(lines, i - 1);
      var nextBlank = isBlank(lines, i + 1);

      if (inDialogue) {
        if (/^\(.*\)$/.test(t)) {
          push({ type: 'parenthetical', text: t, line: i, endLine: i });
        } else if (last && last.type === 'dialogue') {
          last.text += '\n' + t; last.endLine = i;
        } else {
          push({ type: 'dialogue', text: t, line: i, endLine: i });
        }
        continue;
      }

      var m;
      if (/^={3,}$/.test(t)) { push({ type: 'page_break', text: '', line: i, endLine: i }); continue; }
      if ((m = /^(#+)\s*(.*)$/.exec(t))) { push({ type: 'section', level: m[1].length, text: m[2], line: i, endLine: i }); continue; }
      if ((m = /^=(?!=)\s*(.*)$/.exec(t))) { push({ type: 'synopsis', text: m[1], line: i, endLine: i }); continue; }
      if (/^\[\[[\s\S]*\]\]$/.test(t)) { push({ type: 'note', text: t.slice(2, -2).trim(), line: i, endLine: i }); continue; }

      var forcedScene = /^\.[^.]/.test(t);
      if (forcedScene || (prevBlank && sceneMatch(t))) {
        var h = forcedScene ? t.slice(1).trim() : t;
        var num = null;
        var nm = /\s*#([^#\s]+)#\s*$/.exec(h);
        if (nm) { num = nm[1]; h = h.slice(0, nm.index).trim(); }
        push({ type: 'scene_heading', text: upperTR(h), number: num, line: i, endLine: i });
        last = null;
        continue;
      }

      if (/^>.*<$/.test(t)) { push({ type: 'centered', text: t.slice(1, -1).trim(), line: i, endLine: i }); continue; }
      if (/^>/.test(t)) { push({ type: 'transition', text: t.slice(1).trim(), line: i, endLine: i }); continue; }
      if (prevBlank && nextBlank && isUpper(t) && (/TO:$/.test(t) || TRANSITIONS.indexOf(upperTR(t)) >= 0)) {
        push({ type: 'transition', text: t, line: i, endLine: i }); continue;
      }
      if (/^~/.test(t)) { push({ type: 'lyrics', text: t.slice(1).trim(), line: i, endLine: i }); continue; }

      var forcedChar = /^@/.test(t);
      if (forcedChar || (prevBlank && !nextBlank && !/^!/.test(t) && t.length <= 50 && isUpper(t) && !/:$/.test(t))) {
        var dual = /\^\s*$/.test(t);
        var ctext = t.replace(/^@/, '').replace(/\^\s*$/, '').trim();
        push({ type: 'character', text: ctext, name: characterName(ctext), dual: dual, line: i, endLine: i });
        inDialogue = true;
        continue;
      }

      var at = /^!/.test(t) ? raw.replace(/^\s*!/, '') : raw;
      if (last && last.type === 'action' && !prevBlank) {
        last.text += '\n' + at.replace(/\s+$/, ''); last.endLine = i;
      } else {
        push({ type: 'action', text: at.replace(/\s+$/, ''), line: i, endLine: i });
      }
    }
    return { title: tp.title, titleOrder: tp.order, titleEnd: tp.end, tokens: tokens, lineCount: lines.length };
  }

  // ---------- Satır / sayfa hesabı ----------

  function plain(s) {
    return s.replace(/\[\[[\s\S]*?\]\]/g, '').replace(/\\([*_])/g, '$1').replace(/[*_]/g, '');
  }

  function wrapLines(text, width) {
    var total = 0;
    plain(text).split('\n').forEach(function (line) {
      var words = line.split(/\s+/).filter(Boolean);
      if (!words.length) { total += 1; return; }
      var n = 1, cur = 0;
      words.forEach(function (w) {
        var len = w.length;
        var add = cur === 0 ? len : cur + 1 + len;
        if (add <= width) { cur = add; return; }
        if (cur > 0) n++;
        while (len > width) { len -= width; n++; }
        cur = len;
      });
      total += n;
    });
    return total;
  }

  function isPrinted(tok) {
    return tok.type !== 'section' && tok.type !== 'synopsis' && tok.type !== 'note' && tok.type !== 'page_break';
  }

  function tokenHeight(tok) {
    if (!isPrinted(tok)) return 0;
    var w = WIDTH[tok.type] || 61;
    var body = wrapLines(tok.text, w);
    var gap = (tok.type === 'dialogue' || tok.type === 'parenthetical') ? 0 : 1;
    return gap + body;
  }

  /** Öğeleri sayfalara böler. Karakter + diyaloğu birlikte tutar. */
  function paginate(doc) {
    var pages = [[]], used = 0, toks = doc.tokens;
    for (var i = 0; i < toks.length; i++) {
      var tok = toks[i];
      if (tok.type === 'page_break') { if (pages[pages.length - 1].length) { pages.push([]); used = 0; } continue; }
      if (!isPrinted(tok)) { pages[pages.length - 1].push(tok); continue; }
      var group = [tok], h = tokenHeight(tok);
      if (tok.type === 'character') {
        while (i + 1 < toks.length && (toks[i + 1].type === 'dialogue' || toks[i + 1].type === 'parenthetical')) {
          i++; group.push(toks[i]); h += tokenHeight(toks[i]);
        }
        // Aynı anda konuşma (^): ikinci blok yan yana basılır, aynı sayfada kalmalı
        if (i + 1 < toks.length && toks[i + 1].type === 'character' && toks[i + 1].dual) {
          i++; group.push(toks[i]);
          var h2 = tokenHeight(toks[i]);
          while (i + 1 < toks.length && (toks[i + 1].type === 'dialogue' || toks[i + 1].type === 'parenthetical')) {
            i++; group.push(toks[i]); h2 += tokenHeight(toks[i]);
          }
          h = Math.max(h, h2);
        }
      }
      var top = used === 0 ? 1 : 0; // sayfa başındaki boş satır sayılmaz
      if (used > 0 && used + h > LINES_PER_PAGE) { pages.push([]); used = 0; top = 1; }
      used += h - top;
      for (var g = 0; g < group.length; g++) pages[pages.length - 1].push(group[g]);
    }
    if (pages.length > 1 && pages[pages.length - 1].length === 0) pages.pop();
    return pages;
  }

  // ---------- Sahneler ve istatistik ----------

  function splitHeading(h) {
    var prefix = '', rest = h;
    var m = /^(INT\.?\/EXT\.?|INT\.?|EXT\.?|EST\.?|I\/E\.?|İÇ\/DIŞ\.|İÇ-DIŞ\.|İÇ\.|IÇ\.|DIŞ\.)\s*/.exec(h);
    if (m) { prefix = m[1]; rest = h.slice(m[0].length); }
    var place = rest, time = '';
    var dash = rest.lastIndexOf(' - ');
    if (dash >= 0) { place = rest.slice(0, dash).trim(); time = rest.slice(dash + 3).trim(); }
    var p = prefix.replace(/\.$/, '');
    var io = /^(INT\/EXT|INT\.\/EXT|I\/E|İÇ\/DIŞ|İÇ-DIŞ)/.test(p) ? 'İç/Dış' : /^(INT|İÇ|IÇ)/.test(p) ? 'İç' : /^(EXT|DIŞ|EST)/.test(p) ? 'Dış' : '';
    return { prefix: prefix, place: place.trim(), time: time, io: io };
  }

  function scenes(doc) {
    var out = [];
    var cur = null;
    doc.tokens.forEach(function (tok) {
      if (tok.type === 'scene_heading') {
        var parts = splitHeading(tok.text);
        cur = { index: out.length, heading: tok.text, number: tok.number, line: tok.line,
          place: parts.place, time: parts.time, io: parts.io, prefix: parts.prefix,
          synopsis: '', synopsisLine: -1, excerpt: '', characters: [], lines: tokenHeight(tok), words: 0 };
        out.push(cur);
        return;
      }
      if (!cur) return;
      cur.lines += tokenHeight(tok);
      if (tok.type === 'synopsis' && !cur.synopsis) { cur.synopsis = tok.text; cur.synopsisLine = tok.line; }
      if (tok.type === 'action' && !cur.excerpt) cur.excerpt = plain(tok.text).replace(/\s+/g, ' ').trim();
      if (tok.type === 'character' && cur.characters.indexOf(tok.name) < 0) cur.characters.push(tok.name);
      if (isPrinted(tok)) cur.words += countWords(tok.text);
    });
    out.forEach(function (s, k) {
      s.endLine = k + 1 < out.length ? out[k + 1].line : doc.lineCount;
      s.eighths = Math.max(1, Math.round(s.lines / LINES_PER_PAGE * 8));
      s.seconds = Math.round(s.lines / LINES_PER_PAGE * 60);
    });
    return out;
  }

  function countWords(s) {
    var m = plain(s).match(/[\p{L}\p{N}'’]+/gu);
    return m ? m.length : 0;
  }

  function stats(doc) {
    var pages = paginate(doc);
    var totalLines = 0;
    doc.tokens.forEach(function (t) { totalLines += tokenHeight(t); });
    var pageCount = totalLines / LINES_PER_PAGE;
    var chars = {}, actionWords = 0, dialogueWords = 0, currentChar = null, sceneList = scenes(doc);
    doc.tokens.forEach(function (tok) {
      if (tok.type === 'character') {
        currentChar = tok.name;
        if (!chars[currentChar]) chars[currentChar] = { name: currentChar, blocks: 0, words: 0, scenes: 0 };
        chars[currentChar].blocks++;
      } else if (tok.type === 'dialogue') {
        var w = countWords(tok.text);
        dialogueWords += w;
        if (currentChar) chars[currentChar].words += w;
      } else if (tok.type === 'action') {
        actionWords += countWords(tok.text); currentChar = null;
      } else if (tok.type !== 'parenthetical') {
        currentChar = null;
      }
    });
    sceneList.forEach(function (s) { s.characters.forEach(function (c) { if (chars[c]) chars[c].scenes++; }); });
    var places = {}, io = {}, times = {};
    sceneList.forEach(function (s) {
      if (s.place) places[s.place] = (places[s.place] || 0) + 1;
      if (s.io) io[s.io] = (io[s.io] || 0) + 1;
      if (s.time) times[s.time] = (times[s.time] || 0) + 1;
    });
    var characters = Object.keys(chars).map(function (k) { return chars[k]; })
      .sort(function (a, b) { return b.words - a.words || b.blocks - a.blocks; });
    return {
      pages: pageCount, printedPages: pages.length, seconds: Math.round(pageCount * 60),
      scenes: sceneList, characters: characters,
      words: actionWords + dialogueWords, actionWords: actionWords, dialogueWords: dialogueWords,
      places: places, io: io, times: times
    };
  }

  // ---------- HTML ----------

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function inline(s) {
    var h = escapeHtml(s.replace(/\[\[[\s\S]*?\]\]/g, '').replace(/\s+$/, ''));
    h = h.replace(/\\\*/g, '&#42;').replace(/\\_/g, '&#95;');
    h = h.replace(/\*\*\*(.+?)\*\*\*/g, '<b><i>$1</i></b>')
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\*(.+?)\*/g, '<i>$1</i>')
      .replace(/_(.+?)_/g, '<u>$1</u>');
    return h.replace(/\n/g, '<br>');
  }

  function fmtEighths(e) {
    var whole = Math.floor(e / 8), rest = e % 8;
    if (!whole) return rest + '/8';
    return rest ? whole + ' ' + rest + '/8' : String(whole);
  }

  function fmtDuration(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    if (!m) return s + ' sn';
    return s ? m + ' dk ' + s + ' sn' : m + ' dk';
  }

  /**
   * Fountain dışa aktarımı: Türkçe sahne başlıkları başka programlarda da
   * tanınsın diye başına "." eklenir (zorunlu sahne başlığı).
   */
  function toPortableFountain(src) {
    var text = String(src || '').replace(/\r\n?/g, '\n');
    var lines = text.split('\n');
    var tp = parseTitle(lines);
    for (var i = tp.end; i < lines.length; i++) {
      var t = lines[i].trim();
      if (!t || !(i === tp.end || isBlank(lines, i - 1))) continue;
      if (TURKISH_SCENE_RE.test(upperTR(t)) && !/^\./.test(t)) lines[i] = '.' + t;
    }
    return lines.join('\n');
  }

  var api = {
    parse: parse, paginate: paginate, scenes: scenes, stats: stats, splitHeading: splitHeading,
    tokenHeight: tokenHeight, inline: inline, escapeHtml: escapeHtml, plain: plain,
    fmtEighths: fmtEighths, fmtDuration: fmtDuration, countWords: countWords, upperTR: upperTR,
    toPortableFountain: toPortableFountain, LINES_PER_PAGE: LINES_PER_PAGE
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Fountain = api;
})(this);
