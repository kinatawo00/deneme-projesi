"""
Meydanda Sert İniş — Uzaylı Hibrit Yüz & Baş Rig Prodüksiyon Betiği (Blender 4.2+)
Kullanıcı direktifindeki 5 bölümün tamamını birebir uygular:
1. Eye_L/R + Membrane_L/R (DEF-head Bone Parent -> Subsurf 1/2 -> Shrinkwrap Outside 0.0008,
   Ray Visibility Shadow kapalı, #DCD6E6 Transmission 0.85 IOR 1.38 Roughness 0.14 Alpha 0.72,
   Membrane_Close shape key + senkron dışı sinüs Driver'ları).
2. Ear_Flap.L/R 3 kemikli kıkırdak kulak zincirleri + 21 karelik Ear_Mood_States yardımcı Action
   + Action Constraint (Mix: After Original, eval_time = (mood + 1.0) * 0.5) + Ear_Deflate Shape Key.
3. 9 temel yüz Shape Key'i (Eye_Blink_L/R, Brow_Shock_Up, Brow_Embarrassed, Mouth_Cough_O,
   Cheek_Puff, Mouth_Frown_Sad, Lip_Lower_Quiver, Nostril_Flare) + Ear_Deflate.
4. Yüz kontrol kemikleri (lid.T.L/R -> min(max(-var/0.02, 0.0), 1.0), brow.B.L/R, jaw_master,
   eye_common) + Lip_Tremor çift sinüs Driver'ı + Armature Preserve Volume = True.
5. Bölüm 5 animasyon haritası (Kare 193-264 Sahne 2B, Kare 493-552 Sahne 4C, Kare 625-708 Sahne 5B)
   + Cycles GPU AgX günbatımı stüdyo/meydan ışığı + yakın plan showcase render.
"""

import argparse
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix


def hex_rgba(h, a=1.0):
    h = h.lstrip("#")
    vals = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in vals]
    return (lin[0], lin[1], lin[2], a)


def set_in(node, names, val):
    if isinstance(names, str):
        names = [names]
    for n in names:
        if n in node.inputs:
            node.inputs[n].default_value = val
            return node.inputs[n]
    return None


def add_var(driver, name, target_id, data_path, var_type="SINGLE_PROP", bone_target=None, transform_type=None, transform_space="LOCAL_SPACE"):
    v = driver.variables.new()
    v.name = name
    v.type = var_type
    if var_type == "SINGLE_PROP":
        v.targets[0].id = target_id
        v.targets[0].data_path = data_path
    elif var_type == "TRANSFORMS":
        v.targets[0].id = target_id
        v.targets[0].bone_target = bone_target
        v.targets[0].transform_type = transform_type
        v.targets[0].transform_space = transform_space
    return v


def bone_parent(obj, rig, bone_name):
    bpy.context.view_layer.update()
    pb = rig.pose.bones[bone_name]
    tail_mat = rig.matrix_world @ pb.matrix @ Matrix.Translation((0.0, pb.length, 0.0))
    obj.parent = rig
    obj.parent_type = "BONE"
    obj.parent_bone = bone_name
    obj.matrix_parent_inverse = tail_mat.inverted()


def make_materials():
    # 1. Uzaylı Cildi (SSS Random Walk + Gözenek + Çapraz İs Lekesi)
    m_skin = bpy.data.materials.new("Mat_Alien_Skin")
    m_skin.use_nodes = True
    nt = m_skin.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    if hasattr(bsdf, "subsurface_method"):
        bsdf.subsurface_method = "RANDOM_WALK"
    set_in(bsdf, ["Subsurface Weight", "Subsurface"], 0.50)
    set_in(bsdf, ["Subsurface Scale"], 0.02)
    set_in(bsdf, ["Subsurface Radius"], (0.35, 0.78, 0.88))
    set_in(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.16)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    n_base = nt.nodes.new("ShaderNodeTexNoise")
    n_base.inputs["Scale"].default_value = 14.0
    n_base.inputs["Detail"].default_value = 8.0
    n_base.inputs["Roughness"].default_value = 0.6
    nt.links.new(tc.outputs["Object"], n_base.inputs["Vector"])

    cr_base = nt.nodes.new("ShaderNodeValToRGB")
    cr_base.color_ramp.elements[0].position = 0.25
    cr_base.color_ramp.elements[0].color = hex_rgba("#788269")
    cr_base.color_ramp.elements[1].position = 0.78
    cr_base.color_ramp.elements[1].color = hex_rgba("#8B8596")
    nt.links.new(n_base.outputs["Fac"], cr_base.inputs["Fac"])

    # Yanak is maskesi
    n_soot = nt.nodes.new("ShaderNodeTexNoise")
    n_soot.inputs["Scale"].default_value = 5.5
    n_soot.inputs["Detail"].default_value = 8.0
    nt.links.new(tc.outputs["Object"], n_soot.inputs["Vector"])
    cr_soot = nt.nodes.new("ShaderNodeValToRGB")
    cr_soot.color_ramp.elements[0].position = 0.62
    cr_soot.color_ramp.elements[0].color = (0, 0, 0, 1)
    cr_soot.color_ramp.elements[1].position = 0.80
    cr_soot.color_ramp.elements[1].color = (0.75, 0.75, 0.75, 1)
    nt.links.new(n_soot.outputs["Fac"], cr_soot.inputs["Fac"])

    mix_col = nt.nodes.new("ShaderNodeMix")
    mix_col.data_type = "RGBA"
    mix_col.inputs["B"].default_value = hex_rgba("#121110")
    nt.links.new(cr_soot.outputs["Color"], mix_col.inputs["Factor"])
    nt.links.new(cr_base.outputs["Color"], mix_col.inputs["A"])
    nt.links.new(mix_col.outputs["Result"], bsdf.inputs["Base Color"])

    bsdf.inputs["Roughness"].default_value = 0.30
    set_in(bsdf, ["Coat Weight", "Clearcoat"], 0.28)

    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 220.0
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.06
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(vor.outputs["Distance"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # 2. Dev Simsiyah Badem Gözler
    m_eye = bpy.data.materials.new("Mat_Alien_Eye")
    m_eye.use_nodes = True
    bsdf_e = m_eye.node_tree.nodes["Principled BSDF"]
    bsdf_e.inputs["Base Color"].default_value = (0.003, 0.004, 0.007, 1.0)
    bsdf_e.inputs["Roughness"].default_value = 0.015
    set_in(bsdf_e, ["IOR"], 1.48)
    set_in(bsdf_e, ["Coat Weight", "Clearcoat"], 1.0)
    set_in(bsdf_e, ["Coat Roughness", "Clearcoat Roughness"], 0.01)

    # 3. Bölüm 1 Şeffaf Zar Materyali (#DCD6E6, Trans 0.85, IOR 1.38, Rough 0.14, Alpha 0.72 + Fresnel)
    m_mem = bpy.data.materials.new("Mat_Alien_Membrane")
    m_mem.use_nodes = True
    nt_m = m_mem.node_tree
    bsdf_m = nt_m.nodes["Principled BSDF"]
    bsdf_m.inputs["Base Color"].default_value = hex_rgba("#DCD6E6")
    set_in(bsdf_m, ["Transmission Weight", "Transmission"], 0.85)
    set_in(bsdf_m, ["IOR"], 1.38)
    bsdf_m.inputs["Roughness"].default_value = 0.14
    lw = nt_m.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.35
    mr = nt_m.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.58
    mr.inputs["To Max"].default_value = 0.88
    nt_m.links.new(lw.outputs["Fresnel"], mr.inputs["Value"])
    nt_m.links.new(mr.outputs["Result"], bsdf_m.inputs["Alpha"])

    # 4. Sedefli Basınç Tulumu + Siyah Kauçuk + Parlayan Turkuaz Çekirdek
    m_suit = bpy.data.materials.new("Mat_Alien_Suit")
    m_suit.use_nodes = True
    b_s = m_suit.node_tree.nodes["Principled BSDF"]
    b_s.inputs["Base Color"].default_value = hex_rgba("#8D929C")
    b_s.inputs["Metallic"].default_value = 0.65
    b_s.inputs["Roughness"].default_value = 0.32

    m_core = bpy.data.materials.new("Mat_Core_Inner")
    m_core.use_nodes = True
    nt_c = m_core.node_tree
    nt_c.nodes.clear()
    oc = nt_c.nodes.new("ShaderNodeOutputMaterial")
    em = nt_c.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = hex_rgba("#18F0E8")
    em.inputs["Strength"].default_value = 7.0
    nt_c.links.new(em.outputs["Emission"], oc.inputs["Surface"])

    m_steam = bpy.data.materials.new("Mat_Cough_Steam")
    m_steam.use_nodes = True
    nt_st = m_steam.node_tree
    nt_st.nodes.clear()
    os_ = nt_st.nodes.new("ShaderNodeOutputMaterial")
    vol = nt_st.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Color"].default_value = hex_rgba("#D6DCE0")
    vol.inputs["Density"].default_value = 0.45
    nt_st.links.new(vol.outputs["Volume"], os_.inputs["Volume"])

    return {"skin": m_skin, "eye": m_eye, "mem": m_mem, "suit": m_suit, "core": m_core, "steam": m_steam}


def build_hybrid_alien_rig(mats):
    # 1. Armature: DEF-head, head (master control), jaw_master, eye_common,
    #    lid.T.L/R, brow.B.L/R, ve 3 kemikli Ear_Flap.L/R zincirleri
    arm_data = bpy.data.armatures.new("Alien_Hybrid_Rig_Data")
    rig = bpy.data.objects.new("Alien_Hybrid_Rig", arm_data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def mk_bone(name, h, t, parent=None, connect=False, deform=True):
        b = eb.new(name)
        b.head = Vector(h)
        b.tail = Vector(t)
        b.use_deform = deform
        if parent:
            b.parent = parent
            b.use_connect = connect
        return b

    root = mk_bone("root", (0, 0, 0.0), (0, 0, 0.20), deform=False)
    spine = mk_bone("spine", (0, 0, 0.72), (0, 0, 0.96), root)
    neck = mk_bone("neck", (0, 0, 0.96), (0, 0, 1.04), spine, True)
    head_ctrl = mk_bone("head", (0, 0, 1.04), (0, 0, 1.32), neck, True, deform=False)
    def_head = mk_bone("DEF-head", (0, 0, 1.04), (0, 0, 1.32), head_ctrl, False, deform=True)

    # Çene kontrol kemiği (jaw_master)
    mk_bone("jaw_master", (0, -0.02, 1.11), (0, -0.11, 1.06), head_ctrl, False, deform=True)

    # Göz hedefi (eye_common) + göz kemikleri (DEF-eye.L/R)
    eye_common = mk_bone("eye_common", (0, -0.55, 1.175), (0, -0.62, 1.175), root, False, deform=False)
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        mk_bone(f"DEF-eye.{side}", (sgn * 0.056, -0.105, 1.175), (sgn * 0.056, -0.165, 1.175), def_head, False, deform=False)
        # Dış göz kapağı ve kaş yüz kontrolcüleri (lid.T.L/R, brow.B.L/R — yerel Y hareketi)
        mk_bone(f"lid.T.{side}", (sgn * 0.056, -0.148, 1.225), (sgn * 0.056, -0.148, 1.255), head_ctrl, False, deform=False)
        mk_bone(f"brow.B.{side}", (sgn * 0.056, -0.148, 1.255), (sgn * 0.056, -0.148, 1.285), head_ctrl, False, deform=False)

        # Bölüm 2: 3 kemikli kıkırdak kulak çıkıntısı zinciri (Ear_Flap -> .001 -> .002)
        e0 = mk_bone(f"Ear_Flap.{side}", (sgn * 0.115, 0.015, 1.175), (sgn * 0.175, 0.055, 1.192), def_head, False, deform=True)
        e1 = mk_bone(f"Ear_Flap.001.{side}", (sgn * 0.175, 0.055, 1.192), (sgn * 0.228, 0.088, 1.202), e0, True, deform=True)
        mk_bone(f"Ear_Flap.002.{side}", (sgn * 0.228, 0.088, 1.202), (sgn * 0.272, 0.112, 1.206), e1, True, deform=True)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Göz kemiklerine eye_common Track To kısıtlaması (Sahne 4C bakış kayması)
    for side in ("L", "R"):
        pb_eye = rig.pose.bones[f"DEF-eye.{side}"]
        con = pb_eye.constraints.new("DAMPED_TRACK")
        con.target = rig
        con.subtarget = "eye_common"
        con.track_axis = "TRACK_Y"

    # head kontrol kemiğine tüm Custom Properties (Bölüm 1, 2, 4)
    pb_head = rig.pose.bones["head"]
    pb_head["Membrane_L"] = 0.0
    pb_head["Membrane_R"] = 0.0
    pb_head["Membrane_Panic"] = 0.0
    pb_head["Ear_Mood"] = 0.0
    pb_head["Lip_Tremor"] = 0.0

    # --- Bölüm 2: 21 karelik Ear_Mood_States yardımcı Action + Action Constraint ---
    ear_action = bpy.data.actions.new(name="Ear_Mood_States")
    orig_action = rig.animation_data.action if rig.animation_data else None
    rig.animation_data_create()
    rig.animation_data.action = ear_action

    for side, sgn in (("L", -1.0), ("R", 1.0)):
        b0 = rig.pose.bones[f"Ear_Flap.{side}"]
        b1 = rig.pose.bones[f"Ear_Flap.001.{side}"]
        b2 = rig.pose.bones[f"Ear_Flap.002.{side}"]
        for b in (b0, b1, b2):
            b.rotation_mode = "XYZ"

        # Kare 1: Tam geriye yatık, uçlar içe kıvrık, Scale 0.82 (sönmüş utanç)
        b0.rotation_euler = (math.radians(-12), math.radians(sgn * 18), math.radians(sgn * -52))
        b0.scale = (0.82, 0.82, 0.82)
        b1.rotation_euler = (math.radians(-8), 0, math.radians(sgn * -24))
        b1.scale = (0.82, 0.82, 0.82)
        b2.rotation_euler = (math.radians(-6), 0, math.radians(sgn * -18))
        b2.scale = (0.82, 0.82, 0.82)
        for b in (b0, b1, b2):
            b.keyframe_insert("rotation_euler", frame=1)
            b.keyframe_insert("scale", frame=1)

        # Kare 11: Nötr duruş (Alt+R, Alt+S)
        for b in (b0, b1, b2):
            b.rotation_euler = (0.0, 0.0, 0.0)
            b.scale = (1.0, 1.0, 1.0)
            b.keyframe_insert("rotation_euler", frame=11)
            b.keyframe_insert("scale", frame=11)

        # Kare 21: Yana ve hafif yukarı dikilmiş, gergin (Scale 1.08)
        b0.rotation_euler = (math.radians(14), math.radians(sgn * -18), math.radians(sgn * 28))
        b0.scale = (1.08, 1.08, 1.08)
        b1.rotation_euler = (math.radians(8), 0, math.radians(sgn * 10))
        b1.scale = (1.08, 1.08, 1.08)
        b2.rotation_euler = (math.radians(5), 0, math.radians(sgn * 6))
        b2.scale = (1.08, 1.08, 1.08)
        for b in (b0, b1, b2):
            b.keyframe_insert("rotation_euler", frame=21)
            b.keyframe_insert("scale", frame=21)

    # Ana sahne Action'ına geç ve her kulak kemiğine Action Constraint (Mix: After Original) bağla
    main_action = bpy.data.actions.new(name="Alien_Face_Performance")
    rig.animation_data.action = main_action
    for side in ("L", "R"):
        for bn in (f"Ear_Flap.{side}", f"Ear_Flap.001.{side}", f"Ear_Flap.002.{side}"):
            pb = rig.pose.bones[bn]
            pb.rotation_euler = (0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)
            con = pb.constraints.new("ACTION")
            con.name = "Ear_Mood_Action"
            con.target = rig
            con.subtarget = "head"
            con.action = ear_action
            con.frame_start = 1
            con.frame_end = 21
            con.mix_mode = "AFTER"
            con.use_eval_time = True
            drv = con.driver_add("eval_time").driver
            drv.type = "SCRIPTED"
            add_var(drv, "mood", rig, 'pose.bones["head"]["Ear_Mood"]')
            drv.expression = "(mood + 1.0) * 0.5"

    # 2. Yüksek Çözünürlüklü Uzaylı Başı + Kulak Çıkıntıları Mesh'i (Shape Keys + Preserve Volume)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=1.0, location=(0, 0, 1.18))
    head_mesh = bpy.context.active_object
    head_mesh.name = "Alien_Head_Mesh"
    head_mesh.scale = (0.128, 0.138, 0.158)
    bpy.ops.object.transform_apply(scale=True)
    head_mesh.data.materials.append(mats["skin"])

    # Organik uzaylı yüz silueti: dar çene, geniş alın, göz yuvaları, kaş kemeri, burun yarıkları, dudak
    bm = bmesh.new()
    bm.from_mesh(head_mesh.data)
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z - 1.18
        # Dar çene, geniş kubbeli kafa
        if z < 0.0:
            t = max(0.0, 1.0 + z / 0.16)
            v.co.x *= 0.62 + 0.38 * t
            v.co.y *= 0.84 + 0.16 * t
        else:
            v.co.x *= 1.06
            v.co.y *= 1.04
        # Göz çukurları (hafif içe gömülü)
        for sx in (-0.056, 0.056):
            d_eye = math.hypot((v.co.x - sx) / 0.048, (z + 0.005) / 0.052)
            if v.co.y < -0.04 and d_eye < 1.0:
                v.co.y += 0.028 * (1.0 - d_eye ** 2)
        # Dudak çıkıntısı
        d_lip = math.hypot(v.co.x / 0.036, (z + 0.088) / 0.015)
        if v.co.y < -0.05 and d_lip < 1.0:
            v.co.y -= 0.012 * (1.0 - d_lip ** 2)
    bm.to_mesh(head_mesh.data)
    bm.free()
    for p in head_mesh.data.polygons:
        p.use_smooth = True

    # Kulak kıkırdak çıkıntıları (head_mesh ile tek mesh, kulak kemiklerine ağırlıklandırılmış)
    ear_objs = []
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1.0, location=(sgn * 0.19, 0.062, 1.192))
        eo = bpy.context.active_object
        eo.name = f"Ear_Cartilage_{side}"
        eo.scale = (0.085, 0.022, 0.032)
        eo.rotation_euler = (0.0, sgn * -0.15, sgn * -0.42)
        bpy.ops.object.transform_apply(rotation=True, scale=True)
        eo.data.materials.append(mats["skin"])
        for p in eo.data.polygons:
            p.use_smooth = True
        ear_objs.append((side, sgn, eo))

    # Vertex gruplarını ayarla ve tek mesh'te birleştir
    vg_head = head_mesh.vertex_groups.new(name="DEF-head")
    vg_jaw = head_mesh.vertex_groups.new(name="jaw_master")
    for i, v in enumerate(head_mesh.data.vertices):
        z = v.co.z - 1.18
        if z < -0.085 and v.co.y < -0.03:
            w_jaw = min(1.0, (-0.085 - z) / 0.05)
            vg_jaw.add([i], w_jaw, "REPLACE")
            vg_head.add([i], 1.0 - w_jaw, "REPLACE")
        else:
            vg_head.add([i], 1.0, "REPLACE")

    for side, sgn, eo in ear_objs:
        vg0 = eo.vertex_groups.new(name=f"Ear_Flap.{side}")
        vg1 = eo.vertex_groups.new(name=f"Ear_Flap.001.{side}")
        vg2 = eo.vertex_groups.new(name=f"Ear_Flap.002.{side}")
        for i, v in enumerate(eo.data.vertices):
            ax = abs(v.co.x)
            if ax < 0.165:
                vg0.add([i], 1.0, "REPLACE")
            elif ax < 0.215:
                vg1.add([i], 1.0, "REPLACE")
            else:
                vg2.add([i], 1.0, "REPLACE")

    bpy.ops.object.select_all(action="DESELECT")
    head_mesh.select_set(True)
    for _, _, eo in ear_objs:
        eo.select_set(True)
    bpy.context.view_layer.objects.active = head_mesh
    bpy.ops.object.join()

    # Armature Modifier — Preserve Volume = True (Kritik Not!)
    head_mesh.parent = rig
    arm_mod = head_mesh.modifiers.new("Armature", "ARMATURE")
    arm_mod.object = rig
    arm_mod.use_deform_preserve_volume = True

    # --- Bölüm 2 & 3: 9 Temel Yüz Shape Key'i + Ear_Deflate ---
    head_mesh.shape_key_add(name="Basis", from_mix=False)
    sk_list = [
        "Eye_Blink_L", "Eye_Blink_R", "Brow_Shock_Up", "Brow_Embarrassed",
        "Mouth_Cough_O", "Cheek_Puff", "Mouth_Frown_Sad", "Lip_Lower_Quiver",
        "Nostril_Flare", "Ear_Deflate",
    ]
    for skn in sk_list:
        sk = head_mesh.shape_key_add(name=skn, from_mix=False)
        for i, v in enumerate(head_mesh.data.vertices):
            co = v.co.copy()
            x, y, z = co.x, co.y, co.z - 1.18
            if skn == "Eye_Blink_L" and x < 0.0 and y < -0.05:
                d = math.hypot((x + 0.056) / 0.052, (z - 0.028) / 0.036)
                if d < 1.0:
                    co.z -= 0.042 * (1.0 - d ** 2)
                    co.y -= 0.014 * (1.0 - d ** 2)
            elif skn == "Eye_Blink_R" and x > 0.0 and y < -0.05:
                d = math.hypot((x - 0.056) / 0.052, (z - 0.028) / 0.036)
                if d < 1.0:
                    co.z -= 0.042 * (1.0 - d ** 2)
                    co.y -= 0.014 * (1.0 - d ** 2)
            elif skn == "Brow_Shock_Up" and y < -0.05 and 0.035 < z < 0.095:
                w = max(0.0, 1.0 - abs(z - 0.062) / 0.035) * max(0.0, 1.0 - abs(x) / 0.11)
                co.z += 0.022 * w
                co.y -= 0.006 * w
            elif skn == "Brow_Embarrassed" and y < -0.05 and 0.030 < z < 0.095:
                w = max(0.0, 1.0 - abs(z - 0.058) / 0.035)
                if abs(x) < 0.045:
                    co.z += 0.018 * w * (1.0 - abs(x) / 0.045)
                elif abs(x) < 0.105:
                    co.z -= 0.015 * w
            elif skn == "Mouth_Cough_O" and y < -0.06 and -0.115 < z < -0.062 and abs(x) < 0.048:
                w = max(0.0, 1.0 - math.hypot(x / 0.048, (z + 0.088) / 0.028))
                co.x *= 1.0 - 0.28 * w
                co.y -= 0.018 * w
                if z < -0.088:
                    co.z -= 0.016 * w
                else:
                    co.z += 0.009 * w
            elif skn == "Cheek_Puff" and y < -0.02 and -0.085 < z < -0.025 and 0.035 < abs(x) < 0.115:
                w = max(0.0, 1.0 - abs(z + 0.055) / 0.032)
                co.x += math.copysign(0.020 * w, x)
                co.y -= 0.012 * w
            elif skn == "Mouth_Frown_Sad" and y < -0.06 and -0.115 < z < -0.065 and 0.018 < abs(x) < 0.055:
                w = max(0.0, 1.0 - abs(z + 0.088) / 0.025)
                co.z -= 0.016 * w
                co.y += 0.008 * w
            elif skn == "Lip_Lower_Quiver" and y < -0.06 and -0.112 < z < -0.086 and abs(x) < 0.036:
                w = max(0.0, 1.0 - math.hypot(x / 0.036, (z + 0.098) / 0.015))
                co.z -= 0.008 * w
                co.y -= 0.009 * w
            elif skn == "Nostril_Flare" and y < -0.08 and -0.055 < z < -0.025 and 0.005 < abs(x) < 0.028:
                co.x += math.copysign(0.006, x)
                co.y -= 0.004
            elif skn == "Ear_Deflate" and abs(x) > 0.125:
                # Kıkırdak çıkıntıları incelterek kafaya bastırır
                co.z = 1.192 + (co.z - 1.192) * 0.62
                co.y += 0.018
            sk.data[i].co = co

    # --- Bölüm 2 & 4 Driver'ları ---
    kbs = head_mesh.data.shape_keys.key_blocks

    # Ear_Deflate: min(max(-mood, 0.0), 1.0)
    d_ed = kbs["Ear_Deflate"].driver_add("value").driver
    d_ed.type = "SCRIPTED"
    add_var(d_ed, "mood", rig, 'pose.bones["head"]["Ear_Mood"]')
    d_ed.expression = "min(max(-mood, 0.0), 1.0)"

    # Lip_Lower_Quiver: tremor * (0.35 + 0.45 * sin(frame * 1.85) * sin(frame * 0.63 + 1.2))
    d_lip = kbs["Lip_Lower_Quiver"].driver_add("value").driver
    d_lip.type = "SCRIPTED"
    add_var(d_lip, "tremor", rig, 'pose.bones["head"]["Lip_Tremor"]')
    d_lip.expression = "tremor * (0.35 + 0.45 * sin(frame * 1.85) * sin(frame * 0.63 + 1.2))"

    # Eye_Blink_L/R <- lid.T.L/R Local Y Location: min(max(-var / 0.02, 0.0), 1.0)
    for side in ("L", "R"):
        d_bl = kbs[f"Eye_Blink_{side}"].driver_add("value").driver
        d_bl.type = "SCRIPTED"
        add_var(d_bl, "var", rig, "", var_type="TRANSFORMS", bone_target=f"lid.T.{side}", transform_type="LOC_Y", transform_space="LOCAL_SPACE")
        d_bl.expression = "min(max(-var / 0.02, 0.0), 1.0)"

    # --- Bölüm 1: Eye_L/R + Membrane_L/R (DEF-head -> Subsurf 1/2 -> Shrinkwrap Outside 0.0008) ---
    for side, sgn in (("L", -1.0), ("R", 1.0)):
        eye_loc = (sgn * 0.056, -0.105, 1.175)
        eye_rot = (math.radians(8), sgn * math.radians(14), sgn * math.radians(-16))

        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=1.0, location=eye_loc, rotation=eye_rot)
        eye = bpy.context.active_object
        eye.name = f"Eye_{side}"
        eye.scale = (0.044, 0.032, 0.056)
        bpy.ops.object.transform_apply(scale=True)
        eye.data.materials.append(mats["eye"])
        for p in eye.data.polygons:
            p.use_smooth = True
        bone_parent(eye, rig, f"DEF-eye.{side}")

        # Eye_L/R kopyası -> yarım kabuk zar objesi Membrane_L/R (DEF-head Bone Parent!)
        mem = eye.copy()
        mem.data = eye.data.copy()
        mem.name = f"Membrane_{side}"
        bpy.context.scene.collection.objects.link(mem)
        mem.data.materials.clear()
        mem.data.materials.append(mats["mem"])
        # Cycles'ta siyah gölge şeridini önlemek için Shadow kapalı!
        mem.visible_shadow = False

        # Arka yarım küreyi silip ince ön kabuk bırak
        bm = bmesh.new()
        bm.from_mesh(mem.data)
        to_del = [v for v in bm.verts if v.co.y > 0.004]
        bmesh.ops.delete(bm, geom=to_del, context="VERTS")
        bm.to_mesh(mem.data)
        bm.free()

        # DEF-head Bone Parent (göz küresi dönerken zar sabit kalır, yalnız kafa ile gider!)
        bone_parent(mem, rig, "DEF-head")

        # Shape Keys: Basis (iç burun köşesinde toplanmış) + Membrane_Close (yatay örter)
        mem.shape_key_add(name="Basis", from_mix=False)
        sk_close = mem.shape_key_add(name="Membrane_Close", from_mix=False)
        for i, v in enumerate(mem.data.vertices):
            sk_close.data[i].co = v.co.copy()
        # Basis'te buruna yakın iç köşeye (-sgn tarafına) topla
        xs = [v.co.x for v in mem.data.vertices]
        inner_x = max(xs) if sgn < 0 else min(xs)
        for v in mem.data.vertices:
            v.co.x = inner_x + (v.co.x - inner_x) * 0.08

        # Tam istenen Modifier Sırası: Subdivision Surface (1/2) -> Shrinkwrap (Nearest Surface Point, Outside, 0.0008)
        sub = mem.modifiers.new("Subdivision", "SUBSURF")
        sub.levels = 1
        sub.render_levels = 2

        sw = mem.modifiers.new("Shrinkwrap", "SHRINKWRAP")
        sw.wrap_method = "NEAREST_SURFACEPOINT"
        sw.wrap_mode = "OUTSIDE_SURFACE"
        sw.target = eye
        sw.offset = 0.0008

        # Bölüm 1: Senkron Dışı Titreme Driver'ları
        d_m = mem.data.shape_keys.key_blocks["Membrane_Close"].driver_add("value").driver
        d_m.type = "SCRIPTED"
        add_var(d_m, "ctrl", rig, f'pose.bones["head"]["Membrane_{side}"]')
        add_var(d_m, "panic", rig, 'pose.bones["head"]["Membrane_Panic"]')
        if side == "L":
            d_m.expression = "min(max(ctrl + panic * (0.35 + 0.35 * sin(frame * 2.3) + 0.2 * sin(frame * 5.1)), 0.0), 1.0)"
        else:
            d_m.expression = "min(max(ctrl + panic * (0.35 + 0.35 * sin(frame * 2.7 + 1.9) + 0.2 * sin(frame * 4.6 + 0.8)), 0.0), 1.0)"

    # Boyun, omuz/gövde basınç tulumu ve parlayan çatlak çekirdek (yakın plan çerçevesi için)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.042, depth=0.12, location=(0, 0, 1.00))
    nk = bpy.context.active_object
    nk.name = "Alien_Neck"
    nk.data.materials.append(mats["skin"])
    for p in nk.data.polygons:
        p.use_smooth = True
    bone_parent(nk, rig, "neck")

    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=16, radius=1.0, location=(0, 0, 0.85))
    tr = bpy.context.active_object
    tr.name = "Alien_Torso"
    tr.scale = (0.14, 0.10, 0.16)
    bpy.ops.object.transform_apply(scale=True)
    tr.data.materials.append(mats["suit"])
    for p in tr.data.polygons:
        p.use_smooth = True
    bone_parent(tr, rig, "spine")

    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1.0, location=(0, -0.095, 0.88))
    cr_in = bpy.context.active_object
    cr_in.name = "Alien_Core_Inner"
    cr_in.scale = (0.042, 0.02, 0.042)
    bpy.ops.object.transform_apply(scale=True)
    cr_in.data.materials.append(mats["core"])
    for p in cr_in.data.polygons:
        p.use_smooth = True
    bone_parent(cr_in, rig, "spine")

    # Buhar öksürüğü bulutu (Kare 226-244)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.06, location=(0, -0.16, 1.09))
    st = bpy.context.active_object
    st.name = "VFX_Cough_Steam"
    st.data.materials.append(mats["steam"])
    st.scale = (0.001, 0.001, 0.001)
    st.keyframe_insert("scale", frame=190)
    st.keyframe_insert("scale", frame=225)
    st.location = (0, -0.15, 1.09)
    st.keyframe_insert("location", frame=226)
    st.scale = (0.6, 0.6, 0.6)
    st.keyframe_insert("scale", frame=226)
    st.location = (0.03, -0.36, 1.15)
    st.keyframe_insert("location", frame=240)
    st.scale = (2.2, 2.2, 2.2)
    st.keyframe_insert("scale", frame=240)
    st.scale = (0.001, 0.001, 0.001)
    st.keyframe_insert("scale", frame=246)

    return rig, head_mesh, mats["core"]


def animate_section_5(rig, head_mesh, core_mat):
    """Bölüm 5: Senaryo Karelerine Göre Animasyon Haritası (193-264, 493-552, 625-708)."""
    pb_head = rig.pose.bones["head"]
    pb_spine = rig.pose.bones["spine"]
    pb_eye_c = rig.pose.bones["eye_common"]
    pb_lid_l = rig.pose.bones["lid.T.L"]
    pb_lid_r = rig.pose.bones["lid.T.R"]
    kbs = head_mesh.data.shape_keys.key_blocks

    for pb in (pb_head, pb_spine):
        pb.rotation_mode = "XYZ"

    def kp(prop, f, val):
        pb_head[prop] = float(val)
        pb_head.keyframe_insert(data_path=f'["{prop}"]', frame=f)

    def ks(sk, f, val):
        kbs[sk].value = float(val)
        kbs[sk].keyframe_insert("value", frame=f)

    def kblink(f, val):
        # lid.T.L/R Local Y = -0.02 * val -> Driver min(max(-var / 0.02, 0.0), 1.0)
        for pb in (pb_lid_l, pb_lid_r):
            pb.location = (0.0, -0.02 * float(val), 0.0)
            pb.keyframe_insert("location", frame=f)

    # Başlangıç
    for p in ("Membrane_L", "Membrane_R", "Membrane_Panic", "Ear_Mood", "Lip_Tremor"):
        kp(p, 190, 0.0)
    for sk in ("Brow_Shock_Up", "Brow_Embarrassed", "Cheek_Puff", "Mouth_Cough_O", "Mouth_Frown_Sad", "Nostril_Flare"):
        ks(sk, 190, 0.0)
    kblink(190, 0.0)

    # --- 193 - 218: Sahne 2B (Yüz Yakın) ---
    ks("Brow_Shock_Up", 193, 0.85)
    kp("Ear_Mood", 193, 0.6)
    kp("Membrane_Panic", 193, 0.0)
    kp("Membrane_Panic", 218, 0.9)
    pb_head.rotation_euler = (math.radians(-4), 0, math.radians(-6))
    pb_head.keyframe_insert("rotation_euler", frame=193)
    pb_head.rotation_euler = (math.radians(2), 0, math.radians(6))
    pb_head.keyframe_insert("rotation_euler", frame=218)

    # --- 220 - 245: Sahne 2B (Buhar Öksürüğü) ---
    ks("Cheek_Puff", 219, 0.0)
    ks("Cheek_Puff", 220, 0.6)
    kblink(219, 0.0)
    kblink(220, 0.9)
    ks("Nostril_Flare", 220, 0.8)
    ks("Mouth_Cough_O", 224, 0.0)
    ks("Mouth_Cough_O", 226, 0.95)
    ks("Cheek_Puff", 226, 0.0)
    kp("Ear_Mood", 226, -0.3)
    kblink(234, 0.0)
    ks("Mouth_Cough_O", 242, 0.0)
    ks("Nostril_Flare", 242, 0.0)

    # --- 246 - 264: Sahne 2B (Çekirdek bzzzt) ---
    kp("Membrane_Panic", 246, 0.4)
    kp("Membrane_L", 247, 0.0)
    kp("Membrane_R", 247, 0.0)
    kp("Membrane_L", 249, 1.0)
    kp("Membrane_R", 249, 1.0)
    kp("Membrane_L", 252, 0.0)
    kp("Membrane_R", 252, 0.0)
    kp("Membrane_L", 257, 1.0)
    kp("Membrane_R", 257, 1.0)
    kp("Membrane_L", 260, 0.0)
    kp("Membrane_R", 260, 0.0)

    # Çekirdek bzzzt emission flicker
    em = next(n for n in core_mat.node_tree.nodes if n.type == "EMISSION").inputs["Strength"]
    for f, v in ((193, 6.0), (247, 5.0), (249, 24.0), (252, 2.0), (257, 26.0), (261, 6.0), (552, 5.0)):
        em.default_value = v
        em.keyframe_insert("default_value", frame=f)

    # --- 493 - 512: Sahne 4C (Alay Tepkisi) ---
    ks("Brow_Shock_Up", 492, 0.0)
    kp("Membrane_Panic", 492, 0.0)
    kp("Ear_Mood", 493, 0.0)
    kp("Ear_Mood", 512, -1.0)
    ks("Brow_Embarrassed", 493, 0.0)
    ks("Brow_Embarrassed", 512, 0.9)
    kp("Lip_Tremor", 493, 0.0)
    kp("Lip_Tremor", 512, 0.75)

    # Göz hedefleri (eye_common) telefondan 2. Gence kayar
    pb_eye_c.location = (-0.28, 0.0, 0.0)
    pb_eye_c.keyframe_insert("location", frame=493)
    pb_eye_c.location = (0.30, 0.0, 0.02)
    pb_eye_c.keyframe_insert("location", frame=508)
    pb_eye_c.location = (0.0, 0.0, 0.0)
    pb_eye_c.keyframe_insert("location", frame=520)

    # --- 513 - 531: Sahne 4C (Onur Kurtarma) ---
    pb_spine.rotation_euler = (math.radians(10), 0, 0)
    pb_spine.keyframe_insert("rotation_euler", frame=512)
    pb_spine.rotation_euler = (math.radians(-6), 0, 0)
    pb_spine.keyframe_insert("rotation_euler", frame=528)
    kp("Ear_Mood", 528, -0.4)
    kp("Lip_Tremor", 528, 0.25)
    ks("Brow_Embarrassed", 528, 0.45)

    # --- 532 - 552: Sahne 4C (Pıffft Anı) ---
    ks("Brow_Shock_Up", 531, 0.0)
    ks("Brow_Shock_Up", 532, 1.0)
    kp("Membrane_L", 531, 0.0)
    kp("Membrane_R", 531, 0.0)
    kp("Membrane_L", 533, 1.0)
    kp("Membrane_R", 533, 1.0)
    kp("Membrane_L", 535, 0.0)
    kp("Membrane_R", 535, 0.0)
    ks("Brow_Shock_Up", 538, 0.0)
    kp("Ear_Mood", 538, -1.0)
    ks("Mouth_Frown_Sad", 537, 0.0)
    ks("Mouth_Frown_Sad", 538, 1.0)
    kp("Lip_Tremor", 542, 0.85)
    pb_spine.rotation_euler = (math.radians(16), 0, 0)
    pb_spine.keyframe_insert("rotation_euler", frame=540)

    # --- 625 - 708: Sahne 5B (Final) ---
    kblink(624, 0.0)
    kblink(625, 1.0)
    kp("Ear_Mood", 625, -1.0)
    kp("Lip_Tremor", 625, 0.0)
    kblink(708, 1.0)


def setup_lighting_camera_and_cycles(scene, args):
    # Nishita Günbatımı + Yumuşak Yüz Dolgu Işığı (Glossy kapalı)
    world = bpy.data.worlds.new("AlienFaceWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.65
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = True
    sky.sun_elevation = math.radians(6.0)
    sky.sun_rotation = math.radians(215.0)
    sky.air_density = 2.0
    sky.dust_density = 2.5
    sky.ozone_density = 2.2
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Yüz Dolgu Area Light (#AFC4E8, Glossy kapalı)
    ld = bpy.data.lights.new("Face_Fill", "AREA")
    ld.energy = 18.0
    ld.size = 1.6
    ld.color = (0.45, 0.58, 0.84)
    lo = bpy.data.objects.new("Face_Fill", ld)
    lo.location = (-0.65, -1.35, 1.28)
    lo.rotation_euler = (math.radians(82), 0, math.radians(-26))
    lo.visible_glossy = False
    scene.collection.objects.link(lo)

    # 85mm f/1.8 Yakın Plan Kamera
    cd = bpy.data.cameras.new("Cam_Alien_CloseUp")
    cd.lens = 85.0
    cd.sensor_width = 36.0
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = 2.2
    cd.dof.focus_distance = 1.15
    cam = bpy.data.objects.new("Cam_Alien_CloseUp", cd)
    cam.location = (0.05, -1.25, 1.18)
    cam.rotation_euler = (math.radians(90), 0.0, math.radians(2.5))
    scene.collection.objects.link(cam)
    scene.camera = cam

    # Cycles GPU + AgX Medium High Contrast
    scene.render.engine = "CYCLES"
    scene.render.fps = 24
    scene.render.resolution_x = args.width
    scene.render.resolution_y = args.height
    scene.view_settings.view_transform = "AgX"
    for lk in ("AgX - Medium High Contrast", "Medium High Contrast"):
        try:
            scene.view_settings.look = lk
            break
        except TypeError:
            continue
    scene.cycles.samples = args.samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.render.use_persistent_data = True

    prefs = bpy.context.preferences.addons["cycles"].preferences
    use_gpu = False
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
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--out-dir", default="/content/alien_rig_out")
    p.add_argument("--width", type=int, default=960)
    p.add_argument("--height", type=int, default=540)
    p.add_argument("--samples", type=int, default=16)
    p.add_argument("--render-showcase", action="store_true")
    args = p.parse_args(argv)

    os.makedirs(args.out_dir, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    mats = make_materials()
    rig, head_mesh, core_mat = build_hybrid_alien_rig(mats)
    animate_section_5(rig, head_mesh, core_mat)
    setup_lighting_camera_and_cycles(scene, args)

    blend_path = os.path.join(args.out_dir, "alien_hybrid_face_rig.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"[OK] Saved hybrid rig: {blend_path}")

    if args.render_showcase:
        fdir = os.path.join(args.out_dir, "frames")
        os.makedirs(fdir, exist_ok=True)
        scene.render.image_settings.file_format = "PNG"
        # Sahne 2B (193-264) ve Sahne 4C (493-552) — toplam 132 kare (5.5 sn @ 24 fps)
        seq_idx = 1
        for f in list(range(193, 265)) + list(range(493, 553)):
            scene.frame_set(f)
            scene.render.filepath = os.path.join(fdir, f"seq_{seq_idx:04d}.png")
            bpy.ops.render.render(write_still=True)
            seq_idx += 1
        print(f"[OK] Rendered {seq_idx - 1} showcase frames.")


if __name__ == "__main__":
    main()
