'use strict';

/* ================================================================= BUGÜN
   Açılış sayfası. Bölümlerin sırası ve görünürlüğü Ayarlar'dan değişir. */

/* ---------------------------------------------------------------- piyasalar */

const market = { data: store.get('market', null), loading: false };   // { ts, rows, src }

const MARKET_ROWS = [
  ['USD', 'Dolar', 2], ['EUR', 'Euro', 2], ['GRA', 'Gram altın', 0], ['CEYREKALTIN', 'Çeyrek altın', 0], ['XU100', 'BIST 100', 0],
];
const COINS = [['bitcoin', 'Bitcoin'], ['ethereum', 'Ethereum']];

async function fiatRows() {
  try {
    const json = await getJSON('https://finans.truncgil.com/v4/today.json');
    const rows = MARKET_ROWS.filter(([key]) => json[key] && json[key].Selling != null)
      .map(([key, name, digits]) => ({ name, digits, unit: key === 'XU100' ? '' : '₺', price: Number(json[key].Selling), change: Number(json[key].Change) }));
    if (!rows.length) throw new Error('boş yanıt');
    return { rows, src: 'Truncgil Finans' };
  } catch (e) {
    // Yedek kaynak yalnızca dolar ve euro kurunu verir (günlük, değişim yüzdesi yok).
    const [usd, eur] = await Promise.all(['USD', 'EUR'].map(base => getJSON(`https://api.frankfurter.dev/v1/latest?base=${base}&symbols=TRY`)));
    return { src: 'Avrupa Merkez Bankası (günlük kur)', rows: [
      { name: 'Dolar', digits: 2, unit: '₺', price: usd.rates.TRY, change: null }, { name: 'Euro', digits: 2, unit: '₺', price: eur.rates.TRY, change: null }] };
  }
}

async function coinRows() {
  const json = await getJSON(`https://api.coingecko.com/api/v3/simple/price?ids=${COINS.map(c => c[0]).join(',')}&vs_currencies=usd&include_24hr_change=true`);
  return COINS.filter(([id]) => json[id] && json[id].usd != null)
    .map(([id, name]) => ({ name, digits: 0, unit: '$', price: json[id].usd, change: json[id].usd_24h_change }));
}

async function loadMarket(force) {
  if (market.loading) return;
  if (!force && market.data && Date.now() - market.data.ts < STALE_AFTER) return;
  market.loading = true;
  const [fiat, coins] = await Promise.allSettled([fiatRows(), coinRows()]);
  market.loading = false;
  const ok = fiat.status === 'fulfilled' || coins.status === 'fulfilled';
  if (ok) {
    const old = market.data || { rows: [], src: '' };
    const isCoin = r => r.unit === '$';
    market.data = {
      ts: Date.now(),
      src: fiat.status === 'fulfilled' ? fiat.value.src : old.src,
      rows: [...(fiat.status === 'fulfilled' ? fiat.value.rows : old.rows.filter(r => !isCoin(r))),
        ...(coins.status === 'fulfilled' ? coins.value : old.rows.filter(isCoin))],
    };
    store.set('market', market.data);
  }
  renderHome();
  return ok;
}

function marketHtml() {
  if (!market.data) return market.loading ? '<div class="skel"></div>' : '<p class="note">Piyasa verisi alınamadı.</p>';
  const money = (v, digits) => v.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const hasCoin = market.data.rows.some(r => r.unit === '$');
  return '<div class="tiles mk">' + market.data.rows.map(r => {
    const ch = r.change == null || isNaN(r.change) ? '' : `<div class="s ${r.change > 0 ? 'up' : r.change < 0 ? 'down' : ''}">${r.change > 0 ? '+' : r.change < 0 ? '−' : ''}%${Math.abs(r.change).toLocaleString('tr-TR', { maximumFractionDigits: 2 })}</div>`;
    return `<div class="tile"><div class="k">${esc(r.name)}</div><div class="v">${money(r.price, r.digits)}${r.unit ? ` <small>${r.unit}</small>` : ''}</div>${ch}</div>`;
  }).join('') + `</div><p class="note">${clock(market.data.ts)} itibarıyla · Kaynak: ${esc([market.data.src, hasCoin ? 'CoinGecko' : ''].filter(Boolean).join(', '))}. Yatırım tavsiyesi değildir.</p>`;
}

/* ------------------------------------------- tarihte bugün ve dil köşesi */

const PROVERBS = [
  'Damlaya damlaya göl olur.', 'Ak akçe kara gün içindir.', 'Sakla samanı, gelir zamanı.', 'Bir elin nesi var, iki elin sesi var.',
  'Ağaç yaşken eğilir.', 'Görünen köy kılavuz istemez.', 'Emek olmadan yemek olmaz.', 'Dost kara günde belli olur.',
  'Güneş balçıkla sıvanmaz.', 'Söz gümüşse sükût altındır.', 'Bin bilsen de bir bilene danış.', 'Taşıma su ile değirmen dönmez.',
  'Yuvarlanan taş yosun tutmaz.', 'Sabreden derviş muradına ermiş.', 'Acele işe şeytan karışır.', 'Ayağını yorganına göre uzat.',
  'Bugünün işini yarına bırakma.', 'Komşu komşunun külüne muhtaçtır.', 'Mum dibine ışık vermez.', 'Tatlı dil yılanı deliğinden çıkarır.',
  'Üzüm üzüme baka baka kararır.', 'Dereyi görmeden paçayı sıvama.', 'Ne ekersen onu biçersin.', 'Gülü seven dikenine katlanır.',
  'İşleyen demir ışıldar.', 'Bakarsan bağ olur, bakmazsan dağ olur.', 'Akıl yaşta değil baştadır.', 'Az veren candan, çok veren maldan.',
  'Birlikten kuvvet doğar.', 'Çok yaşayan bilmez, çok gezen bilir.', 'Denize düşen yılana sarılır.', 'El elden üstündür.',
  'Erken kalkan yol alır.', 'Gönül ne kahve ister ne kahvehane; gönül sohbet ister, kahve bahane.', 'Her işte bir hayır vardır.',
  'İyilik eden iyilik bulur.', 'Kendi düşen ağlamaz.', 'Lafla peynir gemisi yürümez.', 'Nerede birlik, orada dirlik.',
  'Öfkeyle kalkan zararla oturur.', 'Rüzgâr eken fırtına biçer.', 'Su akarken testiyi doldurmalı.', 'Yalancının mumu yatsıya kadar yanar.',
  'Zahmetsiz rahmet olmaz.', 'Bir fincan kahvenin kırk yıl hatırı vardır.', 'Çalışmak ibadetin yarısıdır.', 'Dağ dağa kavuşmaz, insan insana kavuşur.',
  'Evdeki hesap çarşıya uymaz.', 'Gün doğmadan neler doğar.', 'Hatasız kul olmaz.', 'Keskin sirke küpüne zarar.', 'Körle yatan şaşı kalkar.',
  'Minareyi çalan kılıfını hazırlar.', 'Ne oldum dememeli, ne olacağım demeli.', 'Parayı veren düdüğü çalar.', 'Sütten ağzı yanan yoğurdu üfleyerek yer.',
  'Tencere yuvarlanmış, kapağını bulmuş.', 'Yerin kulağı vardır.', 'Yolcu yolunda gerek.', 'Hazıra dağ dayanmaz.',
];
const dayOfYear = d => Math.floor((d - new Date(d.getFullYear(), 0, 0)) / DAY_MS);

const daily = { data: store.get('daily', null), loading: false, allEvents: false };   // { day, events, tdk }

/** Günde bir kez: Vikipedi'den tarihte bugün, TDK'den yazım ve karşılık önerisi. */
async function loadDaily(force) {
  const day = dayKey(new Date());
  if (daily.loading) return;
  const have = daily.data && daily.data.day === day ? daily.data : null;
  if (have && have.events.length && have.tdk && !force) return;
  daily.loading = true;
  const now = new Date();
  const [wiki, tdk] = await Promise.allSettled([
    getJSON(`https://tr.wikipedia.org/api/rest_v1/feed/onthisday/events/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`),
    getJSON('https://sozluk.gov.tr/icerik'),
  ]);
  daily.loading = false;
  const events = wiki.status === 'fulfilled'
    ? (wiki.value.events || []).filter(e => e.text && e.year != null).map(e => ({ year: e.year, text: e.text })) : (have ? have.events : []);
  let word = have ? have.tdk : null;
  if (tdk.status === 'fulfilled') {
    const y = tdk.value.yabanci || {}, fix = (tdk.value.syyd || [])[0] || {};
    word = {
      foreign: y.kkelime && y.kkarsilik ? { word: plain(y.kkelime), tr: plain(y.kkarsilik), mean: plain(y.anlam || '') } : null,
      spell: fix.yanliskelime && fix.dogrukelime ? { wrong: plain(fix.yanliskelime), right: plain(fix.dogrukelime) } : null,
    };
  }
  const ok = wiki.status === 'fulfilled' || tdk.status === 'fulfilled';
  if (ok) {
    daily.data = { day, events, tdk: word };
    store.set('daily', daily.data);
  }
  renderHome();
  return ok;
}

function historyHtml() {
  const d = daily.data;
  if (!d || d.day !== dayKey(new Date()) || !d.events.length) return '';
  // Günün olayları yüzyıllara yayılsın diye aralıklı seçilir.
  const pick = daily.allEvents ? d.events : [0, 1, 2, 3].map(i => d.events[Math.floor(i * d.events.length / 4)]).filter(Boolean);
  return [...new Set(pick)].map(e => `<div class="hist"><b>${esc(e.year)}</b><span>${esc(e.text)}</span></div>`).join('')
    + (daily.allEvents || d.events.length <= 4 ? '' : `<button type="button" class="btn more" data-act="hist-all">Tümünü göster (${d.events.length})</button>`)
    + '<p class="note">Kaynak: Vikipedi</p>';
}

function languageHtml() {
  const t = daily.data && daily.data.tdk;
  let html = `<div class="lang"><div class="k">Günün atasözü</div><p class="quote">${esc(PROVERBS[dayOfYear(new Date()) % PROVERBS.length])}</p></div>`;
  if (t && t.spell) html += `<div class="lang"><div class="k">Doğrusu nasıl yazılır?</div><p><s>${esc(t.spell.wrong)}</s> değil, <b>${esc(t.spell.right)}</b></p></div>`;
  if (t && t.foreign) html += `<div class="lang"><div class="k">Yabancı söze karşılık</div><p><b>${esc(t.foreign.word)}</b> yerine <b>${esc(t.foreign.tr)}</b></p>${t.foreign.mean ? `<small>${esc(t.foreign.mean)}</small>` : ''}</div>`;
  return html + (t ? '<p class="note">Kaynak: Türk Dil Kurumu</p>' : '');
}

/* ------------------------------------------------------------------ sayfa */

function weatherBrief() {
  if (!wx.data || !wx.place) {
    return `<button type="button" class="brief" data-go="hava"><span class="bi">${icon('thermo')}</span>
      <span class="bt"><b>Hava durumu</b><small>${wx.loading ? 'Yükleniyor…' : wx.failed ? 'Alınamadı, tekrar denemek için dokun' : 'Görmek için dokun'}</small></span></button>`;
  }
  const c = wx.data.f.current, d = wx.data.f.daily;
  const rain = d.precipitation_probability_max[0];
  return `<button type="button" class="brief" data-go="hava"><span class="bi">${wmoIcon(c.weather_code, c.is_day)}</span>
    <span class="bt"><b>${deg(c.temperature_2m)} · ${esc(wmoText(c.weather_code))}</b>
    <small>${esc(wx.place.name)} · ${deg(d.temperature_2m_min[0])} / ${deg(d.temperature_2m_max[0])}${rain >= 20 ? ' · yağış %' + rain : ''}</small></span>
    <span class="go">›</span></button>${rainAlert(wx.data.f)}`;
}

let todayAll = false;

// Bölüm: [kimlik, Ayarlar'daki ad, başlık (boşsa başlıksız), içerik]
const HOME_SECTIONS = [
  ['hava', 'Hava özeti', '', () => weatherBrief()],
  ['mac', 'Bugünün maçları', 'Bugünün maçları', () => todayHtml(todayAll) || (today.loading ? '<div class="skel"></div>' : '<p class="note">Maç bilgisi alınamadı.</p>')],
  ['takim', 'Takımların', 'Takımların', () => { const cards = TEAMS.map(teamCard).join(''); return cards && `<div class="cards">${cards}</div>`; }],
  ['piyasa', 'Piyasalar', 'Piyasalar', () => marketHtml()],
  ['makale', 'Günün makalesi', 'Günün makalesi', () => {
    const art = dailyArticle();
    return art ? `<article class="lead daily${isRead(art) ? ' read' : ''}" data-story="${esc(art.id)}">${picture(art.main)}
      <div class="kicker">Evrim Ağacı</div><h2>${esc(art.main.title)}</h2><p>${esc(art.main.sum)}</p></article>` : '';
  }],
  ['one', 'Öne çıkan haberler', 'Öne çıkanlar', () => {
    const top = topStories(5);
    return top.length ? top.map(storyCard).join('') : news.loading ? '<div class="skel"></div>'.repeat(3) : '';
  }],
  ['takip', 'Takip ettiklerin', 'Takip ettiklerin', () => news.topics.length ? news.groups.filter(matchesTopic).slice(0, 4).map(storyCard).join('') : ''],
  ['tarih', 'Tarihte bugün', 'Tarihte bugün', () => historyHtml()],
  ['dil', 'Dil köşesi', 'Dil köşesi', () => languageHtml()],
];

const homePrefs = (() => {
  const saved = store.get('home', { order: [], off: [] });
  const known = HOME_SECTIONS.map(s => s[0]);
  const order = saved.order.filter(id => known.includes(id));
  known.forEach(id => { if (!order.includes(id)) order.push(id); });   // sonradan eklenen bölümler sona gelir
  return { order, off: new Set(saved.off) };
})();

function saveHomePrefs() {
  store.set('home', { order: homePrefs.order, off: [...homePrefs.off] });
  renderHome();
}

function renderHome() {
  const body = $('#home-body');
  if (!body) return;
  const hour = new Date().getHours();
  const hello = hour < 5 ? 'İyi geceler' : hour < 12 ? 'Günaydın' : hour < 18 ? 'İyi günler' : 'İyi akşamlar';
  let html = `<p class="hello">${hello}. İşte bugün.</p>`;
  homePrefs.order.forEach(id => {
    if (homePrefs.off.has(id)) return;
    const [, , title, build] = HOME_SECTIONS.find(s => s[0] === id);
    const inner = build();
    if (inner) html += (title ? `<h2 class="sec">${title}</h2>` : '') + inner;
  });
  html += '<button type="button" class="btn more" data-go="haber">Tüm haberler</button>';
  body.innerHTML = html;
  stampUpdated();
}
