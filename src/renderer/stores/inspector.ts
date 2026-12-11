import { signal, computed } from '@preact/signals';
import type { FileNode, PreviewData } from '../../shared/ipc.js';

export interface InspectorState {
  node: FileNode | null;
  preview: PreviewData | null;
  loading: boolean;
}

export const inspectorState = signal<InspectorState>({
  node: null,
  preview: null,
  loading: false,
});

export function setInspection(node: FileNode | null) {
  inspectorState.value = {
    node,
    preview: null,
    loading: false,
  };
}

export function setPreview(preview: PreviewData | null) {
  inspectorState.value = {
    ...inspectorState.value,
    preview,
  };
}

export function setLoading(loading: boolean) {
  inspectorState.value = {
    ...inspectorState.value,
    loading,
  };
}

export const hasInspection = computed(() => inspectorState.value.node !== null);
export const currentNode = computed(() => inspectorState.value.node);
export const currentPreview = computed(() => inspectorState.value.preview);
export const isLoading = computed(() => inspectorState.value.loading);