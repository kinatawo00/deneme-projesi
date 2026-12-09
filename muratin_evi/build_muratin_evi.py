"""
Murat'ın Evi — Procedural 3D Isometric Living Room Builder for Blender 4.x
Exports:
  - muratin_evi.glb   (glTF 2.0 binary for web / Three.js / Unity / Unreal / Godot)
  - muratin_evi.blend (native editable Blender file)
  - muratin_evi_render.png (isometric Cycles preview render)

Run headless (Colab or Linux):
  blender --background --python build_muratin_evi.py -- --out-dir ./output --render
"""

import argparse
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Euler


# ---------------------------------------------------------------------------
# Argument Parsing (after '--')
# ---------------------------------------------------------------------------
def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []
    parser = argparse.ArgumentParser()
    parser.add_argument("--out-dir", default=".", help="Output directory")
    parser.add_argument("--render", action="store_true", help="Also render PNG preview")
    parser.add_argument("--samples", type=int, default=48, help="Cycles render samples")
    parser.add_argument("--width", type=int, default=1280, help="Render width")
    parser.add_argument("--height", type=int, default=720, help="Render height")
    return parser.parse_args(argv)


# ---------------------------------------------------------------------------
# Scene & Material Utilities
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


def make_mat(name, color, roughness=0.55, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (color[0], color[1], color[2], 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    if emission is not None and emission_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (emission[0], emission[1], emission[2], 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        elif "Emission" in bsdf.inputs:
            bsdf.inputs["Emission"].default_value = (emission[0], emission[1], emission[2], 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def assign_mat(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def add_box(name, loc, scale, mat, col="Furniture", rot=(0, 0, 0), bevel=0.015):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0.0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = min(bevel, min(scale) * 0.25)
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    assign_mat(obj, mat)
    return link_to(obj, col)


def add_cylinder(name, loc, radius, depth, mat, col="Furniture", rot=(0, 0, 0), verts=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    assign_mat(obj, mat)
    return link_to(obj, col)


def add_sphere(name, loc, radius, mat, col="Furniture", scale=(1, 1, 1), segs=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=14, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for p in obj.data.polygons:
        p.use_smooth = True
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
# Build Palette
# ---------------------------------------------------------------------------
def create_materials():
    m = {}
    m["wall_cream"] = make_mat("WallCream", (0.86, 0.81, 0.70), roughness=0.82)
    m["molding_white"] = make_mat("MoldingWhite", (0.94, 0.93, 0.90), roughness=0.45)
    m["floor_wood"] = make_mat("FloorWood", (0.58, 0.56, 0.54), roughness=0.52)
    m["slab_edge"] = make_mat("SlabEdge", (0.36, 0.35, 0.36), roughness=0.85)
    m["curtain_sheer"] = make_mat("CurtainSheer", (0.92, 0.93, 0.96), roughness=0.75)
    m["window_sky"] = make_mat("WindowSky", (0.08, 0.14, 0.30), roughness=0.2, emission=(0.12, 0.22, 0.48), emission_strength=0.9)
    m["city_light"] = make_mat("CityLight", (1.0, 0.85, 0.45), roughness=0.2, emission=(1.0, 0.82, 0.38), emission_strength=4.0)
    m["rod_wood"] = make_mat("RodWood", (0.48, 0.31, 0.19), roughness=0.55)

    # Furniture
    m["olive_corduroy"] = make_mat("OliveCorduroy", (0.37, 0.38, 0.20), roughness=0.88)
    m["beige_sofa"] = make_mat("BeigeSofa", (0.82, 0.76, 0.66), roughness=0.84)
    m["dark_wood"] = make_mat("DarkWood", (0.20, 0.12, 0.08), roughness=0.48)
    m["walnut"] = make_mat("WalnutWood", (0.34, 0.19, 0.11), roughness=0.42)
    m["blanket_blue"] = make_mat("BlanketBlue", (0.55, 0.72, 0.85), roughness=0.90)
    m["blanket_floral"] = make_mat("BlanketFloral", (0.88, 0.72, 0.76), roughness=0.88)
    m["pillow_grey"] = make_mat("PillowGrey", (0.56, 0.58, 0.61), roughness=0.88)
    m["pillow_brown"] = make_mat("PillowBrown", (0.30, 0.19, 0.12), roughness=0.88)
    m["pillow_cream"] = make_mat("PillowCream", (0.89, 0.84, 0.75), roughness=0.88)

    # Rug
    m["rug_red"] = make_mat("RugRed", (0.64, 0.26, 0.20), roughness=0.92)
    m["rug_border"] = make_mat("RugBorder", (0.18, 0.22, 0.34), roughness=0.92)
    m["rug_cream"] = make_mat("RugCream", (0.85, 0.78, 0.66), roughness=0.92)

    # Tech & Metals
    m["matte_black"] = make_mat("MatteBlack", (0.06, 0.06, 0.07), roughness=0.42, metallic=0.2)
    m["tv_screen"] = make_mat("TVScreenGlow", (0.22, 0.62, 0.98), roughness=0.1, emission=(0.25, 0.68, 1.0), emission_strength=3.8)
    m["copper"] = make_mat("Copper", (0.76, 0.42, 0.25), roughness=0.28, metallic=0.88)
    m["amber_bulb"] = make_mat("AmberBulb", (1.0, 0.72, 0.25), roughness=0.15, emission=(1.0, 0.68, 0.18), emission_strength=5.5)
    m["fairy_bulb"] = make_mat("FairyBulb", (1.0, 0.90, 0.55), roughness=0.1, emission=(1.0, 0.85, 0.42), emission_strength=6.5)

    # Mushroom Lamp & Accents
    m["mushroom_red"] = make_mat("MushroomRed", (0.95, 0.22, 0.48), roughness=0.25, emission=(1.0, 0.25, 0.55), emission_strength=3.2)
    m["mushroom_stem"] = make_mat("MushroomStem", (0.98, 0.75, 0.84), roughness=0.30, emission=(1.0, 0.55, 0.76), emission_strength=2.2)
    m["white_dot"] = make_mat("WhiteDot", (0.98, 0.96, 0.98), roughness=0.25, emission=(1.0, 0.92, 0.96), emission_strength=1.4)
    m["speaker_white"] = make_mat("SpeakerWhite", (0.88, 0.89, 0.91), roughness=0.35)
    m["speaker_led"] = make_mat("SpeakerLED", (0.35, 0.90, 1.0), roughness=0.1, emission=(0.35, 0.90, 1.0), emission_strength=4.5)
    m["candle_wax"] = make_mat("CandleWax", (0.95, 0.92, 0.84), roughness=0.55)
    m["candle_pink"] = make_mat("CandlePink", (0.92, 0.55, 0.68), roughness=0.50)
    m["flame"] = make_mat("Flame", (1.0, 0.82, 0.22), roughness=0.1, emission=(1.0, 0.72, 0.15), emission_strength=10.0)

    # Snacks, Drinks, Plants, Pets
    m["chips_gold"] = make_mat("ChipsGold", (0.95, 0.75, 0.24), roughness=0.7)
    m["cracker"] = make_mat("Cracker", (0.82, 0.60, 0.30), roughness=0.75)
    m["bottle_green"] = make_mat("BottleGreen", (0.16, 0.48, 0.18), roughness=0.15)
    m["tea_red"] = make_mat("TeaRed", (0.58, 0.10, 0.06), roughness=0.12)
    m["whiskey"] = make_mat("Whiskey", (0.78, 0.40, 0.08), roughness=0.12)
    m["ceramic_white"] = make_mat("CeramicWhite", (0.93, 0.92, 0.90), roughness=0.22)
    m["monstera"] = make_mat("MonsteraGreen", (0.18, 0.48, 0.20), roughness=0.55)
    m["pot_cream"] = make_mat("PotCream", (0.88, 0.84, 0.78), roughness=0.65)
    m["cat_fur"] = make_mat("CatTabby", (0.55, 0.42, 0.32), roughness=0.88)
    m["teddy_brown"] = make_mat("TeddyBrown", (0.45, 0.26, 0.15), roughness=0.90)
    m["leopard"] = make_mat("LeopardSlipper", (0.72, 0.52, 0.28), roughness=0.85)
    m["laptop_silver"] = make_mat("LaptopSilver", (0.72, 0.74, 0.78), roughness=0.28, metallic=0.65)
    return m


# ---------------------------------------------------------------------------
# Architecture (Floor, Cutaway Walls, Crown Molding, Windows & Curtains)
# ---------------------------------------------------------------------------
def build_architecture(m):
    # Room bounds: X in [-2.6, 2.6], Y in [-2.6, 2.6], Z in [0, 3.0]
    # Visible floor slab with thickness
    add_box("Floor_Slab", (0.0, 0.0, -0.13), (5.4, 5.4, 0.26), m["slab_edge"], "Architecture", bevel=0.02)
    add_box("Floor_Laminate", (0.0, 0.0, 0.01), (5.2, 5.2, 0.02), m["floor_wood"], "Architecture", bevel=0.005)

    # Back-left wall (X = -2.6, running along Y)
    add_box("Wall_BackLeft", (-2.68, 0.0, 1.5), (0.16, 5.36, 3.0), m["wall_cream"], "Architecture", bevel=0.01)
    # Back-right wall (Y = +2.6, running along X)
    add_box("Wall_BackRight", (0.0, 2.68, 1.5), (5.36, 0.16, 3.0), m["wall_cream"], "Architecture", bevel=0.01)

    # White crown molding & baseboards
    add_box("Crown_BackLeft", (-2.57, 0.0, 2.94), (0.10, 5.28, 0.12), m["molding_white"], "Architecture", bevel=0.01)
    add_box("Crown_BackRight", (0.0, 2.57, 2.94), (5.28, 0.10, 0.12), m["molding_white"], "Architecture", bevel=0.01)
    add_box("Baseboard_BackLeft", (-2.58, 0.0, 0.08), (0.04, 5.20, 0.14), m["molding_white"], "Architecture", bevel=0.005)
    add_box("Baseboard_BackRight", (0.0, 2.58, 0.08), (5.20, 0.04, 0.14), m["molding_white"], "Architecture", bevel=0.005)

    # Built-in cream cabinet panels on back-left wall ends
    add_box("CabinetPanel_Left", (-2.56, -2.22, 1.35), (0.08, 0.72, 2.55), m["wall_cream"], "Architecture", bevel=0.015)
    add_box("CabinetPanel_Corner", (-2.56, 2.18, 1.35), (0.08, 0.80, 2.55), m["wall_cream"], "Architecture", bevel=0.015)

    # Back-left wide pleated white sheer curtains (Y in [-1.8, 1.6])
    add_cylinder("CurtainRod_Left", (-2.50, -0.1, 2.74), 0.02, 3.55, m["rod_wood"], "Architecture", rot=(math.pi / 2, 0, 0))
    n_pleats = 26
    for i in range(n_pleats):
        py = -1.78 + i * (3.40 / (n_pleats - 1))
        px = -2.50 + (0.035 if i % 2 == 0 else -0.015)
        add_box(f"CurtainLeft_Pleat_{i}", (px, py, 1.40), (0.06, 0.11, 2.64), m["curtain_sheer"], "Architecture", bevel=0.02)

    # Back-right window with night sky & glowing city lights (X in [-1.2, 2.2])
    add_box("Window_Frame", (0.50, 2.58, 1.65), (2.90, 0.06, 1.85), m["molding_white"], "Architecture", bevel=0.01)
    add_box("Window_Sky", (0.50, 2.56, 1.65), (2.74, 0.03, 1.70), m["window_sky"], "Architecture", bevel=0.0)
    # Window mullion divider
    add_box("Window_Mullion", (0.50, 2.54, 1.65), (0.06, 0.06, 1.72), m["molding_white"], "Architecture", bevel=0.005)
    # Distant city lights visible through window
    for idx, (cx, cz) in enumerate([(-0.1, 1.25), (0.15, 1.35), (0.40, 1.15), (0.72, 1.42), (0.95, 1.22), (1.15, 1.30), (0.25, 1.05)]):
        add_box(f"CityLight_{idx}", (cx, 2.54, cz), (0.07, 0.02, 0.06), m["city_light"], "Architecture", bevel=0.0)

    # Back-right sheer curtains flanking the window
    add_cylinder("CurtainRod_Right", (0.50, 2.48, 2.74), 0.022, 3.65, m["rod_wood"], "Architecture", rot=(0, math.pi / 2, 0))
    for side, x_start, count in [("L", -1.25, 9), ("R", 1.25, 9)]:
        for i in range(count):
            px = x_start + i * 0.115
            py = 2.48 - (0.035 if i % 2 == 0 else -0.015)
            add_box(f"CurtainRight_{side}_{i}", (px, py, 1.40), (0.10, 0.06, 2.64), m["curtain_sheer"], "Architecture", bevel=0.02)

    # Warm fairy string lights along both curtain rods & vertical edges
    fairy_pts = []
    for i in range(14):
        fairy_pts.append((-1.25 + i * 0.27, 2.43, 2.70))
    for i in range(8):
        fairy_pts.append((-1.28, 2.43, 2.55 - i * 0.28))
        fairy_pts.append((2.28, 2.43, 2.55 - i * 0.28))
        fairy_pts.append((-2.44, -1.80, 2.55 - i * 0.28))
        fairy_pts.append((-2.44, 1.62, 2.55 - i * 0.28))
    for i, pt in enumerate(fairy_pts):
        add_sphere(f"FairyBulb_{i}", pt, 0.024, m["fairy_bulb"], "Lighting", segs=10)


# ---------------------------------------------------------------------------
# Furniture
# ---------------------------------------------------------------------------
def build_olive_sofa_bed(m):
    # Positioned in front of back-left wall, facing +X
    cx, cy = -1.55, -0.25
    # Base & extended ottoman/bed section
    add_box("OliveSofa_Base", (cx, cy, 0.28), (1.05, 2.35, 0.26), m["olive_corduroy"], bevel=0.04)
    add_box("OliveSofa_SeatL", (cx + 0.06, cy - 0.56, 0.44), (0.98, 1.12, 0.16), m["olive_corduroy"], bevel=0.05)
    add_box("OliveSofa_SeatR", (cx + 0.06, cy + 0.56, 0.44), (0.98, 1.12, 0.16), m["olive_corduroy"], bevel=0.05)
    # Backrest
    add_box("OliveSofa_Back", (cx - 0.42, cy, 0.78), (0.28, 2.30, 0.62), m["olive_corduroy"], bevel=0.06)
    # Chunky armrests
    add_box("OliveSofa_ArmL", (cx + 0.02, cy - 1.24, 0.50), (1.05, 0.26, 0.52), m["olive_corduroy"], bevel=0.05)
    add_box("OliveSofa_ArmR", (cx + 0.02, cy + 1.24, 0.50), (1.05, 0.26, 0.52), m["olive_corduroy"], bevel=0.05)
    # Dark wooden legs
    for dx in (-0.42, 0.42):
        for dy in (-1.22, 1.22):
            add_box(f"OliveSofa_Leg_{dx}_{dy}", (cx + dx, cy + dy, 0.08), (0.10, 0.10, 0.16), m["dark_wood"], bevel=0.01)

    # Folded light blue blanket draped over seat
    add_box("BlueBlanket_Top", (cx + 0.12, cy - 0.35, 0.56), (0.68, 0.58, 0.10), m["blanket_blue"], bevel=0.04)
    add_box("BlueBlanket_Drape", (cx + 0.54, cy - 0.35, 0.34), (0.08, 0.56, 0.42), m["blanket_blue"], bevel=0.03)
    # Pastel floral throw blanket
    add_box("FloralThrow_Top", (cx + 0.10, cy + 0.32, 0.55), (0.72, 0.54, 0.08), m["blanket_floral"], bevel=0.035)
    add_box("FloralThrow_Drape", (cx + 0.54, cy + 0.32, 0.34), (0.07, 0.50, 0.40), m["blanket_floral"], bevel=0.03)
    # Grey pillow
    add_box("GreyPillow", (cx - 0.15, cy + 0.80, 0.62), (0.38, 0.52, 0.16), m["pillow_grey"], rot=(0.0, 0.35, -0.15), bevel=0.06)
    # Phone charging on left armrest
    add_box("Phone_Armrest", (cx + 0.20, cy - 1.24, 0.78), (0.16, 0.09, 0.02), m["matte_black"], bevel=0.005)
    add_cable("Phone_Cable", [
        (cx + 0.20, cy - 1.28, 0.77),
        (cx + 0.22, cy - 1.48, 0.45),
        (cx + 0.15, cy - 1.65, 0.05),
    ], 0.012, m["matte_black"])


def build_beige_sofa(m):
    # Positioned in front of back-right wall, facing -Y
    cx, cy = 0.55, 1.72
    add_box("BeigeSofa_Base", (cx, cy, 0.28), (2.25, 0.88, 0.22), m["beige_sofa"], bevel=0.04)
    for i in range(3):
        add_box(f"BeigeSofa_Seat_{i}", (cx - 0.70 + i * 0.70, cy - 0.04, 0.44), (0.68, 0.80, 0.14), m["beige_sofa"], bevel=0.045)
    add_box("BeigeSofa_Back", (cx, cy + 0.36, 0.74), (2.22, 0.22, 0.56), m["beige_sofa"], bevel=0.05)
    add_box("BeigeSofa_ArmL", (cx - 1.16, cy, 0.48), (0.18, 0.88, 0.48), m["beige_sofa"], bevel=0.04)
    add_box("BeigeSofa_ArmR", (cx + 1.16, cy, 0.48), (0.18, 0.88, 0.48), m["beige_sofa"], bevel=0.04)
    for dx in (-1.05, 1.05):
        for dy in (-0.36, 0.36):
            add_cylinder(f"BeigeSofa_Leg_{dx}_{dy}", (cx + dx, cy + dy, 0.09), 0.032, 0.18, m["dark_wood"])

    # Cushions (abstract cream/brown + olive corduroy)
    add_box("BeigeCushion_1", (cx - 0.82, cy + 0.16, 0.68), (0.38, 0.14, 0.38), m["pillow_cream"], rot=(-0.22, 0, 0.12), bevel=0.05)
    add_box("BeigeCushion_1_Spot", (cx - 0.82, cy + 0.08, 0.68), (0.18, 0.03, 0.18), m["pillow_brown"], rot=(-0.22, 0, 0.12), bevel=0.01)
    add_box("BeigeCushion_2", (cx - 0.42, cy + 0.16, 0.68), (0.38, 0.14, 0.38), m["pillow_brown"], rot=(-0.22, 0, -0.08), bevel=0.05)
    add_box("BeigeCushion_Olive", (cx + 0.12, cy + 0.14, 0.64), (0.50, 0.16, 0.32), m["olive_corduroy"], rot=(-0.25, 0, 0), bevel=0.05)

    # Small brown teddy bear plush sitting on right side
    tx, ty = cx + 0.72, cy + 0.02
    add_sphere("Teddy_Body", (tx, ty, 0.60), 0.11, m["teddy_brown"], "Decor", scale=(1.0, 0.9, 1.15))
    add_sphere("Teddy_Head", (tx, ty, 0.76), 0.085, m["teddy_brown"], "Decor")
    add_sphere("Teddy_EarL", (tx - 0.07, ty, 0.83), 0.032, m["teddy_brown"], "Decor")
    add_sphere("Teddy_EarR", (tx + 0.07, ty, 0.83), 0.032, m["teddy_brown"], "Decor")

    # Curled-up tabby cat sleeping on the beige sofa
    kx, ky = cx - 0.72, cy - 0.08
    add_sphere("Cat_Body", (kx, ky, 0.56), 0.16, m["cat_fur"], "Decor", scale=(1.25, 0.95, 0.62))
    add_sphere("Cat_Head", (kx - 0.14, ky - 0.06, 0.61), 0.09, m["cat_fur"], "Decor")
    add_sphere("Cat_EarL", (kx - 0.19, ky - 0.03, 0.69), 0.028, m["cat_fur"], "Decor")
    add_sphere("Cat_EarR", (kx - 0.11, ky - 0.10, 0.69), 0.028, m["cat_fur"], "Decor")


def build_rug_and_coffee_table(m):
    # Large vintage Persian-style rug
    add_box("Rug_Base", (0.15, -0.35, 0.025), (2.75, 2.15, 0.014), m["rug_cream"], "Decor", bevel=0.004)
    add_box("Rug_Border", (0.15, -0.35, 0.029), (2.52, 1.92, 0.010), m["rug_border"], "Decor", bevel=0.002)
    add_box("Rug_Center", (0.15, -0.35, 0.033), (2.22, 1.62, 0.008), m["rug_red"], "Decor", bevel=0.002)

    # Low wooden coffee table
    tx, ty = 0.05, -0.25
    add_box("CoffeeTable_Top", (tx, ty, 0.42), (1.12, 0.68, 0.06), m["walnut"], bevel=0.015)
    for dx in (-0.46, 0.46):
        for dy in (-0.25, 0.25):
            add_cylinder(f"CoffeeTable_Leg_{dx}_{dy}", (tx + dx, ty + dy, 0.20), 0.028, 0.40, m["walnut"])

    # Bowl of potato chips
    add_cylinder("Chips_Bowl", (tx - 0.26, ty + 0.08, 0.49), 0.13, 0.08, m["ceramic_white"], "Decor")
    add_sphere("Chips_Mound", (tx - 0.26, ty + 0.08, 0.53), 0.11, m["chips_gold"], "Decor", scale=(1.0, 1.0, 0.55))
    # Plate of crackers
    add_cylinder("Crackers_Plate", (tx + 0.12, ty - 0.04, 0.46), 0.13, 0.02, m["ceramic_white"], "Decor")
    for k in range(5):
        a = k * 1.25
        add_cylinder(f"Cracker_{k}", (tx + 0.12 + math.cos(a) * 0.05, ty - 0.04 + math.sin(a) * 0.05, 0.48), 0.035, 0.012, m["cracker"], "Decor")
    # Green glass bottle
    add_cylinder("GreenBottle_Body", (tx + 0.14, ty + 0.18, 0.56), 0.042, 0.20, m["bottle_green"], "Decor")
    add_cylinder("GreenBottle_Neck", (tx + 0.14, ty + 0.18, 0.70), 0.016, 0.10, m["bottle_green"], "Decor")
    # Two Turkish tulip tea glasses on saucers
    for idx, (gx, gy) in enumerate([(tx - 0.08, ty - 0.18), (tx + 0.36, ty + 0.08)]):
        add_cylinder(f"TeaSaucer_{idx}", (gx, gy, 0.46), 0.055, 0.012, m["ceramic_white"], "Decor")
        add_cylinder(f"TeaGlass_{idx}", (gx, gy, 0.51), 0.028, 0.09, m["tea_red"], "Decor")
    # TV remote
    add_box("TV_Remote", (tx - 0.36, ty - 0.16, 0.465), (0.20, 0.055, 0.022), m["matte_black"], "Decor", rot=(0, 0, 0.25), bevel=0.005)

    # Leopard slippers, cream slides & patterned floor cushion
    add_box("LeopardSlipper_L", (-0.52, -0.95, 0.06), (0.22, 0.10, 0.05), m["leopard"], "Decor", rot=(0, 0, 0.35), bevel=0.02)
    add_box("LeopardSlipper_R", (-0.36, -1.06, 0.06), (0.22, 0.10, 0.05), m["leopard"], "Decor", rot=(0, 0, 0.20), bevel=0.02)
    add_box("CreamSlide_L", (-0.75, -1.25, 0.05), (0.22, 0.10, 0.04), m["pillow_cream"], "Decor", rot=(0, 0, -0.45), bevel=0.018)
    add_box("CreamSlide_R", (-0.58, -1.38, 0.05), (0.22, 0.10, 0.04), m["pillow_cream"], "Decor", rot=(0, 0, -0.25), bevel=0.018)
    add_box("FloorCushion", (0.72, -0.82, 0.11), (0.56, 0.52, 0.16), m["pillow_brown"], "Decor", rot=(0, 0, 0.18), bevel=0.06)


def build_tv_unit_inward(m):
    # Front-right side, placed along X = +1.75, facing INWARD (-X) toward the sofas & rug!
    tx, ty = 1.78, -0.15
    add_box("TVUnit_Body", (tx, ty, 0.36), (0.52, 2.35, 0.42), m["walnut"], bevel=0.02)
    for dx in (-0.20, 0.20):
        for dy in (-1.05, 1.05):
            add_cylinder(f"TVUnit_Leg_{dx}_{dy}", (tx + dx, ty + dy, 0.08), 0.025, 0.16, m["dark_wood"])

    # Large flat-screen TV facing INWARD (-X) so viewer sees sleek matte-black back + cables!
    add_box("TV_Chassis", (tx - 0.02, ty - 0.10, 1.04), (0.055, 1.32, 0.78), m["matte_black"], bevel=0.01)
    # Glowing screen face on the -X side (facing into the room!)
    add_box("TV_ScreenFace", (tx - 0.052, ty - 0.10, 1.04), (0.012, 1.24, 0.70), m["tv_screen"], bevel=0.002)
    # Slim metal V-legs
    add_box("TV_StandL", (tx - 0.02, ty - 0.52, 0.62), (0.22, 0.03, 0.10), m["matte_black"], bevel=0.005)
    add_box("TV_StandR", (tx - 0.02, ty + 0.32, 0.62), (0.22, 0.03, 0.10), m["matte_black"], bevel=0.005)

    # Tangle of rear black cables visible on the +X back of the TV
    add_cable("TV_Cable_1", [(tx + 0.02, ty - 0.25, 0.90), (tx + 0.14, ty - 0.32, 0.60), (tx + 0.24, ty - 0.15, 0.32)], 0.012, m["matte_black"])
    add_cable("TV_Cable_2", [(tx + 0.02, ty + 0.08, 0.88), (tx + 0.18, ty + 0.22, 0.52), (tx + 0.25, ty + 0.05, 0.28)], 0.012, m["matte_black"])

    # Red mushroom-shaped night lamp with white polka dots glowing warm pink!
    mx, my = tx - 0.02, ty + 0.85
    add_cylinder("Mushroom_Stem", (mx, my, 0.67), 0.085, 0.20, m["mushroom_stem"], "Lighting")
    add_sphere("Mushroom_Cap", (mx, my, 0.80), 0.19, m["mushroom_red"], "Lighting", scale=(1.0, 1.0, 0.65))
    for ang in range(0, 360, 60):
        rad = math.radians(ang)
        add_sphere(f"Mushroom_Dot_{ang}", (mx + math.cos(rad) * 0.16, my + math.sin(rad) * 0.16, 0.83), 0.028, m["white_dot"], "Lighting", segs=10)

    # Small white smart speaker with glowing cyan LED ring
    sx, sy = tx - 0.04, ty - 0.95
    add_cylinder("SmartSpeaker_Body", (sx, sy, 0.65), 0.075, 0.16, m["speaker_white"], "Decor")
    add_cylinder("SmartSpeaker_LED", (sx, sy, 0.732), 0.072, 0.010, m["speaker_led"], "Lighting")

    # Two glowing candles on TV unit
    for idx, (cx, cy, h, cmat) in enumerate([
        (tx - 0.02, ty - 0.76, 0.11, m["candle_wax"]),
        (tx - 0.02, ty + 0.60, 0.09, m["candle_pink"]),
    ]):
        add_cylinder(f"Candle_{idx}", (cx, cy, 0.57 + h / 2), 0.036, h, cmat, "Decor")
        add_sphere(f"CandleFlame_{idx}", (cx, cy, 0.57 + h + 0.03), 0.018, m["flame"], "Lighting", scale=(0.8, 0.8, 1.6), segs=10)


def build_folding_desk_and_plants(m):
    # Front-left corner black folding desk
    dx, dy = -1.78, -2.02
    add_box("FoldingDesk_Top", (dx, dy, 0.62), (0.64, 0.48, 0.035), m["matte_black"], bevel=0.008)
    for sy in (-0.18, 0.18):
        add_box(f"DeskLegA_{sy}", (dx, dy + sy, 0.31), (0.025, 0.025, 0.72), m["matte_black"], rot=(0, 0.42, 0), bevel=0.003)
        add_box(f"DeskLegB_{sy}", (dx, dy + sy, 0.31), (0.025, 0.025, 0.72), m["matte_black"], rot=(0, -0.42, 0), bevel=0.003)

    # Glass of whiskey, spool of thread, closed laptop + charger
    add_cylinder("Whiskey_Glass", (dx - 0.18, dy + 0.10, 0.69), 0.038, 0.09, m["whiskey"], "Decor")
    add_cylinder("Thread_Spool", (dx - 0.05, dy - 0.12, 0.675), 0.026, 0.07, m["blanket_floral"], "Decor")
    add_box("Laptop_Closed", (dx + 0.10, dy + 0.02, 0.655), (0.28, 0.20, 0.025), m["laptop_silver"], "Decor", rot=(0, 0, -0.18), bevel=0.005)

    # Potted Monstera plant in the back corner (between the two sofas)
    px, py = -1.48, 1.85
    add_cylinder("Monstera_Pot", (px, py, 0.20), 0.18, 0.36, m["pot_cream"], "Decor")
    for i in range(7):
        ang = i * (2 * math.pi / 7)
        r = 0.24 if i % 2 == 0 else 0.16
        z = 0.62 + (i % 3) * 0.14
        add_sphere(f"Monstera_Leaf_{i}", (px + math.cos(ang) * r, py + math.sin(ang) * r, z), 0.18, m["monstera"], "Decor", scale=(1.1, 0.85, 0.22))


def build_pendant_lights(m):
    # Copper round ceiling plate + 4 amber glass globe pendant lights
    cx, cy = -0.75, 1.15
    add_cylinder("Pendant_Plate", (cx, cy, 2.86), 0.28, 0.04, m["copper"], "Lighting")
    globes = [
        (cx - 0.15, cy - 0.12, 2.08),
        (cx + 0.14, cy + 0.10, 2.26),
        (cx + 0.16, cy - 0.14, 1.98),
        (cx - 0.04, cy + 0.14, 1.82),
    ]
    for i, (gx, gy, gz) in enumerate(globes):
        cord_len = 2.84 - gz
        add_cylinder(f"Pendant_Cord_{i}", (gx, gy, gz + cord_len / 2), 0.008, cord_len, m["copper"], "Lighting", verts=10)
        add_sphere(f"Pendant_Globe_{i}", (gx, gy, gz), 0.135, m["amber_bulb"], "Lighting", segs=18)


# ---------------------------------------------------------------------------
# Lighting & Isometric Camera
# ---------------------------------------------------------------------------
def setup_lighting_and_camera():
    scene = bpy.context.scene

    # Dark evening world background
    world = bpy.data.worlds.new("MuratWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.025, 0.028, 0.042, 1.0)
    bg.inputs["Strength"].default_value = 0.65

    def add_point(name, loc, color, energy, radius=0.25):
        ldata = bpy.data.lights.new(name=name, type="POINT")
        ldata.color = color
        ldata.energy = energy
        ldata.shadow_soft_size = radius
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.location = loc
        bpy.context.scene.collection.objects.link(lobj)
        link_to(lobj, "Lighting")

    # Warm golden pendant chandelier light
    add_point("Light_Pendants", (-0.75, 1.15, 1.95), (1.0, 0.74, 0.35), 140.0, radius=0.45)
    # Pink mushroom night lamp glow
    add_point("Light_Mushroom", (1.76, 0.70, 0.92), (1.0, 0.28, 0.62), 55.0, radius=0.22)
    # Cool blue inward-facing TV screen light spilling onto rug & beige sofa
    add_point("Light_TV_Glow", (1.10, -0.20, 0.88), (0.30, 0.72, 1.0), 85.0, radius=0.25)
    # Soft warm fill for cozy evening readability
    add_point("Light_WarmFill", (-0.2, -1.6, 2.6), (1.0, 0.84, 0.65), 45.0, radius=0.8)

    # Strict 2:1 Isometric Orthographic Camera
    cam_data = bpy.data.cameras.new(name="IsoCamera")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 9.6
    cam_obj = bpy.data.objects.new("IsoCamera", cam_data)
    cam_obj.location = (10.0, -10.0, 8.6)
    direction = Vector((0.0, 0.0, 1.15)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(cam_obj)
    link_to(cam_obj, "Camera")
    scene.camera = cam_obj


def configure_render(width, height, samples):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    # Auto-detect GPU if running on Google Colab!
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
    scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"


def main():
    args = parse_args()
    os.makedirs(args.out_dir, exist_ok=True)

    clear_scene()
    m = create_materials()
    build_architecture(m)
    build_olive_sofa_bed(m)
    build_beige_sofa(m)
    build_rug_and_coffee_table(m)
    build_tv_unit_inward(m)
    build_folding_desk_and_plants(m)
    build_pendant_lights(m)
    setup_lighting_and_camera()
    configure_render(args.width, args.height, args.samples)

    # Save .blend
    blend_path = os.path.join(args.out_dir, "muratin_evi.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"[OK] Saved {blend_path}")

    # Export .glb (glTF 2.0 binary)
    glb_path = os.path.join(args.out_dir, "muratin_evi.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        export_materials="EXPORT",
        export_lights=True,
        export_cameras=True,
    )
    print(f"[OK] Exported {glb_path}")

    # Optional Cycles PNG preview
    if args.render:
        png_path = os.path.join(args.out_dir, "muratin_evi_render.png")
        bpy.context.scene.render.filepath = png_path
        bpy.ops.render.render(write_still=True)
        print(f"[OK] Rendered {png_path}")


if __name__ == "__main__":
    main()
