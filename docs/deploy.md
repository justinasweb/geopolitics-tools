# Build and deploy

Everything runs in GitHub Actions (`.github/workflows/ci.yml`). Nothing is deployed from a laptop.

## What happens when

| Event | Jobs |
|---|---|
| Pull request opened or updated | **check** (lint, type check, unit tests, pull the latest data snapshot from R2, build, file-limit check, local serve with `wrangler dev` plus browser checks at 1440 and 390 px), **secrets** (gitleaks over the history), then **preview**: deploys a Cloudflare Preview named `pr-<number>`, posts its link on the PR and runs the same checks against it, once every CSS and JS file of the build is served (below) |
| Push to `main` (a merged PR) | **check**, **secrets**, then **production**: makes sure the R2 buckets exist, runs `wrangler deploy` and checks the live site, once every CSS and JS file of the build is served (below) |
| Run workflow on `main` (Actions tab → ci) | The same as a push: rebuilds from the latest data snapshot and deploys, for new data such as an import |
| Pull request closed | **cleanup**: deletes that PR's Preview |

Forked pull requests are checked but never deployed (they get no secrets).

Cloudflare can answer 404 for a new file for a short while after a deploy, so `tests/e2e/wait-assets.ts` waits up to 2 minutes for every file in `dist/_astro/*.{css,js}` (200, right content type) before the browser checks, and lists those still missing. Its requests carry a changing query string, so no cached 404 is reused or stored for the real address.

## Platform choice: Workers static assets, not Pages

Decided in phase 0 (24 Oct 2026). The site is plain static files, so both would serve it free and unlimited.
Workers wins on what comes next:

- **Previews.** Cloudflare's branch Previews (`wrangler preview`) are a Workers feature and the documented
  way to test changes before production ([docs](https://developers.cloudflare.com/workers/previews/)).
  `workers.dev` Preview URLs send `X-Robots-Tag: noindex` on their own. They are in open beta; if they
  misbehave, the fallback is Version URLs with `wrangler versions upload --preview-alias pr-<n>`.
- **Private previews in one place.** A Worker's Access tab can protect "Previews only", leaving production public
  ([docs](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)).
- **One Worker for everything server-side.** The correction form, the Telegram bot's webhook (review buttons and the
  digest's Post button, [telegram.md](telegram.md)) and the hourly cron (staleness check and the digest's clock; Pages
  has no Cron Triggers) live in `worker/` with the site.
- `_headers`, `_redirects`, clean URLs and a real 404 page work the same as on Pages
  ([docs](https://developers.cloudflare.com/workers/static-assets/migrate-from-pages/)).

Limits that matter (free plan): 20,000 files and 25 MiB per file, checked by `scripts/check-dist.mjs` on every
build; 100 Previews per Worker, oldest deleted automatically.

## Configuration

- `wrangler.jsonc`: Worker name `geopolitics-tools`, served on the custom domain `geopolitics.tools` (and on
  workers.dev, which CI checks use), assets from `dist/`, `/api/*` runs `worker/index.ts` first,
  unknown addresses get `404.html` with status 404, `/page.html` redirects to `/page`.
- Repository secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (set; the data pipeline uses them for R2 too),
  `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` (data alerts), and `GH_DISPATCH_TOKEN` (a fine-grained token for
  this repository with "Actions: read and write", so the Worker can start a data run GitHub skipped, and the review
  and digest runs), `TELEGRAM_WEBHOOK_SECRET` and `TELEGRAM_CHANNEL_ID` (the bot's webhook and the digest's channel,
  [telegram.md](telegram.md)). The production job copies these five into the Worker's secrets. For AI drafting (`.github/workflows/ai-draft.yml`,
  [ai-drafting.md](ai-drafting.md)): `ANTHROPIC_API_KEY`, and `GH_PR_TOKEN` so its pull requests get checks and a Preview. Optional: `CF_ACCESS_CLIENT_ID`
  and `CF_ACCESS_CLIENT_SECRET`, an Access service token, so CI can check Previews once they are private.
  Without it the Preview check notices the Access login page and skips.
- Repository variables (optional): `PRODUCTION_URL` (leave unset until launch: the domain shows only the holding
  page until then, so the production checks run on the workers.dev address; set it to `https://geopolitics.tools`
  at launch), `SITE_INDEXABLE` (`true` at launch: removes `noindex` and
  opens `robots.txt` on `geopolitics.tools` only; every other host stays noindex), `SITE_HOLDING` (`false` at launch: production stops serving the holding page as
  the home page; until then production builds get it and pull request builds get the homepage, with the development index at `/dev` (production builds never have the `/dev` pages, at launch or after); nothing is
  posted to the Telegram channel while it is on), `DIGEST_AT` (the weekly digest's day and hour in UTC, `mon 08` when
  unset).

## Correction form

`POST /api/correction` (`worker/correction.ts`) takes the correction form's report and sends it to the owner's
Telegram (the `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` Worker secrets the data watch already uses). It stores
nothing and sets no cookies. It checks and size-limits the input (report up to 2,000 characters, body up to 8 KB,
page must be a path on this site, email optional but well formed), escapes it for Telegram's HTML mode, and answers
with a short code the form turns into words (`{ ok: false, error: "too_fast", field? }`).

Abuse protection, all without cookies or third-party scripts:

- **Honeypot**: a field people never see (`website`). If it is filled, the answer is "ok" and nothing is sent.
- **Minimum fill time**: the form sends how long it was open; under 3 seconds is refused (`too_fast`).
- **Per-IP rate limit**: Cloudflare's [rate limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
  `CORRECTION_LIMIT` in `wrangler.jsonc`, 5 reports a minute per IP (the binding allows only 10- or 60-second periods),
  answering 429 `rate_limited`. Previews have their own limiter (`previews.ratelimits`). The binding counts per
  Cloudflare location and is meant for abuse protection, not exact accounting. If the binding is missing, the Worker
  falls back to an in-memory limit per isolate.
- Requests whose `Origin` is another site are refused (`origin`).

Previews get no Telegram secrets, so on a Preview the form answers "Reports cannot be sent from here right now" and
offers the email link; only production delivers reports.

## Before launch: noindex everywhere

Until `SITE_INDEXABLE` is `true`, every build, production and Previews alike, carries three signals:

- `X-Robots-Tag: noindex` on every file (added to `_headers` at build time by `astro.config.mjs`; `/api/` sets its own),
- `<meta name="robots" content="noindex">` on every page, including the holding page,
- `robots.txt` with `Disallow: /`.

The browser checks (`tests/e2e/smoke.mjs`) fail if any of them is missing, so a deploy that loses one shows red.
On top of that, while `SITE_HOLDING` is on, `geopolitics.tools` shows only the holding page: the Worker sends every
other address there with a 302 (`worker/index.ts`, switched on by the `HOLDING` variable the production deploy sets).
The workers.dev address and Previews keep every page, so CI can check them; they are not linked anywhere.

## Data files are never indexed

The map data (`/map/*.json`), the basemap (`/geo/*.json`) and the CSVs (`/downloads/*.csv`) carry `X-Robots-Tag: noindex` after launch too, from
their own blocks in `public/_headers`. They stay open in `robots.txt`: crawlers need the JSON to render the maps.
`scripts/check-dist.mjs` fails the build if one of the three blocks is missing or one of these files is in the sitemap.

## Only the production domain is ever indexable

After launch too, the Worker (`worker/index.ts`) adds `X-Robots-Tag: noindex` to every response whose host is not
exactly `geopolitics.tools`: the workers.dev address, every Preview and `www`. So turning `SITE_INDEXABLE` on opens
only the production domain, even though Previews and workers.dev serve a build with the same setting. On
`geopolitics.tools` the Worker changes nothing, apart from the Atlas's `noindex, follow` on addresses with a query.
The browser checks expect the header on every host but `geopolitics.tools`, whatever `SITE_INDEXABLE` says.
`www.geopolitics.tools` is not connected; a Cloudflare Redirect Rule (www to the bare domain) is the planned way
to cover it.

## Analytics

Fathom (cookieless, site `DNBPMMDA`, set in `src/lib/site.ts`) is tagged on every page and on the holding page,
with `data-included-domains="geopolitics.tools"`: Fathom counts visits only there, never on workers.dev, Previews
or localhost. Until launch that domain serves only the holding page, so only it is counted; at launch every page
is, with no change. The homepage also sends seven Fathom events, one for each group of links (page-engine.md, Homepage);
they are plain names ("home: tool"), with no cookie or personal data.

## R2 buckets

Created by the production job if missing:

| Bucket | Holds |
|---|---|
| `gt-raw` | Raw source files, `<source>/<run>/`, and the data runner's state |
| `gt-snapshots` | Data snapshots (which raw files make up a release), so a whole release can be rolled back |

Layout and retention rules: [data-pipeline.md](data-pipeline.md). The production job also creates the retention rules.
`gt-raw` already existed from the platform test and holds that test's World Bank files under time-stamped folders.

## Rolling back

Cloudflare dashboard → Workers & Pages → `geopolitics-tools` → Deployments → pick an earlier one → Rollback.
Or revert the PR on GitHub, which deploys the previous code.
