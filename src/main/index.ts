import { app, BrowserWindow, ipcMain, nativeTheme } from 'electron';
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
} from './scanner';

const HOME = homedir();
let win: BrowserWindow | null = null;
let scanSeq = 0;

function createWindow() {
  win = new BrowserWindow({
    width: 980,
    height: 680,
    minWidth: 640,
    minHeight: 440,
    title: 'Disk Jockey',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 14, y: 13 },
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#15181d' : '#f7f8fa',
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
ipcMain.handle('app:diskInfo', async (_e, dir?: string) => {
  const info = await getDiskInfo(dir);
  if (!info) return null;
  return {
    totalBytes: info.total,
    freeBytes: info.free,
    usedBytes: info.total - info.free,
    volumes: [],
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

ipcMain.on('scan:start', async (event, { scanId, dir }: { scanId: number; dir: string }) => {
  scanSeq = scanId;
  const isCancelled = () => scanId !== scanSeq;
  const send = (channel: string, payload: unknown) => {
    if (!event.sender.isDestroyed()) event.sender.send(channel, payload);
  };
  await scanDirectory(dir, scanId, isCancelled, send);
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

ipcMain.handle('item:delete', async (_e, paths: string[]) => {
  return deletePermanently(paths, win!);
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