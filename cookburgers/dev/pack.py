#!/usr/bin/env python3
"""Packs dev/game.html + js files + three bundle + font + sounds into one file: ../assets/index.html"""
import base64, json, os
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'game.html'), encoding='utf-8').read()
three = open(os.path.join(here, 'three-bundle.js'), encoding='utf-8').read()
font = base64.b64encode(open(os.path.join(here, 'font.woff2'), 'rb').read()).decode()
js = '\n'.join(open(os.path.join(here, f), encoding='utf-8').read() for f in ['data.js', 'models.js', 'emojis.js', 'chars.js', 'cosmetics.js', 'icons.js', 'fx.js', 'world.js', 'audio.js', 'net.js', 'tutorial.js', 'game.js', 'plaza.js', 'duel.js', 'words.js', 'account.js', 'events.js', 'casino.js', 'daily.js', 'cuts.js', 'photo.js', 'testbots.js', 'abook.js', 'ui.js'])
snd = {}
for f in sorted(os.listdir(os.path.join(here, 'snd'))):
    if f.endswith('.mp3'):
        snd[f[:-4]] = 'data:audio/mpeg;base64,' + base64.b64encode(open(os.path.join(here, 'snd', f), 'rb').read()).decode()
tex = {}
for f in sorted(os.listdir(os.path.join(here, 'tex'))):
    if f.endswith('.jpg'):
        tex[f[:-4]] = 'data:image/jpeg;base64,' + base64.b64encode(open(os.path.join(here, 'tex', f), 'rb').read()).decode()
glb = {}
for f in sorted(os.listdir(os.path.join(here, 'models'))):
    if f.endswith('.glb'):
        glb[f[:-4]] = base64.b64encode(open(os.path.join(here, 'models', f), 'rb').read()).decode()
src = src.replace('url(/*FONT*/font.woff2)', 'url(data:font/woff2;base64,' + font + ')')
assert '<!--ASSETS-->' in src and '/*JS*/' in src
src = src.replace('<!--ASSETS-->', '<script>' + three + '</script>\n<script>window.SND=' + json.dumps(snd) + ';window.TEX=' + json.dumps(tex) + ';window.GLB=' + json.dumps(glb) + ';</script>')
src = src.replace('/*JS*/', js)
# the game server address (the app has no web address of its own): server/server-url.txt, made by server/deploy.sh
surl = os.path.join(here, '..', 'server', 'server-url.txt')
if os.path.exists(surl):
    src = src.replace('<script>' + three, '<script>window.CB_SERVER=' + json.dumps(open(surl).read().strip()) + ';</script>\n<script>' + three, 1)
out = os.path.join(here, '..', 'assets', 'index.html')
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf-8').write(src)
print('packed', round(len(src) / 1e6, 2), 'MB')
