export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  const text = value.toFixed(decimals).replace(/\.0$/, '');
  return `${text} ${units[i]}`;
}

export function formatBytesShort(bytes: number): string {
  return formatBytes(bytes, 1);
}

export function formatPercent(value: number, total: number): string {
  if (total === 0) return '0%';
  return `${Math.round((value / total) * 100)}%`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return '—';
  const date = new Date(ts);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function kindLabel(kind: string | undefined, isDirectory?: boolean): string {
  if (isDirectory) return 'Folder';
  switch (kind) {
    case 'folder': return 'Folder';
    case 'disk-image': return 'Disk image';
    case 'archive': return 'Archive';
    case 'cache': return 'Cache';
    case 'log': return 'Log';
    case 'database': return 'Database';
    case 'binary': return 'Binary';
    case 'source': return 'Source code';
    case 'document': return 'Document';
    case 'media': return 'Media';
    default: return 'File';
  }
}

export function formatDateTime(ts: number): string {
  const date = new Date(ts);
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function debounce<T extends (...args: unknown[]) => void>(
  fn: T,
  ms: number
): T & { cancel: () => void } {
  let timeoutId: ReturnType<typeof setTimeout>;
  const debounced = ((...args: unknown[]) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), ms);
  }) as T & { cancel: () => void };
  debounced.cancel = () => clearTimeout(timeoutId);
  return debounced;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function sortBy<T>(array: T[], key: keyof T | ((item: T) => number | string), direction: 'asc' | 'desc' = 'asc'): T[] {
  const getValue = typeof key === 'function' ? key : (item: T) => item[key];
  return [...array].sort((a, b) => {
    const va = getValue(a);
    const vb = getValue(b);
    if (va < vb) return direction === 'asc' ? -1 : 1;
    if (va > vb) return direction === 'asc' ? 1 : -1;
    return 0;
  });
}