import { signal, computed } from '@preact/signals';
import type { FileNode } from '../../shared/ipc.js';

export interface SelectionState {
  selectedIds: Set<string>;
  anchorId: string | null;
  lastClickedId: string | null;
}

export const selectionState = signal<SelectionState>({
  selectedIds: new Set(),
  anchorId: null,
  lastClickedId: null,
});

export function selectNode(id: string, event?: { shiftKey: boolean; metaKey: boolean }) {
  const current = selectionState.value;
  const newSelected = new Set(current.selectedIds);

  if (event?.shiftKey && current.anchorId) {
    // Range selection - would need flat list to implement properly
    // For now, just toggle
    if (newSelected.has(id)) newSelected.delete(id);
    else newSelected.add(id);
  } else if (event?.metaKey) {
    // Toggle
    if (newSelected.has(id)) newSelected.delete(id);
    else newSelected.add(id);
  } else {
    // Single select
    newSelected.clear();
    newSelected.add(id);
  }

  selectionState.value = {
    selectedIds: newSelected,
    anchorId: current.anchorId ?? id,
    lastClickedId: id,
  };
}

export function clearSelection() {
  selectionState.value = {
    selectedIds: new Set(),
    anchorId: null,
    lastClickedId: null,
  };
}

export function setAnchor(id: string) {
  selectionState.value = {
    ...selectionState.value,
    anchorId: id,
  };
}

export function isSelected(id: string): boolean {
  return selectionState.value.selectedIds.has(id);
}

export function getSelectedIds(): string[] {
  return Array.from(selectionState.value.selectedIds);
}

export function getSelectionCount(): number {
  return selectionState.value.selectedIds.size;
}

export const selectedCount = computed(() => selectionState.value.selectedIds.size);
export const hasSelection = computed(() => selectionState.value.selectedIds.size > 0);