// Package the built app as an unsigned (ad-hoc signed) macOS .app bundle.
//
// Uses the Electron.app template from node_modules/electron/dist — no extra
// dependencies. Run `npm run package` (builds first, then runs this).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

const APP_NAME = 'Disk Jockey';
const BUNDLE_ID = 'com.bitversenomad.diskjockey';

const template = path.join(root, 'node_modules/electron/dist/Electron.app');
const distDir = path.join(root, 'dist');
if (!fs.existsSync(template)) {
  throw new Error('Electron template not found — run `npm install` first.');
}
if (!fs.existsSync(path.join(distDir, 'renderer/index.html'))) {
  throw new Error('Renderer build not found — run `npm run build` first.');
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed (${r.status})`);
}

const releaseDir = path.join(root, 'release');
const appPath = path.join(releaseDir, `${APP_NAME}.app`);
fs.rmSync(appPath, { recursive: true, force: true });

// ditto preserves the bundle structure (symlinks in Frameworks) faithfully.
run('ditto', [template, appPath]);

const contents = path.join(appPath, 'Contents');
fs.renameSync(
  path.join(contents, 'MacOS/Electron'),
  path.join(contents, 'MacOS', APP_NAME),
);

// App payload: package.json + built dist/ (no node_modules needed — the
// renderer is bundled and the main process only uses Electron + Node APIs).
const resourcesApp = path.join(contents, 'Resources/app');
fs.mkdirSync(resourcesApp, { recursive: true });
fs.copyFileSync(path.join(root, 'package.json'), path.join(resourcesApp, 'package.json'));
fs.cpSync(distDir, path.join(resourcesApp, 'dist'), { recursive: true });

const iconSrc = path.join(root, 'assets/DiskJockey.icns');
const hasIcon = fs.existsSync(iconSrc);
if (hasIcon) {
  fs.copyFileSync(iconSrc, path.join(contents, 'Resources/DiskJockey.icns'));
}

// Info.plist identity.
const plistPath = path.join(contents, 'Info.plist');
let plist = fs.readFileSync(plistPath, 'utf8');
function setPlistString(key, value, required = true) {
  const re = new RegExp(`(<key>${key}</key>\\s*<string>)[^<]*(</string>)`);
  if (re.test(plist)) {
    plist = plist.replace(re, `$1${value}$2`);
  } else if (required) {
    throw new Error(`Info.plist is missing ${key}`);
  }
}
setPlistString('CFBundleExecutable', APP_NAME);
setPlistString('CFBundleName', APP_NAME);
setPlistString('CFBundleDisplayName', APP_NAME, false);
setPlistString('CFBundleIdentifier', BUNDLE_ID);
if (hasIcon) setPlistString('CFBundleIconFile', 'DiskJockey', false);
setPlistString('CFBundleShortVersionString', pkg.version);
setPlistString('CFBundleVersion', pkg.version);
fs.writeFileSync(plistPath, plist);

// Unsigned distribution: strip quarantine attrs from the template copy and
// ad-hoc sign the bundle.
spawnSync('xattr', ['-cr', appPath]);
run('codesign', ['--force', '--deep', '--sign', '-', appPath]);

console.log(`Packaged: ${appPath}`);
