import { h } from 'preact';
import { signal, useSignal } from '@preact/signals';
import { ArrowLeftIcon, ArrowRightIcon, ArrowUpIcon, SearchIcon, RefreshIcon } from '../utils/icons.js';
import { scanState } from '../stores/scan.js';
import { viewState } from '../stores/view.js';
import { diskState } from '../stores/disk.js';
import { formatBytes } from '../utils/format.js';

interface Props {
  onBack: () => void;
  onForward: () => void;
  onUp: () => void;
  onChooseFolder: () => Promise<string | null>;
  onScan: (scanId: number, dir: string) => void;
  onCancelScan: (scanId: number) => void;
}

export function CommandBar({
  onBack,
  onForward,
  onUp,
  onChooseFolder,
  onScan,
  onCancelScan,
}: Props) {
  const searchQuery = useSignal('');
  const scanProgress = scanState.value.progress;
  const isScanning = scanState.value.isScanning;
  const diskInfo = diskState.value.info;

  const handleSearch = (e: Event) => {
    const target = e.target as HTMLInputElement;
    searchQuery.value = target.value;
    viewState.value = { ...viewState.value, filter: { ...viewState.value.filter, query: target.value } };
  };

  const handleScan = async () => {
    const dir = await onChooseFolder();
    if (dir) {
      const scanId = Date.now();
      onScan(scanId, dir);
    }
  };

  const usedPercent = diskInfo ? ((diskInfo.totalBytes - diskInfo.freeBytes) / diskInfo.totalBytes) * 100 : 0;

  return (
    <div class="toolbar" role="toolbar" aria-label="Main commands">
      <div class="toolbar-group">
        <button class="icon-btn" aria-label="Back" onClick={onBack} disabled>
          <ArrowLeftIcon />
        </button>
        <button class="icon-btn" aria-label="Forward" onClick={onForward} disabled>
          <ArrowRightIcon />
        </button>
        <button class="icon-btn" aria-label="Up" onClick={onUp}>
          <ArrowUpIcon />
        </button>
        <button class="icon-btn" aria-label="Refresh" onClick={() => {}}>
          <RefreshIcon />
        </button>
      </div>

      <div class="toolbar-divider" aria-hidden="true"></div>

      <div class="toolbar-group" style={{ flex: 1, maxWidth: '400px' }}>
        <div style={{ position: 'relative', width: '100%' }}>
          <SearchIcon size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-ink-3)', pointerEvents: 'none' }} />
          <input
            type="search"
            class="input"
            placeholder="Search this folder (⌘F)"
            style={{ paddingLeft: '36px', width: '100%' }}
            value={searchQuery}
            onInput={handleSearch}
            aria-label="Search files"
            autoComplete="off"
          />
          <kbd style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', fontSize: '10px', color: 'var(--color-ink-3)', background: 'var(--color-surface-2)', padding: '1px 4px', borderRadius: '3px', border: '1px solid var(--color-line)' }}>⌘F</kbd>
        </div>
      </div>

      <div class="toolbar-divider" aria-hidden="true"></div>

      <div class="toolbar-group">
        <button
          class={`btn btn-primary ${isScanning ? 'btn-disabled' : ''}`}
          onClick={handleScan}
          disabled={isScanning}
          aria-label={isScanning ? 'Scan in progress' : 'Start scanning a folder'}
        >
          {isScanning ? 'Scanning…' : 'Scan folder'}
        </button>
        {isScanning && (
          <button class="btn" onClick={() => onCancelScan(scanState.value.scanId)} aria-label="Cancel scan">
            Cancel
          </button>
        )}
      </div>

      <div class="toolbar-divider" aria-hidden="true"></div>

      <div class="toolbar-group">
        <div class="disk-gauge" role="img" aria-label={`Disk usage: ${Math.round(usedPercent)}% used, ${diskInfo ? formatBytes(diskInfo.freeBytes) : '—'} free of ${diskInfo ? formatBytes(diskInfo.totalBytes) : '—'}`}>
          <div class="disk-gauge-segments">
            <div style={{ width: `${usedPercent}%`, background: 'var(--color-accent)' }}></div>
          </div>
          <div class="disk-gauge-text">
            <span class="used">{diskInfo ? formatBytes(diskInfo.totalBytes - diskInfo.freeBytes) : '—'} of {diskInfo ? formatBytes(diskInfo.totalBytes) : '—'}</span>
            <span class="free">{diskInfo ? formatBytes(diskInfo.freeBytes) : '—'} free</span>
          </div>
        </div>
      </div>
    </div>
  );
}