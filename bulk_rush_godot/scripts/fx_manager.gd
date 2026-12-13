class_name FxManager
extends Node3D

# Juicy Konsept A 3D Effects:
# - Comic white dust puffs (Skim shot & landings)
# - Golden Brick Interlock star burst & shockwave rings
# - Metallic sparks on door clang / DGR hit
# - Konsept A White-Amber 3D Dotted Parabola + Concentric Glowing Landing Target Ring!
# - Floating 3D-space World Toasts!
# - Rain streaks for Rainy Apron weather!

var _puffs: Array[Dictionary] = []
var _sparks: Array[Dictionary] = []
var _rings: Array[Dictionary] = []
var _toasts: Array[Dictionary] = []
var _rain_nodes: Array[MeshInstance3D] = []

var _aim_root: Node3D = null
var _aim_dots: Array[MeshInstance3D] = []
var _aim_ring_outer: MeshInstance3D = null
var _aim_ring_inner: MeshInstance3D = null
var _aim_warn_lbl: Label3D = null
var _pipe_bracket: Label3D = null

var _sphere_mesh: SphereMesh = null
var _spark_mesh: BoxMesh = null
var _ring_mesh: TorusMesh = null
var _dot_mat_ok: StandardMaterial3D = null
var _dot_mat_warn: StandardMaterial3D = null

func _ready() -> void:
	_sphere_mesh = SphereMesh.new()
	_sphere_mesh.radius = 0.14; _sphere_mesh.height = 0.28; _sphere_mesh.radial_segments = 10; _sphere_mesh.rings = 6

	_spark_mesh = BoxMesh.new()
	_spark_mesh.size = Vector3(0.055, 0.055, 0.055)

	_ring_mesh = TorusMesh.new()
	_ring_mesh.inner_radius = 0.36; _ring_mesh.outer_radius = 0.44; _ring_mesh.rings = 24; _ring_mesh.ring_segments = 8

	_dot_mat_ok = MeshFactory.make_mat(Color(1.0, 0.94, 0.72), 0.1, 0.0, Color(1.0, 0.84, 0.28), 1.8)
	_dot_mat_warn = MeshFactory.make_mat(Color(1.0, 0.28, 0.26), 0.1, 0.0, Color(1.0, 0.20, 0.22), 2.2)

	_build_aim_visuals()
	_build_rain()

func _build_aim_visuals() -> void:
	_aim_root = Node3D.new()
	_aim_root.visible = false
	add_child(_aim_root)

	var dot_m := SphereMesh.new()
	dot_m.radius = 0.048; dot_m.height = 0.096; dot_m.radial_segments = 8; dot_m.rings = 5
	for i in range(24):
		var dm := MeshInstance3D.new()
		dm.mesh = dot_m
		dm.material_override = _dot_mat_ok
		dm.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_aim_root.add_child(dm)
		_aim_dots.append(dm)

	# Concentric Glowing Konsept A Landing Target Rings!
	_aim_ring_outer = MeshInstance3D.new()
	_aim_ring_outer.mesh = _ring_mesh
	_aim_ring_outer.material_override = _dot_mat_ok
	_aim_ring_outer.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_aim_root.add_child(_aim_ring_outer)

	_aim_ring_inner = MeshInstance3D.new()
	var inner_t := TorusMesh.new()
	inner_t.inner_radius = 0.16; inner_t.outer_radius = 0.22; inner_t.rings = 20; inner_t.ring_segments = 8
	_aim_ring_inner.mesh = inner_t
	_aim_ring_inner.material_override = _dot_mat_ok
	_aim_ring_inner.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_aim_root.add_child(_aim_ring_inner)

	_aim_warn_lbl = Label3D.new()
	_aim_warn_lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_aim_warn_lbl.no_depth_test = true
	_aim_warn_lbl.font_size = 44
	_aim_warn_lbl.pixel_size = 0.005
	_aim_warn_lbl.outline_size = 10
	_aim_warn_lbl.outline_modulate = Color(0.08, 0.08, 0.10, 0.95)
	_aim_warn_lbl.visible = false
	_aim_root.add_child(_aim_warn_lbl)

	# Pipe 90-degree alignment indicator
	_pipe_bracket = Label3D.new()
	_pipe_bracket.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_pipe_bracket.no_depth_test = true
	_pipe_bracket.font_size = 44
	_pipe_bracket.pixel_size = 0.0048
	_pipe_bracket.outline_size = 10
	_pipe_bracket.outline_modulate = Color(0.06, 0.09, 0.14, 0.95)
	_pipe_bracket.visible = false
	add_child(_pipe_bracket)

func _build_rain() -> void:
	var rm := BoxMesh.new()
	rm.size = Vector3(0.015, 0.55, 0.015)
	var rmat := StandardMaterial3D.new()
	rmat.albedo_color = Color(0.75, 0.88, 1.0, 0.42)
	rmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	rmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var rng := RandomNumberGenerator.new()
	rng.seed = 303
	for i in range(42):
		var drop := MeshInstance3D.new()
		drop.mesh = rm
		drop.material_override = rmat
		drop.position = Vector3(rng.randf_range(-4.5, 4.5), rng.randf_range(0.0, 5.5), rng.randf_range(-3.0, 4.5))
		drop.rotation.z = 0.14
		drop.visible = false
		add_child(drop)
		_rain_nodes.append(drop)

func set_rain_enabled(enabled: bool) -> void:
	for d in _rain_nodes:
		d.visible = enabled

func update_pipe_indicator(visible_flag: bool, world_pos: Vector3, fits_door: bool) -> void:
	_pipe_bracket.visible = visible_flag
	if visible_flag:
		_pipe_bracket.position = world_pos + Vector3(0, 0.42, 0)
		if fits_door:
			_pipe_bracket.text = "KAPIDAN GECER (MIZRAK)"
			_pipe_bracket.modulate = Color(0.25, 0.95, 0.48)
		else:
			_pipe_bracket.text = "GENIS! TAP ILE 90° CEVIR"
			_pipe_bracket.modulate = Color(1.0, 0.34, 0.32)

func show_aim(pts: Array[Vector3], land_pos: Vector3, warn: bool, warn_text: String, cancel_mode: bool) -> void:
	if cancel_mode:
		_aim_root.visible = false
		return
	_aim_root.visible = true
	var mat := _dot_mat_warn if warn else _dot_mat_ok
	for i in range(_aim_dots.size()):
		if i < pts.size():
			_aim_dots[i].visible = true
			_aim_dots[i].position = pts[i]
			_aim_dots[i].material_override = mat
			var s := 1.25 if i == pts.size() - 1 else 0.85
			_aim_dots[i].scale = Vector3(s, s, s)
		else:
			_aim_dots[i].visible = false

	_aim_ring_outer.position = land_pos + Vector3(0, 0.02, 0)
	_aim_ring_outer.material_override = mat
	_aim_ring_inner.position = land_pos + Vector3(0, 0.025, 0)
	_aim_ring_inner.material_override = mat

	if warn and warn_text != "":
		_aim_warn_lbl.visible = true
		_aim_warn_lbl.text = warn_text
		_aim_warn_lbl.modulate = Color(1.0, 0.32, 0.30)
		_aim_warn_lbl.position = land_pos + Vector3(0, 0.45, 0)
	else:
		_aim_warn_lbl.visible = false

func hide_aim() -> void:
	_aim_root.visible = false

func spawn_dust_puff(world_pos: Vector3, count: int = 5) -> void:
	for i in range(count):
		var m := MeshInstance3D.new()
		m.mesh = _sphere_mesh
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(0.98, 0.97, 0.94, 0.82)
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.roughness = 1.0
		m.material_override = mat
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		m.position = world_pos + Vector3(randf_range(-0.18, 0.18), randf_range(0.02, 0.12), randf_range(-0.18, 0.18))
		add_child(m)
		_puffs.append({
			"node": m, "mat": mat,
			"vel": Vector3(randf_range(-0.8, 0.8), randf_range(0.5, 1.3), randf_range(-0.8, 0.8)),
			"life": 0.42, "max_life": 0.42
		})

func spawn_sparks(world_pos: Vector3, col: Color = Color(1.0, 0.80, 0.22), count: int = 12) -> void:
	for i in range(count):
		var m := MeshInstance3D.new()
		m.mesh = _spark_mesh
		m.material_override = MeshFactory.make_mat(col, 0.1, 0.0, col, 2.2)
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		m.position = world_pos
		add_child(m)
		_sparks.append({
			"node": m,
			"vel": Vector3(randf_range(-2.6, 2.6), randf_range(1.2, 3.2), randf_range(-2.6, 2.6)),
			"life": randf_range(0.32, 0.55)
		})

func spawn_shockwave(world_pos: Vector3, col: Color = Color(1.0, 0.78, 0.22)) -> void:
	var m := MeshInstance3D.new()
	m.mesh = _ring_mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(col.r, col.g, col.b, 0.75)
	mat.emission_enabled = true
	mat.emission = col
	mat.emission_energy_multiplier = 1.4
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.material_override = mat
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	m.position = world_pos + Vector3(0, 0.02, 0)
	m.scale = Vector3(0.3, 1.0, 0.3)
	add_child(m)
	_rings.append({"node": m, "mat": mat, "life": 0.40, "max_life": 0.40})

func spawn_toast(text: String, world_pos: Vector3, col: Color = Color(1.0, 0.88, 0.28)) -> void:
	var lbl := Label3D.new()
	lbl.text = text
	lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	lbl.no_depth_test = true
	lbl.font_size = 48
	lbl.pixel_size = 0.0052
	lbl.modulate = col
	lbl.outline_size = 11
	lbl.outline_modulate = Color(0.06, 0.08, 0.12, 0.95)
	lbl.position = world_pos
	add_child(lbl)
	_toasts.append({"node": lbl, "life": 1.35, "max_life": 1.35})

func step_fx(dt: float, t_sec: float) -> void:
	# Pulse concentric landing ring
	if _aim_root.visible:
		var p := 1.0 + sin(t_sec * 10.0) * 0.08
		_aim_ring_outer.scale = Vector3(p, 1.0, p)
		_aim_ring_inner.rotation.y = t_sec * 2.5

	# Dust puffs
	for i in range(_puffs.size() - 1, -1, -1):
		var pf: Dictionary = _puffs[i]
		pf["life"] -= dt
		if pf["life"] <= 0.0:
			(pf["node"] as Node3D).queue_free()
			_puffs.remove_at(i)
			continue
		var frac: float = 1.0 - float(pf["life"]) / float(pf["max_life"])
		var n: Node3D = pf["node"]
		n.position += (pf["vel"] as Vector3) * dt
		var s := 0.55 + frac * 1.15
		n.scale = Vector3(s, s, s)
		(pf["mat"] as StandardMaterial3D).albedo_color.a = (1.0 - frac) * 0.78

	# Sparks
	for i in range(_sparks.size() - 1, -1, -1):
		var sp: Dictionary = _sparks[i]
		sp["life"] -= dt
		if sp["life"] <= 0.0:
			(sp["node"] as Node3D).queue_free()
			_sparks.remove_at(i)
			continue
		var v: Vector3 = sp["vel"]
		v.y -= 9.5 * dt
		sp["vel"] = v
		(sp["node"] as Node3D).position += v * dt

	# Shockwave rings
	for i in range(_rings.size() - 1, -1, -1):
		var rg: Dictionary = _rings[i]
		rg["life"] -= dt
		if rg["life"] <= 0.0:
			(rg["node"] as Node3D).queue_free()
			_rings.remove_at(i)
			continue
		var frac: float = 1.0 - float(rg["life"]) / float(rg["max_life"])
		var s := 0.35 + frac * 1.85
		(rg["node"] as Node3D).scale = Vector3(s, 1.0, s)
		(rg["mat"] as StandardMaterial3D).albedo_color.a = (1.0 - frac) * 0.75

	# World Toasts
	for i in range(_toasts.size() - 1, -1, -1):
		var ts: Dictionary = _toasts[i]
		ts["life"] -= dt
		if ts["life"] <= 0.0:
			(ts["node"] as Node3D).queue_free()
			_toasts.remove_at(i)
			continue
		var lbl: Label3D = ts["node"]
		lbl.position.y += dt * 0.42
		lbl.modulate.a = clampf(float(ts["life"]) / 0.45, 0.0, 1.0)

	# Raindrops
	for d in _rain_nodes:
		if not d.visible:
			break
		d.position.y -= 13.0 * dt
		d.position.x -= 1.8 * dt
		if d.position.y < -0.9:
			d.position.y = 5.4
			d.position.x = randf_range(-4.0, 4.5)
