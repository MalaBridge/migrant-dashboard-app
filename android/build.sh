#!/usr/bin/env bash
# Builds android/build/MalaBridge-<version>.apk without Gradle.
# Needs: JDK 17+, and an Android SDK with build-tools;34.0.0 and platforms;android-34.
#   ANDROID_HOME=/path/to/sdk ./android/build.sh
# Optional: R8_JAR=/path/to/r8.jar (com.android.tools:r8 from Google Maven) to use a newer D8.
# The D8 bundled in build-tools 34 crashes on classes built by recent JDKs.
# Signing: uses android/release.keystore (created on first run, git-ignored) and the
# password in KEYSTORE_PASS (never stored in the repo).
# Keep that file: updates must be signed with the same key. In CI, pass the
# keystore via KEYSTORE_B64 + KEYSTORE_PASS.
set -euo pipefail
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:?set ANDROID_HOME to your Android SDK}"
BT="$SDK/build-tools/34.0.0"; PLAT="$SDK/platforms/android-34/android.jar"
VERSION=$(grep -oP "const VERSION = '\K[^']+" ../js/app.js)
IFS=. read -r MA MI PA <<< "$VERSION"; CODE=$((MA * 10000 + MI * 100 + PA))
OUT=build; rm -rf "$OUT"; mkdir -p "$OUT/assets/www" "$OUT/classes" "$OUT/gen"

# 1. web app → assets/www (no service worker or web manifest needed inside the APK)
cp -r ../css ../js ../icons "$OUT/assets/www/"
sed 's#<script type="module" src="js/app.js"></script>#<script>window.MALABRIDGE_APK=true</script>\n<script type="module" src="js/app.js"></script>#; /rel="manifest"/d' ../index.html > "$OUT/assets/www/index.html"

# 2. resources + manifest
"$BT/aapt2" compile --dir res -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$PLAT" --manifest AndroidManifest.xml -A "$OUT/assets" \
  --java "$OUT/gen" --min-sdk-version 24 --target-sdk-version 34 \
  --version-code "$CODE" --version-name "$VERSION" "$OUT/res.zip"

# 3. Java → dex
mkdir -p "$OUT/src/app/malabridge"
sed "s/\"dev\"/\"$VERSION\"/" src/app/malabridge/BuildInfo.java > "$OUT/src/app/malabridge/BuildInfo.java"
javac -nowarn -Xlint:-options --release 8 -classpath "$PLAT" -d "$OUT/classes" $(find src "$OUT/gen" "$OUT/src" -name '*.java' ! -path 'src/app/malabridge/BuildInfo.java')
D8=("$BT/d8"); [[ -n "${R8_JAR:-}" ]] && D8=(java -cp "$R8_JAR" com.android.tools.r8.D8)
"${D8[@]}" --release --min-api 24 --lib "$PLAT" --output "$OUT" $(find "$OUT/classes" -name '*.class')
cp "$OUT/base.apk" "$OUT/unaligned.apk"
(cd "$OUT" && zip -q unaligned.apk classes.dex)
"$BT/zipalign" -p -f 4 "$OUT/unaligned.apk" "$OUT/aligned.apk"

# 4. sign
KS=release.keystore
if [[ -n "${KEYSTORE_B64:-}" ]]; then echo "$KEYSTORE_B64" | base64 -d > "$KS"; fi
PASS="${KEYSTORE_PASS:?set KEYSTORE_PASS to the keystore password (choose one on the first build)}"
if [[ ! -f "$KS" ]]; then
  keytool -genkeypair -keystore "$KS" -alias malabridge -keyalg RSA -keysize 4096 -validity 10000 \
    -storepass "$PASS" -keypass "$PASS" -dname "CN=MalaBridge" 2>/dev/null
  echo "Created $KS. Back it up: future updates must be signed with it."
fi
"$BT/apksigner" sign --ks "$KS" --ks-key-alias malabridge --ks-pass "pass:$PASS" --key-pass "pass:$PASS" \
  --out "$OUT/MalaBridge-$VERSION.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify --print-certs "$OUT/MalaBridge-$VERSION.apk" | head -2
echo "Built android/$OUT/MalaBridge-$VERSION.apk"
