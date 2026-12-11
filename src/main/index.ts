import { app, BrowserWindow, ipcMain, nativeTheme, shell } from 'electron';
import { join } from 'node:path';
import { homedir } from 'node:os';
import {
  scanDirectory,
  getHomeDir,
  getDiskInfo,
  operable,
  moveToTrashDir,
  restoreFromTrash,
  deletePermanently,
  revealItem,
  openItem,
  previewItem,
  getVolumes,
  createItem,
  renameItem,
  copyOrMoveItems,
  searchByName,
  hasFullDiskAccess,
} from './scanner';

const HOME = homedir();
let win: BrowserWindow | null = null;
let scanSeq = 0;

function createWindow() {
  win = new BrowserWindow({
    width: 1240,
    height: 800,
    minWidth: 780,
    minHeight: 520,
    title: 'Disk Jockey',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 14, y: 13 },
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0f0f11' : '#e8e9ec',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(join(__dirname, '../../dist/renderer/index.html'));
}

app.whenReady().then(createWindow);
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('app:homeDir', getHomeDir);
ipcMain.handle('app:startDir', getHomeDir);
ipcMain.handle('app:hasFDA', async () => hasFullDiskAccess());
ipcMain.handle('app:openFDA', async () => {
  await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles');
});
ipcMain.handle('app:diskInfo', async (_e, dir?: string) => {
  const info = await getDiskInfo(dir);
  if (!info) return null;
  return {
    totalBytes: info.total,
    freeBytes: info.free,
    usedBytes: info.total - info.free,
    volumes: (await getVolumes()).map((v) => ({ name: v.name, mountPoint: v.mountPoint, totalBytes: v.total, freeBytes: v.free })),
  };
});

ipcMain.handle('dialog:chooseFolder', async () => {
  const { dialog } = await import('electron');
  const r = await dialog.showOpenDialog(win!, {
    title: 'Choose folder to analyze',
    properties: ['openDirectory'],
  });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.on('scan:cancel', (_e, { scanId }: { scanId: number }) => {
  if (scanId === scanSeq) scanSeq++;
});

ipcMain.on('scan:start', async (event, { scanId, dir, skipProtected }: { scanId: number; dir: string; skipProtected?: boolean }) => {
  scanSeq = scanId;
  const isCancelled = () => scanId !== scanSeq;
  const send = (channel: string, payload: unknown) => {
    if (!event.sender.isDestroyed()) event.sender.send(channel, payload);
  };
  await scanDirectory(dir, scanId, isCancelled, send, { skipProtected: !!skipProtected });
});

ipcMain.handle('item:trash', async (_e, paths: string[]) => {
  const { ok, errors } = await operable(paths);
  const done: Array<{ path: string; size: number; dest: string }> = [];
  for (const item of ok) {
    try {
      const dest = await moveToTrashDir(item.path);
      done.push({ ...item, dest });
    } catch (err: unknown) {
      errors.push({ path: item.path, message: (err as Error).message });
    }
  }
  return { done, errors };
});

ipcMain.handle('item:restore', async (_e, pairs: Array<{ from: string; dest: string }>) => {
  return restoreFromTrash(pairs);
});

ipcMain.handle('item:delete', async (_e, payload: string[] | { paths: string[]; skipConfirm?: boolean }) => {
  const paths = Array.isArray(payload) ? payload : payload.paths;
  const skipConfirm = !Array.isArray(payload) && !!payload.skipConfirm;
  return deletePermanently(paths, win!, skipConfirm);
});

ipcMain.handle('item:create', async (_e, payload: { dir: string; kind: 'folder' | 'text' | 'template' }) => {
  return createItem(payload.dir, payload.kind);
});

ipcMain.handle('item:rename', async (_e, payload: { from: string; newName: string }) => {
  return renameItem(payload.from, payload.newName);
});

ipcMain.handle('item:copyMove', async (_e, payload: { paths: string[]; destDir: string; mode: 'copy' | 'move'; collision: 'skip' | 'keepBoth' | 'replace' }) => {
  return copyOrMoveItems(payload.paths, payload.destDir, payload.mode, payload.collision);
});

ipcMain.handle('search:name', async (_e, payload: { query: string; onlyIn?: string }) => {
  return searchByName(payload.query, payload.onlyIn);
});

ipcMain.handle('item:reveal', async (_e, p: string) => {
  await revealItem(p);
});

ipcMain.handle('item:open', async (_e, p: string) => {
  return openItem(p);
});

ipcMain.handle('item:preview', async (_e, p: string) => {
  return previewItem(p);
});