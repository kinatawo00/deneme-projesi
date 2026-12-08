# Dandikfilmler — Reklam filmi v2 "Bir Gece, Bir Şehir"

1 dk 40 sn, 1920×1080, 25 fps. Baki, Yasmin ve Murat Dandik şehirde bir film gecesi geçirir.

- `film.mp4`: bitmiş film.
- `index.html`: filmi oynatan sayfa.
- `film.html`: filmin kendisi. Her kare `__seek(t)` ile deterministik çizilir.
- `chars.js` / `chars.css`: karakterler. Uygulamanın kendi `seatSvg`/`avatar` çizim kodundan dışa aktarıldı; tepki animasyonları da uygulamanın CSS'inden geliyor.
- `img/`: uygulamanın piksel odaları, şehir haritası ve tablolar.
- `audio/music.py`: 80 BPM lo-fi + chiptune müzik (FluidSynth + FluidR3 GM, numpy ile lo-fi işleme).
- `audio/sfx.py`: ses efektleri ve final miks.

## Yeniden üretmek

```
apt-get install fluidsynth fluid-soundfont-gm && pip install mido scipy numpy
python3 audio/music.py && python3 audio/sfx.py        # /tmp/dkf_mix.wav
python3 -m http.server 8125                            # bu klasörde
# film.html?capture sayfasını Playwright ile açıp her kare için __seek(i/25) çağırıp ekran görüntüsü al,
# sonra: ffmpeg -framerate 25 -i f%05d.jpg -i /tmp/dkf_mix.wav -c:v libx264 -crf 20 -c:a aac film.mp4
```
