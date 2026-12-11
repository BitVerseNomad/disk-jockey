import { h } from 'preact';
import { formatBytes } from '../utils/format.js';
import type { FileNode } from '../../shared/ipc.js';

interface Props {
  nodes: FileNode[];
  topFiles: Array<{ path: string; size: number }>;
  onSelect: (id: string, event?: { shiftKey: boolean; metaKey: boolean }) => void;
}

export function Largest({ nodes, topFiles, onSelect }: Props) {
  const byPath = new Map(nodes.map((n) => [n.path, n]));

  const rows: Array<{ path: string; name: string; size: number; kind: string; id: string }> = [];

  if (topFiles.length) {
    for (const f of topFiles) {
      const node = byPath.get(f.path);
      rows.push({
        path: f.path,
        name: node?.name ?? f.path.split('/').pop() ?? f.path,
        size: f.size,
        kind: node?.kind ?? 'other',
        id: node?.id ?? f.path,
      });
    }
  } else {
    for (const n of nodes) {
      rows.push({ path: n.path, name: n.name, size: n.size, kind: n.kind, id: n.id });
    }
    rows.sort((a, b) => b.size - a.size);
  }

  const shown = rows.slice(0, 50);
  const max = shown[0]?.size ?? 1;

  if (!shown.length) {
    return (
      <div class="empty-state" role="region" aria-label="Largest files">
        <p>Nothing to show yet — run a scan first.</p>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }} role="region" aria-label="Largest files">
      {shown.map((row, i) => (
        <div
          key={row.path}
          class="largest-row"
          onClick={(e: MouseEvent) => onSelect(row.id, { shiftKey: e.shiftKey, metaKey: e.metaKey })}
          role="button"
          tabIndex={0}
          aria-label={`${row.name}, ${formatBytes(row.size)}`}
        >
          <span class="largest-rank">{i + 1}</span>
          <span class="largest-info">
            <span class="largest-name">{row.name}</span>
            <span class="largest-path">{row.path}</span>
          </span>
          <span class="largest-kind">{row.kind}</span>
          <span class="largest-size">{formatBytes(row.size)}</span>
          <span class="largest-bar">
            <div style={{ width: `${(row.size / max) * 100}%` }} />
          </span>
        </div>
      ))}
    </div>
  );
}
