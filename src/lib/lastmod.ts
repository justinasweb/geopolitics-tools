// When the figures a page shows last changed, for sitemap lastmod. Never the build or fetch date, so two builds of the
// same data give the same dates. Data sources: the date the pipeline last saw their values change (snapshot.json,
// `changed`). Files in the repository (hand-kept tables, the long reads): their last commit, which needs full git
// history (ci.yml checks out with fetch-depth: 0); a shallow clone gives no date rather than a wrong one.
import { execFileSync } from 'node:child_process';
import { changed } from './data.ts';

export const newest = (...dates: (string | undefined)[]): string | undefined =>
  dates.filter((d): d is string => !!d).sort().at(-1);

export const ofSources = (...sources: string[]) => newest(...sources.map(changed));

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
let full: boolean | undefined;
const cache = new Map<string, string | undefined>();

/** The day (YYYY-MM-DD) a repository file was last committed. */
function committed(path: string): string | undefined {
  if (!cache.has(path)) {
    let day: string | undefined;
    try {
      full ??= git('rev-parse', '--is-shallow-repository') === 'false';
      if (full) day = git('log', '-1', '--format=%cs', '--', path) || undefined;
    } catch {
      /* not a git checkout */
    }
    cache.set(path, day);
  }
  return cache.get(path);
}

export const ofFiles = (...paths: string[]) => newest(...paths.map(committed));
