# Dipten ekip düzeni

Oyun: dikey, tek parmak, tarayıcıda çalışan 3B oyun (Jetpack Joyride + Flappy Bird). Kahraman kuyunun dibinden yukarı çıkar. Hedef 100 bölüm / 8 dünya; şu an 1. dünya (12 bölüm).

## Kullanıcının verdiği hükümler
- Vasat, güvenli, "yapay zekâ işi" görünen hiçbir şey istemiyor.
- Reddettikleri: kuş/apartman, dalgıç, kurbağa, duvardan duvara kendiliğinden sekme, bestelenmemiş sentez sesler, takılan görüntü, yönlendirememek.
- "İdare eder" dedikleri: fikir ve kuyu ortamı.
- Oyuna "uçuş oyunu" denmez. Depodaki eski oyuna bakılmaz, ondan söz edilmez.
- **Karakter değişiyor** (karar kullanıcıda). `kahraman.js`, `yapim/kurbaga.py`, `model/kurbaga.js` ana oturumda. Kurbağaya emek harcama; yeni karakter aynı arayüze oturacak: `{root, noz, mouth, pose(o)}`.

## Dosya sahipliği (yalnız sahibi yazar; başkasınınki için sahibine mesaj at)
| Ajan | Dosyalar |
|---|---|
| cevre | `prototip/bolumler.js`, `prototip/ortam.js`, `prototip/doku/`, `prototip/model/nesneler.js`, `yapim/kuyu.py`, `yapim/nesneler.py` |
| fizik | `prototip/core.js`, `olcum/bot.js`, `prototip/oyun.js` içinde yalnız girdi bölümü ve adım döngüsü |
| arayuz | `prototip/index.html`, `prototip/oyun.js` (kalanı), `prototip/sahne.js` (çizim, efekt, başarım) |
| deneme | `olcum/dokun.js`, `olcum/oyna.js`, `olcum/brifing.md` ve yeni ölçüm betikleri |
| sanat | `SANAT.md` (yönerge ve renk senaryosu); koda dokunmaz, `cevre` ve `arayuz`e yönerge verir |
| ana oturum | karakter, `ses.js`, `yapim/muzik.py`, git, sayfayı güncelleme |

## Ortak kurallar
- Aynı klasörde çalışılıyor: ortak dosyada tam yazma yok, küçük parça değişikliği (Edit) yap; değiştirmeden hemen önce ilgili yeri yeniden oku. Başkasının değişikliğini geri alma.
- git komutu çalıştırma (durum/fark okumak serbest). Kayıt ana oturumda.
- 4 çekirdek var. Tarayıcı ve Blender işleri sırayla: `flock /tmp/dipten.kilit <komut>`. Tek komut bir dakikayı geçmesin; uzun pişirmeleri arka planda, düşük ölçekle başlat.
- Yarım kalmış koda karşı denememek için: `cp -r prototip $CIKTI/kopya && KOK=$CIKTI/kopya node oyna.js ...`
- Başarım sınırı: kare başına en çok 60 çizim, 130 bin üçgen; gölge haritası, ek geçiş, parlama hesabı yok. Toplam indirme 6 MB altı.
- Oynanış düzlemi x 0..8, y yukarı; kırmızı yalnız öldüren şeylerin rengi. Geometri çarpışma kutusuyla birebir örtüşür.
- Bilmediğini, ölçemediğini, duyamadığını açıkça yaz. Ölçülmeyen bir şeyi "iyi" diye bildirme.
- Dokümanda, kodda model adı geçmez.

## Araçlar
- `cd olcum; CIKTI=<klasör> node oyna.js a 0:.42 2:.5` → çözücü botla o bölümün o anından görüntü (a0.png, a1.png); çizim ve üçgen sayısını basar.
- `node dokun.js 390 844` → gerçek dokunmayla uçtan uca deneme.
- `node bot.js <bölüm> <N>` → çözülebilirlik ve insan gibi hatalı oynayan botun sonucu.
- Python: `/tmp/claude-0/s/577411362005/scratchpad/v/bin/python` (bpy, numpy, scipy, pillow). `KUYU_OUT=<klasör> python kuyu.py <görünüm> <ölçek> <örnek>`.
