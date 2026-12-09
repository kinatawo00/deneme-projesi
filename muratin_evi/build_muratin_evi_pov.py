"""
Murat'ın Evi (POV Edition) — High-Detail Procedural 3D Interior Builder for Blender 4.x
Generates crisp procedural PBR textures (packed into .glb/.blend), sculpted furniture,
4 full enclosed walls + ceiling (tagged so Three.js can toggle POV <-> Isometric Cutaway),
and rich cozy Turkish apartment details.

Exports:
  - muratin_evi_pov.glb          (glTF 2.0 binary with packed textures & lights)
  - muratin_evi_pov.blend        (native Blender scene)
  - muratin_evi_pov_preview.png  (eye-level POV Cycles render)
  - muratin_evi_iso_preview.png  (isometric cutaway Cycles render)

Run headless:
  blender --background --python build_muratin_evi_pov.py -- --out-dir . --render
"""

import argparse
import math
import os
import sys
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--out-dir", default=".", help="Output directory")
    p.add_argument("--render", action="store_true", help="Render POV and Iso PNG previews")
    p.add_argument("--samples", type=int, default=32, help="Cycles samples")
    p.add_argument("--width", type=int, default=1280, help="Render width")
    p.add_argument("--height", type=int, default=720, help="Render height")
    return p.parse_args(argv)


# ---------------------------------------------------------------------------
# Procedural Texture Generator (Pure NumPy -> Blender Packed Images -> GLB!)
# ---------------------------------------------------------------------------
def numpy_to_bpy_image(name, rgba_float):
    """rgba_float: (H, W, 4) float32 array in [0, 1], bottom-to-top or top-to-bottom."""
    h, w, _ = rgba_float.shape
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=False)
    # Flip vertically so row 0 is top of image
    flipped = np.flipud(np.clip(rgba_float, 0.0, 1.0)).astype(np.float32)
    img.pixels.foreach_set(flipped.ravel())
    img.pack()
    return img


def gen_wood_laminate_tex():
    h, w = 512, 512
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # Light grey washed wood laminate planks
    n_planks_y = 8
    plank_h = h / n_planks_y
    row_idx = (yy // plank_h).astype(np.int32)
    x_shifted = (xx + (row_idx % 2) * (w * 0.43) + (row_idx % 3) * (w * 0.19)) % w
    col_idx = (x_shifted // (w / 2)).astype(np.int32)
    plank_id = row_idx * 7 + col_idx * 13

    # Subtle color variation per plank
    rng = np.sin(plank_id * 12.9898) * 43758.5453
    plank_var = (rng - np.floor(rng)) * 0.08 - 0.04

    # Wood grain along X
    grain = (
        np.sin(yy * 0.45 + np.sin(xx * 0.03 + plank_id) * 2.5) * 0.025
        + np.sin(yy * 1.3 + plank_id * 2.1) * 0.012
        + np.sin(xx * 0.06 + yy * 0.15) * 0.010
    )

    base_r = 0.62 + plank_var + grain
    base_g = 0.60 + plank_var + grain
    base_b = 0.58 + plank_var + grain * 0.9

    # Crisp dark plank seams
    seam_y = (yy % plank_h) < 2.2
    seam_x = (x_shifted % (w / 2)) < 2.2
    seam = seam_y | seam_x
    base_r = np.where(seam, base_r * 0.68, base_r)
    base_g = np.where(seam, base_g * 0.68, base_g)
    base_b = np.where(seam, base_b * 0.68, base_b)

    arr = np.stack([base_r, base_g, base_b, np.ones_like(base_r)], axis=-1)
    return numpy_to_bpy_image("Tex_FloorLaminate", arr)


def gen_walnut_tex():
    h, w = 256, 256
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    wave = np.sin(yy * 0.25 + np.sin(xx * 0.04) * 3.5) * 0.5 + 0.5
    fine = np.sin(yy * 1.1 + xx * 0.03) * 0.5 + 0.5
    v = 0.72 + wave * 0.22 + fine * 0.08
    r = 0.34 * v
    g = 0.19 * v
    b = 0.10 * v
    arr = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return numpy_to_bpy_image("Tex_Walnut", arr)


def gen_corduroy_tex():
    h, w = 256, 256
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # Prominent vertical corduroy ribs + micro weave
    ribs = np.sin(xx * (2 * math.pi / 6.0)) * 0.5 + 0.5
    weave = np.sin(yy * 1.6) * 0.03
    v = 0.80 + ribs * 0.24 + weave
    r = 0.36 * v
    g = 0.37 * v
    b = 0.19 * v
    arr = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return numpy_to_bpy_image("Tex_OliveCorduroy", arr)


def gen_beige_fabric_tex():
    h, w = 256, 256
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    weave = (np.sin(xx * 1.8) * np.sin(yy * 1.8)) * 0.03 + np.sin((xx + yy) * 0.5) * 0.015
    r = 0.83 + weave
    g = 0.77 + weave
    b = 0.67 + weave
    arr = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return numpy_to_bpy_image("Tex_BeigeFabric", arr)


def gen_persian_rug_tex():
    h, w = 512, 512
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = xx / w
    v = yy / h
    dx = np.abs(u - 0.5) * 2.0
    dy = np.abs(v - 0.5) * 2.0
    edge = np.maximum(dx, dy)

    # Color palette (vintage faded Turkish/Persian rug)
    terracotta = np.array([0.66, 0.26, 0.20])
    deep_red = np.array([0.52, 0.17, 0.15])
    navy = np.array([0.14, 0.19, 0.32])
    cream = np.array([0.87, 0.80, 0.68])
    gold = np.array([0.78, 0.58, 0.28])

    img = np.zeros((h, w, 3), dtype=np.float32)
    img[:] = terracotta

    # Subtle floral lattice in the field
    tile_x = np.sin(u * 36 * math.pi)
    tile_y = np.sin(v * 28 * math.pi)
    floral = (tile_x * tile_y) > 0.45
    floral2 = (np.sin(u * 18 * math.pi) * np.sin(v * 14 * math.pi)) > 0.65
    img[floral] = deep_red
    img[floral2] = cream * 0.92

    # Central diamond medallion
    diamond = dx * 1.15 + dy * 1.35
    img[diamond < 0.58] = navy
    img[diamond < 0.46] = cream
    img[diamond < 0.36] = deep_red
    img[diamond < 0.20] = gold
    img[diamond < 0.10] = navy

    # Concentric ornate borders
    img[edge > 0.74] = cream
    img[edge > 0.77] = navy
    # Geometric motif inside navy border
    b_pat = ((np.sin(u * 48 * math.pi) * np.sin(v * 48 * math.pi)) > 0.2) & (edge > 0.79) & (edge < 0.89)
    img[b_pat] = gold
    b_pat2 = ((np.sin(u * 24 * math.pi) * np.sin(v * 24 * math.pi)) > 0.55) & (edge > 0.80) & (edge < 0.88)
    img[b_pat2] = terracotta
    img[edge > 0.91] = cream
    img[edge > 0.94] = deep_red

    # Loom weave + vintage patina
    weave = (np.sin(xx * 2.2) * 0.025 + np.sin(yy * 2.2) * 0.025)[:, :, None]
    fade = (0.94 + 0.06 * np.sin(u * 5.0 + v * 4.0))[:, :, None]
    img = np.clip(img * fade + weave, 0.0, 1.0)
    arr = np.concatenate([img, np.ones((h, w, 1), dtype=np.float32)], axis=-1)
    return numpy_to_bpy_image("Tex_PersianRug", arr)


def gen_floral_throw_tex():
    h, w = 256, 256
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    img = np.zeros((h, w, 3), dtype=np.float32)
    img[:] = [0.90, 0.87, 0.86]  # Soft pastel blush-cream base
    # Pastel flowers & sage leaves scattered in a repeating pattern
    flowers = [
        (36, 40, 16, [0.92, 0.56, 0.66]), (110, 52, 18, [0.58, 0.78, 0.84]),
        (195, 38, 15, [0.95, 0.74, 0.55]), (68, 128, 19, [0.88, 0.54, 0.68]),
        (158, 134, 17, [0.96, 0.80, 0.62]), (226, 122, 15, [0.62, 0.80, 0.74]),
        (42, 212, 17, [0.60, 0.78, 0.88]), (128, 218, 18, [0.92, 0.58, 0.66]),
        (208, 206, 16, [0.85, 0.68, 0.86]),
    ]
    for fx, fy, rad, col in flowers:
        dist = np.sqrt((xx - fx) ** 2 + (yy - fy) ** 2)
        ang = np.arctan2(yy - fy, xx - fx)
        petal_r = rad * (0.78 + 0.25 * np.cos(ang * 5))
        img[dist < petal_r] = col
        img[dist < rad * 0.28] = [0.98, 0.88, 0.45]
        # Little sage leaf beside flower
        ld = np.sqrt((xx - (fx + rad * 0.9)) ** 2 * 0.7 + (yy - (fy + rad * 0.6)) ** 2 * 1.4)
        img[ld < rad * 0.55] = [0.52, 0.72, 0.56]
    weave = (np.sin(xx * 1.5) * np.sin(yy * 1.5))[:, :, None] * 0.025
    arr = np.concatenate([np.clip(img + weave, 0, 1), np.ones((h, w, 1), dtype=np.float32)], axis=-1)
    return numpy_to_bpy_image("Tex_FloralThrow", arr)


def gen_abstract_cushion_tex():
    h, w = 256, 256
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    img = np.zeros((h, w, 3), dtype=np.float32)
    img[:] = [0.89, 0.84, 0.74]  # Warm cream fabric
    blobs = [
        (65, 70, 48, 36, [0.28, 0.17, 0.11]),
        (175, 85, 42, 54, [0.12, 0.10, 0.09]),
        (95, 185, 56, 38, [0.48, 0.30, 0.18]),
        (195, 190, 40, 34, [0.25, 0.15, 0.10]),
        (135, 130, 28, 22, [0.14, 0.11, 0.10]),
    ]
    for bx, by, rx, ry, col in blobs:
        d = ((xx - bx) / rx) ** 2 + ((yy - by) / ry) ** 2 + 0.18 * np.sin(xx * 0.07 + yy * 0.05)
        img[d < 1.0] = col
    weave = (np.sin(xx * 1.7) * np.sin(yy * 1.7))[:, :, None] * 0.02
    arr = np.concatenate([np.clip(img + weave, 0, 1), np.ones((h, w, 1), dtype=np.float32)], axis=-1)
    return numpy_to_bpy_image("Tex_AbstractCushion", arr)


def gen_leopard_tex():
    h, w = 256, 256
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    img = np.zeros((h, w, 3), dtype=np.float32)
    img[:] = [0.76, 0.56, 0.32]
    for i in range(28):
        cx = (i * 73 + 25) % 230 + 13
        cy = (i * 119 + 19) % 230 + 13
        r = 10 + (i % 5) * 2
        d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
        img[(d < r) & (d > r * 0.52)] = [0.14, 0.09, 0.06]
        img[d <= r * 0.52] = [0.54, 0.34, 0.16]
    arr = np.concatenate([img, np.ones((h, w, 1), dtype=np.float32)], axis=-1)
    return numpy_to_bpy_image("Tex_Leopard", arr)


def gen_tv_screen_tex():
    h, w = 256, 512
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    img = np.zeros((h, w, 3), dtype=np.float32)
    # Deep rich game dashboard gradient
    img[:, :, 0] = 0.05 + 0.08 * (yy / h)
    img[:, :, 1] = 0.09 + 0.14 * (1.0 - yy / h)
    img[:, :, 2] = 0.22 + 0.20 * (1.0 - xx / w)

    # Hero banner top
    img[22:108, 36:476] = [0.16, 0.38, 0.78]
    # Sunset/neon accent stripe inside hero banner
    img[58:96, 54:240] = [0.95, 0.36, 0.52]
    img[42:92, 260:455] = [0.22, 0.78, 0.92]

    # Colorful game cover tiles row
    tile_colors = [
        [0.92, 0.28, 0.35], [0.22, 0.76, 0.58], [0.96, 0.68, 0.20],
        [0.58, 0.34, 0.92], [0.20, 0.62, 0.96],
    ]
    for idx, col in enumerate(tile_colors):
        x0 = 36 + idx * 90
        x1 = x0 + 76
        img[128:222, x0:x1] = col
        # Highlight border on active tile #2
        if idx == 1:
            img[124:128, x0 - 4:x1 + 4] = [1.0, 1.0, 1.0]
            img[222:226, x0 - 4:x1 + 4] = [1.0, 1.0, 1.0]
            img[124:226, x0 - 4:x0] = [1.0, 1.0, 1.0]
            img[124:226, x1:x1 + 4] = [1.0, 1.0, 1.0]
        # Decorative inner graphic block
        img[142:182, x0 + 10:x1 - 10] = np.clip(np.array(col) * 1.35, 0, 1)

    arr = np.concatenate([img, np.ones((h, w, 1), dtype=np.float32)], axis=-1)
    return numpy_to_bpy_image("Tex_TVScreen", arr)


def gen_window_night_tex():
    h, w = 512, 512
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    f = yy / h
    img = np.zeros((h, w, 3), dtype=np.float32)
    # Deep twilight night gradient (darker at top, soft blue-violet glow near horizon)
    img[:, :, 0] = 0.04 + 0.14 * (f ** 1.6)
    img[:, :, 1] = 0.08 + 0.16 * (f ** 1.3)
    img[:, :, 2] = 0.20 + 0.28 * (f ** 0.9)

    # Stars in upper half
    for i in range(48):
        sx = (i * 97 + 19) % (w - 8) + 4
        sy = (i * 61 + 11) % (h // 2 - 20) + 10
        img[sy:sy + 3, sx:sx + 3] = [0.95, 0.96, 1.0]

    # Crescent moon
    mx, my = 385, 95
    d1 = np.sqrt((xx - mx) ** 2 + (yy - my) ** 2)
    d2 = np.sqrt((xx - (mx + 12)) ** 2 + (yy - (my - 5)) ** 2)
    img[(d1 < 22) & (d2 > 19)] = [1.0, 0.96, 0.84]

    # City apartment silhouettes along bottom half + glowing warm windows!
    buildings = [
        (0, 62, 290), (60, 128, 250), (125, 195, 305), (192, 268, 235),
        (264, 330, 278), (326, 405, 255), (400, 465, 292), (460, 512, 260),
    ]
    for bx0, bx1, by_top in buildings:
        img[by_top:h, bx0:bx1] = [0.06, 0.08, 0.14]
        for wy in range(by_top + 16, h - 16, 22):
            for wx in range(bx0 + 10, bx1 - 12, 16):
                if ((wx * 13 + wy * 7) % 5) in (0, 2):
                    img[wy:wy + 10, wx:wx + 8] = [1.0, 0.84, 0.42]
                elif ((wx * 11 + wy * 3) % 9) == 0:
                    img[wy:wy + 10, wx:wx + 8] = [0.70, 0.86, 1.0]

    arr = np.concatenate([img, np.ones((h, w, 1), dtype=np.float32)], axis=-1)
    return numpy_to_bpy_image("Tex_WindowNight", arr)


def gen_wall_art_tex(name, palette):
    h, w = 256, 256
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    img = np.zeros((h, w, 3), dtype=np.float32)
    img[:] = palette[0]
    # Geometric modern warm art print (sun + layered hills)
    d_sun = np.sqrt((xx - 160) ** 2 + (yy - 82) ** 2)
    img[d_sun < 42] = palette[1]
    hill1 = yy > (150 + 28 * np.sin(xx * 0.025))
    hill2 = yy > (188 + 22 * np.cos(xx * 0.032 + 1.0))
    img[hill1] = palette[2]
    img[hill2] = palette[3]
    arr = np.concatenate([img, np.ones((h, w, 1), dtype=np.float32)], axis=-1)
    return numpy_to_bpy_image(name, arr)


# ---------------------------------------------------------------------------
# Scene & Mesh Helpers
# ---------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_or_create_collection(name):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def link_to(obj, col_name):
    col = get_or_create_collection(col_name)
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def make_mat(name, color=(0.8, 0.8, 0.8), roughness=0.55, metallic=0.0,
             emission=None, emission_strength=0.0, image=None, uv_scale=(1.0, 1.0),
             emission_image=None, alpha=1.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (color[0], color[1], color[2], 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"

    if image is not None:
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (uv_scale[0], uv_scale[1], 1.0)
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.image = image
        nt.links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])
        nt.links.new(mapping.outputs["Vector"], tex_node.inputs["Vector"])
        nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
        if emission_image and emission_strength > 0.0:
            em_input = "Emission Color" if "Emission Color" in bsdf.inputs else "Emission"
            nt.links.new(tex_node.outputs["Color"], bsdf.inputs[em_input])
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    elif emission is not None and emission_strength > 0.0:
        em_input = "Emission Color" if "Emission Color" in bsdf.inputs else "Emission"
        bsdf.inputs[em_input].default_value = (emission[0], emission[1], emission[2], 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def assign_mat(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def auto_box_uv(obj, tile_scale=1.0):
    """Assign clean box-projected UVs using bmesh so procedural textures map cleanly in glTF."""
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x, co.y
            elif ax >= ay and ax >= az:
                u, v = co.y, co.z
            else:
                u, v = co.x, co.z
            loop[uv_layer].uv = (u * tile_scale + 0.5, v * tile_scale + 0.5)
    bm.to_mesh(mesh)
    bm.free()


def planar_uv_top(obj, sx, sy):
    """Map [0..1] UVs cleanly across a box's top face (for rugs, screens, posters)."""
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            u = (co.x / max(1e-4, sx)) + 0.5
            v = (co.y / max(1e-4, sy)) + 0.5
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(mesh)
    bm.free()


def planar_uv_side(obj, axis, dim_u, dim_v):
    """Map [0..1] UVs on an X-facing or Y-facing panel (for TV screen, window sky, posters)."""
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            if axis == "X":
                u = (co.y / max(1e-4, dim_u)) + 0.5
                v = (co.z / max(1e-4, dim_v)) + 0.5
            else:
                u = (co.x / max(1e-4, dim_u)) + 0.5
                v = (co.z / max(1e-4, dim_v)) + 0.5
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(mesh)
    bm.free()


def set_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def add_box(name, loc, scale, mat, col="Furniture", rot=(0, 0, 0), bevel=0.015, uv_tile=1.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0.0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = min(bevel, min(scale) * 0.28)
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    auto_box_uv(obj, uv_tile)
    assign_mat(obj, mat)
    return link_to(obj, col)


def add_plush_cushion(name, loc, scale, mat, col="Furniture", rot=(0, 0, 0), uv_tile=1.0, planar_side=None, roundness=0.22):
    """Tailored rectangular sofa/throw cushion with crisp rounded beveled edges and gentle center loft."""
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    # Apply Bevel FIRST to preserve rectangular cushion silhouette with plush rounded corners!
    bev = obj.modifiers.new("Bevel", type="BEVEL")
    bev.width = min(min(scale) * roundness, 0.065)
    bev.segments = 4
    bpy.ops.object.modifier_apply(modifier=bev.name)
    # Subtle pillow loft in the middle of each face
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for v in bm.verts:
        nx = v.co.x / max(1e-4, scale[0] * 0.5)
        ny = v.co.y / max(1e-4, scale[1] * 0.5)
        nz = v.co.z / max(1e-4, scale[2] * 0.5)
        # Puff center of largest faces slightly while keeping edges snug
        edge_factor = max(0.0, 1.0 - (nx * nx * ny * ny + ny * ny * nz * nz + nx * nx * nz * nz) * 0.6)
        v.co.x *= 1.0 + 0.04 * edge_factor
        v.co.y *= 1.0 + 0.04 * edge_factor
        v.co.z *= 1.0 + 0.05 * edge_factor
    bm.to_mesh(obj.data)
    bm.free()
    set_smooth(obj)
    if planar_side == "Y":
        planar_uv_side(obj, "Y", scale[0], scale[2])
    elif planar_side == "X":
        planar_uv_side(obj, "X", scale[1], scale[2])
    else:
        auto_box_uv(obj, uv_tile)
    assign_mat(obj, mat)
    return link_to(obj, col)


def add_cylinder(name, loc, radius, depth, mat, col="Furniture", rot=(0, 0, 0), verts=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    set_smooth(obj)
    auto_box_uv(obj, 1.0)
    assign_mat(obj, mat)
    return link_to(obj, col)


def add_sphere(name, loc, radius, mat, col="Furniture", scale=(1, 1, 1), segs=22):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=16, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    set_smooth(obj)
    auto_box_uv(obj, 1.5)
    assign_mat(obj, mat)
    return link_to(obj, col)


def add_lathe(name, loc, profile_rz, mat, col="Decor", segs=24):
    """Build a revolved mesh (Turkish tea glass, mushroom cap, vase, wine bottle)."""
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    # Cap bottom and top if open
    if profile_rz[0][0] > 1e-4:
        bm.faces.new(list(reversed(rings[0])))
    if profile_rz[-1][0] > 1e-4:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    bpy.context.scene.collection.objects.link(obj)
    set_smooth(obj)
    auto_box_uv(obj, 2.0)
    assign_mat(obj, mat)
    return link_to(obj, col)


def add_wavy_curtain(name, start_pos, length, height, axis, mat, col="Architecture", waves=14, depth=0.055):
    """Smooth continuous pleated sheer curtain sheet using sinusoidal fold geometry."""
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    nu = waves * 6 + 1
    nv = 10
    grid = []
    for j in range(nv):
        v = j / (nv - 1)
        z = v * height
        # Folds slightly wider at bottom than top (natural gravity drape)
        amp = depth * (0.65 + 0.35 * (1.0 - v))
        row = []
        for i in range(nu):
            u = i / (nu - 1)
            wave_off = math.sin(u * waves * 2.0 * math.pi) * amp
            if axis == "Y":
                x = wave_off
                y = u * length
            else:
                x = u * length
                y = -wave_off
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for j in range(nv - 1):
        for i in range(nu - 1):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = start_pos
    bpy.context.scene.collection.objects.link(obj)
    # Give slight thickness so both sides render nicely in glTF/Three.js
    sol = obj.modifiers.new("Solidify", type="SOLIDIFY")
    sol.thickness = 0.012
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=sol.name)
    set_smooth(obj)
    assign_mat(obj, mat)
    return link_to(obj, col)


def add_draped_blanket(name, loc, width_y, seat_depth_x, drape_drop_z, mat, col="Decor"):
    """Curved soft blanket folded over the sofa seat and cascading gracefully down the front."""
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    nu = 18  # along profile (back -> front edge -> drop down)
    nv = 14  # along Y width
    grid = []
    for j in range(nv):
        v = j / (nv - 1) - 0.5
        y = v * width_y
        row = []
        for i in range(nu):
            u = i / (nu - 1)
            ripple = math.sin(v * 9.0 + u * 5.0) * 0.012
            if u < 0.58:
                t = u / 0.58
                x = t * seat_depth_x
                z = 0.02 * math.sin(t * math.pi) + ripple
            elif u < 0.72:
                # Smooth rounded curve over the front cushion edge
                t = (u - 0.58) / 0.14
                ang = t * (math.pi / 2.0)
                x = seat_depth_x + math.sin(ang) * 0.06
                z = -(1.0 - math.cos(ang)) * 0.06 + ripple
            else:
                t = (u - 0.72) / 0.28
                x = seat_depth_x + 0.06 + math.sin(t * 2.5) * 0.015
                z = -0.06 - t * drape_drop_z + ripple * 0.5
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    uv_layer = bm.loops.layers.uv.verify()
    for j in range(nv - 1):
        for i in range(nu - 1):
            f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            uvs = [
                (i / (nu - 1), j / (nv - 1)),
                ((i + 1) / (nu - 1), j / (nv - 1)),
                ((i + 1) / (nu - 1), (j + 1) / (nv - 1)),
                (i / (nu - 1), (j + 1) / (nv - 1)),
            ]
            for loop, uv in zip(f.loops, uvs):
                loop[uv_layer].uv = uv
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    bpy.context.scene.collection.objects.link(obj)
    sol = obj.modifiers.new("Solidify", type="SOLIDIFY")
    sol.thickness = 0.032
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=sol.name)
    set_smooth(obj)
    assign_mat(obj, mat)
    return link_to(obj, col)


def add_cable(name, points, radius, mat, col="Decor"):
    curve_data = bpy.data.curves.new(name=name + "_Curve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = 3
    spline = curve_data.splines.new("NURBS")
    spline.points.add(len(points) - 1)
    for i, pt in enumerate(points):
        spline.points[i].co = (pt[0], pt[1], pt[2], 1.0)
    spline.use_endpoint_u = True
    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.scene.collection.objects.link(obj)
    assign_mat(obj, mat)
    return link_to(obj, col)


# ---------------------------------------------------------------------------
# Materials with Packed Procedural Textures
# ---------------------------------------------------------------------------
def create_materials():
    tex_floor = gen_wood_laminate_tex()
    tex_walnut = gen_walnut_tex()
    tex_corduroy = gen_corduroy_tex()
    tex_beige = gen_beige_fabric_tex()
    tex_rug = gen_persian_rug_tex()
    tex_floral = gen_floral_throw_tex()
    tex_cushion = gen_abstract_cushion_tex()
    tex_leopard = gen_leopard_tex()
    tex_tv = gen_tv_screen_tex()
    tex_sky = gen_window_night_tex()
    tex_art1 = gen_wall_art_tex("Tex_WallArt1", [[0.92, 0.87, 0.78], [0.85, 0.42, 0.28], [0.36, 0.46, 0.34], [0.18, 0.24, 0.28]])
    tex_art2 = gen_wall_art_tex("Tex_WallArt2", [[0.14, 0.18, 0.30], [0.96, 0.76, 0.38], [0.24, 0.30, 0.46], [0.10, 0.12, 0.20]])
    tex_art3 = gen_wall_art_tex("Tex_WallArt3", [[0.90, 0.84, 0.76], [0.76, 0.32, 0.26], [0.72, 0.56, 0.38], [0.30, 0.22, 0.18]])

    m = {}
    m["wall_cream"] = make_mat("WallCream", (0.87, 0.82, 0.72), roughness=0.84)
    m["ceiling_white"] = make_mat("CeilingWhite", (0.93, 0.91, 0.88), roughness=0.86)
    m["molding_white"] = make_mat("MoldingWhite", (0.95, 0.94, 0.91), roughness=0.42)
    m["floor_wood"] = make_mat("FloorWood", (1, 1, 1), roughness=0.45, image=tex_floor, uv_scale=(0.45, 0.45))
    m["slab_edge"] = make_mat("SlabEdge", (0.30, 0.29, 0.31), roughness=0.88)
    m["curtain_sheer"] = make_mat("CurtainSheer", (0.94, 0.94, 0.97), roughness=0.78)
    m["window_sky"] = make_mat("WindowSky", (1, 1, 1), roughness=0.15, image=tex_sky, emission_image=True, emission_strength=1.3)
    m["rod_wood"] = make_mat("RodWood", (0.46, 0.29, 0.17), roughness=0.48)
    m["radiator_white"] = make_mat("RadiatorWhite", (0.91, 0.91, 0.90), roughness=0.32, metallic=0.15)
    m["brass"] = make_mat("BrassMetal", (0.84, 0.64, 0.28), roughness=0.26, metallic=0.90)
    m["silver_metal"] = make_mat("SilverMetal", (0.78, 0.80, 0.84), roughness=0.24, metallic=0.88)

    # Textured Furniture & Fabrics
    m["olive_corduroy"] = make_mat("OliveCorduroy", (1, 1, 1), roughness=0.88, image=tex_corduroy, uv_scale=(2.2, 2.2))
    m["beige_sofa"] = make_mat("BeigeSofa", (1, 1, 1), roughness=0.85, image=tex_beige, uv_scale=(2.0, 2.0))
    m["walnut"] = make_mat("WalnutWood", (1, 1, 1), roughness=0.38, image=tex_walnut, uv_scale=(0.9, 0.9))
    m["dark_wood"] = make_mat("DarkWood", (0.18, 0.11, 0.07), roughness=0.44)
    m["door_wood"] = make_mat("DoorWood", (0.38, 0.22, 0.13), roughness=0.42, image=tex_walnut, uv_scale=(0.7, 0.7))
    m["blanket_blue"] = make_mat("BlanketBlue", (0.54, 0.72, 0.86), roughness=0.90)
    m["blanket_floral"] = make_mat("BlanketFloral", (1, 1, 1), roughness=0.88, image=tex_floral, uv_scale=(1.5, 1.5))
    m["pillow_grey"] = make_mat("PillowGrey", (0.55, 0.57, 0.61), roughness=0.88)
    m["cushion_abstract"] = make_mat("CushionAbstract", (1, 1, 1), roughness=0.86, image=tex_cushion, uv_scale=(1.0, 1.0))
    m["pillow_brown"] = make_mat("PillowBrown", (0.32, 0.20, 0.13), roughness=0.88)
    m["pillow_cream"] = make_mat("PillowCream", (0.90, 0.85, 0.76), roughness=0.88)
    m["rug_persian"] = make_mat("RugPersian", (1, 1, 1), roughness=0.92, image=tex_rug, uv_scale=(1.0, 1.0))
    m["rug_fringe"] = make_mat("RugFringe", (0.86, 0.80, 0.68), roughness=0.92)
    m["leopard"] = make_mat("LeopardSlipper", (1, 1, 1), roughness=0.85, image=tex_leopard, uv_scale=(1.6, 1.6))

    # Tech & Lighting
    m["matte_black"] = make_mat("MatteBlack", (0.05, 0.05, 0.06), roughness=0.38, metallic=0.22)
    m["tv_screen"] = make_mat("TVScreenUI", (1, 1, 1), roughness=0.12, image=tex_tv, emission_image=True, emission_strength=2.8)
    m["copper"] = make_mat("Copper", (0.78, 0.43, 0.25), roughness=0.25, metallic=0.90)
    m["amber_glass"] = make_mat("AmberGlass", (1.0, 0.70, 0.22), roughness=0.14, emission=(1.0, 0.64, 0.16), emission_strength=4.8)
    m["filament"] = make_mat("Filament", (1.0, 0.95, 0.78), roughness=0.05, emission=(1.0, 0.90, 0.55), emission_strength=14.0)
    m["fairy_bulb"] = make_mat("FairyBulb", (1.0, 0.90, 0.55), roughness=0.1, emission=(1.0, 0.84, 0.40), emission_strength=7.0)

    # Mushroom Lamp, Candles & Speaker
    m["mushroom_red"] = make_mat("MushroomRed", (0.92, 0.08, 0.32), roughness=0.22, emission=(0.95, 0.12, 0.38), emission_strength=1.55)
    m["mushroom_stem"] = make_mat("MushroomStem", (0.98, 0.72, 0.82), roughness=0.28, emission=(1.0, 0.48, 0.72), emission_strength=1.2)
    m["white_dot"] = make_mat("WhiteDot", (1.0, 0.98, 0.99), roughness=0.20, emission=(1.0, 0.96, 0.98), emission_strength=0.9)
    m["speaker_white"] = make_mat("SpeakerWhite", (0.89, 0.90, 0.92), roughness=0.40)
    m["speaker_led"] = make_mat("SpeakerLED", (0.30, 0.92, 1.0), roughness=0.1, emission=(0.30, 0.92, 1.0), emission_strength=5.5)
    m["candle_wax"] = make_mat("CandleWax", (0.96, 0.93, 0.86), roughness=0.52)
    m["candle_pink"] = make_mat("CandlePink", (0.92, 0.52, 0.66), roughness=0.48)
    m["flame"] = make_mat("Flame", (1.0, 0.84, 0.24), roughness=0.1, emission=(1.0, 0.72, 0.14), emission_strength=12.0)

    # Snacks, Drinks, Plants, Books, Pets
    m["chips_gold"] = make_mat("ChipsGold", (0.96, 0.74, 0.20), roughness=0.68)
    m["cracker"] = make_mat("Cracker", (0.84, 0.62, 0.30), roughness=0.72)
    m["bottle_green"] = make_mat("BottleGreen", (0.12, 0.46, 0.16), roughness=0.12)
    m["tea_red"] = make_mat("TeaRed", (0.58, 0.08, 0.04), roughness=0.10)
    m["glass_clear"] = make_mat("GlassClear", (0.86, 0.92, 0.96), roughness=0.08, alpha=0.45)
    m["whiskey"] = make_mat("Whiskey", (0.80, 0.40, 0.08), roughness=0.10)
    m["ice"] = make_mat("IceCube", (0.88, 0.95, 1.0), roughness=0.12)
    m["ceramic_white"] = make_mat("CeramicWhite", (0.94, 0.93, 0.91), roughness=0.20)
    m["monstera"] = make_mat("MonsteraGreen", (0.14, 0.44, 0.17), roughness=0.48)
    m["plant_stem"] = make_mat("PlantStem", (0.20, 0.40, 0.16), roughness=0.62)
    m["soil"] = make_mat("SoilDark", (0.16, 0.11, 0.08), roughness=0.95)
    m["pot_cream"] = make_mat("PotCream", (0.88, 0.83, 0.76), roughness=0.62)
    m["pot_terracotta"] = make_mat("PotTerracotta", (0.68, 0.34, 0.22), roughness=0.70)
    m["cat_fur"] = make_mat("CatTabby", (0.52, 0.38, 0.28), roughness=0.88)
    m["cat_dark"] = make_mat("CatStripe", (0.22, 0.15, 0.11), roughness=0.88)
    m["teddy_brown"] = make_mat("TeddyBrown", (0.46, 0.26, 0.14), roughness=0.90)
    m["teddy_snout"] = make_mat("TeddySnout", (0.76, 0.58, 0.42), roughness=0.88)
    m["phone_screen"] = make_mat("PhoneScreen", (0.16, 0.24, 0.42), roughness=0.15, emission=(0.18, 0.30, 0.55), emission_strength=0.9)
    m["console_led"] = make_mat("ConsoleLED", (0.20, 0.75, 1.0), roughness=0.1, emission=(0.20, 0.75, 1.0), emission_strength=4.5)
    m["art1"] = make_mat("WallArt1", (1, 1, 1), roughness=0.5, image=tex_art1)
    m["art2"] = make_mat("WallArt2", (1, 1, 1), roughness=0.5, image=tex_art2)
    m["art3"] = make_mat("WallArt3", (1, 1, 1), roughness=0.5, image=tex_art3)

    # Book spine colors
    book_cols = [
        (0.72, 0.20, 0.18), (0.18, 0.34, 0.58), (0.24, 0.48, 0.32),
        (0.84, 0.64, 0.22), (0.54, 0.26, 0.48), (0.85, 0.80, 0.70), (0.22, 0.22, 0.25),
    ]
    m["books"] = [make_mat(f"BookColor_{i}", c, roughness=0.68) for i, c in enumerate(book_cols)]
    return m


# ---------------------------------------------------------------------------
# 1. Full 4-Wall + Ceiling POV Architecture (Front Walls & Ceiling Toggleable!)
# ---------------------------------------------------------------------------
def build_architecture(m):
    # Room interior: X in [-2.8, 2.8] (5.6m), Y in [-2.4, 2.4] (4.8m), Z in [0.0, 3.0]
    add_box("Floor_Slab", (0.0, 0.0, -0.14), (5.92, 5.12, 0.28), m["slab_edge"], "Architecture", bevel=0.02)
    floor = add_box("Floor_Laminate", (0.0, 0.0, 0.0), (5.64, 4.84, 0.02), m["floor_wood"], "Architecture", bevel=0.004, uv_tile=0.5)

    # --- BACK-LEFT WALL (X = -2.8) — always visible ---
    add_box("Wall_BackLeft", (-2.88, 0.0, 1.50), (0.16, 4.96, 3.04), m["wall_cream"], "Architecture", bevel=0.008)
    add_box("CeilingBeam_BackLeft", (-2.68, 0.0, 2.86), (0.26, 4.80, 0.24), m["wall_cream"], "Architecture", bevel=0.01)
    add_box("Crown_BackLeft", (-2.76, 0.0, 2.94), (0.10, 4.84, 0.10), m["molding_white"], "Architecture", bevel=0.01)
    add_box("Baseboard_BackLeft", (-2.78, 0.0, 0.07), (0.04, 4.80, 0.13), m["molding_white"], "Architecture", bevel=0.005)

    # Built-in cream cabinet panels at both ends of Back-Left wall (with recessed frames & brass handles!)
    for cname, cy in [("CabinetPanel_Front", -2.06), ("CabinetPanel_Corner", 2.02)]:
        add_box(cname, (-2.75, cy, 1.38), (0.09, 0.68, 2.66), m["wall_cream"], "Architecture", bevel=0.012)
        add_box(cname + "_InsetTop", (-2.70, cy, 1.92), (0.02, 0.52, 1.15), m["molding_white"], "Architecture", bevel=0.005)
        add_box(cname + "_InsetBot", (-2.70, cy, 0.72), (0.02, 0.52, 0.95), m["molding_white"], "Architecture", bevel=0.005)
        add_cylinder(cname + "_Knob", (-2.68, cy + 0.18, 1.24), 0.016, 0.03, m["brass"], "Architecture", rot=(0, math.pi / 2, 0))

    # Back-Left smooth undulating pleated white sheer curtains + curtain rod + rings
    add_cylinder("CurtainRod_Left", (-2.66, -0.02, 2.70), 0.018, 3.38, m["rod_wood"], "Architecture", rot=(math.pi / 2, 0, 0))
    add_wavy_curtain("Curtain_BackLeft", (-2.66, -1.68, 0.03), 3.32, 2.65, "Y", m["curtain_sheer"], "Architecture", waves=18, depth=0.055)
    for i in range(18):
        add_cylinder(f"RingLeft_{i}", (-2.66, -1.64 + i * 0.192, 2.70), 0.026, 0.012, m["brass"], "Architecture", rot=(math.pi / 2, 0, 0), verts=14)

    # --- BACK-RIGHT WALL (Y = +2.4) — always visible ---
    add_box("Wall_BackRight", (0.0, 2.48, 1.50), (5.92, 0.16, 3.04), m["wall_cream"], "Architecture", bevel=0.008)
    add_box("Crown_BackRight", (0.0, 2.36, 2.94), (5.64, 0.10, 0.10), m["molding_white"], "Architecture", bevel=0.01)
    add_box("Baseboard_BackRight", (0.0, 2.38, 0.07), (5.60, 0.04, 0.13), m["molding_white"], "Architecture", bevel=0.005)

    # Window frame (4 perimeter bars so night sky backdrop is 100% unobstructed!), mullions, sill & handle
    wx, wz = 0.52, 1.72
    add_box("Window_Sill", (wx, 2.31, 0.84), (2.78, 0.22, 0.05), m["molding_white"], "Architecture", bevel=0.01)
    sky_panel = add_box("Window_SkyBackdrop", (wx, 2.37, wz), (2.56, 0.02, 1.62), m["window_sky"], "Architecture", bevel=0.0)
    planar_uv_side(sky_panel, "Y", 2.56, 1.62)
    # 4 perimeter frame bars in front of sky_panel
    add_box("Window_FrameTop", (wx, 2.35, wz + 0.82), (2.68, 0.07, 0.08), m["molding_white"], "Architecture", bevel=0.008)
    add_box("Window_FrameBot", (wx, 2.35, wz - 0.82), (2.68, 0.07, 0.08), m["molding_white"], "Architecture", bevel=0.008)
    add_box("Window_FrameL", (wx - 1.30, 2.35, wz), (0.08, 0.07, 1.72), m["molding_white"], "Architecture", bevel=0.008)
    add_box("Window_FrameR", (wx + 1.30, 2.35, wz), (0.08, 0.07, 1.72), m["molding_white"], "Architecture", bevel=0.008)
    # Mullions & window handle
    add_box("Window_MullionV", (wx, 2.34, wz), (0.06, 0.05, 1.60), m["molding_white"], "Architecture", bevel=0.006)
    add_box("Window_MullionH", (wx, 2.34, wz + 0.35), (2.54, 0.045, 0.05), m["molding_white"], "Architecture", bevel=0.005)
    add_box("Window_Handle", (wx - 0.04, 2.30, wz - 0.18), (0.025, 0.05, 0.11), m["silver_metal"], "Architecture", bevel=0.005)

    # Classic Turkish apartment ribbed radiator (kalorifer peteği) under the window!
    add_box("Radiator_Back", (wx, 2.32, 0.44), (1.36, 0.06, 0.54), m["radiator_white"], "Architecture", bevel=0.01)
    for i in range(15):
        rx = wx - 0.63 + i * 0.09
        add_box(f"Radiator_Fin_{i}", (rx, 2.28, 0.44), (0.045, 0.08, 0.54), m["radiator_white"], "Architecture", bevel=0.01)
    add_cylinder("Radiator_Valve", (wx - 0.72, 2.29, 0.66), 0.024, 0.05, m["brass"], "Architecture", rot=(0, math.pi / 2, 0))

    # Back-Right curtains flanking window + wooden curtain rod + finials + rings
    add_cylinder("CurtainRod_Right", (wx, 2.26, 2.72), 0.020, 3.76, m["rod_wood"], "Architecture", rot=(0, math.pi / 2, 0))
    add_sphere("RodFinial_L", (wx - 1.90, 2.26, 2.72), 0.038, m["rod_wood"], "Architecture")
    add_sphere("RodFinial_R", (wx + 1.90, 2.26, 2.72), 0.038, m["rod_wood"], "Architecture")
    add_wavy_curtain("Curtain_BackRight_L", (-1.32, 2.26, 0.03), 1.04, 2.66, "X", m["curtain_sheer"], "Architecture", waves=7, depth=0.05)
    add_wavy_curtain("Curtain_BackRight_R", (1.32, 2.26, 0.03), 1.04, 2.66, "X", m["curtain_sheer"], "Architecture", waves=7, depth=0.05)

    # Warm fairy string lights with thin wires & tiny glowing spheres
    fairy_pts = []
    for i in range(16):
        fairy_pts.append((-1.32 + i * 0.245, 2.20, 2.68 - 0.05 * math.sin(i * 0.9)))
    for i in range(8):
        fairy_pts.append((-1.34, 2.20, 2.52 - i * 0.29))
        fairy_pts.append((2.38, 2.20, 2.52 - i * 0.29))
        fairy_pts.append((-2.58, -1.68, 2.52 - i * 0.29))
        fairy_pts.append((-2.58, 1.64, 2.52 - i * 0.29))
    for i, pt in enumerate(fairy_pts):
        add_sphere(f"FairyBulb_{i}", pt, 0.020, m["fairy_bulb"], "Lighting", segs=10)

    # --- POV ENCLOSURE: FRONT-RIGHT WALL (X = +2.8, behind TV), FRONT-LEFT WALL (Y = -2.4, entrance door), CEILING ---
    # All prefixed with "POV_" so Three.js can hide them seamlessly in Isometric Cutaway mode!
    add_box("POV_Wall_FrontRight", (2.88, 0.0, 1.50), (0.16, 4.96, 3.04), m["wall_cream"], "POV_Enclosure", bevel=0.008)
    add_box("POV_Crown_FrontRight", (2.76, 0.0, 2.94), (0.10, 4.84, 0.10), m["molding_white"], "POV_Enclosure", bevel=0.01)
    add_box("POV_Baseboard_FrontRight", (2.78, 0.0, 0.07), (0.04, 4.80, 0.13), m["molding_white"], "POV_Enclosure", bevel=0.005)

    # Floating walnut wall shelf + framed art prints on Front-Right wall (above TV!)
    add_box("POV_TVWall_Shelf", (2.68, -0.05, 1.92), (0.22, 1.75, 0.045), m["walnut"], "POV_Enclosure", bevel=0.008)
    # Small books & tiny potted plant on the TV wall shelf
    for i in range(6):
        add_box(f"POV_ShelfBook_{i}", (2.68, -0.75 + i * 0.055, 2.06), (0.15, 0.042, 0.22 + (i % 3) * 0.03), m["books"][i % len(m["books"])], "POV_Enclosure", bevel=0.005)
    add_cylinder("POV_ShelfPot", (2.68, 0.58, 2.02), 0.065, 0.13, m["pot_terracotta"], "POV_Enclosure")
    for k in range(5):
        ang = k * 1.25
        add_sphere(f"POV_ShelfLeaf_{k}", (2.65 + math.cos(ang) * 0.06, 0.58 + math.sin(ang) * 0.07, 2.12 - (k % 2) * 0.05), 0.06, m["monstera"], "POV_Enclosure", scale=(1.0, 1.0, 0.45), segs=12)

    # Two minimalist framed art prints flanking above the TV wall shelf
    for idx, (ay, amat) in enumerate([(-0.42, m["art1"]), (0.35, m["art2"])]):
        add_box(f"POV_TVArtFrame_{idx}", (2.78, ay, 2.38), (0.035, 0.56, 0.68), m["dark_wood"], "POV_Enclosure", bevel=0.006)
        canvas = add_box(f"POV_TVArtCanvas_{idx}", (2.76, ay, 2.38), (0.012, 0.48, 0.60), amat, "POV_Enclosure", bevel=0.0)
        planar_uv_side(canvas, "X", 0.48, 0.60)

    # --- FRONT-LEFT WALL (Y = -2.4, entrance door & tall bookcase!) ---
    add_box("POV_Wall_FrontLeft", (0.0, -2.48, 1.50), (5.92, 0.16, 3.04), m["wall_cream"], "POV_Enclosure", bevel=0.008)
    add_box("POV_Crown_FrontLeft", (0.0, -2.36, 2.94), (5.64, 0.10, 0.10), m["molding_white"], "POV_Enclosure", bevel=0.01)
    add_box("POV_Baseboard_FrontLeft", (0.0, -2.38, 0.07), (5.60, 0.04, 0.13), m["molding_white"], "POV_Enclosure", bevel=0.005)

    # Wooden apartment entrance door at X = -0.35, Y = -2.38
    dx = -0.35
    add_box("POV_Door_Frame", (dx, -2.38, 1.08), (1.06, 0.10, 2.16), m["dark_wood"], "POV_Enclosure", bevel=0.01)
    add_box("POV_Door_Leaf", (dx, -2.36, 1.06), (0.94, 0.06, 2.08), m["door_wood"], "POV_Enclosure", bevel=0.01)
    add_box("POV_Door_PanelTop", (dx, -2.32, 1.50), (0.68, 0.02, 0.72), m["walnut"], "POV_Enclosure", bevel=0.008)
    add_box("POV_Door_PanelBot", (dx, -2.32, 0.62), (0.68, 0.02, 0.68), m["walnut"], "POV_Enclosure", bevel=0.008)
    add_cylinder("POV_Door_HandlePlate", (dx + 0.36, -2.31, 1.02), 0.032, 0.02, m["brass"], "POV_Enclosure", rot=(math.pi / 2, 0, 0))
    add_box("POV_Door_HandleLever", (dx + 0.30, -2.27, 1.02), (0.14, 0.022, 0.022), m["brass"], "POV_Enclosure", bevel=0.005)
    # Light switch beside the door
    add_box("POV_LightSwitch", (dx + 0.68, -2.38, 1.22), (0.09, 0.025, 0.09), m["molding_white"], "POV_Enclosure", bevel=0.005)

    # Tall walnut & black-metal bookcase at (X = +1.35, Y = -2.14) — super cozy when turning around in POV!
    bx, by = 1.35, -2.14
    for sx in (-0.52, 0.52):
        for sy in (-0.16, 0.16):
            add_box(f"POV_BookcasePost_{sx}_{sy}", (bx + sx, by + sy, 1.08), (0.032, 0.032, 2.14), m["matte_black"], "POV_Enclosure", bevel=0.004)
    for idx, sz in enumerate([0.14, 0.56, 0.98, 1.40, 1.82, 2.14]):
        add_box(f"POV_BookcaseShelf_{idx}", (bx, by, sz), (1.06, 0.34, 0.032), m["walnut"], "POV_Enclosure", bevel=0.005)
        if idx < 4:
            # Rows of colorful books on each shelf!
            cur_x = bx - 0.44
            for b in range(11):
                bw = 0.038 + ((b + idx) % 3) * 0.012
                bh = 0.22 + ((b * 3 + idx) % 4) * 0.032
                if cur_x + bw > bx + 0.44:
                    break
                tilt = 0.22 if (b == 9 and idx == 1) else 0.0
                add_box(
                    f"POV_Book_{idx}_{b}",
                    (cur_x + bw / 2, by + 0.02, sz + 0.02 + bh / 2),
                    (bw, 0.22, bh),
                    m["books"][(b + idx * 2) % len(m["books"])],
                    "POV_Enclosure",
                    rot=(0, tilt, 0),
                    bevel=0.004,
                )
                cur_x += bw + 0.012
    # Ceramic vase on top shelf of bookcase
    add_lathe("POV_BookcaseVase", (bx - 0.18, by, 1.84), [(0.05, 0.0), (0.08, 0.07), (0.06, 0.16), (0.035, 0.22), (0.045, 0.25)], m["ceramic_white"], "POV_Enclosure")
    # Warm framed art print beside the door
    add_box("POV_DoorArtFrame", (-1.52, -2.38, 1.62), (0.64, 0.035, 0.80), m["walnut"], "POV_Enclosure", bevel=0.006)
    art3 = add_box("POV_DoorArtCanvas", (-1.52, -2.36, 1.62), (0.56, 0.012, 0.72), m["art3"], "POV_Enclosure", bevel=0.0)
    planar_uv_side(art3, "Y", 0.56, 0.72)

    # --- CEILING (Z = 3.04) ---
    add_box("POV_Ceiling", (0.0, 0.0, 3.06), (5.92, 5.12, 0.12), m["ceiling_white"], "POV_Enclosure", bevel=0.0)


# ---------------------------------------------------------------------------
# 2. Detailed Olive-Khaki Corduroy Sofa Bed
# ---------------------------------------------------------------------------
def build_olive_sofa_bed(m):
    cx, cy = -1.78, -0.05
    # Main wooden frame & pull-out trundle base
    add_box("OliveSofa_Frame", (cx, cy, 0.26), (1.06, 2.38, 0.22), m["olive_corduroy"], bevel=0.035, uv_tile=1.4)
    add_box("OliveSofa_BedExtension", (cx + 0.36, cy - 0.10, 0.26), (0.52, 1.82, 0.20), m["olive_corduroy"], bevel=0.035, uv_tile=1.4)

    # Plush subdivided seat cushions
    add_plush_cushion("OliveSofa_Seat1", (cx + 0.10, cy - 0.56, 0.44), (1.06, 1.06, 0.18), m["olive_corduroy"], uv_tile=1.4)
    add_plush_cushion("OliveSofa_Seat2", (cx + 0.10, cy + 0.56, 0.44), (1.06, 1.06, 0.18), m["olive_corduroy"], uv_tile=1.4)
    # Plush subdivided backrest cushions
    add_plush_cushion("OliveSofa_Back1", (cx - 0.38, cy - 0.55, 0.78), (0.28, 1.06, 0.58), m["olive_corduroy"], rot=(0, -0.14, 0), uv_tile=1.4)
    add_plush_cushion("OliveSofa_Back2", (cx - 0.38, cy + 0.55, 0.78), (0.28, 1.06, 0.58), m["olive_corduroy"], rot=(0, -0.14, 0), uv_tile=1.4)
    # Chunky armrests with rounded top pillows
    add_box("OliveSofa_ArmL", (cx + 0.04, cy - 1.24, 0.48), (1.08, 0.26, 0.50), m["olive_corduroy"], bevel=0.055, uv_tile=1.4)
    add_box("OliveSofa_ArmR", (cx + 0.04, cy + 1.24, 0.48), (1.08, 0.26, 0.50), m["olive_corduroy"], bevel=0.055, uv_tile=1.4)
    # Dark wood tapered legs
    for dx in (-0.42, 0.46):
        for dy in (-1.24, 1.24):
            add_box(f"OliveSofa_Leg_{dx}_{dy}", (cx + dx, cy + dy, 0.08), (0.09, 0.09, 0.16), m["dark_wood"], bevel=0.01)

    # Curved draped light-blue blanket & pastel floral throw!
    add_draped_blanket("BlueBlanket", (cx - 0.08, cy - 0.34, 0.54), 0.62, 0.72, 0.36, m["blanket_blue"])
    add_draped_blanket("FloralThrow", (cx - 0.06, cy + 0.32, 0.55), 0.58, 0.70, 0.34, m["blanket_floral"])

    # Plump grey pillow leaning on the backrest
    add_plush_cushion("GreyPillow", (cx - 0.14, cy + 0.80, 0.64), (0.34, 0.52, 0.17), m["pillow_grey"], rot=(0.08, 0.42, -0.18))

    # Smartphone on armrest with glowing screen + charging cable
    add_box("Phone_Body", (cx + 0.24, cy - 1.24, 0.745), (0.16, 0.082, 0.014), m["matte_black"], "Decor", rot=(0, 0, 0.12), bevel=0.004)
    add_box("Phone_Screen", (cx + 0.24, cy - 1.24, 0.753), (0.144, 0.070, 0.004), m["phone_screen"], "Decor", rot=(0, 0, 0.12), bevel=0.0)
    add_cable("Phone_ChargerCable", [
        (cx + 0.22, cy - 1.29, 0.74),
        (cx + 0.26, cy - 1.46, 0.46),
        (cx + 0.14, cy - 1.62, 0.10),
        (-2.74, cy - 1.45, 0.22),
    ], 0.009, m["molding_white"])


# ---------------------------------------------------------------------------
# 3. Detailed Light Beige Modern 3-Seat Sofa + Cushions + Teddy Bear + Tabby Cat
# ---------------------------------------------------------------------------
def build_beige_sofa(m):
    cx, cy = 0.52, 1.56
    add_box("BeigeSofa_Frame", (cx, cy, 0.26), (2.28, 0.88, 0.20), m["beige_sofa"], bevel=0.035, uv_tile=1.4)
    for i in range(3):
        add_plush_cushion(f"BeigeSofa_Seat_{i}", (cx - 0.70 + i * 0.70, cy - 0.04, 0.43), (0.69, 0.80, 0.16), m["beige_sofa"], uv_tile=1.4)
        add_plush_cushion(f"BeigeSofa_Back_{i}", (cx - 0.70 + i * 0.70, cy + 0.34, 0.74), (0.68, 0.22, 0.54), m["beige_sofa"], rot=(-0.14, 0, 0), uv_tile=1.4)
    add_box("BeigeSofa_ArmL", (cx - 1.18, cy, 0.48), (0.18, 0.90, 0.48), m["beige_sofa"], bevel=0.045, uv_tile=1.4)
    add_box("BeigeSofa_ArmR", (cx + 1.18, cy, 0.48), (0.18, 0.90, 0.48), m["beige_sofa"], bevel=0.045, uv_tile=1.4)
    for dx in (-1.08, 1.08):
        for dy in (-0.36, 0.36):
            add_cylinder(f"BeigeSofa_Leg_{dx}_{dy}", (cx + dx, cy + dy, 0.09), 0.028, 0.18, m["dark_wood"], rot=(0.08 * (1 if dy > 0 else -1), 0.08 * (1 if dx > 0 else -1), 0))

    # Sculpted abstract-pattern square cushions + olive corduroy lumbar pillow!
    add_plush_cushion("BeigeCushion_Abstract1", (cx - 0.84, cy + 0.14, 0.66), (0.40, 0.16, 0.40), m["cushion_abstract"], rot=(-0.22, 0, 0.16), planar_side="Y")
    add_plush_cushion("BeigeCushion_Abstract2", (cx - 0.44, cy + 0.13, 0.66), (0.40, 0.16, 0.40), m["cushion_abstract"], rot=(-0.24, 0, -0.14), planar_side="Y")
    add_plush_cushion("BeigeCushion_Olive", (cx + 0.12, cy + 0.12, 0.62), (0.52, 0.17, 0.32), m["olive_corduroy"], rot=(-0.24, 0, 0.05), uv_tile=2.0)

    # Detailed Cute Brown Teddy Bear sitting on the right end
    tx, ty, tz = cx + 0.76, cy + 0.02, 0.53
    add_sphere("Teddy_Body", (tx, ty, tz + 0.11), 0.11, m["teddy_brown"], "Decor", scale=(1.0, 0.9, 1.15))
    add_sphere("Teddy_Belly", (tx, ty - 0.075, tz + 0.10), 0.068, m["teddy_snout"], "Decor", scale=(1.0, 0.5, 1.1))
    add_sphere("Teddy_Head", (tx, ty - 0.01, tz + 0.27), 0.088, m["teddy_brown"], "Decor")
    add_sphere("Teddy_Snout", (tx, ty - 0.085, tz + 0.25), 0.036, m["teddy_snout"], "Decor", scale=(1.1, 0.75, 0.85))
    add_sphere("Teddy_Nose", (tx, ty - 0.112, tz + 0.262), 0.012, m["matte_black"], "Decor", segs=10)
    add_sphere("Teddy_EyeL", (tx - 0.032, ty - 0.080, tz + 0.285), 0.010, m["matte_black"], "Decor", segs=10)
    add_sphere("Teddy_EyeR", (tx + 0.032, ty - 0.080, tz + 0.285), 0.010, m["matte_black"], "Decor", segs=10)
    add_sphere("Teddy_EarL", (tx - 0.074, ty, tz + 0.345), 0.032, m["teddy_brown"], "Decor")
    add_sphere("Teddy_EarR", (tx + 0.074, ty, tz + 0.345), 0.032, m["teddy_brown"], "Decor")
    add_sphere("Teddy_ArmL", (tx - 0.11, ty - 0.04, tz + 0.14), 0.042, m["teddy_brown"], "Decor", scale=(0.75, 1.2, 0.8))
    add_sphere("Teddy_ArmR", (tx + 0.11, ty - 0.04, tz + 0.14), 0.042, m["teddy_brown"], "Decor", scale=(0.75, 1.2, 0.8))
    add_sphere("Teddy_LegL", (tx - 0.07, ty - 0.11, tz + 0.04), 0.045, m["teddy_brown"], "Decor", scale=(0.8, 1.35, 0.75))
    add_sphere("Teddy_LegR", (tx + 0.07, ty - 0.11, tz + 0.04), 0.045, m["teddy_brown"], "Decor", scale=(0.8, 1.35, 0.75))

    # Detailed Curled-Up Tabby Cat sleeping on a soft fur mat
    kx, ky, kz = cx - 0.68, cy - 0.12, 0.51
    add_plush_cushion("Cat_FurMat", (kx, ky, kz + 0.015), (0.48, 0.38, 0.04), m["pillow_cream"], "Decor")
    add_sphere("Cat_Body", (kx + 0.03, ky, kz + 0.095), 0.145, m["cat_fur"], "Decor", scale=(1.28, 0.96, 0.62))
    # Subtle tabby stripes on cat's back
    for si in range(3):
        add_sphere(f"Cat_Stripe_{si}", (kx - 0.02 + si * 0.055, ky, kz + 0.145), 0.048, m["cat_dark"], "Decor", scale=(0.35, 1.4, 0.38), segs=12)
    add_sphere("Cat_Head", (kx - 0.12, ky - 0.05, kz + 0.13), 0.082, m["cat_fur"], "Decor")
    add_cylinder("Cat_EarL", (kx - 0.16, ky - 0.02, kz + 0.21), 0.022, 0.05, m["cat_dark"], "Decor", rot=(0.2, -0.25, 0), verts=3)
    add_cylinder("Cat_EarR", (kx - 0.10, ky - 0.10, kz + 0.21), 0.022, 0.05, m["cat_dark"], "Decor", rot=(-0.2, 0.25, 0), verts=3)
    add_cable("Cat_Tail", [
        (kx + 0.18, ky + 0.02, kz + 0.07),
        (kx + 0.14, ky - 0.13, kz + 0.06),
        (kx - 0.02, ky - 0.15, kz + 0.06),
    ], 0.022, m["cat_dark"])


# ---------------------------------------------------------------------------
# 4. Ornate Persian Rug + Detailed Walnut Coffee Table & Turkish Tea Spread
# ---------------------------------------------------------------------------
def build_rug_and_coffee_table(m):
    rx, ry = 0.08, -0.20
    rug = add_box("Rug_Persian", (rx, ry, 0.018), (2.72, 2.08, 0.014), m["rug_persian"], "Decor", bevel=0.003)
    planar_uv_top(rug, 2.72, 2.08)
    # 3D fringed ends along left and right edges of the rug!
    for side in (-1, 1):
        fx = rx + side * 1.40
        for i in range(28):
            fy = ry - 0.98 + i * (1.96 / 27)
            add_box(f"RugFringe_{side}_{i}", (fx, fy, 0.014), (0.09, 0.025, 0.006), m["rug_fringe"], "Decor", bevel=0.0)

    # Low Walnut Coffee Table with splayed legs & lower rails
    tx, ty = 0.05, -0.18
    add_box("CoffeeTable_Top", (tx, ty, 0.43), (1.16, 0.70, 0.052), m["walnut"], bevel=0.016, uv_tile=1.0)
    add_box("CoffeeTable_Apron", (tx, ty, 0.385), (1.02, 0.56, 0.042), m["dark_wood"], bevel=0.006)
    for dx in (-0.48, 0.48):
        for dy in (-0.26, 0.26):
            add_cylinder(
                f"CoffeeTable_Leg_{dx}_{dy}",
                (tx + dx, ty + dy, 0.20),
                0.025,
                0.40,
                m["walnut"],
                rot=(0.10 * (1 if dy > 0 else -1), -0.10 * (1 if dx > 0 else -1), 0),
            )

    # Ceramic bowl overflowing with individual curved golden potato chips!
    bx, by = tx - 0.28, ty + 0.08
    add_lathe("Chips_Bowl", (bx, by, 0.456), [(0.06, 0.0), (0.125, 0.045), (0.14, 0.095), (0.128, 0.098), (0.055, 0.018)], m["ceramic_white"], "Decor")
    for k in range(18):
        ang = k * 2.399
        rad = 0.02 + (k % 5) * 0.018
        cz = 0.525 + (k % 3) * 0.016
        add_sphere(
            f"Chip_{k}",
            (bx + math.cos(ang) * rad, by + math.sin(ang) * rad, cz),
            0.032,
            m["chips_gold"],
            "Decor",
            scale=(1.2, 0.85, 0.16),
            segs=10,
        )

    # Plate of round crackers
    px, py = tx + 0.14, ty - 0.05
    add_lathe("Crackers_Plate", (px, py, 0.456), [(0.09, 0.0), (0.145, 0.016), (0.14, 0.020), (0.085, 0.008)], m["ceramic_white"], "Decor")
    for k in range(7):
        ang = k * 1.05
        r = 0.0 if k == 0 else 0.058
        add_cylinder(f"Cracker_{k}", (px + math.cos(ang) * r, py + math.sin(ang) * r, 0.476 + (k % 2) * 0.012), 0.036, 0.011, m["cracker"], "Decor", verts=14)

    # Green glass soda/mineral water bottle (revolved silhouette!)
    gx, gy = tx + 0.14, ty + 0.18
    add_lathe("GreenBottle", (gx, gy, 0.456), [
        (0.042, 0.0), (0.044, 0.16), (0.036, 0.21), (0.016, 0.26), (0.016, 0.31), (0.019, 0.315),
    ], m["bottle_green"], "Decor")
    add_cylinder("Bottle_Cap", (gx, gy, 0.775), 0.019, 0.018, m["silver_metal"], "Decor", verts=14)

    # Two authentic hourglass Turkish "ince belli" tulip tea glasses on saucers + spoons!
    for idx, (txg, tyg) in enumerate([(tx - 0.08, ty - 0.18), (tx + 0.38, ty + 0.09)]):
        add_lathe(f"TeaSaucer_{idx}", (txg, tyg, 0.456), [(0.035, 0.0), (0.062, 0.012), (0.058, 0.016), (0.032, 0.006)], m["ceramic_white"], "Decor")
        # Hourglass tea liquid
        add_lathe(f"TeaGlass_{idx}", (txg, tyg, 0.464), [
            (0.022, 0.0), (0.029, 0.028), (0.021, 0.058), (0.027, 0.082),
        ], m["tea_red"], "Decor")
        # Glass rim above tea
        add_lathe(f"TeaGlassRim_{idx}", (txg, tyg, 0.546), [(0.027, 0.0), (0.031, 0.018)], m["glass_clear"], "Decor")
        # Tiny silver tea spoon resting on saucer
        add_box(f"TeaSpoon_{idx}", (txg + 0.038, tyg - 0.02, 0.472), (0.075, 0.010, 0.004), m["silver_metal"], "Decor", rot=(0, 0, 0.6), bevel=0.001)

    # Detailed TV Remote with tiny buttons
    rmx, rmy = tx - 0.36, ty - 0.18
    add_box("TV_Remote", (rmx, rmy, 0.468), (0.21, 0.054, 0.020), m["matte_black"], "Decor", rot=(0, 0, 0.25), bevel=0.005)
    add_box("Remote_PowerBtn", (rmx + 0.068, rmy + 0.024, 0.479), (0.016, 0.014, 0.006), m["mushroom_red"], "Decor", rot=(0, 0, 0.25), bevel=0.002)

    # Sculpted Leopard-print slippers, Cream slides & tufted Floor Cushion
    for idx, (sx, sy, rotz) in enumerate([(-0.56, -0.88, 0.35), (-0.38, -1.00, 0.18)]):
        add_box(f"LeopardSole_{idx}", (sx, sy, 0.038), (0.24, 0.105, 0.024), m["dark_wood"], "Decor", rot=(0, 0, rotz), bevel=0.010)
        add_plush_cushion(f"LeopardUpper_{idx}", (sx + 0.03, sy + 0.01, 0.062), (0.14, 0.105, 0.052), m["leopard"], "Decor", rot=(0, 0, rotz))
    for idx, (sx, sy, rotz) in enumerate([(-0.82, -1.16, -0.45), (-0.64, -1.30, -0.25)]):
        add_box(f"CreamSlideSole_{idx}", (sx, sy, 0.036), (0.24, 0.102, 0.022), m["pillow_cream"], "Decor", rot=(0, 0, rotz), bevel=0.010)
        add_box(f"CreamSlideStrap_{idx}", (sx + 0.02, sy, 0.062), (0.08, 0.105, 0.042), m["pillow_cream"], "Decor", rot=(0, 0, rotz), bevel=0.016)
    add_plush_cushion("FloorCushion", (0.76, -0.78, 0.11), (0.58, 0.56, 0.16), m["cushion_abstract"], "Decor", rot=(0, 0, 0.20))


# ---------------------------------------------------------------------------
# 5. Detailed Walnut TV Unit + Inward-Facing TV + Game Console + Mushroom Lamp
# ---------------------------------------------------------------------------
def build_tv_unit(m):
    tx, ty = 2.18, -0.08
    # Main walnut cabinet shell with handle-less drawer gaps & central open media bay
    add_box("TVUnit_Top", (tx, ty, 0.54), (0.54, 2.38, 0.038), m["walnut"], bevel=0.010)
    add_box("TVUnit_Bottom", (tx, ty, 0.18), (0.54, 2.38, 0.038), m["walnut"], bevel=0.010)
    add_box("TVUnit_Back", (tx + 0.25, ty, 0.36), (0.03, 2.34, 0.34), m["dark_wood"], bevel=0.005)
    # Left & right handle-less drawers with recessed shadow seams
    add_box("TVUnit_DrawerL", (tx - 0.01, ty - 0.78, 0.36), (0.50, 0.76, 0.32), m["walnut"], bevel=0.012)
    add_box("TVUnit_DrawerR", (tx - 0.01, ty + 0.78, 0.36), (0.50, 0.76, 0.32), m["walnut"], bevel=0.012)
    add_box("TVUnit_MidShelf", (tx, ty, 0.36), (0.50, 0.76, 0.026), m["walnut"], bevel=0.005)
    # Tapered legs
    for dx in (-0.21, 0.21):
        for dy in (-1.08, 1.08):
            add_cylinder(f"TVUnit_Leg_{dx}_{dy}", (tx + dx, ty + dy, 0.085), 0.022, 0.17, m["dark_wood"])

    # Sleek Game Console & Gamepad inside open media bay
    add_box("GameConsole", (tx - 0.02, ty - 0.06, 0.245), (0.28, 0.38, 0.075), m["matte_black"], "Decor", bevel=0.008)
    add_box("GameConsole_LED", (tx - 0.162, ty - 0.06, 0.252), (0.008, 0.16, 0.010), m["console_led"], "Lighting", bevel=0.0)
    add_box("Gamepad", (tx - 0.08, ty + 0.24, 0.222), (0.11, 0.16, 0.036), m["speaker_white"], "Decor", rot=(0, 0, -0.35), bevel=0.012)

    # Large 55" Ultra-Thin Flat-Screen TV facing INWARD (-X) with colorful Game Menu texture!
    add_box("TV_Bezel", (tx - 0.02, ty - 0.05, 1.04), (0.048, 1.38, 0.80), m["matte_black"], bevel=0.010)
    screen = add_box("TV_Screen", (tx - 0.048, ty - 0.05, 1.04), (0.010, 1.30, 0.72), m["tv_screen"], bevel=0.0)
    planar_uv_side(screen, "X", 1.30, 0.72)
    # Rear electronics box & slim V-legs
    add_box("TV_BackModule", (tx + 0.018, ty - 0.05, 0.96), (0.032, 0.72, 0.42), m["matte_black"], bevel=0.008)
    for sy in (-0.48, 0.38):
        add_box(f"TV_Leg_{sy}", (tx - 0.02, ty + sy, 0.60), (0.24, 0.028, 0.10), m["silver_metal"], bevel=0.004)

    # White power strip + tangle of rear cables
    add_box("PowerStrip", (tx + 0.34, ty, 0.03), (0.08, 0.34, 0.04), m["molding_white"], "Decor", bevel=0.006)
    add_cable("TV_Cable_1", [(tx + 0.03, ty - 0.22, 0.90), (tx + 0.20, ty - 0.26, 0.52), (tx + 0.32, ty - 0.08, 0.05)], 0.011, m["matte_black"])
    add_cable("TV_Cable_2", [(tx + 0.03, ty + 0.10, 0.88), (tx + 0.24, ty + 0.24, 0.46), (tx + 0.32, ty + 0.06, 0.05)], 0.011, m["matte_black"])
    add_cable("TV_Cable_3", [(tx + 0.16, ty, 0.24), (tx + 0.30, ty + 0.02, 0.12), (tx + 0.33, ty, 0.05)], 0.009, m["matte_black"])

    # Iconic Sculpted Red Polka-Dot Mushroom Night Lamp (glowing warm pink!)
    mx, my = tx - 0.02, ty + 0.88
    add_lathe("Mushroom_Stem", (mx, my, 0.56), [
        (0.095, 0.0), (0.072, 0.08), (0.062, 0.18), (0.078, 0.22),
    ], m["mushroom_stem"], "Lighting")
    add_lathe("Mushroom_Cap", (mx, my, 0.74), [
        (0.185, 0.0), (0.205, 0.035), (0.185, 0.095), (0.125, 0.145), (0.045, 0.172), (0.004, 0.178),
    ], m["mushroom_red"], "Lighting")
    # Polka dots arranged naturally across the mushroom cap
    for ring_z, ring_r, count, offset in [(0.80, 0.188, 7, 0.0), (0.875, 0.132, 5, 0.4), (0.915, 0.045, 1, 0.0)]:
        for k in range(count):
            a = offset + k * (2 * math.pi / count)
            add_sphere(f"MushroomDot_{ring_z}_{k}", (mx + math.cos(a) * ring_r, my + math.sin(a) * ring_r, ring_z), 0.024, m["white_dot"], "Lighting", segs=10)

    # Smart Speaker with glowing cyan LED ring
    sx, sy = tx - 0.04, ty - 0.98
    add_cylinder("SmartSpeaker_Body", (sx, sy, 0.64), 0.072, 0.16, m["speaker_white"], "Decor")
    add_cylinder("SmartSpeaker_LED", (sx, sy, 0.722), 0.068, 0.009, m["speaker_led"], "Lighting")

    # Three Glass-Jar Scented Candles with teardrop flames
    for idx, (cx, cy, h, cmat) in enumerate([
        (tx - 0.02, ty - 0.78, 0.11, m["candle_wax"]),
        (tx - 0.08, ty - 0.68, 0.075, m["candle_wax"]),
        (tx - 0.02, ty + 0.62, 0.095, m["candle_pink"]),
    ]):
        add_cylinder(f"CandleWax_{idx}", (cx, cy, 0.56 + h / 2), 0.034, h, cmat, "Decor")
        add_cylinder(f"CandleJar_{idx}", (cx, cy, 0.56 + (h + 0.02) / 2), 0.039, h + 0.02, m["glass_clear"], "Decor")
        add_sphere(f"CandleFlame_{idx}", (cx, cy, 0.56 + h + 0.026), 0.015, m["flame"], "Lighting", scale=(0.75, 0.75, 1.7), segs=10)


# ---------------------------------------------------------------------------
# 6. Folding Desk (Whiskey + Ice, Spool, Laptop) & Sculpted Monstera Plant
# ---------------------------------------------------------------------------
def build_folding_desk_and_plants(m):
    dx, dy = -1.92, -1.78
    add_box("FoldingDesk_Top", (dx, dy, 0.64), (0.68, 0.50, 0.032), m["matte_black"], bevel=0.008)
    for sy in (-0.19, 0.19):
        add_cylinder(f"DeskLegA_{sy}", (dx, dy + sy, 0.32), 0.013, 0.74, m["matte_black"], rot=(0, 0.44, 0), verts=12)
        add_cylinder(f"DeskLegB_{sy}", (dx, dy + sy, 0.32), 0.013, 0.74, m["matte_black"], rot=(0, -0.44, 0), verts=12)
    add_cylinder("DeskCrossbar", (dx, dy, 0.32), 0.011, 0.40, m["matte_black"], rot=(math.pi / 2, 0, 0), verts=12)

    # Whiskey glass with amber whiskey + ice cubes
    wx, wy = dx - 0.20, dy + 0.10
    add_cylinder("WhiskeyGlass", (wx, wy, 0.705), 0.038, 0.095, m["glass_clear"], "Decor", verts=12)
    add_cylinder("WhiskeyLiquid", (wx, wy, 0.685), 0.033, 0.048, m["whiskey"], "Decor", verts=12)
    add_box("IceCube1", (wx - 0.008, wy + 0.006, 0.702), (0.022, 0.022, 0.020), m["ice"], "Decor", rot=(0.2, 0.3, 0.4), bevel=0.003)
    add_box("IceCube2", (wx + 0.010, wy - 0.008, 0.708), (0.020, 0.020, 0.020), m["ice"], "Decor", rot=(-0.2, 0.1, 0.9), bevel=0.003)

    # Spool of thread with flanges
    txs, tys = dx - 0.06, dy - 0.12
    add_cylinder("SpoolCore", (txs, tys, 0.692), 0.022, 0.065, m["blanket_floral"], "Decor")
    add_cylinder("SpoolTop", (txs, tys, 0.726), 0.030, 0.008, m["walnut"], "Decor")
    add_cylinder("SpoolBot", (txs, tys, 0.658), 0.030, 0.008, m["walnut"], "Decor")

    # Sleek Silver Laptop (slightly open!) + white charger brick
    lx, ly = dx + 0.11, dy + 0.01
    add_box("Laptop_Base", (lx, ly, 0.664), (0.28, 0.20, 0.014), m["silver_metal"], "Decor", rot=(0, 0, -0.18), bevel=0.004)
    add_box("Laptop_Keyboard", (lx - 0.01, ly + 0.01, 0.672), (0.22, 0.10, 0.004), m["matte_black"], "Decor", rot=(0, 0, -0.18), bevel=0.0)
    add_box("Laptop_Lid", (lx + 0.02, ly + 0.11, 0.76), (0.28, 0.012, 0.19), m["silver_metal"], "Decor", rot=(-0.22, 0, -0.18), bevel=0.004)
    add_box("ChargerBrick", (dx + 0.25, dy - 0.14, 0.675), (0.065, 0.065, 0.030), m["molding_white"], "Decor", bevel=0.006)

    # Sculpted Potted Monstera Deliciosa with real stems & curved leaf blades (NOT spheres!)
    px, py = -1.92, 1.72
    add_lathe("Monstera_Pot", (px, py, 0.01), [
        (0.14, 0.0), (0.19, 0.34), (0.205, 0.37), (0.185, 0.37), (0.175, 0.32),
    ], m["pot_cream"], "Decor")
    add_cylinder("Monstera_Soil", (px, py, 0.33), 0.175, 0.02, m["soil"], "Decor")

    leaf_specs = [
        (0.0, 0.32, 0.98, 0.24, 0.35), (0.85, 0.38, 1.12, 0.27, 0.45),
        (1.70, 0.30, 0.88, 0.22, 0.50), (2.55, 0.36, 1.06, 0.25, 0.40),
        (3.40, 0.34, 0.92, 0.23, 0.48), (4.25, 0.40, 1.18, 0.28, 0.38),
        (5.10, 0.28, 0.82, 0.21, 0.55), (0.45, 0.20, 1.24, 0.24, 0.25),
        (2.10, 0.22, 1.28, 0.25, 0.22), (3.85, 0.24, 1.20, 0.24, 0.28),
    ]
    for i, (ang, r, lz, lsz, tilt) in enumerate(leaf_specs):
        lx_tip = px + math.cos(ang) * r
        ly_tip = py + math.sin(ang) * r
        # Curved stem from soil to leaf base
        add_cable(f"Monstera_Stem_{i}", [
            (px, py, 0.33),
            (px + math.cos(ang) * r * 0.45, py + math.sin(ang) * r * 0.45, 0.33 + (lz - 0.33) * 0.65),
            (lx_tip, ly_tip, lz),
        ], 0.011, m["plant_stem"])
        # Heart-shaped curved monstera leaf blade (multi-lobe diamond/heart mesh)
        mesh = bpy.data.meshes.new(f"MonsteraLeaf_{i}_Mesh")
        bm = bmesh.new()
        pts = [
            (0.0, 0.0, 0.0), (0.35, 0.14, 0.02), (0.72, 0.36, 0.01),
            (1.10, 0.30, -0.02), (1.35, 0.12, -0.05), (1.45, 0.0, -0.07),
            (1.35, -0.12, -0.05), (1.10, -0.30, -0.02), (0.72, -0.36, 0.01), (0.35, -0.14, 0.02),
        ]
        c_vert = bm.verts.new((0.65 * lsz, 0.0, 0.02 * lsz))
        ring = [bm.verts.new((p[0] * lsz, p[1] * lsz, p[2] * lsz)) for p in pts]
        for k in range(len(ring)):
            bm.faces.new((c_vert, ring[k], ring[(k + 1) % len(ring)]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        lobj = bpy.data.objects.new(f"MonsteraLeaf_{i}", mesh)
        lobj.location = (lx_tip, ly_tip, lz)
        lobj.rotation_euler = (0.0, tilt, ang)
        bpy.context.scene.collection.objects.link(lobj)
        sol = lobj.modifiers.new("Solidify", type="SOLIDIFY")
        sol.thickness = 0.008
        bpy.ops.object.select_all(action="DESELECT")
        lobj.select_set(True)
        bpy.context.view_layer.objects.active = lobj
        bpy.ops.object.modifier_apply(modifier=sol.name)
        set_smooth(lobj)
        assign_mat(lobj, m["monstera"])
        link_to(lobj, "Decor")


# ---------------------------------------------------------------------------
# 7. Copper Ceiling Plate + 4 Amber Glass Globe Pendants (with Edison Filaments!)
# ---------------------------------------------------------------------------
def build_pendant_lights(m):
    cx, cy = -0.35, 0.55
    add_cylinder("Pendant_Canopy", (cx, cy, 2.98), 0.28, 0.045, m["copper"], "Lighting")
    globes = [
        (cx - 0.16, cy - 0.13, 2.18),
        (cx + 0.14, cy + 0.12, 2.34),
        (cx + 0.17, cy - 0.14, 2.06),
        (cx - 0.04, cy + 0.15, 1.94),
    ]
    for i, (gx, gy, gz) in enumerate(globes):
        cord_len = 2.96 - (gz + 0.15)
        add_cylinder(f"Pendant_Cord_{i}", (gx, gy, gz + 0.15 + cord_len / 2), 0.007, cord_len, m["copper"], "Lighting", verts=10)
        add_cylinder(f"Pendant_Socket_{i}", (gx, gy, gz + 0.14), 0.036, 0.06, m["copper"], "Lighting", verts=16)
        add_sphere(f"Pendant_Globe_{i}", (gx, gy, gz), 0.132, m["amber_glass"], "Lighting", segs=22)
        add_cylinder(f"Pendant_Filament_{i}", (gx, gy, gz + 0.02), 0.016, 0.065, m["filament"], "Lighting", verts=10)


# ---------------------------------------------------------------------------
# 8. Atmospheric Evening Lighting + POV & Isometric Cameras
# ---------------------------------------------------------------------------
def setup_lighting_and_cameras():
    scene = bpy.context.scene
    world = bpy.data.worlds.new("MuratPOVWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.022, 0.026, 0.042, 1.0)
    bg.inputs["Strength"].default_value = 0.45

    def add_point(name, loc, color, energy, radius=0.25):
        ldata = bpy.data.lights.new(name=name, type="POINT")
        ldata.color = color
        ldata.energy = energy
        ldata.shadow_soft_size = radius
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.location = loc
        bpy.context.scene.collection.objects.link(lobj)
        link_to(lobj, "Lighting")

    # Warm golden pendant chandelier light (balanced for enclosed 4-wall room!)
    add_point("Light_Pendants", (-0.35, 0.55, 2.02), (1.0, 0.68, 0.28), 65.0, radius=0.35)
    # Vibrant pink mushroom lamp glow
    add_point("Light_Mushroom", (2.02, 0.80, 0.94), (1.0, 0.16, 0.52), 45.0, radius=0.18)
    # Cool blue-cyan TV screen glow spilling inward onto the Persian rug & beige sofa
    add_point("Light_TV_Glow", (1.68, -0.10, 0.98), (0.24, 0.68, 1.0), 58.0, radius=0.35)
    # Soft warm entrance/bookshelf fill light
    add_point("Light_BookcaseFill", (0.2, -1.6, 2.35), (1.0, 0.78, 0.48), 22.0, radius=0.65)

    # 1. Eye-level POV Camera (standing near entrance door looking across cozy living room!)
    pov_data = bpy.data.cameras.new(name="POV_Camera")
    pov_data.type = "PERSP"
    pov_data.lens = 24.0
    pov_obj = bpy.data.objects.new("POV_Camera", pov_data)
    pov_obj.location = (-1.05, -2.05, 1.52)
    pov_dir = Vector((0.65, 0.65, 0.92)) - pov_obj.location
    pov_obj.rotation_euler = pov_dir.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(pov_obj)
    link_to(pov_obj, "Camera")

    # 2. Isometric Overview Camera (for cutaway verification)
    iso_data = bpy.data.cameras.new(name="Iso_Camera")
    iso_data.type = "ORTHO"
    iso_data.ortho_scale = 9.8
    iso_obj = bpy.data.objects.new("Iso_Camera", iso_data)
    iso_obj.location = (10.0, -10.0, 8.6)
    iso_dir = Vector((0.0, 0.0, 1.15)) - iso_obj.location
    iso_obj.rotation_euler = iso_dir.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(iso_obj)
    link_to(iso_obj, "Camera")

    scene.camera = pov_obj
    return pov_obj, iso_obj


def configure_render(width, height, samples):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    prefs = bpy.context.preferences.addons.get("cycles")
    if prefs:
        cprefs = prefs.preferences
        for dev_type in ("OPTIX", "CUDA", "HIP", "ONEAPI"):
            try:
                cprefs.compute_device_type = dev_type
                cprefs.get_devices()
                if any(d.type == dev_type for d in cprefs.devices):
                    for d in cprefs.devices:
                        d.use = True
                    scene.cycles.device = "GPU"
                    if dev_type == "OPTIX":
                        scene.cycles.use_denoising = True
                    print(f"[Cycles] Using GPU ({dev_type})")
                    break
            except Exception:
                pass
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.image_settings.file_format = "PNG"
    if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items]:
        scene.view_settings.view_transform = "AgX"


def main():
    args = parse_args()
    os.makedirs(args.out_dir, exist_ok=True)

    clear_scene()
    m = create_materials()
    build_architecture(m)
    build_olive_sofa_bed(m)
    build_beige_sofa(m)
    build_rug_and_coffee_table(m)
    build_tv_unit(m)
    build_folding_desk_and_plants(m)
    build_pendant_lights(m)
    pov_cam, iso_cam = setup_lighting_and_cameras()
    configure_render(args.width, args.height, args.samples)

    # Save native .blend with all generated textures packed inside
    blend_path = os.path.join(args.out_dir, "muratin_evi_pov.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"[OK] Saved {blend_path}")

    # Export glTF 2.0 binary (.glb) with all textures, PBR materials, lights & cameras
    glb_path = os.path.join(args.out_dir, "muratin_evi_pov.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        export_materials="EXPORT",
        export_lights=True,
        export_cameras=True,
    )
    print(f"[OK] Exported {glb_path}")

    if args.render:
        # 1. Eye-level POV render (all 4 walls & ceiling visible!)
        bpy.context.scene.camera = pov_cam
        pov_png = os.path.join(args.out_dir, "muratin_evi_pov_preview.png")
        bpy.context.scene.render.filepath = pov_png
        bpy.ops.render.render(write_still=True)
        print(f"[OK] Rendered {pov_png}")

        # 2. Isometric cutaway render (temporarily hide POV_Enclosure collection)
        pov_col = bpy.data.collections.get("POV_Enclosure")
        if pov_col:
            pov_col.hide_render = True
        bpy.context.scene.camera = iso_cam
        iso_png = os.path.join(args.out_dir, "muratin_evi_iso_preview.png")
        bpy.context.scene.render.filepath = iso_png
        bpy.ops.render.render(write_still=True)
        print(f"[OK] Rendered {iso_png}")


if __name__ == "__main__":
    main()
