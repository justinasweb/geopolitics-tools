import type { APIRoute } from 'astro';
import { indexable } from '../lib/site';

// Unless the site is indexable everything is disallowed; when it is, the data cache, site search's index and the development pages (/dev,
// the index of built pages, and everything under it) are, and the sitemap is named.
export const GET: APIRoute = ({ site }) =>
  new Response(
    indexable ? `User-agent: *\nAllow: /\nDisallow: /dev\nDisallow: /data/cache/\nDisallow: /search-index.json\n\nSitemap: ${new URL('/sitemap.xml', site).href}\n` : 'User-agent: *\nDisallow: /\n',
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
