import { lstat, readdir, statfs } from 'node:fs/promises';
import { join, resolve, basename, dirname, extname, sep } from 'node:path';
import { homedir } from 'node:os';
import type { FileNode, FileKind, ScanProgress } from '../shared/ipc.js';

const HOME = homedir();
const TRASH_DIR = join(HOME, '.Trash');
const BLOCK_SIZE = 512;

const IMAGE_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.tif', '.tiff', '.heic', '.avif', '.svg',
]);

const TEXT_EXTS = new Set([
  '.txt', '.md', '.json', '.js', '.ts', '.tsx', '.jsx', '.html', '.css', '.py', '.rb', '.go', '.rs',
  '.java', '.c', '.h', '.cpp', '.swift', '.kt', '.sh', '.zsh', '.bash', '.yml', '.yaml', '.toml',
  '.xml', '.csv', '.log', '.sql', '.vue', '.svelte',
]);

export function human(n: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  for (const unit of units) {
    if (n < 1024 || unit === 'TB') return `${unit === 'B' ? n : n.toFixed(1)} ${unit}`;
    n /= 1024;
  }
  return String(n);
}

function allocatedSize(st: { blocks?: number; size: number }): number {
  return typeof st.blocks === 'number' ? st.blocks * BLOCK_SIZE : st.size;
}

function metaOf(st: { size: number; mtimeMs: number; atimeMs: number; birthtimeMs: number }) {
  return {
    logical: st.size,
    mtime: Math.round(st.mtimeMs),
    atime: Math.round(st.atimeMs),
    birthtime: Math.round(st.birthtimeMs),
  };
}

function kindOf(path: string, isDir: boolean, st: { size: number }): FileKind {
  if (isDir) return 'folder';
  const ext = extname(path).toLowerCase();
  if (['.dmg', '.iso', '.img', '.vmdk', '.vdi', '.qcow2', '.raw'].includes(ext)) return 'disk-image';
  if (['.zip', '.tar', '.gz', '.bz2', '.xz', '.7z', '.rar'].includes(ext)) return 'archive';
  if (['.cache', '.tmp', '.temp'].some((e) => path.endsWith(e))) return 'cache';
  if (ext === '.log') return 'log';
  if (['.db', '.sqlite', '.sqlite3', '.realm'].includes(ext)) return 'database';
  if (['.bin', '.exe', '.dylib', '.so', '.dll', '.app', '.framework'].includes(ext)) return 'binary';
  if (['.js', '.ts', '.tsx', '.jsx', '.py', '.rb', '.go', '.rs', '.java', '.c', '.h', '.cpp', '.swift', '.kt', '.sh', '.vue', '.svelte'].includes(ext)) return 'source';
  if (['.pdf', '.doc', '.docx', '.rtf', '.odt', '.md', '.txt'].includes(ext)) return 'document';
  if (['.mp4', '.mov', '.mkv', '.webm', '.avi', '.mp3', '.wav', '.flac', '.aac', '.ogg', '.m4a'].includes(ext)) return 'media';
  return 'other';
}

function refusal(p: string): string | null {
  const rp = resolve(p);
  if (rp === '/') return 'the system root';
  if (rp === HOME) return 'your home folder itself (pick items inside it)';
  if (rp === TRASH_DIR || rp.startsWith(TRASH_DIR + sep)) return 'an item already in the Trash';
  return null;
}

export async function getHomeDir(): Promise<string> {
  return HOME;
}

export async function getDiskInfo(dir: string = HOME): Promise<{ total: number; free: number } | null> {
  try {
    const st = await statfs(dir);
    const total = st.bsize * st.blocks;
    const free = st.bsize * st.bavail;
    return { total, free };
  } catch {
    return null;
  }
}

export async function getVolumes(): Promise<Array<{ name: string; mountPoint: string; total: number; free: number }>> {
  const volumes: Array<{ name: string; mountPoint: string; total: number; free: number }> = [];
  try {
    const st = await statfs(HOME);
    volumes.push({ name: 'Macintosh HD', mountPoint: HOME, total: st.bsize * st.blocks, free: st.bsize * st.bavail });
  } catch {}
  return volumes;
}

async function walkSize(
  root: string,
  heap: Array<{ path: string; size: number; logical?: number; mtime: number; atime: number; birthtime: number }>,
  isCancelled: () => boolean
): Promise<{ total: number; skipped: number; files: number; dirs: number; aborted?: boolean }> {
  let total = 0;
  let skipped = 0;
  let files = 0;
  let dirs = 0;
  const stack = [root];
  let active = 0;
  let settled = false;

  return new Promise((resolve) => {
    const done = (v: { total: number; skipped: number; files: number; dirs: number; aborted?: boolean }) => {
      if (!settled) {
        settled = true;
        resolve(v);
      }
    };

    async function processDir(dir: string) {
      let names: string[];
      try {
        names = await readdir(dir);
      } catch {
        skipped++;
        return;
      }
      for (let i = 0; i < names.length; i += 64) {
        if (settled) return;
        const batch = names.slice(i, i + 64);
        const results = await Promise.all(
          batch.map(async (name) => {
            const p = join(dir, name);
            try {
              const st = await lstat(p);
              if (st.isSymbolicLink()) return { size: 0 };
              if (st.isDirectory()) return { dir: p };
              const size = allocatedSize(st);
              return { size, file: { path: p, size, ...metaOf(st) } };
            } catch {
              return { size: 0, bad: true };
            }
          })
        );
        for (const r of results) {
          if ('bad' in r) { skipped++; continue; }
          if ('dir' in r && r.dir) {
            stack.push(r.dir);
            dirs++;
          } else if (!('dir' in r)) {
            total += r.size;
            files++;
            if (r.file) {
              heap.push(r.file);
              if (heap.length > 300) {
                heap.sort((a, b) => b.size - a.size);
                heap.length = 60;
              }
            }
          }
        }
      }
    }

    function pump() {
      if (settled) return;
      if (isCancelled()) {
        done({ total, skipped, files, dirs, aborted: true });
        return;
      }
      while (active < 12 && stack.length) {
        active++;
        const dir = stack.pop()!;
        processDir(dir).then(() => {
          active--;
          if (settled) return;
          if (isCancelled()) {
            done({ total, skipped, files, dirs, aborted: true });
            return;
          }
          if (!stack.length && active === 0) done({ total, skipped, files, dirs });
          else pump();
        });
      }
      if (!stack.length && active === 0) done({ total, skipped, files, dirs });
    }
    pump();
  });
}

export async function sizeOf(p: string, isCancelled: () => boolean = () => false): Promise<number> {
  try {
    const st = await lstat(p);
    if (st.isSymbolicLink()) return 0;
    if (st.isDirectory()) {
      const r = await walkSize(p, [], isCancelled);
      return r.total;
    }
    return allocatedSize(st);
  } catch {
    return 0;
  }
}

export async function operable(
  items: Array<string | { path: string; size: number }>
): Promise<{ ok: Array<{ path: string; size: number }>; errors: Array<{ path: string; message: string }> }> {
  const ok: Array<{ path: string; size: number }> = [];
  const errors: Array<{ path: string; message: string }> = [];
  const seen = new Set<string>();

  for (const item of items) {
    const rawPath = typeof item === 'string' ? item : item.path;
    const knownSize = typeof item === 'object' && item !== null && typeof item.size === 'number' ? item.size : null;
    const rp = resolve(rawPath);
    if (seen.has(rp)) continue;
    seen.add(rp);
    const why = refusal(rp);
    if (why) {
      errors.push({ path: rp, message: `I did not touch this: ${why}.` });
      continue;
    }
    try {
      await lstat(rp);
      const size = knownSize !== null ? knownSize : await sizeOf(rp);
      ok.push({ path: rp, size });
    } catch {
      errors.push({ path: rp, message: 'No longer exists (or could not be read).' });
    }
  }
  return { ok, errors };
}

export async function moveToTrashDir(p: string): Promise<string> {
  const { mkdir, rename } = await import('node:fs/promises');
  const { shell } = await import('electron');
  await mkdir(TRASH_DIR, { recursive: true });
  const base = basename(p);
  let dest = join(TRASH_DIR, base);
  let i = 2;
  const { existsSync } = await import('node:fs');
  while (existsSync(dest)) dest = join(TRASH_DIR, `${base} ${i++}`);
  try {
    await rename(p, dest);
    return dest;
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code === 'EXDEV') {
      await shell.trashItem(p);
      return '';
    }
    throw err;
  }
}

export async function restoreFromTrash(pairs: Array<{ from: string; dest: string }>): Promise<{ done: Array<{ path: string }>; errors: Array<{ path: string; message: string }> }> {
  const { mkdir, rename } = await import('node:fs/promises');
  const { shell } = await import('electron');
  const done: Array<{ path: string }> = [];
  const errors: Array<{ path: string; message: string }> = [];
  for (const { from, dest } of pairs) {
    if (!dest) {
      errors.push({ path: from, message: 'It went to the system Trash; restore it from Finder.' });
      continue;
    }
    try {
      await mkdir(dirname(from), { recursive: true });
      let target = from;
      let i = 2;
      const { existsSync } = await import('node:fs');
      while (existsSync(target)) target = `${from} ${i++}`;
      await rename(dest, target);
      done.push({ path: target });
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === 'EXDEV') await shell.trashItem(dest).catch(() => {});
      errors.push({ path: from, message: (err as Error).message });
    }
  }
  return { done, errors };
}

export async function deletePermanently(
  paths: Array<string>,
  win: import('electron').BrowserWindow
): Promise<{ done: Array<{ path: string; size: number }>; errors: Array<{ path: string; message: string }>; cancelled: boolean }> {
  const { dialog } = await import('electron');
  const { operable } = await import('./scanner.js');
  const { ok, errors } = await operable(paths);
  if (!ok.length) return { done: [], errors, cancelled: true };
  const total = ok.reduce((s, i) => s + i.size, 0);
  const { response } = await dialog.showMessageBox(win, {
    type: 'warning',
    buttons: ['Cancel', 'Delete permanently'],
    defaultId: 0,
    cancelId: 0,
    message: `Delete ${ok.length} ${ok.length === 1 ? 'item' : 'items'} permanently?`,
    detail: `Frees about ${human(total)}. This cannot be undone${errors.length ? `. Note: ${errors.length} item(s) were skipped (see list).` : '.'}`,
  });
  if (response !== 1) return { done: [], errors, cancelled: true };
  const { rm } = await import('node:fs/promises');
  const done: Array<{ path: string; size: number }> = [];
  for (const item of ok) {
    try {
      await rm(item.path, { recursive: true, force: true });
      done.push(item);
    } catch (err: unknown) {
      errors.push({ path: item.path, message: (err as Error).message });
    }
  }
  return { done, errors, cancelled: false };
}

export async function revealItem(p: string): Promise<void> {
  const { shell } = await import('electron');
  await shell.showItemInFolder(resolve(p));
}

export async function openItem(p: string): Promise<{ ok: boolean; error: string | null }> {
  const { shell } = await import('electron');
  const err = await shell.openPath(resolve(p));
  return { ok: !err, error: err ?? null };
}

export async function previewItem(p: string): Promise<{ thumbnail: string | null; textPreview: string | null; error?: string }> {
  const { readFile } = await import('node:fs/promises');
  const { nativeImage } = await import('electron');
  const rp = resolve(p);
  try {
    const st = await lstat(rp);
    const ext = extname(rp).toLowerCase();
    const out = { thumbnail: null as string | null, textPreview: null as string | null };
    if (!st.isDirectory()) {
      if (IMAGE_EXTS.has(ext)) {
        try {
          const thumb = await nativeImage.createThumbnailFromPath(rp, { width: 480, height: 480 });
          if (thumb && !thumb.isEmpty()) out.thumbnail = thumb.toDataURL();
        } catch {}
      }
      const looksText = TEXT_EXTS.has(ext) || (ext === '' && st.size < 1024 * 1024);
      if (!out.thumbnail && looksText && st.size > 0 && st.size <= 2 * 1024 * 1024) {
        try {
          const buf = await readFile(rp);
          const head = buf.subarray(0, 6000);
          const text = head.toString('utf8');
          if (!text.includes('\uFFFD') || buf.length < 200) {
            out.textPreview = text.slice(0, 4000);
          }
        } catch {}
      }
    }
    return out;
  } catch (err: unknown) {
    return { thumbnail: null, textPreview: null, error: (err as Error).message };
  }
}

export async function scanDirectory(
  dir: string,
  scanId: number,
  isCancelled: () => boolean,
  send: (channel: string, payload: unknown) => void
): Promise<void> {
  let entries: import('node:fs').Dirent[] = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (err: unknown) {
    send('scan:error', { scanId, message: (err as NodeJS.ErrnoException).code === 'EACCES' ? 'No permission to read this folder.' : (err as Error).message });
    return;
  }
  let total = 0;
  let skipped = 0;
  const working = new Set<string>();
  const sendWorking = () => send('scan:working', { scanId, names: [...working] });
  const heap: Array<{ path: string; size: number; logical?: number; mtime: number; atime: number; birthtime: number }> = [];
  const snapshot = () => [...heap].sort((a, b) => b.size - a.size).slice(0, 15);
  const timer = setInterval(() => {
    if (!isCancelled()) send('scan:topfiles', { scanId, topFiles: snapshot() });
  }, 4000);
  if (timer.unref) timer.unref();
  try {
    let next = 0;
    async function worker() {
      while (next < entries.length) {
        if (isCancelled()) return;
        const ent = entries[next++];
        const p = join(dir, ent.name);
        let st;
        try {
          st = await lstat(p);
        } catch {
          skipped++;
          continue;
        }
        if (st.isSymbolicLink()) {
          skipped++;
          continue;
        }
        const isDir = st.isDirectory();
        let size: number;
        let counts = { files: 0, dirs: 0 };
        if (isDir) {
          working.add(ent.name);
          sendWorking();
          const r = await walkSize(p, heap, isCancelled);
          working.delete(ent.name);
          sendWorking();
          if (r.aborted) return;
          size = r.total;
          counts = { files: r.files || 0, dirs: r.dirs || 0 };
          skipped += r.skipped;
        } else {
          size = allocatedSize(st);
          counts = { files: 1, dirs: 0 };
          heap.push({ path: p, size, ...metaOf(st) });
          if (heap.length > 300) {
            heap.sort((a, b) => b.size - a.size);
            heap.length = 60;
          }
        }
        total += size;
        const meta = metaOf(st);
        send('scan:entry', {
          scanId,
          entry: {
            id: p,
            name: ent.name,
            path: p,
            parentId: dir,
            isDirectory: isDir,
            isDir,
            size,
            logicalSize: meta.logical,
            itemCount: counts.files + counts.dirs,
            items: counts.files + counts.dirs,
            modified: meta.mtime,
            created: meta.birthtime,
            kind: kindOf(p, isDir, st),
            depth: 0,
          },
        });
      }
    }
    await Promise.all(Array.from({ length: Math.min(8, entries.length) }, worker));
  } finally {
    clearInterval(timer);
  }
  if (isCancelled()) return;
  send('scan:done', { scanId, total, skipped, topFiles: snapshot() });
}