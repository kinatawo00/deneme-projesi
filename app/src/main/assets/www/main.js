'use strict';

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

function syncBars() {
  if (!(native && native.setBars)) return;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  native.setBars(bg, bg);
}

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
  const scroll = $('.sheet-card').scrollTop;
  const wasOpen = !$('#sheet').hidden;
  openSheet(`<div class="art set"><h2>Ayarlar</h2>
    <h3>Görünüm</h3>
    <div class="segs">${THEMES.map(([id, name]) => `<button type="button" data-theme-pick="${id}" class="${id === prefs.theme ? 'on' : ''}">${name}</button>`).join('')}</div>
    <h3>Haber kaynakları</h3>
    <div class="checks">${SOURCES.map(src => `<button type="button" data-src-toggle="${esc(src)}" class="${news.off.has(src) ? '' : 'on'}"><i></i>${esc(src)}</button>`).join('')}</div>
    <h3>Haber filtresi</h3>
    <div class="checks one"><button type="button" data-act="toggle-gallery" class="${news.hideGallery ? 'on' : ''}"><i></i>Galeri ve video içeriklerini gizle</button></div>
    <h3>RUTIN. yazı tipi</h3>
    <div class="fonts">${FONTS.map(f => `<button type="button" data-font-pick="${f[0]}" class="${f[0] === prefs.font ? 'on' : ''}">
      <span class="w" style="font-family:${f[2]},serif;font-weight:${f[3]};letter-spacing:${f[4]}">RUTIN<i>.</i></span>
      <small>${esc(f[1])}${f[0] === prefs.font ? '<br>Seçili' : ''}</small></button>`).join('')}</div></div>`);
  if (wasOpen) $('.sheet-card').scrollTop = scroll;   // seçim yapınca pencere başa sarmasın
}

/* ========================================================== sekmeler, olaylar */

let tab = 'bugun';
let refreshing = false;

function showTab(name) {
  tab = name;
  document.querySelectorAll('.tab').forEach(s => { s.hidden = s.dataset.tab !== name; });
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.go === name));
  if (name === 'bugun') { renderHome(); loadToday(false); loadMarket(false); loadTeams(false); }
  if (name === 'hava') loadWeather(wx.failed);
  if (name === 'lig') { loadLeague(lg.cur, false); loadTeams(false); loadToday(false); }
  if (name === 'haber') loadNews(false);
}

function stampUpdated() {
  const times = [news.data && news.data.ts, wx.data && wx.data.ts, today.data && today.data.ts].filter(Boolean);
  $('#updated').textContent = times.length ? 'Güncellendi ' + clock(Math.max(...times)) : '';
}

/** Sağ üstteki tuş: bütün sekmelerin verisi birlikte yenilenir. */
async function refreshAll() {
  if (refreshing) return;
  refreshing = true;
  $('#refresh').classList.add('spin');
  Object.keys(lg.cache).forEach(id => { if (id !== lg.cur) lg.cache[id].ts = 0; });   // diğer ligler açılınca yenilensin
  const results = await Promise.all([
    loadNews(true), loadWeather(true), loadLeague(lg.cur, true), loadTeams(true), loadToday(true), loadMarket(true),
  ].map(p => p.catch(() => false)));
  refreshing = false;
  $('#refresh').classList.remove('spin');
  stampUpdated();
  const okCount = results.filter(r => r !== false).length;   // false: denendi ve alınamadı
  toast(okCount === results.length ? 'Her şey güncel' : okCount ? 'Bir kısmı güncellenemedi' : 'Güncellenemedi, bağlantını kontrol et');
}

document.addEventListener('click', e => {
  const t = e.target.closest('button, [data-story], [data-match], [data-close]');
  if (!t) return;
  const d = t.dataset;
  if ('close' in d) return closeSheet();
  if (d.go) return showTab(d.go);
  if (d.story) return openStory(d.story);
  if (d.match) return openMatch(d.match);
  if (d.open) return openUrl(d.open);
  if (d.save) return toggleSaved(d.save);
  if (d.share) {
    const g = findStory(d.share);
    if (!g) return;
    if (native && native.share) native.share(g.main.title, g.main.link);
    else if (navigator.share) navigator.share({ title: g.main.title, url: g.main.link }).catch(() => {});
    return;
  }
  if (d.cat) {
    news.cat = d.cat; news.shown = NEWS_PAGE;
    store.set('news.cat', d.cat);
    renderNewsCats(); renderNews();
    $('#news-body').scrollTop = 0;
    return;
  }
  if (d.topicDel) return removeTopic(Number(d.topicDel));
  if (d.srcToggle) {
    const reopen = news.off.has(d.srcToggle);
    if (reopen) news.off.delete(d.srcToggle); else news.off.add(d.srcToggle);
    newsPrefsChanged(reopen);
    return openSettings();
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
    case 'today-all': todayAll = true; return renderHome();
    case 'toggle-gallery': news.hideGallery = !news.hideGallery; newsPrefsChanged(false); return openSettings();
    case 'news-search':
      news.searching = !news.searching;
      if (!news.searching) news.q = '';
      renderNewsCats(); renderNews();
      if (news.searching) $('#news-q').focus();
      return;
  }
});

$('#refresh').addEventListener('click', refreshAll);

document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'city-form') {
    const q = $('#city-q').value.trim();
    if (q.length >= 2) searchCity(q);
  } else if (e.target.id === 'topic-form') {
    addTopic($('#topic-q').value);
  } else if (e.target.id === 'news-search') {
    $('#news-q').blur();
  }
});

document.addEventListener('input', e => {
  if (e.target.id !== 'news-q') return;
  news.q = e.target.value;
  news.shown = NEWS_PAGE;
  renderNews();
});

// Android geri tuşu: önce açık pencere kapanır, sonra Bugün'e dönülür.
window.onAndroidBack = () => {
  if (!$('#sheet').hidden) { closeSheet(); return true; }
  if (tab !== 'bugun') { showTab('bugun'); return true; }
  return false;
};

// Uygulamaya dönüldüğünde bayatlamış veriler kendiliğinden yenilenir.
let lastResume = Date.now();
window.onAppResume = () => {
  if (Date.now() - lastResume < 5000) return;
  lastResume = Date.now();
  $('#today').textContent = fmtDay.format(new Date());
  Promise.all([loadNews(false), loadTeams(false), loadToday(false), loadMarket(false), loadWeather(false),
    tab === 'lig' && loadLeague(lg.cur, false)]).then(stampUpdated, () => {});
};

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncBars);
setInterval(pollLive, 30 * 1000);
setInterval(stampUpdated, 60 * 1000);

/* ----------------------------------------------------------------- başlat */

$('#today').textContent = fmtDay.format(new Date());
applyPrefs();
renderNewsCats();
renderLeagueNav();
renderNews();
renderTeams();
renderHome();
stampUpdated();
Promise.all([loadNews(false), loadToday(false), loadTeams(false), loadMarket(false), loadWeather(false)]
  .map(p => Promise.resolve(p).catch(() => {}))).then(stampUpdated);
