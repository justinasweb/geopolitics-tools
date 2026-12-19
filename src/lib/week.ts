// This week (/this-week) and its archive (/this-week/{yyyy}-{ww}), as the build sees them.
//
// The live page is worked out from the build's snapshot for the current ISO week, Monday to the snapshot's day (./week/model.ts).
// Closed ISO weeks are frozen by the data run when the week closes (pipeline/lib/weeks.ts) and kept in R2 next to the
// snapshots (gt-snapshots/weeks/); pipeline/pull.ts brings them to data/raw/weeks/, with the sanctions lists as they
// stood on the week's Monday, with GDACS's alerts (data/raw/weeks/baseline/). An archived week is read as frozen and
// never worked out again, so a source revising its data later does not change it.
//
// The AI summary ("The week in brief") is optional: the text week:{id} of the drafting pipeline
// (src/data/ai/texts/weeks/{id}.json, docs/ai-drafting.md), shown once the editor approved it on Telegram
// (docs/telegram.md). A skipped week, one whose draft failed the check twice, or a run without an API key has none,
// and the page shows the cards only, with no empty box and no notice.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rawDir } from '../adapters/core.ts';
import { creditName, data, isWithheld } from './data.ts';
import { publishedText } from './ai/texts.ts';
import { place } from './places.ts';
import { viewHref, paths } from './routes.ts';
import { QUAKE_MIN, computeWeek, alertCount, phase5Count, phase5Partial, hasFigures, hasQuakes, feedOrder, CARD_ORDER, CARD_SOURCES, type AlertItem, type Card, type CardKind, type DisasterCard, type FeedItem, type FoodAnalysis, type OutageCard, type ShippingCard, type WeekData } from './week/model.ts';
import { isWeekId, lastClosedWeek, prevWeek, rollingWeek, weekId, weekNumber, weekRange } from './week/period.ts';
import { WEEK_TEXT as W, PRICE_TEXT, day, month, months, pct, range } from '../i18n/week.en.ts';
import { monthSpan } from './hunger.ts';
import { CHOKEPOINT_NOTES } from '../data/chokepoint-notes.ts';
import { anchorOf, foodPlace, MAPS, nameOf, gdacsReport, quakeWhere, summarize, usgsEvent, type ChangeRow, type QuietItem } from './week-changes.ts';
import { HUNGER_TEXT } from '../i18n/hunger.en.ts';
import { inSentence, possessive } from '../i18n/pages.en.ts';
import { formatValue } from './format.ts';
import type { Status } from './tags.ts';

const weeksDir = () => join(process.env.GT_DATA_DIR ?? join(process.cwd(), 'data/raw'), 'weeks');
const readJson = <T>(p: string): T | null => (existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : null);

const snapshotSources = () => Object.fromEntries(Object.entries(data().snapshot.sources).map(([k, s]) => [k, { fetched: s.fetched, changed: s.changed, dataTo: s.dataTo }]));

let liveCache: WeekData | null | undefined;
/** The live page's period: the last 7 days, to the snapshot's day. Null when no source on the page is in the snapshot. */
export function liveWeek(): WeekData | null {
  if (liveCache !== undefined) return liveCache;
  const d = data();
  const period = rollingWeek(d.snapshot.created.slice(0, 10));
  const b = d.sample ? null : readJson<{ date: string }>(join(weeksDir(), 'baseline.json'));
  // Only the copy from the period's first day: any other would make the sanctions and alert counts cover another range.
  const baseline = b && b.date === period.from ? { date: b.date, raw: rawDir(join(weeksDir(), 'baseline')) } : null;
  // The full snapshot: a card whose source's licence is withheld still names its events (briefView).
  const w = computeWeek({ raw: d.full, period, sources: snapshotSources(), baseline, made: d.snapshot.created });
  return (liveCache = w.cards.length ? w : null);
}

let archiveCache: Map<string, WeekData> | undefined;
/**
 * Every frozen week, newest first. A sample build has no frozen weeks, so it works out the week before the sample
 * date from the sample files instead, to show the archive page (never deployed).
 */
export function archivedWeeks(): Map<string, WeekData> {
  if (archiveCache) return archiveCache;
  const out = new Map<string, WeekData>();
  const d = data();
  if (d.sample) {
    const id = lastClosedWeek(d.snapshot.created);
    const period = weekRange(id);
    const w = computeWeek({ raw: d.raw, period, sources: snapshotSources(), baseline: null, made: d.snapshot.created, week: id, feedFrom: period.from });
    if (w.cards.length) out.set(id, w);
  } else if (existsSync(weeksDir())) {
    for (const f of readdirSync(weeksDir()).sort().reverse()) {
      const id = f.replace(/\.json$/, '');
      if (!isWeekId(id)) continue;
      const w = readJson<WeekData>(join(weeksDir(), f));
      if (w?.v === 1 && w.cards.length) out.set(id, w);
    }
  }
  return (archiveCache = out);
}

/** An archived week holds real cards once one of its cards has figures (quiet cards alone do not count). */
export const weekIndexed = (w: WeekData) => w.cards.some((c) => hasFigures(c) || hasQuakes(c));

export interface Summary { text: string; approved: string }
/** The editor's approved summary for a week, if there is one: an approved AI draft whose facts are unchanged. */
export function weekSummary(id: string): Summary | null {
  if (data().sample) return null;
  const t = publishedText(`week:${id}`);
  return t && t.ai && t.approvedOn ? { text: t.text, approved: t.approvedOn } : null;
}

// ---- What the page shows ---------------------------------------------------------------------------------------

/** The order of the "What changed" list. */
const CHANGE_ORDER = ['disaster', 'food', 'conflict', 'outage', 'shipping', 'space', 'ai', 'sanctions', 'prices', 'datasets'];
const HOURLY = new Set(['disaster', 'outage']);
/** "21 Oct" or, for hourly sources, "21 Oct, 06:00 UTC". */
const updatedText = (kind: string, fetched: string) => W.updated(day(fetched), HOURLY.has(kind) ? fetched.slice(11, 16) : undefined);

/** Each kind's shape glyph and categorical colour (the design's), so a kind never relies on colour alone. */
export const GLYPHS: Record<string, { cat: number; svg: string }> = {
  datasets: { cat: 8, svg: '<path d="M1 3h10M1 6h10M1 9h10" fill="none" stroke="currentColor" stroke-width="2"/>' },
  ai: { cat: 7, svg: '<path d="M1 1h4v4H1zM7 1h4v4H7zM1 7h4v4H1zM7 7h4v4H7z"/>' },
  space: { cat: 7, svg: '<path d="M6 .8l1.5 3.5 3.7.3-2.8 2.4.9 3.7L6 8.8 2.7 10.7l.9-3.7L.8 4.6l3.7-.3z"/>' },
  shipping: { cat: 1, svg: '<path d="M6 .8 11.2 6 6 11.2.8 6z"/>' },
  disaster: { cat: 4, svg: '<path d="M6 1.2 11.2 10.6H.8z"/>' },
  quake: { cat: 4, svg: '<path d="M6 1.2 11.2 10.6H.8z"/>' },
  conflict: { cat: 3, svg: '<circle cx="6" cy="6" r="5"/>' },
  prices: { cat: 8, svg: '<path d="M1 9.5 4.3 5.6 7 7.8 11 2.6" fill="none" stroke="currentColor" stroke-width="2"/>' },
  food: { cat: 2, svg: '<path d="M6 .8l4.7 2.6v5.2L6 11.2 1.3 8.6V3.4z"/>' },
  outage: { cat: 5, svg: '<rect x="1.4" y="1.4" width="9.2" height="9.2"/>' },
  sanctions: { cat: 6, svg: '<path d="M1 2.2h10M1 6h10M1 9.8h6.5" fill="none" stroke="currentColor" stroke-width="2.2"/>' },
};

export interface AlertRow {
  level: 'red' | 'orange';
  levelText: string;
  /** The kind ("Tropical cyclone") and the first countries; the rest fold behind `more`. */
  what: string;
  places: string[];
  more: { text: string; label: string; places: string } | null;
  date: string;
  /** "Rose to red this week", for an earlier alert counted because it rose. */
  note?: string;
}
export interface PairRow { name: string; a: number; b: number; aw: number; bw: number; value: string; change: string }
export interface TableRow { head: string; sub?: string; cells: { text: string; num?: boolean; dir?: 'up' | 'down' | 'flat' }[] }
export type Body =
  | { type: 'alerts'; quakes?: { label: string; items: { text: string; date: string; datetime: string; href: string }[]; more?: string }; rows: AlertRow[]; empty?: string; active: AlertRow[]; activeSummary: string; activeNote: string; activeMore?: string; notes: string[] }
  | { type: 'pair'; label: string; rows: PairRow[]; keyA: string; keyB: string; key: string; notes: string[] }
  | { type: 'ref'; label: string; rows: { name: string; width: number; value: string; note?: string }[]; notes: string[] }
  | { type: 'table'; cols: { text: string; num?: boolean }[]; rows: TableRow[]; notes: string[] }
  | { type: 'notes'; notes: string[] }
  | { type: 'links'; items: { text: string; date: string; datetime: string; href: string }[]; empty?: string; notes: string[] };

export interface CardView {
  kind: string;
  label: string;
  headline: string;
  wide: boolean;
  /** The anchor the "What changed" rows link to. */
  id: string;
  body?: Body;
  source: string;
  period: string;
  updated: string;
  tags: Status[];
  href?: string;
  go?: string;
}

/** "+17%", "−7%", "0%": the conflict pairs' change, in whole percent as the design shows it. */
const wholeChange = (c: number) => { const v = Math.round(c * 100); return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}%`; };
/** An alert's row: the kind, the first countries, and the rest behind a "+ 11 more" disclosure. */
function alertRow(a: AlertItem, date: string, span: string): AlertRow {
  const names = a.places.map(nameOf);
  const k = W.placesShown;
  const rest = names.length > k ? names.slice(k) : [];
  return {
    level: a.level, levelText: W.level(a.level), what: W.hazard(a.type), places: rest.length ? names.slice(0, k) : names,
    more: rest.length ? { text: W.morePlaces(rest.length), label: W.morePlacesLabel(rest.length), places: rest.join(', ') } : null,
    date, ...(a.rose ? { note: W.rose(a.level, span) } : {}),
  };
}
const dirOf = (c: number | null): 'up' | 'down' | 'flat' | undefined => (c === null ? undefined : c > 0.0005 ? 'up' : c < -0.0005 ? 'down' : 'flat');
const fmt = (v: number) => new Intl.NumberFormat('en', { maximumFractionDigits: v >= 100 ? 0 : v >= 10 ? 1 : 2 }).format(v);

/** A kind whose source's licence is withheld (src/data/licences.ts): its card names the events and links to the source,
 *  with no counts, levels, lengths or tables, and its items stay out of the feed and the counts. */
export const briefKind = (kind: string) => (CARD_SOURCES[kind as CardKind] ?? []).some(isWithheld);
/** At most this many events on a brief card. */
const BRIEF_ITEMS = 7;
/** IODA's page for one country. */
const iodaCountry = (id: string) => {
  const c = place(id)?.iso2;
  return c ? `https://ioda.inetintel.cc.gatech.edu/country/${c}` : 'https://ioda.inetintel.cc.gatech.edu/';
};

function briefView(c: DisasterCard | OutageCard, base: Pick<CardView, 'kind' | 'id' | 'label' | 'wide' | 'updated' | 'tags' | 'href' | 'go'>, span: string, period: string): CardView {
  const B = W.brief;
  const source = c.kind === 'disaster' ? W.source.disaster : W.source.outage;
  // Its map view is not built while the source is withheld; the family's other views are not this card's map.
  base = { ...base, href: undefined };
  const items = c.kind === 'disaster'
    ? c.alerts.map((a) => ({ text: B.disaster(a.type, a.places.map(nameOf)), date: day(a.from), datetime: a.from.slice(0, 10), href: gdacsReport(a.id) }))
    : c.rows.map((r) => ({ text: B.outage(nameOf(r.place)), date: day(r.start), datetime: r.start.slice(0, 10), href: iodaCountry(r.place) }));
  return {
    ...base, headline: B.head[c.kind], source, period,
    body: {
      type: 'links', items: items.slice(0, BRIEF_ITEMS),
      ...(items.length ? {} : { empty: c.kind === 'disaster' ? W.alertsNone(span) : W.outagesNone(span) }),
      notes: [items.length > BRIEF_ITEMS ? B.more[c.kind] : '', B.note[c.kind]].filter(Boolean),
    },
  };
}

function cardView(c: Card, w: WeekData): CardView {
  const p = w.period;
  const span = w.week ? W.span.week : W.span.live;
  const periodText = range(p.from, p.to);
  const base = {
    kind: c.kind, id: anchorOf(c.kind), label: W.kind[c.kind], wide: c.kind === 'sanctions', updated: updatedText(c.kind, c.src.fetched), tags: [] as Status[],
    href: MAPS[c.kind] ? viewHref(MAPS[c.kind]) : undefined, go: W.go[c.kind],
  };
  if ((c.kind === 'disaster' || c.kind === 'outage') && briefKind(c.kind)) return briefView(c, base, span, periodText);
  switch (c.kind) {
    case 'datasets': throw new Error('New data is a row in What changed, with no card');
    case 'ai': {
      return {
        ...base, headline: W.aiHead(c.total, c.basis === 'added'), source: W.source.ai, period: periodText,
        body: {
          type: 'table', cols: [{ text: W.aiCols.model }, { text: W.aiCols.org }, { text: W.aiCols.country }, { text: W.aiCols.date, num: true }],
          rows: c.items.map((m) => ({ head: m.name, cells: [{ text: m.org }, { text: m.places.map(nameOf).join(', ') }, { text: day(m.date), num: true }] })),
          notes: [...(c.total > c.items.length ? [W.aiMore(c.total - c.items.length)] : []), W.aiNote(day(c.asOf, { year: true }), day(c.src.fetched, { year: true }), c.basis === 'added' && c.since ? { since: day(c.since, { year: true }), dates: range(c.first, c.last, { year: true }) } : null)],
        },
      };
    }
    case 'space': {
      return {
        ...base, headline: W.spaceHead(c.payloads, c.launches, c.basis === 'added'), source: W.source.space, period: periodText,
        body: {
          type: 'table', cols: [{ text: W.spaceCols.owner }, { text: W.spaceCols.payloads, num: true }],
          rows: [...c.owners.map((o) => ({ head: o.place ? nameOf(o.place) : W.spaceOwner(o.code), cells: [{ text: String(o.n), num: true }] })), ...(c.others ? [{ head: W.spaceOther, cells: [{ text: String(c.others), num: true }] }] : [])],
          notes: [W.spaceNote(day(c.asOf, { year: true }), day(c.src.fetched, { year: true }), c.basis === 'added' && c.since ? { since: day(c.since, { year: true }), dates: range(c.first, c.last, { year: true }) } : null)],
        },
      };
    }
    case 'shipping': {
      const days = W.shippingDays(c.from, c.to);
      const few = (r: (typeof c.rows)[number]) => r.avg7 < 1 && r.days === 7;
      return {
        ...base, headline: W.shippingHead(c.rows.length, c.tracked), source: W.source.shipping, period: days,
        body: {
          type: 'table', cols: [{ text: W.shippingCols.name }, { text: W.shippingCols.change, num: true }, { text: W.shippingCols.now, num: true }, { text: W.shippingCols.usual, num: true }],
          rows: c.rows.map((r) => ({
            head: r.name, ...noteSub(r.slug),
            cells: [{ text: W.shippingChange(r.change), num: true }, { text: W.shippingCrossings(r.avg7, r.total, few(r)), num: true }, { text: W.shippingUsual(r.usual, few(r)), num: true }],
          })),
          notes: [W.shippingNote(days, day(c.src.fetched, { year: true }))],
        },
      };
    }
    case 'disaster': {
      const red = c.alerts.filter((a) => a.level === 'red').length;
      const shown = c.alerts.slice(0, 7);
      const active = c.active ?? [];
      const activeShown = active.slice(0, 5);
      const qk = c.quakes;
      const qHead = qk ? W.quakesHead(qk.total, qk.minMag) : '';
      return {
        ...base, headline: !qk ? W.alertsHead(c.alerts.length, red) : c.alerts.length ? `${W.alertsHead(c.alerts.length, red)}; ${qHead}` : qHead[0].toUpperCase() + qHead.slice(1),
        source: qk ? `${W.source.disaster}; ${W.quakesSource}` : W.source.disaster, period: periodText,
        body: {
          type: 'alerts',
          ...(qk ? { quakes: {
            label: W.quakesLabel(qk.minMag),
            items: qk.items.map((q) => ({ text: W.quakeItem(q.mag, quakeWhere(q), q.depth, q.gdacs && W.level(q.gdacs.level).toLowerCase()), date: `${day(q.time)}, ${q.time.slice(11, 16)} UTC`, datetime: q.time.slice(0, 10), href: usgsEvent(q.id) })),
            ...(qk.total > qk.items.length ? { more: W.quakesMore(qk.total - qk.items.length) } : {}),
          } } : {}),
          rows: shown.map((a) => alertRow(a, day(a.from), span)),
          active: activeShown.map((a) => alertRow(a, W.sinceDay(day(a.from)), span)),
          activeSummary: W.activeSummary(active.filter((a) => a.level === 'red').length, active.filter((a) => a.level === 'orange').length, span), activeNote: W.activeNote(span),
          ...(c.alerts.length ? {} : { empty: W.alertsNone(span) }),
          notes: [qk ? W.quakesRule(span, qk.minMag, qk.minMag < QUAKE_MIN, day(qk.src.fetched, { year: true })) : '', c.alerts.length > shown.length ? W.alertsMore(c.alerts.length - shown.length) : '', c.compared === false ? (w.week ? W.alertsRuleNewPast(span) : W.alertsRuleNew(span)) : W.alertsRule(span)].filter(Boolean),
          ...(active.length > activeShown.length ? { activeMore: W.activeMore(active.length - activeShown.length) } : {}),
        },
      };
    }
    case 'conflict': {
      const top = Math.max(1, ...c.rows.flatMap((r) => [r.a, r.b]));
      const [ma, mb] = [month(c.prev, true).split(' ')[0], month(c.month, true).split(' ')[0]];
      const ups = c.rows.slice(1).filter((r) => r.b > r.a).slice(0, 2).map((r) => nameOf(r.place));
      return {
        ...base, tags: c.preliminary ? ['preliminary'] : [],
        headline: c.rows.length ? W.conflictHead(nameOf(c.rows[0].place), ups, ma, month(c.month, true)) : W.conflictNone(month(c.month, true)),
        source: W.source.conflict(c.preliminary), period: months(c.prev, c.month),
        body: {
          type: 'pair', label: W.conflictLabel(month(c.prev, true), month(c.month, true)),
          rows: c.rows.map((r) => ({
            name: nameOf(r.place), a: r.a, b: r.b, aw: (100 * r.a) / top, bw: (100 * r.b) / top,
            value: new Intl.NumberFormat('en').format(r.b), change: r.a ? wholeChange(r.b / r.a - 1) : '',
          })),
          keyA: ma, keyB: mb, key: W.conflictKey(mb, ma),
          notes: [W.conflictCaption(new Intl.NumberFormat('en').format(c.total.b), month(c.month, true), c.preliminary)],
        },
      };
    }
    case 'prices': {
      const moves = c.rows.filter((r) => r.month !== null).map((r) => ({ name: PRICE_TEXT[r.code].name, c: r.month! }));
      const up = moves.filter((m) => m.c > 0.005).sort((a, b) => b.c - a.c)[0] ?? null;
      const down = moves.filter((m) => m.c < -0.005).sort((a, b) => a.c - b.c)[0] ?? null;
      const cell = (x: number | null) => (x === null ? { text: '–', num: true } : { text: pct(x), num: true, dir: dirOf(x) });
      return {
        ...base, headline: W.pricesHead(up, down, month(c.month, true)), source: W.source.prices, period: W.monthly(month(c.month)),
        body: {
          type: 'table',
          cols: [{ text: W.pricesCols.name }, { text: month(c.month), num: true }, { text: W.pricesCols.month, num: true }, { text: W.pricesCols.year, num: true }],
          rows: c.rows.map((r) => ({ head: PRICE_TEXT[r.code].name, sub: PRICE_TEXT[r.code].unit, cells: [{ text: fmt(r.value), num: true }, cell(r.month), cell(r.year)] })),
          notes: [W.pricesCaption],
        },
      };
    }
    case 'food': {
      const inForce = W.inForce(day(c.day, { year: true }));
      const top = Math.max(1, ...c.rows.map((r) => r.people));
      const added = c.added ?? [];
      return {
        ...base, headline: W.foodHead(c.phase5), source: creditName('ipc'), period: inForce,
        body: c.rows.length ? {
          type: 'ref', label: W.foodLabel,
          rows: c.rows.map((r) => ({
            name: foodPlace(r), width: (100 * r.people) / top, value: new Intl.NumberFormat('en').format(r.people),
            // The analysis behind the count: "Oct 2026 – Jan 2027 projection" (weeks frozen before 25 Nov 2026: its months).
            note: [r.period ? HUNGER_TEXT.rowPeriod(r.period, monthSpan(r.from, r.to)) : monthSpan(r.from, r.to), r.analysed ? HUNGER_TEXT.ofAnalysedShort(formatValue(r.analysed, { kind: 'count' })) : ''].filter(Boolean).join(', '),
          })),
          notes: [
            W.foodCaption(day(c.day, { year: true })),
            ...c.rows.filter((r) => r.analysed).map((r) => W.foodPartial(possessive(inSentence(nameOf(r.place), true)), formatValue(r.analysed!, { kind: 'count' }), formatValue(r.population!, { kind: 'count' }))),
            c.added ? (added.length ? W.foodNew(span, added.map(foodItem)) : W.foodNoneNew(span)) : ''].filter(Boolean),
        } : { type: 'notes', notes: [W.foodNone(day(c.day, { year: true })), c.added ? (added.length ? W.foodNew(span, added.map(foodItem)) : W.foodNoneNew(span)) : ''].filter(Boolean) },
      };
    }
    case 'outage': {
      return {
        ...base, headline: W.outagesHead(c.rows.length), source: W.source.outage, period: periodText,
        body: c.rows.length ? {
          type: 'table', cols: [{ text: W.outagesCols.place }, { text: W.outagesCols.began }, { text: W.outagesCols.length, num: true }],
          rows: c.rows.map((r) => ({ head: nameOf(r.place), cells: [{ text: `${day(r.start)}, ${r.start.slice(11, 16)} UTC` }, { text: W.hours(r.hours), num: true }] })),
          notes: [W.outagesNote],
        } : { type: 'notes', notes: [W.outagesNone(span), W.outagesNote] },
      };
    }
    case 'sanctions': {
      // A list that did not move is named in the headline ("EU lists unchanged") and left out of the table.
      return {
        ...base, headline: W.sanctionsHead(c.lists.map((l) => ({ name: W.list(l.list).short, added: l.added, removed: l.removed }))), source: W.source.sanctions,
        period: periodText,
        body: {
          type: 'table', cols: [{ text: W.sanctionsCols.list }, { text: W.sanctionsCols.added, num: true }, { text: W.sanctionsCols.removed, num: true }],
          rows: c.lists.filter((l) => l.added || l.removed).map((l) => ({ head: W.list(l.list).name, sub: W.list(l.list).sub, cells: [{ text: String(l.added), num: true }, { text: String(l.removed), num: true }] })),
          notes: [...c.lists.filter((l) => l.added && l.programmes).map((l) => W.sanctionsSplitNote(W.list(l.list).name, W.sanctionsSplit(l.list, l.programmes!, l.otherProgrammes ?? 0, l.types ?? {}))), c.places.length ? W.sanctionsPlaces(c.places.map((x) => `${nameOf(x.place)} (${x.n})`)) : '', W.sanctionsEntry].filter(Boolean),
        },
      };
    }
  }
}

/** A chokepoint's source warning under its name, where PortWatch gives one. */
const noteSub = (slug: string) => {
  const note = CHOKEPOINT_NOTES.find((n) => n.slug === slug);
  return note ? { sub: note.short } : {};
};

/** A new analysis in a sentence: "Haiti (IPC, Sep 2026 – Feb 2027)". */
/** A new analysis in the card's list: "Sudan (IPC projection for Oct 2026 – Jan 2027)"; weeks frozen before 25 Nov 2026
 *  give no kind: "Sudan (IPC, Oct 2026 – Jan 2027)". */
const foodItem = (a: FoodAnalysis) => (a.period
  ? `${foodPlace(a)} (${HUNGER_TEXT.label(a.system, a.period, monthSpan(a.from, a.to))})`
  : W.foodItem(foodPlace(a), a.system, monthSpan(a.from, a.to)));

export interface FeedView { kind: string; label: string; date: string; datetime: string; time?: string; text: string; href?: string; source: string }

function feedView(f: FeedItem): FeedView {
  const common = { kind: f.kind, label: W.kind[f.kind], date: day(f.date), datetime: f.date, time: 'time' in f && f.time ? `${f.time} UTC` : undefined, source: W.feedSource[f.kind] };
  switch (f.kind) {
    case 'disaster': return { ...common, text: W.feedItem.disaster(f.level, f.type, f.places.map(nameOf)), href: viewHref('disasters') };
    case 'outage': return { ...common, text: W.feedItem.outage(nameOf(f.place), W.hours(f.hours)), href: viewHref('internet') };
    case 'quake': return { ...common, text: W.feedItem.quake(f.mag, f.place ? nameOf(f.place) : f.name, f.depth), href: usgsEvent(f.id) };
    case 'conflict': return { ...common, text: W.feedItem.conflict(month(f.month, true)), href: viewHref('conflict') };
    case 'prices': return { ...common, text: W.feedItem.prices(month(f.month, true)) };
    case 'food': return { ...common, text: f.period ? W.feedItem.foodKind(HUNGER_TEXT.label(f.system, f.period, monthSpan(f.from, f.to)), foodPlace(f)) : W.feedItem.food(f.system, foodPlace(f), monthSpan(f.from, f.to)), href: viewHref('food-crises') };
  }
}

export interface WeekPageModel {
  /** The archived week's id, or null for the live page. */
  id: string | null;
  data: WeekData;
  path: string;
  title: string;
  description: string;
  shareText: string;
  rangeText: string;
  /** Figures for the homepage strip and the share card; the page itself shows `changes`. */
  counts: { num: string; label: string; source: string }[];
  /** One row per real change, in the list's order, and the "No new data" line's items. */
  changes: ChangeRow[];
  quiet: QuietItem[];
  cards: CardView[];
  feed: FeedView[];
  feedKinds: string[];
  /** prev: an archived week's previous week; recent: the live page's links to the last closed weeks (up to
   *  RECENT_WEEKS), once one exists. */
  nav: { prev?: { href: string; label: string; range: string }; recent: { href: string; label: string }[]; options: { value: string; label: string; selected: boolean }[] };
  /** `range` with its year ("2–8 November 2026"), `short` without ("2–8 November"). */
  summary: (Summary & { week: number; range: string; short: string }) | null;
}

/** How many closed weeks the live page links to by name. */
const RECENT_WEEKS = 4;

/** The page for the live week (no id) or an archived one. */
export function weekPage(id?: string): WeekPageModel | null {
  const w = id ? archivedWeeks().get(id) : liveWeek();
  return w ? weekPageFor(w, id ?? null) : null;
}

/** The frozen week just before this one: the week before an archived week, or the one before the week the live page's
 *  last day falls in. Null when it was not frozen (a missing week is never stood in for by an older one). */
function previousWeek(w: WeekData, weekOf: string | null): WeekData | null {
  return archivedWeeks().get(prevWeek(weekOf ?? weekId(w.period.to))) ?? null;
}

/** The page for one period's figures: the last 7 days (id null) or an archived ISO week. Every range on it (title,
 *  counts, cards) comes from that period. */
export function weekPageFor(w: WeekData, weekOf: string | null, previous: WeekData | null | undefined = previousWeek(w, weekOf)): WeekPageModel {
  const p = w.period;
  const longRange = range(p.from, p.to, { long: true });
  const path = paths.week(weekOf ?? undefined);
  const n = briefKind('disaster') ? null : alertCount(w);
  const p5 = phase5Count(w);
  const counts = [
    ...(n === null ? [] : [{ num: String(n), label: W.counts.disaster(n), source: `GDACS · ${range(p.from, p.to)}` }]),
    ...(p5 === null ? [] : [{ num: String(p5), label: W.counts.food(p5), source: `IPC · ${W.inForce(day(p.to, { year: true }))}${phase5Partial(w) ? `; ${W.foodPartCount(phase5Partial(w), p5)}` : ''}` }]),
  ];
  // The list is in the reader's order (disasters, food, conflict, outages, sanctions, prices); the cards keep CARD_ORDER.
  const lastShipping = previous?.cards.find((c): c is ShippingCard => c.kind === 'shipping');
  const summaries = new Map(w.cards.map((c) => [c, summarize(c, lastShipping)]));
  const byOrder = (a: ChangeRow, b: ChangeRow) => CHANGE_ORDER.indexOf(a.kind) - CHANGE_ORDER.indexOf(b.kind);
  const changes = [...summaries.values()].flatMap((x) => x.rows).sort(byOrder);
  const quiet = CHANGE_ORDER.flatMap((k) => w.cards.filter((c) => c.kind === k)).flatMap((c) => summaries.get(c)!.quiet ?? []);
  const archive = [...archivedWeeks().keys()];
  // An archived week links to the one before it; the live page to the last few closed weeks.
  const prevId = weekOf ? archive.find((k) => k < weekOf) : undefined;
  const latestId = weekOf ? undefined : archive[0];
  const opt = (k: string) => {
    const r = weekRange(k);
    return { value: paths.week(k), label: W.pickOption(weekNumber(k), range(r.from, r.to, { year: false })), selected: k === weekOf };
  };
  const live = liveWeek();
  const options = [
    ...(live ? [{ value: paths.week(), label: W.pickLive(range(live.period.from, live.period.to, { year: false })), selected: !weekOf }] : []),
    ...archive.map(opt),
  ];
  // Summaries are per closed week. The live page shows the latest closed week's, labelled with that week.
  const summaryId = weekOf ?? latestId;
  const s = summaryId ? weekSummary(summaryId) : null;
  const feed = w.feed.filter((f) => !briefKind(f.kind)).map(feedView);
  return {
    id: weekOf, data: w, path,
    title: weekOf ? W.archiveTitle(weekNumber(weekOf), longRange) : W.title(longRange),
    description: weekOf ? W.archiveDescription(weekNumber(weekOf), range(p.from, p.to)) : W.description(range(p.from, p.to)),
    shareText: weekOf ? W.shareArchive(weekNumber(weekOf), range(p.from, p.to)) : W.shareText(range(p.from, p.to)),
    rangeText: longRange,
    counts, changes, quiet,
    cards: CARD_ORDER.flatMap((k) => w.cards.filter((c) => c.kind === k)).filter((c) => summaries.get(c)!.rows.length).map((c) => cardView(c, w)),
    feed,
    feedKinds: [...new Set(feed.map((f) => f.kind))].sort((a, b) => feedOrder(a) - feedOrder(b)),
    nav: {
      prev: prevId ? { href: paths.week(prevId), label: W.week(weekNumber(prevId)), range: range(weekRange(prevId).from, weekRange(prevId).to, { year: false }) } : undefined,
      recent: weekOf ? [] : archive.slice(0, RECENT_WEEKS).map((k) => ({ href: paths.week(k), label: W.weekLink(weekNumber(k), range(weekRange(k).from, weekRange(k).to, { year: false })) })),
      options: options.length > 1 ? options : [],
    },
    summary: s && summaryId ? { ...s, week: weekNumber(summaryId), range: range(weekRange(summaryId).from, weekRange(summaryId).to, { long: true }), short: range(weekRange(summaryId).from, weekRange(summaryId).to, { long: true, year: false }) } : null,
  };
}
