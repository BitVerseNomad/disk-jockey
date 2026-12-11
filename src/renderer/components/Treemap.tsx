import { h } from 'preact';
import { formatBytes } from '../utils/format.js';
import type { FileNode } from '../../shared/ipc.js';

const KIND_COLORS: Record<string, string> = {
  folder: '#5b7a99',
  'disk-image': '#7d5ba6',
  archive: '#b07d2b',
  cache: '#2b8a6e',
  log: '#8a8f98',
  database: '#9465a8',
  binary: '#51617d',
  source: '#5a9e46',
  document: '#3e88c7',
  media: '#c2517b',
  other: '#98a2b3',
};

interface Tile {
  node: FileNode;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function worst(items: FileNode[], rect: Rect, scale: number): number {
  if (!items.length) return Infinity;
  const side = Math.min(rect.w, rect.h);
  let worstAspect = 0;
  for (const item of items) {
    const area = item.size * scale;
    const aspect = Math.max((side * side) / area, area / (side * side));
    worstAspect = Math.max(worstAspect, aspect);
  }
  return worstAspect;
}

function layout(items: FileNode[], rect: Rect, scale: number, out: Tile[]): void {
  if (!items.length) return;
  if (items.length === 1) {
    out.push({ node: items[0], ...rect });
    return;
  }

  const horizontal = rect.w >= rect.h;
  const side = horizontal ? rect.w : rect.h;
  let row: FileNode[] = [];
  let best = Infinity;

  for (let i = 0; i < items.length; i++) {
    const candidate = [...row, items[i]];
    const score = worst(candidate, rect, scale);
    if (score <= best) {
      row = candidate;
      best = score;
    } else {
      placeRow(row, rect, horizontal, scale, out);
      const rowArea = row.reduce((s, n) => s + n.size * scale, 0);
      const strip = rowArea / side;
      if (horizontal) {
        rect = { x: rect.x, y: rect.y + strip, w: rect.w, h: rect.h - strip };
      } else {
        rect = { x: rect.x + strip, y: rect.y, w: rect.w - strip, h: rect.h };
      }
      row = [items[i]];
      best = worst(row, rect, scale);
    }
  }
  if (row.length) placeRow(row, rect, horizontal, scale, out);
}

function placeRow(
  row: FileNode[],
  rect: Rect,
  horizontal: boolean,
  scale: number,
  out: Tile[]
): void {
  const rowArea = row.reduce((s, n) => s + n.size * scale, 0);
  const side = horizontal ? rect.w : rect.h;
  const strip = rowArea / side;
  let offset = horizontal ? rect.x : rect.y;
  for (const item of row) {
    const area = item.size * scale;
    const len = area / strip;
    if (horizontal) {
      out.push({ node: item, x: offset, y: rect.y, w: len, h: strip });
      offset += len;
    } else {
      out.push({ node: item, x: rect.x, y: offset, w: strip, h: len });
      offset += len;
    }
  }
}

interface Props {
  nodes: FileNode[];
  onSelect: (id: string, event?: { shiftKey: boolean; metaKey: boolean }) => void;
}

export function Treemap({ nodes, onSelect }: Props) {
  const items = nodes.filter((n) => n.size > 0).sort((a, b) => b.size - a.size);
  const total = items.reduce((s, n) => s + n.size, 0);

    if (!items.length) {
    return (
      <div class="empty-state" role="region" aria-label="Treemap">
        <p>Nothing to show yet — run a scan first.</p>
      </div>
    );
  }

  const tiles: Tile[] = [];
  layout(items, { x: 0, y: 0, w: 100, h: 100 }, (100 * 100) / total, tiles);

  const legendKinds = Array.from(new Set(items.map((n) => n.kind)));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="treemap" style={{ position: 'relative', flex: 1, minHeight: 0 }} role="region" aria-label="Treemap">
        {tiles.map((tile) => {
          const color = KIND_COLORS[tile.node.kind] ?? KIND_COLORS.other;
          const showLabel = tile.w > 7 && tile.h > 6;
          const showSize = tile.w > 10 && tile.h > 10;
          return (
            <div
              key={tile.node.id}
              class="treemap-tile"
              style={{
                left: `${tile.x}%`,
                top: `${tile.y}%`,
                width: `${tile.w}%`,
                height: `${tile.h}%`,
                background: color,
              }}
              onClick={(e: MouseEvent) => onSelect(tile.node.id, { shiftKey: e.shiftKey, metaKey: e.metaKey })}
              role="button"
              tabIndex={0}
              aria-label={`${tile.node.name}, ${formatBytes(tile.node.size)}`}
            >
              {showLabel && (
                <div class="label">
                  <span style={{ fontWeight: 600 }}>{tile.node.name}</span>
                  {showSize && <span>{formatBytes(tile.node.size)}</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div class="treemap-legend" aria-label="Kinds legend">
        {legendKinds.map((kind) => (
          <span key={kind} class="treemap-legend-item">
            <span class="treemap-legend-swatch" style={{ background: KIND_COLORS[kind] ?? KIND_COLORS.other }} />
            {kind}
          </span>
        ))}
      </div>
    </div>
  );
}
