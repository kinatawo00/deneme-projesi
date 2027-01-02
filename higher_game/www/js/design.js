/* 96 bölümün elle yazılmış tasarımı: [ad, tek cümlelik fikir, akış, seçenekler]
   Akış dili (soldan sağa okunur, aşağıdan yukarı tırmanılır):
     ga pi ch ps sa gl bu fl pe sp cr wi mi la ic re up ge bo sl ra   engel (INTRO tablosundaki türler)
     -4…4   geçiş yerinin yatay konumu (yan geçişli engellerde işaret: sol/sağ)
     @0.5   zamanlı engelin evresi (0–1)      /1.3  önceki engelle arasındaki mesafe çarpanı
     t sıkı, w geniş aralık · m yatay gezen · v dikey gezen · h dev boy · p çeken küre · f ters yön · d eğik
     ~ dinlenme odası (~o halka, ~w dalga, ~v ok, ~d elmas; sonuna $ → ortada sandık)
     _ boş aralık · $ sıradaki aralığa sandık · = sıradaki aralığın duvarlarına diken
     ! turbo uçuşu (!g: cam tavanlar) · # kontrol noktası · * paratoner
     %lava %vine %slab %bolt %rush %end   final evresi başlatır / bitirir
   Seçenekler: mode: dark | race | rush, r: roket sıklığı çarpanı, boss: final türü */
(function (g) {
  'use strict';
  const H = g.H;
  const D = [
    /* ───────── I · KÜL DÖKÜMHANESİ ───────── */
    ['İlk Kıvılcım', 'Boşlukları izle, kuyu seni yukarı çağırıyor.', 'ga0 ga1 ga-1 ~v ga2 ga0 ga-2 ~o ga-3 ga0 ga3 ga0 !'],
    ['Köz Merdiveni', 'Boşluklar merdiven gibi bir yana, sonra öbür yana kayar.', 'ga-3 ga-1 ga1 ga3 ~w pi1 ga3 ga1 ga-1 ga-3 ~o$ pi-1 ga-3 ga-1t ga1t ga3t ga0 !'],
    ['Sıcak Nefes', 'Sıcak hava sütununa gir, seni o taşısın.', 'up0 ga-2 up-2 ~v up3 ga1 up-2 pi1 ~o$ up-3 up0 up3 ga0 !'],
    ['Dar Boğaz', 'Önce bacayı karşına al, sonra dümdüz çık.', 'ga0 ch0 ga-2 ch-2 ~w ch2 pi-1 ch-2 $ ga1 ~d ch3 ch0 ch-3 ga0 !'],
    ['Kayan Kiriş', 'Kiriş bir uçtan öbürüne gider. Sen arkasından geç.', 'ps@0 ga0 ps@.5 ~v ga-2 ps@0 ga2 ~o$ ps@0 ps@.25/1.25 ps@.5/1.25 ga0 !'],
    ['Diş Sesi', 'Testerelerin çevresinden bir sağdan bir soldan dolan.', 'sa-1 ga0 sa1 sa-1 ~w sa1 sa-1 sa1 pi-1 $ ga0 ~o sa1t sa-1t sa1t sa-1t ga0 !'],
    ['Kırmızı İşaret', 'Yol geniş ama roketler yandan gelir. Kilitlenince hizadan çık.', 'ga0 _ ga-2 ~w pi1 _ ga2 ~o$ _ ga-1 pi-1 _ ga1 ~w ga0 !', { r: 0.8 }],
    ['İnce Cam', 'Yavaşlama! Camlar yalnız hızla kırılır.', 'gl0 ga-1 gl-1 gl-1 ~v gl2 up1 gl0 $ ga-2 gl-2t gl-2t ~o gl1 gl1t gl1t gl1t ga0 !g'],
    ['Kor Yağmuru', 'Motor durmuyor! Sen yalnızca sağa sola yön ver.', 'ga0 ga-2 ga1 pi-1 ~w ga3 ga0 ga-3 sa1 ~d ga2 ga-1 pi1 ga-2 gl0 gl0t ~v ga3 ga1 ga-1 ga-3 gl0 gl0t', { mode: 'rush' }],
    ['Diken Duvar', 'Duvarlar artık güvenli değil. Kuyunun ortasında kal.', 'ga0 = ga-2 = ga1 = pi1 ~o = ga2 = ga-2 = ch0 $ ~w = ch-1 = ch1 = ga-2 = ga2 = ga0 !'],
    ['Yaylı Kat', 'Yaylara bas, kat kat sıçra.', 'bu-1 ga1 bu1 bu-1 ~v bu2 pi-1 bu-2 bu1 $ ga0 ~o bu-2t bu2t bu-2t bu0 up0 !'],
    ['Pota Altı', 'Işıklar söndü. Yalnız fenerin ve kızgın kenarlar görünür.', 'ga0 ga-2 ga1 ~o ch1 pi-1 ga-2 sa1 ~w$ ga2 ga0 ch-2 pi1 ga1 ~o ga-1 ga2 ga0', { mode: 'dark' }],
    ['Demir Ustası', 'Pistonlar örs gibi karşılıklı çalışır, arada testere döner.', 'ps@0 ga0 sa1 ~w ga0 ps@0 ps@.3/1.2 $ ga0 ~o ps@0 ps@.25/1.2 ps@.5/1.2 sa-1/1.2 ga0 !'],
    ['Alev Dili', 'Alev bir soldan, bir sağdan üfler. Nefes arasında geç.', 'fl-1@0 ga0 fl1@.5 ~v fl-1@0 fl1@.5 ga0 fl-1@0 ~o$ fl1@0 fl-1@.5 fl1@0 fl-1@.5 ga0 !'],
    ['Son Körük', 'Ocak sönüyor! Her kehribar sana süre kazandırır.', 'ga0 up-1 ga-2 sa1 ~w ps ga1 bu-1 up2 ~o ch1 sa-1 gl0 gl0t ~v ga-3 ga-1 ga1 ga3 up0 !', { mode: 'race' }],
    ['Magmanın Nefesi', 'Magma yükseliyor. Kabarmadan önce gürler: o an tırman!', '_ %lava ga0 ga2 sa-1 ga0 _ ch-1 ga1 ps ga-2 up-1 # _ fl1 ga0 sa1 gl0 gl0 _ ga3 ga1 ga-1 ga-3 up0 !g', { boss: 'lava' }],

    /* ───────── II · PASLI SAAT KULESİ ───────── */
    ['İlk Tik', 'Sarkaç bir o yana, bir bu yana. Gürz dönerken geç.', 'pe1 ga0 pe-1 ~v pe1 ga-2 pe-1 pe1 $ ga1 ~o pe-1@0 pe1@.5 pe-1@0 ga0 !'],
    ['Ağır Gürz', 'Gürzler aynı anda sallanır: birini geçen hepsini geçer.', 'pe1@0 pe1@0 ga-1 ~w pe-1@0 pe-1@0 pe-1@0 ga2 $ pi-1 ~o pe1@0 pe1@0 pe1@0 pe1@0 ga0 !'],
    ['Dönen Kanat', 'Bıçağı kovala: pervane döndüğü yöne doğru yol açar.', 'sp1 ga0 sp-1 ~v sp1 sp-1 ga2 $ ps sp-1 ~o sp1 sp-1 sp1 sp-1 ga0 !'],
    ['Paslı Zincir', 'Testereler raylarından çıktı, kuyu boyunca geziyor.', 'sa0m ga0 sa0m ~w ch-2 sa0m ch2 sa0m $ ga0 ~d sa0m@0 sa0m@.5 sa0m@0 sa0m@.5 ga0 !'],
    ['Yelkovan', 'Dev saat kolları dönüyor. Kolla birlikte dolan.', 'sp1h ga0 ga-2 sp-1h ~v$ ps sp1h ga1 ~o sp-1h sp1h ga0 !'],
    ['Çelik Çene', 'Pres titrerse bekle, açılınca fırla.', 'cr@0 ga0 cr@.5 ~v ga-2 cr@0 ga2 cr@.5 $ ~o cr@0 cr@.8 cr@.6 ga0 !'],
    ['Rakkas', 'Salon boyu sarkaç dalgası: her biri bir öncekini izler.', 'ga0 pe1@0 pe-1@.12 pe1@.24 ~w pe-1@0 pe1@.12 pe-1@.24 pe1@.36 ~o$ pe-1@0 pe1@.12 pe-1@.24 pe1@.36 pe-1@.48 ga0 !'],
    ['Kurma Kolu', 'Zemberek boşaldı, kule seni yukarı fırlattı!', 'ga0 ga2 pi-1 ga-2 sa1 ~w ps ga0 ps ga3 ~d ga0 ga-3 sp1 ga1 gl0 gl0t ~v ps ga-2 ga0 ga2 pi-1 sa1 ga0', { mode: 'rush' }],
    ['On İki Basamak', 'Tam on iki basamak. Her dörtte bir nefes al.', 'ga-3 ga-1 ga1 ga3 ~v$ ga3t ga1t ga-1t ga-3t ~o ga3t ga-1t ga3t ga-3t ~w cr ga0 !'],
    ['Dişli Boğazı', 'Dev çark her saniye bir diş döner. Kapısı hizalanınca gir.', 'ga0 ge4 ga0 ~v pi1 ge4 ga-1 ~w$ ps ge4 ge4 ga0 !'],
    ['Zembereğin İçi', 'Sarmal bir yol: her dönüşte biraz daha daralır.', 'ga-4 ga-2 ga0 ga2 ga4 ~o sp1 ga4 ga2t ga0t ga-2t ga-4t ~d$ sp-1 ga-4t ga-1t ga2t ga4t ga1t ga-2t ga0 !'],
    ['Akrep Yolu', 'Saat kolları ve çarklar: önce kolu, sonra kapıyı bekle.', 'ga0 sp1h ga0 ge4 ~v$ sp-1h ga2 # ge4 sp1h ~o ge4 ga0 !'],
    ['Kırık Kadran', 'Kule karardı. Tik takları duy, kızgın kenarları izle.', 'ga0 pe1 ga-1 sp1 ~o ch-1 ga1 pe-1 ps ~w$ # ga0 sp-1 ga2 pe1 ch0 ~o ga-1 sp1 ga0', { mode: 'dark' }],
    ['Çan Odası', 'Presler çan gibi sırayla vurur. Ritmi yakala, durmadan çık.', 'ga0 cr@0 cr@.75 ~w ga-1 cr@0 cr@.75 cr@.5 ~o$ # pe1 cr@0 cr@.8 cr@.6 cr@.4 ga0 !'],
    ['Gece Yarısı', 'On ikiye az kaldı! Kehribar topla, zamanı geri sar.', 'ga0 ga2 pe-1 ga-1 ~w ps sp1 ga1 bu-1 ~o gl0 gl0t pe1 ga-2 ~v ga-3 ga-1 ga1 ga3 up0 !g', { mode: 'race' }],
    ['Büyük Çark', 'Kulenin kalbi: iç içe dev çarklar. Her çan vuruşunda kapılar kayar.', '_ %clock ga0 ge4 pe1 ge3 ~v # ga-1 sp-1h ge3 cr ge4 ~o$ # ge3 ge2 ga0 !', { boss: 'clock' }],

    /* ───────── III · SİS SERASI ───────── */
    ['Nemli Taş', 'Sera nefes alıyor: akımdan akıma atla.', 'up-2 up2 ga0 up-3 ~v up3t up-1t up1 $ pi1 ~o # up-3 up0 up3 up0 ch0 !'],
    ['Yan Esinti', 'Rüzgâr seni duvara iter. Estiği yöne karşı it.', 'wi1 ga0 wi-1 ~w wi2 ga-1 wi-2 $ ga1 ~o # wi2 wi-2 wi2 wi-2 ga0 !'],
    ['Uçan Tohum', 'Yaylı mantarlar ve rüzgâr: bırak seni taşısınlar.', 'bu0 wi1 bu-1 ~v bu2 up-1 bu-2 wi-1 $ ~o # bu1 wi-2 bu-1 wi2 bu0 up0 !'],
    ['Sarmaşık Kapı', 'Kapıların iki yanında mayınlar dolanır. Koridordan sapma.', 'mi0 ga1 mi-1 ~w mi2 ga-1 mi-2 $ mi0 ~o # ch1 mi1 mi-1 mi1 mi-1 ga0 !'],
    ['Cam Kubbe', 'Cam tavanların altında rüzgâr var: hızını kaybetme.', 'gl0 wi1 gl1 gl1t ~v wi-2 gl-2 up0 gl0 $ ~d # wi2 gl2 wi-2 gl-2 gl0 gl0t ga0 !g'],
    ['Kök Dolambacı', 'Uzun kökler yolu kıvırır: sağdan sola, soldan sağa.', 'ch-3 ch3 ga0 ~o ch4 ga0 ch-4 pi1 $ ~w # ch3 ch-3 ch3 ch-3 ga0 !'],
    ['Çiy Damlası', 'Bir damla gibi süzül: motor açık, yol dolambaçlı.', 'ga0 ga-2 ga-3 ga0 ~w ga3 ga2 ga-1 pi1 ~d gl0 gl0t ga-2 ga2 sa-1 ~o mi0 ga1 mi-1 ga-3 ~v ga0 ga3 pi-1 ga-2 gl0 gl0t', { mode: 'rush' }],
    ['Kayıp Bahçe', 'Sessiz bir bahçe. Acele etme, halkaları topla.', 'ga0 ~o$ ga-2 ~w up2 ~d$ pi1 ga0 ~o bu-1 ~v$ # ga2 ~d ga-2 ~o$ up0 !'],
    ['Kırmızı Çizgi', 'Kesikli çizgi uyarır, dolu çizgi yakar.', 'la@0 ga0 la@.5 ~v ga-2 la@0 ga2 la@.5 $ ~o # la@0 ga1 la@.33 ga-1 la@.66 ga0 !'],
    ['Mantar Rafı', 'Testereler aşağı yukarı gezer, mantarlar seni zıplatır.', 'sa1v ga0 bu-1 sa-1v ~w bu1 sa1v ga-1 bu0 $ ~o # sa-1v sa1v bu0 sa-1v sa1v ga0 !'],
    ['Sis Perdesi', 'Sis her yeri örttü. Fenerinle yolu bul.', 'ga0 mi1 ga-2 up-1 ~o ch1 la ga-1 mi-1 ~w$ # ga2 sa1 up0 mi1 ch-2 ~o la ga1 ga0', { mode: 'dark' }],
    ['Eğrelti Kuyusu', 'Akım seni mayınların arasına taşır. Şeritten şaşma.', 'up0 mi0 up-2 ~v mi-2 up2 mi2 pi-1 $ ~d # up-1 mi-1 up1 mi1 up0 mi0 !'],
    ['Yaprak Fırtınası', 'Rüzgâr her katta yön değiştirir. Salınarak çık.', 'wi1 wi-1 ga0 wi2 ~w wi-2 wi1f wi-1f $ ga0 ~o # wi3 wi-3 wi3 wi-3 wi0 ga0 !'],
    ['Zehirli Çiçek', 'Pervane çiçeklerin çevresinde mayın arıları uçar.', 'sp1 mi0 sp-1 ~d mi1 sp1 ga-1 mi-1 $ ~o # sp-1 mi1 sp1 mi-1 sp-1 ga0 !'],
    ['Eski Ağaç', 'Ağaç devriliyor! Kehribar topla, süre kazan.', 'ga0 up-2 wi1 ga-1 ~w bu1 mi0 ga2 sa-1 ~o gl0 gl0t wi-1 up2 ~v ch0 ga-3 ga-1 ga1 ga3 ~d up0 !', { mode: 'race' }],
    ['Dev Sarmaşık', 'Sarmaşık peşinde! Filizler parlayan şeritten fırlar.', '_ %vine ga0 _ ga2 sa-1 _ up0 ga-2 _ pi1 wi1 ga0 _ # _ ga3 _ bu-1 ga0 _ ch-1 _ ga2 mi0 _ up-2 _ ga0 !g', { boss: 'vine' }],

    /* ───────── IV · BUZUL SİLOSU ───────── */
    ['Kırağı', 'Kat kat buz camı: hız senin anahtarın.', 'gl0 gl0t gl0t ga-2 gl-2 ~v gl-2t pi1 gl2 gl2t gl2t $ ~o # up0 gl0 gl0t gl0t gl0t gl0t ga0 !g'],
    ['Ağlayan Tavan', 'Sarkıt titrerse altından çekil.', 'ic1 ga-1 ic-1 ~w ic2 ga0 ic-2 ic1 $ ~o # ic-3 ic3 ic-3 ic3 ga0 !'],
    ['Buz Dişi', 'Üstten sarkıt, ortadan testere. Gözün iki yerde olsun.', 'sa1 ic-1 ga0 sa-1 ~v ic2 sa1 ic-1 pi1 $ ~d # ic1 sa-1 ic-2 sa1 ic2 sa-1 ga0 !'],
    ['Kuzey Işığı', 'Işıklar aşağıdan yukarı sırayla yanar. Dalganın ardından git.', 'ga0 la@0 la@.75 ~w la@0 la@.75 la@.5 ga0 $ ~o # la@0 la@.8 la@.6 la@.4 la@.2 ga0 !'],
    ['Donmuş Vana', 'Kapının kendisi gezer. Boşlukla birlikte yürü.', 'sl@0 ga0 sl@.5 ~v ga-1 sl@0 ga1 sl@.5 $ ~o # sl@0 sl@.2/1.15 sl@.4/1.15 sl@.6/1.15 ga0 !'],
    ['Cam Orman', 'Buz sütunlarının arasından geç, cam dalları kır.', 'pi1 gl2 pi-1 gl-2 ~w pi1 gl2 gl2t pi-1 $ ~d # gl-2 pi1 gl2 pi-1 gl-2 pi1 gl0 !g'],
    ['Mavi Sessizlik', 'Gün ışığı buraya inmiyor. Fenerine güven.', 'ga0 ic1 ga-1 sl ~o gl0 gl0t ch-1 ic-1 ~w$ # ga1 sl pi1 ic2 ga-2 ~o sa1 ga1 sl ga0', { mode: 'dark' }],
    ['Çatlak Zemin', 'Presin ardında cam var: açılınca durmadan kır geç.', 'cr gl0 ga0 cr gl0 ~v gl-1 cr gl0 gl0t $ ~o # cr@0 gl0 cr@.5 gl0 cr@0 gl0 ga0 !g'],
    ['Kar Körlüğü', 'Tipi yandan, sarkıt yukarıdan. Önce rüzgârı dengele.', 'wi1 ic-1 wi-1 ~w ic1 wi2 ic-2 ga0 $ ~d # wi-2 ic2 wi2 ic-2 wi0 ga0 !'],
    ['Derin Silo', 'Upuzun bacalar. İçlerinde testere nöbet tutar.', 'ch0 sa1v ch-2 ~o ch2 sa-1v ch-2 sa1v $ ~v # ch3 sa-1v ch-3 sa1v ch0 ga0 !'],
    ['Soğuk Demir', 'Pistonlar ve gezen kapılar karşılıklı dans eder.', 'ps@0 sl@.5/1.15 ~w sl@0 ps@.25/1.2 ga0 $ ~o # ps@0 sl@.25/1.2 ps@.5/1.2 sl@.75/1.2 ga0 !'],
    ['Kristal Geçit', 'Kristal tünel: motor açık, camlar önünde patlar.', 'gl0 ga2 gl2 ga-1 ~w gl-1 gl-1t sa1 ga-3 ga0 ~v sl ga2 gl0 gl0t gl0t pi1 ~d # ga-2 sl ga1 mi0 ~o ga3 ga0 ga-3 gl0 gl0t gl0t', { mode: 'rush' }],
    ['Ayaz Vakti', 'Açık hava, sert soğuk: roketler ikişer saniyede bir.', 'ga0 _ ic1 _ ga-2 ~w _ pi1 gl2 _ ~o$ # _ ga0 _ sl _ ga2 _ ga-2 ~d ga0 !', { r: 0.62 }],
    ['Buzul Kalbi', 'Donmuş çarkların içinde buz birikmiş.', 'ga0 ge4 ic1 ga0 ~v ge4 sl ~o$ # ge3 ga0 ge4 ga0 !'],
    ['Beyaz Nefes', 'Hava donuyor! Kehribar sıcaklığıyla süre kazan.', 'ga0 gl0 gl0t ic1 ga-1 ~w sl wi1 up-2 ga2 ~o gl0 gl0t gl0t pi-1 ~v ga-3 ga-1 ga1 ga3 ~d sl up0 !g', { mode: 'race' }],
    ['Çöken Tavan', 'Tavan parça parça iniyor. Buz kütlesinin boşluğundan geç.', 'ga0 ~v %slab _ _ up-1 _ _ wi1 _ _ %end ~o # ic1 ga-1 %slab _ _ gl0 _ _ up0 _ _ bu0 _ _ %end gl0 gl0t !g', { boss: 'slab' }],

    /* ───────── V · KIZIL FIRTINA ───────── */
    ['İlk Gök Gürültüsü', 'Yıldırım önce yeri işaretler. Parlayan şeritten çık.', 'bo1@0 ga0 bo-1@.5 ~v bo0@0 ga-2 bo1@.5 $ ~o # bo-1@0 bo1@.5 bo-1@0 bo1@.5 ga0 !'],
    ['Mıknatıs Alanı', 'Küreler seni iter. İtişi arkana al.', 're1 ga0 re-1 ~w re1 re-1 ga2 re-1 $ ~o # re1p re-1 re1p re-1 re1 ga0 !'],
    ['Gerilim Hattı', 'Lazer merdiveni: biri sönerken öteki yanar.', 'la@0 ga2 la@.5 ga-2 ~v lad@0 lad@.5 ga0 la@0 $ ~d # lad@0 ga1 lad@.5 ga-1 lad@0 lad@.5 ga0 !'],
    ['Bakır Yağmuru', 'Roket sağanağı. Durma, hep yukarı.', 'ga0 _ ga2 _ re1 ~w _ ga-2 bo1 _ ~o$ # _ pi1 _ ga-1 re-1 _ ga2 _ ~v ga0 !', { r: 0.55 }],
    ['Kızıl Bulut', 'Bulutun içi kapkara. Yalnız elektrik parlıyor.', 'ga0 bo1 ga-1 re1 ~o la ga1 ch1 bo-1 ~w$ # ga-2 re-1 la ga2 bo0 ~o sp1 ga0 la ga0', { mode: 'dark' }],
    ['Ters Akım', 'Alttan kaldırır, yandan savurur. Akımların dilini öğren.', 'up-2 wi1 up2 ~w wi-1 up-3 wi2 up0 $ ~o # up3 wi-2 up-3 wi2 up0 wi0 ga0 !'],
    ['Paratoner', 'Yıldırım sütunların bir yanına düşer. Öbür yandan dolan.', 'pi1 bo-1 pi-1 bo1 ~v pi1 bo1 ga0 pi-1 bo-1 $ ~d # bo1@0 pi-1 bo-1@.5 pi1 bo0@0 ga0 !'],
    ['Kopuk Tel', 'Sallanan tellerin arasında lazer çakar.', 'pe1 la ga0 pe-1 ~w la@0 pe1 la@.5 pe-1 $ ~o # pe1 la@0 pe-1 la@.5 pe1 la@0 ga0 !'],
    ['Yük Boşalması', 'Fırtına seni yuttu! Motor açık, gözünü yoldan ayırma.', 'ga0 ga-2 re1 ga2 ~w ga-1 ps ga1 sl ~v sa-1 ga-3 ga0 ga3 gl0 gl0t ~d # re-1 ga2 mi0 ga-2 ~o sl ga1 ps ga-1 pi1 ga3 ga0 ga-3 gl0 gl0t', { mode: 'rush' }],
    ['Fırtınanın Gözü', 'Çeken küreler gözün ortasında. Yakınından geç, içine düşme.', 're1p ga-1 re-1p ~o wi2 re1p wi-2 re-1p $ ~w # re1p re-1p wi1 re1p re-1p ga0 !'],
    ['İyon Kokusu', 'Mayınlar döner, küreler iter. Dar koridoru koru.', 'mi0 re1 mi-1 ~v re-1 mi2 re1 ga0 $ ~d # mi-1 re1 mi1 re-1 mi0 re1 ga0 !'],
    ['Bobin Kulesi', 'Pervaneler bobin gibi döner, aralarında yıldırım çakar.', 'sp1 bo1@0 sp-1 ~w bo-1@.5 sp1h bo1@0 ga0 $ ~o # sp-1 bo-1@0 sp1 bo1@.5 sp-1h ga0 !'],
    ['Kırmızı Şafak', 'Alev ve lazer sırayla yanar. Sıranı bekle.', 'fl1@0 la@.5 ga0 fl-1@0 ~v la@0 fl1@.5 ga-1 la@0 $ ~o # fl-1@0 la@.5 fl1@0 la@.5 fl-1@0 ga0 !'],
    ['Şimşek Aralığı', 'Şimşek soldan sağa yürür. Onunla birlikte yürü.', 'bo1@0 bo0@.33 bo-1@.66 ~w ga0 bo-1@0 bo0@.33 bo1@.66 $ ~d # bo1@0 bo0@.33 bo-1@.66 bo0@0 bo1@.33 ga0 !'],
    ['Son Sigorta', 'Sigorta attı atacak! Kehribar topla, süre kazan.', 'ga0 re1 up-1 ga-2 ~w bo1 bu-1 la ga2 ~o sl gl0 gl0t wi1 ~v sp1 ga-3 ga-1 ga1 ga3 ~d re-1 up0 !g', { mode: 'race' }],
    ['Fırtına Arkı', 'Fırtınayla düello: üç paratoneri yak, gökyüzünü sustur.', '_ %bolt ga0 _ ga-2 _ * up1 _ ga2 _ # wi1 _ pi1 _ * _ re1 _ ga0 _ # gl0 _ ga-3 _ ga3 _ * %end ~o !g', { boss: 'bolt' }],

    /* ───────── VI · GÜNEŞ KULESİ ───────── */
    ['Altın Eşik', 'Altın kapılar ağır ağır gezer. Zarafetle geç.', 'sl@0 ga0 sl@.25 ~v sl@.5 ch0 sl@.75 ga2 $ ~o # sl@0 sl@.33 sl@.66 pi1 sl@0 ga0 !'],
    ['Yüzen Tapınak', 'Yaylar ve akımlar seni sütundan sütuna taşır.', 'pi1 bu1 up-2 ~w pi-1 up2 bu-1 pi1 $ ~d # bu2 pi-1 up-3 pi1 bu-1 up0 !'],
    ['Güneş Saati', 'Işık kolu dönüyor. Gölgesinin ardında kal.', 'ra1 ga0 ga-1 ra-1 ~v$ ga1 ra1 ~o # ga-2 ra-1 ga2 ra1 ga0 !'],
    ['İnce Hava', 'Hava ince, yol ince: milimlik bacalar.', 'ch-2 ga1 ch2 ~o ch-3 ga0t ch3 pi-1 $ ~w # ch-4 ch0 ch4 ch0 ch-4 ga0 !'],
    ['Sütunlar Arası', 'Sütun, sarkaç, sütun: gölgeden gölgeye.', 'pi1 pe-1 pi-1 pe1 ~w pi1 pe1 pi-1 pe-1 $ ~d # pe1@0 pi-1 pe-1@.5 pi1 pe1@0 pi-1 ga0 !'],
    ['Işık Merdiveni', 'Basamaklar ışıktan: yanar, söner, yanar.', 'ga-2 la@0/1.2 ga0 la@.35/1.2 ga2 ~v$ la@0 ga1 la@.35/1.2 ga-1 ~o # la@0 la@.3/1.3 la@.6/1.3 ga0 la@.9/1.2 ga0 !'],
    ['Unutulmuş Tanrılar', 'Tapınağın karanlığında taş çeneler uyanıyor.', 'ga0 cr ga-1 sp1 ~o sl ga1 cr ch0 ~w$ # pe1 ga-2 sp-1 cr ga2 ~o sl bo1 ga1 cr ga0', { mode: 'dark' }],
    ['Taç Yaprağı', 'Işık kolları ve mayınlar bir çiçek gibi açılır.', 'mi0 ra1 mi-1 ~d ra-1 mi1 sp1 ga0 $ ~o # mi1 ra1 mi-1 ra-1 mi0 ga0 !'],
    ['Bulut Üstü', 'Bulutların üstünde son sürat.', 'ga0 sl ga-2 re1 ~w ga3 ga0 ps ga-3 ~v mi1 sl ga2 sa-1 gl0 gl0t gl0t ~d # ga-2 ga2 re-1 ps ~o ga3 sl ga-1 mi0 ga2 pi-1 ga-3 ga0 ga3 gl0 gl0t gl0t', { mode: 'rush' }],
    ['Kutsal Çark', 'Çarkların içinde başka tehlikeler var. Girmeden önce bak.', 'ga0 ge4h ga0 ~v ge3 ra1 ~o$ # ge4h sl ge3h ga0 !'],
    ['Öğle Vakti', 'Güneş tepede: alevler aynı anda parlar, aynı anda söner.', 'fl1@0 fl-1@0 ga0 fl1@0 ~w fl-1@0 fl1@0 fl-1@0 $ ga0 ~o # fl1@0 fl-1@0 cr fl1@0 fl-1@0 fl1@0 ga0 !'],
    ['Gölgesiz Yer', 'Yıldırım ve ışık kolu: saklanacak yer yok, hep hareket et.', 'bo1 ra1 bo-1 ~v ga0 ra-1 bo0 sl $ ~d # bo-1@0 ra1 bo1@.5 ra-1 bo0@0 ga0 !'],
    ['Bin Basamak', 'Uzun, sık, hızlı bir merdiven. Ritmini hiç bozma.', 'ga-4 ga-2t ga0t ga2t ga4t ga2t ga0t ga-2t ~o$ ga-4t ga0t ga4t ga0t ga-4t ~w # ga4 ga1t ga-2t ga1t ga4t ga1t ga-2t ga-4t ga0 !'],
    ['Son Kapı', 'Her dünyanın kapısından birer tane. Hepsini tanıyorsun.', 'ps cr sl ~v wi1 gl1 ic-1 $ sl ~d # bo1 re-1 la sl ~o ge3 ra1 ga0 !'],
    ['Zirvenin Eşiği', 'Güneş batıyor! Işık sönmeden eşiğe ulaş.', 'ga0 sl re1 ga-2 ~w up1 pe-1 bo1 ga2 ~o gl0 gl0t ps mi0 wi-1 ~v sp1 ga-3 ga-1 ga1 ga3 ~d ra1 sl up0 !g', { mode: 'race' }],
    ['Güneş Patlaması', 'Geçtiğin bütün finaller, tek tırmanışta. Güneş seni bekliyor.', '_ %lava ga0 ga2 sa-1 ps ga-1 up0 %end ~v # %clock ga0 ge3 ga0 %vine _ ga2 _ up-1 _ ga0 _ %end ~o # %slab _ _ up1 _ _ %end %bolt ga0 _ * _ ga-1 _ %end ~d # %rush ga0 ga-2 ga1 ga3 pi-1 sl ga-2 gl0 gl0t ga2 ga0 gl0 gl0t gl0t ~v', { boss: 'sun' }]
  ];
  H.DESIGN = D;
  H.LEVEL_NAMES = D.map((d) => d[0]);
  H.LEVEL_MODE = D.map((d) => (d[3] && (d[3].mode || (d[3].boss ? 'boss' : ''))) || '');
  H.MODES = {
    dark: { name: 'Karanlık Uçuş', tag: 'FENER', icon: 'moon', rule: 'Yalnız fenerinin çevresi görünür.' },
    race: { name: 'Zamana Karşı', tag: 'YARIŞ', icon: 'hour', rule: 'Süre bitmeden zirveye var. Her kehribar süre ekler.' },
    rush: { name: 'Tam Turbo', tag: 'TURBO', icon: 'turbo', rule: 'Motor hiç durmaz. Sen yalnız yön ver.' },
    boss: { name: 'Büyük Final', tag: 'FİNAL', icon: 'crown', rule: 'Dünyanın son sınavı.' }
  };
  H.BOSS = {
    lava: { name: 'Magmanın Nefesi', cause: 'Magma seni yuttu.' }, clock: { name: 'Büyük Çark', cause: 'Çarkın dişine takıldın.' },
    vine: { name: 'Dev Sarmaşık', cause: 'Sarmaşık seni yakaladı.' }, slab: { name: 'Çöken Tavan', cause: 'Buz kütlesi üstüne indi.' },
    bolt: { name: 'Fırtına Arkı', cause: 'Yıldırım çarptı.' }, sun: { name: 'Güneş Patlaması', cause: 'Güneş seni geri çevirdi.' }
  };
})(typeof window !== 'undefined' ? window : globalThis);
