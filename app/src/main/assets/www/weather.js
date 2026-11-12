'use strict';

/* ============================================================ HAVA DURUMU */

const WMO = {
  0: ['Açık', 'sun', 'moon'], 1: ['Az bulutlu', 'cloud-sun', 'cloud-moon'], 2: ['Parçalı bulutlu', 'cloud-sun', 'cloud-moon'], 3: ['Kapalı', 'cloud'],
  45: ['Sisli', 'fog'], 48: ['Kırağılı sis', 'fog'],
  51: ['Hafif çisenti', 'drizzle'], 53: ['Çisenti', 'drizzle'], 55: ['Yoğun çisenti', 'rain'],
  56: ['Dondurucu çisenti', 'drizzle'], 57: ['Yoğun dondurucu çisenti', 'rain'],
  61: ['Hafif yağmur', 'rain'], 63: ['Yağmur', 'rain'], 65: ['Kuvvetli yağmur', 'rain-heavy'],
  66: ['Dondurucu yağmur', 'rain'], 67: ['Kuvvetli dondurucu yağmur', 'rain-heavy'],
  71: ['Hafif kar', 'snow'], 73: ['Kar', 'snow'], 75: ['Yoğun kar', 'snow'], 77: ['Kar taneleri', 'snow'],
  80: ['Hafif sağanak', 'rain'], 81: ['Sağanak', 'rain'], 82: ['Şiddetli sağanak', 'rain-heavy'],
  85: ['Kar sağanağı', 'snow'], 86: ['Yoğun kar sağanağı', 'snow'],
  95: ['Gök gürültülü fırtına', 'storm'], 96: ['Dolu ile fırtına', 'storm'], 99: ['Şiddetli dolu ve fırtına', 'storm'],
};
const wmoText = code => (WMO[code] || ['Bilinmiyor'])[0];
const wmoIcon = (code, isDay = 1) => { const w = WMO[code] || ['', 'thermo']; return icon(isDay ? w[1] : (w[2] || w[1])); };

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
  renderHome();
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

/** Önümüzdeki yarım gün için tek cümlelik yağış notu; yağış görünmüyorsa boş döner. */
function rainNote(f) {
  const h = f.hourly, c = f.current;
  const nowHour = c.time.slice(0, 13);
  const s = h.time.findIndex(t => t.slice(0, 13) >= nowHour);
  if (s < 0) return '';
  const wet = i => h.precipitation[i] >= 0.2 || h.precipitation_probability[i] >= 60;
  const kind = i => [71, 73, 75, 77, 85, 86].includes(h.weather_code[i]) ? 'Kar' : 'Yağmur';
  const end = Math.min(s + 12, h.time.length);
  if (wet(s) || c.precipitation >= 0.1) {
    let i = s + 1;
    while (i < end && wet(i)) i++;
    return i < end ? `${kind(s)} yağıyor; ${hhmm(h.time[i])} civarında dinmesi bekleniyor.`
      : `${kind(s)} yağıyor ve önümüzdeki saatlerde sürecek.`;
  }
  for (let i = s + 1; i < end; i++) {
    if (wet(i)) {
      const n = i - s;
      return `${kind(i)} bekleniyor: yaklaşık ${n} saat sonra, ${hhmm(h.time[i])} civarında (olasılık %${h.precipitation_probability[i]}).`;
    }
  }
  return '';
}
const rainAlert = f => { const note = rainNote(f); return note ? `<p class="alert">${icon('umbrella')}<span>${esc(note)}</span></p>` : ''; };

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
    <button type="button" class="wx-place" data-act="wx-city">${icon(wx.place.auto ? 'pin' : 'city')} ${esc(wx.place.name)}</button>
    <div class="wx-now"><div class="wx-temp">${Math.round(c.temperature_2m)}<i>°</i></div>
      <div class="wx-icon">${wmoIcon(c.weather_code, c.is_day)}</div></div>
    <div class="wx-desc">${wmoText(c.weather_code)}</div>
    <div class="wx-sub">Hissedilen ${deg(c.apparent_temperature)} · En yüksek ${deg(d.temperature_2m_max[0])} · En düşük ${deg(d.temperature_2m_min[0])}</div>
    <p class="wx-brief">${esc('Bugün: ' + dayBrief(d, 0))}</p>${rainAlert(f)}</div>`;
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
      <div class="v">${icon('sunrise')} ${hhmm(d.sunrise[0])} <small>doğuş</small> &nbsp; ${icon('sunset')} ${hhmm(d.sunset[0])} <small>batış</small></div>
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
    <button type="button" class="btn fill" data-act="wx-auto" style="margin-top:0">${icon('pin')} Konumumu kullan</button>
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

