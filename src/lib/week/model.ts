// This week's figures, worked out from one snapshot's raw files for one period: the last 7 days (the live page), or a
// closed ISO week that the data run freezes (pipeline/lib/weeks.ts) so its archive page never changes. The result is
// small, plain JSON with numbers, dates and place ids only; the words come from src/i18n/week.en.ts when a page is
// built, so a frozen week reads in any language.
//
// One card per source the site has, in the design's order. The food crises card counts the countries whose IPC or Cadre
// Harmonisé analysis in force on the period's last day has people in Phase 5; its new analyses are those missing from
// the copy kept on the period's first day. PortWatch (shipping) is fetched daily since the IMF's permission of
// 28 Nov 2026, but its card and the "chokepoints below normal" count are not built yet (docs/open-questions.md). A card whose source has not changed since the
// period began is "quiet": it keeps the source's dates and drops its figures, so last month's numbers never read as
// this week's.
//
// Imports adapters only (no build modules), so the data run can call it under plain Node.
import type { Raw } from '../../adapters/core.ts';
import { parseGdacs, parseQuakes, type HazardKind } from '../../adapters/hazards.ts';
import { ged } from '../../adapters/ucdp.ts';
import { prices } from '../../adapters/prices.ts';
import { outages } from '../../adapters/digital.ts';
import { chokepoints as readChokepoints } from '../../adapters/portwatch.ts';
import { matcher } from '../../adapters/core.ts';
import { countriesIn, pick, COLUMNS as EPOCH_COLUMNS } from '../../adapters/epoch.ts';
import { csvRecords } from '../../../pipeline/lib/csv.ts';
import { ipc, isPartial, latestOf } from '../../adapters/ipc.ts';
import { changes, entries, type List, type Target, type UsPart } from '../../adapters/sanctions.ts';
import { addDays, inPeriod, type Period } from './period.ts';

export type CardKind = 'shipping' | 'disaster' | 'conflict' | 'prices' | 'food' | 'outage' | 'space' | 'ai' | 'sanctions';
/** The design's order. Shipping is listed so its place is kept; nothing builds it yet. */
export const CARD_ORDER: CardKind[] = ['shipping', 'disaster', 'conflict', 'prices', 'food', 'outage', 'space', 'ai', 'sanctions'];
/** Each card's sources in the snapshot. */
export const CARD_SOURCES: Record<CardKind, string[]> = {
  shipping: ['portwatch'], disaster: ['gdacs'], conflict: ['ucdp'], prices: ['pinksheet'], food: ['ipc'], outage: ['ioda'], space: ['celestrak'], ai: ['epoch'],
  sanctions: ['csl', 'eu-sanctions', 'uk-sanctions'],
};

/** Sources a card draws on besides its own `CARD_SOURCES`: kept in a frozen week, but not part of its baseline copies or of
 *  its "quiet" test (the disaster card's USGS earthquakes: the catalogue changes every hour, GDACS's alerts do not). */
export const EXTRA_SOURCES = ['usgs-quakes'];
/** Earthquakes on the disaster card: those of this magnitude or more that happened in the period; when fewer than
 *  QUAKES_FEW reach it, those of QUAKE_FALLBACK or more (the catalogue starts at 5.5). */
export const QUAKE_MIN = 6;
export const QUAKE_FALLBACK = 5.5;
export const QUAKES_FEW = 3;
/** At most this many are kept in the week's file (the count covers them all). */
export const QUAKES_KEPT = 10;
/** Sanctions: the added entries are split by this many programmes, the rest counted together. */
export const PROGRAMMES_SHOWN = 3;
/** Satellites: this many owners are named, the rest counted together. */
export const SPACE_OWNERS = 5;
/** Notable AI models: at most this many are kept in a week's file. */
export const AI_KEPT = 10;
/** A GDACS earthquake alert and a USGS earthquake are one event when within this many minutes and kilometres. */
export const QUAKE_MATCH_MINUTES = 60;
export const QUAKE_MATCH_KM = 100;

/** The Pink Sheet series on the prices card: energy, grains, metals. */
export const PRICE_CODES = ['NGAS_EUR', 'WHEAT_US_HRW', 'MAIZE', 'RICE_05', 'COPPER', 'GOLD'];
/** At most this many conflict countries and listed alerts. */
export const CONFLICT_ROWS = 5;
/** The feed reaches back this many days on the live page. */
export const FEED_DAYS = 30;
const FEED_MAX = 60;

/** When the site last fetched a source, and when its data last changed. */
export interface SourceInfo { fetched: string; changed: string }

export interface AlertItem {
  id: string;
  level: 'red' | 'orange';
  type: HazardKind;
  places: string[];
  name: string;
  from: string;
  start?: string;
  /** Began before the week and rose to orange or red in it (its level at the week's start was lower). */
  rose?: boolean;
  /** GDACS event ids merged into this one: records GDACS keeps apart for one named storm. */
  merged?: string[];
}
export interface Base { src: SourceInfo; quiet: boolean }
export interface DisasterCard extends Base {
  kind: 'disaster';
  /** What the card counts: orange and red alerts that began in the week, or rose to orange or red in it. */
  alerts: AlertItem[];
  /** Orange and red alerts that began earlier and are still active (lasting into the period, or current in GDACS),
   *  listed apart and not counted. */
  active: AlertItem[];
  /** Whether GDACS's file from the week's start was there to tell which earlier alerts rose in the week. */
  compared: boolean;
  /** USGS earthquakes of the period; absent when the catalogue was not in the snapshot, or in weeks frozen before it was kept. */
  quakes?: QuakesPart;
}
/** One earthquake from the USGS catalogue: `time` to the minute (UTC), `depth` in km, `place` the country that holds it
 *  (null at sea), `name` USGS's own place text for when there is none. The event page is derived from the id. Weeks
 *  frozen before this field have no `quakes` on the card. */
export interface Quake {
  id: string; mag: number; time: string; depth?: number; place: string | null; name: string;
  /** The GDACS earthquake alert for the same event (within QUAKE_MATCH_MINUTES and QUAKE_MATCH_KM): the row shows the level. */
  gdacs?: { id: string; level: 'red' | 'orange' };
}
export interface QuakesPart {
  /** The magnitude the list starts at: QUAKE_MIN, or QUAKE_FALLBACK when few reached it. */
  minMag: number;
  /** All earthquakes of that magnitude or more in the period, largest first; at most QUAKES_KEPT are listed in `items`. */
  total: number;
  items: Quake[];
  /** The USGS catalogue's own dates: when the site fetched it and when it last changed. */
  src: SourceInfo;
}
/** A chokepoint with at least 10% fewer crossings than usual in the 7 days PortWatch's counts last cover: the same
 *  status as the chokepoint pages (`status` 'disrupted' from 30% below). `avg7` and `usual` are crossings a day; the
 *  usual level is the median of the same 7 days in the three years before (`years`). `total`: the 7 days' crossings,
 *  kept for the pages' wording when under one a day. `name` is PortWatch's own name; the page's address comes from `slug`. */
export interface ChokepointRow {
  slug: string; name: string; status: 'below' | 'disrupted'; avg7: number; usual: number; change: number;
  total: number; days: number; years: [number, number];
}
/** PortWatch's counts end some days before each fetch: `from` and `to` are the 7 days they cover, not the week's. `tracked`:
 *  chokepoints with a usual level to compare with. Weeks frozen before 19 Dec 2026 have no shipping card. */
export interface ShippingCard extends Base { kind: 'shipping'; from: string; to: string; tracked: number; rows: ChokepointRow[] }
/** Satellites added to CelesTrak's SATCAT in the period: payloads (not rocket bodies or debris) in the latest copy and not in the
 *  copy kept on the period's first day (`basis` 'added', `since` that day), matched by OBJECT_ID, so one SATCAT lists late
 *  is counted when it appears. With no copy from that day, those with a launch date in the period (`basis` 'launched'). Each is
 *  counted by the place of the owner SATCAT names (`place`; null for an international body or operator, kept as SATCAT's `code`:
 *  "ESA", or "TBD" for an owner not yet given). `first` and `last` are the earliest and latest launch dates among them; `asOf`
 *  is the newest launch date in the file. Weeks frozen before 19 Dec 2026 have no space card. */
export interface SpaceOwner { code: string; place: string | null; n: number }
export interface SpaceCard extends Base {
  kind: 'space';
  asOf: string;
  basis: 'added' | 'launched';
  /** The period's first day, when `basis` is 'added'. */
  since?: string;
  /** Payloads counted, and the launches they belong to. */
  payloads: number;
  launches: number;
  /** The owners with the most payloads (at most SPACE_OWNERS), largest first; the rest are in `others`. */
  owners: SpaceOwner[];
  others: number;
  /** Earliest and latest launch date among them. */
  first: string;
  last: string;
}
/** Models added to Epoch AI's list of notable models in the period: on the latest list and not on the copy kept on the period's
 *  first day (`basis` 'added', `since` that day), matched by model name and organisation, whatever their publication date, so a
 *  model Epoch adds late is counted when it appears; with no copy from that day (`basis` 'published'), the models with a publication
 *  date in the period. `name` and `org` as Epoch writes them, `places` the organisation's countries
 *  (none when Epoch gives none; several when it names several). `asOf` is the newest publication date in the list, `first` and
 *  `last` the earliest and latest among those counted. At most AI_KEPT are kept (`total` counts them all). Weeks frozen before
 *  19 Dec 2026 have no AI card. */
export interface AiModel { name: string; org: string; places: string[]; date: string }
export interface AiCard extends Base { kind: 'ai'; asOf: string; basis: 'added' | 'published'; since?: string; first: string; last: string; total: number; items: AiModel[] }
/** Slower sources that published new data in the period: the sources whose files changed on a day in it (the day the site first saw a
 *  copy that differed from the one before, not the day it fetched), with the latest period each covers (`to`, as the snapshot
 *  gives it: "2026-09", "2025", "2031"). One row each in "What changed", no card. Weeks frozen before 19 Dec 2026 have none. */
export const DATASET_IDS = ['unhcr', 'faostat', 'treasury', 'imf-weo', 'worldbank', 'owid'];
export interface DatasetsCard extends Base { kind: 'datasets'; items: { id: string; changed: string; to?: string }[] }
export interface ConflictCard extends Base {
  kind: 'conflict';
  /** The latest month and the one before (YYYY-MM). */
  month: string;
  prev: string;
  /** Some of the latest month's events come from a Candidate release. */
  preliminary: boolean;
  /** Events in each month, most in the latest month first. */
  rows: { place: string; a: number; b: number }[];
  total: { a: number; b: number };
}
export interface PriceRow { code: string; value: number; month: number | null; year: number | null }
export interface PricesCard extends Base { kind: 'prices'; month: string; rows: PriceRow[] }
export interface OutageCard extends Base { kind: 'outage'; rows: { place: string; start: string; hours: number }[] }
/** `area`: the area the analysis covers when IPC's list names one ("Gaza Strip"); `period`: the analysis's kind (IPC's
 *  current, projection or second projection). Both absent in weeks frozen before 25 Nov 2026. */
export interface FoodAnalysis { place: string; system: 'IPC' | 'CH'; from: string; to: string; area?: string; period?: 'current' | 'projection' | 'update' }
export interface FoodCard extends Base {
  kind: 'food';
  /** The day the analyses in force are counted on: the period's last day. */
  day: string;
  /** Countries whose analysis in force counts people in Phase 5: the count at the top of the page, kept when the card
   *  is quiet, since the analyses stay in force. */
  phase5: number;
  /** Those countries, most people first, with their analysis's period; empty when quiet. `analysed` and `population`
   *  only when the analysis covered part of the country (weeks frozen before 25 Nov 2026 have neither). */
  rows: (FoodAnalysis & { people: number; analysed?: number; population?: number })[];
  /** How many of the `phase5` countries' analyses covered part of the country; absent in weeks frozen before 25 Nov 2026. */
  partial?: number;
  /** Analyses not in the copy from the period's first day, by country; null when no copy from that day was kept. */
  added: FoodAnalysis[] | null;
}
export interface SanctionsCard extends Base {
  kind: 'sanctions';
  /** The day of the earlier copy the lists are compared with; null when no earlier copy is kept yet. */
  since: string | null;
  /** `parts`, on the US row: its counts per US list (SDN list and Entity List), adding up to the row's. Weeks frozen
   *  before 17 Nov 2026 have none. */
  lists: {
    list: List; added: number; removed: number; parts?: Record<UsPart, { added: number; removed: number }>;
    /** The added entries by programme or regime (the source's own group key, src/adapters/sanctions.ts `programmeKey`): the
     *  three with the most, and how many entries are in other programmes or in none. Absent in weeks frozen before 19 Dec 2026
     *  and where a list's copies lack the fields. */
    programmes?: { key: string; n: number }[]; otherProgrammes?: number;
    /** The added entries by type (person, entity, vessel, aircraft). */
    types?: Partial<Record<Target, number>>;
  }[];
  /** Places named most often in the added entries. */
  places: { place: string; n: number }[];
}
export type Card = DatasetsCard | AiCard | SpaceCard | ShippingCard | DisasterCard | ConflictCard | PricesCard | FoodCard | OutageCard | SanctionsCard;

export type FeedKind = 'disaster' | 'quake' | 'shipping' | 'conflict' | 'outage' | 'food' | 'sanctions' | 'prices';
export type FeedItem =
  | { kind: 'disaster'; date: string; time?: string; level: 'red' | 'orange'; type: HazardKind; places: string[] }
  | { kind: 'outage'; date: string; time?: string; place: string; hours: number }
  | ({ kind: 'food'; date: string } & FoodAnalysis)
  | { kind: 'quake'; date: string; time: string; id: string; mag: number; depth?: number; place: string | null; name: string }
  | { kind: 'conflict'; date: string; month: string }
  | { kind: 'prices'; date: string; month: string };

export interface WeekData {
  /** File format version. */
  v: 1;
  /** The ISO week, for an archived week; absent on the live page. */
  week?: string;
  period: Period;
  /** When the data were taken: the snapshot (live) or the state the data run froze. */
  made: string;
  cards: Card[];
  feed: FeedItem[];
}

export interface WeekInput {
  raw: Raw;
  period: Period;
  /** Per source: when the site last fetched it and when it last changed (the snapshot's fetched and changed). */
  sources: Record<string, { fetched: string; changed?: string; dataTo?: string } | undefined>;
  /**
   * The copies kept from the start of the period (the week's Monday) and that day: the sanctions lists, to count
   * entries added and removed, GDACS's alerts, to tell which earlier alerts rose in the week, and IPC's analyses, to
   * tell which are new. Null when none.
   */
  baseline: { date: string; raw: Raw } | null;
  made: string;
  week?: string;
  /** First day of the feed: the live page reaches back FEED_DAYS days, an archived week only its own. */
  feedFrom?: string;
}

const missing = (e: unknown) => /is not in the snapshot/.test((e as Error).message);
function attempt<T>(f: () => T): T | null {
  try {
    return f();
  } catch (e) {
    if (missing(e)) return null;
    throw e;
  }
}

/** Parsed files per snapshot, so the live page and a week worked out from the same files parse them once. */
const parsed = new WeakMap<Raw, Map<string, unknown>>();
function cached<T>(raw: Raw, key: string, f: (raw: Raw) => T): T {
  let m = parsed.get(raw);
  if (!m) parsed.set(raw, (m = new Map()));
  if (!m.has(key)) m.set(key, f(raw));
  return m.get(key) as T;
}

const monthBefore = (m: string, n = 1) => {
  const k = Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1 - n;
  return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`;
};
const changeOf = (a: number | undefined, b: number | undefined) => (a === undefined || b === undefined || b === 0 ? null : a / b - 1);

function info(input: WeekInput, ids: string[]): SourceInfo | null {
  const s = ids.map((id) => input.sources[id]).filter((x): x is { fetched: string; changed?: string } => !!x);
  if (!s.length) return null;
  return { fetched: s.map((x) => x.fetched).sort().at(-1)!, changed: s.map((x) => x.changed ?? x.fetched).sort().at(-1)! };
}
/** Nothing new since the period began. */
const quietOf = (src: SourceInfo, p: Period) => src.changed.slice(0, 10) < p.from;

const RANK: Record<string, number> = { green: 0, none: 0, orange: 1, red: 2 };
type Hz = ReturnType<typeof parseGdacs>[number];

/**
 * One named storm can reach GDACS as two events (a new id when a storm is re-detected or moves basin), which would list
 * one cyclone twice. Tropical cyclones with the same name whose dates meet (within two days) are merged: earliest
 * start, latest end, highest level, every country. Other kinds are never merged: floods and droughts share generic
 * names ("Flood in India") across separate events.
 */
export function mergeStorms(list: Hz[]): (Hz & { merged?: string[] })[] {
  const out: (Hz & { merged?: string[] })[] = [];
  const key = (h: Hz) => (h.kind === 'TC' ? h.name.trim().toLowerCase().replace(/^tropical cyclone\s+/, '') : '');
  for (const h of [...list].sort((a, b) => a.from.localeCompare(b.from) || a.id.localeCompare(b.id))) {
    const k = key(h);
    const m = k ? out.find((o) => key(o) === k && h.from <= addDays(o.to, 2) && o.from <= addDays(h.to, 2)) : undefined;
    if (!m) {
      out.push({ ...h });
      continue;
    }
    m.merged = [...(m.merged ?? [m.id]), h.id];
    if (RANK[h.alert] > RANK[m.alert]) m.alert = h.alert;
    m.to = h.to > m.to ? h.to : m.to;
    m.places = [...new Set([...m.places, ...h.places])];
    m.place ??= h.place;
  }
  return out;
}

export function disasterCard(input: WeekInput): { card: DisasterCard; feed: FeedItem[] } | null {
  const src = info(input, CARD_SOURCES.disaster);
  const all = src && attempt(() => cached(input.raw, 'gdacs', (r) => mergeStorms(parseGdacs(r.json('gdacs', 'events.json')))));
  if (!src || !all) return null;
  const counted = all.filter((h) => h.alert === 'red' || h.alert === 'orange')
    .sort((a, b) => (b.start ?? b.from).localeCompare(a.start ?? a.from) || a.id.localeCompare(b.id));
  const p = input.period;
  // GDACS's alerts as they stood when the week began: an earlier alert that was lower then rose in the week.
  const base = input.baseline?.raw.has('gdacs', 'events.json') ? mergeStorms(parseGdacs(input.baseline.raw.json('gdacs', 'events.json'))) : null;
  const before = new Map<string, number>();
  for (const h of base ?? []) for (const id of h.merged ?? [h.id]) before.set(id, Math.max(before.get(id) ?? 0, RANK[h.alert]));
  const levelBefore = (h: Hz & { merged?: string[] }) => Math.max(0, ...(h.merged ?? [h.id]).map((id) => before.get(id) ?? 0));
  const item = (h: Hz & { merged?: string[] }, rose = false): AlertItem => ({
    id: h.id, level: h.alert as 'red' | 'orange', type: h.kind, places: h.places, name: h.name, from: h.from,
    ...(h.start ? { start: h.start } : {}), ...(rose ? { rose } : {}), ...(h.merged ? { merged: h.merged } : {}),
  });
  const quiet = quietOf(src, p);
  const alerts: AlertItem[] = [];
  const active: AlertItem[] = [];
  if (!quiet) {
    for (const h of counted) {
      if (h.from > p.to) continue;
      if (h.from >= p.from) alerts.push(item(h));
      // GDACS's end date for a drought is its last update, often weeks back while the drought goes on; GDACS's own
      // "current" flag says it is still active, so an alert counts as active if either says so.
      else if (h.to < p.from && !h.current) continue;
      else if (base && levelBefore(h) < RANK[h.alert]) alerts.push(item(h, true));
      else active.push(item(h));
    }
  }
  const from = input.feedFrom ?? addDays(p.to, -FEED_DAYS);
  // A GDACS earthquake alert for an earthquake the feed lists from USGS is that earthquake's entry (as in What changed).
  const bigQuakes = quakeHazards(input, from);
  const feed: FeedItem[] = counted.filter((h) => inPeriod(h.from, { from, to: p.to }) && !(h.kind === 'EQ' && bigQuakes.some((q) => sameQuake(h, q)))).map((h) => ({
    kind: 'disaster', date: h.from, ...(h.start ? { time: h.start.slice(11, 16) } : {}), level: h.alert as 'red' | 'orange', type: h.kind, places: h.places,
  }));
  const inAlerts = new Set(alerts.map((a) => a.id));
  const quakes = quakesOf(input, counted.filter((h) => h.kind === 'EQ' && inAlerts.has(h.id)));
  feed.push(...bigQuakes.map(quakeFeedItem));
  return { card: { kind: 'disaster', src, quiet, alerts, active, compared: base !== null, ...(quakes ? { quakes } : {}) }, feed };
}

/** A GDACS earthquake alert and a USGS earthquake are one event: within QUAKE_MATCH_MINUTES and QUAKE_MATCH_KM. */
export const sameQuake = (alert: { start?: string; lon: number; lat: number }, quake: { start?: string; lon: number; lat: number }) =>
  !!alert.start && !!quake.start && Math.abs(Date.parse(alert.start) - Date.parse(quake.start)) <= QUAKE_MATCH_MINUTES * 60_000 && km(alert, quake) <= QUAKE_MATCH_KM;

/** Great-circle distance in km between two hazards' epicentres. */
function km(a: { lon: number; lat: number }, b: { lon: number; lat: number }) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Earthquakes of magnitude QUAKE_MIN or more in the feed's window (the live page's 30 days, an archived week's own days). */
function quakeHazards(input: WeekInput, from: string) {
  if (!input.sources['usgs-quakes']) return [];
  const all = attempt(() => cached(input.raw, 'quakes', (r) => parseQuakes(r.json('usgs-quakes', 'earthquakes.json'))));
  return (all ?? []).filter((h) => h.mag !== undefined && h.mag >= QUAKE_MIN && h.start && inPeriod(h.from, { from, to: input.period.to }));
}
const quakeFeedItem = (h: ReturnType<typeof parseQuakes>[number]): FeedItem => ({
  kind: 'quake', date: h.from, time: h.start!.slice(11, 16), id: h.id, mag: h.mag!, ...(h.depth !== undefined ? { depth: Math.round(h.depth) } : {}), place: h.place, name: h.name.replace(/^M [\d.]+ - /, ''),
});

/** The period's earthquakes from the USGS catalogue, or null when there are none to name or the catalogue has not
 *  changed since the period began (hourly fetches: "changed" is the last day the catalogue gained or revised an event). */
function quakesOf(input: WeekInput, eqAlerts: Hz[]): QuakesPart | null {
  const sources = input.sources['usgs-quakes'];
  if (!sources) return null;
  const src = { fetched: sources.fetched, changed: sources.changed ?? sources.fetched };
  if (quietOf(src, input.period)) return null;
  const all = attempt(() => cached(input.raw, 'quakes', (r) => parseQuakes(r.json('usgs-quakes', 'earthquakes.json'))));
  if (!all) return null;
  const inWeek = all.filter((h) => inPeriod(h.from, input.period) && h.mag !== undefined);
  const big = inWeek.filter((h) => h.mag! >= QUAKE_MIN);
  const picked = big.length >= QUAKES_FEW ? big : inWeek.filter((h) => h.mag! >= QUAKE_FALLBACK);
  if (!picked.length) return null;
  const gdacsFor = (h: (typeof picked)[number]) => {
    const a = eqAlerts.find((e) => sameQuake(e, h));
    return a ? { id: a.id, level: a.alert as 'red' | 'orange' } : null;
  };
  const gdacsOf = <T>(g: T | null) => (g ? { gdacs: g } : {});
  const items = picked.sort((a, b) => b.mag! - a.mag! || (b.start ?? '').localeCompare(a.start ?? '') || a.id.localeCompare(b.id)).slice(0, QUAKES_KEPT)
    .map((h): Quake => ({ id: h.id, mag: h.mag!, time: h.start!, ...(h.depth !== undefined ? { depth: Math.round(h.depth) } : {}), place: h.place, name: h.name.replace(/^M [\d.]+ - /, ''), ...gdacsOf(gdacsFor(h)) }));
  return { minMag: big.length >= QUAKES_FEW ? QUAKE_MIN : QUAKE_FALLBACK, total: picked.length, items, src };
}

export function shippingCard(input: WeekInput): { card: ShippingCard; feed: FeedItem[] } | null {
  const src = info(input, CARD_SOURCES.shipping);
  const all = src && attempt(() => cached(input.raw, 'portwatch', readChokepoints));
  // The pages' own rule: counts fetched over 45 days ago do not say what "the last 7 days" means.
  if (!src || !all?.length || (Date.parse(input.made) - Date.parse(src.fetched)) / 3_600_000 > 45 * 24) return null;
  const to = all.map((c) => c.lastDate).filter((d): d is string => !!d).sort().at(-1);
  const here = all.filter((c) => c.lastDate === to && c.week && c.avg7 !== null);
  if (!to || !here.length) return null;
  const quiet = quietOf(src, input.period);
  const compared = here.filter((c) => c.change !== null && c.baseYears);
  const rows = quiet ? [] : compared.filter((c) => c.status === 'below' || c.status === 'disrupted').sort((a, b) => a.change! - b.change! || a.name.localeCompare(b.name, 'en'))
    .map((c): ChokepointRow => ({ slug: c.slug, name: c.name, status: c.status as 'below' | 'disrupted', avg7: c.avg7!, usual: c.baseline!, change: c.change!, total: c.week!.total, days: c.week!.days, years: c.baseYears! }));
  return { card: { kind: 'shipping', src, quiet, from: here.map((c) => c.week!.from).sort()[0], to, tracked: compared.length, rows }, feed: [] };
}

export function spaceCard(input: WeekInput): { card: SpaceCard; feed: FeedItem[] } | null {
  const src = info(input, CARD_SOURCES.space);
  const payloads = (r: Raw) => cached(r, 'satcat', (x) => csvRecords(x.text('celestrak', 'satcat.csv')).filter((row) => row.OBJECT_TYPE === 'PAY' && /^\d{4}-/.test(row.LAUNCH_DATE)));
  const rows = src && attempt(() => payloads(input.raw));
  if (!src || !rows?.length) return null;
  const asOf = rows.reduce((a, r) => (r.LAUNCH_DATE > a ? r.LAUNCH_DATE : a), '');
  const quiet = quietOf(src, input.period);
  // Added: in this copy and not in the copy from the period's first day. Without that copy, launched in the period.
  const base = input.baseline?.raw.has('celestrak', 'satcat.csv') ? attempt(() => new Set(payloads(input.baseline!.raw).map((r) => r.OBJECT_ID))) : null;
  const counted = quiet ? [] : base ? rows.filter((r) => !base.has(r.OBJECT_ID)) : rows.filter((r) => inPeriod(r.LAUNCH_DATE, input.period));
  const m = matcher('celestrak', 'code');
  const by = new Map<string, SpaceOwner>();
  for (const r of counted) {
    const o = by.get(r.OWNER) ?? { code: r.OWNER, place: m.match(r.OWNER, r.LAUNCH_DATE.slice(0, 4)) ?? null, n: 0 };
    o.n++;
    by.set(r.OWNER, o);
  }
  // Owners of one place (the Soviet Union's CIS and Russia) count together.
  const merged = new Map<string, SpaceOwner>();
  for (const o of by.values()) {
    const k = o.place ?? `code:${o.code}`;
    const c = merged.get(k);
    if (c) c.n += o.n; else merged.set(k, { ...o });
  }
  const all = [...merged.values()].sort((a, b) => b.n - a.n || (a.place ?? a.code).localeCompare(b.place ?? b.code));
  const top = all.slice(0, SPACE_OWNERS);
  const dates = counted.map((r) => r.LAUNCH_DATE).sort();
  const card: SpaceCard = {
    kind: 'space', src, quiet, asOf, basis: base ? 'added' : 'launched', ...(base && input.baseline ? { since: input.baseline.date } : {}),
    payloads: counted.length, launches: new Set(counted.map((r) => r.OBJECT_ID.slice(0, 8))).size,
    owners: top, others: all.slice(SPACE_OWNERS).reduce((t, o) => t + o.n, 0), first: dates[0] ?? '', last: dates.at(-1) ?? '',
  };
  return { card, feed: [] };
}

export function aiCard(input: WeekInput): { card: AiCard; feed: FeedItem[] } | null {
  const src = info(input, CARD_SOURCES.ai);
  const models = (r: Raw) => cached(r, 'epoch-models', (x) => csvRecords(x.text('epoch', 'notable_ai_models.csv')).flatMap((row) => {
    const date = (pick(row, ...EPOCH_COLUMNS['notable_ai_models.csv']['publication date']) ?? '').slice(0, 10);
    const name = pick(row, 'Model');
    return /^\d{4}-\d\d-\d\d$/.test(date) && name ? [{ name, org: pick(row, 'Organization', 'Organisation') ?? '', places: countriesIn(pick(row, ...EPOCH_COLUMNS['notable_ai_models.csv'].country)), date }] : [];
  }));
  const all = src && attempt(() => models(input.raw));
  if (!src || !all?.length) return null;
  const quiet = quietOf(src, input.period);
  // Added: on this list and not on the copy from the period's first day (by name and organisation). Without that copy, published in the period.
  const key = (m: { name: string; org: string }) => `${m.name}\u0000${m.org}`;
  const base = input.baseline?.raw.has('epoch', 'notable_ai_models.csv') ? attempt(() => new Set(models(input.baseline!.raw).map(key))) : null;
  const counted = (quiet ? [] : base ? all.filter((m) => !base.has(key(m))) : all.filter((m) => inPeriod(m.date, input.period)))
    .sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
  const dates = counted.map((m) => m.date).sort();
  return {
    card: {
      kind: 'ai', src, quiet, asOf: all.reduce((a, m) => (m.date > a ? m.date : a), ''), basis: base ? 'added' : 'published', ...(base && input.baseline ? { since: input.baseline.date } : {}),
      first: dates[0] ?? '', last: dates.at(-1) ?? '', total: counted.length, items: counted.slice(0, AI_KEPT),
    },
    feed: [],
  };
}

export function conflictCard(input: WeekInput): { card: ConflictCard; feed: FeedItem[] } | null {
  const src = info(input, CARD_SOURCES.conflict);
  const events = src && attempt(() => cached(input.raw, 'ged', ged));
  if (!src || !events?.length) return null;
  const month = events.reduce((m, e) => (e.month > m ? e.month : m), '');
  const prev = monthBefore(month);
  const quiet = quietOf(src, input.period);
  const by = new Map<string, { a: number; b: number }>();
  const total = { a: 0, b: 0 };
  let preliminary = false;
  for (const e of events) {
    if (e.month !== month && e.month !== prev) continue;
    const k = e.month === month ? 'b' : 'a';
    total[k]++;
    if (e.month === month && e.candidate) preliminary = true;
    if (!e.place) continue;
    const r = by.get(e.place) ?? { a: 0, b: 0 };
    r[k]++;
    by.set(e.place, r);
  }
  // a: the month before, b: the latest month (the design's outline and solid bars).
  const rows = quiet ? [] : [...by].map(([place, r]) => ({ place, ...r })).sort((x, y) => y.b - x.b || y.a - x.a || x.place.localeCompare(y.place)).slice(0, CONFLICT_ROWS);
  const feed = releaseItem('conflict', src, input, month);
  return { card: { kind: 'conflict', src, quiet, month, prev, preliminary, rows, total: quiet ? { a: 0, b: 0 } : total }, feed };
}

/** A monthly source's release, in the feed on the day its data changed. */
function releaseItem(kind: 'conflict' | 'prices', src: SourceInfo, input: WeekInput, month: string): FeedItem[] {
  const from = input.feedFrom ?? addDays(input.period.to, -FEED_DAYS);
  return inPeriod(src.changed, { from, to: input.period.to }) ? [{ kind, date: src.changed.slice(0, 10), month }] : [];
}

export function pricesCard(input: WeekInput): { card: PricesCard; feed: FeedItem[] } | null {
  const src = info(input, CARD_SOURCES.prices);
  const p = src && attempt(() => prices(input.raw));
  if (!src || !p) return null;
  const last = (code: string) => p.series[code]?.reduce((m, x) => (x.date > m.date ? x : m));
  const month = PRICE_CODES.map((c) => last(c)?.date ?? '').sort().at(-1);
  if (!month) return null;
  const quiet = quietOf(src, input.period);
  const at = (code: string, m: string) => p.series[code]?.find((x) => x.date === m)?.value;
  const rows: PriceRow[] = quiet ? [] : PRICE_CODES.flatMap((code) => {
    const v = at(code, month);
    return v === undefined ? [] : [{ code, value: v, month: changeOf(v, at(code, monthBefore(month))), year: changeOf(v, at(code, monthBefore(month, 12))) }];
  });
  return { card: { kind: 'prices', src, quiet, month, rows }, feed: releaseItem('prices', src, input, month) };
}

export function outageCard(input: WeekInput): { card: OutageCard; feed: FeedItem[] } | null {
  const src = info(input, CARD_SOURCES.outage);
  const all = src && attempt(() => outages(input.raw));
  if (!src || !all) return null;
  const quiet = quietOf(src, input.period);
  const rows = quiet ? [] : all.filter((o) => inPeriod(o.start, input.period)).map((o) => ({ place: o.place, start: o.start, hours: o.hours }));
  const from = input.feedFrom ?? addDays(input.period.to, -FEED_DAYS);
  const feed: FeedItem[] = all.filter((o) => inPeriod(o.start, { from, to: input.period.to }))
    .map((o) => ({ kind: 'outage', date: o.start.slice(0, 10), time: o.start.slice(11, 16), place: o.place, hours: o.hours }));
  return { card: { kind: 'outage', src, quiet, rows }, feed };
}

export function foodCard(input: WeekInput): { card: FoodCard; feed: FeedItem[] } | null {
  const src = info(input, CARD_SOURCES.food);
  const all = src && attempt(() => cached(input.raw, 'ipc', ipc));
  if (!src || !all?.length) return null;
  const p = input.period;
  const quiet = quietOf(src, p);
  const of = (a: (typeof all)[number]): FoodAnalysis => ({ place: a.place, system: a.system, from: a.from, to: a.to, period: a.period, ...(a.area ? { area: a.area } : {}) });
  const p5 = [...latestOf(all, p.to).values()].filter((a) => a.phases[4] > 0)
    .sort((a, b) => b.phases[4] - a.phases[4] || a.place.localeCompare(b.place)).map((a) => ({ ...of(a), people: a.phases[4], ...(isPartial(a) ? { analysed: a.analysed, population: a.population! } : {}) }));
  // New analyses: those the copy from the period's first day did not have, dated on the day IPC's data last changed.
  const base = input.baseline?.raw.has('ipc', 'country.json') ? new Set(ipc(input.baseline.raw).map((a) => a.id)) : null;
  // An analysis comes once per period (current, projection, second projection): it is named once, for its latest.
  const added = base ? [...new Map(all.filter((a) => !base.has(a.id)).map((a) => [a.id, a])).values()].map(of).sort((a, b) => b.from.localeCompare(a.from) || a.place.localeCompare(b.place)) : null;
  const feed: FeedItem[] = added && inPeriod(src.changed, p) ? added.map((a) => ({ kind: 'food', date: src.changed.slice(0, 10), ...a })) : [];
  return { card: { kind: 'food', src, quiet, day: p.to, phase5: p5.length, partial: p5.filter((r) => r.analysed).length, rows: quiet ? [] : p5, added: quiet ? [] : added }, feed };
}

/** The added entries' programmes (top three, then the rest) and types, from the two lists `changes` gives. */
function split(programmes?: string[], types?: Target[]) {
  if (!programmes || !types || !programmes.length) return {};
  const by = new Map<string, number>();
  for (const k of programmes) if (k) by.set(k, (by.get(k) ?? 0) + 1);
  const top = [...by].map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n || a.key.localeCompare(b.key)).slice(0, PROGRAMMES_SHOWN);
  const kinds: Partial<Record<Target, number>> = {};
  for (const t of types) kinds[t] = (kinds[t] ?? 0) + 1;
  return { programmes: top, otherProgrammes: programmes.length - top.reduce((t, x) => t + x.n, 0), types: kinds };
}

export function sanctionsCard(input: WeekInput): { card: SanctionsCard; feed: FeedItem[] } | null {
  const src = info(input, CARD_SOURCES.sanctions);
  const files: [string, string][] = [['csl', 'consolidated.json'], ['eu-sanctions', 'sanctions.csv'], ['uk-sanctions', 'sanctions.csv']];
  if (!src || !files.some(([s, f]) => input.raw.has(s, f))) return null;
  const quiet = quietOf(src, input.period);
  const base = input.baseline;
  // Reading the lists is the slow part, so it waits until there is something to compare.
  const now = quiet || !base ? null : entries(input.raw);
  if (!now || !base) return { card: { kind: 'sanctions', src, quiet, since: base?.date ?? null, lists: [], places: [] }, feed: [] };
  const diff = changes(entries(base.raw), now);
  const counts = new Map<string, number>();
  for (const d of diff) for (const pl of d.places) if (pl) counts.set(pl, (counts.get(pl) ?? 0) + 1);
  return {
    card: {
      kind: 'sanctions', src, quiet, since: base.date,
      lists: diff.map((d) => ({
        list: d.list, added: d.added.length, removed: d.removed.length, ...split(d.programmes, d.types),
        ...(d.parts ? { parts: { sdn: { added: d.parts.sdn.added.length, removed: d.parts.sdn.removed.length }, entity: { added: d.parts.entity.added.length, removed: d.parts.entity.removed.length } } } : {}),
      })),
      places: [...counts].map(([place, n]) => ({ place, n })).sort((a, b) => b.n - a.n || a.place.localeCompare(b.place)).slice(0, 3),
    },
    feed: [],
  };
}

const BUILDERS = { shipping: shippingCard, space: spaceCard, ai: aiCard, disaster: disasterCard, conflict: conflictCard, prices: pricesCard, food: foodCard, outage: outageCard, sanctions: sanctionsCard };

function datasetsCard(input: WeekInput): DatasetsCard | null {
  const items = DATASET_IDS.flatMap((id) => {
    const s = input.sources[id];
    const changed = (s?.changed ?? '').slice(0, 10);
    return s && changed && inPeriod(changed, input.period) ? [{ id, changed, ...(s.dataTo ? { to: s.dataTo } : {}) }] : [];
  }).sort((a, b) => b.changed.localeCompare(a.changed) || a.id.localeCompare(b.id));
  if (!items.length) return null;
  const at = items.map((i) => i.changed).sort().at(-1)!;
  return { kind: 'datasets', src: { fetched: at, changed: at }, quiet: false, items };
}

/** A feed kind's place in the card order (an earthquake sits with the disasters). */
export const feedOrder = (kind: string) => CARD_ORDER.indexOf((kind === 'quake' ? 'disaster' : kind) as CardKind);

/** Every card the snapshot has a source for, and the feed, newest first. */
export function computeWeek(input: WeekInput): WeekData {
  const cards: Card[] = [];
  const feed: FeedItem[] = [];
  const datasets = datasetsCard(input);
  if (datasets) cards.push(datasets);
  for (const kind of CARD_ORDER) {
    const b = BUILDERS[kind as keyof typeof BUILDERS];
    const r = b?.(input);
    if (!r) continue;
    cards.push(r.card);
    feed.push(...r.feed);
  }
  const at = (f: FeedItem) => `${f.date}T${('time' in f && f.time) || '00:00'}`;
  feed.sort((a, b) => at(b).localeCompare(at(a)) || feedOrder(a.kind) - feedOrder(b.kind));
  return { v: 1, ...(input.week ? { week: input.week } : {}), period: input.period, made: input.made, cards, feed: feed.slice(0, FEED_MAX) };
}

/** A card with figures to show: not quiet, and not a sanctions card still waiting for an earlier copy. */
export const hasFigures = (c: Card) => (c.kind === 'datasets' ? false : c.kind === 'space' ? c.payloads > 0 : c.kind === 'ai' ? c.total > 0 : !c.quiet && !(c.kind === 'sanctions' && c.since === null));

/** The disaster card's earthquakes, which can be there when GDACS's own alerts are quiet. */
export const hasQuakes = (c: Card) => c.kind === 'disaster' && !!c.quakes;

/** Orange and red alerts in the period: the count at the top of the page. */
export const alertCount = (w: WeekData) => {
  const d = w.cards.find((c): c is DisasterCard => c.kind === 'disaster');
  return d && !d.quiet ? d.alerts.length : null;
};

/** Countries with people in IPC Phase 5 in the analyses in force on the period's last day: the count at the top of the page. */
export const phase5Count = (w: WeekData) => w.cards.find((c): c is FoodCard => c.kind === 'food')?.phase5 ?? null;
/** How many of them come from an analysis of part of the country. */
export const phase5Partial = (w: WeekData) => w.cards.find((c): c is FoodCard => c.kind === 'food')?.partial ?? 0;
