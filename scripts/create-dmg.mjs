// Create a DMG from the packaged .app (unsigned) + SHA-256 checksum file.
// Run `npm run package:dmg` (packages first, then runs this).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

const releaseDir = path.join(root, 'release');
const appPath = path.join(releaseDir, 'Disk Jockey.app');
if (!fs.existsSync(appPath)) {
  throw new Error('Packaged app not found — run `npm run package` first.');
}

const arch = process.arch === 'arm64' ? 'arm64' : 'x64';
const dmgName = `Disk-Jockey-${pkg.version}-${arch}.dmg`;
const dmgPath = path.join(releaseDir, dmgName);

const staging = path.join(releaseDir, 'dmg-staging');
fs.rmSync(staging, { recursive: true, force: true });
fs.mkdirSync(staging, { recursive: true });

const ditto = spawnSync('ditto', [appPath, path.join(staging, 'Disk Jockey.app')], { stdio: 'inherit' });
if (ditto.status !== 0) throw new Error('ditto failed');
fs.symlinkSync('/Applications', path.join(staging, 'Applications'), 'dir');

const hdiutil = spawnSync(
  'hdiutil',
  ['create', '-volname', 'Disk Jockey', '-srcfolder', staging, '-ov', '-format', 'UDZO', dmgPath],
  { stdio: 'inherit' },
);
if (hdiutil.status !== 0) throw new Error('hdiutil failed');
fs.rmSync(staging, { recursive: true, force: true });

const hash = execFileSync('shasum', ['-a', '256', dmgPath], { encoding: 'utf8' }).split(/\s+/)[0];
fs.writeFileSync(`${dmgPath}.sha256`, `${hash}  ${dmgName}\n`);

console.log(`DMG: ${dmgPath}`);
console.log(`SHA256: ${hash}`);
