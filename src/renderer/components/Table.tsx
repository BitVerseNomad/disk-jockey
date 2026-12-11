import { h } from 'preact';
import { ChevronRightIcon, SortAscIcon, SortDescIcon } from '../utils/icons.js';
import { signal, useSignal } from '@preact/signals';
import { scanState } from '../stores/scan.js';
import { selectionState } from '../stores/selection.js';
import { viewState } from '../stores/view.js';
import { formatBytes, formatPercent, formatDate } from '../utils/format.js';

interface Props {
  nodes: Array<{
    id: string;
    name: string;
    path: string;
    isDir?: boolean;
    isDirectory?: boolean;
    size: number;
    logicalSize?: number;
    percent?: number;
    percentOfParent?: number;
    modified: number;
    items?: number;
    children?: Array<{ name: string; path: string; isDir?: boolean }>;
  }>;
  parentPath: string;
  onSelect: (id: string, event?: { shiftKey: boolean; metaKey: boolean }) => void;
  onOpen: (id: string) => void;
  onReveal: (path: string) => void;
  onTrash: (paths: string[]) => void;
  onDelete: (paths: string[]) => void;
  onPreview: (path: string) => void;
}

export function Table({
  nodes,
  parentPath,
  onSelect,
  onOpen,
  onReveal,
  onTrash,
  onDelete,
  onPreview,
}: Props) {
  const expandedRows = useSignal<Set<string>>(new Set());
  const hoveredId = useSignal<string | null>(null);
  const sort = viewState.value.sort;
  const filter = viewState.value.filter;
  const selectedIds = selectionState.value.selectedIds;

  const sortedNodes = [...nodes].sort((a, b) => {
    const direction = sort.direction === 'asc' ? 1 : -1;
    const ka = sort.column as keyof typeof a;
    const kb = sort.column as keyof typeof b;
    let va: any = a[ka] ?? '';
    let vb: any = b[kb] ?? '';
    if (sort.column === 'percent') {
      va = a.percent ?? a.percentOfParent ?? 0;
      vb = b.percent ?? b.percentOfParent ?? 0;
    }
    if (Array.isArray(va)) va = '';
    if (Array.isArray(vb)) vb = '';
    if (sort.column === 'name') {
      va = String(va).toLowerCase();
      vb = String(vb).toLowerCase();
    }
    if (va < vb) return -1 * direction;
    if (va > vb) return 1 * direction;
    return 0;
  });

  const filteredNodes = sortedNodes.filter((node) => {
    if (filter.query && !node.name.toLowerCase().includes(filter.query.toLowerCase())) return false;
    if (filter.minSize && node.size < filter.minSize) return false;
    if (filter.sparseOnly && !node.logicalSize) return false;
    return true;
  });

  const handleSort = (column: string) => {
    viewState.value = {
      ...viewState.value,
      sort: {
        column,
        direction: sort.column === column && sort.direction === 'asc' ? 'desc' : 'asc',
      },
    };
  };

  const handleRowClick = (node: typeof nodes[0], e: MouseEvent) => {
    onSelect(node.id, { shiftKey: e.shiftKey, metaKey: e.metaKey });
  };

  const handleRowDblClick = (node: typeof nodes[0]) => {
    if (node.isDir) {
      onOpen(node.id);
    }
  };

  const handleCheckboxClick = (e: Event, id: string) => {
    e.stopPropagation();
    onSelect(id);
  };

  const handleContextMenu = (e: MouseEvent, node: typeof nodes[0]) => {
    e.preventDefault();
    // Context menu would be implemented here
  };

  return (
    <div class="table-wrapper" role="region" aria-label="File table" tabIndex={0}>
      <table>
        <thead>
          <tr role="row">
            <th scope="col" style={{ width: '24px' }} aria-label="Select">
              <input
                type="checkbox"
                class="checkbox"
                checked={selectedIds.size === filteredNodes.length && filteredNodes.length > 0}
                indeterminate={selectedIds.size > 0 && selectedIds.size < filteredNodes.length}
                onChange={() => {
                  const next = new Set(selectionState.value.selectedIds);
                  if (selectedIds.size === filteredNodes.length) {
                    filteredNodes.forEach((n) => next.delete(n.id));
                  } else {
                    filteredNodes.forEach((n) => next.add(n.id));
                  }
                  selectionState.value = { ...selectionState.value, selectedIds: next };
                }}
                aria-label="Select all"
              />
            </th>
            <th
              scope="col"
              class="sortable"
              style={{ width: '1fr', minWidth: '260px' }}
              onClick={() => handleSort('name')}
              aria-sort={sort.column === 'name' ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                Name
                {sort.column === 'name' && (
                  sort.direction === 'asc' ? <SortAscIcon size={10} /> : <SortDescIcon size={10} />
                )}
              </span>
            </th>
            <th
              scope="col"
              class="sortable size-cell"
              onClick={() => handleSort('size')}
              aria-sort={sort.column === 'size' ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', justifyContent: 'flex-end' }}>
                Size
                {sort.column === 'size' && (
                  sort.direction === 'asc' ? <SortAscIcon size={10} /> : <SortDescIcon size={10} />
                )}
              </span>
            </th>
            <th
              scope="col"
              class="sortable percent-cell"
              onClick={() => handleSort('percent')}
              aria-sort={sort.column === 'percent' ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', justifyContent: 'flex-end' }}>
                %
                {sort.column === 'percent' && (
                  sort.direction === 'asc' ? <SortAscIcon size={10} /> : <SortDescIcon size={10} />
                )}
              </span>
            </th>
            <th
              scope="col"
              class="sortable modified-cell"
              onClick={() => handleSort('modified')}
              aria-sort={sort.column === 'modified' ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', justifyContent: 'flex-end' }}>
                Modified
                {sort.column === 'modified' && (
                  sort.direction === 'asc' ? <SortAscIcon size={10} /> : <SortDescIcon size={10} />
                )}
              </span>
            </th>
            <th
              scope="col"
              class="sortable items-cell"
              onClick={() => handleSort('items')}
              aria-sort={sort.column === 'items' ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', justifyContent: 'flex-end' }}>
                Items
                {sort.column === 'items' && (
                  sort.direction === 'asc' ? <SortAscIcon size={10} /> : <SortDescIcon size={10} />
                )}
              </span>
            </th>
            <th scope="col" class="chevron-cell" aria-label="Actions">
              <span class="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {filteredNodes.length === 0 && (
            <tr>
              <td colSpan={7} style={{ textAlign: 'center', padding: '3rem', color: 'var(--color-ink-3)' }}>
                No items match your filters.
              </td>
            </tr>
          )}
          {filteredNodes.map((node) => (
            <tr
              key={node.id}
              role="row"
              aria-selected={selectedIds.has(node.id)}
              className={selectedIds.has(node.id) ? 'selected' : ''}
              onClick={(e) => handleRowClick(node, e)}
              onDblClick={() => handleRowDblClick(node)}
              onContextMenu={(e) => handleContextMenu(e, node)}
              onMouseEnter={() => hoveredId.value = node.id}
              onMouseLeave={() => hoveredId.value = null}
            >
              <td style={{ width: '24px', textAlign: 'center' }}>
                <input
                  type="checkbox"
                  class="checkbox"
                  checked={selectedIds.has(node.id)}
                  onChange={(e) => handleCheckboxClick(e, node.id)}
                  aria-label={`Select ${node.name}`}
                />
              </td>
              <td class="name-cell" style={{ minWidth: '260px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {node.isDir ? (
                    <span style={{ color: 'var(--color-accent)' }} role="img" aria-label="Folder">📁</span>
                  ) : (
                    <span role="img" aria-label="File">📄</span>
                  )}
                  <span>{node.name}</span>
                  {expandedRows.value.has(node.id) && node.children && (
                    <ChevronRightIcon size={12} style={{ transform: 'rotate(90deg)', color: 'var(--color-ink-3)' }} />
                  )}
                </div>
                <div class="path">{parentPath}/{node.name}</div>
                {node.isDir && (
                  <div class="progress-bar" style={{ marginTop: '4px' }}>
                    <div style={{ width: `${node.percent ?? node.percentOfParent ?? 0}%` }}></div>
                  </div>
                )}
              </td>
              <td class="size-cell">
                {formatBytes(node.size)}
                {node.logicalSize && node.logicalSize > node.size * 1.01 && (
                  <div style={{ fontSize: '0.6875rem', color: 'var(--color-ink-3)', marginTop: '2px' }}>
                    on disk {formatBytes(node.logicalSize)}
                  </div>
                )}
              </td>
              <td class="percent-cell">{node.percent ?? node.percentOfParent ? `${Math.round((node.percent ?? node.percentOfParent) as number)}%` : '—'}</td>
              <td class="modified-cell">{formatDate(node.modified)}</td>
              <td class="items-cell">{(node.items ?? 0) > 0 ? String(node.items) : '—'}</td>
              <td class="chevron-cell" style={{ textAlign: 'center', color: 'var(--color-ink-3)' }}>
                {node.isDir && <ChevronRightIcon size={12} />}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}