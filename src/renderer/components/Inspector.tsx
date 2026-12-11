import { h } from 'preact';
import { signal, useSignal } from '@preact/signals';
import { OpenIcon, RevealIcon, TrashIcon } from '../utils/icons.js';
import { inspectorState } from '../stores/inspector.js';
import { collectorState } from '../stores/collector.js';
import { selectionState } from '../stores/selection.js';
import { formatBytes, formatDate } from '../utils/format.js';

interface Props {
  onOpen: (path: string) => void;
  onReveal: (path: string) => void;
  onTrash: (paths: string[]) => void;
  onDelete: (paths: string[]) => void;
  onAddToCollector: (id: string) => void;
}

export function Inspector({
  onOpen,
  onReveal,
  onTrash,
  onDelete,
  onAddToCollector,
}: Props) {
  const showDeleteConfirm = useSignal(false);
  const node = inspectorState.value.node;
  const preview = inspectorState.value.preview;
  const selectedIds = selectionState.value.selectedIds;
  const isInCollector = (id: string) => collectorState.value.items.some((i) => i.id === id);

  if (!node) {
    return (
      <div class="inspector empty-state" role="region" aria-label="Inspector">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8.9h.5a8.48 8.48 0 018 8v.5z" />
        </svg>
        <p>Select an item to inspect</p>
      </div>
    );
  }

  const handleDelete = async () => {
    await onDelete([node.id]);
    showDeleteConfirm.value = false;
  };

  return (
    <aside class="inspector" role="complementary" aria-label="Inspector">
      <div style={{ padding: '1rem', borderBottom: '1px solid var(--color-line)' }}>
        <div class="preview-area" aria-label="Preview">
          {preview?.type === 'image' && preview.data && (
            <img src={preview.data} alt={`Preview of ${node.name}`} />
          )}
          {preview?.type === 'text' && preview.data && (
            <pre style={{ padding: '0.5rem', fontSize: '0.6875rem', overflow: 'auto', height: '100%', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              {preview.data}
            </pre>
          )}
          {preview?.type === 'icon' && (
            <span style={{ fontSize: '48px' }} role="img" aria-label="File icon">📄</span>
          )}
          {!preview && <span style={{ color: 'var(--color-ink-3)', fontSize: '0.6875rem' }}>No preview</span>}
        </div>
        <h2 style={{ margin: '0.75rem 0 0.25rem', fontSize: '0.9375rem', fontWeight: 600, wordBreak: 'break-word' }}>
          {node.name}
        </h2>
        <p style={{ margin: 0, fontSize: '0.6875rem', color: 'var(--color-ink-3)', wordBreak: 'break-all' }}>
          {node.path}
        </p>
      </div>

      <dl style={{ padding: '1rem', borderBottom: '1px solid var(--color-line)' }} aria-label="File details">
        <div class="dl-row">
          <dt class="dl-label">Size</dt>
          <dd class="dl-value">{formatBytes(node.size)}</dd>
        </div>
        {node.logicalSize && node.logicalSize > node.size * 1.01 && (
          <div class="dl-row">
            <dt class="dl-label">Logical</dt>
            <dd class="dl-value">{formatBytes(node.logicalSize)}</dd>
          </div>
        )}
        <div class="dl-row">
          <dt class="dl-label">Kind</dt>
          <dd class="dl-value">{node.kind}</dd>
        </div>
        <div class="dl-row">
          <dt class="dl-label">Modified</dt>
          <dd class="dl-value">{formatDate(node.modified)}</dd>
        </div>
        <div class="dl-row">
          <dt class="dl-label">Created</dt>
          <dd class="dl-value">{formatDate(node.created)}</dd>
        </div>
        {node.isDirectory && (
          <div class="dl-row">
            <dt class="dl-label">Items</dt>
            <dd class="dl-value">{node.itemCount.toLocaleString()}</dd>
          </div>
        )}
      </dl>

      <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div class="inspector-grid">
          <button class="btn btn-ghost" onClick={() => onOpen(node.path)} aria-label="Open">
            <OpenIcon size={14} /> Open
          </button>
          <button class="btn btn-ghost" onClick={() => onReveal(node.path)} aria-label="Reveal in Finder">
            <RevealIcon size={14} /> Reveal
          </button>
          <button class="btn btn-ghost" onClick={() => onTrash([node.path])} aria-label="Move to Trash">
            <TrashIcon size={14} /> Trash
          </button>
          <button
            class="btn btn-danger"
            onClick={() => { showDeleteConfirm.value = true; }}
            aria-label="Delete permanently"
          >
            Delete
          </button>
        </div>
        <button
          class={`btn ${isInCollector(node.id) ? 'btn-ghost' : 'btn-primary'}`}
          onClick={() => onAddToCollector(node.id)}
          style={{ width: '100%' }}
        >
          {isInCollector(node.id) ? 'Added to Collector' : 'Add to Collector'}
        </button>
      </div>

      {showDeleteConfirm.value && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
          }}
          onClick={() => { showDeleteConfirm.value = false; }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-title"
        >
          <div
            class="card"
            style={{ maxWidth: '400px', padding: '1.5rem' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-title" style={{ margin: '0 0 0.5rem', fontSize: '1rem' }}>
              Delete permanently?
            </h3>
            <p style={{ margin: '0 0 1.5rem', color: 'var(--color-ink-2)', fontSize: '0.875rem' }}>
              This will permanently delete <strong>{node.name}</strong> ({formatBytes(node.size)}).
              This action cannot be undone.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button class="btn" onClick={() => { showDeleteConfirm.value = false; }}>Cancel</button>
              <button class="btn btn-danger" onClick={handleDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}