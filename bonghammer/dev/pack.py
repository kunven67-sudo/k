#!/usr/bin/env python3
"""Packs dev/game.html + three.js + font + sounds into one file: ../assets/index.html"""
import base64, json, os
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'game.html'), encoding='utf-8').read()
three = open(os.path.join(here, 'three.module.min.js'), encoding='utf-8').read()
font = base64.b64encode(open(os.path.join(here, 'font.woff2'), 'rb').read()).decode()
snd = {}
for f in sorted(os.listdir(os.path.join(here, 'snd'))):
    if f.endswith('.mp3'):
        snd[f[:-4]] = 'data:audio/mpeg;base64,' + base64.b64encode(open(os.path.join(here, 'snd', f), 'rb').read()).decode()
src = src.replace('url(/*FONT*/font.woff2)', 'url(data:font/woff2;base64,' + font + ')')
assets = ('<script type="text/plain" id="three-src">' + three + '</script>\n'
          '<script>window.SND=' + json.dumps(snd) + ';</script>')
assert '<!--ASSETS-->' in src
src = src.replace('<!--ASSETS-->', assets)
out = os.path.join(here, '..', 'assets', 'index.html')
open(out, 'w', encoding='utf-8').write(src)
print('packed', round(len(src) / 1e6, 2), 'MB')
