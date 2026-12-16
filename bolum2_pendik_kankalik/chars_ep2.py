"""
Meydanda Sert İniş – Bölüm 2: Stilize 3D Karakterler (Uzaylı + Örgü Bere, 1. Genç, 2. Genç)
- Uzaylı (~1.30m): Pürüzsüz yarı saydam turkuaz alt tonlu cilt, dev cam gibi siyah gözler
  (belirgin stilize beyaz ışık yansımaları / catchlights), abartılı esneyen kıkırdak kulaklar,
  parlayan çatlak çekirdek, hantal metal botlar, ve Sahne 5'te takılan koyu antrasit örgü bere (#2B2D33).
- 1. Genç (~1.76m): Köşeli okunaklı kıvırcık saç, melanj gri kapüşonlu + antrasit bomber, açık mavi kot.
- 2. Genç (~1.86m): Kırık beyaz fitilli tişört + açık orman yeşili kadife gömlek ceket, siyah kargo,
  çapraz çanta, gümüş zincir, ip bileklik.
Sıfır yazı / logo kuralı.
"""

import math
import bpy
from mathutils import Vector, Matrix

from materials_ep2 import (
    hex_rgba,
    make_painterly_mat,
    make_stylized_alien_skin_mat,
)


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


def _bone_parent(obj, rig, bone_name):
    bpy.context.view_layer.update()
    pb = rig.pose.bones[bone_name]
    tmat = rig.matrix_world @ pb.matrix @ Matrix.Translation((0.0, pb.length, 0.0))
    obj.parent = rig
    obj.parent_type = "BONE"
    obj.parent_bone = bone_name
    obj.matrix_parent_inverse = tmat.inverted()


def _create_bone(eb, name, h, t, parent=None, connect=False):
    b = eb.new(name)
    b.head = Vector(h)
    b.tail = Vector(t)
    if parent:
        b.parent = parent
        b.use_connect = connect
    return b


def _part(name, prim, loc, scale, mat, col, rot=(0, 0, 0), segs=18):
    if prim == "SPHERE":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=12, radius=1.0, location=loc, rotation=rot)
    elif prim == "CYL":
        bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=1.0, depth=1.0, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    if mat:
        o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    _link(o, col)
    return o


def build_stylized_alien():
    col = _col("Ep2_Char_Alien")
    mat_skin = make_stylized_alien_skin_mat()
    mat_eye = make_painterly_mat("Mat_Ep2_AlienEye", "#05070B", roughness=0.02, coat=1.0, bump_strength=0.0)
    mat_catch = make_painterly_mat("Mat_Ep2_Catchlight", "#FFFFFF", emission_hex="#FFFFFF", emission_strength=6.0, bump_strength=0.0)
    mat_suit = make_painterly_mat("Mat_Ep2_AlienSuit", "#8C92A0", "#A6ACB8", roughness=0.34, metallic=0.58)
    mat_rub = make_painterly_mat("Mat_Ep2_AlienRub", "#1D1F26", roughness=0.68)
    mat_boot = make_painterly_mat("Mat_Ep2_AlienBoot", "#49505C", "#5E6573", roughness=0.38, metallic=0.80)
    mat_lip = make_painterly_mat("Mat_Ep2_AlienLip", "#6D5475", roughness=0.35, bump_strength=0.0)
    mat_beanie = make_painterly_mat("Mat_Ep2_Beanie", "#2B2D33", "#3B3E47", roughness=0.88, brush_scale=28.0, bump_strength=0.22)

    # Parlayan turkuaz çekirdek (Emission animasyonlu)
    mat_core = bpy.data.materials.new("Mat_Ep2_Core")
    mat_core.use_nodes = True
    nt = mat_core.node_tree
    nt.nodes.clear()
    oc = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = hex_rgba("#18F0E8")
    em.inputs["Strength"].default_value = 7.5
    nt.links.new(em.outputs["Emission"], oc.inputs["Surface"])

    # Armature
    ad = bpy.data.armatures.new("Alien_Ep2_Rig_Data")
    rig = bpy.data.objects.new("Alien_Ep2_Rig", ad)
    _link(rig, col)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = ad.edit_bones
    root = _create_bone(eb, "root", (0, 0, 0), (0, 0, 0.25))
    hips = _create_bone(eb, "hips", (0, 0, 0.62), (0, 0, 0.76), root)
    spine = _create_bone(eb, "spine", (0, 0, 0.76), (0, 0, 0.96), hips, True)
    neck = _create_bone(eb, "neck", (0, 0, 0.96), (0, 0, 1.04), spine, True)
    head = _create_bone(eb, "head", (0, 0, 1.04), (0, 0, 1.32), neck, True)
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        _create_bone(eb, f"Ear_Flap.{side}", (sgn * 0.12, 0.02, 1.18), (sgn * 0.23, 0.08, 1.21), head)
        ua = _create_bone(eb, f"upper_arm.{side}", (sgn * 0.13, 0, 0.93), (sgn * 0.23, 0, 0.72), spine)
        fa = _create_bone(eb, f"forearm.{side}", (sgn * 0.23, 0, 0.72), (sgn * 0.26, -0.05, 0.50), ua, True)
        _create_bone(eb, f"hand.{side}", (sgn * 0.26, -0.05, 0.50), (sgn * 0.27, -0.08, 0.40), fa, True)
        th = _create_bone(eb, f"thigh.{side}", (sgn * 0.08, 0, 0.62), (sgn * 0.09, 0, 0.36), hips)
        sh = _create_bone(eb, f"shin.{side}", (sgn * 0.09, 0, 0.36), (sgn * 0.09, 0, 0.12), th, True)
        _create_bone(eb, f"foot.{side}", (sgn * 0.09, 0, 0.12), (sgn * 0.09, -0.14, 0.05), sh, True)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Büyük ifadeli stilize kafa + dev cam gözler + stilize beyaz ışık yansıması (catchlights) + gülümseyebilen dudak
    hd = _part("Ep2_Alien_Head", "SPHERE", (0, -0.01, 1.18), (0.135, 0.142, 0.162), mat_skin, col, segs=24)
    _bone_parent(hd, rig, "head")
    mouth = _part("Ep2_Alien_Mouth", "SPHERE", (0, -0.138, 1.095), (0.042, 0.012, 0.012), mat_lip, col, segs=16)
    _bone_parent(mouth, rig, "head")

    for side, sgn in (("L", -1.0), ("R", 1.0)):
        eye = _part(f"Ep2_Alien_Eye_{side}", "SPHERE", (sgn * 0.058, -0.115, 1.185), (0.048, 0.032, 0.062), mat_eye, col, rot=(0.12, sgn * 0.22, sgn * -0.25), segs=20)
        _bone_parent(eye, rig, "head")
        # Stilize beyaz specular catchlight (animasyon stili canlılık!)
        cl = _part(f"Ep2_Alien_Catch_{side}", "SPHERE", (sgn * 0.044, -0.146, 1.210), (0.011, 0.006, 0.013), mat_catch, col, segs=10)
        _bone_parent(cl, rig, "head")
        ear = _part(f"Ep2_Alien_Ear_{side}", "SPHERE", (sgn * 0.18, 0.05, 1.195), (0.082, 0.022, 0.030), mat_skin, col, rot=(0, sgn * -0.15, sgn * -0.35), segs=14)
        _bone_parent(ear, rig, f"Ear_Flap.{side}")

    # 5.6 Koyu antrasit kalın örgü bere (#2B2D33 — Sahne 5'te Kare 1249'da görünür, kulaklar alt kenardan dışarı fırlar!)
    beanie = _part("Ep2_Alien_Beanie", "SPHERE", (0.01, 0.005, 1.265), (0.145, 0.150, 0.118), mat_beanie, col, rot=(math.radians(-12), math.radians(10), 0), segs=24)
    brim = _part("Ep2_Alien_BeanieRim", "CYL", (0.01, 0.0, 1.245), (0.148, 0.152, 0.052), mat_beanie, col, rot=(math.radians(-12), math.radians(10), 0), segs=24)
    brim.parent = beanie
    brim.matrix_parent_inverse = beanie.matrix_world.inverted()
    _bone_parent(beanie, rig, "head")

    # Gövde, çekirdek, ince uzuvlar, iri metal botlar
    _bone_parent(_part("Ep2_Alien_Neck", "CYL", (0, 0, 1.00), (0.042, 0.042, 0.10), mat_skin, col), rig, "neck")
    _bone_parent(_part("Ep2_Alien_Torso", "SPHERE", (0, 0, 0.86), (0.125, 0.095, 0.155), mat_suit, col), rig, "spine")
    _bone_parent(_part("Ep2_Alien_Pelvis", "SPHERE", (0, 0, 0.67), (0.105, 0.088, 0.095), mat_suit, col), rig, "hips")
    _bone_parent(_part("Ep2_Alien_Core", "SPHERE", (0, -0.095, 0.87), (0.042, 0.022, 0.042), mat_core, col), rig, "spine")

    for side, sgn in (("L", -1.0), ("R", 1.0)):
        _bone_parent(_part(f"Ep2_A_Sh_{side}", "SPHERE", (sgn * 0.13, 0, 0.92), (0.042, 0.042, 0.042), mat_rub, col), rig, "spine")
        _bone_parent(_part(f"Ep2_A_UA_{side}", "CYL", (sgn * 0.18, 0, 0.825), (0.028, 0.028, 0.23), mat_suit, col, rot=(0, sgn * 0.42, 0)), rig, f"upper_arm.{side}")
        _bone_parent(_part(f"Ep2_A_FA_{side}", "CYL", (sgn * 0.245, -0.025, 0.61), (0.024, 0.024, 0.22), mat_suit, col, rot=(0.18, sgn * 0.12, 0)), rig, f"forearm.{side}")
        _bone_parent(_part(f"Ep2_A_Hd_{side}", "SPHERE", (sgn * 0.265, -0.06, 0.45), (0.032, 0.022, 0.044), mat_skin, col), rig, f"hand.{side}")
        _bone_parent(_part(f"Ep2_A_Th_{side}", "CYL", (sgn * 0.085, 0, 0.49), (0.036, 0.036, 0.27), mat_suit, col), rig, f"thigh.{side}")
        _bone_parent(_part(f"Ep2_A_Shn_{side}", "CYL", (sgn * 0.09, 0, 0.24), (0.030, 0.030, 0.24), mat_suit, col), rig, f"shin.{side}")
        _bone_parent(_part(f"Ep2_A_Boot_{side}", "CUBE", (sgn * 0.095, -0.055, 0.075), (0.145, 0.28, 0.145), mat_boot, col), rig, f"foot.{side}")

    return {"rig": rig, "beanie": beanie, "core_mat": mat_core}


def _build_stylized_youth(prefix, s, skin_a, skin_b, hair_hex, top_hex, jacket_hex, pants_hex, shoe_hex, has_bag=False, curly=False):
    col = _col(f"Ep2_Char_{prefix}")
    m_skin = make_painterly_mat(f"Mat_Ep2_{prefix}_Skin", skin_a, skin_b, roughness=0.52)
    m_hair = make_painterly_mat(f"Mat_Ep2_{prefix}_Hair", hair_hex, roughness=0.72)
    m_top = make_painterly_mat(f"Mat_Ep2_{prefix}_Top", top_hex, roughness=0.84)
    m_jac = make_painterly_mat(f"Mat_Ep2_{prefix}_Jac", jacket_hex, roughness=0.76)
    m_pan = make_painterly_mat(f"Mat_Ep2_{prefix}_Pan", pants_hex, roughness=0.84)
    m_sho = make_painterly_mat(f"Mat_Ep2_{prefix}_Sho", shoe_hex, roughness=0.58)
    m_eye = make_painterly_mat(f"Mat_Ep2_{prefix}_Eye", "#141010", roughness=0.05, bump_strength=0.0)

    ad = bpy.data.armatures.new(f"{prefix}_Ep2_Rig_Data")
    rig = bpy.data.objects.new(f"{prefix}_Ep2_Rig", ad)
    _link(rig, col)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = ad.edit_bones
    root = _create_bone(eb, "root", (0, 0, 0), (0, 0, 0.3 * s))
    hips = _create_bone(eb, "hips", (0, 0, 0.92 * s), (0, 0, 1.08 * s), root)
    spine = _create_bone(eb, "spine", (0, 0, 1.08 * s), (0, 0, 1.44 * s), hips, True)
    neck = _create_bone(eb, "neck", (0, 0, 1.44 * s), (0, 0, 1.54 * s), spine, True)
    _create_bone(eb, "head", (0, 0, 1.54 * s), (0, 0, 1.78 * s), neck, True)
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        ua = _create_bone(eb, f"upper_arm.{side}", (sgn * 0.21 * s, 0, 1.40 * s), (sgn * 0.25 * s, 0, 1.12 * s), spine)
        fa = _create_bone(eb, f"forearm.{side}", (sgn * 0.25 * s, 0, 1.12 * s), (sgn * 0.26 * s, -0.05 * s, 0.86 * s), ua, True)
        _create_bone(eb, f"hand.{side}", (sgn * 0.26 * s, -0.05 * s, 0.86 * s), (sgn * 0.26 * s, -0.08 * s, 0.75 * s), fa, True)
        th = _create_bone(eb, f"thigh.{side}", (sgn * 0.11 * s, 0, 0.92 * s), (sgn * 0.11 * s, 0, 0.49 * s), hips)
        sh = _create_bone(eb, f"shin.{side}", (sgn * 0.11 * s, 0, 0.49 * s), (sgn * 0.11 * s, 0, 0.10 * s), th, True)
        _create_bone(eb, f"foot.{side}", (sgn * 0.11 * s, 0, 0.10 * s), (sgn * 0.11 * s, -0.18 * s, 0.04 * s), sh, True)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Stilize kafa, köşeli okunaklı saç kütleleri, hafif iri eller/ayakkabılar
    _bone_parent(_part(f"{prefix}_Head", "SPHERE", (0, 0, 1.66 * s), (0.112 * s, 0.118 * s, 0.132 * s), m_skin, col), rig, "head")
    _bone_parent(_part(f"{prefix}_Hair", "SPHERE", (0, 0.015 * s, 1.73 * s), (0.124 * s, 0.130 * s, 0.095 * s), m_hair, col), rig, "head")
    if curly:
        for i, o in enumerate(((-0.06, -0.09, 1.74), (0.0, -0.11, 1.75), (0.06, -0.09, 1.74))):
            _bone_parent(_part(f"{prefix}_Curl_{i}", "SPHERE", (o[0] * s, o[1] * s, o[2] * s), (0.046 * s, 0.044 * s, 0.040 * s), m_hair, col, segs=10), rig, "head")
    for sgn in (-1.0, 1.0):
        _bone_parent(_part(f"{prefix}_Eye_{sgn}", "SPHERE", (sgn * 0.04 * s, -0.108 * s, 1.67 * s), (0.014 * s, 0.010 * s, 0.014 * s), m_eye, col, segs=10), rig, "head")

    _bone_parent(_part(f"{prefix}_Neck", "CYL", (0, 0, 1.49 * s), (0.056 * s, 0.056 * s, 0.12 * s), m_skin, col), rig, "neck")
    _bone_parent(_part(f"{prefix}_Inner", "CYL", (0, -0.01 * s, 1.24 * s), (0.175 * s, 0.125 * s, 0.44 * s), m_top, col), rig, "spine")
    for sgn in (-1.0, 1.0):
        _bone_parent(_part(f"{prefix}_JacS_{sgn}", "CUBE", (sgn * 0.118 * s, 0.005 * s, 1.23 * s), (0.155 * s, 0.255 * s, 0.48 * s), m_jac, col), rig, "spine")
    _bone_parent(_part(f"{prefix}_JacB", "CUBE", (0, 0.098 * s, 1.23 * s), (0.38 * s, 0.08 * s, 0.48 * s), m_jac, col), rig, "spine")
    _bone_parent(_part(f"{prefix}_Pelv", "SPHERE", (0, 0, 0.94 * s), (0.175 * s, 0.135 * s, 0.12 * s), m_pan, col), rig, "hips")

    if has_bag:
        m_bag = make_painterly_mat("Mat_Ep2_Bag", "#1A1C22", roughness=0.68)
        m_sil = make_painterly_mat("Mat_Ep2_Chain", "#D8DCE4", roughness=0.2, metallic=0.95)
        _bone_parent(_part(f"{prefix}_BagStrap", "CUBE", (0, -0.13 * s, 1.24 * s), (0.045 * s, 0.02 * s, 0.56 * s), m_bag, col, rot=(0, 0.62, 0)), rig, "spine")
        _bone_parent(_part(f"{prefix}_BagPouch", "CUBE", (-0.12 * s, -0.135 * s, 1.06 * s), (0.16 * s, 0.06 * s, 0.19 * s), m_bag, col), rig, "spine")
        _bone_parent(_part(f"{prefix}_Chain", "CYL", (0, -0.065 * s, 1.43 * s), (0.068 * s, 0.068 * s, 0.008 * s), m_sil, col), rig, "spine")

    for side, sgn in (("L", -1.0), ("R", 1.0)):
        _bone_parent(_part(f"{prefix}_UA_{side}", "CYL", (sgn * 0.23 * s, 0, 1.26 * s), (0.072 * s, 0.072 * s, 0.30 * s), m_jac, col), rig, f"upper_arm.{side}")
        _bone_parent(_part(f"{prefix}_FA_{side}", "CYL", (sgn * 0.255 * s, -0.025 * s, 0.99 * s), (0.062 * s, 0.062 * s, 0.28 * s), m_jac, col), rig, f"forearm.{side}")
        _bone_parent(_part(f"{prefix}_Hd_{side}", "SPHERE", (sgn * 0.26 * s, -0.065 * s, 0.80 * s), (0.048 * s, 0.042 * s, 0.068 * s), m_skin, col), rig, f"hand.{side}")
        _bone_parent(_part(f"{prefix}_Th_{side}", "CYL", (sgn * 0.11 * s, 0, 0.70 * s), (0.098 * s, 0.102 * s, 0.44 * s), m_pan, col), rig, f"thigh.{side}")
        _bone_parent(_part(f"{prefix}_Sh_{side}", "CYL", (sgn * 0.11 * s, 0, 0.30 * s), (0.086 * s, 0.088 * s, 0.42 * s), m_pan, col), rig, f"shin.{side}")
        _bone_parent(_part(f"{prefix}_Sho_{side}", "CUBE", (sgn * 0.11 * s, -0.065 * s, 0.058 * s), (0.125 * s, 0.29 * s, 0.115 * s), m_sho, col), rig, f"foot.{side}")

    return {"rig": rig}


def build_all_ep2_characters():
    alien = build_stylized_alien()
    y1 = _build_stylized_youth("Youth1", 1.0, "#C4916E", "#B27E5D", "#2E1E15", "#9B9EA6", "#353842", "#7498BC", "#E2E5EC", has_bag=False, curly=True)
    y2 = _build_stylized_youth("Youth2", 1.06, "#D6A888", "#C29474", "#17171C", "#EDE8DC", "#21402D", "#1E2026", "#1A1C22", has_bag=True, curly=False)
    return {"alien": alien, "youth1": y1, "youth2": y2}
