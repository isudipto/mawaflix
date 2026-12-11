#!/usr/bin/env bash
# Downloads the Android emulator, an Android 12 system image and adb,
# so the APK can be started here and its crash log read.
set -e
mkdir -p "$TEMP/apkbuild"
cd "$TEMP/apkbuild"

echo "== platform-tools (adb)"
if [ ! -f sdk/platform-tools/adb.exe ]; then
  curl -sL -o platform-tools.zip "https://dl.google.com/android/repository/platform-tools-latest-windows.zip"
  unzip -q -o platform-tools.zip -d sdk
fi
ls sdk/platform-tools/adb.exe

echo "== emulator"
if [ ! -f sdk/emulator/emulator/emulator.exe ]; then
  curl -sL -o emulator.zip "https://dl.google.com/android/repository/emulator-windows_x64-17110731.zip"
  mkdir -p sdk/emulator
  unzip -q -o emulator.zip -d sdk/emulator
fi
ls sdk/emulator/emulator/emulator.exe

echo "== system image android-32"
IMG=sdk/system-images/android-32/google_apis/x86_64
if [ ! -f "$IMG/system.img" ]; then
  curl -sL -o sysimg32.zip "https://dl.google.com/android/repository/sys-img/google_apis/x86_64-32_r08.zip"
  mkdir -p sdk/system-images/android-32/google_apis
  unzip -q -o sysimg32.zip -d sdk/system-images/android-32/google_apis
fi
ls "$IMG/system.img"

echo "== done"
