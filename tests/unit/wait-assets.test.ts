import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { assetPaths, waitForAssets } from '../e2e/wait-assets.ts';

// The wait between a deploy and the browser checks (ci.yml).

const clock = () => {
  let t = 0;
  return { now: () => t, sleep: async (ms: number) => void (t += ms) };
};
const answer = (status: number, type: string) => new Response('x', { status, headers: { 'content-type': type } });

describe('waiting for a deploy’s files', () => {
  it('lists the CSS and JS files of a build, subfolders included', () => {
    const dist = mkdtempSync(join(tmpdir(), 'gt-dist-'));
    mkdirSync(join(dist, '_astro', 'chunks'), { recursive: true });
    for (const f of ['a.css', 'b.woff2', 'chunks/c.js']) writeFileSync(join(dist, '_astro', f), '');
    expect(assetPaths(dist)).toEqual(['/_astro/a.css', '/_astro/chunks/c.js']);
  });

  it('retries until every file is served, with a new query string each time', async () => {
    const asked: string[] = [];
    const f = (async (url: string) => {
      asked.push(url);
      if (url.includes('b.js')) return answer(200, 'text/javascript; charset=utf-8');
      return asked.filter((u) => u.includes('a.css')).length < 3 ? answer(404, 'text/html') : answer(200, 'text/css');
    }) as unknown as typeof fetch;
    expect(await waitForAssets('https://x.test', ['/_astro/a.css', '/_astro/b.js'], { fetchImpl: f, ...clock() })).toEqual([]);
    expect(asked).toHaveLength(4);
    expect(new Set(asked).size).toBe(4);
    expect(asked.every((u) => /\?wait=\d+-\d+$/.test(u))).toBe(true);
  });

  it('gives up after two minutes and names the missing files, a wrong content type included', async () => {
    const c = clock();
    const f = (async (url: string) => (url.includes('a.css') ? answer(404, 'text/html') : answer(200, 'text/html'))) as unknown as typeof fetch;
    expect(await waitForAssets('https://x.test', ['/_astro/a.css', '/_astro/b.js'], { fetchImpl: f, ...c })).toEqual(['/_astro/a.css: 404 text/html', '/_astro/b.js: 200 text/html']);
    expect(c.now()).toBe(120_000);
  });
});
