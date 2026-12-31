// The site's only server code. It runs before every request: it handles /api/* (the correction form and the
// Telegram bot's webhook) and passes anything else to the static assets.
// Its hourly Cron Trigger watches the data pipeline from outside GitHub (decision D11, see watch.ts) and starts the
// weekly digest at its hour (telegram.ts, digestCron).
import { watch, type WatchEnv } from './watch';
import { correction, type CorrectionEnv } from './correction';
import { digestCron, telegramWebhook, type TelegramEnv } from './telegram';

export interface Env extends WatchEnv, CorrectionEnv, TelegramEnv {
  ASSETS: Fetcher;
}

// Only the production domain is ever indexable. Every other host (workers.dev, Previews, www) sends noindex on every
// response, even when the build has SITE_INDEXABLE=true.
const INDEXABLE_HOST = 'geopolitics.tools';

// Pages whose every state is in the query string (/atlas?layer=…&country=IND): the page itself is indexed, its states
// are not (site map, "Atlas states"; 10-seo-plan.md). A static page cannot tell its query, so the Worker says it.
// The canonical in the HTML is already the path alone.
const STATE_PAGES = new Set(['/atlas']);

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });

export default {
  async fetch(request, env): Promise<Response> {
    const { hostname, pathname, search } = new URL(request.url);
    if (pathname === '/api/health') {
      if (request.method !== 'GET' && request.method !== 'HEAD') return json({ ok: false, error: 'method not allowed' }, 405);
      return json({ ok: true });
    }
    if (pathname === '/api/correction') return correction(request, env);
    if (pathname === '/api/telegram') return telegramWebhook(request, env);
    if (pathname.startsWith('/api/')) return json({ ok: false, error: 'not found' }, 404);
    const res = await env.ASSETS.fetch(request);
    const robots = hostname !== INDEXABLE_HOST ? 'noindex' : search && STATE_PAGES.has(pathname) && res.ok ? 'noindex, follow' : null;
    if (!robots) return res;
    const out = new Response(res.body, res);
    out.headers.set('X-Robots-Tag', robots);
    return out;
  },
  async scheduled(_controller, env, ctx): Promise<void> {
    const now = new Date();
    ctx.waitUntil(watch(env, now).then((r) => console.log(JSON.stringify(r))));
    ctx.waitUntil(digestCron(env, now).then((r) => console.log(JSON.stringify(r))));
  },
} satisfies ExportedHandler<Env>;
