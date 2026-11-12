'use strict';

/* ================================================================ HABERLER
   Akışlar okunur, aynı olayı anlatan haberler tek kartta toplanır.
   Kaynak seçimi, galeri filtresi, arama, takip edilen konular,
   kaydedilenler ve okundu işareti de burada. */

const CATS = [
  ['hepsi', 'Son Haberler'],
  ['takip', 'Takip'],
  ['gundem', 'Gündem'],
  ['dunya', 'Dünya'],
  ['spor', 'Spor'],
  ['tekno', 'Teknoloji & Bilim'],
  ['evrim', 'Evrim Ağacı'],
  ['kayit', 'Kaydedilenler'],
];
const CAT_NAME = Object.fromEntries(CATS);

const FEEDS = [
  { src: 'TRT Haber', cat: 'gundem', url: 'https://www.trthaber.com/gundem_articles.rss' },
  { src: 'NTV', cat: 'gundem', url: 'https://www.ntv.com.tr/gundem.rss' },
  { src: 'AA', cat: 'gundem', url: 'https://www.aa.com.tr/tr/rss/default?cat=guncel' },
  { src: 'TRT Haber', cat: 'dunya', url: 'https://www.trthaber.com/dunya_articles.rss' },
  { src: 'NTV', cat: 'dunya', url: 'https://www.ntv.com.tr/dunya.rss' },
  { src: 'AA', cat: 'dunya', url: 'https://www.aa.com.tr/tr/rss/default?cat=dunya' },
  { src: 'BBC Türkçe', cat: 'dunya', url: 'https://feeds.bbci.co.uk/turkce/rss.xml' },
  { src: 'TRT Haber', cat: 'spor', url: 'https://www.trthaber.com/spor_articles.rss' },
  { src: 'NTV Spor', cat: 'spor', url: 'https://www.ntvspor.net/rss/anasayfa' },
  { src: 'NTV', cat: 'spor', url: 'https://www.ntv.com.tr/sporskor.rss' },
  { src: 'AA', cat: 'spor', url: 'https://www.aa.com.tr/tr/rss/default?cat=spor' },
  { src: 'TRT Haber', cat: 'tekno', url: 'https://www.trthaber.com/bilim_teknoloji_articles.rss' },
  { src: 'NTV', cat: 'tekno', url: 'https://www.ntv.com.tr/teknoloji.rss' },
  { src: 'AA', cat: 'tekno', url: 'https://www.aa.com.tr/tr/rss/default?cat=bilim-teknoloji' },
  { src: 'Webtekno', cat: 'tekno', url: 'https://www.webtekno.com/rss.xml' },
  { src: 'ShiftDelete', cat: 'tekno', url: 'https://shiftdelete.net/feed' },
  { src: 'DonanımHaber', cat: 'tekno', url: 'https://www.donanimhaber.com/rss/tum/' },
  { src: 'Chip', cat: 'tekno', url: 'https://www.chip.com.tr/rss' },
  { src: 'Evrim Ağacı', cat: 'evrim', url: 'https://evrimagaci.org/rss.xml', keepDays: 12 },
];
const SOURCES = [...new Set(FEEDS.map(f => f.src))];

const DAY_MS = 24 * 60 * MIN;
const NEWS_MAX_AGE = 4 * DAY_MS;
const NEWS_PAGE = 30;
const NEWS_KEEP = 110;   // kategori başına saklanan haber
const READ_KEEP = 800;

const news = {
  cat: store.get('news.cat', 'hepsi'),
  shown: NEWS_PAGE,
  loading: false,
  data: store.get('news', null),              // { ts, items, failed }
  off: new Set(store.get('news.off', [])),    // kapatılan kaynaklar
  hideGallery: store.get('news.nogallery', false),
  topics: store.get('news.topics', []),
  saved: store.get('news.saved', []),
  read: new Set(store.get('news.read', [])),
  q: '',
  searching: false,
  groups: [],                                 // aynı olayın haberleri bir arada
  byId: new Map(),
};
if (news.cat === 'takip' && !news.topics.length) news.cat = 'hepsi';

/* ------------------------------------------------------------ akış okuma */

const plain = html => {
  if (!html) return '';
  const doc = new DOMParser().parseFromString('<body>' + html, 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
};
const childText = (el, tag) => {
  const n = el.getElementsByTagName(tag)[0];
  return n ? n.textContent.trim() : '';
};

function feedImage(el, html) {
  for (const tag of ['media:content', 'media:thumbnail', 'enclosure']) {
    for (const n of el.getElementsByTagName(tag)) {
      const url = n.getAttribute('url');
      const kind = n.getAttribute('type') || n.getAttribute('medium') || '';
      if (url && (!kind || kind.includes('image'))) return url;
    }
  }
  const direct = childText(el, 'image');
  if (/^https?:/.test(direct)) return direct;
  const m = /<img[^>]+src=["']([^"']+)["']/i.exec(html);
  return m ? m[1].replace(/&amp;/g, '&') : '';
}

function feedLink(el) {
  let fallback = '';
  for (const n of el.getElementsByTagName('link')) {
    const href = n.getAttribute('href') || n.textContent.trim();
    if (!/^https?:/.test(href)) continue;
    const rel = n.getAttribute('rel');
    if (!rel || rel === 'alternate') return href;
    fallback = fallback || href;
  }
  const guid = childText(el, 'guid') || childText(el, 'id');
  return /^https?:/.test(guid) ? guid : fallback;
}

/** RSS 2.0 ve Atom akışlarını aynı kayıt biçimine çevirir. */
function parseFeed(xml, feed, now) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('bozuk akış');
  let nodes = [...doc.getElementsByTagName('item')];
  if (!nodes.length) nodes = [...doc.getElementsByTagName('entry')];
  const maxAge = feed.keepDays ? feed.keepDays * DAY_MS : NEWS_MAX_AGE;
  const out = [];
  nodes.forEach(el => {
    const rawTitle = childText(el, 'title');
    const title = /[<&]/.test(rawTitle) ? plain(rawTitle) : rawTitle.replace(/\s+/g, ' ');
    const link = feedLink(el);
    if (!title || !link) return;
    const desc = childText(el, 'description') || childText(el, 'summary');
    const body = childText(el, 'content:encoded') || childText(el, 'content');
    const stamp = childText(el, 'pubDate') || childText(el, 'published') || childText(el, 'updated') || childText(el, 'dc:date');
    let t = Date.parse(stamp);
    if (isNaN(t)) t = 0;
    if (t > now) t = now;
    if (t && now - t > maxAge) return;
    let sum = plain(desc) || plain(body);
    if (sum.length > 480) sum = sum.slice(0, 480).replace(/\s+\S*$/, '') + '…';
    out.push({
      t, title, link, sum,
      img: feedImage(el, desc + ' ' + body).replace(/^http:/, 'https:'),
      src: feed.src, cat: feed.cat,
    });
  });
  // Bazı akışlar tarih vermez ya da her habere akışın üretildiği anı yazar.
  // Öyleyse saat gösterilmez; haberler akıştaki sırasıyla araya serpiştirilir.
  const undated = out.length >= 4 && out.every(it => it.t === out[0].t);
  out.forEach((it, i) => {
    if (undated || !it.t) { it.t = now - (i + 1) * 20 * MIN; it.approx = true; }
  });
  return out;
}

async function loadNews(force) {
  if (news.loading) return;
  if (!force && news.data && Date.now() - news.data.ts < STALE_AFTER) return;
  news.loading = true;
  renderNews();
  const now = Date.now();
  const feeds = FEEDS.filter(f => !news.off.has(f.src));
  const results = await Promise.allSettled(feeds.map(f => http(f.url).then(xml => parseFeed(xml, f, now))));
  news.loading = false;

  const failed = [], seen = new Set(), perCat = {}, items = [];
  results.forEach((r, i) => {
    if (r.status !== 'fulfilled' || !r.value.length) { failed.push(feeds[i].src); return; }
    items.push(...r.value);
  });
  items.sort((a, b) => b.t - a.t);
  const kept = items.filter(it => {
    if (seen.has(it.link)) return false;
    seen.add(it.link);
    perCat[it.cat] = (perCat[it.cat] || 0) + 1;
    return perCat[it.cat] <= NEWS_KEEP;
  });

  if (kept.length) {
    news.data = { ts: now, items: kept, failed: [...new Set(failed)] };
    store.set('news', news.data);
    news.shown = NEWS_PAGE;
    groupNews();
  }
  renderNews();
  renderHome();
  return kept.length > 0;
}

/* ------------------------------------------------- aynı olayı birleştirme */

const STOP = new Set(('ve ile için bir bu şu da de mi mı mu mü ne en çok daha gibi olan oldu olarak son yeni ise ya ki her kadar sonra önce göre karşı '
  + 'dedi açıkladı geldi var yok haber haberi flaş işte iddia oldu olacak etti edildi yaptı yapıldı ilk kez nasıl neden hangi kim kaç '
  + 'dakika bugün yarın dün hakkında ilişkin üzerine arasında büyük galeri video foto').split(' '));

/** Başlığın ayırt edici kelimeleri; ekler kabaca atılır ki "Trabzonspor'un" ile "Trabzonspor" eşleşsin. */
function titleWords(title) {
  const words = title.toLocaleLowerCase('tr')
    .replace(/['’`´][\p{L}]+/gu, ' ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(w => w.length > 2 && !STOP.has(w))
    .map(w => (w.length > 6 ? w.slice(0, 6) : w));
  return new Set(words);
}

function sameStory(a, b) {
  let common = 0;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  for (const w of small) if (big.has(w)) common++;
  if (common < 3) return false;
  if (common >= 4 && common / small.size >= 0.5) return true;
  return common / small.size >= 0.6 || common / (a.size + b.size - common) >= 0.45;
}

const isGallery = it => /\/(foto-?)?galeri[-\/]|\/video\/|\/foto-haber/i.test(it.link) || /^(galeri|video|foto)\b/i.test(it.title);

/** Haberleri olay kümelerine ayırır; her küme tek kart olarak gösterilir. */
function groupNews() {
  news.groups = [];
  news.byId = new Map();
  if (!news.data) return;
  const items = news.data.items.filter(it => !news.off.has(it.src) && !(news.hideGallery && isGallery(it)));
  for (const it of items) {               // yeniden eskiye sıralı
    const words = titleWords(it.title);
    let home = null;
    if (it.cat !== 'evrim' && words.size >= 3) {
      for (const g of news.groups) {
        if (g.t - it.t > 36 * 60 * MIN) continue;
        // Zincirleme yanlış birleşmeyi önlemek için ilk haberle ya da en az iki haberle örtüşmeli.
        const hits = g.words.filter(w => sameStory(w, words)).length;
        if (hits >= 2 || (hits === 1 && sameStory(g.words[0], words))) { home = g; break; }
      }
    }
    if (home) {
      home.items.push(it);
      home.words.push(words);
    } else {
      news.groups.push({ t: it.t, items: [it], words: [words] });
    }
  }
  news.groups.forEach(g => {
    // Kartta görseli ve özeti en dolu olan haber gösterilir.
    g.main = g.items.slice().sort((a, b) => (b.img ? 1 : 0) - (a.img ? 1 : 0) || b.sum.length - a.sum.length)[0];
    g.id = g.main.link;
    g.srcs = [...new Set(g.items.map(x => x.src))];
    g.cats = new Set(g.items.map(x => x.cat));
    g.approx = g.items.every(x => x.approx);
    g.text = g.items.map(x => x.title + ' ' + x.sum).join(' ').toLocaleLowerCase('tr');
    delete g.words;
    news.byId.set(g.id, g);
  });
}

const lower = s => s.toLocaleLowerCase('tr');
const matchesTopic = g => news.topics.some(t => g.text.includes(lower(t)));
const savedGroup = it => ({ id: it.link, t: it.t, main: it, items: [it], srcs: [it.src], cats: new Set([it.cat]), approx: it.approx, text: lower(it.title + ' ' + it.sum) });

function newsList() {
  let list;
  if (news.cat === 'kayit') list = news.saved.map(savedGroup);
  else if (news.cat === 'hepsi') list = news.groups;
  else if (news.cat === 'takip') list = news.groups.filter(matchesTopic);
  else list = news.groups.filter(g => g.cats.has(news.cat));
  const q = lower(news.q.trim());
  return q.length >= 2 ? list.filter(g => g.text.includes(q)) : list;
}

/** Son yarım günde en çok kaynağın verdiği haberler. */
function topStories(n) {
  const since = Date.now() - 14 * 60 * MIN;
  return news.groups.filter(g => g.t > since && !g.cats.has('evrim') && g.main.img)
    .sort((a, b) => b.srcs.length - a.srcs.length || b.t - a.t).slice(0, n);
}

/** Evrim Ağacı'nın bugünkü (yoksa en yeni) makalesi. */
function dailyArticle() {
  const list = news.groups.filter(g => g.cats.has('evrim'));
  if (!list.length) return null;
  const today = dayKey(new Date());
  const todays = list.filter(g => dayKey(new Date(g.t)) === today);
  return (todays.length ? todays[todays.length - 1] : list[0]);   // günün ilk yayımlananı gün boyu sabit kalır
}

/* ----------------------------------------------------------------- çizim */

function renderNewsCats() {
  const chips = CATS.filter(([id]) => id !== 'kayit' || news.saved.length || news.cat === 'kayit');
  $('#news-cats').innerHTML = `<button type="button" data-act="news-search" class="find${news.searching ? ' on' : ''}" aria-label="Haberlerde ara">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg></button>`
    + chips.map(([id, name]) => {
      const count = id === 'kayit' ? ` ${news.saved.length}` : '';
      return `<button type="button" data-cat="${id}" class="${id === news.cat ? 'on' : ''}">${esc(name)}${count}</button>`;
    }).join('');
}

const isRead = g => news.read.has(g.id);
const picture = it => it.img ? `<div class="pic"><img src="${esc(it.img)}" alt="" loading="lazy" referrerpolicy="no-referrer"></div>` : '';

function storyMeta(g) {
  const many = g.srcs.length > 1 ? ` <b class="multi">${g.srcs.length} kaynak</b>` : '';
  const cat = news.cat === 'hepsi' || news.cat === 'takip' || news.cat === 'kayit' ? ' · ' + esc(CAT_NAME[g.main.cat] || '') : '';
  return `<div class="kicker">${esc(g.main.src)}${cat}${g.approx ? '' : ` <i>· ${ago(g.t)}</i>`}${many}</div>`;
}

const storyCard = g => `<article class="story${isRead(g) ? ' read' : ''}" data-story="${esc(g.id)}">
  <div class="txt">${storyMeta(g)}<h3>${esc(g.main.title)}</h3></div>${picture(g.main)}</article>`;

function topicBar() {
  return `<div class="topics">${news.topics.map((t, i) => `<span>${esc(t)}<button type="button" data-topic-del="${i}" aria-label="Kaldır">×</button></span>`).join('')}
    <form id="topic-form"><input id="topic-q" type="text" placeholder="Konu ekle (ör. Trabzonspor)" autocomplete="off" maxlength="40" enterkeyhint="done">
    <button type="submit" class="btn">Ekle</button></form></div>`;
}

function renderNews() {
  const body = $('#news-body');
  const keep = document.activeElement && document.activeElement.id === 'news-q';
  let head = '';
  if (news.searching) {
    head += `<form class="city-form" id="news-search"><input id="news-q" type="search" value="${esc(news.q)}" placeholder="Haberlerde ara" autocomplete="off" enterkeyhint="search"></form>`;
  }
  if (news.cat === 'takip') head += topicBar();

  if (!news.data && news.cat !== 'kayit') {
    body.innerHTML = head + (news.loading ? skeleton()
      : emptyState('Haberler yüklenemedi', 'İnternet bağlantını kontrol edip tekrar dene.', 'Tekrar dene', 'refresh'));
    return;
  }
  const list = newsList();
  let html = head;
  if (!list.length) {
    html += news.q.trim().length >= 2 ? emptyState('Sonuç yok', `“${news.q.trim()}” geçen haber bulunamadı.`)
      : news.cat === 'takip' ? emptyState(news.topics.length ? 'Eşleşen haber yok' : 'Konu ekle',
        news.topics.length ? 'Takip ettiğin konularda şu an haber görünmüyor.' : 'Yukarıya bir kelime yaz; o kelimenin geçtiği haberler burada toplanır.')
      : news.cat === 'kayit' ? emptyState('Kayıtlı haber yok', 'Bir haberi açıp “Kaydet”e dokununca burada saklanır.')
      : emptyState('Bu başlıkta haber yok', 'Kaynaklar şu an bu başlıkta haber vermiyor.');
  } else {
    const [lead, ...rest] = list.slice(0, news.shown);
    html += `<article class="lead${isRead(lead) ? ' read' : ''}" data-story="${esc(lead.id)}">${picture(lead.main)}${storyMeta(lead)}
      <h2>${esc(lead.main.title)}</h2><p>${esc(lead.main.sum)}</p></article>`;
    html += rest.map(storyCard).join('');
    if (list.length > news.shown) {
      html += `<button type="button" class="btn more" data-act="more-news">Daha fazla haber (${list.length - news.shown})</button>`;
    }
    if (news.cat !== 'kayit' && news.data) {
      const merged = news.data.items.length - news.groups.length;
      html += `<p class="note">${list.length} haber · ${clock(news.data.ts)} itibarıyla${merged > 0 && news.cat === 'hepsi' ? ` · ${merged} tekrar birleştirildi ya da gizlendi` : ''}</p>`;
      if (news.data.failed.length) html += `<p class="note warn">Şu an ulaşılamayan kaynaklar: ${esc(news.data.failed.join(', '))}</p>`;
    }
  }
  body.innerHTML = html;
  if (keep) {
    const q = $('#news-q');
    q.focus();
    q.setSelectionRange(q.value.length, q.value.length);
  }
}

function findStory(id) {
  const saved = news.saved.find(it => it.link === id);
  return news.byId.get(id) || (saved && savedGroup(saved)) || null;
}

function markRead(g) {
  if (news.read.has(g.id)) return;
  news.read.add(g.id);
  store.set('news.read', [...news.read].slice(-READ_KEEP));
  document.querySelectorAll('[data-story]').forEach(el => { if (el.dataset.story === g.id) el.classList.add('read'); });
}

const isSaved = link => news.saved.some(it => it.link === link);

function openStory(id) {
  const g = findStory(id);
  if (!g) return;
  const it = g.main;
  markRead(g);
  const others = g.items.filter(x => x !== it);
  openSheet(`<div class="art">
    <div class="kicker">${esc(it.src)} · ${esc(CAT_NAME[it.cat] || '')} ${g.approx ? '' : `<i>· ${ago(g.t)}, ${clock(g.t)}</i>`}</div>
    <h2>${esc(it.title)}</h2>${picture(it)}
    <p>${esc(it.sum || 'Bu haber için özet verilmemiş.')}</p>
    <div class="acts">
      ${NO_READER.has(it.src) ? `<button type="button" class="btn fill" data-open="${esc(it.link)}">${icon('out')} Haberi kaynağında aç</button>`
        : `<button type="button" class="btn fill" data-read="${esc(g.id)}">${icon('book')} Haberin tamamını oku</button>`}
      <button type="button" class="btn" data-save="${esc(g.id)}">${isSaved(it.link) ? icon('bookmark-on') + ' Kaydedildi' : icon('bookmark') + ' Kaydet'}</button>
      <button type="button" class="btn" data-share="${esc(g.id)}">${icon('share')} Paylaş</button>
    </div>
    ${others.length ? `<h3 class="also">Aynı haberi verenler</h3><div class="city-list">${others.map(x =>
      `<button type="button" data-open="${esc(x.link)}">${esc(x.title)}<small>${esc(x.src)}${x.approx ? '' : ' · ' + ago(x.t)}</small></button>`).join('')}</div>` : ''}
    </div>`);
}

/* ------------------------------------------------------ uygulama içi okuma
   Haberin sayfası indirilir, menü / reklam / yorum gibi kısımlar ayıklanır ve
   yalnızca metin ile görseller sade bir düzende gösterilir. */

const JUNK = /comment|yorum|related|ilgili|share|paylas|social|sosyal|promo|advert|reklam|banner|breadcrumb|newsletter|bulten|footer|sidebar|popup|cookie|cerez|widget|etiket|\btags?\b|abone|subscribe|most-read|cok-okunan|onerilen|recommend/i;
const paraLength = el => [...el.querySelectorAll('p')].reduce((n, p) => n + p.textContent.trim().length, 0);

function extractArticle(html, baseUrl) {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  // Birçok haber sitesi metnin tamamını sayfaya gömülü yapısal veride de verir.
  let embedded = '';
  const walk = o => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(walk); return; }
    if (typeof o.articleBody === 'string' && o.articleBody.length > embedded.length) embedded = o.articleBody;
    Object.values(o).forEach(v => { if (v && typeof v === 'object') walk(v); });
  };
  doc.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try { walk(JSON.parse(s.textContent)); } catch (e) { /* bozuk veri */ } });

  doc.querySelectorAll('script,style,noscript,iframe,form,nav,header,footer,aside,svg,button,figcaption').forEach(n => n.remove());
  doc.querySelectorAll('[class],[id]').forEach(n => {
    const key = (typeof n.className === 'string' ? n.className : '') + ' ' + n.id;
    if (JUNK.test(key) && !/^(BODY|ARTICLE|MAIN)$/.test(n.tagName) && paraLength(n) < 1200) n.remove();
  });

  // En çok paragraf metni taşıyan kapsayıcı haberin gövdesidir.
  const score = new Map();
  doc.querySelectorAll('p').forEach(p => {
    const len = p.textContent.trim().length;
    if (len < 40 || !p.parentElement) return;
    score.set(p.parentElement, (score.get(p.parentElement) || 0) + len);
    const up = p.parentElement.parentElement;
    if (up) score.set(up, (score.get(up) || 0) + len / 2);
  });
  const best = [...score].sort((a, b) => b[1] - a[1])[0];
  const blocks = [];
  let length = 0, images = 0;
  if (best) {
    best[0].querySelectorAll('p,h2,h3,h4,blockquote,li,img').forEach(el => {
      if (el.tagName === 'IMG') {
        const raw = el.getAttribute('data-src') || el.getAttribute('data-original') || el.getAttribute('src') || '';   // tembel yüklenen görselin asıl adresi
        if (!raw || raw.startsWith('data:') || /\.(svg|gif)(\?|$)/i.test(raw) || images >= 6) return;
        try { blocks.push({ kind: 'img', v: new URL(raw, baseUrl).href.replace(/^http:/, 'https:') }); images++; } catch (e) { /* bozuk adres */ }
        return;
      }
      if (el.tagName !== 'BLOCKQUOTE' && el.closest('blockquote, li') && el.closest('blockquote, li') !== el) return;
      if (el.tagName === 'P' && el.querySelector('p')) return;
      const text = el.textContent.replace(/\s+/g, ' ').trim();
      if (text.length < 2) return;
      blocks.push({ kind: el.tagName === 'P' ? 'p' : el.tagName === 'LI' ? 'li' : el.tagName === 'BLOCKQUOTE' ? 'q' : 'h', v: text });
      length += text.length;
    });
  }
  if (length < 500 && embedded.length > length) {
    const text = plain(embedded);
    const parts = /\n/.test(embedded) ? embedded.split(/\n+/).map(plain) : text.match(/[^.!?]+[.!?]+["”']?\s*(?:[^.!?]+[.!?]+["”']?\s*){0,2}/g) || [text];
    return { blocks: parts.map(v => v.trim()).filter(Boolean).map(v => ({ kind: 'p', v })), length: text.length };
  }
  return { blocks, length };
}

// Bu siteler haber sayfalarını yalnızca gerçek tarayıcıya açıyor (bot koruması); onlar doğrudan tarayıcıda açılır.
const NO_READER = new Set(['Chip', 'ShiftDelete']);

let readerFor = '';

async function openReader(id) {
  const g = findStory(id);
  if (!g) return;
  const it = g.main;
  readerFor = id;
  const head = `<div class="kicker">${esc(it.src)} · ${esc(CAT_NAME[it.cat] || '')}${g.approx ? '' : ` <i>· ${clock(g.t)}</i>`}</div><h2>${esc(it.title)}</h2>`;
  const foot = `<div class="acts">
      <button type="button" class="btn" data-open="${esc(it.link)}">${icon('out')} Kaynağında aç</button>
      <button type="button" class="btn" data-save="${esc(g.id)}" data-keep="reader">${isSaved(it.link) ? icon('bookmark-on') + ' Kaydedildi' : icon('bookmark') + ' Kaydet'}</button>
      <button type="button" class="btn" data-share="${esc(g.id)}">${icon('share')} Paylaş</button></div>`;
  openSheet(`<div class="art reader">${head}<p class="note">Haber yükleniyor…</p></div>`);
  const still = () => readerFor === id && !$('#sheet').hidden && $('#sheet-body .reader');
  try {
    const art = extractArticle(await http(it.link), it.link);
    if (!still()) return;
    if (art.length < 300) throw new Error('metin bulunamadı');
    const body = art.blocks.map(b => b.kind === 'img' ? `<div class="pic"><img src="${esc(b.v)}" alt="" loading="lazy" referrerpolicy="no-referrer"></div>`
      : b.kind === 'h' ? `<h3>${esc(b.v)}</h3>` : b.kind === 'q' ? `<blockquote>${esc(b.v)}</blockquote>`
      : b.kind === 'li' ? `<p class="li">${esc(b.v)}</p>` : `<p>${esc(b.v)}</p>`).join('');
    const lead = art.blocks.some(b => b.kind === 'img') ? '' : picture(it);
    $('#sheet-body').innerHTML = `<div class="art reader">${head}${lead}${body}${foot}
      <p class="note">Metin ${esc(it.src)} sayfasından alınmıştır.</p></div>`;
  } catch (e) {
    if (!still()) return;
    $('#sheet-body').innerHTML = `<div class="art reader">${head}${picture(it)}<p>${esc(it.sum)}</p>
      <p class="note warn">Bu haberin metni uygulama içinde gösterilemedi (kaynakta henüz ayrıntı olmayabilir); kaynağında açabilirsin.</p>${foot}</div>`;
  }
}

function toggleSaved(id, keep) {
  const g = findStory(id);
  if (!g) return;
  const it = g.main;
  if (isSaved(it.link)) news.saved = news.saved.filter(x => x.link !== it.link);
  else news.saved.unshift({ t: it.t, title: it.title, link: it.link, sum: it.sum, img: it.img, src: it.src, cat: it.cat, approx: it.approx });
  store.set('news.saved', news.saved);
  toast(isSaved(it.link) ? 'Kaydedildi' : 'Kayıtlardan çıkarıldı');
  renderNewsCats();
  if (news.cat === 'kayit') renderNews();
  if ($('#sheet').hidden) return;
  if (keep === 'reader') {   // okuma ekranında yalnızca tuşun yazısı değişir, metin yerinde kalır
    const btn = $('#sheet-body [data-save]');
    if (btn) btn.innerHTML = isSaved(it.link) ? icon('bookmark-on') + ' Kaydedildi' : icon('bookmark') + ' Kaydet';
  } else {
    openStory(id);
  }
}

function addTopic(word) {
  const w = word.trim();
  if (w.length < 2 || news.topics.some(t => lower(t) === lower(w))) return;
  news.topics.push(w);
  store.set('news.topics', news.topics);
  renderNews();
  renderHome();
}

function removeTopic(i) {
  news.topics.splice(i, 1);
  store.set('news.topics', news.topics);
  renderNews();
  renderHome();
}

/** Ayarlar'daki kaynak ve galeri seçimleri değişince çağrılır. */
function newsPrefsChanged(reload) {
  store.set('news.off', [...news.off]);
  store.set('news.nogallery', news.hideGallery);
  groupNews();
  renderNews();
  renderHome();
  if (reload) loadNews(true);   // yeniden açılan kaynağın haberleri eldeki veride yok
}

groupNews();
