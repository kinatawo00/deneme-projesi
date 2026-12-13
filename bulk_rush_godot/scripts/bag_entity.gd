class_name BagEntity
extends Node3D

var bag_id: int = 0
var type_key: String = "M"
var spec: Dictionary = {}
var base_color: Color = Color.WHITE

var w: float = 0.68
var d: float = 0.46
var h: float = 0.28
var mass: float = 18.0

var pos: Vector3 = Vector3.ZERO
var vel: Vector3 = Vector3.ZERO
var yaw: float = 0.0
var target_yaw: float = 0.0
var rot_hop: float = 0.0
var squash: float = 0.0
var wobble_time: float = 0.0
var tilt_z: float = 0.0

var state: String = "belt" # belt | flying | hold | ejected
var door_cooldown: float = 0.0
var interlocked: bool = false
var burst: bool = false
var brake_locked: bool = true
var strapped: bool = true
var dgr_damaged: bool = false
var no_show: bool = false
var ceiling_breach: bool = false
var ceiling_near: bool = false

var visual: Node3D = null
var shadow_disc: MeshInstance3D = null
var strap_mesh: MeshInstance3D = null
var interlock_ring: MeshInstance3D = null
var badge_3d: Label3D = null
var tag_node: Node3D = null

func setup(p_id: int, p_type: String, start_pos: Vector3) -> void:
	bag_id = p_id
	type_key = p_type
	spec = GameData.BAG_SPECS[p_type]
	w = float(spec["w"])
	d = float(spec["d"])
	h = float(spec["h"])
	mass = float(spec["mass"])
	pos = start_pos
	brake_locked = not bool(spec.get("rolling", false))
	strapped = not bool(spec.get("dgr", false))

	if spec.has("color"):
		base_color = spec["color"]
	else:
		base_color = GameData.SUITCASE_PALETTE[p_id % GameData.SUITCASE_PALETTE.size()]

	visual = MeshFactory.build_bag_visual(type_key, base_color)
	add_child(visual)
	tag_node = visual.get_node_or_null("BaggageTag")

	# Soft contact drop shadow disc
	shadow_disc = MeshInstance3D.new()
	var sm := CylinderMesh.new()
	sm.top_radius = maxf(w, d) * 0.48
	sm.bottom_radius = maxf(w, d) * 0.48
	sm.height = 0.008
	sm.radial_segments = 16
	shadow_disc.mesh = sm
	var sh_mat := StandardMaterial3D.new()
	sh_mat.albedo_color = Color(0.05, 0.07, 0.10, 0.34)
	sh_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	sh_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	shadow_disc.material_override = sh_mat
	shadow_disc.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(shadow_disc)

	# Golden Brick Interlock bottom highlight
	interlock_ring = MeshInstance3D.new()
	interlock_ring.mesh = BoxMesh.new()
	(interlock_ring.mesh as BoxMesh).size = Vector3(w * 1.04, 0.024, d * 1.04)
	interlock_ring.position = Vector3(0, -h * 0.45, 0)
	interlock_ring.material_override = MeshFactory.make_mat(Color(0.22, 0.92, 0.56), 0.2, 0.0, Color(0.22, 0.95, 0.55), 1.4)
	interlock_ring.visible = false
	visual.add_child(interlock_ring)

	# Floating 3D crisp diegetic status badge (only shown when action needed!)
	badge_3d = Label3D.new()
	badge_3d.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	badge_3d.no_depth_test = true
	badge_3d.font_size = 42
	badge_3d.pixel_size = 0.0046
	badge_3d.outline_size = 10
	badge_3d.outline_modulate = Color(0.06, 0.09, 0.14, 0.95)
	badge_3d.position = Vector3(0, h * 0.85 + 0.16, 0)
	badge_3d.visible = false
	add_child(badge_3d)

	position = pos

func get_extents() -> Vector3:
	var c := absf(cos(yaw))
	var s := absf(sin(yaw))
	return Vector3((w * c + d * s) * 0.5, h * 0.5, (w * s + d * c) * 0.5)

func trigger_rotate_90() -> void:
	target_yaw += PI * 0.5
	rot_hop = 1.0
	squash = 0.35

func trigger_landing_squash(strength: float = 0.6) -> void:
	squash = clampf(strength, 0.2, 1.0)

func set_burst_visual(is_burst: bool) -> void:
	burst = is_burst
	if visual:
		var body := visual.get_node_or_null("MainBody")
		if body:
			body.scale = Vector3(1.22, 0.52, 1.22) if is_burst else Vector3.ONE

func set_brake_locked_visual() -> void:
	brake_locked = true
	if visual:
		var gmat := MeshFactory.make_mat(Color(0.16, 0.88, 0.45), 0.3, 0.1, Color(0.14, 0.86, 0.42), 1.2)
		for i in range(4):
			var wn := visual.get_node_or_null("Wheel_%d" % i)
			if wn and wn is MeshInstance3D:
				wn.material_override = gmat

func attach_dgr_strap(anchor_pos: Vector3) -> void:
	strapped = true
	if strap_mesh:
		strap_mesh.queue_free()
	strap_mesh = MeshInstance3D.new()
	var dist := Vector2(anchor_pos.x - pos.x, anchor_pos.z - pos.z).length()
	strap_mesh.mesh = BoxMesh.new()
	(strap_mesh.mesh as BoxMesh).size = Vector3(0.06, 0.025, maxf(0.2, dist))
	strap_mesh.material_override = MeshFactory.make_mat(Color(0.99, 0.80, 0.08), 0.3, 0.1, Color(0.99, 0.78, 0.08), 0.7)
	get_parent().add_child(strap_mesh)
	strap_mesh.position = Vector3((pos.x + anchor_pos.x) * 0.5, 0.06, (pos.z + anchor_pos.z) * 0.5)
	strap_mesh.rotation.y = atan2(anchor_pos.x - pos.x, anchor_pos.z - pos.z)

func cleanup_extras() -> void:
	if strap_mesh and is_instance_valid(strap_mesh):
		strap_mesh.queue_free()

func update_visuals(dt: float, t_sec: float, ground_y: float) -> void:
	position = pos
	visual.rotation = Vector3(0.0, yaw, tilt_z)

	# Juicy squash & stretch recovery!
	if squash > 0.001:
		squash = maxf(0.0, squash - dt * 5.2)
		var sy := 1.0 - sin(squash * PI) * 0.24
		var sxz := 1.0 + sin(squash * PI) * 0.14
		visual.scale = Vector3(sxz, sy, sxz)
	else:
		visual.scale = Vector3.ONE

	# Fluttering barcode tag while airborne
	if tag_node:
		if state == "flying":
			tag_node.rotation.z = -0.25 + sin(t_sec * 32.0 + float(bag_id)) * 0.5
		else:
			tag_node.rotation.z = -0.22

	# Drop shadow stays glued to floor or lower stack!
	if shadow_disc:
		var h_above := maxf(0.0, (pos.y - h * 0.5) - ground_y)
		shadow_disc.global_position = Vector3(global_position.x, ground_y + 0.012, global_position.z)
		var sc := clampf(1.0 - h_above * 0.25, 0.42, 1.0)
		shadow_disc.scale = Vector3(sc, 1.0, sc)
		shadow_disc.visible = (state != "ejected")

	# Brick Interlock green edge highlight
	if interlock_ring:
		interlock_ring.visible = interlocked

	# Diegetic crisis badge
	if badge_3d:
		if state == "hold":
			if no_show:
				badge_3d.text = "NO-SHOW! DISARI CEK"
				badge_3d.modulate = Color(1.0, 0.28, 0.30)
				badge_3d.visible = true
				var pulse := 0.75 + 0.25 * sin(t_sec * 12.0)
				visual.scale *= Vector3(pulse * 0.08 + 0.96, pulse * 0.08 + 0.96, pulse * 0.08 + 0.96)
			elif ceiling_breach:
				badge_3d.text = "5 CM IHLALI!"
				badge_3d.modulate = Color(1.0, 0.26, 0.28)
				badge_3d.visible = true
			elif bool(spec.get("rolling", false)) and not brake_locked:
				badge_3d.text = "2x TIK: FREN"
				badge_3d.modulate = Color(0.22, 0.92, 1.0)
				badge_3d.visible = true
			elif bool(spec.get("dgr", false)) and not strapped:
				badge_3d.text = "KAYIS SURUKLE"
				badge_3d.modulate = Color(1.0, 0.85, 0.18)
				badge_3d.visible = true
			else:
				badge_3d.visible = false
		else:
			badge_3d.visible = false
