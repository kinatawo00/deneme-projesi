/* Ekranlar. Bölüm seçimi kuyunun kendisi: yıldız levhalar duvardaki yılanın sırtında, dipten yukarı. Sahneyi sahne.js çizer, yazılar DOM'da durur ki çözünürlük düşse de keskin kalsın. */
const $ = id => document.getElementById(id), ARA = 3.2, ILK = 4.2, HAVUZ = 12, BAK = .45; // BAK: seçili levha ekranın bu oranında durur
const bk = y => `<i class="bk${y ? ' yan' : ''}"></i>`, sayi = n => n.toFixed(1).replace('.', ','), kis = (v, a, b) => v < a ? a : v > b ? b : v;
const TIPS = [['Parmağını kaydır, yön ver.', 'Basılı tut, yüksel. Bırak, süzül.'], ['Raflar can yakmaz, yalnız durdurur.'], ['Kandilin üstünden alevinle geç, yansın.'], ['Kırmızı can yakar.']];

export function arayuz(o) {
  const { V, BOL, DUNYA, SES, set, rec } = o, EKRAN = ['harita', 'dur', 'son', 'ayarlar'], belge = document.documentElement.style;
  let d = 0, kay = 0, hiz = 0, hedef = null, alt = -3, ust = 0, L = null, sec = 0, sonKay = NaN, onceki = -1, tut = null, kaydi = false, bitis = null, mesgul = false, isimKay = null, ilkMenu = true, sonU = -1, uyariT = 0, sonHedef = 0, basAlt = 150, klavye = false; addEventListener('keydown', () => { klavye = true; }, true); addEventListener('pointerdown', () => { klavye = false; }, true);
  const levha = i => (rec[i] ? [1, 2, 4].map(b => bk(rec[i].h & b)).join('') : '');
  const siradaki = () => { const i = BOL.findIndex((_, i) => !rec[i]); return i < 0 ? BOL.length : i; }, eksik = () => { const s = siradaki(); if (s < BOL.length) return s; const i = BOL.findIndex((_, i) => rec[i].h !== 7); return i < 0 ? BOL.length - 1 : i; };
  const dunyasi = i => Math.max(0, DUNYA.findIndex(w => i >= w.bas && i <= w.son)), odak = id => { if (klavye) $(id).focus({ preventScroll: true }); };
  const ekran = id => { for (const e of EKRAN) $(e).hidden = e !== id; $('gosterge').hidden = !!id; if (id) $('ipucu').hidden = $('uyari').hidden = true; };

  // --- geçiş: yukarı çıkarken üstten inen karanlık; bölüm onun altında kurulur ---
  async function gecis(f) {
    if (mesgul) return; mesgul = true; const p = $('ortu'), sakin = o.sakin(); p.hidden = false;
    const g = (a, b, t, e) => p.animate(sakin ? { opacity: [a ? 0 : 1, b ? 0 : 1], transform: ['none', 'none'] } : { transform: [`translateY(${a}%)`, `translateY(${b}%)`] }, { duration: t, easing: e, fill: 'forwards' }).finished, bekle = () => new Promise(requestAnimationFrame);
    await g(-101, 0, 220, 'cubic-bezier(.5,0,.9,.6)'); await f(); for (let i = 0; i < 3; i++) await bekle(); await g(0, 101, 320, 'cubic-bezier(.1,.5,.4,1)'); p.hidden = true; mesgul = false;
  }

  // --- harita ---
  const durY = i => ILK + (i - DUNYA[d].bas) * ARA, durX = i => V.yilanX(durY(i)), yanX = i => { const x = durX(i); return x > 4 ? x - 2.05 : x + 2.05; }, sinir = v => kis(v, alt, ust), bakis = i => sinir(durY(i) - V.tall * BAK);
  const duraklar = Array.from({ length: HAVUZ }, () => { const e = document.createElement('button'); e.hidden = true; $('duraklar').append(e); return e; }), dolu = new Int32Array(HAVUZ).fill(-1);
  const gecit = [-1, 1].map(k => { const e = document.createElement('button'); e.className = 'lv gecit'; e.dataset.gec = k; e.hidden = true; $('duraklar').append(e); return e; });
  const kenar = () => { alt = -V.tall * .17; ust = Math.max(alt, durY(DUNYA[d].son) + (DUNYA[d + 1] ? 9 : 11) - V.tall * .9); };
  function menu(w) {
    const eski = onceki, bitti = siradaki() >= BOL.length; d = w ?? dunyasi(bitti && eski >= 0 ? eski : eksik()); const D = DUNYA[d]; sec = kis(bitti && eski >= 0 && w === undefined ? eski : eksik(), D.bas, D.son);
    L = { ad: D.ad, solids: [], hazards: [], caps: [], lamps: [], top: durY(D.son) + 4, dunya: d, bolge: BOL[D.bas].bolge || 0, harita: true }; o.harita(L, D.bas); kenar();
    const uc = w === undefined && eski >= D.bas && eski <= D.son && eski !== sec; hedef = null; hiz = 0; kay = bakis(uc ? eski : sec); if (uc) hedef = bakis(sec); o.haritaKon(yanX(sec), durY(sec) - .2, uc ? yanX(eski) : null, uc ? durY(eski) - .2 : 0);
    onceki = -1; sonKay = NaN; dolu.fill(-1); isimKay = ilkMenu || w !== undefined ? kay : null; ilkMenu = false; $('isim').textContent = d ? D.ad : 'Dipten'; $('isim').hidden = isimKay === null; $('yuz').hidden = isimKay === null || !yuzVar; dugme(); ekran('harita'); kare(0);
    duraklar.forEach((e, k) => { const i = dolu[k]; if (i < 0) return; e.style.setProperty('--g', Math.max(0, Math.round((durY(i) - kay) / ARA))); e.classList.add('otur'); if (uc && i === eski) { e.classList.add('ham'); setTimeout(() => e.classList.remove('ham'), 520); } });
  }
  function dugme() { const r = rec[sec]; $('basla').dataset.i = sec; $('secili').innerHTML = `<b></b><div>${r ? `<span class="dz">${levha(sec)}</span><span>${sayi(r.t)} sn</span>` : ''}</div>`; $('secili').firstChild.textContent = BOL[sec].ad; }
  function yazDurak(e, i) {
    const r = rec[i]; e.className = `durak${r ? ' bitti' : i === siradaki() ? ' sira' : ''}${i === sec ? ' sec' : ''}`; e.dataset.i = i; e.innerHTML = `<span><u></u><b>${i + 1}</b>${r ? `<i class="dz">${levha(i)}</i>` : ''}</span>`;
    e.setAttribute('aria-label', `${i + 1}. bölüm, ${BOL[i].ad}${r ? ', bitti' : ''}`);
  }
  function kare(dt) {
    if (!tut) { if (hedef !== null) { kay += (hedef - kay) * (1 - Math.exp(-dt * 5)); if (Math.abs(hedef - kay) < .01) { kay = hedef; hedef = null; } }
      else { kay += hiz * dt; hiz *= Math.exp(-dt * 3.2); if (Math.abs(hiz) < .02) hiz = 0; const c = sinir(kay); if (c !== kay) { kay += (c - kay) * (1 - Math.exp(-dt * 14)); hiz *= Math.exp(-dt * 14); if (Math.abs(c - kay) < .004) kay = c; } } }
    if (kay === sonKay) return; sonKay = kay; const D = DUNYA[d], i0 = D.bas + Math.max(0, Math.floor((kay - ILK) / ARA));
    for (let i = i0; i < i0 + HAVUZ; i++) { const k = i % HAVUZ, e = duraklar[k], g = i <= D.son && durY(i) < kay + V.tall + 1; if (e.hidden === g) e.hidden = !g; if (!g) { dolu[k] = -1; continue; } if (dolu[k] !== i) { dolu[k] = i; yazDurak(e, i); } const ey = V.toScreenY(durY(i), kay); e.style.transform = `translate(${V.toScreenX(durX(i))}px,${ey}px)`; const a = isimKay === null ? 1 : kis((ey - basAlt) / 50 + kis(Math.abs(kay - isimKay) / 2.2, 0, 1) * 4, 0, 1); if (e._a !== a) { e._a = a; e.style.opacity = a; e.style.visibility = a ? '' : 'hidden'; } }
    const s = siradaki(); $('los').hidden = s > D.son; if (s <= D.son) $('los').style.transform = `translateY(calc(${V.toScreenY(durY(Math.max(s, D.bas)) + 1.1, kay)}px - 100%))`; if (isimKay !== null) { const a = 1 - Math.abs(kay - isimKay) / 2.2; $('isim').style.opacity = $('yuz').style.opacity = kis(a, 0, 1); if (a <= 0 && !tut) { isimKay = null; $('isim').hidden = $('yuz').hidden = true; } }
    gecit.forEach((e, k) => { const q = DUNYA[d + (k ? 1 : -1)]; e.hidden = !q; if (q) { e.textContent = q.ad; e.style.transform = `translateY(${V.toScreenY(k ? durY(D.son) + 7.6 : 1.2, kay)}px)`; } });
  }
  function sect(i) { const D = DUNYA[d]; i = kis(i, D.bas, D.son); if (i !== sec) { sec = i; dugme(); o.haritaUc(yanX(i), durY(i) - .2); duraklar.forEach((e, k) => { if (dolu[k] >= 0) e.classList.toggle('sec', dolu[k] === i); }); } hedef = bakis(i); hiz = 0; }
  const oyna = i => gecis(() => o.ac(i));

  // sürükle, bırakınca ağırlığıyla sürer
  $('harita').addEventListener('pointerdown', e => { if (e.target.closest('#dip')) return; tut = { id: e.pointerId, y: e.clientY, k: kay, t: e.timeStamp, sy: e.clientY }; kaydi = false; hiz = 0; hedef = null; });
  addEventListener('pointermove', e => {
    if (!tut || e.pointerId !== tut.id) return; if (Math.abs(e.clientY - tut.y) > 8) kaydi = true; if (!kaydi) return; const h = tut.k + (e.clientY - tut.y) / V.birim, c = sinir(h); kay = c + (h - c) * .35;
    const s = (e.timeStamp - tut.t) / 1000; if (s > .008) { hiz = hiz * .4 + (e.clientY - tut.sy) / V.birim / s * .6; tut.t = e.timeStamp; tut.sy = e.clientY; }
  }, { passive: true });
  const birak = e => { if (!tut || e.pointerId !== tut.id) return; if (e.timeStamp - tut.t > 90) hiz = 0; hiz = kis(hiz, -60, 60); tut = null; }; addEventListener('pointerup', birak); addEventListener('pointercancel', birak);
  $('harita').addEventListener('wheel', e => { hedef = null; hiz = kis(hiz - e.deltaY / V.birim * 2, -50, 50); }, { passive: true });
  addEventListener('keydown', e => { if (e.code === 'Escape' && !$('ayarlar').hidden) return $('kapat').click(); const y = { ArrowUp: sec + 1, ArrowRight: sec + 1, ArrowDown: sec - 1, ArrowLeft: sec - 1, Home: 0, End: 1e3 }[e.code]; if (y === undefined || o.mod() !== 'menu' || !$('ayarlar').hidden) return; e.preventDefault(); sect(y); odak('basla'); });

  // --- ayarlar: açık olan ayarın baklavası yanar ---
  const AY = [['ses', 'Ses'], ['muzik', 'Müzik'], ['titresim', 'Titreşim'], ['iz', 'Rekor izi'], ['kare', 'Kare hızı']];
  function ayar() {
    document.querySelectorAll('.ayar').forEach(e => { e.innerHTML = AY.map(([k, a]) => `<button class="lv${k === 'kare' ? ' genis' : ''}" data-k="${k}" role="switch" aria-checked="${!!set[k]}"><span>${a}</span>${bk(set[k])}</button>`).join('') + `<button class="lv genis" data-k="takip"><span>${set.takip ? 'Parmağının altına gelir' : 'Kaydırdığın kadar gider'}</span><em>Değiştir</em></button>`; });
    SES.set('ses', set.ses); SES.set('muzik', set.muzik); $('fps').hidden = !set.kare;
  }
  const olcu = o.oku('dipten.akici', {}); let olcuT = 0;
  function akicilik(k) { if (set.kare) $('fps').textContent = Math.round(k.fps); olcu.f = Math.round(k.fps); olcu.d = Math.round(k.dip); olcu.c = Math.round(100 * o.piksel() / Math.min(2, devicePixelRatio || 1)); if (++olcuT % 5 === 0) o.yaz('dipten.akici', olcu); }
  const akiciYaz = () => { $('akici').textContent = olcu.f ? `Son oyunda saniyede ${olcu.f} kare, en yavaş anda ${olcu.d}. Çözünürlük %${olcu.c}.` : 'Telefonunun kare hızı, bir bölüm oynayınca burada yazar.'; };

  // --- bitiş: levhanın sırı döner, üç hedef sırayla yanar; dokununca hepsi birden tamamlanır ---
  function bitisAc(q) {
    const w = dunyasi(q.i), D = DUNYA[w], son = q.i === D.son; $('sonad').textContent = son ? `${D.ad} bitti` : q.h === 7 ? 'Kusursuz' : 'Dong!'; $('sonlv').className = 'durak bitti ham'; $('sonlv').querySelector('b').textContent = q.i + 1;
    $('sonuc').innerHTML = `<p>${bk()}<span>Kandil</span><b>0/${q.n}</b></p><p>${bk()}<span>Ateşböceği</span><b>0/${q.bn}</b></p><p>${bk()}<span>${q.olum ? 'Düşüş' : 'Hiç düşmedin'}</span><b>${q.olum || ''}</b></p><p class="sure"><span>${q.rekor ? 'Süre, en iyisi' : 'Süre'}</span><b>${sayi(q.t)} sn</b></p>`;
    const S = [...$('sonuc').children], T = { bitti: false }; let el = 0, t0 = performance.now(), adim = 0, ses = 0; let ek = 0, ilk = -1; if (son) for (let i = D.bas; i <= D.son; i++) { const h = rec[i] ? rec[i].h : 0, n = 3 - (h & 1) - (h >> 1 & 1) - (h >> 2 & 1); ek += n; if (n && ilk < 0) ilk = i; }
    const bitik = q.i >= BOL.length - 1; sonHedef = bitik ? ilk : q.i + 1; $('sonraki').hidden = sonHedef < 0; $('sonraki').textContent = bitik ? `${ilk + 1}. bölüme dön` : son && DUNYA[w + 1] ? DUNYA[w + 1].ad : 'Sonraki bölüm'; $('soneksik').hidden = !son; $('son').classList.toggle('dunya', son); $('soneksik').textContent = `${ek ? `${ek} işaret eksik` : 'Bütün işaretler tamam'}, süre ${sayi(q.t)} sn`;
    const yaz = (k, u) => { const n = k ? q.b : q.k, m = k ? q.bn : q.n, v = Math.round(n * u); if (k && v > ses) { ses = v; if (v % 2) SES.fly(); } S[k].lastChild.textContent = `${v}/${m}`; }, yak = k => { if (q.h >> k & 1) { S[k].firstChild.classList.add('yan'); if (!T.bitti) SES.play('fener', .7, .9 + k * .12); } };
    T.tamam = () => { if (T.bitti) return; T.bitti = true; $('sonlv').classList.remove('ham'); ses = 1e9; yaz(0, 1); yaz(1, 1); for (let k = 0; k < 3; k++) yak(k); };
    T.kare = t => { if (T.bitti || bitis !== T) return; el += Math.min(.05, (t - t0) / 1000); t0 = t; const sure = [.18, .28, .6, .2][adim]; if (adim === 1 || adim === 2) yaz(adim - 1, 1 - (1 - Math.min(1, el / sure)) ** 2); if (el >= sure) { el = 0; if (!adim) $('sonlv').classList.remove('ham'); else yak(adim - 1); if (++adim > 3) { T.bitti = true; return; } } requestAnimationFrame(T.kare); };
    bitis = T; ekran('son'); requestAnimationFrame(T.kare); if (o.sakin()) T.tamam();
  }
  $('son').addEventListener('pointerdown', () => bitis && bitis.tamam());

  document.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t || mesgul) return; if (kaydi && t.closest('#kaydir')) { kaydi = false; return; } SES.init(); SES.play('tik'); const q = t.dataset;
    if (q.k) { set[q.k] = !set[q.k]; o.yaz('dipten.ayar', set); const p = t.parentNode, n = [...p.children].indexOf(t); ayar(); p.children[n].focus({ preventScroll: true }); }
    else if (q.gec) gecis(() => menu(d + +q.gec)); else if (t.id === 'basla') oyna(sec); else if (q.i !== undefined) { if (+q.i === sec) oyna(sec); else sect(+q.i); }
    else switch (t.id) { case 'durdur': case 'surdur': o.durdur(); break; case 'bastan': case 'tekrar': gecis(() => { bitis = null; o.bastan(); }); break; case 'sonraki': oyna(sonHedef); break; case 'ayarac': akiciYaz(); $('ayarlar').hidden = false; odak('kapat'); break; case 'kapat': $('ayarlar').hidden = true; odak('ayarac'); break; default: if (t.classList.contains('menuye')) gecis(() => { bitis = null; menu(); }); }
  });

  // --- oyun içi: yılan gibi kıvrılan yükseklik çizgisi, üstünde kandiller ---
  const RX = u => 10 + 6 * Math.sin(u * Math.PI * 8), rayK = []; let rayH = 700, ben = null, dolan = null;
  function ray(B) {
    rayH = Math.max(200, innerHeight - 100); let p = ''; for (let i = 0; i <= 64; i++) p += `${i ? 'L' : 'M'}${RX(i / 64).toFixed(1)} ${(rayH * (1 - i / 64)).toFixed(1)}`;
    $('ray').innerHTML = `<svg viewBox="0 0 20 ${rayH}" preserveAspectRatio="none"><path class="yol golge" d="${p}"/><path class="yol" d="${p}"/><path class="yol dolu" pathLength="1" d="${p}"/></svg>${B.lamps.map(q => `<i class="bk" style="left:${RX(q.y / B.top).toFixed(1)}px;top:${((1 - q.y / B.top) * 100).toFixed(2)}%"></i>`).join('')}<div id="ben"></div>`; rayK.length = 0; rayK.push(...$('ray').querySelectorAll('.bk')); ben = $('ben'); dolan = $('ray').querySelector('.dolu'); sonU = -1; rayH = $('ray').clientHeight || rayH;
  }
  let yuzVar = false; const olc = () => { const b = yuzVar && !$('yuz').hidden ? $('yuz').getBoundingClientRect().bottom : 0; basAlt = Math.max(150, b); };
  const uyari = t => { const e = $('uyari'); e.textContent = t; e.hidden = false; clearTimeout(uyariT); uyariT = setTimeout(() => { e.hidden = true; }, 2200); };
  // kahramanın yüzü: dosya varsa başlığın yanında çerçevesiyle durur, yoksa menü olduğu gibi kalır
  { const r = $('yuz').firstChild; r.onload = () => { yuzVar = true; $('harita').classList.add('yuzlu'); $('yuz').hidden = isimKay === null; olc(); sonKay = NaN; }; r.src = 'doku/kiz_yuz.webp'; }
  ayar();
  return {
    get kay() { return kay; }, menu, kare, akicilik, uyari,
    boyut() { olc(); belge.setProperty('--b', V.birim + 'px'); sonKay = NaN; if (o.mod() === 'menu' && L) { kenar(); kay = sinir(kay); } else if (onceki >= 0) { const h = $('gosterge').hidden; $('gosterge').hidden = false; ray(BOL[onceki]); $('gosterge').hidden = h; } },
    hazir() { const y = $('yuk'); y.classList.add('git'); setTimeout(() => y.remove(), 380); odak('basla'); },
    bolum(i) { onceki = i; ray(BOL[i]); },
    sayac(s, B, al) { $('bocek').lastElementChild.innerHTML = `${s.got}<u>/${B.caps.length}</u>`; for (let i = 0; i < rayK.length; i++) rayK[i].classList.toggle('yan', !!(s.lit >> i & 1)); if (al) { const e = $('bocek'); e.classList.remove('al'); requestAnimationFrame(() => e.classList.add('al')); } },
    ipucu(tur, i) { const B = BOL[i], p = $('ipucu'); if (tur === 'ilk') { const t = [].concat(B.ipucu || i <= DUNYA[0].son && TIPS[i] || []); p.innerHTML = `<b></b>${t.map(() => '<p></p>').join('')}`; p.firstChild.textContent = B.ad; t.forEach((q, k) => { p.children[k + 1].textContent = q; }); } else p.innerHTML = '<p>Dokun, sürsün</p>'; p.hidden = false; },
    oyun() { bitis = null; ekran(null); }, basladi() { $('ipucu').hidden = true; }, mola() { ekran('dur'); odak('surdur'); },
    bitis(q) { let z = 0; const ac = () => { clearTimeout(z); removeEventListener('pointerdown', gec, true); if (o.mod() === 'bitti' && !bitis) bitisAc(q); }, t0 = performance.now(), gec = () => { if (performance.now() - t0 > q.tut) ac(); }; z = setTimeout(ac, q.bekle); addEventListener('pointerdown', gec, true); $('gosterge').hidden = true; },
    kareOyun(y, cam, u) { if (!$('ipucu').hidden) $('ipucu').style.transform = `translateY(${V.toScreenY(y + 2.4, cam)}px) translateY(-100%)`; if (ben && Math.abs(u - sonU) > .0025) { sonU = u; ben.style.transform = `translate(${RX(u)}px,${(1 - u) * rayH}px)`; dolan.style.strokeDashoffset = 1 - u; } },
  };
}
