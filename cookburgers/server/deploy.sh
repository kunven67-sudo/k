#!/bin/bash
# COOK BURGERS: put the newest game + Android app on the web server (free Cloudflare account).
# Needs CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID. Run from anywhere: bash server/deploy.sh
# Files (link page, game, app) go in Cloudflare KV storage; the worker serves them.
set -e
cd "$(dirname "$0")"
KV=cb3085b4f7af40c6be804ff2412bc75b
[ -d node_modules ] || npm install --silent
mkdir -p public/play
python3 ../dev/pack.py
cp ../assets/index.html public/play/index.html
[ -f ../cook-burgers.apk ] && cp ../cook-burgers.apk public/cook-burgers.apk
# deploy config = wrangler.toml without the local [assets] part + the KV storage
python3 - "$KV" <<'PY'
import re,sys
s=open('wrangler.toml').read()
s=re.sub(r'\[assets\].*?(?=\n\[\[)', '', s, flags=re.S)
s+='\n[[kv_namespaces]]\nbinding = "FILES"\nid = "%s"\n' % sys.argv[1]
open('wrangler.deploy.toml','w').write(s)
PY
npx wrangler deploy -c wrangler.deploy.toml | tee /tmp/cb-deploy.log
grep -oE 'https://[a-z0-9.-]+\.workers\.dev' /tmp/cb-deploy.log | head -1 > server-url.txt || true
# upload every file in public/ into the storage
(cd public && find . -type f | sed 's|^\./||') | while read -r f; do
  npx wrangler kv key put --namespace-id "$KV" --remote "$f" --path "public/$f" >/dev/null && echo "up: $f"
done
echo "server: $(cat server-url.txt)"
