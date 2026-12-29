// The homepage at / (HomepageOptionC design, spec D19), as the build sees it. Every part links only to live pages and
// every figure comes from the snapshot with its source and period: the tool row (live tools only, in a fixed order),
// the three worked questions, the This week strip (the first of the week's changes), the topics, the prepared questions, the
// countries and rankings (by stated rules), and the trust strip. A part with nothing to show is left out.
import { HOME_TEXT as T, QUESTION_TEXT } from '../i18n/home.en.ts';
import { INDICATOR_TEXT, NAV_TEXT, TRAIL_TEXT } from '../i18n/en.ts';
import { ENERGY_TEXT } from '../i18n/energy.en.ts';
import { HUB_TEXT as H } from '../i18n/hubs.en.ts';
import { SUMMARY } from '../i18n/pages.en.ts';
import { VIEW_TEXT } from '../i18n/views.en.ts';
import { INDICATORS } from '../data/indicators.ts';
import { countryModel } from './country.ts';
import { creditName, data } from './data.ts';
import { dependencies } from './dependence.ts';
import { amountShort, energyPage, isPreliminary } from './energy.ts';
import { explorerMeasures } from './explorer.ts';
import { formatDate, formatValue, formatShare } from './format.ts';
import { topLine } from './hubs.ts';
import { indicatorModel, tagOf } from './indicator.ts';
import { menu } from './menu.ts';
import { listed, mineralPage, nameOf as producerName, shareLabel } from './minerals.ts';
import { place } from './places.ts';
import { countryHref, live, navKey, paths, routes, type Route } from './routes.ts';
import { sourceRows } from './sources.ts';
import { chainOf, liveChains } from './supply-chains.ts';
import { viewPage } from './views.ts';
import { weekPage, type WeekPageModel } from './week.ts';
import type { Status } from './tags.ts';

export interface Link { label: string; href: string }
const nameOf = (id: string) => place(id)?.name ?? id;

// ---- Tool row ----------------------------------------------------------------------------------------------------

/** The hero's tools, in the design's fixed order. */
export const TRAIL = ['atlas', 'explorer', 'dependencies', 'supply-chains', 'blocs-overlap', 'this-week'] as const;

export interface TrailTool { id: string; href: string; name: string; desc: string }

/** The tool row: the live tools only, in TRAIL's order; a tool that is not live is left out, never shown as coming.
 *  `liveRoute` is the route registry's, replaceable in tests; `goods` counts Supply chains' live flows of goods. */
export function toolRow(liveRoute: (key: string) => { path: string } | undefined = live, goods = () => liveChains().filter((k) => k !== 'refugees').length): TrailTool[] {
  return TRAIL.flatMap((id) => {
    const r = liveRoute(navKey(id));
    if (!r) return [];
    const [name, line] = TRAIL_TEXT.tools[id];
    const n = id === 'supply-chains' ? goods() : 0;
    return [{ id, href: r.path, name, desc: n ? TRAIL_TEXT.goods(n) : line }];
  });
}

// ---- Worked questions --------------------------------------------------------------------------------------------

export interface QCard {
  q: string;
  href: string;
  go: string;
  measure: string;
  /** Ranked bars, the widths against the largest. */
  bars?: { name: string; value: string; width: number }[];
  /** A sentence under the bars stating the lead figure and its period. */
  lead?: string;
  /** A dependence bar: the main supplier's share of imports, and the net imports' share of use. */
  dep?: { num: string; lead: string; segments: { cls: 'a' | 'c'; width: number; label: string }[]; note: string; label: string };
  source: string;
  parts: string[];
  status?: Status;
}

function rareEarths(): QCard | null {
  const p = mineralPage('rare-earths');
  const r = live('view:minerals:rare-earths');
  const top = p ? listed(p.latest).slice(0, 3) : [];
  if (!p || !r || !top.length) return null;
  const max = top[0].share!;
  return {
    q: T.rareEarths.q(p.name), href: r.path, go: T.rareEarths.go(p.name), measure: T.rareEarths.measure,
    bars: top.map((x) => ({ name: producerName(x), value: shareLabel(x), width: (x.share! / max) * 100 })),
    source: 'USGS', parts: [String(p.latest.year)], ...(p.latest.estimated ? { status: 'estimate' as const } : {}),
  };
}

/** The largest net oil exporters, from the same page data as /oil/trade (its latest year; the three largest, output minus
 *  use, in its unit), with that page's source and the Preliminary tag it gives EIA's latest year. Linked to the page. */
export function oilCard(): QCard | null {
  const p = energyPage('oil-trade');
  const r = live('view:oil:trade');
  const top = p ? p.byYear[p.year].rows.filter((x) => x.value > 0).slice(0, 3) : [];
  if (!p || !r || top.length < 3) return null;
  const max = top[0].value;
  return {
    q: T.oil.q, href: r.path, go: T.oil.go, measure: T.oil.measure,
    bars: top.map((x) => ({ name: nameOf(x.id), value: amountShort('oil', 'trade', x.value), width: (x.value / max) * 100 })),
    source: ENERGY_TEXT.source, parts: [String(p.year)], ...(isPreliminary(p, p.year) ? { status: 'preliminary' as const } : {}),
  };
}

/** The design's question, Hungary's gas, from the same row as the Dependencies tool: the main supplier's share of
 *  imports (UN Comtrade) and net imports against use (EIA), each with its own year. Never multiplied together. */
export function gasCard(id = 'HUN'): QCard | null {
  const r = live('tool:dependencies');
  const row = dependencies(id).find((d) => d.resource === 'gas');
  const imports = liveChains().includes('gas') ? chainOf('gas').period : null;
  if (!r || !row || row.state !== 'ok' || !row.top || row.coverage?.band !== 'full' || row.reliance === undefined || row.reliance <= 0 || row.year === undefined || !imports) return null;
  const country = nameOf(id);
  const supplier = nameOf(row.top.id);
  const share = formatShare(row.top.share);
  const net = formatShare(Math.min(1, row.reliance));
  // The supplier's share is from the trade flows, in their own period; the use figure is EIA's, with its own tag.
  const flowYear = row.partnersFrom?.period ?? imports;
  return {
    q: T.gas.q(country, supplier), href: `${r.path}?sort=gas&find=${encodeURIComponent(country)}#grid`, go: T.gas.go, measure: T.gas.measure,
    dep: {
      num: share, lead: T.gas.lead(country, supplier, flowYear), note: T.gas.net(country, net, row.year, !!row.preliminary),
      label: T.gas.label(country, supplier, share, flowYear, net, row.year, !!row.preliminary),
      segments: [
        { cls: 'a', width: row.top.share * 100, label: `${supplier} ${share}` },
        { cls: 'c', width: (1 - row.top.share) * 100, label: `${T.gas.others} ${formatShare(1 - row.top.share)}` },
      ],
    },
    source: T.gas.source, parts: T.gas.parts(flowYear, row.year), ...(row.preliminary ? { status: 'preliminary' as const } : {}),
  };
}

export const questionCards = (): QCard[] => [rareEarths(), oilCard(), gasCard()].filter((c): c is QCard => !!c);

// ---- This week strip ---------------------------------------------------------------------------------------------

/** The strip shows at most this many of the page's "What changed" rows. */
export const WEEK_STRIP_ROWS = 3;

export interface WeekStripRow { kind: string; label: string; text: string; source: string; date: string; datetime: string; href: string }
export interface WeekStrip { range: string; href: string; rows: WeekStripRow[]; /** All the page's rows, of which `rows` are the first few. */ total: number }

/** Which rows the strip shows, by their place in the page's list: the first row of each kind, in the page's order, for at most
 *  WEEK_STRIP_ROWS kinds; with fewer kinds than that, the next rows of the list fill the rest. Still in the page's order. */
export function stripPicks(kinds: string[], max = WEEK_STRIP_ROWS): number[] {
  const first = kinds.flatMap((k, i) => (kinds.indexOf(k) === i ? [i] : [])).slice(0, max);
  const fill = kinds.flatMap((_, i) => (first.includes(i) ? [] : [i])).slice(0, Math.max(0, max - first.length));
  return [...first, ...fill].sort((a, b) => a - b);
}

/** The strip's rows from /this-week's "What changed" list, as the page words them (a withheld source as the page gives it),
 *  each linking to its card on the page (or to the page the row names); with no rows the strip says so. Nothing when
 *  /this-week is not live. `page` and `liveRoute` are the week model's and the route registry's, replaceable in tests. */
export function weekStrip(page: () => Pick<WeekPageModel, 'rangeText' | 'changes'> | null = weekPage, liveRoute: (key: string) => { path: string } | undefined = live): WeekStrip | null {
  const r = liveRoute('week');
  const m = r ? page() : null;
  if (!m || !r) return null;
  const rows = stripPicks(m.changes.map((c) => c.kind)).map((i) => m.changes[i]).map((c): WeekStripRow => ({
    kind: c.kind, label: c.label, text: c.text, source: c.source, date: c.date, datetime: c.datetime, href: c.href ?? (c.anchor ? `${r.path}#${c.anchor}` : r.path),
  }));
  return { range: m.rangeText, href: r.path, rows, total: m.changes.length };
}

// ---- Topics and questions ----------------------------------------------------------------------------------------

export interface Topic { id: string; name: string; href?: string; line: string; views: Link[] }

/** One card per hub with a live view, in the menu's order, listing its live views. */
export const topics = (): Topic[] => menu().hubs.map((h) => ({
  id: h.id, name: NAV_TEXT.hubs[h.id], href: h.href, line: T.topic[h.id] ?? '', views: h.views.map((v) => ({ label: NAV_TEXT.views[v.id][0], href: v.path })),
}));

/** The prepared questions, in order: each opens a view or a tool set up to answer it. */
const QUESTIONS: { id: string; href: () => string | undefined; /** The small text, where it holds a period from the data. */ to?: () => string | undefined }[] = [
  { id: 'richer', href: () => (['gdppc', 'co2pc', 'population'].every((m) => explorerMeasures().includes(m)) ? withQuery(live('tool:explorer:scatter'), 'x=gdppc&y=co2pc&size=population') : undefined) },
  { id: 'conflict', href: () => live('view:conflict:events')?.path },
  { id: 'wheat', href: () => withQuery(live('tool:dependencies'), 'sort=wheat') },
  { id: 'chinese-lending', href: () => live('view:chinese-lending:lendall')?.path, to: () => { const y = viewPage('lendall')?.year; return y ? `${QUESTION_TEXT['chinese-lending'][1]} · ${VIEW_TEXT['chinese-lending'].layers.lendall.period?.(y)}` : undefined; } },
  { id: 'china-oil', href: () => withQuery(live('tool:supply-chains:oil'), 'country=CHN') },
  { id: 'overlap', href: () => withQuery(live('tool:blocs-overlap'), 'blocs=brics,g20&a=brics&b=g20') },
  { id: 'lithium', href: () => live('view:minerals:lithium')?.path },
  { id: 'arms', href: () => live('view:arms:armsexp5')?.path },
];
const withQuery = (r: Route | undefined, q: string) => (r ? `${r.path}?${q}` : undefined);

export const questions = (): (Link & { to: string })[] => QUESTIONS.flatMap((q) => {
  const href = q.href();
  return href ? [{ label: QUESTION_TEXT[q.id][0], to: q.to?.() ?? QUESTION_TEXT[q.id][1], href }] : [];
}).slice(0, 6);

// ---- Countries and rankings --------------------------------------------------------------------------------------

export interface Card extends Link {
  /** The first sentence of its page's template summary. */
  what: string;
  /** Whether that sentence has a USGS year that is an estimate. */
  estimated: boolean;
}

export interface Places {
  /** The largest economies by GDP in the common year (a stated rule, not popularity): three cards, then the next
   *  six as links, under one line naming the rule, its year and its source. */
  gdp: { year: number; source: string; cards: Card[]; links: Link[] } | null;
  /** /countries' Compare section, when a Compare page is live. */
  compareHref: string | null;
  rankings: (Link & { top: string })[];
}

const RANKINGS = ['milusd', 'co2pc', 'refin'];

/** A country card's fact: the first sentence of the country page's template summary (src/lib/country.ts), with its
 *  source and year in it. With mineral shares that sentence is always the USGS one, for the lead mineral's year, so
 *  its Estimate tag follows that mineral, as on the minerals pages; none when the sentence already says so in words
 *  ("(USGS, 2025, estimated)"). */
export function countryFact(id: string): { fact: string | null; estimated: boolean } {
  const m = countryModel(id);
  const fact = m?.summary[0] ?? null;
  const top = m?.minerals.slice(0, 3) ?? [];
  const lead = top.find((x) => x.measure === 'mine') ?? top[0];
  const says = Boolean(fact?.endsWith(`, ${SUMMARY.estimated}).`));
  return { fact, estimated: Boolean(fact && lead?.estimated && !says) };
}

export function places(): Places {
  const gdp = indicatorModel('gdp');
  const byGdp = gdp ? gdp.common.flatMap((r) => { const href = countryHref(r.id); return href ? [{ id: r.id, label: nameOf(r.id), href }] : []; }) : [];
  const cards: Card[] = byGdp.slice(0, 3).map((c) => {
    const f = countryFact(c.id);
    return { label: c.label, href: c.href, what: f.fact ?? T.countryWhat, estimated: f.estimated };
  });
  const links = byGdp.slice(3, 9).map(({ label, href }) => ({ label, href }));
  const compareHref = routes().some((r) => r.kind === 'compare' && r.live) ? `${paths.countries()}#compare` : null;
  const rankings = RANKINGS.flatMap((id) => {
    const r = live(`indicator:${id}`);
    const m = r ? indicatorModel(id) : null;
    if (!r || !m || m.common.length < 3) return [];
    const t = INDICATOR_TEXT[id];
    return [{ label: H.ranking(t.label, t.rate), href: r.path, top: H.inYear(m.year, topLine(m.common, (v) => formatValue(v, INDICATORS[id].format), (x) => tagOf(m, x.id, x.year))) }];
  });
  return { gdp: gdp && cards.length ? { year: gdp.year, source: creditName(INDICATORS.gdp.source as string), cards, links } : null, compareHref, rankings };
}

// ---- Countries -------------------------------------------------------------------------------------------------

/** The Countries section's finder: every country and territory page, the territories marked. Site search
 *  (the hero's box) finds everything else. */
export function countryOptions(): { name: string; note?: string; href: string }[] {
  return routes().filter((r) => r.live && r.kind === 'country').map((r) => {
    const p = place(r.id)!;
    const note = p.kind === 'territory' ? T.kind.territory : undefined;
    return { name: p.name, ...(note ? { note } : {}), href: r.path };
  });
}

// ---- Trust strip -------------------------------------------------------------------------------------------------

/** The Sources page's count, and when the snapshot was made. */
export function trust() {
  const made = data().snapshot.created;
  return { sources: sourceRows().length, when: `${formatDate(made)}, ${made.slice(11, 16)} UTC`, sourcesHref: paths.page('sources'), methodHref: live('page:methodology')?.path };
}
