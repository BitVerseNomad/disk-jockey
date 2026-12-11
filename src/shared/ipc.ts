export interface FileNode {
  id: string;
  name: string;
  path: string;
  parentId: string | null;
  isDirectory: boolean;
  isDir?: boolean;        // alias for isDirectory
  size: number;           // allocated bytes (what du reports)
  logicalSize?: number;   // actual bytes (for sparse files)
  itemCount: number;      // children count for dirs, 1 for files
  items?: number;         // alias for itemCount
  modified: number;       // epoch ms
  created: number;        // epoch ms
  kind: FileKind;
  depth: number;
  percentOfParent?: number;
  children?: FileNode[];
}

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

export interface ScanProgress {
  phase: 'scanning' | 'completed' | 'error' | 'cancelled';
  scannedPaths: number;
  totalSize: number;
  currentPath?: string;
  elapsedMs: number;
  error?: string;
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

export interface CollectorItem {
  id: string;
  name: string;
  path: string;
  size: number;
  kind: FileKind;
}

export type ViewMode = 'table' | 'treemap' | 'largest';

export interface TableColumn {
  key: string;
  label: string;
  width: string;
  align: 'left' | 'right' | 'center';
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
  minSize: number | null;   // bytes, null = any
  sparseOnly: boolean;
  viewMode: ViewMode;
}

export interface SelectionState {
  selectedIds: Set<string>;
  anchorId: string | null;
  lastClickedId: string | null;
}

export interface InspectorState {
  node: FileNode | null;
  preview: PreviewData | null;
}

export interface PreviewData {
  type: 'image' | 'text' | 'icon';
  data: string;          // data URI for image, text snippet, or icon name
  mimeType?: string;
}

export interface CollectorState {
  items: CollectorItem[];
}

export interface ContextMenuAction {
  label: string;
  action: string;
  disabled?: boolean;
  dangerous?: boolean;
}

// Main -> Renderer channels
export interface MainToRendererChannels {
  'scan:progress': ScanProgress;
  'scan:complete': FileNode[];      // root nodes
  'disk:info': DiskInfo;
  'item:opened': void;
  'item:revealed': void;
  'item:trashed': string[];         // ids
  'item:deleted': string[];         // ids
  'error': string;
}

// Renderer -> Main channels
export interface RendererToMainChannels {
  'scan:start': string;             // path to scan
  'scan:stop': void;
  'item:open': string;              // id
  'item:reveal': string;            // id
  'item:trash': string[];           // ids
  'item:delete': string[];          // ids
  'disk:info': void;
  'app:homeDir': void;
}

// IPC type helpers
export type MainChannel = keyof MainToRendererChannels;
export type RendererChannel = keyof RendererToMainChannels;

export interface IPCPayloadMap {
  'scan:progress': ScanProgress;
  'scan:complete': FileNode[];
  'disk:info': DiskInfo;
  'item:opened': void;
  'item:revealed': void;
  'item:trashed': string[];
  'item:deleted': string[];
  'error': string;
  'scan:start': string;
  'scan:stop': void;
  'item:open': string;
  'item:reveal': string;
  'item:trash': string[];
  'item:delete': string[];
  'app:homeDir': void;
}