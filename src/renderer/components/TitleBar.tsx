import { h } from 'preact';
import { VinylIcon, ThemeIcon } from '../utils/icons.js';
import { useSignalEffect } from '@preact/signals';
import { viewState } from '../stores/view.js';

interface Props {
  currentPath: string;
}

export function TitleBar({ currentPath }: Props) {
  useSignalEffect(() => {
    const theme = viewState.value.theme;
    document.documentElement.setAttribute('data-theme', theme);
  });

  const toggleTheme = () => {
    const newTheme = viewState.value.theme === 'light' ? 'dark' : 'light';
    viewState.value = { ...viewState.value, theme: newTheme };
    localStorage.setItem('theme', newTheme);
  };

  const segments = currentPath.split('/').filter(Boolean);
  const crumbs: Array<{ label: string; path: string }> = [
    { label: 'Macintosh HD', path: '/' },
    ...segments.map((seg, i) => ({
      label: seg,
      path: '/' + segments.slice(0, i + 1).join('/'),
    })),
  ];

  return (
    <header class="titlebar" role="banner">
      <div class="titlebar-left" role="region" aria-label="App title" style={{ paddingLeft: '76px' }}>
        <VinylIcon size={16} class="wordmark-icon" />
        <span class="wordmark">Disk Jockey</span>
      </div>

      <div class="titlebar-center" role="navigation" aria-label="Current path">
        <nav class="breadcrumb" aria-label="Folder path">
          {crumbs.map((crumb, i) => (
            <span key={crumb.path} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              {i > 0 && (
                <span class="breadcrumb-separator" aria-hidden="true">
                  /
                </span>
              )}
              <span class="breadcrumb-part" data-path={crumb.path}>
                {crumb.label}
              </span>
            </span>
          ))}
        </nav>
      </div>

      <div class="titlebar-right">
        <button
          class="icon-btn"
          aria-label={viewState.value.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          onClick={toggleTheme}
        >
          <ThemeIcon size={16} dark={viewState.value.theme === 'dark'} />
        </button>
      </div>
    </header>
  );
}
