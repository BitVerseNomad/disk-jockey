import { h } from 'preact';
import { useEffect } from 'preact/hooks';
import { useSignal, useSignalEffect } from '@preact/signals';
import { TitleBar } from './components/TitleBar.js';
import { CommandBar } from './components/CommandBar.js';
import { Sidebar } from './components/Sidebar.js';
import { Table } from './components/Table.js';
import { Treemap } from './components/Treemap.js';
import { Largest } from './components/Largest.js';
import { Inspector } from './components/Inspector.js';
import { Toolbar } from './components/Toolbar.js';
import { StatusBar } from './components/StatusBar.js';
import { scanState } from './stores/scan.js';
import { viewState } from './stores/view.js';
import { inspectorState } from './stores/inspector.js';
import { diskState } from './stores/disk.js';
import { selectionState } from './stores/selection.js';
import { collectorState } from './stores/collector.js';
import { diskApi } from './api/diskApi.js';
import { formatBytes } from './utils/format.js';
import type { FileNode } from '../shared/ipc.js';

export function App() {
  const currentPath = useSignal('/Users/fsousa');
  const currentNodes = useSignal<FileNode[]>([]);
  const scanId = useSignal(0);
  const kindFilter = useSignal('all');
  const homeDir = useSignal('/Users/fsousa');

  useSignalEffect(() => {
    const theme = viewState.value.theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  });

  // On mount: load disk info and auto-scan the start directory (Electron only).
  useEffect(() => {
    if (!diskApi) return;
    diskApi
      .diskInfo()
      .then((info) => {
        if (info) diskState.value = { info, loading: false };
      })
      .catch(() => {});
    diskApi
      .startDir()
      .then((dir) => {
        homeDir.value = dir;
        return handleScan(Date.now(), dir);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChooseFolder = async () => {
    if (!diskApi) return null;
    const dir = await diskApi.chooseFolder();
    return dir;
  };

  const handleScan = async (id: number, dir: string) => {
    if (!diskApi) return;
    scanId.value = id;
    currentPath.value = dir;
    currentNodes.value = [];
    selectionState.value = { selectedIds: new Set(), anchorId: null, lastClickedId: null };
    inspectorState.value = { node: null, preview: null, loading: false };
    scanState.value = {
      ...scanState.value,
      scanId: id,
      isScanning: true,
      error: null,
      progress: { phase: 'scanning', scannedPaths: 0, totalSize: 0, elapsedMs: 0 },
      roots: [],
      topFiles: [],
      workingSet: new Set(),
    };

    const unsubscribeEntry = diskApi.onEntry((entry) => {
      scanState.value = {
        ...scanState.value,
        roots: [...scanState.value.roots.filter((r) => r.id !== entry.id), entry],
      };
      const existing = currentNodes.value;
      const idx = existing.findIndex((n) => n.id === entry.id);
      currentNodes.value =
        idx >= 0
          ? existing.map((n, i) => (i === idx ? entry : n))
          : [...existing, entry];
    });

    const unsubscribeDone = diskApi.onDone((payload) => {
      if (payload.scanId === scanId.value) {
        const total = payload.total || 1;
        scanState.value = {
          ...scanState.value,
          topFiles: payload.topFiles,
          isScanning: false,
          progress: {
            phase: 'completed',
            scannedPaths: payload.topFiles.length,
            totalSize: payload.total,
            elapsedMs: scanState.value.progress?.elapsedMs ?? 0,
          },
        };
        currentNodes.value = currentNodes.value.map((n) => ({
          ...n,
          percentOfParent: (n.size / total) * 100,
        }));
      }
    });

    const unsubscribeError = diskApi.onError((payload) => {
      if (payload.scanId === scanId.value) {
        console.error('Scan error:', payload.message);
      }
    });

    diskApi.scan(id, dir);

    // Store cleanup functions
    (window as any).__diskApiCleanup = {
      unsubscribeEntry,
      unsubscribeDone,
      unsubscribeError,
    };
  };

  const handleCancelScan = (id: number) => {
    if (!diskApi) return;
    if (id === scanId.value) {
      diskApi.cancelScan(id);
    }
  };

  const handleSelect = (id: string, event?: { shiftKey: boolean; metaKey: boolean }) => {
    const node = currentNodes.value.find((n) => n.id === id);
    if (node) {
      selectionState.value = {
        ...selectionState.value,
        selectedIds: event?.metaKey
          ? new Set([...selectionState.value.selectedIds].includes(id)
            ? [...selectionState.value.selectedIds].filter((i) => i !== id)
            : [...selectionState.value.selectedIds, id])
          : new Set([id]),
        lastClickedId: id,
      };
      inspectorState.value = { node, preview: null, loading: false };
    }
  };

  const handleOpen = (id: string) => {
    const node = currentNodes.value.find((n) => n.id === id);
    if (node && node.isDir) {
      handleScan(Date.now(), node.path);
    }
  };

  const handleReveal = async (path: string) => {
    if (!diskApi) return;
    await diskApi.reveal(path);
  };

  const handleTrash = async (paths: string[]) => {
    if (!diskApi) return;
    await diskApi.trash(paths);
  };

  const handleDelete = async (paths: string[]) => {
    if (!diskApi) return;
    await diskApi.deleteItems(paths);
  };

  const handlePreview = async (path: string) => {
    if (!diskApi) return;
    inspectorState.value = { ...inspectorState.value, loading: true };
    const preview = await diskApi.preview(path);
    inspectorState.value = {
      ...inspectorState.value,
      preview: preview.thumbnail
        ? { type: 'image', data: preview.thumbnail, mimeType: 'image/png' }
        : preview.textPreview
        ? { type: 'text', data: preview.textPreview }
        : null,
      loading: false,
    };
  };

  const handleAddToCollector = (id: string) => {
    const node = currentNodes.value.find((n) => n.id === id);
    if (node) {
      collectorState.value = {
        items: [...collectorState.value.items, { id: node.id, name: node.name, path: node.path, size: node.size, kind: node.kind }],
      };
    }
  };

  const handleSelectPath = (path: string) => {
    handleScan(Date.now(), path);
  };

  const handleBack = () => {};
  const handleForward = () => {};
  const handleUp = () => {
    const parent = currentPath.value.split('/').slice(0, -1).join('/') || '/';
    handleScan(Date.now(), parent);
  };

  const handleKindChange = (kind: string) => {
    kindFilter.value = kind;
  };

  const mockNodes: FileNode[] = [
    { id: '1', name: 'Library', path: '/Users/fsousa/Library', isDirectory: true, isDir: true, size: 96 * 1024 ** 3, logicalSize: 96 * 1024 ** 3, modified: Date.now(), created: Date.now(), itemCount: 1234, items: 1234, kind: 'folder', depth: 0, percentOfParent: 34, parentId: null },
    { id: '2', name: '.colima', path: '/Users/fsousa/.colima', isDirectory: true, isDir: true, size: 63 * 1024 ** 3, logicalSize: 63 * 1024 ** 3, modified: Date.now(), created: Date.now(), itemCount: 56, items: 56, kind: 'folder', depth: 0, percentOfParent: 22, parentId: null },
    { id: '3', name: '.cache', path: '/Users/fsousa/.cache', isDirectory: true, isDir: true, size: 37 * 1024 ** 3, logicalSize: 37 * 1024 ** 3, modified: Date.now(), created: Date.now(), itemCount: 890, items: 890, kind: 'cache', depth: 0, percentOfParent: 13, parentId: null },
    { id: '4', name: '.npm', path: '/Users/fsousa/.npm', isDirectory: true, isDir: true, size: 27 * 1024 ** 3, logicalSize: 27 * 1024 ** 3, modified: Date.now(), created: Date.now(), itemCount: 2100, items: 2100, kind: 'cache', depth: 0, percentOfParent: 10, parentId: null },
    { id: '5', name: 'Desktop', path: '/Users/fsousa/Desktop', isDirectory: true, isDir: true, size: 21 * 1024 ** 3, logicalSize: 21 * 1024 ** 3, modified: Date.now(), created: Date.now(), itemCount: 45, items: 45, kind: 'folder', depth: 0, percentOfParent: 7, parentId: null },
    { id: '6', name: '.Trash', path: '/Users/fsousa/.Trash', isDirectory: true, isDir: true, size: 20 * 1024 ** 3, logicalSize: 20 * 1024 ** 3, modified: Date.now(), created: Date.now(), itemCount: 120, items: 120, kind: 'folder', depth: 0, percentOfParent: 7, parentId: null },
    { id: '7', name: 'Downloads', path: '/Users/fsousa/Downloads', isDirectory: true, isDir: true, size: 8 * 1024 ** 3, logicalSize: 8 * 1024 ** 3, modified: Date.now(), created: Date.now(), itemCount: 30, items: 30, kind: 'folder', depth: 0, percentOfParent: 3, parentId: null },
    { id: '8', name: 'Documents', path: '/Users/fsousa/Documents', isDirectory: true, isDir: true, size: 3 * 1024 ** 3, logicalSize: 3 * 1024 ** 3, modified: Date.now(), created: Date.now(), itemCount: 12, items: 12, kind: 'folder', depth: 0, percentOfParent: 1, parentId: null },
    { id: '9', name: 'Docker.raw', path: '/Users/fsousa/.docker/Docker.raw', isDirectory: false, isDir: false, size: 30 * 1024 ** 3, logicalSize: 1024 ** 4, modified: Date.now(), created: Date.now(), itemCount: 1, items: 1, kind: 'disk-image', depth: 0, percentOfParent: 11, parentId: null },
  ];

  const viewMode = viewState.value.mode;
  const displayNodes = currentNodes.value.length > 0 ? currentNodes.value : mockNodes;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <a href="#main-content" class="skip-link">Skip to main content</a>
      <TitleBar currentPath={currentPath.value} />
      <CommandBar
        onBack={handleBack}
        onForward={handleForward}
        onUp={handleUp}
        onChooseFolder={handleChooseFolder}
        onScan={handleScan}
        onCancelScan={handleCancelScan}
      />
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0 }}>
        <Sidebar onSelectPath={handleSelectPath} homeDir={homeDir.value} />
        <main id="main-content" style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }} role="main">
          <Toolbar onKindChange={handleKindChange} currentKind={kindFilter.value} />
          <div style={{ display: 'flex', flex: 1, minWidth: 0, overflow: 'hidden' }}>
            {viewMode === 'table' && (
              <Table
                nodes={currentNodes.value.length > 0 ? currentNodes.value : mockNodes}
                parentPath={currentPath.value}
                onSelect={handleSelect}
                onOpen={handleOpen}
                onReveal={handleReveal}
                onTrash={handleTrash}
                onDelete={handleDelete}
                onPreview={handlePreview}
              />
            )}
            {viewMode === 'treemap' && (
              <Treemap
                nodes={currentNodes.value.length > 0 ? currentNodes.value : mockNodes}
                onSelect={handleSelect}
              />
            )}
            {viewMode === 'largest' && (
              <Largest
                nodes={currentNodes.value.length > 0 ? currentNodes.value : mockNodes}
                topFiles={scanState.value.topFiles}
                onSelect={handleSelect}
              />
            )}
            <Inspector
              onOpen={handleOpen}
              onReveal={handleReveal}
              onTrash={handleTrash}
              onDelete={handleDelete}
              onAddToCollector={handleAddToCollector}
            />
          </div>
        </main>
      </div>
      <StatusBar />
    </div>
  );
}