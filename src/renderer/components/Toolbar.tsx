import { h } from 'preact';
import { viewState } from '../stores/view.js';

interface Props {
  onKindChange: (kind: string) => void;
  currentKind: string;
}

export function Toolbar({ onKindChange, currentKind }: Props) {
  const viewMode = viewState.value.mode;
  const filter = viewState.value.filter;

  const handleViewChange = (mode: 'table' | 'treemap' | 'largest') => {
    viewState.value = { ...viewState.value, mode };
    viewState.value = { ...viewState.value, filter: { ...viewState.value.filter, viewMode: mode } };
  };

  const handleMinSizeChange = (e: Event) => {
    const target = e.target as HTMLSelectElement;
    viewState.value = { ...viewState.value, filter: { ...viewState.value.filter, minSize: target.value === 'any' ? null : parseInt(target.value) } };
  };

  const handleSparseChange = (e: Event) => {
    const target = e.target as HTMLInputElement;
    viewState.value = { ...viewState.value, filter: { ...viewState.value.filter, sparseOnly: target.checked } };
  };

  const handleKindChange = (e: Event) => {
    const target = e.target as HTMLSelectElement;
    onKindChange(target.value);
  };

  return (
    <div class="toolbar" role="toolbar" aria-label="View controls">
      <div class="toolbar-group" role="group" aria-label="View mode">
        <button
          class={`segmented-btn ${viewMode === 'table' ? 'active' : ''}`}
          onClick={() => handleViewChange('table')}
          aria-pressed={viewMode === 'table'}
        >
          Table
        </button>
        <button
          class={`segmented-btn ${viewMode === 'treemap' ? 'active' : ''}`}
          onClick={() => handleViewChange('treemap')}
          aria-pressed={viewMode === 'treemap'}
        >
          Treemap
        </button>
        <button
          class={`segmented-btn ${viewMode === 'largest' ? 'active' : ''}`}
          onClick={() => handleViewChange('largest')}
          aria-pressed={viewMode === 'largest'}
        >
          Largest
        </button>
      </div>

      <div class="toolbar-divider" aria-hidden="true"></div>

      <div class="toolbar-group" role="group" aria-label="Filters">
        <label htmlFor="min-size" class="sr-only">Minimum size</label>
        <select
          id="min-size"
          class="select"
          value={filter.minSize === null ? 'any' : String(filter.minSize)}
          onChange={handleMinSizeChange}
          aria-label="Minimum file size"
        >
          <option value="any">Any size</option>
          <option value={10 * 1024 * 1024}>10 MB</option>
          <option value={100 * 1024 * 1024}>100 MB</option>
          <option value={1024 * 1024 * 1024}>1 GB</option>
        </select>

        <label class="checkbox-label" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            class="checkbox"
            checked={filter.sparseOnly}
            onChange={handleSparseChange}
            aria-label="Sparse files only"
          />
          <span style={{ fontSize: '0.8125rem' }}>Sparse only</span>
        </label>
      </div>

      {viewMode === 'largest' && (
        <>
          <div class="toolbar-divider" aria-hidden="true"></div>
          <div class="toolbar-group" role="group" aria-label="Kind filter">
            <label htmlFor="kind-filter" class="sr-only">File kind</label>
            <select
              id="kind-filter"
              class="select"
              value={currentKind}
              onChange={handleKindChange}
              aria-label="Filter by file kind"
            >
              <option value="all">All kinds</option>
              <option value="folder">Folders</option>
              <option value="disk-image">Disk images</option>
              <option value="archive">Archives</option>
              <option value="cache">Cache</option>
              <option value="binary">Binaries</option>
              <option value="source">Source code</option>
              <option value="document">Documents</option>
              <option value="media">Media</option>
              <option value="other">Other</option>
            </select>
          </div>
        </>
      )}
    </div>
  );
}