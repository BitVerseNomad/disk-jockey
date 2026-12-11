import { signal, computed } from '@preact/signals';
import type { CollectorItem, FileNode } from '../../shared/ipc.js';

export interface CollectorState {
  items: CollectorItem[];
}

export const collectorState = signal<CollectorState>({
  items: [],
});

export function addToCollector(node: FileNode) {
  const current = collectorState.value;
  if (current.items.some((i) => i.id === node.id)) return;

  collectorState.value = {
    items: [
      ...current.items,
      {
        id: node.id,
        name: node.name,
        path: node.path,
        size: node.size,
        kind: node.kind,
      },
    ],
  };
}

export function removeFromCollector(id: string) {
  collectorState.value = {
    items: collectorState.value.items.filter((i) => i.id !== id),
  };
}

export function clearCollector() {
  collectorState.value = { items: [] };
}

export function isInCollector(id: string): boolean {
  return collectorState.value.items.some((i) => i.id === id);
}

export const collectorCount = computed(() => collectorState.value.items.length);
export const collectorTotalSize = computed(() =>
  collectorState.value.items.reduce((sum, i) => sum + i.size, 0)
);
export const collectorItems = computed(() => collectorState.value.items);