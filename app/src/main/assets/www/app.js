'use strict';

/* RUTIN. — haberler, hava durumu ve lig tabloları.
   Sayfa APK'nın içinden açılır; ağa window.Android.fetch köprüsüyle çıkar
   (tarayıcıda denerken doğrudan fetch kullanılır). */

const $ = (sel, root = document) => root.querySelector(sel);
const native = window.Android || null;
const MIN = 60 * 1000;
const STALE_AFTER = 15 * MIN;

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem('rutin.' + key);
      return v == null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('rutin.' + key, JSON.stringify(value)); } catch (e) { /* dolu ya da kapalı */ }
  },
};

/* ------------------------------------------------------------------ ağ */

let reqSeq = 0;
const waiting = new Map();

window.__native = (id, status, body) => {
  const w = waiting.get(id);
  if (!w) return;
  waiting.delete(id);
  if (status >= 200 && status < 300) w.resolve(body);
  else w.reject(new Error(status ? 'HTTP ' + status : 'bağlantı yok'));
};

function viaBridge(url) {
  return new Promise((resolve, reject) => {
    const id = 'r' + (++reqSeq);
    waiting.set(id, { resolve, reject });
    native.fetch(id, url);
    setTimeout(() => { if (waiting.delete(id)) reject(new Error('zaman aşımı')); }, 35000);
  });
}

function viaFetch(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  return fetch(url, { signal: ctl.signal, referrerPolicy: 'no-referrer' }).then(r => {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.text();
  }).finally(() => clearTimeout(timer));
}

// CORS izni veren servisler (hava, lig) önce sayfanın kendi fetch'iyle,
// olmazsa köprüyle istenir; haber akışları CORS vermediği için hep köprüden gider.
function httpOnce(url, cors) {
  if (!(native && native.fetch)) return viaFetch(url);
  return cors ? viaFetch(url).catch(() => viaBridge(url)) : viaBridge(url);
}

/** Metni getirir; zayıf bağlantıda ilk deneme düşerse bir kez daha dener. */
function http(url, cors = false) {
  return httpOnce(url, cors).catch(() => new Promise(r => setTimeout(r, 900)).then(() => httpOnce(url, cors)));
}
const getJSON = url => http(url, true).then(JSON.parse);

/* ------------------------------------------------------------ tarih/saat */

const fmtDay = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
const fmtDayShort = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
const fmtClock = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit' });
const fmtDate = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' });
const clock = t => fmtClock.format(new Date(t));
const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

function ago(t) {
  const m = Math.round((Date.now() - t) / MIN);
  if (m < 1) return 'şimdi';
  if (m < 60) return m + ' dk önce';
  const h = Math.round(m / 60);
  if (h < 24) return h + ' sa önce';
  const d = Math.round(h / 24);
  return d === 1 ? 'dün' : d + ' gün önce';
}

/** Bugün / Yarın / Dün ya da "14 Kasım Cumartesi". */
function dayName(key) {
  const now = new Date();
  const shift = n => { const d = new Date(now); d.setDate(d.getDate() + n); return dayKey(d); };
  if (key === shift(0)) return 'Bugün';
  if (key === shift(1)) return 'Yarın';
  if (key === shift(-1)) return 'Dün';
  return fmtDayShort.format(new Date(key + 'T12:00:00'));
}

/* ----------------------------------------------------------------- arayüz */

let toastTimer = 0;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function openSheet(html) {
  $('#sheet-body').innerHTML = html;
  $('#sheet').hidden = false;
  $('.sheet-card').scrollTop = 0;
}
function closeSheet() { $('#sheet').hidden = true; $('#sheet-body').innerHTML = ''; }

function openUrl(url) {
  if (native && native.openUrl) native.openUrl(url);
  else window.open(url, '_blank', 'noopener');
}

const skeleton = (n = 5) => '<div class="skel big"></div>' + '<div class="skel"></div>'.repeat(n);

function emptyState(title, text, btnLabel, action) {
  return `<div class="empty"><b>${esc(title)}</b>${esc(text)}` +
    (btnLabel ? `<br><button type="button" class="btn" data-act="${action}">${esc(btnLabel)}</button>` : '') + '</div>';
}

// Yüklenemeyen görseller boş kutu bırakmasın.
document.addEventListener('error', e => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement)) return;
  img.classList.add('broken');
  const pic = img.closest('.pic');
  if (pic) pic.classList.add('noimg');
}, true);

/* ================================================================ HABERLER */

const CATS = [
  ['hepsi', 'Son Haberler'],
  ['gundem', 'Gündem'],
  ['dunya', 'Dünya'],
  ['spor', 'Spor'],
  ['tekno', 'Teknoloji & Bilim'],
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
];

const NEWS_MAX_AGE = 4 * 24 * 60 * MIN;
const NEWS_PAGE = 30;
const NEWS_KEEP = 90; // kategori başına saklanan haber

const news = {
  cat: store.get('news.cat', 'hepsi'),
  shown: NEWS_PAGE,
  loading: false,
  data: store.get('news', null), // { ts, items, failed }
};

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
  const out = [];
  nodes.forEach((el, i) => {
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
    if (t && now - t > NEWS_MAX_AGE) return;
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
  const results = await Promise.allSettled(FEEDS.map(f => http(f.url).then(xml => parseFeed(xml, f, now))));
  news.loading = false;

  const failed = [];
  const seen = new Set();
  const perCat = {};
  const items = [];
  results.forEach((r, i) => {
    if (r.status !== 'fulfilled' || !r.value.length) { failed.push(FEEDS[i].src); return; }
    items.push(...r.value);
  });
  items.sort((a, b) => b.t - a.t);
  const kept = items.filter(it => {
    const key = it.title.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, '');
    if (seen.has(key) || seen.has(it.link)) return false;
    seen.add(key); seen.add(it.link);
    perCat[it.cat] = (perCat[it.cat] || 0) + 1;
    return perCat[it.cat] <= NEWS_KEEP;
  });

  if (kept.length) {
    news.data = { ts: now, items: kept, failed: [...new Set(failed)] };
    store.set('news', news.data);
    news.shown = NEWS_PAGE;
  }
  renderNews();
  return kept.length > 0;
}

function renderNewsCats() {
  $('#news-cats').innerHTML = CATS.map(([id, name]) =>
    `<button type="button" data-cat="${id}" class="${id === news.cat ? 'on' : ''}">${esc(name)}</button>`).join('');
}

const storyMeta = it => `<div class="kicker">${esc(it.src)}${news.cat === 'hepsi' ? ' · ' + esc(CAT_NAME[it.cat]) : ''}${it.approx ? '' : ` <i>· ${ago(it.t)}</i>`}</div>`;
const picture = it => it.img ? `<div class="pic"><img src="${esc(it.img)}" alt="" loading="lazy" referrerpolicy="no-referrer"></div>` : '';

function newsList() {
  if (!news.data) return [];
  return news.cat === 'hepsi' ? news.data.items : news.data.items.filter(it => it.cat === news.cat);
}

function renderNews() {
  const body = $('#news-body');
  if (!news.data) {
    body.innerHTML = news.loading ? skeleton()
      : emptyState('Haberler yüklenemedi', 'İnternet bağlantını kontrol edip tekrar dene.', 'Tekrar dene', 'refresh');
    return;
  }
  const list = newsList();
  if (!list.length) {
    body.innerHTML = emptyState('Bu başlıkta haber yok', 'Kaynaklar şu an bu başlıkta haber vermiyor.');
    return;
  }
  const idx = it => news.data.items.indexOf(it);
  const [lead, ...rest] = list.slice(0, news.shown);
  let html = (news.cat === 'hepsi' || news.cat === 'spor' ? teamStrip() : '') + `<article class="lead" data-story="${idx(lead)}">${picture(lead)}${storyMeta(lead)}
    <h2>${esc(lead.title)}</h2><p>${esc(lead.sum)}</p></article>`;
  html += rest.map(it => `<article class="story" data-story="${idx(it)}">
    <div class="txt">${storyMeta(it)}<h3>${esc(it.title)}</h3></div>${picture(it)}</article>`).join('');
  if (list.length > news.shown) {
    html += `<button type="button" class="btn more" data-act="more-news">Daha fazla haber (${list.length - news.shown})</button>`;
  }
  const sources = new Set(news.data.items.map(it => it.src)).size;
  html += `<p class="note">${list.length} haber · ${sources} kaynak · ${clock(news.data.ts)} itibarıyla</p>`;
  if (news.data.failed.length) {
    html += `<p class="note warn">Şu an ulaşılamayan kaynaklar: ${esc(news.data.failed.join(', '))}</p>`;
  }
  body.innerHTML = html;
}

function openStory(i) {
  const it = news.data && news.data.items[i];
  if (!it) return;
  openSheet(`<div class="art">
    <div class="kicker">${esc(it.src)} · ${esc(CAT_NAME[it.cat])} ${it.approx ? '' : `<i>· ${ago(it.t)}, ${clock(it.t)}</i>`}</div>
    <h2>${esc(it.title)}</h2>${picture(it)}
    <p>${esc(it.sum || 'Bu haber için özet verilmemiş.')}</p>
    <div class="acts">
      <button type="button" class="btn fill" data-open="${esc(it.link)}">Haberin tamamını oku</button>
      <button type="button" class="btn" data-share="${i}">Paylaş</button>
    </div></div>`);
}

/* ============================================================ HAVA DURUMU */

const WMO = {
  0: ['Açık', '☀️', '🌙'], 1: ['Az bulutlu', '🌤️', '🌙'], 2: ['Parçalı bulutlu', '⛅', '☁️'], 3: ['Kapalı', '☁️'],
  45: ['Sisli', '🌫️'], 48: ['Kırağılı sis', '🌫️'],
  51: ['Hafif çisenti', '🌦️', '🌧️'], 53: ['Çisenti', '🌦️', '🌧️'], 55: ['Yoğun çisenti', '🌧️'],
  56: ['Dondurucu çisenti', '🌧️'], 57: ['Yoğun dondurucu çisenti', '🌧️'],
  61: ['Hafif yağmur', '🌦️', '🌧️'], 63: ['Yağmur', '🌧️'], 65: ['Kuvvetli yağmur', '🌧️'],
  66: ['Dondurucu yağmur', '🌧️'], 67: ['Kuvvetli dondurucu yağmur', '🌧️'],
  71: ['Hafif kar', '🌨️'], 73: ['Kar', '🌨️'], 75: ['Yoğun kar', '❄️'], 77: ['Kar taneleri', '🌨️'],
  80: ['Hafif sağanak', '🌦️', '🌧️'], 81: ['Sağanak', '🌧️'], 82: ['Şiddetli sağanak', '⛈️'],
  85: ['Kar sağanağı', '🌨️'], 86: ['Yoğun kar sağanağı', '❄️'],
  95: ['Gök gürültülü fırtına', '⛈️'], 96: ['Dolu ile fırtına', '⛈️'], 99: ['Şiddetli dolu ve fırtına', '⛈️'],
};
const wmoText = code => (WMO[code] || ['Bilinmiyor'])[0];
const wmoIcon = (code, isDay = 1) => { const w = WMO[code] || ['', '🌡️']; return isDay ? w[1] : (w[2] || w[1]); };

const COMPASS = ['Kuzey', 'Kuzeydoğu', 'Doğu', 'Güneydoğu', 'Güney', 'Güneybatı', 'Batı', 'Kuzeybatı'];
const compass = deg => COMPASS[Math.round(deg / 45) % 8];
const deg = v => Math.round(v) + '°';
const uvLevel = v => v < 3 ? 'Düşük' : v < 6 ? 'Orta' : v < 8 ? 'Yüksek' : v < 11 ? 'Çok yüksek' : 'Aşırı';
const aqiLevel = v => v <= 20 ? 'İyi' : v <= 40 ? 'Makul' : v <= 60 ? 'Orta' : v <= 80 ? 'Kötü' : v <= 100 ? 'Çok kötü' : 'Tehlikeli';
const hhmm = iso => iso.slice(11, 16);

const wx = {
  place: store.get('wx.place', null),   // { lat, lon, name, auto }
  mode: store.get('wx.mode', 'auto'),   // 'auto' | 'manual'
  data: store.get('wx', null),          // { ts, f, aq }
  loading: false,
  problem: '',                          // konum alınamadıysa nedeni
  failed: false,                        // tahmin isteği düştü
  openDay: -1,
};

let locWaiter = null;
window.__loc = res => { if (locWaiter) { locWaiter(res); locWaiter = null; } };

/** Cihazın konumu; { ok, lat, lon, name } ya da { ok:false, reason }. */
function findLocation() {
  return new Promise(resolve => {
    const timer = setTimeout(() => { locWaiter = null; resolve({ ok: false, reason: 'timeout' }); }, 60000);
    const done = res => { clearTimeout(timer); resolve(res); };
    if (native && native.getLocation) {
      locWaiter = done;
      native.getLocation();
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        p => done({ ok: true, lat: p.coords.latitude, lon: p.coords.longitude, name: '' }),
        e => done({ ok: false, reason: e.code === 1 ? 'denied' : 'unavailable' }),
        { timeout: 15000, maximumAge: 10 * MIN });
    } else {
      done({ ok: false, reason: 'unavailable' });
    }
  });
}

const LOC_PROBLEM = {
  denied: 'Konum izni verilmedi.',
  off: 'Telefonun konum servisi kapalı.',
  timeout: 'Konum zamanında alınamadı.',
  unavailable: 'Konum alınamadı.',
};

const round2 = v => Math.round(v * 100) / 100; // ~1 km: hava için yeterli, tam adres gitmez

function forecastUrl(p) {
  const q = `latitude=${p.lat}&longitude=${p.lon}&timezone=auto`;
  return {
    f: 'https://api.open-meteo.com/v1/forecast?' + q + '&forecast_days=10'
      + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,visibility'
      + '&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,is_day'
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,daylight_duration,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant',
    aq: 'https://air-quality-api.open-meteo.com/v1/air-quality?' + q
      + '&current=european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone',
  };
}

async function loadWeather(force) {
  if (wx.loading) return;
  if (!force && wx.data && wx.place && Date.now() - wx.data.ts < STALE_AFTER) return;
  wx.loading = true;
  wx.problem = '';
  wx.failed = false;
  renderWeather();
  let ok = false;
  try {
    if (wx.mode === 'auto') {
      const res = await findLocation();
      if (res.ok) {
        const moved = !wx.place || Math.abs(wx.place.lat - round2(res.lat)) > 0.03 || Math.abs(wx.place.lon - round2(res.lon)) > 0.03;
        wx.place = {
          lat: round2(res.lat), lon: round2(res.lon), auto: true,
          name: res.name || (!moved && wx.place.name) || 'Bulunduğun konum',
        };
        store.set('wx.place', wx.place);
      } else {
        wx.problem = LOC_PROBLEM[res.reason] || LOC_PROBLEM.unavailable;
      }
    }
    if (wx.place) {
      const url = forecastUrl(wx.place);
      const [f, aq] = await Promise.allSettled([getJSON(url.f), getJSON(url.aq)]);
      if (f.status !== 'fulfilled' || !f.value.current) throw new Error('tahmin alınamadı');
      wx.data = { ts: Date.now(), f: f.value, aq: aq.status === 'fulfilled' ? aq.value.current : null };
      wx.openDay = -1;
      store.set('wx', wx.data);
      ok = true;
    }
  } catch (e) {
    wx.failed = true;
  }
  wx.loading = false;
  renderWeather();
  return ok;
}

function hourCard(h, i, isNow) {
  const p = h.precipitation_probability[i];
  return `<div class="hour${isNow ? ' now' : ''}">
    <div class="t">${isNow ? 'Şimdi' : hhmm(h.time[i])}</div>
    <div class="i">${wmoIcon(h.weather_code[i], h.is_day[i])}</div>
    <div class="d">${deg(h.temperature_2m[i])}</div>
    <div class="p${p >= 40 ? ' wet' : ''}">${p >= 10 ? '%' + p : ''}</div>
    <div class="w">${Math.round(h.wind_speed_10m[i])} km/s</div></div>`;
}

function dayBrief(d, i) {
  const rain = d.precipitation_probability_max[i];
  let s = `${wmoText(d.weather_code[i])}. En yüksek ${deg(d.temperature_2m_max[i])}, en düşük ${deg(d.temperature_2m_min[i])}.`;
  if (rain >= 30) s += ` Yağış olasılığı %${rain}${d.precipitation_sum[i] >= 0.1 ? `, beklenen miktar ${d.precipitation_sum[i].toFixed(1)} mm` : ''}.`;
  else s += ' Yağış beklenmiyor.';
  if (d.wind_speed_10m_max[i] >= 30) s += ` Rüzgâr ${compass(d.wind_direction_10m_dominant[i]).toLocaleLowerCase('tr')} yönünden kuvvetli, saatte ${Math.round(d.wind_speed_10m_max[i])} km'ye çıkıyor.`;
  return s;
}

function dayDetails(f, i) {
  const d = f.daily, h = f.hourly;
  const date = d.time[i];
  const hours = [];
  h.time.forEach((t, k) => { if (t.startsWith(date) && Number(t.slice(11, 13)) % 3 === 0) hours.push(hourCard(h, k, false)); });
  const light = d.daylight_duration[i];
  return `<div class="day-more">
    <p class="wx-brief">${esc(dayBrief(d, i))}</p>
    <div class="kv">
      <div><span>Hissedilen</span><b>${deg(d.apparent_temperature_min[i])} / ${deg(d.apparent_temperature_max[i])}</b></div>
      <div><span>Yağış</span><b>${d.precipitation_sum[i].toFixed(1)} mm</b></div>
      <div><span>Rüzgâr</span><b>${Math.round(d.wind_speed_10m_max[i])} km/s</b></div>
      <div><span>Hamle</span><b>${Math.round(d.wind_gusts_10m_max[i])} km/s</b></div>
      <div><span>Gün doğumu</span><b>${hhmm(d.sunrise[i])}</b></div>
      <div><span>Gün batımı</span><b>${hhmm(d.sunset[i])}</b></div>
      <div><span>UV</span><b>${Math.round(d.uv_index_max[i])} · ${uvLevel(d.uv_index_max[i])}</b></div>
      <div><span>Gündüz</span><b>${Math.floor(light / 3600)} sa ${Math.round(light % 3600 / 60)} dk</b></div>
    </div>
    <div class="hours">${hours.join('')}</div></div>`;
}

function renderWeather() {
  const body = $('#wx-body');
  if (!wx.data || !wx.place) {
    if (wx.loading) { body.innerHTML = skeleton(4); return; }
    if (wx.place && wx.failed) {
      body.innerHTML = emptyState('Hava durumu alınamadı', 'İnternet bağlantını kontrol edip tekrar dene.', 'Tekrar dene', 'wx-retry');
      return;
    }
    body.innerHTML = `<div class="empty"><b>Hava durumu için konum gerekli</b>
      ${esc(wx.problem || 'Bulunduğun yerin hava durumunu göstermek için konumunu kullanırım.')}
      <br><button type="button" class="btn fill" data-act="wx-auto">Konumumu kullan</button>
      <button type="button" class="btn" data-act="wx-city">Şehir seç</button></div>`;
    return;
  }
  const f = wx.data.f, c = f.current, d = f.daily, h = f.hourly, aq = wx.data.aq;
  const nowHour = c.time.slice(0, 13);
  let start = h.time.findIndex(t => t.slice(0, 13) >= nowHour);
  if (start < 0) start = 0;

  let html = `<div class="wx-hero">
    <button type="button" class="wx-place" data-act="wx-city">${wx.place.auto ? '📍' : '🏙️'} ${esc(wx.place.name)}</button>
    <div class="wx-now"><div class="wx-temp">${Math.round(c.temperature_2m)}<i>°</i></div>
      <div class="wx-icon">${wmoIcon(c.weather_code, c.is_day)}</div></div>
    <div class="wx-desc">${wmoText(c.weather_code)}</div>
    <div class="wx-sub">Hissedilen ${deg(c.apparent_temperature)} · En yüksek ${deg(d.temperature_2m_max[0])} · En düşük ${deg(d.temperature_2m_min[0])}</div>
    <p class="wx-brief">${esc('Bugün: ' + dayBrief(d, 0))}</p></div>`;
  if (wx.problem) html += `<p class="note warn">${esc(wx.problem)} Son bilinen konum gösteriliyor.</p>`;
  if (wx.failed) html += `<p class="note warn">Yeni tahmin alınamadı; ${clock(wx.data.ts)} verisi gösteriliyor.</p>`;

  html += '<h2 class="sec">Saatlik tahmin</h2><div class="hours">';
  for (let i = start; i < Math.min(start + 25, h.time.length); i++) html += hourCard(h, i, i === start);
  html += '</div>';

  const vis = c.visibility >= 1000 ? Math.round(c.visibility / 1000) + ' km' : Math.round(c.visibility) + ' m';
  const light = d.daylight_duration[0];
  html += `<h2 class="sec">Şu an ayrıntılar</h2><div class="tiles">
    <div class="tile"><div class="k">Rüzgâr</div><div class="v">${Math.round(c.wind_speed_10m)} <small>km/s</small></div>
      <div class="s">${compass(c.wind_direction_10m)} · hamle ${Math.round(c.wind_gusts_10m)} km/s</div></div>
    <div class="tile"><div class="k">Nem</div><div class="v">%${Math.round(c.relative_humidity_2m)}</div>
      <div class="s">Çiy noktası ${deg(c.dew_point_2m)}</div></div>
    <div class="tile"><div class="k">Yağış</div><div class="v">${d.precipitation_sum[0].toFixed(1)} <small>mm bugün</small></div>
      <div class="s">Olasılık %${d.precipitation_probability_max[0]} · şu an ${c.precipitation.toFixed(1)} mm</div></div>
    <div class="tile"><div class="k">UV indeksi</div><div class="v">${Math.round(c.uv_index)} <small>${uvLevel(c.uv_index)}</small></div>
      <div class="s">Gün içi en yüksek ${Math.round(d.uv_index_max[0])}</div></div>
    <div class="tile"><div class="k">Basınç</div><div class="v">${Math.round(c.pressure_msl)} <small>hPa</small></div>
      <div class="s">Deniz seviyesi</div></div>
    <div class="tile"><div class="k">Görüş</div><div class="v">${vis}</div>
      <div class="s">Bulutluluk %${Math.round(c.cloud_cover)}</div></div>
    <div class="tile wide"><div class="k">Güneş</div>
      <div class="v">🌅 ${hhmm(d.sunrise[0])} <small>doğuş</small> &nbsp; 🌇 ${hhmm(d.sunset[0])} <small>batış</small></div>
      <div class="s">Gündüz süresi ${Math.floor(light / 3600)} saat ${Math.round(light % 3600 / 60)} dakika</div></div>`;
  if (aq && aq.european_aqi != null) {
    html += `<div class="tile wide"><div class="k">Hava kalitesi</div>
      <div class="v">${Math.round(aq.european_aqi)} <small>${aqiLevel(aq.european_aqi)}</small></div>
      <div class="meter"><i style="width:${Math.min(100, aq.european_aqi)}%"></i></div>
      <div class="s">PM2.5 ${Math.round(aq.pm2_5)} · PM10 ${Math.round(aq.pm10)} · NO₂ ${Math.round(aq.nitrogen_dioxide)} · O₃ ${Math.round(aq.ozone)} µg/m³</div></div>`;
  }
  html += '</div>';

  const lo = Math.min(...d.temperature_2m_min), hi = Math.max(...d.temperature_2m_max), span = Math.max(1, hi - lo);
  html += `<h2 class="sec">${d.time.length} günlük tahmin</h2>`;
  d.time.forEach((date, i) => {
    const p = d.precipitation_probability_max[i];
    const left = (d.temperature_2m_min[i] - lo) / span * 100;
    const width = Math.max(4, (d.temperature_2m_max[i] - d.temperature_2m_min[i]) / span * 100);
    const name = dayName(date);
    const weekday = new Intl.DateTimeFormat('tr-TR', { weekday: 'long' }).format(new Date(date + 'T12:00:00'));
    html += `<div class="day"><button type="button" class="day-row" data-day="${i}">
      <div class="n">${i < 2 ? name : weekday}<small>${fmtDate.format(new Date(date + 'T12:00:00'))}</small></div>
      <div class="i">${wmoIcon(d.weather_code[i])}</div>
      <div class="p${p >= 40 ? ' wet' : ''}">${p >= 10 ? '%' + p : ''}</div>
      <div class="lo">${deg(d.temperature_2m_min[i])}</div>
      <div class="range"><i style="left:${left}%;width:${Math.min(width, 100 - left)}%"></i></div>
      <div class="hi">${deg(d.temperature_2m_max[i])}</div></button>
      ${wx.openDay === i ? dayDetails(f, i) : ''}</div>`;
  });
  html += `<p class="note">${clock(wx.data.ts)} itibarıyla · Kaynak: Open-Meteo</p>`;
  body.innerHTML = html;
}

function openCityPicker() {
  openSheet(`<div class="art"><h2>Konum</h2>
    <button type="button" class="btn fill" data-act="wx-auto" style="margin-top:0">📍 Konumumu kullan</button>
    <form class="city-form" id="city-form"><input id="city-q" type="search" placeholder="Şehir ya da ilçe ara" autocomplete="off" enterkeyhint="search">
      <button type="submit" class="btn">Ara</button></form>
    <div class="city-list" id="city-list"></div></div>`);
}

async function searchCity(q) {
  const list = $('#city-list');
  list.innerHTML = '<p class="note">Aranıyor…</p>';
  try {
    const res = await getJSON('https://geocoding-api.open-meteo.com/v1/search?count=8&language=tr&name=' + encodeURIComponent(q));
    const found = res.results || [];
    if (!found.length) { list.innerHTML = '<p class="note">Sonuç bulunamadı.</p>'; return; }
    list.innerHTML = found.map(r => {
      const where = [r.admin1 !== r.name ? r.admin1 : '', r.country].filter(Boolean).join(', ');
      return `<button type="button" data-city='${esc(JSON.stringify({ lat: round2(r.latitude), lon: round2(r.longitude), name: r.name }))}'>
        ${esc(r.name)}<small>${esc(where)}</small></button>`;
    }).join('');
  } catch (e) {
    list.innerHTML = '<p class="note warn">Arama yapılamadı. İnternet bağlantını kontrol et.</p>';
  }
}

function setWeatherMode(mode, place) {
  wx.mode = mode;
  store.set('wx.mode', mode);
  if (place) { wx.place = { ...place, auto: false }; store.set('wx.place', wx.place); }
  wx.data = null;
  closeSheet();
  loadWeather(true);
}

/* ================================================================= LİGLER */

const LEAGUES = [
  { id: 'tur.1', name: 'Süper Lig', flag: '🇹🇷' },
  { id: 'eng.1', name: 'Premier League', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { id: 'esp.1', name: 'La Liga', flag: '🇪🇸' },
  { id: 'ita.1', name: 'Serie A', flag: '🇮🇹' },
  { id: 'ger.1', name: 'Bundesliga', flag: '🇩🇪' },
  { id: 'fra.1', name: 'Ligue 1', flag: '🇫🇷' },
  { id: 'uefa.champions', name: 'Şampiyonlar Ligi', flag: '⭐' },
  { id: 'uefa.europa', name: 'Avrupa Ligi', flag: '🟠' },
  { id: 'uefa.europa.conf', name: 'Konferans Ligi', flag: '🟢' },
];
const LG_PAGES = [['puan', 'Puan Durumu'], ['gol', 'Gol Krallığı'], ['asist', 'Asist'], ['mac', 'Maçlar']];

// Kaynak takım adlarını Türkçe karaktersiz veriyor.
const TEAM_TR = {
  'Besiktas': 'Beşiktaş', 'Fenerbahce': 'Fenerbahçe', 'Caykur Rizespor': 'Çaykur Rizespor', 'Goztepe': 'Göztepe',
  'Genclerbirligi': 'Gençlerbirliği', 'Kasimpasa': 'Kasımpaşa', 'Istanbul Basaksehir': 'Başakşehir',
  'Eyupspor': 'Eyüpspor', 'Erzurum BB': 'Erzurumspor', 'Amed SFK': 'Amedspor', 'Fatih Karagumruk': 'Fatih Karagümrük',
  'Karagumruk': 'Fatih Karagümrük', 'Istanbulspor': 'İstanbulspor', 'Ankaragucu': 'Ankaragücü',
  'Umraniyespor': 'Ümraniyespor', 'Bodrumspor': 'Bodrum FK', 'Sanliurfaspor': 'Şanlıurfaspor',
  'Bayern Munich': 'Bayern Münih', 'Internazionale': 'Inter', 'AC Milan': 'Milan', 'AS Roma': 'Roma',
  'Paris Saint-Germain': 'PSG', 'Atletico Madrid': 'Atletico Madrid', 'Red Star Belgrade': 'Kızılyıldız',
  'Olympiacos': 'Olympiakos', 'Sporting CP': 'Sporting', 'Bayer Leverkusen': 'Leverkusen',
  'Borussia Dortmund': 'Dortmund', 'Borussia Monchengladbach': "M'gladbach", 'Eintracht Frankfurt': 'Frankfurt',
  'Wolverhampton Wanderers': 'Wolves', 'Tottenham Hotspur': 'Tottenham', 'Manchester United': 'Man United',
  'Manchester City': 'Man City', 'Newcastle United': 'Newcastle', 'Nottingham Forest': "Nott'm Forest",
  'Brighton & Hove Albion': 'Brighton', 'West Ham United': 'West Ham', 'Athletic Club': 'Athletic Bilbao',
};
const NOTE_TR = {
  'Champions League': 'Şampiyonlar Ligi', 'Champions League qualifying': 'Şampiyonlar Ligi ön eleme',
  'Europa League': 'Avrupa Ligi', 'Europa League qualifying': 'Avrupa Ligi ön eleme',
  'Conference League': 'Konferans Ligi', 'Conference League qualifying': 'Konferans Ligi ön eleme',
  'Relegation': 'Küme düşme', 'Relegated': 'Küme düşme', 'Relegation playoff': 'Küme düşme play-off',
  'Qualifies for round of 16': 'Doğrudan son 16', 'Knockout phase playoffs - seeded': 'Play-off (seri başı)',
  'Knockout phase playoffs - unseeded': 'Play-off', 'Eliminated': 'Elendi',
};
const teamName = n => TEAM_TR[n] || n;
const logo = url => url ? url.replace('https://a.espncdn.com/i/', 'https://a.espncdn.com/combiner/i?img=/i/') + '&w=80&h=80' : '';
const ESPN = 'https://site.api.espn.com/apis/';

const lg = {
  cur: store.get('lg.cur', 'tur.1'),
  page: store.get('lg.page', 'puan'),
  cache: {},        // id -> { ts, groups, scorers, assists, matches }
  loading: '',
  shown: 20,
};

function parseStandings(json) {
  return (json.children || []).map(group => ({
    name: group.name,
    rows: ((group.standings || {}).entries || []).map(e => {
      const st = {};
      (e.stats || []).forEach(s => { st[s.name] = s.value; });
      const note = e.note || {};
      return {
        rank: st.rank, name: teamName(e.team.displayName), logo: logo(((e.team.logos || [])[0] || {}).href),
        gp: st.gamesPlayed, w: st.wins, d: st.ties, l: st.losses, gf: st.pointsFor, ga: st.pointsAgainst,
        gd: st.pointDifferential, pts: st.points, note: NOTE_TR[note.description] || note.description || '', color: note.color || '',
      };
    }).sort((a, b) => a.rank - b.rank),
  })).filter(g => g.rows.length);
}

function parseLeaders(json, statName) {
  const block = (json.stats || []).find(s => s.name === statName);
  return ((block && block.leaders) || []).map(l => {
    const a = l.athlete || {}, team = a.team || {}, st = {};
    (a.statistics || []).forEach(s => { st[s.name] = s.value; });
    return {
      name: a.displayName, team: teamName(team.displayName || team.name || ''), logo: logo(((team.logos || [])[0] || {}).href),
      games: st.appearances, goals: st.totalGoals, assists: st.goalAssists, value: l.value,
    };
  });
}

function parseMatches(json) {
  return (json.events || []).map(ev => {
    const comp = (ev.competitions || [])[0] || {};
    const type = (comp.status || {}).type || {};
    const side = which => {
      const c = (comp.competitors || []).find(x => x.homeAway === which) || { team: {} };
      return { name: teamName(c.team.displayName || ''), logo: logo(c.team.logo), score: c.score, win: !!c.winner };
    };
    return {
      id: ev.id, t: Date.parse(ev.date), state: type.state, status: type.name, clock: (comp.status || {}).displayClock || '',
      home: side('home'), away: side('away'),
    };
  }).filter(m => !isNaN(m.t));
}

function matchMonths() {
  const now = new Date();
  const ym = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0');
  const out = [ym(now)];
  if (now.getDate() <= 8) out.unshift(ym(new Date(now.getFullYear(), now.getMonth() - 1, 1)));
  if (now.getDate() >= 20) out.push(ym(new Date(now.getFullYear(), now.getMonth() + 1, 1)));
  return out;
}

async function loadLeague(id, force) {
  const have = lg.cache[id] || store.get('lg.' + id, null);
  if (have) lg.cache[id] = have;
  if (!force && have && Date.now() - have.ts < STALE_AFTER) { renderLeague(); return true; }
  if (lg.loading === id) return;
  lg.loading = id;
  renderLeague();
  const [table, stats, ...months] = await Promise.allSettled([
    getJSON(`${ESPN}v2/sports/soccer/${id}/standings`),
    getJSON(`${ESPN}site/v2/sports/soccer/${id}/statistics`),
    ...matchMonths().map(m => getJSON(`${ESPN}site/v2/sports/soccer/${id}/scoreboard?dates=${m}`)),
  ]);
  const prev = have || {};
  const val = r => r.status === 'fulfilled' ? r.value : null;
  const matches = months.map(val).filter(Boolean).flatMap(parseMatches);
  const next = {
    ts: Date.now(),
    groups: val(table) ? parseStandings(val(table)) : prev.groups || [],
    scorers: val(stats) ? parseLeaders(val(stats), 'goalsLeaders') : prev.scorers || [],
    assists: val(stats) ? parseLeaders(val(stats), 'assistsLeaders') : prev.assists || [],
    matches: matches.length ? matches.sort((a, b) => a.t - b.t) : prev.matches || [],
  };
  const ok = !!(val(table) || val(stats) || matches.length);
  if (ok) {
    lg.cache[id] = next;
    store.set('lg.' + id, next);
  }
  if (lg.loading === id) lg.loading = '';
  if (lg.cur === id) renderLeague();
  return ok;
}

function renderLeagueNav() {
  $('#lg-leagues').innerHTML = LEAGUES.map(l =>
    `<button type="button" data-league="${l.id}" class="${l.id === lg.cur ? 'on' : ''}">${l.flag} ${esc(l.name)}</button>`).join('');
  $('#lg-pages').innerHTML = LG_PAGES.map(([id, name]) =>
    `<button type="button" data-page="${id}" class="${id === lg.page ? 'on' : ''}">${esc(name)}</button>`).join('');
}

const teamCell = (t, cls = '') => `<div class="team ${cls}">${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy">` : ''}<span>${esc(t.name)}</span></div>`;
const num = v => v == null ? '–' : Math.round(v);

function standingsHtml(data) {
  if (!data.groups.length) return emptyState('Puan durumu yok', 'Bu lig için tablo şu an yayınlanmıyor.');
  let html = '';
  const legend = new Map();
  data.groups.forEach(g => {
    if (data.groups.length > 1) html += `<div class="daylabel">${esc(g.name)}</div>`;
    html += `<table class="tbl"><thead><tr><th>#</th><th class="l">Takım</th><th>O</th><th>G</th><th>B</th><th>M</th><th>AV</th><th>P</th></tr></thead><tbody>`;
    g.rows.forEach(r => {
      if (r.note && r.color) legend.set(r.note, r.color);
      const gd = r.gd > 0 ? '+' + num(r.gd) : num(r.gd);
      html += `<tr><td class="r"${r.color ? ` style="border-left-color:${esc(r.color)}"` : ''}>${num(r.rank)}</td>
        <td class="l">${teamCell(r)}</td><td>${num(r.gp)}</td><td>${num(r.w)}</td><td>${num(r.d)}</td><td>${num(r.l)}</td>
        <td>${gd}</td><td class="pts">${num(r.pts)}</td></tr>`;
    });
    html += '</tbody></table>';
  });
  if (legend.size) {
    html += '<div class="legend">' + [...legend].map(([n, c]) => `<span><i style="background:${esc(c)}"></i>${esc(n)}</span>`).join('') + '</div>';
  }
  html += '<p class="note">O: oynanan · G: galibiyet · B: beraberlik · M: mağlubiyet · AV: averaj · P: puan</p>';
  return html;
}

function leadersHtml(list, kind) {
  if (!list.length) return emptyState('Liste yok', 'Bu lig için oyuncu istatistiği şu an yayınlanmıyor.');
  const goal = kind === 'gol';
  let html = '', rank = 0, lastValue = null;
  list.slice(0, lg.shown).forEach((p, i) => {
    if (p.value !== lastValue) { rank = i + 1; lastValue = p.value; }   // eşit sayıda olanlar aynı sırada
    const other = goal ? `${num(p.assists)} asist` : `${num(p.goals)} gol`;
    html += `<div class="scorer${rank === 1 ? ' top' : ''}"><div class="r">${rank}</div>
      <div><div class="nm">${esc(p.name)}</div><div class="tm">${teamCell({ name: p.team, logo: p.logo })}</div></div>
      <div class="g"><b>${num(p.value)}</b><small>${goal ? 'gol' : 'asist'}</small><small>${num(p.games)} maç · ${other}</small></div></div>`;
  });
  if (list.length > lg.shown) html += `<button type="button" class="btn more" data-act="more-leaders">Daha fazla göster</button>`;
  return html;
}

function matchRow(m) {
  let top, sub;
  if (m.state === 'pre') {
    const off = { STATUS_POSTPONED: 'Ertelendi', STATUS_CANCELED: 'İptal', STATUS_ABANDONED: 'Yarıda kaldı' }[m.status];
    top = off ? '–' : clock(m.t); sub = off || '';
  } else {
    top = `${m.home.score ?? '-'} - ${m.away.score ?? '-'}`;
    sub = m.state === 'in' ? (m.status === 'STATUS_HALFTIME' ? 'Devre arası' : 'CANLI ' + m.clock)
      : ({ STATUS_POSTPONED: 'Ertelendi', STATUS_CANCELED: 'İptal', STATUS_ABANDONED: 'Yarıda kaldı' }[m.status] || 'MS');
  }
  return `<div class="match${m.state === 'in' ? ' live' : ''}">${teamCell(m.home, 'h' + (m.home.win ? ' win' : ''))}
    <div class="mid"><b>${esc(top)}</b><small>${esc(sub)}</small></div>${teamCell(m.away, m.away.win ? 'win' : '')}</div>`;
}

function matchesHtml(data) {
  const now = Date.now(), DAY = 24 * 60 * MIN;
  const live = data.matches.filter(m => m.state === 'in');
  const coming = data.matches.filter(m => m.state === 'pre' && m.t > now - 3 * 60 * MIN && m.t < now + 21 * DAY);
  const played = data.matches.filter(m => m.state === 'post' && m.t > now - 14 * DAY).reverse();
  if (!live.length && !coming.length && !played.length) return emptyState('Maç yok', 'Yakın tarihte bu ligde maç görünmüyor.');
  const byDay = list => {
    let html = '', last = '';
    list.forEach(m => {
      const key = dayKey(new Date(m.t));
      if (key !== last) { html += `<div class="daylabel">${esc(dayName(key))}</div>`; last = key; }
      html += matchRow(m);
    });
    return html;
  };
  let html = '';
  if (live.length) html += '<h2 class="sec">Şu an oynanıyor</h2>' + live.map(matchRow).join('');
  if (coming.length) html += '<h2 class="sec">Fikstür</h2>' + byDay(coming);
  if (played.length) html += '<h2 class="sec">Sonuçlar</h2>' + byDay(played);
  return html + '<p class="note">Saatler telefonunun saat dilimine göredir.</p>';
}

function renderLeague() {
  const body = $('#lg-body');
  const data = lg.cache[lg.cur];
  if (!data) {
    body.innerHTML = lg.loading === lg.cur ? skeleton(6)
      : emptyState('Lig verisi alınamadı', 'İnternet bağlantını kontrol edip tekrar dene.', 'Tekrar dene', 'refresh');
    return;
  }
  const html = lg.page === 'puan' ? standingsHtml(data)
    : lg.page === 'gol' ? leadersHtml(data.scorers, 'gol')
    : lg.page === 'asist' ? leadersHtml(data.assists, 'asist')
    : matchesHtml(data);
  body.innerHTML = html + `<p class="note">${clock(data.ts)} itibarıyla · Kaynak: ESPN</p>`;
}

/* ============================================================ TRABZONSPOR */

const TEAM = { id: '997', name: 'Trabzonspor' };
const COMP_TR = {
  'Turkish Super Lig': 'Süper Lig', 'Turkish Cup': 'Türkiye Kupası', 'Turkish Super Cup': 'Süper Kupa',
  'UEFA Champions League': 'Şampiyonlar Ligi', 'UEFA Europa League': 'Avrupa Ligi',
  'UEFA Conference League': 'Konferans Ligi', 'UEFA Europa Conference League': 'Konferans Ligi',
  'Club Friendly': 'Hazırlık maçı',
};
const fmtWhen = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
const fmtWhenShort = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', weekday: 'short' });

const team = { data: store.get('team', null), loading: false };   // { ts, games }

async function loadTeam(force) {
  if (team.loading) return;
  if (!force && team.data && Date.now() - team.data.ts < STALE_AFTER) return;
  team.loading = true;
  let ok = false;
  try {
    const json = await getJSON(`${ESPN}site/v2/sports/soccer/all/teams/${TEAM.id}/schedule?fixture=true`);
    const games = (json.events || []).map(ev => {
      const comp = (ev.competitions || [])[0] || {};
      const side = which => {
        const c = (comp.competitors || []).find(x => x.homeAway === which) || { team: {} };
        return { name: teamName(c.team.displayName || ''), logo: logo(((c.team.logos || [])[0] || {}).href) };
      };
      const venue = comp.venue || {};
      const league = (ev.league || {}).name || '';
      return {
        t: Date.parse(ev.date), timed: ev.timeValid !== false, comp: COMP_TR[league] || league,
        home: side('home'), away: side('away'),
        venue: [venue.fullName, (venue.address || {}).city].filter(Boolean).join(', '),
        off: ((comp.status || {}).type || {}).name === 'STATUS_POSTPONED',
      };
    }).filter(g => !isNaN(g.t)).sort((a, b) => a.t - b.t);
    team.data = { ts: Date.now(), games };
    store.set('team', team.data);
    ok = true;
  } catch (e) { /* eldeki fikstür gösterilmeye devam eder */ }
  team.loading = false;
  renderTeam();
  return ok;
}

/** Henüz bitmemiş ilk maçlar (başlayalı iki saati geçmeyenler dahil). */
function upcomingGames() {
  const from = Date.now() - 2 * 60 * MIN;
  return team.data ? team.data.games.filter(g => g.t > from && !g.off) : [];
}

const gameTime = g => g.timed ? clock(g.t) : 'saat belli değil';

function renderTeam() {
  const [next, ...later] = upcomingGames();
  const card = $('#team-card');
  if (!next) {
    card.innerHTML = team.data ? `<div class="next"><div class="kicker">${TEAM.name} · sıradaki maç</div>
      <div class="where">Fikstürde yaklaşan maç görünmüyor.</div></div>` : '';
  } else {
    const key = dayKey(new Date(next.t));
    const label = ['Bugün', 'Yarın'].includes(dayName(key)) ? dayName(key) + ', ' + fmtWhen.format(new Date(next.t)) : fmtWhen.format(new Date(next.t));
    card.innerHTML = `<div class="next"><div class="kicker">${TEAM.name} · sıradaki maç <i>· ${esc(next.comp)}</i></div>
      <div class="match">${teamCell(next.home, 'h')}<div class="mid"><b>${esc(next.timed ? clock(next.t) : '–')}</b></div>${teamCell(next.away)}</div>
      <div class="when">${esc(label)} · ${esc(gameTime(next))}</div>
      <div class="where">${esc(next.venue)}</div>
      ${later.length ? '<div class="later">' + later.slice(0, 2).map(g => `<div><b>${esc(g.home.name)} – ${esc(g.away.name)}</b>
        <span>${esc(fmtWhenShort.format(new Date(g.t)))} ${esc(g.timed ? clock(g.t) : '')}</span></div>`).join('') + '</div>' : ''}</div>`;
  }
  if (news.data) renderNews();   // haberlerin üstündeki şerit de güncellensin
}

function teamStrip() {
  const next = upcomingGames()[0];
  if (!next) return '';
  const rival = next.home.name === TEAM.name ? next.away : next.home;
  const place = next.home.name === TEAM.name ? 'iç saha' : 'deplasman';
  const mine = next.home.name === TEAM.name ? next.home : next.away;
  return `<button type="button" class="strip" data-go="lig">${mine.logo ? `<img src="${esc(mine.logo)}" alt="">` : ''}
    <span><b>${TEAM.name}</b> – ${esc(rival.name)} <small>(${place})</small></span>
    <b class="at">${esc(fmtWhenShort.format(new Date(next.t)))} · ${esc(gameTime(next))}</b></button>`;
}

/* ================================================================ AYARLAR */

const FONTS = [
  ['playfair', 'Playfair Display', "'Playfair'", 900, '-0.5px'],
  ['dmserif', 'DM Serif Display', "'DM Serif Display'", 400, '0'],
  ['abril', 'Abril Fatface', "'Abril Fatface'", 400, '0'],
  ['bodoni', 'Bodoni Moda', "'Bodoni Moda'", 900, '-0.5px'],
  ['fraunces', 'Fraunces', "'Fraunces'", 900, '-0.5px'],
  ['fraktur', 'UnifrakturCook (gotik)', "'UnifrakturCook'", 700, '0'],
  ['anton', 'Anton (düz, kalın)', "'Anton'", 400, '0.5px'],
];
const THEMES = [['system', 'Telefona uy'], ['light', 'Açık'], ['dark', 'Koyu']];

const prefs = { theme: store.get('theme', 'system'), font: store.get('font', 'playfair') };

function applyPrefs() {
  const root = document.documentElement;
  if (prefs.theme === 'system') delete root.dataset.theme; else root.dataset.theme = prefs.theme;
  const f = FONTS.find(x => x[0] === prefs.font) || FONTS[0];
  root.style.setProperty('--mast-font', f[2]);
  root.style.setProperty('--mast-weight', f[3]);
  root.style.setProperty('--mast-track', f[4]);
  syncBars();
}

function openSettings() {
  openSheet(`<div class="art set"><h2>Ayarlar</h2>
    <h3>Görünüm</h3>
    <div class="segs">${THEMES.map(([id, name]) => `<button type="button" data-theme-pick="${id}" class="${id === prefs.theme ? 'on' : ''}">${name}</button>`).join('')}</div>
    <h3>RUTIN. yazı tipi</h3>
    <div class="fonts">${FONTS.map(f => `<button type="button" data-font-pick="${f[0]}" class="${f[0] === prefs.font ? 'on' : ''}">
      <span class="w" style="font-family:${f[2]},serif;font-weight:${f[3]};letter-spacing:${f[4]}">RUTIN<i>.</i></span>
      <small>${esc(f[1])}${f[0] === prefs.font ? '<br>Seçili' : ''}</small></button>`).join('')}</div></div>`);
}

/* ========================================================== sekmeler, olaylar */

let tab = 'haber';
let refreshing = false;

function showTab(name) {
  tab = name;
  document.querySelectorAll('.tab').forEach(s => { s.hidden = s.dataset.tab !== name; });
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.go === name));
  if (name === 'hava') loadWeather(false);
  if (name === 'lig') { loadLeague(lg.cur, false); loadTeam(false); }
  if (name === 'haber') loadNews(false);
}

function stampUpdated() {
  const times = [news.data && news.data.ts, wx.data && wx.data.ts].filter(Boolean);
  $('#updated').textContent = times.length ? 'Güncellendi ' + clock(Math.max(...times)) : '';
}

/** Sağ üstteki tuş: haberler, hava ve açık lig birlikte yenilenir. */
async function refreshAll() {
  if (refreshing) return;
  refreshing = true;
  $('#refresh').classList.add('spin');
  Object.keys(lg.cache).forEach(id => { if (id !== lg.cur) lg.cache[id].ts = 0; });   // diğer ligler açılınca yenilensin
  const results = await Promise.all([
    loadNews(true), loadWeather(true), loadLeague(lg.cur, true), loadTeam(true),
  ].map(p => p.catch(() => false)));
  refreshing = false;
  $('#refresh').classList.remove('spin');
  stampUpdated();
  const okCount = results.filter(r => r !== false).length;   // false: denendi ve alınamadı
  toast(okCount === results.length ? 'Her şey güncel' : okCount ? 'Bir kısmı güncellenemedi' : 'Güncellenemedi, bağlantını kontrol et');
}

document.addEventListener('click', e => {
  const t = e.target.closest('button, [data-story], [data-close]');
  if (!t) return;
  const d = t.dataset;
  if ('close' in d) return closeSheet();
  if (d.go) return showTab(d.go);
  if (d.story) return openStory(Number(d.story));
  if (d.open) return openUrl(d.open);
  if (d.share) {
    const it = news.data.items[Number(d.share)];
    if (native && native.share) native.share(it.title, it.link);
    else if (navigator.share) navigator.share({ title: it.title, url: it.link }).catch(() => {});
    return;
  }
  if (d.cat) {
    news.cat = d.cat; news.shown = NEWS_PAGE;
    store.set('news.cat', d.cat);
    renderNewsCats(); renderNews();
    $('#news-body').scrollTop = 0;
    return;
  }
  if (d.themePick) { prefs.theme = d.themePick; store.set('theme', prefs.theme); applyPrefs(); return openSettings(); }
  if (d.fontPick) { prefs.font = d.fontPick; store.set('font', prefs.font); applyPrefs(); return openSettings(); }
  if (d.day) { wx.openDay = wx.openDay === Number(d.day) ? -1 : Number(d.day); return renderWeather(); }
  if (d.city) return setWeatherMode('manual', JSON.parse(d.city));
  if (d.league) {
    lg.cur = d.league; lg.shown = 20;
    store.set('lg.cur', d.league);
    renderLeagueNav();
    $('#lg-body').scrollTop = 0;
    return loadLeague(lg.cur, false);
  }
  if (d.page) {
    lg.page = d.page; lg.shown = 20;
    store.set('lg.page', d.page);
    renderLeagueNav(); renderLeague();
    $('#lg-body').scrollTop = 0;
    return;
  }
  switch (d.act) {
    case 'refresh': return refreshAll();
    case 'settings': return openSettings();
    case 'more-news': news.shown += NEWS_PAGE; return renderNews();
    case 'more-leaders': lg.shown += 30; return renderLeague();
    case 'wx-city': return openCityPicker();
    case 'wx-auto': return setWeatherMode('auto');
    case 'wx-retry': return loadWeather(true);
  }
});

$('#refresh').addEventListener('click', refreshAll);

document.addEventListener('submit', e => {
  if (e.target.id !== 'city-form') return;
  e.preventDefault();
  const q = $('#city-q').value.trim();
  if (q.length >= 2) searchCity(q);
});

// Android geri tuşu: önce açık pencere kapanır, sonra Haberler'e dönülür.
window.onAndroidBack = () => {
  if (!$('#sheet').hidden) { closeSheet(); return true; }
  if (tab !== 'haber') { showTab('haber'); return true; }
  return false;
};

// Uygulamaya dönüldüğünde bayatlamış veriler kendiliğinden yenilenir.
let lastResume = Date.now();
window.onAppResume = () => {
  if (Date.now() - lastResume < 5000) return;
  lastResume = Date.now();
  $('#today').textContent = fmtDay.format(new Date());
  Promise.all([loadNews(false), loadTeam(false), tab === 'hava' && loadWeather(false), tab === 'lig' && loadLeague(lg.cur, false)])
    .then(stampUpdated, () => {});
};

function syncBars() {
  if (!(native && native.setBars)) return;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  native.setBars(bg, bg);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncBars);

/* ----------------------------------------------------------------- başlat */

$('#today').textContent = fmtDay.format(new Date());
applyPrefs();
renderTeam();
loadTeam(false);
renderNewsCats();
renderLeagueNav();
renderNews();
stampUpdated();
loadNews(false).then(stampUpdated, () => {});
