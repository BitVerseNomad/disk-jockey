import type { FileNode, DiskInfo, FileKind } from '../../shared/ipc.js';

declare global {
  interface Window {
    diskApi: {
      startDir: () => Promise<string>;
      chooseFolder: () => Promise<string | null>;
      scan: (scanId: number, dir: string, skipProtected?: boolean) => void;
      hasFullDiskAccess: () => Promise<boolean>;
      openFDASettings: () => Promise<void>;
      cancelScan: (scanId: number) => void;
      onEntry: (cb: (entry: FileNode) => void) => () => void;
      onWorking: (cb: (names: string[]) => void) => () => void;
      onTopFiles: (cb: (topFiles: Array<{ path: string; size: number }>) => void) => () => void;
      onDone: (cb: (payload: { scanId: number; total: number; skipped: number; topFiles: Array<{ path: string; size: number }> }) => void) => () => void;
      onError: (cb: (payload: { scanId: number; message: string }) => void) => () => void;
      trash: (paths: string[]) => Promise<{ done: Array<{ path: string; size: number; dest: string }>; errors: Array<{ path: string; message: string }> }>;
      restore: (pairs: Array<{ from: string; dest: string }>) => Promise<{ done: Array<{ path: string }>; errors: Array<{ path: string; message: string }> }>;
      deleteItems: (paths: string[], skipConfirm?: boolean) => Promise<{ done: Array<{ path: string; size: number }>; errors: Array<{ path: string; message: string }>; cancelled: boolean }>;
      createItem: (dir: string, kind: 'folder' | 'text' | 'template') => Promise<{ path: string; name: string; isDir: boolean; size: number; modified: number; kind: FileKind }>;
      renameItem: (from: string, newName: string) => Promise<{ path: string; name: string }>;
      copyMove: (paths: string[], destDir: string, mode: 'copy' | 'move', collision: 'skip' | 'keepBoth' | 'replace') => Promise<{ done: Array<{ from: string; to: string }>; errors: Array<{ path: string; message: string }> }>;
      searchByName: (query: string, onlyIn?: string) => Promise<Array<{ name: string; path: string; size: number; logicalSize: number; modified: number; isDir: boolean; kind: FileKind }>>;
      reveal: (p: string) => Promise<void>;
      openItem: (p: string) => Promise<{ ok: boolean; error: string | null }>;
      preview: (p: string) => Promise<{ thumbnail: string | null; textPreview: string | null; error?: string }>;
      diskInfo: (dir?: string) => Promise<DiskInfo | null>;
      homeDir: () => Promise<string>;
    };
  }
}

export const diskApi = typeof window !== 'undefined' ? window.diskApi : null;