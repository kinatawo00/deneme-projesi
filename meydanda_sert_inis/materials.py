"""
Meydanda Sert İniş — Blender 4.0+ Cycles Prosedürel Materyal Kütüphanesi
Bölüm 4 direktiflerine (AgX, Nishita, Volumetric Haze, SSS Uzaylı Cildi,
Çatlak Enerji Çekirdeği, Oksitlenmiş Bronz Patina, Islak Granit Parke) birebir uygundur.
Temel Kural: Hiçbir materyalde yazı, harf, rakam, logo veya sembol yoktur.
"""

import math
import bpy


def hex_to_rgba(hex_str, alpha=1.0):
    h = hex_str.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    # sRGB to linear approximation
    def s2l(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (s2l(r), s2l(g), s2l(b), alpha)


def _new_mat(name):
    if name in bpy.data.materials:
        mat = bpy.data.materials[name]
        mat.node_tree.nodes.clear()
    else:
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        mat.node_tree.nodes.clear()
    return mat


def _set_input(node, names, value):
    """Blender 4.0 / 4.2 socket isim farklarına karşı güvenli atama."""
    if isinstance(names, str):
        names = [names]
    for n in names:
        if n in node.inputs:
            node.inputs[n].default_value = value
            return node.inputs[n]
    return None


def _get_input(node, names):
    if isinstance(names, str):
        names = [names]
    for n in names:
        if n in node.inputs:
            return node.inputs[n]
    return None


def setup_world_sunset():
    """4.1 Günbatımı Atmosferi — Nishita Sky Texture."""
    world = bpy.context.scene.world
    if world is None:
        world = bpy.data.worlds.new("PendikSunsetWorld")
        bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    out.location = (400, 0)

    bg = nt.nodes.new("ShaderNodeBackground")
    bg.location = (180, 0)
    bg.inputs["Strength"].default_value = 0.65

    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.location = (-120, 0)
    sky.sky_type = "NISHITA"
    sky.sun_disc = True
    sky.sun_size = math.radians(0.65)
    sky.sun_intensity = 1.0
    sky.sun_elevation = math.radians(5.5)  # 4.5 - 6.5 derece arası
    sky.sun_rotation = math.radians(215.0)  # Heykel ve uzaylıya çapraz arka ışık (rim light)
    sky.altitude = 15.0
    sky.air_density = 2.0
    sky.dust_density = 2.6
    sky.ozone_density = 2.2

    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    return world


def make_volumetric_haze_mat():
    """4.1 Deniz Nemi Sisi (Volumetric Haze) materyali."""
    mat = _new_mat("Mat_Volumetric_Haze")
    nt = mat.node_tree

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (300, 0)

    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    vol.location = (0, 0)
    vol.inputs["Color"].default_value = hex_to_rgba("#E5D6CB")
    vol.inputs["Density"].default_value = 0.0020  # 0.0018 - 0.0025
    vol.inputs["Anisotropy"].default_value = 0.62

    nt.links.new(vol.outputs["Volume"], out.inputs["Volume"])
    return mat


def make_alien_skin_mat():
    """4.2 Uzaylı Cildi — SSS Random Walk, Gözenek, Nem ve Çapraz İs Lekeleri."""
    mat = _new_mat("Mat_Alien_Skin")
    nt = mat.node_tree

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (900, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (550, 0)

    # SSS Random Walk
    if hasattr(bsdf, "subsurface_method"):
        bsdf.subsurface_method = "RANDOM_WALK"
    _set_input(bsdf, ["Subsurface Weight", "Subsurface"], 0.50)
    _set_input(bsdf, ["Subsurface Scale"], 0.02)
    _set_input(bsdf, ["Subsurface Radius"], (0.35, 0.78, 0.88))
    _set_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.16)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-900, 100)

    # Taban renk: Noise (14, 8, 0.6) -> ColorRamp (#788269 - #8B8596)
    n_base = nt.nodes.new("ShaderNodeTexNoise")
    n_base.location = (-600, 320)
    n_base.inputs["Scale"].default_value = 14.0
    n_base.inputs["Detail"].default_value = 8.0
    n_base.inputs["Roughness"].default_value = 0.6
    nt.links.new(tc.outputs["Object"], n_base.inputs["Vector"])

    cr_base = nt.nodes.new("ShaderNodeValToRGB")
    cr_base.location = (-340, 320)
    cr_base.color_ramp.elements[0].position = 0.25
    cr_base.color_ramp.elements[0].color = hex_to_rgba("#788269")
    cr_base.color_ramp.elements[1].position = 0.78
    cr_base.color_ramp.elements[1].color = hex_to_rgba("#8B8596")
    nt.links.new(n_base.outputs["Fac"], cr_base.inputs["Fac"])

    # Prosedürel İs Maskesi (Soot Mask — yanak ve gövdede çarpışma isi)
    n_soot_big = nt.nodes.new("ShaderNodeTexNoise")
    n_soot_big.location = (-600, 40)
    n_soot_big.inputs["Scale"].default_value = 4.2
    n_soot_big.inputs["Detail"].default_value = 6.0
    n_soot_big.inputs["Roughness"].default_value = 0.65
    nt.links.new(tc.outputs["Object"], n_soot_big.inputs["Vector"])

    cr_soot = nt.nodes.new("ShaderNodeValToRGB")
    cr_soot.location = (-360, 40)
    cr_soot.color_ramp.elements[0].position = 0.58
    cr_soot.color_ramp.elements[0].color = (0, 0, 0, 1)
    cr_soot.color_ramp.elements[1].position = 0.76
    cr_soot.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(n_soot_big.outputs["Fac"], cr_soot.inputs["Fac"])

    n_soot_det = nt.nodes.new("ShaderNodeTexNoise")
    n_soot_det.location = (-600, -160)
    n_soot_det.inputs["Scale"].default_value = 35.0
    n_soot_det.inputs["Detail"].default_value = 10.0
    nt.links.new(tc.outputs["Object"], n_soot_det.inputs["Vector"])

    m_soot = nt.nodes.new("ShaderNodeMath")
    m_soot.operation = "MULTIPLY"
    m_soot.use_clamp = True
    m_soot.location = (-100, 20)
    nt.links.new(cr_soot.outputs["Color"], m_soot.inputs[0])
    nt.links.new(n_soot_det.outputs["Fac"], m_soot.inputs[1])

    # Base Color Mix (Cilt ile #121110 arası)
    mix_col = nt.nodes.new("ShaderNodeMix")
    mix_col.data_type = "RGBA"
    mix_col.location = (220, 280)
    mix_col.inputs["B"].default_value = hex_to_rgba("#121110")
    nt.links.new(m_soot.outputs["Value"], mix_col.inputs["Factor"])
    nt.links.new(cr_base.outputs["Color"], mix_col.inputs["A"])
    nt.links.new(mix_col.outputs["Result"], bsdf.inputs["Base Color"])

    # Roughness: Noise(8) -> Map Range (0.24 - 0.36), is ile 0.90 arası mix
    n_rough = nt.nodes.new("ShaderNodeTexNoise")
    n_rough.location = (-600, -340)
    n_rough.inputs["Scale"].default_value = 8.0
    nt.links.new(tc.outputs["Object"], n_rough.inputs["Vector"])

    mr_rough = nt.nodes.new("ShaderNodeMapRange")
    mr_rough.location = (-340, -340)
    mr_rough.inputs["To Min"].default_value = 0.24
    mr_rough.inputs["To Max"].default_value = 0.36
    nt.links.new(n_rough.outputs["Fac"], mr_rough.inputs["Value"])

    mix_rough = nt.nodes.new("ShaderNodeMix")
    mix_rough.data_type = "FLOAT"
    mix_rough.location = (220, -100)
    mix_rough.inputs["B"].default_value = 0.90
    nt.links.new(m_soot.outputs["Value"], mix_rough.inputs["Factor"])
    nt.links.new(mr_rough.outputs["Result"], mix_rough.inputs["A"])
    nt.links.new(mix_rough.outputs["Result"], bsdf.inputs["Roughness"])

    # Coat Weight: 0.30 - Soot Mask
    sub_coat = nt.nodes.new("ShaderNodeMath")
    sub_coat.operation = "SUBTRACT"
    sub_coat.use_clamp = True
    sub_coat.location = (220, -280)
    sub_coat.inputs[0].default_value = 0.30
    nt.links.new(m_soot.outputs["Value"], sub_coat.inputs[1])
    coat_in = _get_input(bsdf, ["Coat Weight", "Clearcoat"])
    if coat_in:
        nt.links.new(sub_coat.outputs["Value"], coat_in)

    # Gözenek ve Nem Bump: Voronoi(F1, 220) * Noise(90) -> Bump(0.07, 0.002)
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.location = (-600, -540)
    vor.feature = "F1"
    vor.inputs["Scale"].default_value = 220.0
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])

    n_pore = nt.nodes.new("ShaderNodeTexNoise")
    n_pore.location = (-600, -720)
    n_pore.inputs["Scale"].default_value = 90.0
    nt.links.new(tc.outputs["Object"], n_pore.inputs["Vector"])

    m_pore = nt.nodes.new("ShaderNodeMath")
    m_pore.operation = "MULTIPLY"
    m_pore.location = (-320, -600)
    nt.links.new(vor.outputs["Distance"], m_pore.inputs[0])
    nt.links.new(n_pore.outputs["Fac"], m_pore.inputs[1])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.location = (220, -500)
    bump.inputs["Strength"].default_value = 0.07
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(m_pore.outputs["Value"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_alien_eye_mat():
    """Parlak simsiyah badem gözler (gökyüzünü yansıtan cam derinliği)."""
    mat = _new_mat("Mat_Alien_Eye")
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.004, 0.005, 0.008, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.02
    _set_input(bsdf, ["IOR"], 1.48)
    _set_input(bsdf, ["Coat Weight", "Clearcoat"], 1.0)
    _set_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.01)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_alien_membrane_mat():
    """7.1 Şeffaf yanlamasına kapanan ikinci göz kapağı zarı."""
    mat = _new_mat("Mat_Alien_Membrane")
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba("#9AA8A0")
    bsdf.inputs["Roughness"].default_value = 0.14
    _set_input(bsdf, ["Transmission Weight", "Transmission"], 0.72)
    _set_input(bsdf, ["Alpha"], 0.58)
    _set_input(bsdf, ["IOR"], 1.38)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_energy_core_inner_mat():
    """4.3 Çatlak Enerji Çekirdeği — İç Işık Küresi (Layer Weight + Turkuaz Emission)."""
    mat = _new_mat("Mat_Core_Inner")
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (500, 0)

    em = nt.nodes.new("ShaderNodeEmission")
    em.location = (250, 0)
    em.inputs["Strength"].default_value = 8.0

    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.location = (-300, 0)
    lw.inputs["Blend"].default_value = 0.35

    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.location = (-40, 0)
    cr.color_ramp.elements[0].position = 0.0
    cr.color_ramp.elements[0].color = hex_to_rgba("#BDFDF9")
    cr.color_ramp.elements[1].position = 0.85
    cr.color_ramp.elements[1].color = hex_to_rgba("#0FD9D0")

    nt.links.new(lw.outputs["Facing"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_energy_core_glass_mat():
    """4.3 Çatlak Enerji Çekirdeği — Dış Çatlak Cam Hazne."""
    mat = _new_mat("Mat_Core_Glass")
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (700, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (420, 0)
    bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    _set_input(bsdf, ["IOR"], 1.52)
    _set_input(bsdf, ["Transmission Weight", "Transmission"], 1.0)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-750, 0)

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.location = (-520, -140)
    noise.inputs["Scale"].default_value = 12.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    mix_vec = nt.nodes.new("ShaderNodeMix")
    mix_vec.data_type = "RGBA"
    mix_vec.blend_type = "LINEAR_LIGHT"
    mix_vec.location = (-320, 0)
    mix_vec.inputs["Factor"].default_value = 0.08
    nt.links.new(tc.outputs["Object"], mix_vec.inputs["A"])
    nt.links.new(noise.outputs["Color"], mix_vec.inputs["B"])

    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.location = (-120, 0)
    vor.feature = "DISTANCE_TO_EDGE"
    vor.inputs["Scale"].default_value = 7.5
    vor.inputs["Randomness"].default_value = 0.9
    nt.links.new(mix_vec.outputs["Result"], vor.inputs["Vector"])

    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.location = (60, 0)
    cr.color_ramp.elements[0].position = 0.0
    cr.color_ramp.elements[0].color = (0, 0, 0, 1)
    cr.color_ramp.elements[1].position = 0.03
    cr.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(vor.outputs["Distance"], cr.inputs["Fac"])

    inv = nt.nodes.new("ShaderNodeInvert")
    inv.location = (220, 0)
    nt.links.new(cr.outputs["Color"], inv.inputs["Color"])

    mr_r = nt.nodes.new("ShaderNodeMapRange")
    mr_r.location = (220, -180)
    mr_r.inputs["To Min"].default_value = 0.05
    mr_r.inputs["To Max"].default_value = 0.48
    nt.links.new(inv.outputs["Color"], mr_r.inputs["Value"])
    nt.links.new(mr_r.outputs["Result"], bsdf.inputs["Roughness"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.location = (220, -360)
    bump.inputs["Strength"].default_value = 0.65
    bump.inputs["Distance"].default_value = 0.005
    nt.links.new(inv.outputs["Color"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_oxidized_bronze_mat():
    """4.4 Oksitlenmiş Bronz Atlı Heykel — AO + Normal Z + Pointiness Patina."""
    mat = _new_mat("Mat_Oxidized_Bronze")
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (950, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (650, 0)

    geom = nt.nodes.new("ShaderNodeNewGeometry")
    geom.location = (-850, 150)

    # AO (16 samples, 0.40, Only Local) -> Ters ColorRamp (0.0 - 0.68)
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.location = (-600, 320)
    ao.samples = 16
    ao.only_local = True
    ao.inputs["Distance"].default_value = 0.40

    cr_ao = nt.nodes.new("ShaderNodeValToRGB")
    cr_ao.location = (-360, 320)
    cr_ao.color_ramp.elements[0].position = 0.0
    cr_ao.color_ramp.elements[0].color = (1, 1, 1, 1)
    cr_ao.color_ramp.elements[1].position = 0.68
    cr_ao.color_ramp.elements[1].color = (0, 0, 0, 1)
    nt.links.new(ao.outputs["AO"], cr_ao.inputs["Fac"])

    # Geometry Normal -> Separate XYZ (Z) -> ColorRamp (0.45 - 0.85)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    sep.location = (-600, 80)
    nt.links.new(geom.outputs["Normal"], sep.inputs["Vector"])

    cr_z = nt.nodes.new("ShaderNodeValToRGB")
    cr_z.location = (-360, 80)
    cr_z.color_ramp.elements[0].position = 0.45
    cr_z.color_ramp.elements[0].color = (0, 0, 0, 1)
    cr_z.color_ramp.elements[1].position = 0.85
    cr_z.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(sep.outputs["Z"], cr_z.inputs["Fac"])

    # Mix (Screen)
    screen = nt.nodes.new("ShaderNodeMix")
    screen.data_type = "RGBA"
    screen.blend_type = "SCREEN"
    screen.location = (-100, 200)
    screen.inputs["Factor"].default_value = 1.0
    nt.links.new(cr_ao.outputs["Color"], screen.inputs["A"])
    nt.links.new(cr_z.outputs["Color"], screen.inputs["B"])

    # Multiply with Noise (18, 10, 0.68)
    n_pat = nt.nodes.new("ShaderNodeTexNoise")
    n_pat.location = (-360, -140)
    n_pat.inputs["Scale"].default_value = 18.0
    n_pat.inputs["Detail"].default_value = 10.0
    n_pat.inputs["Roughness"].default_value = 0.68

    pat_mask = nt.nodes.new("ShaderNodeMath")
    pat_mask.operation = "MULTIPLY"
    pat_mask.use_clamp = True
    pat_mask.location = (120, 140)
    nt.links.new(screen.outputs["Result"], pat_mask.inputs[0])
    nt.links.new(n_pat.outputs["Fac"], pat_mask.inputs[1])

    # Base Color: Pointiness -> #34251A..#7A5834 mixed with #46786B
    cr_pt = nt.nodes.new("ShaderNodeValToRGB")
    cr_pt.location = (-100, 420)
    cr_pt.color_ramp.elements[0].position = 0.47
    cr_pt.color_ramp.elements[0].color = hex_to_rgba("#34251A")
    cr_pt.color_ramp.elements[1].position = 0.54
    cr_pt.color_ramp.elements[1].color = hex_to_rgba("#7A5834")
    nt.links.new(geom.outputs["Pointiness"], cr_pt.inputs["Fac"])

    mix_col = nt.nodes.new("ShaderNodeMix")
    mix_col.data_type = "RGBA"
    mix_col.location = (360, 320)
    mix_col.inputs["B"].default_value = hex_to_rgba("#46786B")
    nt.links.new(pat_mask.outputs["Value"], mix_col.inputs["Factor"])
    nt.links.new(cr_pt.outputs["Color"], mix_col.inputs["A"])
    nt.links.new(mix_col.outputs["Result"], bsdf.inputs["Base Color"])

    # Metallic (1.0 -> 0.08) & Roughness (0.30 -> 0.86)
    mr_met = nt.nodes.new("ShaderNodeMapRange")
    mr_met.location = (360, 100)
    mr_met.inputs["To Min"].default_value = 1.0
    mr_met.inputs["To Max"].default_value = 0.08
    nt.links.new(pat_mask.outputs["Value"], mr_met.inputs["Value"])
    nt.links.new(mr_met.outputs["Result"], bsdf.inputs["Metallic"])

    mr_rgh = nt.nodes.new("ShaderNodeMapRange")
    mr_rgh.location = (360, -80)
    mr_rgh.inputs["To Min"].default_value = 0.30
    mr_rgh.inputs["To Max"].default_value = 0.86
    nt.links.new(pat_mask.outputs["Value"], mr_rgh.inputs["Value"])
    nt.links.new(mr_rgh.outputs["Result"], bsdf.inputs["Roughness"])

    # Dual Bump: fine Noise(80, 0.04) + patina bump (0.14)
    n_fine = nt.nodes.new("ShaderNodeTexNoise")
    n_fine.location = (-100, -340)
    n_fine.inputs["Scale"].default_value = 80.0

    b1 = nt.nodes.new("ShaderNodeBump")
    b1.location = (180, -320)
    b1.inputs["Strength"].default_value = 0.04
    b1.inputs["Distance"].default_value = 0.005
    nt.links.new(n_fine.outputs["Fac"], b1.inputs["Height"])

    b2 = nt.nodes.new("ShaderNodeBump")
    b2.location = (400, -320)
    b2.inputs["Strength"].default_value = 0.14
    b2.inputs["Distance"].default_value = 0.008
    nt.links.new(pat_mask.outputs["Value"], b2.inputs["Height"])
    nt.links.new(b1.outputs["Normal"], b2.inputs["Normal"])
    nt.links.new(b2.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_wet_granite_cobble_mat():
    """4.5 Islak Granit Parke — Puddle Mask + Taş Height + Coat IOR 1.333."""
    mat = _new_mat("Mat_Wet_Granite_Cobble")
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (1050, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (740, 0)
    _set_input(bsdf, ["Coat IOR"], 1.333)
    _set_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.03)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-1050, 0)

    # Kilitli granit parke taşı deseni (Brick + Noise)
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.location = (-740, 260)
    brick.offset = 0.5
    brick.inputs["Scale"].default_value = 3.2
    brick.inputs["Mortar Size"].default_value = 0.035
    brick.inputs["Mortar Smooth"].default_value = 0.25
    brick.inputs["Color1"].default_value = hex_to_rgba("#6E6B66")
    brick.inputs["Color2"].default_value = hex_to_rgba("#8A8276")
    brick.inputs["Mortar"].default_value = hex_to_rgba("#2B2825")
    brick.inputs["Brick Width"].default_value = 0.55
    brick.inputs["Row Height"].default_value = 0.28
    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])

    # Taş yüzeyi mikro gren
    n_stone = nt.nodes.new("ShaderNodeTexNoise")
    n_stone.location = (-740, -20)
    n_stone.inputs["Scale"].default_value = 18.0
    n_stone.inputs["Detail"].default_value = 8.0
    nt.links.new(tc.outputs["Object"], n_stone.inputs["Vector"])

    # Kuru taş rengi
    mix_dry = nt.nodes.new("ShaderNodeMix")
    mix_dry.data_type = "RGBA"
    mix_dry.blend_type = "MULTIPLY"
    mix_dry.location = (-460, 220)
    mix_dry.inputs["Factor"].default_value = 0.28
    nt.links.new(brick.outputs["Color"], mix_dry.inputs["A"])
    nt.links.new(n_stone.outputs["Color"], mix_dry.inputs["B"])

    # Islak taş rengi (HSV: Val 0.48, Sat 1.12)
    hsv_wet = nt.nodes.new("ShaderNodeHueSaturation")
    hsv_wet.location = (-220, 120)
    hsv_wet.inputs["Saturation"].default_value = 1.12
    hsv_wet.inputs["Value"].default_value = 0.48
    nt.links.new(mix_dry.outputs["Result"], hsv_wet.inputs["Color"])

    # Puddle Mask: Noise(0.40, 7, 0.58) -> ColorRamp(0.43 - 0.55) - StoneHeight*0.35
    n_pud = nt.nodes.new("ShaderNodeTexNoise")
    n_pud.location = (-740, -260)
    n_pud.inputs["Scale"].default_value = 0.40
    n_pud.inputs["Detail"].default_value = 7.0
    n_pud.inputs["Roughness"].default_value = 0.58
    nt.links.new(tc.outputs["Object"], n_pud.inputs["Vector"])

    cr_pud = nt.nodes.new("ShaderNodeValToRGB")
    cr_pud.location = (-480, -260)
    cr_pud.color_ramp.elements[0].position = 0.43
    cr_pud.color_ramp.elements[0].color = (0, 0, 0, 1)
    cr_pud.color_ramp.elements[1].position = 0.55
    cr_pud.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(n_pud.outputs["Fac"], cr_pud.inputs["Fac"])

    h_mul = nt.nodes.new("ShaderNodeMath")
    h_mul.operation = "MULTIPLY"
    h_mul.location = (-460, -40)
    h_mul.inputs[1].default_value = 0.35
    nt.links.new(brick.outputs["Fac"], h_mul.inputs[0])

    pud_sub = nt.nodes.new("ShaderNodeMath")
    pud_sub.operation = "SUBTRACT"
    pud_sub.use_clamp = True
    pud_sub.location = (-200, -180)
    nt.links.new(cr_pud.outputs["Color"], pud_sub.inputs[0])
    nt.links.new(h_mul.outputs["Value"], pud_sub.inputs[1])

    # Base Color Mix
    mix_col = nt.nodes.new("ShaderNodeMix")
    mix_col.data_type = "RGBA"
    mix_col.location = (220, 260)
    nt.links.new(pud_sub.outputs["Value"], mix_col.inputs["Factor"])
    nt.links.new(mix_dry.outputs["Result"], mix_col.inputs["A"])
    nt.links.new(hsv_wet.outputs["Color"], mix_col.inputs["B"])
    nt.links.new(mix_col.outputs["Result"], bsdf.inputs["Base Color"])

    # Roughness Mix (0.74 -> 0.02)
    mix_rgh = nt.nodes.new("ShaderNodeMix")
    mix_rgh.data_type = "FLOAT"
    mix_rgh.location = (220, 40)
    mix_rgh.inputs["A"].default_value = 0.74
    mix_rgh.inputs["B"].default_value = 0.02
    nt.links.new(pud_sub.outputs["Value"], mix_rgh.inputs["Factor"])
    nt.links.new(mix_rgh.outputs["Result"], bsdf.inputs["Roughness"])

    # Coat Weight = Puddle Mask
    coat_in = _get_input(bsdf, ["Coat Weight", "Clearcoat"])
    if coat_in:
        nt.links.new(pud_sub.outputs["Value"], coat_in)

    # Bump Strength: (1 - Puddle) * 0.35
    inv_pud = nt.nodes.new("ShaderNodeMath")
    inv_pud.operation = "SUBTRACT"
    inv_pud.location = (0, -340)
    inv_pud.inputs[0].default_value = 1.0
    nt.links.new(pud_sub.outputs["Value"], inv_pud.inputs[1])

    str_mul = nt.nodes.new("ShaderNodeMath")
    str_mul.operation = "MULTIPLY"
    str_mul.location = (200, -340)
    str_mul.inputs[1].default_value = 0.35
    nt.links.new(inv_pud.outputs["Value"], str_mul.inputs[0])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.location = (440, -260)
    bump.inputs["Distance"].default_value = 0.02
    nt.links.new(str_mul.outputs["Value"], bump.inputs["Strength"])
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_simple_pbr(name, hex_color, roughness=0.5, metallic=0.0, bump_scale=0.0, bump_strength=0.05, emission_hex=None, emission_strength=0.0):
    """Genel amaçlı prosedürel PBR materyal (yazısız, logosuz)."""
    mat = _new_mat(name)
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (500, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (200, 0)
    bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    if emission_hex and emission_strength > 0.0:
        _set_input(bsdf, ["Emission Color", "Emission"], hex_to_rgba(emission_hex))
        _set_input(bsdf, ["Emission Strength"], emission_strength)

    if bump_scale > 0.0:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        tc.location = (-450, -150)
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.location = (-250, -150)
        noise.inputs["Scale"].default_value = bump_scale
        noise.inputs["Detail"].default_value = 6.0
        bump = nt.nodes.new("ShaderNodeBump")
        bump.location = (-20, -150)
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.01
        nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_striped_awning_mat(name, hex_a, hex_b):
    """Çizgili dükkan tentesi materyali (tamamen yazısız)."""
    mat = _new_mat(name)
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.82

    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = 6.0

    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.interpolation = "CONSTANT"
    cr.color_ramp.elements[0].position = 0.0
    cr.color_ramp.elements[0].color = hex_to_rgba(hex_a)
    cr.color_ramp.elements[1].position = 0.5
    cr.color_ramp.elements[1].color = hex_to_rgba(hex_b)

    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], cr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_glass_shopfront_mat():
    """Gökyüzünü ve meydanı yansıtan vitrin camı."""
    mat = _new_mat("Mat_Shop_Glass")
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba("#1A2228")
    bsdf.inputs["Roughness"].default_value = 0.04
    bsdf.inputs["Metallic"].default_value = 0.15
    _set_input(bsdf, ["IOR"], 1.52)
    _set_input(bsdf, ["Coat Weight", "Clearcoat"], 1.0)
    _set_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.02)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_smoke_puff_mat(name="Mat_Smoke_Puff", hex_color="#B8B2AA", density_alpha=0.45):
    """Yumuşak duman/buhar bulutçuğu materyali (volume + fresnel falloff)."""
    mat = _new_mat(name)
    nt = mat.node_tree
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Color"].default_value = hex_to_rgba(hex_color)
    vol.inputs["Density"].default_value = density_alpha
    vol.inputs["Anisotropy"].default_value = 0.4
    nt.links.new(vol.outputs["Volume"], out.inputs["Volume"])
    return mat
