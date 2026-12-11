#!/usr/bin/env bash
# Downloads the Java and Android build tools that the APK build needs.
# Everything goes to $TEMP/apkbuild. Nothing is installed on the system.
set -e
mkdir -p "$TEMP/apkbuild"
cd "$TEMP/apkbuild"

echo "== JDK"
if [ ! -d jdk/home ]; then
  [ -f jdk.zip ] || curl -sL -o jdk.zip "https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jdk/hotspot/normal/eclipse?project=jdk"
  mkdir -p jdk
  unzip -q -o jdk.zip -d jdk
  mv jdk/jdk-* jdk/home 2>/dev/null || true
fi
"$TEMP/apkbuild/jdk/home/bin/java.exe" -version

echo "== platform"
if [ ! -f sdk/platforms/android-35/android.jar ]; then
  rm -rf plat-tmp
  mkdir -p plat-tmp sdk/platforms
  curl -sL -o platform.zip "https://dl.google.com/android/repository/platform-35_r02.zip"
  unzip -q -o platform.zip -d plat-tmp
  SRC=$(dirname "$(find plat-tmp -name android.jar | head -1)")
  mv "$SRC" sdk/platforms/android-35
fi
ls -l sdk/platforms/android-35/android.jar

echo "== build-tools"
BT=sdk/build-tools/36.0.0
if [ ! -f "$BT/aapt2.exe" ]; then
  rm -rf bt-tmp
  mkdir -p bt-tmp sdk/build-tools
  curl -sL -o buildtools.zip "https://dl.google.com/android/repository/build-tools_r36_windows.zip"
  unzip -q -o buildtools.zip -d bt-tmp
  SRC=$(dirname "$(find bt-tmp -name aapt2.exe | head -1)")
  mv "$SRC" "$BT"
fi
ls "$BT/aapt2.exe" "$BT/d8.bat" "$BT/apksigner.bat" "$BT/zipalign.exe"

echo "== done"
