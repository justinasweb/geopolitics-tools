// Run between a deploy and the browser checks: waits until every CSS and JS file of the build is served, since
// Cloudflare can answer 404 for a new file for a short while after a deploy.
// Usage: BASE=https://… node tests/e2e/wait-assets.ts [build folder, default dist]
// Behind Cloudflare Access, set CF_ACCESS_CLIENT_ID and CF_ACCESS_CLIENT_SECRET (a service token).
import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const TYPES: Record<string, RegExp> = { css: /^text\/css\b/, js: /^(text|application)\/javascript\b/ };

/** The build's CSS and JS files, as paths on the site. */
export const assetPaths = (dist: string) =>
  readdirSync(join(dist, '_astro'), { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && /\.(css|js)$/.test(f.name))
    .map((f) => `/${relative(dist, join(f.parentPath, f.name)).split(sep).join('/')}`)
    .sort();

export interface WaitOptions {
  headers?: Record<string, string>;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<unknown>;
  now?: () => number;
  /** How long to keep trying. */
  limit?: number;
}

/** Asks for each file until it answers 200 with the right content type, and returns those that never did, with what
 *  they answered last. Every request has its own query string, so a cached 404 is not reused and nothing is cached
 *  under the file's real address. */
export async function waitForAssets(base: string, paths: string[], o: WaitOptions = {}): Promise<string[]> {
  const { headers = {}, fetchImpl = fetch, sleep = (ms) => new Promise((s) => setTimeout(s, ms)), now = Date.now, limit = 120_000 } = o;
  const start = now();
  let asked = 0;
  const problem = async (path: string): Promise<string | null> => {
    try {
      const res = await fetchImpl(`${base}${encodeURI(path)}?wait=${start}-${++asked}`, { headers, redirect: 'manual', signal: AbortSignal.timeout(10_000) });
      await res.arrayBuffer();
      const type = res.headers.get('content-type') ?? '';
      return res.status === 200 && TYPES[path.slice(path.lastIndexOf('.') + 1)].test(type) ? null : `${path}: ${res.status} ${type}`.trim();
    } catch (e) {
      return `${path}: ${(e as Error).message}`;
    }
  };
  let pending = paths;
  for (;;) {
    const results: { path: string; why: string }[] = [];
    for (let i = 0; i < pending.length; i += 10) {
      const batch = pending.slice(i, i + 10);
      const whys = await Promise.all(batch.map(problem));
      batch.forEach((path, j) => { if (whys[j]) results.push({ path, why: whys[j]! }); });
    }
    if (!results.length) return [];
    if (now() - start >= limit) return results.map((r) => r.why);
    pending = results.map((r) => r.path);
    await sleep(5_000);
  }
}

async function main() {
  const base = (process.env.BASE ?? '').replace(/\/$/, '');
  if (!base) throw new Error('Set BASE to the address to check.');
  const headers: Record<string, string> = process.env.CF_ACCESS_CLIENT_ID
    ? { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET ?? '' }
    : {};
  // A fresh hostname can take a few minutes to answer (new Preview certificates), as in smoke.mjs.
  for (let i = 0; ; i++) {
    const res = await fetch(`${base}/`, { headers, redirect: 'manual' }).catch(() => null);
    if (res && res.status < 500) {
      // Behind Access without a token, smoke.mjs skips the checks; there is nothing to wait for.
      if (res.status === 302 && /cloudflareaccess\.com/.test(res.headers.get('location') ?? '')) return console.log(`${base} is behind Cloudflare Access and no service token is set: not waiting.`);
      break;
    }
    if (i === 30) throw new Error(`${base} did not answer`);
    await new Promise((s) => setTimeout(s, 10_000));
  }
  const paths = assetPaths(process.argv[2] ?? 'dist');
  if (!paths.length) throw new Error('No CSS or JS files in the build.');
  const missing = await waitForAssets(base, paths, { headers });
  if (missing.length) {
    console.error(`${missing.length} of ${paths.length} files are still not served after 2 minutes:\n${missing.join('\n')}`);
    process.exitCode = 1;
  } else console.log(`All ${paths.length} CSS and JS files are served.`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
