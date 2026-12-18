#!/usr/bin/env python3
"""Packs RUBBLE: dev/index.tpl.html + src/*.js + planck + fonts + img + snd + tex -> ../assets/index.html (one file)."""
import base64, json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
def b64(p): return base64.b64encode(open(p, 'rb').read()).decode()
tpl = open(os.path.join(here, 'index.tpl.html'), encoding='utf-8').read()
js = ''
for f in sorted(os.listdir(os.path.join(here, 'src'))):
    if f.endswith('.js'):
        js += '\n/* ==== ' + f + ' ==== */\n' + open(os.path.join(here, 'src', f), encoding='utf-8').read()
assets = {'img': {}, 'snd': {}, 'tex': {}}
for f in sorted(os.listdir(os.path.join(here, 'img'))):
    if f.endswith('.png'): assets['img'][f[:-4]] = 'data:image/png;base64,' + b64(os.path.join(here, 'img', f))
for f in sorted(os.listdir(os.path.join(here, 'tex'))):
    if f.endswith('.jpg'): assets['tex'][f[:-4]] = 'data:image/jpeg;base64,' + b64(os.path.join(here, 'tex', f))
for f in sorted(os.listdir(os.path.join(here, 'snd'))):
    if f.endswith('.mp3'): assets['snd'][f[:-4]] = b64(os.path.join(here, 'snd', f))
planck = open(os.path.join(here, 'planck.min.js'), encoding='utf-8').read()
out = tpl.replace('/*FONT1*/', 'data:font/woff2;base64,' + b64(os.path.join(here, 'font.woff2')))
out = out.replace('/*FONT2*/', 'data:font/woff2;base64,' + b64(os.path.join(here, 'font2.woff2')))
out = out.replace('<!--PLANCK-->', '<script>' + planck + '</script>')
out = out.replace('<!--ASSETS-->', '<script>const ASSETS=' + json.dumps(assets) + ';</script>')
out = out.replace('<!--GAME-->', '<script>' + js + '</script>')
dst = os.path.join(here, '..', 'assets', 'index.html')
os.makedirs(os.path.dirname(dst), exist_ok=True)
open(dst, 'w', encoding='utf-8').write(out)
print('packed', round(len(out) / 1e6, 2), 'MB')
