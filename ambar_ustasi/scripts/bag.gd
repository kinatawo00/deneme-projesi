class_name Bag
extends RigidBody2D
## Ambara yerleştirilen tek bir bagaj. Yandan görünüşte fizikli bir cisimdir.

const LAYER_WORLD := 1
const LAYER_BAG := 2

var type_id := ""
var def: Dictionary = {}
var weight_kg := 0.0
var tags: Array = []

var dragging := false
var fits_here := true
var load_kg := 0.0           # Üstündeki bagajlardan gelen yük
var over_time := 0.0         # Yük sınırı ne kadar süredir aşılıyor
var crushed := false
var on_floor := false
var supporters: Array = []   # Bu bagajı taşıyan alttaki bagajlar
var before_takeoff := Vector2.ZERO


func setup(p_type: String, p_weight: float) -> void:
	type_id = p_type
	def = GameData.BAGS[p_type]
	weight_kg = p_weight
	tags = def.tags
	mass = max(1.0, weight_kg)
	var mat := PhysicsMaterial.new()
	mat.friction = def.fr
	mat.bounce = 0.0
	mat.rough = def.shape == "sack"
	physics_material_override = mat
	linear_damp = 0.6
	angular_damp = 3.0
	contact_monitor = true
	max_contacts_reported = 10
	continuous_cd = RigidBody2D.CCD_MODE_CAST_SHAPE
	collision_layer = LAYER_BAG
	collision_mask = LAYER_WORLD | LAYER_BAG
	freeze_mode = RigidBody2D.FREEZE_MODE_KINEMATIC
	var cs := CollisionShape2D.new()
	cs.name = "Shape"
	cs.shape = make_shape(def)
	add_child(cs)


func shape_node() -> CollisionShape2D:
	return get_node("Shape") as CollisionShape2D


static func make_shape(d: Dictionary) -> Shape2D:
	var px := GameData.PX_PER_M
	match d.shape:
		"circle":
			var c := CircleShape2D.new()
			c.radius = d.L * 0.5 * px
			return c
		"box":
			var r := RectangleShape2D.new()
			r.size = Vector2(d.L, d.H) * px
			return r
		_:
			var p := ConvexPolygonShape2D.new()
			p.points = outline_points(d, px)
			return p


static func outline_points(d: Dictionary, px: float) -> PackedVector2Array:
	## Bagajın merkezi (0,0) olan dış hattı.
	var l: float = d.L * px * 0.5
	var h: float = d.H * px * 0.5
	var pts := PackedVector2Array()
	match d.shape:
		"circle":
			for i in 20:
				var a := TAU * i / 20.0
				pts.append(Vector2(cos(a), sin(a)) * l)
		"sack":
			pts = PackedVector2Array([
				Vector2(-l, h), Vector2(l, h), Vector2(l * 0.97, h * 0.1),
				Vector2(l * 0.7, -h * 0.85), Vector2(l * 0.3, -h), Vector2(-l * 0.3, -h),
				Vector2(-l * 0.7, -h * 0.85), Vector2(-l * 0.97, h * 0.1)])
		"round":
			var c: float = min(h * 0.6, 0.07 * px)
			pts = PackedVector2Array([
				Vector2(-l + c, -h), Vector2(l - c, -h), Vector2(l, -h + c), Vector2(l, h - c),
				Vector2(l - c, h), Vector2(-l + c, h), Vector2(-l, h - c), Vector2(-l, -h + c)])
		_:
			pts = PackedVector2Array([Vector2(-l, -h), Vector2(l, -h), Vector2(l, h), Vector2(-l, h)])
	return pts


func _process(_delta: float) -> void:
	queue_redraw()


func _draw() -> void:
	var outline := Color(0.05, 0.05, 0.05)
	if dragging:
		outline = Color(0.3, 1.0, 0.4) if fits_here else Color(1.0, 0.25, 0.2)
	elif crushed:
		outline = Color(1.0, 0.2, 0.2)
	elif load_kg > def.crush * 0.7 and not tags.has("AVIH"):
		outline = Color(1.0, 0.8, 0.1)
	var alpha := 0.75 if dragging else 1.0
	draw_bag(self, def, GameData.PX_PER_M, weight_kg, outline, alpha, crushed)
	if "AVIH" in tags and not dragging:
		# Horlayan kedi
		var t := Time.get_ticks_msec() / 1000.0
		var font := ThemeDB.fallback_font
		var top: float = -def.H * GameData.PX_PER_M * 0.5
		for i in 3:
			var ph := fmod(t * 0.6 + i * 0.33, 1.0)
			var c := Color(1, 1, 1, 1.0 - ph)
			draw_string(font, Vector2(10 + i * 9 + ph * 10, top - 6 - ph * 26), "z" if i < 2 else "Z", HORIZONTAL_ALIGNMENT_LEFT, -1, 12 + i * 3, c)


static func draw_bag(ci: CanvasItem, d: Dictionary, px: float, weight: float,
		outline := Color(0.05, 0.05, 0.05), alpha := 1.0, is_crushed := false) -> void:
	## Bagajı verilen tuvale çizer (dünyada ve bant üzerinde ortak kullanılır).
	var pts := outline_points(d, px)
	var col: Color = d.color
	col.a = alpha
	ci.draw_colored_polygon(pts, col)
	var closed := pts.duplicate()
	closed.append(pts[0])
	ci.draw_polyline(closed, outline, 2.0, true)
	var l: float = d.L * px * 0.5
	var h: float = d.H * px * 0.5
	var font := ThemeDB.fallback_font
	var light: bool = col.get_luminance() < 0.45
	var ink := Color(1, 1, 1, alpha) if light else Color(0.05, 0.05, 0.05, alpha)
	# Kulp / tekerlek gibi küçük ayrıntılar
	if d.shape == "box" and d.L < 1.0 and d.H > 0.2:
		ci.draw_line(Vector2(-l * 0.25, -h - 4), Vector2(l * 0.25, -h - 4), outline, 3.0)
	if "AVIH" in d.tags:
		for i in range(1, 6):
			var x := -l + 2.0 * l * i / 6.0
			ci.draw_line(Vector2(x, -h + 4), Vector2(x, h - 4), Color(0.4, 0.4, 0.45, alpha), 2.0)
	if is_crushed:
		ci.draw_polyline(PackedVector2Array([Vector2(-l * 0.5, -h), Vector2(-l * 0.2, 0), Vector2(-l * 0.35, h * 0.4), Vector2(0, h)]), Color(0.1, 0.0, 0.0, alpha), 2.0)
	# Yazılar
	var fs := int(clamp(h * 0.75, 10.0, 15.0))
	if h * 2.0 >= 22.0:
		var txt := "%d kg" % int(round(weight))
		ci.draw_string(font, Vector2(-l, fs * 0.35), txt, HORIZONTAL_ALIGNMENT_CENTER, l * 2.0, fs, ink)
	var tag_y := -h + fs + 2.0
	if "HEAVY" in d.tags:
		ci.draw_rect(Rect2(l - 46, -h + 2, 44, fs + 3), Color(1.0, 0.55, 0.05, alpha))
		ci.draw_string(font, Vector2(l - 46, -h + fs), "HEAVY", HORIZONTAL_ALIGNMENT_CENTER, 44, fs - 2, Color(0, 0, 0, alpha))
	if "KIRILIR" in d.tags:
		ci.draw_rect(Rect2(-l * 0.5, -h, l, h * 2.0), Color(0.9, 0.1, 0.1, 0.55 * alpha))
		ci.draw_string(font, Vector2(-l, h * 0.4), "KIRILIR", HORIZONTAL_ALIGNMENT_CENTER, l * 2.0, max(9, fs - 3), Color(1, 1, 1, alpha))
	if "UP" in d.tags:
		var a := Vector2(0, -h + 5)
		ci.draw_line(a, a + Vector2(0, h * 0.9), Color(0.1, 0.1, 0.1, alpha), 3.0)
		ci.draw_colored_polygon(PackedVector2Array([a + Vector2(-7, 9), a, a + Vector2(7, 9)]), Color(0.1, 0.1, 0.1, alpha))
	if "AVIH" in d.tags:
		ci.draw_string(font, Vector2(-l, tag_y), "AVIH", HORIZONTAL_ALIGNMENT_CENTER, l * 2.0, fs, Color(0.75, 0.1, 0.1, alpha))
	if "DG" in d.tags:
		var c := Vector2(l - 18, -h + 18)
		var dia := PackedVector2Array([c + Vector2(0, -14), c + Vector2(14, 0), c + Vector2(0, 14), c + Vector2(-14, 0)])
		ci.draw_colored_polygon(dia, Color(1.0, 0.85, 0.0, alpha))
		ci.draw_string(font, c + Vector2(-14, 5), "Li", HORIZONTAL_ALIGNMENT_CENTER, 28, 12, Color(0, 0, 0, alpha))


func world_aabb() -> Rect2:
	## Dönmüş hâliyle dünya koordinatında kapsayan dikdörtgen.
	var pts := outline_points(def, GameData.PX_PER_M)
	var xf := global_transform
	var r := Rect2(xf * pts[0], Vector2.ZERO)
	for p in pts:
		r = r.expand(xf * p)
	return r


func is_upright() -> bool:
	var a := wrapf(rotation, -PI, PI)
	return abs(a) < deg_to_rad(25.0)
