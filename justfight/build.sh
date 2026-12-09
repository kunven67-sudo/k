#!/bin/bash
# Builds JUST FIGHT. Needs: apt install aapt dalvik-exchange zipalign apksigner ; node (dev/build.mjs makes assets/)
# KEYSTORE = signing key (same key every build or updates break). Password "justfight".
set -e
cd "$(dirname "$0")"
JAR="${ANDROID_JAR:-$HOME/.cache/spotter/android-30.jar}"
if [ ! -f "$JAR" ]; then mkdir -p "$(dirname "$JAR")"; curl -sL -o "$JAR" https://raw.githubusercontent.com/Sable/android-platforms/master/android-30/android.jar; fi
rm -rf build && mkdir -p build/gen build/cls
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I $JAR
javac -nowarn -source 8 -target 8 -bootclasspath $JAR -classpath $JAR -d build/cls build/gen/app/justfight/R.java src/app/justfight/*.java 2>&1 | grep -v -E "Picked up|warning" || true
dalvik-exchange --dex --output=build/classes.dex build/cls
aapt package -f -0 glb -0 mp3 -0 webp -M AndroidManifest.xml -S res -A assets -I $JAR -F build/unsigned.apk
(cd build && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f 4 build/unsigned.apk build/aligned.apk
apksigner sign --ks "$KEYSTORE" --ks-pass pass:justfight --out justfight.apk build/aligned.apk
apksigner verify justfight.apk && echo BUILT justfight.apk
