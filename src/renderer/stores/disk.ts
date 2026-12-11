import { signal, computed } from '@preact/signals';
import type { DiskInfo } from '../../shared/ipc.js';

export interface DiskState {
  info: DiskInfo | null;
  loading: boolean;
}

export const diskState = signal<DiskState>({
  info: null,
  loading: false,
});

export function setDiskInfo(info: DiskInfo | null) {
  diskState.value = { info, loading: false };
}

export function setLoading(loading: boolean) {
  diskState.value = { ...diskState.value, loading };
}

export const usedBytes = computed(() => diskState.value.info?.usedBytes ?? 0);
export const freeBytes = computed(() => diskState.value.info?.freeBytes ?? 0);
export const totalBytes = computed(() => diskState.value.info?.totalBytes ?? 0);
export const usedPercent = computed(() => {
  const total = totalBytes.value;
  if (total === 0) return 0;
  return (usedBytes.value / total) * 100;
});