// Unless SITE_INDEXABLE=true (a repository variable read by the builds) every page carries noindex and robots.txt
// disallows everything, wherever the site is served. With it on, still only the
// production domain, geopolitics.tools, is ever indexable: the Worker (worker/index.ts) sends X-Robots-Tag: noindex
// on every other host (workers.dev, Previews, www), whatever this build says.
export const indexable = process.env.SITE_INDEXABLE === 'true';

export const siteName = 'geopolitics.tools';

/** Search results show about this many characters of a <title>. */
export const TITLE_MAX = 65;

/** The <title>: the page's title with " | geopolitics.tools" when the whole stays within TITLE_MAX characters, else the
 *  page's title on its own (og:title is always the page's own title). */
export function fullTitle(title: string): string {
  const withSite = `${title} | ${siteName}`;
  return title === siteName || withSite.length > TITLE_MAX ? title : withSite;
}

// Fathom Analytics, cookieless (see the privacy page). The tag goes on every page, but Fathom counts visits only on
// the production domain and ignores every other host (workers.dev, Previews, localhost). No ID, no tag.
export const fathomSiteId = 'DNBPMMDA';
export const fathomTag = fathomSiteId
  ? `<script src="https://cdn.usefathom.com/script.js" data-site="${fathomSiteId}" data-included-domains="${siteName}" defer></script>`
  : '';
