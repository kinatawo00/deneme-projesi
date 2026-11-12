'use strict';

/* RUTIN. — günün özeti, haberler, hava durumu ve lig tabloları.
   Bu dosya ortak araçlardır: ağ, saklama, tarih, pencere ve bildirim.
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
function toast(msg, ms = 2600) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function openSheet(html) {
  $('#sheet-body').innerHTML = html;
  $('#sheet').hidden = false;
  $('.sheet-card').scrollTop = 0;
}
function closeSheet() { $('#sheet').hidden = true; $('#sheet-body').innerHTML = ''; }

// Açık pencere aşağı doğru sürüklenerek kapatılır. Sürükleme yalnızca içerik en
// üstteyken başlar; aksi halde parmak hareketi pencerenin içini kaydırır.
(() => {
  const card = $('.sheet-card');
  const CLOSE_AFTER = 110;   // px: bu kadar çekilince bırakıldığında kapanır
  let startY = 0, startT = 0, pull = 0, tracking = false;

  const settle = () => {
    card.style.transition = 'transform 0.16s ease-out';
    card.style.transform = '';
    $('.sheet-back').style.opacity = '';
  };

  card.addEventListener('touchstart', e => {
    tracking = e.touches.length === 1 && card.scrollTop <= 0 && !e.target.closest('input, .hours, .chips');
    startY = e.touches[0].clientY;
    startT = Date.now();
    pull = 0;
    card.style.transition = 'none';
  }, { passive: true });

  card.addEventListener('touchmove', e => {
    if (!tracking) return;
    const dy = e.touches[0].clientY - startY;
    if (dy <= 0) { if (pull) { pull = 0; card.style.transform = ''; } return; }
    if (card.scrollTop > 0) { tracking = false; settle(); return; }
    pull = dy;
    e.preventDefault();                       // sayfa değil pencere hareket etsin
    card.style.transform = `translateY(${dy}px)`;
    $('.sheet-back').style.opacity = String(Math.max(0.25, 1 - dy / 500));
  }, { passive: false });

  const end = () => {
    if (!tracking) return;
    tracking = false;
    const quick = pull > 45 && Date.now() - startT < 260;   // kısa ama hızlı bir aşağı fiske
    if (pull > CLOSE_AFTER || quick) {
      card.style.transition = 'transform 0.16s ease-in';
      card.style.transform = 'translateY(100%)';
      setTimeout(() => { closeSheet(); card.style.transition = 'none'; card.style.transform = ''; $('.sheet-back').style.opacity = ''; }, 160);
    } else {
      settle();
    }
  };
  card.addEventListener('touchend', end);
  card.addEventListener('touchcancel', end);
})();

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

