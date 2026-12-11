#!/usr/bin/env bash
# Builds a signed MawaFlix APK with the Android build tools.
# Run android/build-tools-setup.sh once before this script.
set -e

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$TEMP/apkbuild"
JDK="$ROOT/jdk/home"
BT="$ROOT/sdk/build-tools/36.0.0"
AJAR="$ROOT/sdk/platforms/android-35/android.jar"
BUILD="$TEMP/mawaflix-apk"

export JAVA_HOME="$(cygpath -w "$JDK")"
export PATH="$JDK/bin:$PATH"
W() { cygpath -w "$1"; }

[ -f "$BT/aapt2.exe" ] || { echo "Run android/build-tools-setup.sh first."; exit 1; }
[ -f "$AJAR" ] || { echo "android.jar missing. Run android/build-tools-setup.sh."; exit 1; }

rm -rf "$BUILD"
mkdir -p "$BUILD/res" "$BUILD/classes" "$BUILD/dex"
cd "$HERE/app"

echo "== icon"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$(W "$HERE/make-icon.ps1")" || true

echo "== resources"
"$BT/aapt2.exe" compile --dir "$(W res)" -o "$(W "$BUILD/res.zip")"
"$BT/aapt2.exe" link \
  -o "$(W "$BUILD/base.apk")" \
  -I "$(W "$AJAR")" \
  --manifest "$(W AndroidManifest.xml)" \
  -R "$(W "$BUILD/res.zip")" \
  --auto-add-overlay

echo "== java"
"$JDK/bin/javac.exe" -source 8 -target 8 -nowarn \
  -bootclasspath "$(W "$AJAR")" -classpath "$(W "$AJAR")" \
  -d "$(W "$BUILD/classes")" "$(W MainActivity.java)"

echo "== dex"
# Every compiled class must go in, including helpers like MainActivity$1.
# Missing them makes Android crash with NoClassDefFoundError.
"$JDK/bin/jar.exe" cf "$(W "$BUILD/classes.jar")" -C "$(W "$BUILD/classes")" .
"$BT/d8.bat" --lib "$(W "$AJAR")" --min-api 21 \
  --output "$(W "$BUILD/dex")" "$(W "$BUILD/classes.jar")"

cp "$BUILD/base.apk" "$BUILD/app.apk"
"$JDK/bin/jar.exe" uf "$(W "$BUILD/app.apk")" -C "$(W "$BUILD/dex")" classes.dex

echo "== align and sign"
"$BT/zipalign.exe" -f -p 4 "$(W "$BUILD/app.apk")" "$(W "$BUILD/aligned.apk")"

# One key for every build, kept outside the project. A new key would make
# Android refuse to update the installed app. Do not delete this file.
KEYSTORE="$HOME/.mawaflix/mawaflix.keystore"
mkdir -p "$HOME/.mawaflix"
if [ ! -f "$KEYSTORE" ]; then
  echo "== new signing key: $KEYSTORE"
  "$JDK/bin/keytool.exe" -genkeypair -v \
    -keystore "$(W "$KEYSTORE")" \
    -storepass mawaflix -keypass mawaflix \
    -alias mawaflix -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=MawaFlix, O=MawaFlix, C=BD"
fi

"$BT/apksigner.bat" sign \
  --ks "$(W "$KEYSTORE")" \
  --ks-pass pass:mawaflix --key-pass pass:mawaflix \
  --ks-key-alias mawaflix \
  --out "$(W "$HERE/mawaflix.apk")" \
  "$(W "$BUILD/aligned.apk")"

"$BT/apksigner.bat" verify --print-certs "$(W "$HERE/mawaflix.apk")" | head -3
ls -lh "$HERE/mawaflix.apk"

cp "$HERE/mawaflix.apk" "$HERE/../mawaflix.apk"

# The app reads this file to find a newer version. Commit it with the APK.
CODE=$(sed -n 's/.*android:versionCode="\([0-9]*\)".*/\1/p' AndroidManifest.xml | head -1)
NAME=$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' AndroidManifest.xml | head -1)
NOTES="${NOTES:-New version of MawaFlix.}"
cat > "$HERE/../version.json" <<EOF
{
  "versionCode": $CODE,
  "versionName": "$NAME",
  "apk": "mawaflix.apk",
  "notes": "$NOTES"
}
EOF
cat "$HERE/../version.json"
echo "== APK ready: android/mawaflix.apk (copied to mawaflix.apk)"
