extends Node

const SAMPLE_RATE := 22050
var _clips: Dictionary = {}
var _players: Array[AudioStreamPlayer] = []
var _next_player: int = 0

func _ready() -> void:
	for i in range(8):
		var p := AudioStreamPlayer.new()
		p.bus = "Master"
		add_child(p)
		_players.append(p)
	_build_all_clips()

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

func _make_wav(samples: PackedFloat32Array) -> AudioStreamWAV:
	var bytes := PackedByteArray()
	bytes.resize(samples.size() * 2)
	for i in range(samples.size()):
		var v := clampf(samples[i], -1.0, 1.0)
		var iv := int(round(v * 32767.0))
		bytes[i * 2] = iv & 0xFF
		bytes[i * 2 + 1] = (iv >> 8) & 0xFF
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = SAMPLE_RATE
	wav.stereo = false
	wav.data = bytes
	return wav

func _synth_tone(dur: float, f0: float, f1: float, wave: String = "sine", amp: float = 0.55, noise_mix: float = 0.0) -> AudioStreamWAV:
	var n := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(n)
	var phase := 0.0
	var rng := RandomNumberGenerator.new()
	rng.seed = int(f0 * 17.0 + dur * 1000.0)
	for i in range(n):
		var t := float(i) / float(max(1, n - 1))
		var freq := lerpf(f0, f1, t)
		phase += TAU * freq / float(SAMPLE_RATE)
		var s := 0.0
		match wave:
			"sine":
				s = sin(phase)
			"tri":
				s = absf(fmod(phase / PI, 2.0) - 1.0) * 2.0 - 1.0
			"square":
				s = 1.0 if sin(phase) >= 0.0 else -1.0
			"saw":
				s = fmod(phase / PI, 2.0) - 1.0
		if noise_mix > 0.0:
			s = lerpf(s, rng.randf_range(-1.0, 1.0), noise_mix)
		var env := (1.0 - t) * (1.0 - t)
		if t < 0.04:
			env *= t / 0.04
		out[i] = s * env * amp
	return _make_wav(out)

func _synth_chord(dur: float, freqs: Array, amp: float = 0.42) -> AudioStreamWAV:
	var n := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(n)
	for i in range(n):
		var t := float(i) / float(max(1, n - 1))
		var s := 0.0
		for idx in range(freqs.size()):
			var delay := float(idx) * 0.055
			var lt := t * dur - delay
			if lt > 0.0:
				var f: float = freqs[idx]
				var env := exp(-lt * 6.5)
				s += sin(TAU * f * lt) * env
		out[i] = clampf(s / float(max(1, freqs.size())) * amp * 1.4, -1.0, 1.0)
	return _make_wav(out)

func _build_all_clips() -> void:
	_clips["ui_tap"] = _synth_tone(0.055, 640.0, 920.0, "sine", 0.35)
	_clips["rotate"] = _synth_tone(0.075, 480.0, 860.0, "tri", 0.45)
	_clips["flick"] = _synth_tone(0.13, 240.0, 620.0, "sine", 0.40, 0.38)
	_clips["thud_light"] = _synth_tone(0.11, 165.0, 58.0, "tri", 0.55, 0.25)
	_clips["thud_heavy"] = _synth_tone(0.20, 105.0, 34.0, "tri", 0.78, 0.32)
	_clips["clang"] = _synth_tone(0.26, 980.0, 590.0, "square", 0.38, 0.15)
	_clips["rip"] = _synth_tone(0.30, 310.0, 85.0, "saw", 0.48, 0.65)
	_clips["pop"] = _synth_tone(0.085, 580.0, 1180.0, "sine", 0.50)
	_clips["lock"] = _synth_chord(0.18, [520.0, 880.0, 1175.0], 0.55)
	_clips["interlock"] = _synth_chord(0.30, [523.25, 659.25, 783.99, 1046.5], 0.58)
	_clips["warn"] = _synth_tone(0.20, 390.0, 260.0, "saw", 0.42)
	_clips["fanfare"] = _synth_chord(0.65, [523.25, 659.25, 783.99, 1046.5, 1318.5], 0.65)
