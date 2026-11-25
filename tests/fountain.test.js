// Çalıştırma: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../android/app/src/main/assets/www/fountain.js');

const types = (doc) => doc.tokens.map((t) => t.type);

test('başlık sayfası okunur', () => {
  const doc = F.parse('Title: Son Tren\nAuthor: Ayşe Yılmaz\nDraft date: 1 Ocak\n\nİÇ. İSTASYON - GECE\n\nBoş peron.');
  assert.equal(doc.title.title, 'Son Tren');
  assert.equal(doc.title.author, 'Ayşe Yılmaz');
  assert.deepEqual(types(doc), ['scene_heading', 'action']);
});

test('Türkçe başlık anahtarları', () => {
  const doc = F.parse('Başlık: Kısa\nYazan: Ali\n\nDIŞ. SOKAK - GÜNDÜZ');
  assert.equal(doc.title['başlık'], 'Kısa');
  assert.equal(doc.tokens[0].type, 'scene_heading');
});

test('İngilizce ve Türkçe sahne başlıkları', () => {
  const doc = F.parse('INT. HOUSE - DAY\n\nText.\n\niç. mutfak - gece\n\nDIŞ. BAHÇE - SABAH\n\nİÇ/DIŞ. ARABA - GECE\n\n.ÇATI KATI');
  const heads = doc.tokens.filter((t) => t.type === 'scene_heading').map((t) => t.text);
  assert.deepEqual(heads, ['INT. HOUSE - DAY', 'İÇ. MUTFAK - GECE', 'DIŞ. BAHÇE - SABAH', 'İÇ/DIŞ. ARABA - GECE', 'ÇATI KATI']);
});

test('noktasız "İç" ile başlayan aksiyon sahne sayılmaz', () => {
  const doc = F.parse('İÇ. EV - GECE\n\nİç ses duyuluyor.');
  assert.deepEqual(types(doc), ['scene_heading', 'action']);
});

test('karakter, parantez ve diyalog', () => {
  const doc = F.parse('İÇ. EV - GECE\n\nAYŞE (D.S.)\n(fısıldayarak)\nBurada mısın?\nCevap ver.\n\nMEHMET ^\nEvet.');
  const t = doc.tokens;
  assert.deepEqual(types(doc), ['scene_heading', 'character', 'parenthetical', 'dialogue', 'character', 'dialogue']);
  assert.equal(t[1].name, 'AYŞE');
  assert.equal(t[3].text, 'Burada mısın?\nCevap ver.');
  assert.equal(t[4].dual, true);
  assert.equal(t[4].name, 'MEHMET');
});

test('geçişler ve ortalanmış metin', () => {
  const doc = F.parse('Aksiyon.\n\nCUT TO:\n\nKES:\n\n> SON <\n\n> KARARIR');
  assert.deepEqual(types(doc), ['action', 'transition', 'transition', 'centered', 'transition']);
});

test('notlar, bölümler, özet, boneyard ve sayfa sonu', () => {
  const doc = F.parse('# Birinci Perde\n\n= Kahraman uyanır.\n\n[[bunu kısalt]]\n\n/* silinen\nkısım */\n\n===\n\nAksiyon.');
  assert.deepEqual(types(doc), ['section', 'synopsis', 'note', 'page_break', 'action']);
  assert.equal(doc.tokens[4].line, 11);
});

test('sahne numarası ve sahne listesi', () => {
  const src = 'İÇ. EV - GECE #1#\n\n= Ayşe yalnız.\n\nAYŞE\nMerhaba.\n\nDIŞ. SOKAK - GÜNDÜZ\n\nAraba geçer.';
  const doc = F.parse(src);
  const sc = F.scenes(doc);
  assert.equal(sc.length, 2);
  assert.equal(sc[0].number, '1');
  assert.equal(sc[0].place, 'EV');
  assert.equal(sc[0].time, 'GECE');
  assert.equal(sc[0].io, 'İç');
  assert.equal(sc[0].synopsis, 'Ayşe yalnız.');
  assert.deepEqual(sc[0].characters, ['AYŞE']);
  assert.equal(sc[0].endLine, 7);
  assert.equal(sc[1].io, 'Dış');
  assert.equal(sc[1].excerpt, 'Araba geçer.');
});

test('istatistik: kelime ve karakterler', () => {
  const doc = F.parse('İÇ. EV - GECE\n\nAyşe kapıyı açar.\n\nAYŞE\nKim var orada?\n\nMEHMET\nBenim.\n\nAYŞE\nGir.');
  const s = F.stats(doc);
  assert.equal(s.actionWords, 3);
  assert.equal(s.dialogueWords, 5);
  assert.equal(s.characters[0].name, 'AYŞE');
  assert.equal(s.characters[0].blocks, 2);
  assert.equal(s.characters[0].words, 4);
  assert.equal(s.characters[0].scenes, 1);
});

test('sayfalama: uzun metin birden çok sayfaya bölünür, süre ~ sayfa', () => {
  let src = 'İÇ. EV - GECE\n\n';
  for (let i = 0; i < 60; i++) src += 'Kısa bir aksiyon satırı burada.\n\n';
  const doc = F.parse(src);
  const pages = F.paginate(doc);
  assert.equal(pages.length, 3);
  const s = F.stats(doc);
  assert.ok(s.pages > 2 && s.pages < 2.4, String(s.pages));
  assert.equal(s.seconds, Math.round(s.pages * 60));
});

test('karakter ve diyalog aynı sayfada kalır', () => {
  let src = '';
  for (let i = 0; i < 26; i++) src += 'Aksiyon satırı.\n\n';
  src += 'AYŞE\nBir.\nİki.\nÜç.\n';
  const pages = F.paginate(F.parse(src));
  const p = pages.findIndex((pg) => pg.some((t) => t.type === 'character'));
  assert.ok(pages[p].some((t) => t.type === 'dialogue'));
});

test('aynı anda konuşma blokları aynı sayfada kalır', () => {
  let src = '';
  for (let i = 0; i < 25; i++) src += 'Aksiyon satırı.\n\n';
  src += 'AYŞE\nBir.\nİki.\n\nALİ ^\nÜç.\nDört.\n';
  const pages = F.paginate(F.parse(src));
  const p = pages.findIndex((pg) => pg.some((t) => t.type === 'character'));
  assert.equal(pages[p].filter((t) => t.type === 'character').length, 2);
});

test('satır kaydırma hesabı', () => {
  const long = 'kelime '.repeat(20).trim(); // 139 karakter
  assert.equal(F.tokenHeight({ type: 'action', text: long }), 1 + 3);
  assert.equal(F.tokenHeight({ type: 'dialogue', text: long }), 4);
  assert.equal(F.tokenHeight({ type: 'note', text: long }), 0);
});

test('vurgu ve kaçış', () => {
  assert.equal(F.inline('*eğik* **kalın** _alt_ <x> [[not]]'), '<i>eğik</i> <b>kalın</b> <u>alt</u> &lt;x&gt;');
});

test('taşınabilir Fountain: Türkçe başlıklara nokta eklenir', () => {
  const out = F.toPortableFountain('Title: X\n\nİÇ. EV - GECE\n\nINT. HOUSE\n\n.ZATEN');
  assert.equal(out, 'Title: X\n\n.İÇ. EV - GECE\n\nINT. HOUSE\n\n.ZATEN');
});

test('süre ve sekizlik biçimi', () => {
  assert.equal(F.fmtDuration(45), '45 sn');
  assert.equal(F.fmtDuration(120), '2 dk');
  assert.equal(F.fmtDuration(150), '2 dk 30 sn');
  assert.equal(F.fmtEighths(3), '3/8');
  assert.equal(F.fmtEighths(8), '1');
  assert.equal(F.fmtEighths(11), '1 3/8');
});
