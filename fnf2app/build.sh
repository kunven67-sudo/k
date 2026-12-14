#!/bin/bash
# Builds the FNF 2 phone app. Needs: apt install aapt dalvik-exchange zipalign apksigner
# KEYSTORE = the signing key (private, same key every build or updates won't install over the old app), pass fnf2app
set -e
cd "$(dirname "$0")"
# the pictures (res/drawable-nodpi, res/mipmap-*) are made by art/make_art.py and kept private, not in this repo
JAR="${ANDROID_JAR:-$HOME/.cache/spotter/android-30.jar}"
if [ ! -f "$JAR" ]; then mkdir -p "$(dirname "$JAR")"; curl -sL -o "$JAR" https://raw.githubusercontent.com/Sable/android-platforms/master/android-30/android.jar; fi
rm -rf build && mkdir -p build/gen build/cls
# FILES_KEY = the file with the key for the game's download links (private, never in this repo)
[ -f "$FILES_KEY" ] || { echo "need FILES_KEY (the download key file)"; exit 1; }
printf '<?xml version="1.0" encoding="utf-8"?>\n<resources><string name="files_key" translatable="false">%s</string></resources>\n' "$(cat "$FILES_KEY")" > res/values/key.xml
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I $JAR
javac -nowarn -source 8 -target 8 -bootclasspath $JAR -classpath $JAR -d build/cls build/gen/app/fnf2/R.java src/app/fnf2/*.java 2>&1 | grep -v -E "Picked up|warning|^[0-9]+ warning" || true
dalvik-exchange --dex --min-sdk-version=24 --output=build/classes.dex build/cls
aapt package -f -M AndroidManifest.xml -S res -I $JAR -F build/unsigned.apk
(cd build && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f 4 build/unsigned.apk build/aligned.apk
apksigner sign --ks "$KEYSTORE" --ks-pass pass:fnf2app --out fnf2.apk build/aligned.apk
apksigner verify fnf2.apk && echo BUILT fnf2.apk
