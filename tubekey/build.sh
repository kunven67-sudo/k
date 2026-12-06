#!/bin/bash
# Builds Tube Key. Needs: apt install aapt dalvik-exchange zipalign apksigner
# KEYSTORE = path to the signing key (kept private, same key every build or updates break)
set -e
cd "$(dirname "$0")"
# android-30 library (for screenshots + gestures). Downloaded once into a cache folder outside the repo.
JAR="${ANDROID_JAR:-$HOME/.cache/spotter/android-30.jar}"
if [ ! -f "$JAR" ]; then mkdir -p "$(dirname "$JAR")"; curl -sL -o "$JAR" https://raw.githubusercontent.com/Sable/android-platforms/master/android-30/android.jar; fi
rm -rf build && mkdir -p build/gen build/cls
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I $JAR
javac -nowarn -source 8 -target 8 -bootclasspath $JAR -classpath $JAR:libs/androidx-webkit-1.12.1.jar -d build/cls build/gen/app/tubekey/R.java src/app/tubekey/*.java 2>&1 | grep -v -E "Picked up|warning|^[0-9]+ warning" || true
dalvik-exchange --dex --min-sdk-version=26 --output=build/classes.dex build/cls libs/androidx-webkit-1.12.1.jar
aapt package -f -M AndroidManifest.xml -S res -I $JAR -F build/unsigned.apk
(cd build && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f 4 build/unsigned.apk build/aligned.apk
apksigner sign --ks "$KEYSTORE" --ks-pass pass:tubekey --out tubekey.apk build/aligned.apk
apksigner verify tubekey.apk && echo BUILT tubekey.apk
