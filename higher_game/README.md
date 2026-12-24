# HIGHer v4.5

Dikey tırmanış oyunu: 6 dünya, 96 bölüm ve Sonsuz İrtifa. Dış bağımlılık, görsel dosyası ve ses dosyası yoktur; her şey açılışta kodla üretilir.

- **Oyna:** `www/index.html` dosyasını tarayıcıda aç.
- **Kontrol:** sol / orta / sağ bölgeye dokun, yükselmek için basılı tut. Klavyede ok tuşları ya da A, W, D; `Esc` duraklatır.

## Yapı

| Dosya | İş |
|---|---|
| `www/js/config.js` | Fizik sabitleri, dünyalar, bölüm adları, ekonomi |
| `www/js/levels.js` | Tohumlu bölüm üreteci ve sonsuz mod |
| `www/js/physics.js` | 120 Hz sabit adımlı oyun dünyası |
| `www/js/gl.js`, `art.js`, `models.js`, `shaders.js`, `renderer.js` | WebGL çizim: dokular, 3B modeller, ışık, ışıma |
| `www/js/audio.js` | Üretilen çalgılar, 6 parça, efektler, titreşim |
| `www/js/main.js` | Ekranlar, girdi, kayıt, yaşam döngüsü |

## Araçlar

```sh
node tools/validate_levels.js        # geometri, ekonomi ve 96 bölümde bot uçuşu
node tools/validate_levels.js --fast # bot olmadan
python3 tools/make_icons.py          # uygulama ikonları
BUILD_TOOLS=... ANDROID_JAR=... android/build_apk.sh HIGHer.apk
```

APK betiği ilk çalıştığında `android/higher.keystore` adlı yerel bir imza anahtarı üretir. Anahtar depoya girmez. Yüklü oyunu güncelleyebilmek için aynı anahtarı saklamak gerekir; `KEYSTORE` ve `KEYSTORE_PASS` ile kendi anahtarın da verilebilir.

Yazı tipleri (Forum, Saira Condensed) SIL Open Font License altındadır: `www/css/OFL.txt`.
