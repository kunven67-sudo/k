// Builds the Windows game folder from the Electron Windows zip. node tools/pack.js <electron-win32-x64.zip> <outDir>
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const [zipIn, outDir] = process.argv.slice(2);
const pkg = require(path.join(ROOT, 'package.json'));
const NAME = 'GRAYZONE';
const dir = path.join(outDir, NAME);
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
if (process.platform === 'win32') cp.execSync(`tar -xf "${path.resolve(zipIn)}" -C "${dir}"`, { stdio: 'inherit' });
else cp.execSync(`unzip -qo "${zipIn}" -d "${dir}"`);
const loc = path.join(dir, 'locales'); fs.readdirSync(loc).forEach(f => { if (f !== 'en-US.pak') fs.rmSync(path.join(loc, f)); });
fs.rmSync(path.join(dir, 'resources', 'default_app.asar'), { force: true });
fs.rmSync(path.join(dir, 'LICENSES.chromium.html'), { force: true });
const app = path.join(dir, 'resources', 'app'); fs.mkdirSync(app, { recursive: true });
for (const rel of ['electron-main.js', 'preload.js', 'index.html', 'style.css', 'icon.png', 'js']) fs.cpSync(path.join(ROOT, rel), path.join(app, rel), { recursive: true });
fs.mkdirSync(path.join(app, 'assets'), { recursive: true });
for (const f of ['BebasNeue-Regular.ttf', 'Inter.ttf']) fs.copyFileSync(path.join(ROOT, 'assets', f), path.join(app, 'assets', f));
fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: 'grayzone', productName: NAME, version: pkg.version, main: 'electron-main.js' }, null, 1));
const exeOld = path.join(dir, 'electron.exe'), exe = path.join(dir, NAME + '.exe');
if (fs.existsSync(exeOld)) {
  fs.renameSync(exeOld, exe);
  const ResEdit = require('resedit');
  const ex = ResEdit.NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(ex);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(ROOT, 'assets', 'icon.ico')));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const gid = groups.length ? groups[0].id : 1, lang = groups.length ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, lang, ico.icons.map(i => i.data));
  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  if (vi) {
    const v = pkg.version.split('.').map(Number);
    vi.setFileVersion(v[0], v[1], v[2], 0, 1033); vi.setProductVersion(v[0], v[1], v[2], 0, 1033);
    vi.setStringValues({ lang: 1033, codepage: 1200 }, { FileDescription: NAME, ProductName: NAME, InternalName: NAME, OriginalFilename: NAME + '.exe', CompanyName: NAME, LegalCopyright: '' });
    vi.outputToResourceEntries(res.entries);
  }
  res.outputResource(ex);
  fs.writeFileSync(exe, Buffer.from(ex.generate()));
  console.log('icon + version set');
}
console.log('built', dir);
