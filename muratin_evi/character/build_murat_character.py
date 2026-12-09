"""
Build a watertight, full-color textured 3D character mesh (murat_character.glb)
from matched Front & Back studio A-pose renders using anatomical per-span
ellipsoidal volumetric reconstruction + dual-side UV projection in Blender 4.x.

Run headless:
  blender --background --python build_murat_character.py
"""

import math
import os
from collections import deque
import numpy as np
import bpy
import bmesh

CHAR_DIR = os.path.dirname(os.path.abspath(__file__))
FRONT_PATH = os.path.join(CHAR_DIR, "murat_front.jpg")
BACK_PATH = os.path.join(CHAR_DIR, "murat_back.jpg")
OUT_GLB = os.path.join(CHAR_DIR, "murat_character.glb")

TARGET_HEIGHT_M = 1.76
GRID_W = 150
GRID_H = 200


def load_image_numpy(path, gw, gh):
    """Load image via Blender API and resize to (gh, gw, 3) float32 in [0, 1], row 0 = top."""
    img = bpy.data.images.load(path)
    img_copy = img.copy()
    img_copy.scale(gw, gh)
    arr = np.empty(gw * gh * 4, dtype=np.float32)
    img_copy.pixels.foreach_get(arr)
    arr = arr.reshape((gh, gw, 4))[:, :, :3]
    arr = np.flipud(arr)  # row 0 = top of head, row gh-1 = bottom of feet
    bpy.data.images.remove(img_copy)
    return arr, img


def segment_foreground(rgb):
    """Border + between-legs flood-fill segmentation so legs separate cleanly and sneakers stay solid."""
    h, w, _ = rgb.shape
    bg = np.median(
        np.concatenate([rgb[:8, :8].reshape(-1, 3), rgb[:8, -8:].reshape(-1, 3)], axis=0),
        axis=0,
    )
    diff = np.linalg.norm(rgb - bg[None, None, :], axis=-1)
    chroma = rgb.max(axis=-1) - rgb.min(axis=-1)
    luma = rgb.mean(axis=-1)
    # Studio background is neutral grey close to corner bg (slightly softer threshold near floor shadow)
    yy = np.arange(h)[:, None]
    thresh = np.where(yy > int(h * 0.86), 0.145, 0.095)
    is_bg_candidate = (diff < thresh) & (chroma < 0.045)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    def seed(sy, sx):
        if 0 <= sy < h and 0 <= sx < w and not visited[sy, sx] and is_bg_candidate[sy, sx]:
            visited[sy, sx] = True
            q.append((sy, sx))

    for x in range(w):
        seed(0, x)
        seed(h - 1, x)
    for y in range(h):
        seed(y, 0)
        seed(y, w - 1)

    # Also seed bright neutral studio grey in between-legs gap (including ankle height) & armpit gaps
    for (x0f, x1f, y0f, y1f) in [
        (0.44, 0.56, 0.56, 0.96),  # between legs & ankles
        (0.30, 0.39, 0.34, 0.44),  # right armpit/bag gap
        (0.61, 0.69, 0.34, 0.44),  # left armpit gap
    ]:
        for y in range(int(h * y0f), int(h * y1f)):
            for x in range(int(w * x0f), int(w * x1f)):
                if diff[y, x] < 0.14 and chroma[y, x] < 0.045 and luma[y, x] > 0.78:
                    seed(y, x)

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_candidate[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    fg = ~visited
    # Keep only the largest connected foreground component (eliminates any floating floor-shadow islands!)
    comp_vis = np.zeros((h, w), dtype=bool)
    best_comp = []
    for y in range(h):
        for x in range(w):
            if fg[y, x] and not comp_vis[y, x]:
                comp = []
                cq = deque([(y, x)])
                comp_vis[y, x] = True
                while cq:
                    ry, rx = cq.popleft()
                    comp.append((ry, rx))
                    for ny, nx in ((ry - 1, rx), (ry + 1, rx), (ry, rx - 1), (ry, rx + 1)):
                        if 0 <= ny < h and 0 <= nx < w and fg[ny, nx] and not comp_vis[ny, nx]:
                            comp_vis[ny, nx] = True
                            cq.append((ny, nx))
                if len(comp) > len(best_comp):
                    best_comp = comp
    clean_fg = np.zeros((h, w), dtype=bool)
    for ry, rx in best_comp:
        clean_fg[ry, rx] = True
    return clean_fg


def smooth_2d(field, mask, iters=5):
    """Smooth interior depth values while keeping boundary at 0."""
    out = field.copy()
    for _ in range(iters):
        p = np.pad(out, 1, mode="edge")
        avg = (
            p[1:-1, 1:-1] * 4.0
            + p[:-2, 1:-1]
            + p[2:, 1:-1]
            + p[1:-1, :-2]
            + p[1:-1, 2:]
        ) / 8.0
        out = np.where(mask, avg, 0.0)
    return out


def compute_anatomical_depth(fg, px_to_m):
    """
    Compute realistic front (+Y in Blender -> +Z in glTF) and back depth profiles
    using per-horizontal-span elliptical cross-sections (head, neck, chest, arms, legs, shoes).
    """
    h, w = fg.shape
    ys, xs = np.where(fg)
    y_min, y_max = int(ys.min()), int(ys.max())
    body_h = max(1, y_max - y_min)

    depth_front = np.zeros((h, w), dtype=np.float32)
    depth_back = np.zeros((h, w), dtype=np.float32)

    for y in range(y_min, y_max + 1):
        rel_y = (y - y_min) / body_h  # 0.0 = top of head, 1.0 = soles of sneakers
        row = fg[y]
        # Find contiguous foreground spans on this horizontal row
        x = 0
        while x < w:
            if not row[x]:
                x += 1
                continue
            x0 = x
            while x < w and row[x]:
                x += 1
            x1 = x - 1
            span_w = x1 - x0 + 1
            if span_w < 2:
                continue
            center = 0.5 * (x0 + x1)
            half_w = 0.5 * span_w
            half_w_m = half_w * px_to_m

            # Anatomical depth-to-width ratios by vertical body region
            if rel_y < 0.145:
                # Head: full rounded cranium + slight facial forward projection
                ratio_f, ratio_b = 0.92, 0.86
                max_d = 0.125
            elif rel_y < 0.195:
                # Neck: cylindrical
                ratio_f, ratio_b = 0.85, 0.85
                max_d = 0.085
            elif rel_y < 0.54:
                # Upper torso vs arms (arms are narrower spans!)
                if half_w_m < 0.085:
                    # Arms / forearms / hands -> cylindrical!
                    ratio_f, ratio_b = 0.88, 0.88
                    max_d = 0.075
                else:
                    # Chest / tummy / shoulders -> natural anatomical torso oval
                    ratio_f = 0.58 + 0.08 * math.sin((rel_y - 0.195) / 0.345 * math.pi)
                    ratio_b = 0.52
                    max_d = 0.165
            elif rel_y < 0.925:
                # Hips, thighs & calves
                if half_w_m < 0.115:
                    # Individual legs -> cylindrical
                    ratio_f, ratio_b = 0.85, 0.85
                    max_d = 0.105
                else:
                    # Pelvis / upper hip bridge
                    ratio_f, ratio_b = 0.62, 0.65
                    max_d = 0.145
            else:
                # Sneakers! Project forward toward front (+Z) like real shoes!
                ratio_f, ratio_b = 1.45, 0.72
                max_d = 0.145

            xs_span = np.arange(x0, x1 + 1, dtype=np.float32)
            t = np.clip((xs_span - center) / max(1.0, half_w), -1.0, 1.0)
            ellip = np.sqrt(np.maximum(0.0, 1.0 - t * t))
            df = np.minimum(half_w_m * ratio_f, max_d) * ellip
            db = np.minimum(half_w_m * ratio_b, max_d) * ellip
            depth_front[y, x0:x1 + 1] = df
            depth_back[y, x0:x1 + 1] = db

    depth_front = smooth_2d(depth_front, fg, iters=7)
    depth_back = smooth_2d(depth_back, fg, iters=7)
    return depth_front, depth_back, y_min, y_max, int(xs.min()), int(xs.max())


def make_textured_mat(name, img):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.74
    bsdf.inputs["Specular IOR Level"].default_value = 0.25 if "Specular IOR Level" in bsdf.inputs else 0.25
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "EXTEND"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    img.pack()
    return mat


def build_character():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    front_rgb, front_img = load_image_numpy(FRONT_PATH, GRID_W, GRID_H)
    back_rgb, back_img = load_image_numpy(BACK_PATH, GRID_W, GRID_H)

    fg_front = segment_foreground(front_rgb)
    fg_back = segment_foreground(back_rgb)

    # Bounding boxes for exact back-to-front UV alignment!
    fy, fx = np.where(fg_front)
    by, bx = np.where(fg_back)
    fy0, fy1, fx0, fx1 = int(fy.min()), int(fy.max()), int(fx.min()), int(fx.max())
    by0, by1, bx0, bx1 = int(by.min()), int(by.max()), int(bx.min()), int(bx.max())

    body_h_px = max(1, fy1 - fy0)
    px_to_m = TARGET_HEIGHT_M / body_h_px
    x_center_px = 0.5 * (fx0 + fx1)

    depth_f, depth_b, _, _, _, _ = compute_anatomical_depth(fg_front, px_to_m)

    # Detect boundary pixels of foreground silhouette
    pad = np.pad(fg_front, 1, mode="constant", constant_values=False)
    interior = fg_front & pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:]
    boundary = fg_front & (~interior)

    # Build watertight bmesh (in Blender coordinates: X = right, Y = depth (-Y faces camera/front), Z = height up!)
    mesh = bpy.data.meshes.new("Murat_Mesh")
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()

    front_verts = {}
    back_verts = {}

    for y in range(GRID_H):
        for x in range(GRID_W):
            if not fg_front[y, x]:
                continue
            mx = (x - x_center_px) * px_to_m
            mz = (fy1 - y) * px_to_m  # soles at Z = 0.0, top of head at Z = 1.76m
            if boundary[y, x]:
                # Shared seam vertex at Y = 0 so front & back weld cleanly with zero gap!
                v = bm.verts.new((mx, 0.0, mz))
                front_verts[(y, x)] = v
                back_verts[(y, x)] = v
            else:
                vf = bm.verts.new((mx, -float(depth_f[y, x]), mz))  # -Y is front in Blender (+Z in glTF!)
                vb = bm.verts.new((mx, +float(depth_b[y, x]), mz))  # +Y is back in Blender (-Z in glTF!)
                front_verts[(y, x)] = vf
                back_verts[(y, x)] = vb

    def uv_front(y, x):
        return (x / (GRID_W - 1), 1.0 - (y / (GRID_H - 1)))

    def uv_back(y, x):
        # Map front pixel (y, x) into back image's aligned bounding box (horizontally mirrored!)
        rel_y = (y - fy0) / max(1.0, (fy1 - fy0))
        rel_x = (x - fx0) / max(1.0, (fx1 - fx0))
        bx_m = bx0 + (1.0 - rel_x) * (bx1 - bx0)
        by_m = by0 + rel_y * (by1 - by0)
        return (bx_m / (GRID_W - 1), 1.0 - (by_m / (GRID_H - 1)))

    def add_tri(verts_dict, uv_fn, p0, p1, p2, mat_idx, flip=False):
        v0, v1, v2 = verts_dict[p0], verts_dict[p1], verts_dict[p2]
        if v0 == v1 or v1 == v2 or v2 == v0:
            return
        pts = (p0, p2, p1) if flip else (p0, p1, p2)
        vs = (v0, v2, v1) if flip else (v0, v1, v2)
        try:
            f = bm.faces.new(vs)
            f.material_index = mat_idx
            for loop, p in zip(f.loops, pts):
                loop[uv_layer].uv = uv_fn(p[0], p[1])
        except ValueError:
            pass

    # Triangulate every 2x2 cell where 3 or 4 corners are in foreground
    for y in range(GRID_H - 1):
        for x in range(GRID_W - 1):
            pts = [(y, x), (y, x + 1), (y + 1, x + 1), (y + 1, x)]
            present = [p for p in pts if p in front_verts]
            if len(present) == 4:
                # Front surface (material 0)
                add_tri(front_verts, uv_front, pts[0], pts[2], pts[1], 0, flip=False)
                add_tri(front_verts, uv_front, pts[0], pts[3], pts[2], 0, flip=False)
                # Back surface (material 1)
                add_tri(back_verts, uv_back, pts[0], pts[2], pts[1], 1, flip=True)
                add_tri(back_verts, uv_back, pts[0], pts[3], pts[2], 1, flip=True)
            elif len(present) == 3:
                add_tri(front_verts, uv_front, present[0], present[2], present[1], 0, flip=False)
                add_tri(back_verts, uv_back, present[0], present[2], present[1], 1, flip=True)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("Murat_Character", mesh)
    bpy.context.scene.collection.objects.link(obj)
    for poly in obj.data.polygons:
        poly.use_smooth = True

    # Gentle Smooth modifier to eliminate any pixel stair-stepping on the volumetric silhouette
    sm = obj.modifiers.new("Smooth", type="SMOOTH")
    sm.factor = 0.45
    sm.iterations = 3
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=sm.name)

    mat_front = make_textured_mat("Murat_FrontMat", front_img)
    mat_back = make_textured_mat("Murat_BackMat", back_img)
    obj.data.materials.append(mat_front)
    obj.data.materials.append(mat_back)

    # 1. Export standing murat_character.glb
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_materials="EXPORT",
    )
    print(f"[OK] Exported {OUT_GLB} ({os.path.getsize(OUT_GLB)/1024:.1f} KB, verts={len(obj.data.vertices)}, faces={len(obj.data.polygons)})")

    # 2. Deform smoothly into a natural relaxed SEATED pose and export murat_sitting.glb!
    # In Blender coords: X = width, -Y = forward (toward front/TV), Z = height (0.0 = soles, 1.76 = head)
    hip_z = 0.86    # hip bend height
    knee_z = 0.48   # knee bend height
    seat_h = 0.50   # beige sofa seat cushion top height in muratin_evi_pov.glb!
    thigh_len = hip_z - knee_z  # ~0.38m forward thigh reach

    bm_sit = bmesh.new()
    bm_sit.from_mesh(obj.data)
    for v in bm_sit.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        if z >= hip_z:
            # Upper body: slight relaxed lean back (+Y) and drop down to sofa seat height
            dz = z - hip_z
            new_z = seat_h + dz * 0.98
            new_y = y + dz * 0.10  # relaxed lean against backrest
            # Relax arms slightly inward & forward toward lap
            if abs(x) > 0.24 and z < 1.38:
                arm_t = min(1.0, (1.38 - z) / 0.52)
                x *= (1.0 - 0.16 * arm_t)
                new_y -= 0.14 * arm_t
            v.co = (x, new_y, new_z)
        elif z >= knee_z:
            # Thighs: smoothly rotate ~85 deg forward (-Y) resting horizontally on the sofa seat
            t = (hip_z - z) / max(1e-4, thigh_len)  # 0 at hip -> 1 at knee
            smooth_t = t * t * (3.0 - 2.0 * t)
            # Local front/back thickness y rotates into vertical thickness
            new_y = -t * thigh_len + y * (1.0 - 0.55 * smooth_t)
            new_z = seat_h - 0.04 * t + (-y) * 0.45 * smooth_t
            v.co = (x, new_y, new_z)
        else:
            # Shins & sneakers: hang vertically down from knees to floor (Z = 0.0)
            t_shin = z / max(1e-4, knee_z)  # 1 at knee -> 0 at soles
            new_y = -thigh_len - 0.04 + y * 0.88 - (1.0 - t_shin) * 0.04
            new_z = t_shin * (seat_h - 0.04)
            v.co = (x, new_y, max(0.0, new_z))
    bmesh.ops.recalc_face_normals(bm_sit, faces=bm_sit.faces)
    bm_sit.to_mesh(obj.data)
    bm_sit.free()

    # Gentle smoothing pass so hip & knee bends look organic
    sm2 = obj.modifiers.new("SmoothSit", type="SMOOTH")
    sm2.factor = 0.35
    sm2.iterations = 2
    bpy.ops.object.modifier_apply(modifier=sm2.name)

    sit_glb = os.path.join(CHAR_DIR, "murat_sitting.glb")
    bpy.ops.export_scene.gltf(
        filepath=sit_glb,
        export_format="GLB",
        export_materials="EXPORT",
    )
    print(f"[OK] Exported {sit_glb} ({os.path.getsize(sit_glb)/1024:.1f} KB)")


if __name__ == "__main__":
    build_character()
