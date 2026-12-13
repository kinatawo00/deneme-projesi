extends Node2D
## Yükleme ekranı: ambarlar, bant yükleyici, sürükle-bırak, CG, ağlar,
## kalkış simülasyonu ve puanlama.

const PX := GameData.PX_PER_M
const TIME_SCALE := 5.0          # 1 gerçek saniye = 5 oyun saniyesi
const BELT_MAX := 3
const TAKEOFF_DEG := 12.0
const LATE_LIMIT_S := 15 * 60.0
const TOP_H := 64.0
const OVERVIEW_H := 74.0
const BELT_H := 150.0

var flight: Dictionary
var ac: Dictionary
var holds: Array = []            # {def, rect, body, nets_on, net_bodies}

var remaining: Array = []        # Henüz banda gelmemiş bagajlar {type, w}
var belt: Array = []             # Bantta bekleyenler (en fazla 3)
var bags: Array = []             # Ambara konmuş Bag nesneleri
var socks: Array = []            # Açılan bavuldan saçılanlar

var started := false
var finished := false
var real_elapsed := 0.0
var spawn_timer := 0.0
var spawn_interval := 4.0
var load_timer := 0.0
var tip_timer := -1.0
var event_at := -1.0
var event_done := false
var placed_count := 0
var tutorial_step := 0

var drag_bag: Bag = null
var drag_origin := ""            # "belt" veya "world"
var drag_item: Dictionary = {}
var drag_slot := 0
var drag_prev := Transform2D.IDENTITY
var drag_offset := Vector2.ZERO
var selected: Bag = null
var panning := false
var last_tap_bag: Bag = null
var last_tap_time := 0.0

var stats := {"dropped": 0, "wrong_reject": 0, "right_reject": 0}

# CG modeli
var base_w := 0.0
var base_moment := 0.0
var target_mac := 0.0
var lim_fwd := 0.0
var lim_aft := 0.0
var green_half := 0.0
var bar_min := 0.0
var bar_max := 0.0
var lir_fwd_kg := 0.0
var lir_aft_kg := 0.0

var rng := RandomNumberGenerator.new()

# Düğümler
var world: Node2D
var art: HoldArt
var bag_layer: Node2D
var camera: Camera2D
var ui: CanvasLayer
var time_label: Label
var cg_bar: CgBar
var overview: Overview
var belt_view: BeltView
var toast: Label
var toast_time := 0.0
var banner: PanelContainer
var banner_label: Label
var tip_label: Label
var brief: Control
var net_button: Button
var view_w := 1280.0


func _ready() -> void:
	flight = Oyun.flight()
	spawn_interval = flight.spawn
	ac = GameData.AIRCRAFT[flight.aircraft]
	rng.seed = hash(flight.id)
	_build_world()
	_build_bag_list()
	_compute_cg_model()
	_build_ui()
	_jump_camera(holds[0].rect.get_center().x)
	if Oyun.args.has("autoplay"):
		spawn_interval = float(Oyun.args.get("spawn", "1.0"))
		_start()
	else:
		_show_brief()


func _exit_tree() -> void:
	PhysicsServer2D.area_set_param(get_world_2d().space, PhysicsServer2D.AREA_PARAM_GRAVITY_VECTOR, Vector2.DOWN)


# ---------------------------------------------------------------- kurulum

func _build_world() -> void:
	world = Node2D.new()
	world.name = "World"
	add_child(world)
	art = HoldArt.new()
	art.game = self
	world.add_child(art)
	for hd in ac.holds:
		var rect := GameData.hold_rect_px(hd)
		var body := StaticBody2D.new()
		body.collision_layer = Bag.LAYER_WORLD
		body.collision_mask = 0
		var mat := PhysicsMaterial.new()
		mat.friction = 0.6
		body.physics_material_override = mat
		world.add_child(body)
		var t := 60.0
		_add_box(body, Rect2(rect.position.x - t, rect.end.y, rect.size.x + 2 * t, t))        # taban
		_add_box(body, Rect2(rect.position.x - t, rect.position.y - t, rect.size.x + 2 * t, t)) # tavan
		_add_box(body, Rect2(rect.position.x - t, rect.position.y, t, rect.size.y))            # ön duvar
		_add_box(body, Rect2(rect.end.x, rect.position.y, t, rect.size.y))                     # arka duvar
		body.add_to_group("hold_body")
		holds.append({"def": hd, "rect": rect, "body": body, "nets_on": false, "net_bodies": []})
	bag_layer = Node2D.new()
	bag_layer.name = "Bags"
	world.add_child(bag_layer)
	camera = Camera2D.new()
	camera.ignore_rotation = false
	camera.zoom = Vector2(1.3, 1.3)
	world.add_child(camera)
	camera.make_current()


func _add_box(body: StaticBody2D, r: Rect2) -> void:
	var cs := CollisionShape2D.new()
	var sh := RectangleShape2D.new()
	sh.size = r.size
	cs.shape = sh
	cs.position = r.get_center()
	body.add_child(cs)


func _build_bag_list() -> void:
	var list: Array = []
	for t in flight.bags:
		for i in int(flight.bags[t]):
			var wr: Array = GameData.BAGS[t].w
			list.append({"type": t, "w": float(rng.randi_range(int(wr[0]), int(wr[1])))})
	# Karıştır (aynı uçuş hep aynı sırayla gelir)
	for i in range(list.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var tmp = list[i]
		list[i] = list[j]
		list[j] = tmp
	remaining = list


func _is_fwd(hd: Dictionary) -> bool:
	return (hd.x0 + hd.x1) * 0.5 < ac.wing_x


func _compute_cg_model() -> void:
	## Uçuşun hedef CG'sine göre, bagajsız uçağın (yolcu ve yakıt dahil) momentini kurar.
	var w_total := 0.0
	for it in remaining:
		if not "DG" in GameData.BAGS[it.type].tags:
			w_total += it.w
	var xf := 0.0
	var lf := 0.0
	var xa := 0.0
	var la := 0.0
	for hd in ac.holds:
		var c: float = (hd.x0 + hd.x1) * 0.5
		var l: float = hd.x1 - hd.x0
		if _is_fwd(hd):
			xf += c * l
			lf += l
		else:
			xa += c * l
			la += l
	xf /= lf
	xa /= la
	var s: float = flight.ideal_fwd
	target_mac = flight.target_mac
	base_w = ac.base_weight
	var t_m: float = ac.lemac + target_mac / 100.0 * ac.mac
	base_moment = (base_w + w_total) * t_m - w_total * (s * xf + (1.0 - s) * xa)
	var all_fwd := _mac_of(base_moment + w_total * xf, w_total)
	var all_aft := _mac_of(base_moment + w_total * xa, w_total)
	var span: float = abs(all_aft - all_fwd)
	var half: float = max(0.25, span * flight.tol)
	lim_fwd = target_mac - half
	lim_aft = target_mac + half
	green_half = half * 0.45
	bar_min = target_mac - span * 0.6
	bar_max = target_mac + span * 0.6
	lir_fwd_kg = w_total * s
	lir_aft_kg = w_total * (1.0 - s)


func _mac_of(moment: float, extra_w: float) -> float:
	var x := moment / (base_w + extra_w)
	return (x - ac.lemac) / ac.mac * 100.0


func current_cg() -> float:
	var m := base_moment
	var w := 0.0
	for b in bags:
		if b.dragging:
			continue
		m += b.weight_kg * (b.global_position.x / PX)
		w += b.weight_kg
	return _mac_of(m, w)


func hold_kg(i: int) -> float:
	var r: Rect2 = holds[i].rect
	var kg := 0.0
	for b in bags:
		if not b.dragging and r.grow(4).has_point(b.global_position):
			kg += b.weight_kg
	return kg


func hold_of(b: Bag) -> int:
	for i in holds.size():
		if holds[i].rect.grow(4).has_point(b.global_position):
			return i
	return -1


# ---------------------------------------------------------------- arayüz

func _build_ui() -> void:
	ui = CanvasLayer.new()
	add_child(ui)
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.add_child(root)

	var top := PanelContainer.new()
	top.set_anchors_preset(Control.PRESET_TOP_WIDE)
	top.custom_minimum_size.y = TOP_H
	top.add_theme_stylebox_override("panel", _flat(Color(0.1, 0.11, 0.13, 0.95)))
	root.add_child(top)
	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 12)
	top.add_child(hb)
	var menu := _button("Menü", func(): _go_menu())
	hb.add_child(menu)
	var vb := VBoxContainer.new()
	vb.custom_minimum_size.x = 250
	hb.add_child(vb)
	var title := Label.new()
	title.text = "%s · %s → %s" % [flight.title, flight.airport, flight.dest]
	title.add_theme_font_size_override("font_size", 15)
	vb.add_child(title)
	time_label = Label.new()
	time_label.add_theme_font_size_override("font_size", 15)
	vb.add_child(time_label)
	cg_bar = CgBar.new()
	cg_bar.game = self
	cg_bar.custom_minimum_size = Vector2(380, 56)
	hb.add_child(cg_bar)
	var spacer := Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	spacer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hb.add_child(spacer)
	hb.add_child(_button("Döndür", func(): rotate_selected()))
	net_button = _button("Ağları ger", func(): toggle_nets())
	hb.add_child(net_button)
	hb.add_child(_button("Kapıları kapat", func(): finish_loading()))

	overview = Overview.new()
	overview.game = self
	overview.set_anchors_preset(Control.PRESET_TOP_WIDE)
	overview.offset_top = TOP_H
	overview.offset_bottom = TOP_H + OVERVIEW_H
	root.add_child(overview)

	belt_view = BeltView.new()
	belt_view.game = self
	belt_view.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	belt_view.offset_top = -BELT_H
	root.add_child(belt_view)

	toast = Label.new()
	toast.set_anchors_preset(Control.PRESET_CENTER_TOP)
	toast.offset_top = TOP_H + OVERVIEW_H + 8
	toast.offset_left = -400
	toast.offset_right = 400
	toast.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast.add_theme_font_size_override("font_size", 20)
	toast.add_theme_color_override("font_outline_color", Color.BLACK)
	toast.add_theme_constant_override("outline_size", 6)
	toast.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(toast)

	tip_label = Label.new()
	tip_label.set_anchors_preset(Control.PRESET_CENTER)
	tip_label.offset_left = -420
	tip_label.offset_right = 420
	tip_label.offset_top = -150
	tip_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tip_label.add_theme_font_size_override("font_size", 24)
	tip_label.add_theme_color_override("font_color", Color(1, 0.3, 0.25))
	tip_label.add_theme_color_override("font_outline_color", Color.BLACK)
	tip_label.add_theme_constant_override("outline_size", 8)
	tip_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(tip_label)

	banner = PanelContainer.new()
	banner.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	banner.offset_top = -BELT_H - 58
	banner.offset_bottom = -BELT_H - 6
	banner.offset_left = 140
	banner.offset_right = -140
	banner.add_theme_stylebox_override("panel", _flat(Color(0.98, 0.93, 0.75, 0.96)))
	banner.mouse_filter = Control.MOUSE_FILTER_IGNORE
	banner_label = Label.new()
	banner_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	banner_label.add_theme_color_override("font_color", Color(0.15, 0.12, 0.05))
	banner_label.add_theme_font_size_override("font_size", 16)
	banner.add_child(banner_label)
	banner.visible = false
	root.add_child(banner)


func _flat(c: Color) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = c
	s.content_margin_left = 10
	s.content_margin_right = 10
	s.content_margin_top = 6
	s.content_margin_bottom = 6
	s.corner_radius_bottom_left = 6
	s.corner_radius_bottom_right = 6
	s.corner_radius_top_left = 6
	s.corner_radius_top_right = 6
	return s


func _button(text: String, cb: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(100, 48)
	b.add_theme_font_size_override("font_size", 17)
	b.focus_mode = Control.FOCUS_NONE
	b.pressed.connect(cb)
	return b


func _show_brief() -> void:
	brief = ColorRect.new()
	(brief as ColorRect).color = Color(0, 0, 0, 0.6)
	brief.set_anchors_preset(Control.PRESET_FULL_RECT)
	ui.add_child(brief)
	var panel := PanelContainer.new()
	panel.set_anchors_preset(Control.PRESET_CENTER)
	panel.offset_left = -330
	panel.offset_right = 330
	panel.offset_top = -250
	panel.offset_bottom = 250
	panel.add_theme_stylebox_override("panel", _flat(Color(0.13, 0.15, 0.18)))
	brief.add_child(panel)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 8)
	panel.add_child(vb)
	var specials := {}
	var total := 0
	for it in remaining:
		total += 1
		var d: Dictionary = GameData.BAGS[it.type]
		if not it.type in GameData.SUITCASES:
			specials[d.name] = int(specials.get(d.name, 0)) + 1
	var sp := []
	for k in specials:
		sp.append("%s ×%d" % [k, specials[k]])
	var lines := [
		"[b]%s[/b]" % flight.title,
		"%s · %s → %s · Kalkış %s" % [ac.name, flight.airport, flight.dest, flight.dep],
		"",
		"Yolcular: %s" % flight.pax,
		"Bagaj: %d parça. Özel: %s" % [total, ", ".join(sp) if sp.size() > 0 else "yok"],
		"Yükleme talimatı (LIR): ön ambarlar ≈ %d kg · arka ambarlar ≈ %d kg" % [int(lir_fwd_kg), int(lir_aft_kg)],
		"Hedef CG: %%%.1f MAC (izin verilen %%%.1f – %%%.1f)" % [target_mac, lim_fwd, lim_aft],
		"",
		"Süre: kalkışa %d dakika (1 gerçek saniye = 5 oyun saniyesi)." % int(flight.game_minutes),
		"Banttan bagajı tut, ambara sürükle, bırak. İki kez dokun ya da Döndür'e bas: 90° döner.",
		"Kalkıştan önce her ambarda ağları ger. Kedi kafesi ısıtmalı bölmeye; tehlikeli eşyayı banttaki REDDET kutusuna at.",
	]
	var rt := RichTextLabel.new()
	rt.bbcode_enabled = true
	rt.fit_content = true
	rt.custom_minimum_size = Vector2(620, 380)
	rt.add_theme_font_size_override("normal_font_size", 17)
	rt.add_theme_font_size_override("bold_font_size", 24)
	rt.text = "\n".join(lines)
	vb.add_child(rt)
	var go := _button("Yüklemeye başla", func():
		brief.queue_free()
		_start())
	go.custom_minimum_size = Vector2(260, 56)
	go.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	vb.add_child(go)


func _start() -> void:
	started = true
	spawn_timer = spawn_interval  # ilk bagaj hemen gelsin
	event_at = -1.0
	if flight.tutorial:
		_set_banner("Rampa şefi: Banttan bir bagajı tut ve yukarıdaki ambara sürükle. Önce ön ambarı doldur.")


func _set_banner(t: String) -> void:
	banner_label.text = t
	banner.visible = t != ""


func show_toast(t: String, secs := 2.5) -> void:
	toast.text = t
	toast_time = secs


# ---------------------------------------------------------------- döngü

func _process(delta: float) -> void:
	view_w = get_viewport_rect().size.x
	if toast_time > 0.0:
		toast_time -= delta
		if toast_time <= 0.0:
			toast.text = ""
	if started and not finished:
		real_elapsed += delta
		_spawn(delta)
		_check_tail_tip(delta)
		_maybe_event()
		if remaining_game_s() < -LATE_LIMIT_S:
			_fail("Rötar 15 dakikayı geçti: uçuş iptal edildi.")
		load_timer -= delta
		if load_timer <= 0.0:
			load_timer = 0.25
			_compute_loads(0.25)
		if Oyun.args.has("autoplay"):
			_autoplay_step()
	if Oyun.args.has("dbg") and Time.get_ticks_msec() - _dbg_ms > 1000:
		_dbg_ms = Time.get_ticks_msec()
		var mv := 0
		for bb in bags:
			if not bb.sleeping: mv += 1
		printerr("DBG t=%.1f belt=%d rem=%d bags=%d moving=%d drag=%s nets=%s" % [real_elapsed, belt.size(), remaining.size(), bags.size(), mv, str(drag_bag), str(holds.map(func(h): return h.nets_on))])
	_update_time_label()
	_clamp_camera()
	_handle_shot()


func remaining_game_s() -> float:
	return flight.game_minutes * 60.0 - real_elapsed * TIME_SCALE


func _update_time_label() -> void:
	var r := remaining_game_s()
	var sign := "" if r >= 0 else "-"
	r = abs(r)
	time_label.text = "Kalkış %s · %s %s%02d:%02d" % [flight.dep, "kalan" if sign == "" else "GECİKME", sign, int(r) / 60, int(r) % 60]
	if remaining_game_s() < 120:
		time_label.add_theme_color_override("font_color", Color(1, 0.35, 0.3))
	elif remaining_game_s() < 300:
		time_label.add_theme_color_override("font_color", Color(1, 0.85, 0.3))


func _spawn(delta: float) -> void:
	if remaining.is_empty():
		return
	spawn_timer += delta
	if spawn_timer < spawn_interval:
		return
	spawn_timer = 0.0
	if belt.size() >= BELT_MAX:
		var fell = belt.pop_front()
		remaining.append(fell)
		stats.dropped += 1
		show_toast("Bir bagaj banttan düştü! Yer ekibi geri getiriyor.")
	belt.append(remaining.pop_front())


func _check_tail_tip(delta: float) -> void:
	var fwd := 0.0
	var aft := 0.0
	for i in holds.size():
		if _is_fwd(holds[i].def):
			fwd += hold_kg(i)
		else:
			aft += hold_kg(i)
	if aft - fwd > ac.tail_tip_kg:
		if tip_timer < 0.0:
			tip_timer = 5.0
		tip_timer -= delta
		tip_label.text = "DİKKAT: Kuyruk ağır! Uçak kuyruğa oturmak üzere.\nÖn ambara ağırlık ekle: %.1f sn" % max(0.0, tip_timer)
		if tip_timer <= 0.0:
			tip_label.text = ""
			_tail_tip_fail()
	else:
		tip_timer = -1.0
		tip_label.text = ""


func _maybe_event() -> void:
	if not flight.event or event_done:
		return
	if event_at < 0.0:
		var total: float = spawn_interval * (remaining.size() + belt.size() + bags.size())
		event_at = total * rng.randf_range(0.4, 0.6)
	if real_elapsed < event_at:
		return
	var cands := []
	for b in bags:
		if not b.dragging and b.type_id in GameData.SUITCASES:
			cands.append(b)
	if cands.is_empty():
		return
	event_done = true
	var b: Bag = cands[rng.randi_range(0, cands.size() - 1)]
	var colors := [Color(0.95, 0.85, 0.1), Color(0.9, 0.3, 0.5), Color(0.3, 0.6, 0.95), Color(0.95, 0.95, 0.95)]
	for i in 4:
		var s := Sock.new()
		s.color = colors[i]
		s.duck = i == 0
		var hr: Rect2 = holds[max(0, hold_of(b))].rect
		var sx: float = clamp(b.global_position.x + rng.randf_range(-40, 40), hr.position.x + 20, hr.end.x - 20)
		s.position = Vector2(sx, hr.position.y + 16)
		bag_layer.add_child(s)
		s.apply_central_impulse(Vector2(rng.randf_range(-60, 60), rng.randf_range(-120, -60)))
		socks.append(s)
	show_toast("Bir bavul kendi kendine açıldı! Saçılan çoraplara dokunarak topla.", 4.0)


func _compute_loads(dt: float) -> void:
	## Her bagajın altındaki destekleri bulur ve üstüne binen yükü hesaplar.
	var space := get_world_2d().direct_space_state
	for b in bags:
		b.supporters = []
		b.on_floor = false
		b.load_kg = 0.0
		if b.dragging:
			continue
		var q := PhysicsShapeQueryParameters2D.new()
		q.shape = _query_shape(b)
		q.transform = b.global_transform.translated(Vector2(0, 5))
		q.collision_mask = Bag.LAYER_WORLD | Bag.LAYER_BAG
		q.exclude = [b.get_rid()]
		for hit in space.intersect_shape(q, 16):
			var c = hit.collider
			if c is Bag and not c.dragging and c.global_position.y > b.global_position.y + 3.0:
				b.supporters.append(c)
			elif c is StaticBody2D and c.is_in_group("hold_body"):
				b.on_floor = true
	var memo := {}
	for b in bags:
		if not b.dragging:
			b.load_kg = _load_on(b, memo, 0)
	for b in bags:
		if b.dragging or b.crushed:
			continue
		if b.load_kg > b.def.crush and not "AVIH" in b.tags:
			b.over_time += dt
			if b.over_time >= 1.0:
				b.crushed = true
				show_toast("Çatırt! %s ezildi." % b.def.name)
		else:
			b.over_time = 0.0


func _load_on(a: Bag, memo: Dictionary, depth: int) -> float:
	if memo.has(a):
		return memo[a]
	if depth > 40:
		return 0.0
	var total := 0.0
	for c in bags:
		if c == a or c.dragging or not a in c.supporters:
			continue
		var n: float = c.supporters.size() + (1 if c.on_floor else 0)
		total += (c.weight_kg + _load_on(c, memo, depth + 1)) / max(1.0, n)
	memo[a] = total
	return total


var _qshapes := {}

func _query_shape(b: Bag) -> Shape2D:
	## Komşu bagajlara tam temas çakışma sayılmasın diye biraz küçültülmüş şekil.
	if _qshapes.has(b.type_id):
		return _qshapes[b.type_id]
	var d := b.def
	var sh: Shape2D
	match d.shape:
		"circle":
			var c := CircleShape2D.new()
			c.radius = d.L * 0.5 * PX - 0.75
			sh = c
		"box":
			var r := RectangleShape2D.new()
			r.size = Vector2(d.L * PX - 1.5, max(2.0, d.H * PX - 1.5))
			sh = r
		_:
			var p := ConvexPolygonShape2D.new()
			var pts := Bag.outline_points(d, PX)
			var k := Vector2(1.0 - 1.5 / (d.L * PX), 1.0 - 1.5 / (d.H * PX))
			for i in pts.size():
				pts[i] = pts[i] * k
			p.points = pts
			sh = p
	_qshapes[b.type_id] = sh
	return sh


# ---------------------------------------------------------------- girdi

func world_mouse() -> Vector2:
	return world.get_global_mouse_position()


func _unhandled_input(event: InputEvent) -> void:
	if not started or finished:
		return
	if event is InputEventKey and event.pressed and event.keycode == KEY_R:
		rotate_selected()
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			var p := world_mouse()
			var s := _pick_sock(p)
			if s:
				_collect_sock(s)
				return
			var b := pick_bag(p)
			if b:
				_tap_bag(b)
				start_drag_world(b, p)
			else:
				panning = true
		else:
			panning = false
	elif event is InputEventMouseMotion and panning:
		camera.position.x -= event.relative.x / camera.zoom.x


func _input(event: InputEvent) -> void:
	if drag_bag == null:
		return
	if event is InputEventMouseMotion:
		_drag_to(world_mouse())
		get_viewport().set_input_as_handled()
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and not event.pressed:
		end_drag()
		get_viewport().set_input_as_handled()


func _tap_bag(b: Bag) -> void:
	var now := Time.get_ticks_msec() / 1000.0
	if b == last_tap_bag and now - last_tap_time < 0.35:
		selected = b
		last_tap_bag = null
		call_deferred("rotate_selected")
		return
	last_tap_bag = b
	last_tap_time = now


func pick_bag(p: Vector2) -> Bag:
	var best: Bag = null
	var best_d := 1e9
	for b in bags:
		var r: Rect2 = b.world_aabb().grow(12)
		if r.has_point(p):
			var d := p.distance_to(b.global_position)
			if d < best_d:
				best_d = d
				best = b
	return best


func _pick_sock(p: Vector2) -> Sock:
	for s in socks:
		if is_instance_valid(s) and s.global_position.distance_to(p) < 26:
			return s
	return null


func _collect_sock(s: Sock) -> void:
	socks.erase(s)
	s.queue_free()
	show_toast("Toplandı! Kalan: %d" % socks.size(), 1.2)


func start_drag_from_belt(slot: int) -> void:
	if not started or finished or slot >= belt.size() or drag_bag:
		return
	drag_item = belt[slot]
	drag_slot = slot
	belt.remove_at(slot)
	var b := Bag.new()
	b.setup(drag_item.type, drag_item.w)
	bag_layer.add_child(b)
	bags.append(b)
	drag_origin = "belt"
	drag_offset = Vector2.ZERO
	_begin_drag(b)
	_drag_to(world_mouse())


func start_drag_world(b: Bag, p: Vector2) -> void:
	drag_origin = "world"
	drag_prev = b.global_transform
	drag_offset = b.global_position - p
	_begin_drag(b)


func _begin_drag(b: Bag) -> void:
	drag_bag = b
	selected = b
	b.dragging = true
	b.freeze = true
	b.collision_layer = 0
	b.collision_mask = 0
	b.z_index = 10


func _drag_to(p: Vector2) -> void:
	if drag_bag == null:
		return
	drag_bag.global_position = p + drag_offset
	drag_bag.fits_here = can_place(drag_bag, drag_bag.global_position, drag_bag.rotation) >= 0


func end_drag() -> void:
	var b := drag_bag
	if b == null:
		return
	drag_bag = null
	var over_belt := belt_view.get_global_rect().has_point(get_viewport().get_mouse_position())
	if drag_origin == "belt" and over_belt:
		if belt_view.over_reject():
			_reject(b)
		else:
			_return_to_belt(b)
		return
	var spot: Variant = find_spot(b, b.global_position, b.rotation)
	if spot == null:
		if drag_origin == "world":
			_settle(b, drag_prev)
			show_toast("Buraya sığmıyor.", 1.5)
		else:
			_return_to_belt(b)
			show_toast("Buraya sığmıyor: bagaj banda geri kondu.", 1.8)
		return
	var hi := can_place(b, spot as Vector2, b.rotation)
	if drag_origin == "belt" and not _fits_door(b, holds[hi].def):
		_return_to_belt(b)
		show_toast("Kapıdan sığmıyor!", 1.8)
		return
	_settle(b, Transform2D(b.rotation, spot as Vector2))
	if drag_origin == "belt":
		placed_count += 1
		_on_placed(b, hi)


func _settle(b: Bag, xf: Transform2D) -> void:
	if can_place(b, xf.origin + Vector2(0, -3), xf.get_rotation()) >= 0:
		xf.origin += Vector2(0, -3)
	b.dragging = false
	b.z_index = 0
	b.global_transform = xf
	PhysicsServer2D.body_set_state(b.get_rid(), PhysicsServer2D.BODY_STATE_TRANSFORM, xf)
	b.collision_layer = Bag.LAYER_BAG
	b.collision_mask = Bag.LAYER_WORLD | Bag.LAYER_BAG
	b.freeze = false
	b.linear_velocity = Vector2.ZERO
	b.angular_velocity = 0.0
	b.sleeping = false


func _return_to_belt(b: Bag) -> void:
	bags.erase(b)
	b.queue_free()
	belt.insert(min(drag_slot, belt.size()), drag_item)


func _reject(b: Bag) -> void:
	bags.erase(b)
	b.queue_free()
	if "DG" in b.tags:
		stats.right_reject += 1
		show_toast("Doğru karar: lityum pilli scooter bagaj olarak yüklenmez.", 3.0)
	else:
		stats.wrong_reject += 1
		remaining.append(drag_item)
		show_toast("Yanlış red! Bu bagaj yüklenebilirdi. Yeniden banda gelecek.", 3.0)


func _fits_door(b: Bag, hd: Dictionary) -> bool:
	## Bagaj kapıdan boyuna sokulur: en küçük iki ölçüsü kapıya sığmalı.
	var d := b.def
	var dims := [d.L, d.H, min(d.L, 0.45)]  # derinlik bilinmiyor: en fazla 45 cm varsayılır
	dims.sort()
	return dims[0] <= min(hd.door_w, hd.door_h) and dims[1] <= max(hd.door_w, hd.door_h)


func _on_placed(b: Bag, hi: int) -> void:
	if "DG" in b.tags:
		show_toast("Bu bir lityum pilli scooter! Tehlikeli madde ambara konmaz.", 3.0)
	if "AVIH" in b.tags and not holds[hi].def.heated:
		show_toast("Canlı hayvan ısıtmalı bölmeye gitmeli!", 3.0)
	if not flight.tutorial:
		return
	if placed_count == 1:
		_set_banner("Rampa şefi: Güzel. Ağırlar alta, hafifler üste. Arka ambarı ön ambardan çok fazla yüklersen uçak kuyruğa oturur.")
	elif placed_count == 5:
		_set_banner("Rampa şefi: Bagaja iki kez dokun ya da Döndür'e bas: 90° döner. Boş yeri sürükleyerek ambarlar arasında gez; üstteki uçak şemasına da dokunabilirsin.")
	elif placed_count == 10:
		_set_banner("Rampa şefi: Üstteki CG çubuğuna bak: işaret yeşil alanda kalmalı. Ön ve arka ambar kilolarını LIR'e yakın tut.")
	elif remaining.is_empty() and belt.is_empty():
		_set_banner("Rampa şefi: Hepsi yüklendi. Her ambarı ekrana getirip 'Ağları ger', sonra 'Kapıları kapat'.")


func can_place(b: Bag, pos: Vector2, rot: float) -> int:
	## Bagaj verilen konuma sığıyorsa ambarın sırasını, sığmıyorsa -1 döndürür.
	var xf := Transform2D(rot, pos)
	var pts := Bag.outline_points(b.def, PX)
	var r := Rect2(xf * pts[0], Vector2.ZERO)
	for p in pts:
		r = r.expand(xf * p)
	var hi := -1
	for i in holds.size():
		if holds[i].rect.grow(1.0).encloses(r):
			hi = i
			break
	if hi < 0:
		return -1
	var q := PhysicsShapeQueryParameters2D.new()
	q.shape = _query_shape(b)
	q.transform = xf
	q.collision_mask = Bag.LAYER_WORLD | Bag.LAYER_BAG
	q.exclude = [b.get_rid()]
	if get_world_2d().direct_space_state.intersect_shape(q, 1).size() > 0:
		return -1
	return hi


func find_spot(b: Bag, pos: Vector2, rot: float) -> Variant:
	if can_place(b, pos, rot) >= 0:
		return pos
	for dx in [0.0, -12.0, 12.0, -24.0, 24.0]:
		var dy := 0.0
		while dy <= 0.6 * PX:
			var p := pos + Vector2(dx, -dy)
			if can_place(b, p, rot) >= 0:
				return p
			dy += 4.0
	# Tavana çarpıyorsa biraz aşağı da dene
	var dy2 := 4.0
	while dy2 <= 0.3 * PX:
		if can_place(b, pos + Vector2(0, dy2), rot) >= 0:
			return pos + Vector2(0, dy2)
		dy2 += 4.0
	return null


func rotate_selected() -> void:
	if finished:
		return
	var b := drag_bag if drag_bag else selected
	if b == null or not is_instance_valid(b):
		show_toast("Önce bir bagaja dokun.", 1.5)
		return
	var new_rot := wrapf(b.rotation + PI * 0.5, -PI, PI)
	if b.dragging:
		b.rotation = new_rot
		b.fits_here = can_place(b, b.global_position, new_rot) >= 0
		return
	var spot: Variant = find_spot(b, b.global_position, new_rot)
	if spot == null:
		show_toast("Döndürmeye yer yok.", 1.5)
		return
	_settle(b, Transform2D(new_rot, spot as Vector2))


func toggle_nets() -> void:
	if finished:
		return
	var hi := _hold_in_view()
	var h: Dictionary = holds[hi]
	if h.def.nets.is_empty():
		h.nets_on = not h.nets_on
		show_toast("%s: bölme kapısı ağı %s." % [h.def.name, "gerildi" if h.nets_on else "gevşetildi"])
		_update_net_button()
		return
	if h.nets_on:
		for nb in h.net_bodies:
			nb.queue_free()
		h.net_bodies = []
		h.nets_on = false
		show_toast("%s: ağlar gevşetildi." % h.def.name)
		_update_net_button()
		return
	for nx in h.def.nets:
		var x: float = nx * PX
		for b in bags:
			if b.dragging or hold_of(b) != hi:
				continue
			var r: Rect2 = b.world_aabb()
			if r.position.x + 2 < x and r.end.x - 2 > x:
				show_toast("Ağ hattında bagaj var: %s. Önce onu kaydır." % b.def.name, 2.5)
				selected = b
				return
	for nx in h.def.nets:
		var body := StaticBody2D.new()
		body.collision_layer = Bag.LAYER_WORLD
		body.collision_mask = 0
		_add_box(body, Rect2(nx * PX - 2, h.rect.position.y, 4, h.rect.size.y))
		world.add_child(body)
		h.net_bodies.append(body)
	h.nets_on = true
	show_toast("%s: ağlar gerildi." % h.def.name)
	_update_net_button()


func _update_net_button() -> void:
	var hi := _hold_in_view()
	net_button.text = "Ağları gevşet" if holds[hi].nets_on else "Ağları ger"


func _hold_in_view() -> int:
	var best := 0
	var bd := 1e9
	for i in holds.size():
		var r: Rect2 = holds[i].rect
		var d: float = abs(clamp(camera.position.x, r.position.x, r.end.x) - camera.position.x)
		if d < bd:
			bd = d
			best = i
	return best


func _jump_camera(x: float) -> void:
	camera.position = Vector2(x, -holds[0].def.h * PX * 0.5 + 20)


func _clamp_camera() -> void:
	var x0: float = holds[0].rect.position.x - 100
	var x1: float = holds[holds.size() - 1].rect.end.x + 100
	var half := view_w * 0.5 / camera.zoom.x
	if x1 - x0 < half * 2.0:
		camera.position.x = (x0 + x1) * 0.5
	else:
		camera.position.x = clamp(camera.position.x, x0 + half, x1 - half)
	if net_button:
		_update_net_button()


# ---------------------------------------------------------------- bitiş

func finish_loading() -> void:
	if not started or finished:
		return
	if drag_bag:
		return
	var left := remaining.size() + belt.size()
	if left > 0:
		show_toast("Daha %d bagaj yüklenmedi." % left)
		return
	finished = true
	_set_banner("")
	tip_label.text = ""
	_compute_loads(0.0)
	var notes := []
	for b in bags:
		if "DG" in b.tags:
			_fail("Tehlikeli madde (lityum pilli scooter) ambara yüklendi.")
			return
		if "AVIH" in b.tags:
			var hi := hold_of(b)
			if hi < 0 or not holds[hi].def.heated:
				_fail("Kedi kafesi ısıtmalı olmayan bölmeye kondu. Kaptan uçuşu durdurdu.")
				return
			if b.load_kg > 0.5:
				_fail("Kedi kafesinin üstüne yük kondu. Canlı hayvan güvenliği ihlali.")
				return
	var cg := current_cg()
	if cg < lim_fwd or cg > lim_aft:
		_fail("CG %%%.1f MAC: izin verilen aralığın (%%%.1f – %%%.1f) dışında. Kaptan loadsheet'i imzalamadı." % [cg, lim_fwd, lim_aft])
		return
	# Kurallar (kalkıştan önceki durum)
	var rules := 150.0
	var crushed_fragile := 0
	var crushed_other := 0
	var up_bad := 0
	var heavy_bad := 0
	for b in bags:
		if b.crushed:
			if "KIRILIR" in b.tags:
				crushed_fragile += 1
			else:
				crushed_other += 1
		if "UP" in b.tags and not b.is_upright():
			up_bad += 1
		if "HEAVY" in b.tags and not b.on_floor:
			heavy_bad += 1
	rules -= 150 * crushed_fragile + 50 * up_bad + 60 * heavy_bad + 30 * stats.wrong_reject
	if crushed_fragile > 0: notes.append("Kırılabilir bagaj kırıldı: %d" % crushed_fragile)
	if up_bad > 0: notes.append("'Bu taraf üste' kuralı bozuldu: %d" % up_bad)
	if heavy_bad > 0: notes.append("HEAVY bagaj tabanda değil: %d" % heavy_bad)
	if stats.wrong_reject > 0: notes.append("Yanlış red: %d" % stats.wrong_reject)
	var result := {
		"flight_id": flight.id, "cg": cg, "notes": notes,
		"crushed": crushed_other, "rules": max(0.0, rules),
		"time_left": remaining_game_s(),
	}
	_takeoff(result)


func _takeoff(result: Dictionary) -> void:
	show_toast("Kalkış! Ambar %d° eğiliyor..." % int(TAKEOFF_DEG), 3.0)
	for b in bags:
		b.before_takeoff = b.global_position
		b.sleeping = false
	for s in socks:
		if is_instance_valid(s):
			s.sleeping = false
	var space := get_world_2d().space
	var a := deg_to_rad(TAKEOFF_DEG)
	# Kalkış koşusunda ivme bagajları arkaya iter, sonra burun kalkar.
	PhysicsServer2D.area_set_param(space, PhysicsServer2D.AREA_PARAM_GRAVITY_VECTOR, Vector2(0.45, 1.0).normalized())
	var tw := create_tween()
	tw.tween_interval(1.2)
	tw.tween_callback(func():
		PhysicsServer2D.area_set_param(space, PhysicsServer2D.AREA_PARAM_GRAVITY_VECTOR, Vector2(sin(a), cos(a)))
		for b in bags:
			b.sleeping = false)
	tw.parallel().tween_property(camera, "rotation", -a, 1.5).set_delay(1.2)
	tw.tween_interval(2.0)
	tw.tween_callback(func(): _score(result))


func _score(result: Dictionary) -> void:
	var slid := 0
	for b in bags:
		if b.global_position.distance_to(b.before_takeoff) > 0.3 * PX:
			slid += 1
	var socks_left := 0
	for s in socks:
		if is_instance_valid(s):
			socks_left += 1
	var notes: Array = result.notes
	var t_left: float = result.time_left
	var zaman: float = 0.0 if t_left < 0 else min(300.0, 20.0 * floor(t_left / 60.0))
	var d: float = abs(result.cg - target_mac)
	var half := (lim_aft - lim_fwd) * 0.5
	var denge := 300.0
	if d > green_half:
		denge = lerp(300.0, 100.0, clamp((d - green_half) / max(0.01, half - green_half), 0.0, 1.0))
	var istif: float = 250.0 - 25.0 * slid - 10.0 * stats.dropped - 15.0 * result.crushed - (20.0 if socks_left > 0 else 0.0)
	istif = max(0.0, istif)
	if slid > 0: notes.append("Kalkışta kayan bagaj: %d (ağlar gerildi mi?)" % slid)
	if stats.dropped > 0: notes.append("Banttan düşen bagaj: %d" % stats.dropped)
	if result.crushed > 0: notes.append("Ezilen bagaj: %d" % result.crushed)
	if socks_left > 0: notes.append("Toplanmayan çorap: %d" % socks_left)
	if stats.right_reject > 0: notes.append("Tehlikeli eşya doğru reddedildi.")
	var total := int(round(zaman + denge + istif + result.rules))
	var stars := 3 if total >= 850 else (2 if total >= 650 else (1 if total >= 400 else 0))
	var res := {
		"flight_id": flight.id, "success": stars > 0,
		"fail_reason": "" if stars > 0 else "Puan 400'ün altında kaldı.",
		"items": {"Zamanında kalkış": int(zaman), "Denge (CG)": int(round(denge)), "İstif kalitesi": int(round(istif)), "Kurallar": int(round(result.rules))},
		"total": total, "stars": stars, "cg": result.cg, "notes": notes,
	}
	_end(res)


func _fail(reason: String) -> void:
	finished = true
	_set_banner("")
	var res := {"flight_id": flight.id, "success": false, "fail_reason": reason, "items": {}, "total": 0, "stars": 0, "cg": current_cg(), "notes": []}
	show_toast(reason, 4.0)
	var tw := create_tween()
	tw.tween_interval(2.5)
	tw.tween_callback(func(): _end(res))


func _tail_tip_fail() -> void:
	finished = true
	var tw := create_tween()
	tw.tween_property(camera, "rotation", -deg_to_rad(9.0), 1.2).set_trans(Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)
	show_toast("Uçak kuyruğa oturdu! Burun tekerleği havada...", 4.0)
	var res := {"flight_id": flight.id, "success": false, "fail_reason": "Uçak kuyruğa oturdu: arka ambar ön ambardan çok daha ağır yüklendi.", "items": {}, "total": 0, "stars": 0, "cg": current_cg(), "notes": []}
	tw.tween_interval(2.0)
	tw.tween_callback(func(): _end(res))


func _end(res: Dictionary) -> void:
	Oyun.record_result(res)
	print("SONUC ", JSON.stringify(res))
	if Oyun.args.has("quit_on_result"):
		get_tree().quit()
		return
	get_tree().change_scene_to_file("res://scenes/results.tscn")


func _go_menu() -> void:
	get_tree().change_scene_to_file("res://scenes/main_menu.tscn")


# ---------------------------------------------------------------- test yardımcıları

var _auto_wait := 0.0
var _dbg_ms := 0

func _autoplay_step() -> void:
	## Test için: bantaki bagajları kurala uygun yerlere kendisi koyar.
	_auto_wait -= get_process_delta_time()
	if _auto_wait > 0.0 or drag_bag:
		return
	_auto_wait = 0.15
	if Oyun.args.has("dbg") and Engine.get_process_frames() % 20 == 0:
		var mv := 0
		for bb in bags:
			if not bb.sleeping: mv += 1
		printerr("DBG t=%.1f belt=%d rem=%d bags=%d moving=%d nets=%s" % [real_elapsed, belt.size(), remaining.size(), bags.size(), mv, str(holds.map(func(h): return h.nets_on))])
	if belt.is_empty():
		if remaining.is_empty() and not finished:
			for i in holds.size():
				camera.position.x = holds[i].rect.get_center().x
				if not holds[i].nets_on:
					toggle_nets()
			var waiting := false
			for b in bags:
				if not b.sleeping and b.linear_velocity.length() > 30.0:
					waiting = true
			for s in socks.duplicate():
				if is_instance_valid(s):
					_collect_sock(s)
			if not waiting:
				finish_loading()
		return
	var item: Dictionary = belt[0]
	var d: Dictionary = GameData.BAGS[item.type]
	if "DG" in d.tags:
		drag_item = item
		belt.remove_at(0)
		var tmp := Bag.new()
		tmp.setup(item.type, item.w)
		_reject(tmp)
		return
	var fwd := 0.0
	var aft := 0.0
	for i in holds.size():
		if _is_fwd(holds[i].def): fwd += hold_kg(i)
		else: aft += hold_kg(i)
	var want_fwd: bool = fwd / max(1.0, lir_fwd_kg) <= aft / max(1.0, lir_aft_kg)
	if Oyun.args.has("bot_aft"):
		want_fwd = false
	var order := []
	for i in holds.size():
		if "AVIH" in d.tags:
			if holds[i].def.heated: order.append(i)
		elif _is_fwd(holds[i].def) == want_fwd:
			order.append(i)
	for i in holds.size():
		if not i in order and not "AVIH" in d.tags:
			order.append(i)
	start_drag_from_belt(0)
	var b := drag_bag
	var rot := 0.0
	for hi in order:
		var spot: Variant = _auto_spot(b, hi, rot, "AVIH" in d.tags)
		if spot != null:
			b.global_position = spot
			b.rotation = rot
			drag_bag = null
			_settle(b, Transform2D(rot, spot as Vector2))
			placed_count += 1
			_on_placed(b, hi)
			return
	drag_bag = null
	_return_to_belt(b)


func _auto_spot(b: Bag, hi: int, rot: float, from_back: bool) -> Variant:
	var r: Rect2 = holds[hi].rect
	var half_l: float = b.def.L * PX * 0.5
	var half_h: float = b.def.H * PX * 0.5
	var xs := []
	var x := r.position.x + half_l + 2
	while x <= r.end.x - half_l - 2:
		xs.append(x)
		x += 8.0
	if from_back:
		xs.reverse()
	var nets: Array = holds[hi].def.nets
	for xx in xs:
		var crosses := false
		for nx in nets:
			if abs(xx - nx * PX) < half_l + 4:
				crosses = true
		if crosses:
			continue
		var over_cage := false
		for o in bags:
			if o != b and "AVIH" in o.tags and abs(o.global_position.x - xx) < (o.def.L * PX * 0.5 + half_l):
				over_cage = true
		if over_cage:
			continue
		var y := r.end.y - half_h - 1
		while y >= r.position.y + half_h:
			if can_place(b, Vector2(xx, y), rot) >= 0:
				return Vector2(xx, y)
			y -= 6.0
	return null


var _shot_done := false
var _shot_clock := 0.0
var _finish_clock := 0.0

func _handle_shot() -> void:
	if _shot_done or not Oyun.args.has("shot"):
		return
	_shot_clock += get_process_delta_time()
	if finished:
		_finish_clock += get_process_delta_time()
	if Oyun.args.has("shot_after_finish"):
		if _finish_clock < float(Oyun.args.shot_after_finish):
			return
	elif _shot_clock < float(Oyun.args.get("shot_at", "3")):
		return
	_shot_done = true
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(Oyun.args.shot)
	print("EKRAN GORUNTUSU ", Oyun.args.shot)
	if Oyun.args.has("quit_after_shot"):
		get_tree().quit()


# ---------------------------------------------------------------- iç sınıflar (çizim)

class HoldArt extends Node2D:
	var game

	func _process(_d: float) -> void:
		queue_redraw()

	func _draw() -> void:
		var ac: Dictionary = game.ac
		var px := GameData.PX_PER_M
		var L: float = ac.length * px
		var font := ThemeDB.fallback_font
		var hold_h: float = game.holds[0].def.h * px
		draw_rect(Rect2(-2000, -2000, L + 4000, 4000), Color(0.16, 0.18, 0.2))
		# Gövde kesiti: kabin üstte, ambarlar altta
		var cabin_floor := -hold_h - 40.0
		draw_rect(Rect2(0, cabin_floor - 260, L, 260), Color(0.86, 0.88, 0.9))
		draw_rect(Rect2(0, cabin_floor - 8, L, 8), Color(0.45, 0.47, 0.5))
		var seat_x := 6.0 * px
		while seat_x < ac.length * px - 8.0 * px:
			draw_rect(Rect2(seat_x + 26, cabin_floor - 64, 10, 56), Color(0.2, 0.32, 0.55))
			draw_rect(Rect2(seat_x, cabin_floor - 26, 36, 12), Color(0.2, 0.32, 0.55))
			draw_rect(Rect2(seat_x + 4, cabin_floor - 14, 4, 6), Color(0.3, 0.3, 0.32))
			seat_x += 0.81 * px
		draw_string(font, Vector2(6.0 * px, cabin_floor - 84), "KABİN · " + game.flight.pax, HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Color(0.3, 0.32, 0.35))
		draw_rect(Rect2(0, cabin_floor, L, 40 + hold_h + 140), Color(0.55, 0.57, 0.6))
		# Kanat-gövde bölgesi
		var wx: float = ac.wing_x * px
		draw_string(font, Vector2(wx, -hold_h * 0.4), "Kanat-gövde bağlantısı ve ana iniş takımı yuvası", HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Color(0.2, 0.2, 0.22))
		for h in game.holds:
			var r: Rect2 = h.rect
			draw_rect(r, Color(0.24, 0.25, 0.27))
			# Taban rayları
			var x := r.position.x
			while x < r.end.x:
				draw_line(Vector2(x, r.end.y - 2), Vector2(x + 20, r.end.y - 2), Color(0.5, 0.5, 0.45), 2.0)
				x += 40.0
			# Kapı (yan duvarda, bize bakan tarafta)
			var hd: Dictionary = h.def
			var dh: float = min(hd.door_h, hd.h - 0.04) * px
			var dr := Rect2(hd.door_x * px, r.end.y - dh, hd.door_w * px, dh)
			draw_rect(dr, Color(1.0, 0.75, 0.2, 0.07))
			_dashed_rect(dr, Color(1.0, 0.75, 0.2, 0.35))
			draw_string(font, Vector2(dr.position.x + 4, r.end.y - 6), "KAPI %d×%d cm" % [int(hd.door_w * 100), int(hd.door_h * 100)], HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(1.0, 0.8, 0.3, 0.75))
			# Ağlar
			for nx in hd.nets:
				var xx: float = nx * px
				if h.nets_on:
					draw_line(Vector2(xx, r.position.y), Vector2(xx, r.end.y), Color(1.0, 0.5, 0.1), 4.0)
					var yy := r.position.y
					while yy < r.end.y:
						draw_line(Vector2(xx - 8, yy), Vector2(xx + 8, yy + 12), Color(1.0, 0.5, 0.1), 1.5)
						yy += 12.0
				else:
					var y := r.position.y
					while y < r.end.y:
						draw_line(Vector2(xx, y), Vector2(xx, y + 8), Color(0.9, 0.9, 0.9, 0.5), 2.0)
						y += 16.0
			if hd.nets.is_empty() and h.nets_on:
				draw_line(Vector2(r.position.x + 3, r.position.y), Vector2(r.position.x + 3, r.end.y), Color(1.0, 0.5, 0.1), 4.0)
			draw_rect(r, Color(0.08, 0.08, 0.09), false, 3.0)
			var i: int = game.holds.find(h)
			var label := "%s · %d kg%s" % [hd.name, int(game.hold_kg(i)), " · ISITMALI" if hd.heated else ""]
			draw_string(font, Vector2(r.position.x + 6, r.end.y + 26), label, HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Color(0.1, 0.1, 0.12))

	func _dashed_rect(r: Rect2, c: Color) -> void:
		var pts := [r.position, Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y), r.position]
		for i in 4:
			var a: Vector2 = pts[i]
			var b: Vector2 = pts[i + 1]
			var n := int(a.distance_to(b) / 12.0)
			for k in range(0, n, 2):
				draw_line(a.lerp(b, float(k) / n), a.lerp(b, float(k + 1) / n), c, 2.0)


class CgBar extends Control:
	var game

	func _process(_d: float) -> void:
		queue_redraw()

	func _draw() -> void:
		var g = game
		var w := size.x
		var bar := Rect2(0, 18, w, 16)
		var f := func(v: float) -> float: return clamp((v - g.bar_min) / (g.bar_max - g.bar_min), 0.0, 1.0) * w
		draw_rect(bar, Color(0.75, 0.2, 0.18))
		draw_rect(Rect2(f.call(g.lim_fwd), 18, f.call(g.lim_aft) - f.call(g.lim_fwd), 16), Color(0.95, 0.75, 0.15))
		draw_rect(Rect2(f.call(g.target_mac - g.green_half), 18, f.call(g.target_mac + g.green_half) - f.call(g.target_mac - g.green_half), 16), Color(0.25, 0.7, 0.3))
		var cg: float = g.current_cg()
		var x: float = f.call(cg)
		draw_colored_polygon(PackedVector2Array([Vector2(x - 8, 8), Vector2(x + 8, 8), Vector2(x, 20)]), Color.WHITE)
		draw_line(Vector2(x, 18), Vector2(x, 34), Color.WHITE, 3.0)
		var font := ThemeDB.fallback_font
		draw_string(font, Vector2(0, 12), "ÖN", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.8, 0.8, 0.8))
		draw_string(font, Vector2(w - 40, 12), "ARKA", HORIZONTAL_ALIGNMENT_RIGHT, 40, 12, Color(0.8, 0.8, 0.8))
		var fwd := 0.0
		var aft := 0.0
		for i in g.holds.size():
			if g._is_fwd(g.holds[i].def): fwd += g.hold_kg(i)
			else: aft += g.hold_kg(i)
		var txt := "CG %%%.1f MAC · Ön %d / %d kg · Arka %d / %d kg" % [cg, int(fwd), int(g.lir_fwd_kg), int(aft), int(g.lir_aft_kg)]
		draw_string(font, Vector2(0, 52), txt, HORIZONTAL_ALIGNMENT_CENTER, w, 13, Color(0.9, 0.9, 0.9))


class Overview extends Control:
	var game

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_STOP

	func _process(_d: float) -> void:
		queue_redraw()

	func _scale() -> float:
		return (size.x - 80.0) / game.ac.length

	func _gui_input(event: InputEvent) -> void:
		if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
			var m: float = (event.position.x - 40.0) / _scale()
			game.camera.position.x = m * GameData.PX_PER_M
			accept_event()

	func _draw() -> void:
		var g = game
		var ac: Dictionary = g.ac
		var s := _scale()
		var ox := 40.0
		var cy := 30.0
		draw_rect(Rect2(0, 0, size.x, size.y), Color(0.12, 0.14, 0.17, 0.92))
		var L: float = ac.length * s
		# Gövde, burun, kuyruk, kanat
		draw_rect(Rect2(ox + 18, cy - 12, L - 30, 24), Color(0.85, 0.87, 0.9))
		draw_circle(Vector2(ox + 18, cy), 12, Color(0.85, 0.87, 0.9))
		draw_colored_polygon(PackedVector2Array([Vector2(ox + L - 60, cy - 12), Vector2(ox + L - 12, cy - 34), Vector2(ox + L, cy - 34), Vector2(ox + L - 12, cy - 12)]), Color(0.75, 0.78, 0.82))
		var wx: float = ox + ac.wing_x * s
		draw_colored_polygon(PackedVector2Array([Vector2(wx - 10, cy + 4), Vector2(wx + 90, cy + 4), Vector2(wx + 130, cy + 22), Vector2(wx + 40, cy + 22)]), Color(0.6, 0.63, 0.68))
		var font := ThemeDB.fallback_font
		for i in g.holds.size():
			var hd: Dictionary = g.holds[i].def
			var r := Rect2(ox + hd.x0 * s, cy + 2, (hd.x1 - hd.x0) * s, 9)
			var kg: float = g.hold_kg(i)
			draw_rect(r, Color(0.3, 0.3, 0.32))
			var fill: float = clamp(kg / 400.0, 0.0, 1.0)
			draw_rect(Rect2(r.position, Vector2(r.size.x * fill, r.size.y)), Color(0.95, 0.6, 0.15))
			draw_string(font, Vector2(r.position.x, cy + 30), "%d kg" % int(kg), HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.9, 0.9, 0.9))
		# MAC ve CG işareti
		var m0: float = ox + ac.lemac * s
		draw_line(Vector2(m0, cy - 18), Vector2(m0 + ac.mac * s, cy - 18), Color(0.4, 0.8, 1.0), 3.0)
		var cgx: float = ox + (ac.lemac + g.current_cg() / 100.0 * ac.mac) * s
		draw_colored_polygon(PackedVector2Array([Vector2(cgx - 6, cy - 30), Vector2(cgx + 6, cy - 30), Vector2(cgx, cy - 19)]), Color.WHITE)
		draw_string(font, Vector2(cgx + 8, cy - 20), "CG", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color.WHITE)
		# Kameranın gösterdiği bölge
		var vw: float = g.view_w / g.camera.zoom.x / GameData.PX_PER_M * s
		var cx: float = ox + g.camera.position.x / GameData.PX_PER_M * s
		draw_rect(Rect2(cx - vw * 0.5, 2, vw, size.y - 4), Color(1, 1, 1, 0.6), false, 2.0)
		draw_string(font, Vector2(size.x - 280, size.y - 6), ac.name + " · ambara gitmek için dokun", HORIZONTAL_ALIGNMENT_RIGHT, 270, 12, Color(0.7, 0.7, 0.7))


class BeltView extends Control:
	const BELT_SLOTS := 3
	var game
	var roll := 0.0

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_STOP

	func _process(d: float) -> void:
		roll = fmod(roll + d * 40.0, 30.0)
		queue_redraw()

	func slot_rect(i: int) -> Rect2:
		return Rect2(150 + i * 280, 14, 260, size.y - 28)

	func reject_rect() -> Rect2:
		return Rect2(size.x - 190, 16, 175, size.y - 32)

	func over_reject() -> bool:
		return reject_rect().has_point(get_local_mouse_position())

	func _gui_input(event: InputEvent) -> void:
		if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
			for i in game.belt.size():
				if slot_rect(i).has_point(event.position):
					game.start_drag_from_belt(i)
					accept_event()
					return

	func _draw() -> void:
		var font := ThemeDB.fallback_font
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.2, 0.22, 0.25))
		var band := Rect2(130, size.y - 34, size.x - 340, 18)
		draw_rect(band, Color(0.08, 0.08, 0.09))
		var x := band.position.x - roll
		while x < band.end.x:
			if x > band.position.x:
				draw_line(Vector2(x, band.position.y + 2), Vector2(x, band.end.y - 2), Color(0.35, 0.35, 0.37), 3.0)
			x += 30.0
		draw_string(font, Vector2(10, 40), "BANT", HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Color(0.95, 0.75, 0.2))
		draw_string(font, Vector2(10, 64), "← kapıya", HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(0.8, 0.8, 0.8))
		draw_string(font, Vector2(10, 92), "Sırada: %d" % game.remaining.size(), HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Color(0.9, 0.9, 0.9))
		if game.stats.dropped > 0:
			draw_string(font, Vector2(10, 114), "Düşen: %d" % game.stats.dropped, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(1, 0.5, 0.4))
		for i in BELT_SLOTS:
			var r := slot_rect(i)
			var warn: bool = i == 0 and game.belt.size() >= 3 and game.spawn_timer > game.spawn_interval * 0.6
			draw_rect(r, Color(0.9, 0.3, 0.2, 0.35) if warn else Color(1, 1, 1, 0.05))
			if i >= game.belt.size():
				continue
			var it: Dictionary = game.belt[i]
			var d: Dictionary = GameData.BAGS[it.type]
			var sc: float = min(150.0, min((r.size.x - 20) / d.L, (r.size.y - 44) / d.H))
			draw_set_transform(r.get_center() + Vector2(0, -12), 0.0, Vector2.ONE)
			Bag.draw_bag(self, d, sc, it.w)
			draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
			draw_string(font, Vector2(r.position.x, r.end.y - 6), "%s · %d kg" % [d.name, int(it.w)], HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 15, Color(0.95, 0.95, 0.95))
		var rr := reject_rect()
		draw_rect(rr, Color(0.55, 0.12, 0.1))
		draw_rect(rr, Color(1, 0.8, 0.2), false, 3.0)
		draw_string(font, Vector2(rr.position.x, rr.position.y + 50), "REDDET", HORIZONTAL_ALIGNMENT_CENTER, rr.size.x, 22, Color.WHITE)
		draw_string(font, Vector2(rr.position.x, rr.position.y + 76), "tehlikeli eşya", HORIZONTAL_ALIGNMENT_CENTER, rr.size.x, 14, Color(1, 0.9, 0.8))


class Sock extends RigidBody2D:
	var color := Color.WHITE
	var duck := false

	func _init() -> void:
		mass = 0.2
		collision_layer = 0
		collision_mask = 1 | 2
		var cs := CollisionShape2D.new()
		var c := CircleShape2D.new()
		c.radius = 9.0
		cs.shape = c
		add_child(cs)

	func _process(_d: float) -> void:
		queue_redraw()

	func _draw() -> void:
		if duck:
			draw_circle(Vector2.ZERO, 10, color)
			draw_circle(Vector2(7, -8), 6, color)
			draw_colored_polygon(PackedVector2Array([Vector2(12, -9), Vector2(19, -7), Vector2(12, -5)]), Color(1, 0.5, 0.1))
		else:
			draw_rect(Rect2(-5, -12, 10, 18), color)
			draw_rect(Rect2(-5, 2, 16, 8), color)
		draw_arc(Vector2.ZERO, 16, 0, TAU, 20, Color(1, 1, 1, 0.5), 1.5)
