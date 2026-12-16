"""
Meydanda Sert İniş — Pendik Meydanı 3D Ortam Üreticisi
- Islak granit parke zemin + 48. karede açılan ~2m krater ve kırık taş parçaları
- 3 basamaklı yazısız mermer/traverten kaide + oksitlenmiş bronz atlı heykel
- 4-6 katlı Anadolu Yakası apartmanları (paslı klima dış üniteleri, balkon demirleri,
  yarı çekili güneşlikler, yazısız tek renk cephe panelleri, çizgili tenteler, vitrin camları)
- Dökme demir ayaklı ahşap banklar, koyu antrasit sokak lambaları, budanmış çınar ağaçları
- Güvercinler (kaide çevresinde yürüyen + 680. karede heykel başına konan)
- Volumetric Haze küpü (Shadow kapalı) ve Yüz Dolgu Area Light (Glossy kapalı)
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Euler

from materials import (
    make_volumetric_haze_mat,
    make_oxidized_bronze_mat,
    make_wet_granite_cobble_mat,
    make_simple_pbr,
    make_striped_awning_mat,
    make_glass_shopfront_mat,
)


def _get_or_create_collection(name, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def _link_obj(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def _add_box(name, loc, scale, mat, col, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    if bevel > 0.0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    _link_obj(obj, col)
    return obj


def _add_cyl(name, loc, radius, depth, mat, col, rot=(0, 0, 0), verts=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    _link_obj(obj, col)
    return obj


def _add_sphere(name, loc, radius, mat, col, scale=(1, 1, 1), segs=16, rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    _link_obj(obj, col)
    return obj


def build_ground_and_crater(col):
    """Islak granit parke meydan zemini, kuru yapraklar ve 48. karede beliren 2m krater."""
    mat_cobble = make_wet_granite_cobble_mat()
    mat_crater_dirt = make_simple_pbr("Mat_Crater_Dirt", "#2A241E", roughness=0.92, bump_scale=25.0, bump_strength=0.25)
    mat_broken_stone = make_simple_pbr("Mat_Broken_Granite", "#68645E", roughness=0.78, bump_scale=16.0, bump_strength=0.18)
    mat_leaf = make_simple_pbr("Mat_Dry_Leaf", "#7A4F26", roughness=0.82)

    # Ana meydan zemini (60m x 60m)
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=48, y_subdivisions=48, size=60.0, location=(0, 0, 0))
    ground = bpy.context.active_object
    ground.name = "Pendik_Ground"
    ground.data.materials.append(mat_cobble)

    # Hafif çökme / engebe
    rng = random.Random(42)
    bm = bmesh.new()
    bm.from_mesh(ground.data)
    for v in bm.verts:
        d = math.hypot(v.co.x, v.co.y)
        if d > 2.2:
            v.co.z += (math.sin(v.co.x * 0.35) * math.cos(v.co.y * 0.35)) * 0.018
    bm.to_mesh(ground.data)
    bm.free()
    for p in ground.data.polygons:
        p.use_smooth = True
    _link_obj(ground, col)

    # Krater grubu (48. karede ortaya çıkar)
    crater_root = bpy.data.objects.new("Crater_Root", None)
    crater_root.location = (0.0, 0.0, 0.0)
    _link_obj(crater_root, col)

    # Sığ krater çanağı (~2.2m çap, dış halka yükseltili)
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=28, y_subdivisions=28, size=2.8, location=(0, 0, 0.01))
    crater = bpy.context.active_object
    crater.name = "Impact_Crater_Mesh"
    crater.data.materials.append(mat_crater_dirt)
    bm = bmesh.new()
    bm.from_mesh(crater.data)
    for v in bm.verts:
        r = math.hypot(v.co.x, v.co.y)
        if r < 1.05:
            # Çukur içi
            v.co.z = -0.26 * (1.0 - (r / 1.05) ** 2) + rng.uniform(-0.025, 0.025)
        elif r < 1.38:
            # Kırık kenar yükseltisi
            t = (r - 1.05) / 0.33
            v.co.z = 0.09 * math.sin(t * math.pi) + rng.uniform(-0.015, 0.025)
        else:
            v.co.z = -0.02
    bm.to_mesh(crater.data)
    bm.free()
    for p in crater.data.polygons:
        p.use_smooth = True
    crater.parent = crater_root
    _link_obj(crater, col)

    # Krater kenarında kırılmış granit parke parçaları
    for i in range(26):
        ang = (i / 26.0) * math.tau + rng.uniform(-0.1, 0.1)
        rad = rng.uniform(0.85, 1.45)
        cx = math.cos(ang) * rad
        cy = math.sin(ang) * rad
        sx = rng.uniform(0.10, 0.24)
        sy = rng.uniform(0.08, 0.18)
        sz = rng.uniform(0.05, 0.12)
        chunk = _add_box(
            f"Crater_Chunk_{i:02d}",
            (cx, cy, sz * 0.45),
            (sx, sy, sz),
            mat_broken_stone,
            col,
            rot=(rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), rng.uniform(0, math.tau)),
            bevel=0.01,
        )
        chunk.parent = crater_root

    # Seyrek kurumuş yapraklar
    for i in range(45):
        lx = rng.uniform(-11.0, 11.0)
        ly = rng.uniform(-11.0, 11.0)
        if math.hypot(lx, ly) < 1.6:
            continue
        leaf = _add_box(
            f"Dry_Leaf_{i:02d}",
            (lx, ly, 0.008),
            (rng.uniform(0.06, 0.11), rng.uniform(0.04, 0.08), 0.004),
            mat_leaf,
            col,
            rot=(0.0, 0.0, rng.uniform(0, math.tau)),
        )

    return ground, crater_root


def build_equestrian_statue(col, assets_dir=None):
    """3 basamaklı açık gri mermer/traverten yazısız kaide + oksitlenmiş bronz atlı heykel."""
    mat_marble = make_simple_pbr("Mat_Pedestal_Marble", "#C9C5BC", roughness=0.42, bump_scale=12.0, bump_strength=0.04)
    mat_travertine = make_simple_pbr("Mat_Pedestal_Travertine", "#D5CFC4", roughness=0.55, bump_scale=18.0, bump_strength=0.06)
    mat_bronze = make_oxidized_bronze_mat()

    root = bpy.data.objects.new("Equestrian_Statue_Root", None)
    root.location = (0.0, 4.2, 0.0)
    _link_obj(root, col)

    # 3 basamaklı kaide (yazısız, plaketsiz)
    steps = [
        ("Pedestal_Step1", (0, 0, 0.10), (4.2, 5.0, 0.20), mat_travertine),
        ("Pedestal_Step2", (0, 0, 0.30), (3.6, 4.4, 0.20), mat_travertine),
        ("Pedestal_Step3", (0, 0, 0.50), (3.0, 3.8, 0.20), mat_marble),
    ]
    for name, loc, sc, m in steps:
        o = _add_box(name, loc, sc, m, col, bevel=0.015)
        o.parent = root

    # Ana düz taş blok kaide (Z: 0.60 -> 2.85, tamamen düz ve boş ön yüz)
    plinth = _add_box("Pedestal_Plinth", (0, 0, 1.72), (2.05, 2.95, 2.25), mat_marble, col, bevel=0.025)
    plinth.parent = root
    cornice = _add_box("Pedestal_Cornice", (0, 0, 2.90), (2.25, 3.15, 0.14), mat_travertine, col, bevel=0.02)
    cornice.parent = root

    # Bronz Atlı Heykel (Z = 2.97 tabandan başlar, -Y yönüne bakar)
    statue_base_z = 2.97
    statue_glb = os.path.join(assets_dir, "statue.glb") if assets_dir else None
    if statue_glb and os.path.exists(statue_glb):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=statue_glb)
        added = [o for o in bpy.data.objects if o not in before]
        meshes = [o for o in added if o.type == "MESH"]
        bpy.ops.object.select_all(action="DESELECT")
        for m in meshes:
            m.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
        if len(meshes) > 1:
            bpy.ops.object.join()
        st = bpy.context.active_object
        st.name = "Bronze_Equestrian_Statue_GLB"
        for o in added:
            if o != st and o.name in bpy.data.objects:
                bpy.data.objects.remove(o, do_unlink=True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        verts = [st.matrix_world @ v.co for v in st.data.vertices]
        cur_h = max(max(v.z for v in verts) - min(v.z for v in verts), 1e-4)
        sc = 2.85 / cur_h
        st.scale = (sc, sc, sc)
        bpy.ops.object.transform_apply(scale=True)
        verts = [st.matrix_world @ v.co for v in st.data.vertices]
        cx = 0.5 * (min(v.x for v in verts) + max(v.x for v in verts))
        cy = 0.5 * (min(v.y for v in verts) + max(v.y for v in verts))
        min_z = min(v.z for v in verts)
        st.location = (-cx, -cy, statue_base_z + 0.08 - min_z)
        bpy.ops.object.transform_apply(location=True)
        for p in st.data.polygons:
            p.use_smooth = True
        # Bronz parlaklığını artır (mevcut Hunyuan3D dokusunu koruyarak metallic/roughness ayarı)
        for slot in st.material_slots:
            if slot.material and slot.material.use_nodes:
                for node in slot.material.node_tree.nodes:
                    if node.type == "BSDF_PRINCIPLED":
                        node.inputs["Metallic"].default_value = 0.72
                        node.inputs["Roughness"].default_value = 0.36
        _link_obj(st, col)
        st.parent = root
        pigeon_perch = Vector((0.0, 4.18, statue_base_z + 2.90))
        return root, pigeon_perch

    bronze_parts = []

    # Bronz taban plakası
    bronze_parts.append(_add_box("Statue_Bronze_Plinth", (0, 0, statue_base_z + 0.06), (1.4, 2.4, 0.12), mat_bronze, col, bevel=0.02))

    # At gövdesi
    bronze_parts.append(_add_sphere("Horse_Torso", (0, 0.05, statue_base_z + 1.25), 0.48, mat_bronze, col, scale=(0.82, 1.75, 0.92), segs=24, rings=16))
    bronze_parts.append(_add_sphere("Horse_Chest", (0, -0.58, statue_base_z + 1.32), 0.42, mat_bronze, col, scale=(0.88, 0.95, 1.05), segs=20, rings=14))
    bronze_parts.append(_add_sphere("Horse_Rump", (0, 0.68, statue_base_z + 1.28), 0.44, mat_bronze, col, scale=(0.85, 1.0, 0.95), segs=20, rings=14))

    # At boynu & başı (heybetli, hafif öne eğik)
    bronze_parts.append(_add_cyl("Horse_Neck", (0, -0.82, statue_base_z + 1.78), 0.24, 0.85, mat_bronze, col, rot=(math.radians(28), 0, 0), verts=18))
    bronze_parts.append(_add_sphere("Horse_Head", (0, -1.08, statue_base_z + 2.12), 0.22, mat_bronze, col, scale=(0.68, 1.45, 0.78), segs=18, rings=12))
    # Yele
    bronze_parts.append(_add_box("Horse_Mane", (0, -0.72, statue_base_z + 1.92), (0.10, 0.35, 0.68), mat_bronze, col, rot=(math.radians(28), 0, 0), bevel=0.02))
    # Kuyruk
    bronze_parts.append(_add_cyl("Horse_Tail", (0, 1.15, statue_base_z + 0.95), 0.11, 0.95, mat_bronze, col, rot=(math.radians(-22), 0, 0), verts=14))

    # At bacakları (sağ ön bacak kahramanca kalkık)
    legs = [
        ("Horse_Leg_BL", (-0.26, 0.72, statue_base_z + 0.56), 0.11, 1.05, (math.radians(-6), 0, 0)),
        ("Horse_Leg_BR", (0.26, 0.62, statue_base_z + 0.56), 0.11, 1.05, (math.radians(8), 0, 0)),
        ("Horse_Leg_FL", (-0.25, -0.58, statue_base_z + 0.56), 0.105, 1.05, (math.radians(4), 0, 0)),
        ("Horse_Leg_FR_Upper", (0.25, -0.74, statue_base_z + 0.88), 0.105, 0.58, (math.radians(-52), 0, 0)),
        ("Horse_Leg_FR_Lower", (0.25, -0.96, statue_base_z + 0.56), 0.085, 0.52, (math.radians(18), 0, 0)),
    ]
    for name, loc, r, d, rot in legs:
        bronze_parts.append(_add_cyl(name, loc, r, d, mat_bronze, col, rot=rot, verts=14))

    # Süvari (Binici) — heybetli pelerinli figür
    bronze_parts.append(_add_cyl("Rider_Torso", (0, 0.02, statue_base_z + 2.02), 0.24, 0.72, mat_bronze, col, verts=18))
    bronze_parts.append(_add_sphere("Rider_Shoulders", (0, 0.02, statue_base_z + 2.34), 0.30, mat_bronze, col, scale=(1.25, 0.72, 0.65), segs=18, rings=12))
    bronze_parts.append(_add_sphere("Rider_Head", (0, -0.02, statue_base_z + 2.62), 0.16, mat_bronze, col, scale=(0.92, 1.02, 1.12), segs=18, rings=12))
    # Süvari pelerini (rüzgârda hafif geriye açılmış)
    bronze_parts.append(_add_box("Rider_Cape", (0, 0.34, statue_base_z + 1.98), (0.62, 0.12, 0.85), mat_bronze, col, rot=(math.radians(-26), 0, 0), bevel=0.03))
    # Süvari kolları (sağ kol ileri işaret eden kahraman duruşu)
    bronze_parts.append(_add_cyl("Rider_Arm_R", (0.34, -0.26, statue_base_z + 2.36), 0.075, 0.68, mat_bronze, col, rot=(math.radians(72), 0, math.radians(-14)), verts=12))
    bronze_parts.append(_add_cyl("Rider_Arm_L", (-0.32, -0.22, statue_base_z + 2.15), 0.075, 0.56, mat_bronze, col, rot=(math.radians(48), 0, math.radians(12)), verts=12))
    # Süvari bacakları (eyerde)
    bronze_parts.append(_add_cyl("Rider_Leg_L", (-0.36, 0.02, statue_base_z + 1.42), 0.09, 0.72, mat_bronze, col, rot=(math.radians(12), math.radians(12), 0), verts=12))
    bronze_parts.append(_add_cyl("Rider_Leg_R", (0.36, 0.02, statue_base_z + 1.42), 0.09, 0.72, mat_bronze, col, rot=(math.radians(12), math.radians(-12), 0), verts=12))

    for p in bronze_parts:
        for poly in p.data.polygons:
            poly.use_smooth = True
        p.parent = root

    # Güvercinin 680. karede konacağı hedef koordinat (dünya uzayında)
    pigeon_perch = Vector((0.0, 4.18, statue_base_z + 2.78))
    return root, pigeon_perch


def build_surrounding_buildings(col):
    """4-6 katlı Anadolu Yakası bitişik nizam apartmanlar, yazısız dükkanlar, çizgili tenteler."""
    plaster_mats = [
        make_simple_pbr("Mat_Facade_Cream", "#DDD4C2", roughness=0.84, bump_scale=14.0, bump_strength=0.08),
        make_simple_pbr("Mat_Facade_Mustard", "#C6A468", roughness=0.86, bump_scale=14.0, bump_strength=0.09),
        make_simple_pbr("Mat_Facade_Terracotta", "#B87860", roughness=0.85, bump_scale=14.0, bump_strength=0.08),
        make_simple_pbr("Mat_Facade_LightGray", "#BFC2C4", roughness=0.82, bump_scale=14.0, bump_strength=0.07),
    ]
    mat_iron = make_simple_pbr("Mat_Dark_Iron", "#242628", roughness=0.48, metallic=0.82)
    mat_ac = make_simple_pbr("Mat_Rusty_AC", "#ACA498", roughness=0.72, metallic=0.35, bump_scale=22.0, bump_strength=0.10)
    mat_curtain = make_simple_pbr("Mat_Sun_Curtain", "#D8CDB8", roughness=0.88)
    mat_glass = make_glass_shopfront_mat()
    mat_win = make_simple_pbr("Mat_Apt_Window", "#1C242B", roughness=0.06, metallic=0.1)

    # Boş tek renk mat kompozit cephe panelleri (YAZISIZ!)
    panel_mats = [
        make_simple_pbr("Mat_Panel_Burgundy", "#542126", roughness=0.58),
        make_simple_pbr("Mat_Panel_Navy", "#1D2C42", roughness=0.58),
        make_simple_pbr("Mat_Panel_Forest", "#233C2E", roughness=0.58),
        make_simple_pbr("Mat_Panel_Anthracite", "#2E3135", roughness=0.55),
    ]
    awning_mats = [
        make_striped_awning_mat("Mat_Awning_Burgundy", "#6B2229", "#E6DFD5"),
        make_striped_awning_mat("Mat_Awning_Navy", "#1D3252", "#E6DFD5"),
        make_striped_awning_mat("Mat_Awning_Green", "#225236", "#EAE6DC"),
    ]

    rng = random.Random(101)

    def _create_building(idx, center, width, depth, floors, facing_yaw):
        b_root = bpy.data.objects.new(f"Building_{idx:02d}", None)
        b_root.location = center
        b_root.rotation_euler = (0, 0, facing_yaw)
        _link_obj(b_root, col)

        total_h = 3.6 + floors * 2.9
        mat_f = plaster_mats[idx % len(plaster_mats)]
        body = _add_box(f"Bld_{idx:02d}_Body", (0, 0, total_h / 2.0), (width, depth, total_h), mat_f, col)
        body.parent = b_root

        front_y = -depth / 2.0

        # Zemin kat dükkan vitrini + boş mat kompozit panel + çizgili tente
        shop_glass = _add_box(f"Bld_{idx:02d}_ShopGlass", (0, front_y - 0.04, 1.55), (width - 0.7, 0.08, 2.7), mat_glass, col)
        shop_glass.parent = b_root

        # Tamamen boş, tek renk cephe paneli (tabela yeri, yazısız)
        fascia = _add_box(
            f"Bld_{idx:02d}_BlankPanel",
            (0, front_y - 0.10, 3.25),
            (width - 0.3, 0.16, 0.72),
            panel_mats[idx % len(panel_mats)],
            col,
        )
        fascia.parent = b_root

        # Kumaş tente (eğimli)
        awning = _add_box(
            f"Bld_{idx:02d}_Awning",
            (0, front_y - 0.85, 2.75),
            (width - 0.5, 1.65, 0.08),
            awning_mats[idx % len(awning_mats)],
            col,
            rot=(math.radians(22), 0, 0),
        )
        awning.parent = b_root

        # Üst katlar: pencereler, balkon korkulukları, paslı klima dış üniteleri, güneşlik
        cols = max(2, int(width // 2.8))
        for fl in range(floors):
            z_fl = 3.6 + fl * 2.9 + 1.45
            for c in range(cols):
                wx = -width / 2.0 + (c + 0.5) * (width / cols)
                win = _add_box(f"Bld_{idx:02d}_Win_{fl}_{c}", (wx, front_y - 0.03, z_fl), (1.35, 0.08, 1.55), mat_win, col)
                win.parent = b_root

                # Bazı pencerelerde balkon + koyu demir korkuluk + yarı çekilmiş güneşlik
                if (fl + c + idx) % 2 == 0:
                    slab = _add_box(f"Bld_{idx:02d}_Balc_{fl}_{c}", (wx, front_y - 0.55, z_fl - 0.85), (1.85, 1.05, 0.14), mat_f, col)
                    slab.parent = b_root
                    rail = _add_box(f"Bld_{idx:02d}_Rail_{fl}_{c}", (wx, front_y - 1.02, z_fl - 0.35), (1.82, 0.05, 0.92), mat_iron, col)
                    rail.parent = b_root
                    if rng.random() < 0.55:
                        curt = _add_box(f"Bld_{idx:02d}_Curt_{fl}_{c}", (wx - 0.25, front_y - 0.95, z_fl + 0.15), (0.95, 0.04, 1.15), mat_curtain, col)
                        curt.parent = b_root

                # Paslı klima dış ünitesi
                if rng.random() < 0.32:
                    ac = _add_box(f"Bld_{idx:02d}_AC_{fl}_{c}", (wx + 0.85, front_y - 0.22, z_fl - 0.45), (0.68, 0.28, 0.48), mat_ac, col)
                    ac.parent = b_root

    # Meydanı 4 yandan saran apartman dizileri (bitişik nizam, aralıksız)
    idx = 0
    # Arka sıra (Heykel arkası, Y = +20, -Y'ye bakar -> yaw = 0)
    for x in (-20, -12, -4, 4, 12, 20):
        _create_building(idx, (x, 21.0, 0), 8.05, 9.0, rng.randint(4, 6), 0.0)
        idx += 1
    # Ön sıra (Gençlerin arkası — 3A ve 5B planlarında görünür!, Y = -18, +Y'ye bakar -> yaw = pi)
    for x in (-20, -12, -4, 4, 12, 20):
        _create_building(idx, (x, -18.5, 0), 8.05, 9.0, rng.randint(4, 5), math.pi)
        idx += 1
    # Sol sıra (X = -20, +X'e bakar -> yaw = pi/2)
    for y in (-10, -2, 6, 14):
        _create_building(idx, (-21.0, y, 0), 8.05, 9.0, rng.randint(4, 6), math.pi / 2.0)
        idx += 1
    # Sağ sıra (X = +20, -X'e bakar -> yaw = -pi/2)
    for y in (-10, -2, 6, 14):
        _create_building(idx, (21.0, y, 0), 8.05, 9.0, rng.randint(4, 6), -math.pi / 2.0)
        idx += 1


def build_street_furniture_and_trees(col):
    """Dökme demir ahşap banklar, koyu antrasit sokak lambaları ve budanmış çınar ağaçları."""
    mat_iron = make_simple_pbr("Mat_Bench_Iron", "#222427", roughness=0.45, metallic=0.85)
    mat_wood = make_simple_pbr("Mat_Bench_Wood", "#6B4A30", roughness=0.72, bump_scale=18.0, bump_strength=0.08)
    mat_lamp_pole = make_simple_pbr("Mat_Lamp_Anthracite", "#26292E", roughness=0.42, metallic=0.78)
    mat_lamp_glow = make_simple_pbr("Mat_Lamp_Glow", "#FFE4B5", roughness=0.2, emission_hex="#FFD599", emission_strength=2.5)
    mat_bark = make_simple_pbr("Mat_Plane_Bark", "#5A5248", roughness=0.90, bump_scale=16.0, bump_strength=0.22)
    mat_foliage = make_simple_pbr("Mat_Plane_Leaf", "#4E5E36", roughness=0.78, bump_scale=24.0, bump_strength=0.12)

    # Banklar (meydan kenarlarında)
    bench_spots = [
        (-8.5, -8.5, 0.25),
        (-3.2, -10.5, 0.05),
        (5.5, -10.2, -0.15),
        (9.5, -6.5, -0.55),
        (-9.5, 2.5, 1.45),
        (9.5, 3.0, -1.45),
    ]
    for i, (bx, by, yaw) in enumerate(bench_spots):
        br = bpy.data.objects.new(f"Bench_{i:02d}", None)
        br.location = (bx, by, 0.0)
        br.rotation_euler = (0, 0, yaw)
        _link_obj(br, col)
        # Ayaklar
        for sx in (-0.72, 0.72):
            leg = _add_box(f"Bench_{i:02d}_Leg_{sx:.1f}", (sx, 0, 0.24), (0.08, 0.52, 0.48), mat_iron, col)
            leg.parent = br
        # Oturak ve sırt ahşap çıtalar
        for sy in (-0.16, 0.0, 0.16):
            slat = _add_box(f"Bench_{i:02d}_Seat_{sy:.2f}", (0, sy, 0.48), (1.75, 0.12, 0.04), mat_wood, col)
            slat.parent = br
        for sz in (0.68, 0.84):
            back = _add_box(f"Bench_{i:02d}_Back_{sz:.2f}", (0, 0.26, sz), (1.75, 0.04, 0.11), mat_wood, col, rot=(math.radians(-12), 0, 0))
            back.parent = br

    # Koyu antrasit modern sokak lambaları
    lamp_spots = [(-9.5, -9.5), (9.5, -9.5), (-10.5, 6.5), (10.5, 6.5), (-11.0, -1.5), (11.0, -1.5)]
    for i, (lx, ly) in enumerate(lamp_spots):
        lr = bpy.data.objects.new(f"StreetLamp_{i:02d}", None)
        lr.location = (lx, ly, 0.0)
        _link_obj(lr, col)
        pole = _add_cyl(f"Lamp_{i:02d}_Pole", (0, 0, 2.8), 0.07, 5.6, mat_lamp_pole, col, verts=12)
        pole.parent = lr
        arm = _add_box(f"Lamp_{i:02d}_Arm", (0, 0.35, 5.55), (0.10, 0.85, 0.08), mat_lamp_pole, col)
        arm.parent = lr
        head = _add_box(f"Lamp_{i:02d}_Head", (0, 0.72, 5.48), (0.28, 0.42, 0.06), mat_lamp_glow, col)
        head.parent = lr

    # Budanmış çınar ağaçları (dalları hafif rüzgârla salınır)
    rng = random.Random(77)
    tree_spots = [(-11.5, -6.0), (11.5, -5.5), (-11.0, 9.5), (11.2, 9.5), (-6.5, -12.0), (7.5, -12.0)]
    tree_crowns = []
    for i, (tx, ty) in enumerate(tree_spots):
        tr = bpy.data.objects.new(f"PlaneTree_{i:02d}", None)
        tr.location = (tx, ty, 0.0)
        _link_obj(tr, col)
        trunk = _add_cyl(f"Tree_{i:02d}_Trunk", (0, 0, 1.8), 0.24, 3.6, mat_bark, col, verts=10)
        trunk.parent = tr
        crown_root = bpy.data.objects.new(f"Tree_{i:02d}_Crown", None)
        crown_root.location = (0, 0, 3.5)
        crown_root.parent = tr
        _link_obj(crown_root, col)
        for b in range(5):
            ang = b * (math.tau / 5.0) + rng.uniform(-0.2, 0.2)
            bx = math.cos(ang) * 0.85
            by = math.sin(ang) * 0.85
            br = _add_cyl(f"Tree_{i:02d}_Br_{b}", (bx * 0.5, by * 0.5, 0.6), 0.09, 1.5, mat_bark, col, rot=(math.radians(35) * math.sin(ang), -math.radians(35) * math.cos(ang), 0), verts=8)
            br.parent = crown_root
            cl = _add_sphere(f"Tree_{i:02d}_Leaf_{b}", (bx, by, 1.35 + rng.uniform(-0.2, 0.35)), rng.uniform(0.95, 1.35), mat_foliage, col, scale=(1.1, 1.0, 0.78), segs=10, rings=8)
            cl.parent = crown_root
        tree_crowns.append(crown_root)

    return tree_crowns


def build_pigeons(col):
    """Kaide çevresinde yürüyen güvercinler (5 adet) + 680. karede heykele konacak güvercin."""
    mat_body = make_simple_pbr("Mat_Pigeon_Gray", "#787F86", roughness=0.72)
    mat_neck = make_simple_pbr("Mat_Pigeon_Iridescent", "#3E594C", roughness=0.45, metallic=0.2)
    mat_wing = make_simple_pbr("Mat_Pigeon_Wing", "#4A4E54", roughness=0.76)

    pigeons = []
    start_locs = [
        (-1.4, 0.8, 0.0, 0.6),
        (1.3, 0.5, 0.0, -0.8),
        (-0.6, -0.9, 0.0, 1.2),
        (0.9, 1.4, 0.0, -2.1),
        (-1.8, 1.9, 0.0, 0.2),
    ]
    for i, (px, py, pz, yaw) in enumerate(start_locs):
        pr = bpy.data.objects.new(f"Pigeon_{i:02d}", None)
        pr.location = (px, py, pz)
        pr.rotation_euler = (0, 0, yaw)
        _link_obj(pr, col)

        body = _add_sphere(f"Pigeon_{i:02d}_Body", (0, 0, 0.13), 0.085, mat_body, col, scale=(0.8, 1.45, 0.85), segs=12, rings=8)
        body.parent = pr
        head = _add_sphere(f"Pigeon_{i:02d}_Head", (0, -0.11, 0.21), 0.042, mat_neck, col, segs=10, rings=8)
        head.parent = pr
        wing_l = _add_box(f"Pigeon_{i:02d}_WingL", (-0.075, 0.01, 0.14), (0.02, 0.18, 0.08), mat_wing, col)
        wing_l.parent = pr
        wing_r = _add_box(f"Pigeon_{i:02d}_WingR", (0.075, 0.01, 0.14), (0.02, 0.18, 0.08), mat_wing, col)
        wing_r.parent = pr
        pigeons.append((pr, wing_l, wing_r))

    return pigeons


def build_atmosphere_helpers(col):
    """4.1 Volumetric Haze Küpü (Shadow kapalı) ve Yüz Dolgu Area Light (Glossy kapalı)."""
    mat_haze = make_volumetric_haze_mat()
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 14.0))
    haze = bpy.context.active_object
    haze.name = "Volumetric_Haze_Cube"
    haze.scale = (56.0, 56.0, 32.0)
    haze.data.materials.append(mat_haze)
    haze.visible_shadow = False  # Ray Visibility -> Shadow kapalı
    haze.display_type = "WIRE"
    _link_obj(haze, col)

    # Yüz dolgu ışığı (10-15 W, Size 2.5m, #AFC4E8, Glossy kapalı)
    light_data = bpy.data.lights.new(name="Alien_Face_Fill", type="AREA")
    light_data.energy = 14.0
    light_data.size = 2.5
    light_data.color = (0.43, 0.55, 0.81)  # #AFC4E8 linear
    light_obj = bpy.data.objects.new(name="Alien_Face_Fill", object_data=light_data)
    light_obj.location = (-1.1, -2.2, 1.35)
    light_obj.rotation_euler = (math.radians(82), 0.0, math.radians(-26))
    light_obj.visible_glossy = False  # Ray Visibility -> Glossy kapalı
    _link_obj(light_obj, col)

    return haze, light_obj


def build_pendik_environment(assets_dir=None):
    col = _get_or_create_collection("Env_Pendik_Meydani")
    ground, crater_root = build_ground_and_crater(col)
    statue_root, pigeon_perch = build_equestrian_statue(col, assets_dir=assets_dir)
    build_surrounding_buildings(col)
    tree_crowns = build_street_furniture_and_trees(col)
    pigeons = build_pigeons(col)
    haze, fill_light = build_atmosphere_helpers(col)
    return {
        "collection": col,
        "ground": ground,
        "crater_root": crater_root,
        "statue_root": statue_root,
        "pigeon_perch": pigeon_perch,
        "tree_crowns": tree_crowns,
        "pigeons": pigeons,
        "haze": haze,
        "fill_light": fill_light,
    }
