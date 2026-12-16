"""
Meydanda Sert İniş — Ana Blender 4.0+ Prodüksiyon Betiği
Kullanım:
  blender --background --python build_scene.py -- \
      --out-dir ./output \
      --save-blend \
      --render-previews \
      --samples 32 --width 960 --height 540

Tam 720 kare MP4 GPU render (Colab):
  blender --background --python build_scene.py -- \
      --out-dir ./output \
      --render-full \
      --device GPU --samples 64 --width 1920 --height 1080
"""

import argparse
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy

from materials import setup_world_sunset
from env_pendik import build_pendik_environment
from characters import build_all_characters
from animation_cameras import (
    animate_vfx_and_environment,
    animate_characters,
    setup_cameras_and_markers,
    setup_compositor,
)


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    p = argparse.ArgumentParser(description="Meydanda Sert Inis Blender 4.0+ Builder")
    p.add_argument("--out-dir", default=os.path.join(SCRIPT_DIR, "output"))
    p.add_argument("--assets-dir", default="/content/assets")
    p.add_argument("--save-blend", action="store_true")
    p.add_argument("--render-previews", action="store_true")
    p.add_argument("--render-full", action="store_true")
    p.add_argument("--start-frame", type=int, default=1)
    p.add_argument("--end-frame", type=int, default=720)
    p.add_argument("--width", type=int, default=1920)
    p.add_argument("--height", type=int, default=1080)
    p.add_argument("--samples", type=int, default=64)
    p.add_argument("--device", choices=["AUTO", "GPU", "CPU"], default="AUTO")
    p.add_argument("--no-denoise", action="store_true")
    return p.parse_args(argv)


def configure_cycles_and_render(scene, args):
    scene.render.engine = "CYCLES"
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = 720
    scene.render.resolution_x = args.width
    scene.render.resolution_y = args.height
    scene.render.resolution_percentage = 100

    # Motion Blur Shutter: 0.50 (Bölüm 5)
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = 0.50

    # Color Management: AgX, Look: Medium High Contrast (Bölüm 4)
    scene.view_settings.view_transform = "AgX"
    for look_name in ("AgX - Medium High Contrast", "Medium High Contrast"):
        try:
            scene.view_settings.look = look_name
            break
        except TypeError:
            continue

    # Light Paths: Hızlı T4/L4 GPU animasyonu için optimize edilmiş Cycles ışın sınırları
    scene.cycles.max_bounces = 8
    scene.cycles.transmission_bounces = 6
    scene.cycles.volume_bounces = 1
    scene.cycles.volume_step_rate = 8.0
    scene.cycles.volume_max_steps = 16
    scene.render.use_persistent_data = True
    scene.cycles.samples = args.samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.05

    # GPU / CPU seçimi
    use_gpu = False
    if args.device in ("AUTO", "GPU"):
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for compute_type in ("OPTIX", "CUDA", "HIP", "METAL"):
            try:
                prefs.compute_device_type = compute_type
                prefs.get_devices()
                gpu_devs = [d for d in prefs.devices if d.type != "CPU"]
                if gpu_devs:
                    for d in prefs.devices:
                        d.use = (d.type != "CPU")
                    scene.cycles.device = "GPU"
                    use_gpu = True
                    print(f"[Cycles] GPU aktif: {compute_type} ({[d.name for d in gpu_devs]})")
                    break
            except Exception:
                continue
    if not use_gpu:
        scene.cycles.device = "CPU"
        print("[Cycles] GPU bulunamadı, CPU kullanılıyor.")

    # Resmi Blender 4.2 (Colab) OPENIMAGEDENOISE destekler; apt Blender 4.0 OIDN olmadan derlenmiş olabilir
    if args.no_denoise:
        scene.cycles.use_denoising = False
    else:
        scene.cycles.use_denoising = use_gpu
        if use_gpu:
            try:
                scene.cycles.denoiser = "OPENIMAGEDENOISE"
            except Exception:
                pass


def main():
    args = parse_args()
    os.makedirs(args.out_dir, exist_ok=True)

    # Temiz sahne
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    print("[1/5] Günbatımı Nishita gökyüzü ve Cycles ayarları kuruluyor...")
    setup_world_sunset()
    configure_cycles_and_render(scene, args)

    print("[2/5] Pendik Meydanı ortamı oluşturuluyor...")
    env = build_pendik_environment(assets_dir=args.assets_dir)

    print("[3/5] Uzaylı + 1. Genç + 2. Genç karakterleri ve driver'ları kuruluyor...")
    chars = build_all_characters(assets_dir=args.assets_dir)

    print("[4/5] 720 kare animasyon, VFX, 9 kamera ve Compositor kuruluyor...")
    animate_vfx_and_environment(env)
    animate_characters(chars)
    setup_cameras_and_markers(scene)
    setup_compositor(scene)

    if args.save_blend:
        blend_path = os.path.join(args.out_dir, "meydanda_sert_inis.blend")
        bpy.ops.wm.save_as_mainfile(filepath=blend_path)
        print(f"[OK] Blender projesi kaydedildi: {blend_path}")

    if args.render_previews:
        # Her ana sahneden temsili kareler
        preview_frames = [
            (24, "preview_1A_meydan_sakin.png"),
            (54, "preview_1A_carpisma.png"),
            (226, "preview_2B_uzayli_yakin.png"),
            (355, "preview_3A_gencler_giris.png"),
            (465, "preview_4B_taklit.png"),
            (533, "preview_4C_pffft.png"),
            (685, "preview_5B_kapanis.png"),
        ]
        scene.render.image_settings.file_format = "PNG"
        for frame, fname in preview_frames:
            scene.frame_set(frame)
            scene.render.filepath = os.path.join(args.out_dir, fname)
            print(f"[Preview] Kare {frame} render ediliyor -> {fname}")
            bpy.ops.render.render(write_still=True)

    if args.render_full:
        frames_dir = os.path.join(args.out_dir, "frames")
        os.makedirs(frames_dir, exist_ok=True)
        scene.render.image_settings.file_format = "PNG"
        scene.render.image_settings.color_mode = "RGB"
        scene.frame_start = args.start_frame
        scene.frame_end = args.end_frame
        scene.render.filepath = os.path.join(frames_dir, "frame_")
        print(f"[Render] Kare {args.start_frame}-{args.end_frame} render başlıyor -> {frames_dir}")
        bpy.ops.render.render(animation=True)
        print("[OK] Tüm kareler render edildi.")


if __name__ == "__main__":
    main()
