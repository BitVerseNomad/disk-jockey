export type FileKind =
  | 'folder'
  | 'disk-image'
  | 'archive'
  | 'cache'
  | 'log'
  | 'database'
  | 'binary'
  | 'source'
  | 'document'
  | 'media'
  | 'other';

export interface FileNode {
  id: string;
  name: string;
  path: string;
  parentId: string | null;
  isDirectory: boolean;
  size: number;
  logicalSize?: number;
  itemCount: number;
  modified: number;
  created: number;
  kind: FileKind;
  depth: number;
  percentOfParent?: number;
}

export interface DiskInfo {
  totalBytes: number;
  freeBytes: number;
  usedBytes: number;
  volumes: VolumeInfo[];
}

export interface VolumeInfo {
  name: string;
  mountPoint: string;
  totalBytes: number;
  freeBytes: number;
}

export interface ScanProgress {
  phase: 'scanning' | 'completed' | 'error' | 'cancelled';
  scannedPaths: number;
  totalSize: number;
  currentPath?: string;
  elapsedMs: number;
  error?: string;
}

export type ViewMode = 'table' | 'treemap' | 'largest';

export interface TableColumn {
  key: string;
  label: string;
  width: string;
  align: 'left' | 'right';
  visible: boolean;
  sortable: boolean;
}

export type SortDirection = 'asc' | 'desc';

export interface SortState {
  column: string;
  direction: SortDirection;
}

export interface FilterState {
  query: string;
  minSize: number | null;
  sparseOnly: boolean;
  viewMode: ViewMode;
}

export interface CollectorItem {
  id: string;
  name: string;
  path: string;
  size: number;
  kind: FileKind;
}