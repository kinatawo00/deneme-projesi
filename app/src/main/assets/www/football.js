'use strict';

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
  { id: 'uefa.nations', name: 'Uluslar Ligi', flag: '🌍' },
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
  // milli takımlar
  'Belgium': 'Belçika', 'France': 'Fransa', 'Italy': 'İtalya', 'Spain': 'İspanya', 'England': 'İngiltere', 'Germany': 'Almanya',
  'Netherlands': 'Hollanda', 'Portugal': 'Portekiz', 'Croatia': 'Hırvatistan', 'Switzerland': 'İsviçre', 'Austria': 'Avusturya',
  'Denmark': 'Danimarka', 'Sweden': 'İsveç', 'Norway': 'Norveç', 'Finland': 'Finlandiya', 'Iceland': 'İzlanda', 'Scotland': 'İskoçya',
  'Wales': 'Galler', 'Ireland': 'İrlanda', 'Republic of Ireland': 'İrlanda', 'Northern Ireland': 'Kuzey İrlanda', 'Poland': 'Polonya',
  'Czechia': 'Çekya', 'Slovakia': 'Slovakya', 'Hungary': 'Macaristan', 'Romania': 'Romanya', 'Bulgaria': 'Bulgaristan', 'Greece': 'Yunanistan',
  'Serbia': 'Sırbistan', 'Slovenia': 'Slovenya', 'Bosnia-Herzegovina': 'Bosna-Hersek', 'Montenegro': 'Karadağ', 'North Macedonia': 'Kuzey Makedonya',
  'Albania': 'Arnavutluk', 'Kosovo': 'Kosova', 'Ukraine': 'Ukrayna', 'Russia': 'Rusya', 'Belarus': 'Belarus', 'Georgia': 'Gürcistan',
  'Armenia': 'Ermenistan', 'Azerbaijan': 'Azerbaycan', 'Kazakhstan': 'Kazakistan', 'Israel': 'İsrail', 'Cyprus': 'Kıbrıs Rum Kesimi',
  'Latvia': 'Letonya', 'Lithuania': 'Litvanya', 'Estonia': 'Estonya', 'Luxembourg': 'Lüksemburg', 'Malta': 'Malta', 'Moldova': 'Moldova',
  'Faroe Islands': 'Faroe Adaları', 'Gibraltar': 'Cebelitarık', 'Andorra': 'Andorra', 'San Marino': 'San Marino', 'Liechtenstein': 'Lihtenştayn',
  'Zenit St Petersburg': 'Zenit',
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

const scoreOf = v => v == null ? null : typeof v === 'object' ? v.displayValue : v;

function parseMatches(json, leagueId) {
  return (json.events || []).map(ev => {
    const comp = (ev.competitions || [])[0] || {};
    const type = (comp.status || {}).type || {};
    const side = which => {
      const c = (comp.competitors || []).find(x => x.homeAway === which) || { team: {} };
      return {
        id: c.team.id, name: teamName(c.team.displayName || ''), win: !!c.winner, score: scoreOf(c.score),
        logo: logo(c.team.logo || ((c.team.logos || [])[0] || {}).href),
      };
    };
    const home = side('home'), away = side('away');
    const goals = (comp.details || []).filter(d => d.scoringPlay).map(d => ({
      min: (d.clock || {}).displayValue || '', who: ((d.athletesInvolved || [])[0] || {}).displayName || '',
      home: (d.team || {}).id === home.id, pen: !!d.penaltyKick, og: !!d.ownGoal,
    }));
    return {
      id: ev.id, lg: leagueId, t: Date.parse(ev.date), state: type.state, status: type.name,
      clock: (comp.status || {}).displayClock || '', home, away, goals,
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
  const matches = months.map(val).filter(Boolean).flatMap(j => parseMatches(j, id));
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

const OFF_STATUS = { STATUS_POSTPONED: 'Ertelendi', STATUS_CANCELED: 'İptal', STATUS_ABANDONED: 'Yarıda kaldı' };

/** "Sowe 31', 66' · Diabate 37'" */
function scorers(goals) {
  const by = new Map();
  goals.forEach(g => {
    const who = (g.who || 'Gol') + (g.og ? ' (k.k.)' : '');
    by.set(who, [...(by.get(who) || []), g.min + (g.pen ? ' (P)' : '')]);
  });
  return [...by].map(([who, mins]) => `${who} ${mins.join(', ')}`).join(' · ');
}

/** Tek maç satırı; dokununca maç detayı açılır. Canlı veri varsa onu kullanır. */
function matchRow(old, withGoals) {
  const m = liveMatch(old.id) || old;
  let top, sub;
  if (m.state === 'pre') {
    const off = OFF_STATUS[m.status];
    top = off ? '–' : clock(m.t); sub = off || '';
  } else {
    top = `${m.home.score ?? '-'} - ${m.away.score ?? '-'}`;
    sub = m.state === 'in' ? (m.status === 'STATUS_HALFTIME' ? 'Devre arası' : 'CANLI ' + m.clock) : (OFF_STATUS[m.status] || 'MS');
  }
  const goals = withGoals && m.goals && m.goals.length ? `<div class="goals"><span class="h">${esc(scorers(m.goals.filter(g => g.home)))}</span>
    <span></span><span>${esc(scorers(m.goals.filter(g => !g.home)))}</span></div>` : '';
  return `<div class="mrow${m.state === 'in' ? ' live' : ''}" data-match="${esc(m.id)}"><div class="match">${teamCell(m.home, 'h' + (m.home.win ? ' win' : ''))}
    <div class="mid"><b>${esc(top)}</b><small>${esc(sub)}</small></div>${teamCell(m.away, m.away.win ? 'win' : '')}</div>${goals}</div>`;
}

function matchesHtml(data) {
  const now = Date.now(), DAY = 24 * 60 * MIN;
  const all = data.matches.map(m => liveMatch(m.id) || m);
  const live = all.filter(m => m.state === 'in');
  const coming = all.filter(m => m.state === 'pre' && m.t > now - 3 * 60 * MIN && m.t < now + 21 * DAY);
  const played = all.filter(m => m.state === 'post' && m.t > now - 14 * DAY).reverse();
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
  if (live.length) html += '<h2 class="sec">Şu an oynanıyor</h2>' + live.map(m => matchRow(m, true)).join('');
  if (coming.length) html += '<h2 class="sec">Fikstür</h2>' + byDay(coming);
  if (played.length) html += '<h2 class="sec">Sonuçlar</h2>' + byDay(played);
  return html + '<p class="note">Maça dokununca ayrıntıları açılır. Saatler telefonunun saat dilimine göredir.</p>';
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


/* ====================================================== BUGÜNÜN MAÇLARI, CANLI
   Takip edilen bütün liglerin bugünkü maçları. Maç oynanırken yarım dakikada
   bir yenilenir; skor değişince ekranda gol bildirimi çıkar. */

const FRIENDLIES = ['fifa.friendly', 'club.friendly'];   // yalnızca takip edilen takımların maçları alınır
const TODAY_LEAGUES = [...LEAGUES.map(l => l.id), ...FRIENDLIES];
const LEAGUE_NAME = { ...Object.fromEntries(LEAGUES.map(l => [l.id, l.name])), 'fifa.friendly': 'Hazırlık maçı', 'club.friendly': 'Hazırlık maçı' };
const TEAMS = [
  { id: '997', name: 'Trabzonspor', label: 'Trabzonspor' },
  { id: '465', name: 'Türkiye', label: 'A Milli Takım' },
];
const isMine = m => TEAMS.some(t => t.id === m.home.id || t.id === m.away.id);

const today = { data: store.get('today', null), loading: false };   // { ts, day, matches }
const ymd = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');

/** Bugünkü listede varsa maçın en taze hali. */
function liveMatch(id) {
  const d = today.data;
  return d && d.day === ymd(new Date()) ? d.matches.find(m => m.id === id) : null;
}

const totalGoals = m => (Number(m.home.score) || 0) + (Number(m.away.score) || 0);

function announceGoals(before, after) {
  if (!before) return;
  const old = new Map(before.map(m => [m.id, m]));
  const lines = [];
  after.forEach(m => {
    const prev = old.get(m.id);
    if (!prev || m.state === 'pre' || totalGoals(m) <= totalGoals(prev)) return;
    const last = m.goals[m.goals.length - 1];
    lines.push(`⚽ GOL! ${m.home.name} ${m.home.score}-${m.away.score} ${m.away.name}` + (last && last.who ? ` · ${last.who} ${last.min}` : ''));
  });
  if (lines.length) toast(lines.join('\n'), 8000);
}

async function loadToday(force, only) {
  if (today.loading) return;
  const day = ymd(new Date());
  const have = today.data && today.data.day === day ? today.data : null;
  if (!force && have && Date.now() - have.ts < 5 * MIN) return;
  today.loading = true;
  const ids = only && have ? only : TODAY_LEAGUES;
  const res = await Promise.allSettled(ids.map(id =>
    getJSON(`${ESPN}site/v2/sports/soccer/${id}/scoreboard?dates=${day}`).then(j => parseMatches(j, id))));
  today.loading = false;
  if (!res.some(r => r.status === 'fulfilled')) return false;

  const fresh = new Map();   // lig -> maçlar; alınamayan ligin eldeki maçları korunur
  res.forEach((r, i) => { if (r.status === 'fulfilled') fresh.set(ids[i], r.value); });
  const kept = have ? have.matches.filter(m => !fresh.has(m.lg)) : [];
  const seen = new Set();
  const matches = [...kept, ...[...fresh.values()].flat()]
    .filter(m => !FRIENDLIES.includes(m.lg) || isMine(m))
    .filter(m => !seen.has(m.id) && seen.add(m.id))
    .sort((a, b) => a.t - b.t);
  announceGoals(have && have.matches, matches);
  today.data = { ts: Date.now(), day, matches };
  store.set('today', today.data);
  renderHome();
  renderTeams();
  if (lg.page === 'mac' && lg.cache[lg.cur]) renderLeague();
  return true;
}

/** Oynanan ya da başlamak üzere olan maç varsa yalnızca o ligleri yeniler. */
function pollLive() {
  if (document.hidden || !today.data || today.data.day !== ymd(new Date())) return;
  const now = Date.now();
  const hot = today.data.matches.filter(m => m.state === 'in' || (m.state === 'pre' && !OFF_STATUS[m.status] && m.t - now < 5 * MIN && now - m.t < 30 * MIN));
  if (hot.length) loadToday(true, [...new Set(hot.map(m => m.lg))]);
}

function todayHtml(showAll) {
  const d = today.data;
  if (!d || d.day !== ymd(new Date())) return '';
  const live = d.matches.filter(m => m.state === 'in');
  const mine = m => isMine(m) || m.lg === 'tur.1';
  const rest = d.matches.filter(m => m.state !== 'in' && (showAll || mine(m)));
  if (showAll) rest.sort((x, y) => TODAY_LEAGUES.indexOf(x.lg) - TODAY_LEAGUES.indexOf(y.lg) || x.t - y.t);
  const hidden = d.matches.filter(m => m.state !== 'in' && !mine(m)).length;
  if (!d.matches.length) return '<p class="note">Bugün takip edilen liglerde maç yok.</p>';
  let html = '';
  if (live.length) html += '<div class="daylabel live-label">● Şu an oynanıyor</div>' + live.map(m => matchRow(m, true)).join('');
  let last = '';
  rest.forEach(m => {
    if (m.lg !== last && showAll) { html += `<div class="daylabel">${esc(LEAGUE_NAME[m.lg] || '')}</div>`; last = m.lg; }
    html += matchRow(m, true);
  });
  if (!showAll && hidden) html += `<button type="button" class="btn more" data-act="today-all">Bugünün tüm maçları (${d.matches.length})</button>`;
  if (!html) html = '<p class="note">Bugün Süper Lig ve takımlarının maçı yok.</p>' ;
  return html;
}

/* ============================================================ TAKIMLAR
   Trabzonspor ve A Milli Takım: sıradaki maçlar ve son sonuç. */

const COMP_TR = {
  'Turkish Super Lig': 'Süper Lig', 'Turkish Cup': 'Türkiye Kupası', 'Turkish Super Cup': 'Süper Kupa',
  'UEFA Champions League': 'Şampiyonlar Ligi', 'UEFA Europa League': 'Avrupa Ligi',
  'UEFA Conference League': 'Konferans Ligi', 'UEFA Europa Conference League': 'Konferans Ligi',
  'UEFA Nations League': 'Uluslar Ligi', 'Club Friendly': 'Hazırlık maçı', 'International Friendly': 'Hazırlık maçı',
  'FIFA World Cup': 'Dünya Kupası', 'FIFA World Cup Qualifying - UEFA': 'Dünya Kupası Elemeleri',
  'UEFA European Championship': 'Avrupa Şampiyonası', 'UEFA European Championship Qualifying': 'Avrupa Şampiyonası Elemeleri',
};
const fmtWhen = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
const fmtWhenShort = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', weekday: 'short' });

const teams = { data: store.get('teams', null), loading: false };   // { ts, byId: { id: { next: [], last } } }

function parseSchedule(json) {
  return (json.events || []).map(ev => {
    const comp = (ev.competitions || [])[0] || {};
    const type = (comp.status || {}).type || {};
    const side = which => {
      const c = (comp.competitors || []).find(x => x.homeAway === which) || { team: {} };
      return { id: c.team.id, name: teamName(c.team.displayName || ''), logo: logo(((c.team.logos || [])[0] || {}).href), score: scoreOf(c.score), win: !!c.winner };
    };
    const venue = comp.venue || {};
    const league = (ev.league || {}).name || '';
    return {
      id: ev.id, t: Date.parse(ev.date), timed: ev.timeValid !== false, comp: COMP_TR[league] || league,
      state: type.state, status: type.name, clock: '', goals: [], home: side('home'), away: side('away'),
      venue: [venue.fullName, (venue.address || {}).city].filter(Boolean).join(', '),
    };
  }).filter(g => !isNaN(g.t)).sort((a, b) => a.t - b.t);
}

async function loadTeams(force) {
  if (teams.loading) return;
  if (!force && teams.data && Date.now() - teams.data.ts < STALE_AFTER) return;
  teams.loading = true;
  const url = t => `${ESPN}site/v2/sports/soccer/all/teams/${t.id}/schedule`;
  const res = await Promise.allSettled(TEAMS.flatMap(t => [getJSON(url(t) + '?fixture=true'), getJSON(url(t))]));
  teams.loading = false;
  const prev = (teams.data && teams.data.byId) || {};
  const byId = {};
  let ok = false;
  TEAMS.forEach((t, i) => {
    const fix = res[i * 2], past = res[i * 2 + 1];
    const old = prev[t.id] || { next: [], last: null };
    if (fix.status === 'fulfilled' || past.status === 'fulfilled') ok = true;
    byId[t.id] = {
      next: fix.status === 'fulfilled' ? parseSchedule(fix.value).filter(g => g.state !== 'post') : old.next,
      last: past.status === 'fulfilled' ? parseSchedule(past.value).filter(g => g.state === 'post').pop() || null : old.last,
    };
  });
  if (ok) {
    teams.data = { ts: Date.now(), byId };
    store.set('teams', teams.data);
  }
  renderTeams();
  renderHome();
  return ok;
}

/** Henüz bitmemiş maçlar (başlayalı üç saati geçmeyenler dahil). */
function upcomingGames(id) {
  const from = Date.now() - 3 * 60 * MIN;
  const t = teams.data && teams.data.byId[id];
  return t ? t.next.filter(g => g.t > from && !OFF_STATUS[g.status]) : [];
}

function gameDay(g) {
  const name = dayName(dayKey(new Date(g.t)));
  const full = fmtWhen.format(new Date(g.t));
  return (name === 'Bugün' || name === 'Yarın' ? name + ', ' + full : full) + ' · ' + (g.timed ? clock(g.t) : 'saat belli değil');
}

function teamCard(t) {
  const d = teams.data && teams.data.byId[t.id];
  if (!d) return '';
  const [next, ...later] = upcomingGames(t.id);
  let html = `<div class="next">`;
  if (next) {
    html += `<div class="kicker">${esc(t.label)} · sıradaki maç <i>· ${esc(next.comp)}</i></div>${matchRow(next, true)}
      <div class="when">${esc(gameDay(next))}</div><div class="where">${esc(next.venue)}</div>`;
  } else {
    html += `<div class="kicker">${esc(t.label)}</div><div class="where">Fikstürde yaklaşan maç görünmüyor.</div>`;
  }
  const lines = later.slice(0, 2).map(g => `<div data-match="${esc(g.id)}"><b>${esc(g.home.name)} – ${esc(g.away.name)}</b>
    <span>${esc(fmtWhenShort.format(new Date(g.t)))} ${esc(g.timed ? clock(g.t) : '')}</span></div>`);
  if (d.last) {
    const g = d.last;
    lines.push(`<div data-match="${esc(g.id)}"><b>Son maç: ${esc(g.home.name)} ${esc(g.home.score ?? '')}-${esc(g.away.score ?? '')} ${esc(g.away.name)}</b>
      <span>${esc(fmtWhenShort.format(new Date(g.t)))}</span></div>`);
  }
  if (lines.length) html += `<div class="later">${lines.join('')}</div>`;
  return html + '</div>';
}

/** Ligler sekmesinin üstündeki iki satırlık özet. */
function renderTeams() {
  const rows = TEAMS.map(t => {
    const g = upcomingGames(t.id)[0];
    if (!g) return '';
    const m = liveMatch(g.id);
    const when = m && m.state !== 'pre' ? `${m.home.score}-${m.away.score} ${m.state === 'in' ? 'CANLI' : 'MS'}`
      : `${fmtWhenShort.format(new Date(g.t))} · ${g.timed ? clock(g.t) : '–'}`;
    return `<button type="button" class="strip" data-match="${esc(g.id)}"><span><b>${esc(g.home.name)}</b> – <b>${esc(g.away.name)}</b> <small>${esc(g.comp)}</small></span>
      <b class="at">${esc(when)}</b></button>`;
  }).join('');
  $('#team-card').innerHTML = rows ? `<div class="strips">${rows}</div>` : '';
}

/* ================================================================ MAÇ DETAYI */

const EVENT_TR = {
  'Goal': ['⚽', 'Gol'], 'Goal - Header': ['⚽', 'Gol (kafa)'], 'Goal - Free-kick': ['⚽', 'Gol (frikik)'], 'Goal - Volley': ['⚽', 'Gol'],
  'Penalty - Scored': ['⚽', 'Penaltı golü'], 'Own Goal': ['⚽', 'Kendi kalesine'], 'Penalty - Missed': ['❌', 'Penaltı kaçtı'],
  'Penalty - Saved': ['🧤', 'Penaltı kurtarıldı'], 'Yellow Card': ['🟨', 'Sarı kart'], 'Red Card': ['🟥', 'Kırmızı kart'],
  'Substitution': ['🔁', 'Değişiklik'], 'VAR - Goal Disallowed': ['📺', 'VAR: gol iptal'],
};
const STAT_TR = [
  ['possessionPct', 'Topla oynama (%)'], ['totalShots', 'Şut'], ['shotsOnTarget', 'İsabetli şut'], ['wonCorners', 'Korner'],
  ['foulsCommitted', 'Faul'], ['offsides', 'Ofsayt'], ['saves', 'Kurtarış'], ['yellowCards', 'Sarı kart'], ['redCards', 'Kırmızı kart'],
];

let openMatchId = '';

async function openMatch(id) {
  openMatchId = id;
  openSheet('<div class="art"><p class="note">Maç bilgisi yükleniyor…</p></div>');
  try {
    const json = await getJSON(`${ESPN}site/v2/sports/soccer/all/summary?event=${encodeURIComponent(id)}`);
    if (openMatchId === id && !$('#sheet').hidden) $('#sheet-body').innerHTML = matchDetailHtml(json);
  } catch (e) {
    if (openMatchId === id && !$('#sheet').hidden) {
      $('#sheet-body').innerHTML = '<div class="art"><h2>Maç bilgisi alınamadı</h2><p>İnternet bağlantını kontrol edip tekrar dene.</p></div>';
    }
  }
}

function matchDetailHtml(json) {
  const head = json.header || {};
  const comp = (head.competitions || [])[0] || {};
  const type = (comp.status || {}).type || {};
  const side = which => {
    const c = (comp.competitors || []).find(x => x.homeAway === which) || { team: {} };
    return { id: c.team.id, name: teamName(c.team.displayName || ''), score: scoreOf(c.score), win: !!c.winner,
      logo: logo(((c.team.logos || [])[0] || {}).href || c.team.logo) };
  };
  const home = side('home'), away = side('away');
  const t = Date.parse(comp.date);
  const league = (head.league || {}).name || '';
  const played = type.state !== 'pre';
  const status = type.state === 'in' ? (type.name === 'STATUS_HALFTIME' ? 'Devre arası' : 'CANLI ' + ((comp.status || {}).displayClock || ''))
    : type.state === 'post' ? (OFF_STATUS[type.name] || 'Maç sonu') : (OFF_STATUS[type.name] || '');
  const info = json.gameInfo || {};
  const venue = [(info.venue || {}).fullName, ((info.venue || {}).address || {}).city].filter(Boolean).join(', ');

  let html = `<div class="art md"><div class="kicker">${esc(COMP_TR[league] || league)} <i>· ${isNaN(t) ? '' : esc(fmtWhen.format(new Date(t)) + ' · ' + clock(t))}</i></div>
    <div class="match big${type.state === 'in' ? ' live' : ''}">${teamCell(home, 'h' + (home.win ? ' win' : ''))}
      <div class="mid"><b>${played ? esc(`${home.score ?? '-'} - ${away.score ?? '-'}`) : (isNaN(t) ? '–' : clock(t))}</b><small>${esc(status)}</small></div>
      ${teamCell(away, away.win ? 'win' : '')}</div>
    ${venue ? `<div class="where">${esc(venue)}${info.attendance ? ' · ' + Number(info.attendance).toLocaleString('tr-TR') + ' seyirci' : ''}</div>` : ''}`;

  const events = (json.keyEvents || []).filter(k => EVENT_TR[(k.type || {}).text]);
  if (events.length) {
    html += '<h3 class="also">Maçın akışı</h3><div class="tl">';
    events.forEach(k => {
      const [icon, label] = EVENT_TR[k.type.text];
      const names = (k.participants || []).map(p => (p.athlete || {}).displayName).filter(Boolean);
      const who = k.type.text === 'Substitution' && names.length > 1 ? `${names[0]} ↔ ${names[1]}` : names[0] || '';
      const isHome = (k.team || {}).id === home.id;
      const text = `<span>${esc(who)}<small>${esc(label)}</small></span>`;
      html += `<div class="ev ${isHome ? 'hm' : 'aw'}">${isHome ? text : '<span></span>'}<b>${icon} ${esc((k.clock || {}).displayValue || '')}</b>${isHome ? '<span></span>' : text}</div>`;
    });
    html += '</div>';
  }

  const box = ((json.boxscore || {}).teams || []);
  const statsOf = id => {
    const team = box.find(b => (b.team || {}).id === id) || {};
    return Object.fromEntries((team.statistics || []).map(s => [s.name, s.displayValue]));
  };
  const hs = statsOf(home.id), as = statsOf(away.id);
  const rows = STAT_TR.filter(([k]) => hs[k] != null && as[k] != null);
  if (played && rows.length) {
    html += '<h3 class="also">İstatistikler</h3><div class="stats">';
    rows.forEach(([k, label]) => {
      const a = parseFloat(hs[k]) || 0, b = parseFloat(as[k]) || 0, sum = a + b || 1;
      const show = v => k === 'possessionPct' ? Math.round(parseFloat(v)) : v;
      html += `<div class="st"><b>${esc(show(hs[k]))}</b><span>${esc(label)}</span><b>${esc(show(as[k]))}</b>
        <div class="bar"><i style="width:${a / sum * 100}%"></i></div></div>`;
    });
    html += '</div>';
  }

  const rosters = json.rosters || [];
  const squad = which => {
    const r = rosters.find(x => x.homeAway === which) || {};
    return { formation: r.formation || '', eleven: (r.roster || []).filter(p => p.starter) };
  };
  const hr = squad('home'), ar = squad('away');
  if (hr.eleven.length && ar.eleven.length) {
    const col = r => r.eleven.map(p => `<div><i>${esc(p.jersey || '')}</i>${esc((p.athlete || {}).displayName || '')}</div>`).join('');
    html += `<h3 class="also">İlk 11</h3><div class="xi"><div><b>${esc(home.name)}${hr.formation ? ' · ' + esc(hr.formation) : ''}</b>${col(hr)}</div>
      <div><b>${esc(away.name)}${ar.formation ? ' · ' + esc(ar.formation) : ''}</b>${col(ar)}</div></div>`;
  }
  if (!played && !rosters.length) html += '<p class="note">Kadrolar ve istatistikler maç başlayınca burada görünür.</p>';
  return html + '<p class="note">Kaynak: ESPN</p></div>';
}
