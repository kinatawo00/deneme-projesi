extends Control
## Ana menü: oyunun adı, uçuş listesi ve yıldızlar.


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	if Oyun.args.get("scene", "") == "game":
		get_tree().change_scene_to_file.call_deferred("res://scenes/game.tscn")
		return
	var bg := ColorRect.new()
	bg.color = Color(0.12, 0.14, 0.17)
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	var art := MenuArt.new()
	art.set_anchors_preset(Control.PRESET_FULL_RECT)
	art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(art)

	var vb := VBoxContainer.new()
	vb.set_anchors_preset(Control.PRESET_CENTER)
	vb.offset_left = -300
	vb.offset_right = 300
	vb.offset_top = -270
	vb.offset_bottom = 270
	vb.add_theme_constant_override("separation", 12)
	add_child(vb)
	var title := Label.new()
	title.text = "AMBAR USTASI"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 56)
	title.add_theme_color_override("font_color", Color(1.0, 0.62, 0.15))
	vb.add_child(title)
	var sub := Label.new()
	sub.text = "A320 ve 737 kargo ambarlarında bagaj yükleme simülasyonu · prototip"
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub.add_theme_font_size_override("font_size", 16)
	sub.add_theme_color_override("font_color", Color(0.8, 0.8, 0.8))
	vb.add_child(sub)
	vb.add_child(HSeparator.new())
	for i in GameData.FLIGHTS.size():
		var f: Dictionary = GameData.FLIGHTS[i]
		var b := Button.new()
		var st := int(Oyun.stars.get(f.id, 0))
		var star_txt := "★".repeat(st) + "☆".repeat(3 - st)
		var ac: Dictionary = GameData.AIRCRAFT[f.aircraft]
		b.text = "%s   ·   %s → %s   ·   %s   %s" % [f.title, f.airport, f.dest, ac.name, star_txt]
		b.custom_minimum_size = Vector2(600, 62)
		b.add_theme_font_size_override("font_size", 18)
		b.focus_mode = Control.FOCUS_NONE
		if not Oyun.is_unlocked(i):
			b.disabled = true
			b.text = "%s   ·   kilitli (önceki uçuşu bitir)" % f.title
		b.pressed.connect(func():
			Oyun.flight_id = f.id
			get_tree().change_scene_to_file("res://scenes/game.tscn"))
		vb.add_child(b)
	var note := Label.new()
	note.text = "Uçak ölçüleri yaklaşıktır; resmî belgelerle doğrulanacaktır."
	note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	note.add_theme_font_size_override("font_size", 13)
	note.add_theme_color_override("font_color", Color(0.6, 0.6, 0.6))
	vb.add_child(note)
	if Oyun.args.has("shot"):
		_shot()


func _shot() -> void:
	await get_tree().create_timer(0.5).timeout
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(Oyun.args.shot)
	print("EKRAN GORUNTUSU ", Oyun.args.shot)
	if Oyun.args.has("quit_after_shot"):
		get_tree().quit()


class MenuArt extends Control:
	func _draw() -> void:
		# Altta basit bir uçak silueti ve apron şeridi
		var w := size.x
		var y := size.y - 70.0
		draw_rect(Rect2(0, y + 30, w, 40), Color(0.2, 0.22, 0.25))
		var x := 0.0
		while x < w:
			draw_rect(Rect2(x, y + 48, 40, 4), Color(0.95, 0.8, 0.2))
			x += 80.0
		var c := Color(0.22, 0.25, 0.3)
		draw_rect(Rect2(w * 0.1, y - 20, w * 0.8, 40), c)
		draw_circle(Vector2(w * 0.1, y), 20, c)
		draw_colored_polygon(PackedVector2Array([Vector2(w * 0.82, y - 20), Vector2(w * 0.88, y - 80), Vector2(w * 0.91, y - 80), Vector2(w * 0.9, y - 20)]), c)
		draw_colored_polygon(PackedVector2Array([Vector2(w * 0.42, y + 5), Vector2(w * 0.58, y + 5), Vector2(w * 0.66, y + 28), Vector2(w * 0.5, y + 28)]), Color(0.18, 0.2, 0.24))
