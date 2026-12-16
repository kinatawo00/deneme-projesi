"""
Meydanda Sert İniş – Bölüm 2: 1.440 Kare Animasyon, 14 Kamera ve Painterly Compositor
- Sahne 1 (1-192): Zone A (0,0,0) Pendik Meydanı Barışma & Yürüyüş
- Sahne 2 (193-504): Zone B (60,0,0) Pendik Sahil Simit + İlk Gülümseme + Martı Krizi
- Sahne 3 (505-888): Zone C (-60,0,0) Kahvehane Okey + ŞLAK! (f675) + İnce Belli Çay
- Sahne 4 (889-1248): Zone C (-60,0,0) Maç Gerilimi + TV Gol (f1033-1068) + Kutlama (f1069+)
- Sahne 5 (1249-1440): Zone B (60,0,0) Gece Sahili Bereli Kanka Yürüyüşü + Tekir Kedi + Fade Out (1428-1440)
- 14 Kamera (Cam_1A..Cam_5B) Timeline Marker otomasyonu
- Compositor: Anisotropic Kuwahara (Size 2, Mix 0.28) + Emit Fog Glow + AgX Color Balance + Fade Out
"""

import math
import bpy
from materials_ep2 import make_painterly_mat


def _col(name):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def _link(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def _kl(o, f, loc):
    o.location = loc
    o.keyframe_insert("location", frame=f)


def _kr(o, f, deg):
    o.rotation_euler = tuple(math.radians(a) for a in deg)
    o.keyframe_insert("rotation_euler", frame=f)


def _ks(o, f, sc):
    o.scale = sc if isinstance(sc, tuple) else (sc, sc, sc)
    o.keyframe_insert("scale", frame=f)


def _kb(rig, bname, f, deg=None):
    pb = rig.pose.bones[bname]
    pb.rotation_mode = "XYZ"
    if deg is not None:
        pb.rotation_euler = tuple(math.radians(a) for a in deg)
        pb.keyframe_insert("rotation_euler", frame=f)


def _step_loc(obj, f_before, loc_a, f_after, loc_b):
    """Mekân geçişlerinde ışınlanma (interpolation CONSTANT) ile temiz kesme."""
    _kl(obj, f_before, loc_a)
    _kl(obj, f_after, loc_b)
    if obj.animation_data and obj.animation_data.action:
        for fc in obj.animation_data.action.fcurves:
            if fc.data_path == "location":
                for kp in fc.keyframe_points:
                    if abs(kp.co.x - f_before) < 0.5:
                        kp.interpolation = "CONSTANT"


def animate_ep2(sets, chars):
    alien = chars["alien"]["rig"]
    beanie = chars["alien"]["beanie"]
    core_mat = chars["alien"]["core_mat"]
    y1 = chars["youth1"]["rig"]
    y2 = chars["youth2"]["rig"]

    coast = sets["coast"]
    kahve = sets["kahve"]
    bx = coast["ox"]  # 60.0
    kx = kahve["ox"]  # -60.0

    # --- Bere görünürlüğü: Sahne 1-4 gizli, Sahne 5 (Kare 1249-1440) takılı! ---
    _ks(beanie, 1, 0.001)
    _ks(beanie, 1248, 0.001)
    _ks(beanie, 1249, (0.145, 0.150, 0.118))
    _ks(beanie, 1440, (0.145, 0.150, 0.118))

    # --- Çekirdek Emission nabız animasyonu ---
    em = next(n for n in core_mat.node_tree.nodes if n.type == "EMISSION").inputs["Strength"]
    for f, v in (
        (1, 3.5), (120, 7.5), (192, 7.0),
        (315, 7.0), (335, 16.0), (396, 8.5),  # Simit ısırığında neşeli parlama!
        (889, 6.0), (960, 14.0), (1020, 18.0), (1069, 28.0), (1140, 10.0), (1440, 7.5)
    ):
        em.default_value = v
        em.keyframe_insert("default_value", frame=f)

    # =========================================================================
    # SAHNE 1 (1 - 192): ZONE A (0, 0, 0) — Barışma ve Meydandan Yürüyüş
    # =========================================================================
    _kl(alien, 1, (0.0, -0.75, -0.35))
    _kr(alien, 1, (0, 0, 0))
    _kb(alien, "spine", 1, (28, 0, 0))
    _kb(alien, "Ear_Flap.L", 1, (0, 0, 42))
    _kb(alien, "Ear_Flap.R", 1, (0, 0, -42))

    # 1. Genç çömelip sağ elini uzatır (Uzaylıyı kapatmayacak şekilde solda!)
    _kl(y1, 1, (-1.10, -1.10, -0.22))
    _kr(y1, 1, (0, 0, -85))
    _kb(y1, "spine", 1, (22, 0, 0))
    _kb(y1, "upper_arm.R", 1, (-65, 0, 0))

    # 2. Genç diğer yandan gelir
    _kl(y2, 1, (1.25, -1.15, 0.0))
    _kr(y2, 1, (0, 0, 80))

    # Kare 85-110: Uzaylı kalkar, kulakları merakla yükselir, 2. Genç omzundan destekler & toz silker
    _kl(alien, 95, (0.0, -0.85, 0.0))
    _kb(alien, "spine", 95, (0, 0, 0))
    _kb(alien, "Ear_Flap.L", 110, (0, 0, -14))
    _kb(alien, "Ear_Flap.R", 110, (0, 0, 14))
    _kl(y1, 108, (-0.85, -1.15, 0.0))
    _kr(y1, 108, (0, 0, 0))
    _kb(y1, "spine", 108, (0, 0, 0))
    _kb(y1, "upper_arm.R", 108, (0, 0, 0))
    _kl(y2, 108, (0.85, -1.15, 0.0))
    _kr(y2, 108, (0, 0, 0))

    # Kare 109-192: Üçü birlikte sahile (-Y) yürür
    _kl(alien, 192, (0.0, -5.2, 0.0))
    _kl(y1, 192, (-0.85, -5.4, 0.0))
    _kl(y2, 192, (0.85, -5.3, 0.0))

    # =========================================================================
    # SAHNE 2 (193 - 504): ZONE B (60, 0, 0) — Pendik Sahil, Simit & Martı Krizi
    # =========================================================================
    _step_loc(alien, 192, (0.0, -5.2, 0.0), 193, (bx, 0.05, 0.0))
    _step_loc(y1, 192, (-0.85, -5.4, 0.0), 193, (bx - 1.15, 0.30, 0.0))
    _step_loc(y2, 192, (0.85, -5.3, 0.0), 193, (bx + 1.15, 0.30, 0.0))

    _kr(alien, 193, (0, 0, 0))
    _kr(y1, 193, (0, 0, -22))
    _kr(y2, 193, (0, 0, 22))

    # 2. Genç simidi uzaylıya verir (245), uzaylı ağız/çene hizasına kaldırır (277-396)
    simit = coast["hero_simit"]
    _ks(simit, 193, 0.72)
    _kl(simit, 193, (bx + 0.75, 0.25, 1.05))
    _kl(simit, 276, (bx, -0.22, 0.96))
    _kl(simit, 315, (bx, -0.20, 1.00))  # Isırık (dev siyah gözler tamamen görünür!)
    _kb(alien, "upper_arm.L", 277, (-75, 18, -12))
    _kb(alien, "upper_arm.R", 277, (-75, -18, 12))
    _kb(alien, "head", 295, (0, 26, 0))   # 30° baş yatırma!
    _kb(alien, "head", 325, (-8, 0, 0))   # Mutluluk tepkisi!
    _kb(alien, "Ear_Flap.L", 328, (0, 22, -26))
    _kb(alien, "Ear_Flap.R", 328, (0, -22, 26))

    # Kare 397-504: Martı pike yapar (405-430), Uzaylı simidi göğsüne bastırıp geriye sıçrar!
    gull, gwl, gwr = coast["gull"]
    _kl(gull, 396, (bx + 4.5, 2.5, 4.8))
    _kr(gull, 396, (18, 0, 45))
    _kl(gull, 418, (bx + 0.25, -0.15, 1.32))  # Simide pike!
    _kl(gull, 465, (bx - 6.5, 4.5, 5.5))
    _kr(gull, 465, (-15, 0, 120))
    for f in range(398, 464, 6):
        ang = 40 if (f // 6) % 2 == 0 else -25
        _kr(gwl, f, (0, ang, 0))
        _kr(gwr, f, (0, -ang, 0))

    # Uzaylı sıçraması & 1. Genç martıyı kovalar, 2. Genç omuz atar
    _kl(alien, 412, (bx, 0.1, 0.0))
    _kl(alien, 424, (bx + 0.55, -0.75, 0.22))
    _kl(alien, 438, (bx + 0.45, -0.55, 0.0))
    _kl(simit, 424, (bx + 0.55, -0.88, 1.05))
    _kl(simit, 504, (bx + 0.45, -0.68, 0.88))
    _kl(y1, 420, (bx - 0.55, -0.25, 0.0))
    _kb(y1, "upper_arm.R", 425, (-135, 0, 20))
    _kb(y1, "upper_arm.R", 455, (0, 0, 0))
    _kl(y2, 455, (bx + 1.05, -0.55, 0.0))
    _kr(y2, 455, (0, 0, 15))

    # =========================================================================
    # SAHNE 3 (505 - 888): ZONE C (-60, 0, 0) — Kahvehanede Okey & İnce Belli Çay
    # =========================================================================
    _step_loc(alien, 504, (bx + 0.45, -0.55, 0.0), 505, (kx, 0.92, 0.16))  # 2 bordo minderde!
    _step_loc(y1, 504, (bx - 0.55, -0.25, 0.0), 505, (kx - 0.96, 0.0, -0.18))
    _step_loc(y2, 504, (bx + 1.05, -0.55, 0.0), 505, (kx + 0.96, 0.0, -0.18))

    _kr(alien, 505, (0, 0, 0))
    _kr(y1, 505, (0, 0, -90))
    _kr(y2, 505, (0, 0, 90))
    _kb(alien, "upper_arm.L", 505, (-25, 0, 0))
    _kb(alien, "upper_arm.R", 505, (-55, 0, 0))

    # Kare 637-675: Uzaylı kırmızı-noktalı taşı kaldırıp ortadaki yığına ŞLAK! vurur!
    tile = kahve["hero_tile"]
    rack = kahve["alien_rack"]
    _kl(tile, 505, (kx + 0.02, 0.40, 0.835))
    _kl(tile, 650, (kx + 0.02, 0.35, 1.18))  # Abartılı kaldırma
    _kl(tile, 675, (kx, -0.05, 0.855))       # ŞLAK!
    _kb(alien, "upper_arm.R", 650, (-125, 0, 10))
    _kb(alien, "upper_arm.R", 675, (-58, 0, 0))

    # 5.5 ŞLAK! anında yakındaki 4 okey taşı ve çay kaşığı 4 karelik zıplama!
    for i, bt in enumerate(kahve["bounce_tiles"]):
        p0 = bt.location.copy()
        _kl(bt, 674, p0)
        _kl(bt, 676, (p0.x, p0.y, p0.z + 0.032))
        _kr(bt, 676, (14, -12, i * 35))
        _kl(bt, 679, p0)
        _kr(bt, 679, (0, 0, i * 35))
    sp = kahve["hero_spoon"]
    sp0 = sp.location.copy()
    _kl(sp, 674, sp0)
    _kl(sp, 676, (sp0.x, sp0.y, sp0.z + 0.025))
    _kl(sp, 679, sp0)

    # Istaka öne devrilir (685)
    _kr(rack, 680, (0, 0, 0))
    _kr(rack, 692, (-78, 0, 0))

    # Kare 721-816: 1. Genç inanamaz, 2. Genç ellerini havaya açar
    _kb(y2, "upper_arm.L", 735, (-120, 20, 0))
    _kb(y2, "upper_arm.R", 735, (-120, -20, 0))
    _kb(y2, "upper_arm.L", 810, (0, 0, 0))
    _kb(y2, "upper_arm.R", 810, (0, 0, 0))

    # Kare 817-888: Uzaylı gururla ince belli çayı kaldırıp yudumlar
    tea = kahve["hero_tea"]
    t0 = tea.location.copy()
    _kl(tea, 816, t0)
    _kl(tea, 845, (kx + 0.04, 0.72, 1.18))
    _kl(tea, 882, t0)

    # =========================================================================
    # SAHNE 4 (889 - 1248): ZONE C (-60, 0, 0) — Maç Gerilimi & Gol Coşkusu
    # =========================================================================
    # Üçü TV'ye (-Y) döner, gerilimle öne eğilir
    _kr(y1, 889, (0, 0, -25))
    _kr(y2, 889, (0, 0, 25))
    _kb(alien, "spine", 889, (16, 0, 0))
    _kb(y1, "spine", 889, (18, 0, 0))
    _kb(y2, "spine", 889, (18, 0, 0))

    # TV Maç topu ve ağ kabarması (Kare 1033-1068)
    ball = kahve["tv_ball"]
    net = kahve["tv_net"]
    b0 = ball.location.copy()
    _kl(ball, 1033, b0)
    _kl(ball, 1054, (kx + 0.58, -4.55, 2.42))  # GOL!
    _ks(net, 1052, (0.32, 0.015, 0.34))
    _ks(net, 1057, (0.38, 0.08, 0.38))         # Ağ kabarır!
    _ks(net, 1068, (0.32, 0.015, 0.34))

    # 5.4 TV yeşil Area Light titremesi + 1069 Gol anında %35 artış!
    tvl = kahve["tv_light"].data
    tvl.energy = 85.0
    tvl.keyframe_insert("energy", frame=889)
    tvl.energy = 95.0
    tvl.keyframe_insert("energy", frame=1032)
    tvl.energy = 135.0  # +%35 gol patlaması!
    tvl.keyframe_insert("energy", frame=1069)
    tvl.energy = 90.0
    tvl.keyframe_insert("energy", frame=1130)

    # Kare 1069-1248: GOL!! Üçü yerlerinden fırlar, 2. Genç uzaylıyı havaya kaldırır!
    _kl(alien, 1068, (kx, 0.92, 0.16))
    _kl(alien, 1078, (kx, 0.95, 0.65))  # Havaya kalkış!
    _kl(alien, 1130, (kx + 0.15, 0.95, 0.95))
    _kl(alien, 1210, (kx, 0.95, 0.55))
    _kb(alien, "upper_arm.L", 1078, (-150, 15, 0))
    _kb(alien, "upper_arm.R", 1078, (-150, -15, 0))
    _kl(y1, 1078, (kx - 0.72, 0.75, 0.0))
    _kb(y1, "upper_arm.L", 1078, (-145, 0, 0))
    _kb(y1, "upper_arm.R", 1078, (-145, 0, 0))
    _kl(y2, 1078, (kx + 0.58, 0.85, 0.0))
    _kb(y2, "upper_arm.L", 1078, (-120, 0, 0))
    _kb(y2, "upper_arm.R", 1078, (-120, 0, 0))

    # Neşeli turkuaz kıvılcımlar (Gol anı 1085-1155)
    mat_sp = make_painterly_mat("Mat_Goal_Spark", "#5CFDF8", emission_hex="#20F5EC", emission_strength=30.0)
    col_fx = _col("Ep2_VFX")
    for si in range(6):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.03, location=(kx, 0.85, 1.5))
        so = bpy.context.active_object
        so.name = f"Goal_Spark_{si}"
        so.data.materials.append(mat_sp)
        _link(so, col_fx)
        _ks(so, 1082, 0.001)
        _kl(so, 1086, (kx, 0.82, 1.55))
        _ks(so, 1086, 1.2)
        ang = si * (math.tau / 6.0)
        _kl(so, 1120, (kx + math.cos(ang) * 0.65, 0.82 + math.sin(ang) * 0.4, 1.85 + 0.25 * (si % 2)))
        _ks(so, 1135, 0.001)

    # =========================================================================
    # SAHNE 5 (1249 - 1440): ZONE B (60, 0, 0) — Gece Sahilinde Bereli Kanka Yürüyüşü
    # =========================================================================
    _step_loc(alien, 1248, (kx, 0.95, 0.55), 1249, (bx + 1.5, 0.0, 0.0))
    _step_loc(y1, 1248, (kx - 0.72, 0.75, 0.0), 1249, (bx + 1.5, -0.78, 0.0))
    _step_loc(y2, 1248, (kx + 0.58, 0.85, 0.0), 1249, (bx + 1.5, 0.82, 0.0))

    # +X yönüne (sahil boyunca) yan yana yürüyüş -> rot Z = +90
    for r in (alien, y1, y2):
        _kr(r, 1249, (0, 0, 90))
        _kb(r, "spine", 1249, (0, 0, 0))
    _kb(alien, "upper_arm.L", 1249, (-25, 0, 0))
    _kb(alien, "upper_arm.R", 1249, (-45, 0, 0))
    _kb(y1, "upper_arm.L", 1249, (-55, 0, -25))  # 1. Gencin kolu uzaylının omzunda!
    _kb(y1, "upper_arm.R", 1249, (0, 0, 0))
    _kb(y2, "upper_arm.L", 1249, (-35, 0, 0))
    _kb(y2, "upper_arm.R", 1249, (-55, 0, 0))

    _kl(alien, 1440, (bx + 9.2, 0.0, 0.0))
    _kl(y1, 1440, (bx + 9.2, -0.78, 0.0))
    _kl(y2, 1440, (bx + 9.2, 0.82, 0.0))

    # Yarım simit uzaylının elinde + 1290'da kediye atılan parça
    _step_loc(simit, 1248, (bx + 0.45, -0.68, 0.88), 1249, (bx + 1.85, -0.15, 0.86))
    _kl(simit, 1440, (bx + 9.55, -0.15, 0.86))


# ---------------------------------------------------------------------------
# 14 KAMERALI ÇEKİM LİSTESİ (Bölüm 4) + TIMELINE MARKER OTOMASYONU
# ---------------------------------------------------------------------------
def setup_14_cameras_ep2(scene, sets):
    col = _col("Ep2_Cameras_14")
    bx = sets["coast"]["ox"]
    kx = sets["kahve"]["ox"]

    def mk_e(name, loc):
        e = bpy.data.objects.new(name, None)
        e.location = loc
        _link(e, col)
        return e

    def mk_c(name, lens, fstop, loc1, loc2, f1, f2, aim_target):
        cd = bpy.data.cameras.new(name)
        cd.lens = lens
        cd.sensor_width = 36.0
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = fstop
        cd.dof.aperture_blades = 7
        cd.dof.focus_object = aim_target
        co = bpy.data.objects.new(name, cd)
        _link(co, col)
        con = co.constraints.new("TRACK_TO")
        con.target = aim_target
        con.track_axis = "TRACK_NEGATIVE_Z"
        con.up_axis = "UP_Y"
        _kl(co, f1, loc1)
        _kl(co, f2, loc2)
        return co

    # 14 Hedef & Kamera
    c1a = mk_c("Cam_1A", 35, 2.8, (-0.35, -4.35, 1.32), (-0.15, -3.95, 1.42), 1, 108, mk_e("T_1A", (0.0, -0.85, 0.92)))
    c1b = mk_c("Cam_1B", 28, 4.0, (0.0, -4.6, 1.35), (0.0, -8.8, 1.45), 109, 192, mk_e("T_1B", (0.0, -3.2, 1.15)))

    c2a = mk_c("Cam_2A", 28, 4.5, (bx - 4.2, -3.8, 1.45), (bx - 1.2, -3.6, 1.45), 193, 276, mk_e("T_2A", (bx - 1.5, 0.9, 1.15)))
    c2b = mk_c("Cam_2B", 50, 2.0, (bx + 0.15, -1.65, 1.18), (bx + 0.08, -1.35, 1.18), 277, 396, mk_e("T_2B", (bx, -0.05, 1.14)))
    c2c = mk_c("Cam_2C", 35, 2.8, (bx - 0.8, -3.4, 1.25), (bx + 0.6, -3.4, 1.28), 397, 504, mk_e("T_2C", (bx + 0.25, -0.25, 1.15)))

    c3a = mk_c("Cam_3A", 40, 2.8, (kx + 1.6, -2.5, 1.55), (kx - 1.4, -2.5, 1.55), 505, 636, mk_e("T_3A", (kx, 0.45, 1.10)))
    c3b = mk_c("Cam_3B", 85, 1.8, (kx + 0.35, -1.15, 1.25), (kx + 0.35, -1.10, 1.22), 637, 720, mk_e("T_3B", (kx, 0.02, 0.86)))
    c3c = mk_c("Cam_3C", 40, 2.4, (kx, -2.6, 1.38), (kx + 0.25, -2.5, 1.38), 721, 816, mk_e("T_3C", (kx, 0.15, 1.25)))
    c3d = mk_c("Cam_3D", 65, 2.0, (kx + 0.25, -0.45, 1.22), (kx + 0.18, -0.25, 1.22), 817, 888, mk_e("T_3D", (kx, 0.82, 1.18)))

    c4a = mk_c("Cam_4A", 35, 2.8, (kx, -2.9, 1.15), (kx, -2.2, 1.20), 889, 1032, mk_e("T_4A", (kx, 0.45, 1.25)))
    c4b = mk_c("Cam_4B", 50, 2.8, (kx, -1.8, 2.35), (kx, -1.75, 2.38), 1033, 1068, mk_e("T_4B", (kx, -4.60, 2.35)))
    c4c = mk_c("Cam_4C", 28, 3.5, (kx - 0.5, -2.9, 1.45), (kx + 0.4, -2.7, 1.55), 1069, 1248, mk_e("T_4C", (kx, 0.85, 1.55)))

    t5a = mk_e("T_5A", (bx + 2.5, 0.0, 1.12))
    _kl(t5a, 1249, (bx + 1.8, 0.0, 1.12))
    _kl(t5a, 1332, (bx + 5.2, 0.0, 1.12))
    c5a = mk_c("Cam_5A", 38, 2.8, (bx + 6.4, -3.6, 1.55), (bx + 9.8, -3.5, 1.55), 1249, 1332, t5a)

    t5b = mk_e("T_5B", (bx + 7.5, 0.0, 1.10))
    c5b = mk_c("Cam_5B", 28, 5.6, (bx + 10.5, -3.5, 1.85), (bx + 15.5, -6.5, 4.45), 1333, 1440, t5b)

    # Timeline Marker kesmeleri
    scene.timeline_markers.clear()
    shots = [
        (1, "1A", c1a), (109, "1B", c1b),
        (193, "2A", c2a), (277, "2B", c2b), (397, "2C", c2c),
        (505, "3A", c3a), (637, "3B", c3b), (721, "3C", c3c), (817, "3D", c3d),
        (889, "4A", c4a), (1033, "4B", c4b), (1069, "4C", c4c),
        (1249, "5A", c5a), (1333, "5B", c5b),
    ]
    for f, n, c in shots:
        m = scene.timeline_markers.new(f"Shot_{n}", frame=f)
        m.camera = c
    scene.camera = c1a


# ---------------------------------------------------------------------------
# PAINTERLY COMPOSITOR (Kuwahara Anisotropic + Emit Glow + AgX + Fade Out)
# ---------------------------------------------------------------------------
def setup_painterly_compositor(scene):
    scene.use_nodes = True
    scene.view_layers[0].use_pass_emit = True
    nt = scene.node_tree
    nt.nodes.clear()

    rl = nt.nodes.new("CompositorNodeRLayers")
    rl.location = (-850, 0)

    # 1. Emit Glow (Çekirdek + sokak lambaları + TV parıltısı)
    glare = nt.nodes.new("CompositorNodeGlare")
    glare.location = (-580, -180)
    glare.glare_type = "FOG_GLOW"
    glare.quality = "HIGH"
    glare.mix = 1.0
    glare.threshold = 1.0
    glare.size = 7

    mix_add = nt.nodes.new("CompositorNodeMixRGB")
    mix_add.location = (-340, 40)
    mix_add.blend_type = "ADD"
    mix_add.use_clamp = False
    mix_add.inputs["Fac"].default_value = 0.65
    emit_out = rl.outputs["Emit"] if "Emit" in rl.outputs else rl.outputs["Image"]
    nt.links.new(emit_out, glare.inputs["Image"])
    nt.links.new(rl.outputs["Image"], mix_add.inputs[1])
    nt.links.new(glare.outputs["Image"], mix_add.inputs[2])

    # 2. 5.1 Anisotropic Kuwahara (El boyaması sinematik doku, Mix 0.28)
    prev_out = mix_add.outputs["Image"]
    try:
        kuw = nt.nodes.new("CompositorNodeKuwahara")
        kuw.location = (-100, -180)
        kuw.variation = "ANISOTROPIC"
        if "Size" in kuw.inputs:
            kuw.inputs["Size"].default_value = 2.0
        else:
            kuw.size = 2
        nt.links.new(prev_out, kuw.inputs["Image"])

        mix_k = nt.nodes.new("CompositorNodeMixRGB")
        mix_k.location = (120, 40)
        mix_k.blend_type = "MIX"
        mix_k.inputs["Fac"].default_value = 0.28
        nt.links.new(prev_out, mix_k.inputs[1])
        nt.links.new(kuw.outputs["Image"], mix_k.inputs[2])
        prev_out = mix_k.outputs["Image"]
    except Exception:
        pass

    # 3. Sıcak-soğuk renk dengesi + doygunluk
    hsv = nt.nodes.new("CompositorNodeHueSat")
    hsv.location = (340, 40)
    hsv.inputs["Saturation"].default_value = 1.08
    nt.links.new(prev_out, hsv.inputs["Image"])

    # 4. Kare 1428 - 1440 yumuşak siyah kararma (Fade Out)
    fade = nt.nodes.new("CompositorNodeMixRGB")
    fade.location = (560, 40)
    fade.blend_type = "MIX"
    fade.inputs[2].default_value = (0.0, 0.0, 0.0, 1.0)
    fade.inputs["Fac"].default_value = 0.0
    fade.inputs["Fac"].keyframe_insert("default_value", frame=1428)
    fade.inputs["Fac"].default_value = 1.0
    fade.inputs["Fac"].keyframe_insert("default_value", frame=1440)
    nt.links.new(hsv.outputs["Image"], fade.inputs[1])

    comp = nt.nodes.new("CompositorNodeComposite")
    comp.location = (780, 40)
    nt.links.new(fade.outputs["Image"], comp.inputs["Image"])
