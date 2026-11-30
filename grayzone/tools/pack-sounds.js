// Packs assets/sfx/*.ogg into js/sounds.js as base64 (works from file:// with no fetch).
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'assets', 'sfx');
const out = {};
for (const f of fs.readdirSync(dir).sort()) if (f.endsWith('.ogg')) out[f.slice(0, -4)] = fs.readFileSync(path.join(dir, f)).toString('base64');
fs.writeFileSync(path.join(__dirname, '..', 'js', 'sounds.js'), 'window.GZ_SOUNDS=' + JSON.stringify(out) + ';\n');
console.log('packed', Object.keys(out).length, 'sounds');
