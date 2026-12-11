import { signal, computed } from '@preact/signals';
import type { ViewMode, FilterState, SortState, SortDirection, TableColumn } from '../../shared/ipc.js';

const DEFAULT_COLUMNS: TableColumn[] = [
  { key: 'checkbox', label: '', width: '24px', align: 'left', visible: true, sortable: false },
  { key: 'name', label: 'Name', width: '1fr', align: 'left', visible: true, sortable: true },
  { key: 'size', label: 'Size', width: '88px', align: 'right', visible: true, sortable: true },
  { key: 'percent', label: '%', width: '64px', align: 'right', visible: true, sortable: true },
  { key: 'modified', label: 'Modified', width: '104px', align: 'right', visible: true, sortable: true },
  { key: 'items', label: 'Items', width: '56px', align: 'right', visible: true, sortable: true },
  { key: 'chevron', label: '', width: '24px', align: 'center', visible: true, sortable: false },
];

export interface ViewState {
  mode: ViewMode;
  filter: FilterState;
  sort: SortState;
  columns: TableColumn[];
  inspectorOpen: boolean;
  sidebarCollapsed: boolean;
  sidebarExpanded: boolean;
  theme: 'light' | 'dark';
}

export const viewState = signal<ViewState>({
  mode: 'table',
  filter: {
    query: '',
    minSize: null,
    sparseOnly: false,
    viewMode: 'table',
  },
  sort: {
    column: 'size',
    direction: 'desc',
  },
  columns: DEFAULT_COLUMNS,
  inspectorOpen: false,
  sidebarCollapsed: false,
  sidebarExpanded: false,
  theme: 'light',
});

export function setViewMode(mode: ViewMode) {
  viewState.value = { ...viewState.value, mode };
  viewState.value = { ...viewState.value, filter: { ...viewState.value.filter, viewMode: mode } };
}

export function setFilter(filter: Partial<FilterState>) {
  viewState.value = { ...viewState.value, filter: { ...viewState.value.filter, ...filter } };
}

export function setSort(column: string) {
  const current = viewState.value.sort;
  viewState.value = {
    ...viewState.value,
    sort: {
      column,
      direction: current.column === column && current.direction === 'asc' ? 'desc' : 'asc',
    },
  };
}

export function toggleColumn(key: string) {
  viewState.value = {
    ...viewState.value,
    columns: viewState.value.columns.map((c) =>
      c.key === key ? { ...c, visible: !c.visible } : c
    ),
  };
}

export function toggleInspector() {
  viewState.value = { ...viewState.value, inspectorOpen: !viewState.value.inspectorOpen };
}

export function setInspectorOpen(open: boolean) {
  viewState.value = { ...viewState.value, inspectorOpen: open };
}

export function toggleSidebar() {
  const v = viewState.value;
  const narrow = typeof window !== 'undefined' && window.innerWidth <= 1000;
  const effectivelyCollapsed = v.sidebarCollapsed || (narrow && !v.sidebarExpanded);
  viewState.value = effectivelyCollapsed
    ? { ...v, sidebarCollapsed: false, sidebarExpanded: true }
    : { ...v, sidebarCollapsed: true, sidebarExpanded: false };
}

export function setTheme(theme: 'light' | 'dark') {
  viewState.value = { ...viewState.value, theme };
  document.documentElement.setAttribute('data-theme', theme);
}

export function initTheme() {
  const saved = localStorage.getItem('theme') as 'light' | 'dark' | null;
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved ?? (prefersDark ? 'dark' : 'light');
  viewState.value = { ...viewState.value, theme };
  document.documentElement.setAttribute('data-theme', theme);
}

export const visibleColumns = computed(() =>
  viewState.value.columns.filter((c) => c.visible)
);

export const currentSort = computed(() => viewState.value.sort);
export const currentFilter = computed(() => viewState.value.filter);
export const currentMode = computed(() => viewState.value.mode);