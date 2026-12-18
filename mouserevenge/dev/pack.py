#!/usr/bin/env python3
"""Builds the game into ../assets: game.js (bundled), data.js (models, textures, sounds), index.html (font inside).
Needs: cd dev && npm install (three + esbuild). Music stays as separate files in assets/snd."""
import base64, json, os, subprocess
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '..', 'assets')
b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
subprocess.run([os.path.join(here, 'node_modules', '.bin', 'esbuild'), 'src/game.js', '--bundle', '--minify', '--format=iife',
                '--target=chrome90', '--outfile=' + os.path.join(out, 'game.js')], cwd=here, check=True)
data = {'glb': {}, 'tex': {}, 'sfx': {}}
for f in sorted(os.listdir(os.path.join(here, 'raw', 'glb'))):
    if f.endswith('.glb'): data['glb'][f[:-4]] = b64(os.path.join(here, 'raw', 'glb', f))
for f in sorted(os.listdir(os.path.join(here, 'raw', 'tex'))):
    if f.endswith('.jpg'): data['tex'][f[:-4]] = 'data:image/jpeg;base64,' + b64(os.path.join(here, 'raw', 'tex', f))
for f in sorted(os.listdir(os.path.join(here, 'raw', 'sfx'))):
    if f.endswith('.mp3'): data['sfx'][f[:-4]] = b64(os.path.join(here, 'raw', 'sfx', f))
open(os.path.join(out, 'data.js'), 'w').write('window.MR_DATA=' + json.dumps(data) + ';')
html = open(os.path.join(here, 'index.html'), encoding='utf-8').read()
html = html.replace('url(/*FONT*/font.woff2)', 'url(data:font/woff2;base64,' + b64(os.path.join(here, 'font.woff2')) + ')')
html = html.replace('<!--DATA-->', '<script src="data.js"></script>')
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)
for f in ['game.js', 'data.js', 'index.html']: print(f, round(os.path.getsize(os.path.join(out, f)) / 1e6, 2), 'MB')
