import { h } from 'preact';
import { scanState } from '../stores/scan.js';
import { selectionState } from '../stores/selection.js';
import { formatBytes } from '../utils/format.js';

export function StatusBar() {
  const totalSize = scanState.value.progress?.totalSize ?? 0;
  const itemCount = scanState.value.roots.length;
  const selectedCount = selectionState.value.selectedIds.size;
  const selectedSize = 0; // Would need to compute from selected nodes

  return (
    <footer class="status-bar" role="status" aria-live="polite">
      <div>
        {selectedCount > 0
          ? `${selectedCount} selected · ${formatBytes(selectedSize)}`
          : `${itemCount} items · ${formatBytes(totalSize)}`}
      </div>
      <div>
        {scanState.value.progress?.elapsedMs
          ? `Scanned in ${(scanState.value.progress.elapsedMs / 1000).toFixed(1)}s`
          : 'Ready'}
      </div>
      <div>Disk Jockey 1.0</div>
    </footer>
  );
}