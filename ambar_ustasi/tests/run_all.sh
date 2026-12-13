#!/bin/sh
# Her uçuşu test botuyla başsız (headless) oynatır; betik hatası olursa ya da
# uçuş sonuçlanmazsa başarısız döner. Kullanım: sh tests/run_all.sh [godot_komutu]
GODOT=${1:-godot4}
cd "$(dirname "$0")/.." || exit 1
"$GODOT" --headless --path . --import >/dev/null 2>&1
fail=0
for f in u1 u2 u3 u4; do
	out=$(timeout 180 "$GODOT" --headless --path . -- --scene=game --flight=$f --autoplay --quit_on_result 2>&1)
	if echo "$out" | grep -q "SCRIPT ERROR"; then
		echo "$f: BETİK HATASI"; echo "$out" | grep -A1 "SCRIPT ERROR" | head -6; fail=1
	elif ! echo "$out" | grep -q "^SONUC"; then
		echo "$f: sonuç yok (zaman aşımı)"; fail=1
	else
		echo "$f: $(echo "$out" | grep '^SONUC' | cut -c1-160)"
	fi
done
# Kuyruğa oturma kuralı: her şey arka ambara yüklenirse uçuş başarısız olmalı
out=$(timeout 180 "$GODOT" --headless --path . -- --scene=game --flight=u3 --autoplay --bot_aft --quit_on_result 2>&1)
if echo "$out" | grep -q "kuyruğa oturdu"; then echo "kuyruğa oturma: OK"; else echo "kuyruğa oturma: BEKLENEN BAŞARISIZLIK OLMADI"; fail=1; fi
exit $fail
