// node build.mjs  -> ../assets (what goes in the app)
import * as esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
const out = '../assets'; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, minify: process.argv[2] !== 'dev', format: 'iife', target: 'es2020', outfile: out + '/game.js', sourcemap: process.argv[2] === 'dev' ? 'inline' : false });
fs.copyFileSync('index.html', out + '/index.html');
fs.cpSync('assets', out + '/assets', { recursive: true });
const size = d => fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
console.log('built', (size(out) / 1e6).toFixed(1) + 'MB');
