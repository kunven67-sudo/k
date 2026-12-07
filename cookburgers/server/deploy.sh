#!/bin/bash
# COOK BURGERS: put the newest game + Android app on the web server.
# First time: needs a Cloudflare account (free). Run from anywhere: bash server/deploy.sh
set -e
cd "$(dirname "$0")"
[ -d node_modules ] || npm install --silent
mkdir -p public/play
python3 ../dev/pack.py
cp ../assets/index.html public/play/index.html
[ -f ../cook-burgers.apk ] && cp ../cook-burgers.apk public/cook-burgers.apk
npx wrangler deploy | tee /tmp/cb-deploy.log
# remember the address so the app can find the server
grep -oE 'https://[a-z0-9.-]+\.workers\.dev' /tmp/cb-deploy.log | head -1 > server-url.txt || true
echo "server: $(cat server-url.txt)"
