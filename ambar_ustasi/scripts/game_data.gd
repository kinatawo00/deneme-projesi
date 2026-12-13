class_name GameData
extends RefCounted
## Oyunun sabit verileri: uçaklar, bagaj kataloğu ve uçuşlar.
##
## Ölçüler metre ve kilogramdır. Uçak ölçüleri yaklaşık değerlerdir ve
## resmî Airbus / Boeing belgeleriyle doğrulanmalıdır (bkz. tasarım dokümanı, Bölüm 4).
## Konumlar (x) uçağın burnundan arkaya doğru metre cinsindendir.

const PX_PER_M := 150.0

const AIRCRAFT := {
	"b738": {
		"name": "Boeing 737-800",
		"length": 39.5,
		"lemac": 16.3,        # Ortalama aerodinamik veterin ön kenarı (yaklaşık)
		"mac": 3.96,          # MAC uzunluğu (yaklaşık)
		"base_weight": 62000.0,
		"wing_x": 14.5,
		"tail_tip_kg": 260.0,
		"holds": [
			{"id": "fwd", "name": "Ön ambar", "x0": 7.0, "x1": 14.0, "h": 1.15,
				"nets": [10.5], "door_x": 8.2, "door_w": 1.22, "door_h": 0.89, "heated": false},
			{"id": "aft", "name": "Arka ambar", "x0": 20.5, "x1": 30.0, "h": 1.15,
				"nets": [23.7, 26.9], "door_x": 21.6, "door_w": 1.22, "door_h": 0.84, "heated": true},
		],
	},
	"a320": {
		"name": "Airbus A320",
		"length": 37.6,
		"lemac": 17.8,
		"mac": 4.19,
		"base_weight": 60000.0,
		"wing_x": 16.0,
		"tail_tip_kg": 280.0,
		"holds": [
			{"id": "c1", "name": "1. bölme (ön)", "x0": 8.0, "x1": 13.0, "h": 1.24,
				"nets": [10.5], "door_x": 9.0, "door_w": 1.82, "door_h": 1.24, "heated": false},
			{"id": "c34", "name": "3-4. bölme (arka)", "x0": 21.0, "x1": 27.5, "h": 1.24,
				"nets": [24.25], "door_x": 22.0, "door_w": 1.82, "door_h": 1.24, "heated": false},
			{"id": "c5", "name": "5. bölme (bulk)", "x0": 27.65, "x1": 29.9, "h": 1.05,
				"nets": [], "door_x": 28.1, "door_w": 0.95, "door_h": 0.77, "heated": true},
		],
	},
}

## Bagaj kataloğu. L ve H: yandan görünüşteki boy ve yükseklik (m).
## shape: box, round (yumuşak köşeli), sack (çuval), circle.
## crush: üstüne binebilecek en fazla yük (kg). tags: HEAVY, KIRILIR, UP (bu taraf üste),
## AVIH (canlı hayvan), DG (tehlikeli madde: yüklenmez, reddedilir).
const BAGS := {
	"kucuk_bavul": {"name": "Küçük bavul", "L": 0.55, "H": 0.22, "w": [6, 10], "fr": 0.5, "crush": 60, "shape": "box", "color": Color(0.22, 0.47, 0.78), "tags": []},
	"orta_bavul": {"name": "Orta bavul", "L": 0.68, "H": 0.27, "w": [15, 20], "fr": 0.5, "crush": 80, "shape": "box", "color": Color(0.16, 0.6, 0.6), "tags": []},
	"buyuk_bavul": {"name": "Büyük bavul", "L": 0.78, "H": 0.30, "w": [20, 23], "fr": 0.5, "crush": 90, "shape": "box", "color": Color(0.62, 0.2, 0.22), "tags": []},
	"agir_bavul": {"name": "Ağır bavul", "L": 0.80, "H": 0.32, "w": [24, 32], "fr": 0.55, "crush": 100, "shape": "box", "color": Color(0.3, 0.3, 0.34), "tags": ["HEAVY"]},
	"spor_canta": {"name": "Spor çantası", "L": 0.70, "H": 0.33, "w": [8, 18], "fr": 0.9, "crush": 15, "shape": "round", "color": Color(0.25, 0.55, 0.3), "tags": []},
	"sirt_cantasi": {"name": "Sırt çantası", "L": 0.50, "H": 0.25, "w": [5, 12], "fr": 0.9, "crush": 10, "shape": "round", "color": Color(0.85, 0.55, 0.15), "tags": []},
	"koli": {"name": "Karton koli", "L": 0.50, "H": 0.40, "w": [10, 25], "fr": 0.7, "crush": 25, "shape": "box", "color": Color(0.7, 0.53, 0.33), "tags": []},
	"kayak": {"name": "Kayak takımı", "L": 1.90, "H": 0.20, "w": [8, 15], "fr": 0.35, "crush": 40, "shape": "box", "color": Color(0.9, 0.78, 0.2), "tags": []},
	"golf": {"name": "Golf çantası", "L": 1.25, "H": 0.38, "w": [12, 20], "fr": 0.6, "crush": 30, "shape": "round", "color": Color(0.2, 0.35, 0.25), "tags": []},
	"bisiklet": {"name": "Bisiklet kutusu", "L": 1.40, "H": 0.25, "w": [15, 25], "fr": 0.6, "crush": 20, "shape": "box", "color": Color(0.78, 0.66, 0.5), "tags": []},
	"gitar": {"name": "Gitar", "L": 1.10, "H": 0.15, "w": [5, 8], "fr": 0.5, "crush": 5, "shape": "round", "color": Color(0.1, 0.1, 0.12), "tags": ["KIRILIR"]},
	"kedi_kafesi": {"name": "Kedi kafesi", "L": 0.70, "H": 0.50, "w": [8, 12], "fr": 0.6, "crush": 999, "shape": "box", "color": Color(0.88, 0.88, 0.9), "tags": ["AVIH"]},
	"cuval": {"name": "Çuval fındık", "L": 0.80, "H": 0.30, "w": [25, 32], "fr": 1.0, "crush": 200, "shape": "sack", "color": Color(0.72, 0.62, 0.4), "tags": []},
	"boru": {"name": "Demir boru", "L": 2.50, "H": 0.08, "w": [15, 20], "fr": 0.12, "crush": 500, "shape": "box", "color": Color(0.55, 0.58, 0.62), "tags": []},
	"teneke": {"name": "Zeytinyağı tenekesi", "L": 0.24, "H": 0.35, "w": [16, 19], "fr": 0.4, "crush": 60, "shape": "box", "color": Color(0.85, 0.75, 0.3), "tags": ["UP"]},
	"bohca": {"name": "Bohça", "L": 0.60, "H": 0.38, "w": [8, 20], "fr": 1.0, "crush": 30, "shape": "sack", "color": Color(0.75, 0.3, 0.45), "tags": []},
	"koy_kolisi": {"name": "Köy kolisi", "L": 0.50, "H": 0.40, "w": [15, 25], "fr": 0.7, "crush": 18, "shape": "box", "color": Color(0.6, 0.45, 0.28), "tags": []},
	"davul": {"name": "Davul kılıfı", "L": 0.60, "H": 0.60, "w": [10, 15], "fr": 0.5, "crush": 40, "shape": "circle", "color": Color(0.35, 0.2, 0.45), "tags": []},
	"scooter": {"name": "Elektrikli scooter", "L": 1.00, "H": 0.45, "w": [12, 15], "fr": 0.6, "crush": 50, "shape": "box", "color": Color(0.15, 0.15, 0.15), "tags": ["DG"]},
}

const SUITCASES := ["kucuk_bavul", "orta_bavul", "buyuk_bavul", "agir_bavul"]

## Uçuşlar. ideal_fwd: bagaj ağırlığının ön ambara gitmesi gereken payı (LIR).
## tol: kabul edilen CG aralığının, tüm bagaj önde / tüm bagaj arkada açıklığına oranı.
const FLIGHTS := [
	{"id": "u1", "title": "Uçuş 1 · Eğitim", "airport": "Dalaman", "dest": "İstanbul", "aircraft": "b738",
		"dep": "09:40", "game_minutes": 30, "spawn": 4.5, "target_mac": 21.0, "ideal_fwd": 0.45, "tol": 0.35,
		"pax": "Kabin dengeli: 162 yolcu.", "tutorial": true, "event": false,
		"bags": {"orta_bavul": 6, "buyuk_bavul": 5, "kucuk_bavul": 4, "spor_canta": 2, "sirt_cantasi": 2}},
	{"id": "u2", "title": "Uçuş 2 · Yaz sezonu", "airport": "Antalya", "dest": "İstanbul", "aircraft": "a320",
		"dep": "13:15", "game_minutes": 25, "spawn": 4.0, "target_mac": 26.0, "ideal_fwd": 0.6, "tol": 0.3,
		"pax": "Arka kabin dolu, ön kabin yarı boş: ağırlıkları öne yükle.", "tutorial": false, "event": true,
		"bags": {"orta_bavul": 7, "buyuk_bavul": 6, "agir_bavul": 3, "kucuk_bavul": 3, "golf": 1, "gitar": 1, "spor_canta": 2, "kedi_kafesi": 1}},
	{"id": "u3", "title": "Uçuş 3 · Kış", "airport": "Erzurum", "dest": "İstanbul", "aircraft": "b738",
		"dep": "07:05", "game_minutes": 25, "spawn": 3.8, "target_mac": 19.0, "ideal_fwd": 0.35, "tol": 0.27,
		"pax": "Ön kabin dolu: ağırlığın çoğu arkaya.", "tutorial": false, "event": true,
		"bags": {"orta_bavul": 6, "buyuk_bavul": 4, "agir_bavul": 3, "kayak": 3, "cuval": 1, "boru": 1, "koli": 2, "koy_kolisi": 2, "kedi_kafesi": 1, "bohca": 1}},
	{"id": "u4", "title": "Uçuş 4 · Aktarma", "airport": "İstanbul", "dest": "Antalya", "aircraft": "a320",
		"dep": "18:50", "game_minutes": 25, "spawn": 3.4, "target_mac": 24.0, "ideal_fwd": 0.5, "tol": 0.24,
		"pax": "Kabin dengeli, bagaj çok. Şüpheli eşyaya dikkat.", "tutorial": false, "event": true,
		"bags": {"orta_bavul": 7, "buyuk_bavul": 5, "agir_bavul": 3, "kucuk_bavul": 3, "teneke": 2, "bisiklet": 1, "davul": 1, "bohca": 1, "koy_kolisi": 2, "scooter": 1, "sirt_cantasi": 2}},
]


static func hold_rect_px(hold: Dictionary) -> Rect2:
	## Ambarın iç alanı (dünya pikseli). Taban y = 0, tavan y = -h.
	var x0: float = hold.x0 * PX_PER_M
	var w: float = (hold.x1 - hold.x0) * PX_PER_M
	var h: float = hold.h * PX_PER_M
	return Rect2(x0, -h, w, h)


static func flight_by_id(id: String) -> Dictionary:
	for f in FLIGHTS:
		if f.id == id:
			return f
	return FLIGHTS[0]
