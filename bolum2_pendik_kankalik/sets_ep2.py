"""
Meydanda Sert İniş – Bölüm 2: 3 Stilize Mekân Üreticisi
- Zone A (0, 0, 0): Pendik Meydanı (Mavi Saat, stilize bronz atlı heykel, krater, sıcak altın sokak lambaları)
- Zone B (60, 0, 0): Pendik Sahil Yolu (Marmara Denizi + bokeh ışıkları, dalgakıran, demir korkuluk,
  ıhlamur ağaçları, kiraz kırmızısı yazısız simit arabası + susamlı simitler, martı, tekir kedi)
- Zone C (-60, 0, 0): Mahalle Kahvehanesi (2700K avizeler, ahşap lambri + krem duvar, siyah-beyaz karo,
  zümrüt çuha masa, 2 bordo minder, ahşap ıstakalar, nokta desenli yazısız okey taşları,
  3 ince belli tavşankanı çay + kaşık + buhar, bakır-krom çay kazanı, yazısız maç TV'si + gizli yeşil Area Light,
  arka masalarda flu mahalle sakinleri)
"""

import math
import random
import bpy
from mathutils import Vector

from materials_ep2 import (
    hex_rgba,
    make_painterly_mat,
    make_marmara_sea_mat,
    make_checker_floor_mat,
    make_tea_liquid_mat,
    make_clear_glass_mat,
    make_steam_mat,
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


def _box(name, loc, scale, mat, col, rot=(0, 0, 0), bevel=0.02):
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


def _cyl(name, loc, r, d, mat, col, rot=(0, 0, 0), verts=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if mat:
        o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    _link(o, col)
    return o


def _sph(name, loc, r, mat, col, scale=(1, 1, 1), segs=16, rings=12):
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


def _torus(name, loc, maj, minr, mat, col, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=maj, minor_radius=minr, major_segments=24, minor_segments=12, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if mat:
        o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    _link(o, col)
    return o


def _point_light(name, loc, energy, hex_col, radius, col):
    ld = bpy.data.lights.new(name, "POINT")
    ld.energy = energy
    ld.color = hex_rgba(hex_col)[:3]
    ld.shadow_soft_size = radius
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    _link(lo, col)
    return lo


# ---------------------------------------------------------------------------
# ZONE A (0, 0, 0): PENDİK MEYDANI (Mavi Saat)
# ---------------------------------------------------------------------------
def build_zone_a_square():
    col = _col("ZoneA_Pendik_Meydani")
    mat_cobble = make_painterly_mat("Mat_Ep2_Cobble", "#484D5E", "#5B6073", roughness=0.22, brush_scale=7.0, bump_strength=0.14, coat=0.55)
    mat_crater = make_painterly_mat("Mat_Ep2_Crater", "#232533", "#32303C", roughness=0.88, brush_scale=14.0)
    mat_marble = make_painterly_mat("Mat_Ep2_Marble", "#B9BCC9", "#D2D0CC", roughness=0.45, brush_scale=6.0)
    mat_bronze = make_painterly_mat("Mat_Ep2_Bronze", "#2C241E", "#3B7A72", roughness=0.35, metallic=0.85, brush_scale=12.0)
    mat_lamp_pole = make_painterly_mat("Mat_Ep2_LampPole", "#1E222E", roughness=0.42, metallic=0.75)
    mat_lamp_bulb = make_painterly_mat("Mat_Ep2_LampGlow", "#FFB347", emission_hex="#FFB347", emission_strength=18.0)

    # Zemin + Sığ Krater
    _box("Sq_Ground", (0, 0, -0.05), (36, 36, 0.1), mat_cobble, col, bevel=0.0)
    _torus("Sq_Crater_Rim", (0, 0, 0.04), 1.05, 0.16, mat_crater, col)
    _cyl("Sq_Crater_Floor", (0, 0, 0.005), 1.0, 0.02, mat_crater, col, verts=24)

    # 3 Basamaklı Yazısız Kaide + Stilize Atlı Heykel (0, 4.2, 0)
    _box("Sq_Ped_S1", (0, 4.2, 0.10), (4.0, 4.8, 0.20), mat_marble, col)
    _box("Sq_Ped_S2", (0, 4.2, 0.30), (3.4, 4.2, 0.20), mat_marble, col)
    _box("Sq_Ped_S3", (0, 4.2, 0.50), (2.8, 3.6, 0.20), mat_marble, col)
    _box("Sq_Ped_Plinth", (0, 4.2, 1.65), (2.0, 2.8, 2.15), mat_marble, col, bevel=0.04)

    # Stilize Atlı Heykel Silueti
    sz = 2.75
    _sph("Sq_Horse_Body", (0, 4.25, sz + 1.15), 0.46, mat_bronze, col, scale=(0.82, 1.7, 0.92))
    _cyl("Sq_Horse_Neck", (0, 3.42, sz + 1.68), 0.23, 0.85, mat_bronze, col, rot=(math.radians(28), 0, 0))
    _sph("Sq_Horse_Head", (0, 3.16, sz + 2.02), 0.22, mat_bronze, col, scale=(0.68, 1.45, 0.78))
    for lx, ly, rx in ((-0.25, 4.9, -6), (0.25, 4.8, 8), (-0.24, 3.62, 5)):
        _cyl(f"Sq_Leg_{lx}_{ly}", (lx, ly, sz + 0.54), 0.10, 1.05, mat_bronze, col, rot=(math.radians(rx), 0, 0))
    _cyl("Sq_Leg_FR", (0.24, 3.40, sz + 0.85), 0.10, 0.62, mat_bronze, col, rot=(math.radians(-48), 0, 0))
    _cyl("Sq_Rider_Torso", (0, 4.22, sz + 1.92), 0.24, 0.72, mat_bronze, col)
    _sph("Sq_Rider_Head", (0, 4.20, sz + 2.50), 0.16, mat_bronze, col)
    _box("Sq_Rider_Cape", (0, 4.55, sz + 1.88), (0.62, 0.12, 0.85), mat_bronze, col, rot=(math.radians(-26), 0, 0))

    # Hafif asimetrik stilize apartmanlar (arka fon)
    bld_mats = [
        make_painterly_mat("Mat_Sq_B1", "#54475E", "#6B5668", roughness=0.82),
        make_painterly_mat("Mat_Sq_B2", "#7A5248", "#8F6255", roughness=0.84),
        make_painterly_mat("Mat_Sq_B3", "#4B546B", "#5B6580", roughness=0.82),
    ]
    mat_win_warm = make_painterly_mat("Mat_Win_Warm", "#FFD27D", emission_hex="#FFB347", emission_strength=3.5)
    rng = random.Random(12)
    for i, x in enumerate((-12, -4, 4, 12)):
        h = rng.uniform(11.5, 15.5)
        tilt = rng.uniform(-0.025, 0.025)
        _box(f"Sq_Bld_{i}", (x, 14.5, h / 2.0), (7.8, 6.0, h), bld_mats[i % 3], col, rot=(0, tilt, 0), bevel=0.08)
        for fl in range(3):
            for wx in (-2.0, 2.0):
                if (i + fl) % 2 == 0:
                    _box(f"Sq_Win_{i}_{fl}_{wx}", (x + wx, 11.46, 4.5 + fl * 2.8), (1.1, 0.08, 1.35), mat_win_warm, col, bevel=0.01)

    # Sıcak Kehribar Sokak Lambaları (#FFB347 — mavi saatte altın ışık havuzları)
    for i, (lx, ly) in enumerate(((-4.2, -2.5), (4.2, -2.2), (-5.5, 5.5), (5.5, 5.5))):
        _cyl(f"Sq_LampPole_{i}", (lx, ly, 2.3), 0.065, 4.6, mat_lamp_pole, col, rot=(0, 0.03 if i % 2 == 0 else -0.03, 0))
        _sph(f"Sq_LampBulb_{i}", (lx, ly, 4.65), 0.22, mat_lamp_bulb, col)
        _point_light(f"Sq_Light_{i}", (lx, ly, 4.45), 420.0, "#FFB347", 0.35, col)

    return col


# ---------------------------------------------------------------------------
# ZONE B (60, 0, 0): PENDİK SAHİL YOLU, SİMİT ARABASI, MARTI & TEKİR KEDİ
# ---------------------------------------------------------------------------
def build_zone_b_coast():
    col = _col("ZoneB_Pendik_Sahil")
    ox = 60.0

    mat_walk = make_painterly_mat("Mat_Coast_Walk", "#4A5164", "#5F667A", roughness=0.30, brush_scale=6.0, coat=0.35)
    mat_wall = make_painterly_mat("Mat_Coast_Wall", "#6B7082", "#7E8394", roughness=0.72, brush_scale=8.0)
    mat_iron = make_painterly_mat("Mat_Coast_Iron", "#1B1F2B", roughness=0.42, metallic=0.82)
    mat_sea = make_marmara_sea_mat()
    mat_cart_red = make_painterly_mat("Mat_Simit_Red", "#B81D24", "#D9262E", roughness=0.28, coat=0.65)
    mat_brass = make_painterly_mat("Mat_Simit_Brass", "#D4A346", "#E8BE66", roughness=0.25, metallic=0.92)
    mat_glass = make_clear_glass_mat("Mat_Cart_Glass")
    mat_simit = make_painterly_mat("Mat_Simit_Crust", "#B56B2A", "#7D3F12", roughness=0.48, brush_scale=22.0, bump_strength=0.22)
    mat_sesame = make_painterly_mat("Mat_Simit_Sesame", "#F0DEC0", roughness=0.55)
    mat_lamp = make_painterly_mat("Mat_Coast_Bulb", "#FFB347", emission_hex="#FFB347", emission_strength=20.0)
    mat_tree_b = make_painterly_mat("Mat_Linden_Bark", "#4A3E36", roughness=0.88)
    mat_tree_l = make_painterly_mat("Mat_Linden_Leaf", "#2E4D3B", "#3F694E", roughness=0.75)

    # Geniş sahil yürüyüş bandı + dalgakıran + Marmara Denizi
    _box("Coast_Walk", (ox, -2.5, -0.05), (42.0, 12.0, 0.1), mat_walk, col, bevel=0.0)
    _box("Coast_Seawall", (ox, 3.6, 0.32), (42.0, 0.55, 0.65), mat_wall, col, bevel=0.04)
    _box("Coast_Sea", (ox, 24.0, -0.45), (90.0, 42.0, 0.1), mat_sea, col, bevel=0.0)

    # Kıvrımlı dökme demir korkuluklar
    for x in range(-14, 15, 2):
        _cyl(f"Coast_RailPost_{x}", (ox + x, 3.55, 0.92), 0.03, 0.65, mat_iron, col)
    _box("Coast_RailTop", (ox, 3.55, 1.24), (30.0, 0.06, 0.05), mat_iron, col, bevel=0.01)

    # Karşı kıyıda iri dairesel bokeh ışıkları (Marmara ufku)
    rng = random.Random(202)
    bokeh_colors = ("#FFB347", "#FFE099", "#FF7F50", "#89CFF0")
    for i in range(28):
        bx = ox + rng.uniform(-28.0, 28.0)
        by = rng.uniform(34.0, 42.0)
        bz = rng.uniform(0.3, 2.4)
        bm = make_painterly_mat(f"Mat_Bokeh_{i}", bokeh_colors[i % 4], emission_hex=bokeh_colors[i % 4], emission_strength=rng.uniform(12.0, 24.0))
        _sph(f"Coast_Bokeh_{i}", (bx, by, bz), rng.uniform(0.18, 0.36), bm, col, segs=10, rings=8)

    # Stilize Ihlamur Ağaçları + Sıcak Sarı Sokak Lambaları
    for i, tx in enumerate((-10.0, -3.5, 5.5, 12.0)):
        _cyl(f"Coast_TreeTr_{i}", (ox + tx, -6.5, 1.7), 0.22, 3.4, mat_tree_b, col)
        _sph(f"Coast_TreeCr_{i}", (ox + tx, -6.5, 4.1), 1.75, mat_tree_l, col, scale=(1.2, 1.05, 0.85))
    for i, lx in enumerate((-7.5, 0.0, 7.5, 15.0)):
        _cyl(f"Coast_LampP_{i}", (ox + lx, 2.8, 2.3), 0.06, 4.6, mat_iron, col)
        _sph(f"Coast_LampB_{i}", (ox + lx, 2.8, 4.65), 0.20, mat_lamp, col)
        _point_light(f"Coast_Light_{i}", (ox + lx, 2.4, 4.4), 380.0, "#FFB347", 0.35, col)

    # 2.2 KİRAZ KIRMIZISI YAZISIZ SİMİT ARABASI (ox - 2.6, 1.2, 0)
    cx, cy = ox - 2.6, 1.2
    _box("Cart_Base", (cx, cy, 0.62), (1.35, 0.82, 0.56), mat_cart_red, col, bevel=0.03)
    _box("Cart_GlassCase", (cx, cy, 1.24), (1.28, 0.76, 0.68), mat_glass, col, bevel=0.01)
    _box("Cart_Roof", (cx, cy, 1.62), (1.42, 0.90, 0.08), mat_cart_red, col, bevel=0.03)
    # Pirinç köşe direkleri + tekerlekler
    for dx in (-0.64, 0.64):
        for dy in (-0.38, 0.38):
            _cyl(f"Cart_Brass_{dx}_{dy}", (cx + dx, cy + dy, 1.24), 0.022, 0.72, mat_brass, col)
    for dx in (-0.48, 0.48):
        _cyl(f"Cart_Wheel_{dx}", (cx + dx, cy - 0.42, 0.24), 0.24, 0.06, mat_iron, col, rot=(math.radians(90), 0, 0))
        _cyl(f"Cart_WheelB_{dx}", (cx + dx, cy + 0.42, 0.24), 0.24, 0.06, mat_iron, col, rot=(math.radians(90), 0, 0))

    # Simit arabasının içindeki sıcak sarı ampul + altın simit yığını
    _point_light("Cart_Inner_Bulb", (cx, cy, 1.48), 95.0, "#FFD25A", 0.14, col)
    for si in range(14):
        sx = cx + rng.uniform(-0.42, 0.42)
        sy = cy + rng.uniform(-0.20, 0.20)
        sz = 0.95 + (si // 5) * 0.075
        _torus(f"Cart_Simit_{si}", (sx, sy, sz), 0.095, 0.028, mat_simit, col, rot=(rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2), rng.uniform(0, 3)))

    # Uzaylının elinde tutacağı kahraman susamlı simit (Hero_Simit + susam taneleri)
    hero_simit = _torus("Hero_Simit", (ox, 0.0, 1.0), 0.092, 0.028, mat_simit, col, rot=(math.radians(82), 0, 0))
    for k in range(28):
        a = k * (math.tau / 28.0)
        sx = math.cos(a) * 0.095
        sy = math.sin(a) * 0.095
        ses = _sph(f"Hero_Sesame_{k}", (ox + sx, 0.024, 1.0 + sy), 0.0055, mat_sesame, col, scale=(1.5, 0.7, 0.9), segs=6, rings=4)
        ses.parent = hero_simit
        ses.matrix_parent_inverse = hero_simit.matrix_world.inverted()

    # İri tombulca stilize İstanbul Martısı (Sahne 2C pike!)
    mat_gull_w = make_painterly_mat("Mat_Gull_White", "#F2F4F8", roughness=0.65)
    mat_gull_g = make_painterly_mat("Mat_Gull_Gray", "#8F9BB0", roughness=0.68)
    mat_gull_y = make_painterly_mat("Mat_Gull_Beak", "#F2A922", roughness=0.45)
    gull = bpy.data.objects.new("Hero_Seagull", None)
    gull.location = (ox + 6.0, 5.0, 6.0)
    _link(gull, col)
    gb = _sph("Gull_Body", (0, 0, 0), 0.16, mat_gull_w, col, scale=(0.85, 1.45, 0.85))
    gb.parent = gull
    gh = _sph("Gull_Head", (0, -0.20, 0.10), 0.085, mat_gull_w, col)
    gh.parent = gull
    gk = _cyl("Gull_Beak", (0, -0.30, 0.09), 0.022, 0.10, mat_gull_y, col, rot=(math.radians(90), 0, 0))
    gk.parent = gull
    gwl = _box("Gull_WingL", (-0.34, 0.02, 0.05), (0.58, 0.24, 0.03), mat_gull_g, col, bevel=0.01)
    gwl.parent = gull
    gwr = _box("Gull_WingR", (0.34, 0.02, 0.05), (0.58, 0.24, 0.03), mat_gull_g, col, bevel=0.01)
    gwr.parent = gull

    # Stilize Tekir Sokak Kedisi (Sahne 5A-5B, sahil duvarı yanında oturur)
    mat_cat = make_painterly_mat("Mat_Tabby_Cat", "#A87C52", "#4B3624", roughness=0.78, brush_scale=18.0)
    cat = bpy.data.objects.new("Coast_Tabby_Cat", None)
    cat.location = (ox + 4.8, 2.6, 0.0)
    cat.rotation_euler = (0, 0, math.radians(-145))
    _link(cat, col)
    cb = _sph("Cat_Body", (0, 0, 0.18), 0.14, mat_cat, col, scale=(0.85, 1.2, 1.25))
    cb.parent = cat
    ch = _sph("Cat_Head", (0, -0.10, 0.36), 0.095, mat_cat, col)
    ch.parent = cat
    for sgn in (-1, 1):
        ce = _cyl(f"Cat_Ear_{sgn}", (sgn * 0.06, -0.09, 0.45), 0.028, 0.07, mat_cat, col)
        ce.parent = cat
    ct = _cyl("Cat_Tail", (0, 0.16, 0.22), 0.024, 0.28, mat_cat, col, rot=(math.radians(-35), 0, 0))
    ct.parent = cat

    return {"col": col, "ox": ox, "hero_simit": hero_simit, "gull": (gull, gwl, gwr), "cat": cat}


# ---------------------------------------------------------------------------
# ZONE C (-60, 0, 0): MAHALLE KAHVEHANESİ (2700K Tungsten + Zümrüt Çuha + TV)
# ---------------------------------------------------------------------------
def build_zone_c_kahvehane():
    col = _col("ZoneC_Kahvehane")
    ox = -60.0

    mat_floor = make_checker_floor_mat()
    mat_wood = make_painterly_mat("Mat_Kahve_Wood", "#4A2C18", "#5E3920", roughness=0.52, brush_scale=10.0)
    mat_cream = make_painterly_mat("Mat_Kahve_Cream", "#DFCFAF", "#CFC09E", roughness=0.82, brush_scale=8.0)
    mat_baize = make_painterly_mat("Mat_Okey_Baize", "#1B5E3A", "#154A2E", roughness=0.86, brush_scale=16.0)
    mat_cushion = make_painterly_mat("Mat_Burgundy_Cushion", "#6B1D29", "#52141E", roughness=0.82)
    mat_tile_iv = make_painterly_mat("Mat_Okey_Ivory", "#F0E9D8", roughness=0.28, coat=0.45)
    mat_dot_red = make_painterly_mat("Mat_Dot_Red", "#CC2222", roughness=0.35)
    mat_dot_blu = make_painterly_mat("Mat_Dot_Blue", "#1F55B8", roughness=0.35)
    mat_dot_blk = make_painterly_mat("Mat_Dot_Black", "#1D1D22", roughness=0.35)
    mat_dot_yel = make_painterly_mat("Mat_Dot_Yellow", "#D99B1C", roughness=0.35)
    mat_glass = make_clear_glass_mat("Mat_Tea_Glass")
    mat_tea = make_tea_liquid_mat()
    mat_steam = make_steam_mat()
    mat_chrome = make_painterly_mat("Mat_Boiler_Chrome", "#C8CCD4", roughness=0.18, metallic=0.95)
    mat_copper = make_painterly_mat("Mat_Boiler_Copper", "#B86B38", roughness=0.26, metallic=0.92)
    mat_lamp_g = make_painterly_mat("Mat_Pendant_Glow", "#FFE0A8", emission_hex="#FFB46B", emission_strength=10.0)

    # Oda kabuğu (10m x 10m x 3.6m): Siyah-beyaz karo, alt ahşap lambri, üst krem sıva
    _box("Kh_Floor", (ox, 0, -0.05), (10.0, 10.0, 0.1), mat_floor, col, bevel=0.0)
    _box("Kh_Ceiling", (ox, 0, 3.65), (10.0, 10.0, 0.1), mat_cream, col, bevel=0.0)
    for name, loc, sc in (
        ("Kh_Wall_Back", (ox, 4.9, 1.8), (10.0, 0.2, 3.6)),
        ("Kh_Wall_Front", (ox, -4.9, 1.8), (10.0, 0.2, 3.6)),
        ("Kh_Wall_Left", (ox - 4.9, 0, 1.8), (0.2, 10.0, 3.6)),
        ("Kh_Wall_Right", (ox + 4.9, 0, 1.8), (0.2, 10.0, 3.6)),
    ):
        _box(name, loc, sc, mat_cream, col, bevel=0.0)
    # Alt ahşap lambri şeridi
    for name, loc, sc in (
        ("Kh_Wain_B", (ox, 4.78, 0.65), (9.8, 0.06, 1.3)),
        ("Kh_Wain_L", (ox - 4.78, 0, 0.65), (0.06, 9.8, 1.3)),
        ("Kh_Wain_R", (ox + 4.78, 0, 0.65), (0.06, 9.8, 1.3)),
    ):
        _box(name, loc, sc, mat_wood, col, bevel=0.01)

    # Tavandan sarkan 2700K sıcak cam fanuslu avizeler
    for i, (px, py) in enumerate(((ox, 0.0), (ox - 2.6, 2.2), (ox + 2.6, 2.2))):
        _cyl(f"Kh_Cord_{i}", (px, py, 3.1), 0.012, 1.0, mat_wood, col)
        _sph(f"Kh_Globe_{i}", (px, py, 2.55), 0.20, mat_lamp_g, col)
        _point_light(f"Kh_Tungsten_{i}", (px, py, 2.35), 140.0 if i == 0 else 75.0, "#FFB46B", 0.25, col)

    # Arka duvarda parlayan bakır-krom çay kazanı (ox - 2.8, 4.2, 0)
    _box("Kh_Counter", (ox - 2.8, 4.25, 0.48), (1.8, 0.8, 0.96), mat_wood, col)
    _box("Kh_Boiler_Body", (ox - 2.8, 4.25, 1.35), (0.85, 0.55, 0.78), mat_chrome, col, bevel=0.04)
    _cyl("Kh_Teapot_1", (ox - 3.0, 4.25, 1.84), 0.14, 0.20, mat_copper, col)
    _cyl("Kh_Teapot_2", (ox - 2.6, 4.25, 1.84), 0.14, 0.20, mat_copper, col)

    # Kahraman Okey Masası (ox, 0, 0) — Zümrüt Yeşili Çuha (#1B5E3A)
    _box("Kh_Table_Top", (ox, 0, 0.74), (1.28, 1.28, 0.07), mat_baize, col, bevel=0.025)
    _box("Kh_Table_Trim", (ox, 0, 0.72), (1.36, 1.36, 0.06), mat_wood, col, bevel=0.02)
    for dx in (-0.54, 0.54):
        for dy in (-0.54, 0.54):
            _cyl(f"Kh_TLeg_{dx}_{dy}", (ox + dx, dy, 0.36), 0.038, 0.72, mat_wood, col)

    # 3 Ahşap Sandalye + Uzaylının sandalyesinde 2 kalın bordo minder!
    chair_spots = [
        ("Alien", (ox, 0.95, 0.0), 0.0),      # Uzaylı +Y tarafında (-Y'ye bakar)
        ("Youth1", (ox - 0.98, 0.0, 0.0), 90.0),  # 1. Genç sol tarafta
        ("Youth2", (ox + 0.98, 0.0, 0.0), -90.0), # 2. Genç sağ tarafta
    ]
    for cname, (cx, cy, _cz), yaw in chair_spots:
        _box(f"Kh_ChSeat_{cname}", (cx, cy, 0.45), (0.48, 0.48, 0.05), mat_wood, col, rot=(0, 0, math.radians(yaw)))
        for sx in (-0.19, 0.19):
            for sy in (-0.19, 0.19):
                _cyl(f"Kh_ChL_{cname}_{sx}_{sy}", (cx + sx, cy + sy, 0.22), 0.022, 0.44, mat_wood, col)
    # 2 kalın bordo minder (Uzaylı masaya yetişebilsin diye!)
    _box("Kh_Cushion_1", (ox, 0.95, 0.53), (0.44, 0.44, 0.10), mat_cushion, col, bevel=0.03)
    _box("Kh_Cushion_2", (ox, 0.95, 0.63), (0.42, 0.42, 0.10), mat_cushion, col, bevel=0.03)

    # Ahşap Istakalar (Uzaylı ıstakası 680. karede öne devrilir!)
    alien_rack = _box("Kh_Rack_Alien", (ox, 0.44, 0.805), (0.44, 0.06, 0.055), mat_wood, col, bevel=0.01)
    _box("Kh_Rack_Y1", (ox - 0.44, 0.0, 0.805), (0.06, 0.44, 0.055), mat_wood, col, bevel=0.01)
    _box("Kh_Rack_Y2", (ox + 0.44, 0.0, 0.805), (0.06, 0.44, 0.055), mat_wood, col, bevel=0.01)

    # Ortadaki nokta desenli yazısız okey taşı yığınları + ŞLAK! kahraman taşı + sıçrayacak 4 taş
    dot_mats = (mat_dot_red, mat_dot_blu, mat_dot_blk, mat_dot_yel)
    for pi, (px, py) in enumerate(((ox - 0.08, 0.05), (ox + 0.08, 0.05), (ox, -0.05))):
        for st in range(5):
            _box(f"Kh_Stack_{pi}_{st}", (px, py, 0.785 + st * 0.012), (0.036, 0.052, 0.010), mat_tile_iv, col, bevel=0.002)

    # 5.5 ŞLAK! Kahraman Kırmızı-Noktalı Okey Taşı + Zıplayan komşu taşlar
    hero_tile = _box("Hero_Okey_Tile", (ox + 0.02, 0.40, 0.835), (0.038, 0.054, 0.011), mat_tile_iv, col, bevel=0.002)
    dot = _cyl("Hero_Tile_RedDot", (ox + 0.02, 0.40, 0.842), 0.009, 0.003, mat_dot_red, col, verts=12)
    dot.parent = hero_tile
    dot.matrix_parent_inverse = hero_tile.matrix_world.inverted()

    bounce_tiles = []
    for bi, (bx, by) in enumerate(((ox - 0.12, -0.08), (ox + 0.14, -0.04), (ox + 0.04, 0.14), (ox - 0.05, -0.14))):
        bt = _box(f"Kh_BounceTile_{bi}", (bx, by, 0.785), (0.036, 0.052, 0.010), mat_tile_iv, col, rot=(0, 0, bi * 0.6), bevel=0.002)
        bd = _cyl(f"Kh_BDot_{bi}", (bx, by, 0.791), 0.008, 0.002, dot_mats[bi % 4], col, verts=10)
        bd.parent = bt
        bd.matrix_parent_inverse = bt.matrix_world.inverted()
        bounce_tiles.append(bt)

    # 3 Adet İnce Belli Tavşankanı Çay + Tabak + Kaşık + Stilize Buhar
    tea_spots = [
        ("Alien", (ox + 0.24, 0.34, 0.78)),
        ("Youth1", (ox - 0.34, -0.26, 0.78)),
        ("Youth2", (ox + 0.34, -0.24, 0.78)),
    ]
    hero_tea = None
    hero_spoon = None
    for tname, (tx, ty, tz) in tea_spots:
        tr = bpy.data.objects.new(f"TeaSet_{tname}", None)
        tr.location = (tx, ty, tz)
        _link(tr, col)
        saucer = _cyl(f"Tea_Saucer_{tname}", (0, 0, 0.006), 0.052, 0.008, mat_glass, col, verts=20)
        saucer.parent = tr
        glass = _cyl(f"Tea_Glass_{tname}", (0, 0, 0.055), 0.026, 0.092, mat_glass, col, verts=20)
        glass.parent = tr
        # 5.3 Çay sıvısı (overlap kuralı)
        liq = _cyl(f"Tea_Liq_{tname}", (0, 0, 0.046), 0.025, 0.068, mat_tea, col, verts=20)
        liq.parent = tr
        spoon = _box(f"Tea_Spoon_{tname}", (0.042, 0.01, 0.016), (0.085, 0.012, 0.004), mat_chrome, col, rot=(0, 0, 0.4), bevel=0.001)
        spoon.parent = tr
        steam = _sph(f"Tea_Steam_{tname}", (0, 0, 0.14), 0.032, mat_steam, col, scale=(0.8, 0.8, 1.8), segs=10, rings=8)
        steam.parent = tr
        if tname == "Alien":
            hero_tea = tr
            hero_spoon = spoon

    # 5.4 YAZISIZ-SKORBANTSIZ GENİŞ EKRAN MAÇ TV'Sİ + GİZLİ YEŞİL AREA LIGHT (#5CE68A)
    tv_x, tv_y, tv_z = ox, -4.65, 2.35
    _box("Kh_TV_Frame", (tv_x, tv_y, tv_z), (1.95, 0.10, 1.12), make_painterly_mat("Mat_TV_Bezel", "#14161A", roughness=0.35), col, bevel=0.02)
    mat_pitch = make_painterly_mat("Mat_TV_Pitch", "#146B2E", "#1A8239", roughness=0.45, emission_hex="#187834", emission_strength=0.85)
    mat_stripe = make_painterly_mat("Mat_TV_Stripe", "#105A26", "#166E30", roughness=0.45, emission_hex="#14642C", emission_strength=0.72)
    _box("Kh_TV_Screen", (tv_x, tv_y + 0.06, tv_z), (1.82, 0.02, 1.00), mat_pitch, col, bevel=0.0)
    # Biçilmiş çim şeritleri + tribün bulanıklığı üst bandı (SIFIR YAZI!)
    for si in range(-3, 4, 2):
        _box(f"TV_GrassStripe_{si}", (tv_x + si * 0.24, tv_y + 0.072, tv_z - 0.06), (0.22, 0.008, 0.84), mat_stripe, col, bevel=0.0)
    mat_crowd = make_painterly_mat("Mat_TV_Crowd", "#2A3248", "#483440", roughness=0.6, emission_hex="#343C54", emission_strength=0.75)
    _box("TV_Crowd_Blur", (tv_x, tv_y + 0.074, tv_z + 0.42), (1.80, 0.01, 0.16), mat_crowd, col, bevel=0.0)

    # Beyaz saha çizgileri (taç, ceza sahası, kale çizgisi)
    mat_line = make_painterly_mat("Mat_TV_Line", "#FFFFFF", emission_hex="#FFFFFF", emission_strength=2.0)
    _box("TV_Line_Top", (tv_x, tv_y + 0.076, tv_z + 0.33), (1.76, 0.008, 0.014), mat_line, col, bevel=0.0)
    _box("TV_Line_Bot", (tv_x, tv_y + 0.076, tv_z - 0.44), (1.76, 0.008, 0.014), mat_line, col, bevel=0.0)
    _box("TV_Line_Mid", (tv_x - 0.65, tv_y + 0.076, tv_z - 0.055), (0.014, 0.008, 0.77), mat_line, col, bevel=0.0)
    _box("TV_Box_L", (tv_x + 0.12, tv_y + 0.076, tv_z - 0.04), (0.014, 0.008, 0.56), mat_line, col, bevel=0.0)
    _box("TV_Box_T", (tv_x + 0.48, tv_y + 0.076, tv_z + 0.24), (0.72, 0.008, 0.014), mat_line, col, bevel=0.0)
    _box("TV_Box_B", (tv_x + 0.48, tv_y + 0.076, tv_z - 0.32), (0.72, 0.008, 0.014), mat_line, col, bevel=0.0)

    # TV içinde saf maç aksiyonu (bordo-mavi forvet, siyah-beyaz savunma, kale ağı, top — SIFIR YAZI!)
    mat_net = make_painterly_mat("Mat_TV_Net", "#FFFFFF", emission_hex="#FFFFFF", emission_strength=2.4)
    mat_bm = make_painterly_mat("Mat_Jersey_BM", "#941638", "#163F7A", emission_hex="#A81E44", emission_strength=1.55)
    mat_bw = make_painterly_mat("Mat_Jersey_BW", "#F0F0F4", "#181820", emission_hex="#9898A2", emission_strength=1.15)
    mat_skin_tv = make_painterly_mat("Mat_TV_Skin", "#E0B490", emission_hex="#D0A07C", emission_strength=1.0)
    mat_ball = make_painterly_mat("Mat_TV_Ball", "#FFFFFF", emission_hex="#FFFFFF", emission_strength=4.2)

    # Kale çerçevesi + ağ
    _box("TV_Goal_Top", (tv_x + 0.58, tv_y + 0.09, tv_z + 0.20), (0.38, 0.02, 0.024), mat_net, col, bevel=0.0)
    _box("TV_Goal_PostL", (tv_x + 0.40, tv_y + 0.09, tv_z + 0.02), (0.024, 0.02, 0.38), mat_net, col, bevel=0.0)
    _box("TV_Goal_PostR", (tv_x + 0.76, tv_y + 0.09, tv_z + 0.02), (0.024, 0.02, 0.38), mat_net, col, bevel=0.0)
    tv_net = _box("TV_Goal_Net", (tv_x + 0.58, tv_y + 0.082, tv_z + 0.02), (0.34, 0.015, 0.34), make_painterly_mat("Mat_Net_Mesh", "#B8E6C8", emission_hex="#86C89E", emission_strength=0.75), col, bevel=0.0)

    def _tv_player(pname, px, pz, jmat, lean_deg=0.0):
        root_p = bpy.data.objects.new(pname, None)
        root_p.location = (px, tv_y + 0.092, pz)
        root_p.rotation_euler = (0.0, math.radians(lean_deg), 0.0)
        _link(root_p, col)
        for nm, loc, sc, mt in (
            (f"{pname}_Head", (0, 0, 0.13), (0.036, 0.016, 0.038), mat_skin_tv),
            (f"{pname}_Torso", (0, 0, 0.04), (0.068, 0.018, 0.105), jmat),
            (f"{pname}_LegL", (-0.022, 0, -0.065), (0.024, 0.014, 0.095), mat_bw),
            (f"{pname}_LegR", (0.024, 0, -0.060), (0.024, 0.014, 0.095), mat_bw),
        ):
            p = _box(nm, loc, sc, mt, col, bevel=0.004)
            p.parent = root_p
        return root_p

    tv_striker = _tv_player("TV_Striker", tv_x - 0.34, tv_z - 0.06, mat_bm, lean_deg=14.0)
    _tv_player("TV_Def1", tv_x + 0.08, tv_z - 0.05, mat_bw, lean_deg=-8.0)
    _tv_player("TV_Keeper", tv_x + 0.46, tv_z - 0.08, mat_bw, lean_deg=32.0)
    tv_ball = _sph("TV_Ball", (tv_x - 0.22, tv_y + 0.105, tv_z - 0.12), 0.034, mat_ball, col)

    # 5.4 TV önü gizli yeşil Area Light (#5CE68A, Ray Visibility -> Camera kapalı!)
    tv_ld = bpy.data.lights.new("TV_Green_AreaLight", "AREA")
    tv_ld.energy = 85.0
    tv_ld.size = 1.6
    tv_ld.color = hex_rgba("#5CE68A")[:3]
    tv_light = bpy.data.objects.new("TV_Green_AreaLight", tv_ld)
    tv_light.location = (tv_x, tv_y + 0.35, tv_z - 0.15)
    tv_light.rotation_euler = (math.radians(-78), 0.0, 0.0)
    tv_light.visible_camera = False
    _link(tv_light, col)

    # Arka masalardaki flu mahalle sakinleri (45-65 yaş yumuşak renk blokları)
    mat_reg1 = make_painterly_mat("Mat_Reg_1", "#544E46", roughness=0.85)
    mat_reg2 = make_painterly_mat("Mat_Reg_2", "#3A4454", roughness=0.85)
    mat_skin_r = make_painterly_mat("Mat_Reg_Skin", "#C89B7B", roughness=0.65)
    for ri, (rx, ry) in enumerate(((ox - 2.6, 2.3), (ox + 2.5, 2.5), (ox + 3.1, 1.8))):
        _box(f"Kh_BgTable_{ri}", (rx, ry, 0.72), (0.95, 0.95, 0.06), mat_baize, col)
        _cyl(f"Kh_RegBody_{ri}", (rx, ry + 0.65, 0.88), 0.18, 0.58, mat_reg1 if ri % 2 == 0 else mat_reg2, col)
        _sph(f"Kh_RegHead_{ri}", (rx, ry + 0.65, 1.32), 0.12, mat_skin_r, col)

    return {
        "col": col, "ox": ox,
        "alien_rack": alien_rack,
        "hero_tile": hero_tile,
        "bounce_tiles": bounce_tiles,
        "hero_tea": hero_tea,
        "hero_spoon": hero_spoon,
        "tv_ball": tv_ball,
        "tv_net": tv_net,
        "tv_striker": tv_striker,
        "tv_light": tv_light,
    }


def build_all_sets():
    a = build_zone_a_square()
    b = build_zone_b_coast()
    c = build_zone_c_kahvehane()
    return {"square": a, "coast": b, "kahve": c}
