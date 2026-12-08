# Project Tiles

[![Latest release](https://img.shields.io/github/v/release/InvisibleF0x/project-tiles?label=release)](https://github.com/InvisibleF0x/project-tiles/releases/latest)
[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code-Marketplace-007ACC?logo=visualstudiocode)](https://marketplace.visualstudio.com/items?itemName=dominikmech.project-tiles)
[![Open VSX](https://img.shields.io/open-vsx/v/dominikmech/project-tiles?label=Open%20VSX)](https://open-vsx.org/extension/dominikmech/project-tiles)
[![CI](https://img.shields.io/github/actions/workflow/status/InvisibleF0x/project-tiles/ci.yml?branch=main&label=CI)](https://github.com/InvisibleF0x/project-tiles/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/InvisibleF0x/project-tiles)](LICENSE)
[![Sponsor](https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2?logo=githubsponsors)](https://github.com/sponsors/InvisibleF0x)

A lightweight tile dashboard for your projects, in its own editor tab. Available for VS Code and its forks
(Positron, Cursor, Antigravity, VSCodium) and for JetBrains IDEs (PhpStorm, IntelliJ IDEA, WebStorm, …),
all sharing one project list.

![Project Tiles dashboard](docs/images/dashboard.png)

## Features

- Tiles with **name, description, logo** (emoji or text, an image file, or an auto-detected `logo.png` / `icon.png`) and colour
- **Collections** with colours and descriptions; drag & drop to reorder projects and collections
- **Git branch and last commit** per repository, plus an **ahead/behind badge** (↓ to pull, ↑ to push, ✓ up to date)
  and **fetch / pull / push buttons** (pull is fast-forward only); tiles refresh on their own after pull / commit / checkout
- **Your own tile buttons**: e.g. *Build* → `npm run build`; a click runs the command in a new terminal in the
  project's folder. Set them for every tile, for a collection, or for one project
- **Add many projects at once**: from the recently opened list, several folders, all subfolders of a folder
  (git repositories pre-selected), or by dragging folders onto the dashboard (in VS Code hold Shift)
- **Bulk edit**: tick tiles (Shift+click for a range) to move, remove, or change their colour, logo,
  visibility and buttons together
- Projects on a **disconnected drive** are greyed out with their last known details; **deleted folders** are flagged
- **Sort** each collection by your own drag & drop order, by name, by recently added or by **recently opened**;
  tiles show when the project was last opened (also when you opened its folder without the dashboard)
- Show or hide the path, description, languages, git status and last-opened time globally, and override that
  per tile; hidden parts are not computed at all
- **Languages** like on GitHub (weighted by bytes), with a manual override per project
  (e.g. `C#, ShaderLab` for a Unity project instead of whatever its YAML suggests)
- **Add current folder** in one click, with a form pre-filled from the open folder
- Search across names, descriptions, paths, languages and branches
- One `projects.json` shared by every editor and live-synced between open windows
- English and Polish UI

## Install

- **VS Code**: [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=dominikmech.project-tiles), or search for *Project Tiles* in the Extensions view
- **Positron, Cursor, Antigravity, VSCodium**: [Open VSX](https://open-vsx.org/extension/dominikmech/project-tiles)
- **PhpStorm and other JetBrains IDEs** (2025.2+): *Settings | Plugins | Marketplace*, search for *Project Tiles*

## Usage

Open the dashboard from the tiles icon in the activity bar or with `Project Tiles: Open Dashboard`.
Click a tile to open the project in the current window; `Ctrl`+click (or *New window*) opens it in a new one.

| Command | What it does |
| --- | --- |
| `Project Tiles: Open Dashboard` | Opens the dashboard tab |
| `Project Tiles: Add Current Folder as Project` | Adds the open folder / workspace and opens the edit form |
| `Project Tiles: Add Folders as Projects…` | Picks one or more folders from disk |
| `Project Tiles: Add Subfolders of a Folder…` | Lists the folders inside one, git repositories ticked |
| `Project Tiles: Add Recent Projects…` | Adds several projects from the recently opened list |
| `Project Tiles: Refresh Git & Language Info` | Forces a metadata refresh, including `git fetch` |
| `Project Tiles: Open Data File (projects.json)` | Opens the catalog for manual editing or backup |

Tip: bind `projectTiles.open` to a key, e.g. `Ctrl+Alt+P`.

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| `projectTiles.openInNewWindow` | `false` | Open projects in a new window by default |
| `projectTiles.showOnStartup` | `false` | Open the dashboard when a window starts without a folder |
| `projectTiles.tileSize` | `normal` | `normal` or `compact` |
| `projectTiles.columns` | `3` | Preferred number of tile columns (fewer when the window is narrow) |
| `projectTiles.showPath` | `true` | Show the folder path on tiles |
| `projectTiles.showDescription` | `true` | Show the description on tiles |
| `projectTiles.showLanguages` | `true` | Show the language bar; when off, projects are not scanned |
| `projectTiles.showGit` | `true` | Show git status and the fetch / pull / push buttons; when off, git is never run |
| `projectTiles.showOpened` | `true` | Show when each project was last opened |
| `projectTiles.sortBy` | `manual` | Tile order in each collection: `manual` (drag & drop), `name`, `added` or `opened`; also set from the dashboard header |
| `projectTiles.fetchRemote` | `true` | Run `git fetch` before computing ahead/behind; off = compare with the last local fetch only |
| `projectTiles.metadataCacheMinutes` | `10` | How long git info is reused before re-checking |
| `projectTiles.languageCacheHours` | `12` | How long a language scan is reused before re-scanning |
| `projectTiles.maxFilesScanned` | `15000` | Upper bound on files inspected per project for language detection |
| `projectTiles.languageIgnoreDirs` | `node_modules`, `Library`, `obj`, … | Directories skipped during language detection |

In JetBrains IDEs the same options are under *Settings | Tools | Project Tiles*, plus *Open the dashboard in the
Home window*: on by default, it shows the dashboard in the Home window of 2026.3 IDEs instead of the start page and
agent prompt. Each project can override the five `show…` settings in its edit form (*Show on the tile*: Default /
Show / Hide).

## Data and privacy

The project list and imported logos are stored in one folder shared by every editor:

| OS | Folder |
| --- | --- |
| Windows | `%APPDATA%\project-tiles` |
| macOS | `~/Library/Application Support/project-tiles` |
| Linux | `$XDG_CONFIG_HOME/project-tiles` (default `~/.config/project-tiles`) |

No telemetry, no accounts. The only network traffic is git in your own repositories: `git fetch` when the
dashboard opens and on manual refresh (turn it off with `projectTiles.fetchRemote`), and the fetch / pull / push
you start yourself. Those run like your own git, with your credentials and hooks.

For sorting, `projects.json` also keeps when each project was added and last opened. That happens only
on your computer, like the rest of the file.

Tile buttons are stored in `projects.json` along with the projects and run only when you click them, in a
terminal you can see. Treat that file like a script: do not copy one from someone you do not trust.

## How it stays light

- Activation only registers commands; nothing is scanned until the dashboard is opened. A few seconds after
  start-up the extension reads `projects.json` once to note that the open folder was opened, and writes it
  only if that folder is on the dashboard.
- Git info comes from a few short `git` calls per repository, only when a `.git` entry exists.
- Language detection is a bounded breadth-first walk (depth and file-count limits, ignore list).
- Results are cached on disk, so tiles render instantly from the last known state while fresh data streams in.
- The dashboard is plain HTML/CSS/JS, no framework.

## Development

```
npm install
npm run watch      # rebuild on change, then press F5 in VS Code
npm test           # unit tests
npm run package    # typecheck + tests + bundle + .vsix
```

The JetBrains plugin lives in [`jetbrains/`](jetbrains/README.md) and reuses `media/` and `shared/`.

- `src/domain` – model and catalog rules (no `vscode` import, unit-tested)
- `src/services` – git, language detection, logo storage, metadata
- `src/storage` – JSON persistence and the shared data folder
- `src/webview` – webview panel and the typed message protocol
- `media` – dashboard page (also used by the JetBrains plugin)
- `shared` – UI strings and the language table, used by both editions

## Support

Project Tiles is free and open source. If it saves you time, you can
[buy me a coffee through GitHub Sponsors](https://github.com/sponsors/InvisibleF0x).

## License

[MIT](LICENSE) © Dominik Mech
