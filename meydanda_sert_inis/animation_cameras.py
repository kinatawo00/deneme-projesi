"""
Meydanda Sert İniş — Animasyon, VFX, 9 Kameralı Çekim Listesi ve Compositor Modülü
Bölüm 3 (Saniye Saniye Senaryo), Bölüm 5 (Shot List & Kamera Otomasyonu),
Bölüm 6 (Compositor) ve Bölüm 7.4 (Mimik Haritası) direktiflerine birebir uygundur.
"""

import math
import random
import bpy
from mathutils import Vector

from materials import make_simple_pbr, make_smoke_puff_mat


def _get_col(name):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def _link(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def _kf_loc(obj, frame, loc):
    obj.location = loc
    obj.keyframe_insert(data_path="location", frame=frame)


def _kf_rot(obj, frame, rot_deg):
    obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    obj.keyframe_insert(data_path="rotation_euler", frame=frame)


def _kf_scale(obj, frame, sc):
    obj.scale = sc if isinstance(sc, tuple) else (sc, sc, sc)
    obj.keyframe_insert(data_path="scale", frame=frame)


def _kf_bone(rig, bone_name, frame, rot_deg=None, loc=None):
    pb = rig.pose.bones[bone_name]
    pb.rotation_mode = "XYZ"
    if rot_deg is not None:
        pb.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        pb.keyframe_insert(data_path="rotation_euler", frame=frame)
    if loc is not None:
        pb.location = loc
        pb.keyframe_insert(data_path="location", frame=frame)


def _kf_prop(rig, prop_name, frame, value):
    pb = rig.pose.bones["head"]
    pb[prop_name] = float(value)
    pb.keyframe_insert(data_path=f'["{prop_name}"]', frame=frame)


def _kf_sk(head_mesh, sk_name, frame, value):
    kb = head_mesh.data.shape_keys.key_blocks[sk_name]
    kb.value = float(value)
    kb.keyframe_insert(data_path="value", frame=frame)


def _add_noise_mod(action, data_path, index, scale, strength, depth=2, offset=0.0, frame_start=None, frame_end=None, blend_in=0.0, blend_out=0.0):
    if action is None:
        return
    for fc in action.fcurves:
        if fc.data_path == data_path and fc.array_index == index:
            m = fc.modifiers.new(type="NOISE")
            m.scale = scale
            m.strength = strength
            m.depth = depth
            m.offset = offset
            if frame_start is not None and frame_end is not None:
                m.use_restricted_range = True
                m.frame_start = frame_start
                m.frame_end = frame_end
                m.blend_in = blend_in
                m.blend_out = blend_out
            return m


# ---------------------------------------------------------------------------
# 1. VFX: Meteor İnişi, Krater, Elektrik Arkları, Duman/Buhar, Ağaçlar, Güvercinler
# ---------------------------------------------------------------------------
def animate_vfx_and_environment(env):
    col = _get_col("VFX_Effects")

    # Krater: Kare 1-47 yer altında/gizli, Kare 48'de anında açılır
    crater = env["crater_root"]
    _kf_loc(crater, 1, (0, 0, -1.5))
    _kf_loc(crater, 47, (0, 0, -1.5))
    _kf_loc(crater, 48, (0, 0, 0.0))
    _kf_scale(crater, 47, 0.01)
    _kf_scale(crater, 48, 1.0)

    # Gökyüzünden çapraz düşen parlak turkuaz-turuncu çizgi (Kare 36 -> 48)
    mat_meteor = make_simple_pbr("Mat_VFX_Meteor", "#BDFDF9", roughness=0.1, emission_hex="#0FD9D0", emission_strength=35.0)
    mat_trail = make_simple_pbr("Mat_VFX_Trail", "#E07A3C", roughness=0.4, emission_hex="#FF8C42", emission_strength=14.0)
    mat_arc = make_simple_pbr("Mat_VFX_Arc", "#7DFDF8", roughness=0.1, emission_hex="#20F5EC", emission_strength=28.0)
    mat_dust = make_smoke_puff_mat("Mat_Impact_Dust", "#C9B9A6", 0.16)
    mat_steam = make_smoke_puff_mat("Mat_Alien_Steam", "#D0D4D8", 0.35)
    mat_debris = make_simple_pbr("Mat_Flying_Stone", "#6B6761", roughness=0.82)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.22, location=(14, -4, 18))
    meteor = bpy.context.active_object
    meteor.name = "VFX_Meteor_Core"
    meteor.data.materials.append(mat_meteor)
    _link(meteor, col)
    _kf_scale(meteor, 1, 0.001)
    _kf_scale(meteor, 35, 0.001)
    _kf_loc(meteor, 36, (11.5, -2.5, 16.5))
    _kf_scale(meteor, 36, (1.0, 1.0, 2.2))
    _kf_loc(meteor, 48, (0.0, 0.0, 0.15))
    _kf_scale(meteor, 48, (2.2, 2.2, 1.2))
    _kf_scale(meteor, 50, 0.001)

    # İyonize duman/kuyruk konisi
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.35, radius2=0.04, depth=4.5, location=(12, -2.5, 18))
    trail = bpy.context.active_object
    trail.name = "VFX_Meteor_Trail"
    trail.data.materials.append(mat_trail)
    trail.rotation_euler = (math.radians(-12), math.radians(-36), 0)
    _link(trail, col)
    _kf_scale(trail, 35, 0.001)
    _kf_loc(trail, 36, (13.0, -2.8, 18.2))
    _kf_scale(trail, 36, 1.0)
    _kf_loc(trail, 48, (1.5, -0.3, 2.0))
    _kf_scale(trail, 48, 1.2)
    _kf_scale(trail, 53, 0.001)

    # Çarpma toz halkası (Kare 48 -> 115)
    bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=0.35, location=(0, 0, 0.28))
    ring = bpy.context.active_object
    ring.name = "VFX_Dust_Ring"
    ring.data.materials.append(mat_dust)
    _link(ring, col)
    _kf_scale(ring, 47, 0.001)
    _kf_scale(ring, 48, (0.6, 0.6, 0.5))
    _kf_scale(ring, 68, (3.2, 3.2, 1.1))
    _kf_scale(ring, 115, (5.0, 5.0, 0.02))

    # Kraterden tüten sürekli ince duman bulutu (Kare 48 -> 720)
    for i in range(4):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.45, location=(0.25 * (i - 1.5), -0.1 * i, 0.35))
        sm = bpy.context.active_object
        sm.name = f"VFX_Crater_Smoke_{i}"
        sm.data.materials.append(mat_dust)
        _link(sm, col)
        _kf_scale(sm, 47, 0.001)
        _kf_scale(sm, 52, (1.0, 1.0, 0.8))
        _kf_loc(sm, 52, (0.25 * (i - 1.5), -0.15, 0.35))
        _kf_loc(sm, 260, (0.35 * (i - 1.5), -0.25, 1.05))
        _kf_scale(sm, 300, (0.85, 0.85, 0.65))
        _kf_scale(sm, 720, (0.45, 0.45, 0.35))

    # Fırlayan kırık parke taşları (Kare 48 -> 88)
    rng = random.Random(2026)
    for i in range(18):
        ang = (i / 18.0) * math.tau + rng.uniform(-0.15, 0.15)
        dist = rng.uniform(1.6, 3.8)
        peak_z = rng.uniform(0.9, 2.4)
        bpy.ops.mesh.primitive_cube_add(size=rng.uniform(0.08, 0.16), location=(0, 0, -0.5))
        st = bpy.context.active_object
        st.name = f"VFX_Debris_{i:02d}"
        st.data.materials.append(mat_debris)
        _link(st, col)
        _kf_loc(st, 47, (0, 0, -0.5))
        _kf_loc(st, 48, (math.cos(ang) * 0.3, math.sin(ang) * 0.3, 0.15))
        _kf_loc(st, 62, (math.cos(ang) * dist * 0.6, math.sin(ang) * dist * 0.6, peak_z))
        _kf_rot(st, 62, (rng.uniform(90, 360), rng.uniform(90, 360), rng.uniform(0, 180)))
        _kf_loc(st, 82, (math.cos(ang) * dist, math.sin(ang) * dist, 0.06))

    # Turkuaz elektrik arkları (Kare 48 -> 72 arası yanıp söner)
    for i in range(5):
        ang = i * (math.tau / 5.0)
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.015, depth=0.95, location=(math.cos(ang) * 0.7, math.sin(ang) * 0.7, 0.25))
        arc = bpy.context.active_object
        arc.name = f"VFX_Electric_Arc_{i}"
        arc.rotation_euler = (math.radians(72), 0, ang)
        arc.data.materials.append(mat_arc)
        _link(arc, col)
        _kf_scale(arc, 47, 0.001)
        for f in range(48, 74, 4):
            _kf_scale(arc, f, 1.0 if ((f + i) % 8 < 4) else 0.001)
        _kf_scale(arc, 74, 0.001)

    # Uzaylı buhar öksürüğü (Kare 226 -> 248)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.08, location=(0.0, -1.02, 1.05))
    cough = bpy.context.active_object
    cough.name = "VFX_Cough_Steam"
    cough.data.materials.append(mat_steam)
    _link(cough, col)
    _kf_scale(cough, 224, 0.001)
    _kf_loc(cough, 226, (0.0, -1.02, 1.08))
    _kf_scale(cough, 226, 0.5)
    _kf_loc(cough, 240, (0.04, -1.35, 1.18))
    _kf_scale(cough, 240, 2.2)
    _kf_scale(cough, 250, 0.001)

    # Kalça ekleminden utandırıcı pıffft buhar + kıvılcım (Kare 532 -> 552)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.09, location=(0.14, -0.82, 0.64))
    pfft = bpy.context.active_object
    pfft.name = "VFX_Hip_Pffft_Steam"
    pfft.data.materials.append(mat_steam)
    _link(pfft, col)
    _kf_scale(pfft, 531, 0.001)
    _kf_loc(pfft, 532, (0.14, -0.82, 0.64))
    _kf_scale(pfft, 532, 0.45)
    _kf_loc(pfft, 544, (0.48, -0.85, 0.72))
    _kf_scale(pfft, 544, 2.4)
    _kf_scale(pfft, 554, 0.001)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.035, location=(0.14, -0.82, 0.64))
    spark = bpy.context.active_object
    spark.name = "VFX_Hip_Spark"
    spark.data.materials.append(mat_arc)
    _link(spark, col)
    _kf_scale(spark, 531, 0.001)
    _kf_scale(spark, 532, 1.3)
    _kf_scale(spark, 535, 0.001)

    # Çınar ağaçları rüzgârda hafif salınım
    for idx, crown in enumerate(env["tree_crowns"]):
        _kf_rot(crown, 1, (0, 0, 0))
        _kf_rot(crown, 360, (1.8, -1.4, 2.0 if idx % 2 == 0 else -2.0))
        _kf_rot(crown, 720, (0, 0, 0))

    # Güvercinler: 1-36 yürür, 38-60 panikle uçar, 0. güvercin 665-680 arası heykelin başına konar!
    perch = env["pigeon_perch"]
    for idx, (pr, wl, wr) in enumerate(env["pigeons"]):
        p0 = pr.location.copy()
        _kf_loc(pr, 1, p0)
        _kf_loc(pr, 36, (p0.x + 0.35 * (1 if idx % 2 == 0 else -1), p0.y - 0.25, 0.0))
        # Panik kaçış (Kare 37 -> 62)
        escape_x = (-12.0 if idx % 2 == 0 else 12.0) + idx * 1.2
        escape_y = -6.0 + idx * 2.5
        _kf_loc(pr, 62, (escape_x, escape_y, 9.5 + idx * 0.8))
        # Kanat çırpma
        for f in range(37, 63, 3):
            ang = 48 if (f % 6 == 1) else -28
            _kf_rot(wl, f, (0, ang, 0))
            _kf_rot(wr, f, (0, -ang, 0))
        _kf_rot(wl, 64, (0, 0, 0))
        _kf_rot(wr, 64, (0, 0, 0))

        # 0. güvercin: Kare 650'de heykele doğru süzülür, Kare 680'de heykelin başına sakince konar
        if idx == 0:
            _kf_loc(pr, 645, (-5.0, 7.5, 8.2))
            _kf_rot(pr, 645, (0, 0, -40))
            for f in range(650, 680, 4):
                ang = 38 if (f % 8 == 2) else -18
                _kf_rot(wl, f, (0, ang, 0))
                _kf_rot(wr, f, (0, -ang, 0))
            _kf_loc(pr, 680, (perch.x, perch.y, perch.z))
            _kf_rot(pr, 680, (0, 0, 0))
            _kf_rot(wl, 681, (0, 0, 0))
            _kf_rot(wr, 681, (0, 0, 0))
            _kf_loc(pr, 720, (perch.x, perch.y, perch.z))


# ---------------------------------------------------------------------------
# 2. Karakter Animasyonları + Bölüm 7.4 Mimik Haritası + 4.3 Çekirdek Flicker
# ---------------------------------------------------------------------------
def animate_characters(chars):
    alien = chars["alien"]["rig"]
    alien_head = chars["alien"]["head_mesh"]
    core_mat = chars["alien"]["core_inner_mat"]
    y1 = chars["youth1"]["rig"]
    y2 = chars["youth2"]["rig"]

    # --- 4.3 Çekirdek Emission Strength + Noise Modifier (00:08 bzzzt) ---
    nt = core_mat.node_tree
    em_node = next(n for n in nt.nodes if n.type == "EMISSION")
    em_in = em_node.inputs["Strength"]
    em_in.default_value = 6.5
    em_in.keyframe_insert("default_value", frame=1)
    em_in.default_value = 11.0
    em_in.keyframe_insert("default_value", frame=248)
    em_in.default_value = 1.5
    em_in.keyframe_insert("default_value", frame=252)
    em_in.default_value = 13.0
    em_in.keyframe_insert("default_value", frame=257)
    em_in.default_value = 5.5
    em_in.keyframe_insert("default_value", frame=265)
    em_in.default_value = 4.0
    em_in.keyframe_insert("default_value", frame=720)
    if nt.animation_data and nt.animation_data.action:
        for fc in nt.animation_data.action.fcurves:
            m = fc.modifiers.new(type="NOISE")
            m.scale = 2.8
            m.strength = 10.0
            m.depth = 2
            m.use_restricted_range = True
            m.frame_start = 190
            m.frame_end = 266

    # --- UZAYLI (00:00 - 00:30) ---
    # Sahne 1 (1-47): Görüş dışı, 48'de kratere çakılmış
    _kf_loc(alien, 1, (0, 0, -3.0))
    _kf_loc(alien, 47, (0, 0, -3.0))
    _kf_loc(alien, 48, (0, 0.0, -0.35))
    _kf_rot(alien, 48, (65, 0, 0))

    # Sahne 2 (121-264): Kraterden sendeleyerek tırmanış, başını ovuşturma
    _kf_loc(alien, 121, (0, -0.25, -0.30))
    _kf_rot(alien, 121, (40, 0, 0))
    _kf_bone(alien, "upper_arm.R", 121, (-85, 0, 0))
    _kf_bone(alien, "upper_arm.L", 121, (-70, 0, 0))

    _kf_loc(alien, 165, (0, -0.78, -0.05))
    _kf_rot(alien, 165, (15, 0, 0))
    _kf_loc(alien, 192, (0, -0.88, 0.0))
    _kf_rot(alien, 192, (0, 0, 0))

    # Sağ el zonklayan başını ovuşturur (175-220)
    _kf_bone(alien, "upper_arm.R", 175, (-125, -20, 15))
    _kf_bone(alien, "forearm.R", 175, (-60, 0, 35))
    _kf_bone(alien, "upper_arm.L", 175, (-15, 0, 0))
    _kf_bone(alien, "upper_arm.R", 225, (-12, 0, 0))
    _kf_bone(alien, "forearm.R", 225, (-10, 0, 0))

    # Sahne 3 & 4 (265-552): Ayakta mahcup, 4C'de sırtını dikleştirmeye çalışır, 532 pıffft ile irkilir
    _kf_loc(alien, 265, (0, -0.88, 0.0))
    _kf_bone(alien, "spine", 265, (8, 0, 0))
    _kf_bone(alien, "head", 265, (4, 0, 0))

    # 4C (493-552): Gözler telefon ve 2. genç arasında kayar, omuzlar içe çöker, 513-531 dikleşir, 532 irkilir
    _kf_bone(alien, "head", 493, (6, 0, -18))
    _kf_bone(alien, "head", 506, (6, 0, 16))
    _kf_bone(alien, "spine", 493, (14, 0, 0))
    _kf_bone(alien, "spine", 525, (-6, 0, 0))  # Son onurunu kurtarmak için dimdik durma çabası
    _kf_bone(alien, "head", 525, (-4, 0, 0))
    _kf_bone(alien, "spine", 533, (18, 5, 0))  # 532 pıffft irkilmesi!
    _kf_bone(alien, "head", 534, (14, 0, 0))

    # Sahne 5B (625-720): Pes etmiş, krater kenarına oturur, dizlerini göğsüne çeker, gözlerini kapatır
    _kf_loc(alien, 625, (0, -0.85, -0.02))
    _kf_loc(alien, 650, (0, -0.78, -0.44))
    _kf_bone(alien, "thigh.L", 650, (-98, 0, 8))
    _kf_bone(alien, "thigh.R", 650, (-98, 0, -8))
    _kf_bone(alien, "shin.L", 650, (105, 0, 0))
    _kf_bone(alien, "shin.R", 650, (105, 0, 0))
    _kf_bone(alien, "spine", 650, (32, 0, 0))
    _kf_bone(alien, "head", 650, (36, 0, 0))
    # İki eliyle dev siyah gözlerini kapatır
    _kf_bone(alien, "upper_arm.L", 655, (-95, 25, -20))
    _kf_bone(alien, "forearm.L", 655, (-70, 0, -35))
    _kf_bone(alien, "upper_arm.R", 655, (-95, -25, 20))
    _kf_bone(alien, "forearm.R", 655, (-70, 0, 35))
    _kf_loc(alien, 720, (0, -0.78, -0.44))

    # --- Bölüm 7.4 Senaryo Karelerine Göre Mimik Haritası (Birebir) ---
    # Başlangıç nötr
    for p in ("Membrane_L", "Membrane_R", "Membrane_Panic", "Ear_Mood", "Lip_Tremor"):
        _kf_prop(alien, p, 1, 0.0)
    for sk in ("Brow_Shock_Up", "Brow_Embarrassed", "Cheek_Puff", "Mouth_Cough_O", "Mouth_Frown_Sad", "Eye_Blink_L", "Eye_Blink_R"):
        _kf_sk(alien_head, sk, 1, 0.0)

    # 193 - 218 (2B)
    _kf_sk(alien_head, "Brow_Shock_Up", 193, 0.85)
    _kf_prop(alien, "Ear_Mood", 193, 0.6)
    _kf_prop(alien, "Membrane_Panic", 193, 0.0)
    _kf_prop(alien, "Membrane_Panic", 218, 0.9)

    # 220 - 245 (2B buhar öksürüğü)
    _kf_sk(alien_head, "Cheek_Puff", 220, 0.6)
    _kf_sk(alien_head, "Eye_Blink_L", 220, 0.9)
    _kf_sk(alien_head, "Eye_Blink_R", 220, 0.9)
    _kf_sk(alien_head, "Mouth_Cough_O", 226, 0.95)
    _kf_sk(alien_head, "Cheek_Puff", 226, 0.0)
    _kf_sk(alien_head, "Eye_Blink_L", 238, 0.0)
    _kf_sk(alien_head, "Eye_Blink_R", 238, 0.0)
    _kf_sk(alien_head, "Mouth_Cough_O", 245, 0.0)

    # 246 - 264 (2B çekirdek bzzzt parlamasında zarlar 1.0'a vurup açılır)
    _kf_prop(alien, "Membrane_Panic", 246, 0.2)
    _kf_prop(alien, "Membrane_L", 248, 1.0)
    _kf_prop(alien, "Membrane_R", 248, 1.0)
    _kf_prop(alien, "Membrane_L", 252, 0.0)
    _kf_prop(alien, "Membrane_R", 252, 0.0)
    _kf_prop(alien, "Membrane_L", 257, 1.0)
    _kf_prop(alien, "Membrane_R", 257, 1.0)
    _kf_prop(alien, "Membrane_L", 264, 0.0)
    _kf_prop(alien, "Membrane_R", 264, 0.0)
    _kf_prop(alien, "Membrane_Panic", 264, 0.0)

    # 493 - 512 (4C)
    _kf_sk(alien_head, "Brow_Shock_Up", 492, 0.0)
    _kf_prop(alien, "Ear_Mood", 493, 0.0)
    _kf_prop(alien, "Ear_Mood", 512, -1.0)
    _kf_sk(alien_head, "Brow_Embarrassed", 493, 0.0)
    _kf_sk(alien_head, "Brow_Embarrassed", 512, 0.9)
    _kf_prop(alien, "Lip_Tremor", 493, 0.0)
    _kf_prop(alien, "Lip_Tremor", 512, 0.75)

    # 513 - 531 (4C sırt dikleşirken)
    _kf_prop(alien, "Ear_Mood", 525, -0.4)
    _kf_prop(alien, "Lip_Tremor", 525, 0.25)

    # 532 - 552 (4C pıffft!)
    _kf_sk(alien_head, "Brow_Shock_Up", 531, 0.0)
    _kf_sk(alien_head, "Brow_Shock_Up", 532, 1.0)
    _kf_sk(alien_head, "Brow_Shock_Up", 538, 0.1)
    _kf_prop(alien, "Ear_Mood", 538, -1.0)
    _kf_sk(alien_head, "Mouth_Frown_Sad", 538, 1.0)
    _kf_prop(alien, "Lip_Tremor", 545, 0.85)

    # 625 - 708 (5B kapanış)
    _kf_sk(alien_head, "Eye_Blink_L", 625, 1.0)
    _kf_sk(alien_head, "Eye_Blink_R", 625, 1.0)
    _kf_prop(alien, "Ear_Mood", 625, -1.0)
    _kf_prop(alien, "Lip_Tremor", 625, 0.0)

    # --- 1. GENÇ (Telefonu Tutan, Alaycı) ---
    # Sahne 1-2: Uzakta bekliyor; Sahne 3 (265-330): Yürüyerek yaklaşır (yüzü +Y'ye, uzaylıya dönük -> rot Z = 180)
    _kf_loc(y1, 1, (-1.2, -11.5, 0.0))
    _kf_rot(y1, 1, (0, 0, 180))
    _kf_loc(y1, 265, (-1.1, -7.8, 0.0))
    _kf_loc(y1, 325, (-0.75, -3.15, 0.0))
    _kf_rot(y1, 325, (0, 0, 168))

    # Hafifçe öne eğilip arkadaşının omzuna 2 kez vurur (335-365)
    _kf_bone(y1, "spine", 325, (0, 0, 0))
    _kf_bone(y1, "spine", 340, (16, 0, 0))
    _kf_bone(y1, "upper_arm.L", 345, (-40, 0, -45))
    _kf_bone(y1, "upper_arm.L", 352, (-20, 0, -20))
    _kf_bone(y1, "upper_arm.L", 358, (-42, 0, -48))
    _kf_bone(y1, "upper_arm.L", 368, (0, 0, 0))

    # 4A (385-440): Hafifçe çömelip telefonunu kaldırır, boşta kalan sol eliyle uzaylının botunu işaret eder
    _kf_loc(y1, 385, (-0.75, -2.85, -0.14))
    _kf_bone(y1, "spine", 385, (14, 0, 0))
    _kf_bone(y1, "upper_arm.R", 390, (-82, -12, 10))
    _kf_bone(y1, "forearm.R", 390, (-35, 0, 15))
    _kf_bone(y1, "upper_arm.L", 405, (-55, 0, 18))  # Botu işaret
    _kf_bone(y1, "head", 412, (5, 0, -14))
    _kf_bone(y1, "head", 424, (5, 0, 14))
    _kf_bone(y1, "head", 436, (5, 0, -10))

    # 5A & 5B (553-720): 1. Genç sol yanda (-1.95, -2.25) gülmekten karnını tutup eğilir (5B'de Uzaylıyı kapatmaz!)
    _kf_loc(y1, 553, (-1.85, -2.35, -0.06))
    _kf_rot(y1, 553, (0, 0, 148))
    _kf_bone(y1, "spine", 565, (38, 0, 0))
    _kf_bone(y1, "spine", 580, (28, 0, 0))
    _kf_bone(y1, "spine", 595, (42, 0, 0))
    _kf_bone(y1, "spine", 615, (34, 0, 0))
    _kf_bone(y1, "upper_arm.L", 565, (-45, 18, 0))
    _kf_bone(y1, "upper_arm.R", 565, (-35, -10, 0))
    _kf_loc(y1, 720, (-1.85, -2.35, -0.06))

    # --- 2. GENÇ (Taklit Yapan, Sesli Gülen) ---
    _kf_loc(y2, 1, (0.6, -12.0, 0.0))
    _kf_rot(y2, 1, (0, 0, 180))
    _kf_loc(y2, 265, (0.65, -8.2, 0.0))
    _kf_loc(y2, 330, (0.65, -3.55, 0.0))
    _kf_rot(y2, 330, (0, 0, 192))

    # 3A (348-384): Başını geriye atıp gür kahkaha, sağ elle bacağa vurup iki büklüm eğilme
    _kf_bone(y2, "head", 345, (0, 0, 0))
    _kf_bone(y2, "head", 354, (-22, 0, 0))
    _kf_bone(y2, "spine", 354, (-10, 0, 0))
    _kf_bone(y2, "spine", 372, (32, 0, 0))
    _kf_bone(y2, "upper_arm.R", 370, (-35, 0, 0))

    # 4B (441-492): Bir adım öne çıkıp kambur + 3 parmak pençe taklidi + paytak yalpalama
    _kf_loc(y2, 441, (0.85, -2.85, 0.0))
    _kf_rot(y2, 441, (0, 0, 192))
    _kf_bone(y2, "spine", 445, (22, 0, 0))
    _kf_bone(y2, "upper_arm.L", 445, (-65, 15, -18))
    _kf_bone(y2, "forearm.L", 445, (-55, 0, -15))
    _kf_bone(y2, "upper_arm.R", 445, (-65, -15, 18))
    _kf_bone(y2, "forearm.R", 445, (-55, 0, 15))
    # Paytak sağa sola yalpalama
    for idx, f in enumerate(range(448, 492, 8)):
        tilt = 10 if idx % 2 == 0 else -10
        _kf_rot(y2, f, (0, tilt, 192))

    # 5A & 5B (553-720): Kaidenin sağ köşesinde (1.85, 1.15) elini mermer kaideye dayayarak gülme
    _kf_loc(y2, 553, (1.85, 1.15, 0.0))
    _kf_rot(y2, 553, (0, 0, 138))
    _kf_bone(y2, "spine", 560, (20, 0, 0))
    _kf_bone(y2, "spine", 580, (28, 0, 0))
    _kf_bone(y2, "spine", 600, (18, 0, 0))
    _kf_bone(y2, "upper_arm.L", 560, (-55, 0, -15))  # Kaideye dayalı el
    _kf_bone(y2, "upper_arm.R", 560, (-55, 0, 12))   # Uzaylıyı gösteren el
    _kf_loc(y2, 720, (1.85, 1.15, 0.0))


# ---------------------------------------------------------------------------
# 3. Bölüm 5: 9 Kameralı Çekim Listesi + Marker Bağlama + Darbe / El Kamerası
# ---------------------------------------------------------------------------
def _make_cam(name, lens, fstop, col, focus_obj=None, focus_dist=6.0):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cd.sensor_width = 36.0
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = fstop
    cd.dof.aperture_blades = 8
    if focus_obj is not None:
        cd.dof.focus_object = focus_obj
    else:
        cd.dof.focus_distance = focus_dist
    co = bpy.data.objects.new(name, cd)
    _link(co, col)
    return co


def _aim_at(cam, target_empty):
    con = cam.constraints.new(type="TRACK_TO")
    con.target = target_empty
    con.track_axis = "TRACK_NEGATIVE_Z"
    con.up_axis = "UP_Y"
    return con


def _make_empty(name, loc, col):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    _link(e, col)
    return e


def setup_cameras_and_markers(scene):
    col = _get_col("Cameras_ShotList")

    # Ortak Odak / Hedef Empty'leri
    t_statue_base = _make_empty("Target_StatueBase", (0.0, 2.2, 2.3), col)
    t_alien_body = _make_empty("Focus_Empty", (0.0, -0.75, 0.72), col)
    t_alien_eyes = _make_empty("Target_AlienEyes", (0.0, -0.88, 1.14), col)
    t_rack_3a = _make_empty("Focus_Rack_3A", (0.0, -0.88, 0.92), col)
    t_youth1 = _make_empty("Target_Youth1", (-0.75, -2.85, 1.38), col)
    t_youth2 = _make_empty("Target_Youth2", (0.85, -2.85, 1.32), col)
    t_two_shot = _make_empty("Target_TwoShot", (0.0, -0.60, 1.25), col)
    t_wide_end = _make_empty("Target_WideEnd", (0.0, 1.4, 1.95), col)

    # 3A Rack Focus animasyonu (265-285 uzaylı omzu -> 286-310 gençler)
    _kf_loc(t_rack_3a, 265, (0.0, -0.88, 0.95))
    _kf_loc(t_rack_3a, 285, (0.0, -0.88, 0.95))
    _kf_loc(t_rack_3a, 310, (-0.1, -3.5, 1.42))

    # --- Cam_1A (1-120): 24mm, f/8.0, Geniş Alt Açı + Kare 48-92 Darbe Sarsıntısı ---
    cam_1a = _make_cam("Cam_1A", 24.0, 8.0, col, focus_dist=7.5)
    _kf_loc(cam_1a, 1, (-1.8, -6.4, 0.95))
    _kf_loc(cam_1a, 47, (-1.8, -6.4, 0.95))
    _kf_loc(cam_1a, 54, (-1.85, -6.75, 0.92))  # Geri tepme
    _kf_loc(cam_1a, 120, (-1.8, -6.45, 0.95))
    _kf_rot(cam_1a, 1, (101, 0, -14))
    _kf_rot(cam_1a, 120, (101, 0, -14))
    if cam_1a.animation_data and cam_1a.animation_data.action:
        act = cam_1a.animation_data.action
        _add_noise_mod(act, "location", 2, scale=1.4, strength=0.18, frame_start=48, frame_end=92, blend_in=2, blend_out=36)
        _add_noise_mod(act, "rotation_euler", 0, scale=1.4, strength=0.06, frame_start=48, frame_end=92, blend_in=2, blend_out=36)
        _add_noise_mod(act, "rotation_euler", 1, scale=1.4, strength=0.06, offset=3.7, frame_start=48, frame_end=92, blend_in=2, blend_out=36)

    # --- Cam_2A (121-192): 35mm, f/2.8, Zemin hizası (0.8m) Dolly-In ---
    cam_2a = _make_cam("Cam_2A", 35.0, 2.8, col, focus_obj=t_alien_body)
    _aim_at(cam_2a, t_alien_body)
    _kf_loc(cam_2a, 121, (0.55, -5.2, 0.80))
    _kf_loc(cam_2a, 192, (0.28, -2.75, 0.80))

    # --- Cam_2B (193-264): 85mm, f/1.8, Yakın Plan Mikro Push-In ---
    cam_2b = _make_cam("Cam_2B", 85.0, 1.8, col, focus_obj=t_alien_eyes)
    _aim_at(cam_2b, t_alien_eyes)
    _kf_loc(cam_2b, 193, (0.14, -2.55, 1.15))
    _kf_loc(cam_2b, 264, (0.10, -2.25, 1.14))

    # --- Cam_3A (265-384): 35mm, f/2.4, Omuz Üstü Alt Açı + Rack Focus + Yavaş Slide Right ---
    cam_3a = _make_cam("Cam_3A", 35.0, 2.4, col, focus_obj=t_rack_3a)
    t_3a_aim = _make_empty("Aim_3A", (-0.1, -4.8, 1.35), col)
    _aim_at(cam_3a, t_3a_aim)
    _kf_loc(cam_3a, 265, (-0.32, -0.35, 0.92))
    _kf_loc(cam_3a, 384, (0.18, -0.35, 0.96))

    # --- Cam_4A (385-440): 50mm, f/2.2, El Kamerası (1. Genç & telefon) ---
    rig_4a = _make_empty("Rig_Cam_4A", (-0.15, -1.15, 1.22), col)
    cam_4a = _make_cam("Cam_4A", 50.0, 2.2, col, focus_obj=t_youth1)
    cam_4a.parent = rig_4a
    _aim_at(rig_4a, t_youth1)
    _kf_loc(rig_4a, 385, (-0.10, -1.15, 1.24))
    _kf_loc(rig_4a, 440, (-0.28, -1.35, 1.16))
    _kf_rot(cam_4a, 385, (0, 0, 0))
    _kf_rot(cam_4a, 440, (0, 0, 0))
    if cam_4a.animation_data and cam_4a.animation_data.action:
        _add_noise_mod(cam_4a.animation_data.action, "rotation_euler", 0, scale=20.0, strength=0.014, offset=1.1)
        _add_noise_mod(cam_4a.animation_data.action, "rotation_euler", 2, scale=22.0, strength=0.014, offset=7.3)

    # --- Cam_4B (441-492): 35mm, f/2.8, Dinamik El Kamerası Pan (2. Genç tam ortada, engelsiz!) ---
    rig_4b = _make_empty("Rig_Cam_4B", (0.55, -0.45, 1.28), col)
    cam_4b = _make_cam("Cam_4B", 35.0, 2.8, col, focus_obj=t_youth2)
    cam_4b.parent = rig_4b
    _aim_at(rig_4b, t_youth2)
    _kf_loc(rig_4b, 441, (0.45, -0.35, 1.28))
    _kf_loc(rig_4b, 492, (0.75, -0.45, 1.26))
    _kf_rot(cam_4b, 441, (0, 0, 0))
    _kf_rot(cam_4b, 492, (0, 0, 0))
    if cam_4b.animation_data and cam_4b.animation_data.action:
        _add_noise_mod(cam_4b.animation_data.action, "rotation_euler", 0, scale=18.0, strength=0.014, offset=2.5)
        _add_noise_mod(cam_4b.animation_data.action, "rotation_euler", 2, scale=24.0, strength=0.012, offset=9.1)

    # --- Cam_4C (493-552): 65mm, f/2.2, Bel-Göğüs Plan, Hafif Tilt-Up ve 532 Donuş ---
    cam_4c = _make_cam("Cam_4C", 65.0, 2.2, col, focus_obj=t_alien_eyes)
    t_4c_aim = _make_empty("Aim_4C", (0.05, -0.88, 0.92), col)
    _aim_at(cam_4c, t_4c_aim)
    _kf_loc(cam_4c, 493, (0.35, -2.65, 0.96))
    _kf_loc(cam_4c, 531, (0.35, -2.55, 1.04))
    _kf_loc(cam_4c, 552, (0.35, -2.55, 1.04))
    _kf_loc(t_4c_aim, 493, (0.04, -0.88, 0.88))
    _kf_loc(t_4c_aim, 531, (0.04, -0.88, 0.98))
    _kf_loc(t_4c_aim, 534, (0.08, -0.88, 0.92))  # 532 pıffft irkilmesi
    _kf_loc(t_4c_aim, 552, (0.08, -0.88, 0.92))

    # --- Cam_5A (553-624): 35mm, f/2.8, İki Gülen Genci Temiz Alan İkili Orta Plan ---
    rig_5a = _make_empty("Rig_Cam_5A", (-0.15, -5.65, 1.42), col)
    cam_5a = _make_cam("Cam_5A", 35.0, 2.8, col, focus_obj=t_two_shot)
    cam_5a.parent = rig_5a
    _aim_at(rig_5a, t_two_shot)
    _kf_loc(rig_5a, 553, (-0.25, -5.65, 1.42))
    _kf_loc(rig_5a, 624, (0.15, -5.45, 1.44))
    _kf_rot(cam_5a, 553, (0, 0, 0))
    _kf_rot(cam_5a, 624, (0, 0, 0))
    if cam_5a.animation_data and cam_5a.animation_data.action:
        _add_noise_mod(cam_5a.animation_data.action, "rotation_euler", 0, scale=19.0, strength=0.014, offset=4.2)
        _add_noise_mod(cam_5a.animation_data.action, "rotation_euler", 2, scale=21.0, strength=0.012, offset=11.8)

    # --- Cam_5B (625-720): 28mm, f/5.6, Yavaş Dolly-Out + Yükselme (Uzaylı ortada engelsiz!) ---
    cam_5b = _make_cam("Cam_5B", 28.0, 5.6, col, focus_dist=6.0)
    _aim_at(cam_5b, t_wide_end)
    _kf_loc(cam_5b, 625, (-0.15, -5.8, 1.45))
    _kf_loc(cam_5b, 720, (-0.35, -10.2, 2.85))

    # Otomatik Kesme: Timeline Marker'lara kamera bağlama
    scene.timeline_markers.clear()
    shot_map = [
        (1, "Shot_1A", cam_1a),
        (121, "Shot_2A", cam_2a),
        (193, "Shot_2B", cam_2b),
        (265, "Shot_3A", cam_3a),
        (385, "Shot_4A", cam_4a),
        (441, "Shot_4B", cam_4b),
        (493, "Shot_4C", cam_4c),
        (553, "Shot_5A", cam_5a),
        (625, "Shot_5B", cam_5b),
    ]
    for frame, mname, cam in shot_map:
        m = scene.timeline_markers.new(mname, frame=frame)
        m.camera = cam

    scene.camera = cam_1a
    return [c for _, _, c in shot_map]


# ---------------------------------------------------------------------------
# 4. Bölüm 6: Compositor Renk Düzenleme ve Son Dokunuşlar
# ---------------------------------------------------------------------------
def setup_compositor(scene):
    scene.use_nodes = True
    scene.view_layers[0].use_pass_emit = True

    nt = scene.node_tree
    nt.nodes.clear()

    rl = nt.nodes.new("CompositorNodeRLayers")
    rl.location = (-900, 0)

    # 1. Turkuaz Çekirdek Parlaması (Emit -> Glare Fog Glow -> Mix Add 0.85)
    glare = nt.nodes.new("CompositorNodeGlare")
    glare.location = (-620, -200)
    glare.glare_type = "FOG_GLOW"
    glare.quality = "HIGH"
    glare.mix = 1.0
    glare.threshold = 0.8
    glare.size = 8

    mix_add = nt.nodes.new("CompositorNodeMixRGB")
    mix_add.location = (-380, 40)
    mix_add.blend_type = "ADD"
    mix_add.use_clamp = False
    mix_add.inputs["Fac"].default_value = 0.85

    emit_out = rl.outputs["Emit"] if "Emit" in rl.outputs else rl.outputs["Image"]
    nt.links.new(emit_out, glare.inputs["Image"])
    nt.links.new(rl.outputs["Image"], mix_add.inputs[1])
    nt.links.new(glare.outputs["Image"], mix_add.inputs[2])

    # 2. AgX Renk Dengesi (Offset / Power / Slope — Python API'de nötr offset = 0.0)
    cb = nt.nodes.new("CompositorNodeColorBalance")
    cb.location = (-160, 40)
    cb.correction_method = "OFFSET_POWER_SLOPE"
    cb.offset = (-0.010, -0.004, 0.012)
    cb.power = (1.015, 1.000, 0.985)
    cb.slope = (1.045, 1.015, 0.960)
    cb.inputs["Fac"].default_value = 0.65
    nt.links.new(mix_add.outputs["Image"], cb.inputs["Image"])

    hsv = nt.nodes.new("CompositorNodeHueSat")
    hsv.location = (80, 40)
    hsv.inputs["Saturation"].default_value = 1.04
    nt.links.new(cb.outputs["Image"], hsv.inputs["Image"])

    # 3. Hafif Kromatik Sapma (Lens Distortion)
    ld = nt.nodes.new("CompositorNodeLensdist")
    ld.location = (280, 40)
    ld.use_fit = True
    ld.use_projector = False
    for k in ("Distortion", "Distort"):
        if k in ld.inputs:
            ld.inputs[k].default_value = 0.004
            break
    if "Dispersion" in ld.inputs:
        ld.inputs["Dispersion"].default_value = 0.004
    nt.links.new(hsv.outputs["Image"], ld.inputs["Image"])

    # 4. Hareketli 35mm Film Greni (#frame * 0.13 -> Fast Gaussian 0.6 -> Soft Light 0.05)
    grain_tex = bpy.data.textures.get("Film_Grain") or bpy.data.textures.new("Film_Grain", type="NOISE")
    tex_node = nt.nodes.new("CompositorNodeTexture")
    tex_node.location = (80, -260)
    tex_node.texture = grain_tex
    if "Offset" in tex_node.inputs:
        drv_gx = tex_node.inputs["Offset"].driver_add("default_value", 0).driver
        drv_gx.type = "SCRIPTED"
        drv_gx.expression = "frame * 0.13"

    blur = nt.nodes.new("CompositorNodeBlur")
    blur.location = (280, -260)
    blur.filter_type = "FAST_GAUSS"
    blur.size_x = 1
    blur.size_y = 1
    nt.links.new(tex_node.outputs["Color"], blur.inputs["Image"])

    mix_grain = nt.nodes.new("CompositorNodeMixRGB")
    mix_grain.location = (500, 40)
    mix_grain.blend_type = "SOFT_LIGHT"
    mix_grain.inputs["Fac"].default_value = 0.05
    nt.links.new(ld.outputs["Image"], mix_grain.inputs[1])
    nt.links.new(blur.outputs["Image"], mix_grain.inputs[2])

    # 5. Kare 708 - 720 Kararma (Fade to Black)
    fade = nt.nodes.new("CompositorNodeMixRGB")
    fade.location = (720, 40)
    fade.blend_type = "MIX"
    fade.inputs[2].default_value = (0.0, 0.0, 0.0, 1.0)
    fade.inputs["Fac"].default_value = 0.0
    fade.inputs["Fac"].keyframe_insert("default_value", frame=708)
    fade.inputs["Fac"].default_value = 1.0
    fade.inputs["Fac"].keyframe_insert("default_value", frame=720)
    nt.links.new(mix_grain.outputs["Image"], fade.inputs[1])

    comp = nt.nodes.new("CompositorNodeComposite")
    comp.location = (940, 40)
    nt.links.new(fade.outputs["Image"], comp.inputs["Image"])
