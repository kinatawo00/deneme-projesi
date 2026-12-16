"""
Meydanda Sert İniş – Bölüm 3: Gece Mesaisi ve Uğurlama
Hızlı Kurgu (50 sn, 1.200 Kare @ 24 fps), Normal Hızlı Hareket, 12 Kamera (1A..5B) & Kuwahara Compositor
- Sahne 1 (1-288, 12s): Zone A (0,0,0) Pendik Dönercisi (Zurna dürüm bazuka, acı sos buhar halkası + iç kapak titremesi)
- Sahne 2 (289-540, 10.5s): Zone B (80,0,0) Mendirek (Sinyal sütunu f345, Halka Gemi inişi, Turkuaz Çekim Huzmesi)
- Sahne 3 (541-828, 12s): Zone B (80,0,0) Bere vedası (3A) + Üçlü Selfie & 600W Beyaz Flaş (f804)
- Sahne 4 (829-1032, 8.5s): Zone B (80,0,0) Yükseliş (4A) + Gemi zınk durur, ince huzme unutulan Ayranı çeker & ışık sıçraması (4B)
- Sahne 5 (1033-1200, 7s): Zone B (80,0,0) Islak ayran izi & kahkaha (5A) + Lambalara yürüyüş, yıldız göz kırpma (f1172) & Fade Out (5B)
"""

import math
import bpy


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
    for bn in (
        "hips", "spine", "neck", "head",
        "upper_arm.L", "forearm.L", "upper_arm.R", "forearm.R",
        "thigh.L", "shin.L", "thigh.R", "shin.R",
    ):
        _kb(rig, bn, f, (0, 0, 0))


def _add_walk_cycle(rig, f_start, f_end, step_frames=10, stride_deg=26.0, arm_swing=18.0):
    f = f_start
    phase = 0
    while f <= f_end:
        sgn = 1.0 if phase % 2 == 0 else -1.0
        _kb(rig, "thigh.L", f, (sgn * stride_deg, 0, 0))
        _kb(rig, "thigh.R", f, (-sgn * stride_deg, 0, 0))
        _kb(rig, "shin.L", f, (max(0.0, -sgn) * 28.0, 0, 0))
        _kb(rig, "shin.R", f, (max(0.0, sgn) * 28.0, 0, 0))
        _kb(rig, "hips", f, (0, sgn * 3.5, 0))
        _kb(rig, "upper_arm.L", f, (-sgn * arm_swing, 0, 0))
        _kb(rig, "upper_arm.R", f, (sgn * arm_swing, 0, 0))
        _kb(rig, "forearm.L", f, (-14.0, 0, 0))
        _kb(rig, "forearm.R", f, (-14.0, 0, 0))
        f += step_frames
        phase += 1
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


def _em_input(mat):
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    return bsdf.inputs["Emission Strength"] if bsdf else next(n for n in mat.node_tree.nodes if n.type == "EMISSION").inputs["Strength"]


def animate_ep3(sets, chars):
    alien = chars["alien"]["rig"]
    beanie = chars["alien"]["beanie"]
    core_em = _em_input(chars["alien"]["core_mat"])
    y1 = chars["youth1"]["rig"]
    y2 = chars["youth2"]["rig"]

    donerci = sets["donerci"]
    md = sets["mendirek"]
    ox = md["ox"]  # 80.0

    # --- Şeffaf iç göz kapağı (Membrane) doğal kırpmalar + Sahne 1C acı sos paniği ---
    for p in ("Membrane_L", "Membrane_R", "Membrane_Panic"):
        _kprop(alien, "head", p, 1, 0.0)
    for bf in (60, 140, 320, 610, 770, 880):
        for side in ("Membrane_L", "Membrane_R"):
            _kprop(alien, "head", side, bf - 2, 0.0)
            _kprop(alien, "head", side, bf, 1.0)
            _kprop(alien, "head", side, bf + 3, 0.0)
    # Acı sos darbesi (f212-255): telaşlı senkron dışı iç kapak titremesi!
    _kprop(alien, "head", "Membrane_Panic", 208, 0.0)
    _kprop(alien, "head", "Membrane_Panic", 214, 0.95)
    _kprop(alien, "head", "Membrane_Panic", 256, 0.0)

    # --- Çekirdek parlaklık animasyonu (f345 sinyal patlaması!) ---
    for f, v in ((1, 6.5), (340, 7.0), (346, 36.0), (385, 22.0), (540, 14.0), (924, 18.0)):
        core_em.default_value = v
        core_em.keyframe_insert("default_value", frame=f)

    # =========================================================================
    # SAHNE 1 (1 - 288, 12.0s): ZONE A (0, 0, 0) — Pendik Ara Sokak Dönercisi
    # =========================================================================
    _reset_pose(alien, 1)
    _reset_pose(y1, 1)
    _reset_pose(y2, 1)
    _kl(alien, 1, (0.0, 0.85, 0.0))
    _kr(alien, 1, (0, 0, 180))  # Tezgâha (+Y) dönük
    _kl(y1, 1, (-1.05, 0.72, 0.0))
    _kr(y1, 1, (0, 0, 165))
    _kl(y2, 1, (1.02, 0.75, 0.0))
    _kr(y2, 1, (0, 0, 195))

    # 1B (85-180): Uzaylı parmak ucunda dürümü bazuka gibi kavrayıp kameraya (-Y) döner!
    durum = donerci["hero_durum"]
    _kl(durum, 1, (0.0, 1.78, 1.045))
    _kl(durum, 96, (0.0, 1.22, 1.02))
    _kr(alien, 108, (0, 0, 180))
    _kr(alien, 128, (0, 0, 0))  # Kameraya döner!
    _kl(durum, 128, (0.0, 0.62, 0.96))
    _kb(alien, "upper_arm.L", 128, (-45, 10, -10))
    _kb(alien, "upper_arm.R", 128, (-45, -10, 10))
    _kb(alien, "forearm.L", 128, (-35, 0, 0))
    _kb(alien, "forearm.R", 128, (-35, 0, 0))
    _kb(alien, "Ear_Flap.L", 132, (0, 16, -24))
    _kb(alien, "Ear_Flap.R", 132, (0, -16, 24))

    # 1C (181-288): İlk lokma (f205) -> acı sos şoku -> sıcak buhar halkası (f218-246) -> 2. hızlı lokma (f260)!
    _kl(durum, 204, (0.0, 0.64, 1.04))
    _kl(durum, 224, (0.0, 0.60, 0.94))
    _kl(durum, 260, (0.0, 0.65, 1.05))
    _kb(alien, "head", 204, (0, 0, 0))
    _kb(alien, "head", 216, (-14, 0, 0))  # Acı sosla baş geri atılır!
    _kb(alien, "head", 260, (8, 0, 0))

    sr = donerci["steam_ring"]
    _ks(sr, 214, 0.001)
    _kl(sr, 218, (0.0, 0.68, 1.11))
    _ks(sr, 218, 0.6)
    _kl(sr, 246, (0.0, 0.15, 1.24))
    _ks(sr, 246, 2.4)
    _ks(sr, 250, 0.001)

    # =========================================================================
    # SAHNE 2 (289 - 540, 10.5s): ZONE B (80, 0, 0) — Mendirekte Sinyal & Gemi İnişi
    # =========================================================================
    _step_loc(alien, 288, (0.0, 0.85, 0.0), 289, (ox, 1.12, 0.18))
    _step_loc(y1, 288, (-1.05, 0.72, 0.0), 289, (ox - 0.95, 1.12, 0.02))
    _step_loc(y2, 288, (1.02, 0.75, 0.0), 289, (ox + 0.95, 1.12, 0.02))
    for r in (alien, y1, y2):
        _reset_pose(r, 289)
        _kr(r, 289, (0, 0, 0))
        _kb(r, "thigh.L", 289, (-72, 0, 0))
        _kb(r, "thigh.R", 289, (-72, 0, 0))
        _kb(r, "shin.L", 289, (72, 0, 0))
        _kb(r, "shin.R", 289, (72, 0, 0))

    # f345: Gökyüzüne ince turkuaz sinyal sütunu fırlar! Üçü birden başını kaldırır!
    sig = md["signal_beam"]
    _ks(sig, 342, (0.001, 0.001, 0.001))
    _ks(sig, 346, (1.2, 1.2, 1.0))
    _ks(sig, 380, (1.0, 1.0, 1.0))
    _ks(sig, 390, (0.001, 0.001, 0.001))
    for r in (alien, y1, y2):
        _kb(r, "head", 344, (0, 0, 0))
        _kb(r, "head", 356, (-34, 0, 0))  # Gökyüzüne bakış!

    # f373-468: Devasa Halka Kurtarma Gemisi bulutlardan inip mendirek üstünde asılı kalır!
    ship = md["ship"]
    _kl(ship, 1, (ox, 2.5, 34.0))
    _kl(ship, 372, (ox, 2.5, 32.0))
    _kl(ship, 462, (ox, 0.6, 9.4))
    _kr(ship, 372, (0, 0, 0))
    _kr(ship, 924, (0, 0, 55))

    # Gemi turkuaz kenar ışığı (0W -> 280W)
    rim_l = md["ship_rim"].data
    rim_l.energy = 0.0
    rim_l.keyframe_insert("energy", frame=380)
    rim_l.energy = 280.0
    rim_l.keyframe_insert("energy", frame=468)
    rim_l.energy = 280.0
    rim_l.keyframe_insert("energy", frame=1010)
    rim_l.energy = 0.0
    rim_l.keyframe_insert("energy", frame=1024)

    # f469-540: Ana turkuaz çekim huzmesi iner + parlayan toz zerreleri yukarı süzülür!
    mbeam = md["main_beam"]
    _ks(mbeam, 468, (0.001, 0.001, 0.001))
    _ks(mbeam, 482, (1.0, 1.0, 1.0))
    _ks(mbeam, 916, (1.0, 1.0, 1.0))
    _ks(mbeam, 924, (0.001, 0.001, 0.001))
    for mi, m in enumerate(md["motes"]):
        p0 = m.location.copy()
        _ks(m, 470, 0.001)
        _ks(m, 484, 1.0)
        _kl(m, 484, p0)
        _kl(m, 916, (p0.x, p0.y, p0.z + 6.5))
        _ks(m, 922, 0.001)

    # =========================================================================
    # SAHNE 3 (541 - 828, 12.0s): Bere Vedası (3A) + Üçlü Selfie & Flaş (3B)
    # =========================================================================
    for r, lx in ((alien, ox), (y1, ox - 0.92), (y2, ox + 0.82)):
        _kl(r, 541, (lx, 0.05, 0.0))
        _reset_pose(r, 541)
    _kr(alien, 541, (0, 0, -45))  # 2. Gence döner
    _kr(y2, 541, (0, 0, 45))      # Uzaylıya döner
    _kr(y1, 541, (0, 0, -25))

    # 3A: Kulaklar hüzünle sarkar, bereyi çıkarır gibi indirir, 2. Genç geri takıp omzuna vurur!
    _kb(alien, "Ear_Flap.L", 555, (0, 0, 46))
    _kb(alien, "Ear_Flap.R", 555, (0, 0, -46))
    b_loc0 = beanie.location.copy()
    _kl(beanie, 560, b_loc0)
    _kl(beanie, 605, (b_loc0.x + 0.14, b_loc0.y - 0.18, b_loc0.z - 0.16))  # Bereyi uzatma!
    _kb(y2, "head", 615, (0, 0, -18))
    _kb(y2, "head", 628, (0, 0, 18))   # Başını iki yana sallar
    _kb(y2, "head", 640, (0, 0, 0))
    _kl(beanie, 650, b_loc0)           # Bereyi tekrar uzaylının başına geçirir!
    _kb(alien, "Ear_Flap.L", 664, (0, 0, 10))
    _kb(alien, "Ear_Flap.R", 664, (0, 0, -10))

    # 3B (685-828): Üçlü Selfie! 1. Genç çömelir, 2. Genç sarılır, Uzaylı dürümü bastırır -> f804 BEYAZ FLAŞ!
    _kl(alien, 695, (ox, 0.0, 0.0))
    _kr(alien, 695, (0, 0, 0))
    _kl(y1, 695, (ox - 0.62, -0.18, -0.22))
    _kr(y1, 695, (0, 0, -12))
    _kb(y1, "upper_arm.R", 710, (-65, 0, -12))  # Telefonu öne uzatır!
    _kl(y2, 695, (ox + 0.62, 0.05, 0.0))
    _kr(y2, 695, (0, 0, 12))

    pd = md["pier_durum"]
    _kl(pd, 695, (ox - 0.08, -0.20, 0.86))
    _kl(pd, 828, (ox - 0.08, -0.20, 0.86))

    # 4.5 Selfie Beyaz Flaş (f804: 600W!)
    fl = md["selfie_flash"].data
    fl.energy = 0.0
    fl.keyframe_insert("energy", frame=802)
    fl.energy = 650.0
    fl.keyframe_insert("energy", frame=804)
    fl.energy = 0.0
    fl.keyframe_insert("energy", frame=807)

    # =========================================================================
    # SAHNE 4 (829 - 1032, 8.5s): Yükseliş (4A) & Unutulan Ayran Hamlesi (4B)
    # =========================================================================
    _kl(y1, 835, (ox - 1.35, -0.55, 0.0))
    _reset_pose(y1, 835)
    _kr(y1, 835, (0, 0, -35))
    _kb(y1, "upper_arm.R", 855, (-125, 0, 0))  # El sallar!
    _kl(y2, 835, (ox + 1.35, -0.55, 0.0))
    _reset_pose(y2, 835)
    _kr(y2, 835, (0, 0, 35))
    _kb(y2, "upper_arm.L", 855, (-125, 0, 0))  # El sallar!

    # Uzaylı huzmede yukarı süzülür (f835 -> f922) dürümüyle birlikte!
    _kl(alien, 835, (ox, 0.0, 0.0))
    _kl(alien, 922, (ox, 0.45, 8.9))
    _kl(pd, 835, (ox - 0.08, -0.20, 0.86))
    _kl(pd, 922, (ox - 0.08, 0.25, 9.76))
    _kb(alien, "upper_arm.L", 845, (-120, 12, 0))  # Beresini tutar / el sallar

    # 4B (925-1032): Gemi yukarı sıçrayacakken ZINK durur (928-940) -> ince huzme Ayranı çeker (945-996) -> ışık sıçraması!
    _kl(ship, 924, (ox, 0.6, 9.4))
    _kl(ship, 934, (ox, 0.6, 11.4))  # Tam gidecekken...
    _kl(ship, 940, (ox + 0.85, 1.42, 9.8))  # ZINK durup ayranın üstüne kayar!
    _kl(ship, 1004, (ox + 0.85, 1.42, 9.8))
    _kl(ship, 1024, (ox + 0.85, 1.42, 48.0))  # Turkuaz ışık şimşeğiyle kayboluş!

    abeam = md["ayran_beam"]
    _ks(abeam, 944, (0.001, 0.001, 0.001))
    _ks(abeam, 950, (1.0, 1.0, 1.0))
    _ks(abeam, 996, (1.0, 1.0, 1.0))
    _ks(abeam, 1002, (0.001, 0.001, 0.001))

    ayran = md["pier_ayran"]
    _kl(ayran, 950, (ox + 0.85, 1.42, 0.68))
    _kr(ayran, 950, (0, 0, 0))
    _kl(ayran, 996, (ox + 0.85, 1.42, 9.6))   # İki saniyede gemiye çekilir!
    _kr(ayran, 996, (14, -12, 180))

    # =========================================================================
    # SAHNE 5 (1033 - 1200, 7.0s): Kahkaha & Yıldızlı Kapanış (Turkuaz Göz Kırpma!)
    # =========================================================================
    _reset_pose(y1, 1033)
    _reset_pose(y2, 1033)
    _kl(y1, 1033, (ox + 0.25, 0.55, 0.0))
    _kr(y1, 1033, (0, 0, -140))  # Islak ayran izine ve birbirlerine bakarlar
    _kl(y2, 1033, (ox + 1.42, 0.55, 0.0))
    _kr(y2, 1033, (0, 0, 140))
    _kb(y2, "head", 1055, (-16, 0, 0))  # Gür kahkaha!
    _kb(y1, "head", 1055, (-8, 0, 0))

    # 5B (1105-1200): İki arkadaş omuz omuza sıcak sokak lambalarına (-X) normal hızla yürür!
    _kl(y1, 1105, (ox + 0.25, -1.10, 0.0))
    _kl(y2, 1105, (ox + 0.25, -1.95, 0.0))
    _kr(y1, 1105, (0, 0, -90))
    _kr(y2, 1105, (0, 0, -90))
    _kl(y1, 1200, (ox - 5.2, -1.10, 0.0))
    _kl(y2, 1200, (ox - 5.2, -1.95, 0.0))
    _add_walk_cycle(y1, 1105, 1196, step_frames=11, stride_deg=26, arm_swing=18)
    _add_walk_cycle(y2, 1105, 1196, step_frames=11, stride_deg=26, arm_swing=18)

    # 4.5 Gökyüzündeki Turkuaz Yıldız Göz Kırpması (f1172)
    wem = _em_input(md["wink_mat"])
    for f, v in ((1, 0.0), (1166, 0.0), (1172, 55.0), (1180, 0.0)):
        wem.default_value = v
        wem.keyframe_insert("default_value", frame=f)


def setup_12_cameras_ep3(scene, sets):
    col = _col("Ep3_Cameras_12")
    ox = sets["mendirek"]["ox"]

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

    # Sahne 1 (Dönerci)
    c1a = mk_c("Cam_1A", 35, 2.8, (0.0, -3.2, 1.55), (0.0, -0.8, 1.48), 1, 84, mk_e("T_1A", (0.0, 2.1, 1.25)))
    c1b = mk_c("Cam_1B", 40, 2.4, (-0.35, -1.65, 1.25), (0.15, -1.45, 1.22), 85, 180, mk_e("T_1B", (0.0, 0.85, 1.05)))
    c1c = mk_c("Cam_1C", 65, 1.8, (0.08, -0.82, 1.16), (0.04, -0.62, 1.15), 181, 288, mk_e("T_1C", (0.0, 0.85, 1.12)))

    # Sahne 2 (Mendirek & Gemi İnişi)
    c2a = mk_c("Cam_2A", 35, 2.8, (ox - 0.5, -2.9, 1.25), (ox + 0.3, -2.9, 1.25), 289, 372, mk_e("T_2A", (ox, 1.1, 1.05)))
    t2b = mk_e("T_2B", (ox, 1.2, 16.0))
    _kl(t2b, 373, (ox, 2.2, 22.0))
    _kl(t2b, 468, (ox, 0.6, 8.8))
    c2b = mk_c("Cam_2B", 24, 5.6, (ox - 5.5, -9.5, 1.4), (ox - 6.8, -11.5, 1.8), 373, 468, t2b)
    c2c = mk_c("Cam_2C", 28, 4.0, (ox - 3.8, -6.8, 1.45), (ox - 3.2, -6.4, 1.55), 469, 540, mk_e("T_2C", (ox, 0.5, 2.4)))

    # Sahne 3 (Bere Vedası & Selfie)
    c3a = mk_c("Cam_3A", 50, 2.0, (ox + 0.45, -2.55, 1.25), (ox + 0.40, -2.15, 1.25), 541, 684, mk_e("T_3A", (ox + 0.35, 0.05, 1.15)))
    c3b = mk_c("Cam_3B", 35, 2.2, (ox, -2.65, 1.15), (ox, -2.35, 1.15), 685, 828, mk_e("T_3B", (ox, 0.0, 1.08)))

    # Sahne 4 (Yükseliş & Ayran Komedisi)
    t4a = mk_e("T_4A", (ox, 0.0, 1.0))
    _kl(t4a, 829, (ox, 0.0, 1.0))
    _kl(t4a, 924, (ox, 0.45, 8.4))
    c4a = mk_c("Cam_4A", 28, 3.5, (ox - 2.6, -5.2, 1.2), (ox - 2.6, -5.2, 1.4), 829, 924, t4a)

    t4b = mk_e("T_4B", (ox + 0.85, 1.42, 1.1))
    _kl(t4b, 925, (ox + 0.85, 1.42, 1.1))
    _kl(t4b, 996, (ox + 0.85, 1.42, 6.2))
    _kl(t4b, 1024, (ox + 0.85, 1.42, 14.0))
    c4b = mk_c("Cam_4B", 32, 2.8, (ox - 0.45, -2.55, 1.35), (ox - 0.95, -4.65, 1.65), 925, 1032, t4b)

    # Sahne 5 (Kahkaha & Yıldızlı Kapanış)
    c5a = mk_c("Cam_5A", 50, 2.2, (ox + 0.85, -2.0, 1.35), (ox + 0.85, -1.75, 1.35), 1033, 1104, mk_e("T_5A", (ox + 0.85, 0.75, 1.25)))
    t5b = mk_e("T_5B", (ox - 1.5, -1.5, 1.2))
    _kl(t5b, 1105, (ox - 1.5, -1.5, 1.2))
    _kl(t5b, 1160, (ox + 8.0, 18.0, 18.0))
    _kl(t5b, 1200, (ox + 12.0, 26.0, 22.0))
    c5b = mk_c("Cam_5B", 28, 5.6, (ox + 3.5, -5.2, 1.85), (ox + 3.5, -5.2, 3.6), 1105, 1200, t5b)

    scene.timeline_markers.clear()
    shots = [
        (1, "1A", c1a), (85, "1B", c1b), (181, "1C", c1c),
        (289, "2A", c2a), (373, "2B", c2b), (469, "2C", c2c),
        (541, "3A", c3a), (685, "3B", c3b),
        (829, "4A", c4a), (925, "4B", c4b),
        (1033, "5A", c5a), (1105, "5B", c5b),
    ]
    for f, n, c in shots:
        m = scene.timeline_markers.new(f"Shot_{n}", frame=f)
        m.camera = c
    scene.camera = c1a


def setup_painterly_compositor_ep3(scene):
    scene.use_nodes = True
    scene.view_layers[0].use_pass_emit = True
    nt = scene.node_tree
    nt.nodes.clear()

    rl = nt.nodes.new("CompositorNodeRLayers")
    comp = nt.nodes.new("CompositorNodeComposite")

    try:
        kuw = nt.nodes.new("CompositorNodeKuwahara")
        kuw.variation = "ANISOTROPIC"
        kuw.inputs["Size"].default_value = 2.0
        nt.links.new(rl.outputs["Image"], kuw.inputs["Image"])
        kmix = nt.nodes.new("CompositorNodeMixRGB")
        kmix.blend_type = "MIX"
        kmix.inputs["Fac"].default_value = 0.25
        nt.links.new(rl.outputs["Image"], kmix.inputs[1])
        nt.links.new(kuw.outputs["Image"], kmix.inputs[2])
        base_out = kmix.outputs["Image"]
    except Exception:
        base_out = rl.outputs["Image"]

    glare = nt.nodes.new("CompositorNodeGlare")
    glare.glare_type = "FOG_GLOW"
    glare.quality = "HIGH"
    glare.mix = 0.0
    glare.threshold = 1.1
    glare.size = 7
    nt.links.new(rl.outputs["Emit"], glare.inputs["Image"])

    add_g = nt.nodes.new("CompositorNodeMixRGB")
    add_g.blend_type = "ADD"
    add_g.inputs["Fac"].default_value = 0.78
    nt.links.new(base_out, add_g.inputs[1])
    nt.links.new(glare.outputs["Image"], add_g.inputs[2])

    cb = nt.nodes.new("CompositorNodeColorBalance")
    cb.correction_method = "OFFSET_POWER_SLOPE"
    cb.offset = (0.0, 0.0, 0.01)
    cb.power = (1.0, 1.0, 1.0)
    cb.slope = (1.02, 1.01, 1.02)
    nt.links.new(add_g.outputs["Image"], cb.inputs["Image"])

    # Final Fade Out (Kare 1184-1200)
    fade = nt.nodes.new("CompositorNodeMixRGB")
    fade.blend_type = "MIX"
    fade.inputs[2].default_value = (0.0, 0.0, 0.0, 1.0)
    nt.links.new(cb.outputs["Image"], fade.inputs[1])
    fade.inputs["Fac"].default_value = 0.0
    fade.inputs["Fac"].keyframe_insert("default_value", frame=1184)
    fade.inputs["Fac"].default_value = 1.0
    fade.inputs["Fac"].keyframe_insert("default_value", frame=1200)

    nt.links.new(fade.outputs["Image"], comp.inputs["Image"])
