#!/usr/bin/env bash
# Creates a test phone (Android 12) and starts it headless, so the APK can be
# started here and its crash log read. Nothing is installed on the system.
set -e
ROOT="$TEMP/apkbuild"
SDK="$ROOT/sdk"
export ANDROID_SDK_ROOT="$(cygpath -w "$SDK")"
export ANDROID_HOME="$ANDROID_SDK_ROOT"
export ANDROID_AVD_HOME="$HOME/.android/avd"

AVD="$ANDROID_AVD_HOME/mawaflix.avd"
mkdir -p "$AVD"

cat > "$ANDROID_AVD_HOME/mawaflix.ini" <<EOF
avd.ini.encoding=UTF-8
path=$(cygpath -w "$AVD")
path.rel=avd/mawaflix.avd
target=android-32
EOF

cat > "$AVD/config.ini" <<'EOF'
AvdId=mawaflix
avd.ini.displayname=MawaFlix Test
abi.type=x86_64
hw.cpu.arch=x86_64
image.sysdir.1=system-images\android-32\google_apis\x86_64\
tag.id=google_apis
tag.display=Google APIs
hw.lcd.density=420
hw.lcd.width=1080
hw.lcd.height=1920
hw.ramSize=2048
vm.heapSize=256
disk.dataPartition.size=4G
hw.gpu.enabled=yes
hw.gpu.mode=swiftshader_indirect
hw.keyboard=yes
hw.audioInput=none
EOF

echo "== starting emulator (headless)"
exec "$SDK/emulator/emulator/emulator.exe" -avd mawaflix -no-window -no-audio \
  -no-boot-anim -no-snapshot -gpu swiftshader_indirect -netdelay none -netspeed full
