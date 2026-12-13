class_name UIManager
extends CanvasLayer

signal start_mission_requested(mission_id: int)
signal start_endless_requested()
signal start_freeplay_requested(aircraft_id: String, weather_key: String)
signal begin_flight_confirmed()
signal compartment_selected(cpt_key: String)
signal context_action_pressed()
signal rotate_button_pressed()
signal pause_toggled(paused: bool)
signal notoc_signed_confirmed()
signal return_to_menu_requested()
signal retry_flight_requested()
signal next_mission_requested()

var _root: Control
var _title_panel: Control
var _career_panel: Control
var _shop_panel: Control
var _freeplay_panel: Control
var _briefing_panel: Control
var _hud_panel: Control
var _pause_panel: Control
var _notoc_panel: Control
var _result_panel: Control

# Dynamic HUD refs
var _lbl_ac_timer: Label
var _lbl_mac: Label
var _cg_needle: ColorRect
var _lbl_bags: Label
var _bags_fill: ColorRect
var _lbl_score: Label
var _cpt_box: HBoxContainer
var _alert_panel: PanelContainer
var _lbl_alert: Label
var _queue_box: HBoxContainer
var _lbl_active_bag: Label
var _btn_ctx: Button
var _cancel_pill: PanelContainer
var _btn_sound: Button
var _lbl_credits_title: Label
var _lbl_endless_best: Label
var _career_list: VBoxContainer
var _shop_list: VBoxContainer
var _lbl_shop_credits: Label

# Briefing / Result refs
var _brief_title: Label
var _brief_body: Label
var _brief_hint: Label
var _res_title: Label
var _res_stars: Label
var _res_body: Label
var _btn_res_next: Button

# Freeplay selection
var _fp_ac: String = "B737_800"
var _fp_wx: String = "DAY"
var _fp_ac_btns: Dictionary = {}
var _fp_wx_btns: Dictionary = {}

func _ready() -> void:
	layer = 10
	_root = Control.new()
	_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_root)

	_build_hud()
	_build_title_menu()
	_build_career_screen()
	_build_shop_screen()
	_build_freeplay_screen()
	_build_briefing_modal()
	_build_pause_modal()
	_build_notoc_modal()
	_build_result_modal()
	show_title_menu()

# =========================================================================
# STYLE HELPERS (KONSEPT A CRISP WHITE-FROSTED TOY UI!)
# =========================================================================
func _pill_style(bg: Color, radius: int = 18, border_col: Color = Color(0, 0, 0, 0.08), border_w: int = 2, shadow: int = 6) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.set_corner_radius_all(radius)
	s.border_color = border_col
	s.set_border_width_all(border_w)
	s.shadow_color = Color(0.06, 0.09, 0.14, 0.24)
	s.shadow_size = shadow
	s.shadow_offset = Vector2(0, 3)
	s.content_margin_left = 14
	s.content_margin_right = 14
	s.content_margin_top = 10
	s.content_margin_bottom = 10
	return s

func _make_btn(text: String, bg: Color, fg: Color = Color(0.10, 0.14, 0.20), font_sz: int = 24, radius: int = 18) -> Button:
	var b := Button.new()
	b.text = text
	b.add_theme_font_size_override("font_size", font_sz)
	b.add_theme_color_override("font_color", fg)
	b.add_theme_color_override("font_hover_color", fg)
	b.add_theme_color_override("font_pressed_color", fg)
	b.add_theme_stylebox_override("normal", _pill_style(bg, radius, bg.darkened(0.22), 3, 6))
	b.add_theme_stylebox_override("hover", _pill_style(bg.lightened(0.06), radius, bg.darkened(0.22), 3, 6))
	b.add_theme_stylebox_override("pressed", _pill_style(bg.darkened(0.10), radius, bg.darkened(0.30), 3, 2))
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	return b

func _make_lbl(text: String, sz: int = 20, col: Color = Color(0.12, 0.16, 0.22), align: HorizontalAlignment = HORIZONTAL_ALIGNMENT_LEFT, wrap: bool = false) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", sz)
	l.add_theme_color_override("font_color", col)
	l.horizontal_alignment = align
	if wrap:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return l

func _hide_all() -> void:
	for p in [_title_panel, _career_panel, _shop_panel, _freeplay_panel, _briefing_panel, _hud_panel, _pause_panel, _notoc_panel, _result_panel]:
		if p:
			p.visible = false

# =========================================================================
# 1. KONSEPT A LIVE IN-GAME HUD
# =========================================================================
func _build_hud() -> void:
	_hud_panel = Control.new()
	_hud_panel.set_anchors_preset(Control.PRESET_FULL_RECT)
	_hud_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_hud_panel)

	# --- TOP AREA ---
	var top_vb := VBoxContainer.new()
	top_vb.set_anchors_preset(Control.PRESET_TOP_WIDE)
	top_vb.offset_left = 14
	top_vb.offset_right = -14
	top_vb.offset_top = 36 # Android status-bar safe area!
	top_vb.add_theme_constant_override("separation", 8)
	top_vb.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hud_panel.add_child(top_vb)

	# Row 1: Brand/Aircraft/Timer | CG Trim Gauge | Bags + Pause
	var row1 := HBoxContainer.new()
	row1.add_theme_constant_override("separation", 8)
	row1.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top_vb.add_child(row1)

	# Left Pill: BULK RUSH + Aircraft + Timer
	var left_card := PanelContainer.new()
	left_card.add_theme_stylebox_override("panel", _pill_style(Color(0.98, 0.99, 1.0, 0.94), 18, Color(0.16, 0.45, 0.85, 0.28), 2, 5))
	row1.add_child(left_card)
	var lvb := VBoxContainer.new()
	lvb.add_theme_constant_override("separation", 2)
	left_card.add_child(lvb)
	var brand := _make_lbl("BULK RUSH", 17, Color(0.12, 0.44, 0.88))
	lvb.add_child(brand)
	_lbl_ac_timer = _make_lbl("737-800 • 02:30", 18, Color(0.12, 0.16, 0.22))
	lvb.add_child(_lbl_ac_timer)

	# Center Pill: Konsept A FWD - CG - AFT Trim Gauge!
	var cg_card := PanelContainer.new()
	cg_card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	cg_card.add_theme_stylebox_override("panel", _pill_style(Color(0.98, 0.99, 1.0, 0.94), 18, Color(0.10, 0.14, 0.20, 0.12), 2, 5))
	row1.add_child(cg_card)
	var cg_vb := VBoxContainer.new()
	cg_vb.add_theme_constant_override("separation", 4)
	cg_card.add_child(cg_vb)

	var cg_hdr := HBoxContainer.new()
	cg_vb.add_child(cg_hdr)
	var l_fwd := _make_lbl("FWD", 13, Color(0.40, 0.46, 0.54))
	cg_hdr.add_child(l_fwd)
	_lbl_mac = _make_lbl("CG 25%", 15, Color(0.10, 0.62, 0.30), HORIZONTAL_ALIGNMENT_CENTER)
	_lbl_mac.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	cg_hdr.add_child(_lbl_mac)
	var l_aft := _make_lbl("AFT", 13, Color(0.40, 0.46, 0.54), HORIZONTAL_ALIGNMENT_RIGHT)
	cg_hdr.add_child(l_aft)

	# Segmented Color CG Bar
	var bar_wrap := Control.new()
	bar_wrap.custom_minimum_size = Vector2(0, 18)
	cg_vb.add_child(bar_wrap)
	var segs := HBoxContainer.new()
	segs.set_anchors_preset(Control.PRESET_FULL_RECT)
	segs.add_theme_constant_override("separation", 2)
	bar_wrap.add_child(segs)
	var seg_cols := [
		[Color(0.94, 0.28, 0.26), 1.0],
		[Color(0.98, 0.72, 0.12), 1.0],
		[Color(0.20, 0.78, 0.36), 2.6],
		[Color(0.98, 0.72, 0.12), 1.0],
		[Color(0.94, 0.28, 0.26), 1.0]
	]
	for sc in seg_cols:
		var cr := ColorRect.new()
		cr.color = sc[0]
		cr.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		cr.size_flags_stretch_ratio = sc[1]
		segs.add_child(cr)

	_cg_needle = ColorRect.new()
	_cg_needle.color = Color(0.10, 0.14, 0.20)
	_cg_needle.size = Vector2(8, 22)
	_cg_needle.position = Vector2(80, -2)
	bar_wrap.add_child(_cg_needle)

	# Right Pill: Bags Loaded + Score + Pause
	var right_card := PanelContainer.new()
	right_card.add_theme_stylebox_override("panel", _pill_style(Color(0.98, 0.99, 1.0, 0.94), 18, Color(0.10, 0.14, 0.20, 0.12), 2, 5))
	row1.add_child(right_card)
	var rhb := HBoxContainer.new()
	rhb.add_theme_constant_override("separation", 8)
	right_card.add_child(rhb)

	var rvb := VBoxContainer.new()
	rvb.add_theme_constant_override("separation", 3)
	rhb.add_child(rvb)
	_lbl_bags = _make_lbl("0 / 16", 16, Color(0.12, 0.16, 0.22), HORIZONTAL_ALIGNMENT_RIGHT)
	rvb.add_child(_lbl_bags)
	var prog_bg := ColorRect.new()
	prog_bg.color = Color(0.84, 0.87, 0.91)
	prog_bg.custom_minimum_size = Vector2(86, 8)
	rvb.add_child(prog_bg)
	_bags_fill = ColorRect.new()
	_bags_fill.color = Color(0.98, 0.72, 0.08)
	_bags_fill.size = Vector2(0, 8)
	prog_bg.add_child(_bags_fill)
	_lbl_score = _make_lbl("0 PT", 14, Color(0.14, 0.56, 0.30), HORIZONTAL_ALIGNMENT_RIGHT)
	rvb.add_child(_lbl_score)

	var btn_pause := _make_btn("II", Color(0.92, 0.94, 0.97), Color(0.14, 0.18, 0.24), 18, 12)
	btn_pause.custom_minimum_size = Vector2(44, 44)
	btn_pause.pressed.connect(func():
		AudioSynth.play("ui_tap")
		_pause_panel.visible = true
		pause_toggled.emit(true)
	)
	rhb.add_child(btn_pause)

	# Row 2: Compartment Switcher Pills (FWD | AFT | CPT5) + Sound Toggle
	var row2 := HBoxContainer.new()
	row2.alignment = BoxContainer.ALIGNMENT_CENTER
	row2.add_theme_constant_override("separation", 8)
	row2.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top_vb.add_child(row2)

	_cpt_box = HBoxContainer.new()
	_cpt_box.add_theme_constant_override("separation", 8)
	row2.add_child(_cpt_box)

	_btn_sound = _make_btn("SES: ON", Color(0.96, 0.97, 0.99, 0.92), Color(0.14, 0.18, 0.24), 15, 12)
	_btn_sound.pressed.connect(func():
		GameData.sound_enabled = not GameData.sound_enabled
		GameData.save_game()
		_btn_sound.text = "SES: ON" if GameData.sound_enabled else "SES: OFF"
		if GameData.sound_enabled:
			AudioSynth.play("ui_tap")
	)
	row2.add_child(_btn_sound)

	# Row 3: Dynamic Alert Banner
	_alert_panel = PanelContainer.new()
	_alert_panel.add_theme_stylebox_override("panel", _pill_style(Color(0.92, 0.22, 0.22, 0.96), 14, Color(1, 1, 1, 0.4), 2, 4))
	_alert_panel.visible = false
	top_vb.add_child(_alert_panel)
	_lbl_alert = _make_lbl("", 18, Color.WHITE, HORIZONTAL_ALIGNMENT_CENTER)
	_alert_panel.add_child(_lbl_alert)

	# --- CANCEL ZONE PILL (only shown while dragging back to cancel) ---
	_cancel_pill = PanelContainer.new()
	_cancel_pill.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	_cancel_pill.offset_left = -120
	_cancel_pill.offset_right = 120
	_cancel_pill.offset_top = -225
	_cancel_pill.offset_bottom = -175
	_cancel_pill.add_theme_stylebox_override("panel", _pill_style(Color(0.14, 0.18, 0.24, 0.92), 20, Color(1, 1, 1, 0.35), 2, 4))
	_cancel_pill.visible = false
	_hud_panel.add_child(_cancel_pill)
	_cancel_pill.add_child(_make_lbl("X ATIS IPTAL", 20, Color(0.98, 0.85, 0.40), HORIZONTAL_ALIGNMENT_CENTER))

	# --- BOTTOM FROSTED KONSEPT A QUEUE DOCK ---
	var bot_wrap := VBoxContainer.new()
	bot_wrap.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	bot_wrap.offset_left = 14
	bot_wrap.offset_right = -14
	bot_wrap.offset_top = -168
	bot_wrap.offset_bottom = -22 # Android gesture bar safe area!
	bot_wrap.add_theme_constant_override("separation", 6)
	bot_wrap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hud_panel.add_child(bot_wrap)

	# Compact Active Bag Pill floating just above the white dock
	var hint_row := HBoxContainer.new()
	hint_row.alignment = BoxContainer.ALIGNMENT_CENTER
	hint_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bot_wrap.add_child(hint_row)

	var active_pill := PanelContainer.new()
	active_pill.add_theme_stylebox_override("panel", _pill_style(Color(0.11, 0.16, 0.23, 0.88), 16, Color(1.0, 0.80, 0.18, 0.7), 2, 4))
	hint_row.add_child(active_pill)
	_lbl_active_bag = _make_lbl("Standart Valiz • 18 kg  |  Tap:90° • Savur • Tut:Parabol", 16, Color(0.98, 0.99, 1.0), HORIZONTAL_ALIGNMENT_CENTER)
	active_pill.add_child(_lbl_active_bag)

	# White Frosted Bottom Dock (Matches Konsept A bottom bar!)
	var dock := PanelContainer.new()
	dock.add_theme_stylebox_override("panel", _pill_style(Color(0.98, 0.99, 1.0, 0.96), 22, Color(0.12, 0.16, 0.22, 0.10), 2, 8))
	bot_wrap.add_child(dock)

	var dhb := HBoxContainer.new()
	dhb.add_theme_constant_override("separation", 10)
	dock.add_child(dhb)

	# Next 4 Bag Cards
	_queue_box = HBoxContainer.new()
	_queue_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_queue_box.add_theme_constant_override("separation", 8)
	dhb.add_child(_queue_box)

	# Quick 90° Rotate Button (accessible one-thumb backup to Tap!)
	var btn_rot := _make_btn("90°", Color(0.20, 0.72, 0.42), Color.WHITE, 20, 16)
	btn_rot.custom_minimum_size = Vector2(72, 68)
	btn_rot.pressed.connect(func():
		rotate_button_pressed.emit()
	)
	dhb.add_child(btn_rot)

	# Big Golden/Green Context Action Button (AĞ 13 -> NOTOC -> KAPAT)
	_btn_ctx = _make_btn("AG 13", Color(0.99, 0.72, 0.08), Color(0.12, 0.14, 0.18), 20, 16)
	_btn_ctx.custom_minimum_size = Vector2(124, 68)
	_btn_ctx.pressed.connect(func():
		AudioSynth.play("ui_tap")
		context_action_pressed.emit()
	)
	dhb.add_child(_btn_ctx)

# =========================================================================
# 2. TITLE / HANGAR SCREEN (LIVE 3D AIRCRAFT DIORAMA BEHIND!)
# =========================================================================
func _build_title_menu() -> void:
	_title_panel = Control.new()
	_title_panel.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.add_child(_title_panel)

	# Top Brand Emblem floating cleanly over sky & wing
	var top_card := PanelContainer.new()
	top_card.set_anchors_preset(Control.PRESET_TOP_WIDE)
	top_card.offset_left = 32; top_card.offset_right = -32
	top_card.offset_top = 48; top_card.offset_bottom = 214
	top_card.add_theme_stylebox_override("panel", _pill_style(Color(0.99, 0.99, 1.0, 0.94), 26, Color(0.98, 0.74, 0.08), 4, 12))
	_title_panel.add_child(top_card)

	var tvb := VBoxContainer.new()
	tvb.alignment = BoxContainer.ALIGNMENT_CENTER
	tvb.add_theme_constant_override("separation", 4)
	top_card.add_child(tvb)

	tvb.add_child(_make_lbl("BULK RUSH", 48, Color(0.11, 0.36, 0.78), HORIZONTAL_ALIGNMENT_CENTER))
	tvb.add_child(_make_lbl("B737 & A320 Kargo Ambar Operasyonu", 19, Color(0.32, 0.38, 0.46), HORIZONTAL_ALIGNMENT_CENTER))

	var stats_row := HBoxContainer.new()
	stats_row.alignment = BoxContainer.ALIGNMENT_CENTER
	stats_row.add_theme_constant_override("separation", 22)
	tvb.add_child(stats_row)
	_lbl_credits_title = _make_lbl("KREDI: 250", 19, Color(0.86, 0.52, 0.04))
	stats_row.add_child(_lbl_credits_title)
	_lbl_endless_best = _make_lbl("REKOR: 0 PT", 19, Color(0.14, 0.58, 0.32))
	stats_row.add_child(_lbl_endless_best)

	# Bottom Action Stack leaving the middle sunlit 3D aircraft diorama completely visible!
	var bot := VBoxContainer.new()
	bot.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	bot.offset_left = 40; bot.offset_right = -40
	bot.offset_top = -395; bot.offset_bottom = -42
	bot.add_theme_constant_override("separation", 14)
	_title_panel.add_child(bot)

	var b_career := _make_btn("VARDIYA KARIYERI (6 UCUS)", Color(0.99, 0.74, 0.08), Color(0.10, 0.14, 0.20), 25, 22)
	b_career.custom_minimum_size = Vector2(0, 74)
	b_career.pressed.connect(func():
		AudioSynth.play("ui_tap")
		_refresh_career_list()
		_hide_all()
		_career_panel.visible = true
	)
	bot.add_child(b_career)

	var b_endless := _make_btn("SONSUZ RUSH MODU", Color(0.16, 0.52, 0.94), Color.WHITE, 24, 22)
	b_endless.custom_minimum_size = Vector2(0, 68)
	b_endless.pressed.connect(func():
		AudioSynth.play("ui_tap")
		start_endless_requested.emit()
	)
	bot.add_child(b_endless)

	var sub_row := HBoxContainer.new()
	sub_row.add_theme_constant_override("separation", 12)
	bot.add_child(sub_row)

	var b_shop := _make_btn("ATOLYE", Color(0.98, 0.99, 1.0, 0.96), Color(0.12, 0.16, 0.22), 22, 20)
	b_shop.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_shop.custom_minimum_size = Vector2(0, 64)
	b_shop.pressed.connect(func():
		AudioSynth.play("ui_tap")
		_refresh_shop()
		_hide_all()
		_shop_panel.visible = true
	)
	sub_row.add_child(b_shop)

	var b_free := _make_btn("SERBEST UCAK", Color(0.98, 0.99, 1.0, 0.96), Color(0.12, 0.16, 0.22), 22, 20)
	b_free.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_free.custom_minimum_size = Vector2(0, 64)
	b_free.pressed.connect(func():
		AudioSynth.play("ui_tap")
		_hide_all()
		_freeplay_panel.visible = true
	)
	sub_row.add_child(b_free)

# =========================================================================
# 3. CAREER MISSION SELECT
# =========================================================================
func _build_career_screen() -> void:
	_career_panel = _make_fullscreen_sheet("VARDIYA KARIYERI")
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_career_panel.get_node("Card/VBox").add_child(scroll)
	_career_list = VBoxContainer.new()
	_career_list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_career_list.add_theme_constant_override("separation", 12)
	scroll.add_child(_career_list)

func _refresh_career_list() -> void:
	for c in _career_list.get_children():
		c.queue_free()
	for m in GameData.CAREER_MISSIONS:
		var mid: int = m["id"]
		var unlocked := (mid < GameData.unlocked_level)
		var stars := int(GameData.level_stars.get(str(mid), 0))
		var ac: Dictionary = GameData.AIRCRAFT[m["aircraft"]]

		var card := PanelContainer.new()
		var bg := Color(0.97, 0.98, 1.0) if unlocked else Color(0.88, 0.90, 0.93)
		card.add_theme_stylebox_override("panel", _pill_style(bg, 18, Color(0.14, 0.44, 0.85, 0.25 if unlocked else 0.08), 2, 4))
		_career_list.add_child(card)

		var hb := HBoxContainer.new()
		hb.add_theme_constant_override("separation", 12)
		card.add_child(hb)

		var vb := VBoxContainer.new()
		vb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		vb.add_theme_constant_override("separation", 3)
		hb.add_child(vb)

		var wx_txt := "Gunduz"
		if m["weather"] == "RAIN": wx_txt = "Yagmurlu"
		elif m["weather"] == "NIGHT": wx_txt = "Gece"
		elif m["weather"] == "RAIN_NIGHT": wx_txt = "Firtinali Gece"

		vb.add_child(_make_lbl("%s • %s" % [m["code"], m["airport"]], 20, Color(0.10, 0.14, 0.20)))
		vb.add_child(_make_lbl("%s (%d cm) • %s • %d Valiz" % [ac["name"], int(ac["height"] * 100), wx_txt, int(m["target_bags"])], 16, Color(0.35, 0.42, 0.50)))
		var star_str := ""
		for s in range(3):
			star_str += "★ " if s < stars else "☆ "
		vb.add_child(_make_lbl(star_str + ("  +%d Kredi" % int(m["reward"])), 18, Color(0.92, 0.60, 0.04)))

		var btn := _make_btn("OYNA" if unlocked else "KILITLI", Color(0.20, 0.74, 0.40) if unlocked else Color(0.72, 0.75, 0.80), Color.WHITE, 20, 16)
		btn.custom_minimum_size = Vector2(118, 64)
		btn.disabled = not unlocked
		btn.pressed.connect(func():
			AudioSynth.play("ui_tap")
			start_mission_requested.emit(mid)
		)
		hb.add_child(btn)

# =========================================================================
# 4. UPGRADE WORKSHOP
# =========================================================================
func _build_shop_screen() -> void:
	_shop_panel = _make_fullscreen_sheet("RAMP ATOLYESI")
	var vb: VBoxContainer = _shop_panel.get_node("Card/VBox")
	_lbl_shop_credits = _make_lbl("RAMP KREDISI: 250", 22, Color(0.86, 0.52, 0.04), HORIZONTAL_ALIGNMENT_CENTER)
	vb.add_child(_lbl_shop_credits)
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	vb.add_child(scroll)
	_shop_list = VBoxContainer.new()
	_shop_list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_shop_list.add_theme_constant_override("separation", 12)
	scroll.add_child(_shop_list)

func _refresh_shop() -> void:
	_lbl_shop_credits.text = "RAMP KREDISI: %d" % GameData.credits
	for c in _shop_list.get_children():
		c.queue_free()
	for k in GameData.UPGRADES.keys():
		var u: Dictionary = GameData.UPGRADES[k]
		var lv := GameData.get_upgrade_level(k)
		var maxed := (lv >= 3)
		var cost: int = 0 if maxed else int(u["costs"][lv])

		var card := PanelContainer.new()
		card.add_theme_stylebox_override("panel", _pill_style(Color(0.97, 0.98, 1.0), 18, Color(0.10, 0.14, 0.20, 0.12), 2, 4))
		_shop_list.add_child(card)
		var hb := HBoxContainer.new()
		hb.add_theme_constant_override("separation", 12)
		card.add_child(hb)

		var ivb := VBoxContainer.new()
		ivb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		ivb.add_theme_constant_override("separation", 4)
		hb.add_child(ivb)
		ivb.add_child(_make_lbl("%s  (Sv.%d/3)" % [u["name"], lv], 20, Color(0.10, 0.14, 0.20)))
		ivb.add_child(_make_lbl(u["desc"], 15, Color(0.36, 0.42, 0.50)))

		var can_buy := (not maxed) and (GameData.credits >= cost)
		var b_txt := "MAX" if maxed else ("%d KR" % cost)
		var b_col := Color(0.99, 0.74, 0.08) if can_buy else Color(0.76, 0.80, 0.85)
		var btn := _make_btn(b_txt, b_col, Color(0.10, 0.14, 0.20), 19, 16)
		btn.custom_minimum_size = Vector2(118, 62)
		btn.disabled = not can_buy
		btn.pressed.connect(func():
			if GameData.buy_upgrade(k):
				AudioSynth.play("interlock")
				_refresh_shop()
		)
		hb.add_child(btn)

# =========================================================================
# 5. FREE-PLAY AIRCRAFT & WEATHER PICKER (ALL 6 AIRCRAFT!)
# =========================================================================
func _build_freeplay_screen() -> void:
	_freeplay_panel = _make_fullscreen_sheet("SERBEST UCAK SECIMI")
	var vb: VBoxContainer = _freeplay_panel.get_node("Card/VBox")

	vb.add_child(_make_lbl("UCAK MODELI (6 GERCEK BULK AMBAR)", 18, Color(0.30, 0.36, 0.44)))
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 10)
	grid.add_theme_constant_override("v_separation", 10)
	vb.add_child(grid)

	for ac_key in ["B737_700", "B737_800", "B737_900ER", "A319", "A320", "A321"]:
		var ac: Dictionary = GameData.AIRCRAFT[ac_key]
		var btn := _make_btn("%s\n%d cm Tavan" % [ac["name"], int(ac["height"] * 100)], Color(0.93, 0.95, 0.98), Color(0.12, 0.16, 0.22), 18, 16)
		btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		btn.custom_minimum_size = Vector2(0, 74)
		btn.pressed.connect(func():
			AudioSynth.play("ui_tap")
			_fp_ac = ac_key
			_refresh_freeplay_btns()
		)
		grid.add_child(btn)
		_fp_ac_btns[ac_key] = btn

	vb.add_child(_make_lbl("ATMOSFER & VARDIYA", 18, Color(0.30, 0.36, 0.44)))
	var wx_row := HBoxContainer.new()
	wx_row.add_theme_constant_override("separation", 10)
	vb.add_child(wx_row)
	for wx_pair in [["DAY", "Gunduz"], ["RAIN", "Yagmur"], ["NIGHT", "Gece"]]:
		var btn := _make_btn(wx_pair[1], Color(0.93, 0.95, 0.98), Color(0.12, 0.16, 0.22), 19, 16)
		btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		btn.custom_minimum_size = Vector2(0, 58)
		var wk: String = wx_pair[0]
		btn.pressed.connect(func():
			AudioSynth.play("ui_tap")
			_fp_wx = wk
			_refresh_freeplay_btns()
		)
		wx_row.add_child(btn)
		_fp_wx_btns[wk] = btn

	var spacer := Control.new()
	spacer.size_flags_vertical = Control.SIZE_EXPAND_FILL
	vb.add_child(spacer)

	var go := _make_btn("UCUSA BASLA", Color(0.20, 0.74, 0.40), Color.WHITE, 26, 20)
	go.custom_minimum_size = Vector2(0, 74)
	go.pressed.connect(func():
		AudioSynth.play("ui_tap")
		start_freeplay_requested.emit(_fp_ac, _fp_wx)
	)
	vb.add_child(go)
	_refresh_freeplay_btns()

func _refresh_freeplay_btns() -> void:
	for k in _fp_ac_btns.keys():
		var b: Button = _fp_ac_btns[k]
		var sel: bool = (str(k) == _fp_ac)
		b.add_theme_stylebox_override("normal", _pill_style(Color(0.99, 0.74, 0.08) if sel else Color(0.93, 0.95, 0.98), 16, Color(0.12, 0.16, 0.22, 0.22), 3 if sel else 2, 4))
	for k in _fp_wx_btns.keys():
		var b: Button = _fp_wx_btns[k]
		var sel: bool = (str(k) == _fp_wx)
		b.add_theme_stylebox_override("normal", _pill_style(Color(0.16, 0.52, 0.94) if sel else Color(0.93, 0.95, 0.98), 16, Color(0.12, 0.16, 0.22, 0.22), 3 if sel else 2, 4))
		b.add_theme_color_override("font_color", Color.WHITE if sel else Color(0.12, 0.16, 0.22))

func _make_fullscreen_sheet(title_text: String) -> Control:
	var bg := ColorRect.new()
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg.color = Color(0.08, 0.12, 0.18, 0.65)
	_root.add_child(bg)

	var card := PanelContainer.new()
	card.name = "Card"
	card.set_anchors_preset(Control.PRESET_FULL_RECT)
	card.offset_left = 24; card.offset_right = -24
	card.offset_top = 64; card.offset_bottom = -48
	card.add_theme_stylebox_override("panel", _pill_style(Color(0.99, 0.99, 1.0, 0.98), 26, Color(0.14, 0.44, 0.85, 0.28), 3, 14))
	bg.add_child(card)

	var vb := VBoxContainer.new()
	vb.name = "VBox"
	vb.add_theme_constant_override("separation", 14)
	card.add_child(vb)

	var hdr := HBoxContainer.new()
	vb.add_child(hdr)
	var tl := _make_lbl(title_text, 28, Color(0.11, 0.36, 0.78))
	tl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hdr.add_child(tl)
	var back := _make_btn("GERI", Color(0.92, 0.94, 0.97), Color(0.14, 0.18, 0.24), 19, 14)
	back.custom_minimum_size = Vector2(90, 48)
	back.pressed.connect(func():
		AudioSynth.play("ui_tap")
		show_title_menu()
	)
	hdr.add_child(back)
	return bg

# =========================================================================
# 6. LIR BRIEFING, PAUSE, NOTOC & PUSHBACK RESULT MODALS
# =========================================================================
func _make_center_modal(h_size: int = 500) -> PanelContainer:
	var dim := ColorRect.new()
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.color = Color(0.06, 0.10, 0.16, 0.72)
	_root.add_child(dim)

	var card := PanelContainer.new()
	card.name = "Card"
	card.set_anchors_preset(Control.PRESET_CENTER)
	card.offset_left = -310; card.offset_right = 310
	card.offset_top = -int(h_size / 2); card.offset_bottom = int(h_size / 2)
	card.add_theme_stylebox_override("panel", _pill_style(Color(0.99, 0.99, 1.0, 0.98), 26, Color(0.99, 0.74, 0.08), 4, 16))
	dim.add_child(card)
	return card

func _build_briefing_modal() -> void:
	var card := _make_center_modal(520)
	_briefing_panel = card.get_parent()
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 14)
	card.add_child(vb)

	vb.add_child(_make_lbl("LIR YUKLEME BRIFINGI", 18, Color(0.86, 0.52, 0.04), HORIZONTAL_ALIGNMENT_CENTER))
	_brief_title = _make_lbl("TK-104 • B737-800", 30, Color(0.11, 0.36, 0.78), HORIZONTAL_ALIGNMENT_CENTER, true)
	vb.add_child(_brief_title)
	_brief_body = _make_lbl("", 21, Color(0.16, 0.20, 0.26), HORIZONTAL_ALIGNMENT_CENTER, true)
	vb.add_child(_brief_body)

	var hint_box := PanelContainer.new()
	hint_box.add_theme_stylebox_override("panel", _pill_style(Color(0.95, 0.97, 1.0), 16, Color(0.16, 0.52, 0.94, 0.25), 2, 0))
	vb.add_child(hint_box)
	_brief_hint = _make_lbl("", 18, Color(0.20, 0.30, 0.42), HORIZONTAL_ALIGNMENT_CENTER, true)
	hint_box.add_child(_brief_hint)

	var sp := Control.new()
	sp.size_flags_vertical = Control.SIZE_EXPAND_FILL
	vb.add_child(sp)

	var btn := _make_btn("YUKLEMEYE BASLA", Color(0.20, 0.74, 0.40), Color.WHITE, 25, 20)
	btn.custom_minimum_size = Vector2(0, 74)
	btn.pressed.connect(func():
		AudioSynth.play("ui_tap")
		begin_flight_confirmed.emit()
	)
	vb.add_child(btn)

func _build_pause_modal() -> void:
	var card := _make_center_modal(380)
	_pause_panel = card.get_parent()
	var vb := VBoxContainer.new()
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	vb.add_theme_constant_override("separation", 14)
	card.add_child(vb)

	vb.add_child(_make_lbl("OYUN DURAKLATILDI", 28, Color(0.11, 0.36, 0.78), HORIZONTAL_ALIGNMENT_CENTER))
	var b1 := _make_btn("DEVAM ET", Color(0.20, 0.74, 0.40), Color.WHITE, 23, 18)
	b1.custom_minimum_size = Vector2(0, 64)
	b1.pressed.connect(func():
		AudioSynth.play("ui_tap")
		_pause_panel.visible = false
		pause_toggled.emit(false)
	)
	vb.add_child(b1)

	var b2 := _make_btn("TEKRAR DENE", Color(0.99, 0.74, 0.08), Color(0.10, 0.14, 0.20), 22, 18)
	b2.custom_minimum_size = Vector2(0, 62)
	b2.pressed.connect(func():
		AudioSynth.play("ui_tap")
		_pause_panel.visible = false
		retry_flight_requested.emit()
	)
	vb.add_child(b2)

	var b3 := _make_btn("ANA MENU", Color(0.92, 0.94, 0.97), Color(0.14, 0.18, 0.24), 22, 18)
	b3.custom_minimum_size = Vector2(0, 60)
	b3.pressed.connect(func():
		AudioSynth.play("ui_tap")
		_pause_panel.visible = false
		return_to_menu_requested.emit()
	)
	vb.add_child(b3)

func _build_notoc_modal() -> void:
	var card := _make_center_modal(420)
	_notoc_panel = card.get_parent()
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 14)
	card.add_child(vb)

	vb.add_child(_make_lbl("NOTOC — DGR KAPTAN BILDIRIMI", 24, Color(0.88, 0.20, 0.20), HORIZONTAL_ALIGNMENT_CENTER, true))
	vb.add_child(_make_lbl("Ambarda Lityum Batarya (DGR) yuklendi. Kutu dik konumda ve emniyet kayisiyla kilitliyse NOTOC formunu imzalayin.", 20, Color(0.20, 0.24, 0.30), HORIZONTAL_ALIGNMENT_CENTER, true))

	var sp := Control.new()
	sp.size_flags_vertical = Control.SIZE_EXPAND_FILL
	vb.add_child(sp)

	var b_sign := _make_btn("IMZALA & ONAYLA (+150)", Color(0.99, 0.74, 0.08), Color(0.10, 0.14, 0.20), 23, 18)
	b_sign.custom_minimum_size = Vector2(0, 70)
	b_sign.pressed.connect(func():
		_notoc_panel.visible = false
		notoc_signed_confirmed.emit()
	)
	vb.add_child(b_sign)

	var b_can := _make_btn("IPTAL", Color(0.92, 0.94, 0.97), Color(0.14, 0.18, 0.24), 19, 16)
	b_can.custom_minimum_size = Vector2(0, 52)
	b_can.pressed.connect(func():
		AudioSynth.play("ui_tap")
		_notoc_panel.visible = false
	)
	vb.add_child(b_can)

func _build_result_modal() -> void:
	var card := _make_center_modal(580)
	_result_panel = card.get_parent()
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 12)
	card.add_child(vb)

	_res_title = _make_lbl("PUSHBACK TAMAMLANDI!", 28, Color(0.11, 0.36, 0.78), HORIZONTAL_ALIGNMENT_CENTER, true)
	vb.add_child(_res_title)
	_res_stars = _make_lbl("★ ★ ★", 48, Color(0.98, 0.70, 0.04), HORIZONTAL_ALIGNMENT_CENTER)
	vb.add_child(_res_stars)
	_res_body = _make_lbl("", 20, Color(0.18, 0.22, 0.28), HORIZONTAL_ALIGNMENT_CENTER, true)
	vb.add_child(_res_body)

	var sp := Control.new()
	sp.size_flags_vertical = Control.SIZE_EXPAND_FILL
	vb.add_child(sp)

	_btn_res_next = _make_btn("SONRAKI UCUS", Color(0.20, 0.74, 0.40), Color.WHITE, 24, 18)
	_btn_res_next.custom_minimum_size = Vector2(0, 68)
	_btn_res_next.pressed.connect(func():
		AudioSynth.play("ui_tap")
		next_mission_requested.emit()
	)
	vb.add_child(_btn_res_next)

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	vb.add_child(row)

	var b_ret := _make_btn("TEKRAR", Color(0.99, 0.74, 0.08), Color(0.10, 0.14, 0.20), 21, 16)
	b_ret.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_ret.custom_minimum_size = Vector2(0, 60)
	b_ret.pressed.connect(func():
		AudioSynth.play("ui_tap")
		retry_flight_requested.emit()
	)
	row.add_child(b_ret)

	var b_menu := _make_btn("MENU", Color(0.92, 0.94, 0.97), Color(0.14, 0.18, 0.24), 21, 16)
	b_menu.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_menu.custom_minimum_size = Vector2(0, 60)
	b_menu.pressed.connect(func():
		AudioSynth.play("ui_tap")
		return_to_menu_requested.emit()
	)
	row.add_child(b_menu)

# =========================================================================
# PUBLIC API CALLED BY MAIN.GD
# =========================================================================
func show_title_menu() -> void:
	_hide_all()
	_lbl_credits_title.text = "RAMP KREDISI: %d" % GameData.credits
	_lbl_endless_best.text = "SONSUZ REKOR: %d" % GameData.endless_best
	_title_panel.visible = true

func show_briefing(title_str: String, body_str: String, hint_str: String) -> void:
	_hide_all()
	_brief_title.text = title_str
	_brief_body.text = body_str
	_brief_hint.text = hint_str
	_briefing_panel.visible = true

func show_gameplay_hud(cpts: Array, active_cpt: String) -> void:
	_hide_all()
	_hud_panel.visible = true
	_btn_sound.text = "SES: ON" if GameData.sound_enabled else "SES: OFF"
	_rebuild_cpt_buttons(cpts, active_cpt)

func _rebuild_cpt_buttons(cpts: Array, active_cpt: String) -> void:
	for c in _cpt_box.get_children():
		c.queue_free()
	for cpt_k in cpts:
		var k: String = str(cpt_k)
		var sel: bool = (k == active_cpt)
		var btn := _make_btn(k, Color(0.99, 0.74, 0.08) if sel else Color(0.96, 0.97, 0.99, 0.92), Color(0.10, 0.14, 0.20), 16, 12)
		btn.custom_minimum_size = Vector2(96, 40)
		btn.pressed.connect(func():
			AudioSynth.play("ui_tap")
			compartment_selected.emit(k)
		)
		_cpt_box.add_child(btn)

func show_notoc_modal() -> void:
	_notoc_panel.visible = true

func show_cancel_badge(flag: bool) -> void:
	_cancel_pill.visible = flag

func show_results(summary: Dictionary) -> void:
	_hide_all()
	_hud_panel.visible = true
	_result_panel.visible = true
	var failed := bool(summary.get("failed", false))
	_res_title.text = summary.get("title", "PUSHBACK TAMAMLANDI!")
	_res_title.add_theme_color_override("font_color", Color(0.88, 0.20, 0.20) if failed else Color(0.11, 0.36, 0.78))
	var stars := int(summary.get("stars", 0))
	var st := ""
	for i in range(3):
		st += "★ " if i < stars else "☆ "
	_res_stars.text = st.strip_edges()
	_res_body.text = summary.get("body", "")
	_btn_res_next.visible = bool(summary.get("has_next", false)) and not failed

func update_hud(s: Dictionary) -> void:
	var sec := int(s.get("time_left", 0))
	_lbl_ac_timer.text = "%s • %02d:%02d" % [s.get("ac_short", "737"), sec / 60, sec % 60]
	var mac: float = float(s.get("mac", 25.0))
	_lbl_mac.text = "CG %d%%" % int(round(mac))
	if mac >= 18.0 and mac <= 32.0:
		_lbl_mac.add_theme_color_override("font_color", Color(0.10, 0.64, 0.30))
	elif mac < 14.0 or mac > 36.0:
		_lbl_mac.add_theme_color_override("font_color", Color(0.90, 0.20, 0.20))
	else:
		_lbl_mac.add_theme_color_override("font_color", Color(0.88, 0.56, 0.04))

	var bar_parent := _cg_needle.get_parent() as Control
	var bar_w: float = bar_parent.size.x if bar_parent else 0.0
	if bar_w > 10.0:
		var norm := clampf((mac - 8.0) / 36.0, 0.04, 0.96)
		_cg_needle.position.x = norm * bar_w - 4.0

	var loaded := int(s.get("loaded_bags", 0))
	var target := maxi(1, int(s.get("target_bags", 12)))
	_lbl_bags.text = "%d / %d VALIZ" % [loaded, target]
	_bags_fill.size.x = clampf(float(loaded) / float(target), 0.0, 1.0) * 86.0
	_lbl_score.text = "%d PT" % int(s.get("score", 0))

	# Update compartment buttons kg labels
	var cpts: Array = s.get("cpts", [])
	var active_cpt: String = s.get("active_cpt", "FWD")
	var cpt_kgs: Dictionary = s.get("cpt_kgs", {})
	if _cpt_box.get_child_count() == cpts.size():
		for i in range(cpts.size()):
			var b: Button = _cpt_box.get_child(i)
			var ck: String = cpts[i]
			b.text = "%s %dkg" % [ck, int(cpt_kgs.get(ck, 0))]
			var sel := (ck == active_cpt)
			b.add_theme_stylebox_override("normal", _pill_style(Color(0.99, 0.74, 0.08) if sel else Color(0.96, 0.97, 0.99, 0.92), 12, Color(0.12, 0.16, 0.22, 0.18), 2, 3))

	# Alert Banner
	var alert_txt: String = s.get("alert", "")
	_alert_panel.visible = (alert_txt != "")
	if alert_txt != "":
		_lbl_alert.text = alert_txt

	# Active bag + queue cards
	_lbl_active_bag.text = s.get("active_text", "")
	var q_list: Array = s.get("queue", [])
	if _queue_box.get_child_count() != 4:
		for c in _queue_box.get_children():
			c.queue_free()
		for i in range(4):
			var pc := PanelContainer.new()
			pc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			pc.custom_minimum_size = Vector2(58, 66)
			var lb := _make_lbl("", 22, Color.WHITE, HORIZONTAL_ALIGNMENT_CENTER)
			lb.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
			pc.add_child(lb)
			_queue_box.add_child(pc)
	for i in range(4):
		var pc: PanelContainer = _queue_box.get_child(i)
		var lb: Label = pc.get_child(0)
		var tk: String = q_list[i] if i < q_list.size() else "M"
		var sp: Dictionary = GameData.BAG_SPECS[tk]
		pc.add_theme_stylebox_override("panel", _pill_style(sp["badge"], 14, sp["badge"].darkened(0.25), 2, 3))
		lb.text = sp["code"]

	# Context action button (Net / NOTOC / Close Door)
	_btn_ctx.text = s.get("ctx_text", "AG 13")
	var ctx_col: Color = s.get("ctx_color", Color(0.99, 0.74, 0.08))
	var ctx_fg := Color.WHITE if ctx_col.get_luminance() < 0.45 else Color(0.10, 0.14, 0.20)
	_btn_ctx.add_theme_color_override("font_color", ctx_fg)
	_btn_ctx.add_theme_stylebox_override("normal", _pill_style(ctx_col, 16, ctx_col.darkened(0.22), 3, 5))
