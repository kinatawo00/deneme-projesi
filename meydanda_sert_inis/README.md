# Meydanda Sert İniş — Blender 4.0+ Cycles GPU Prodüksiyon Paketi

**Süre:** 30 Saniye (`24 fps`, `720 kare`, `1920×1080`)  
**Mekân:** Pendik Meydanı, Atlı Heykel önü (günbatımı altın saat + deniz nemi sisi)  
**Temel Kural:** Sahnedeki hiçbir yüzeyde harf, rakam, logo veya sembol bulunmaz.

## Google Colab GPU ile 1080p MP4 Üretimi (Tek Tık)

1. [![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/kinatawo00/deneme-projesi/blob/main/meydanda_sert_inis/meydanda_sert_inis_colab.ipynb)
2. Colab menüsünden **Çalışma Zamanı → Çalışma zamanı türünü değiştir → T4 GPU** (veya L4 / A100) seçin.
3. Tüm hücreleri sırayla çalıştırın (**Runtime → Run all**).
4. Notebook, Blender 4.2 LTS kurar, 720 kareyi **Cycles GPU + AgX + Compositor** ile render eder, 30 saniyelik senkronize sesi (`meydanda_sert_inis_audio.wav`) üretir ve **FFmpeg** ile `meydanda_sert_inis_1080p.mp4` dosyasını indirmenize sunar.

## Dosya Yapısı

- `build_scene.py` — Ana Blender 4.0+ orkestrasyon ve CLI render betiği (`--save-blend`, `--render-previews`, `--render-full`)
- `materials.py` — Bölüm 4 Cycles prosedürel materyalleri (Nishita Sky, Volumetric Haze, SSS Uzaylı Cildi + İs Maskesi, Çatlak Enerji Çekirdeği, Oksitlenmiş Bronz Patina, Islak Granit Parke)
- `env_pendik.py` — Pendik Meydanı, 3 basamaklı yazısız kaide + bronz atlı heykel, 48. karede açılan 2m krater, 4–6 katlı Anadolu Yakası apartmanları, çizgili tenteler, banklar, çınar ağaçları, güvercinler
- `characters.py` — Uzaylı (~1.30m, `Membrane_L/R` senkron dışı şeffaf göz zarı driver'ları, `Ear_Mood`, `Lip_Tremor`, `Preserve Volume`), 1. Genç (telefonlu) ve 2. Genç (taklitçi)
- `animation_cameras.py` — 720 kare animasyon, çarpışma/buhar VFX, 9 kameralı çekim listesi (`Cam_1A`–`Cam_5B`) + Timeline Marker kesmeleri, darbe/el kamerası Noise Modifier'ları ve Bölüm 6 Compositor ağı
- `generate_audio.py` — 24 fps kare zamanlamasına birebir senkronize 30 sn stereo ses tasarımı (ıslık, beton çakılma, taş tıkırtısı, elektrik arkı, araba alarmı, buhar öksürüğü, `bzzzt`, kahkahalar, `pıffft`, uzak vapur düdüğü)
- `meydanda_sert_inis_colab.ipynb` — Google Colab GPU render & MP4 birleştirme defteri
