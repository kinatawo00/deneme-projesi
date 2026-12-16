"""
Meydanda Sert İniş – Bölüm 3: Gece Mesaisi ve Uğurlama
Ana Blender 4.2+ Cycles GPU Prodüksiyon Orkestratörü (50 sn, 1.200 kare, 12 kamera, Hunyuan3D-2 organik karakterler)
"""

import argparse
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy

from materials_ep3 import setup_world_night_stars
from sets_ep3 import build_all_sets_ep3
from chars_ep3 import build_all_ep3_characters
from anim_cams_ep3 import animate_ep3, setup_12_cameras_ep3, setup_painterly_compositor_ep3


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--out-dir", default=os.path.join(SCRIPT_DIR, "output"))
    p.add_argument("--assets-dir", default="/content/assets")
    p.add_argument("--save-blend", action="store_true")
    p.add_argument("--render-previews", action="store_true")
    p.add_argument("--width", type=int, default=960)
    p.add_argument("--height", type=int, default=540)
    p.add_argument("--samples", type=int, default=12)
    p.add_argument("--device", choices=["AUTO", "GPU", "CPU"], default="AUTO")
    return p.parse_args(argv)


def configure_render(scene, args):
    scene.render.engine = "CYCLES"
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = 1200
    scene.render.resolution_x = args.width
    scene.render.resolution_y = args.height
    scene.render.resolution_percentage = 100
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = 0.45
    scene.render.use_persistent_data = True

    scene.view_settings.view_transform = "AgX"
    for lk in ("AgX - Medium High Contrast", "Medium High Contrast"):
        try:
            scene.view_settings.look = lk
            break
        except TypeError:
            continue

    scene.cycles.max_bounces = 8
    scene.cycles.transmission_bounces = 6
    scene.cycles.volume_bounces = 1
    scene.cycles.samples = args.samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.04

    use_gpu = False
    if args.device in ("AUTO", "GPU"):
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for ct in ("OPTIX", "CUDA"):
            try:
                prefs.compute_device_type = ct
                prefs.get_devices()
                devs = [d for d in prefs.devices if d.type != "CPU"]
                if devs:
                    for d in prefs.devices:
                        d.use = d.type != "CPU"
                    scene.cycles.device = "GPU"
                    scene.cycles.use_denoising = True
                    scene.cycles.denoiser = "OPENIMAGEDENOISE"
                    use_gpu = True
                    print(f"[Cycles] GPU aktif: {ct} ({[d.name for d in devs]})")
                    break
            except Exception:
                continue
    if not use_gpu:
        scene.cycles.device = "CPU"
        scene.cycles.use_denoising = False


def main():
    args = parse_args()
    os.makedirs(args.out_dir, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    print("[1/5] Yıldızlı kobalt gece dünyası ve Cycles ayarları kuruluyor...")
    setup_world_night_stars()
    configure_render(scene, args)

    print("[2/5] 2 Stilize Gece Mekânı (Pendik Dönercisi & Taş Mendirek + Halka Gemi) kuruluyor...")
    sets = build_all_sets_ep3()

    print(f"[3/5] Organik Hunyuan3D-2 Karakterler ({args.assets_dir}) + Bereli Uzaylı kuruluyor...")
    chars = build_all_ep3_characters(assets_dir=args.assets_dir)

    print("[4/5] 1.200 kare (50 sn) hızlı kurgu, 12 kamera ve Kuwahara Compositor kuruluyor...")
    animate_ep3(sets, chars)
    setup_12_cameras_ep3(scene, sets)
    setup_painterly_compositor_ep3(scene)

    if args.save_blend:
        bp = os.path.join(args.out_dir, "bolum3_gece_mesaisi.blend")
        bpy.ops.wm.save_as_mainfile(filepath=bp)
        print(f"[OK] Saved: {bp}")

    if args.render_previews:
        scene.render.image_settings.file_format = "PNG"
        for f, fn in (
            (55, "ep3_prev_1A_donerci.png"),
            (225, "ep3_prev_1C_aci_sos.png"),
            (465, "ep3_prev_2B_halka_gemi.png"),
            (760, "ep3_prev_3B_selfie.png"),
            (972, "ep3_prev_4B_ayran_huzme.png"),
            (1172, "ep3_prev_5B_yildiz_kapanis.png"),
        ):
            scene.frame_set(f)
            scene.render.filepath = os.path.join(args.out_dir, fn)
            print(f"[Preview] Kare {f} -> {fn}")
            bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
