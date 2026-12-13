extends Node

const SAVE_PATH := "user://bulk_rush_save.json"

const AIRCRAFT := {
	"B737_700": {
		"id": "B737_700",
		"family": "BOEING",
		"name": "B737-700",
		"short_name": "737-700",
		"width": 2.32,
		"depth": 4.80,
		"height": 0.86,
		"door_w": 1.21,
		"door_h": 0.86,
		"cpts": ["FWD", "AFT"],
		"cpt_limits": {"FWD": 2269, "AFT": 3462},
		"bays": {"FWD": ["13", "12", "11"], "AFT": ["33", "32", "31"]},
		"tail_tip_risk": 1.0,
		"wall_color": Color(0.87, 0.84, 0.79),
		"rib_color": Color(0.28, 0.29, 0.30),
		"floor_color": Color(0.62, 0.65, 0.69),
		"fuselage_color": Color(0.96, 0.97, 0.98),
		"accent_color": Color(0.12, 0.45, 0.85),
		"desc": "Basik 86 cm tavan • Skim atis icin ideal bolgesel jet"
	},
	"B737_800": {
		"id": "B737_800",
		"family": "BOEING",
		"name": "B737-800",
		"short_name": "737-800",
		"width": 2.38,
		"depth": 5.20,
		"height": 0.86,
		"door_w": 1.21,
		"door_h": 0.86,
		"cpts": ["FWD", "AFT"],
		"cpt_limits": {"FWD": 3543, "AFT": 4444},
		"bays": {"FWD": ["13", "12", "11"], "AFT": ["33", "32", "31"]},
		"tail_tip_risk": 1.15,
		"wall_color": Color(0.86, 0.83, 0.77),
		"rib_color": Color(0.27, 0.28, 0.29),
		"floor_color": Color(0.60, 0.64, 0.68),
		"fuselage_color": Color(0.96, 0.97, 0.98),
		"accent_color": Color(0.10, 0.40, 0.82),
		"desc": "86 cm basik tavan • Klasik dokme kargo is ati"
	},
	"B737_900ER": {
		"id": "B737_900ER",
		"family": "BOEING",
		"name": "B737-900ER",
		"short_name": "737-900",
		"width": 2.38,
		"depth": 5.50,
		"height": 0.86,
		"door_w": 1.21,
		"door_h": 0.86,
		"cpts": ["FWD", "AFT"],
		"cpt_limits": {"FWD": 3559, "AFT": 5382},
		"bays": {"FWD": ["13", "12", "11"], "AFT": ["43", "42", "41"]},
		"tail_tip_risk": 1.55,
		"wall_color": Color(0.85, 0.81, 0.75),
		"rib_color": Color(0.25, 0.26, 0.27),
		"floor_color": Color(0.58, 0.62, 0.66),
		"fuselage_color": Color(0.95, 0.96, 0.98),
		"accent_color": Color(0.85, 0.22, 0.18),
		"desc": "Uzun govde • Yuksek Tail-Tipping (kuyruk oturma) riski!"
	},
	"A319": {
		"id": "A319",
		"family": "AIRBUS",
		"name": "Airbus A319",
		"short_name": "A319",
		"width": 2.46,
		"depth": 4.90,
		"height": 1.19,
		"door_w": 1.81,
		"door_h": 1.19,
		"cpts": ["FWD", "AFT", "CPT5"],
		"cpt_limits": {"FWD": 2268, "AFT": 3021, "CPT5": 1497},
		"bays": {"FWD": ["13", "12", "11"], "AFT": ["43", "42", "41"], "CPT5": ["53", "52", "51"]},
		"cpt5_door_w": 0.95,
		"cpt5_door_h": 0.77,
		"tail_tip_risk": 0.95,
		"wall_color": Color(0.80, 0.85, 0.89),
		"rib_color": Color(0.21, 0.25, 0.31),
		"floor_color": Color(0.60, 0.64, 0.69),
		"fuselage_color": Color(0.96, 0.97, 0.99),
		"accent_color": Color(0.08, 0.56, 0.74),
		"desc": "119 cm ferah tavan • 3 kat istif + dar CPT 5 bolmesi"
	},
	"A320": {
		"id": "A320",
		"family": "AIRBUS",
		"name": "Airbus A320",
		"short_name": "A320",
		"width": 2.50,
		"depth": 5.20,
		"height": 1.19,
		"door_w": 1.82,
		"door_h": 1.19,
		"cpts": ["FWD", "AFT", "CPT5"],
		"cpt_limits": {"FWD": 3402, "AFT": 4536, "CPT5": 1497},
		"bays": {"FWD": ["13", "12", "11"], "AFT": ["33", "32", "31"], "CPT5": ["53", "52", "51"]},
		"cpt5_door_w": 0.95,
		"cpt5_door_h": 0.77,
		"tail_tip_risk": 1.05,
		"wall_color": Color(0.79, 0.84, 0.88),
		"rib_color": Color(0.20, 0.24, 0.30),
		"floor_color": Color(0.59, 0.64, 0.69),
		"fuselage_color": Color(0.96, 0.97, 0.99),
		"accent_color": Color(0.14, 0.44, 0.86),
		"desc": "119 cm yuksek tavan • Genis kapi, tuzak 95x77 CPT 5"
	},
	"A321": {
		"id": "A321",
		"family": "AIRBUS",
		"name": "Airbus A321",
		"short_name": "A321",
		"width": 2.52,
		"depth": 5.50,
		"height": 1.19,
		"door_w": 1.82,
		"door_h": 1.19,
		"cpts": ["FWD", "AFT", "CPT5"],
		"cpt_limits": {"FWD": 5670, "AFT": 4536, "CPT5": 1497},
		"bays": {"FWD": ["13", "12", "11"], "AFT": ["43", "42", "41"], "CPT5": ["53", "52", "51"]},
		"cpt5_door_w": 0.95,
		"cpt5_door_h": 0.77,
		"tail_tip_risk": 1.35,
		"wall_color": Color(0.78, 0.83, 0.88),
		"rib_color": Color(0.19, 0.23, 0.29),
		"floor_color": Color(0.58, 0.63, 0.68),
		"fuselage_color": Color(0.96, 0.97, 0.99),
		"accent_color": Color(0.10, 0.36, 0.78),
		"desc": "Dev kapasite • Yogun turnaround, DGR ve No-Show baskisi"
	}
}

const BAG_SPECS := {
	"S": {
		"code": "S", "name": "Kabin Valiz", "w": 0.55, "d": 0.40, "h": 0.23, "mass": 9,
		"friction": 0.17, "bounce": 0.34, "shape": "suitcase", "soft": false,
		"badge": Color(0.22, 0.74, 0.97), "points": 45
	},
	"M": {
		"code": "M", "name": "Standart Valiz", "w": 0.68, "d": 0.46, "h": 0.28, "mass": 18,
		"friction": 0.19, "bounce": 0.24, "shape": "suitcase", "soft": false,
		"badge": Color(0.23, 0.51, 0.96), "points": 60
	},
	"L": {
		"code": "L", "name": "Buyuk Bavul", "w": 0.80, "d": 0.52, "h": 0.32, "mass": 26,
		"friction": 0.23, "bounce": 0.18, "shape": "suitcase", "soft": false,
		"badge": Color(0.39, 0.40, 0.95), "points": 75
	},
	"HEAVY": {
		"code": "H", "name": "HEAVY Bavul", "w": 0.78, "d": 0.50, "h": 0.34, "mass": 31,
		"friction": 0.28, "bounce": 0.12, "shape": "heavy", "soft": false,
		"color": Color(0.18, 0.20, 0.24), "badge": Color(1.0, 0.42, 0.0), "points": 95
	},
	"DUFFEL": {
		"code": "F", "name": "Spor Canta", "w": 0.64, "d": 0.36, "h": 0.28, "mass": 12,
		"friction": 0.50, "bounce": 0.10, "shape": "duffel", "soft": true,
		"color": Color(0.25, 0.55, 0.35), "badge": Color(0.20, 0.76, 0.42), "points": 55
	},
	"SACK": {
		"code": "C", "name": "Gevsek Cuval", "w": 0.66, "d": 0.46, "h": 0.31, "mass": 22,
		"friction": 0.46, "bounce": 0.08, "shape": "sack", "soft": true, "burst_speed": 5.3,
		"color": Color(0.90, 0.84, 0.73), "badge": Color(0.86, 0.76, 0.58), "points": 90
	},
	"PIPE": {
		"code": "U", "name": "Uzun Demir", "w": 2.05, "d": 0.18, "h": 0.18, "mass": 16,
		"friction": 0.22, "bounce": 0.28, "shape": "pipe", "soft": false,
		"color": Color(0.75, 0.80, 0.85), "badge": Color(0.58, 0.64, 0.72), "points": 110
	},
	"STROLLER": {
		"code": "B", "name": "Bebek Arabasi", "w": 0.74, "d": 0.50, "h": 0.42, "mass": 14,
		"friction": 0.035, "bounce": 0.22, "shape": "stroller", "soft": false, "rolling": true,
		"color": Color(0.05, 0.74, 0.84), "badge": Color(0.06, 0.78, 0.88), "points": 115
	},
	"DGR": {
		"code": "!", "name": "DGR Batarya", "w": 0.54, "d": 0.44, "h": 0.36, "mass": 14,
		"friction": 0.42, "bounce": 0.08, "shape": "dgr", "soft": false, "dgr": true,
		"color": Color(0.94, 0.86, 0.22), "badge": Color(0.94, 0.26, 0.26), "points": 140
	}
}

const SUITCASE_PALETTE := [
	Color(0.16, 0.46, 0.94), # Vibrant Cobalt
	Color(0.92, 0.29, 0.32), # Coral Red
	Color(0.97, 0.74, 0.10), # Golden Mustard
	Color(0.45, 0.68, 0.20), # Fresh Olive
	Color(0.96, 0.48, 0.14), # Tangerine
	Color(0.54, 0.34, 0.86)  # Toy Plum
]

const CAREER_MISSIONS := [
	{
		"id": 0,
		"code": "TK-104",
		"airport": "Bolgesel Meydan • Egitim Vardiyasi",
		"aircraft": "B737_700",
		"weather": "DAY",
		"duration": 150,
		"target_bags": 12,
		"has_noshow": false,
		"pool": ["M", "M", "S", "L", "DUFFEL", "HEAVY"],
		"special_hint": "Basik 86 cm tavan! Hizli savurup (Skim) BAY 13-11 arasi duvar or.",
		"reward": 180
	},
	{
		"id": 1,
		"code": "PC-412",
		"airport": "Tatil Charter • Kayak & Cuval Dalgasi",
		"aircraft": "A320",
		"weather": "DAY",
		"duration": 175,
		"target_bags": 16,
		"has_noshow": false,
		"pool": ["M", "L", "S", "SACK", "PIPE", "STROLLER", "HEAVY"],
		"special_hint": "119 cm ferah tavan! Uzun demiri Tap ile cevir, cuvali yavas at, arabayi 2xTik frenle.",
		"reward": 260
	},
	{
		"id": 2,
		"code": "TK-821",
		"airport": "Yagmurlu Hub • Kaygan Rampa",
		"aircraft": "B737_800",
		"weather": "RAIN",
		"duration": 180,
		"target_bags": 18,
		"has_noshow": true,
		"pool": ["M", "L", "HEAVY", "SACK", "PIPE", "DGR", "S"],
		"special_hint": "Yagmur zemini %35 kayganlastirir! DGR kutusunu kayisla ve No-Show valizi cikar.",
		"reward": 340
	},
	{
		"id": 3,
		"code": "LH-709",
		"airport": "Gece Vardiyasi • CPT 5 & DGR",
		"aircraft": "A319",
		"weather": "NIGHT",
		"duration": 185,
		"target_bags": 18,
		"has_noshow": true,
		"pool": ["M", "S", "L", "HEAVY", "DGR", "PIPE", "STROLLER", "SACK"],
		"special_hint": "Gece isiginda 5 cm lazer ve DGR parlar. FWD/AFT ve dar CPT 5 dengesini koru!",
		"reward": 420
	},
	{
		"id": 4,
		"code": "TK-1992",
		"airport": "Uluslararasi Hub • Yogun Turnaround",
		"aircraft": "A321",
		"weather": "DAY",
		"duration": 195,
		"target_bags": 22,
		"has_noshow": true,
		"pool": ["M", "L", "HEAVY", "SACK", "PIPE", "STROLLER", "DGR", "DUFFEL"],
		"special_hint": "Yuksek hacim! Tugla orgusu kombolari yap ve tum bolum aglarini eksiksiz kilitle.",
		"reward": 520
	},
	{
		"id": 5,
		"code": "XQ-900",
		"airport": "Firtinali Gece • Tail-Tipping Sinavi",
		"aircraft": "B737_900ER",
		"weather": "RAIN_NIGHT",
		"duration": 200,
		"target_bags": 22,
		"has_noshow": true,
		"pool": ["HEAVY", "L", "M", "SACK", "PIPE", "STROLLER", "DGR", "S"],
		"special_hint": "On ambar bosken arkaya yigma! Kuyruk oturma riskini FWD/AFT gecisiyle yonet.",
		"reward": 680
	}
]

const UPGRADES := {
	"gloves": {
		"name": "Kaymaz Ramp Eldiveni",
		"desc": "Heavy bavul menzilini ve islak kontrolu artirir (+%10 / +%18 / +%25)",
		"costs": [150, 320, 580]
	},
	"laser": {
		"name": "Lazer Nisangah",
		"desc": "Hold+Push parabolunu uzatir ve hedef asistini guclendirir",
		"costs": [160, 340, 600]
	},
	"belt": {
		"name": "Turbo Belt Loader",
		"desc": "Bant akis hizini artirir ve seri yukleme temposu kazandirir",
		"costs": [140, 300, 540]
	},
	"latch": {
		"name": "Hizli Ag Kilidi",
		"desc": "Section Net ve DGR kayis bonus puanlarini artirir",
		"costs": [150, 310, 560]
	}
}

var credits: int = 250
var unlocked_level: int = 1
var level_stars: Dictionary = {}
var endless_best: int = 0
var upgrades: Dictionary = {"gloves": 0, "laser": 0, "belt": 0, "latch": 0}
var sound_enabled: bool = true

func _ready() -> void:
	load_save()

func get_upgrade_level(key: String) -> int:
	return int(upgrades.get(key, 0))

func get_heavy_bonus() -> float:
	var lv := get_upgrade_level("gloves")
	return [1.0, 1.10, 1.18, 1.25][clampi(lv, 0, 3)]

func get_assist_deg() -> float:
	var lv := get_upgrade_level("laser")
	return [8.0, 10.5, 13.0, 15.5][clampi(lv, 0, 3)]

func get_belt_delay() -> float:
	var lv := get_upgrade_level("belt")
	return [0.22, 0.16, 0.11, 0.07][clampi(lv, 0, 3)]

func get_latch_bonus() -> int:
	var lv := get_upgrade_level("latch")
	return [100, 140, 185, 240][clampi(lv, 0, 3)]

func buy_upgrade(key: String) -> bool:
	var lv := get_upgrade_level(key)
	if lv >= 3:
		return false
	var cost: int = UPGRADES[key]["costs"][lv]
	if credits < cost:
		return false
	credits -= cost
	upgrades[key] = lv + 1
	save_game()
	return true

func record_mission_result(mission_id: int, stars: int, earned_credits: int) -> void:
	credits += earned_credits
	var prev := int(level_stars.get(str(mission_id), 0))
	if stars > prev:
		level_stars[str(mission_id)] = stars
	if stars >= 1 and mission_id + 1 >= unlocked_level:
		unlocked_level = mini(CAREER_MISSIONS.size(), mission_id + 2)
	save_game()

func record_endless(score: int, earned_credits: int) -> void:
	credits += earned_credits
	if score > endless_best:
		endless_best = score
	save_game()

func save_game() -> void:
	var data := {
		"credits": credits,
		"unlocked_level": unlocked_level,
		"level_stars": level_stars,
		"endless_best": endless_best,
		"upgrades": upgrades,
		"sound_enabled": sound_enabled
	}
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(data))
		f.close()

func load_save() -> void:
	if not FileAccess.file_exists(SAVE_PATH):
		return
	var f := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if not f:
		return
	var parsed = JSON.parse_string(f.get_as_text())
	f.close()
	if typeof(parsed) == TYPE_DICTIONARY:
		credits = int(parsed.get("credits", 250))
		unlocked_level = int(parsed.get("unlocked_level", 1))
		level_stars = parsed.get("level_stars", {})
		endless_best = int(parsed.get("endless_best", 0))
		var u = parsed.get("upgrades", {})
		if typeof(u) == TYPE_DICTIONARY:
			for k in upgrades.keys():
				upgrades[k] = int(u.get(k, 0))
		sound_enabled = bool(parsed.get("sound_enabled", true))
