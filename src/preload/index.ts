import { contextBridge, ipcRenderer } from 'electron';
import type { FileNode, DiskInfo, FileKind } from '../shared/ipc';

const diskApi = {
  startDir: (): Promise<string> => ipcRenderer.invoke('app:startDir'),
  chooseFolder: (): Promise<string | null> => ipcRenderer.invoke('dialog:chooseFolder'),
  scan: (scanId: number, dir: string, skipProtected = false): void => ipcRenderer.send('scan:start', { scanId, dir, skipProtected }),
  hasFullDiskAccess: (): Promise<boolean> => ipcRenderer.invoke('app:hasFDA'),
  openFDASettings: (): Promise<void> => ipcRenderer.invoke('app:openFDA'),
  cancelScan: (scanId: number): void => ipcRenderer.send('scan:cancel', { scanId }),
  onEntry: (cb: (entry: FileNode) => void): (() => void) => {
    const listener = (_e: Electron.IpcRendererEvent, payload: { entry: FileNode }) => cb(payload.entry);
    ipcRenderer.on('scan:entry', listener);
    return () => ipcRenderer.off('scan:entry', listener);
  },
  onWorking: (cb: (names: string[]) => void): (() => void) => {
    const listener = (_e: Electron.IpcRendererEvent, payload: { names: string[] }) => cb(payload.names);
    ipcRenderer.on('scan:working', listener);
    return () => ipcRenderer.off('scan:working', listener);
  },
  onTopFiles: (cb: (topFiles: Array<{ path: string; size: number }>) => void): (() => void) => {
    const listener = (_e: Electron.IpcRendererEvent, payload: { topFiles: Array<{ path: string; size: number }> }) => cb(payload.topFiles);
    ipcRenderer.on('scan:topfiles', listener);
    return () => ipcRenderer.off('scan:topfiles', listener);
  },
  onDone: (cb: (payload: { scanId: number; total: number; skipped: number; topFiles: Array<{ path: string; size: number }> }) => void): (() => void) => {
    const listener = (_e: Electron.IpcRendererEvent, payload: { scanId: number; total: number; skipped: number; topFiles: Array<{ path: string; size: number }> }) => cb(payload);
    ipcRenderer.on('scan:done', listener);
    return () => ipcRenderer.off('scan:done', listener);
  },
  onError: (cb: (payload: { scanId: number; message: string }) => void): (() => void) => {
    const listener = (_e: Electron.IpcRendererEvent, payload: { scanId: number; message: string }) => cb(payload);
    ipcRenderer.on('scan:error', listener);
    return () => ipcRenderer.off('scan:error', listener);
  },
  trash: (paths: string[]): Promise<{ done: Array<{ path: string; size: number; dest: string }>; errors: Array<{ path: string; message: string }> }> =>
    ipcRenderer.invoke('item:trash', paths),
  restore: (pairs: Array<{ from: string; dest: string }>): Promise<{ done: Array<{ path: string }>; errors: Array<{ path: string; message: string }> }> =>
    ipcRenderer.invoke('item:restore', pairs),
  deleteItems: (paths: string[], skipConfirm = false): Promise<{ done: Array<{ path: string; size: number }>; errors: Array<{ path: string; message: string }>; cancelled: boolean }> =>
    ipcRenderer.invoke('item:delete', { paths, skipConfirm }),
  createItem: (dir: string, kind: 'folder' | 'text' | 'template'): Promise<{ path: string; name: string; isDir: boolean; size: number; modified: number; kind: FileKind }> =>
    ipcRenderer.invoke('item:create', { dir, kind }),
  renameItem: (from: string, newName: string): Promise<{ path: string; name: string }> =>
    ipcRenderer.invoke('item:rename', { from, newName }),
  copyMove: (paths: string[], destDir: string, mode: 'copy' | 'move', collision: 'skip' | 'keepBoth' | 'replace'): Promise<{ done: Array<{ from: string; to: string }>; errors: Array<{ path: string; message: string }> }> =>
    ipcRenderer.invoke('item:copyMove', { paths, destDir, mode, collision }),
  searchByName: (query: string, onlyIn?: string): Promise<Array<{ name: string; path: string; size: number; logicalSize: number; modified: number; isDir: boolean; kind: FileKind }>> =>
    ipcRenderer.invoke('search:name', { query, onlyIn }),
  reveal: (p: string): Promise<void> => ipcRenderer.invoke('item:reveal', p),
  openItem: (p: string): Promise<{ ok: boolean; error: string | null }> => ipcRenderer.invoke('item:open', p),
  preview: (p: string): Promise<{ thumbnail: string | null; textPreview: string | null; error?: string }> =>
    ipcRenderer.invoke('item:preview', p),
  diskInfo: (dir?: string): Promise<DiskInfo | null> => ipcRenderer.invoke('app:diskInfo', dir),
  homeDir: (): Promise<string> => ipcRenderer.invoke('app:homeDir'),
};

contextBridge.exposeInMainWorld('diskApi', diskApi);

declare global {
  interface Window {
    diskApi: typeof diskApi;
  }
}