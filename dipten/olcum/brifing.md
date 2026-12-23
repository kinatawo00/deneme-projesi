# Dipten brifing

Kanıt klasörü (K): `/tmp/claude-0/s/577411362005/scratchpad/deneme/kanit/`
Yöntem: gerçek dokunma olayları + sanal saat (`olcum/sanal.js`); oyun kodu 60 kare/sn akıyormuş gibi adım adım ilerletilir. Ritim ve zorluk `olcum/insan.js` modelinden: parmak kalkıkken yön değiştiremeyen, geç basan, eli titreyen oyuncu. Model gerçek insan değildir; sayılar bölümleri birbiriyle kıyaslamak içindir.
Önem: 1 oyunu bozar, 2 keyfi bozar, 3 pürüz. Durum: AÇIK, DÜZELDİ (kaçıncı turda doğrulandı), GERİ GÖNDERİLDİ.

## Tur 1 (13:08 sürümü)

### 1. Bütün dünya iki buçuk dakikada bitiyor — önem 1 — cevre — DÜZELDİ (tur 3: bölümler 18-42 sn, 12. bölüm 92 sn, toplam ~8 dk)
- Ne: bölüm başına ortanca süre 9-15 sn (12. bölüm 28 sn), on ikisinin toplamı yaklaşık 150 sn. 1. bölüm 8 sn.
- Tekrar: `node ritim.js hepsi 6`
- Neden kötü: bölüm, oyuncu tempoya girmeden bitiyor; "bu kadar mı?" dedirtir. Her fikir bir kez görünüp kayboluyor: öğret, sına, bük için yer yok.
- Öneri: 1-3. bölümler 15-20 sn, 4-11 25-35 sn, 12. bölüm 45 sn üstü. Aynı fikri üç kez ve her seferinde bir şey ekleyerek kullan. Boş koridorla uzatma.

### 2. On iki bölüm aynı yer — önem 1 — cevre, sanat — DÜZELDİ (tur 3, `K/duvar_t3.png`)
- Ne: aynı oranda alınan on iki karede duvar, pencere, fener, boru, sarmaşık ve ışık aynı. "Gün ışığı" bölümünde gün ışığı yok. Dipten yukarı çıkıldığı hiçbir yerden anlaşılmıyor.
- Kanıt: `K/duvar.png`
- Neden kötü: oyunun fikri dipten yukarı çıkmak; görüntü bunu söylemiyor. İkinci bölümden sonra yeni bir şey görme isteği biter.
- Öneri: dört perde (su basmış dip, tuğla, kök ve toprak, ağız ve gökyüzü); her perdede en az bir büyük tek seferlik nesne; pencere tekrarını kır.

### 3. Kandil ne işe yarar, belli değil — önem 1 — cevre, sanat, arayuz — DÜZELDİ (tur 3: süs ışığı yok, kandil tek sıcak nesne, ilk yanışta "Düşersen buradan başlarsın"; `K/ilk_t3.png`)
- Ne: süs fenerleri hep yanıyor, oyuncunun yakması gereken kandil ise sönük küçük bir tas. Ekrandaki en parlak şey dokunulamayan pencere. Hiçbir ipucu "alevinle yak, düşersen buradan başlarsın" demiyor.
- Kanıt: `K/f0.png` 3-4. kareler, `K/f3.png` 6. kare (tas, parlak pencerenin önünde)
- Neden kötü: ilk kez oynayan kandilin yanından geçer, ölünce en alta düşer.
- Öneri: süs fenerlerini sön ya da kaldır; kandili tek sıcak ışık olarak ayır, yanınca çevresini kalıcı aydınlatsın; 1. bölümde kandil yolun tam üstünde ve kaçırılmaz olsun, yanınca ekranda bir kez "Düşersen buradan" yazsın.

### 4. Moladan dönünce kahraman düşüp ölüyor — önem 2 — arayuz — DÜZELDİ (tur 2)
- Ne: "Sürdür"e basınca oyun o an akıyor; parmak düğmede olduğu için kahraman serbest düşüyor, dokunmazsan 1,3 sn sonra ölü.
- Tekrar: 1. bölüm, 1 sn yüksel, durdur, sürdür. Kanıt: `K/s_mola.png` 3. kare.
- Öneri: sürdürünce dünya donuk kalsın, ilk dokunuşla aksın (bölüm başı gibi). Telefon çalınca da aynı yol.

### 5. İki parmak: ikinci parmak kalkınca itiş kesiliyor — önem 2 — fizik — DÜZELDİ (tur 2)
- Ne: birinci parmak basılıyken ikinci basıp kalkarsa `held=false`; ilk parmak hâlâ ekranda ama artık ne itiyor ne yönlendiriyor.
- Tekrar: pointerdown 100, pointerdown 101, pointerup 101 → held false, birinciyi kaydırmak hiçbir şey yapmıyor.
- Öneri: basılı parmak yığını; son basan yönetir, kalkınca öncekine dönülür.

### 6. Çok kısa dokunuş yutuluyor — önem 2 — fizik — DÜZELDİ (tur 2, 6/6)
- Ne: basma ve kaldırma aynı kareye düşerse (60 karede 16 ms, takılan telefonda 30-50 ms) zıplama olmuyor; altı kısa dokunuşun altısı da boşa gitti.
- Öneri: basışı bayrakta tut, en az bir adım işle.

### 7. Ölürken basılan dokunuş boşa gidiyor — önem 2 — fizik — DÜZELDİ (tur 2)
- Ne: ölümden sonraki 0,55 sn içinde basan ya da parmağını hiç kaldırmayan oyuncu, sahne yenilenince donuk kalıyor; kaldırıp yeniden basması gerekiyor.
- Kanıt: basıp tuttu, 0,6 sn sonra kip hâlâ "hazir".
- Neden kötü: "bir daha" hissi tam burada kırılır.
- Öneri: 0,25 sn'den sonra gelen basış yeniden başlatsın ve ilk zıplama sayılsın.

### 8. Bitiş sönük — önem 2 — arayuz — DÜZELDİ (tur 2, `K/bitis2.png`, pano 0,9 sn)
- Ne: kahraman çana değmeden bölüm bitiyor (x=3,2, çan x=4), sonra bir saniye boyunca donuk duruyor, ardından pano. Panoda oyuncuya "60 kare/sn" yazıyor.
- Kanıt: `K/s_bitis.png` 5-8. kareler birbirinin aynı
- Öneri: kahraman çana çarpsın, çan sallanırken ışık yukarı yürüsün, kahraman ekranın üstünden çıksın; pano 0,8 sn'de. Kare sayısını kaldır, yerine "böcek rekoru" ya da "hiç düşmedin".

### 9. Depo göstergesi görünmüyor — önem 2 — arayuz — DÜZELDİ (tur 3, kehribar iri baklava, alev kısalıyor)
- Ne: 390 px ekranda gösterge, kahramanın solunda 1-2 piksellik soluk noktalar. Yakıtın bittiği ancak düşünce anlaşılıyor.
- Kanıt: `K/s_mola.png`, `K/f10.png`
- Öneri: kalın yay ya da jetpack tankının kendisi dolup boşalsın, azalınca alev kekelesin. Kırmızı kullanma, o öldürenlerin rengi.

### 10. Zorluk eğrisi zikzak — önem 2 — cevre — AÇIK
- Ne: modelle tek seferde geçme: 1-3 %100, 4 ve 5 %67, 6 ve 7 %100, 9 %100, 11 %38-67, 12 %50. 6, 7 ve 9 kendinden önceki 4'ten kolay.
- Tekrar: `node ritim.js hepsi 6`. Örnek küçük (6-8 oyun), eğri değil sıra dikkate alınsın.

### 11. Tıklama temposu yakıtı anlamsız kılıyor — önem 2 — fizik — DÜZELDİ (tur 2: 5 vuruş/sn 2,6; ritimli tut 4,5-5,2 birim/sn)
- Ne: saniyede 5 dokunuşla depo hiç sınırlamadan 5,3-6 birim/sn tırmanılıyor; basılı tutmanın tavanı 6,8 ama 1,3 sn sürüyor. Depo boşken de dokunuş tam güçle zıplatıyor.
- Tekrar: `node ucuz.js` (13:15 core.js ile: tak5 5,34, tak8 5,82, tut7 1,42)
- Neden kötü: en iyi oyun sürekli parmak vurmak; "basılı tut, yüksel" boş vaat oluyor.
- Öneri: boş depoda dokunuş zayıflasın ya da kısa aralıklı dokunuşların bedeli artsın; ritimli basılı tutma en hızlı yol olsun.

### 12. Tel, arkasındaki turuncu pencerede kayboluyor; her ölüm aynı duman — önem 2 — sanat, arayuz — DÜZELDİ (tur 3: pencere kalktı, tel yalnız karanlıkta sınanacak; ölümler ayrıldı)
- Kanıt: `K/f10.png` 3-6. kareler: tel pencerenin önünden geçerken soluk turuncu üstüne soluk turuncu. Tele çarpınca da gülleye çarpınca da aynı beyaz duman.
- Öneri: telin arkasına koyu bant; tele çarpınca beyaz çakma ve kıvılcım, gülleye çarpınca savrulma, dikende takılıp kalma.

### 13. Bitirene hiçbir şey yok — önem 2 — arayuz — DÜZELDİ (tur 2, bölüm başına üç hedef; hayalet ve dipsiz kip bekliyor)
- Ne: 12 bölüm bitince ana düğme "Başla" olup 1. bölüme dönüyor; toplam böcek, eksik kandil, rekor hiçbir yerde görünmüyor.
- Öneri: geliştirme fikirleri A-C.

### 14. Ayar düğmeleri açık mı kapalı mı belli değil — önem 3 — arayuz — DÜZELDİ (tur 2, `K/menu2.png`)
- Kanıt: `K/s_kayit.png`. Açıkken düz yazı, düğme zemini panoyla aynı renk; düğme olduğu bile belli değil.

### 15. Rafın üstünde duran şeyler yarısına kadar gömülü — önem 3 — cevre — AÇIK
- Kanıt: `K/f10.png` sağ üst: 11. bölüm y=30 mayını rafın ot dudağının arkasında kalıyor. Çarpışma kutusu görünenden büyük algılanır.

## Tur 2 (13:34 sürümü)
Doğrulandı: `node dokun.js` 390x844 ve 360x560 "hepsi tamam". Çizim en çok 47, üçgen 59 bin.

### 16. Menüde başlık 4. durağın üstüne biniyor — önem 3 — arayuz — DÜZELDİ (tur 3, levha başlığın arkasında soluyor)
- Kanıt: `K/harita_dolu.png`: 4 numaralı levha "Dipten" yazısının arkasında, okunmuyor.

### 17. Telin uyarı sesi müziğin altında — önem 2 — ana oturum — DÜZELDİ (tur 2: uyarı -24,7 dB, tepe -0,7 dB; tını ayrımı dinlenmedi)
- Ölçüm (`node ses.js`): uyarı -31,6 dB, müzik + jet -16,9 dB. En kötü anda tepe +1,5 dB.

## Tur 3 (13:41-13:56 sürümleri)

### 18. Diken rafı ile zararsız raf aynı görünüyor — önem 1 — sanat, cevre — AÇIK
- Kanıt: `K/diken_t3.png` (10. bölüm 6-8 sn). Zararsız rafın süsü üçgen dizisi, dikenin ucu fildişi, kökü ince kırmızı üçgen dizisi.
- Karar (sanat): üçgen = ölüm; bordür kare çini, diken tümüyle kırmızı ve iri.

### 19. "Su yükseliyor" bölümünde su hiç görünmüyor — önem 1 — cevre, fizik — AÇIK
- Ölçüm: su, kahramanın en çok `ara`=9,5 birim altında; ekranın altı kahramanın 7 birim altı. Orta hızda çıkan model 87 birim boyunca suyu hep 9-9,6 birim altında tutuyor; su hiçbir oyuncuyu öldürmüyor.
- Kanıt: `K/su_t3.png`: "Su yükseliyor" yazısı var, 8 saniyede su yok.
- Öneri: `ara` 5,5 (su hep ekranın dibinde görünür), v 3,4 + ivme, 4,6'da sınırlı.

### 20. Zorluk sırası bozuk — önem 2 — cevre — AÇIK
- Ortalama ölüm: 4: 2,4 / 5: 1,5 / 6: 3,0 / 7: 5,6 / 8: 0,4 / 9: 2,0 / 10: 1,0 / 11: 3,2 / 12: 7,2. 7'nin ilk çarkı 28 ölümün 15'i (`K/cark_t3.png`, başladıktan 1,3 sn sonra).

### 21. Açık duvarda ateşböceği kayboluyor — önem 2 — arayuz — DÜZELDİ (13:56: turuncu gövde, `K/su_t3.png`, `K/kova_t3.png`)

### 22. Depo yayı yılanın baklavalarıyla aynı renk — önem 2 — arayuz — DÜZELDİ (13:56: sarı)

### 23. Boş depoyla yerde basılı tutan sonsuza dek bekliyor — önem 2 — fizik — GERİ GÖNDERİLDİ (depo dokunuşla sıfırlanınca dry=false kalıyor; s.p=.05, h sabit basılı: 6 sn kıpırdamıyor)

### 24. Dünyanın finali panonun altında kalıyor — önem 2 — arayuz, sanat — AÇIK
- Kanıt: `K/final_t3.png`. Şahmeran'ın yüzü görünür görünmez (0,9 sn) pano geliyor; yüz donuk; ana düğme yok.
- Öneri: 12. bölümde ~3,5 sn'lik an, dokununca geçilir; panoda eksik hedefe götüren düğme.

## Geliştirme fikirleri
- **A. Bölüm başına üç hedef**: bütün kandiller, bütün ateşböcekleri, hiç düşmeden. Listede üç küçük işaret. Var olan her bölüm üç kez oynanır. (arayuz)
- **B. Hayalet**: o bölümdeki en iyi uçuşun soluk izi yanında uçar. Fizik adımı kesin olduğu için kayıt yalnız girdi dizisi, birkaç KB. "Kendimi geçeyim" en ucuz ve en güçlü tekrar nedeni. (arayuz, kayıt biçimi fizik)
- **C. Dipsiz kip**: 12 bölümün parçalarından karılan sonsuz kuyu, alttan yükselen su kovalar, metre rekoru duvarda çizgi olarak durur. Jetpack Joyride'ın asıl motoru budur, oyunda şu an yok. (cevre parçalar, fizik su, arayuz ekran)
