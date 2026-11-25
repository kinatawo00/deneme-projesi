# Sahne: kısa film senaryo editörü (Android)

Telefonda kısa film senaryosu yazmak için sade bir uygulama. Senaryolar düz metin **Fountain** biçiminde yazılır. Uygulama bu metni standart senaryo sayfasına çevirir.

## Özellikler

- **Yaz**: Renklendirmeli düzenleyici. Hızlı ekleme çubuğunda Sahne (İÇ./DIŞ., mekân ve zaman seçimi), Karakter (daha önce kullanılan adlar), parantez, geçiş, not, geri al ve yinele düğmeleri var.
- **Önizle**: A4 ve 12 pt Courier Prime ile gerçek senaryo sayfası. Başlık sayfası, sahne numaraları ve aynı anda konuşma (`^`) desteklenir.
- **Sahneler**: Her sahne bir kart olarak görünür. Kartta uzunluk (1/8 sayfa), tahmini süre, özet ve karakterler yer alır. Sahneler yukarı veya aşağı taşınabilir, silinebilir, özet eklenebilir ve sahneye atlanabilir.
- **Analiz**: Tahmini süre (1 sayfa ≈ 1 dk), hedef süre ilerlemesi, karakterlerin diyalog payı, diyalog/aksiyon dengesi, sahne uzunlukları, mekânlar (çekim planı için) ve iç/dış ile gündüz/gece dağılımı.
- **Dışa aktarım**: PDF (Android yazdırma ekranı üzerinden), `.fountain` dosyası ve paylaşma. `.fountain` ya da `.txt` dosyası içe aktarılabilir.
- **Senaryolar** sekmesi: tüm senaryoların, "kaldığın yer" kartı, yeni senaryo (boş ya da kısa film iskeleti, hedef süreyle), kopyala, yeniden adlandır, sil. Her şey otomatik kaydedilir. Açık ve koyu tema var. İnternet gerekmez.

Türkçe sahne başlıkları (`İÇ.`, `DIŞ.`, `İÇ/DIŞ.`) ve geçişler (`KES:`) tanınır. Dışa aktarılan `.fountain` dosyasında Türkçe başlıkların başına `.` eklenir, böylece Highland, Final Draft, Fade In ve BetterFountain gibi programlar da onları sahne başlığı olarak okur.

## APK nasıl alınır

`android/` ya da `tests/` altında bir değişiklik push edildiğinde **GitHub Actions** APK'yı derler:

1. Depoda **Releases** bölümüne git, en son "Sahne (derleme N)" sürümünü aç ve `Sahne-N.apk` dosyasını telefona indir.
2. Dosyayı aç. Android "bilinmeyen kaynaklardan yükleme" izni isteyebilir.

APK, Actions sekmesindeki çalıştırmanın **Artifacts** kısmında da bulunur (zip içinde).

Bu bir test (debug) imzalı derlemedir. Kişisel kullanım için yeterlidir, ama Play Store'a yüklenecekse ayrı bir imza anahtarı gerekir.

## Yapı

```
android/                        Android projesi (Java + WebView)
  app/src/main/java/.../MainActivity.java   WebView, dosya kaydet/aç, PDF, paylaş
  app/src/main/assets/www/      Uygulamanın kendisi (HTML/CSS/JS)
    fountain.js                 Fountain ayrıştırıcı, sayfalama, istatistik
    app.js                      Arayüz
tests/fountain.test.js          Ayrıştırıcı testleri: node --test tests/fountain.test.js
.github/workflows/android.yml   APK derleme ve Release
```

Arayüzü bilgisayarda denemek için `android/app/src/main/assets/www` klasöründe `python3 -m http.server` çalıştırıp tarayıcıda `index.html`'i açabilirsin.

Yerelde derlemek için Android SDK ve Gradle 8.14 gerekir: `gradle -p android assembleDebug`.

Arayüz, Kissaten tasarım dilini kullanır (kum ve gece laciverti temaları, M PLUS Rounded 1c). Senaryo sayfası standart olarak Courier Prime ile basılır. İki yazı tipi de SIL Open Font License altındadır (`www/fonts/OFL-*.txt`).
