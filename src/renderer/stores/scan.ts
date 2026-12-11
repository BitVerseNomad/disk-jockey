import { signal, computed } from '@preact/signals';
import type { FileNode, ScanProgress } from '../../shared/ipc.js';

export interface ScanState {
  progress: ScanProgress | null;
  roots: FileNode[];
  flatNodes: FileNode[];
  topFiles: Array<{ path: string; size: number }>;
  workingSet: Set<string>;
  scanId: number;
  isScanning: boolean;
  error: string | null;
}

export const scanState = signal<ScanState>({
  progress: null,
  roots: [],
  flatNodes: [],
  topFiles: [],
  workingSet: new Set(),
  scanId: 0,
  isScanning: false,
  error: null,
});

export function startScan(scanId: number) {
  scanState.value = {
    ...scanState.value,
    scanId,
    isScanning: true,
    error: null,
    progress: {
      phase: 'scanning',
      scannedPaths: 0,
      totalSize: 0,
      elapsedMs: 0,
    },
    roots: [],
    flatNodes: [],
    topFiles: [],
    workingSet: new Set(),
  };
}

export function updateProgress(progress: ScanProgress) {
  scanState.value = {
    ...scanState.value,
    progress,
  };
}

export function addEntry(entry: FileNode) {
  const current = scanState.value;
  const newRoots = [...current.roots];
  const idx = newRoots.findIndex((r) => r.id === entry.id);
  if (idx >= 0) {
    newRoots[idx] = entry;
  } else {
    newRoots.push(entry);
  }
  scanState.value = {
    ...current,
    roots: newRoots,
  };
}

export function setWorkingSet(names: string[]) {
  scanState.value = {
    ...scanState.value,
    workingSet: new Set(names),
  };
}

export function setTopFiles(topFiles: Array<{ path: string; size: number }>) {
  scanState.value = {
    ...scanState.value,
    topFiles,
  };
}

export function completeScan(total: number, skipped: number, roots: FileNode[]) {
  const flat = flattenNodes(roots);
  scanState.value = {
    ...scanState.value,
    isScanning: false,
    progress: {
      phase: 'completed',
      scannedPaths: roots.length,
      totalSize: total,
      elapsedMs: scanState.value.progress?.elapsedMs ?? 0,
    },
    roots,
    flatNodes: flat,
    topFiles: scanState.value.topFiles,
  };
}

export function cancelScan() {
  scanState.value = {
    ...scanState.value,
    isScanning: false,
    progress: {
      phase: 'cancelled',
      scannedPaths: 0,
      totalSize: 0,
      elapsedMs: 0,
    },
  };
}

export function setError(message: string) {
  scanState.value = {
    ...scanState.value,
    isScanning: false,
    error: message,
    progress: {
      phase: 'error',
      scannedPaths: 0,
      totalSize: 0,
      elapsedMs: 0,
    },
  };
}

export function flattenNodes(nodes: FileNode[]): FileNode[] {
  const result: FileNode[] = [];
  function walk(n: FileNode) {
    result.push(n);
    if (n.isDirectory && n.children) {
      for (const child of n.children) walk(child);
    }
  }
  for (const n of nodes) walk(n);
  return result;
}

export const totalScannedSize = computed(() => scanState.value.progress?.totalSize ?? 0);
export const isScanning = computed(() => scanState.value.isScanning);
export const scanError = computed(() => scanState.value.error);