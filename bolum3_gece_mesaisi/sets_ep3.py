"""
Meydanda Sert İniş – Bölüm 3: 2 Stilize Gece Mekânı (SIFIR YAZI / SIFIR LOGO)
- Zone A (0, 0, 0): Pendik Ara Sokak Dönercisi (2800K sıcak altın tezgâh, dikey döner şişi,
  kalın bıyıklı Dönerci Usta, 3 dev Zurna Dürüm, 3 yazısız mavi-şeritli soğuk Ayran)
- Zone B (80, 0, 0): Deniz Feneri Tarafı Taş Mendirek (Marmara dairesel dalgalar, Adalar bokeh,
  alçak beton dalgakıran, sıcak sarı sokak lambası, devasa mat titanyum Halka Kurtarma Gemisi,
  turkuaz çekim huzmesi + toz zerreleri, ince Ayran huzmesi, ıslak ayran izi, yıldız göz kırpma)
"""

import math
import bpy
from materials_ep3 import (
    hex_rgba,
    make_painterly_mat,
    make_ship_hull_mat,
    make_tractor_beam_mat,
    make_marmara_rings_sea_mat,
    make_steamed_glass_mat,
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


def _box(name, loc, scale, mat, col, rot=(0, 0, 0), bevel=0.012):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    if mat:
        o.data.materials.append(mat)
    if bevel > 0.0:
        b = o.modifiers.new("Bevel", "BEVEL")
        b.width = bevel
        b.segments = 2
    _link(o, col)
    return o


def _cyl(name, loc, r, d, mat, col, rot=(0, 0, 0), verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if mat:
        o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    _link(o, col)
    return o


def _sph(name, loc, r, mat, col, scale=(1, 1, 1), segs=18, rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    if mat:
        o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    _link(o, col)
    return o


def _torus(name, loc, maj, minr, mat, col, rot=(0, 0, 0), maj_seg=48, min_seg=16):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=maj, minor_radius=minr,
        major_segments=maj_seg, minor_segments=min_seg,
        location=loc, rotation=rot,
    )
    o = bpy.context.active_object
    o.name = name
    if mat:
        o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    _link(o, col)
    return o


def _light(name, ltype, loc, energy, hex_col, col, size=1.0, rot=(0, 0, 0)):
    ld = bpy.data.lights.new(name, ltype)
    ld.energy = energy
    ld.color = hex_rgba(hex_col)[:3]
    if ltype == "POINT":
        ld.shadow_soft_size = size
    elif ltype == "AREA":
        ld.size = size
    elif ltype == "SPOT":
        ld.spot_size = math.radians(110)
        ld.spot_blend = 0.55
        ld.shadow_soft_size = size
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = rot
    _link(lo, col)
    return lo


def _make_zurna_durum(name, loc, mat_paper, mat_lavas, col, rot=(0, 0, 0)):
    """Uzaylının gövdesinin neredeyse yarısı uzunluğunda (~0.56 m), düz beyaz yağlı kâğıtlı Zurna Dürüm."""
    root = bpy.data.objects.new(name, None)
    root.location = loc
    root.rotation_euler = rot
    _link(root, col)
    wrap = _cyl(f"{name}_Wrap", (0, 0, 0), 0.036, 0.46, mat_paper, col, rot=(0, math.radians(90), 0))
    wrap.parent = root
    tip = _cyl(f"{name}_Tip", (0.25, 0, 0), 0.033, 0.11, mat_lavas, col, rot=(0, math.radians(90), 0))
    tip.parent = root
    return root


def _make_ayran_cup(name, loc, mat_white, mat_blue, col):
    """Yazısız beyaz gövdeli, mavi-beyaz şeritli folyolu soğuk ayran bardağı."""
    root = bpy.data.objects.new(name, None)
    root.location = loc
    _link(root, col)
    cup = _cyl(f"{name}_Body", (0, 0, 0.055), 0.034, 0.11, mat_white, col)
    cup.parent = root
    band = _cyl(f"{name}_Band", (0, 0, 0.088), 0.0355, 0.022, mat_blue, col)
    band.parent = root
    foil = _cyl(f"{name}_Foil", (0, 0, 0.112), 0.036, 0.004, mat_blue, col)
    foil.parent = root
    return root


# ---------------------------------------------------------------------------
# ZONE A (0, 0, 0): PENDİK ARA SOKAK DÖNERCİSİ
# ---------------------------------------------------------------------------
def build_zone_a_donerci():
    col = _col("ZoneA_Donerci")
    mat_asphalt = make_painterly_mat("Mat_Ep3_Asphalt", "#1B2030", "#252C40", roughness=0.45)
    mat_tile = make_painterly_mat("Mat_Ep3_ShopTile", "#EDE3D2", "#DFD2BC", roughness=0.35)
    mat_wall = make_painterly_mat("Mat_Ep3_ShopWall", "#E8D5B7", "#D6BE9B", roughness=0.72)
    mat_steel = make_painterly_mat("Mat_Ep3_Steel", "#AEB6C2", roughness=0.26, metallic=0.85)
    mat_sign = make_painterly_mat("Mat_Ep3_BlankSign", "#FFF2D6", emission_hex="#FFD896", emission_strength=4.5)
    mat_doner = make_painterly_mat("Mat_Ep3_DonerMeat", "#9A5226", "#743816", roughness=0.42, bump_strength=0.25)
    mat_heat = make_painterly_mat("Mat_Ep3_HeatCoil", "#FF5A1A", emission_hex="#FF4800", emission_strength=14.0)
    mat_paper = make_painterly_mat("Mat_Ep3_DurumPaper", "#F4EFE6", roughness=0.82)
    mat_lavas = make_painterly_mat("Mat_Ep3_Lavas", "#C48A42", "#A66A28", roughness=0.62)
    mat_ayran_w = make_painterly_mat("Mat_Ep3_AyranWhite", "#F2F6FA", roughness=0.22)
    mat_ayran_b = make_painterly_mat("Mat_Ep3_AyranBlue", "#1C74D4", roughness=0.24, metallic=0.25)
    mat_apron = make_painterly_mat("Mat_Ep3_Apron", "#F5F2EC", roughness=0.82)
    mat_skin_u = make_painterly_mat("Mat_Ep3_UstaSkin", "#D4A07A", roughness=0.62)
    mat_hair_u = make_painterly_mat("Mat_Ep3_UstaHair", "#18161A", roughness=0.85)
    mat_glass = make_steamed_glass_mat()

    # Sokak zemini + dükkan zemini & duvarlar
    _box("Dn_Street", (0, -3.5, -0.05), (18, 12, 0.10), mat_asphalt, col, bevel=0.0)
    _box("Dn_Floor", (0, 2.2, -0.02), (6.4, 5.2, 0.06), mat_tile, col, bevel=0.0)
    _box("Dn_BackWall", (0, 4.6, 1.85), (6.4, 0.22, 3.7), mat_wall, col, bevel=0.0)
    _box("Dn_WallL", (-3.1, 2.2, 1.85), (0.22, 5.0, 3.7), mat_wall, col, bevel=0.0)
    _box("Dn_WallR", (3.1, 2.2, 1.85), (0.22, 5.0, 3.7), mat_wall, col, bevel=0.0)
    _box("Dn_Ceiling", (0, 2.2, 3.65), (6.6, 5.4, 0.18), mat_wall, col, bevel=0.0)

    # Yazısız krem ışıklı tabela + buğulu cam vitrin (yalnızca yan paneller, orta açık kamera için!)
    _box("Dn_BlankSign", (0, -0.35, 3.10), (5.6, 0.28, 0.62), mat_sign, col, bevel=0.03)
    _box("Dn_GlassL", (-2.1, -0.25, 1.45), (1.8, 0.05, 2.7), mat_glass, col, bevel=0.0)
    _box("Dn_GlassR", (2.1, -0.25, 1.45), (1.8, 0.05, 2.7), mat_glass, col, bevel=0.0)

    # Paslanmaz çelik döner tezgâhı + dikey döner ocağı & kızarmış tavuk şişi
    _box("Dn_Counter", (0, 1.95, 0.50), (4.6, 0.78, 1.00), mat_steel, col, bevel=0.02)
    _box("Dn_OcakBack", (-1.35, 3.45, 1.45), (0.72, 0.45, 1.30), mat_steel, col, bevel=0.02)
    for hz in (1.15, 1.45, 1.75):
        _box(f"Dn_Heat_{hz}", (-1.35, 3.20, hz), (0.48, 0.04, 0.14), mat_heat, col, bevel=0.0)
    _cyl("Dn_Spit_Pole", (-1.35, 2.95, 1.45), 0.016, 1.15, mat_steel, col)
    _cyl("Dn_Spit_Meat", (-1.35, 2.95, 1.48), 0.21, 0.76, mat_doner, col)

    # Kalın bıyıklı sakin Dönerci Usta (tezgâh arkasında)
    usta = bpy.data.objects.new("Donerci_Usta", None)
    usta.location = (0.25, 2.75, 0.0)
    _link(usta, col)
    for nm, loc, r, d, mt in (
        ("Usta_Torso", (0, 0, 1.15), 0.25, 0.68, mat_apron),
        ("Usta_Head", (0, 0, 1.63), 0.135, 0.24, mat_skin_u),
        ("Usta_ArmL", (-0.28, -0.14, 1.15), 0.065, 0.44, mat_apron),
        ("Usta_ArmR", (0.28, -0.14, 1.15), 0.065, 0.44, mat_apron),
    ):
        c = _cyl(nm, loc, r, d, mt, col) if "Head" not in nm else _sph(nm, loc, r, mt, col, scale=(0.95, 1.0, 1.12))
        c.parent = usta
    hair = _sph("Usta_Hair", (0, 0.02, 1.72), 0.138, mat_hair_u, col, scale=(1.0, 1.02, 0.65))
    hair.parent = usta
    # Kalın stilize kavisli siyah bıyık!
    stache = _box("Usta_Mustache", (0, -0.128, 1.585), (0.115, 0.028, 0.028), mat_hair_u, col, bevel=0.01)
    stache.parent = usta

    # Tezgâhtaki 3 dev Zurna Dürüm + 3 sade soğuk Ayran (hero_durum & hero_ayran animasyonlu!)
    hero_durum = _make_zurna_durum("Hero_Zurna_Durum", (0.0, 1.78, 1.045), mat_paper, mat_lavas, col)
    _make_zurna_durum("Durum_Y1", (-0.65, 1.78, 1.045), mat_paper, mat_lavas, col, rot=(0, 0, 0.15))
    _make_zurna_durum("Durum_Y2", (0.68, 1.78, 1.045), mat_paper, mat_lavas, col, rot=(0, 0, -0.12))
    _make_ayran_cup("Shop_Ayran_1", (-0.52, 1.68, 1.00), mat_ayran_w, mat_ayran_b, col)
    _make_ayran_cup("Shop_Ayran_2", (0.55, 1.68, 1.00), mat_ayran_w, mat_ayran_b, col)
    _make_ayran_cup("Shop_Ayran_3", (0.18, 1.65, 1.00), mat_ayran_w, mat_ayran_b, col)

    # Acı sos sonrası minik sıcak buhar halkası (Sahne 1C)
    mat_steam = make_painterly_mat("Mat_Ep3_SteamRing", "#F2F4FF", emission_hex="#DCE8FF", emission_strength=0.45, alpha=0.32)
    steam_ring = _torus("Spicy_Steam_Ring", (0.0, 0.85, 1.08), 0.032, 0.006, mat_steam, col, rot=(math.radians(90), 0, 0), maj_seg=24, min_seg=10)

    # 2800K Sıcak Altın Dönerci Işıkları + Dışarıda Soğuk Kobalt Sokak Dolgusu
    _light("Dn_Warm_Area", "AREA", (0, 1.6, 3.15), 260.0, "#FFB04F", col, size=2.4)
    _light("Dn_Counter_Pt", "POINT", (-0.8, 2.3, 2.1), 90.0, "#FFC266", col, size=0.45)
    _light("Dn_Street_Cool", "POINT", (-3.5, -3.5, 4.2), 140.0, "#3A5498", col, size=1.0)

    return {
        "col": col,
        "hero_durum": hero_durum,
        "steam_ring": steam_ring,
    }


# ---------------------------------------------------------------------------
# ZONE B (80, 0, 0): DENİZ FENERİ TARAFI TAŞ MENDİREK & HALKA KURTARMA GEMİSİ
# ---------------------------------------------------------------------------
def build_zone_b_mendirek():
    col = _col("ZoneB_Mendirek")
    ox = 80.0

    mat_stone = make_painterly_mat("Mat_Ep3_Stone", "#383F52", "#282E3E", roughness=0.72, bump_strength=0.18)
    mat_wall_m = make_painterly_mat("Mat_Ep3_Breakwater", "#4A5164", "#363C4E", roughness=0.76, bump_strength=0.16)
    mat_sea = make_marmara_rings_sea_mat()
    mat_lamp = make_painterly_mat("Mat_Ep3_LampBulb", "#FFC978", emission_hex="#FFA844", emission_strength=22.0)
    mat_pole = make_painterly_mat("Mat_Ep3_Iron", "#1A1E28", roughness=0.42, metallic=0.72)
    mat_wet = make_painterly_mat("Mat_Ep3_WetRing", "#1E222E", roughness=0.04, bump_strength=0.0)
    mat_paper = make_painterly_mat("Mat_Ep3_DurumPaper", "#F4EFE6", roughness=0.82)
    mat_lavas = make_painterly_mat("Mat_Ep3_Lavas", "#C48A42", "#A66A28", roughness=0.62)
    mat_ayran_w = make_painterly_mat("Mat_Ep3_AyranWhite", "#F2F6FA", roughness=0.22)
    mat_ayran_b = make_painterly_mat("Mat_Ep3_AyranBlue", "#1C74D4", roughness=0.24, metallic=0.25)

    # Taş mendirek yürüyüş yolu + alçak beton dalgakıran duvarı (üçlünün oturduğu yer!)
    _box("Md_Pier", (ox, -1.5, -0.15), (42.0, 6.2, 0.30), mat_stone, col, bevel=0.04)
    _box("Md_Breakwater", (ox, 1.45, 0.34), (42.0, 0.68, 0.68), mat_wall_m, col, bevel=0.03)

    # Karanlık Marmara Denizi (gemi merkezinde dairesel dalgalar!)
    bpy.ops.mesh.primitive_plane_add(size=120.0, location=(ox, 22.0, -0.45))
    sea = bpy.context.active_object
    sea.name = "Md_Marmara_Sea"
    sea.data.materials.append(mat_sea)
    _link(sea, col)

    # Uzakta Adalar sıcak altın bokeh ışıkları
    for bi, (bx, by, bz, colh) in enumerate((
        (-16, 48, 1.4, "#FFBF5E"), (-11, 52, 1.2, "#FFD280"), (-5, 50, 1.5, "#FFB048"),
        (4, 54, 1.3, "#FFC86E"), (10, 49, 1.2, "#FFE0A0"), (16, 52, 1.4, "#FFA844"),
        (22, 50, 1.3, "#FFBE62"),
    )):
        mb = make_painterly_mat(f"Mat_Adalar_Bokeh_{bi}", colh, emission_hex=colh, emission_strength=16.0)
        _sph(f"Adalar_Bokeh_{bi}", (ox + bx, by, bz), 0.32, mb, col, segs=10, rings=8)

    # Deniz Feneri silüeti (uzak sağ uçta)
    mat_lh = make_painterly_mat("Mat_Lighthouse", "#D8DCE6", "#A4AEC0", roughness=0.65)
    mat_lh_l = make_painterly_mat("Mat_LH_Light", "#FFF0C2", emission_hex="#FFD878", emission_strength=28.0)
    _cyl("Md_Lighthouse", (ox + 18.0, 2.2, 3.2), 0.95, 6.4, mat_lh, col)
    _sph("Md_Lighthouse_Lamp", (ox + 18.0, 2.2, 6.7), 0.55, mat_lh_l, col)

    # Sıcak sarı mendirek sokak lambaları (2600K #FFA844)
    for lx in (-8.5, -1.8, 6.5, 14.0):
        _cyl(f"Md_Pole_{lx}", (ox + lx, -3.8, 2.6), 0.065, 5.2, mat_pole, col)
        _sph(f"Md_Bulb_{lx}", (ox + lx, -3.5, 5.15), 0.22, mat_lamp, col)
        _light(f"Md_Spot_{lx}", "SPOT", (ox + lx, -3.4, 5.0), 420.0, "#FFA844", col, size=0.6)

    # Dalgakıran üstündeki unutulan soğuk Ayran bardağı + altındaki yuvarlak ıslak iz!
    pier_ayran = _make_ayran_cup("Pier_Hero_Ayran", (ox + 0.85, 1.42, 0.68), mat_ayran_w, mat_ayran_b, col)
    _cyl("Pier_Wet_Ring", (ox + 0.85, 1.42, 0.682), 0.044, 0.004, mat_wet, col)
    pier_durum = _make_zurna_durum("Pier_Hero_Durum", (ox - 0.15, 0.95, 0.95), mat_paper, mat_lavas, col, rot=(0, 0, 0.35))

    # 4.2 DEVASA YAZISIZ MAT TİTANYUM HALKA KURTARMA GEMİSİ (#2A303D + #14F0E0 ışık şeritleri)
    ship_root = bpy.data.objects.new("Rescue_Ring_Ship", None)
    ship_root.location = (ox, 2.0, 28.0)
    _link(ship_root, col)

    mat_hull = make_ship_hull_mat()
    mat_tq = make_painterly_mat("Mat_Ep3_Ship_Turquoise", "#14F0E0", emission_hex="#14F0E0", emission_strength=16.0)

    ring_main = _torus("Ship_Main_Ring", (0, 0, 0), 5.6, 1.15, mat_hull, col, maj_seg=56, min_seg=20)
    ring_main.scale = (1.0, 1.0, 0.58)
    ring_main.parent = ship_root
    ring_inner = _torus("Ship_Inner_Glow", (0, 0, -0.45), 4.6, 0.16, mat_tq, col, maj_seg=48, min_seg=12)
    ring_inner.parent = ship_root
    hub = _cyl("Ship_Center_Hub", (0, 0, 0.15), 2.1, 0.85, mat_hull, col, verts=32)
    hub.parent = ship_root
    hatch = _cyl("Ship_Bottom_Hatch", (0, 0, -0.32), 1.45, 0.14, mat_tq, col, verts=28)
    hatch.parent = ship_root

    # 4.3 ANA TURKUAZ ÇEKİM HUZMESİ (Konik hacimsel mesh) + İNCE AYRAN HUZMESİ + GÖKYÜZÜ SİNYAL SÜTUNU
    mat_beam = make_tractor_beam_mat("Mat_Ep3_MainBeam", base_emit=0.38)
    mat_ayran_beam = make_tractor_beam_mat("Mat_Ep3_AyranBeam", base_emit=1.25)
    mat_sig = make_painterly_mat("Mat_Ep3_SignalBeam", "#14F0E0", emission_hex="#14F0E0", emission_strength=22.0, alpha=0.85)

    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=1.35, radius2=0.85, depth=9.2, location=(ox, 0.85, 4.6))
    main_beam = bpy.context.active_object
    main_beam.name = "Main_Tractor_Beam"
    main_beam.data.materials.append(mat_beam)
    _link(main_beam, col)

    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.09, depth=9.0, location=(ox + 0.85, 1.42, 5.18))
    ayran_beam = bpy.context.active_object
    ayran_beam.name = "Ayran_Tractor_Beam"
    ayran_beam.data.materials.append(mat_ayran_beam)
    _link(ayran_beam, col)

    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.045, depth=35.0, location=(ox, 0.95, 18.5))
    signal_beam = bpy.context.active_object
    signal_beam.name = "Core_Signal_Column"
    signal_beam.data.materials.append(mat_sig)
    _link(signal_beam, col)

    # Huzme içi parlayan toz zerreleri (28 adet hafif küre — yukarı süzülür!)
    motes = []
    mat_mote = make_painterly_mat("Mat_Ep3_BeamMote", "#64FFF4", emission_hex="#14F0E0", emission_strength=18.0)
    for mi in range(24):
        ang = mi * 1.15
        rad = 0.25 + (mi % 5) * 0.22
        m = _sph(f"Beam_Mote_{mi}", (ox + math.cos(ang) * rad, math.sin(ang) * rad, 0.4 + (mi % 8) * 0.9), 0.028, mat_mote, col, segs=8, rings=6)
        motes.append(m)

    # 4.1 Turkuaz Kenar Işığı (Gemiden: 0W -> 280W) + 4.5 Selfie Beyaz Flaş (600W) + Kapanış Yıldız Göz Kırpması
    ship_rim = _light("Ship_Turquoise_Rim", "AREA", (ox, 1.8, 7.5), 0.0, "#1AF2E2", col, size=4.5, rot=(math.radians(15), 0, 0))
    selfie_flash = _light("Selfie_White_Flash", "AREA", (ox - 0.1, -1.2, 1.25), 0.0, "#FFFFFF", col, size=1.4, rot=(math.radians(85), 0, 0))

    mat_wink = make_painterly_mat("Mat_Ep3_WinkStar", "#4CFFF4", emission_hex="#14F0E0", emission_strength=0.0)
    wink_star = _sph("Sky_Turquoise_Wink", (ox + 12.0, 26.0, 22.0), 0.28, mat_wink, col, segs=12, rings=8)

    return {
        "col": col, "ox": ox,
        "ship": ship_root,
        "main_beam": main_beam,
        "ayran_beam": ayran_beam,
        "signal_beam": signal_beam,
        "motes": motes,
        "pier_ayran": pier_ayran,
        "pier_durum": pier_durum,
        "ship_rim": ship_rim,
        "selfie_flash": selfie_flash,
        "wink_star": wink_star,
        "wink_mat": mat_wink,
    }


def build_all_sets_ep3():
    a = build_zone_a_donerci()
    b = build_zone_b_mendirek()
    return {"donerci": a, "mendirek": b}
