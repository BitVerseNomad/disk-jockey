import { h } from 'preact';
import { FolderIcon, DiskIcon, HomeIcon, ChevronDownIcon } from '../utils/icons.js';
import { useSignal } from '@preact/signals';
import { scanState } from '../stores/scan.js';
import { selectionState } from '../stores/selection.js';
import { formatBytes } from '../utils/format.js';

// Fallback sizes keyed by last path segment, used until a scan provides real ones.
const FALLBACK_SIZES: Record<string, number> = {
  Desktop: 21 * 1024 ** 3,
  Downloads: 8 * 1024 ** 3,
  Documents: 3 * 1024 ** 3,
  Library: 96 * 1024 ** 3,
  '.colima': 63 * 1024 ** 3,
  '.cache': 37 * 1024 ** 3,
  '.npm': 27 * 1024 ** 3,
  '.Trash': 20 * 1024 ** 3,
};

interface Props {
  onSelectPath: (path: string) => void;
  homeDir: string;
}

export function Sidebar({ onSelectPath, homeDir }: Props) {
  const volumesOpen = useSignal(true);
  const favoritesOpen = useSignal(true);

  const selectedIds = selectionState.value.selectedIds;
  const flatNodes = scanState.value.flatNodes;
  const roots = scanState.value.roots;

  const homeLeaf = homeDir.split('/').filter(Boolean).pop() ?? 'Home';

  const favorites = [
    { id: 'home', name: 'Home', path: homeDir, icon: HomeIcon },
    { id: 'desktop', name: 'Desktop', path: `${homeDir}/Desktop`, icon: FolderIcon },
    { id: 'downloads', name: 'Downloads', path: `${homeDir}/Downloads`, icon: FolderIcon },
    { id: 'documents', name: 'Documents', path: `${homeDir}/Documents`, icon: FolderIcon },
    { id: 'library', name: 'Library', path: `${homeDir}/Library`, icon: FolderIcon },
    { id: 'colima', name: '.colima', path: `${homeDir}/.colima`, icon: FolderIcon },
    { id: 'cache', name: '.cache', path: `${homeDir}/.cache`, icon: FolderIcon },
    { id: 'npm', name: '.npm', path: `${homeDir}/.npm`, icon: FolderIcon },
    { id: 'trash', name: '.Trash', path: `${homeDir}/.Trash`, icon: FolderIcon },
  ];

  const getSizeForPath = (path: string): number | null => {
    const node =
      roots.find((n) => n.path === path) ?? flatNodes.find((n) => n.path === path);
    if (node) return node.size;
    const segment = path.split('/').pop() ?? '';
    return FALLBACK_SIZES[segment] ?? null;
  };

  const isActive = (path: string): boolean => {
    return selectedIds.has(path) || flatNodes.some((n) => n.path === path && selectedIds.has(n.id));
  };

  return (
    <aside class="sidebar" role="complementary" aria-label="Locations">
      <section aria-label="Volumes">
        <div class="section-label">Volumes</div>
        <button
          class="sidebar-row sidebar-toggle"
          onClick={() => {
            volumesOpen.value = !volumesOpen.value;
          }}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
          aria-expanded={volumesOpen.value}
        >
          <span>
            <DiskIcon size={14} style={{ marginRight: '6px' }} />
            Macintosh HD
          </span>
          <ChevronDownIcon
            size={12}
            style={{ transform: volumesOpen.value ? 'rotate(180deg)' : 'none', transition: 'transform 120ms' }}
          />
        </button>
        {volumesOpen.value && (
          <div class="sidebar-children" style={{ paddingLeft: '8px' }}>
            <div
              class="sidebar-row"
              onClick={() => onSelectPath(homeDir)}
              aria-current={isActive(homeDir) ? 'true' : 'false'}
            >
              <FolderIcon size={14} />
              <span class="name">{homeLeaf}</span>
              {getSizeForPath(homeDir) != null && (
                <span class="size">{formatBytes(getSizeForPath(homeDir) as number)}</span>
              )}
            </div>
          </div>
        )}
      </section>

      <section aria-label="Favorites">
        <div class="section-label">Favorites</div>
        <button
          class="sidebar-row sidebar-toggle"
          onClick={() => {
            favoritesOpen.value = !favoritesOpen.value;
          }}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
          aria-expanded={favoritesOpen.value}
        >
          <span>Favorites</span>
          <ChevronDownIcon
            size={12}
            style={{
              transform: favoritesOpen.value ? 'rotate(180deg)' : 'none',
              transition: 'transform 120ms',
            }}
          />
        </button>
        {favoritesOpen.value && (
          <div>
            {favorites.map((fav) => (
              <button
                key={fav.id}
                class={`sidebar-row ${isActive(fav.path) ? 'active' : ''}`}
                onClick={() => onSelectPath(fav.path)}
                aria-current={isActive(fav.path) ? 'true' : 'false'}
              >
                <fav.icon size={14} />
                <span class="name">{fav.name}</span>
                {getSizeForPath(fav.path) != null && (
                  <span class="size">{formatBytes(getSizeForPath(fav.path) as number)}</span>
                )}
              </button>
            ))}
          </div>
        )}
      </section>
    </aside>
  );
}
