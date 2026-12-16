"""
Meydanda Sert İniş v2 — Hunyuan3D-2 Gerçek 3B GLB Karakterler + Organik Auto-Rig
- /content/assets/{alien,youth1,youth2}.glb yüksek detaylı dokulu 3B mesh'leri içe aktarır.
- Her karakteri tam boyuna (1.30m / 1.76m / 1.86m) ve -Y yönüne hizalar.
- Sürekli Armature + ARMATURE_AUTO (heat-map skinning) + Preserve Volume = True uygular
  (sıfır kopuk uzuv / sıfır Playmobil görünümü!).
- Uzaylı göğsüne çatlak parlayan turkuaz enerji çekirdeği, gözlerine şeffaf yanlamasına
  kapanan Membrane_L/R + senkron dışı sinüs Driver'ları, 1. Genç sağ eline logosuz mat telefon ekler.
"""

import math
import os
import bpy
from mathutils import Vector, Matrix

from materials import (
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


def _add_driver_var(driver, var_name, target_id, data_path):
    var = driver.variables.new()
    var.name = var_name
    var.type = "SINGLE_PROP"
    var.targets[0].id = target_id
    var.targets[0].data_path = data_path
    return var


def _import_glb_as_single_mesh(glb_path, name, target_height, col, yaw_deg=0.0):
    """GLB dosyasını içe aktar, tek mesh olarak birleştir, zemine (Z=0) ve hedef boya hizala."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    added = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in added if o.type == "MESH"]
    if not meshes:
        raise RuntimeError(f"GLB içinde mesh bulunamadı: {glb_path}")

    # Tüm mesh'lerin dünya dönüşümlerini uygula ve tek mesh'te birleştir
    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = name

    # Artık kullanılmayan boş ebeveynleri temizle
    for o in added:
        if o != obj and o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)

    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # GLB front orientation: Hunyuan3D-2 genelde +Z (Blender'da -Y) veya +Y'ye bakar;
    # yaw_deg ile kesin hizala (varsayılan 0 -> yüzü -Y'ye dönük)
    if abs(yaw_deg) > 1e-3:
        obj.rotation_euler = (0.0, 0.0, math.radians(yaw_deg))
        bpy.ops.object.transform_apply(rotation=True)

    # Boyut ve taban hizalama (Z=0, X=0, Y=0)
    verts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    min_x = min(v.x for v in verts)
    max_x = max(v.x for v in verts)
    min_y = min(v.y for v in verts)
    max_y = max(v.y for v in verts)
    min_z = min(v.z for v in verts)
    max_z = max(v.z for v in verts)

    cur_h = max(max_z - min_z, 1e-4)
    sc = target_height / cur_h
    obj.scale = (sc, sc, sc)
    bpy.ops.object.transform_apply(scale=True)

    verts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    cx = 0.5 * (min(v.x for v in verts) + max(v.x for v in verts))
    cy = 0.5 * (min(v.y for v in verts) + max(v.y for v in verts))
    min_z = min(v.z for v in verts)
    obj.location = (-cx, -cy, -min_z)
    bpy.ops.object.transform_apply(location=True)

    # Yüksek poligonlu Hunyuan3D mesh'ini (~150K) temizce ~22K yüzeye indir (ARMATURE_AUTO 2 sn'de biter!)
    n_polys = len(obj.data.polygons)
    if n_polys > 25000:
        dec = obj.modifiers.new("Decimate_Rig", "DECIMATE")
        dec.ratio = 22000.0 / float(n_polys)
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=dec.name)

    # Smooth shading
    for p in obj.data.polygons:
        p.use_smooth = True

    _link(obj, col)
    return obj


def _build_apose_rig_and_skin(mesh_obj, name_prefix, height, col, arm_drop_deg=35.0, is_alien=False):
    """A-pose GLB karakterine birebir oturan iskelet kurar ve ARMATURE_AUTO + Preserve Volume ile bağlar."""
    s = height / 1.76
    arm_data = bpy.data.armatures.new(f"{name_prefix}_Rig_Data")
    rig = bpy.data.objects.new(f"{name_prefix}_Rig", arm_data)
    _link(rig, col)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    # Oranlar: Uzaylının başı daha büyük, gövdesi daha ince
    if is_alien:
        z_hips, z_spine, z_neck, z_head_top = 0.59, 0.90, 0.99, 1.30
        sh_x, sh_z = 0.14, 0.88
        arm_len1, arm_len2, hand_len = 0.23, 0.21, 0.11
        hip_x, z_knee, z_ankle = 0.085, 0.34, 0.11
    else:
        z_hips, z_spine, z_neck, z_head_top = 0.92 * s, 1.42 * s, 1.52 * s, 1.76 * s
        sh_x, sh_z = 0.20 * s, 1.38 * s
        arm_len1, arm_len2, hand_len = 0.28 * s, 0.26 * s, 0.14 * s
        hip_x, z_knee, z_ankle = 0.105 * s, 0.49 * s, 0.09 * s

    root_b = _create_bone(eb, "root", (0, 0, 0.0), (0, 0, 0.22 * s))
    hips = _create_bone(eb, "hips", (0, 0, z_hips), (0, 0, (z_hips + z_spine) * 0.48), root_b)
    spine = _create_bone(eb, "spine", (0, 0, (z_hips + z_spine) * 0.48), (0, 0, z_spine), hips, True)
    neck = _create_bone(eb, "neck", (0, 0, z_spine), (0, 0, z_neck), spine, True)
    head = _create_bone(eb, "head", (0, 0, z_neck), (0, 0, z_head_top), neck, True)

    ang = math.radians(arm_drop_deg)  # A-pose kol açısı (yataydan aşağı)
    dx1, dz1 = math.cos(ang) * arm_len1, -math.sin(ang) * arm_len1
    dx2, dz2 = math.cos(ang + 0.12) * arm_len2, -math.sin(ang + 0.12) * arm_len2
    dx3, dz3 = math.cos(ang + 0.20) * hand_len, -math.sin(ang + 0.20) * hand_len

    for side, sgn in (("L", -1.0), ("R", 1.0)):
        p_sh = (sgn * sh_x, 0.0, sh_z)
        p_el = (p_sh[0] + sgn * dx1, 0.0, p_sh[2] + dz1)
        p_wr = (p_el[0] + sgn * dx2, -0.02 * s, p_el[2] + dz2)
        p_hd = (p_wr[0] + sgn * dx3, -0.04 * s, p_wr[2] + dz3)

        uarm = _create_bone(eb, f"upper_arm.{side}", p_sh, p_el, spine)
        farm = _create_bone(eb, f"forearm.{side}", p_el, p_wr, uarm, True)
        _create_bone(eb, f"hand.{side}", p_wr, p_hd, farm, True)

        thigh = _create_bone(eb, f"thigh.{side}", (sgn * hip_x, 0.0, z_hips), (sgn * hip_x, 0.0, z_knee), hips)
        shin = _create_bone(eb, f"shin.{side}", (sgn * hip_x, 0.0, z_knee), (sgn * hip_x, 0.0, z_ankle), thigh, True)
        _create_bone(eb, f"foot.{side}", (sgn * hip_x, 0.0, z_ankle), (sgn * hip_x, -0.14 * s, 0.03 * s), shin, True)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Heat-map otomatik ağırlık boyama (ARMATURE_AUTO)
    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    try:
        bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    except Exception:
        # Çok yoğun/non-manifold mesh fallback: envelope weights
        bpy.ops.object.parent_set(type="ARMATURE_ENVELOPE")

    # Preserve Volume = True (Bölüm 7.3)
    for mod in mesh_obj.modifiers:
        if mod.type == "ARMATURE":
            mod.use_deform_preserve_volume = True

    return rig


def build_alien_glb(assets_dir):
    col = _get_or_create_collection("Char_Alien")
    glb_path = os.path.join(assets_dir, "alien.glb")
    mesh = _import_glb_as_single_mesh(glb_path, "Alien_Body", 1.30, col, yaw_deg=0.0)
    rig = _build_apose_rig_and_skin(mesh, "Alien", 1.30, col, arm_drop_deg=52.0, is_alien=True)

    # Bölüm 7 özel özellikleri (Custom Properties)
    pb_head = rig.pose.bones["head"]
    pb_head["Membrane_L"] = 0.0
    pb_head["Membrane_R"] = 0.0
    pb_head["Membrane_Panic"] = 0.0
    pb_head["Ear_Mood"] = 0.0
    pb_head["Lip_Tremor"] = 0.0

    # 4.3 Çatlak Enerji Çekirdeği (gerçek parlayan iç küre + dış cam hazne, göğüste)
    mat_core_in = make_energy_core_inner_mat()
    mat_core_glass = make_energy_core_glass_mat()

    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1.0, location=(0, -0.072, 0.845))
    core_in = bpy.context.active_object
    core_in.name = "Alien_Core_Inner"
    core_in.scale = (0.042, 0.018, 0.042)
    core_in.data.materials.append(mat_core_in)
    for p in core_in.data.polygons:
        p.use_smooth = True
    _link(core_in, col)
    _bone_parent(core_in, rig, "spine")

    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1.0, location=(0, -0.076, 0.845))
    core_glass = bpy.context.active_object
    core_glass.name = "Alien_Core_Glass"
    core_glass.scale = (0.048, 0.022, 0.048)
    core_glass.data.materials.append(mat_core_glass)
    sol = core_glass.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.003
    for p in core_glass.data.polygons:
        p.use_smooth = True
    _link(core_glass, col)
    _bone_parent(core_glass, rig, "spine")

    # 7.1 Şeffaf ikinci göz kapağı zarları (Membrane_L/R + senkron dışı sinüs driver'ları)
    mat_mem = make_alien_membrane_mat()
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=1.0, location=(sgn * 0.044, -0.092, 1.158))
        mem = bpy.context.active_object
        mem.name = f"Membrane_{side}"
        mem.scale = (0.028, 0.014, 0.032)
        mem.visible_shadow = False
        mem.data.materials.append(mat_mem)
        for p in mem.data.polygons:
            p.use_smooth = True
        _link(mem, col)
        _bone_parent(mem, rig, "head")

        mem.shape_key_add(name="Basis", from_mix=False)
        sk_close = mem.shape_key_add(name="Membrane_Close", from_mix=False)
        for i, v in enumerate(mem.data.vertices):
            sk_close.data[i].co = v.co.copy()
        for v in mem.data.vertices:
            v.co.x = -sgn * 0.85 + v.co.x * 0.10

        drv_m = mem.data.shape_keys.key_blocks["Membrane_Close"].driver_add("value").driver
        drv_m.type = "SCRIPTED"
        _add_driver_var(drv_m, "ctrl", rig, f'pose.bones["head"]["Membrane_{side}"]')
        _add_driver_var(drv_m, "panic", rig, 'pose.bones["head"]["Membrane_Panic"]')
        if side == "L":
            drv_m.expression = "min(max(ctrl + panic * (0.35 + 0.35 * sin(frame * 2.3) + 0.2 * sin(frame * 5.1)), 0.0), 1.0)"
        else:
            drv_m.expression = "min(max(ctrl + panic * (0.35 + 0.35 * sin(frame * 2.7 + 1.9) + 0.2 * sin(frame * 4.6 + 0.8)), 0.0), 1.0)"

    # Şekillendirilebilir boş Shape Keys uyumluluğu (animation_cameras.py için)
    if mesh.data.shape_keys is None:
        mesh.shape_key_add(name="Basis", from_mix=False)
    for skn in ("Eye_Blink_L", "Eye_Blink_R", "Brow_Shock_Up", "Brow_Embarrassed", "Mouth_Cough_O", "Cheek_Puff", "Mouth_Frown_Sad", "Lip_Lower_Quiver", "Nostril_Flare", "Ear_Deflate"):
        if skn not in mesh.data.shape_keys.key_blocks:
            mesh.shape_key_add(name=skn, from_mix=False)

    return {
        "rig": rig,
        "head_mesh": mesh,
        "core_inner_mat": mat_core_in,
    }


def build_youth_glb(assets_dir, glb_name, name_prefix, height, arm_drop_deg=44.0, has_phone=False):
    col = _get_or_create_collection(f"Char_{name_prefix}")
    glb_path = os.path.join(assets_dir, glb_name)
    mesh = _import_glb_as_single_mesh(glb_path, f"{name_prefix}_Body", height, col, yaw_deg=0.0)
    rig = _build_apose_rig_and_skin(mesh, name_prefix, height, col, arm_drop_deg=arm_drop_deg, is_alien=False)

    phone = None
    if has_phone:
        mat_phone = make_simple_pbr("Mat_Phone_Case", "#1D1F24", roughness=0.42)
        pb_hand = rig.pose.bones["hand.R"]
        loc = pb_hand.tail.copy()
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(loc.x, loc.y - 0.04, loc.z))
        phone = bpy.context.active_object
        phone.name = f"{name_prefix}_Phone"
        phone.scale = (0.075, 0.012, 0.152)
        phone.data.materials.append(mat_phone)
        _link(phone, col)
        _bone_parent(phone, rig, "hand.R")

    return {"rig": rig, "phone": phone}


def build_all_characters(assets_dir=None):
    if assets_dir and os.path.exists(os.path.join(assets_dir, "alien.glb")):
        print(f"[Characters] Hunyuan3D-2 GLB karakterler yükleniyor: {assets_dir}")
        alien = build_alien_glb(assets_dir)
        youth1 = build_youth_glb(assets_dir, "youth1.glb", "Youth1", 1.76, arm_drop_deg=42.0, has_phone=True)
        youth2 = build_youth_glb(assets_dir, "youth2.glb", "Youth2", 1.86, arm_drop_deg=56.0, has_phone=False)
        return {"alien": alien, "youth1": youth1, "youth2": youth2}
    raise FileNotFoundError(f"Hunyuan3D-2 GLB karakterleri bulunamadı: {assets_dir}")
