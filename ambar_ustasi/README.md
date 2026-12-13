# Ambar Ustası (Godot 4 prototipi)

A320 ve 737 kargo ambarlarında bulk bagaj yükleme simülasyonu. Tasarım dokümanındaki
"oynanabilir prototip" adımının Godot 4 ile yapılmış ilk hâlidir.

## Çalıştırma

1. [Godot 4.7](https://godotengine.org) (standart sürüm, .NET gerekmez) indirin.
2. Godot'da **İçe Aktar** → bu klasördeki `project.godot` dosyasını seçin.
3. **F5** ile oyunu başlatın.

## Oynanış

- Alttaki **bant**tan bir bagajı tutup yukarıdaki ambara sürükleyin, bırakın.
- Bagaja **iki kez dokunun** (ya da **Döndür**, klavyede **R**): 90° döner.
- Boş yeri sürükleyerek ambarlar arasında gezin; üstteki uçak şemasına dokunarak da gidebilirsiniz.
- Üstteki **CG çubuğu**ndaki işaret yeşil alanda kalmalı. Ön ve arka ambar kilolarını
  yükleme talimatına (LIR) yakın tutun.
- Arka ambar ön ambardan çok ağır olursa uçak **kuyruğa oturur**: önce ön ambarı doldurun.
- Bant 3 bagajdan fazlasını tutmaz; 4. bagaj yere düşer (ceza).
- **Kedi kafesi** ısıtmalı bölmeye ve üstüne yük konmadan. **Lityum pilli scooter**
  yüklenmez: banttaki **REDDET** kutusuna atın.
- Her ambarda **Ağları ger**, sonra **Kapıları kapat**. Kalkışta ambar 12° eğilir;
  ağsız ya da gevşek istif kayar.
- Puan: zaman 300 + denge 300 + istif 250 + kurallar 150 = 1000. 850 üstü 3 yıldız.

## Uçuşlar

| Uçuş | Havalimanı | Uçak | Öne çıkan |
| --- | --- | --- | --- |
| 1 · Eğitim | Dalaman | 737-800 | Rampa şefinin ipuçları, standart bagaj |
| 2 · Yaz sezonu | Antalya | A320 | Arka kabin dolu, golf, gitar, kedi kafesi, 5. bölme |
| 3 · Kış | Erzurum | 737-800 | Kayak, çuval fındık, 2,5 m demir boru, köy kolisi |
| 4 · Aktarma | İstanbul | A320 | Zeytinyağı tenekesi, davul, reddedilecek scooter |

## Prototipteki sadeleştirmeler

- Ambar **yandan kesit** olarak 2D fizikle gösterilir; bagajın derinliği yoktur. Bu yüzden
  uçuş başına bagaj sayısı gerçek bir uçuştan azdır.
- CG her bagajla gerçek moment hesabıyla güncellenir. İzin verilen aralık, oynanışın
  anlamlı olması için uçuşun hedef CG'si çevresinde dar bir "loadsheet hedef aralığı"dır.
- Uçak ve ambar ölçüleri (`scripts/game_data.gd`) **yaklaşık** değerlerdir; resmî Airbus
  ve Boeing belgeleriyle doğrulanmalıdır.
- Ekip karakterleri henüz tasarlanmadı; metinlerde roller (rampa şefi, kaptan) geçer.

## Dosyalar

| Dosya | İçerik |
| --- | --- |
| `scripts/game_data.gd` | Uçaklar, ambarlar, bagaj kataloğu, uçuşlar |
| `scripts/game.gd` | Yükleme ekranı: bant, sürükle-bırak, CG, ağlar, kalkış, puan |
| `scripts/bag.gd` | Tek bir bagajın fiziği ve çizimi |
| `scripts/main_menu.gd`, `scripts/results.gd` | Menü ve puan ekranı |
| `scripts/oyun.gd` | Seçili uçuş, yıldız kaydı (autoload `Oyun`) |
| `tests/run_all.sh` | Dört uçuşu test botuyla oynatan otomatik test |

## Telefona aktarma

Godot'da **Proje → Dışa Aktar** ile Android (APK/AAB) veya iOS hedefi ekleyin. Android için
Android SDK ve Godot dışa aktarma şablonları, iOS için macOS ve Xcode gerekir. Proje yatay
ekran ve dokunmatik girdiyle çalışacak şekilde ayarlıdır.

## Test

```sh
sh tests/run_all.sh godot4
```

## Ekran görüntüleri

![Menü](ekran_goruntuleri/1_menu.png)
![Yükleme](ekran_goruntuleri/3_yukleme_a320.png)
![Kalkış](ekran_goruntuleri/4_kalkis.png)
