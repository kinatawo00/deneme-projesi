"""
Meydanda Sert İniş – Bölüm 2 v2: Hızlı Kurgu (45 sn, 1.080 Kare @ 24 fps), Doğal Yürüyüş Döngüsü & 14 Kamera
- Sahne 1 (1-144, 6 sn): Zone A (0,0,0) Pendik Meydanı Hızlı Barışma & Yürüyüş
- Sahne 2 (145-360, 9 sn): Zone B (60,0,0) Pendik Sahil Simit + İlk Isırık & Göz Kırpma + Hızlı Martı Pikesi
- Sahne 3 (361-624, 11 sn): Zone C (-60,0,0) Kahvehane Okey + ŞLAK! (f480) + İnce Belli Çay
- Sahne 4 (625-888, 11 sn): Zone C (-60,0,0) Maç Gerilimi + 1.5s TV Gol (f721-756) + GOL Kutlama (f757+)
- Sahne 5 (889-1080, 8 sn): Zone B (60,0,0) Gece Sahilinde Bereli Kanka Yürüyüşü + Tekir Kedi + Fade Out (1062-1080)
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
    if bname not in rig.pose.bones:
        return
    pb = rig.pose.bones[bname]
    pb.rotation_mode = "XYZ"
    if deg is not None:
        pb.rotation_euler = tuple(math.radians(a) for a in deg)
        pb.keyframe_insert("rotation_euler", frame=f)


def _kprop(rig, bname, prop, f, val):
    if bname not in rig.pose.bones:
        return
    pb = rig.pose.bones[bname]
    pb[prop] = float(val)
    pb.keyframe_insert(f'["{prop}"]', frame=f)


def _reset_pose(rig, f):
    """Tüm eklemleri doğal rahat A-pose nötr duruşuna (0,0,0) döndürür."""
    for bn in (
        "hips", "spine", "neck", "head",
        "upper_arm.L", "forearm.L", "upper_arm.R", "forearm.R",
        "thigh.L", "shin.L", "thigh.R", "shin.R",
    ):
        _kb(rig, bn, f, (0, 0, 0))


def _add_walk_cycle(rig, f_start, f_end, step_frames=10, stride_deg=26.0, arm_swing=18.0, arms_free=True):
    """Normal insan yürüyüş hızında (saniyede ~2.4 adım) gerçek bacak/diz/kol salınımı!"""
    f = f_start
    phase = 0
    while f <= f_end:
        sgn = 1.0 if phase % 2 == 0 else -1.0
        _kb(rig, "thigh.L", f, (sgn * stride_deg, 0, 0))
        _kb(rig, "thigh.R", f, (-sgn * stride_deg, 0, 0))
        _kb(rig, "shin.L", f, (max(0.0, -sgn) * 28.0, 0, 0))
        _kb(rig, "shin.R", f, (max(0.0, sgn) * 28.0, 0, 0))
        _kb(rig, "hips", f, (0, sgn * 3.5, 0))
        if arms_free:
            _kb(rig, "upper_arm.L", f, (-sgn * arm_swing, 0, 0))
            _kb(rig, "upper_arm.R", f, (sgn * arm_swing, 0, 0))
            _kb(rig, "forearm.L", f, (-14.0, 0, 0))
            _kb(rig, "forearm.R", f, (-14.0, 0, 0))
        f += step_frames
        phase += 1
    # Yürüyüş bitiminde bacakları nötre topla
    for bn in ("thigh.L", "thigh.R", "shin.L", "shin.R", "hips"):
        _kb(rig, bn, f_end + 1, (0, 0, 0))


def _step_loc(obj, f_before, loc_a, f_after, loc_b):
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

    # --- Bere görünürlüğü: Sahne 1-4 gizli, Sahne 5 (Kare 889-1080) takılı! ---
    _ks(beanie, 1, 0.001)
    _ks(beanie, 888, 0.001)
    _ks(beanie, 889, (0.145, 0.148, 0.112))
    _ks(beanie, 1080, (0.145, 0.148, 0.112))

    # --- Uzaylı Şeffaf Göz Kapağı (Membrane) doğal kırpmalar + martı paniği ---
    for p in ("Membrane_L", "Membrane_R", "Membrane_Panic"):
        _kprop(alien, "head", p, 1, 0.0)
    # Doğal hızlı göz kırpma anları
    for bf in (45, 195, 252, 435, 580, 680, 930):
        for side in ("Membrane_L", "Membrane_R"):
            _kprop(alien, "head", side, bf - 2, 0.0)
            _kprop(alien, "head", side, bf, 1.0)
            _kprop(alien, "head", side, bf + 3, 0.0)
    # Martı pikesinde (295-325) kısa senkron dışı panik titremesi!
    _kprop(alien, "head", "Membrane_Panic", 292, 0.0)
    _kprop(alien, "head", "Membrane_Panic", 300, 0.85)
    _kprop(alien, "head", "Membrane_Panic", 326, 0.0)

    # --- Çekirdek Emission nabız animasyonu (45 sn zaman çizelgesi) ---
    bsdf_n = next((n for n in core_mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    em = bsdf_n.inputs["Emission Strength"] if bsdf_n else next(n for n in core_mat.node_tree.nodes if n.type == "EMISSION").inputs["Strength"]
    for f, v in (
        (1, 4.0), (55, 8.0), (144, 7.5),
        (230, 7.5), (246, 18.0), (288, 8.5),  # Simit ısırığında neşeli parlama!
        (625, 6.5), (685, 14.0), (720, 19.0), (757, 30.0), (820, 10.0), (1080, 8.0),
    ):
        em.default_value = v
        em.keyframe_insert("default_value", frame=f)

    # =========================================================================
    # SAHNE 1 (1 - 144, 6.0 sn): ZONE A (0, 0, 0) — Hızlı Barışma & Yürüyüş
    # =========================================================================
    _reset_pose(alien, 1)
    _reset_pose(y1, 1)
    _reset_pose(y2, 1)

    _kl(alien, 1, (0.0, -0.75, -0.22))
    _kr(alien, 1, (0, 0, 0))
    _kb(alien, "spine", 1, (22, 0, 0))
    _kb(alien, "Ear_Flap.L", 1, (0, 0, 35))
    _kb(alien, "Ear_Flap.R", 1, (0, 0, -35))

    # 1. Genç sol yanda öne eğilip elini nazikçe uzatır (kol havada değil, öne!)
    _kl(y1, 1, (-1.05, -0.95, -0.15))
    _kr(y1, 1, (0, 0, -55))
    _kb(y1, "spine", 1, (18, 0, 0))
    _kb(y1, "upper_arm.R", 1, (-32, 0, -10))
    _kb(y1, "forearm.R", 1, (-22, 0, 0))

    # 2. Genç sağ yanda dostça yaklaşır
    _kl(y2, 1, (1.15, -1.00, 0.0))
    _kr(y2, 1, (0, 0, 55))
    _kb(y2, "spine", 1, (10, 0, 0))

    # Kare 42-60: Uzaylı çevikçe doğrulur, kulaklar merakla dikilir!
    _kl(alien, 48, (0.0, -0.80, 0.0))
    _kb(alien, "spine", 48, (0, 0, 0))
    _kb(alien, "Ear_Flap.L", 52, (0, 0, -14))
    _kb(alien, "Ear_Flap.R", 52, (0, 0, 14))
    _kl(y1, 56, (-0.82, -1.05, 0.0))
    _kr(y1, 56, (0, 0, 0))
    _reset_pose(y1, 56)
    _kl(y2, 56, (0.82, -1.05, 0.0))
    _kr(y2, 56, (0, 0, 0))
    _reset_pose(y2, 56)

    # Kare 61-144 (3.5 sn): Normal yürüyüş hızında (~1.4 m/sn) birlikte sahile (-Y) yürürler!
    _kl(alien, 144, (0.0, -5.6, 0.0))
    _kl(y1, 144, (-0.85, -5.8, 0.0))
    _kl(y2, 144, (0.85, -5.7, 0.0))
    _add_walk_cycle(alien, 61, 142, step_frames=10, stride_deg=24, arm_swing=18)
    _add_walk_cycle(y1, 61, 142, step_frames=11, stride_deg=26, arm_swing=20)
    _add_walk_cycle(y2, 61, 142, step_frames=11, stride_deg=26, arm_swing=20)

    # =========================================================================
    # SAHNE 2 (145 - 360, 9.0 sn): ZONE B (60, 0, 0) — Simit Arabası + Isırık + Martı
    # =========================================================================
    _step_loc(alien, 144, (0.0, -5.6, 0.0), 145, (bx, 0.05, 0.0))
    _step_loc(y1, 144, (-0.85, -5.8, 0.0), 145, (bx - 1.15, 0.30, 0.0))
    _step_loc(y2, 144, (0.85, -5.7, 0.0), 145, (bx + 1.15, 0.30, 0.0))

    _reset_pose(alien, 145)
    _reset_pose(y1, 145)
    _reset_pose(y2, 145)
    _kr(alien, 145, (0, 0, 0))
    _kr(y1, 145, (0, 0, -22))
    _kr(y2, 145, (0, 0, 22))

    # 2. Genç simidi uzaylıya uzatır (145-204), Uzaylı hemen ısırır (205-288)!
    simit = coast["hero_simit"]
    _ks(simit, 145, 0.72)
    _kl(simit, 145, (bx + 0.72, 0.15, 1.05))
    _kb(y2, "upper_arm.L", 165, (-35, 0, 10))
    _kb(y2, "upper_arm.L", 204, (0, 0, 0))

    _kl(simit, 204, (bx, -0.22, 0.96))
    _kl(simit, 236, (bx, -0.20, 1.01))  # Hızlı ısırık!
    _kb(alien, "upper_arm.L", 205, (-45, 12, -12))
    _kb(alien, "upper_arm.R", 205, (-45, -12, 12))
    _kb(alien, "forearm.L", 205, (-35, 0, 0))
    _kb(alien, "forearm.R", 205, (-35, 0, 0))
    _kb(alien, "head", 220, (0, 22, 0))   # Meraklı baş eğme
    _kb(alien, "head", 242, (-10, 0, 0))  # Mutluluk tepkisi!
    _kb(alien, "Ear_Flap.L", 244, (0, 18, -26))
    _kb(alien, "Ear_Flap.R", 244, (0, -18, 26))

    # Kare 289-360 (3.0 sn): Hızlı Martı Pikesi (296-318), Uzaylı çevik sıçrama!
    gull, gwl, gwr = coast["gull"]
    _kl(gull, 288, (bx + 4.8, 2.5, 4.4))
    _kr(gull, 288, (18, 0, 45))
    _kl(gull, 306, (bx + 0.20, -0.15, 1.28))  # Hızlı pike!
    _kl(gull, 344, (bx - 6.8, 4.5, 5.2))
    _kr(gull, 344, (-15, 0, 120))
    for f in range(290, 344, 4):
        ang = 42 if (f // 4) % 2 == 0 else -28
        _kr(gwl, f, (0, ang, 0))
        _kr(gwr, f, (0, -ang, 0))

    _kl(alien, 300, (bx, 0.05, 0.0))
    _kl(alien, 310, (bx + 0.55, -0.68, 0.24))  # Çevik sıçrama!
    _kl(alien, 322, (bx + 0.45, -0.52, 0.0))
    _kl(simit, 310, (bx + 0.55, -0.82, 0.98))
    _kl(simit, 360, (bx + 0.45, -0.65, 0.88))
    _kb(y1, "upper_arm.R", 306, (-85, 0, 18))  # Martıyı kovalama hareketi
    _kb(y1, "upper_arm.R", 332, (0, 0, 0))

    # =========================================================================
    # SAHNE 3 (361 - 624, 11.0 sn): ZONE C (-60, 0, 0) — Kahvehane Okey & Çay
    # =========================================================================
    _step_loc(alien, 360, (bx + 0.45, -0.52, 0.0), 361, (kx, 0.92, 0.16))
    _step_loc(y1, 360, (bx - 1.15, 0.30, 0.0), 361, (kx - 0.96, 0.0, -0.18))
    _step_loc(y2, 360, (bx + 1.15, 0.30, 0.0), 361, (kx + 0.96, 0.0, -0.18))

    _reset_pose(alien, 361)
    _reset_pose(y1, 361)
    _reset_pose(y2, 361)
    _kr(alien, 361, (0, 0, 0))
    _kr(y1, 361, (0, 0, -90))
    _kr(y2, 361, (0, 0, 90))

    # Masada doğal oturuş (bacaklar kırık, kollar masada rahat)
    for r in (alien, y1, y2):
        _kb(r, "thigh.L", 361, (-75, 0, 0))
        _kb(r, "thigh.R", 361, (-75, 0, 0))
        _kb(r, "shin.L", 361, (75, 0, 0))
        _kb(r, "shin.R", 361, (75, 0, 0))
    _kb(alien, "upper_arm.L", 361, (-28, 0, 0))
    _kb(alien, "upper_arm.R", 361, (-32, 0, 0))

    # Kare 456-480: Hızlı taş kaldırma + ŞLAK! (Kare 480)
    tile = kahve["hero_tile"]
    rack = kahve["alien_rack"]
    _kl(tile, 361, (kx + 0.02, 0.40, 0.835))
    _kl(tile, 466, (kx + 0.02, 0.34, 1.18))  # Çevik kaldırma
    _kl(tile, 480, (kx, -0.05, 0.855))       # ŞLAK!
    _kb(alien, "upper_arm.R", 466, (-92, 0, 8))
    _kb(alien, "upper_arm.R", 480, (-38, 0, 0))

    # ŞLAK! anında 4 okey taşı ve çay kaşığı 4 karelik zıplama!
    for i, bt in enumerate(kahve["bounce_tiles"]):
        p0 = bt.location.copy()
        _kl(bt, 479, p0)
        _kl(bt, 481, (p0.x, p0.y, p0.z + 0.036))
        _kr(bt, 481, (16, -14, i * 35))
        _kl(bt, 484, p0)
        _kr(bt, 484, (0, 0, i * 35))
    sp = kahve["hero_spoon"]
    sp0 = sp.location.copy()
    _kl(sp, 479, sp0)
    _kl(sp, 481, (sp0.x, sp0.y, sp0.z + 0.028))
    _kl(sp, 484, sp0)

    # Istaka hızlıca öne devrilir (484-492)
    _kr(rack, 483, (0, 0, 0))
    _kr(rack, 491, (-78, 0, 0))

    # Kare 529-565: 2. Genç ellerini şaşkınlıkla kaldırıp indirir
    _kb(y2, "upper_arm.L", 528, (0, 0, 0))
    _kb(y2, "upper_arm.R", 528, (0, 0, 0))
    _kb(y2, "upper_arm.L", 538, (-75, 12, 0))
    _kb(y2, "upper_arm.R", 538, (-75, -12, 0))
    _kb(y2, "upper_arm.L", 564, (0, 0, 0))
    _kb(y2, "upper_arm.R", 564, (0, 0, 0))

    # Kare 565-624: Uzaylı gururla ince belli çayı yudumlar (f592)
    tea = kahve["hero_tea"]
    t0 = tea.location.copy()
    _kl(tea, 564, t0)
    _kl(tea, 592, (kx + 0.04, 0.72, 1.15))
    _kl(tea, 620, t0)

    # =========================================================================
    # SAHNE 4 (625 - 888, 11.0 sn): ZONE C (-60, 0, 0) — Maç Gerilimi + TV Gol + Kutlama
    # =========================================================================
    _kr(y1, 625, (0, 0, -25))
    _kr(y2, 625, (0, 0, 25))
    _kb(alien, "spine", 625, (16, 0, 0))
    _kb(y1, "spine", 625, (16, 0, 0))
    _kb(y2, "spine", 625, (16, 0, 0))

    # TV Maç topu + forvet koşusu + ağ kabarması (Kare 721-756, 1.5 sn!)
    ball = kahve["tv_ball"]
    net = kahve["tv_net"]
    striker = kahve["tv_striker"]
    b0 = ball.location.copy()
    s0 = striker.location.copy()
    _kl(striker, 721, s0)
    _kl(striker, 734, (s0.x + 0.16, s0.y, s0.z))
    _kl(ball, 721, b0)
    _kl(ball, 732, (b0.x + 0.18, b0.y, b0.z + 0.04))
    _kl(ball, 744, (kx + 0.58, -4.54, 2.40))  # GOL!
    _ks(net, 742, (0.34, 0.015, 0.34))
    _ks(net, 746, (0.40, 0.09, 0.38))         # Ağ kabarır!
    _ks(net, 756, (0.34, 0.015, 0.34))

    # TV yeşil Area Light + 757 Gol anında +%35 patlama!
    tvl = kahve["tv_light"].data
    tvl.energy = 85.0
    tvl.keyframe_insert("energy", frame=625)
    tvl.energy = 98.0
    tvl.keyframe_insert("energy", frame=720)
    tvl.energy = 140.0
    tvl.keyframe_insert("energy", frame=757)
    tvl.energy = 90.0
    tvl.keyframe_insert("energy", frame=810)

    # Kare 757-888: GOL!! Üçü yerlerinden fırlar (hızlı ve coşkulu!)
    _kl(alien, 756, (kx, 0.92, 0.16))
    _kl(alien, 764, (kx, 0.95, 0.68))  # Zıplama!
    _kl(alien, 800, (kx + 0.12, 0.95, 0.92))
    _kl(alien, 855, (kx, 0.95, 0.45))
    for r in (alien, y1, y2):
        _kb(r, "thigh.L", 764, (0, 0, 0))
        _kb(r, "thigh.R", 764, (0, 0, 0))
        _kb(r, "shin.L", 764, (0, 0, 0))
        _kb(r, "shin.R", 764, (0, 0, 0))
    _kb(alien, "upper_arm.L", 764, (-115, 15, 0))
    _kb(alien, "upper_arm.R", 764, (-115, -15, 0))
    _kl(y1, 764, (kx - 0.72, 0.75, 0.0))
    _kb(y1, "upper_arm.L", 764, (-115, 0, 0))
    _kb(y1, "upper_arm.R", 764, (-115, 0, 0))
    _kb(y1, "upper_arm.L", 830, (-20, 0, 0))
    _kb(y1, "upper_arm.R", 830, (-20, 0, 0))
    _kl(y2, 764, (kx + 0.58, 0.85, 0.0))
    _kb(y2, "upper_arm.L", 764, (-105, 0, 0))
    _kb(y2, "upper_arm.R", 764, (-105, 0, 0))
    _kb(y2, "upper_arm.L", 830, (-20, 0, 0))
    _kb(y2, "upper_arm.R", 830, (-20, 0, 0))

    # Neşeli turkuaz kıvılcımlar (Gol anı 766-812)
    mat_sp = make_painterly_mat("Mat_Goal_Spark", "#5CFDF8", emission_hex="#20F5EC", emission_strength=32.0)
    col_fx = _col("Ep2_VFX")
    for si in range(6):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.032, location=(kx, 0.85, 1.5))
        so = bpy.context.active_object
        so.name = f"Goal_Spark_{si}"
        so.data.materials.append(mat_sp)
        _link(so, col_fx)
        _ks(so, 764, 0.001)
        _kl(so, 768, (kx, 0.82, 1.55))
        _ks(so, 768, 1.25)
        ang = si * (math.tau / 6.0)
        _kl(so, 798, (kx + math.cos(ang) * 0.70, 0.82 + math.sin(ang) * 0.42, 1.90 + 0.25 * (si % 2)))
        _ks(so, 812, 0.001)

    # =========================================================================
    # SAHNE 5 (889 - 1080, 8.0 sn): ZONE B (60, 0, 0) — Gece Sahili Bereli Kanka Yürüyüşü
    # =========================================================================
    _step_loc(alien, 888, (kx, 0.95, 0.45), 889, (bx + 1.4, 0.0, 0.0))
    _step_loc(y1, 888, (kx - 0.72, 0.75, 0.0), 889, (bx + 1.4, -0.78, 0.0))
    _step_loc(y2, 888, (kx + 0.58, 0.85, 0.0), 889, (bx + 1.4, 0.82, 0.0))

    for r in (alien, y1, y2):
        _reset_pose(r, 889)
        _kr(r, 889, (0, 0, 90))

    # Normal yürüyüş hızında (+X boyunca 10.5m / 8s = 1.31 m/sn!) gerçek adım döngüsü!
    _kl(alien, 1080, (bx + 11.8, 0.0, 0.0))
    _kl(y1, 1080, (bx + 11.8, -0.78, 0.0))
    _kl(y2, 1080, (bx + 11.8, 0.82, 0.0))
    _add_walk_cycle(alien, 889, 1076, step_frames=10, stride_deg=24, arm_swing=16)
    _add_walk_cycle(y1, 889, 1076, step_frames=11, stride_deg=26, arm_swing=18)
    _add_walk_cycle(y2, 889, 1076, step_frames=11, stride_deg=26, arm_swing=18)

    # Yarım simit uzaylının elinde
    _step_loc(simit, 888, (bx + 0.45, -0.65, 0.88), 889, (bx + 1.72, -0.15, 0.84))
    _kl(simit, 1080, (bx + 12.12, -0.15, 0.84))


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

    c1a = mk_c("Cam_1A", 35, 2.8, (-0.30, -4.25, 1.30), (-0.10, -3.85, 1.40), 1, 60, mk_e("T_1A", (0.0, -0.85, 0.92)))
    c1b = mk_c("Cam_1B", 28, 4.0, (0.0, -4.6, 1.35), (0.0, -9.2, 1.45), 61, 144, mk_e("T_1B", (0.0, -3.5, 1.15)))

    c2a = mk_c("Cam_2A", 28, 4.5, (bx - 4.0, -3.8, 1.45), (bx - 1.0, -3.6, 1.45), 145, 204, mk_e("T_2A", (bx - 1.4, 0.85, 1.15)))
    c2b = mk_c("Cam_2B", 50, 2.0, (bx + 0.15, -1.62, 1.16), (bx + 0.08, -1.32, 1.16), 205, 288, mk_e("T_2B", (bx, -0.05, 1.12)))
    c2c = mk_c("Cam_2C", 35, 2.8, (bx - 0.8, -3.4, 1.25), (bx + 0.6, -3.4, 1.28), 289, 360, mk_e("T_2C", (bx + 0.25, -0.25, 1.15)))

    c3a = mk_c("Cam_3A", 40, 2.8, (kx + 1.5, -2.5, 1.55), (kx - 1.3, -2.5, 1.55), 361, 456, mk_e("T_3A", (kx, 0.45, 1.10)))
    c3b = mk_c("Cam_3B", 85, 1.8, (kx + 0.35, -1.15, 1.25), (kx + 0.35, -1.10, 1.22), 457, 516, mk_e("T_3B", (kx, 0.02, 0.86)))
    c3c = mk_c("Cam_3C", 40, 2.4, (kx, -2.6, 1.38), (kx + 0.25, -2.5, 1.38), 517, 564, mk_e("T_3C", (kx, 0.15, 1.25)))
    c3d = mk_c("Cam_3D", 65, 2.0, (kx + 0.25, -0.45, 1.22), (kx + 0.18, -0.25, 1.22), 565, 624, mk_e("T_3D", (kx, 0.82, 1.16)))

    c4a = mk_c("Cam_4A", 35, 2.8, (kx, -2.9, 1.15), (kx, -2.2, 1.20), 625, 720, mk_e("T_4A", (kx, 0.45, 1.25)))
    c4b = mk_c("Cam_4B", 50, 2.8, (kx, -1.8, 2.35), (kx, -1.75, 2.38), 721, 756, mk_e("T_4B", (kx, -4.60, 2.35)))
    c4c = mk_c("Cam_4C", 28, 3.5, (kx - 0.5, -2.9, 1.45), (kx + 0.4, -2.7, 1.55), 757, 888, mk_e("T_4C", (kx, 0.85, 1.52)))

    t5a = mk_e("T_5A", (bx + 1.4, 0.0, 1.10))
    _kl(t5a, 889, (bx + 1.4, 0.0, 1.10))
    _kl(t5a, 984, (bx + 6.6, 0.0, 1.10))
    c5a = mk_c("Cam_5A", 35, 2.8, (bx + 4.8, -4.2, 1.55), (bx + 10.2, -4.1, 1.55), 889, 984, t5a)

    t5b = mk_e("T_5B", (bx + 9.5, 0.0, 1.10))
    c5b = mk_c("Cam_5B", 28, 5.6, (bx + 12.2, -3.5, 1.85), (bx + 17.5, -6.5, 4.45), 985, 1080, t5b)

    scene.timeline_markers.clear()
    shots = [
        (1, "1A", c1a), (61, "1B", c1b),
        (145, "2A", c2a), (205, "2B", c2b), (289, "2C", c2c),
        (361, "3A", c3a), (457, "3B", c3b), (517, "3C", c3c), (565, "3D", c3d),
        (625, "4A", c4a), (721, "4B", c4b), (757, "4C", c4c),
        (889, "5A", c5a), (985, "5B", c5b),
    ]
    for f, n, c in shots:
        m = scene.timeline_markers.new(f"Shot_{n}", frame=f)
        m.camera = c
    scene.camera = c1a


def setup_painterly_compositor(scene):
    scene.use_nodes = True
    scene.view_layers[0].use_pass_emit = True
    nt = scene.node_tree
    nt.nodes.clear()

    rl = nt.nodes.new("CompositorNodeRLayers")
    comp = nt.nodes.new("CompositorNodeComposite")

    # Anisotropic Kuwahara (Size: 2, Mix: 0.26)
    try:
        kuw = nt.nodes.new("CompositorNodeKuwahara")
        kuw.variation = "ANISOTROPIC"
        kuw.inputs["Size"].default_value = 2.0
        nt.links.new(rl.outputs["Image"], kuw.inputs["Image"])
        kmix = nt.nodes.new("CompositorNodeMixRGB")
        kmix.blend_type = "MIX"
        kmix.inputs["Fac"].default_value = 0.26
        nt.links.new(rl.outputs["Image"], kmix.inputs[1])
        nt.links.new(kuw.outputs["Image"], kmix.inputs[2])
        base_out = kmix.outputs["Image"]
    except Exception:
        base_out = rl.outputs["Image"]

    # Emit Fog Glow
    glare = nt.nodes.new("CompositorNodeGlare")
    glare.glare_type = "FOG_GLOW"
    glare.quality = "HIGH"
    glare.mix = 0.0
    glare.threshold = 1.15
    glare.size = 7
    nt.links.new(rl.outputs["Emit"], glare.inputs["Image"])

    add_g = nt.nodes.new("CompositorNodeMixRGB")
    add_g.blend_type = "ADD"
    add_g.inputs["Fac"].default_value = 0.72
    nt.links.new(base_out, add_g.inputs[1])
    nt.links.new(glare.outputs["Image"], add_g.inputs[2])

    # Hafif sıcak-soğuk renk dengesi
    cb = nt.nodes.new("CompositorNodeColorBalance")
    cb.correction_method = "OFFSET_POWER_SLOPE"
    cb.offset = (0.0, 0.0, 0.008)
    cb.power = (1.0, 1.0, 1.0)
    cb.slope = (1.03, 1.01, 1.0)
    nt.links.new(add_g.outputs["Image"], cb.inputs["Image"])

    # Final Fade Out (Kare 1062-1080)
    fade = nt.nodes.new("CompositorNodeMixRGB")
    fade.blend_type = "MIX"
    fade.inputs[2].default_value = (0.0, 0.0, 0.0, 1.0)
    nt.links.new(cb.outputs["Image"], fade.inputs[1])
    fade.inputs["Fac"].default_value = 0.0
    fade.inputs["Fac"].keyframe_insert("default_value", frame=1062)
    fade.inputs["Fac"].default_value = 1.0
    fade.inputs["Fac"].keyframe_insert("default_value", frame=1080)

    nt.links.new(fade.outputs["Image"], comp.inputs["Image"])
