import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ProjectCatalog } from '../src/domain/ProjectCatalog';
import { CatalogData, sortProjects } from '../src/domain/model';

const ids = () => {
  let n = 0;
  return () => `id${++n}`;
};

/** A clock the test moves by hand. */
const clock = (start: number) => {
  const c = { now: start, read: () => c.now };
  return c;
};

describe('added / opened dates', () => {
  it('stamps new projects with the time they were added', () => {
    const time = clock(1_000_000);
    const catalog = new ProjectCatalog(undefined, ids(), time.read);
    const p = catalog.addProject({ name: 'A', path: '/a' });
    assert.equal(p.addedAt, 1_000_000);
    assert.deepEqual(Object.keys(p), ['id', 'name', 'path', 'addedAt']);
  });

  it('keeps the added and opened dates when a project is edited', () => {
    const time = clock(1_000_000);
    const catalog = new ProjectCatalog(undefined, ids(), time.read);
    const p = catalog.addProject({ name: 'A', path: '/a' });
    time.now += 120_000;
    catalog.markOpened(p.id);
    const edited = catalog.updateProject(p.id, { name: 'B', description: 'x' })!;
    assert.equal(edited.addedAt, 1_000_000);
    assert.equal(edited.openedAt, 1_120_000);
  });

  it('records an open, but not again within a minute', () => {
    const time = clock(5_000_000);
    const catalog = new ProjectCatalog(undefined, ids(), time.read);
    const p = catalog.addProject({ name: 'A', path: '/a' });
    assert.equal(catalog.markOpened(p.id), true);
    time.now += 30_000;
    assert.equal(catalog.markOpened(p.id), false);
    assert.equal(catalog.getProject(p.id)!.openedAt, 5_000_000);
    time.now += 60_000;
    assert.equal(catalog.markOpened(p.id), true);
    assert.equal(catalog.getProject(p.id)!.openedAt, 5_090_000);
    assert.equal(catalog.markOpened('missing'), false);
  });

  it('drops dates that are not whole positive numbers', () => {
    const data = {
      version: 1,
      collections: [],
      projects: [
        { id: 'a', name: 'a', path: '/a', addedAt: '2026', openedAt: -5 },
        { id: 'b', name: 'b', path: '/b', addedAt: 1.5, openedAt: 1764950000123 },
      ],
    } as unknown as CatalogData;
    const [a, b] = ProjectCatalog.normalize(data).projects;
    assert.equal('addedAt' in a!, false);
    assert.equal('openedAt' in a!, false);
    assert.equal('addedAt' in b!, false);
    assert.equal(b!.openedAt, 1764950000123);
  });
});

describe('sorting', () => {
  // Manual order: Zeta (old, undated), alpha 10, Beta, alpha 2
  const projects = [
    { name: 'Zeta' },
    { name: 'alpha 10', addedAt: 300, openedAt: 50 },
    { name: 'Beta', addedAt: 100 },
    { name: 'alpha 2', addedAt: 200, openedAt: 90 },
  ];
  const names = (order: Parameters<typeof sortProjects>[1]) => sortProjects(projects, order).map((p) => p.name);

  it('keeps the manual order', () => {
    assert.deepEqual(names('manual'), ['Zeta', 'alpha 10', 'Beta', 'alpha 2']);
  });

  it('sorts by name, ignoring case and comparing numbers as numbers', () => {
    assert.deepEqual(names('name'), ['alpha 2', 'alpha 10', 'Beta', 'Zeta']);
  });

  it('puts the most recently added first, undated (older) projects last', () => {
    assert.deepEqual(names('added'), ['alpha 10', 'alpha 2', 'Beta', 'Zeta']);
  });

  it('treats later manual positions as newer among projects without an added date', () => {
    const undated = [{ name: 'first' }, { name: 'second' }, { name: 'third' }];
    assert.deepEqual(sortProjects(undated, 'added').map((p) => p.name), ['third', 'second', 'first']);
  });

  it('puts the most recently opened first and never-opened ones last, in manual order', () => {
    assert.deepEqual(names('opened'), ['alpha 2', 'alpha 10', 'Zeta', 'Beta']);
  });

  it('does not change the list it was given', () => {
    sortProjects(projects, 'name');
    assert.equal(projects[0]!.name, 'Zeta');
  });
});
