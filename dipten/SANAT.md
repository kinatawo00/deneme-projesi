# Dipten: sanat yönetimi

## İddia
**Kuyunun duvarına, dipten ağza kadar tek bir dev yılan çiniyle döşenmiş; oyuncu onun gövdesi boyunca geceden sabaha tırmanır ve en tepede yüzüyle karşılaşır.**

Kural olarak: *her dünya bir zanaat, dipten tepeye kesilmeyen tek bir çizgi.* Ekran görüntüsü yazısız, kahramansız da tanınmalı: kavisli taş sıraları + altın kenarlı çini gövde + sırtındaki fildişi baklavalar.

Neden yılan: Şahmaran masalı bir kuyuda başlar. Cemşab'ı arkadaşları bal kuyusunda bırakır; duvarda ışık sızan bir delikten yılanların bahçesine geçer (anlatıma göre kuyu, mağara ya da ağaç kovuğu). Oyunun kendisi zaten kuyudan çıkmak. Yılan düşman değildir, dokunulmaz, duvardır; yazıyla anlatılmaz.

## Başlangıç durumu (ölçüm, eski görüntü)
Bölüm 1, 3, 7, 12 ortalama rengi #56583b, #625c41, #5e5c3d, #5e5c3e; L* 36-38. Dört bölüm tek resim gibiydi. Ekranın %11-16'sı sıcak ve parlaktı, çoğu oynanmayan pencereydi. Duvar düz olduğu için mekân kuyu değil koridordu.

## Değişmez kurallar
1. **Sıcak ışık oyuncunundur.** Ton 20-50° ve L*>45 yalnız ateşböceği, yanan kandil, jet alevi, bitiş çanı. Duvardaki tek sıcaklık jetin duvara vuran ışığı. İstisna: D bölgesinin gün ışığı (düşük doygunluk, S<%35).
2. **Kırmızı öldürür.** #d8200f, uçları fildişi. Pembe, kiremit, turuncu duvar, kızıl ip, kızıl gün batımı yok.
3. **Düz açık yatay çizgi zemindir.** Raf ve bloğun üst kenarı .15 birim, zeminden en az 35 L* açık. Başka hiçbir şey yatay, düz ve açık renkli olamaz.
4. **Tek ışık yönü:** tepeden, sol üstten sağ alta. Alttan ışık, mum nişi, ışıyan mantar yok.
5. **Bir ekranda** yılan + en çok bir iri nesne. Boşluk serbest; boşluğu doldurmak yasak.
6. Doygun yaprak yeşili yok. Bitki koyu siluet ya da boz.

## Değer planı (gri ton testi: L*)
| Katman | b1 | b5 | b9 | b12 |
|---|---|---|---|---|
| Duvar ortalaması | 10 | 27 | 49 | 66 |
| Yılan gövdesi | duvar +10 | duvar +6 | duvar -8 | duvar -20 |
| Raf ön yüzü | 8 | 15 | 17 | 23 |
| Raf üst kenarı | 80 | 84 | 88 | 96 |
| Tehlike | 45, uçlar 95 | aynı | aynı, arkasında koyu leke | aynı, arkasında koyu leke |
| Ateşböceği çekirdeği | 97 | 97 | 97, arkasında koyu leke | 97, arkasında koyu leke |

**Kahraman hangi değerde ayrışır:** duvar 10'dan 66'ya çıktığı için tek değerle ayrışamaz. Gövde ortalaması L* 55-70, ton olarak camgöbeği (170-200°) ve lacivertten uzak; çevresinde koyu (L*<20) bir kütle ya da kontur taşımalı (jetpack, saç, giysi). Böylece karanlıkta açık gövdesi, aydınlıkta koyu kütlesi ayırır. Kırmızı ve çini camgöbeği kahramanda büyük alan kaplamaz.

## Renk senaryosu, 1. dünya
Gece yarısı → sabah. Doku nötr pişer, renk köşe renginden gelir. Bölüm içinde ekranın altı bir ton koyu, üstü sonraki bölüme doğru.

| Bölge | Bölüm: duvar rengi | gölge / orta / ışık | raf ön / üst | huzme |
|---|---|---|---|---|
| A Sarnıç | 1 #131a2b, 2 #16223a, 3 #17304a | #0a1120 #172a40 #34566e | #141c28 #b8c8cf | #7fa6d8 .10-.14, dar |
| B Küplük | 4 #173c4e, 5 #1b4a54, 6 #285a5c | #0d2027 #1d4a54 #4c8286 | #162a2e #c4d6cc | #a6d4cf .16 |
| C Yarık | 7 #3c6266, 8 #55697c, 9 #71768f | #262c3e #56647a #98a0b4 | #232838 #e0dcd6 | #cfc8e0 .22 |
| D Kuyu ağzı | 10 #948f9c, 11 #b8aa9c, 12 #d6c49a | #6f6a72 #b0a08c #dccba2 | #3a3438 #fff4d6 | #fff0c4 .30-.40, geniş |

### Bölüm tablosu (denetim buna göre)
L* = duvarın ortalaması (raf, tehlike, arayüz hariç), kabul payı ±4. "Tek sefer" nesnesi başka bölümde yinelenmez.

| # | Bölüm | Duvar | L* | Huzme | Yılan | Tek seferlik nesne |
|---|---|---|---|---|---|---|
| 1 | İlk itiş | #131a2b | 10 | .10, 0.8 geniş | kuyruk ucu yerden doğar | dipte su aynası, ilk künk |
| 2 | Sağ sol | #16223a | 13 | .12 | ince gövde | üst üste iki künk, biri dökülür |
| 3 | Dar boğaz | #17304a | 18 | .14 | tam kalınlık | duvarda eski su çizgisi: altı parlak ıslak, üstü mat |
| 4 | Kırmızı can yakar | #173c4e | 22 | .16 | küplerin arkasından geçer | beşli küp kümesi |
| 5 | Sarkaç | #1b4a54 | 27 | .16 | sırtı çok dökülmüş | tek dev küp (çap 3), bal sızmış |
| 6 | Gezginler | #285a5c | 33 | .18 | sık kıvrım | kırık küp, yarısı yok |
| 7 | Çark | #3c6266 | 38 | .20 | çatlağa yaklaşır | çatlağın başı, ince |
| 8 | Kıvrım | #55697c | 43 | .22 | çatlakta kopar | çatlak ekranı boydan boya böler |
| 9 | Hepsi bir arada | #71768f | 49 | .24 | iki yaka kayık | çatlaktan sarkan kökler |
| 10 | Dikenli tavan | #948f9c | 58 | .30 | duvardan koyu | incir ağacı silueti kenardan |
| 11 | Yıldırım teli | #b8aa9c | 62 | .35 | incelen boyun | ip ve kova |
| 12 | Gün ışığı | #d6c49a | 66 | .40, 4 geniş | yüz, çanın üstünde | çıkrık, kuyu bileziği, gök |

Parlaklık sırası: jet ve kahraman > yanan ya da yakılacak kandil > ateşböceği > raf üst çizgisi > tehlike (koyu lekeyle) > yılanın boncukları > duvar. Yanmamış kandil de köz gibi görünür; duvarda yanan süs yoktur.

İri nesneler: A künk ağzı ve ince su şeridi (yuvarlak). B duvara gömülü bal küpleri, birinden koyu bal sızmış #7a5216 (ışımaz). C duvarı çapraz bölen tek çatlak, içinden soluk lila #b6b4cc; ince sarkan kök siluetleri. D ip, kova, çıkrık; kenardan giren incir ağacı silueti.

## Yılan
- Yol: menderes (yön açısı = 74°·sin 2πs/periyot). Bölümden bölüme sürer. A periyot 22; B 18, küplerin arkasından geçer; C 26, çatlakta kopar, iki yaka .8 kayık; D 20 ve %20 kalın.
- Yarım genişlik 1.35; 1. bölümde kuyruk .02'den 1.05'e açılır.
- Balık pulu .40, sıralar yarım kayık; %13'ü fildişi #cfc6a4; derz #8a6a2c; %10-12'si dökülmüş, altından taş görünür.
- Sırtta her 1.5 birimde içi boş fildişi baklava (.26 x .42 yarı ölçü). Uzaktan okunan işaret budur.
- **Duvara girip çıkar:** her bölümde 1-2 kez kırık bir delikten içeri girer, 9-12 birim görünmez, karşı yakada başka delikten çıkar. Boşluk gözü dinlendirir ve tek seferlik nesnenin yeridir. Delik raf arkasına konmaz.
- Kenar: .14 kontur #081420, içinde .10 altın #b98a35. Duvarda .75 birim yumuşak karanlık.
- Gövde A #1b4a5c/#0f2f40, B #2a7a7c/#174a50, C ve D'de duvardan koyu.
- Yüz: cepheden, 7.0 x 8.3 birim, bitiş çanının hemen üstünde (merkez top+6.9). Dilimli çini taç, altı küçük yılan, bitişik kaş, dikey gözbebeği, yüzde çini kırığı çatlakları. Oyunda tek yüz budur; başka taş yüz, heykel yok.

### Yılanın canlanması
Duvar resmi sandığın şey canlıdır; oyuncu bunu yavaş yavaş anlar. Her işaret bölüm başına bir kez, oynanışa etkisiz.
3 gövdede yukarı giden ışık dalgası · 5 tek pul kayar · 6 gövde 1.5 birim kayar, toz · 8 çatlağın iki yakası ters yöne · 9 üç birim · 11 sürekli, yavaş. Kalan bölümlerde hiçbir şey: seyrek olduğu için görülür.
12: yüz gözleri kapalı bekler. Çan → dalga gerdanlığa çıkar (.95) → .2 sn sessizlik → göz sert kesmeyle açılır, önce oyuncuya (1.27), sonra kahramana (1.90) → tek kırpış (2.35) → gök (2.50) → yüz ve pano (3.30). Ağız oynamaz, konuşmaz; patlama ve konfeti yok.

## Ön, orta, arka
- **Arka (z -6..-3):** kavisli duvar ve yılan. Kontrast en düşük; en açık-en koyu farkı 45 L*'ı geçmez (baklavalar hariç).
- **Orta (z -1..1):** raf, blok, tehlike, ödül, kahraman. Keskin kenar, tam kontrast.
- **Ön (z 2..3):** yalnız L*<8 siluet (zincir, kök, ip), ekranın kenarından en çok %8 içeri. Kahramanın yolu üstüne gelmez, ekranda en çok bir tane.

## Siluet dili
Yuvarlak = kuyu (künk, küp, sıra kavisi). Kıvrım = yılan. Düz yatay = basılır. **Üçgen dizisi ve diken = öldürür; başka hiçbir yerde üçgen dizisi yok.** Baklava = ödül ve ilerleme (sırt boncuğu, kandil, arayüz işareti). Biçim anlamını taşır; süs bu sözlüğün dışına çıkmaz.

## Malzeme dili
Taş: elle kesilmiş, sıra yükseklikleri .5-1.2 karışık, araya .25'lik ince sıra; üst kenarı ince açık, altı koyu. Çini: sırlı, tek parlak çizgi. Raf: koyu bazalt, altında tek sıra kare çini kuşağı. Fildişi pul yalnız A ve B'de (C, D'de ateşböceğiyle karışıyor). Metal: yalnız tehlike göbeği, çan, kandil.

## Kompozisyon (390 x 844)
- Ekranın alt %35'i kahramanındır: burada iri nesne ve en açık duvar olmaz.
- Yılan bir ekranda en az bir kez kenardan kenara geçer; ekranı çaprazlar, ortadan dikey inmez.
- İri nesne ekranın üst üçte ikisinde ve yılanın karşı yakasında.
- Üst 90 px arayüzündür; orada baklava, boncuk, en açık değer olmaz (12. bölüm sonu hariç).
- Göz sırası: kahraman → sıradaki tehlike → açık raf çizgisi → yılan.

## Kimden ne aldık, neden
- **Anadolu Selçuklu sarayı çinileri (Kubadabad):** yıldız-haç düzeni ve turkuaz-kobalt sır. Arayüzün bölüm seçimi bu düzendir.
- **Camaltı Şahmaran resimleri:** kalın kontur, düz renk, cepheden bakan yüz, noktayla süsleme. Işık-gölge taklidi yerine desenle zenginlik.
- **Kilim ve dokuma:** şerit hâlinde anlatım, yarım bırakılmış motifin de güzel olması (2. dünya).
- **Tomar minyatür ve sarmal kabartmalı sütunlar:** uzun dikey yüzeyde tek kesintisiz anlatı; parça parça görülür.
- **Yeraltı sarnıçları:** karanlıkta tekrarlanan taş, tek su parıltısı; ıssızlığın güzelliği.
- **Animasyondaki renk senaryosu geleneği:** her bölümün tek bakışta ayrılan bir rengi olması.
- **Türün iyi örnekleri:** oynanan katman ile duvar arasında sert değer farkı. Biçimlerini almadık.

Alınmayan: zindan penceresi, meşale, fıçı, her yere sarmaşık, neon parlama, cam panel. Hepsi hazır paket görüntüsü.

## Arayüz
Rakkas (başlık, sayı) + Alegreya Sans 700. Zemin #0a1120, levha #12263a, yazı #efe4c2, derz #8a6a2c, sır #1f6f78 → #3c9a9e. Amber #f0b050 yalnız birincil düğme. Yuvarlak köşe yok, pah ve sivri uç var. Bölüm seçimi 3B kuyunun kendisi: sekiz köşeli yıldız levhalar yılanın sırtına dizili, 1 kuyrukta, 12 yüzün altında; kapalı bölümler karanlık, yüz açılana kadar siluet. İlerleme çubuğu küçük yılan. Levha yerine oturur (140 ms, sekme yok); biten bölümün levhası sırlanır.

## Öteki dünyalar: bir zanaat, tek çizgi
2-8 öneridir; dünyaların adları ve sırası kullanıcı kararına bağlıdır.

1. **Kuyu, çini.** Yılan.
2. **Değirmen, kilim.** Rüzgârın dokuduğu tek parça kilim: yerde çözgü ipi olarak başlar, tepede yelken kanadı olur. Hava akımı olan yerde kabarır, olmayan yerde duvara yapışır: oyuncu rüzgârı kilimden okur. Yılan kıvrılır, kilim **katlanır**: 37° çapraz düz şerit, duvar kenarında ters yüzüne döner (ters yüz x.72 koyu). İki dünya gri tonda bile karışmaz.
3. **Çınar, ahşap oyma.** Ağacın içinde tek bir damar, oyma kündekâri geçmelere dönüşerek yükselir. Işık kabuk çatlaklarından dilim dilim.
4. **Bakırcılar hanı, dövme bakır.** Çekiç izli tek boru, avlunun katlarını dolanır; patinadan cilaya. Bakır kısık kahve-yeşil tutulur, turuncu değil.
5. **Saat kulesi, telkâri.** Gümüş telden tek zincir; gölgesi duvarda dantel gibi. Siyah-gümüş, en az renkli dünya.
6. **Peribacası, kaya resmi.** Beyaz kirece çizilmiş tek göç yolu: geyik sürüsü dipten tepeye yürür.
7. **Bulut, ebru.** Tek tarak hareketi bütün göğü çizer; duvar yok, desen kendisi mekândır.
8. **Gökkubbe, renkli cam.** Çizgi yıldızları bağlar ve yeniden yılan olur: Şahmaran takımyıldızı. İlk dünyaya kapanış.

### 2. dünya renk dizisi
13 #b9b7ae, 14 #c3bba6, 15 #b7ac94, 16 #9c917c (un, sabah) · 17 #6e6654, 18 #544e41, 19 #423e36, 20 #4a463f (dişliler, loş, tozlu huzme) · 21 #6f7280, 22 #8f94a4, 23 #b8ae9c, 24 #d9c79c (akşam göğü, safran-lavanta).
Kilim: çivit #27406e, ceviz #4b3a2c, dokudaki ham yün #a89e84 (daha açığı ateşböceğini yutuyor), zeytin #5c6040, hardal #8a7444. Desen .09 birimlik basamaklarla çizilir. Kırmızı ip yok. Kırılan kapak: ham çam #cdb58a, çapraz çivili kuşak, ışık sızan çatlak; üstünde düz açık çizgi taşımaz.

## Denetim listesi (her yeni bölüm için)
1. Gri tona çevir: kahraman, tehlike, raf üst çizgisi bir saniyede bulunuyor mu?
2. 98 px genişliğe küçült: hangi bölge olduğu belli mi?
3. Yan yana diz: komşu bölümle ortalama L* farkı en az 3 mü?
4. Oynanmayan sıcak-parlak alan %1'in altında mı?
5. Tekrar eden doku birimi göze batıyor mu (aynı taş iki kez aynı ekranda)?

## Denetim günlüğü
- **Tur 0 (hedef resim):** gri tonda 6-9. bölümlerde kırmızı (L* 45) duvarda (33-49) eriyor; her tehlikenin arkasına koyu leke istendi. C ve D'de yılan duvardan açık olunca ateşböcekleri kayboluyor; duvardan koyu tutulacak.
- **Tur 1 (ilk gerçek kare, bölüm 1-3):** kavisli duvar, menderes, raf dili, tepeden huzme kabul. Ret: pullar sürüngen derisi gibi küçük ve kabarık, gövde gri, taş dokusu fazla pürüzlü ve mavi, derzler eriyik, blok yüzü düz karanlık. Pul, yüz ve kilim dokuları hazır verildi.
- **Tur 2 (bölüm 1-3, 7):** A bölgesi kabul. Ölçüm: L* 18-21 (eski 36-38), sıcak-parlak %0.7-1.1 (eski %11-16). Ret: B duvarı yılanla aynı ton ve doygunlukta; kural eklendi: *duvarın doygunluğu yılanınkinin yarısını geçmez.* Tepe huzmesi kaybolmuş. Işık kareleri kavisli duvarda dikdörtgen kesiliyor, ateşböceği halesi beyazlamış (arayuz'e yazıldı).
- **Tur 3 (12. bölüm sonu):** yüz ve çan sahnesi kabul; gövde yüze dik ve aynı genişlikte girecek, ek yeri çan kirişinin arkasında. Yüz fazla parlak, duvar rengi geçici.
- **Arayüz tur 1-2:** yazı, yıldız levhalar, S ilerleme çizgisi, baklava tank yayı, sade mola satırları kabul.
- **Tur 4:** 1 ve 3 kesin kabul (yıldız-haç kuşağı, huzme). C kendi kırık taşlı dokusunu koruyor. 7 fazla açık ve camgöbeği (L* 47), 12 yanmış (alanın %53'ü L*>70): ret.
- **Tur 5:** 5, 8, 10, 12-son kabul; tüm ekran L* 36 / 39 / 41 / 55, L*>70 alan %6 / %5 / %8 / %25. Çatlakta kopan yılan ve yüze dikilen gövde en güçlü iki an. Açık: basamak farkı az, 12'nin gölgesi zeytuni, gök yok, incir havada.
- **12 bölüm yan yana (gerçek projeden, Tur 5 ayarlarından önceki sürüm):** L* 21 23 25 31 36 39 44 40 43 53 57 60; oynanmayan pencere ışığı yok; tehlike her karede bulunuyor. Kusur: aynı S on iki kez. Karar: yılan duvara girip çıkacak.
- **deneme'nin bulgusu (hata sanat yönergesindeydi):** raf bordürü üçgendi, diken de üçgen; 10. bölümde ayrılmıyordu. Bordür kare çiniye döndü, dikenin ucu artık fildişi değil. Turkuaz tank boncukları yılanda eriyor: açık sarı oldu. Kahramanın ana rengi turkuaz-yeşil olmamalı.
- **Bitiş ekranı:** kabul.
- **Tur 6-7:** yılanın deliğe girip çıkması kabul; boşluklar iri nesneye yer açtı. 7, 9, 10 kesin kabul (10: incir silueti, lavanta gölge). 12'nin tepesi açık: yüz-şerit boşluğu, bilezik, göğün rengi.
- **Tur 8:** 1, 8, 9 ve yüz-gövde birleşmesi kabul; bitiş ekranı kabul. Açık: 12'nin bileziği ve göğü; 2. dünyanın ilk kareleri ret (kilim yok, duvar 11. bölümün aynısı).
