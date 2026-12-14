#!/bin/bash
# Builds the Screen Nap phone app. Needs: apt install aapt dalvik-exchange zipalign apksigner
# KEYSTORE = the signing key (private, same key every build or updates won't install over the old app), pass screennap
set -e
cd "$(dirname "$0")"
JAR="${ANDROID_JAR:-$HOME/.cache/spotter/android-30.jar}"
if [ ! -f "$JAR" ]; then mkdir -p "$(dirname "$JAR")"; curl -sL -o "$JAR" https://raw.githubusercontent.com/Sable/android-platforms/master/android-30/android.jar; fi
rm -rf build && mkdir -p build/gen build/cls
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I $JAR
javac -nowarn -source 8 -target 8 -bootclasspath $JAR -classpath $JAR -d build/cls build/gen/app/screennap/R.java src/app/screennap/*.java 2>&1 | grep -v -E "Picked up|warning|^[0-9]+ warning" || true
dalvik-exchange --dex --min-sdk-version=24 --output=build/classes.dex build/cls
aapt package -f -M AndroidManifest.xml -S res -I $JAR -F build/unsigned.apk
(cd build && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f 4 build/unsigned.apk build/aligned.apk
apksigner sign --ks "$KEYSTORE" --ks-pass pass:screennap --out screennap.apk build/aligned.apk
apksigner verify screennap.apk && echo BUILT screennap.apk
