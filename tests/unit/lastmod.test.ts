// Sitemap lastmod: the day a page's figures last changed, never the day of the build (src/lib/lastmod.ts).
import { execFileSync } from 'node:child_process';
import { describe, expect, it, vi } from 'vitest';

process.env.GT_DATA = 'sample';

/** A fresh build of every page's lastmod, as if the data was fetched and snapshotted on `built`. */
async function build(built: string, changedAt: Record<string, string> = {}) {
  vi.resetModules();
  const { data } = await import('../../src/lib/data.ts');
  const snapshot = data().snapshot;
  snapshot.created = built;
  for (const [id, s] of Object.entries(snapshot.sources)) Object.assign(s, { fetched: built, changed: changedAt[id] ?? '2026-05-01T00:00:00.000Z' });
  const R = await import('../../src/lib/routes.ts');
  const dates = new Map(R.routes().filter((r) => r.live && r.indexed).map((r) => [r.path, r.lastmod?.slice(0, 10)]));
  return dates.set('/', R.homeLastmod()?.slice(0, 10));
}

describe('sitemap lastmod', { timeout: 120_000 }, () => {
  it('is the same for two builds with no data change', async () => {
    const first = await build('2027-01-01T10:00:00.000Z');
    const second = await build('2027-02-02T10:00:00.000Z');
    expect(second).toEqual(first);
    // No page takes the build or fetch date. Archived weeks are dated when they were frozen, here the build.
    for (const [path, day] of second) if (!path.startsWith('/this-week/')) expect(day, path).not.toBe('2027-02-02');
  });

  it('moves only the pages that show a source whose values changed', async () => {
    const dates = await build('2027-01-01T10:00:00.000Z', { 'usgs-minerals': '2026-12-31T00:00:00.000Z' });
    expect(dates.get('/minerals/lithium')).toBe('2026-12-31');
    expect(dates.get('/emissions')).toBe('2026-05-01');
  });

  it('leaves a live feed out where it is a side section, and uses it on the pages built from it', async () => {
    const before = await build('2027-01-01T10:00:00.000Z');
    const dates = await build('2027-01-01T10:00:00.000Z', { gdacs: '2026-12-31T00:00:00.000Z' });
    expect(dates.get('/disasters')).toBe('2026-12-31');
    for (const path of ['/countries/china', '/compare/united-states-vs-china', '/', '/atlas', '/sources', '/climate']) expect(dates.get(path), path).toBe(before.get(path));
  });

  it("dates the long reads by their file's last commit", async () => {
    const dates = await build('2027-01-01T10:00:00.000Z');
    for (const id of ['about', 'methodology', 'privacy']) {
      const day = execFileSync('git', ['log', '-1', '--format=%cs', '--', `src/content/pages/${id}.md`], { encoding: 'utf8' }).trim();
      expect(dates.get(`/${id}`), id).toBe(day);
    }
  });
});
