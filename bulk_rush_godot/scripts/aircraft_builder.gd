class_name AircraftBuilder
extends RefCounted

# Builds the full Konsept A 3D Sunlit Diorama World!
# Coordinate layout (Matches Konsept A 3/4 diagonal cutaway 1-to-1):
#   X: Along fuselage length (-X = BAY 13 / rear, 0 = BAY 12 / mid, +X = BAY 11 / front & nose)
#   Y: Vertical height (0 = hold floor, +hold_h = hold ceiling, negative = apron tarmac below belly)
#   Z: Across fuselage (-Z = far curved wall with BAY stencils & 5cm laser, +Z = cutaway & cargo door + belt loader)

static func build_diorama(parent: Node3D, ac: Dictionary, cpt: String) -> Dictionary:
	for c in parent.get_children():
		c.queue_free()

	var is_cpt5 := (cpt == "CPT5")
	var hold_len: float = 3.60 if is_cpt5 else float(ac["depth"])
	var hold_w: float = 1.92 if is_cpt5 else float(ac["width"])
	var hold_h: float = 1.04 if is_cpt5 else float(ac["height"])
	var door_w: float = float(ac.get("cpt5_door_w", 0.95)) if is_cpt5 else float(ac["door_w"])
	var door_h: float = float(ac.get("cpt5_door_h", 0.77)) if is_cpt5 else float(ac["door_h"])
	var door_center_x: float = hold_len * 0.20  # Door opens near BAY 11/12 just like Konsept A!

	var half_l := hold_len * 0.5
	var half_w := hold_w * 0.5
	var apron_y := -0.82 # Belly cargo deck sits ~82 cm above the sunlit tarmac apron!

	var refs := {
		"hold_len": hold_len,
		"hold_w": hold_w,
		"hold_h": hold_h,
		"door_w": door_w,
		"door_h": door_h,
		"door_x": door_center_x,
		"apron_y": apron_y,
		"belt_stage_pos": Vector3(door_center_x - 0.40, 0.08, half_w + 0.96),
		"belt_mat": null,
		"nets": [],
		"heat_tiles": [],
		"workers": [],
		"dgr_ring": null,
		"fuselage_root": null
	}

	# =====================================================================
	# 1. SUNLIT AIRPORT APRON TARMAC + PAINTED STAND MARKINGS
	# =====================================================================
	var tarmac := MeshInstance3D.new()
	var tm := PlaneMesh.new()
	tm.size = Vector2(36.0, 36.0)
	tarmac.mesh = tm
	tarmac.position = Vector3(0, apron_y, 0)
	var tmat := StandardMaterial3D.new()
	tmat.albedo_texture = MeshFactory.get_tarmac_texture()
	tmat.uv1_scale = Vector3(8.0, 8.0, 1.0)
	tmat.roughness = 0.98
	tmat.metallic = 0.0
	tarmac.material_override = tmat
	parent.add_child(tarmac)

	# Painted Yellow Taxiway & Stand Lines on Apron
	var yel_line_mat := MeshFactory.make_mat(Color(0.96, 0.76, 0.14), 0.75, 0.0)
	var lines := [
		[Vector3(0.0, apron_y + 0.008, -3.4), Vector3(22.0, 0.01, 0.14), 0.0],
		[Vector3(0.0, apron_y + 0.008, -3.65), Vector3(22.0, 0.01, 0.08), 0.0],
		[Vector3(0.0, apron_y + 0.008, 4.15), Vector3(14.0, 0.01, 0.12), 0.0],
		[Vector3(half_l + 1.65, apron_y + 0.008, 0.0), Vector3(0.14, 0.01, 10.0), 0.0],
		[Vector3(-half_l - 1.4, apron_y + 0.008, 2.3), Vector3(0.10, 0.01, 4.2), 0.35]
	]
	for ld in lines:
		var lm := MeshInstance3D.new()
		lm.mesh = BoxMesh.new()
		(lm.mesh as BoxMesh).size = ld[1]
		lm.position = ld[0]
		lm.rotation.y = ld[2]
		lm.material_override = yel_line_mat
		parent.add_child(lm)

	# Cute Orange Apron Safety Cones
	var cone_c := CylinderMesh.new()
	cone_c.top_radius = 0.025; cone_c.bottom_radius = 0.11; cone_c.height = 0.34; cone_c.radial_segments = 10
	var cone_mat := MeshFactory.make_mat(Color(1.0, 0.42, 0.06), 0.4, 0.0)
	for cp in [Vector3(half_l + 1.25, apron_y + 0.17, 2.2), Vector3(-half_l - 0.8, apron_y + 0.17, 3.1)]:
		var cn := MeshInstance3D.new()
		cn.mesh = cone_c
		cn.position = cp
		cn.material_override = cone_mat
		parent.add_child(cn)

	# =====================================================================
	# 2. AIRCRAFT FUSELAGE ROOT (Tilts gently during Tail-Tipping Crisis!)
	# =====================================================================
	var fuse := Node3D.new()
	fuse.name = "FuselageRoot"
	parent.add_child(fuse)
	refs["fuselage_root"] = fuse

	var fuse_mat := MeshFactory.make_mat(ac["fuselage_color"], 0.24, 0.10)
	var accent_mat := MeshFactory.make_mat(ac["accent_color"], 0.28, 0.15)
	var wall_mat := MeshFactory.make_mat(ac["wall_color"], 0.48, 0.06)
	var rib_mat := MeshFactory.make_mat(ac["rib_color"], 0.40, 0.32)
	var win_mat := MeshFactory.make_mat(Color(0.14, 0.20, 0.28), 0.12, 0.5)
	var metal_mat := MeshFactory.make_mat(Color(0.70, 0.74, 0.79), 0.28, 0.65)
	var tire_mat := MeshFactory.make_mat(Color(0.13, 0.14, 0.16), 0.85, 0.0)

	# ---- BRUSHED ALUMINUM HOLD FLOOR ----
	var flr := MeshInstance3D.new()
	flr.mesh = BoxMesh.new()
	(flr.mesh as BoxMesh).size = Vector3(hold_len + 0.08, 0.12, hold_w + 0.08)
	flr.position = Vector3(0, -0.06, 0)
	var fmat := StandardMaterial3D.new()
	fmat.albedo_texture = MeshFactory.get_floor_texture()
	fmat.albedo_color = ac["floor_color"].lightened(0.28)
	fmat.uv1_scale = Vector3(2.8, 1.5, 1.0)
	fmat.roughness = 0.42
	fmat.metallic = 0.28
	flr.material_override = fmat
	fuse.add_child(flr)

	# Yellow Bay Divider Floor Strips (BAY 13 | BAY 12 | BAY 11)
	for bi in [1, 2]:
		var bx := -half_l + (hold_len / 3.0) * float(bi)
		var strip := MeshInstance3D.new()
		strip.mesh = BoxMesh.new()
		(strip.mesh as BoxMesh).size = Vector3(0.055, 0.01, hold_w - 0.06)
		strip.position = Vector3(bx, 0.006, 0)
		strip.material_override = yel_line_mat
		fuse.add_child(strip)

	# ---- FAR CURVED SIDEWALL (-Z) + CURVED UPPER SHOULDER ----
	var far_lower := MeshInstance3D.new()
	far_lower.mesh = BoxMesh.new()
	(far_lower.mesh as BoxMesh).size = Vector3(hold_len + 0.12, hold_h * 0.68, 0.12)
	far_lower.position = Vector3(0, hold_h * 0.34, -half_w - 0.06)
	far_lower.material_override = wall_mat
	fuse.add_child(far_lower)

	var far_upper := MeshInstance3D.new()
	far_upper.mesh = BoxMesh.new()
	(far_upper.mesh as BoxMesh).size = Vector3(hold_len + 0.12, hold_h * 0.44, 0.12)
	far_upper.position = Vector3(0, hold_h * 0.84, -half_w + 0.06)
	far_upper.rotation.x = 0.36
	far_upper.material_override = wall_mat
	fuse.add_child(far_upper)

	# Structural Fuselage Ribs along far wall (Depth Rulers + Bay Separators!)
	for bi in range(4):
		var rx := -half_l + (hold_len / 3.0) * float(bi)
		var rib := MeshInstance3D.new()
		rib.mesh = BoxMesh.new()
		(rib.mesh as BoxMesh).size = Vector3(0.075, hold_h * 0.96, 0.075)
		rib.position = Vector3(rx, hold_h * 0.48, -half_w + 0.02)
		rib.material_override = rib_mat
		fuse.add_child(rib)
		# Upper curved ceiling stub rib
		var top_rib := MeshInstance3D.new()
		top_rib.mesh = BoxMesh.new()
		(top_rib.mesh as BoxMesh).size = Vector3(0.075, 0.065, 0.42)
		top_rib.position = Vector3(rx, hold_h + 0.03, -half_w + 0.25)
		top_rib.rotation.x = 0.16
		top_rib.material_override = rib_mat
		fuse.add_child(top_rib)

	# End Bulkhead Walls (Left Rear -half_l & Right Forward +half_l)
	for side in [-1.0, 1.0]:
		var bh := MeshInstance3D.new()
		bh.mesh = BoxMesh.new()
		(bh.mesh as BoxMesh).size = Vector3(0.14, hold_h + 0.16, hold_w + 0.16)
		bh.position = Vector3(side * (half_l + 0.07), hold_h * 0.5, 0)
		bh.material_override = wall_mat
		fuse.add_child(bh)

	# ---- PAINTED 3D BAY STENCILS (BAY 13 / BAY 12 / BAY 11 & HEIGHT LIMIT!) ----
	var bay_labels: Array = ac["bays"].get(cpt, ["13", "12", "11"])
	for bi in range(3):
		var cx := -half_l + (float(bi) + 0.5) * (hold_len / 3.0)
		var lbl := Label3D.new()
		lbl.text = "BAY %s" % bay_labels[bi]
		lbl.font_size = 54
		lbl.pixel_size = 0.0050
		lbl.modulate = Color(0.20, 0.24, 0.30, 0.90)
		lbl.outline_size = 0
		lbl.position = Vector3(cx, hold_h * 0.44, -half_w + 0.06)
		fuse.add_child(lbl)

	var lim_lbl := Label3D.new()
	lim_lbl.text = "%d CM MAX • 5 CM LASER" % int(round(hold_h * 100.0))
	lim_lbl.font_size = 38
	lim_lbl.pixel_size = 0.0044
	lim_lbl.modulate = Color(0.95, 0.16, 0.16, 1.0)
	lim_lbl.outline_size = 6
	lim_lbl.outline_modulate = Color(1, 1, 1, 0.9)
	lim_lbl.position = Vector3(0.0, hold_h - 0.02, -half_w + 0.26)
	fuse.add_child(lim_lbl)

	# ---- GLOWING NEON-RED 5 CM CEILING LASER BEAM ----
	var laser := MeshInstance3D.new()
	laser.mesh = BoxMesh.new()
	(laser.mesh as BoxMesh).size = Vector3(hold_len - 0.04, 0.032, 0.032)
	laser.position = Vector3(0.0, hold_h - 0.05, -half_w + 0.22)
	var lmat := StandardMaterial3D.new()
	lmat.albedo_color = Color(1.0, 0.16, 0.18)
	lmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	laser.material_override = lmat
	fuse.add_child(laser)

	# Localized 5 cm Red Ceiling Heat Tiles (1 per bay, visible only on proximity/breach!)
	for bi in range(3):
		var cx := -half_l + (float(bi) + 0.5) * (hold_len / 3.0)
		var ht := MeshInstance3D.new()
		ht.mesh = BoxMesh.new()
		(ht.mesh as BoxMesh).size = Vector3(hold_len / 3.0 - 0.08, 0.015, hold_w - 0.12)
		ht.position = Vector3(cx, hold_h - 0.05, 0.0)
		var hmat := StandardMaterial3D.new()
		hmat.albedo_color = Color(1.0, 0.16, 0.18, 0.34)
		hmat.emission_enabled = true
		hmat.emission = Color(1.0, 0.15, 0.18)
		hmat.emission_energy_multiplier = 1.6
		hmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		hmat.cull_mode = BaseMaterial3D.CULL_DISABLED
		ht.material_override = hmat
		ht.visible = false
		fuse.add_child(ht)
		refs["heat_tiles"].append(ht)

	# ---- FRONT CUTAWAY LOWER SILL + YELLOW-BLACK HAZARD CARGO DOOR FRAME ----
	var haz_mat := StandardMaterial3D.new()
	haz_mat.albedo_texture = MeshFactory.get_hazard_texture()
	haz_mat.roughness = 0.4
	# Lower exterior white lip along cutaway bottom edge
	var lip_h := 0.24
	var lip_left_w := maxf(0.2, (door_center_x - door_w * 0.5) - (-half_l))
	var lip_l := MeshInstance3D.new()
	lip_l.mesh = BoxMesh.new()
	(lip_l.mesh as BoxMesh).size = Vector3(lip_left_w, lip_h, 0.12)
	lip_l.position = Vector3(-half_l + lip_left_w * 0.5, -0.02, half_w + 0.06)
	lip_l.material_override = fuse_mat
	fuse.add_child(lip_l)

	var lip_right_w := maxf(0.2, half_l - (door_center_x + door_w * 0.5))
	var lip_r := MeshInstance3D.new()
	lip_r.mesh = BoxMesh.new()
	(lip_r.mesh as BoxMesh).size = Vector3(lip_right_w, lip_h, 0.12)
	lip_r.position = Vector3(half_l - lip_right_w * 0.5, -0.02, half_w + 0.06)
	lip_r.material_override = fuse_mat
	fuse.add_child(lip_r)

	# Bold Yellow-Black Striped Cargo Door Threshold & Side Pillars!
	var sill := MeshInstance3D.new()
	sill.mesh = BoxMesh.new()
	(sill.mesh as BoxMesh).size = Vector3(door_w + 0.24, 0.12, 0.16)
	sill.position = Vector3(door_center_x, -0.04, half_w + 0.07)
	sill.material_override = haz_mat
	fuse.add_child(sill)

	for side in [-1.0, 1.0]:
		var jamb := MeshInstance3D.new()
		jamb.mesh = BoxMesh.new()
		(jamb.mesh as BoxMesh).size = Vector3(0.11, minf(0.32, door_h * 0.42), 0.14)
		jamb.position = Vector3(door_center_x + side * (door_w * 0.5 + 0.055), 0.12, half_w + 0.07)
		jamb.material_override = haz_mat
		fuse.add_child(jamb)

	# ---- SLEEK WHITE AIRLINER EXTERIOR (NOSE, TAIL, WINDOWS, WINGS, ENGINE!) ----
	var fuse_r := maxf(1.38, hold_w * 0.58)
	var fuse_cy := hold_h * 0.42 + 0.36

	# Forward Nose Section (+X)
	var nose_body := MeshInstance3D.new()
	var nc := CylinderMesh.new()
	nc.top_radius = fuse_r * 0.96; nc.bottom_radius = fuse_r; nc.height = 1.9; nc.radial_segments = 24
	nose_body.mesh = nc
	nose_body.rotation.z = PI * 0.5
	nose_body.position = Vector3(half_l + 0.95, fuse_cy, 0)
	nose_body.material_override = fuse_mat
	fuse.add_child(nose_body)

	var nose_cone := MeshInstance3D.new()
	var nsp := SphereMesh.new()
	nsp.radius = fuse_r * 0.96; nsp.height = 3.2; nsp.radial_segments = 22; nsp.rings = 10
	nose_cone.mesh = nsp
	nose_cone.rotation.z = PI * 0.5
	nose_cone.position = Vector3(half_l + 1.95, fuse_cy - 0.08, 0)
	nose_cone.material_override = fuse_mat
	fuse.add_child(nose_cone)

	# Cockpit Dark Glass Windows
	var cockpit := MeshInstance3D.new()
	cockpit.mesh = MeshFactory.make_chamfer_box(Vector3(0.58, 0.32, 1.15), 0.08)
	cockpit.position = Vector3(half_l + 2.38, fuse_cy + 0.42, 0.28)
	cockpit.rotation.y = -0.25
	cockpit.material_override = win_mat
	fuse.add_child(cockpit)

	# Twin Nose Landing Gear Wheels touching tarmac!
	var strut := MeshInstance3D.new()
	var stc := CylinderMesh.new()
	stc.top_radius = 0.06; stc.bottom_radius = 0.06; stc.height = 0.85; stc.radial_segments = 10
	strut.mesh = stc
	strut.position = Vector3(half_l + 1.55, apron_y + 0.52, 0)
	strut.material_override = metal_mat
	fuse.add_child(strut)
	var nw_mesh := CylinderMesh.new()
	nw_mesh.top_radius = 0.22; nw_mesh.bottom_radius = 0.22; nw_mesh.height = 0.13; nw_mesh.radial_segments = 14
	for wz in [-0.14, 0.14]:
		var nw := MeshInstance3D.new()
		nw.mesh = nw_mesh
		nw.rotation.x = PI * 0.5
		nw.position = Vector3(half_l + 1.55, apron_y + 0.22, wz)
		nw.material_override = tire_mat
		fuse.add_child(nw)

	# Rear Fuselage Section (-X) with Passenger Windows
	var rear_body := MeshInstance3D.new()
	var rc := CylinderMesh.new()
	rc.top_radius = fuse_r; rc.bottom_radius = fuse_r; rc.height = 3.8; rc.radial_segments = 24
	rear_body.mesh = rc
	rear_body.rotation.z = PI * 0.5
	rear_body.position = Vector3(-half_l - 1.9, fuse_cy, 0)
	rear_body.material_override = fuse_mat
	fuse.add_child(rear_body)

	# Passenger windows on rear & nose exterior
	var win_mesh := MeshFactory.make_chamfer_box(Vector3(0.16, 0.22, 0.06), 0.03)
	for wi in range(5):
		var wx := -half_l - 0.55 - float(wi) * 0.42
		var wm := MeshInstance3D.new()
		wm.mesh = win_mesh
		wm.position = Vector3(wx, fuse_cy + 0.34, fuse_r * 0.95)
		wm.material_override = win_mat
		fuse.add_child(wm)

	# Curved White Fuselage Upper Shell Cap behind cutaway (so it reads unmistakably as an airplane!)
	var upper_arch := MeshInstance3D.new()
	upper_arch.mesh = MeshFactory.make_chamfer_box(Vector3(hold_len + 0.24, 0.36, 0.65), 0.12)
	upper_arch.position = Vector3(0.0, hold_h + 0.22, -half_w - 0.18)
	upper_arch.material_override = fuse_mat
	fuse.add_child(upper_arch)

	# Swept Far Wing (-Z, visible beautifully in upper screen!) + Blue Winglet Tip
	var wing_far := MeshInstance3D.new()
	wing_far.mesh = MeshFactory.make_chamfer_box(Vector3(1.65, 0.14, 5.4), 0.04)
	wing_far.position = Vector3(-0.35, 0.18, -half_w - 2.65)
	wing_far.rotation.y = 0.44
	wing_far.material_override = fuse_mat
	fuse.add_child(wing_far)

	var winglet := MeshInstance3D.new()
	winglet.mesh = MeshFactory.make_chamfer_box(Vector3(0.65, 0.62, 0.08), 0.02)
	winglet.position = Vector3(-1.55, 0.46, -half_w - 5.10)
	winglet.rotation = Vector3(0.28, 0.44, 0.0)
	winglet.material_override = accent_mat
	fuse.add_child(winglet)

	# Near Left Wing Stub + Iconic Shiny Turbofan Jet Engine (visible bottom-left!)
	var wing_near := MeshInstance3D.new()
	wing_near.mesh = MeshFactory.make_chamfer_box(Vector3(1.55, 0.14, 2.2), 0.04)
	wing_near.position = Vector3(-half_l - 0.45, 0.14, half_w + 0.85)
	wing_near.rotation.y = -0.38
	wing_near.material_override = fuse_mat
	fuse.add_child(wing_near)

	var eng_cowling := MeshInstance3D.new()
	var ec := CylinderMesh.new()
	ec.top_radius = 0.56; ec.bottom_radius = 0.52; ec.height = 1.45; ec.radial_segments = 20
	eng_cowling.mesh = ec
	eng_cowling.rotation.z = PI * 0.5
	eng_cowling.position = Vector3(-half_l - 0.05, -0.18, half_w + 1.55)
	eng_cowling.material_override = fuse_mat
	fuse.add_child(eng_cowling)

	var eng_inlet := MeshInstance3D.new()
	var eic := CylinderMesh.new()
	eic.top_radius = 0.47; eic.bottom_radius = 0.47; eic.height = 0.14; eic.radial_segments = 18
	eng_inlet.mesh = eic
	eng_inlet.rotation.z = PI * 0.5
	eng_inlet.position = Vector3(-half_l + 0.66, -0.18, half_w + 1.55)
	eng_inlet.material_override = MeshFactory.make_mat(Color(0.14, 0.16, 0.20), 0.3, 0.6)
	fuse.add_child(eng_inlet)

	var eng_lip := MeshInstance3D.new()
	var elc := TorusMesh.new()
	elc.inner_radius = 0.45; elc.outer_radius = 0.57; elc.rings = 16; elc.ring_segments = 10
	eng_lip.mesh = elc
	eng_lip.rotation.z = PI * 0.5
	eng_lip.position = Vector3(-half_l + 0.70, -0.18, half_w + 1.55)
	eng_lip.material_override = metal_mat
	fuse.add_child(eng_lip)

	# ---- ORANGE CARGO SECTION NETS (3 BAYS, ANIMATED SWIPE-DOWN!) ----
	var net_mat := StandardMaterial3D.new()
	net_mat.albedo_texture = MeshFactory.get_net_texture()
	net_mat.uv1_scale = Vector3(2.2, 1.4, 1.0)
	net_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	net_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	net_mat.roughness = 0.6
	for bi in range(3):
		var nx := -half_l + (float(bi) + 1.0) * (hold_len / 3.0) - 0.02
		var net := MeshInstance3D.new()
		net.mesh = BoxMesh.new()
		(net.mesh as BoxMesh).size = Vector3(0.025, hold_h * 0.90, hold_w - 0.08)
		net.position = Vector3(nx, hold_h * 0.47, 0.0)
		net.material_override = net_mat
		net.visible = false
		fuse.add_child(net)
		refs["nets"].append(net)

	# ---- DGR FLOOR TIE-DOWN ANCHOR RING ----
	var ring := MeshInstance3D.new()
	var tor := TorusMesh.new()
	tor.inner_radius = 0.08; tor.outer_radius = 0.14; tor.rings = 14; tor.ring_segments = 8
	ring.mesh = tor
	ring.position = Vector3(door_center_x - 0.25, 0.02, -0.35)
	ring.material_override = MeshFactory.make_mat(Color(0.99, 0.80, 0.08), 0.25, 0.4, Color(0.99, 0.78, 0.08), 1.4)
	ring.visible = false
	fuse.add_child(ring)
	refs["dgr_ring"] = ring

	# =====================================================================
	# 3. CHUNKY YELLOW BELT LOADER + 2 CHEERING MINI RAMP WORKERS!
	# =====================================================================
	var loader := Node3D.new()
	loader.position = Vector3(door_center_x - 0.72, apron_y, half_w + 1.78)
	loader.rotation.y = 0.48 # Angles diagonally up into the cargo door!
	parent.add_child(loader)

	var yel_truck := MeshFactory.make_mat(Color(0.98, 0.74, 0.08), 0.28, 0.12)
	var dark_chassis := MeshFactory.make_mat(Color(0.18, 0.20, 0.24), 0.5, 0.3)

	# Truck Chassis
	var chassis := MeshInstance3D.new()
	chassis.mesh = MeshFactory.make_chamfer_box(Vector3(1.12, 0.44, 1.85), 0.07)
	chassis.position = Vector3(0, 0.36, 0.15)
	chassis.material_override = yel_truck
	loader.add_child(chassis)

	# 4 Truck Wheels
	var tw_mesh := CylinderMesh.new()
	tw_mesh.top_radius = 0.20; tw_mesh.bottom_radius = 0.20; tw_mesh.height = 0.15; tw_mesh.radial_segments = 12
	for tx in [-0.56, 0.56]:
		for tz in [-0.48, 0.72]:
			var tw := MeshInstance3D.new()
			tw.mesh = tw_mesh
			tw.rotation.z = PI * 0.5
			tw.position = Vector3(tx, 0.20, tz)
			tw.material_override = tire_mat
			loader.add_child(tw)

	# Inclined Conveyor Ramp Boom
	var boom := Node3D.new()
	boom.position = Vector3(0, 0.62, 0.0)
	boom.rotation.x = 0.28 # Tilts up cleanly toward the belly door sill!
	loader.add_child(boom)

	var belt_mat := StandardMaterial3D.new()
	belt_mat.albedo_texture = MeshFactory.get_belt_texture()
	belt_mat.uv1_scale = Vector3(1.0, 2.8, 1.0)
	belt_mat.roughness = 0.78
	refs["belt_mat"] = belt_mat

	var belt_bed := MeshInstance3D.new()
	belt_bed.mesh = BoxMesh.new()
	(belt_bed.mesh as BoxMesh).size = Vector3(0.86, 0.08, 2.55)
	belt_bed.material_override = belt_mat
	boom.add_child(belt_bed)

	for sx in [-0.46, 0.46]:
		var rail := MeshInstance3D.new()
		rail.mesh = MeshFactory.make_chamfer_box(Vector3(0.08, 0.18, 2.60), 0.02)
		rail.position = Vector3(sx, 0.05, 0)
		rail.material_override = yel_truck
		boom.add_child(rail)

	# 2 Cute Stylized Mini Ramp Workers beside the yellow belt loader!
	var w1 := MeshFactory.build_mini_worker(Color(0.78, 0.94, 0.12))
	w1.position = Vector3(door_center_x - 2.15, apron_y, half_w + 1.85)
	w1.rotation.y = 0.65
	parent.add_child(w1)
	refs["workers"].append(w1)

	var w2 := MeshFactory.build_mini_worker(Color(0.98, 0.62, 0.10))
	w2.position = Vector3(door_center_x - 2.65, apron_y, half_w + 2.30)
	w2.rotation.y = 0.85
	parent.add_child(w2)
	refs["workers"].append(w2)

	return refs
