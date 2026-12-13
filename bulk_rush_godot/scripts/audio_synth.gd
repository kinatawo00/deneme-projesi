extends Node

const CLIP_NAMES := [
	"ui_tap", "rotate", "flick", "thud_light", "thud_heavy",
	"clang", "rip", "pop", "lock", "interlock", "warn", "fanfare"
]

var _clips: Dictionary = {}
var _players: Array[AudioStreamPlayer] = []
var _next_player: int = 0

func _ready() -> void:
	for i in range(8):
		var p := AudioStreamPlayer.new()
		p.bus = "Master"
		add_child(p)
		_players.append(p)
	for cname in CLIP_NAMES:
		var path := "res://assets/sfx/%s.wav" % cname
		if ResourceLoader.exists(path):
			_clips[cname] = load(path)

func play(clip_name: String, vol_db: float = -4.0, pitch: float = 1.0) -> void:
	if not GameData.sound_enabled:
		return
	if not _clips.has(clip_name):
		return
	var p := _players[_next_player]
	_next_player = (_next_player + 1) % _players.size()
	p.stream = _clips[clip_name]
	p.volume_db = vol_db
	p.pitch_scale = pitch
	p.play()
