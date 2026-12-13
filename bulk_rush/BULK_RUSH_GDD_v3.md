# BULK RUSH — Oyun Tasarım Manüeli & Sanat/Kontrol Rehberi (GDD) • Sürüm 3.0

**Airbus A320 ve Boeing 737 Dökme Kargo Ambarları İçin Dikey (Portrait) 3/4 Çapraz Kesit Diorama, Fizik Tabanlı Bagaj Fırlatma, İstif ve Turnaround Yönetimi Oyunu**

| Özellik | Sürüm 3.0 Kilitli Karar | Özellik | Sürüm 3.0 Kilitli Karar |
|---|---|---|---|
| **Tür & Kamera** | **3/4 Çapraz Kesit Diorama** *(Konsept A — 35° Açılı)* | **Ton & Denge** | Gerçek Havacılık Kuralları + Neşeli Kontrollü Kaos |
| **Ekran & Tutuş** | **Dikey (Portrait 9:16)** — Tek Elle Oynanış | **Görsel Stil** | **Güneşli Dokunsal Oyuncak Diorama** *(Good Job! / Mini Motorways / Fall Guys)* |
| **Ana Kontrol** | Tek Yönlü Çapraz Savurma (**Tap / Quick Flick / Hold+Push**) | **Kargo Düzeni** | Tamamen Bulk (Dökme Elle Yükleme) |
| **Hedef Platform** | Mobil (Android / iOS) | **Önerilen Motor** | **Unity (URP)** veya **Godot 4 (Mobile)** *(veya Blender GLB + Three.js)* |

> [!IMPORTANT]
> **Sürüm 2.0 → 3.0 Büyük Dönüşüm (Stil & Kullanım Kontrolü Sonucu):**
> - **Steril Koridor İptal Edildi:** Soğuk, boşlukta yüzen düz gri koridor açısı ve dokusuz kutu hissi tamamen terk edildi.
> - **Konsept A Kilitlendi:** Güneşli apron asfaltı, beyaz uçak gövdesi, kanat/motor/burun iniş takımı ve sıcak altın gün ışığı altında **35° çapraz açılı 3/4 kesit diorama** ana oyun kimliği olarak seçildi.
> - **Çapraz Kameraya Özel Tek El Kontrol:** Sol-alttan kargo kapısına uzanan sarı belt loader'dan `BAY 13 / 12 / 11` içine doğrudan çapraz savurma (`Quick Flick`), akıllı 3D hedef halkalı hassas parabol (`Hold + Push`), tek tık 90° döndürme (`Tap`) ve açık yan kesitte rahat kriz/ağ yönetimi standardize edildi.

---

## GÖRSEL KİMLİK & KONTROL VİTRİNİ (KONSEPT A REFERANSLARI)

![Konsept A — Ana Oyun Ekranı Referansı (9:16 Güneşli Apron 3/4 Çapraz Kesit Diorama)](./art/concept_a_hero.jpg)
![Boeing 737-800 (86 cm Basık Tavan / Skim) vs Airbus A320 (119 cm Yüksek Tavan / 3 Kat + Turuncu Ağ)](./art/b737_vs_a320.jpg)
![Konsept A — 4 Panelli Tek El Mobil Kontrol & Kriz Storyboard'u](./art/control_storyboard.jpg)

---

## BÖLÜM 1 — Oyun Kimliği, Konsept A Kamera Mimarisi ve Tek El Kontrol Sistemi

### 1.1. Kamera ve Uzay Kurgusu ("Konsept A: 3/4 Çapraz Kesit Diorama")
Oyun **9:16 Dikey (Portrait)** formatta oynanır. Kamera, uçağın sol-önünden yaklaşık **35° çapraz ve hafif yüksek** izometrik açıyla bakar.

- **Canlı Dünya Çerçevesi (Apron + Uçak):** Ekranın boşlukları siyah/gri karanlık değil; sarı park çizgileriyle boyanmış sıcak güneşli beton apron, uçağın parlak beyaz gövdesi, kanat kökü, turbofan motoru, burun iniş takımı ve yolcu pencereleriyle doludur.
- **Açık Yan-Üst Kesit (Diorama Ambarı):** Gövdenin ön-yan kargo kesiti temizce açılmıştır. Böylece hem `BAY 13` (arka dip), `BAY 12` (orta), `BAY 11` (kapı önü) yatay akışı hem de 1-2-3 kat dikey istif yüksekliği ve **5 cm kırmızı lazer tavan çizgisi** tek bakışta okunur.
- **Ölçek ve Sıcaklık:** Sarı belt loader'ın yanında duran ve animasyonlu tepki veren (alkışlayan, kaza anında şaşıran) minik stilize ramp işçileri hem uçağın gerçek ölçeğini hissettirir hem de oyuna *Good Job! / Fall Guys* sıcaklığı katar.
- **Kompartıman Geçişi:** Üst şeritteki **FWD / AFT** (Airbus'ta ek olarak **CPT 5**) denge göstergesine tek dokunuşla kamera uçağın gövdesi boyunca pürüzsüz kayarak ön ve arka ambar arasında geçiş yapar.

### 1.2. Konsept A'ya Özel Tek El Kontrol Mimarisi (Tap / Quick Flick / Hold + Push)
Tüm fırlatma aksiyonları **tek başparmakla** ve sol-alttaki sarı belt loader'dan kargo kapısına doğru **doğal ileri/çapraz yönlü** yapılır; geri çekmeli sapan çelişkisi yoktur:

```mermaid
stateDiagram-v2
    [*] --> BanttaBekleme: "Bagaj sarı belt loader ucunda"
    BanttaBekleme --> Dondur90: "Kısa Dokun / Tap (< 0,15 sn)"
    Dondur90 --> BanttaBekleme: "Squash zıplamayla 90° döner (Yeşil kapı hizası)"
    BanttaBekleme --> HizliSkim: "Hızlı Çapraz Savurma / Quick Flick (< 0,18 sn)"
    HizliSkim --> [*]: "Alçak Skim kaydırma + beyaz hız izi & toz efekti"
    BanttaBekleme --> HassasParabol: "Basılı Tut / Hold (>= 0,18 sn)"
    HassasParabol --> HassasAtis: "Parmağı ambar içinde hedefe sürükle ve bırak"
    HassasParabol --> BanttaBekleme: "Parmağı banda geri indir (Güvenli İptal)"
    HassasAtis --> [*]: "Beyaz-amber parabol yayı + parlayan iniş halkası"
```

#### 1) Aktif Bagaj Kontrolleri (Belt Loader Bölgesi)
1. **90° Döndürme (`Tap`):** Bant ucundaki valize veya uzun demire kısa dokunulur. Yük sevimli bir *squash & stretch* zıplamasıyla 90° döner. Uzun demir/kayak borusu kapıdan geçecek mızrak hizasına geldiğinde ambar kapısı içinde **yeşil hizalama köşebentleri** parlar.
2. **Hızlı Çapraz Savurma (`Quick Flick` — < 0,18 sn):** Valizi doğrudan `BAY 13` (sol-yukarı), `BAY 12` (yukarı) veya `BAY 11` (sağ-yukarı) yönüne doğru hızlıca savurma.
   - Doğal olarak **alçak ve seri kaydırma (Skim Shot)** üretir; alüminyum zeminde beyaz hız izi ve sevimli çizgi toz bulutu (comic dust puff) bırakarak valizi dip duvara kaydırır.
   - **Yumuşak Hedef Asisti (±8°):** Duvar dibine veya mevcut istif kenarına yakın savurmaları hafifçe hizalayarak sinir bozucu mikro takılmaları törpüler.
3. **Hassas Parabol & Üst Kat Yerleştirme (`Hold + Push` — ≥ 0,18 sn):** Bagaj üzerinde 0,18 sn basılı tutulduğunda parmağın gösterdiği 3D noktada **parlayan beyaz-amber iniş halkası** ve kesikli **3D parabol yayı** belirir.
   - **Otomatik Kat Çözümü:** Parmağı alt sıradaki valizlerin üzerine getirince iniş halkası otomatik olarak 2. veya 3. kat üstüne tırmanır; 5 cm lazer sınırına çarpıyorsa yay ve temas noktası anlık **kırmızı uyarır**.
   - **Güvenli İptal:** Nişan alırken parmağı tekrar sarı belt loader üzerine geri çekmek atışı iptal eder.

#### 2) Ambar İçi Kriz & Emniyet Etkileşimleri (Açık Kesit Avantajı)
Konsept A'nın 35° açık yan kesiti sayesinde arka sıralardaki tüm bagajlara bile parmakla doğrudan erişilebilir:

| Durum / Nesne | Etkileşim | Hissiyat & Görsel Geri Bildirim |
|---|---|---|
| **Bölüm Ağı (`Swipe-to-Net`)** | Dolu bölümün üst kaburgasında parlayan turuncu ağ kulpunu **aşağı sürükle** | Turuncu ağ "şak!" diye inip o bölümü kilitler; arkadaki istif artık devrilmez. |
| **Yamuk Valiz (`Nudge`)** | Ambar içindeki yamuk veya 5 cm lazerini aşan valizi **dokunup itme** | Değerli turnaround saniyesi harcar; hızlı küçük düzeltmeler için anlık erişim. |
| **Patlayan Çuval Eşyaları** | Zemine saçılan renkli ayakkabı/kıyafetlere **tek tek dokunarak** çuvala toplama | Bilinçli panik & zaman cezası korunur; her dokunuşta eşya yay çizerek çuvala fırlar. |
| **Bebek Arabası Freni** | Kaymaya başlayan turkuaz bebek arabasına **çift dokunma (`Double-Tap`)** | `TAP TAP` halkası yeşile döner, tekerlekler kilitlenir ve metalik klik çalar. |
| **DGR Emniyet Kayışı** | Kırmızı-sarı DGR kutusu dik oturduktan sonra **zemin halkasına sürükleyip bağlama** | Sarı gergi kayışı mekanik sesle kilitlenir. |
| **No-Show Bagaj Çıkarma** | İstif ortasında kırmızı parlayan valizi **kapıdan dışarı (aşağı) sürükleyip atma** | Üstü/önü açılmadan çıkmaz; gerçek son dakika gerilimi yaratır. |

### 1.3. Temel Oyun Döngüsü (Core Loop)
1. **LIR Brifingi:** Uçak tipi, turnaround süresi, hedef bagaj/ağırlık ve özel yük uyarıları hızlı kartta gösterilir.
2. **Bant Akışı & İstif:** Sol-alttaki sarı banttan akan bagajlar `BAY 13 → 12 → 11` sırasıyla örülür; üstteki kavisli `FWD — CG — AFT` ibresi yeşil bölgede tutulur.
3. **Kriz Yönetimi:** Kapıya sıkışan uzun demirler, patlayan çuvallar, çift dokunma isteyen bebek arabaları ve No-Show çıkarımları yönetilir.
4. **Emniyet & Kapanış:** Dolmuş bölümlerin turuncu ağları aşağı çekilir, 5 cm lazer ihlali temizlenir, DGR varsa NOTOC imzalanır ve kargo kapısı kapanır.
5. **Pushback & Değerlendirme:** Sorunsuz kapanışta ramp işçileri sevinir ve uçak pushback yapar; ağır hata veya Tail-Tipping'de eğlenceli animasyonlu ceza raporu çıkar.

---

## BÖLÜM 2 — Uçak Filosu ve Gerçek Kargo Ambarı Mimarisi

Oyundaki tüm uçaklar **tamamen Bulk (dökme elle yükleme)** düzenindedir. Konsept A'nın 3/4 kesit açısında **Boeing 737** ile **Airbus A320** arasındaki mimari fark ilk bakışta hissedilir:

![Boeing 737-800 vs Airbus A320 Görsel ve Oynanış Karşılaştırması](./art/b737_vs_a320.jpg)

### 2.1. Boeing 737 Ailesi (Basık 86 cm Tavan, Dar Kapı, Skim Odaklı)
- **Görsel Kimlik:** Sıcak alüminyum-bej iç paneller, belirgin basık ambar kesiti (en fazla 2 kat standart valiz), sarı-siyah tamponlu daha dar kapı eşiği.
- **Oynanış:** Yüksek yaylar 86 cm tavana çarpar; oyuncu `Quick Flick` ile alçak **Skim Shot** kaydırmalarını ustalaşmak zorundadır. **B737-900ER**'de ön ambar boşken arkaya ağır yük yığmak **Tail-Tipping** krizini tetikler.

| Model | Kompartımanlar (Bulk) | Yaklaşık Yapısal Limitler (kg) | Hacim | Kapı (G × Y) | İç Yükseklik |
|---|---|---|---|---|---|
| **B737-700** | FWD (CPT 1-2) / AFT (CPT 3-4) | FWD: 2.269 / AFT: 3.462 | 25,7 m³ | 121 × 88 cm | ~86 cm |
| **B737-800 / MAX 8** | FWD (CPT 1-2) / AFT (CPT 3-4) | FWD: ~3.479–3.543 / AFT: ~4.444–4.849 | 43,6 m³ | FWD: 121 × 88 cm / AFT: 121 × 78–88 cm | ~86 cm |
| **B737-900ER** | FWD (CPT 1-2) / AFT (CPT 3-4) | FWD: 3.559 / AFT: 5.382 | ~51,7 m³ | FWD: 121 × 88 cm / AFT: 121 × 78–88 cm | ~86 cm |

### 2.2. Airbus A320 Ailesi (Ferah 119 cm Tavan, 3 Kat İstif, Tuzak CPT 5)
- **Görsel Kimlik:** Soğuk çelik-gri iç duvarlar, bariz yüksek ambar hacmi (3 kat tuğla örgüsü), geniş ana kapı.
- **Oynanış:** `Hold + Push` ile 3 katlı dikey istif ve yüksek parabol atışlarına elverişlidir. Ancak kuyruktaki **CPT 5 (Bulk)** bölmesi 95 × 77 cm'lik dar kapısıyla büyük valizleri geri sektiren kritik bir darboğazdır.

| Model | Kompartımanlar (Bulk) | Yapısal Limitler (kg) | Hacim | Kapı (G × Y) | İç Yükseklik |
|---|---|---|---|---|---|
| **A319** | CPT 1 (FWD) / CPT 4 (AFT) / CPT 5 (Bulk) | FWD: 2.268 / AFT: 3.021 / Bulk: 1.497 | ~27,7 m³ | Ana: 181 × 119 cm / Bulk: 95 × 77 cm | 119 cm |
| **A320** | CPT 1 (11-13) / CPT 3 (31-32) / CPT 4 (41-42) / CPT 5 (51-53) | CPT 1: 3.402 / CPT 3: 2.426 / CPT 4: 2.110 / CPT 5: 1.497 | 37,28 m³ | Ana: 182 × 124 cm / Bulk: 95 × 77 cm | 119 cm |
| **A321** | CPT 1-2 (FWD) / CPT 3-4 (AFT) / CPT 5 (Bulk) | CPT 1: 2.202 / CPT 2: 3.468 / AFT: ~4.536 / CPT 5: 1.497 | 46,62 m³ | Ana: 182 × 124 cm / Bulk: 95 × 77 cm | 119 cm |

### 2.3. Ortak Yapısal ve Fiziksel Kurallar
- **5 cm Tavan Boşluğu:** Üst duvardaki parlak kırmızı lazer hattının üstüne taşan valiz kırmızı uyarı verir ve o bölümün turuncu ağı kilitlenmez.
- **Zemin Basınç Limiti (732 kg/m²):** Dar tabanlı çok ağır yükleri tek noktaya destek olmadan yığmak zemin uyarısı verir.
- **Alüminyum Zemin Sürtünmesi:** Parlak sert valizler uzun mesafe kayar (*Skim*); kumaş çantalar ve çuvallar çabuk durur; tekerlekli bebek arabaları frenlenene kadar yuvarlanır.

---

## BÖLÜM 3 — Bagaj Kataloğu, Şekilsiz Yükler ve Kaos Fiziği

### 3.1. Standart Bagaj Sınıfları
| Sınıf | Örnek Yük | Boyut (U × G × Y cm) | Ağırlık | Görsel & Fizik Karakteri |
|---|---|---|---|---|
| **S — Cabin** | Kabin boy çekçek | 55 × 40 × 23 | 7 – 10 kg | Parlak yuvarlak gövde, hafif ve zıplak; tavan altı son boşluklar için ideal. |
| **M — Standard** | Orta boy sert valiz | 68 × 45 × 28 | 14 – 22 kg | İstifin ana tuğlası; temiz duvar örer, alüminyumda akıcı kayar. |
| **L — Oversize** | Büyük boy sert bavul | 80 × 52 × 32 | 23 – 30 kg | Alt kata temel olarak atılmalıdır; üst katta alt sırayı ezer. |
| **H — Heavy Tag** | Koyu gövde + turuncu `HEAVY` bant | 78 × 50 × 34 | 30 – 32 kg | Kısa ağır yay çizer, zemine tok darbe vurur, CG ibresini hızla kaydırır. |
| **F — Soft Duffel** | Spor / Sırt çantası | 65 × 35 × 30 | 9 – 16 kg | Esnek kumaş; boşluklara sıkışır ama üstüne ağır yük binerse kuleyi devirir. |

### 3.2. Şekilsiz ve Özel Yükler ("Baş Belaları")
- **Ağzı Gevşek Çuvallar (15 – 28 kg):** Krem bez dokulu, esnek gövde. Sert çarpınca **patlar**, zemine saçılan renkli oyuncak ayakkabı/kıyafetler **tek tek dokunularak** toplanır.
- **Uzun Demir, Boru ve Kayak Takımları (180 – 280 cm):** Turuncu bağlama bantlı metal boru. Bantta `Tap` ile 90° çevrilip yeşil kapı hizası alınınca mızrak gibi içeri atılır; yatay atılırsa kapıdan seker.
- **Katlanmamış Bebek Arabası (10 – 22 kg):** Canlı turkuaz iskelet, son 45 sn *Gate Delivery*. Üstüne **çift dokunmayla (`Double-Tap`)** fren kilitlenir; üstüne ≥15 kg yük binerse hasar cezası kesilir.
- **Tehlikeli Maddeler — DGR / Lityum Batarya (5 – 25 kg):** Kırmızı-sarı çapraz şeritli teknik kasa. `Hold + Push` ile nazikçe dik bırakılır, zemin halkasına sarı kayış bağlanır ve kapanışta NOTOC onaylanır.

### 3.3. Tuğla Örgüsü ve Domino Devrilmesi
Alt sıradaki iki valizin birleşimine oturan üst valiz **Tuğla Örgüsü Bonusu (Interlock +150)** verir: temas çizgisinde sıcak beyaz-altın parıltı ve tok kilit sesi oluşur. Yumuşak çuval/dar taban üstüne 30 kg `HEAVY` atılırsa 1,5 saniyelik sallanma uyarısının ardından sütun domino gibi devrilir.

---

## BÖLÜM 4 — Ağırlık-Denge (Trim/CG), Emniyet Ağları ve Turnaround Baskısı

- **Canlı Kavisli CG Göstergesi:** Üst ortadaki `FWD — CG — AFT` yay ibresi MAC %18–%32 yeşil bölgesinde tutulmalıdır. Arka ambar aşırı dolarsa uçak gövdesi hafifçe kuyruğa esner (**Tail-Tipping** uyarısı — 5 saniyede FWD'ye ağırlık atılmazsa bölüm kaybedilir).
- **Arkadan Öne `Swipe-to-Net`:** `BAY 13 → 12 → 11` doldukça turuncu ağlar aşağı sürüklenip kilitlenir.
- **3 Fazlı Turnaround & No-Show:** Faz 1 (İlk %40 temel örme) → Faz 2 (%40–%75 çuval/uzun demir/DGR) → Faz 3 (Son 60 sn hızlanan bant + bebek arabaları). İleri seviyelerde kırmızı parlayan **No-Show** bagajı kapıdan dışarı çıkarılmadan kalkış izni verilmez.

---

## BÖLÜM 5 — Kariyer, Modlar, Yükseltmeler, Hava Durumu ve Puanlama

- **Modlar:** 4 kademeli **Vardiya Kariyeri** (bölgesel meydandan uluslararası hub'a A319/B737-700 → A321/B737-900ER) ve global liderlik tablolu **Sonsuz Rush Modu**.
- **Yükseltmeler (Seviye 1–3):** *Kaymaz Ramp Eldiveni* (Heavy menzili + yağmur kontrolü), *Lazer Nişangah* (daha uzun Hold+Push parabol önizlemesi & sekme tahmini), *Turbo Belt Loader* (hız kontrolü), *Hızlı Ağ Kilidi* (yarı sürede ağ/kayış).
- **Hava & Vardiya:** *Yağmurlu Apron* (ıslak parlak yansımalar, %35 daha kaygan zemin, çuvallar kolay patlar) ve *Gece Vardiyası* (sıcak apron projektörleri + fosforlu parlayan 5 cm kırmızı lazer ve DGR etiketleri).
- **Puanlama:** 1–3 Yıldız + Ramp Kredisi; Erken Kapanış, Kusursuz CG, Tuğla Örgüsü bonusları; Çuval (-150), Bebek Arabası (-300), DGR (-500), Gecikme ve Tail-Tipping (anında kayıp) cezaları.

---

## BÖLÜM 6 — Konsept A Sanat Yönetimi ("Sunlit Tactile Toy Aviation"), Ses, HUD ve Üretim Planı

### 6.1. Sanat Yönü Kuralları (Neden Keyifli Görünüyor?)
Konsept A'yı sıradan kutu/CAD görüntülerinden ayıran ve *Apple Arcade* kalitesine taşıyan **5 vazgeçilmez görsel kural**:

1. **Yuvarlatılmış Dokunsal Geometri (Zero Sharp Cubes):** Tüm valizler yumuşak pahlı (beveled) köşelere, kabartma nervürlere, tekerleklere, çekçek saplarına ve renkli etiket/kayış detaylarına sahiptir.
2. **Sıcak Güneşli Dünya + Yumuşak AO Gölgeleri:** Soğuk siyah boşluk yerine sıcak altın gün ışığı (`#FFF2D6`), açık bej-gri güneşli beton apron, sarı park şeritleri ve her nesnenin altında yumuşak temas gölgesi (Ambient Occlusion + Soft PCF Shadow) kullanılır.
3. **3 Katmanlı Renk & Materyal Kontrastı:**
   - **Dış Dünya & Uçak:** Temiz saten beyaz gövde (`#F4F6F8`), sıcak apron betonu (`#D8D2C5`), parlak sarı ekipman (`#F5B700`).
   - **Ambar İçi:** B737 sıcak alüminyum-bej (`#DDD6C9`) / A320 soğuk çelik-gri (`#CED7E0`), koyu yapısal kaburgalar ve net `BAY 13 / 12 / 11` duvar tipografisi.
   - **Bagajlar:** Canlı, doygun ama göz yormayan oyuncak paleti (Kobalt `#2563EB`, Mercan `#EF4444`, Hardal `#F59E0B`, Zeytin `#65A30D`, Koyu Heavy + Turuncu `#FF6B00`, Turkuaz Bebek Arabası `#06B6D4`).
4. **Oyun "Juice" Efektleri:** Çarpma anında 120 ms *squash & stretch* esnemesi, *Skim* atışında çizgi toz bulutu (comic dust puff), tuğla örgüsünde kısa yıldız/kilit parıltısı, kapı çarpmasında kıvılcım ve ramp işçilerinin tepki animasyonları.
5. **Temiz, Neşeli Mobil HUD:** Üstte sol köşede `BULK RUSH` + uçak/süre hapı, ortada kavisli `FWD — CG — AFT` ibresi, sağda `BAGS %` ilerleme çubuğu; altta ince beyaz yuvarlatılmış kuyruk kartı ve tek aksiyon butonu.

### 6.2. Ses Tasarımı ve Haptics
- Sert polikarbonat kayma sesi, yumuşak bez çuval düşüşü ve kumaş yırtılması, uzun demir kapı çınlaması, ağ kilidi metalik "klik", arka planda hafif güneşli apron/APU uğultusu ve neşeli ramp telsiz efektleri.
- Dokunsal geri bildirim: `Tap` döndürmede hafif tık, Heavy inişte tok titreşim, Tuğla Örgüsü ve Ağ Kilidinde keskin onay tiki.

### 6.3. Önerilen Üretim Mimarisi (Konsept A Kalitesine Ulaşmak İçin)
Ham dokusuz web kutuları yerine Konsept A görsel kalitesini gerçek oynanışta yakalamak için iki net üretim yolu önerilir:

| Yol | Motor & Asset Hattı | Avantaj ve Kapsam |
|---|---|---|
| **Yol 1 (Önerilen): Unity (URP) veya Godot 4 (Mobile)** | Blender'da düşük-orta poligon yuvarlatılmış GLB/FBX modeller (B737/A320 gövde kesiti, sarı belt loader, 9 bagaj tipi, 2 mini ramp işçisi) + URP/Godot Soft Shadows + SSAO + PhysX/Jolt 3D | Doğrudan App Store / Google Play kalitesinde 60 FPS ışık, gölge, squash-stretch shader, parçacık toz efekti ve gerçek 3D fizik. |
| **Yol 2: Yüksek Kalite Web Dikey Dilim (Three.js + Rapier3D)** | Three.js + gerçek `PCFSoftShadowMap`, PMREM stüdyo/güneş çevre haritası, Blender veya prosedürel yuvarlatılmış (`RoundedBox`) + kanvas dokulu materyaller, tam apron + uçak gövdesi sahnesi | Kurulumsuz linkle telefondan oynanabilir ama Konsept A kalitesini tutturmak için gerçek ışık/gölge haritası ve yuvarlatılmış modeller şarttır. |
