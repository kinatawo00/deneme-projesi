'use strict';

/* İnce çizgili ikon seti. Hepsi 24x24 çizilir, yazı boyutuna (1em) göre
   ölçeklenir ve rengini bulunduğu yazıdan alır. */

const CLOUD_HI = 'M7 15h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.2 8.1 3.5 3.5 0 0 0 7 15z';
const ICONS = {
  // hava
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  moon: '<path d="M20 14.2A8 8 0 1 1 9.8 4a6.4 6.4 0 0 0 10.2 10.2z"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.2 11.1 3.5 3.5 0 0 0 7 18z"/>',
  'cloud-sun': '<path d="M8 2v1.5M2 8h1.5M3.8 3.8l1 1M12.2 3.8l-1 1M5.2 9.7a3 3 0 1 1 5.6-2.4"/><path d="M9 19h8.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2A3 3 0 0 0 9 19z"/>',
  'cloud-moon': '<path d="M17.2 3.2a3.8 3.8 0 1 0 3.8 5.4 3.2 3.2 0 0 1-3.8-5.4z"/><path d="M6.5 20H15a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2 3 3 0 0 0 .7 5.8z"/>',
  fog: `<path d="${CLOUD_HI}"/><path d="M5 18.5h14M8 21.5h8"/>`,
  drizzle: `<path d="${CLOUD_HI}"/><path d="M8.5 18v1.6M12 18v1.6M15.5 18v1.6"/>`,
  rain: `<path d="${CLOUD_HI}"/><path d="M9 17.5l-1.2 3.2M13 17.5l-1.2 3.2M17 17.5l-1.2 3.2"/>`,
  'rain-heavy': `<path d="${CLOUD_HI}"/><path d="M7.5 17.5L6 21.5M11 17.5l-1.5 4M14.5 17.5l-1.5 4M18 17.5l-1.5 4"/>`,
  snow: `<path d="${CLOUD_HI}"/><path stroke-width="2.4" d="M8.5 18.5v.01M12 20.5v.01M15.5 18.5v.01M10.2 22v.01M13.8 22v.01"/>`,
  storm: `<path d="${CLOUD_HI}"/><path d="M12.8 16.5l-2.3 3.2h3l-1.8 3"/>`,
  thermo: '<path d="M10 13.5V5a2 2 0 0 1 4 0v8.5a4 4 0 1 1-4 0z"/><path d="M12 9v8"/>',
  sunrise: '<path d="M4 18h16M7 21h10M12 3v4M9.5 5.5L12 3l2.5 2.5M6.5 14a5.5 5.5 0 0 1 11 0M4.5 9.5l1.5 1.2M19.5 9.5L18 10.7"/>',
  sunset: '<path d="M4 18h16M7 21h10M12 3v4M9.5 4.5L12 7l2.5-2.5M6.5 14a5.5 5.5 0 0 1 11 0M4.5 9.5l1.5 1.2M19.5 9.5L18 10.7"/>',
  umbrella: '<path d="M3.5 12a8.5 8.5 0 0 1 17 0zM12 12v6.5a2 2 0 0 1-4 0M12 3.5V2.5"/>',
  // genel
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  city: '<path d="M4 21V8l6-3v16M10 21V11h9v10M3 21h18M13.5 14.5h2M13.5 17.5h2M6.5 11h1M6.5 14h1M6.5 17h1"/>',
  bookmark: '<path d="M7 4h10v16l-5-3.8L7 20z"/>',
  'bookmark-on': '<path fill="currentColor" d="M7 4h10v16l-5-3.8L7 20z"/>',
  share: '<path d="M12 15V4M8.5 7.5L12 4l3.5 3.5M6 12v7h12v-7"/>',
  out: '<path d="M14 5h5v5M19 5l-8 8M17 14v5H5V7h5"/>',
  book: '<path d="M4 5.5c2.5-1 5.5-1 8 .5 2.5-1.5 5.5-1.5 8-.5v13c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5zM12 6v13"/>',
  up: '<path d="M12 19V6M6.5 11.5L12 6l5.5 5.5"/>',
  down: '<path d="M12 5v13M6.5 12.5L12 18l5.5-5.5"/>',
  // futbol
  ball: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8.2l3.6 2.6-1.4 4.2H9.8l-1.4-4.2zM12 8.2V3.6M15.6 10.8l4.3-1.5M14.2 15l2.7 3.8M9.8 15l-2.7 3.8M8.4 10.8L4.1 9.3"/>',
  swap: '<path d="M4 8.5h14M14.5 5L18 8.5 14.5 12M20 15.5H6M9.5 12L6 15.5 9.5 19"/>',
  miss: '<path d="M6 6l12 12M18 6L6 18"/>',
  glove: '<path d="M7 20v-4.5L5 11V7.5a1.5 1.5 0 0 1 3 0V5a1.5 1.5 0 0 1 3 0V4a1.5 1.5 0 0 1 3 0v1.5a1.5 1.5 0 0 1 3 0V13l-1 3v4zM7 17h9"/>',
  screen: '<path d="M3.5 5.5h17v11h-17zM8.5 20h7M12 16.5V20"/>',
};

/** Satır içi SVG; `cls` ek sınıf adıdır (ör. renkli kartlar için). */
const icon = (name, cls = '') => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
/** Sarı / kırmızı kart: çizgi yerine küçük dolu dikdörtgen. */
const cardIcon = color => `<i class="cardic ${color}" aria-hidden="true"></i>`;
