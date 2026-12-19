// "What changed" on This week: from each card's data, the rows for real changes (one per new alert, one for new food
// analyses, a new conflict month, outages that began, each sanctions list that moved, a new prices month), and, for a
// card with none, the item of the "No new data" line. A card with no row is not drawn. Works on frozen weeks too: a
// field an older week lacks leaves its row out, never a 0.
import { creditName, isWithheld } from './data.ts';
import { CHOKEPOINT_NOTES } from '../data/chokepoint-notes.ts';
import { place } from './places.ts';
import { live, paths, routes, viewHref } from './routes.ts';
import { HUNGER_TEXT } from '../i18n/hunger.en.ts';
import { WEEK_TEXT as W, PRICE_TEXT, day, month, range } from '../i18n/week.en.ts';
import { CARD_SOURCES, type Card, type CardKind, type FoodAnalysis, type Quake, type ShippingCard, type WeekData } from './week/model.ts';

export const nameOf = (id: string) => place(id)?.name ?? id;
/** A food analysis's place, with the area it covers when IPC names one: "Palestine (Gaza Strip only)". */
export const foodPlace = (a: { place: string; area?: string }) => (a.area ? `${nameOf(a.place)} (${HUNGER_TEXT.only(a.area)})` : nameOf(a.place));

/** Where each card's "Open the … map" goes, when that page is live. */
export const MAPS: Record<string, string> = { ai: 'ai', space: 'space', shipping: 'chokepoints', disaster: 'disasters', conflict: 'conflict', food: 'food-crises', outage: 'internet', sanctions: 'sanctions' };
/** A source's own page, for the kinds with no map of ours (or whose map is not built while the licence is withheld). */
const SOURCE_PAGE: Record<string, string> = {
  ai: 'https://epoch.ai/data/ai-models',
  space: 'https://celestrak.org/satcat/search.php',
  shipping: 'https://portwatch.imf.org/',
  disaster: 'https://www.gdacs.org/', outage: 'https://ioda.inetintel.cc.gatech.edu/', prices: 'https://www.worldbank.org/en/research/commodity-markets',
  conflict: 'https://ucdp.uu.se/', food: 'https://www.ipcinfo.org/', sanctions: 'https://www.trade.gov/consolidated-screening-list',
};
/** What the rows read from the build's data, injectable so a caller without a data snapshot (the Telegram digest, CI) never
 *  loads one: whether a source's licence is withheld (data.ts's `isWithheld`, which a sample build never withholds, or the
 *  pure `withheld` of src/data/licences.ts), and a source's name in the credit (data.ts's `creditName`, with its edition). */
export interface Env { isWithheld: (source: string) => boolean; credit: (source: string) => string; links: boolean }
/** The page's: the snapshot's own answers, and links to the route registry. */
export const PAGE_ENV: Env = { isWithheld, credit: creditName, links: true };

const briefKind = (kind: string, env: Env = PAGE_ENV) => (CARD_SOURCES[kind as CardKind] ?? []).some(env.isWithheld);
const mapOrSource = (kind: string, env: Env) => (!briefKind(kind, env) && MAPS[kind] ? viewHref(MAPS[kind]) : undefined) ?? SOURCE_PAGE[kind];

export interface ChangeRow {
  kind: string;
  label: string;
  text: string;
  source: string;
  date: string;
  datetime: string;
  /** The card below that has the detail; a row with no card (new data) links to `href` instead. */
  anchor?: string;
  href?: string;
  go?: string;
  tags: ('preliminary')[];
  /** Newly below or disrupted since the previous week's shipping card (tag "New"). */
  fresh?: boolean;
  /** A second line under the row: what the figures split into. */
  detail?: string;
  /** Further links from the row: an event page, a map. */
  links?: { text: string; href: string }[];
}
export interface QuietItem { name: string; detail: string; href: string }
export interface Summary { rows: ChangeRow[]; quiet: QuietItem | null }

/** GDACS's report on one alert: its id is the event type and number ("TC1001234"). */
export const gdacsReport = (id: string) => {
  const m = id.match(/^([A-Z]{2})(\d+)$/);
  return m ? `https://www.gdacs.org/report.aspx?eventtype=${m[1]}&eventid=${m[2]}` : 'https://www.gdacs.org/';
};
/** USGS's page for one event. */
export const usgsEvent = (id: string) => `https://earthquake.usgs.gov/earthquakes/eventpage/${id}`;
/** An earthquake's place: its country, or USGS's own text at sea ("western Indian-Antarctic Ridge"). */
export const quakeWhere = (q: Quake) => (q.place ? nameOf(q.place) : q.name);

/** The page that shows each slower source's data. */
const DATASET_PAGE: Record<string, () => string | undefined> = {
  unhcr: () => viewHref('refugees'), faostat: () => viewHref('food'), owid: () => viewHref('emissions'),
  'imf-weo': () => pageAt('/indicators/government-debt'), worldbank: () => pageAt('/indicators'), treasury: () => paths.countries(),
};
const pageAt = (path: string) => routes().find((r) => r.live && r.path === path)?.path;

/** A chokepoint's source warning, if PortWatch gives one (src/data/chokepoint-notes.ts). */
const noteOf = (slug: string) => CHOKEPOINT_NOTES.find((n) => n.slug === slug);

export const anchorOf = (kind: string) => `wk-${kind}`;

/** The first few names, as the row's list does: "A, B, C" (`list` does the "and" in the words file). */
const first = (names: string[]) => names.slice(0, W.change.places);

/** `previous`: the previous frozen week's shipping card, when there is one with figures (a quiet card has none). */
export function summarize(c: Card, previous?: ShippingCard | null, env: Env = PAGE_ENV): Summary {
  const { links } = env;
  // Links come from the route registry, which a plain-text use of the rows (the Telegram digest) neither needs nor builds.
  const vh = (family: string) => (links ? viewHref(family) : undefined);
  const row = (date: string, text: string, source: string, tags: ChangeRow['tags'] = []): ChangeRow => ({
    kind: c.kind, label: W.kind[c.kind], text, source, date: day(date), datetime: date.slice(0, 10), anchor: c.kind === 'datasets' ? undefined : anchorOf(c.kind), tags,
  });
  const quiet = (detail: string): Summary => ({ rows: [], quiet: { name: W.quietName[c.kind], detail, href: links ? mapOrSource(c.kind, env) : SOURCE_PAGE[c.kind] } });
  const changed = c.src.changed;
  switch (c.kind) {
    case 'datasets': {
      const K = W.change.datasetRows;
      const rows: ChangeRow[] = c.items.slice(0, K).map((i) => {
        const href = links ? DATASET_PAGE[i.id]?.() : undefined;
        return { ...row(i.changed, W.change.dataset(W.datasetName[i.id] ?? i.id, i.to, W.datasetNote[i.id]), env.credit(i.id)), ...(href ? { href, go: W.change.datasetGo } : {}) };
      });
      if (c.items.length > K) rows.push(row(c.src.changed, W.change.datasetOverflow(c.items.length - K), W.kind.datasets));
      return { rows, quiet: null };
    }
    case 'ai': {
      if (c.quiet) return quiet(W.quietDetail.aiOld(day(changed)));
      const added = c.basis === 'added';
      if (!c.total) return quiet(W.quietDetail.aiNone(day(c.asOf), added));
      const map = vh(MAPS.ai);
      const K = W.change.aiRows;
      const links = map ? [{ text: W.change.aiLinks.map, href: map }] : [];
      const rows: ChangeRow[] = c.items.slice(0, K).map((m) => ({ ...row(m.date, W.change.ai(m.name, m.org, m.places.map(nameOf), day(m.date), added), W.source.ai), links, ...(added ? {} : { detail: W.change.aiNoCopy }) }));
      if (c.total > Math.min(K, c.items.length)) rows.push(row(changed, W.change.aiOverflow(c.total - Math.min(K, c.items.length), added), W.source.ai));
      return { rows, quiet: null };
    }
    case 'space': {
      if (c.quiet) return quiet(W.quietDetail.spaceOld(day(changed)));
      const added = c.basis === 'added';
      if (!c.payloads) return quiet(W.quietDetail.spaceNone(day(c.asOf), added));
      const map = vh(MAPS.space);
      const owners = c.owners.map((o) => ({ name: o.place ? nameOf(o.place) : W.spaceOwner(o.code), n: o.n }));
      const dates = added ? range(c.first, c.last, { year: false }) : null;
      return { rows: [{ ...row(c.last, W.change.space(c.payloads, c.launches, owners, c.others, dates), W.source.space), detail: added ? W.change.spaceNote : `${W.change.spaceNoCopy} ${W.change.spaceNote}`, links: map ? [{ text: W.change.spaceLinks.map, href: map }] : [] }], quiet: null };
    }
    case 'shipping': {
      const days = W.shippingDays(c.from, c.to);
      if (c.quiet) return quiet(W.quietDetail.shippingOld(day(c.src.fetched), days));
      if (!c.rows?.length) return quiet(W.quietDetail.shippingNone(days));
      const map = vh(MAPS.shipping);
      const named = W.change.shippingNamed;
      const disrupted = c.rows.filter((r) => r.status === 'disrupted').map((r) => r.name);
      const warned = c.rows.filter((r) => r.status === 'disrupted').slice(0, named).map((r) => noteOf(r.slug)).find(Boolean);
      const warning = warned ? `. ${warned.short}` : '';
      const was = previous && !previous.quiet ? new Map(previous.rows.map((r) => [r.slug, r.status])) : null;
      const summary: ChangeRow = { ...row(c.to, `${W.change.shippingSummary(c.rows.length, c.tracked, days, disrupted.slice(0, named), disrupted.length)}${warning}`, W.source.shipping), ...(was ? {} : { detail: W.change.shippingNoPrevious }), links: map ? [{ text: W.change.shippingLinks.map, href: map }] : [] };
      // Rows of their own only for what is newly below or disrupted since the previous frozen week's card.
      const K = W.change.shippingRows;
      const fresh = was ? c.rows.filter((r) => !was.has(r.slug) || (was.get(r.slug) === 'below' && r.status === 'disrupted')) : [];
      const rows: ChangeRow[] = [summary, ...fresh.slice(0, K).map((r): ChangeRow => {
        const page = links ? live(`view:chokepoints:${r.slug}`)?.path : undefined;
        const note = noteOf(r.slug);
        return { ...row(c.to, `${W.change.shipping(r.name, r, days)}${note ? `. ${note.short}` : ''}`, W.source.shipping), fresh: true, links: [...(page ? [{ text: W.change.shippingLinks.page, href: page }] : []), ...(map ? [{ text: W.change.shippingLinks.map, href: map }] : [])] };
      })];
      if (fresh.length > K) rows.push({ ...row(c.to, W.change.shippingOverflow(fresh.length - K), W.source.shipping), fresh: true });
      return { rows, quiet: null };
    }
    case 'disaster': {
      const withheld = briefKind('disaster', env);
      const K = W.change.alertRows;
      // A GDACS earthquake alert for an earthquake listed below is that earthquake's row, with the level added.
      const QK = W.change.quakeRows;
      const shownQuakes = c.quakes?.items.slice(0, QK) ?? [];
      const matched = new Set(shownQuakes.flatMap((q) => (q.gdacs ? [q.gdacs.id] : [])));
      const alerts = (c.alerts ?? []).filter((a) => !matched.has(a.id));
      const rows: ChangeRow[] = alerts.slice(0, K).map((a) => {
        const names = a.places.map(nameOf);
        const text = withheld ? W.brief.disaster(a.type, names) : W.feedItem.disaster(a.level, a.type, names);
        return row(a.rose ? changed : a.from, a.rose && !withheld ? `${text} (${W.change.rose(a.level)})` : text, W.source.disaster);
      });
      if (alerts.length > K) rows.push(row(changed, W.change.overflow(alerts.length - K), W.source.disaster));
      // USGS earthquakes; a week frozen before they were kept has none.
      const map = vh(MAPS.disaster);
      for (const q of shownQuakes) {
        const g = q.gdacs;
        rows.push({ ...row(q.time, W.change.quake(q.mag, quakeWhere(q), q.depth, g && W.level(g.level).toLowerCase()), g ? `${W.quakesSource}; ${W.source.disaster}` : W.quakesSource), links: [{ text: W.change.quakeLinks.usgs, href: usgsEvent(q.id) }, ...(g ? [{ text: W.change.quakeLinks.gdacs, href: gdacsReport(g.id) }] : []), ...(map ? [{ text: W.change.quakeLinks.map, href: map }] : [])] });
      }
      if (c.quakes && c.quakes.total > Math.min(QK, c.quakes.items.length)) rows.push(row(c.quakes.src.changed, W.change.quakeOverflow(c.quakes.total - Math.min(QK, c.quakes.items.length)), W.quakesSource));
      if (rows.length) return { rows, quiet: null };
      if (c.quiet) return quiet(W.quietDetail.disasterOld(day(changed)));
      return quiet(W.quietDetail.disasterNone(c.active?.length ?? 0));
    }
    case 'conflict': {
      if (c.quiet) return quiet(W.quietDetail.release(day(changed), month(c.month, true)));
      const top = c.rows?.[0] ? nameOf(c.rows[0].place) : undefined;
      const total = c.total ? new Intl.NumberFormat('en').format(c.total.b) : null;
      if (total === null) return { rows: [], quiet: null };
      return { rows: [row(changed, W.change.conflict(month(c.month, true), total, top), W.source.conflict(c.preliminary), c.preliminary ? ['preliminary'] : [])], quiet: null };
    }
    case 'prices': {
      if (c.quiet) return quiet(W.quietDetail.release(day(changed), month(c.month, true)));
      const moves = (c.rows ?? []).filter((r) => r.month !== null && PRICE_TEXT[r.code]).map((r) => ({ name: PRICE_TEXT[r.code].name, c: r.month! }))
        .filter((m) => Math.abs(m.c) >= 0.005).sort((a, b) => Math.abs(b.c) - Math.abs(a.c))[0] ?? null;
      return { rows: [row(changed, W.change.prices(month(c.month, true), moves), W.source.prices)], quiet: null };
    }
    case 'food': {
      if (c.quiet) return quiet(W.quietDetail.foodOld(day(changed)));
      // Weeks frozen before the earlier copy was kept have no list of new analyses: nothing to say either way.
      if (!c.added) return { rows: [], quiet: null };
      if (!c.added.length) return quiet(W.quietDetail.foodNone);
      const names = [...new Set(c.added.map((a: FoodAnalysis) => `${foodPlace(a)} (${a.system})`))];
      return { rows: [row(changed, W.change.food(first(names), names.length), W.feedSource.food)], quiet: null };
    }
    case 'outage': {
      if (c.quiet) return quiet(W.quietDetail.outageOld(day(changed)));
      if (!c.rows?.length) return quiet(briefKind('outage', env) ? W.quietDetail.outageNoneBrief : W.quietDetail.outageNone);
      const names = [...new Set(c.rows.map((r) => nameOf(r.place)))];
      const latest = c.rows.map((r) => r.start).sort().at(-1)!;
      // IODA's licence is withheld (docs/gate-review.md): its events by name, with no count, as on its card.
      if (briefKind('outage', env)) return { rows: [{ ...row(latest, W.brief.outageNames(first(names)), W.source.outage), ...(names.length > first(names).length ? { detail: W.brief.more.outage } : {}) }], quiet: null };
      return { rows: [row(latest, W.change.outage(first(names), names.length), W.source.outage)], quiet: null };
    }
    case 'sanctions': {
      if (c.quiet) return quiet(W.quietDetail.sanctionsOld(day(changed)));
      if (!c.since) return quiet(W.quietDetail.sanctionsNoBase);
      const moved = (c.lists ?? []).filter((l) => l.added || l.removed);
      if (!moved.length) return quiet(W.quietDetail.sanctionsNone);
      return { rows: moved.map((l) => {
        const r = W.change.listRow(l.list);
        const detail = l.added && l.programmes ? W.sanctionsSplit(l.list, l.programmes, l.otherProgrammes ?? 0, l.types ?? {}) : '';
        return { ...row(changed, W.change.sanctions(r.name, l.added, l.removed), r.source), ...(detail ? { detail: W.sanctionsSplitRow(detail) } : {}) };
      }), quiet: null };
    }
  }
}

/** The order of the "What changed" list, and of the "No new data" line. The cards keep CARD_ORDER. */
export const CHANGE_ORDER = ['disaster', 'food', 'conflict', 'outage', 'shipping', 'space', 'ai', 'sanctions', 'prices', 'datasets'];

/**
 * A week's rows for "What changed" in the page's order, and its "No new data" items: what the page shows and the Telegram
 * digest posts (scripts/week.ts). `previous`: the previous frozen week, for the shipping rows' "New" tags; `env` says what the rows read from the build's data
 * (`Env`): the digest passes a pure one, with no links, so no data snapshot or route registry is loaded. `bySource`
 * is each card's own rows, so the page draws a card only for a source that has some.
 */
export function changesOf(w: WeekData, previous?: WeekData | null, env: Env = PAGE_ENV): { rows: ChangeRow[]; quiet: QuietItem[]; byCard: Map<Card, Summary> } {
  const lastShipping = previous?.cards.find((c): c is ShippingCard => c.kind === 'shipping');
  const byCard = new Map(w.cards.map((c) => [c, summarize(c, lastShipping, env)]));
  const rows = [...byCard.values()].flatMap((x) => x.rows).sort((a, b) => CHANGE_ORDER.indexOf(a.kind) - CHANGE_ORDER.indexOf(b.kind));
  const quiet = CHANGE_ORDER.flatMap((k) => w.cards.filter((c) => c.kind === k)).flatMap((c) => byCard.get(c)!.quiet ?? []);
  return { rows, quiet, byCard };
}
