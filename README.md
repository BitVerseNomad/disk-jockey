# Disk Jockey

A flagship macOS disk-space analyzer — see where your space went, clean up from there.

![Disk Jockey](docs/design/shots/app-1440.png)

Disk Jockey scans a folder and shows what is actually taking space: in a table, a treemap, or a ranked list of the largest files. It counts **allocated blocks** (like `du`), not logical size — a `Docker.raw` with a 1 TB logical size might occupy 30 GB on disk, and Disk Jockey tells you the truth.

## Features

- **Real sizes** — allocated blocks, sparse-file aware (“on disk” shown when it differs from logical size)
- **Streaming scans** — rows appear folder by folder while the scan runs; cancel any time
- **Three views** — Table (sortable, filterable), Treemap (squarified, colored by kind), Largest files
- **Inspector** — details, preview, and actions for the selected item
- **Safe cleanup** — move to Trash with undo, or delete permanently behind a native confirmation dialog
- **Native feel** — hidden title bar with traffic lights, system light/dark appearance, keyboard-first

## Run it

```sh
npm install
npm run dev      # Vite dev server (HMR) + Electron
```

Live HMR: while `npm run dev` is running, edits to the renderer hot-reload in the Electron window instantly — no rebuild or relaunch.

## Build & package

```sh
npm run build          # renderer (Vite) + main/preload (tsc) → dist/
npm run package        # release/Disk Jockey.app (unsigned, ad-hoc signed)
npm run package:dmg    # release/Disk-Jockey-<version>-<arch>.dmg + .sha256
```

## Install (unsigned build)

Disk Jockey is distributed unsigned (no Apple Developer ID yet), so macOS Gatekeeper will warn on first launch. Either:

- Right-click the app in Finder → **Open** → **Open** ("Open Anyway"), or
- Remove the quarantine flag from a terminal:

```sh
xattr -dr com.apple.quarantine "/Applications/Disk Jockey.app"
```

The DMG contains the app plus an **Applications** shortcut — drag to install.

## Tech stack

- **Electron 30** — main process (parallel `stat` scanner, Trash/delete, dialogs) + sandboxed preload IPC
- **TypeScript** everywhere, typed IPC contract in `src/shared/ipc.ts`
- **Preact + @preact/signals** renderer, **Tailwind CSS v4**, **Vite 5**
- **Vitest** + **Playwright** for tests

## License

MIT — see [LICENSE](LICENSE).
