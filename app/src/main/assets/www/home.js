'use strict';

/* ================================================================= BUGÜN
   Açılış sayfası: hava özeti, bugünün maçları, takımlar, piyasalar,
   günün makalesi ve öne çıkan haberler. */

const market = { data: store.get('market', null), loading: false };   // { ts, rows, src }

const MARKET_ROWS = [
  ['USD', 'Dolar', 2], ['EUR', 'Euro', 2], ['GRA', 'Gram altın', 0], ['CEYREKALTIN', 'Çeyrek altın', 0], ['XU100', 'BIST 100', 0],
];

async function loadMarket(force) {
  if (market.loading) return;
  if (!force && market.data && Date.now() - market.data.ts < STALE_AFTER) return;
  market.loading = true;
  let ok = false;
  try {
    const json = await getJSON('https://finans.truncgil.com/v4/today.json');
    const rows = MARKET_ROWS.filter(([key]) => json[key] && json[key].Selling != null)
      .map(([key, name, digits]) => ({ name, digits, price: Number(json[key].Selling), change: Number(json[key].Change) }));
    if (!rows.length) throw new Error('boş yanıt');
    market.data = { ts: Date.now(), rows, src: 'Truncgil Finans' };
    ok = true;
  } catch (e) {
    // Yedek kaynak yalnızca dolar ve euro kurunu verir (günlük, değişim yüzdesi yok).
    try {
      const [usd, eur] = await Promise.all(['USD', 'EUR'].map(base => getJSON(`https://api.frankfurter.dev/v1/latest?base=${base}&symbols=TRY`)));
      market.data = { ts: Date.now(), src: 'Avrupa Merkez Bankası (günlük kur)', rows: [
        { name: 'Dolar', digits: 2, price: usd.rates.TRY, change: null }, { name: 'Euro', digits: 2, price: eur.rates.TRY, change: null }] };
      ok = true;
    } catch (e2) { /* eldeki veri kalır */ }
  }
  if (ok) store.set('market', market.data);
  market.loading = false;
  renderHome();
  return ok;
}

function marketHtml() {
  if (!market.data) return market.loading ? '<div class="skel"></div>' : '<p class="note">Piyasa verisi alınamadı.</p>';
  const money = (v, digits) => v.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return '<div class="tiles mk">' + market.data.rows.map(r => {
    const ch = r.change == null || isNaN(r.change) ? '' : `<div class="s ${r.change > 0 ? 'up' : r.change < 0 ? 'down' : ''}">${r.change > 0 ? '▲' : r.change < 0 ? '▼' : '•'} %${Math.abs(r.change).toLocaleString('tr-TR', { maximumFractionDigits: 2 })}</div>`;
    return `<div class="tile"><div class="k">${esc(r.name)}</div><div class="v">${money(r.price, r.digits)}${r.name === 'BIST 100' ? '' : ' <small>₺</small>'}</div>${ch}</div>`;
  }).join('') + `</div><p class="note">${clock(market.data.ts)} itibarıyla · Kaynak: ${esc(market.data.src || '')}. Yatırım tavsiyesi değildir.</p>`;
}

function weatherBrief() {
  if (!wx.data || !wx.place) {
    return `<button type="button" class="brief" data-go="hava"><span class="bi">🌡️</span>
      <span class="bt"><b>Hava durumu</b><small>${wx.loading ? 'Yükleniyor…' : wx.failed ? 'Alınamadı, tekrar denemek için dokun' : 'Görmek için dokun'}</small></span></button>`;
  }
  const c = wx.data.f.current, d = wx.data.f.daily;
  const rain = d.precipitation_probability_max[0];
  return `<button type="button" class="brief" data-go="hava"><span class="bi">${wmoIcon(c.weather_code, c.is_day)}</span>
    <span class="bt"><b>${deg(c.temperature_2m)} · ${esc(wmoText(c.weather_code))}</b>
    <small>${esc(wx.place.name)} · ${deg(d.temperature_2m_min[0])} / ${deg(d.temperature_2m_max[0])}${rain >= 20 ? ' · yağış %' + rain : ''}</small></span>
    <span class="go">›</span></button>`;
}

let todayAll = false;

function renderHome() {
  const body = $('#home-body');
  if (!body) return;
  const hour = new Date().getHours();
  const hello = hour < 5 ? 'İyi geceler' : hour < 12 ? 'Günaydın' : hour < 18 ? 'İyi günler' : 'İyi akşamlar';
  let html = `<p class="hello">${hello}. İşte bugün.</p>${weatherBrief()}`;

  const matches = todayHtml(todayAll);
  html += '<h2 class="sec">Bugünün maçları</h2>' + (matches || (today.loading ? '<div class="skel"></div>' : '<p class="note">Maç bilgisi alınamadı.</p>'));

  const cards = TEAMS.map(teamCard).join('');
  if (cards) html += '<h2 class="sec">Takımların</h2><div class="cards">' + cards + '</div>';

  html += '<h2 class="sec">Piyasalar</h2>' + marketHtml();

  const art = dailyArticle();
  if (art) {
    html += `<h2 class="sec">Günün makalesi</h2><article class="lead daily${isRead(art) ? ' read' : ''}" data-story="${esc(art.id)}">${picture(art.main)}
      <div class="kicker">Evrim Ağacı</div><h2>${esc(art.main.title)}</h2><p>${esc(art.main.sum)}</p></article>`;
  }

  const top = topStories(5);
  if (top.length) html += '<h2 class="sec">Öne çıkanlar</h2>' + top.map(storyCard).join('');
  else if (news.loading) html += '<h2 class="sec">Öne çıkanlar</h2>' + '<div class="skel"></div>'.repeat(3);

  if (news.topics.length) {
    const hits = news.groups.filter(matchesTopic).slice(0, 4);
    if (hits.length) html += '<h2 class="sec">Takip ettiklerin</h2>' + hits.map(storyCard).join('');
  }
  html += '<button type="button" class="btn more" data-go="haber">Tüm haberler</button>';
  body.innerHTML = html;
  stampUpdated();
}
