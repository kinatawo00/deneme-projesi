"""
Meydanda Sert İniş – Bölüm 3: Gece Mesaisi ve Uğurlama
Stilize Gece Sanat Yönetimi, Yıldızlı Kobalt Gökyüzü, Halka Gemi & Turkuaz Çekim Huzmesi Shader'ları
"""

import bpy


def hex_rgba(hex_str, alpha=1.0):
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    return (pow(r, 2.2), pow(g, 2.2), pow(b, 2.2), alpha)


def setup_world_night_stars():
    """4.1 Stilize Kobalt-Çivit Gece Gökyüzü + Voronoi Yıldızlar (Strength 0.18)."""
    world = bpy.data.worlds.get("World") or bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.22

    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])

    # Gökyüzü gradyanı: ufuk #1A274A -> tepe #090D1F
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.0
    cr.color_ramp.elements[0].color = hex_rgba("#1A274A")
    cr.color_ramp.elements[1].position = 0.65
    cr.color_ramp.elements[1].color = hex_rgba("#090D1F")
    nt.links.new(sep.outputs["Z"], cr.inputs["Fac"])

    # Voronoi yıldızlar (F1, Scale: 350 -> keskin eşik -> Invert)
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.feature = "F1"
    vor.inputs["Scale"].default_value = 340.0
    nt.links.new(tc.outputs["Generated"], vor.inputs["Vector"])

    star_ramp = nt.nodes.new("ShaderNodeValToRGB")
    star_ramp.color_ramp.elements[0].position = 0.0
    star_ramp.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
    star_ramp.color_ramp.elements[1].position = 0.045
    star_ramp.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
    nt.links.new(vor.outputs["Distance"], star_ramp.inputs["Fac"])

    # Yalnızca ufuk üstünde yıldızlar görünsün
    sky_mask = nt.nodes.new("ShaderNodeMapRange")
    sky_mask.inputs["From Min"].default_value = 0.08
    sky_mask.inputs["From Max"].default_value = 0.25
    nt.links.new(sep.outputs["Z"], sky_mask.inputs["Value"])

    mul_s = nt.nodes.new("ShaderNodeMath")
    mul_s.operation = "MULTIPLY"
    nt.links.new(star_ramp.outputs["Color"], mul_s.inputs[0])
    nt.links.new(sky_mask.outputs["Result"], mul_s.inputs[1])

    add_sky = nt.nodes.new("ShaderNodeMix")
    add_sky.data_type = "RGBA"
    add_sky.blend_type = "ADD"
    add_sky.inputs["Factor"].default_value = 1.0
    nt.links.new(cr.outputs["Color"], add_sky.inputs["A"])
    nt.links.new(mul_s.outputs["Value"], add_sky.inputs["B"])

    nt.links.new(add_sky.outputs["Result"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    return world


def make_painterly_mat(
    name,
    hex_a,
    hex_b=None,
    roughness=0.65,
    metallic=0.0,
    scale=12.0,
    bump_strength=0.12,
    emission_hex=None,
    emission_strength=0.0,
    alpha=1.0,
):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Alpha"].default_value = alpha

    tc = nt.nodes.new("ShaderNodeTexCoord")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.feature = "F1"
    vor.inputs["Scale"].default_value = scale
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale * 0.45
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.6
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    mix_tex = nt.nodes.new("ShaderNodeMix")
    mix_tex.data_type = "FLOAT"
    mix_tex.inputs["Factor"].default_value = 0.45
    nt.links.new(vor.outputs["Distance"], mix_tex.inputs["A"])
    nt.links.new(noise.outputs["Fac"], mix_tex.inputs["B"])

    c_a = hex_rgba(hex_a)
    c_b = hex_rgba(hex_b) if hex_b else (c_a[0] * 0.78, c_a[1] * 0.78, c_a[2] * 0.84, 1.0)
    mix_c = nt.nodes.new("ShaderNodeMix")
    mix_c.data_type = "RGBA"
    nt.links.new(mix_tex.outputs["Result"], mix_c.inputs["Factor"])
    mix_c.inputs["A"].default_value = c_a
    mix_c.inputs["B"].default_value = c_b
    nt.links.new(mix_c.outputs["Result"], bsdf.inputs["Base Color"])

    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = max(0.05, roughness - 0.10)
    mr.inputs["To Max"].default_value = min(0.98, roughness + 0.10)
    nt.links.new(noise.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])

    if bump_strength > 0.0:
        bmp = nt.nodes.new("ShaderNodeBump")
        bmp.inputs["Strength"].default_value = bump_strength
        bmp.inputs["Distance"].default_value = 0.015
        nt.links.new(noise.outputs["Fac"], bmp.inputs["Height"])
        nt.links.new(bmp.outputs["Normal"], bsdf.inputs["Normal"])

    if emission_hex and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_ship_hull_mat():
    """4.2 Koyu mat kurşuni-titanyum (#2A303D) + kenar aşınması soğuk gümüş (#6C7A8F) halka gemi."""
    if "Mat_Ep3_Ship_Hull" in bpy.data.materials:
        return bpy.data.materials["Mat_Ep3_Ship_Hull"]
    mat = bpy.data.materials.new("Mat_Ep3_Ship_Hull")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.82

    geom = nt.nodes.new("ShaderNodeNewGeometry")
    pramp = nt.nodes.new("ShaderNodeValToRGB")
    pramp.color_ramp.elements[0].position = 0.45
    pramp.color_ramp.elements[0].color = hex_rgba("#2A303D")
    pramp.color_ramp.elements[1].position = 0.62
    pramp.color_ramp.elements[1].color = hex_rgba("#6C7A8F")
    nt.links.new(geom.outputs["Pointiness"], pramp.inputs["Fac"])
    nt.links.new(pramp.outputs["Color"], bsdf.inputs["Base Color"])

    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 10.0
    noise.inputs["Detail"].default_value = 5.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.32
    mr.inputs["To Max"].default_value = 0.48
    nt.links.new(noise.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_tractor_beam_mat(name="Mat_Ep3_TractorBeam", base_emit=0.95):
    """4.3 Hacimsel turkuaz çekim huzmesi (#14F0E0) — W ekseninde yukarı akış animasyonlu."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Color"].default_value = hex_rgba("#18F5E5")
    vol.inputs["Emission Color"].default_value = hex_rgba("#14F0E0")
    vol.inputs["Density"].default_value = 0.035

    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.noise_dimensions = "4D"
    noise.inputs["Scale"].default_value = 3.2
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    drv = noise.inputs["W"].driver_add("default_value").driver
    drv.type = "SCRIPTED"
    drv.expression = "frame * 0.045"

    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = 0.25
    mr.inputs["From Max"].default_value = 0.80
    mr.inputs["To Min"].default_value = base_emit * 0.35
    mr.inputs["To Max"].default_value = base_emit * 1.45
    nt.links.new(noise.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], vol.inputs["Emission Strength"])

    nt.links.new(vol.outputs["Volume"], out.inputs["Volume"])
    return mat


def make_marmara_rings_sea_mat():
    """4.4 Karanlık Marmara Denizi (#0E1528) + Gemi altında dışa yayılan dairesel dalgalar."""
    if "Mat_Ep3_Marmara_Sea" in bpy.data.materials:
        return bpy.data.materials["Mat_Ep3_Marmara_Sea"]
    mat = bpy.data.materials.new("Mat_Ep3_Marmara_Sea")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_rgba("#0E1528")
    bsdf.inputs["Roughness"].default_value = 0.10
    bsdf.inputs["IOR"].default_value = 1.333

    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "RINGS"
    wave.rings_direction = "Z"
    wave.inputs["Scale"].default_value = 2.6
    wave.inputs["Distortion"].default_value = 1.4
    wave.inputs["Detail"].default_value = 3.0
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])

    drv = wave.inputs["Phase Offset"].driver_add("default_value").driver
    drv.type = "SCRIPTED"
    drv.expression = "frame * -0.22"

    bmp = nt.nodes.new("ShaderNodeBump")
    bmp.inputs["Strength"].default_value = 0.26
    bmp.inputs["Distance"].default_value = 0.08
    nt.links.new(wave.outputs["Fac"], bmp.inputs["Height"])
    nt.links.new(bmp.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_steamed_glass_mat():
    if "Mat_Ep3_SteamedGlass" in bpy.data.materials:
        return bpy.data.materials["Mat_Ep3_SteamedGlass"]
    mat = bpy.data.materials.new("Mat_Ep3_SteamedGlass")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.95, 0.96, 1.0, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.18
    bsdf.inputs["IOR"].default_value = 1.48
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = 0.88
    bsdf.inputs["Alpha"].default_value = 0.35
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat
