/* Çift katmanlı kalıcılık: AndroidBridge (SharedPreferences) + localStorage yedeği. */
(function (g) {
  'use strict';
  const H = g.H;
  const KEY = 'irtifa_save_v1';

  const DEFAULTS = () => ({
    v: 1, amber: 5, amberFrac: 0, shieldPacks: 1, autoShield: false,
    unlocked: 1, stars: {}, upgrades: { magnet: 0, reactor: 0, turbo: 0, alchemy: 0 },
    owned: ['diver'], character: 'diver', freeRoam: false,
    bestEndless: 0, bestProg: {}, best: {}, seenTypes: {}, tutorial: false,
    quests: { cursor: 3, active: [{ i: 0, p: 0 }, { i: 1, p: 0 }, { i: 2, p: 0 }] },
    stats: { deaths: 0, wins: 0, shards: 0, metres: 0, chests: 0, time: 0 },
    settings: { volume: 0.8, music: true, sfx: true, haptics: true, quality: 'balanced', shake: true, showFps: false }
  });

  function merge(base, src) {
    for (const k in base) {
      if (!src || src[k] === undefined || src[k] === null) continue;
      if (typeof base[k] === 'object' && !Array.isArray(base[k])) {
        if (Object.keys(base[k]).length === 0) base[k] = Object.assign({}, src[k]);
        else merge(base[k], src[k]);
      } else if (typeof base[k] === typeof src[k]) base[k] = src[k];
    }
    return base;
  }

  function readRaw() {
    try { if (g.AndroidBridge && g.AndroidBridge.loadData) { const s = g.AndroidBridge.loadData(KEY); if (s) return s; } } catch (e) { /* yedeğe düş */ }
    try { return g.localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function writeRaw(s) {
    try { if (g.AndroidBridge && g.AndroidBridge.saveData) g.AndroidBridge.saveData(KEY, s); } catch (e) { /* yedek yazılır */ }
    try { g.localStorage.setItem(KEY, s); } catch (e) { /* gizli mod */ }
  }

  const S = H.storage = {
    data: DEFAULTS(),
    load() {
      let src = null;
      try { src = JSON.parse(readRaw() || 'null'); } catch (e) { src = null; }
      S.data = merge(DEFAULTS(), src);
      const d = S.data;
      if (!H.CHARACTERS.some(c => c.id === d.character) || d.owned.indexOf(d.character) < 0) d.character = 'diver';
      if (!H.QUALITY[d.settings.quality]) d.settings.quality = 'balanced';
      if (!Array.isArray(d.quests.active) || d.quests.active.length !== 3) d.quests = DEFAULTS().quests;
      return d;
    },
    save() { writeRaw(JSON.stringify(S.data)); },
    reset() { const st = S.data.settings; S.data = DEFAULTS(); S.data.settings = st; S.save(); },

    totalStars() { let n = 0; for (const k in S.data.stars) n += S.data.stars[k]; return n; },
    isUnlocked(num) { return S.data.freeRoam || num <= S.data.unlocked; },
    upgradeValue(k) { return H.UPGRADES[k].values[S.data.upgrades[k]]; },
    upgradeCost(k) { const c = H.UPGRADES[k].costs[S.data.upgrades[k]]; return c === undefined ? null : c; },
    canUpgradeAny() { return H.UPGRADE_KEYS.some(k => { const c = S.upgradeCost(k); return c !== null && c <= S.data.amber; }); },
    owns(ch) { return ch.amber === 0 || S.data.owned.indexOf(ch.id) >= 0 || S.totalStars() >= ch.stars; },

    /* Görev ilerlemesi: biten görevleri döndürür, ödülü kasaya ekler. */
    questProgress(kind, amount) {
      const done = [], q = S.data.quests;
      for (let s = 0; s < 3; s++) {
        const a = q.active[s], def = H.QUESTS[a.i];
        if (def.k !== kind) continue;
        a.p = def.best ? Math.max(a.p, amount) : a.p + amount;
        if (a.p >= def.n) {
          S.data.amber += def.r;
          done.push(def);
          let next = q.cursor % H.QUESTS.length, guard = 0;
          while (guard++ < 10 && q.active.some((o, j) => j !== s && o.i === next)) next = (next + 1) % H.QUESTS.length;
          q.active[s] = { i: next, p: 0 };
          q.cursor = next + 1;
        }
      }
      return done;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
