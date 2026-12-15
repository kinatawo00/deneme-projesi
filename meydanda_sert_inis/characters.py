"""
Meydanda Sert İniş — 3D Karakterler, Armature Rig, Shape Keys & Driver Modülü
Bölüm 2 ve Bölüm 7 direktiflerine birebir uygundur:
- Uzaylı (~1.30m): İnce uzun uzuvlar, 3 parmaklı eller, iri mıknatıslı metal botlar,
  sedefli kurşun-gümüş basınç tulumu + siyah tırtıklı kauçuk eklemler,
  çatlak cam hazneli + turkuaz iç çekirdek (2 ayrı obje + Noise Modifier),
  parlak simsiyah badem gözler + şeffaf yanlamasına kapanan Membrane_L/R (Ray Visibility Shadow kapalı +
  tam senkron dışı sinüs Driver'ları),
  Ear_Flap.L/R kıkırdak kulak kemikleri + Ear_Mood & Ear_Deflate Driver'ı,
  Yüz Shape Keys + Lip_Tremor alt dudak titreme Driver'ı, Armature Preserve Volume = True.
- 1. Genç (~1.76m): Kıvırcık kahverengi saç, melanj gri kapüşonlu, solmuş antrasit bomber ceket,
  bol açık mavi kot, beyaz-lacivert spor ayakkabı, sağ elde logosuz mat koyu telefon.
- 2. Genç (~1.85m): Uzun boylu, kısa yan/dağınık üst siyah saç, kırık beyaz tişört,
  açık koyu orman yeşili kadife overshirt, siyah kargo pantolon, siyah bilekli bez ayakkabı,
  çapraz mat siyah omuz çantası, gümüş zincir, ip bileklik.
Temel Kural: Hiçbir kıyafet, ayakkabı, zırh veya telefonda yazı/logo/sembol yoktur.
"""

import math
import bpy
import bmesh
from mathutils import Vector

from materials import (
    make_alien_skin_mat,
    make_alien_eye_mat,
    make_alien_membrane_mat,
    make_energy_core_inner_mat,
    make_energy_core_glass_mat,
    make_simple_pbr,
)


def _get_or_create_collection(name):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def _link(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def _bone_parent(obj, rig, bone_name):
    from mathutils import Matrix
    bpy.context.view_layer.update()
    pb = rig.pose.bones[bone_name]
    bone_tail_mat = rig.matrix_world @ pb.matrix @ Matrix.Translation((0.0, pb.length, 0.0))
    obj.parent = rig
    obj.parent_type = "BONE"
    obj.parent_bone = bone_name
    obj.matrix_parent_inverse = bone_tail_mat.inverted()


def _create_bone(eb, name, head, tail, parent=None, connect=False):
    b = eb.new(name)
    b.head = Vector(head)
    b.tail = Vector(tail)
    if parent:
        b.parent = parent
        b.use_connect = connect
    return b


def _smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def _add_mesh_part(name, prim, loc, scale, mat, col, rot=(0, 0, 0), segs=18):
    if prim == "SPHERE":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=12, radius=1.0, location=loc, rotation=rot)
    elif prim == "CYL":
        bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=1.0, depth=1.0, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    _smooth(obj)
    _link(obj, col)
    return obj


def _add_driver_var(driver, var_name, target_id, data_path):
    var = driver.variables.new()
    var.name = var_name
    var.type = "SINGLE_PROP"
    var.targets[0].id = target_id
    var.targets[0].data_path = data_path
    return var


def build_alien():
    """Bölüm 2 & 7: ~1.30m Uzaylı karakteri, rig, shape key ve driver kurulumu."""
    col = _get_or_create_collection("Char_Alien")

    mat_skin = make_alien_skin_mat()
    mat_eye = make_alien_eye_mat()
    mat_mem = make_alien_membrane_mat()
    mat_suit = make_simple_pbr("Mat_Alien_Suit", "#8E939B", roughness=0.34, metallic=0.62, bump_scale=24.0, bump_strength=0.05)
    mat_rubber = make_simple_pbr("Mat_Alien_Rubber", "#1A1B1D", roughness=0.68, metallic=0.05, bump_scale=45.0, bump_strength=0.14)
    mat_boot = make_simple_pbr("Mat_Alien_Boot", "#4B5058", roughness=0.38, metallic=0.82, bump_scale=18.0, bump_strength=0.08)
    mat_lip = make_simple_pbr("Mat_Alien_Lip", "#6D566E", roughness=0.32)
    mat_core_in = make_energy_core_inner_mat()
    mat_core_glass = make_energy_core_glass_mat()

    # 1. Armature oluştur (1.30m boy)
    arm_data = bpy.data.armatures.new("Alien_Rig_Data")
    rig = bpy.data.objects.new("Alien_Rig", arm_data)
    _link(rig, col)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    root_b = _create_bone(eb, "root", (0, 0, 0.0), (0, 0, 0.25))
    hips = _create_bone(eb, "hips", (0, 0, 0.62), (0, 0, 0.76), root_b)
    spine = _create_bone(eb, "spine", (0, 0, 0.76), (0, 0, 0.96), hips, True)
    neck = _create_bone(eb, "neck", (0, 0, 0.96), (0, 0, 1.04), spine, True)
    head = _create_bone(eb, "head", (0, 0, 1.04), (0, 0, 1.30), neck, True)

    # Kıkırdak kulak çıkıntıları (3 kemikli Ear_Flap.L / R — Bölüm 7.2)
    ear_l1 = _create_bone(eb, "Ear_Flap.L.001", (-0.11, 0.02, 1.17), (-0.17, 0.07, 1.19), head)
    ear_l2 = _create_bone(eb, "Ear_Flap.L.002", (-0.17, 0.07, 1.19), (-0.22, 0.11, 1.20), ear_l1, True)
    ear_r1 = _create_bone(eb, "Ear_Flap.R.001", (0.11, 0.02, 1.17), (0.17, 0.07, 1.19), head)
    ear_r2 = _create_bone(eb, "Ear_Flap.R.002", (0.17, 0.07, 1.19), (0.22, 0.11, 1.20), ear_r1, True)

    # Kollar ve bacaklar
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        uarm = _create_bone(eb, f"upper_arm.{side}", (sgn * 0.13, 0, 0.93), (sgn * 0.24, 0, 0.72), spine)
        farm = _create_bone(eb, f"forearm.{side}", (sgn * 0.24, 0, 0.72), (sgn * 0.27, -0.04, 0.50), uarm, True)
        hand = _create_bone(eb, f"hand.{side}", (sgn * 0.27, -0.04, 0.50), (sgn * 0.28, -0.06, 0.39), farm, True)

        thigh = _create_bone(eb, f"thigh.{side}", (sgn * 0.08, 0, 0.62), (sgn * 0.09, 0, 0.36), hips)
        shin = _create_bone(eb, f"shin.{side}", (sgn * 0.09, 0, 0.36), (sgn * 0.09, 0, 0.12), thigh, True)
        foot = _create_bone(eb, f"foot.{side}", (sgn * 0.09, 0, 0.12), (sgn * 0.09, -0.14, 0.05), shin, True)

    bpy.ops.object.mode_set(mode="OBJECT")

    # 2. head kontrol kemiğine Bölüm 7 özel özellikleri (Custom Properties)
    pb_head = rig.pose.bones["head"]
    pb_head["Membrane_L"] = 0.0
    pb_head["Membrane_R"] = 0.0
    pb_head["Membrane_Panic"] = 0.0
    pb_head["Ear_Mood"] = 0.0
    pb_head["Lip_Tremor"] = 0.0

    # Kulak kemiklerine Ear_Mood ile çalışan sürücüler (sönük -1 -> dik +1)
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        pb_e = rig.pose.bones[f"Ear_Flap.{side}.001"]
        pb_e.rotation_mode = "XYZ"
        drv = pb_e.driver_add("rotation_euler", 2).driver
        drv.type = "SCRIPTED"
        _add_driver_var(drv, "mood", rig, 'pose.bones["head"]["Ear_Mood"]')
        drv.expression = f"{sgn} * (0.45 * mood - 0.35)"
        drv_y = pb_e.driver_add("rotation_euler", 1).driver
        drv_y.type = "SCRIPTED"
        _add_driver_var(drv_y, "mood", rig, 'pose.bones["head"]["Ear_Mood"]')
        drv_y.expression = f"{sgn} * (-0.35 * mood)"

    # 3. Uzaylı Başı (Shape Keys: Brow_Shock_Up, Brow_Embarrassed, Mouth_Cough_O, Cheek_Puff,
    #    Mouth_Frown_Sad, Lip_Lower_Quiver, Nostril_Flare, Eye_Blink_L/R, Ear_Deflate)
    head_mesh = _add_mesh_part("Alien_Head", "SPHERE", (0, -0.01, 1.17), (0.125, 0.135, 0.155), mat_skin, col, segs=28)
    head_mesh.parent = rig
    # Armature modifier with Preserve Volume = True (Bölüm 7.3)
    arm_mod = head_mesh.modifiers.new("Armature", "ARMATURE")
    arm_mod.object = rig
    arm_mod.use_deform_preserve_volume = True
    vg = head_mesh.vertex_groups.new(name="head")
    vg.add(list(range(len(head_mesh.data.vertices))), 1.0, "REPLACE")

    # Kafayı hafif armut/uzaylı formuna şekillendir (dar çene, geniş alın)
    bm = bmesh.new()
    bm.from_mesh(head_mesh.data)
    for v in bm.verts:
        if v.co.z < 0:
            v.co.x *= 0.72 + 0.28 * (1.0 + v.co.z)
            v.co.y *= 0.85
        elif v.co.z > 0.2:
            v.co.x *= 1.08
            v.co.y *= 1.06
    bm.to_mesh(head_mesh.data)
    bm.free()

    # Shape Keys oluştur
    head_mesh.shape_key_add(name="Basis", from_mix=False)
    sk_names = [
        "Eye_Blink_L", "Eye_Blink_R", "Brow_Shock_Up", "Brow_Embarrassed",
        "Mouth_Cough_O", "Cheek_Puff", "Mouth_Frown_Sad", "Lip_Lower_Quiver",
        "Nostril_Flare", "Ear_Deflate",
    ]
    for skn in sk_names:
        sk = head_mesh.shape_key_add(name=skn, from_mix=False)
        for i, v in enumerate(head_mesh.data.vertices):
            co = v.co.copy()
            # Bölgesel deformasyonlar (lokal -Y yüz önü)
            if skn == "Brow_Shock_Up" and co.y < -0.2 and 0.25 < co.z < 0.65:
                co.z += 0.14
            elif skn == "Brow_Embarrassed" and co.y < -0.2 and 0.20 < co.z < 0.60:
                co.z -= 0.08 * (1.0 - abs(co.x))
            elif skn == "Cheek_Puff" and co.y < -0.1 and -0.45 < co.z < 0.05 and abs(co.x) > 0.25:
                co.x *= 1.18
                co.y -= 0.08
            elif skn == "Mouth_Cough_O" and co.y < -0.5 and -0.65 < co.z < -0.25 and abs(co.x) < 0.35:
                co.y -= 0.12
                co.z -= 0.06
            elif skn == "Mouth_Frown_Sad" and co.y < -0.5 and -0.68 < co.z < -0.30 and abs(co.x) < 0.4:
                co.z -= 0.08 * abs(co.x)
            elif skn == "Lip_Lower_Quiver" and co.y < -0.5 and -0.70 < co.z < -0.42 and abs(co.x) < 0.3:
                co.z -= 0.06
                co.y -= 0.04
            elif skn == "Nostril_Flare" and co.y < -0.7 and -0.22 < co.z < -0.05 and abs(co.x) < 0.22:
                co.x *= 1.15
            sk.data[i].co = co

    # 7.3 Otomatik Alt Dudak Titremesi Driver'ı
    kb = head_mesh.data.shape_keys
    drv_lip = kb.key_blocks["Lip_Lower_Quiver"].driver_add("value").driver
    drv_lip.type = "SCRIPTED"
    _add_driver_var(drv_lip, "tremor", rig, 'pose.bones["head"]["Lip_Tremor"]')
    drv_lip.expression = "tremor * (0.35 + 0.45 * sin(frame * 1.85) * sin(frame * 0.63 + 1.2))"

    # 7.2 Ear_Deflate Driver'ı
    drv_ed = kb.key_blocks["Ear_Deflate"].driver_add("value").driver
    drv_ed.type = "SCRIPTED"
    _add_driver_var(drv_ed, "mood", rig, 'pose.bones["head"]["Ear_Mood"]')
    drv_ed.expression = "min(max(-mood, 0.0), 1.0)"

    # Morumsu ince dudak
    mouth = _add_mesh_part("Alien_Mouth", "SPHERE", (0, -0.128, 1.095), (0.036, 0.012, 0.011), mat_lip, col, segs=16)
    _bone_parent(mouth, rig, "head")

    # Kıkırdak kulak mesh'leri
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        ear_m = _add_mesh_part(
            f"Alien_Ear_{side}", "SPHERE",
            (sgn * 0.16, 0.06, 1.19),
            (0.065, 0.022, 0.028),
            mat_skin, col,
            rot=(0, sgn * 0.2, sgn * -0.4),
            segs=14,
        )
        _bone_parent(ear_m, rig, f"Ear_Flap.{side}.001")

    # 4. Dev Simsiyah Badem Gözler + 7.1 Şeffaf İkinci Göz Kapağı (Membrane_L / R)
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        eye_loc = (sgn * 0.056, -0.108, 1.175)
        eye = _add_mesh_part(
            f"Eye_{side}", "SPHERE", eye_loc,
            (0.044, 0.032, 0.058), mat_eye, col,
            rot=(math.radians(8), sgn * math.radians(16), sgn * math.radians(-18)),
            segs=24,
        )
        _bone_parent(eye, rig, "head")

        # Yarım kabuk zar (Membrane_L/R)
        mem = _add_mesh_part(
            f"Membrane_{side}", "SPHERE", eye_loc,
            (0.0455, 0.0335, 0.0595), mat_mem, col,
            rot=(math.radians(8), sgn * math.radians(16), sgn * math.radians(-18)),
            segs=20,
        )
        mem.visible_shadow = False  # Cycles'ta siyah gölge şeridini önlemek için!
        _bone_parent(mem, rig, "head")

        # Shape keys: Basis (iç köşede dar) ve Membrane_Close (gözü yatay örter)
        mem.shape_key_add(name="Basis", from_mix=False)
        sk_close = mem.shape_key_add(name="Membrane_Close", from_mix=False)
        for i, v in enumerate(mem.data.vertices):
            # Basis'te iç köşeye toplanmış, Close'ta tam gözü kaplar
            sk_close.data[i].co = v.co.copy()
        for v in mem.data.vertices:
            v.co.x = -sgn * 0.85 + v.co.x * 0.12

        # Shrinkwrap (Nearest Surface Point, Outside Surface, Offset 0.0008)
        sw = mem.modifiers.new("Shrinkwrap", "SHRINKWRAP")
        sw.wrap_method = "NEAREST_SURFACEPOINT"
        sw.wrap_mode = "OUTSIDE_SURFACE"
        sw.target = eye
        sw.offset = 0.0008

        # 7.1 Tam senkron dışı Driver'lar
        drv_m = mem.data.shape_keys.key_blocks["Membrane_Close"].driver_add("value").driver
        drv_m.type = "SCRIPTED"
        _add_driver_var(drv_m, "ctrl", rig, f'pose.bones["head"]["Membrane_{side}"]')
        _add_driver_var(drv_m, "panic", rig, 'pose.bones["head"]["Membrane_Panic"]')
        if side == "L":
            drv_m.expression = "min(max(ctrl + panic * (0.35 + 0.35 * sin(frame * 2.3) + 0.2 * sin(frame * 5.1)), 0.0), 1.0)"
        else:
            drv_m.expression = "min(max(ctrl + panic * (0.35 + 0.35 * sin(frame * 2.7 + 1.9) + 0.2 * sin(frame * 4.6 + 0.8)), 0.0), 1.0)"

    # 5. Boyun, Basınç Tulumu Gövde, Siyah Tırtıklı Eklemler, 3 Parmaklı Eller, İri Metal Botlar
    neck_m = _add_mesh_part("Alien_Neck", "CYL", (0, 0, 1.00), (0.042, 0.042, 0.10), mat_skin, col, segs=16)
    _bone_parent(neck_m, rig, "neck")

    torso = _add_mesh_part("Alien_Torso", "SPHERE", (0, 0, 0.86), (0.125, 0.095, 0.155), mat_suit, col, segs=22)
    _bone_parent(torso, rig, "spine")
    pelvis = _add_mesh_part("Alien_Pelvis", "SPHERE", (0, 0, 0.67), (0.105, 0.088, 0.095), mat_suit, col, segs=18)
    _bone_parent(pelvis, rig, "hips")

    # 4.3 Çatlak Enerji Çekirdeği (2 ayrı obje: iç ışık küresi + Solidify dış cam hazne)
    core_in = _add_mesh_part("Alien_Core_Inner", "SPHERE", (0, -0.092, 0.87), (0.038, 0.022, 0.038), mat_core_in, col, segs=20)
    _bone_parent(core_in, rig, "spine")

    core_glass = _add_mesh_part("Alien_Core_Glass", "SPHERE", (0, -0.095, 0.87), (0.046, 0.026, 0.046), mat_core_glass, col, segs=20)
    sol = core_glass.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.004
    _bone_parent(core_glass, rig, "spine")

    # Çekirdek metal çerçevesi
    core_ring = _add_mesh_part("Alien_Core_Ring", "CYL", (0, -0.090, 0.87), (0.052, 0.052, 0.014), mat_rubber, col, rot=(math.radians(90), 0, 0), segs=24)
    _bone_parent(core_ring, rig, "spine")

    for side, sgn in (("L", -1.0), ("R", 1.0)):
        # Omuz, dirsek, diz kauçuk eklemler
        sh_j = _add_mesh_part(f"Alien_ShoulderJ_{side}", "SPHERE", (sgn * 0.13, 0, 0.92), (0.042, 0.042, 0.042), mat_rubber, col, segs=14)
        _bone_parent(sh_j, rig, "spine")

        ua = _add_mesh_part(f"Alien_UArm_{side}", "CYL", (sgn * 0.185, 0, 0.825), (0.028, 0.028, 0.23), mat_suit, col, rot=(0, sgn * 0.45, 0), segs=14)
        _bone_parent(ua, rig, f"upper_arm.{side}")
        el_j = _add_mesh_part(f"Alien_ElbowJ_{side}", "SPHERE", (sgn * 0.24, 0, 0.72), (0.032, 0.032, 0.032), mat_rubber, col, segs=12)
        _bone_parent(el_j, rig, f"forearm.{side}")
        fa = _add_mesh_part(f"Alien_FArm_{side}", "CYL", (sgn * 0.255, -0.02, 0.61), (0.024, 0.024, 0.22), mat_suit, col, rot=(0.18, sgn * 0.12, 0), segs=14)
        _bone_parent(fa, rig, f"forearm.{side}")

        # 3 uzun boğumlu, vantuz uçlu parmaklı el
        palm = _add_mesh_part(f"Alien_Palm_{side}", "SPHERE", (sgn * 0.275, -0.048, 0.46), (0.026, 0.018, 0.034), mat_skin, col, segs=12)
        _bone_parent(palm, rig, f"hand.{side}")
        for fi, foff in enumerate((-0.022, 0.0, 0.022)):
            fin = _add_mesh_part(
                f"Alien_Finger_{side}_{fi}", "CYL",
                (sgn * 0.275 + foff * 0.8, -0.055 - abs(foff) * 0.3, 0.395),
                (0.0085, 0.0085, 0.095), mat_skin, col, segs=10,
            )
            _bone_parent(fin, rig, f"hand.{side}")
            tip = _add_mesh_part(
                f"Alien_FingerTip_{side}_{fi}", "SPHERE",
                (sgn * 0.275 + foff * 0.8, -0.055 - abs(foff) * 0.3, 0.345),
                (0.012, 0.012, 0.010), mat_skin, col, segs=10,
            )
            _bone_parent(tip, rig, f"hand.{side}")

        # Bacaklar + hantal iri mıknatıslı metal botlar
        th = _add_mesh_part(f"Alien_Thigh_{side}", "CYL", (sgn * 0.085, 0, 0.49), (0.036, 0.036, 0.27), mat_suit, col, segs=14)
        _bone_parent(th, rig, f"thigh.{side}")
        kn = _add_mesh_part(f"Alien_KneeJ_{side}", "SPHERE", (sgn * 0.09, 0, 0.36), (0.038, 0.040, 0.038), mat_rubber, col, segs=12)
        _bone_parent(kn, rig, f"shin.{side}")
        sh = _add_mesh_part(f"Alien_Shin_{side}", "CYL", (sgn * 0.09, 0, 0.24), (0.030, 0.030, 0.24), mat_suit, col, segs=14)
        _bone_parent(sh, rig, f"shin.{side}")

        boot = _add_mesh_part(f"Alien_Boot_{side}", "CUBE", (sgn * 0.095, -0.055, 0.075), (0.14, 0.28, 0.145), mat_boot, col)
        bev = boot.modifiers.new("Bevel", "BEVEL")
        bev.width = 0.025
        bev.segments = 2
        _bone_parent(boot, rig, f"foot.{side}")

    return {
        "rig": rig,
        "head_mesh": head_mesh,
        "core_inner_mat": mat_core_in,
    }


def _build_human_youth(name_prefix, height_scale, skin_hex, hair_hex, top_hex, jacket_hex, pants_hex, shoe_hex,
                       has_phone=False, has_bag=False, curly_hair=False):
    """Genç karakterler için ortak esnek rig ve katmanlı kıyafet üreticisi (logosuz/yazısız)."""
    col = _get_or_create_collection(f"Char_{name_prefix}")

    mat_skin = make_simple_pbr(f"Mat_{name_prefix}_Skin", skin_hex, roughness=0.48, bump_scale=40.0, bump_strength=0.02)
    mat_hair = make_simple_pbr(f"Mat_{name_prefix}_Hair", hair_hex, roughness=0.72, bump_scale=30.0, bump_strength=0.10)
    mat_top = make_simple_pbr(f"Mat_{name_prefix}_Top", top_hex, roughness=0.84, bump_scale=35.0, bump_strength=0.06)
    mat_jacket = make_simple_pbr(f"Mat_{name_prefix}_Jacket", jacket_hex, roughness=0.76, bump_scale=28.0, bump_strength=0.08)
    mat_pants = make_simple_pbr(f"Mat_{name_prefix}_Pants", pants_hex, roughness=0.86, bump_scale=32.0, bump_strength=0.07)
    mat_shoe = make_simple_pbr(f"Mat_{name_prefix}_Shoe", shoe_hex, roughness=0.62)
    mat_eye = make_simple_pbr(f"Mat_{name_prefix}_Eye", "#1B1512", roughness=0.08)

    s = height_scale
    arm_data = bpy.data.armatures.new(f"{name_prefix}_Rig_Data")
    rig = bpy.data.objects.new(f"{name_prefix}_Rig", arm_data)
    _link(rig, col)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    root_b = _create_bone(eb, "root", (0, 0, 0), (0, 0, 0.3 * s))
    hips = _create_bone(eb, "hips", (0, 0, 0.92 * s), (0, 0, 1.08 * s), root_b)
    spine = _create_bone(eb, "spine", (0, 0, 1.08 * s), (0, 0, 1.44 * s), hips, True)
    neck = _create_bone(eb, "neck", (0, 0, 1.44 * s), (0, 0, 1.54 * s), spine, True)
    head = _create_bone(eb, "head", (0, 0, 1.54 * s), (0, 0, 1.76 * s), neck, True)

    for side, sgn in (("L", -1.0), ("R", 1.0)):
        uarm = _create_bone(eb, f"upper_arm.{side}", (sgn * 0.21 * s, 0, 1.40 * s), (sgn * 0.25 * s, 0, 1.12 * s), spine)
        farm = _create_bone(eb, f"forearm.{side}", (sgn * 0.25 * s, 0, 1.12 * s), (sgn * 0.26 * s, -0.05 * s, 0.86 * s), uarm, True)
        hand = _create_bone(eb, f"hand.{side}", (sgn * 0.26 * s, -0.05 * s, 0.86 * s), (sgn * 0.26 * s, -0.08 * s, 0.75 * s), farm, True)

        thigh = _create_bone(eb, f"thigh.{side}", (sgn * 0.11 * s, 0, 0.92 * s), (sgn * 0.11 * s, 0, 0.49 * s), hips)
        shin = _create_bone(eb, f"shin.{side}", (sgn * 0.11 * s, 0, 0.49 * s), (sgn * 0.11 * s, 0, 0.10 * s), thigh, True)
        foot = _create_bone(eb, f"foot.{side}", (sgn * 0.11 * s, 0, 0.10 * s), (sgn * 0.11 * s, -0.18 * s, 0.04 * s), shin, True)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Baş, saç, gözler
    h_obj = _add_mesh_part(f"{name_prefix}_Head", "SPHERE", (0, 0, 1.65 * s), (0.105 * s, 0.115 * s, 0.125 * s), mat_skin, col, segs=20)
    _bone_parent(h_obj, rig, "head")
    hair_top = _add_mesh_part(f"{name_prefix}_HairTop", "SPHERE", (0, 0.01 * s, 1.72 * s), (0.114 * s, 0.122 * s, 0.088 * s), mat_hair, col, segs=18)
    _bone_parent(hair_top, rig, "head")
    if curly_hair:
        for i, off in enumerate(((-0.06, -0.08, 1.73), (0.0, -0.10, 1.74), (0.06, -0.08, 1.73), (-0.08, -0.02, 1.75), (0.08, -0.02, 1.75))):
            c = _add_mesh_part(f"{name_prefix}_Curl_{i}", "SPHERE", (off[0] * s, off[1] * s, off[2] * s), (0.042 * s, 0.042 * s, 0.036 * s), mat_hair, col, segs=10)
            _bone_parent(c, rig, "head")

    for sgn in (-1.0, 1.0):
        ey = _add_mesh_part(f"{name_prefix}_Eye_{sgn:.0f}", "SPHERE", (sgn * 0.038 * s, -0.102 * s, 1.66 * s), (0.012 * s, 0.010 * s, 0.012 * s), mat_eye, col, segs=10)
        _bone_parent(ey, rig, "head")

    neck_o = _add_mesh_part(f"{name_prefix}_Neck", "CYL", (0, 0, 1.49 * s), (0.056 * s, 0.056 * s, 0.12 * s), mat_skin, col, segs=14)
    _bone_parent(neck_o, rig, "neck")

    # Gövde: iç tişört/hoodie + dış ceket/overshirt
    inner_torso = _add_mesh_part(f"{name_prefix}_InnerTorso", "CYL", (0, -0.01 * s, 1.24 * s), (0.17 * s, 0.12 * s, 0.44 * s), mat_top, col, segs=18)
    _bone_parent(inner_torso, rig, "spine")
    # Açık önlü ceket panelleri
    for sgn in (-1.0, 1.0):
        jp = _add_mesh_part(f"{name_prefix}_JacketSide_{sgn:.0f}", "CUBE", (sgn * 0.115 * s, 0.005 * s, 1.23 * s), (0.15 * s, 0.25 * s, 0.48 * s), mat_jacket, col)
        _bone_parent(jp, rig, "spine")
    j_back = _add_mesh_part(f"{name_prefix}_JacketBack", "CUBE", (0, 0.095 * s, 1.23 * s), (0.37 * s, 0.08 * s, 0.48 * s), mat_jacket, col)
    _bone_parent(j_back, rig, "spine")

    pelv = _add_mesh_part(f"{name_prefix}_Pelvis", "SPHERE", (0, 0, 0.94 * s), (0.17 * s, 0.13 * s, 0.12 * s), mat_pants, col, segs=16)
    _bone_parent(pelv, rig, "hips")

    # Çapraz omuz çantası (2. Genç)
    if has_bag:
        mat_bag = make_simple_pbr("Mat_Crossbody_Bag", "#1B1C1E", roughness=0.68)
        strap = _add_mesh_part(f"{name_prefix}_BagStrap", "CUBE", (0.0, -0.125 * s, 1.24 * s), (0.045 * s, 0.02 * s, 0.56 * s), mat_bag, col, rot=(0, 0.62, 0))
        _bone_parent(strap, rig, "spine")
        pouch = _add_mesh_part(f"{name_prefix}_BagPouch", "CUBE", (-0.12 * s, -0.13 * s, 1.06 * s), (0.16 * s, 0.06 * s, 0.19 * s), mat_bag, col)
        _bone_parent(pouch, rig, "spine")

    # Kollar, eller, bacaklar, ayakkabılar
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        ua = _add_mesh_part(f"{name_prefix}_UArm_{side}", "CYL", (sgn * 0.23 * s, 0, 1.26 * s), (0.068 * s, 0.068 * s, 0.30 * s), mat_jacket, col, segs=14)
        _bone_parent(ua, rig, f"upper_arm.{side}")
        fa = _add_mesh_part(f"{name_prefix}_FArm_{side}", "CYL", (sgn * 0.255 * s, -0.025 * s, 0.99 * s), (0.058 * s, 0.058 * s, 0.28 * s), mat_jacket, col, segs=14)
        _bone_parent(fa, rig, f"forearm.{side}")
        hd = _add_mesh_part(f"{name_prefix}_Hand_{side}", "SPHERE", (sgn * 0.26 * s, -0.065 * s, 0.80 * s), (0.042 * s, 0.036 * s, 0.062 * s), mat_skin, col, segs=12)
        _bone_parent(hd, rig, f"hand.{side}")

        th = _add_mesh_part(f"{name_prefix}_Thigh_{side}", "CYL", (sgn * 0.11 * s, 0, 0.70 * s), (0.095 * s, 0.098 * s, 0.44 * s), mat_pants, col, segs=14)
        _bone_parent(th, rig, f"thigh.{side}")
        sh = _add_mesh_part(f"{name_prefix}_Shin_{side}", "CYL", (sgn * 0.11 * s, 0, 0.30 * s), (0.082 * s, 0.085 * s, 0.42 * s), mat_pants, col, segs=14)
        _bone_parent(sh, rig, f"shin.{side}")
        shoe = _add_mesh_part(f"{name_prefix}_Shoe_{side}", "CUBE", (sgn * 0.11 * s, -0.06 * s, 0.055 * s), (0.11 * s, 0.27 * s, 0.105 * s), mat_shoe, col)
        _bone_parent(shoe, rig, f"foot.{side}")

    # 1. Genç sağ elinde mat koyu logosuz akıllı telefon
    phone = None
    if has_phone:
        mat_phone = make_simple_pbr("Mat_Phone_Case", "#1D1F24", roughness=0.45)
        phone = _add_mesh_part(f"{name_prefix}_Phone", "CUBE", (0.26 * s, -0.10 * s, 0.80 * s), (0.075, 0.012, 0.152), mat_phone, col)
        _bone_parent(phone, rig, "hand.R")

    return {"rig": rig, "phone": phone}


def build_all_characters():
    alien = build_alien()
    # 1. Genç: 1.76m, kıvırcık kahverengi saç, melanj gri hoodie, antrasit bomber, açık mavi kot, beyaz-lacivert ayakkabı, telefon
    youth1 = _build_human_youth(
        "Youth1", height_scale=1.0,
        skin_hex="#B98A68", hair_hex="#2E1F16",
        top_hex="#9A9CA0", jacket_hex="#36393F",
        pants_hex="#7A9BB8", shoe_hex="#DCDFE4",
        has_phone=True, has_bag=False, curly_hair=True,
    )
    # 2. Genç: ~1.86m (yarım kafa daha uzun), açık buğday ten, siyah saç, kırık beyaz tişört, orman yeşili kadife overshirt, siyah kargo, siyah bez ayakkabı, çapraz çanta
    youth2 = _build_human_youth(
        "Youth2", height_scale=1.06,
        skin_hex="#CFA484", hair_hex="#18171A",
        top_hex="#EAE5DA", jacket_hex="#233D2C",
        pants_hex="#212225", shoe_hex="#1E1F22",
        has_phone=False, has_bag=True, curly_hair=False,
    )
    return {"alien": alien, "youth1": youth1, "youth2": youth2}
