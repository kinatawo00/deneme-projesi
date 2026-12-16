"""
Meydanda Sert İniş – Bölüm 2: Pendik Usulü Kankalık
Stilize 3D / El Boyaması (Painterly) Blender 4.2 Cycles Materyal Kütüphanesi
- Voronoi F1 + Noise Linear Light fırça darbeli pürüzlülük ve renk geçişleri
- Sıfır yazı/rakam/logo kuralı (okey taşları renkli nokta/halka desenli, TV skor bantsız)
- İnce belli tavşankanı çay (Volume Absorption #6E0D02, Density 18.0)
- Susamlı kavruk simit, kiraz kırmızısı simit arabası, zümrüt çuha (#1B5E3A), örgü bere (#2B2D33)
"""

import math
import bpy


def hex_rgba(h, a=1.0):
    h = h.lstrip("#")
    vals = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in vals]
    return (lin[0], lin[1], lin[2], a)


def _new_mat(name):
    if name in bpy.data.materials:
        m = bpy.data.materials[name]
        m.node_tree.nodes.clear()
    else:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        m.node_tree.nodes.clear()
    return m


def _set(node, names, val):
    if isinstance(names, str):
        names = [names]
    for n in names:
        if n in node.inputs:
            node.inputs[n].default_value = val
            return node.inputs[n]
    return None


def setup_world_blue_hour():
    """Doygun çivit mavisi / derin mor gölgeli Mavi Saat -> Gece dünyası."""
    world = bpy.context.scene.world
    if world is None:
        world = bpy.data.worlds.new("PendikBlueHourWorld")
        bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.72

    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])

    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.0
    cr.color_ramp.elements[0].color = hex_rgba("#2B355C")  # Ufukta sıcak çivit-mor
    e1 = cr.color_ramp.elements.new(0.18)
    e1.color = hex_rgba("#3D365C")  # Hafif gün sonu eflatunu
    cr.color_ramp.elements[1].position = 0.65
    cr.color_ramp.elements[1].color = hex_rgba("#0E152E")  # Tepe derin gece laciverti

    nt.links.new(sep.outputs["Z"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    return world


def make_painterly_mat(name, hex_a, hex_b=None, roughness=0.58, metallic=0.0, brush_scale=9.0, bump_strength=0.10, coat=0.0, emission_hex=None, emission_strength=0.0):
    """5.1 Voronoi F1 + Noise Linear Light koordinat bozmalı el boyaması (painterly) shader."""
    mat = _new_mat(name)
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = metallic
    if coat > 0.0:
        _set(bsdf, ["Coat Weight", "Clearcoat"], coat)
        _set(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.08)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    n_warp = nt.nodes.new("ShaderNodeTexNoise")
    n_warp.inputs["Scale"].default_value = brush_scale * 0.6
    n_warp.inputs["Detail"].default_value = 5.0
    nt.links.new(tc.outputs["Object"], n_warp.inputs["Vector"])

    mix_v = nt.nodes.new("ShaderNodeMix")
    mix_v.data_type = "RGBA"
    mix_v.blend_type = "LINEAR_LIGHT"
    mix_v.inputs["Factor"].default_value = 0.08
    nt.links.new(tc.outputs["Object"], mix_v.inputs["A"])
    nt.links.new(n_warp.outputs["Color"], mix_v.inputs["B"])

    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.feature = "F1"
    vor.inputs["Scale"].default_value = brush_scale
    nt.links.new(mix_v.outputs["Result"], vor.inputs["Vector"])

    if hex_b is None:
        hex_b = hex_a
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.15
    cr.color_ramp.elements[0].color = hex_rgba(hex_a)
    cr.color_ramp.elements[1].position = 0.85
    cr.color_ramp.elements[1].color = hex_rgba(hex_b)
    nt.links.new(vor.outputs["Distance"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])

    mr_r = nt.nodes.new("ShaderNodeMapRange")
    mr_r.inputs["To Min"].default_value = max(0.05, roughness - 0.12)
    mr_r.inputs["To Max"].default_value = min(0.98, roughness + 0.12)
    nt.links.new(vor.outputs["Distance"], mr_r.inputs["Value"])
    nt.links.new(mr_r.outputs["Result"], bsdf.inputs["Roughness"])

    if bump_strength > 0.0:
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.015
        nt.links.new(vor.outputs["Distance"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    if emission_hex and emission_strength > 0.0:
        _set(bsdf, ["Emission Color", "Emission"], hex_rgba(emission_hex))
        _set(bsdf, ["Emission Strength"], emission_strength)

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_marmara_sea_mat():
    """Fırça darbesi gibi uzanan dalga yansımalı Marmara Denizi suyu."""
    mat = _new_mat("Mat_Marmara_Sea")
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_rgba("#12213D")
    bsdf.inputs["Roughness"].default_value = 0.12
    _set(bsdf, ["IOR"], 1.333)
    _set(bsdf, ["Coat Weight", "Clearcoat"], 0.85)
    _set(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.06)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.5, 6.5, 1.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    wave = nt.nodes.new("ShaderNodeTexNoise")
    wave.inputs["Scale"].default_value = 3.2
    wave.inputs["Detail"].default_value = 5.0
    nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.14
    bump.inputs["Distance"].default_value = 0.03
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_checker_floor_mat():
    """Kahvehane aşınmış siyah-beyaz karo mozaik zemini."""
    mat = _new_mat("Mat_Kahve_Floor")
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.36

    tc = nt.nodes.new("ShaderNodeTexCoord")
    chk = nt.nodes.new("ShaderNodeTexChecker")
    chk.inputs["Scale"].default_value = 18.0
    chk.inputs["Color1"].default_value = hex_rgba("#D8CEBC")
    chk.inputs["Color2"].default_value = hex_rgba("#27262A")
    nt.links.new(tc.outputs["Object"], chk.inputs["Vector"])
    nt.links.new(chk.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_tea_liquid_mat():
    """5.3 Tavşankanı Yakut Kırmızısı Çay (Transmission 1.0, IOR 1.333 + Volume Absorption #6E0D02)."""
    mat = _new_mat("Mat_Tea_Ruby")
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.02
    _set(bsdf, ["Transmission Weight", "Transmission"], 1.0)
    _set(bsdf, ["IOR"], 1.333)

    vol = nt.nodes.new("ShaderNodeVolumeAbsorption")
    vol.inputs["Color"].default_value = hex_rgba("#6E0D02")
    vol.inputs["Density"].default_value = 18.0

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    nt.links.new(vol.outputs["Volume"], out.inputs["Volume"])
    return mat


def make_clear_glass_mat(name="Mat_Clear_Glass"):
    mat = _new_mat(name)
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.97, 0.99, 1.0, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.03
    _set(bsdf, ["Transmission Weight", "Transmission"], 0.96)
    _set(bsdf, ["IOR"], 1.50)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_stylized_alien_skin_mat():
    """Pürüzsüz, yarı saydam turkuaz alt tonlu stilize uzaylı cildi."""
    mat = _new_mat("Mat_Alien_Skin_Ep2")
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    if hasattr(bsdf, "subsurface_method"):
        bsdf.subsurface_method = "RANDOM_WALK"
    _set(bsdf, ["Subsurface Weight", "Subsurface"], 0.55)
    _set(bsdf, ["Subsurface Scale"], 0.025)
    _set(bsdf, ["Subsurface Radius"], (0.30, 0.85, 0.92))
    bsdf.inputs["Roughness"].default_value = 0.28
    _set(bsdf, ["Coat Weight", "Clearcoat"], 0.25)
    _set(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.14)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 10.0
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.2
    cr.color_ramp.elements[0].color = hex_rgba("#7A9288")
    cr.color_ramp.elements[1].position = 0.85
    cr.color_ramp.elements[1].color = hex_rgba("#8E96A8")
    nt.links.new(vor.outputs["Distance"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_steam_mat():
    mat = _new_mat("Mat_Tea_Steam")
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Color"].default_value = hex_rgba("#FFF4E6")
    vol.inputs["Density"].default_value = 0.28
    vol.inputs["Anisotropy"].default_value = 0.4
    nt.links.new(vol.outputs["Volume"], out.inputs["Volume"])
    return mat
