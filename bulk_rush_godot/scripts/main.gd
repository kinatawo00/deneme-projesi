extends Node3D

# =========================================================================
# BULK RUSH — MASTER 3D GAME ENGINE (KONSEPT A • GODOT 4.3 ANDROID)
# =========================================================================

const GRAVITY := -11.5
const HOLD_THRESHOLD_MS := 180

var _cam: Camera3D
var _sun: DirectionalLight3D
var _fill_light: OmniLight3D
var _env_node: WorldEnvironment
var _world_root: Node3D
var _bags_root: Node3D
var _fx: FxManager
var _ui: UIManager

# Active Aircraft & Diorama Refs
var _ac_key: String = "B737_800"
var _cpt: String = "FWD"
var _weather: String = "DAY"
var _diorama: Dictionary = {}

# Game Mode & State
var _phase: String = "menu" # menu | briefing | playing | paused | result
var _mode: String = "career" # career | endless | freeplay
var _mission_id: int = 0
var _time_left: float = 150.0
var _total_duration: float = 150.0
var _target_bags: int = 14
var _score: int = 0
var _penalties: int = 0
var _interlocks: int = 0
var _notoc_signed: bool = false
var _noshow_triggered: bool = false
var _tail_tip_timer: float = 0.0
var _endless_planes_cleared: int = 0

var _time_sec: float = 0.0
var _cam_shake: float = 0.0
var _worker_cheer: float = 0.0
var _next_bag_id: int = 1
var _spawn_cooldown: float = 0.0
var _cam_target_pos: Vector3 = Vector3(-0.4, 5.1, 6.2)
var _cam_look_target: Vector3 = Vector3(0.05, 0.35, 0.45)

# Per-compartment persistent storage (FWD, AFT, CPT5)
var _cpt_states: Dictionary = {}
var _active_bag: BagEntity = null
var _queue: Array[String] = []
var _spawn_pool: Array = ["M", "L", "S", "HEAVY", "SACK", "PIPE", "STROLLER", "DGR"]

# Touch / Mouse One-Handed Portrait Input State
var _using_touch: bool = false
var _active_touch_idx: int = -1
var _ptr_down: bool = false
var _ptr_mode: String = "none" # none | belt_pending | aim_push | nudge | dgr_strap
var _ptr_start: Vector2 = Vector2.ZERO
var _ptr_cur: Vector2 = Vector2.ZERO
var _ptr_start_ms: int = 0
var _aim_cancel: bool = false
var _aim_solution: Dictionary = {}
var _nudge_bag: BagEntity = null
var _dgr_bag: BagEntity = null
var _last_tap_bag_id: int = -1
var _last_tap_ms: int = 0

func _ready() -> void:
	_setup_lighting_and_camera()

	_world_root = Node3D.new()
	_world_root.name = "WorldRoot"
	add_child(_world_root)

	_bags_root = Node3D.new()
	_bags_root.name = "BagsRoot"
	add_child(_bags_root)

	_fx = FxManager.new()
	add_child(_fx)

	_ui = UIManager.new()
	add_child(_ui)
	_connect_ui_signals()

	# Load sunlit B737-800 diorama live behind the Title Menu!
	_init_flight_scene("B737_800", "DAY", false)
	_populate_showcase_bags()
	_phase = "menu"

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		if _phase == "playing":
			_phase = "paused"
			_ui._pause_panel.visible = true
		elif _phase == "paused":
			_phase = "playing"
			_ui._pause_panel.visible = false

func _setup_lighting_and_camera() -> void:
	_cam = Camera3D.new()
	_cam.fov = 38.0
	_cam.near = 0.1
	_cam.far = 90.0
	add_child(_cam)

	_sun = DirectionalLight3D.new()
	_sun.rotation_degrees = Vector3(-46.0, 34.0, 0.0)
	_sun.shadow_enabled = true
	_sun.shadow_bias = 0.05
	_sun.directional_shadow_max_distance = 28.0
	add_child(_sun)

	# Subtle warm fill light inside cutaway hold
	_fill_light = OmniLight3D.new()
	_fill_light.position = Vector3(0.2, 2.0, 1.6)
	_fill_light.omni_range = 12.0
	_fill_light.light_energy = 0.24
	_fill_light.light_color = Color(1.0, 0.94, 0.84)
	add_child(_fill_light)

	_env_node = WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.26, 0.56, 0.88)
	sky_mat.sky_horizon_color = Color(0.76, 0.84, 0.92)
	sky_mat.ground_bottom_color = Color(0.62, 0.59, 0.54)
	sky_mat.ground_horizon_color = Color(0.74, 0.71, 0.65)
	sky.sky_material = sky_mat
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.95, 0.90, 0.80)
	env.ambient_light_energy = 0.44
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 0.90
	env.glow_enabled = false
	_env_node.environment = env
	add_child(_env_node)

func _apply_weather_lighting(wx: String) -> void:
	_weather = wx
	var env := _env_node.environment
	var sky_mat: ProceduralSkyMaterial = env.sky.sky_material
	var is_night := (wx == "NIGHT" or wx == "RAIN_NIGHT")
	var is_rain := (wx == "RAIN" or wx == "RAIN_NIGHT")
	_fx.set_rain_enabled(is_rain)

	if is_night:
		_sun.light_color = Color(0.55, 0.68, 0.95)
		_sun.light_energy = 0.34
		_fill_light.light_color = Color(1.0, 0.82, 0.52)
		_fill_light.light_energy = 0.85
		env.ambient_light_color = Color(0.28, 0.36, 0.54)
		env.ambient_light_energy = 0.28
		sky_mat.sky_top_color = Color(0.05, 0.08, 0.16)
		sky_mat.sky_horizon_color = Color(0.11, 0.16, 0.25)
		sky_mat.ground_bottom_color = Color(0.08, 0.10, 0.14)
		sky_mat.ground_horizon_color = Color(0.12, 0.15, 0.20)
	elif is_rain:
		_sun.light_color = Color(0.84, 0.90, 0.98)
		_sun.light_energy = 0.65
		_fill_light.light_color = Color(0.92, 0.94, 1.0)
		_fill_light.light_energy = 0.28
		env.ambient_light_color = Color(0.76, 0.80, 0.86)
		env.ambient_light_energy = 0.42
		sky_mat.sky_top_color = Color(0.32, 0.42, 0.54)
		sky_mat.sky_horizon_color = Color(0.58, 0.64, 0.70)
	else:
		# Crisp Golden Konsept A Sunlit Daylight (Rich contrast, zero blowout!)
		_sun.light_color = Color(1.0, 0.94, 0.82)
		_sun.light_energy = 0.86
		_fill_light.light_color = Color(1.0, 0.93, 0.82)
		_fill_light.light_energy = 0.22
		env.ambient_light_color = Color(0.96, 0.90, 0.78)
		env.ambient_light_energy = 0.44
		sky_mat.sky_top_color = Color(0.30, 0.58, 0.88)
		sky_mat.sky_horizon_color = Color(0.82, 0.86, 0.90)
		sky_mat.ground_bottom_color = Color(0.68, 0.64, 0.56)
		sky_mat.ground_horizon_color = Color(0.76, 0.72, 0.64)

func _connect_ui_signals() -> void:
	_ui.start_mission_requested.connect(_on_start_mission)
	_ui.start_endless_requested.connect(_on_start_endless)
	_ui.start_freeplay_requested.connect(_on_start_freeplay)
	_ui.begin_flight_confirmed.connect(_on_begin_flight)
	_ui.compartment_selected.connect(_on_select_compartment)
	_ui.context_action_pressed.connect(_on_context_action)
	_ui.rotate_button_pressed.connect(_on_rotate_active)
	_ui.pause_toggled.connect(func(p: bool): _phase = "paused" if p else "playing")
	_ui.notoc_signed_confirmed.connect(_on_notoc_signed)
	_ui.return_to_menu_requested.connect(_on_return_menu)
	_ui.retry_flight_requested.connect(_on_retry_flight)
	_ui.next_mission_requested.connect(_on_next_mission)

# =========================================================================
# FLIGHT INITIALIZATION & COMPARTMENT SWITCHING
# =========================================================================
func _on_start_mission(mid: int) -> void:
	_mode = "career"
	_mission_id = clampi(mid, 0, GameData.CAREER_MISSIONS.size() - 1)
	var m: Dictionary = GameData.CAREER_MISSIONS[_mission_id]
	var ac: Dictionary = GameData.AIRCRAFT[m["aircraft"]]
	_total_duration = float(m["duration"])
	_time_left = _total_duration
	_target_bags = int(m["target_bags"])
	_spawn_pool = m["pool"].duplicate()
	_init_flight_scene(m["aircraft"], m["weather"], true)
	var body := "%s\nTavan: %d cm  |  Sure: %d sn  |  Hedef: %d Valiz" % [m["airport"], int(ac["height"] * 100), int(m["duration"]), _target_bags]
	_ui.show_briefing("%s • %s" % [m["code"], ac["name"]], body, m["special_hint"])
	_phase = "briefing"

func _on_start_endless() -> void:
	_mode = "endless"
	_endless_planes_cleared = 0
	_score = 0
	_start_next_endless_plane()

func _start_next_endless_plane() -> void:
	var keys := ["B737_800", "A320", "B737_700", "A319", "A321", "B737_900ER"]
	var ac_k: String = keys[_endless_planes_cleared % keys.size()]
	var wx_list := ["DAY", "DAY", "RAIN", "NIGHT"]
	var wx: String = wx_list[_endless_planes_cleared % wx_list.size()]
	_total_duration = maxf(115.0, 165.0 - float(_endless_planes_cleared) * 8.0)
	_time_left = _total_duration
	_target_bags = 12 + _endless_planes_cleared * 2
	_spawn_pool = ["M", "L", "S", "HEAVY", "SACK", "PIPE", "STROLLER", "DGR", "DUFFEL"]
	_init_flight_scene(ac_k, wx, true)
	var ac: Dictionary = GameData.AIRCRAFT[ac_k]
	_ui.show_briefing("SONSUZ RUSH • UCAK #%d" % (_endless_planes_cleared + 1), "%s (%d cm) • Hedef: %d Valiz" % [ac["name"], int(ac["height"] * 100), _target_bags], "Her ucakta tempo artar! En yuksek kesintisiz skoru hedefle.")
	_phase = "briefing"

func _on_start_freeplay(ac_k: String, wx: String) -> void:
	_mode = "freeplay"
	_total_duration = 210.0
	_time_left = _total_duration
	_target_bags = 16
	_spawn_pool = ["M", "L", "S", "HEAVY", "DUFFEL", "SACK", "PIPE", "STROLLER", "DGR"]
	_init_flight_scene(ac_k, wx, true)
	var ac: Dictionary = GameData.AIRCRAFT[ac_k]
	_ui.show_briefing("SERBEST UCUS • %s" % ac["name"], ac["desc"], "Tum bagaj siniflari ve kriz mekanikleri aktif!")
	_phase = "briefing"

func _on_begin_flight() -> void:
	_phase = "playing"
	var ac: Dictionary = GameData.AIRCRAFT[_ac_key]
	_ui.show_gameplay_hud(ac["cpts"], _cpt)
	_ensure_active_bag()

func _on_return_menu() -> void:
	_phase = "menu"
	_init_flight_scene("B737_800", "DAY", false)
	_populate_showcase_bags()
	_ui.show_title_menu()

func _on_retry_flight() -> void:
	if _mode == "career":
		_on_start_mission(_mission_id)
	elif _mode == "endless":
		_on_start_endless()
	else:
		_on_start_freeplay(_ac_key, _weather)

func _on_next_mission() -> void:
	if _mode == "endless":
		_endless_planes_cleared += 1
		_start_next_endless_plane()
	elif _mission_id + 1 < GameData.CAREER_MISSIONS.size():
		_on_start_mission(_mission_id + 1)
	else:
		_on_return_menu()

func _clear_all_bags() -> void:
	for c in _bags_root.get_children():
		c.queue_free()
	_active_bag = null
	_cpt_states.clear()

func _init_flight_scene(ac_k: String, wx: String, reset_score: bool) -> void:
	_clear_all_bags()
	_ac_key = ac_k
	_cpt = "FWD"
	if reset_score and _mode != "endless":
		_score = 0
	_penalties = 0
	_interlocks = 0
	_notoc_signed = false
	_noshow_triggered = false
	_tail_tip_timer = 0.0
	_queue.clear()
	_fx.hide_aim()
	_fx.update_pipe_indicator(false, Vector3.ZERO, true)

	var ac: Dictionary = GameData.AIRCRAFT[_ac_key]
	for ck in ac["cpts"]:
		_cpt_states[ck] = {"bags": [], "items": [], "nets": [false, false, false]}

	_diorama = AircraftBuilder.build_diorama(_world_root, ac, _cpt)
	_apply_weather_lighting(wx)
	_update_camera_framing()

	# Curated lively starting queue
	_queue = ["M", "L", "S", "HEAVY"]
	for i in range(4):
		if i < _spawn_pool.size():
			_queue[i] = _spawn_pool[i]

func _populate_showcase_bags() -> void:
	# Places a joyful Konsept A stack inside the hold for the live Title Menu background!
	var st: Dictionary = _cpt_states[_cpt]
	var hl: float = _diorama["hold_len"]
	var demo := [
		["M", Vector3(-hl * 0.34, 0.14, -0.45), 0.0],
		["L", Vector3(-hl * 0.34, 0.16, 0.25), 0.0],
		["HEAVY", Vector3(-hl * 0.10, 0.17, 0.32), 0.0],
		["DGR", Vector3(-hl * 0.12, 0.18, -0.42), 0.0],
		["M", Vector3(-hl * 0.34, 0.44, -0.35), 0.0],
		["S", Vector3(-hl * 0.34, 0.42, 0.26), 0.0],
		["M", Vector3(hl * 0.10, 0.14, -0.35), 0.0]
	]
	for item in demo:
		var b := BagEntity.new()
		_bags_root.add_child(b)
		b.setup(_next_bag_id, item[0], item[1])
		_next_bag_id += 1
		b.state = "hold"
		b.yaw = item[2]
		b.target_yaw = item[2]
		b.strapped = true
		b.brake_locked = true
		st["bags"].append(b)
	_ensure_active_bag()

func _update_camera_framing() -> void:
	var is_cpt5 := (_cpt == "CPT5")
	if is_cpt5:
		_cam_target_pos = Vector3(-1.35, 6.55, 7.80)
		_cam_look_target = Vector3(-0.10, 0.15, 0.55)
	else:
		# Iconic 35-degree Konsept A 3/4 Diagonal Cutaway Diorama Framing!
		var ac: Dictionary = GameData.AIRCRAFT[_ac_key]
		var extra_y := 0.25 if float(ac["height"]) > 1.0 else 0.0
		_cam_target_pos = Vector3(-1.75, 8.20 + extra_y, 9.75)
		_cam_look_target = Vector3(-0.12, 0.10 + extra_y * 0.3, 0.62)
	_cam.position = _cam_target_pos
	_cam.look_at(_cam_look_target, Vector3.UP)

func _on_select_compartment(new_cpt: String) -> void:
	if new_cpt == _cpt or not _cpt_states.has(new_cpt):
		return
	# Hide current compartment bags & loose items
	_set_cpt_visibility(_cpt, false)
	_cpt = new_cpt
	var ac: Dictionary = GameData.AIRCRAFT[_ac_key]
	_diorama = AircraftBuilder.build_diorama(_world_root, ac, _cpt)
	_set_cpt_visibility(_cpt, true)
	_sync_net_visuals()
	_update_camera_framing()
	if _active_bag:
		_active_bag.pos = _diorama["belt_stage_pos"] + Vector3(0, _active_bag.h * 0.5, 0)
	_fx.spawn_toast("%s AMBARI" % _cpt, Vector3(0, 1.1, 0), Color(1.0, 0.84, 0.18))

func _set_cpt_visibility(cpt_key: String, vis: bool) -> void:
	if not _cpt_states.has(cpt_key):
		return
	var st: Dictionary = _cpt_states[cpt_key]
	for b in st["bags"]:
		(b as BagEntity).visible = vis
		if b.strap_mesh and is_instance_valid(b.strap_mesh):
			b.strap_mesh.visible = vis
	for it in st["items"]:
		(it["node"] as Node3D).visible = vis

func _sync_net_visuals() -> void:
	var nets_arr: Array = _diorama["nets"]
	var st_nets: Array = _cpt_states[_cpt]["nets"]
	for bi in range(3):
		if bi < nets_arr.size():
			(nets_arr[bi] as Node3D).visible = bool(st_nets[bi])

func _pick_next_type() -> String:
	# 3-Phase Turnaround Director!
	var progress := clampf(1.0 - _time_left / maxf(1.0, _total_duration), 0.0, 1.0)
	if progress < 0.35:
		var base := ["M", "L", "S", "M", "HEAVY"]
		return base[randi() % base.size()]
	elif progress > 0.72 and _spawn_pool.has("STROLLER") and randf() < 0.25:
		return "STROLLER" # Phase 3 Gate Bomb!
	return _spawn_pool[randi() % _spawn_pool.size()]

func _ensure_active_bag() -> void:
	while _queue.size() < 5:
		_queue.append(_pick_next_type())
	if _active_bag == null:
		var tk: String = _queue.pop_front()
		_queue.append(_pick_next_type())
		var stage: Vector3 = _diorama["belt_stage_pos"]
		var b := BagEntity.new()
		_bags_root.add_child(b)
		var sp: Dictionary = GameData.BAG_SPECS[tk]
		b.setup(_next_bag_id, tk, stage + Vector3(0, float(sp["h"]) * 0.5, 0))
		_next_bag_id += 1
		b.state = "belt"
		# Slight diagonal angle matching the yellow belt loader
		b.yaw = 0.0
		b.target_yaw = 0.0
		_active_bag = b

func _on_rotate_active() -> void:
	if _phase == "playing" and _active_bag:
		_active_bag.trigger_rotate_90()
		AudioSynth.play("rotate")

# =========================================================================
# INPUT HANDLING (ANDROID TOUCH DEDUPLICATED — TAP / FLICK / HOLD+PUSH)
# =========================================================================
func _unhandled_input(event: InputEvent) -> void:
	if _phase != "playing":
		return
	if event is InputEventScreenTouch:
		_using_touch = true
		if event.pressed:
			if _active_touch_idx == -1:
				_active_touch_idx = event.index
				_handle_pointer_down(event.position)
		else:
			if event.index == _active_touch_idx:
				_active_touch_idx = -1
				_handle_pointer_up(event.position)
	elif event is InputEventScreenDrag:
		_using_touch = true
		if event.index == _active_touch_idx and _ptr_down:
			_handle_pointer_move(event.position)
	elif not _using_touch:
		if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
			if event.pressed:
				_handle_pointer_down(event.position)
			else:
				_handle_pointer_up(event.position)
		elif event is InputEventMouseMotion and _ptr_down:
			_handle_pointer_move(event.position)

func _ray_plane_y(screen_pos: Vector2, plane_y: float) -> Variant:
	var orig := _cam.project_ray_origin(screen_pos)
	var dir := _cam.project_ray_normal(screen_pos)
	if absf(dir.y) < 0.001:
		return null
	var t := (plane_y - orig.y) / dir.y
	if t < 0.0:
		return null
	return orig + dir * t

func _hit_loose_item(screen_pos: Vector2) -> int:
	var items: Array = _cpt_states[_cpt]["items"]
	var best_idx := -1
	var best_d := 68.0 # Generous mobile thumb tap radius!
	for i in range(items.size()):
		if items[i]["collecting"]:
			continue
		var wp: Vector3 = items[i]["pos"]
		if _cam.is_position_behind(wp):
			continue
		var sp := _cam.unproject_position(wp)
		var d := sp.distance_to(screen_pos)
		if d < best_d:
			best_d = d
			best_idx = i
	return best_idx

func _hit_hold_bag(screen_pos: Vector2) -> BagEntity:
	var orig := _cam.project_ray_origin(screen_pos)
	var dir := _cam.project_ray_normal(screen_pos)
	var best: BagEntity = null
	var best_t := 999.0
	for b in _cpt_states[_cpt]["bags"]:
		var bag: BagEntity = b
		if bag.state != "hold":
			continue
		var ext := bag.get_extents() + Vector3(0.10, 0.10, 0.10)
		var aabb := AABB(bag.pos - ext, ext * 2.0)
		var hit = aabb.intersects_ray(orig, dir)
		if hit != null:
			var t := orig.distance_to(hit)
			if t < best_t:
				best_t = t
				best = bag
	return best

func _handle_pointer_down(sp: Vector2) -> void:
	var vp_h := get_viewport().get_visible_rect().size.y
	# Ignore taps on top HUD or bottom dock
	if sp.y < vp_h * 0.15 or sp.y > vp_h * 0.87:
		return

	_ptr_down = true
	_ptr_start = sp
	_ptr_cur = sp
	_ptr_start_ms = Time.get_ticks_msec()
	_aim_cancel = false
	_aim_solution.clear()

	# 1. Individually tap scattered sack items FIRST!
	var li := _hit_loose_item(sp)
	if li >= 0:
		_cpt_states[_cpt]["items"][li]["collecting"] = true
		AudioSynth.play("pop", -2.0, randf_range(0.95, 1.25))
		_ptr_mode = "none"
		return

	# 2. Check if touching Active Belt Bag zone (lower screen around yellow belt loader)
	var belt_hit := false
	if _active_bag != null:
		var bag_sp := _cam.unproject_position(_active_bag.pos)
		if sp.distance_to(bag_sp) < 175.0 or sp.y > vp_h * 0.58:
			belt_hit = true

	if belt_hit and _active_bag != null:
		_ptr_mode = "belt_pending"
		return

	# 3. In-Hold Crisis & Nudge interactions!
	var hit_bag := _hit_hold_bag(sp)
	if hit_bag != null:
		var now_ms := Time.get_ticks_msec()
		# Double-Tap rolling stroller to lock brakes!
		if bool(hit_bag.spec.get("rolling", false)) and not hit_bag.brake_locked:
			if _last_tap_bag_id == hit_bag.bag_id and (now_ms - _last_tap_ms) < 420:
				hit_bag.set_brake_locked_visual()
				hit_bag.vel *= 0.1
				_score += 100
				AudioSynth.play("lock")
				_fx.spawn_toast("FREN KILITLENDI! +100", hit_bag.pos + Vector3(0, 0.55, 0), Color(0.22, 0.96, 0.48))
				_last_tap_bag_id = -1
				_ptr_mode = "none"
				return
			_last_tap_bag_id = hit_bag.bag_id
			_last_tap_ms = now_ms

		# Unstrapped DGR -> Drag to glowing yellow floor anchor ring!
		if bool(hit_bag.spec.get("dgr", false)) and not hit_bag.strapped:
			_ptr_mode = "dgr_strap"
			_dgr_bag = hit_bag
			return

		# Nudge or No-Show pull!
		_ptr_mode = "nudge"
		_nudge_bag = hit_bag

func _handle_pointer_move(sp: Vector2) -> void:
	_ptr_cur = sp
	var vp_h := get_viewport().get_visible_rect().size.y

	if _ptr_mode == "belt_pending":
		var elapsed := Time.get_ticks_msec() - _ptr_start_ms
		if elapsed >= HOLD_THRESHOLD_MS:
			_ptr_mode = "aim_push"
			_update_hold_aim(sp, vp_h)
	elif _ptr_mode == "aim_push":
		_update_hold_aim(sp, vp_h)
	elif _ptr_mode == "nudge" and _nudge_bag != null:
		var hl: float = _diorama["hold_len"]
		var hw: float = _diorama["hold_w"]
		var bay := _bay_index_for_x(_nudge_bag.pos.x, hl)
		if bool(_cpt_states[_cpt]["nets"][bay]) and not _nudge_bag.no_show:
			return
		var p = _ray_plane_y(sp, _nudge_bag.pos.y)
		if p != null:
			var wp: Vector3 = p
			var ext := _nudge_bag.get_extents()
			_nudge_bag.pos.x = clampf(wp.x, -hl * 0.5 + ext.x, hl * 0.5 - ext.x)
			if _nudge_bag.no_show:
				_nudge_bag.pos.z = clampf(wp.z, -hw * 0.5 + ext.z, hw * 0.5 + 0.6)
				if _nudge_bag.pos.z > hw * 0.5 + 0.15:
					_nudge_bag.state = "ejected"
					_nudge_bag.vel = Vector3(0.0, 1.8, 4.2)
					_score += 250
					_worker_cheer = 1.4
					AudioSynth.play("interlock")
					_fx.spawn_toast("NO-SHOW CIKARILDI! +250", _nudge_bag.pos + Vector3(0, 0.5, 0), Color(0.24, 0.96, 0.52))
					_nudge_bag = null
					_ptr_mode = "none"
			else:
				_nudge_bag.pos.z = clampf(wp.z, -hw * 0.5 + ext.z, hw * 0.5 - ext.z - 0.04)

func _handle_pointer_up(sp: Vector2) -> void:
	if not _ptr_down:
		return
	var elapsed := Time.get_ticks_msec() - _ptr_start_ms
	var delta := sp - _ptr_start
	var dist := delta.length()

	if _ptr_mode == "belt_pending" and _active_bag != null:
		if dist < 24.0 and elapsed < 240:
			# TAP = 90° Rotate!
			_active_bag.trigger_rotate_90()
			AudioSynth.play("rotate")
		elif delta.y < -22.0:
			# QUICK FLICK = Diagonal Low Skim Shot into the hold!
			_launch_quick_flick(sp, delta, elapsed)
	elif _ptr_mode == "aim_push" and _active_bag != null:
		if not _aim_cancel and _aim_solution.has("vel"):
			_launch_bag(_aim_solution["vel"])
		else:
			_fx.spawn_toast("Atis iptal", _active_bag.pos + Vector3(0, 0.4, 0), Color(0.85, 0.88, 0.92))
	elif _ptr_mode == "dgr_strap" and _dgr_bag != null:
		var ring: Node3D = _diorama["dgr_ring"]
		var ring_sp := _cam.unproject_position(ring.global_position)
		if sp.distance_to(ring_sp) < 95.0 or sp.distance_to(_ptr_start) > 55.0:
			_dgr_bag.attach_dgr_strap(ring.global_position)
			var bonus := GameData.get_latch_bonus()
			_score += bonus
			AudioSynth.play("lock")
			_fx.spawn_toast("DGR KAYISLANDI! +%d" % bonus, _dgr_bag.pos + Vector3(0, 0.5, 0), Color(1.0, 0.86, 0.16))

	_ptr_down = false
	_ptr_mode = "none"
	_aim_cancel = false
	_nudge_bag = null
	_dgr_bag = null
	_fx.hide_aim()
	_ui.show_cancel_badge(false)

func _update_hold_aim(sp: Vector2, vp_h: float) -> void:
	if _active_bag == null:
		return
	if sp.y > vp_h * 0.78:
		_aim_cancel = true
		_fx.hide_aim()
		_ui.show_cancel_badge(true)
		return
	_aim_cancel = false
	_ui.show_cancel_badge(false)
	var p = _ray_plane_y(sp, 0.14)
	if p == null:
		return
	var wp: Vector3 = p
	var hl: float = _diorama["hold_len"]
	var hw: float = _diorama["hold_w"]
	var ext := _active_bag.get_extents()
	var tx := clampf(wp.x, -hl * 0.5 + ext.x + 0.05, hl * 0.5 - ext.x - 0.05)
	var tz := clampf(wp.z, -hw * 0.5 + ext.z + 0.05, hw * 0.5 - ext.z - 0.06)
	_aim_solution = _solve_parabola(_active_bag, Vector3(tx, 0.0, tz))
	_fx.show_aim(_aim_solution["pts"], _aim_solution["land_pos"], _aim_solution["warn"], _aim_solution["warn_text"], false)

func _solve_parabola(bag: BagEntity, target_xz: Vector3) -> Dictionary:
	var hold_h: float = _diorama["hold_h"]
	var half_w: float = float(_diorama["hold_w"]) * 0.5
	var door_x: float = _diorama["door_x"]
	var door_w: float = _diorama["door_w"]
	var door_h: float = _diorama["door_h"]

	var stack_y := _stack_height_at(target_xz.x, target_xz.z, bag)
	var land_pos := Vector3(target_xz.x, stack_y, target_xz.z)
	var ty := stack_y + bag.h * 0.5
	var s := bag.pos
	var dist := Vector2(land_pos.x - s.x, land_pos.z - s.z).length()

	# Smart arc apex: clears target stack cleanly while hugging under 5 cm laser in low B737!
	var safe_apex := hold_h - 0.06 - bag.h * 0.5
	var desired_apex := maxf(s.y + 0.12, ty + 0.14 + dist * 0.025)
	var apex_y := maxf(ty + 0.04, minf(desired_apex, maxf(ty + 0.04, safe_apex)))
	var g := absf(GRAVITY)
	var vy := sqrt(maxf(0.25, 2.0 * g * maxf(0.05, apex_y - s.y)))
	var t_up := vy / g
	var t_down := sqrt(maxf(0.02, 2.0 * maxf(0.02, apex_y - ty) / g))
	var total_t := maxf(0.25, t_up + t_down)
	var vx := (land_pos.x - s.x) / total_t
	var vz := (land_pos.z - s.z) / total_t

	var pts: Array[Vector3] = []
	var warn := false
	var warn_text := ""
	var ext := bag.get_extents()
	var steps := 22
	for i in range(steps + 1):
		var t := (float(i) / float(steps)) * total_t
		var px := s.x + vx * t
		var py := s.y + vy * t - 0.5 * g * t * t
		var pz := s.z + vz * t
		pts.append(Vector3(px, py, pz))
		# Door aperture width & height fit check (rejects unrotated pipes and too-tall lobs!)
		if not warn and absf(pz - half_w) < 0.28:
			if (ext.x * 2.0) > (door_w - 0.02) or (py + ext.y) > (door_h + 0.03):
				warn = true
				warn_text = "KAPI TEMASI!"
		# 5 cm ceiling laser check
		if not warn and pz < half_w and py + ext.y > hold_h - 0.05:
			warn = true
			warn_text = "5 CM TAVAN!"

	return {"vel": Vector3(vx, vy, vz), "pts": pts, "land_pos": land_pos, "warn": warn, "warn_text": warn_text}

func _launch_quick_flick(release_sp: Vector2, delta: Vector2, elapsed_ms: int) -> void:
	var hl: float = _diorama["hold_len"]
	var hw: float = _diorama["hold_w"]
	var hold_h: float = _diorama["hold_h"]
	var vp_h := get_viewport().get_visible_rect().size.y

	# Project release swipe endpoint onto hold floor for intuitive Konsept A diagonal aiming!
	var p = _ray_plane_y(release_sp, 0.14)
	var target := Vector3(0.0, 0.0, -0.15)
	if p != null:
		target = p
	else:
		target.x = clampf((delta.x / 220.0) * (hl * 0.45), -hl * 0.45, hl * 0.45)
		target.z = clampf(-0.35 + (delta.y / (vp_h * 0.35)) * 0.4, -hw * 0.4, hw * 0.2)

	# Speed power pushes deeper into BAY 13 along swipe vector!
	var swipe_power := clampf((-delta.y) / (vp_h * 0.24), 0.45, 1.45)
	var speed_boost := clampf(160.0 / float(maxi(55, elapsed_ms)), 0.85, 1.25)
	var heavy_mult := GameData.get_heavy_bonus() if _active_bag.mass >= 24.0 else 1.0
	var mass_factor := 1.0 - (_active_bag.mass - 10.0) * 0.0075
	var s := _active_bag.pos
	var dir2 := Vector2(target.x - s.x, target.z - s.z)
	if dir2.length() < 0.3:
		dir2 = Vector2(-0.5, -1.5)
	dir2 = dir2.normalized()

	# Soft magnetic assist toward clean bay centers / far wall!
	var base_spd := (3.8 + swipe_power * 3.8) * speed_boost * mass_factor * heavy_mult
	var vx := dir2.x * base_spd
	var vz := dir2.y * base_spd
	# Ensure bag moves through the cargo door toward hold interior (-Z)
	vz = minf(vz, -3.2)
	var vy := (1.35 + swipe_power * 0.45) if hold_h < 1.0 else (1.85 + swipe_power * 0.85)
	_launch_bag(Vector3(vx, vy, vz))

func _launch_bag(vel_vec: Vector3) -> void:
	if _active_bag == null:
		return
	var b := _active_bag
	b.vel = vel_vec
	b.yaw = b.target_yaw
	b.rot_hop = 0.0
	b.state = "flying"
	_cpt_states[_cpt]["bags"].append(b)
	_active_bag = null
	_spawn_cooldown = GameData.get_belt_delay()
	AudioSynth.play("flick")
	_fx.spawn_dust_puff(b.pos - Vector3(0, b.h * 0.4, 0), 4)

# =========================================================================
# 120 HZ SUBSTEPPED 3D RIGID-BODY PHYSICS, STACKING & CRISES
# =========================================================================
func _process(delta: float) -> void:
	var dt := minf(delta, 0.05)
	_time_sec += dt

	# Animate yellow conveyor belt rubber treads!
	var bmat: StandardMaterial3D = _diorama.get("belt_mat", null)
	if bmat:
		bmat.uv1_offset.y = fmod(_time_sec * 1.15, 1.0)

	# Animate cheering mini ramp workers!
	if _worker_cheer > 0.0:
		_worker_cheer = maxf(0.0, _worker_cheer - dt)
	var workers: Array = _diorama.get("workers", [])
	for i in range(workers.size()):
		var w: Node3D = workers[i]
		var spd := 12.0 if _worker_cheer > 0.0 else 3.2
		var amp := 0.55 if _worker_cheer > 0.0 else 0.14
		var al := w.get_node_or_null("ArmL")
		var ar := w.get_node_or_null("ArmR")
		if al: al.rotation.z = sin(_time_sec * spd + float(i)) * amp
		if ar: ar.rotation.z = -sin(_time_sec * spd + float(i)) * amp
		if _worker_cheer > 0.0:
			w.position.y = float(_diorama["apron_y"]) + absf(sin(_time_sec * 10.0 + float(i))) * 0.12
		else:
			w.position.y = float(_diorama["apron_y"])

	if _phase == "menu":
		# Gentle cinematic camera sway over sunlit diorama!
		var sway := Vector3(sin(_time_sec * 0.35) * 0.35, cos(_time_sec * 0.28) * 0.12, 0.0)
		_cam.position = _cam_target_pos + sway
		_cam.look_at(_cam_look_target, Vector3.UP)
		_update_all_bag_visuals(dt)
		_fx.step_fx(dt, _time_sec)
		return

	if _phase != "playing":
		_fx.step_fx(dt, _time_sec)
		return

	# Active Flight Countdown & No-Show Trigger
	_time_left = maxf(0.0, _time_left - dt)
	if _time_left <= 0.0:
		_finish_flight(true, "TURNAROUND SURESI DOLDU!")
		return

	if _spawn_cooldown > 0.0:
		_spawn_cooldown -= dt
		if _spawn_cooldown <= 0.0 and _active_bag == null:
			_ensure_active_bag()

	# Mid-flight No-Show trigger on missions with No-Show enabled
	if _mode == "career" and bool(GameData.CAREER_MISSIONS[_mission_id].get("has_noshow", false)) and not _noshow_triggered:
		if _time_left < _total_duration * 0.42:
			var cand: Array = []
			for b in _cpt_states[_cpt]["bags"]:
				if b.state == "hold" and not bool(b.spec.get("dgr", false)) and b.type_key != "PIPE":
					cand.append(b)
			if cand.size() >= 3:
				var chosen: BagEntity = cand[randi() % cand.size()]
				chosen.no_show = true
				_noshow_triggered = true
				AudioSynth.play("warn")
				_fx.spawn_toast("NO-SHOW! KIRMIZI VALIZI DISARI AT!", chosen.pos + Vector3(0, 0.6, 0), Color(1.0, 0.25, 0.25))

	# 2x Physics Substeps
	for _s in range(2):
		_step_physics(dt * 0.5)

	# Camera shake & Tail-Tipping fuselage lean
	if _cam_shake > 0.0:
		_cam_shake = maxf(0.0, _cam_shake - dt * 1.4)
	var shake_v := Vector3(randf_range(-1, 1), randf_range(-1, 1), 0) * _cam_shake * 0.22
	_cam.position = _cam_target_pos + shake_v
	_cam.look_at(_cam_look_target, Vector3.UP)

	_update_all_bag_visuals(dt)
	_fx.step_fx(dt, _time_sec)
	_update_live_hud(dt)

func _bay_index_for_x(x: float, hold_len: float) -> int:
	var norm := (x + hold_len * 0.5) / maxf(0.1, hold_len)
	if norm < 1.0 / 3.0: return 0
	if norm < 2.0 / 3.0: return 1
	return 2

func _bay_range_x(bi: int, hold_len: float) -> Vector2:
	var seg := hold_len / 3.0
	var x0 := -hold_len * 0.5 + float(bi) * seg
	return Vector2(x0, x0 + seg)

func _stack_height_at(tx: float, tz: float, exclude: BagEntity = null) -> float:
	var max_h := 0.0
	for b in _cpt_states[_cpt]["bags"]:
		var bag: BagEntity = b
		if bag == exclude or bag.state != "hold":
			continue
		var ext := bag.get_extents()
		if absf(tx - bag.pos.x) < ext.x + 0.14 and absf(tz - bag.pos.z) < ext.z + 0.14:
			max_h = maxf(max_h, bag.pos.y + ext.y)
	return max_h

func _burst_sack(bag: BagEntity) -> void:
	if bag.burst:
		return
	bag.set_burst_visual(true)
	_score -= 150
	_penalties += 150
	_cam_shake = maxf(_cam_shake, 0.25)
	AudioSynth.play("rip")
	_fx.spawn_toast("CUVAL PATLADI! -150 (Tek tek topla)", bag.pos + Vector3(0, 0.55, 0), Color(1.0, 0.28, 0.28))

	var hl: float = _diorama["hold_len"]
	var hw: float = _diorama["hold_w"]
	var cols := [
		Color(0.95, 0.28, 0.28), Color(0.20, 0.56, 0.96), Color(0.98, 0.78, 0.14),
		Color(0.20, 0.78, 0.45), Color(0.96, 0.48, 0.14), Color(0.68, 0.34, 0.90)
	]
	for i in range(6):
		var ang := (float(i) / 6.0) * TAU + randf_range(-0.3, 0.3)
		var spd := randf_range(1.1, 2.2)
		var m := MeshInstance3D.new()
		m.mesh = MeshFactory.make_chamfer_box(Vector3(0.18, 0.10, 0.16), 0.025)
		m.material_override = MeshFactory.make_mat(cols[i], 0.45, 0.0, cols[i], 0.22)
		_bags_root.add_child(m)
		var p := Vector3(
			clampf(bag.pos.x + cos(ang) * 0.2, -hl * 0.5 + 0.18, hl * 0.5 - 0.18),
			maxf(0.10, bag.pos.y),
			clampf(bag.pos.z + sin(ang) * 0.2, -hw * 0.5 + 0.18, hw * 0.5 - 0.18)
		)
		m.position = p
		_cpt_states[_cpt]["items"].append({
			"node": m, "sack": bag, "pos": p,
			"vel": Vector3(cos(ang) * spd, randf_range(1.4, 2.5), sin(ang) * spd),
			"collecting": false
		})

func _step_physics(dt: float) -> void:
	var hl: float = _diorama["hold_len"]
	var hw: float = _diorama["hold_w"]
	var hold_h: float = _diorama["hold_h"]
	var half_l := hl * 0.5
	var half_w := hw * 0.5
	var door_x: float = _diorama["door_x"]
	var door_w: float = _diorama["door_w"]
	var door_h: float = _diorama["door_h"]
	var is_rain := (_weather == "RAIN" or _weather == "RAIN_NIGHT")
	var fric_env := 0.65 if is_rain else 1.0

	# Active bag on yellow belt loader
	if _active_bag != null:
		_active_bag.yaw += (_active_bag.target_yaw - _active_bag.yaw) * minf(1.0, dt * 18.0)
		if _active_bag.rot_hop > 0.0:
			_active_bag.rot_hop = maxf(0.0, _active_bag.rot_hop - dt * 4.6)
		var base_p: Vector3 = _diorama["belt_stage_pos"]
		_active_bag.pos = base_p + Vector3(0, _active_bag.h * 0.5 + sin(_active_bag.rot_hop * PI) * 0.18, 0)
		# Update Pipe alignment indicator
		if _active_bag.type_key == "PIPE":
			var ext := _active_bag.get_extents()
			var fits := (ext.x * 2.0) < (door_w - 0.04)
			_fx.update_pipe_indicator(true, _active_bag.pos, fits)
		else:
			_fx.update_pipe_indicator(false, Vector3.ZERO, true)
	else:
		_fx.update_pipe_indicator(false, Vector3.ZERO, true)

	var st: Dictionary = _cpt_states[_cpt]
	var bags: Array = st["bags"]
	var nets: Array = st["nets"]

	for i in range(bags.size() - 1, -1, -1):
		var b: BagEntity = bags[i]
		if b.door_cooldown > 0.0:
			b.door_cooldown -= dt

		if b.state == "ejected":
			b.vel.y += GRAVITY * dt
			b.pos += b.vel * dt
			if b.pos.z > half_w + 3.0 or b.pos.y < -3.0:
				b.cleanup_extras()
				b.queue_free()
				bags.remove_at(i)
			continue

		var bay := _bay_index_for_x(b.pos.x, hl)
		if b.state == "hold" and bool(nets[bay]) and not b.no_show:
			b.vel = Vector3.ZERO
			b.tilt_z *= 0.85
			continue

		if _ptr_mode == "nudge" and _nudge_bag == b:
			b.vel = Vector3.ZERO
			continue

		var prev_z := b.pos.z
		var ext := b.get_extents()

		b.vel.y += GRAVITY * dt
		b.pos += b.vel * dt
		b.yaw += (b.target_yaw - b.yaw) * minf(1.0, dt * 12.0)
		b.tilt_z *= pow(0.08, dt)

		# ---- DOOR FRAME PHYSICAL COLLISION (crossing z ≈ +half_w from outside) ----
		var crossing_door := (prev_z + ext.z > half_w - 0.06 and b.pos.z - ext.z < half_w + 0.08) and b.pos.z > half_w - 0.55
		if crossing_door and b.state == "flying" and b.door_cooldown <= 0.0:
			var hit_side := (ext.x * 2.0) > (door_w - 0.02)
			var hit_top := (b.pos.y + ext.y) > (door_h + 0.03)
			if hit_side or hit_top:
				b.door_cooldown = 0.40
				b.vel.z = absf(b.vel.z) * 0.45 + 1.5
				b.vel.x = -b.vel.x * 0.3
				b.vel.y = 1.4
				_cam_shake = maxf(_cam_shake, 0.22)
				AudioSynth.play("clang")
				_fx.spawn_sparks(Vector3(b.pos.x, minf(b.pos.y, door_h), half_w + 0.05))
				var msg := "KAPIYA CARPTI! Tap ile 90° cevir" if b.type_key == "PIPE" else "DAR KAPIYA CARPTI!"
				_fx.spawn_toast(msg, Vector3(door_x, door_h + 0.35, half_w), Color(1.0, 0.34, 0.32))
				# Return rejected bag to queue cleanly after short bounce
				var tk := b.type_key
				get_tree().create_timer(0.45).timeout.connect(func():
					if is_instance_valid(b) and b.pos.z > half_w - 0.05:
						var idx := bags.find(b)
						if idx >= 0:
							bags.remove_at(idx)
						b.cleanup_extras()
						b.queue_free()
						_queue.push_front(tk)
						if _active_bag == null:
							_ensure_active_bag()
				)
				continue

		if b.state == "flying" and b.pos.z + ext.z < half_w - 0.02:
			b.state = "hold"
			_score += int(b.spec["points"])

		# ---- FLOOR COLLISION ----
		if b.pos.y - ext.y < 0.0:
			var imp_vy := absf(b.vel.y)
			var total_spd := b.vel.length()
			b.pos.y = ext.y
			if imp_vy > 1.1:
				b.trigger_landing_squash(clampf(imp_vy / 5.5, 0.25, 0.9))
				AudioSynth.play("thud_heavy" if b.mass >= 24.0 else "thud_light")
				_fx.spawn_dust_puff(Vector3(b.pos.x, 0.04, b.pos.z), 4 if b.mass >= 24.0 else 2)
				if b.mass >= 24.0:
					_cam_shake = maxf(_cam_shake, 0.14)
					_fx.spawn_shockwave(Vector3(b.pos.x, 0.02, b.pos.z))
				if b.type_key == "SACK":
					var thresh := float(b.spec["burst_speed"]) * (0.82 if is_rain else 1.0)
					if total_spd > thresh:
						_burst_sack(b)
				if bool(b.spec.get("dgr", false)) and imp_vy > 3.7 and not b.dgr_damaged:
					b.dgr_damaged = true
					_score -= 500
					_penalties += 500
					AudioSynth.play("warn")
					_fx.spawn_sparks(b.pos, Color(1.0, 0.22, 0.16), 16)
					_fx.spawn_toast("DGR SERT DARBE! -500", b.pos + Vector3(0, 0.55, 0), Color(1.0, 0.25, 0.25))

			b.vel.y = -b.vel.y * float(b.spec["bounce"])
			if absf(b.vel.y) < 0.35:
				b.vel.y = 0.0

			var eff_fric := 0.03 if (bool(b.spec.get("rolling", false)) and not b.brake_locked) else (float(b.spec["friction"]) * fric_env)
			var damp := maxf(0.0, 1.0 - eff_fric * 8.2 * dt)
			b.vel.x *= damp
			b.vel.z *= damp
			if bool(b.spec.get("rolling", false)) and not b.brake_locked and Vector2(b.vel.x, b.vel.z).length() < 0.18:
				b.vel.x += sin(_time_sec * 1.5 + float(b.bag_id)) * 0.35 * dt
				b.vel.z += 0.28 * dt

		# ---- HOLD WALLS, CEILING & LOCKED SECTION NETS ----
		if b.pos.z < half_w + 0.1:
			if b.pos.x - ext.x < -half_l:
				var hit_x := absf(b.vel.x)
				b.pos.x = -half_l + ext.x
				if b.type_key == "SACK" and hit_x > 4.2:
					_burst_sack(b)
				b.vel.x = hit_x * float(b.spec["bounce"])
			elif b.pos.x + ext.x > half_l:
				var hit_x := absf(b.vel.x)
				b.pos.x = half_l - ext.x
				if b.type_key == "SACK" and hit_x > 4.2:
					_burst_sack(b)
				b.vel.x = -hit_x * float(b.spec["bounce"])

			if b.pos.z - ext.z < -half_w:
				var hit_z := absf(b.vel.z)
				b.pos.z = -half_w + ext.z
				if hit_z > 1.5:
					AudioSynth.play("thud_light")
				if b.type_key == "SACK" and hit_z > (4.1 if is_rain else 4.8):
					_burst_sack(b)
				b.vel.z = hit_z * float(b.spec["bounce"])

			if b.state == "hold" and not b.no_show and b.pos.z + ext.z > half_w - 0.02:
				b.pos.z = half_w - 0.02 - ext.z
				b.vel.z = -absf(b.vel.z) * float(b.spec["bounce"])

			if b.pos.y + ext.y > hold_h:
				b.pos.y = hold_h - ext.y
				if b.vel.y > 1.2:
					AudioSynth.play("thud_light")
					_fx.spawn_sparks(Vector3(b.pos.x, hold_h - 0.02, b.pos.z), Color(1.0, 0.28, 0.24), 6)
					_fx.spawn_toast("TAVANA CARPTI!", Vector3(b.pos.x, hold_h + 0.15, b.pos.z), Color(1.0, 0.34, 0.32))
				b.vel.y = -absf(b.vel.y) * 0.28

			# Locked Section Net wall check
			for bi in range(3):
				if bool(nets[bi]):
					var xr := _bay_range_x(bi, hl)
					if b.pos.x - ext.x < xr.y and b.pos.x > xr.y - 0.25:
						b.pos.x = xr.y + ext.x
						b.vel.x = absf(b.vel.x) * 0.2

	# ---- PAIRWISE BAG-VS-BAG 3D STACKING, BRICK INTERLOCK & DOMINO ----
	for i in range(bags.size()):
		var a: BagEntity = bags[i]
		if a.state == "ejected":
			continue
		var ea := a.get_extents()
		for j in range(i + 1, bags.size()):
			var b: BagEntity = bags[j]
			if b.state == "ejected":
				continue
			var eb := b.get_extents()
			var d := b.pos - a.pos
			var ox := (ea.x + eb.x) - absf(d.x)
			var oy := (ea.y + eb.y) - absf(d.y)
			var oz := (ea.z + eb.z) - absf(d.z)
			if ox > 0.0 and oy > 0.0 and oz > 0.0:
				var tot_m := a.mass + b.mass
				var ra := b.mass / tot_m
				var rb := a.mass / tot_m
				if oy <= ox and oy <= oz:
					var upper := b if d.y >= 0.0 else a
					var lower := a if d.y >= 0.0 else b
					upper.pos.y += oy
					var rel_vy := upper.vel.y - lower.vel.y
					if rel_vy < 0.0:
						if absf(rel_vy) > 1.4:
							upper.trigger_landing_squash(0.45)
							AudioSynth.play("thud_heavy" if upper.mass >= 24.0 else "thud_light")
							if bool(lower.spec.get("dgr", false)) and upper.mass >= 10.0:
								_score -= 200; _penalties += 200
								AudioSynth.play("warn")
								_fx.spawn_toast("DGR USTUNE YUK KONMAZ! -200", upper.pos + Vector3(0, 0.4, 0), Color(1.0, 0.26, 0.26))
							if lower.type_key == "STROLLER" and upper.mass >= 15.0:
								_score -= 300; _penalties += 300
								AudioSynth.play("warn")
								_fx.spawn_toast("BEBEK ARABASI HASARI! -300", upper.pos + Vector3(0, 0.4, 0), Color(1.0, 0.26, 0.26))
						upper.vel.y = -rel_vy * 0.12
						if absf(upper.vel.y) < 0.25:
							upper.vel.y = 0.0
						upper.vel.x *= maxf(0.0, 1.0 - 11.0 * dt)
						upper.vel.z *= maxf(0.0, 1.0 - 11.0 * dt)
				elif ox <= oz:
					var sgn := 1.0 if d.x >= 0.0 else -1.0
					a.pos.x -= sgn * ox * ra
					b.pos.x += sgn * ox * rb
					var rvx := b.vel.x - a.vel.x
					if rvx * sgn < 0.0:
						var imp := -1.16 * rvx
						a.vel.x -= imp * ra
						b.vel.x += imp * rb
				else:
					var sgn := 1.0 if d.z >= 0.0 else -1.0
					a.pos.z -= sgn * oz * ra
					b.pos.z += sgn * oz * rb
					var rvz := b.vel.z - a.vel.z
					if rvz * sgn < 0.0:
						var imp := -1.16 * rvz
						a.vel.z -= imp * ra
						b.vel.z += imp * rb

		# Check Brick Interlock & Soft-Base Wobble
		if a.state == "hold" and a.pos.y - ea.y > 0.08 and a.vel.length() < 0.35:
			var sup_count := 0
			var on_soft := false
			for k in range(bags.size()):
				if k == i:
					continue
				var lo: BagEntity = bags[k]
				var el := lo.get_extents()
				if absf((a.pos.y - ea.y) - (lo.pos.y + el.y)) > 0.07:
					continue
				var ovx := minf(a.pos.x + ea.x, lo.pos.x + el.x) - maxf(a.pos.x - ea.x, lo.pos.x - el.x)
				var ovz := minf(a.pos.z + ea.z, lo.pos.z + el.z) - maxf(a.pos.z - ea.z, lo.pos.z - el.z)
				if ovx > 0.08 and ovz > 0.08:
					sup_count += 1
					if bool(lo.spec.get("soft", false)):
						on_soft = true
			if sup_count >= 2 and not a.interlocked and not bool(a.spec.get("soft", false)) and a.type_key != "PIPE":
				a.interlocked = true
				_interlocks += 1
				_score += 150
				_worker_cheer = 1.1
				AudioSynth.play("interlock")
				_fx.spawn_shockwave(a.pos, Color(0.22, 0.96, 0.52))
				_fx.spawn_toast("TUGLA ORGUSU! +150", a.pos + Vector3(0, 0.45, 0), Color(0.24, 0.98, 0.54))
			if on_soft and a.mass >= 24.0:
				a.wobble_time += dt
				a.tilt_z = sin(_time_sec * 24.0) * 0.12
				if a.wobble_time > 1.35:
					a.vel.x += (1.5 if randf() > 0.5 else -1.5)
					a.vel.z += 1.0
					a.wobble_time = 0.0
					AudioSynth.play("warn")
					_fx.spawn_toast("YUMUSAK TEMEL DEVRILDI!", a.pos + Vector3(0, 0.45, 0), Color(1.0, 0.55, 0.20))
			else:
				a.wobble_time = maxf(0.0, a.wobble_time - dt * 2.0)

		var top_y := a.pos.y + ea.y
		a.ceiling_breach = (a.state == "hold" and top_y > hold_h - 0.05)
		a.ceiling_near = (a.state == "hold" and not a.ceiling_breach and top_y > hold_h - 0.14)

	# ---- LOOSE BURST SACK ITEMS ----
	var items: Array = st["items"]
	for i in range(items.size() - 1, -1, -1):
		var it: Dictionary = items[i]
		var sack: BagEntity = it["sack"]
		var p: Vector3 = it["pos"]
		if it["collecting"]:
			p = p.lerp(sack.pos + Vector3(0, 0.15, 0), minf(1.0, dt * 16.0))
			it["pos"] = p
			(it["node"] as Node3D).position = p
			if p.distance_to(sack.pos) < 0.20:
				(it["node"] as Node3D).queue_free()
				items.remove_at(i)
				var remaining := false
				for o in items:
					if o["sack"] == sack:
						remaining = true; break
				if not remaining:
					sack.set_burst_visual(false)
					_score += 80
					AudioSynth.play("lock")
					_fx.spawn_toast("CUVAL TOPLANDI! +80", sack.pos + Vector3(0, 0.45, 0), Color(0.24, 0.96, 0.54))
			continue
		var v: Vector3 = it["vel"]
		v.y += GRAVITY * dt
		p += v * dt
		if p.y < 0.05:
			p.y = 0.05
			v.y = -v.y * 0.25
			v.x *= maxf(0.0, 1.0 - 6.0 * dt)
			v.z *= maxf(0.0, 1.0 - 6.0 * dt)
		p.x = clampf(p.x, -half_l + 0.14, half_l - 0.14)
		p.z = clampf(p.z, -half_w + 0.14, half_w - 0.14)
		it["pos"] = p
		it["vel"] = v
		(it["node"] as Node3D).position = p

func _update_all_bag_visuals(dt: float) -> void:
	var hl: float = _diorama["hold_len"]
	var heat_tiles: Array = _diorama.get("heat_tiles", [])
	var bay_warn := [false, false, false]
	var has_unstrapped_dgr := false

	for b in _cpt_states[_cpt]["bags"]:
		var bag: BagEntity = b
		var gy := _stack_height_at(bag.pos.x, bag.pos.z, bag) if bag.state == "flying" else 0.0
		bag.update_visuals(dt, _time_sec, gy)
		if bag.ceiling_breach or bag.ceiling_near:
			var bi := _bay_index_for_x(bag.pos.x, hl)
			bay_warn[bi] = true
		if bool(bag.spec.get("dgr", false)) and not bag.strapped and bag.state == "hold":
			has_unstrapped_dgr = true

	if _active_bag != null:
		_active_bag.update_visuals(dt, _time_sec, float(_diorama["belt_stage_pos"].y))

	# Show localized 5 cm red ceiling heat grid tiles!
	for bi in range(mini(3, heat_tiles.size())):
		(heat_tiles[bi] as Node3D).visible = bay_warn[bi]

	var dgr_ring: Node3D = _diorama.get("dgr_ring", null)
	if dgr_ring:
		dgr_ring.visible = has_unstrapped_dgr

# =========================================================================
# METRICS, CG TRIM, TAIL-TIPPING, SECTION NETS & PUSHBACK EVALUATION
# =========================================================================
func _compute_metrics() -> Dictionary:
	var ac: Dictionary = GameData.AIRCRAFT[_ac_key]
	var cpt_kgs: Dictionary = {}
	var total_bags := 0
	var fwd_kg := 0.0
	var aft_kg := 0.0

	for ck in ac["cpts"]:
		var kg := 0.0
		for b in _cpt_states[ck]["bags"]:
			if b.state == "hold":
				kg += b.mass
				total_bags += 1
		cpt_kgs[ck] = kg
		if ck == "FWD":
			fwd_kg += kg
		else:
			aft_kg += kg

	# Real longitudinal MAC % calculation!
	var risk: float = float(ac["tail_tip_risk"])
	var mac := clampf(25.0 + (aft_kg - fwd_kg) * 0.042 * risk, 8.0, 44.0)

	var st: Dictionary = _cpt_states[_cpt]
	var has_breach := false
	var has_noshow := false
	var has_rolling := false
	var has_unstrapped_dgr := false
	var has_any_dgr := false
	for ck in ac["cpts"]:
		for b in _cpt_states[ck]["bags"]:
			if b.state != "hold": continue
			if b.ceiling_breach: has_breach = true
			if b.no_show: has_noshow = true
			if bool(b.spec.get("rolling", false)) and not b.brake_locked: has_rolling = true
			if bool(b.spec.get("dgr", false)):
				has_any_dgr = true
				if not b.strapped: has_unstrapped_dgr = true

	var loose_count := 0
	for ck in ac["cpts"]:
		loose_count += _cpt_states[ck]["items"].size()

	var next_bay := -1
	for bi in range(3):
		if not bool(st["nets"][bi]):
			next_bay = bi; break

	return {
		"cpt_kgs": cpt_kgs, "total_bags": total_bags,
		"fwd_kg": fwd_kg, "aft_kg": aft_kg, "mac": mac,
		"has_breach": has_breach, "has_noshow": has_noshow,
		"has_rolling": has_rolling, "has_unstrapped_dgr": has_unstrapped_dgr,
		"has_any_dgr": has_any_dgr, "loose_count": loose_count, "next_bay": next_bay
	}

func _update_live_hud(dt: float) -> void:
	var ac: Dictionary = GameData.AIRCRAFT[_ac_key]
	var m := _compute_metrics()

	# Tail-Tipping Emergency Check (AFT heavy with empty FWD!)
	var fuse: Node3D = _diorama.get("fuselage_root", null)
	if float(m["mac"]) > 37.5 and float(m["aft_kg"]) > 80.0:
		_tail_tip_timer += dt
		if fuse:
			fuse.rotation.z = lerpf(fuse.rotation.z, 0.075, dt * 3.0)
		if _tail_tip_timer >= 5.0:
			_finish_flight(true, "TAIL-TIPPING! UCAK KUYRUGA OTURDU!")
			return
	else:
		_tail_tip_timer = maxf(0.0, _tail_tip_timer - dt * 1.5)
		if fuse:
			fuse.rotation.z = lerpf(fuse.rotation.z, 0.0, dt * 4.0)

	var alert := ""
	if _tail_tip_timer > 0.2:
		alert = "TAIL-TIPPING! %.1f sn icinde FWD'ye yuk at!" % (5.0 - _tail_tip_timer)
	elif m["has_noshow"]:
		alert = "NO-SHOW! Kirmizi valizi kapidan disari cek!"
	elif m["has_breach"]:
		alert = "5 CM TAVAN IHLALI — Valizi it veya duzelt!"
	elif int(m["loose_count"]) > 0:
		alert = "PATLAYAN CUVAL: %d esyaya tek tek dokun!" % int(m["loose_count"])
	elif m["has_rolling"]:
		alert = "BEBEK ARABASI KAYIYOR — 2x Tik ile frenle!"
	elif m["has_unstrapped_dgr"]:
		alert = "DGR KUTUSUNU sari zemin halkasina surukle!"

	var bay_labels: Array = ac["bays"].get(_cpt, ["13", "12", "11"])
	var ctx_text := "KAPI KAPAT"
	var ctx_col := Color(0.20, 0.76, 0.40)
	if int(m["next_bay"]) >= 0:
		ctx_text = "AG %s" % bay_labels[int(m["next_bay"])]
		ctx_col = Color(0.92, 0.28, 0.26) if m["has_breach"] else Color(0.99, 0.74, 0.08)
	elif m["has_any_dgr"] and not _notoc_signed:
		ctx_text = "NOTOC"
		ctx_col = Color(0.92, 0.24, 0.24)

	var act_txt := "Yukleniyor..."
	if _active_bag != null:
		act_txt = "%s (%d kg) • Tap:90° • Savur • Tut:Parabol" % [_active_bag.spec["name"], int(_active_bag.mass)]

	_ui.update_hud({
		"ac_short": ac["short_name"],
		"time_left": _time_left,
		"mac": m["mac"],
		"loaded_bags": m["total_bags"],
		"target_bags": _target_bags,
		"score": _score,
		"cpts": ac["cpts"],
		"active_cpt": _cpt,
		"cpt_kgs": m["cpt_kgs"],
		"alert": alert,
		"active_text": act_txt,
		"queue": _queue,
		"ctx_text": ctx_text,
		"ctx_color": ctx_col
	})

func _on_context_action() -> void:
	if _phase != "playing":
		return
	var ac: Dictionary = GameData.AIRCRAFT[_ac_key]
	var m := _compute_metrics()
	var bay_labels: Array = ac["bays"].get(_cpt, ["13", "12", "11"])
	var next_bay: int = int(m["next_bay"])

	if next_bay >= 0:
		var hl: float = _diorama["hold_len"]
		var xr := _bay_range_x(next_bay, hl)
		for b in _cpt_states[_cpt]["bags"]:
			if b.ceiling_breach and b.pos.x >= xr.x and b.pos.x <= xr.y:
				AudioSynth.play("warn")
				_fx.spawn_toast("5 CM IHLALI — AG KILITLENMEZ!", Vector3((xr.x + xr.y) * 0.5, 0.9, 0), Color(1.0, 0.26, 0.26))
				return
		_cpt_states[_cpt]["nets"][next_bay] = true
		_sync_net_visuals()
		var bonus := GameData.get_latch_bonus()
		_score += bonus
		_worker_cheer = 0.8
		AudioSynth.play("lock")
		_fx.spawn_toast("BOLUM %s AGI KILITLENDI! +%d" % [bay_labels[next_bay], bonus], Vector3(xr.y, 0.8, 0), Color(1.0, 0.60, 0.14))
	elif m["has_any_dgr"] and not _notoc_signed:
		if m["has_unstrapped_dgr"]:
			AudioSynth.play("warn")
			_fx.spawn_toast("Once DGR kayisini bagla!", Vector3(0, 0.9, 0), Color(1.0, 0.28, 0.28))
			return
		_ui.show_notoc_modal()
	else:
		if m["has_breach"] or m["has_noshow"] or int(m["loose_count"]) > 0 or m["has_unstrapped_dgr"] or m["has_rolling"]:
			AudioSynth.play("warn")
			_fx.spawn_toast("Emniyet eksiklerini tamamla!", Vector3(0, 0.9, 0), Color(1.0, 0.28, 0.28))
			return
		if int(m["total_bags"]) < mini(6, _target_bags):
			AudioSynth.play("warn")
			_fx.spawn_toast("En az %d valiz yukle!" % mini(6, _target_bags), Vector3(0, 0.9, 0), Color(1.0, 0.72, 0.16))
			return
		_finish_flight(false, "PUSHBACK ONAYLANDI!")

func _on_notoc_signed() -> void:
	_notoc_signed = true
	_score += 150
	AudioSynth.play("interlock")
	_fx.spawn_toast("NOTOC IMZALANDI! +150", Vector3(0, 0.9, 0), Color(0.24, 0.96, 0.52))

func _finish_flight(failed: bool, title_msg: String) -> void:
	_phase = "result"
	var m := _compute_metrics()
	var mac: float = float(m["mac"])
	var perfect_cg := (mac >= 18.0 and mac <= 32.0)
	var early_bonus := int(_time_left) * 5 if not failed else 0
	var cg_bonus := 300 if (perfect_cg and not failed) else 0
	var final_score := maxi(0, _score + early_bonus + cg_bonus)
	var stars := 0
	if not failed:
		stars = 1
		if int(m["total_bags"]) >= _target_bags and perfect_cg:
			stars = 2
		if stars == 2 and _penalties == 0 and (_interlocks >= 1 or _time_left > 25.0):
			stars = 3

	var earned_cr := 0
	if not failed:
		AudioSynth.play("fanfare")
		_worker_cheer = 3.0
		if _mode == "career":
			var base_r: int = int(GameData.CAREER_MISSIONS[_mission_id]["reward"])
			earned_cr = int(round(float(base_r) * (0.5 + 0.25 * float(stars))))
			GameData.record_mission_result(_mission_id, stars, earned_cr)
		elif _mode == "endless":
			earned_cr = 120 + _endless_planes_cleared * 40
			_score = final_score
			GameData.record_endless(final_score, earned_cr)
		else:
			earned_cr = 80
			GameData.credits += earned_cr
			GameData.save_game()
	else:
		AudioSynth.play("warn")

	var body := (
		"Yuklenen: %d / %d Valiz  |  CG: MAC %d%% (%s)\n" +
		"Erken Kapanis Bonusu: +%d  |  CG Bonusu: +%d\n" +
		"Tugla Orgusu: %d  |  Cezalar: -%d\n\n" +
		"TOPLAM SKOR: %d PT   •   +%d RAMP KREDISI"
	) % [
		int(m["total_bags"]), _target_bags, int(round(mac)),
		"YESIL" if perfect_cg else "DIKKAT",
		early_bonus, cg_bonus, _interlocks, _penalties, final_score, earned_cr
	]

	var has_next := (not failed) and ((_mode == "endless") or (_mode == "career" and _mission_id + 1 < GameData.CAREER_MISSIONS.size()))
	_ui.show_results({
		"failed": failed,
		"title": title_msg,
		"stars": stars,
		"body": body,
		"has_next": has_next
	})
