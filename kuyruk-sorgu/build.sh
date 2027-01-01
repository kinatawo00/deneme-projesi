#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
ANDROID_SDK="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="${ANDROID_SDK}/build-tools/35.0.0"
PLATFORM_JAR="${ANDROID_SDK}/platforms/android-35/android.jar"

BUILD_DIR="${PROJECT_DIR}/build"
GEN_DIR="${BUILD_DIR}/gen"
OBJ_DIR="${BUILD_DIR}/obj"
RES_FLAT="${BUILD_DIR}/res_flat"
DEX_DIR="${BUILD_DIR}/dex"
KEYSTORE="${PROJECT_DIR}/kuyruksorgu-release.jks"
OUT_APK="${PROJECT_DIR}/KuyrukSorgu.apk"

rm -rf "${BUILD_DIR}"
mkdir -p "${GEN_DIR}" "${OBJ_DIR}" "${RES_FLAT}" "${DEX_DIR}"

echo "[1/7] Compiling resources with aapt2..."
"${BUILD_TOOLS}/aapt2" compile --dir "${PROJECT_DIR}/res" -o "${RES_FLAT}/resources.zip"

echo "[2/7] Linking resources & packaging assets..."
"${BUILD_TOOLS}/aapt2" link \
  -I "${PLATFORM_JAR}" \
  --manifest "${PROJECT_DIR}/AndroidManifest.xml" \
  -A "${PROJECT_DIR}/assets" \
  --java "${GEN_DIR}" \
  --min-sdk-version 24 \
  --target-sdk-version 35 \
  --version-code 2 \
  --version-name "1.0.1" \
  -o "${BUILD_DIR}/unsigned.apk" \
  "${RES_FLAT}/resources.zip"

echo "[3/7] Compiling Java sources..."
find "${PROJECT_DIR}/src" "${GEN_DIR}" -name "*.java" > "${BUILD_DIR}/sources.txt"
javac \
  --release 11 \
  -classpath "${PLATFORM_JAR}" \
  -d "${OBJ_DIR}" \
  @"${BUILD_DIR}/sources.txt"

echo "[4/7] Converting bytecode to DEX with d8..."
CLASS_FILES=()
while IFS= read -r -d '' f; do
  CLASS_FILES+=("$f")
done < <(find "${OBJ_DIR}" -name "*.class" -print0)

"${BUILD_TOOLS}/d8" \
  --release \
  --min-api 24 \
  --lib "${PLATFORM_JAR}" \
  --output "${DEX_DIR}" \
  "${CLASS_FILES[@]}"

echo "[5/7] Adding classes.dex to APK..."
cp "${BUILD_DIR}/unsigned.apk" "${BUILD_DIR}/with_dex.apk"
(cd "${DEX_DIR}" && zip -q -u "${BUILD_DIR}/with_dex.apk" classes.dex)

echo "[6/7] Aligning APK with zipalign..."
"${BUILD_TOOLS}/zipalign" -p -f 4 "${BUILD_DIR}/with_dex.apk" "${BUILD_DIR}/aligned.apk"

echo "[7/7] Signing APK (v1 + v2 + v3)..."
if [ ! -f "${KEYSTORE}" ]; then
  keytool -genkeypair -v \
    -keystore "${KEYSTORE}" \
    -storepass kuyruksorgu2026 \
    -keypass kuyruksorgu2026 \
    -alias kuyruksorgu \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=Kuyruk Sorgu, OU=Aviation Ops, O=KuyrukSorgu, C=TR" >/dev/null 2>&1
fi

"${BUILD_TOOLS}/apksigner" sign \
  --ks "${KEYSTORE}" \
  --ks-key-alias kuyruksorgu \
  --ks-pass pass:kuyruksorgu2026 \
  --key-pass pass:kuyruksorgu2026 \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "${OUT_APK}" \
  "${BUILD_DIR}/aligned.apk"

echo "[VERIFY] Running apksigner verify..."
"${BUILD_TOOLS}/apksigner" verify --verbose --print-certs "${OUT_APK}"

echo "[DONE] Built APK: ${OUT_APK} ($(du -h "${OUT_APK}" | cut -f1))"
