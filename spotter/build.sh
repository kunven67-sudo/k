#!/bin/bash
# Builds Spotter. Needs: apt install aapt android-sdk-platform-23 dalvik-exchange zipalign apksigner
# KEYSTORE = path to the signing key (kept private, same key every build or updates break)
set -e
cd "$(dirname "$0")"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
rm -rf build && mkdir -p build/gen build/cls
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I $JAR
javac -nowarn -source 8 -target 8 -bootclasspath $JAR -classpath $JAR -d build/cls build/gen/app/spotter/R.java src/app/spotter/*.java 2>&1 | grep -v -E "Picked up|warning|^[0-9]+ warning" || true
dalvik-exchange --dex --output=build/classes.dex build/cls
aapt package -f -M AndroidManifest.xml -S res -I $JAR -F build/unsigned.apk
(cd build && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f 4 build/unsigned.apk build/aligned.apk
apksigner sign --ks "$KEYSTORE" --ks-pass pass:spotter --out spotter.apk build/aligned.apk
apksigner verify spotter.apk && echo BUILT spotter.apk
