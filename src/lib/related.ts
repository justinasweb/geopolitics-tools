// The "Related" row (RelatedRow): the links of one page, from src/data/related-links.ts, as { href, label }. Every
// target must be a live page with a label, and a row holds one to three links, or the build fails. Only a sample-data
// build (GT_DATA=sample, never production) drops a target whose source the sample files lack, instead of failing.
import { RELATED_LINKS, blocRelated } from '../data/related-links.ts';
import { RELATED_LABELS, RELATED_TEXT } from '../i18n/related.en.ts';
import { live } from './routes.ts';

export interface RelatedLink { href: string; label: string }
export const RELATED_MAX = 3;

const labelOf = (to: string): string | undefined => {
  const history = to.match(/^view:alliance-history:(.+)$/);
  return history ? RELATED_TEXT.history(history[1]) : RELATED_LABELS[to];
};

/** Links a sample-data build left out, "page → target", each warned about once. */
const skipped = new Set<string>();
export const skippedRelated = () => [...skipped];

interface Options { isLive?: (key: string) => { path: string } | undefined; strict?: boolean }

/** The row for a list of target keys; `from` names the page for the error. */
export function resolveRelated(from: string, targets: string[], { isLive = live, strict = process.env.GT_DATA !== 'sample' }: Options = {}): RelatedLink[] {
  if (targets.length < 1 || targets.length > RELATED_MAX) throw new Error(`related: ${from} has ${targets.length} links, wants 1–${RELATED_MAX}`);
  return targets.flatMap((to) => {
    const label = labelOf(to);
    if (!label) throw new Error(`related: ${from} links to ${to}, which has no label (src/i18n/related.en.ts)`);
    if (to === from) throw new Error(`related: ${from} links to itself`);
    const route = isLive(to);
    if (!route) {
      if (strict) throw new Error(`related: ${from} links to ${to}, which is not a live page`);
      if (!skipped.has(`${from} → ${to}`)) {
        skipped.add(`${from} → ${to}`);
        console.warn(`[related] sample data: skipped the link from ${from} to ${to}, which is not a live page`);
      }
      return [];
    }
    return [{ href: route.path, label }];
  });
}

/** The row of a page by its route key; none for a page that has no entry, except a live indicator page, which must have
 *  one: a build on real data (not sample data) fails without it, so a new indicator cannot go live with no row. */
export function relatedFor(key: string, { strict = process.env.GT_DATA !== 'sample', links = RELATED_LINKS }: { strict?: boolean; links?: Record<string, string[]> } = {}): RelatedLink[] {
  const targets = links[key];
  if (!targets) {
    if (strict && key.startsWith('indicator:') && live(key)) throw new Error(`related: the indicator page ${key} has no entry in RELATED_LINKS (src/data/related-links.ts)`);
    return [];
  }
  return resolveRelated(key, targets, { strict });
}

/** The row of a grouping's page (/blocs/nato). */
export const relatedForBloc = (bloc: string): RelatedLink[] => resolveRelated(`view:blocs:${bloc}`, blocRelated(bloc));
