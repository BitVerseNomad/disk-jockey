import { h } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { useSignal, useSignalEffect } from '@preact/signals';
import { diskApi } from './api/diskApi.js';
import { formatBytes, formatDate, kindLabel } from './utils/format.js';
import { viewState, setTheme, initTheme } from './stores/view.js';
import type { FileNode, FileKind, DiskInfo } from '../shared/ipc.js';

/* Disk Jockey renderer — 1:1 port of the Open Design dj-deepseek final design
   (docs/design/prototype/dj-deepseek-final.html). Real scan data via diskApi;
   no mock data is ever presented as real. */

type ViewMode = 'map' | 'list';
type Scope = 'mac' | 'folder' | 'volume';
interface SearchRow { name: string; path: string; size: number; logicalSize: number; modified: number; isDir: boolean; kind: FileKind; }
interface CtxMenu { x: number; y: number; kind: 'item' | 'empty'; targetId: string | null; }
interface Banner { text: string; actionLabel?: string; action?: () => void; }

const isDirOf = (n: FileNode) => !!(n.isDir || n.isDirectory);
const leafOf = (p: string) => p.split('/').filter(Boolean).pop() ?? p;
const parentOf = (p: string) => { const s = p.replace(/\/+$/, ''); const i = s.lastIndexOf('/'); return i <= 0 ? '/' : s.slice(0, i); };
const joinPath = (base: string, name: string) => (base === '/' ? `/${name}` : `${base.replace(/\/+$/, '')}/${name}`);

function relativeToHome(p: string, home: string): string {
  if (p === home) return '~';
  if (p.startsWith(home + '/')) return '~' + p.slice(home.length);
  return p;
}
function relativePath(fromDir: string, to: string): string {
  const from = fromDir.split('/').filter(Boolean);
  const dest = to.split('/').filter(Boolean);
  let i = 0;
  while (i < from.length && i < dest.length && from[i] === dest[i]) i++;
  const parts = [...Array(from.length - i).fill('..'), ...dest.slice(i)];
  return parts.length ? parts.join('/') : '.';
}
function annularSector(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const x0 = cx + r1 * Math.cos(a0), y0 = cy + r1 * Math.sin(a0);
  const x1 = cx + r1 * Math.cos(a1), y1 = cy + r1 * Math.sin(a1);
  const x2 = cx + r0 * Math.cos(a1), y2 = cy + r0 * Math.sin(a1);
  const x3 = cx + r0 * Math.cos(a0), y3 = cy + r0 * Math.sin(a0);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r1} ${r1} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)} A ${r0} ${r0} 0 ${large} 0 ${x3.toFixed(2)} ${y3.toFixed(2)} Z`;
}
async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fallback below */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

function fileIcon(n: FileNode) {
  const cls = `file-icon file-icon--${isDirOf(n) ? 'folder' : n.kind}`;
  if (isDirOf(n)) return <svg className={cls} viewBox="0 0 24 24" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></svg>;
  return <svg className={cls} viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>;
}

export function App() {
  const nodes = useSignal<FileNode[]>([]);
  const currentPath = useSignal('/');
  const parentTotal = useSignal(0);
  const historyArr = useSignal<string[]>([]);
  const historyIdx = useSignal(-1);
  const selected = useSignal<Set<string>>(new Set());
  const primaryId = useSignal<string | null>(null);
  const anchorId = useSignal<string | null>(null);
  const hoverNode = useSignal<FileNode | null>(null);
  const inspected = useSignal<FileNode | null>(null);
  const preview = useSignal<{ thumbnail: string | null; textPreview: string | null } | null>(null);
  const viewMode = useSignal<ViewMode>('list');
  const blooming = useSignal(false);
  const query = useSignal('');
  const scope = useSignal<Scope>('mac');
  const searchResults = useSignal<SearchRow[] | null>(null);
  const searching = useSignal(false);
  const showHidden = useSignal(false);
  const sort = useSignal<{ key: string; dir: 'asc' | 'desc' }>({ key: 'size', dir: 'desc' });
  const scanning = useSignal(false);
  const scanError = useSignal<string | null>(null);
  const scannedText = useSignal('');
  const diskInfo = useSignal<DiskInfo | null>(null);
  const homeDirStr = useSignal('');
  const homeSizes = useSignal<Record<string, number>>({});
  const clipboard = useSignal<{ mode: 'copy' | 'cut'; paths: string[] } | null>(null);
  const renamingId = useSignal<string | null>(null);
  const lastCreatedId = useSignal<string | null>(null);
  const ctxMenu = useSignal<CtxMenu | null>(null);
  const openMenu = useSignal<'scope' | 'new' | 'copypath' | null>(null);
  const deleteTargets = useSignal<FileNode[] | null>(null);
  const collision = useSignal<{ paths: string[]; mode: 'copy' | 'move' } | null>(null);
  const busyPaste = useSignal(false);
  const quickLookIdx = useSignal<number | null>(null);
  const banner = useSignal<Banner | null>(null);
  const statusMsg = useSignal<string | null>(null);
  const pathDraft = useSignal('');
  const cleanups = useRef<Array<() => void>>([]);
  const pendingSelect = useRef<string[] | null>(null);
  const scanStart = useRef(0);
  const scanIdRef = useRef(0);
  const renameGuard = useRef<string | null>(null);
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  const workingNames = useSignal<string[]>([]);

  /* FDA state: null = not asked yet; true = granted; false = continue without */
  const fdaGranted = useSignal<boolean | null>(null);
  const fdaModal = useSignal<{ pendingDir: string; skipProtectedOnContinue: boolean } | null>(null);
  const fdaRetryFailed = useSignal(false);
  const fdaDismissed = useRef(false);
  const permBanner = useSignal<{ count: number } | null>(null);

  /* Scan progressive state (mirrors prototype) */
  const scanProgress = useSignal<{ running: boolean; found: number; pending: Set<string>; order: FileNode[]; lockedInView: number; startedAt: number; justMeasured: string | null; timers: number[] }>({ running: false, found: 0, pending: new Set<string>(), order: [], lockedInView: 0, startedAt: 0, justMeasured: null, timers: [] });

  useSignalEffect(() => { document.documentElement.setAttribute('data-theme', viewState.value.theme); });

  const runCleanups = () => { cleanups.current.forEach((fn) => { try { fn(); } catch { /* noop */ } }); cleanups.current = []; };

  const handleScan = (dir: string, record = true, opts?: { skipProtected?: boolean }) => {
    pathDraft.value = dir;
    if (!diskApi) { currentPath.value = dir; return; }
    runCleanups();
    const id = Date.now();
    scanIdRef.current = id;
    scanStart.current = Date.now();
    if (record) {
      const h = historyArr.value.slice(0, historyIdx.value + 1);
      if (h[h.length - 1] !== dir) { h.push(dir); historyArr.value = h; historyIdx.value = h.length - 1; }
    }
    currentPath.value = dir;
    nodes.value = [];
    parentTotal.value = 0;
    selected.value = new Set();
    primaryId.value = null; anchorId.value = null;
    inspected.value = null; hoverNode.value = null; preview.value = null;
    renamingId.value = null; lastCreatedId.value = null;
    scanError.value = null;
    workingNames.value = [];
    scanning.value = true;
    blooming.value = true;
    setTimeout(() => { blooming.value = false; }, 300);
    const isHomeScan = dir === homeDirStr.value;

    /* Build progressive scan state from nodes as they arrive */
    scanProgress.value = { running: true, found: 0, pending: new Set(), order: [], lockedInView: 0, startedAt: Date.now(), justMeasured: null as string | null, timers: [] };

    cleanups.current.push(diskApi.onEntry((entry) => {
      if (scanIdRef.current !== id) return;
      nodes.value = [...nodes.value.filter((n) => n.id !== entry.id), entry];
      if (isHomeScan) homeSizes.value = { ...homeSizes.value, [entry.path]: entry.size };

      /* Add to progressive scan state */
      const sp = scanProgress.value;
      if (!entry.needsPermission) {
        sp.pending.add(entry.id);
        sp.order.push(entry);
      } else {
        sp.lockedInView++;
      }
    }));
    cleanups.current.push(diskApi.onWorking((names) => {
      if (scanIdRef.current !== id) return;
      workingNames.value = names;
    }));
    cleanups.current.push(diskApi.onDone((payload) => {
      if (payload.scanId !== id) return;
      parentTotal.value = payload.total || 1;
      scanning.value = false;
      scannedText.value = `Scanned in ${((Date.now() - scanStart.current) / 1000).toFixed(1)}s`;
      nodes.value = nodes.value.map((n) => ({ ...n, percentOfParent: payload.total ? (n.size / payload.total) * 100 : 0 }));
      if (pendingSelect.current?.length) {
        selected.value = new Set(pendingSelect.current);
        primaryId.value = pendingSelect.current[0] ?? null;
        anchorId.value = pendingSelect.current[pendingSelect.current.length - 1] ?? null;
        const first = nodes.value.find((n) => n.id === primaryId.value);
        if (first) inspected.value = first;
        pendingSelect.current = null;
      }
      const sp = scanProgress.value;
      sp.running = false;
      sp.pending.clear();
      const locked = nodes.value.filter((n) => n.needsPermission).length;
      if (locked > 0 && fdaGranted.value !== true) {
        permBanner.value = { count: locked };
      }
    }));
    cleanups.current.push(diskApi.onError((payload) => {
      if (payload.scanId !== id) return;
      scanning.value = false;
      scanError.value = payload.message;
    }));
    const skipProtected = opts?.skipProtected ?? fdaGranted.value !== true;
    diskApi.scan(id, dir, skipProtected);
    diskApi.diskInfo(dir).then((info) => { if (info && scanIdRef.current === id) diskInfo.value = info; }).catch(() => {});
    void diskApi.hasFullDiskAccess().then((v) => { fdaGranted.value = v; }).catch(() => {});
  };

  const continueWithoutFDA = () => {
    const pending = fdaModal.value;
    fdaDismissed.current = true;
    fdaModal.value = null;
    fdaRetryFailed.value = false;
    if (pending) handleScan(pending.pendingDir, true, { skipProtected: pending.skipProtectedOnContinue });
  };

  const grantedScanFDA = async () => {
    if (!diskApi) return;
    const api = diskApi;
    const ok = await api.hasFullDiskAccess().catch(() => false);
    fdaGranted.value = ok;
    if (!ok) { fdaRetryFailed.value = true; return; }
    const pending = fdaModal.value;
    fdaDismissed.current = true;
    fdaModal.value = null;
    fdaRetryFailed.value = false;
    if (pending) handleScan(pending.pendingDir, true, { skipProtected: false });
  };

  const guardPermission = (node: FileNode): boolean => {
    if (!node.needsPermission || fdaGranted.value === true) return false;
    fdaRetryFailed.value = false;
    fdaModal.value = { pendingDir: node.path, skipProtectedOnContinue: false };
    return true;
  };

  const findNode = (id: string | null) => (id ? nodes.value.find((n) => n.id === id) ?? null : null);

  const loadPreview = (node: FileNode | null) => {
    preview.value = null;
    if (!diskApi || !node || isDirOf(node)) return;
    diskApi.preview(node.path).then((p) => {
      if (inspected.value?.id === node.id) preview.value = { thumbnail: p.thumbnail, textPreview: p.textPreview };
    }).catch(() => {});
  };

  const inspect = (node: FileNode) => {
    inspected.value = node;
    loadPreview(node);
  };

  const selectSingle = (node: FileNode, alsoInspect = true) => {
    selected.value = new Set([node.id]);
    primaryId.value = node.id;
    anchorId.value = node.id;
    if (alsoInspect) inspect(node);
  };

  const toggleChecked = (node: FileNode) => {
    const next = new Set(selected.value);
    if (next.has(node.id)) next.delete(node.id); else next.add(node.id);
    selected.value = next;
    primaryId.value = node.id;
    inspect(node);
  };

  const openNode = (node: FileNode) => {
    if (isDirOf(node)) { if (guardPermission(node)) return; handleScan(node.path); return; }
    if (diskApi) void diskApi.openItem(node.path).catch(() => banner.value = { text: `Could not open "${node.name}".`, actionLabel: 'Try again', action: () => openNode(node) });
  };

  const revealNode = (node: FileNode) => { if (diskApi) void diskApi.reveal(node.path).catch(() => {}); };

  const copyPathOf = async (node: FileNode, kind: 'absolute' | 'home' | 'current') => {
    const text = kind === 'absolute' ? node.path : kind === 'home' ? relativeToHome(node.path, homeDirStr.value) : relativePath(currentPath.value, node.path);
    const ok = await copyText(text);
    statusMsg.value = ok ? `Path copied: ${text}` : `Could not copy path: ${text}`;
    setTimeout(() => { if (statusMsg.value?.startsWith('Path copied')) statusMsg.value = null; }, 2600);
  };

  const removeLocal = (paths: string[]) => {
    const set = new Set(paths);
    nodes.value = nodes.value.filter((n) => !set.has(n.path));
    selected.value = new Set([...selected.value].filter((id) => !set.has(id)));
    if (primaryId.value && set.has(primaryId.value)) primaryId.value = [...selected.value][0] ?? null;
    if (inspected.value && set.has(inspected.value.path)) { inspected.value = null; preview.value = null; }
  };

  const targetsForDelete = (): FileNode[] => {
    const sel = nodes.value.filter((n) => selected.value.has(n.id));
    if (sel.length) return sel;
    const prim = findNode(primaryId.value);
    if (prim) return [prim];
    if (inspected.value && inspected.value.id === primaryId.value) return [inspected.value];
    return [];
  };

  const trashNodes = async (targets: FileNode[]) => {
    if (!diskApi || !targets.length) return;
    try {
      const res = await diskApi.trash(targets.map((t) => t.path));
      const donePaths = res.done.map((d) => d.path);
      if (donePaths.length) {
        removeLocal(donePaths);
        const pairs = res.done.filter((d) => d.dest).map((d) => ({ from: d.path, dest: d.dest }));
        const api = diskApi;
        banner.value = {
          text: `Moved ${donePaths.length} item${donePaths.length === 1 ? '' : 's'} to Trash.`,
          actionLabel: 'Put Back',
          action: () => { if (api) void api.restore(pairs).then(() => handleScan(currentPath.value, false)); },
        };
        setTimeout(() => { if (banner.value?.text.startsWith('Moved')) banner.value = null; }, 8000);
      }
      if (res.errors.length) banner.value = { text: `Could not trash: ${res.errors[0].message}`, actionLabel: 'Try again', action: () => void trashNodes(targets) };
    } catch { banner.value = { text: 'Trash failed. Please try again.', actionLabel: 'Try again', action: () => void trashNodes(targets) }; }
  };

  const confirmDelete = async () => {
    const targets = deleteTargets.value;
    deleteTargets.value = null;
    if (!diskApi || !targets?.length) return;
    try {
      const res = await diskApi.deleteItems(targets.map((t) => t.path), true);
      const donePaths = res.done.map((d) => d.path);
      if (donePaths.length) removeLocal(donePaths);
      if (res.errors.length) banner.value = { text: `Could not delete: ${res.errors[0].message}`, actionLabel: 'Try again', action: () => { deleteTargets.value = targets; } };
    } catch { banner.value = { text: 'Delete failed. Please try again.', actionLabel: 'Try again', action: () => confirmDelete() }; }
  };

  const failBanner = (text: string, retry?: () => void) => { banner.value = { text, actionLabel: retry ? 'Try again' : undefined, action: retry }; };

  const createNew = async (kind: 'folder' | 'text' | 'template') => {
    if (!diskApi) return;
    try {
      const created = await diskApi.createItem(currentPath.value, kind);
      const node: FileNode = {
        id: created.path, name: created.name, path: created.path, parentId: currentPath.value,
        isDirectory: created.isDir, isDir: created.isDir, size: created.size, logicalSize: created.size,
        itemCount: created.isDir ? 0 : 1, items: created.isDir ? 0 : 1,
        modified: created.modified, created: created.modified, kind: created.kind, depth: 0, percentOfParent: 0,
      };
      nodes.value = [node, ...nodes.value];
      lastCreatedId.value = node.id;
      selectSingle(node, false);
      inspected.value = node;
      renamingId.value = node.id;
      viewMode.value = 'list';
    } catch (err) {
      failBanner(`Could not create item: ${(err as Error).message}`, () => void createNew(kind));
    }
  };

  const commitRename = async (node: FileNode, raw: string) => {
    if (renameGuard.current === node.id) return;
    const name = raw.trim();
    renamingId.value = null;
    if (!name || name === node.name) return;
    renameGuard.current = node.id;
    try {
      if (!diskApi) return;
      const res = await diskApi.renameItem(node.path, name);
      nodes.value = nodes.value.map((n) => (n.id === node.id ? { ...n, id: res.path, path: res.path, name: res.name } : n));
      const next = new Set([...selected.value].map((s) => (s === node.id ? res.path : s)));
      selected.value = next;
      if (primaryId.value === node.id) primaryId.value = res.path;
      if (anchorId.value === node.id) anchorId.value = res.path;
      if (inspected.value?.id === node.id) inspected.value = { ...inspected.value, id: res.path, path: res.path, name: res.name };
    } catch (err) {
      failBanner((err as Error).message, () => { renamingId.value = node.id; });
    } finally { renameGuard.current = null; }
  };

  const clipboardTargets = (): FileNode[] => targetsForDelete();

  const doPaste = async (paths: string[], mode: 'copy' | 'move', policy: 'skip' | 'keepBoth' | 'replace') => {
    if (!diskApi || !paths.length) return;
    busyPaste.value = true;
    try {
      const res = await diskApi.copyMove(paths, currentPath.value, mode, policy);
      if (res.done.length) {
        pendingSelect.current = res.done.map((d) => d.to);
        if (mode === 'move') clipboard.value = null;
        handleScan(currentPath.value, false);
      }
      if (res.errors.length) failBanner(`${mode === 'move' ? 'Move' : 'Copy'} failed: ${res.errors[0].message}`, () => void doPaste(paths, mode, policy));
    } catch (err) {
      failBanner(`${mode === 'move' ? 'Move' : 'Copy'} failed: ${(err as Error).message}`, () => void doPaste(paths, mode, policy));
    } finally { busyPaste.value = false; }
  };

  const paste = (modeOverride?: 'copy' | 'move') => {
    const clip = clipboard.value;
    if (!clip) return;
    const mode = modeOverride ?? (clip.mode === 'cut' ? 'move' : 'copy');
    let paths = [...clip.paths];
    if (mode === 'move') paths = paths.filter((p) => parentOf(p) !== currentPath.value);
    if (!paths.length) { failBanner('Those items are already in this folder.'); return; }
    const names = new Set(nodes.value.map((n) => n.name));
    const hasCollision = paths.some((p) => names.has(leafOf(p)));
    if (hasCollision) { collision.value = { paths, mode }; return; }
    void doPaste(paths, mode, 'skip');
  };

  const goBack = () => { const i = historyIdx.value; if (i > 0) { historyIdx.value = i - 1; handleScan(historyArr.value[i - 1], false); } };
  const goForward = () => { const i = historyIdx.value; if (i < historyArr.value.length - 1) { historyIdx.value = i + 1; handleScan(historyArr.value[i + 1], false); } };
  const goUp = () => { const parent = parentOf(currentPath.value); if (parent !== currentPath.value) handleScan(parent); };

  const visibleList = (): FileNode[] => {
    let list = nodes.value.filter((n) => showHidden.value || !n.name.startsWith('.'));
    if (query.value && scope.value === 'folder') {
      const q = query.value.toLowerCase();
      list = list.filter((n) => n.name.toLowerCase().includes(q));
    }
    /* During scanning, keep arrival order (stable) to prevent jumping rows */
    if (scanning.value) return list;
    const { key, dir } = sort.value;
    const val = (n: FileNode): number | string => key === 'name' ? n.name.toLowerCase() : key === 'pct' ? (n.percentOfParent ?? 0) : key === 'modified' ? n.modified : key === 'items' ? (n.itemCount ?? 0) : n.size;
    return [...list].sort((a, b) => { const va = val(a), vb = val(b); const cmp = va < vb ? -1 : va > vb ? 1 : 0; return dir === 'asc' ? cmp : -cmp; });
  };

  const toNode = (r: SearchRow): FileNode => ({
    id: r.path, name: r.name, path: r.path, parentId: parentOf(r.path), isDirectory: r.isDir, isDir: r.isDir,
    size: r.size, logicalSize: r.logicalSize, itemCount: r.isDir ? 0 : 1, items: r.isDir ? 0 : 1,
    modified: r.modified, created: r.modified, kind: r.kind, depth: 0,
  });

  const volumeRootFor = (p: string): string => {
    const vols = diskInfo.value?.volumes ?? [];
    let best = '/';
    for (const v of vols) {
      const m = v.mountPoint;
      if ((p === m || p.startsWith(m.endsWith('/') ? m : m + '/')) && m.length > best.length) best = m;
    }
    return best;
  };

  useEffect(() => {
    const q = query.value.trim();
    if (!q || !diskApi) { searchResults.value = null; return; }
    const timer = setTimeout(() => {
      if (scope.value === 'folder') {
        const low = q.toLowerCase();
        searchResults.value = nodes.value.filter((n) => n.name.toLowerCase().includes(low))
          .map((n) => ({ name: n.name, path: n.path, size: n.size, logicalSize: n.logicalSize ?? n.size, modified: n.modified, isDir: isDirOf(n), kind: n.kind }))
          .sort((a, b) => b.size - a.size);
        return;
      }
      searching.value = true;
      const onlyIn = scope.value === 'volume' ? volumeRootFor(currentPath.value) : undefined;
      const api = diskApi;
      if (api) api.searchByName(q, onlyIn).then((r) => { searchResults.value = r; }).catch(() => { searchResults.value = []; }).finally(() => { searching.value = false; });
    }, 300);
    return () => clearTimeout(timer);
  }, [query.value, scope.value, currentPath.value]);

  const qlItems = (): FileNode[] => (searchResults.value ? searchResults.value.map(toNode) : visibleList());
  const openQuickLookFor = (node: FileNode) => {
    const items = qlItems();
    const idx = items.findIndex((n) => n.path === node.path);
    quickLookIdx.value = idx >= 0 ? idx : 0;
    inspect(node);
  };
  const focusRow = (id: string) => {
    setTimeout(() => {
      const sel = typeof CSS !== 'undefined' && CSS.escape ? `[data-id="${CSS.escape(id)}"]` : null;
      const el = sel ? document.querySelector(sel) : null;
      (el as HTMLElement | null)?.focus();
    }, 0);
  };

  const handleKey = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    const typing = !!target?.closest?.('input, textarea, [contenteditable="true"]');
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key;
    if (k === 'Escape') {
      if (fdaModal.value) { continueWithoutFDA(); return; }
      if (quickLookIdx.value !== null) { quickLookIdx.value = null; return; }
      if (deleteTargets.value) { deleteTargets.value = null; return; }
      if (collision.value) { collision.value = null; return; }
      if (ctxMenu.value) { ctxMenu.value = null; return; }
      if (openMenu.value) { openMenu.value = null; return; }
      return;
    }
    if (mod && k === 'ArrowLeft') { e.preventDefault(); goBack(); return; }
    if (mod && k === 'ArrowRight') { e.preventDefault(); goForward(); return; }
    if (mod && (k === '[')) { e.preventDefault(); goBack(); return; }
    if (mod && (k === ']')) { e.preventDefault(); goForward(); return; }
    if (mod && k === 'ArrowUp') { e.preventDefault(); goUp(); return; }
    if (mod && k === 'ArrowDown') {
      e.preventDefault();
      const node = findNode(primaryId.value) ?? inspected.value;
      if (node) openNode(node);
      return;
    }
    if (mod && (k === 'f' || k === 'F')) { e.preventDefault(); const el = document.getElementById('searchInput'); el?.focus(); (el as HTMLInputElement | null)?.select(); return; }
    if (mod && (k === 'l' || k === 'L')) { e.preventDefault(); const el = document.getElementById('pathInput'); el?.focus(); (el as HTMLInputElement | null)?.select(); return; }
    if (mod && e.shiftKey && (k === 'g' || k === 'G')) { e.preventDefault(); const el = document.getElementById('pathInput'); el?.focus(); (el as HTMLInputElement | null)?.select(); return; }
    if (mod && e.shiftKey && (k === 'n' || k === 'N')) { e.preventDefault(); void createNew('folder'); return; }
    if (e.ctrlKey && e.metaKey && !e.shiftKey && (k === 'n' || k === 'N')) { e.preventDefault(); void createNew('text'); return; }
    if (!typing && mod && !e.altKey && (k === 'c' || k === 'C')) {
      const t = clipboardTargets(); if (t.length) { e.preventDefault(); clipboard.value = { mode: 'copy', paths: t.map((n) => n.path) }; statusMsg.value = `Copied ${t.length} item${t.length === 1 ? '' : 's'}`; setTimeout(() => { statusMsg.value = null; }, 2000); }
      return;
    }
    if (!typing && mod && !e.altKey && (k === 'x' || k === 'X')) {
      const t = clipboardTargets(); if (t.length) { e.preventDefault(); clipboard.value = { mode: 'cut', paths: t.map((n) => n.path) }; statusMsg.value = `${t.length} item${t.length === 1 ? '' : 's'} ready to move`; setTimeout(() => { statusMsg.value = null; }, 2000); }
      return;
    }
    if (!typing && mod && e.altKey && (k === 'v' || k === 'V')) { e.preventDefault(); paste('move'); return; }
    if (!typing && mod && !e.altKey && (k === 'v' || k === 'V')) { e.preventDefault(); paste('copy'); return; }
    if (!typing && mod && (k === 'Backspace' || k === 'Delete')) { e.preventDefault(); void trashNodes(clipboardTargets()); return; }
    if (!typing && (k === 'Delete' || k === 'Backspace')) { const t = clipboardTargets(); if (t.length) { e.preventDefault(); void trashNodes(t); } return; }
    if (!typing && k === 'Enter') {
      const node = findNode(primaryId.value) ?? inspected.value;
      if (node && !target?.closest?.('button, a, [role="row"], [role="button"]')) { e.preventDefault(); openNode(node); }
      return;
    }
    if (!typing && k === ' ') {
      const node = findNode(primaryId.value) ?? inspected.value;
      if (node && !target?.closest?.('button, a, [role="row"], [role="button"]')) { e.preventDefault(); openQuickLookFor(node); }
      return;
    }
    if (!typing && (k === 'ArrowDown' || k === 'ArrowUp' || k === 'PageDown' || k === 'PageUp' || k === 'Home' || k === 'End')) {
      const list = visibleList();
      if (!list.length) return;
      e.preventDefault();
      const cur = list.findIndex((n) => n.id === primaryId.value);
      let next = cur;
      if (k === 'ArrowDown') next = Math.min(list.length - 1, cur + 1);
      else if (k === 'ArrowUp') next = Math.max(0, cur - 1);
      else if (k === 'PageDown') next = Math.min(list.length - 1, (cur < 0 ? -1 : cur) + 5);
      else if (k === 'PageUp') next = Math.max(0, cur - 10 + 5);
      else if (k === 'Home') next = 0;
      else if (k === 'End') next = list.length - 1;
      if (next < 0) next = 0;
      const node = list[next];
      if (node) { selectSingle(node); focusRow(node.id); }
    }
  };
  keyHandlerRef.current = handleKey;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', onKey);
    const onMouse = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t?.closest?.('.menu-wrap, .ctx-menu, .inspector-copy-wrap')) { ctxMenu.value = null; openMenu.value = null; }
    };
    document.addEventListener('mousedown', onMouse);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onMouse); };
  }, []);

  const sidebarRef = useRef<HTMLElement | null>(null);
  const inspectorRef = useRef<HTMLElement | null>(null);
  const startResize = (kind: 'sidebar' | 'inspector') => (e: any) => {
    e.preventDefault();
    const el = kind === 'sidebar' ? sidebarRef.current : inspectorRef.current;
    if (!el) return;
    const startX = e.clientX;
    const startW = el.getBoundingClientRect().width;
    const move = (ev: MouseEvent) => {
      const delta = kind === 'sidebar' ? ev.clientX - startX : startX - ev.clientX;
      const w = Math.max(170, Math.min(430, startW + delta));
      document.documentElement.style.setProperty(kind === 'sidebar' ? '--sidebar-w' : '--inspector-w', `${w / 16}rem`);
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const list = visibleList();
  const totalNow = parentTotal.value || list.reduce((s, n) => s + n.size, 0);
  const primaryNode = findNode(primaryId.value);
  const displayNode = hoverNode.value ?? inspected.value ?? primaryNode;
  const isSearchActive = query.value.trim().length > 0;
  const dark = viewState.value.theme === 'dark';
  const vols = diskInfo.value?.volumes ?? [];
  const volNameFor = (p: string) => {
    const root = volumeRootFor(p);
    return vols.find((v) => v.mountPoint === root)?.name ?? 'Macintosh HD';
  };

  const crumbsAll = (() => {
    const parts = currentPath.value.split('/').filter(Boolean);
    const segs = [{ label: volNameFor(currentPath.value), path: '/' }];
    let cur = '';
    for (const part of parts) { cur += '/' + part; segs.push({ label: part, path: cur }); }
    return segs;
  })();
  const crumbs = crumbsAll.length > 5
    ? [crumbsAll[0], crumbsAll[1], { label: '...', path: '', ellipsis: true } as any, ...crumbsAll.slice(-2)]
    : crumbsAll;

  const rangeSelect = (node: FileNode, ordered: FileNode[]) => {
    const anchor = anchorId.value ? ordered.findIndex((n) => n.id === anchorId.value) : -1;
    const idx = ordered.findIndex((n) => n.id === node.id);
    if (anchor < 0 || idx < 0) { selectSingle(node); return; }
    const [a, b] = anchor < idx ? [anchor, idx] : [idx, anchor];
    selected.value = new Set(ordered.slice(a, b + 1).map((n) => n.id));
    primaryId.value = node.id;
    inspect(node);
  };

  const rowClick = (node: FileNode, e: any, ordered: FileNode[]) => {
    if (e.altKey) { void copyPathOf(node, 'absolute'); return; }
    if (e.metaKey || e.ctrlKey) { toggleChecked(node); return; }
    if (e.shiftKey && anchorId.value) { rangeSelect(node, ordered); return; }
    /* Toggle behavior: click selected = deselect, click unselected = select */
    if (primaryId.value === node.id) {
      selected.value = new Set();
      primaryId.value = null;
      anchorId.value = null;
      inspected.value = null;
      hoverNode.value = null;
      preview.value = null;
    } else {
      selectSingle(node);
    }
  };

  const rowOpen = (node: FileNode) => {
    if (isDirOf(node)) { if (guardPermission(node)) return; handleScan(node.path); return; }
    selectSingle(node);
    openQuickLookFor(node);
  };

  const openCtxFor = (x: number, y: number, kind: 'item' | 'empty', targetId: string | null) => {
    openMenu.value = null;
    ctxMenu.value = { x: Math.min(x, window.innerWidth - 270), y: Math.min(y, window.innerHeight - 340), kind, targetId };
  };

  const renderRow = (n: FileNode) => {
    const isChecked = selected.value.has(n.id);
    const pct = totalNow ? (n.size / totalNow) * 100 : 0;
    const isCut = clipboard.value?.mode === 'cut' && clipboard.value.paths.includes(n.path);
    const isHiddenItem = showHidden.value && n.name.startsWith('.');
    const sparse = n.logicalSize != null && n.logicalSize !== n.size;
    const measuring = n.measuring === true;
    const locked = n.needsPermission === true;
    return (
      <div
        key={n.id}
        className={`table-row${primaryId.value === n.id ? ' selected' : ''}${isChecked ? ' is-checked' : ''}${lastCreatedId.value === n.id ? ' is-new' : ''}${isCut ? ' is-cut' : ''}${isHiddenItem ? ' is-hidden-item' : ''}${measuring ? ' is-measuring' : ''}${locked ? ' is-locked' : ''}`}
        role="row" data-id={n.id} tabIndex={0}
        aria-selected={primaryId.value === n.id ? 'true' : 'false'}
        onClick={(e: any) => rowClick(n, e, list)}
        onDblClick={(e: any) => { e.preventDefault(); rowOpen(n); }}
        onContextMenu={(e: any) => { e.preventDefault(); e.stopPropagation(); if (!selected.value.has(n.id) && primaryId.value !== n.id) selectSingle(n); openCtxFor(e.clientX, e.clientY, 'item', n.id); }}
        onKeyDown={(e: any) => {
          if (renamingId.value === n.id) return;
          if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); rowOpen(n); }
          else if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); selectSingle(n); openQuickLookFor(n); }
        }}
      >
        <div className="cell cell-name" role="gridcell">
          <div className="file-entry">
            <div className="file-name-row">
              <input
                type="checkbox" className="row-check row-check-float" tabIndex={-1}
                aria-label={`Select ${n.name}`} checked={isChecked}
                onClick={(e: any) => e.stopPropagation()}
                onChange={() => toggleChecked(n)}
              />
              {fileIcon(n)}
              {renamingId.value === n.id ? (
                <input
                  type="text" className="rename-input" defaultValue={n.name}
                  aria-label={`Rename ${n.name}`} spellcheck={false}
                  ref={(el: any) => { if (el) { el.focus(); el.select(); } }}
                  onClick={(e: any) => e.stopPropagation()}
                  onDblClick={(e: any) => e.stopPropagation()}
                  onKeyDown={(e: any) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') { e.preventDefault(); void commitRename(n, e.currentTarget.value); }
                    else if (e.key === 'Escape') { e.preventDefault(); renamingId.value = null; focusRow(n.id); }
                  }}
                  onBlur={(e: any) => { if (renamingId.value === n.id) void commitRename(n, e.currentTarget.value); }}
                />
              ) : (
                <span className="file-name" title={isDirOf(n) ? `${n.name} — double-click to open` : n.name}>{n.name}</span>
              )}
              {isCut ? <span className="cut-badge">Ready to move</span> : null}
              {isHiddenItem ? <span className="hidden-badge">Hidden</span> : null}
              {locked ? <span className="lock-chip"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg> Permission needed</span> : null}
              {measuring && !locked ? <span className="measuring-badge">Measuring...</span> : null}
            </div>
            <span className="file-path">{n.path}</span>
          </div>
        </div>
        <div className="cell cell-size" role="gridcell">
          {locked ? (
            <span className="lock-chip"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg> Permission needed</span>
          ) : measuring && n.size === 0 ? (
            <span className="size-measuring" role="img" aria-label="Measuring size" />
          ) : (
            <span className="size-main">{formatBytes(n.size)}</span>
          )}
          {sparse && !measuring ? <span className="size-sub">on disk {formatBytes(n.size)} / {formatBytes(n.logicalSize ?? 0)} logical</span> : null}
          {measuring && n.size > 0 ? <span className="size-sub">measuring...</span> : null}
        </div>
        <div className="cell cell-pct" role="gridcell" aria-label={`${n.name}: ${pct.toFixed(1)}% of folder`}>
          <div className="pct-bar" aria-hidden="true"><div className="pct-fill" style={{ width: `${Math.min(pct, 100)}%` }} /></div>
        </div>
        <div className="cell cell-modified" role="gridcell">{formatDate(n.modified)}</div>
        <div className="cell cell-items" role="gridcell">{isDirOf(n) ? (n.itemCount ?? 0).toLocaleString('en-US') : '—'}</div>
        <div className="cell cell-chevron" role="gridcell">
          <button
            type="button" className="chev-btn"
            aria-label={isDirOf(n) ? `Open ${n.name}` : `More actions for ${n.name}`}
            title={isDirOf(n) ? 'Double-click to open' : 'More actions'}
            onClick={(e: any) => {
              e.stopPropagation();
              if (isDirOf(n)) { if (guardPermission(n)) return; handleScan(n.path); return; }
              const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
              if (!selected.value.has(n.id) && primaryId.value !== n.id) selectSingle(n);
              openCtxFor(rect.left, rect.bottom + 4, 'item', n.id);
            }}
          >
            <svg className="chevron-icon" viewBox="0 0 24 24" aria-hidden="true">{isDirOf(n) ? <polyline points="9 18 15 12 9 6" /> : <><circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" /></>}</svg>
          </button>
        </div>
      </div>
    );
  };

  /* Unified sidebar: volumes + favorites in one list, with star icons for favorites */
  const sidebarItems = (() => {
    const items: Array<{ name: string; path: string; key: string; isVolume: boolean; isFavorite: boolean; locked?: boolean }> = [];
    (vols.length ? vols : [{ name: 'Macintosh HD', mountPoint: '/', totalBytes: diskInfo.value?.totalBytes ?? 0, freeBytes: diskInfo.value?.freeBytes ?? 0 }]).forEach((v: any) => {
      items.push({ name: v.name, path: v.mountPoint, key: 'volume', isVolume: true, isFavorite: false });
    });
    if (homeDirStr.value) {
      const favs = [
        { name: 'Home', path: homeDirStr.value, key: 'home' },
        { name: 'Desktop', path: joinPath(homeDirStr.value, 'Desktop'), key: 'folder' },
        { name: 'Downloads', path: joinPath(homeDirStr.value, 'Downloads'), key: 'folder' },
        { name: 'Documents', path: joinPath(homeDirStr.value, 'Documents'), key: 'folder' },
        { name: 'Library', path: joinPath(homeDirStr.value, 'Library'), key: 'folder' },
        { name: '.Trash', path: joinPath(homeDirStr.value, '.Trash'), key: 'trash' },
      ];
      favs.forEach((f) => {
        const locked = fdaGranted.value !== true && ['Desktop', 'Documents', 'Downloads'].includes(f.name);
        items.push({ name: f.name, path: f.path, key: f.key, isVolume: false, isFavorite: true, locked });
      });
    }
    return items;
  })();

  const favIcon = (key: string) => key === 'home'
    ? <svg className="sidebar-item-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><polyline points="9 21 9 13 15 13 15 21" /></svg>
    : key === 'trash'
      ? <svg className="sidebar-item-icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
      : <svg className="sidebar-item-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></svg>;

  const starIcon = <svg className="sidebar-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>;

  return (
    <>
    <div className="app-window">
      <a href="#main-content" className="skip-link" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Skip to main content</a>
      <header className="titlebar" data-od-id="titlebar">
        <div className="titlebar-left">
          <div className="app-title">
            <span>Disk Jockey</span>
            <span className="vinyl-mark" aria-hidden="true" />
          </div>
        </div>
        <button
          type="button" className="icon-btn theme-toggle" aria-label="Toggle dark mode" aria-pressed={dark ? 'true' : 'false'} title="Toggle theme"
          onClick={() => setTheme(dark ? 'light' : 'dark')}
        >
          <svg className="sun-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><line x1="12" y1="2" x2="12" y2="4" /><line x1="12" y1="20" x2="12" y2="22" /><line x1="4.9" y1="4.9" x2="6.3" y2="6.3" /><line x1="17.7" y1="17.7" x2="19.1" y2="19.1" /><line x1="2" y1="12" x2="4" y2="12" /><line x1="20" y1="12" x2="22" y2="12" /><line x1="4.9" y1="19.1" x2="6.3" y2="17.7" /><line x1="17.7" y1="6.3" x2="19.1" y2="4.9" /></svg>
          <svg className="moon-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
        </button>
      </header>

      <div className="cmdbar" role="toolbar" aria-label="Main toolbar" data-od-id="command-bar">
        <div className="cmdbar-left" data-od-id="nav-buttons">
          <button type="button" className="nav-btn nav-labeled" id="btnBack" aria-label="Back" title="Back (Cmd+Left)" disabled={historyIdx.value <= 0} onClick={goBack}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg><span className="nav-label">Back</span>
          </button>
          <button type="button" className="nav-btn nav-labeled" id="btnForward" aria-label="Forward" title="Forward (Cmd+Right)" disabled={historyIdx.value >= historyArr.value.length - 1} onClick={goForward}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg><span className="nav-label">Forward</span>
          </button>
        </div>

        <div className="menu-wrap">
          <button
            type="button" className="btn-menu-trigger" id="btnSearchScope" aria-haspopup="listbox" aria-expanded={openMenu.value === 'scope' ? 'true' : 'false'} aria-label="Search scope"
            onClick={() => { ctxMenu.value = null; openMenu.value = openMenu.value === 'scope' ? null : 'scope'; }}
          >
            <span id="searchScopeLabel">{scope.value === 'mac' ? 'This Mac' : scope.value === 'folder' ? 'Current Folder' : 'Current Volume'}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
          </button>
          {openMenu.value === 'scope' ? (
            <div className="menu" id="scopeMenu" role="listbox" aria-label="Search scope">
              {([['mac', 'This Mac', 'Spotlight'], ['folder', 'Current Folder', leafOf(currentPath.value)], ['volume', 'Current Volume', volNameFor(currentPath.value)]] as Array<[Scope, string, string]>).map(([value, label, note]) => (
                <button
                  key={value} type="button" className="menu-item" role="option" aria-selected={scope.value === value ? 'true' : 'false'}
                  onClick={() => { scope.value = value; openMenu.value = null; }}
                >
                  <span className="menu-check" aria-hidden="true">{scope.value === value ? '✓' : ''}</span><span className="menu-label">{label}</span><span className="menu-note">{note}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="search-wrapper">
          <svg className="search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
          <input
            type="search" className="search-input" id="searchInput" placeholder="Search" aria-label="Search files and folders" spellcheck={false}
            value={query.value}
            onInput={(e: any) => { query.value = e.currentTarget.value; }}
            onKeyDown={(e: any) => { if (e.key === 'Escape') { query.value = ''; } }}
          />
          <button
            type="button" className={query.value ? 'search-clear' : 'search-clear is-hidden'} id="btnClearSearch" aria-label="Clear search" title="Clear search"
            onClick={() => { query.value = ''; searchResults.value = null; document.getElementById('searchInput')?.focus(); }}
          >&times;</button>
          <kbd className="search-hint" aria-hidden="true">⌘F</kbd>
        </div>

        <div className="view-toggle" role="group" aria-label="View" data-od-id="view-toggle">
          <button type="button" id="btnViewMap" aria-pressed={viewMode.value === 'map' ? 'true' : 'false'} title="Map view" onClick={() => { viewMode.value = 'map'; }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3.5" /></svg><span className="view-label">Map</span>
          </button>
          <button type="button" id="btnViewList" aria-pressed={viewMode.value === 'list' ? 'true' : 'false'} title="List view" onClick={() => { viewMode.value = 'list'; }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg><span className="view-label">List</span>
          </button>
        </div>

        <div className="menu-wrap">
          <button
            type="button" className="btn-menu-trigger btn-new" id="btnNew" aria-haspopup="menu" aria-expanded={openMenu.value === 'new' ? 'true' : 'false'} aria-label="New item"
            onClick={() => { ctxMenu.value = null; openMenu.value = openMenu.value === 'new' ? null : 'new'; }}
          >
            New<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
          </button>
          {openMenu.value === 'new' ? (
            <div className="menu menu-wide menu-right" id="newMenu" role="menu" aria-label="New" data-od-id="new-menu">
              <button type="button" className="menu-item" role="menuitem" onClick={() => { openMenu.value = null; void createNew('folder'); }}><span className="menu-label">New Folder</span><span className="menu-kbd">Shift+⌘N</span></button>
              <button type="button" className="menu-item" role="menuitem" onClick={() => { openMenu.value = null; void createNew('text'); }}><span className="menu-label">New Text File</span><span className="menu-kbd">Control+⌘N</span></button>
              <div className="menu-sep" role="separator" />
              <button type="button" className="menu-item" role="menuitem" onClick={() => { openMenu.value = null; void createNew('template'); }}><span className="menu-label">New from Template...</span></button>
              <p className="menu-context" id="newMenuContext">Creates in {currentPath.value}</p>
            </div>
          ) : null}
        </div>

        <button
          type="button" className="btn-scan" id="btnScan"
          onClick={() => {
            if (scanning.value) { if (diskApi) diskApi.cancelScan(scanIdRef.current); scanning.value = false; return; }
            if (!diskApi) return;
            void diskApi.chooseFolder().then((dir) => { if (dir) handleScan(dir); }).catch(() => {});
          }}
        >{scanning.value ? 'Stop' : 'Scan folder'}</button>

        <div
          className="disk-gauge" role="img" tabIndex={0}
          title={diskInfo.value ? `Disk usage breakdown: ${formatBytes(diskInfo.value.usedBytes)} used of ${formatBytes(diskInfo.value.totalBytes)} — ${formatBytes(diskInfo.value.freeBytes)} free` : 'Disk usage'}
          aria-label={diskInfo.value ? `Disk usage: ${formatBytes(diskInfo.value.usedBytes)} of ${formatBytes(diskInfo.value.totalBytes)} used, ${formatBytes(diskInfo.value.freeBytes)} free` : 'Disk usage unavailable'}
        >
          <div className="gauge-segments" aria-hidden="true">
            {[...list].sort((a, b) => b.size - a.size).slice(0, 4).map((n, i) => (
              <span key={n.id} className={`seg seg-${i + 1}`} style={{ width: `${diskInfo.value?.usedBytes ? Math.max(2, (n.size / diskInfo.value.usedBytes) * 100) : 10}%` }} />
            ))}
          </div>
          <div className="gauge-text">
            <span className="gauge-used">{diskInfo.value ? `${formatBytes(diskInfo.value.usedBytes)} of ${formatBytes(diskInfo.value.totalBytes)}` : '—'}</span>
            <span className="gauge-free">{diskInfo.value ? `${formatBytes(diskInfo.value.freeBytes)} free` : ''}</span>
          </div>
        </div>
      </div>

      <div className="breadcrumb-bar" data-od-id="breadcrumb-bar">
        <button type="button" className="crumb-up" id="btnUp" aria-label="Go to enclosing folder (Command Up)" title="Enclosing folder (⌘↑)" disabled={parentOf(currentPath.value) === currentPath.value} onClick={goUp}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5" /><polyline points="5 12 12 5 19 12" /></svg>
          <span className="nav-label">Up</span>
        </button>
        <nav className="breadcrumb-nav" aria-label="Current path">
          <ol className="breadcrumb-list" id="breadcrumbList">
            {crumbs.map((seg: any, i: number) => (
              <li key={`${seg.path}-${i}`} className="crumb-seg">
                {i > 0 ? <span className="crumb-sep" aria-hidden="true">›</span> : null}
                {seg.ellipsis ? (
                  <button type="button" className="crumb-btn crumb-ellipsis" aria-label="Show full path" title="Edit full path (Cmd+L)" onClick={() => document.getElementById('pathInput')?.focus()}>…</button>
                ) : (
                  <button
                    type="button" className={`crumb-btn${i === crumbs.length - 1 ? ' current' : ''}`}
                    aria-current={i === crumbs.length - 1 ? 'true' : undefined}
                    title={seg.path}
                    onClick={(e: any) => {
                      if (e.altKey) { void copyText(seg.path).then((ok) => { statusMsg.value = ok ? `Path copied: ${seg.path}` : null; setTimeout(() => { statusMsg.value = null; }, 2200); }); return; }
                      handleScan(seg.path);
                    }}
                  >{seg.label}</button>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <div className="path-input-wrap" id="pathInputWrap">
          <input
            type="text" className="path-input" id="pathInput" value={pathDraft.value}
            placeholder={currentPath.value} aria-label="Path. Press Command L to edit, Enter to open" spellcheck={false} autoComplete="off"
            onInput={(e: any) => { pathDraft.value = e.currentTarget.value; }}
            onFocus={(e: any) => e.currentTarget.select()}
            onKeyDown={(e: any) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                let p = pathDraft.value.trim();
                if (p.startsWith('~/')) p = joinPath(homeDirStr.value, p.slice(2));
                else if (p === '~') p = homeDirStr.value;
                if (p) handleScan(p);
              } else if (e.key === 'Escape') { pathDraft.value = currentPath.value; (e.currentTarget as HTMLElement).blur(); }
            }}
            onBlur={() => { pathDraft.value = currentPath.value; }}
          />
          <kbd className="path-hint" aria-hidden="true">⌘L</kbd>
        </div>
        <div className="hidden-toggle">
          <span className="hidden-toggle-label" id="hiddenToggleLabel">Show hidden items</span>
          <button
            type="button" className="switch" id="btnShowHidden" role="switch" aria-checked={showHidden.value ? 'true' : 'false'}
            aria-labelledby="hiddenToggleLabel" aria-label="Show hidden items"
            onClick={() => { showHidden.value = !showHidden.value; }}
          ><span className="switch-knob" aria-hidden="true" /></button>
        </div>
      </div>

      {banner.value ? (
        <div className="action-banner" id="actionBanner" role="alert" data-od-id="action-banner">
          <svg className="state-panel-icon is-warn banner-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><line x1="12" y1="8" x2="12" y2="13" /><line x1="12" y1="16.5" x2="12" y2="16.5" /></svg>
          <span className="action-banner-text" id="actionBannerText">{banner.value.text}</span>
          {banner.value.actionLabel ? <button type="button" className="btn-secondary btn-banner-retry" onClick={() => { const a = banner.value?.action; banner.value = null; a?.(); }}>{banner.value.actionLabel}</button> : null}
          <button type="button" className="icon-btn btn-banner-close" aria-label="Dismiss" onClick={() => { banner.value = null; }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
      ) : null}

      {permBanner.value ? (
        <div className="action-banner perm-banner" id="permBanner" role="alert" data-od-id="perm-banner">
          <svg className="state-panel-icon is-warn banner-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="15.5" r="1" fill="currentColor" stroke="none"/></svg>
          <span className="action-banner-text" id="permBannerText">{permBanner.value.count} folder{permBanner.value.count === 1 ? '' : 's'} couldn't be measured — permission needed.</span>
          <button type="button" className="btn-scan btn-perm-grant" id="btnGrantAccess" onClick={() => { fdaRetryFailed.value = false; fdaModal.value = { pendingDir: currentPath.value, skipProtectedOnContinue: true }; }}>Grant Full Access</button>
          <button type="button" className="icon-btn btn-banner-close" id="btnPermBannerClose" aria-label="Dismiss" onClick={() => { permBanner.value = null; }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
      ) : null}

      <main className="app-body" id="main-content">
        <aside className="sidebar" aria-label="Volumes and favorites" data-od-id="sidebar" ref={(el: any) => { sidebarRef.current = el; }}>
          <ul className="sidebar-list">
            {sidebarItems.map((item) => {
              const size = homeSizes.value[item.path];
              const isActive = currentPath.value === item.path;
              return (
                <li
                  key={item.path} className={`sidebar-item${isActive ? ' active' : ''}`} tabIndex={0}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => { if (guardPermission({ id: item.path, path: item.path, name: item.name, needsPermission: !!item.locked, measuring: false } as any)) return; handleScan(item.path); }}
                  onKeyDown={(e: any) => { if (e.key === 'Enter') { if (guardPermission({ id: item.path, path: item.path, name: item.name, needsPermission: !!item.locked, measuring: false } as any)) return; handleScan(item.path); } }}
                >
                  <div className="sidebar-item-main">
                    {favIcon(item.key)}
                    <span className="sidebar-item-name">{item.name}</span>
                    {item.isFavorite ? starIcon : null}
                  </div>
                  <span className={`sidebar-item-size${item.locked ? ' is-locked' : ''}`}>{item.locked ? <><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg> Permission needed</> : size ? formatBytes(size) : '—'}</span>
                  {size && !item.locked ? <span className="cap-bar" aria-hidden="true"><span className="cap-fill" style={{ width: `${Math.max(3, (size / Math.max(1, ...sidebarItems.filter(f => f.isFavorite).map(f => homeSizes.value[f.path] ?? 0))) * 100)}%` }} /></span> : null}
                </li>
              );
            })}
          </ul>
        </aside>
        <div
          className="panel-splitter" id="splitterSidebar" role="separator" aria-orientation="vertical" aria-label="Resize sidebar" tabIndex={0}
          onPointerDown={startResize('sidebar')}
          onKeyDown={(e: any) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            const w = sidebarRef.current?.getBoundingClientRect().width ?? 216;
            const nw = Math.max(170, Math.min(430, w + (e.key === 'ArrowRight' ? 12 : -12)));
            document.documentElement.style.setProperty('--sidebar-w', `${nw / 16}rem`);
          }}
        />

        <section
          className="table-area" aria-label="File table" data-od-id="table"
          onContextMenu={(e: any) => { if (!(e.target as HTMLElement).closest?.('.table-row, .search-row, .map-segment')) { e.preventDefault(); openCtxFor(e.clientX, e.clientY, 'empty', null); } }}
        >
          {!diskApi ? (
            <div className="state-panel">
              <h2 className="state-panel-title">Open Disk Jockey in Electron</h2>
              <p className="state-panel-desc">This preview has no access to your real files. Launch the Electron app to scan folders.</p>
            </div>
          ) : isSearchActive ? (
            <div className="search-results" id="searchResults" data-od-id="search-results">
              <div className="search-results-head" role="row">
                <span className="sr-head-name">Name and path</span>
                <span className="sr-size">Size</span>
                <span className="sr-kind">Kind</span>
                <span className="sr-modified">Modified</span>
                <span className="sr-head-reveal">Reveal</span>
                <span className="search-results-scope" id="searchResultsScope">
                  {searching.value ? 'Searching...' : `${searchResults.value?.length ?? 0} results · ${scope.value === 'mac' ? 'This Mac' : scope.value === 'folder' ? leafOf(currentPath.value) : volNameFor(currentPath.value)}`}
                </span>
              </div>
              <div className="search-results-body" id="searchResultsBody" role="list" aria-label="Search results">
                {(searchResults.value ?? []).map((r) => {
                  const n = toNode(r);
                  return (
                    <div
                      key={r.path} className={`search-row${clipboard.value?.mode === 'cut' && clipboard.value.paths.includes(r.path) ? ' is-cut' : ''}${showHidden.value && r.name.startsWith('.') ? ' is-hidden-item' : ''}`}
                      role="listitem" tabIndex={0}
                      onClick={(e: any) => {
                        if (e.altKey) { void copyText(r.path).then(() => { statusMsg.value = `Path copied: ${r.path}`; }); return; }
                        selected.value = new Set([r.path]); primaryId.value = r.path; anchorId.value = r.path; inspect(n);
                      }}
                      onDblClick={(e: any) => { e.preventDefault(); if (r.isDir) handleScan(r.path); else openQuickLookFor(n); }}
                      onContextMenu={(e: any) => { e.preventDefault(); e.stopPropagation(); inspect(n); primaryId.value = r.path; selected.value = new Set([r.path]); openCtxFor(e.clientX, e.clientY, 'item', r.path); }}
                      onKeyDown={(e: any) => {
                        if (e.key === 'Enter') { e.preventDefault(); if (r.isDir) handleScan(r.path); else openQuickLookFor(n); }
                        else if (e.key === ' ') { e.preventDefault(); openQuickLookFor(n); }
                      }}
                    >
                      <div className="sr-name">
                        {fileIcon(n)}
                        <div className="file-entry">
                          <div className="file-name-row"><span className="file-name">{r.name}</span></div>
                          <span className="file-path">{r.path}</span>
                        </div>
                      </div>
                      <span className="sr-size">{formatBytes(r.size)}</span>
                      <span className="sr-kind">{kindLabel(r.kind, r.isDir)}</span>
                      <span className="sr-modified">{formatDate(r.modified)}</span>
                      <button
                        type="button" className="btn-reveal-row" aria-label={`Reveal ${r.name} in Finder`}
                        onClick={(e: any) => { e.stopPropagation(); revealNode(n); }}
                      >Reveal</button>
                    </div>
                  );
                })}
                {!searching.value && (searchResults.value?.length ?? 0) === 0 ? (
                  <div className="state-panel">
                    <h2 className="state-panel-title">No results</h2>
                    <p className="state-panel-desc">No items match "{query.value}" in {scope.value === 'mac' ? 'This Mac' : scope.value === 'folder' ? leafOf(currentPath.value) : volNameFor(currentPath.value)}.</p>
                    <button type="button" className="btn-secondary" onClick={() => { query.value = ''; searchResults.value = null; }}>Clear search</button>
                  </div>
                ) : null}
              </div>
            </div>
          ) : scanError.value && nodes.value.length === 0 ? (
            <div className="state-panel" id="loadErrorPanel" data-od-id="load-error" role="alert">
              <svg className="state-panel-icon is-warn" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><line x1="12" y1="8" x2="12" y2="13" /><line x1="12" y1="16.5" x2="12" y2="16.5" /></svg>
              <h2 className="state-panel-title">Could not scan this folder</h2>
              <p className="state-panel-desc">{scanError.value} Nothing was deleted. Fix the problem, then try again.</p>
              <button type="button" className="btn-scan" onClick={() => handleScan(currentPath.value, false)}>Try again</button>
            </div>
          ) : viewMode.value === 'map' ? (
            <div className="map-view" id="mapView" data-od-id="sunburst-map">
              {(() => {
                const mapNodes = [...list].sort((a, b) => b.size - a.size);
                const measured = mapNodes.filter((n) => n.size > 0);
                const ghosts = mapNodes.filter((n) => n.size === 0 && (n.measuring || n.needsPermission));
                const ghostTotal = measured.length ? Math.min(0.3, ghosts.length * 0.045) : 1;
                const ordered = [...measured, ...ghosts];
                const tot = measured.reduce((s, n) => s + n.size, 0);
                const infoNode = hoverNode.value ?? primaryNode;
                const infoText = infoNode
                  ? infoNode.needsPermission
                    ? `${infoNode.name} — permission needed · ${infoNode.path}`
                    : (infoNode.measuring && infoNode.size === 0)
                      ? `${infoNode.name} — measuring... · ${infoNode.path}`
                      : `${infoNode.name} — ${formatBytes(infoNode.size)} · ${infoNode.path}`
                  : `${currentPath.value === '/' ? 'Macintosh HD' : leafOf(currentPath.value)} — ${formatBytes(totalNow)} · ${list.length} items`;
                if (!mapNodes.length) {
                  return (
                    <div className="map-stage">
                      {scanning.value ? <div className="scan-ghost-ring" aria-hidden="true" /> : null}
                      <p className="state-panel-desc">{scanning.value ? `Scanning ${leafOf(currentPath.value)}...` : 'This folder is empty.'}</p>
                    </div>
                  );
                }
                let acc = -Math.PI / 2;
                const segs: any[] = [];
                const labels: any[] = [];
                ordered.forEach((n, i) => {
                  const ghost = n.size === 0;
                  const share = ghost
                    ? (ghosts.length ? ghostTotal / ghosts.length : 0)
                    : (tot ? (n.size / tot) * (1 - ghostTotal) : 0);
                  const a0 = acc; acc += share * Math.PI * 2;
                  if (share < 0.0015) return;
                  const a1 = acc;
                  const mid = (a0 + a1) / 2;
                  const lx = 200 + 128 * Math.cos(mid), ly = 200 + 128 * Math.sin(mid);
                  segs.push(
                    <path
                      key={n.id}
                      className={`map-segment${isDirOf(n) ? ' is-folder' : ''}${selected.value.has(n.id) ? ' is-checked' : ''}${hoverNode.value?.id === n.id ? ' is-hovered' : ''}${n.measuring ? ' is-measuring' : ''}${n.needsPermission ? ' is-locked' : ''}`}
                      d={annularSector(200, 200, 62, 190, a0 + 0.004, a1 - 0.004)}
                      tabIndex={0} role="button"
                      aria-label={n.needsPermission ? `${n.name}, permission needed` : n.measuring && n.size === 0 ? `${n.name}, measuring` : `${n.name}, ${formatBytes(n.size)}${isDirOf(n) ? ', click to open' : ', click to inspect'}`}
                      style={blooming.value ? { animationDelay: `${i * 14}ms` } : undefined}
                      onClick={(e: any) => {
                        if (e.altKey || e.metaKey || e.ctrlKey || (e.shiftKey && anchorId.value)) { rowClick(n, e, ordered); return; }
                        /* Toggle behavior for map segments */
                        if (primaryId.value === n.id) {
                          selected.value = new Set();
                          primaryId.value = null;
                          anchorId.value = null;
                          inspected.value = null;
                          hoverNode.value = null;
                          preview.value = null;
                        } else {
                          if (isDirOf(n)) { if (guardPermission(n)) return; handleScan(n.path); return; }
                          selectSingle(n);
                        }
                      }}
                      onDblClick={(e: any) => { e.preventDefault(); e.stopPropagation(); revealNode(n); }}
                      onContextMenu={(e: any) => { e.preventDefault(); e.stopPropagation(); if (!selected.value.has(n.id) && primaryId.value !== n.id) selectSingle(n); openCtxFor(e.clientX, e.clientY, 'item', n.id); }}
                      onKeyDown={(e: any) => {
                        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (isDirOf(n)) { if (guardPermission(n)) return; handleScan(n.path); } else { selectSingle(n); openQuickLookFor(n); } }
                        else if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); selectSingle(n); openQuickLookFor(n); }
                      }}
                    />,
                  );
                  if (!ghost && share > 0.07) labels.push(<text key={`l-${n.id}`} className="map-label" x={lx} y={ly}>{n.name.length > 16 ? n.name.slice(0, 15) + '...' : n.name}</text>);
                });
                return (
                  <>
                    <div className="map-stage">
                      <svg
                        className={`map-svg${blooming.value ? ' blooming' : ''}${hoverNode.value ? ' has-hover' : ''}`}
                        viewBox="0 0 400 400" role="img"
                        aria-label="Disk usage sunburst map. Hover or focus a segment to preview it, click a folder segment to open it, double-click a segment to reveal it in Finder, Command-click to select it."
                      >
                        {segs}
                        <g
                          tabIndex={0} role="button" aria-label="Go to enclosing folder"
                          onClick={goUp}
                          onKeyDown={(e: any) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goUp(); } }}
                        >
                          <circle className="map-center" cx="200" cy="200" r="56" />
                          <text className="map-center-name" x="200" y="182">{currentPath.value === '/' ? 'Macintosh HD' : leafOf(currentPath.value)}</text>
                          <text className="map-center-total" x="200" y="206">{formatBytes(totalNow)}</text>
                          <text className="map-center-sub" x="200" y="226">{list.length} items</text>
                        </g>
                        {labels}
                      </svg>
                    </div>
                    <div className="map-info" aria-live="polite">{infoText}</div>
                  </>
                );
              })()}
            </div>
          ) : (
            <>
              <div className="table-head" role="row">
                {([['name', 'Name', 'col-name'], ['size', 'Size', 'col-size'], ['pct', '%', 'col-pct'], ['modified', 'Modified', 'col-modified'], ['items', 'Items', 'col-items']] as Array<[string, string, string]>).map(([key, label, cls]) => {
                  const active = sort.value.key === key;
                  return (
                    <button
                      key={key} type="button" role="columnheader"
                      className={`col ${cls} col-sortable${active ? ` sorted sorted-${sort.value.dir}` : ''}`}
                      aria-sort={active ? (sort.value.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      onClick={() => { sort.value = active ? { key, dir: sort.value.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'size' ? 'desc' : 'asc' }; }}
                    >
                      {label}<svg className="sort-arrow" viewBox="0 0 24 24" aria-hidden="true"><polyline points="18 15 12 9 6 15" /></svg>
                    </button>
                  );
                })}
                <div className="col col-chevron" role="columnheader" aria-label="Actions" />
              </div>
              <div className="table-body" id="tableBody" role="grid" aria-label="Scanned items">
                {list.map(renderRow)}
                {list.length === 0 ? (
                  <div className="state-panel">
                    <h2 className="state-panel-title">{scanning.value ? `Scanning ${leafOf(currentPath.value)}...` : 'This folder is empty'}</h2>
                    {!scanning.value ? <p className="state-panel-desc">Nothing here yet. Use New to create a folder or a text file.</p> : null}
                  </div>
                ) : null}
                {scanning.value && list.length > 0 ? (
                  <div className="skeleton-row" aria-hidden="true"><div className="skel skel-icon" /><div className="skel-cell-name"><div className="skel skel-name-bar" /><div className="skel skel-path-bar" /></div><div className="skel skel-size-bar" /><div className="skel skel-pct-bar" /><div className="skel skel-mod-bar" /><div className="skel skel-items-bar" /></div>
                ) : null}
              </div>
            </>
          )}
        </section>
        <div
          className="panel-splitter" id="splitterInspector" role="separator" aria-orientation="vertical" aria-label="Resize inspector" tabIndex={0}
          onPointerDown={startResize('inspector')}
          onKeyDown={(e: any) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            const w = inspectorRef.current?.getBoundingClientRect().width ?? 300;
            const nw = Math.max(220, Math.min(430, w + (e.key === 'ArrowRight' ? 12 : -12)));
            document.documentElement.style.setProperty('--inspector-w', `${nw / 16}rem`);
          }}
        />

        <aside className="inspector" aria-label="Inspector" data-od-id="inspector" ref={(el: any) => { inspectorRef.current = el; }}>
          <div className="inspector-content">
            {!displayNode ? (
              /* Folder summary when nothing selected */
              <div className="inspector-folder-summary" id="inspectorEmpty">
                <svg className="inspector-empty-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" /></svg>
                <h3 className="inspector-folder-name">{currentPath.value === '/' ? 'Macintosh HD' : leafOf(currentPath.value)}</h3>
                <p className="inspector-folder-path">{currentPath.value}</p>
                <dl className="inspector-dl" style={{marginTop:'1rem'}}>
                  <div className="dl-row"><dt>Items</dt><dd>{list.length.toLocaleString('en-US')}</dd></div>
                  <div className="dl-row"><dt>Total size</dt><dd>{formatBytes(totalNow)}</dd></div>
                </dl>
                <div className="inspector-hints" style={{marginTop:'1.5rem',fontSize:'var(--text-xs)',color:'var(--ink-2)',lineHeight:1.6}}>
                  <div>⌘F Search · ⌘L Edit path · Space Quick Look</div>
                  <div>⌘←/→ Back/Forward · ⌘↑ Parent · ⌘↓/Enter Open</div>
                  <div>⌃⌘N New Text File · ⇧⌘N New Folder</div>
                  <div>⌘⌫ Trash selection · Double-click folder to open</div>
                </div>
              </div>
            ) : (
              <div className="inspector-detail" id="inspectorDetail">
                <div className="inspector-head">
                  <div className="inspector-preview" id="inspectorPreview" aria-hidden="true">
                    {preview.value?.thumbnail && inspected.value?.id === displayNode.id ? <img src={preview.value.thumbnail as string} alt="" /> : fileIcon(displayNode)}
                  </div>
                  <div className="inspector-head-text">
                    <h3 className="inspector-name" id="inspectorName">{displayNode.name}</h3>
                    <p className="inspector-path" id="inspectorPath">{displayNode.path}</p>
                  </div>
                  <button
                    type="button" className="icon-btn inspector-close" id="btnCloseInspector" aria-label="Clear selection" title="Clear selection"
                    onClick={() => { selected.value = new Set(); primaryId.value = null; anchorId.value = null; inspected.value = null; hoverNode.value = null; preview.value = null; }}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                  </button>
                </div>
                <dl className="inspector-dl" id="inspectorDl">
                  <div className="dl-row"><dt>Kind</dt><dd>{kindLabel(displayNode.kind, isDirOf(displayNode))}</dd></div>
                  <div className="dl-row"><dt>Size on disk</dt><dd>{formatBytes(displayNode.size)}{displayNode.logicalSize != null && displayNode.logicalSize !== displayNode.size ? <span className="size-sub"> / {formatBytes(displayNode.logicalSize)} logical</span> : null}</dd></div>
                  <div className="dl-row"><dt>Modified</dt><dd>{formatDate(displayNode.modified)}</dd></div>
                  {isDirOf(displayNode) ? <div className="dl-row"><dt>Items</dt><dd>{(displayNode.itemCount ?? 0).toLocaleString('en-US')}</dd></div> : null}
                  {totalNow ? <div className="dl-row"><dt>Share</dt><dd>{((displayNode.size / totalNow) * 100).toFixed(1)}% of folder</dd></div> : null}
                </dl>
                <div className="menu-wrap inspector-copy-wrap" style={{ position: 'relative' }}>
                  <button
                    type="button" className="btn-secondary btn-copy-path" id="btnCopyPath" aria-label="Copy Path" aria-haspopup="menu"
                    aria-expanded={openMenu.value === 'copypath' ? 'true' : 'false'} title="Copy Path"
                    onClick={() => { openMenu.value = openMenu.value === 'copypath' ? null : 'copypath'; }}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3-3a5 5 0 0 0 7.07 7.07l1.71 1.71" /></svg>
                    <span id="btnCopyPathLabel">Copy Path</span>
                    <span className="menu-submenu-arrow" aria-hidden="true">›</span>
                  </button>
                  {openMenu.value === 'copypath' ? (
                    <div className="menu" role="menu" aria-label="Copy Path" style={{ bottom: 'calc(100% + 0.25rem)', top: 'auto', left: 0 }}>
                      <button type="button" className="menu-item" role="menuitem" onClick={() => { openMenu.value = null; void copyPathOf(displayNode, 'absolute'); }}><span className="menu-label">Absolute Path</span></button>
                      <button type="button" className="menu-item" role="menuitem" onClick={() => { openMenu.value = null; void copyPathOf(displayNode, 'home'); }}><span className="menu-label">Relative to Home</span></button>
                      <button type="button" className="menu-item" role="menuitem" onClick={() => { openMenu.value = null; void copyPathOf(displayNode, 'current'); }}><span className="menu-label">Relative to Current Folder</span></button>
                    </div>
                  ) : null}
                </div>
                <div className="inspector-actions">
                  <button type="button" className="btn-secondary" id="btnOpen" aria-label="Open" onClick={() => openNode(displayNode)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg>
                    Open
                  </button>
                  <button type="button" className="btn-secondary" id="btnReveal" aria-label="Reveal in Finder" onClick={() => revealNode(displayNode)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                    Reveal
                  </button>
                  <button
                    type="button" className="btn-secondary" id="btnTrash" aria-label="Move to Trash"
                    onClick={() => { const t = targetsForDelete(); void trashNodes(t.length ? t : [displayNode]); }}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
                    Trash
                  </button>
                  <button
                    type="button" className="btn-secondary btn-danger" id="btnDelete" aria-label="Delete permanently"
                    onClick={() => { const t = targetsForDelete(); deleteTargets.value = t.length ? t : [displayNode]; }}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </main>

      <footer className="statusbar" role="status" aria-live="polite" data-od-id="statusbar">
        {scanning.value ? <span className="scan-shimmer" aria-hidden="true"><span className="scan-shimmer-fill" /></span> : null}
        <span className="status-left" id="statusCount">
          {isSearchActive ? `${searchResults.value?.length ?? 0} results` : scanning.value ? `${nodes.value.length} items found` : `${list.length} items · ${formatBytes(totalNow)}`}
        </span>
        <span className="status-center" id="statusScanned">
          {statusMsg.value ?? (scanning.value ? `Scanning ${leafOf(currentPath.value)}...${workingNames.value.length ? ` Measuring ${workingNames.value.join(', ')}...` : ''}` : scannedText.value || `${formatBytes(totalNow)} on disk`)}
        </span>
        <span className="status-right">Disk Jockey 1.0</span>
        {!scanning.value && !isSearchActive ? (
          <span className="status-hints" style={{marginLeft:'1rem',fontSize:'var(--text-xs)',color:'var(--ink-3)',whiteSpace:'nowrap'}}>
            ⌘F Search · ⌘L Path · Space QL · ⌘←/→ Nav · ⌘↑ Up · ⌘↓/Enter Open · ⌘⌫ Trash
          </span>
        ) : null}
      </footer>
    </div>

    {fdaModal.value ? (
      <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="fdaTitle">
        <div className="modal">
          <svg className="fda-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="15.5" r="1" fill="currentColor" stroke="none"/></svg>
          <h2 className="modal-title" id="fdaTitle">Disk Jockey needs Full Disk Access to scan everything</h2>
          <p className="modal-message">macOS protects some of your folders. Without Full Disk Access, Disk Jockey cannot measure them and will show them as locked instead of guessing their sizes.</p>
          <ul className="fda-list">
            <li>Desktop, Documents and Downloads need it to be included in the scan.</li>
            <li>Library is needed for a complete picture of what is using space.</li>
            <li>Without it, macOS asks for permission folder by folder, and protected folders stay unread.</li>
          </ul>
          <div className="fda-actions">
            <button type="button" className="btn-scan" id="btnOpenFdaSettings" onClick={() => { if (diskApi) void diskApi.openFDASettings().catch(() => {}); }}>Open Full Disk Access Settings</button>
            <button type="button" className="btn-secondary" id="btnContinueWithoutFda" onClick={continueWithoutFDA}>Continue without Full Access</button>
            <button type="button" className="btn-secondary" onClick={() => void grantedScanFDA()}>I've granted it — Scan</button>
          </div>
        </div>
      </div>
    ) : null}

    {deleteTargets.value ? (
      <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="modalTitle" onClick={(e: any) => { if (e.target === e.currentTarget) deleteTargets.value = null; }}>
        <div className="modal">
          <h2 className="modal-title" id="modalTitle">Delete {deleteTargets.value.length === 1 ? 'item' : `${deleteTargets.value.length} items`} permanently?</h2>
          <p className="modal-message">
            {deleteTargets.value.map((n) => n.name).join(', ')} · {formatBytes(deleteTargets.value.reduce((s, n) => s + n.size, 0))} total. This cannot be undone.
          </p>
          <div className="modal-actions">
            <button type="button" className="btn-flat" onClick={() => { deleteTargets.value = null; }}>Cancel</button>
            <button type="button" className="btn-secondary btn-danger" onClick={() => void confirmDelete()}>Delete</button>
          </div>
        </div>
      </div>
    ) : null}

    {quickLookIdx.value !== null ? (() => {
      const items = qlItems();
      if (!items.length) return null;
      const idx = Math.max(0, Math.min(quickLookIdx.value as number, items.length - 1));
      const det = items[idx];
      const showThumb = preview.value?.thumbnail && inspected.value?.path === det.path;
      return (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Quick Look preview" onClick={(e: any) => { if (e.target === e.currentTarget) quickLookIdx.value = null; }}>
          <div className="modal quicklook-card">
            <div className={`quicklook-stage${isDirOf(det) ? ' folder' : ''}`} aria-hidden="true">
              {showThumb ? <img src={preview.value?.thumbnail as string} alt="" /> : fileIcon(det)}
            </div>
            <h2 className="quicklook-name">{det.name}</h2>
            <p className="quicklook-path">{det.path}</p>
            <p className="quicklook-size">{formatBytes(det.size)} · {kindLabel(det.kind, isDirOf(det))}</p>
            <div className="quicklook-strip" role="listbox" aria-label="Preview items">
              {items.map((item, i) => (
                <button
                  key={item.path} type="button" role="option"
                  className={`quicklook-thumb${i === idx ? ' active' : ''}`}
                  aria-selected={i === idx ? 'true' : 'false'} aria-label={item.name}
                  onClick={() => { quickLookIdx.value = i; inspect(item); }}
                >{fileIcon(item)}</button>
              ))}
            </div>
            <div className="quicklook-nav">
              <button type="button" className="btn-flat" aria-label="Previous item" disabled={idx <= 0} onClick={() => { quickLookIdx.value = idx - 1; inspect(items[idx - 1]); }}>Previous</button>
              <span className="quicklook-count">{items.length > 1 ? `${idx + 1} of ${items.length}` : ''}</span>
              <button type="button" className="btn-flat" aria-label="Next item" disabled={idx >= items.length - 1} onClick={() => { quickLookIdx.value = idx + 1; inspect(items[idx + 1]); }}>Next</button>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn-flat" onClick={() => { quickLookIdx.value = null; openNode(det); }}>Open</button>
              <button type="button" className="btn-flat" onClick={() => { quickLookIdx.value = null; }}>Close</button>
            </div>
          </div>
        </div>
      );
    })() : null}

    {collision.value ? (
      <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="collisionTitle">
        <div className="modal">
          <h2 className="modal-title" id="collisionTitle">A file with this name already exists</h2>
          <p className="modal-message">"{leafOf(collision.value.paths[0])}" already exists in {leafOf(currentPath.value)}. Choose what to do.</p>
          <div className="modal-actions">
            <button type="button" className="btn-flat" onClick={() => { collision.value = null; }}>Skip</button>
            <button type="button" className="btn-secondary" onClick={() => { const c = collision.value; collision.value = null; if (c) void doPaste(c.paths, c.mode, 'keepBoth'); }}>Keep Both</button>
            <button type="button" className="btn-secondary btn-replace" onClick={() => { const c = collision.value; collision.value = null; if (c) void doPaste(c.paths, c.mode, 'replace'); }}>Replace</button>
          </div>
        </div>
      </div>
    ) : null}

    {busyPaste.value ? (
      <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="progressTitle">
        <div className="modal">
          <h2 className="modal-title" id="progressTitle">{clipboard.value?.mode === 'cut' ? 'Moving items' : 'Copying items'}</h2>
          <p className="modal-message progress-message">Working in {leafOf(currentPath.value)}...</p>
          <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={60}>
            <div className="progress-fill" style={{ width: '60%' }} />
          </div>
          <div className="progress-label"><span>{leafOf(currentPath.value)}</span><span>60%</span></div>
        </div>
      </div>
    ) : null}

    {ctxMenu.value ? (() => {
      const cm = ctxMenu.value as CtxMenu;
      interface Mi { label: string; kbd?: string; checked?: boolean; disabled?: boolean; danger?: boolean; onClick: () => void; }
      let items: Array<Mi | 'sep'> = [];
      const close = () => { ctxMenu.value = null; };
      if (cm.kind === 'item') {
        const target = findNode(cm.targetId) ?? (searchResults.value ? (() => { const r = searchResults.value?.find((x) => x.path === cm.targetId); return r ? toNode(r) : null; })() : null);
        if (target) {
          const base = selected.value.has(target.id) ? targetsForDelete() : [target];
          const clip = clipboard.value;
          items = [
            { label: 'Open', onClick: () => openNode(target) },
            { label: 'Preview', kbd: 'Space', onClick: () => openQuickLookFor(target) },
            'sep',
            { label: 'Reveal in Finder', onClick: () => revealNode(target) },
            { label: 'Copy Path', onClick: () => void copyPathOf(target, 'absolute') },
            'sep',
            { label: clip?.mode === 'cut' ? `Cut (${clip.paths.length})` : 'Cut', kbd: '⌘X', disabled: !base.length, onClick: () => { clipboard.value = { mode: 'cut', paths: base.map((n) => n.path) }; } },
            { label: 'Copy', kbd: '⌘C', disabled: !base.length, onClick: () => { clipboard.value = { mode: 'copy', paths: base.map((n) => n.path) }; } },
            { label: clip ? `Paste (${clip.paths.length})` : 'Paste', kbd: '⌘V', disabled: !clip, onClick: () => paste('copy') },
            { label: 'Move Here', kbd: '⌥⌘V', disabled: !clip, onClick: () => paste('move') },
            'sep',
            { label: 'Trash', kbd: '⌘⌫', disabled: !base.length, onClick: () => void trashNodes(base) },
            { label: 'Delete Permanently', danger: true, disabled: !base.length, onClick: () => { deleteTargets.value = base; } },
          ];
        }
      } else {
        const clip = clipboard.value;
        items = [
          { label: 'New Folder', kbd: '⇧⌘N', onClick: () => void createNew('folder') },
          { label: 'New Text File', kbd: '⌃⌘N', onClick: () => void createNew('text') },
          { label: 'New from Template...', onClick: () => void createNew('template') },
          'sep',
          { label: clip ? `Paste (${clip.paths.length})` : 'Paste', kbd: '⌘V', disabled: !clip, onClick: () => paste('copy') },
          { label: 'Move Here', kbd: '⌥⌘V', disabled: !clip, onClick: () => paste('move') },
          'sep',
          { label: 'Show Hidden Items', checked: showHidden.value, onClick: () => { showHidden.value = !showHidden.value; } },
        ];
      }
      return (
        <div
          className="menu ctx-menu" role="menu" aria-label="Item actions" data-od-id="context-menu"
          style={{ left: `${cm.x / 16}rem`, top: `${cm.y / 16}rem` }}
        >
          {items.map((it, i) => it === 'sep'
            ? <div key={i} className="menu-sep" role="separator" />
            : (
              <button
                key={i} type="button" role="menuitem"
                className={`menu-item${it.danger ? ' danger' : ''}`} disabled={it.disabled}
                onClick={() => { close(); it.onClick(); }}
              >
                <span className="menu-check" aria-hidden="true">{it.checked ? '✓' : ''}</span>
                <span className="menu-label">{it.label}</span>
                {it.kbd ? <span className="menu-kbd">{it.kbd}</span> : null}
              </button>
            ))}
        </div>
      );
    })() : null}
    </>
  );
}