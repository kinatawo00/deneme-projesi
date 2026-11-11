# RUTIN.

Günlük haber, hava durumu ve lig tabloları uygulaması (Android).

- **Haberler:** Gündem, Dünya, Spor, Teknoloji & Bilim. TRT Haber, NTV, NTV Spor, AA, BBC Türkçe,
  Webtekno, ShiftDelete, DonanımHaber ve Chip akışlarından canlı çekilir.
- **Hava:** Telefonun konumuna göre anlık durum, 24 saatlik ve 10 günlük tahmin, rüzgâr, nem, UV,
  basınç, görüş, gün doğumu/batımı ve hava kalitesi. İstenirse şehir elle seçilir. Kaynak: Open-Meteo.
- **Ligler:** Süper Lig, Premier League, La Liga, Serie A, Bundesliga, Ligue 1, Şampiyonlar Ligi,
  Avrupa Ligi ve Konferans Ligi için puan durumu, gol krallığı, asist krallığı ve maçlar. Kaynak: ESPN.
- **Trabzonspor:** Tüm kulvarlardaki sıradaki maç ve saati Ligler sekmesinin üstünde, kısa hali haberlerin üstünde.
- **Ayarlar:** Açık / koyu tema (ya da telefona uyma) ve RUTIN. başlığı için yedi yazı tipi seçeneği.
- Sağ üstteki tuş üç sekmeyi birden günceller. Son çekilen veri telefonda saklanır, uygulama onunla açılır.

## APK'yı kurma

Her push'ta GitHub Actions APK'yı derler ve
[Releases](../../releases/tag/apk-latest) sayfasındaki `apk-latest` sürümüne koyar.
Telefonda `rutin.apk` dosyasını indirip aç; Android "bilinmeyen kaynak" izni isterse onayla.
Yeni sürümler eskisinin üzerine kurulur.

## Proje yapısı

- `app/src/main/assets/www/` — arayüzün tamamı (`index.html`, `style.css`, `app.js`)
  - Haber kaynakları `app.js` içindeki `FEEDS`, ligler `LEAGUES` listesindedir.
- `app/src/main/java/.../MainActivity.java` — arayüzü gösteren ince Android kabuğu
  (ağ istekleri, konum, paylaşma, bağlantıyı tarayıcıda açma)
- `keystore/rutin.jks` — APK'ların hep aynı anahtarla imzalanması için depoda tutulan anahtar

Lig verisi ESPN'in belgelenmemiş herkese açık servisinden gelir; servis değişirse `app.js` içindeki
`parseStandings`, `parseLeaders` ve `parseMatches` güncellenmelidir.
