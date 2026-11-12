# RUTIN.

Günün özeti, haber, hava durumu ve futbol uygulaması (Android).

- **Bugün:** Açılış sayfası. Hava özeti ve yağış uyarısı, bugünün maçları (canlı skor ve gol atanlarla),
  Trabzonspor ve A Milli Takım'ın sıradaki maçı ile son sonucu, dolar / euro / altın / BIST 100 / Bitcoin /
  Ethereum, Evrim Ağacı'ndan günün makalesi, en çok kaynağın verdiği haberler, tarihte bugün ve dil köşesi
  (atasözü, doğru yazım, yabancı söze karşılık). Bölümler Ayarlar'dan gizlenir ve sıralanır.
- **Haberler:** Gündem, Dünya, Spor, Teknoloji & Bilim ve Evrim Ağacı. Aynı olayı anlatan haberler tek
  kartta toplanır ("3 kaynak"). Arama, takip edilen konular, kaydedilenler ve okundu işareti var.
  Kaynaklar Ayarlar'dan tek tek kapatılabilir. "Haberin tamamını oku" haberi uygulama içinde, yalnızca
  metin ve görsellerle açar (bot koruması olan Chip ve ShiftDelete tarayıcıda açılır).
- **Hava:** Telefonun konumuna göre anlık durum, 24 saatlik ve 10 günlük tahmin, rüzgâr, nem, UV,
  basınç, görüş, gün doğumu/batımı ve hava kalitesi. İstenirse şehir elle seçilir.
- **Ligler:** Süper Lig, Avrupa'nın beş büyük ligi, üç UEFA kupası ve Uluslar Ligi için puan durumu,
  gol krallığı, asist krallığı ve maçlar. Maça dokununca goller, kartlar, istatistikler ve ilk 11 açılır.
- **Canlı goller:** Maç oynanırken skorlar yarım dakikada bir yenilenir; uygulama açıkken gol olunca
  ekranda bildirim çıkar.
- **Ayarlar:** Açık / koyu tema, yazı boyutu, Bugün sayfasının bölümleri, haber kaynakları, galeri
  filtresi ve RUTIN. başlığının yazı tipi.
- **Hareketler:** Yana kaydırma komşu sekmeye geçer, liste en üstteyken aşağı çekmek günceller, açık
  pencere aşağı çekilerek kapanır.
- Sağ üstteki tuş her şeyi birden günceller. Son çekilen veri telefonda saklanır, uygulama onunla açılır.

## Veri kaynakları

| Veri | Kaynak |
| --- | --- |
| Haberler | TRT Haber, NTV, NTV Spor, AA, BBC Türkçe, Webtekno, ShiftDelete, DonanımHaber, Chip, Evrim Ağacı (RSS/Atom) |
| Hava | Open-Meteo |
| Futbol | ESPN'in belgelenmemiş herkese açık servisi |
| Piyasalar | Truncgil Finans; ulaşılamazsa Frankfurter (yalnızca dolar ve euro). Kripto: CoinGecko |
| Tarihte bugün | Vikipedi |
| Dil köşesi | Türk Dil Kurumu (atasözleri uygulamanın içindedir) |

## APK'yı kurma

Her push'ta GitHub Actions APK'yı derler ve
[Releases](../../releases/tag/apk-latest) sayfasındaki `apk-latest` sürümüne koyar.
Telefonda `rutin.apk` dosyasını indirip aç; Android "bilinmeyen kaynak" izni isterse onayla.
Yeni sürümler eskisinin üzerine kurulur, ayarlar ve kayıtlar silinmez.

## Proje yapısı

- `app/src/main/assets/www/` — arayüzün tamamı
  - `core.js` ortak araçlar (ağ, saklama, tarih, pencere)
  - `icons.js` ince çizgili ikon seti
  - `news.js` haberler: akış okuma, birleştirme, arama, takip, kayıt, uygulama içi okuma (`FEEDS` kaynak listesi)
  - `weather.js` hava durumu
  - `football.js` ligler, bugünün maçları, takımlar, maç detayı (`LEAGUES`, `TEAMS`)
  - `home.js` Bugün sayfası: bölümler, piyasalar, tarihte bugün, dil köşesi (`HOME_SECTIONS`)
  - `main.js` ayarlar, sekmeler, parmak hareketleri, olaylar
- `app/src/main/java/.../MainActivity.java` — arayüzü gösteren ince Android kabuğu
  (ağ istekleri, konum, paylaşma, bağlantıyı tarayıcıda açma)
- `keystore/rutin.jks` — APK'ların hep aynı anahtarla imzalanması için depoda tutulan anahtar

ESPN servisi değişirse `football.js` içindeki `parseStandings`, `parseLeaders`, `parseMatches`,
`parseSchedule` ve `matchDetailHtml` güncellenmelidir.
