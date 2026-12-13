extends Node
## Genel oyun durumu (autoload adı: Oyun). Seçili uçuşu, son sonucu ve
## kayıtlı yıldızları tutar.

const SAVE_PATH := "user://kayit.cfg"

var flight_id := "u1"
var last_result: Dictionary = {}
var stars: Dictionary = {}

## Komut satırı seçenekleri (test için): --autoplay, --shot=dosya.png, --flight=u2, --scene=game
var args: Dictionary = {}


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		var s: String = a.trim_prefix("--")
		if "=" in s:
			var p := s.split("=", true, 1)
			args[p[0]] = p[1]
		else:
			args[s] = true
	if args.has("flight"):
		flight_id = args.flight
	_load()


func flight() -> Dictionary:
	return GameData.flight_by_id(flight_id)


func is_unlocked(index: int) -> bool:
	if index == 0 or args.has("unlock_all"):
		return true
	var prev: String = GameData.FLIGHTS[index - 1].id
	return int(stars.get(prev, 0)) >= 1


func record_result(res: Dictionary) -> void:
	last_result = res
	if res.get("success", false) and not args.has("autoplay"):
		var old := int(stars.get(res.flight_id, 0))
		stars[res.flight_id] = max(old, int(res.stars))
		_save()


func _load() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) == OK:
		for k in cfg.get_section_keys("yildiz") if cfg.has_section("yildiz") else []:
			stars[k] = cfg.get_value("yildiz", k, 0)


func _save() -> void:
	var cfg := ConfigFile.new()
	for k in stars:
		cfg.set_value("yildiz", k, stars[k])
	cfg.save(SAVE_PATH)
