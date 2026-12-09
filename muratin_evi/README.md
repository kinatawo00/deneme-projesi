# Murat'ın Evi — 3B POV Model & Three.js Gezinti

Modern Türk apartman salonunun **Blender 4.x** ile prosedürel PBR dokular, 4 tam duvar + tavan ve zengin oda detaylarıyla modellenmiş 3B sahnesi ve tarayıcıda çalışan **Three.js 1. Şahıs (POV)** gezinti uygulaması.

## Önizlemeler

### 1. Göz Hizası POV Görünümü (4 Duvar + Tavan)
![POV Önizleme](./muratin_evi_pov_preview.png)

### 2. İzometrik Kesit Görünümü
![İzometrik Önizleme](./muratin_evi_iso_preview.png)

## Dosyalar

- **`muratin_evi_pov.glb`** — Tüm PBR dokuları içine gömülü glTF 2.0 binary (Three.js, Unity, Godot, Unreal için hazır)
- **`muratin_evi_pov.blend`** — Blender 4.x proje dosyası
- **`build_muratin_evi_pov.py`** — Tüm dokuları ve 3B mobilyaları üreten Blender Python betiği
- **`muratin_evi_blender_colab.ipynb`** — Google Colab T4 GPU'da tek tıkla çalıştırılabilir notebook
- **`pov_viewer/index.html`** — Tarayıcıda WASD + Fare ile 1. şahıs POV gezinti (Three.js)

## Three.js POV Gezintiyi Çalıştırma

Klasörün içinde basit bir yerel sunucu başlatıp tarayıcıda açabilirsiniz:

```bash
cd muratin_evi
python3 -m http.server 8000
```

Ardından tarayıcıda `http://localhost:8000/pov_viewer/` adresine gidin.

### Kontroller
- **W A S D / Ok Tuşları:** Yürü (**Shift:** Hızlı yürü)
- **Fare:** Etrafa bak (ekrana tıklayınca PointerLock açılır, `ESC` ile bırakılır)
- **C:** Otur / Eğil (koltuk göz hizası)
- **V:** **POV (4 duvar + tavan)** ↔ **İzometrik Kesit** görünümü geçişi
- **L:** Loş akşam modu / Normal ışık
- **M:** Pembe mantar gece lambası aç/kapa
- **T:** Renk değiştiren TV ekran ışığı aç/kapa
