"""
Meydanda Sert İniş – Bölüm 3: Organik Hunyuan3D-2 Karakterler + Bereli Uzaylı + Telefon
- /content/assets/{alien,youth1,youth2}.glb yüksek detaylı dokulu 3B mesh'leri içe aktarır.
- Sürekli Armature + ARMATURE_AUTO + Preserve Volume = True.
- Uzaylıda:
  * Koyu antrasit logosuz kalın örgü bere (#2B2D33, Sahne 3A'da çıkarılıp geri takılabilir!)
  * Parlayan turkuaz göğüs çekirdeği (sinyal anında deniz mavisine patlar)
  * Şeffaf yanlamasına kapanan Membrane_L/R + acı sos panik titreme Driver'ı
  * Duyguya duyarlı kulak kemikleri (Ear_Flap.L/R)
- 1. Genç sağ elinde yazısız/logosuz telefon (Sahne 3B selfie + Sahne 5A).
"""

import math
import os
import bpy
from mathutils import Vector, Matrix
from materials_ep3 import make_painterly_mat, hex_rgba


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


def _make_membrane_mat():
    mat = bpy.data.materials.new("Mat_Ep3_Membrane")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_rgba("#DCD6E6")
    bsdf.inputs["Roughness"].default_value = 0.14
    bsdf.inputs["IOR"].default_value = 1.38
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = 0.85
    bsdf.inputs["Alpha"].default_value = 0.72
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def _import_glb_as_single_mesh(glb_path, name, target_height, col, yaw_deg=0.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    added = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in added if o.type == "MESH"]
    if not meshes:
        raise RuntimeError(f"GLB içinde mesh bulunamadı: {glb_path}")

    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = name

    for o in added:
        if o != obj and o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)

    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if abs(yaw_deg) > 1e-3:
        obj.rotation_euler = (0.0, 0.0, math.radians(yaw_deg))
        bpy.ops.object.transform_apply(rotation=True)

    verts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    cur_h = max(max(v.z for v in verts) - min(v.z for v in verts), 1e-4)
    sc = target_height / cur_h
    obj.scale = (sc, sc, sc)
    bpy.ops.object.transform_apply(scale=True)

    verts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    cx = 0.5 * (min(v.x for v in verts) + max(v.x for v in verts))
    cy = 0.5 * (min(v.y for v in verts) + max(v.y for v in verts))
    min_z = min(v.z for v in verts)
    obj.location = (-cx, -cy, -min_z)
    bpy.ops.object.transform_apply(location=True)

    n_polys = len(obj.data.polygons)
    if n_polys > 25000:
        dec = obj.modifiers.new("Decimate_Rig", "DECIMATE")
        dec.ratio = 22000.0 / float(n_polys)
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=dec.name)

    for p in obj.data.polygons:
        p.use_smooth = True

    _link(obj, col)
    return obj


def _make_fallback_mesh(name, height, color_hex, col):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.22, location=(0, 0, height * 0.5))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (1.0, 0.75, height / 0.44)
    bpy.ops.object.transform_apply(scale=True)
    obj.data.materials.append(make_painterly_mat(f"Mat_{name}", color_hex, roughness=0.65))
    for p in obj.data.polygons:
        p.use_smooth = True
    _link(obj, col)
    return obj


def _build_apose_rig_and_skin(mesh_obj, name_prefix, height, col, arm_drop_deg=35.0, is_alien=False):
    s = height / 1.76
    arm_data = bpy.data.armatures.new(f"{name_prefix}_Rig_Data")
    rig = bpy.data.objects.new(f"{name_prefix}_Rig", arm_data)
    _link(rig, col)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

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

    if is_alien:
        _create_bone(eb, "Ear_Flap.L", (-0.11, 0.01, 1.15), (-0.24, 0.05, 1.20), head)
        _create_bone(eb, "Ear_Flap.R", (0.11, 0.01, 1.15), (0.24, 0.05, 1.20), head)

    ang = math.radians(arm_drop_deg)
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

    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    try:
        bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    except Exception:
        bpy.ops.object.parent_set(type="ARMATURE_ENVELOPE")

    for mod in mesh_obj.modifiers:
        if mod.type == "ARMATURE":
            mod.use_deform_preserve_volume = True

    return rig


def build_ep3_alien(assets_dir):
    col = _col("Char_Ep3_Alien")
    glb_path = os.path.join(assets_dir, "alien.glb")
    if os.path.exists(glb_path):
        mesh = _import_glb_as_single_mesh(glb_path, "Alien_Body", 1.30, col, yaw_deg=0.0)
    else:
        mesh = _make_fallback_mesh("Alien_Body", 1.30, "#8593A2", col)

    rig = _build_apose_rig_and_skin(mesh, "Alien", 1.30, col, arm_drop_deg=52.0, is_alien=True)

    pb_head = rig.pose.bones["head"]
    pb_head["Membrane_L"] = 0.0
    pb_head["Membrane_R"] = 0.0
    pb_head["Membrane_Panic"] = 0.0

    # Parlayan turkuaz göğüs çekirdeği
    mat_core = make_painterly_mat("Mat_Ep3_Core", "#4DF8F0", emission_hex="#14F0E0", emission_strength=9.0)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1.0, location=(0, -0.078, 0.845))
    core_in = bpy.context.active_object
    core_in.name = "Alien_Core_Inner"
    core_in.scale = (0.044, 0.020, 0.044)
    core_in.data.materials.append(mat_core)
    for p in core_in.data.polygons:
        p.use_smooth = True
    _link(core_in, col)
    _bone_parent(core_in, rig, "spine")

    # Şeffaf yanlamasına kapanan Membrane_L/R + Driver'lar (acı sos tepkisi!)
    mat_mem = _make_membrane_mat()
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=1.0, location=(sgn * 0.046, -0.095, 1.158))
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
        sk = mem.shape_key_add(name="Membrane_Close", from_mix=False)
        for v in sk.data:
            v.co.x += sgn * 0.35
        drv = sk.driver_add("value").driver
        drv.type = "SCRIPTED"
        _add_driver_var(drv, "ctrl", rig, f'pose.bones["head"]["Membrane_{side}"]')
        _add_driver_var(drv, "panic", rig, 'pose.bones["head"]["Membrane_Panic"]')
        if side == "L":
            drv.expression = "min(max(ctrl + panic*(0.35+0.35*sin(frame*2.3)+0.2*sin(frame*5.1)),0.0),1.0)"
        else:
            drv.expression = "min(max(ctrl + panic*(0.35+0.35*sin(frame*2.7+1.9)+0.2*sin(frame*4.6+0.8)),0.0),1.0)"

    # Koyu antrasit logosuz kalın örgü bere (#2B2D33) — Bölüm 3 boyunca takılı (Sahne 3A'da çıkarılıp geri takılır!)
    mat_beanie = make_painterly_mat("Mat_Ep3_Beanie", "#2B2D33", "#1F2127", roughness=0.92, bump_strength=0.28)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1.0, location=(0.0, 0.015, 1.245))
    beanie = bpy.context.active_object
    beanie.name = "Alien_Knit_Beanie"
    beanie.scale = (0.145, 0.148, 0.112)
    beanie.data.materials.append(mat_beanie)
    for p in beanie.data.polygons:
        p.use_smooth = True
    _link(beanie, col)
    _bone_parent(beanie, rig, "head")

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.140, minor_radius=0.025, major_segments=28, minor_segments=12,
        location=(0.0, 0.012, 1.195),
    )
    brim = bpy.context.active_object
    brim.name = "Alien_Beanie_Brim"
    brim.data.materials.append(mat_beanie)
    for p in brim.data.polygons:
        p.use_smooth = True
    _link(brim, col)
    brim.parent = beanie
    brim.matrix_parent_inverse = beanie.matrix_world.inverted()

    return {"rig": rig, "beanie": beanie, "core_mat": mat_core}


def build_ep3_youth(assets_dir, name, glb_name, height, fallback_hex, with_phone=False):
    col = _col(f"Char_Ep3_{name}")
    glb_path = os.path.join(assets_dir, glb_name)
    if os.path.exists(glb_path):
        mesh = _import_glb_as_single_mesh(glb_path, f"{name}_Body", height, col, yaw_deg=0.0)
    else:
        mesh = _make_fallback_mesh(f"{name}_Body", height, fallback_hex, col)
    rig = _build_apose_rig_and_skin(mesh, name, height, col, arm_drop_deg=35.0, is_alien=False)

    phone = None
    if with_phone:
        mat_ph = make_painterly_mat("Mat_Ep3_PhoneBody", "#181A20", roughness=0.35, metallic=0.6)
        mat_scr = make_painterly_mat("Mat_Ep3_PhoneScreen", "#FFE8C2", emission_hex="#FFDCA0", emission_strength=3.5)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.56, -0.08, 1.02))
        phone = bpy.context.active_object
        phone.name = "Youth1_Phone"
        phone.scale = (0.072, 0.012, 0.145)
        phone.data.materials.append(mat_ph)
        _link(phone, col)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.56, -0.073, 1.02))
        scr = bpy.context.active_object
        scr.name = "Youth1_Phone_Screen"
        scr.scale = (0.064, 0.004, 0.132)
        scr.data.materials.append(mat_scr)
        _link(scr, col)
        scr.parent = phone
        scr.matrix_parent_inverse = phone.matrix_world.inverted()
        _bone_parent(phone, rig, "hand.R")

    return {"rig": rig, "phone": phone}


def build_all_ep3_characters(assets_dir="/content/assets"):
    alien = build_ep3_alien(assets_dir)
    y1 = build_ep3_youth(assets_dir, "Youth1", "youth1.glb", 1.76, "#282D35", with_phone=True)
    y2 = build_ep3_youth(assets_dir, "Youth2", "youth2.glb", 1.86, "#263B2D", with_phone=False)
    return {"alien": alien, "youth1": y1, "youth2": y2}
