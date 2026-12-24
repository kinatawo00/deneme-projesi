#!/usr/bin/env bash
# HIGHer APK: ikon → kaynak → java → dex → hizala → imzala → doğrula
# Gerekenler: JDK 11+, Android build-tools 34 ve android.jar (API 34)
#   BUILD_TOOLS=/yol/build-tools/34.0.0 ANDROID_JAR=/yol/platforms/android-34/android.jar android/build_apk.sh
set -euo pipefail
cd "$(dirname "$0")/.."
BT="${BUILD_TOOLS:-${ANDROID_HOME:-/opt/android-sdk}/build-tools/34.0.0}"
JAR="${ANDROID_JAR:-${ANDROID_HOME:-/opt/android-sdk}/platforms/android-34/android.jar}"
[ -x "$BT/aapt2" ] || { echo "aapt2 bulunamadı: $BT (BUILD_TOOLS ayarla)"; exit 1; }
[ -f "$JAR" ] || { echo "android.jar bulunamadı: $JAR (ANDROID_JAR ayarla)"; exit 1; }
B=android/build; OUT="${1:-HIGHer.apk}"; rm -rf "$B"; mkdir -p "$B/gen" "$B/cls" "$B/res"

[ "${SKIP_ICONS:-0}" = 1 ] || python3 tools/make_icons.py
"$BT/aapt2" compile --dir android/res -o "$B/res/resources.zip"
"$BT/aapt2" link -I "$JAR" --manifest android/AndroidManifest.xml -A www --java "$B/gen" -o "$B/unsigned.apk" "$B/res/resources.zip"
# -parameters: JDK 21 adsız parametre yazınca build-tools 34'ün d8'i çöküyor
javac -nowarn -Xlint:-options -parameters --release 8 -classpath "$JAR" -d "$B/cls" "$B"/gen/com/irtifa/game/R.java android/src/com/irtifa/game/*.java
"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$B" $(find "$B/cls" -name '*.class')
(cd "$B" && python3 -c "import zipfile; z=zipfile.ZipFile('unsigned.apk','a',zipfile.ZIP_DEFLATED); z.write('classes.dex'); z.close()")
"$BT/zipalign" -f -p 4 "$B/unsigned.apk" "$B/aligned.apk"

# Anahtar depoya girmez. Güncelleme yayınlamak için aynı dosyayı sakla ya da KEYSTORE ile göster.
KS="${KEYSTORE:-android/higher.keystore}"; KP="${KEYSTORE_PASS:-higher-yerel}"
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -storepass "$KP" -keypass "$KP" -alias higher -keyalg RSA -keysize 2048 -validity 10950 -dname "CN=HIGHer" >/dev/null 2>&1
"$BT/apksigner" sign --ks "$KS" --ks-pass "pass:$KP" --ks-key-alias higher --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --out "$OUT" "$B/aligned.apk"
rm -f "$OUT.idsig"
"$BT/apksigner" verify --verbose "$OUT" | grep -E "^Verifies|v2 scheme|v3 scheme"
"$BT/aapt2" dump badging "$OUT" | grep -E "^package|application-label:|application: |sdkVersion|targetSdk"
ls -lh "$OUT"
