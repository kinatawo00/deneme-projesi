extends Control
## Puan ekranı: dört puan kalemi, yıldızlar ve kaptanın yorumu.

const COMMENTS := {
	3: "Kaptan: \"Uçak öyle dengeli ki otopilot kıskandı.\"",
	2: "Kaptan: \"Sağlam iş. Bir dahaki sefere biraz daha düzenli.\"",
	1: "Kaptan: \"Kalktık ama trim tekerleğiyle epey uğraştım.\"",
	0: "Kaptan: \"Bugün yolcuları otobüsle gönderelim.\"",
}


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	var res: Dictionary = Oyun.last_result
	var bg := ColorRect.new()
	bg.color = Color(0.12, 0.14, 0.17)
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	var vb := VBoxContainer.new()
	vb.set_anchors_preset(Control.PRESET_CENTER)
	vb.offset_left = -320
	vb.offset_right = 320
	vb.offset_top = -300
	vb.offset_bottom = 300
	vb.add_theme_constant_override("separation", 10)
	add_child(vb)
	var ok: bool = res.get("success", false)
	var stars := int(res.get("stars", 0))
	vb.add_child(_label("UÇUŞ TAMAM" if ok else "UÇUŞ BAŞARISIZ", 40, Color(0.4, 0.9, 0.5) if ok else Color(1, 0.4, 0.35)))
	vb.add_child(_label("★".repeat(stars) + "☆".repeat(3 - stars), 48, Color(1, 0.8, 0.2)))
	if res.get("fail_reason", "") != "":
		vb.add_child(_label(res.fail_reason, 18, Color(1, 0.75, 0.7)))
	var items: Dictionary = res.get("items", {})
	var max_pts := {"Zamanında kalkış": 300, "Denge (CG)": 300, "İstif kalitesi": 250, "Kurallar": 150}
	for k in items:
		vb.add_child(_label("%s   %d / %d" % [k, items[k], max_pts.get(k, 0)], 20, Color(0.9, 0.9, 0.9)))
	if items.size() > 0:
		vb.add_child(_label("Toplam   %d / 1000" % int(res.total), 26, Color.WHITE))
	vb.add_child(_label("Son CG: %%%.1f MAC" % float(res.get("cg", 0.0)), 16, Color(0.7, 0.8, 0.9)))
	for n in res.get("notes", []):
		vb.add_child(_label("• " + n, 15, Color(0.85, 0.8, 0.7)))
	vb.add_child(_label(COMMENTS[stars], 18, Color(0.8, 0.85, 1.0)))
	var hb := HBoxContainer.new()
	hb.alignment = BoxContainer.ALIGNMENT_CENTER
	hb.add_theme_constant_override("separation", 20)
	vb.add_child(hb)
	hb.add_child(_button("Tekrar oyna", func(): get_tree().change_scene_to_file("res://scenes/game.tscn")))
	hb.add_child(_button("Menü", func(): get_tree().change_scene_to_file("res://scenes/main_menu.tscn")))
	if Oyun.args.has("shot_results"):
		await get_tree().create_timer(0.5).timeout
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(Oyun.args.shot_results)
		print("EKRAN GORUNTUSU ", Oyun.args.shot_results)
		get_tree().quit()


func _label(t: String, fs: int, c: Color) -> Label:
	var l := Label.new()
	l.text = t
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.add_theme_font_size_override("font_size", fs)
	l.add_theme_color_override("font_color", c)
	return l


func _button(t: String, cb: Callable) -> Button:
	var b := Button.new()
	b.text = t
	b.custom_minimum_size = Vector2(200, 56)
	b.add_theme_font_size_override("font_size", 18)
	b.pressed.connect(cb)
	return b
