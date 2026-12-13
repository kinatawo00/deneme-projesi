class_name MeshFactory
extends RefCounted

static var _tex_cache: Dictionary = {}
static var _mat_cache: Dictionary = {}
static var _rounded_box_cache: Dictionary = {}

static func clear_cache() -> void:
	_tex_cache.clear()
	_mat_cache.clear()
	_rounded_box_cache.clear()

# =========================================================================
# PRE-BAKED HIGH-CRAFT TEXTURES (INSTANT MOBILE BOOT — ZERO CPU FREEZE!)
# =========================================================================
static func _load_tex(key: String, filename: String) -> Texture2D:
	if _tex_cache.has(key):
		return _tex_cache[key]
	var tex: Texture2D = load("res://assets/textures/%s" % filename)
	_tex_cache[key] = tex
	return tex

static func get_tarmac_texture() -> Texture2D:
	return _load_tex("tarmac", "tarmac.png")

static func get_floor_texture() -> Texture2D:
	return _load_tex("floor", "floor.png")

static func get_hazard_texture() -> Texture2D:
	return _load_tex("hazard", "hazard.png")

static func get_dgr_texture() -> Texture2D:
	return _load_tex("dgr", "dgr.png")

static func get_belt_texture() -> Texture2D:
	return _load_tex("belt", "belt.png")

static func get_net_texture() -> Texture2D:
	return _load_tex("net", "net.png")

static func get_sack_texture() -> Texture2D:
	return _load_tex("sack", "sack.png")

# =========================================================================
# CHAMFERED ROUNDED 3D BOX GEOMETRY (TACTILE TOY SILHOUETTE!)
# =========================================================================
static func make_chamfer_box(size: Vector3, bevel: float = 0.04) -> ArrayMesh:
	var key := "%.2f_%.2f_%.2f_%.3f" % [size.x, size.y, size.z, bevel]
	if _rounded_box_cache.has(key):
		return _rounded_box_cache[key]

	var b := minf(bevel, minf(size.x, minf(size.y, size.z)) * 0.24)
	var hx := size.x * 0.5
	var hy := size.y * 0.5
	var hz := size.z * 0.5
	var ix := hx - b
	var iy := hy - b
	var iz := hz - b

	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)

	# Helper to add a quad with automatic flat-or-smooth outward normal
	var add_quad := func(a: Vector3, b_pt: Vector3, c: Vector3, d: Vector3) -> void:
		var n := (c - a).cross(b_pt - a).normalized()
		st.set_normal(n)
		st.set_uv(Vector2(0, 0)); st.add_vertex(a)
		st.set_uv(Vector2(1, 0)); st.add_vertex(b_pt)
		st.set_uv(Vector2(1, 1)); st.add_vertex(c)
		st.set_uv(Vector2(0, 0)); st.add_vertex(a)
		st.set_uv(Vector2(1, 1)); st.add_vertex(c)
		st.set_uv(Vector2(0, 1)); st.add_vertex(d)

	var add_tri := func(a: Vector3, b_pt: Vector3, c: Vector3) -> void:
		var n := (c - a).cross(b_pt - a).normalized()
		st.set_normal(n)
		st.set_uv(Vector2(0.5, 0.5)); st.add_vertex(a)
		st.set_uv(Vector2(1, 0)); st.add_vertex(b_pt)
		st.set_uv(Vector2(0, 1)); st.add_vertex(c)

	# 6 main recessed faces
	# +Y top
	add_quad.call(Vector3(-ix, hy, -iz), Vector3(ix, hy, -iz), Vector3(ix, hy, iz), Vector3(-ix, hy, iz))
	# -Y bottom
	add_quad.call(Vector3(-ix, -hy, iz), Vector3(ix, -hy, iz), Vector3(ix, -hy, -iz), Vector3(-ix, -hy, -iz))
	# +Z front
	add_quad.call(Vector3(-ix, iy, hz), Vector3(ix, iy, hz), Vector3(ix, -iy, hz), Vector3(-ix, -iy, hz))
	# -Z back
	add_quad.call(Vector3(ix, iy, -hz), Vector3(-ix, iy, -hz), Vector3(-ix, -iy, -hz), Vector3(ix, -iy, -hz))
	# +X right
	add_quad.call(Vector3(hx, iy, iz), Vector3(hx, iy, -iz), Vector3(hx, -iy, -iz), Vector3(hx, -iy, iz))
	# -X left
	add_quad.call(Vector3(-hx, iy, -iz), Vector3(-hx, iy, iz), Vector3(-hx, -iy, iz), Vector3(-hx, -iy, -iz))

	# 12 chamfer bevel edge strips
	# Top 4 edges
	add_quad.call(Vector3(-ix, hy, iz), Vector3(ix, hy, iz), Vector3(ix, iy, hz), Vector3(-ix, iy, hz))
	add_quad.call(Vector3(ix, hy, -iz), Vector3(-ix, hy, -iz), Vector3(-ix, iy, -hz), Vector3(ix, iy, -hz))
	add_quad.call(Vector3(ix, hy, iz), Vector3(ix, hy, -iz), Vector3(hx, iy, -iz), Vector3(hx, iy, iz))
	add_quad.call(Vector3(-ix, hy, -iz), Vector3(-ix, hy, iz), Vector3(-hx, iy, iz), Vector3(-hx, iy, -iz))
	# Bottom 4 edges
	add_quad.call(Vector3(-ix, -iy, hz), Vector3(ix, -iy, hz), Vector3(ix, -hy, iz), Vector3(-ix, -hy, iz))
	add_quad.call(Vector3(ix, -iy, -hz), Vector3(-ix, -iy, -hz), Vector3(-ix, -hy, -iz), Vector3(ix, -hy, -iz))
	add_quad.call(Vector3(hx, -iy, iz), Vector3(hx, -iy, -iz), Vector3(ix, -hy, -iz), Vector3(ix, -hy, iz))
	add_quad.call(Vector3(-hx, -iy, -iz), Vector3(-hx, -iy, iz), Vector3(-ix, -hy, iz), Vector3(-ix, -hy, -iz))
	# Vertical 4 edges
	add_quad.call(Vector3(ix, iy, hz), Vector3(hx, iy, iz), Vector3(hx, -iy, iz), Vector3(ix, -iy, hz))
	add_quad.call(Vector3(hx, iy, -iz), Vector3(ix, iy, -hz), Vector3(ix, -iy, -hz), Vector3(hx, -iy, -iz))
	add_quad.call(Vector3(-ix, iy, -hz), Vector3(-hx, iy, -iz), Vector3(-hx, -iy, -iz), Vector3(-ix, -iy, -hz))
	add_quad.call(Vector3(-hx, iy, iz), Vector3(-ix, iy, hz), Vector3(-ix, -iy, hz), Vector3(-hx, -iy, iz))

	# 8 corner bevel triangles
	add_tri.call(Vector3(ix, hy, iz), Vector3(hx, iy, iz), Vector3(ix, iy, hz))
	add_tri.call(Vector3(ix, hy, -iz), Vector3(ix, iy, -hz), Vector3(hx, iy, -iz))
	add_tri.call(Vector3(-ix, hy, -iz), Vector3(-hx, iy, -iz), Vector3(-ix, iy, -hz))
	add_tri.call(Vector3(-ix, hy, iz), Vector3(-ix, iy, hz), Vector3(-hx, iy, iz))
	add_tri.call(Vector3(ix, -hy, iz), Vector3(ix, -iy, hz), Vector3(hx, -iy, iz))
	add_tri.call(Vector3(ix, -hy, -iz), Vector3(hx, -iy, -iz), Vector3(ix, -iy, -hz))
	add_tri.call(Vector3(-ix, -hy, -iz), Vector3(-ix, -iy, -hz), Vector3(-hx, -iy, -iz))
	add_tri.call(Vector3(-ix, -hy, iz), Vector3(-hx, -iy, iz), Vector3(-ix, -iy, hz))

	var mesh := st.commit()
	_rounded_box_cache[key] = mesh
	return mesh

static func make_mat(color: Color, roughness: float = 0.35, metallic: float = 0.05, emission: Color = Color.BLACK, emission_energy: float = 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = roughness
	m.metallic = metallic
	if emission_energy > 0.0:
		m.emission_enabled = true
		m.emission = emission
		m.emission_energy_multiplier = emission_energy
	return m

# =========================================================================
# RICH 3D BAGGAGE & CHARACTER ASSEMBLIES (KONSEPT A QUALITY)
# =========================================================================
static func build_bag_visual(type_key: String, color: Color) -> Node3D:
	var spec: Dictionary = GameData.BAG_SPECS[type_key]
	var w: float = spec["w"]
	var d: float = spec["d"]
	var h: float = spec["h"]
	var shape: String = spec["shape"]
	var root := Node3D.new()
	root.name = "Visual"

	if shape == "suitcase" or shape == "heavy":
		# Chamfered glossy-matte suitcase body
		var body_mi := MeshInstance3D.new()
		body_mi.name = "MainBody"
		body_mi.mesh = make_chamfer_box(Vector3(w, h * 0.88, d), 0.045)
		body_mi.material_override = make_mat(color, 0.28, 0.08)
		root.add_child(body_mi)

		# Center dark metallic zipper band
		var zip_mi := MeshInstance3D.new()
		zip_mi.mesh = BoxMesh.new()
		(zip_mi.mesh as BoxMesh).size = Vector3(w * 1.006, h * 0.09, d * 1.006)
		zip_mi.material_override = make_mat(Color(0.15, 0.17, 0.21), 0.38, 0.35)
		root.add_child(zip_mi)

		# Raised tactile suitcase shell ribs on top & bottom
		var rib_mat := make_mat(color.lightened(0.08), 0.26, 0.08)
		for rx in [-w * 0.26, 0.0, w * 0.26]:
			var r_mi := MeshInstance3D.new()
			r_mi.mesh = make_chamfer_box(Vector3(0.045, h * 0.92, d * 0.72), 0.01)
			r_mi.position = Vector3(rx, 0.0, 0.0)
			r_mi.material_override = rib_mat
			root.add_child(r_mi)

		# 4 dark chunky wheels on one end
		var wheel_mat := make_mat(Color(0.13, 0.15, 0.18), 0.65, 0.1)
		var cyl := CylinderMesh.new()
		cyl.top_radius = 0.032; cyl.bottom_radius = 0.032; cyl.height = 0.028; cyl.radial_segments = 10
		for wz in [-d * 0.34, d * 0.34]:
			for wy in [-h * 0.26, h * 0.26]:
				var wm := MeshInstance3D.new()
				wm.mesh = cyl
				wm.position = Vector3(-w * 0.505, wy, wz)
				wm.rotation.x = PI * 0.5
				wm.material_override = wheel_mat
				root.add_child(wm)

		# Telescopic pull handle on opposite end
		var h_mat := make_mat(Color(0.20, 0.23, 0.28), 0.35, 0.55)
		var grip := MeshInstance3D.new()
		grip.mesh = make_chamfer_box(Vector3(0.05, 0.045, d * 0.38), 0.012)
		grip.position = Vector3(w * 0.515, 0.0, 0.0)
		grip.material_override = h_mat
		root.add_child(grip)

		# Bold neon-orange HEAVY strap!
		if shape == "heavy":
			var strap := MeshInstance3D.new()
			strap.mesh = make_chamfer_box(Vector3(w * 0.24, h * 0.95, d * 1.04), 0.012)
			strap.material_override = make_mat(Color(1.0, 0.43, 0.04), 0.35, 0.0, Color(1.0, 0.38, 0.0), 0.25)
			root.add_child(strap)

		# Cute white baggage barcode tag (flutters while flying!)
		var tag := MeshInstance3D.new()
		tag.name = "BaggageTag"
		tag.mesh = BoxMesh.new()
		(tag.mesh as BoxMesh).size = Vector3(0.13, 0.015, 0.06)
		tag.position = Vector3(w * 0.44, h * 0.35, d * 0.28)
		tag.rotation = Vector3(0.15, 0.4, -0.25)
		tag.material_override = make_mat(Color(0.98, 0.98, 0.99), 0.5, 0.0)
		root.add_child(tag)

	elif shape == "duffel":
		var cap := CapsuleMesh.new()
		cap.radius = h * 0.48
		cap.height = w * 0.98
		cap.radial_segments = 14
		cap.rings = 4
		var body := MeshInstance3D.new()
		body.name = "MainBody"
		body.mesh = cap
		body.rotation.z = PI * 0.5
		body.scale = Vector3(1.0, 1.0, d / maxf(0.1, h))
		body.material_override = make_mat(color, 0.78, 0.0)
		root.add_child(body)
		# Dark canvas carry straps
		var smat := make_mat(Color(0.14, 0.17, 0.20), 0.85, 0.0)
		for sx in [-w * 0.16, w * 0.16]:
			var st_m := MeshInstance3D.new()
			st_m.mesh = BoxMesh.new()
			(st_m.mesh as BoxMesh).size = Vector3(0.055, h * 0.98, d * 0.98)
			st_m.position.x = sx
			st_m.material_override = smat
			root.add_child(st_m)

	elif shape == "sack":
		var sack_mat := StandardMaterial3D.new()
		sack_mat.albedo_texture = get_sack_texture()
		sack_mat.roughness = 0.88
		var body := MeshInstance3D.new()
		body.name = "MainBody"
		body.mesh = make_chamfer_box(Vector3(w, h * 0.86, d), 0.075)
		body.material_override = sack_mat
		root.add_child(body)
		# Cinched rope collar & puffy top bunch
		var rope := MeshInstance3D.new()
		rope.name = "SackCollar"
		var rc := CylinderMesh.new()
		rc.top_radius = 0.12; rc.bottom_radius = 0.16; rc.height = 0.07; rc.radial_segments = 12
		rope.mesh = rc
		rope.position = Vector3(0, h * 0.42, 0)
		rope.material_override = make_mat(Color(0.65, 0.48, 0.28), 0.9, 0.0)
		root.add_child(rope)

	elif shape == "pipe":
		var cyl := CylinderMesh.new()
		cyl.top_radius = h * 0.48; cyl.bottom_radius = h * 0.48; cyl.height = w; cyl.radial_segments = 14
		var body := MeshInstance3D.new()
		body.name = "MainBody"
		body.mesh = cyl
		body.rotation.z = PI * 0.5
		body.material_override = make_mat(Color(0.78, 0.82, 0.86), 0.26, 0.65)
		root.add_child(body)
		# 3 bright orange tie bands
		var band_c := CylinderMesh.new()
		band_c.top_radius = h * 0.54; band_c.bottom_radius = h * 0.54; band_c.height = 0.085; band_c.radial_segments = 14
		var bmat := make_mat(Color(1.0, 0.45, 0.05), 0.35, 0.0, Color(1.0, 0.4, 0.0), 0.2)
		for ox in [-0.66, 0.0, 0.66]:
			var bm := MeshInstance3D.new()
			bm.mesh = band_c
			bm.rotation.z = PI * 0.5
			bm.position.x = ox
			bm.material_override = bmat
			root.add_child(bm)

	elif shape == "stroller":
		var seat := MeshInstance3D.new()
		seat.name = "MainBody"
		seat.mesh = make_chamfer_box(Vector3(w * 0.65, h * 0.34, d * 0.78), 0.04)
		seat.position = Vector3(0.05, -h * 0.08, 0)
		seat.material_override = make_mat(color, 0.45, 0.05)
		root.add_child(seat)
		# Upright canopy
		var can := MeshInstance3D.new()
		can.mesh = make_chamfer_box(Vector3(w * 0.36, h * 0.56, d * 0.76), 0.045)
		can.position = Vector3(-w * 0.22, h * 0.16, 0)
		can.rotation.z = 0.22
		can.material_override = make_mat(color.darkened(0.14), 0.48, 0.05)
		root.add_child(can)
		# Handlebar
		var hb := MeshInstance3D.new()
		hb.mesh = make_chamfer_box(Vector3(0.04, 0.04, d * 0.78), 0.01)
		hb.position = Vector3(-w * 0.44, h * 0.42, 0)
		hb.material_override = make_mat(Color(0.16, 0.18, 0.22), 0.5, 0.2)
		root.add_child(hb)
		# 4 Wheels (tagged for brake green glow!)
		var wc := CylinderMesh.new()
		wc.top_radius = 0.075; wc.bottom_radius = 0.075; wc.height = 0.045; wc.radial_segments = 12
		var idx := 0
		for wx in [-w * 0.30, w * 0.30]:
			for wz in [-d * 0.36, d * 0.36]:
				var wm := MeshInstance3D.new()
				wm.name = "Wheel_%d" % idx
				wm.mesh = wc
				wm.rotation.x = PI * 0.5
				wm.position = Vector3(wx, -h * 0.34, wz)
				wm.material_override = make_mat(Color(0.14, 0.16, 0.19), 0.5, 0.15)
				root.add_child(wm)
				idx += 1

	elif shape == "dgr":
		var dgr_mat := StandardMaterial3D.new()
		dgr_mat.albedo_texture = get_dgr_texture()
		dgr_mat.roughness = 0.38
		dgr_mat.emission_enabled = true
		dgr_mat.emission = Color(0.85, 0.28, 0.08)
		dgr_mat.emission_energy_multiplier = 0.22
		var body := MeshInstance3D.new()
		body.name = "MainBody"
		body.mesh = make_chamfer_box(Vector3(w, h, d), 0.03)
		body.material_override = dgr_mat
		root.add_child(body)

	return root

static func build_mini_worker(vest_color: Color = Color(0.76, 0.92, 0.12)) -> Node3D:
	var w := Node3D.new()
	# Pants / legs
	var leg_mat := make_mat(Color(0.18, 0.25, 0.36), 0.7, 0.0)
	for lx in [-0.07, 0.07]:
		var leg := MeshInstance3D.new()
		var c := CapsuleMesh.new()
		c.radius = 0.055; c.height = 0.28; c.radial_segments = 10
		leg.mesh = c
		leg.position = Vector3(lx, 0.14, 0)
		leg.material_override = leg_mat
		w.add_child(leg)
	# High-vis vest torso
	var torso := MeshInstance3D.new()
	torso.mesh = make_chamfer_box(Vector3(0.24, 0.28, 0.17), 0.05)
	torso.position = Vector3(0, 0.39, 0)
	torso.material_override = make_mat(vest_color, 0.55, 0.0)
	w.add_child(torso)
	# Reflective silver stripe on vest
	var ref := MeshInstance3D.new()
	ref.mesh = BoxMesh.new()
	(ref.mesh as BoxMesh).size = Vector3(0.25, 0.045, 0.18)
	ref.position = Vector3(0, 0.36, 0)
	ref.material_override = make_mat(Color(0.92, 0.95, 0.98), 0.2, 0.4, Color(0.9, 0.95, 1.0), 0.15)
	w.add_child(ref)
	# Cheerful round toy head
	var head := MeshInstance3D.new()
	var sp := SphereMesh.new()
	sp.radius = 0.115; sp.height = 0.23; sp.radial_segments = 12; sp.rings = 8
	head.mesh = sp
	head.position = Vector3(0, 0.63, 0)
	head.material_override = make_mat(Color(0.98, 0.80, 0.66), 0.55, 0.0)
	w.add_child(head)
	# Yellow safety hard hat!
	var hat := MeshInstance3D.new()
	var hc := SphereMesh.new()
	hc.radius = 0.132; hc.height = 0.18; hc.radial_segments = 12; hc.rings = 6
	hat.mesh = hc
	hat.position = Vector3(0, 0.69, 0)
	hat.material_override = make_mat(Color(0.99, 0.78, 0.08), 0.25, 0.05)
	w.add_child(hat)
	var brim := MeshInstance3D.new()
	var bc := CylinderMesh.new()
	bc.top_radius = 0.145; bc.bottom_radius = 0.15; bc.height = 0.025; bc.radial_segments = 12
	brim.mesh = bc
	brim.position = Vector3(0, 0.665, 0.02)
	brim.material_override = make_mat(Color(0.99, 0.78, 0.08), 0.25, 0.05)
	w.add_child(brim)
	# Articulated arms (for cheering animations!)
	var arm_mat := make_mat(Color(0.16, 0.32, 0.52), 0.6, 0.0)
	var arm_mesh := CapsuleMesh.new()
	arm_mesh.radius = 0.042; arm_mesh.height = 0.24; arm_mesh.radial_segments = 8
	for side in [-1, 1]:
		var pivot := Node3D.new()
		pivot.name = "ArmL" if side < 0 else "ArmR"
		pivot.position = Vector3(side * 0.15, 0.48, 0)
		var arm := MeshInstance3D.new()
		arm.mesh = arm_mesh
		arm.position = Vector3(side * 0.05, 0.06, 0)
		arm.rotation.z = -side * 0.65
		arm.material_override = arm_mat
		pivot.add_child(arm)
		w.add_child(pivot)
	return w
