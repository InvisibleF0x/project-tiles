// @ts-check
/**
 * Dashboard UI. Plain DOM, no framework: the whole page is re-rendered from the
 * last state object, and metadata updates patch individual tiles in place.
 */
(function () {
  const vscode = acquireVsCodeApi();
  const app = /** @type {HTMLElement} */ (document.getElementById('app'));

  /** @type {import('../src/webview/protocol').DashboardState | undefined} */
  let state;
  let filter = (vscode.getState() || {}).filter || '';
  let busy = false;
  /** @type {{kind:'project', id:string} | {kind:'collection', id:string} | undefined} */
  let drag;
  /** Git operation running per project id; kept across re-renders until the host reports it done. */
  const gitBusy = new Map();
  /** Tiles picked for a bulk change; the last one clicked anchors Shift+click ranges. */
  const selected = new Set();
  /** @type {string | undefined} */
  let anchorId;

  const SWATCHES = ['#e5534b', '#f0883e', '#d4a72c', '#57ab5a', '#39c5cf', '#539bf5', '#986ee2', '#c96198', '#8b949e'];

  const ICONS = {
    search: '<svg class="i" viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3.5 3.5"/></svg>',
    plus: '<svg class="i" viewBox="0 0 16 16"><path d="M8 3v10M3 8h10"/></svg>',
    folder: '<svg class="i" viewBox="0 0 16 16"><path d="M1.5 3.5h4l1.5 1.5h7.5v8h-13z"/></svg>',
    refresh: '<svg class="i" viewBox="0 0 16 16"><path d="M13 8a5 5 0 1 1-1.5-3.6M13 2v3h-3"/></svg>',
    edit: '<svg class="i s" viewBox="0 0 16 16"><path d="M11 2.5 13.5 5 6 12.5H3.5V10z"/></svg>',
    window: '<svg class="i s" viewBox="0 0 16 16"><path d="M6 3H3v10h10v-3M9 3h4v4M13 3 7.5 8.5"/></svg>',
    here: '<svg class="i s" viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M2 6h12"/></svg>',
    terminal: '<svg class="i s" viewBox="0 0 16 16"><path d="M3 4l4 4-4 4M8 12h5"/></svg>',
    trash: '<svg class="i s" viewBox="0 0 16 16"><path d="M3 4h10M6 4V2.5h4V4M4.5 4l.7 9h5.6l.7-9"/></svg>',
    reveal: '<svg class="i s" viewBox="0 0 16 16"><path d="M2 8s2-4 6-4 6 4 6 4-2 4-6 4-6-4-6-4z"/><circle cx="8" cy="8" r="1.8"/></svg>',
    branch: '<svg class="i s" viewBox="0 0 16 16"><circle cx="4" cy="3.5" r="1.5"/><circle cx="4" cy="12.5" r="1.5"/><circle cx="12" cy="5" r="1.5"/><path d="M4 5v6M12 6.5c0 2.5-3 2-5 3.5"/></svg>',
    commit: '<svg class="i s" viewBox="0 0 16 16"><circle cx="8" cy="8" r="2.5"/><path d="M1.5 8h4M10.5 8h4"/></svg>',
    chevron: '<svg class="i s chev" viewBox="0 0 16 16"><path d="m4 6 4 4 4-4"/></svg>',
    check: '<svg class="i s" viewBox="0 0 16 16"><path d="m3 8.5 3 3 7-7"/></svg>',
    spinner: '<svg class="i s spin" viewBox="0 0 16 16"><path d="M8 2a6 6 0 1 1-4.5 2"/></svg>',
    up: '<svg class="i s" viewBox="0 0 16 16"><path d="M8 13V3M4 7l4-4 4 4"/></svg>',
    down: '<svg class="i s" viewBox="0 0 16 16"><path d="M8 3v10M4 9l4 4 4-4"/></svg>',
    grip: '<svg class="i s" viewBox="0 0 16 16"><path d="M5 4h.01M5 8h.01M5 12h.01M11 4h.01M11 8h.01M11 12h.01" stroke-width="2.4"/></svg>',
    fetch: '<svg class="i s" viewBox="0 0 16 16"><path d="M13 8a5 5 0 1 1-1.5-3.6M13 2v3h-3"/></svg>',
    recent: '<svg class="i" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.5"/></svg>',
    recentS: '<svg class="i s" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.5"/></svg>',
    warning: '<svg class="i s" viewBox="0 0 16 16"><path d="M8 2 1.5 13.5h13zM8 6.5v3.5M8 12h.01"/></svg>',
    offline: '<svg class="i s" viewBox="0 0 16 16"><rect x="2" y="9" width="12" height="4.5" rx="1"/><path d="M4.5 9 6 3h4l1.5 6M2 2l12 12"/></svg>',
    play: '<svg class="i s" viewBox="0 0 16 16"><path d="M5 3.5v9l7-4.5z"/></svg>',
    bolt: '<svg class="i" viewBox="0 0 16 16"><path d="M9 1.5 3.5 9H8l-1 5.5L12.5 7H8z"/></svg>',
    boltS: '<svg class="i s" viewBox="0 0 16 16"><path d="M9 1.5 3.5 9H8l-1 5.5L12.5 7H8z"/></svg>',
    close: '<svg class="i s" viewBox="0 0 16 16"><path d="m4 4 8 8M12 4l-8 8"/></svg>',
  };

  const h = (/** @type {string} */ tag, /** @type {Record<string, any>} */ attrs = {}, /** @type {(Node|string|null|undefined)[]} */ children = []) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style') el.setAttribute('style', v);
      else if (k in el && k !== 'draggable') /** @type {any} */ (el)[k] = v;
      else el.setAttribute(k, v);
    }
    for (const c of children) {
      if (c === null || c === undefined) continue;
      el.append(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  };
  const iconBtn = (/** @type {string} */ icon, /** @type {string} */ title, /** @type {(e: MouseEvent) => void} */ onclick) =>
    h('button', { class: 'icon', title, html: ICONS[icon], onclick: (e) => { e.stopPropagation(); onclick(e); } });
  const footerBtn = (/** @type {string} */ icon, /** @type {string} */ label, /** @type {() => void} */ onclick) =>
    h('button', { class: 'footer-btn', title: label, html: ICONS[icon] + `<span>${escapeHtml(label)}</span>`, onclick: (e) => { e.stopPropagation(); onclick(); } });
  const escapeHtml = (/** @type {string} */ s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const post = (/** @type {import('../src/webview/protocol').WebviewToHost} */ m) => vscode.postMessage(m);
  const S = () => /** @type {NonNullable<typeof state>} */ (state).strings;
  const TILE_ELEMENTS = /** @type {const} */ ({ path: 'showPath', description: 'showDescription', languages: 'showLanguages', git: 'showGit', opened: 'showOpened' });
  const SORT_ORDERS = /** @type {const} */ ({ manual: 'sortManual', name: 'sortName', added: 'sortAdded', opened: 'sortOpened' });
  const sortOrder = () => (state && state.settings.sortBy) || 'manual';

  /**
   * Mirrors sortProjects() in src/domain/model.ts: newest first for added/opened; projects without a date
   * follow in their manual order (reversed for 'added', since that order is newest-last).
   * @template {{name: string, addedAt?: number, openedAt?: number}} P
   * @param {P[]} projects
   * @param {string} order
   * @returns {P[]}
   */
  function sortProjects(projects, order) {
    const indexed = projects.map((project, index) => ({ project, index }));
    /** @param {'addedAt' | 'openedAt'} key @param {boolean} undatedNewestLast */
    const byDate = (key, undatedNewestLast) => (/** @type {{project: P, index: number}} */ a, /** @type {{project: P, index: number}} */ b) =>
      ((b.project[key] || 0) - (a.project[key] || 0)) || (undatedNewestLast ? b.index - a.index : a.index - b.index);
    if (order === 'name') indexed.sort((a, b) => a.project.name.localeCompare(b.project.name, undefined, { numeric: true, sensitivity: 'base' }) || a.index - b.index);
    else if (order === 'added') indexed.sort(byDate('addedAt', true));
    else if (order === 'opened') indexed.sort(byDate('openedAt', false));
    return indexed.map((x) => x.project);
  }

  /** "Opened 3 days ago" in the dashboard's language. */
  function openedText(/** @type {number} */ at) {
    const s = S();
    const seconds = Math.round((at - Date.now()) / 1000);
    if (seconds > -60) return s.openedNow;
    /** @type {[Intl.RelativeTimeFormatUnit, number][]} */
    const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
    const [unit, size] = units.find(([, n]) => Math.abs(seconds) >= n) || units[units.length - 1];
    let text;
    try {
      text = new Intl.RelativeTimeFormat(s.locale || 'en', { numeric: 'auto' }).format(Math.round(seconds / size), unit);
    } catch {
      text = new Date(at).toLocaleDateString();
    }
    return s.openedAgo.replace('{time}', text);
  }
  /** Mirrors isShown() in src/domain/model.ts: the project's own override, else the global setting. */
  const shown = (p, element) => {
    const own = p.show && p.show[element];
    return typeof own === 'boolean' ? own : Boolean(state && state.settings[TILE_ELEMENTS[element]]);
  };
  const matches = (/** @type {import('../src/webview/protocol').ProjectView} */ p) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    const m = state && state.meta[p.id];
    const hay = [p.name, p.description || '', p.path, ...(p.languages || []), ...((m && m.languages) || []).map((l) => l.name), m && m.git ? m.git.branch : '']
      .join('\n').toLowerCase();
    return hay.includes(q);
  };

  function render() {
    if (!state) return;
    document.body.classList.toggle('compact', state.settings.tileSize === 'compact');
    document.body.classList.toggle('selecting', selected.size > 0);
    document.body.style.setProperty('--cols', String(state.settings.columns || 3));
    const scrollY = window.scrollY;
    // The whole page is rebuilt, so keep typing in the search box going (focus and caret) across the rebuild.
    const active = document.activeElement;
    const searchFocused = active instanceof HTMLInputElement && active.type === 'search';
    const caret = searchFocused ? { start: active.selectionStart, end: active.selectionEnd, dir: active.selectionDirection } : null;
    app.replaceChildren(renderHeader(), ...renderCollections());
    if (caret) {
      const input = /** @type {HTMLInputElement | null} */ (app.querySelector('.search input'));
      if (input) {
        input.focus({ preventScroll: true });
        input.setSelectionRange(caret.start, caret.end, caret.dir || undefined);
      }
    }
    window.scrollTo(0, scrollY);
  }

  function renderHeader() {
    const s = S();
    const { canAddCurrent } = /** @type {NonNullable<typeof state>} */ (state);
    return h('div', { class: 'header' }, [
      h('h1', {}, [s.title]),
      h('div', { class: 'search', html: ICONS.search }, [
        h('input', { type: 'search', placeholder: s.search, value: filter, oninput: (e) => { filter = e.target.value; vscode.setState({ filter }); render(); } }),
      ]),
      h('label', { class: 'sort', title: sortOrder() === 'manual' ? s.dragHint : s.sortedDragHint }, [
        h('span', {}, [s.sortBy]),
        h('select', { onchange: (e) => post({ type: 'setSort', sortBy: e.target.value }) },
          Object.entries(SORT_ORDERS).map(([value, key]) => h('option', { value, selected: value === sortOrder() }, [s[key]]))),
      ]),
      h('div', { class: 'spacer' }),
      canAddCurrent ? h('button', { html: ICONS.plus + s.addCurrent, onclick: () => post({ type: 'addCurrent' }) }) : null,
      h('button', { class: canAddCurrent ? 'secondary' : '', html: ICONS.recent + s.addRecent, onclick: () => post({ type: 'addRecent' }) }),
      h('button', { class: 'secondary', html: ICONS.folder + s.addFolder + ICONS.chevron, onclick: (e) => openMenu(e.currentTarget, [
        { label: s.pickFolders, run: () => post({ type: 'addFolders' }) },
        { label: s.addSubfolders, run: () => post({ type: 'addSubfolders' }) },
        { label: s.enterPath, run: () => openProjectEditor(undefined, {}) },
        { note: dropHint() },
      ]) }),
      h('button', { class: 'secondary', html: ICONS.plus + s.newCollection, onclick: () => openCollectionEditor(undefined) }),
      h('button', { class: 'icon', title: s.globalButtons, html: ICONS.bolt, onclick: () => openGlobalActionsEditor() }),
      h('button', { class: 'icon refresh-btn' + (busy ? ' busy' : ''), title: busy ? s.refreshing : s.refresh, html: ICONS.refresh, onclick: () => post({ type: 'refresh' }) }),
      renderBulkBar(),
    ]);
  }

  const dropHint = () => (state && state.host === 'vscode' ? S().dropHintVscode : S().dropHint);

  /** Bar with what can be done to the selected tiles; only while something is selected. */
  function renderBulkBar() {
    if (!selected.size) return null;
    const s = S();
    const st = /** @type {NonNullable<typeof state>} */ (state);
    const ids = () => [...selected];
    const move = h('select', { class: 'move', title: s.moveTo, onchange: () => {
      if (move.value === '__keep') return;
      post({ type: 'bulkUpdate', ids: ids(), patch: { collectionId: move.value || null } });
    } }, [
      h('option', { value: '__keep' }, [s.moveTo]),
      h('option', { value: '' }, [s.noCollection]),
      ...st.collections.map((c) => h('option', { value: c.id }, [c.name])),
    ]);
    return h('div', { class: 'bulk-bar' }, [
      h('span', { class: 'count' }, [s.selectedCount.replace('{n}', String(selected.size))]),
      h('button', { class: 'secondary', onclick: () => { st.projects.filter(matches).forEach((p) => selected.add(p.id)); render(); } }, [s.selectAll]),
      h('div', { class: 'spacer' }),
      h('button', { html: ICONS.edit + s.bulkEdit, onclick: () => openBulkEditor() }),
      move,
      h('button', { class: 'secondary', html: ICONS.trash + s.removeSelected, onclick: () => confirmDialog(s.removeSelectedConfirm.replace('{n}', String(selected.size)), () => {
        post({ type: 'bulkRemove', ids: ids() });
        selected.clear();
        render();
      }) }),
      iconBtn('close', s.clearSelection, () => { selected.clear(); render(); }),
    ]);
  }

  /** Selects or unselects a tile; with `range`, everything between the last clicked tile and this one. */
  function toggleSelect(id, range) {
    const order = [...app.querySelectorAll('.tile')].map((t) => /** @type {HTMLElement} */ (t).dataset.id);
    const from = anchorId ? order.indexOf(anchorId) : -1;
    const to = order.indexOf(id);
    if (range && from >= 0 && to >= 0) {
      for (const x of order.slice(Math.min(from, to), Math.max(from, to) + 1)) if (x) selected.add(x);
    } else if (selected.has(id)) {
      selected.delete(id);
    } else {
      selected.add(id);
    }
    anchorId = id;
    render();
  }

  /** @type {HTMLElement | undefined} */
  let menu;
  function closeMenu() {
    if (menu) { menu.remove(); menu = undefined; }
    document.removeEventListener('mousedown', closeMenuOutside, true);
  }
  function closeMenuOutside(/** @type {MouseEvent} */ e) { if (menu && !menu.contains(/** @type {Node} */ (e.target))) closeMenu(); }
  /** Small drop-down under `anchor`; items are actions, or plain notes. */
  function openMenu(anchor, items) {
    closeMenu();
    const r = anchor.getBoundingClientRect();
    menu = h('div', { class: 'menu' }, items.map((it) => it.note
      ? h('div', { class: 'menu-note' }, [it.note])
      : h('button', { class: 'menu-item', onclick: (e) => { e.stopPropagation(); closeMenu(); it.run(); } }, [it.label])));
    document.body.append(menu);
    menu.style.top = `${r.bottom + 4}px`;
    menu.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - menu.offsetWidth - 8))}px`;
    document.addEventListener('mousedown', closeMenuOutside, true);
  }

  function renderCollections() {
    const st = /** @type {NonNullable<typeof state>} */ (state);
    if (st.projects.length === 0 && st.collections.length === 0) {
      return [h('div', { class: 'empty' }, [S().empty, h('div', { class: 'empty-hint' }, [dropHint()])])];
    }
    const groups = st.collections.map((c) => ({ collection: c, projects: st.projects.filter((p) => p.collectionId === c.id) }));
    groups.push({ collection: /** @type {any} */ (undefined), projects: st.projects.filter((p) => !p.collectionId) });
    const out = groups
      .filter((g) => g.collection || g.projects.length > 0)
      .map((g, index) => renderCollection(g.collection, g.projects, index));
    const anyVisible = st.projects.some(matches);
    if (!anyVisible && filter.trim()) out.push(h('div', { class: 'empty' }, [S().noMatches]));
    return out;
  }

  /** @param {import('../src/domain/model').Collection | undefined} c */
  function renderCollection(c, projects, index) {
    const s = S();
    const id = c ? c.id : '';
    const visible = sortProjects(projects.filter(matches), sortOrder());
    const section = h('section', {
      class: 'collection' + (c && c.collapsed ? ' collapsed' : ''),
      'data-collection': id,
      ondragover: (e) => { if (drag && drag.kind === 'collection' && c) { e.preventDefault(); section.classList.add('drag-over-collection'); } },
      ondragleave: () => section.classList.remove('drag-over-collection'),
      ondrop: (e) => {
        section.classList.remove('drag-over-collection');
        if (drag && drag.kind === 'collection' && c && drag.id !== c.id) { e.preventDefault(); post({ type: 'moveCollection', id: drag.id, index }); }
      },
    });
    const header = h('div', { class: 'collection-header' }, [
      c ? h('span', { class: 'handle', title: s.dragHint, html: ICONS.grip, draggable: 'true',
        ondragstart: (e) => { drag = { kind: 'collection', id: c.id }; e.dataTransfer.effectAllowed = 'move'; },
        ondragend: () => { drag = undefined; } }) : null,
      h('span', { class: 'dot', style: c && c.color ? `background:${c.color}` : '' }),
      h('h2', { onclick: () => c && post({ type: 'toggleCollection', id: c.id, collapsed: !c.collapsed }), title: c ? (c.collapsed ? s.expand : s.collapse) : '' },
        [c ? c.name : s.uncollected, ' ', c ? h('span', { html: ICONS.chevron }) : null]),
      h('span', { class: 'count' }, [String(projects.length)]),
      c && c.description ? h('span', { class: 'cdesc', title: c.description }, [c.description]) : null,
      c ? h('div', { class: 'actions' }, [
        iconBtn('edit', s.edit, () => openCollectionEditor(c)),
        iconBtn('trash', s.delete, () => confirmDialog(s.deleteCollectionConfirm, () => post({ type: 'removeCollection', id: c.id }))),
      ]) : null,
    ]);
    const grid = h('div', { class: 'grid',
      ondragover: (e) => {
        if (!drag || drag.kind !== 'project' || !canDropInto(drag.id, c)) return;
        e.preventDefault(); e.dataTransfer.dropEffect = 'move'; grid.classList.add('drag-over');
      },
      ondragleave: (e) => { if (!grid.contains(e.relatedTarget)) grid.classList.remove('drag-over'); },
      ondrop: (e) => {
        grid.classList.remove('drag-over');
        if (!drag || drag.kind !== 'project' || !canDropInto(drag.id, c)) return;
        e.preventDefault();
        // A sorted grid has no position to drop at, so the tile goes to the end of the manual order.
        const index = sortOrder() === 'manual' ? dropIndex(grid, e.clientX, e.clientY, drag.id) : 1_000_000;
        post({ type: 'moveProject', id: drag.id, collectionId: c ? c.id : undefined, index });
      },
    }, visible.length ? visible.map(renderTile) : [h('div', { class: 'placeholder' }, [filter.trim() ? s.noMatches : s.empty])]);
    section.append(header, grid);
    return section;
  }

  /** While tiles are sorted, dragging can only move a tile to another collection. */
  function canDropInto(/** @type {string} */ projectId, /** @type {import('../src/domain/model').Collection | undefined} */ c) {
    if (sortOrder() === 'manual') return true;
    const project = /** @type {NonNullable<typeof state>} */ (state).projects.find((p) => p.id === projectId);
    return !project || (project.collectionId || '') !== (c ? c.id : '');
  }

  /** Index among the grid's tiles where a dragged tile should land, based on pointer position. */
  function dropIndex(grid, x, y, draggedId) {
    const tiles = [...grid.querySelectorAll('.tile')].filter((t) => t.dataset.id !== draggedId);
    let index = tiles.length;
    for (let i = 0; i < tiles.length; i++) {
      const r = tiles[i].getBoundingClientRect();
      const before = y < r.top + r.height / 2 ? x < r.left + r.width / 2 || y < r.top : false;
      if (y < r.top || (y <= r.bottom && x < r.left + r.width / 2) || before) { index = i; break; }
    }
    return index;
  }

  /** @param {import('../src/webview/protocol').ProjectView} p */
  function renderTile(p) {
    const s = S();
    const st = /** @type {NonNullable<typeof state>} */ (state);
    const collection = st.collections.find((c) => c.id === p.collectionId);
    const tileColor = p.color || (collection && collection.color) || '';
    const meta = st.meta[p.id];
    const isSelected = selected.has(p.id);
    const actions = [...(st.actions || []), ...((collection && collection.actions) || []), ...(p.actions || [])];
    const tile = h('div', {
      class: 'tile' + (p.isCurrent ? ' current' : '') + (isSelected ? ' selected' : ''),
      'data-id': p.id,
      'data-current': s.current,
      tabindex: '0',
      draggable: 'true',
      style: tileColor ? `--tile-color:${tileColor}` : '',
      title: p.path,
      onclick: (e) => {
        if (selected.size) { toggleSelect(p.id, e.shiftKey); return; }
        post({ type: 'open', id: p.id, newWindow: st.settings.openInNewWindow !== (e.ctrlKey || e.metaKey) });
      },
      onkeydown: (e) => {
        if (e.key === ' ' && e.target === tile) { e.preventDefault(); toggleSelect(p.id, e.shiftKey); return; }
        if (e.key === 'Enter' && e.target === tile) post({ type: 'open', id: p.id, newWindow: st.settings.openInNewWindow !== e.ctrlKey });
      },
      ondragstart: (e) => { drag = { kind: 'project', id: p.id }; e.dataTransfer.effectAllowed = 'move'; requestAnimationFrame(() => tile.classList.add('dragging')); },
      ondragend: () => { drag = undefined; tile.classList.remove('dragging'); document.querySelectorAll('.drag-over').forEach((g) => g.classList.remove('drag-over')); },
    }, [
      h('button', { class: 'select' + (isSelected ? ' on' : ''), title: s.selectHint, html: ICONS.check, onclick: (e) => { e.stopPropagation(); toggleSelect(p.id, e.shiftKey); } }),
      h('div', { class: 'tile-top' }, [
        renderLogo(p),
        h('div', { class: 'tile-title' }, [
          h('div', { class: 'name' }, [p.name]),
          shown(p, 'path') ? h('div', { class: 'path' }, ['‎' + p.path]) : null,
        ]),
      ]),
      p.description && shown(p, 'description') ? h('div', { class: 'desc' }, [p.description]) : null,
      p.openedAt && shown(p, 'opened')
        ? h('div', { class: 'opened', html: ICONS.recentS + `<span>${escapeHtml(openedText(p.openedAt))}</span>`, title: new Date(p.openedAt).toLocaleString(s.locale) })
        : null,
      h('div', { class: 'meta' }),
      actions.length ? h('div', { class: 'tile-buttons' }, actions.map((a) => h('button', {
        class: 'tile-btn',
        title: a.command,
        html: ICONS.play + `<span>${escapeHtml(a.name)}</span>`,
        onclick: (e) => { e.stopPropagation(); post({ type: 'runAction', id: p.id, actionId: a.id }); },
      }))) : null,
      h('div', { class: 'tile-footer' }, [
        footerBtn('here', s.openCurrentWindow, () => post({ type: 'open', id: p.id, newWindow: false })),
        footerBtn('window', s.openNewWindow, () => post({ type: 'open', id: p.id, newWindow: true })),
        footerBtn('terminal', s.terminal, () => post({ type: 'terminal', id: p.id })),
        h('div', { class: 'git-actions' }),
      ]),
      h('div', { class: 'tile-actions' }, [
        iconBtn('boltS', s.newButton, () => openQuickAction(p)),
        iconBtn('reveal', s.reveal, () => post({ type: 'reveal', id: p.id })),
        iconBtn('edit', s.edit, () => openProjectEditor(p.id, p)),
        iconBtn('trash', s.remove, () => confirmDialog(s.removeProjectConfirm, () => post({ type: 'removeProject', id: p.id }))),
      ]),
    ]);
    patchMeta(tile, p, meta);
    return tile;
  }

  /** @param {{name:string, logo?: import('../src/domain/model').Logo, logoUri?: string}} p */
  function renderLogo(p) {
    if (p.logoUri) return h('div', { class: 'logo image' }, [h('img', { src: p.logoUri, alt: '' })]);
    if (p.logo && p.logo.kind === 'emoji' && p.logo.value) {
      const text = clampGraphemes(p.logo.value, LOGO_TEXT_MAX);
      const kind = /\p{Extended_Pictographic}/u.test(text) ? 'emoji' : 'initial';
      return h('div', { class: 'logo ' + kind, 'data-n': String(graphemes(text).length) }, [text]);
    }
    const initials = initialsFor(p.name || '');
    return h('div', { class: 'logo initial', 'data-n': String(initials.length) }, [initials]);
  }

  const LOGO_TEXT_MAX = 3;
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const graphemes = (text) => [...segmenter.segment(text)].map((x) => x.segment);
  const clampGraphemes = (text, max) => graphemes(text).slice(0, max).join('');
  /** Mirrors initialsFor() in src/domain/model.ts. */
  function initialsFor(name) {
    const words = name.replace(/([a-z\d])([A-Z])/g, '$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    if (words.length === 0) return '?';
    if (words.length === 1) return clampGraphemes(words[0], 2).toUpperCase();
    return words.slice(0, LOGO_TEXT_MAX).map((w) => clampGraphemes(w, 1)).join('').toUpperCase();
  }

  /** Fills the languages + git block and the git buttons of a tile from metadata (or a loading placeholder). */
  function patchMeta(tile, p, meta) {
    const s = S();
    const box = tile.querySelector('.meta');
    if (!box) return;
    const unavailable = meta && !meta.exists ? (meta.availability || 'deleted') : '';
    tile.classList.toggle('offline', unavailable === 'offline');
    tile.classList.toggle('deleted', unavailable === 'deleted');
    patchGitActions(tile, p, unavailable ? undefined : meta);
    const parts = [];
    if (unavailable === 'offline') {
      parts.push(h('div', { class: 'availability offline', title: s.driveOfflineHint, html: ICONS.offline + `<span>${escapeHtml(s.driveOffline)}</span>` }));
    } else if (unavailable === 'deleted') {
      box.replaceChildren(h('div', { class: 'availability deleted', title: s.folderDeletedHint, html: ICONS.warning + `<span>${escapeHtml(s.folderDeleted)}</span>` }));
      return;
    }
    if (!meta) {
      if (shown(p, 'languages') || shown(p, 'git')) box.replaceChildren(h('div', { class: 'git muted loading', html: ICONS.spinner + `<span>${escapeHtml(s.loading)}</span>` }));
      else box.replaceChildren();
      return;
    }
    const offline = unavailable === 'offline';
    if (shown(p, 'languages') && (!offline || meta.languages.length)) parts.push(...renderLanguages(p, meta));
    if (shown(p, 'git') && (!offline || meta.git)) parts.push(renderGit(meta));
    box.replaceChildren(...parts);
  }

  function renderLanguages(p, meta) {
    const s = S();
    if (!meta.languages.length) return [h('div', { class: 'langs' }, [h('span', {}, [s.noLanguages])])];
    return [
      h('div', { class: 'langbar' }, meta.languages.map((l) => h('span', { style: `width:${l.percent}%;background:${l.color}`, title: `${l.name} ${l.percent}%` }))),
      h('div', { class: 'langs' }, meta.languages.slice(0, 4).map((l) =>
        h('span', {}, [h('i', { style: `background:${l.color}` }), h('b', {}, [l.name]), p.languages && p.languages.length ? '' : ` ${l.percent}%`]))),
    ];
  }

  /** Fetch / pull / push for repositories with an upstream; the running one spins until the host is done. */
  function patchGitActions(tile, p, meta) {
    const s = S();
    const group = tile.querySelector('.git-actions');
    if (!group) return;
    const sync = shown(p, 'git') && meta && meta.git && meta.git.sync;
    if (!sync) { group.replaceChildren(); return; }
    const running = gitBusy.get(p.id);
    const button = (op, icon, title, count) => h('button', {
      class: 'icon git-op' + (count ? ' pending' : ''),
      title: count ? `${title} (${count})` : title,
      disabled: running !== undefined,
      html: (running === op ? ICONS.spinner : ICONS[icon]) + (count ? `<span>${count}</span>` : ''),
      onclick: (e) => {
        e.stopPropagation();
        gitBusy.set(p.id, op);
        patchGitActions(tile, p, meta);
        post({ type: 'git', id: p.id, op });
      },
    });
    group.replaceChildren(
      button('fetch', 'fetch', s.fetch, 0),
      button('pull', 'down', s.pull, sync.behind),
      button('push', 'up', s.push, sync.ahead),
    );
  }

  function renderGit(meta) {
    const s = S();
    if (meta.git) {
      const rows = [h('div', { class: 'row' }, [h('span', { html: ICONS.branch }), h('span', { class: 'branch' }, [meta.git.branch]), renderSync(meta.git.sync)])];
      if (meta.git.commit) {
        const c = meta.git.commit;
        rows.push(h('div', { class: 'row', title: `${c.subject}\n${s.by} ${c.author}, ${c.relativeDate}` }, [
          h('span', { html: ICONS.commit }), h('span', { class: 'hash' }, [c.hash]), h('span', { class: 'subject' }, [c.subject]), h('span', { class: 'when' }, [c.relativeDate]),
        ]));
      }
      return h('div', { class: 'git' }, rows);
    }
    return h('div', { class: 'git muted' }, [s.notGit]);
  }

  /** Ahead/behind badge next to the branch name; nothing when the branch has no upstream. */
  function renderSync(sync) {
    if (!sync) return null;
    const s = S();
    if (sync.checking) {
      return h('span', { class: 'sync checking', title: `${s.checking}\n${s.syncVs} ${sync.upstream}`, html: ICONS.spinner + `<span>${escapeHtml(s.checking)}</span>` });
    }
    const hint = `${s.syncVs} ${sync.upstream}\n${sync.fetched ? s.syncFetched : s.syncNotFetched}`;
    const stale = sync.fetched ? '' : ' stale';
    if (sync.ahead === 0 && sync.behind === 0) {
      const label = sync.fetched ? s.upToDate : s.upToDateLocal;
      return h('span', { class: 'sync ok' + stale, title: `${label}\n${hint}`, html: ICONS.check + `<span>${escapeHtml(label)}</span>` });
    }
    const parts = [];
    if (sync.behind > 0) parts.push(h('span', { class: 'behind', title: `${sync.behind} ${s.behind}\n${hint}`, html: ICONS.down + sync.behind }));
    if (sync.ahead > 0) parts.push(h('span', { class: 'ahead', title: `${sync.ahead} ${s.ahead}\n${hint}`, html: ICONS.up + sync.ahead }));
    return h('span', { class: 'sync' + stale, title: hint }, parts);
  }

  /** @type {HTMLElement | undefined} */
  let overlay;
  function closeDialog() { if (overlay) { overlay.remove(); overlay = undefined; } }
  function showDialog(dialog) {
    closeDialog();
    overlay = h('div', { class: 'overlay', onmousedown: (e) => { if (e.target === overlay) closeDialog(); } }, [dialog]);
    document.body.append(overlay);
    const first = dialog.querySelector('input, textarea, select');
    if (first) first.focus();
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (menu) closeMenu();
    else if (overlay) closeDialog();
    else if (selected.size) { selected.clear(); render(); }
  });

  function confirmDialog(text, onYes) {
    const s = S();
    showDialog(h('div', { class: 'dialog small' }, [
      h('p', {}, [text]),
      h('div', { class: 'buttons' }, [
        h('button', { class: 'secondary', onclick: closeDialog }, [s.cancel]),
        h('button', { class: 'danger', onclick: () => { closeDialog(); onYes(); } }, [s.delete]),
      ]),
    ]));
  }

  /**
   * @param {string | undefined} id  existing project id, or undefined for a new one
   * @param {Partial<import('../src/webview/protocol').ProjectView>} p
   */
  function openProjectEditor(id, p) {
    const s = S();
    const st = /** @type {NonNullable<typeof state>} */ (state);
    const draftId = id || p.id || crypto.randomUUID();
    const logo = { kind: (p.logo && p.logo.kind) || 'none', value: (p.logo && p.logo.value) || '' };
    let logoUri = p.logoUri || '';
    const meta = id ? st.meta[id] : undefined;

    const nameInput = h('input', { value: p.name || '' });
    const pathInput = h('input', { value: p.path || '', oninput: () => { if (!nameInput.value) nameInput.value = baseName(pathInput.value); } });
    const descInput = h('textarea', { value: p.description || '' });
    const emojiInput = h('input', { value: logo.kind === 'emoji' ? logo.value : '', placeholder: '🚀🐱 / ABC', spellcheck: false, oninput: () => {
      const clamped = clampGraphemes(emojiInput.value.trim(), LOGO_TEXT_MAX);
      if (clamped !== emojiInput.value) emojiInput.value = clamped;
      logo.kind = 'emoji'; logo.value = clamped; syncLogo();
    } });
    const langInput = h('input', { value: (p.languages || []).join(', '), placeholder: 'C#, ShaderLab' });
    const collectionSelect = h('select', { onchange: () => syncLogo() }, [
      h('option', { value: '' }, [s.noCollection]),
      ...st.collections.map((c) => h('option', { value: c.id, selected: c.id === p.collectionId }, [c.name])),
    ]);
    const error = h('div', { class: 'error' });
    const preview = h('div', { class: 'logo-preview' });
    const picker = colorPicker(p.color);
    const radios = {};
    const visibility = Object.keys(TILE_ELEMENTS).map((element) => {
      const own = p.show && p.show[element];
      const select = h('select', {}, [
        h('option', { value: '' }, [st.settings[TILE_ELEMENTS[element]] ? s.defaultShown : s.defaultHidden]),
        h('option', { value: 'show', selected: own === true }, [s.shown]),
        h('option', { value: 'hide', selected: own === false }, [s.hidden]),
      ]);
      return { element, select };
    });
    const visibilityPatch = () => {
      const show = {};
      for (const { element, select } of visibility) if (select.value) show[element] = select.value === 'show';
      return Object.keys(show).length ? show : undefined;
    };
    const actionsField = actionsEditor(p.actions);
    const inherited = h('div', { class: 'hint' });
    /** Buttons this tile gets anyway, from "every project" and from the chosen collection. */
    function syncInherited() {
      const c = st.collections.find((x) => x.id === collectionSelect.value);
      const list = [...(st.actions || []).map((a) => `${a.name} (${s.scopeAllShort})`), ...((c && c.actions) || []).map((a) => `${a.name} (${c ? c.name : ''})`)];
      inherited.textContent = list.length ? `${s.inheritedButtons} ${list.join(', ')}` : '';
    }

    function syncLogo() {
      syncInherited();
      for (const [kind, radio] of Object.entries(radios)) radio.checked = kind === logo.kind;
      const previewLogo = { name: nameInput.value || baseName(pathInput.value), logo: { kind: logo.kind, value: logo.kind === 'emoji' ? emojiInput.value : logo.value }, logoUri: logo.kind === 'image' ? logoUri : '' };
      if (logo.kind === 'auto' && p.logo && p.logo.kind === 'auto') previewLogo.logoUri = p.logoUri;
      preview.style.setProperty('--tile-color', picker.value || (collectionSelect.value && (st.collections.find((c) => c.id === collectionSelect.value) || {}).color) || '');
      preview.replaceChildren(renderLogo(previewLogo), logo.kind === 'image' ? h('button', { class: 'secondary', onclick: () => post({ type: 'pickLogo', id: draftId }) }, [s.chooseImage]) : '');
    }
    const radio = (kind, label) => {
      const input = h('input', { type: 'radio', name: 'logo', onchange: () => { logo.kind = kind; if (kind === 'image' && !logo.value) post({ type: 'pickLogo', id: draftId }); syncLogo(); } });
      radios[kind] = input;
      return h('label', {}, [input, label]);
    };
    pendingLogoHandler = (msg) => { if (msg.id === draftId) { logo.kind = 'image'; logo.value = msg.fileName; logoUri = msg.logoUri; syncLogo(); } };
    pendingFolderHandler = (msg) => { pathInput.value = msg.path; if (!nameInput.value) nameInput.value = msg.name; syncLogo(); };

    const dialog = h('div', { class: 'dialog' }, [
      h('h3', {}, [id ? s.editProject : s.newProject]),
      h('div', { class: 'field' }, [h('label', {}, [s.path]), h('div', { class: 'row2' }, [pathInput, h('button', { class: 'secondary', onclick: () => post({ type: 'pickFolder' }) }, [s.browse])]), error]),
      h('div', { class: 'field' }, [h('label', {}, [s.name]), nameInput]),
      h('div', { class: 'field' }, [h('label', {}, [s.description]), descInput]),
      h('div', { class: 'field' }, [
        h('label', {}, [s.logo]),
        h('div', { class: 'logo-opts' }, [radio('none', s.logoNone), radio('auto', s.logoAuto), radio('emoji', s.logoEmoji), radio('image', s.logoImage)]),
        h('div', { class: 'row2' }, [preview, emojiInput]),
      ]),
      h('div', { class: 'field' }, [
        h('label', {}, [s.languages]), langInput,
        h('div', { class: 'hint' }, [s.languagesHint]),
        meta && meta.languages.length ? h('div', { class: 'chips' }, [
          h('span', { style: 'background:transparent;color:var(--muted);padding-left:0;cursor:default' }, [s.detected + ':']),
          ...meta.languages.map((l) => h('span', { onclick: () => { langInput.value = [...new Set([...splitList(langInput.value), l.name])].join(', '); } }, [`${l.name} ${l.percent}%`])),
        ]) : null,
      ]),
      h('div', { class: 'field' }, [h('label', {}, [s.color]), picker, h('div', { class: 'hint' }, [s.colorHint])]),
      h('div', { class: 'field' }, [h('label', {}, [s.collection]), collectionSelect]),
      h('div', { class: 'field' }, [
        h('label', {}, [s.tileElements]),
        h('div', { class: 'visibility' }, visibility.map(({ element, select }) => h('label', {}, [h('span', {}, [s[element]]), select]))),
      ]),
      h('div', { class: 'field' }, [h('label', {}, [s.buttons]), actionsField, inherited, h('div', { class: 'hint' }, [s.buttonsHint])]),
      h('div', { class: 'buttons' }, [
        id ? h('button', { class: 'danger left', onclick: () => confirmDialog(s.removeProjectConfirm, () => post({ type: 'removeProject', id })) }, [s.remove]) : null,
        h('button', { class: 'secondary', onclick: closeDialog }, [s.cancel]),
        h('button', { onclick: () => {
          const path = pathInput.value.trim();
          if (!path) { error.textContent = s.pathRequired; return; }
          const dup = st.projects.find((o) => o.id !== id && samePath(o.path, path));
          if (dup) { error.textContent = s.pathExists; return; }
          post({ type: 'saveProject', id: id || draftId, patch: {
            name: nameInput.value.trim() || baseName(path), path, description: descInput.value,
            logo: { kind: logo.kind, value: logo.kind === 'emoji' ? emojiInput.value : logo.value },
            languages: splitList(langInput.value), color: picker.value || undefined, collectionId: collectionSelect.value || undefined,
            show: visibilityPatch(),
            actions: actionsField.value,
          } });
          closeDialog();
        } }, [s.save]),
      ]),
    ]);
    syncLogo();
    showDialog(dialog);
    emojiInput.style.maxWidth = '120px';
  }

  const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
  const normalizeHex = (v) => { v = (v || '').trim(); if (!v) return ''; if (!v.startsWith('#')) v = '#' + v; return HEX.test(v) ? v.toLowerCase() : null; };

  /**
   * Swatches + hex text field + native colour input. Returns the element; read the
   * current value with `.value` (empty string = no colour).
   */
  function colorPicker(initial) {
    const s = S();
    let color = normalizeHex(initial) || '';
    const swatches = h('div', { class: 'swatches' });
    const hexInput = h('input', { class: 'hex', value: color, placeholder: '#rrggbb', maxLength: 7, spellcheck: false });
    const native = h('input', { type: 'color', class: 'native', value: color || '#888888', title: s.color });
    const draw = () => {
      swatches.replaceChildren(
        h('div', { class: 'swatch none' + (color ? '' : ' selected'), title: s.clearColor, onclick: () => set('') }),
        ...SWATCHES.map((hex) => h('div', { class: 'swatch' + (color === hex ? ' selected' : ''), style: `background:${hex}`, onclick: () => set(hex) })),
        native,
      );
      native.style.setProperty('--picked', color || 'transparent');
      native.classList.toggle('selected', !!color && !SWATCHES.includes(color));
    };
    const set = (hex) => { color = hex; hexInput.value = hex; hexInput.classList.remove('invalid'); if (hex) native.value = hex; draw(); };
    hexInput.addEventListener('input', () => {
      const n = normalizeHex(hexInput.value);
      hexInput.classList.toggle('invalid', n === null);
      if (n !== null) { color = n; if (n) native.value = n; draw(); }
    });
    native.addEventListener('input', () => set(native.value));
    draw();
    const el = h('div', { class: 'color-picker' }, [swatches, hexInput]);
    Object.defineProperty(el, 'value', { get: () => color });
    return el;
  }

  /** @param {import('../src/domain/model').Collection | undefined} c */
  function openCollectionEditor(c) {
    const s = S();
    const nameInput = h('input', { value: c ? c.name : '' });
    const descInput = h('textarea', { value: (c && c.description) || '', rows: 2 });
    const picker = colorPicker(c && c.color);
    const actionsField = actionsEditor(c && c.actions);
    const save = () => {
      post({ type: 'saveCollection', id: c ? c.id : undefined, name: nameInput.value, color: picker.value || undefined, description: descInput.value.trim() || undefined, actions: actionsField.value });
      closeDialog();
    };
    nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
    showDialog(h('div', { class: 'dialog' }, [
      h('h3', {}, [c ? s.editCollection : s.newCollection]),
      h('div', { class: 'field' }, [h('label', {}, [s.collectionName]), nameInput]),
      h('div', { class: 'field' }, [h('label', {}, [s.collectionDescription]), descInput]),
      h('div', { class: 'field' }, [h('label', {}, [s.color]), picker]),
      h('div', { class: 'field' }, [h('label', {}, [s.buttons]), actionsField, h('div', { class: 'hint' }, [s.collectionButtonsHint])]),
      h('div', { class: 'buttons' }, [h('button', { class: 'secondary', onclick: closeDialog }, [s.cancel]), h('button', { onclick: save }, [s.save])]),
    ]));
  }

  /**
   * Editable list of tile buttons (name + command). Read the result with `.value`;
   * rows missing a name or a command are left out.
   * @param {import('../src/domain/model').TileAction[] | undefined} initial
   */
  function actionsEditor(initial) {
    const s = S();
    const list = (initial || []).map((a) => ({ ...a }));
    const box = h('div', { class: 'action-rows' });
    const draw = (focusLast) => {
      box.replaceChildren(
        ...list.map((a, i) => h('div', { class: 'action-row' }, [
          h('input', { class: 'aname', value: a.name, placeholder: s.buttonNamePlaceholder, maxLength: 40, oninput: (e) => { a.name = e.target.value; } }),
          h('input', { class: 'acmd', value: a.command, placeholder: s.buttonCommandPlaceholder, spellcheck: false, oninput: (e) => { a.command = e.target.value; } }),
          iconBtn('trash', s.removeButton, () => { list.splice(i, 1); draw(false); }),
        ])),
        list.length < 20 ? h('button', { class: 'secondary add-action', html: ICONS.plus + s.addButton, onclick: () => {
          list.push({ id: crypto.randomUUID(), name: '', command: '' });
          draw(true);
        } }) : null,
      );
      if (focusLast) {
        const names = box.querySelectorAll('.aname');
        const last = /** @type {HTMLInputElement | undefined} */ (names[names.length - 1]);
        if (last) last.focus();
      }
    };
    draw(false);
    Object.defineProperty(box, 'value', {
      get: () => list.filter((a) => a.name.trim() && a.command.trim()).map((a) => ({ id: a.id, name: a.name.trim(), command: a.command.trim() })),
    });
    return box;
  }

  /** Buttons for every tile. */
  function openGlobalActionsEditor() {
    const s = S();
    const st = /** @type {NonNullable<typeof state>} */ (state);
    const editor = actionsEditor(st.actions);
    showDialog(h('div', { class: 'dialog' }, [
      h('h3', {}, [s.globalButtons]),
      h('p', { class: 'lead' }, [s.globalButtonsHint]),
      h('div', { class: 'field' }, [editor, h('div', { class: 'hint' }, [s.buttonsHint])]),
      h('div', { class: 'buttons' }, [
        h('button', { class: 'secondary', onclick: closeDialog }, [s.cancel]),
        h('button', { onclick: () => { post({ type: 'saveGlobalActions', actions: editor.value }); closeDialog(); } }, [s.save]),
      ]),
    ]));
  }

  /** The tile's "+ button" shortcut: one button, for this project, its collection or every project. */
  function openQuickAction(p) {
    const s = S();
    const st = /** @type {NonNullable<typeof state>} */ (state);
    const collection = st.collections.find((c) => c.id === p.collectionId);
    const nameInput = h('input', { placeholder: s.buttonNamePlaceholder, maxLength: 40 });
    const commandInput = h('input', { placeholder: s.buttonCommandPlaceholder, spellcheck: false });
    const scope = h('select', {}, [
      h('option', { value: 'project' }, [s.scopeProject.replace('{project}', p.name)]),
      collection ? h('option', { value: 'collection' }, [s.scopeCollection.replace('{collection}', collection.name)]) : null,
      h('option', { value: 'all' }, [s.scopeAll]),
    ]);
    const error = h('div', { class: 'error' });
    const save = () => {
      const action = { id: crypto.randomUUID(), name: nameInput.value.trim(), command: commandInput.value.trim() };
      if (!action.name || !action.command) { error.textContent = s.buttonRequired; return; }
      if (scope.value === 'all') {
        post({ type: 'saveGlobalActions', actions: [...(st.actions || []), action] });
      } else if (scope.value === 'collection' && collection) {
        post({ type: 'saveCollection', id: collection.id, name: collection.name, color: collection.color, description: collection.description, actions: [...(collection.actions || []), action] });
      } else {
        post({ type: 'bulkUpdate', ids: [p.id], patch: { addActions: [action] } });
      }
      closeDialog();
    };
    commandInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
    showDialog(h('div', { class: 'dialog small' }, [
      h('h3', {}, [s.newButton]),
      h('div', { class: 'field' }, [h('label', {}, [s.buttonName]), nameInput]),
      h('div', { class: 'field' }, [h('label', {}, [s.buttonCommand]), commandInput, h('div', { class: 'hint' }, [s.buttonsHint])]),
      h('div', { class: 'field' }, [h('label', {}, [s.buttonScope]), scope, error]),
      h('div', { class: 'buttons' }, [h('button', { class: 'secondary', onclick: closeDialog }, [s.cancel]), h('button', { onclick: save }, [s.save])]),
    ]));
  }

  /** One form that changes every selected project; fields left at "Keep as is" are not touched. */
  function openBulkEditor() {
    const s = S();
    const st = /** @type {NonNullable<typeof state>} */ (state);
    const ids = [...selected];
    const keep = () => h('option', { value: '' }, [s.keep]);
    const collectionSelect = h('select', {}, [keep(), h('option', { value: '__none' }, [s.noCollection]), ...st.collections.map((c) => h('option', { value: c.id }, [c.name]))]);
    const picker = colorPicker('');
    const colorMode = h('select', { onchange: () => { picker.style.display = colorMode.value === 'set' ? '' : 'none'; } }, [
      keep(), h('option', { value: 'set' }, [s.setColor]), h('option', { value: 'clear' }, [s.clearColor]),
    ]);
    picker.style.display = 'none';
    const logoSelect = h('select', {}, [keep(), h('option', { value: 'auto' }, [s.logoAuto]), h('option', { value: 'none' }, [s.logoNone])]);
    const visibility = Object.keys(TILE_ELEMENTS).map((element) => ({
      element,
      select: h('select', {}, [keep(), h('option', { value: 'default' }, [s.followGlobal]), h('option', { value: 'show' }, [s.shown]), h('option', { value: 'hide' }, [s.hidden])]),
    }));
    const actionsField = actionsEditor([]);
    const save = () => {
      /** @type {import('../src/domain/ProjectCatalog').BulkPatch} */
      const patch = {};
      if (collectionSelect.value) patch.collectionId = collectionSelect.value === '__none' ? null : collectionSelect.value;
      if (colorMode.value === 'set' && picker.value) patch.color = picker.value;
      if (colorMode.value === 'clear') patch.color = null;
      if (logoSelect.value === 'auto' || logoSelect.value === 'none') patch.logo = logoSelect.value;
      const show = {};
      for (const { element, select } of visibility) if (select.value) show[element] = select.value === 'default' ? null : select.value === 'show';
      if (Object.keys(show).length) patch.show = show;
      const add = actionsField.value;
      if (add.length) patch.addActions = add;
      if (Object.keys(patch).length) post({ type: 'bulkUpdate', ids, patch });
      closeDialog();
    };
    showDialog(h('div', { class: 'dialog' }, [
      h('h3', {}, [s.editSelected.replace('{n}', String(ids.length))]),
      h('div', { class: 'field' }, [h('label', {}, [s.collection]), collectionSelect]),
      h('div', { class: 'field' }, [h('label', {}, [s.color]), colorMode, picker]),
      h('div', { class: 'field' }, [h('label', {}, [s.logo]), logoSelect]),
      h('div', { class: 'field' }, [
        h('label', {}, [s.tileElements]),
        h('div', { class: 'visibility' }, visibility.map(({ element, select }) => h('label', {}, [h('span', {}, [s[element]]), select]))),
      ]),
      h('div', { class: 'field' }, [h('label', {}, [s.addButtons]), actionsField, h('div', { class: 'hint' }, [s.bulkButtonsHint])]),
      h('div', { class: 'buttons' }, [h('button', { class: 'secondary', onclick: closeDialog }, [s.cancel]), h('button', { onclick: save }, [s.save])]),
    ]));
  }

  const baseName = (p) => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || p;
  const samePath = (a, b) => a.replace(/[\\/]+$/, '').replace(/\\/g, '/').toLowerCase() === b.replace(/[\\/]+$/, '').replace(/\\/g, '/').toLowerCase();
  const splitList = (text) => text.split(',').map((x) => x.trim()).filter(Boolean);

  /** @type {((m: any) => void) | undefined} */
  let pendingLogoHandler;
  /** @type {((m: any) => void) | undefined} */
  let pendingFolderHandler;

  /** Drag data types that can carry folders from the file explorer or the system; tiles and collections set `drag` instead. */
  const FILE_TYPES = ['files', 'text/uri-list', 'application/vnd.code.uri-list', 'resourceurls', 'codefiles'];
  const isExternalDrag = (/** @type {DragEvent} */ e) => !drag && !!e.dataTransfer && [...e.dataTransfer.types].some((t) => FILE_TYPES.includes(t.toLowerCase()));

  /** Everything in the drag data that looks like a file URI or a path; the host keeps only real folders. */
  function droppedItems(/** @type {DataTransfer} */ dt) {
    const out = [];
    for (const type of dt.types) {
      if (type.toLowerCase() === 'files') continue;
      let data = '';
      try { data = dt.getData(type); } catch { data = ''; }
      if (!data) continue;
      const text = data.trim();
      if (text.startsWith('[')) {
        try {
          for (const x of JSON.parse(text)) {
            if (typeof x === 'string') out.push(x);
            else if (x && typeof x === 'object' && typeof x.fsPath === 'string') out.push(x.fsPath);
            else if (x && typeof x === 'object' && typeof x.external === 'string') out.push(x.external);
          }
        } catch { /* not JSON after all */ }
      } else {
        out.push(...text.split(/\r?\n/));
      }
    }
    for (const f of dt.files || []) if (/** @type {any} */ (f).path) out.push(/** @type {any} */ (f).path);
    return [...new Set(out.map((x) => x.trim()).filter((x) => x && !x.startsWith('#')))];
  }

  /** Collection under the pointer, or '' for the "other projects" group / anywhere else. */
  const collectionAt = (/** @type {EventTarget | null} */ target) => {
    const section = target instanceof Element ? target.closest('section.collection') : null;
    return section ? /** @type {HTMLElement} */ (section).dataset.collection || '' : '';
  };

  let dropLabel;
  function showDropTarget(/** @type {DragEvent} */ e) {
    const s = S();
    const id = collectionAt(e.target);
    document.querySelectorAll('.collection.drop-target').forEach((x) => x.classList.remove('drop-target'));
    const section = e.target instanceof Element ? e.target.closest('section.collection') : null;
    if (section) section.classList.add('drop-target');
    const c = state && state.collections.find((x) => x.id === id);
    const text = c ? s.dropInto.replace('{collection}', c.name) : s.dropHere;
    if (!dropLabel) { dropLabel = h('div', { class: 'drop-label' }); document.body.append(dropLabel); }
    dropLabel.textContent = text;
  }
  function hideDropTarget() {
    document.querySelectorAll('.collection.drop-target').forEach((x) => x.classList.remove('drop-target'));
    if (dropLabel) { dropLabel.remove(); dropLabel = undefined; }
  }
  document.addEventListener('dragover', (e) => {
    if (!state || !isExternalDrag(e)) return;
    e.preventDefault();
    /** @type {DataTransfer} */ (e.dataTransfer).dropEffect = 'copy';
    showDropTarget(e);
  });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) hideDropTarget(); });
  document.addEventListener('drop', (e) => {
    if (!state || !isExternalDrag(e)) return;
    e.preventDefault();
    const collectionId = collectionAt(e.target);
    hideDropTarget();
    post({ type: 'dropFolders', uris: droppedItems(/** @type {DataTransfer} */ (e.dataTransfer)), collectionId: collectionId || undefined });
  });
  /** JetBrains: the IDE caught a folder drop itself, with real paths; this only finds the collection under the drop point. */
  /** @type {any} */ (window).__ptDropAt = (/** @type {string[]} */ paths, /** @type {number} */ x, /** @type {number} */ y) => {
    post({ type: 'dropFolders', uris: paths, collectionId: collectionAt(document.elementFromPoint(x, y)) || undefined });
  };

  window.addEventListener('message', (event) => {
    /** @type {import('../src/webview/protocol').HostToWebview} */
    const msg = event.data;
    switch (msg.type) {
      case 'state':
        state = msg.state;
        for (const id of [...selected]) if (!msg.state.projects.some((p) => p.id === id)) selected.delete(id);
        closeMenu();
        render();
        if (msg.state.editing === 'new') openProjectEditor(undefined, msg.state.draft || {});
        else if (msg.state.editing) {
          const p = state.projects.find((x) => x.id === msg.state.editing);
          if (p) openProjectEditor(p.id, p);
        }
        break;
      case 'meta': {
        if (!state) break;
        state.meta[msg.id] = msg.meta;
        const p = state.projects.find((x) => x.id === msg.id);
        if (!p) break;
        if (msg.logoUri) p.logoUri = msg.logoUri;
        const tile = app.querySelector(`.tile[data-id="${msg.id}"]`);
        if (tile) {
          patchMeta(tile, p, msg.meta);
          if (msg.logoUri) { const old = tile.querySelector('.logo'); if (old) old.replaceWith(renderLogo(p)); }
        }
        break;
      }
      case 'busy': {
        busy = msg.busy;
        const btn = app.querySelector('.refresh-btn');
        if (btn) { btn.classList.toggle('busy', busy); btn.title = busy ? S().refreshing : S().refresh; }
        break;
      }
      case 'logoPicked':
        if (pendingLogoHandler) pendingLogoHandler(msg);
        break;
      case 'folderPicked':
        if (pendingFolderHandler) pendingFolderHandler(msg);
        break;
      case 'gitDone': {
        gitBusy.delete(msg.id);
        const p = state && state.projects.find((x) => x.id === msg.id);
        const tile = app.querySelector(`.tile[data-id="${msg.id}"]`);
        if (p && tile) patchGitActions(tile, p, state.meta[msg.id]);
        break;
      }
    }
  });

  post({ type: 'ready' });
})();
