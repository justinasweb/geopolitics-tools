// The map views drawn from the indicator registry (src/data/views.ts), worked out once per page: the years the
// slider offers, every year's ranked countries and world figure, the colour classes (fixed across years so the
// slider compares like with like), and the template sentences. The page template, the map layer files and the
// share images all read this, so a figure is computed once.
import { DIV_EDGES, VIEW_FAMILIES, type ViewFamily, type ViewLayer } from '../data/views.ts';
import { isUnderHalf, type Format, type Loaded } from '../data/indicators.ts';
import { emissions } from '../adapters/owid.ts';
import { displacement } from '../adapters/unhcr.ts';
import { NOT_REPORTED_TEXT, PARTS_TEXT, PLACE_NOTES, VIEW_TEXT, VIEWS_TEXT as W, type LayerText } from '../i18n/views.en.ts';
import { NOT_REPORTED, type NotReported } from '../data/not-reported.ts';
import { INDICATOR_TEXT } from '../i18n/en.ts';
import { ANSWER, SOURCE_NOTE, inSentence } from '../i18n/pages.en.ts';
import { armsWorld } from './arms.ts';
import { creditName, indicator, refreshed, shared, tryLoad } from './data.ts';
import { asOfDate } from './as-of.ts';
import { VIEW_MEASURES } from '../data/view-measures.ts';
import { yearsOf } from '../adapters/core.ts';
import { powerNote, worldLater, worldShare } from './electricity.ts';
import { knownError } from '../data/known-errors.ts';
import { analysisIn, analysisNote, coverageChangedAt, coverageNote } from './hunger.ts';
import { cyberData, undated, yearSplit, yearTotal } from './cyber.ts';
import { CYBER_TEXT } from '../i18n/cyber.en.ts';
import { POWER_TEXT } from '../i18n/electricity.en.ts';
import { bare, edgeTexts, formatValue, SHARE_SMALL } from './format.ts';
import { seqSteps } from './map/steps.ts';
import { place } from './places.ts';
import { breaks, classOf, counts, defaultYear, ranking, type Row } from './stats.ts';

const emissionsData = shared(emissions);
const unhcrData = shared(displacement);

export interface ViewYear {
  year: number;
  /** Ranked countries and territories with a figure for the year, largest first. */
  rows: Row[];
  /** The world figure: the source's own world row where it has one (CO2), else the sum of the rows for layers that add up. */
  world: number | null;
  /** The world figure is the source's own, not a sum of the countries listed. */
  worldOwn: boolean;
}

export interface ViewPage {
  family: ViewFamily;
  layer: ViewLayer;
  /** The registry id, also the page id ("emissions:co2"). */
  id: string;
  text: LayerText;
  format: Format;
  loaded: Loaded;
  years: number[];
  /** The default year: the latest with the source's usual coverage. */
  year: number;
  byYear: Record<number, ViewYear>;
  /** Class edges: four for the five sequential classes, six for the seven diverging ones. */
  edges: number[];
  ticks: string[];
}

const nameOf = (id: string) => place(id)?.name ?? id;

/** A share of the world figure, for reading: "31%", "4.2%", "under 0.1%". */
export const shareOf = (v: number, world: number | null) => (!world ? null : v > 0 && v / world < 0.0005 ? SHARE_SMALL : formatValue(v / world, { kind: 'share' }));

/** A value as the layer writes it; diverging values carry their sign ("+12%", "−8%"). */
export function valueText(p: ViewPage, v: number, id?: string, year?: number): string {
  if (v === 0 && id !== undefined && year !== undefined && p.format.kind === 'number' && p.format.words && isUnderHalf(p.loaded.indicator, id, year)) return p.format.words.under;
  const s = formatValue(v, p.format);
  return p.layer.scale === 'div' && v > 0 ? `+${s}` : s;
}

/** A value as a table cell writes it: without a unit that the column heading gives (`headUnit`). */
export const cellText = (p: ViewPage, v: number, id?: string, year?: number): string => (p.format.kind === 'number' && p.format.headUnit && v !== 0 ? formatValue(v, bare(p.format)) : valueText(p, v, id, year));

/** The colour class of a value: 1–5 sequential; 1–7 diverging, 1 at the "consumes more" end. */
export function classFor(p: ViewPage, v: number): number {
  if (p.layer.scale === 'div') return 7 - p.edges.filter((e) => v >= e).length;
  return seqSteps(p.edges.length + 1)[classOf(v, p.edges)];
}

/** A map whose largest value is more than this many times its top quintile edge gets upper bands. */
export const TAIL = 10;

/** The nearest 1, 2 or 5 times a power of ten, on a log scale: 768,000 → 1 m. */
function nearest125(v: number): number {
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].map((m) => m * p).reduce((a, b) => (Math.abs(Math.log(b / v)) < Math.abs(Math.log(a / v)) ? b : a));
}

/**
 * Quintile edges with a long tail split: when the largest value is more than TAIL times the top edge (refugees by
 * origin: the top fifth runs from 83,000 to 7.6 m; CO2: 85 Mt to 12,300 Mt), the 40th and 80th percentiles stay and two
 * upper edges are added, a third and two thirds of the way to the largest on a log scale (500,000, 2 m), so the largest
 * are told apart. Edges that are not four distinct values come back as they are.
 */
export function withTail(b: number[], max: number): number[] {
  if (b.length !== 4 || !(b[3] > 0) || max <= TAIL * b[3]) return b;
  const r = max / b[3];
  const up = [nearest125(b[3] * r ** (1 / 3)), nearest125(b[3] * r ** (2 / 3))];
  return up[0] > b[3] && up[1] > up[0] && up[1] < max ? [b[1], b[3], ...up] : b;
}

/**
 * Up to five sequential classes from the default year's values, rounded, and kept for every year: quintiles, split at
 * the top for a long tail (withTail). Edges that fall on one value are merged (AI models: most countries at 36), so
 * the map has fewer bands rather than a band twice; their colours are spread (seqSteps).
 */
export function seqEdges(values: number[]): number[] {
  const v = values.filter((x) => x > 0);
  return withTail(breaks(v), Math.max(...v));
}

function worldOf(layer: ViewLayer, year: number, rows: Row[]): { world: number | null; worldOwn: boolean } {
  const e = emissionsData();
  const own = e?.world[year];
  if (layer.indicator === 'co2' && own?.co2 != null) return { world: own.co2, worldOwn: true };
  if (layer.indicator === 'co2cum' && own?.cum != null) return { world: own.cum, worldOwn: true };
  if (layer.indicator === 'co2pc' && own?.pc != null) return { world: own.pc, worldOwn: true };
  // Cyber incidents: every incident EuRepoC coded as starting in the year, counted once however many countries it affected.
  const cyber = layer.indicator === 'cyber' ? cyberData() : null;
  if (cyber) return { world: yearTotal(cyber, year), worldOwn: true };
  // Arms: everything SIPRI lists as delivered in the period, including to and from parties that are not countries.
  const armsTotal = layer.indicator === 'armsexp5' || layer.indicator === 'armsimp5' ? armsWorld(year) : null;
  if (armsTotal !== null) return { world: armsTotal, worldOwn: true };
  const power = worldShare(layer.indicator, year);
  if (power) return { world: power.value, worldOwn: power.own };
  if (layer.sums) return { world: rows.reduce((s, r) => s + r.value, 0), worldOwn: false };
  return { world: null, worldOwn: false };
}

/** A measure only the views show (../data/view-measures.ts), loaded like a registry one. */
function viewMeasure(id: string): Loaded | null {
  const d = VIEW_MEASURES[id];
  if (!d) return null;
  const fetched = Number(refreshed([d.source].flat()[0])?.slice(0, 4));
  const values = tryLoad((raw) => d.load(raw, fetched));
  const underHalfBy = d.underHalf ? tryLoad((raw) => d.underHalf!(raw)) ?? undefined : undefined;
  return values && Object.keys(values).length ? { indicator: { ...d, load: undefined, underHalfBy }, values, years: yearsOf(values) } : null;
}

function buildPage(family: ViewFamily, layer: ViewLayer): ViewPage | null {
  const loaded = indicator(layer.indicator) ?? viewMeasure(layer.indicator);
  if (!loaded) return null;
  // A running year (launches so far this year) is left out: it would read as a fall.
  const running = layer.fullYears ? Number(refreshed([loaded.indicator.source].flat()[0])?.slice(0, 4)) : NaN;
  const c = counts(loaded);
  if (running) for (const y of [...c.keys()]) if (y >= running) c.delete(y);
  // Counts of events (launches, models) are complete once the year ends, so the latest full year is the default.
  const year = layer.fullYears ? Math.max(...c.keys()) : defaultYear(loaded);
  if (year === undefined || !c.size) return null;
  // Years up to the default one with at least half its coverage, so the slider never lands on a near-empty map; or
  // every year from the layer's own first year.
  const years = [...c.keys()].filter((y) => y <= year && (layer.from ? y >= layer.from : c.get(y)! >= 0.5 * c.get(year)!)).sort((a, b) => a - b);
  const byYear: Record<number, ViewYear> = {};
  for (const y of years) {
    const rows = ranking(loaded, y);
    byYear[y] = { year: y, rows, ...worldOf(layer, y, rows) };
  }
  const format = loaded.indicator.format;
  const edges = layer.edges ?? (layer.scale === 'div' ? DIV_EDGES : seqEdges(byYear[year].rows.map((r) => r.value)));
  // Edges as text together (edgeTexts): never "0.0 Mt", and neighbours always read differently.
  const et = layer.scale === 'div' ? [] : edgeTexts(edges, format);
  const f = (v: number) => et[edges.indexOf(v)] ?? formatValue(v, format);
  // Ticks name ranges once, with their unit ("1–7 Mt"). A diverging scale's ticks are sizes, the same on both
  // sides ("10–30%"); its two ends say the direction.
  const unitOf = format.kind === 'number' && format.unit ? ` ${format.unit}` : '';
  const bare = (v: number) => f(v).replace(unitOf, '');
  // A long unit ("TIV m") does not fit five ticks; the legend title gives it instead.
  const t = unitOf.length > 3 ? bare : f;
  const n = (v: number) => Math.round(Math.abs(v) * 100);
  const [d1, d2, d3] = [n(edges[3]), n(edges[4]), n(edges[5])];
  const side = [`${d3}%+`, `${d2}–${d3}%`, `${d1}–${d2}%`];
  const named = VIEW_TEXT[family.id].layers[layer.indicator].ticks;
  const ticks = named ?? (layer.scale === 'div'
    ? [...side, `±${d1}%`, ...[...side].reverse()]
    // Money ranges are too long for the legend ("$430 m–$1.4 bn"), so each class names its lower bound.
    : !edges.length ? []
    : format.kind === 'money' ? [`<${f(edges[0])}`, ...edges.map((x) => `${f(x)}+`)]
    : [`under ${t(edges[0])}`, ...edges.slice(0, -1).map((x, i) => `${bare(x)}–${t(edges[i + 1])}`), `${t(edges.at(-1)!)}+`]);
  return {
    family, layer, id: layer.indicator, text: VIEW_TEXT[family.id].layers[layer.indicator], format, loaded,
    years, year, byYear, edges, ticks,
  };
}

let cache: ViewPage[] | null = null;
/** Every registry map view page with data in this snapshot, in the site's order. */
export function viewPages(): ViewPage[] {
  cache ??= VIEW_FAMILIES.flatMap((f) => f.layers.map((l) => buildPage(f, l)).filter((p): p is ViewPage => p !== null));
  return cache;
}
export const viewPage = (id: string) => viewPages().find((p) => p.id === id);
export const familyPages = (family: string) => viewPages().filter((p) => p.family.id === family);

/** The year the figures are compared with: the year before, or for totals over several years the period before. */
export const prevOf = (p: ViewPage, y: number) => y - (p.layer.span ?? 1);
/** A year as the layer names it ("2021–2025" for a five-year total). */
export const yearText = (p: ViewPage, y: number) => (p.text.period ? p.text.period(y) : String(y));

/** The legend title for a year: "as of {date}" when the year is still running (src/lib/as-of.ts). */
export const legendOf = (p: ViewPage, y: number) => p.text.legend(y, asOfDate(p.loaded.indicator.id, y));

/** The change in the world figure from the year (or period) before, as a share (in points for share layers), when both have one. */
export function worldChange(p: ViewPage, y: number): number | null {
  if (p.layer.noTotalChange) return null;
  const a = p.byYear[y]?.world;
  const b = p.byYear[prevOf(p, y)]?.world;
  return a == null || b == null ? null : p.layer.points ? a - b : a && b ? a / b - 1 : null;
}

/** A change as the layer writes it: "+12%", or for share layers in percentage points ("+3.1 pts"). */
export function changeText(p: ViewPage, ch: number): string {
  const digits = p.layer.points ? 1 : 0;
  const n = new Intl.NumberFormat('en', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(Math.abs(ch * 100));
  // A change that rounds to zero has no sign ("0%", "0.0 pts").
  const sign = !/[1-9]/.test(n) ? '' : ch > 0 ? '+' : '−';
  return p.layer.points ? W.points(`${sign}${n}`) : `${sign}${n}%`;
}

/** Below this, a total in the year before (money with `millions`) is too small for a percentage change to mean anything. */
const MONEY_BASE = 1e6;

/** The place's figures this year and the year before come from analyses of different populations (food crises): the
 *  table says "Coverage changed" in place of a change. */
export const coverageBreak = (p: ViewPage, id: string, year: number) => p.family.id === 'food-crises' && coverageChangedAt(id, year, prevOf(p, year));

/** A place's change from the year before: in points for share layers, else as a share; none from a total under $1 m. */
export function placeChange(p: ViewPage, now: number, before: number): number | null {
  if (p.layer.points) return now - before;
  if (!before || (p.format.kind === 'money' && p.format.millions && Math.abs(before) < MONEY_BASE)) return null;
  return now / before - 1;
}

/** A small count's change as a difference ("+4", "−2", "0"), for layers with `diffUnder`, when the year before is under it. */
export function diffText(p: ViewPage, now: number, before: number): string | null {
  if (!p.layer.diffUnder || before >= p.layer.diffUnder) return null;
  const d = now - before;
  return `${d > 0 ? '+' : d < 0 ? '−' : ''}${formatValue(Math.abs(d), p.format)}`;
}

/** A change's size without its sign, for sentences: "4.2%", or "1.3 pts" ("1.3 percentage points" with `long`). */
export function changeSize(p: ViewPage, ch: number, long = false): string {
  if (!p.layer.points) return formatValue(Math.abs(ch), { kind: 'share' });
  const n = new Intl.NumberFormat('en', { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(Math.abs(ch * 100));
  return long ? W.pointsLong(n) : W.points(n);
}

/** No change worth a word: under half a percent, or a tenth of a point. */
export const flat = (p: ViewPage, ch: number) => Math.abs(ch) < (p.layer.points ? 0.0005 : 0.005);

/** Countries above and below zero, for a diverging layer's answer. */
export const divCounts = (y: ViewYear) => ({ up: y.rows.filter((r) => r.value > 0).length, down: y.rows.filter((r) => r.value < 0).length });

/** A year's rows without the places on the known source errors list (src/data/known-errors.ts), for sentences about the
 *  highest and the top three; their table rows stay. */
const sound = (p: ViewPage, y: ViewYear) => y.rows.filter((r) => !knownError(p.id, r.id));

/** The places ranked first to third, with every place tied at a rank in them (New Zealand and Russia, joint third, both 17):
 *  three rows, or more where a tie runs past third place. */
export const topThree = (p: ViewPage, y: ViewYear): Row[] => {
  const rows = sound(p, y);
  const top = rows.filter((r) => r.rank > 0 && r.rank <= 3);
  return top.length >= 3 ? top : rows.slice(0, 3);
};

/** The name a ranked place goes by in a sentence about a year's figure: the area its analysis covers where that is part of
 *  the country (food crises: the Gaza Strip, not Palestine), else the place's own name. */
const nameIn = (p: ViewPage, id: string, year: number, start = false): string => {
  const area = p.family?.id === 'food-crises' ? analysisIn(id, year)?.area : null;
  return inSentence(area ?? nameOf(id), start);
};

/** The dataset release behind a headline count (cyber incidents: EuRepoC's version and date), else null. */
const releaseOf = (p: ViewPage): string | null => (p.id === 'cyber' ? CYBER_TEXT.release(cyberData()?.version ?? null) : null);

/** The one-sentence answer under the title. */
export function lede(p: ViewPage, year = p.year): string | null {
  const y = p.byYear[year];
  const top = y ? sound(p, y)[0] : undefined;
  if (!top) return null;
  if (p.layer.scale === 'div') return p.text.lede({ top: '', topIn: '', value: '', year, past: year < p.year, ...divCounts(y) });
  // "The top three" is left out where a tie runs past third place: the summary names the joint ones.
  const three = topThree(p, y);
  const top3 = p.layer.sums && y.rows.length > 3 && three.length === 3 ? shareOf(three.reduce((s, r) => s + r.value, 0), y.world) ?? undefined : undefined;
  const text = p.text.lede({
    top: nameIn(p, top.id, year, true), topIn: nameIn(p, top.id, year), value: valueText(p, top.value), share: shareOf(top.value, y.world) ?? undefined, top3, year, past: year < p.year, asOf: asOfDate(p.loaded.indicator.id, year), release: releaseOf(p),
    projected: p.family.id === 'food-crises' && analysisIn(top.id, year)?.period !== 'current',
    world: y.world !== null && !p.layer.sums ? valueText(p, y.world) : undefined,
    // Banded layers: how many places are in the top band, of how many.
    ...(p.layer.edges ? { up: y.rows.filter((r) => r.value >= p.edges[3]).length, of: y.rows.length } : {}),
  });
  return `${text}${p.layer.edges ? nearMisses(p, y, year) : ''}${jointFirst(p, y, text, top.id, year)}`;
}

/** Places tied with the first on its value, named when the sentence names the first: no leader is picked by order. */
function jointFirst(p: ViewPage, y: ViewYear, text: string, topId: string, year: number): string {
  if (p.layer.neutral || p.layer.scale === 'div' || !text.includes(nameIn(p, topId, year))) return '';
  const first = sound(p, y)[0];
  const tied = sound(p, y).filter((r) => r.rank === first.rank && r.value === first.value);
  return tied.length > 1 ? ` ${W.jointFirst(tied.map((r, i) => nameIn(p, r.id, year, i === 0)))}` : '';
}

/** A count of places at or above the top band's edge is on unrounded values: places a table shows at the edge's own
 *  figure (Bolivia 79.7%, shown "80%") but below it are named, so the count and the table do not seem to disagree. */
export function nearMisses(p: ViewPage, y: ViewYear, year = p.year): string {
  const edge = p.edges[3];
  const share = p.format.kind === 'share', pct = p.format.kind === 'percent';
  if (edge === undefined || (!share && !pct)) return '';
  const shown = valueText(p, edge);
  const near = y.rows.filter((r) => r.value < edge && valueText(p, r.value) === shown);
  if (!near.length) return '';
  const exact = (v: number) => `${(share ? v * 100 : v).toFixed(1)}%`;
  return ` ${W.unrounded(near.slice(0, 3).map((r) => ({ name: nameIn(p, r.id, year), exact: exact(r.value) })), near.length - 3, shown)}`;
}

/** The summary paragraphs: the world figure and its change, the top countries, coverage and the caveats. */
export function summary(p: ViewPage, year = p.year): string[] {
  const y = p.byYear[year];
  const first: string[] = [];
  const ch = worldChange(p, year);
  if (y.world !== null && p.text.total) {
    const change = ch === null || p.id === 'co2cum' ? null : flat(p, ch) ? null : (p.text.changeIn ?? W.changeIn)(changeSize(p, ch, true), ch > 0, yearText(p, prevOf(p, year)), year);
    first.push(p.text.total(valueText(p, y.world), year, change, asOfDate(p.loaded.indicator.id, year), releaseOf(p)));
  }
  if (p.layer.scale === 'div') {
    const ends = [...y.rows.slice(0, 2), ...y.rows.slice(-2).reverse()];
    first.push(W.divTop(ends.map((r, i) => inSentence(nameOf(r.id), i === 0)), ends.map((r) => valueText(p, r.value))));
  } else if (p.layer.neutral) {
    // No top three: what the year's incidents were attributed to instead.
    const c = cyberData();
    const s = c ? yearSplit(c, year) : null;
    if (s) first.push(CYBER_TEXT.split(s, (v) => valueText(p, v)));
  } else if (p.layer.sums) {
    const top = topThree(p, y);
    const together = top.length >= 3 ? shareOf(top.reduce((s, r) => s + r.value, 0), y.world) : null;
    // Places tied on a value are one part ("New Zealand and Russia, joint third, 17 each (5.4% each)").
    const parts: string[] = [];
    for (let i = 0; i < top.length; ) {
      const tied = top.filter((r) => r.rank === top[i].rank && r.value === top[i].value);
      const names = tied.map((r, k) => nameIn(p, r.id, year, i + k === 0));
      parts.push(tied.length > 1 ? W.topJoint(names, top[i].rank, valueText(p, top[i].value), shareOf(top[i].value, y.world)) : W.topPart(names[0], valueText(p, top[i].value), shareOf(top[i].value, y.world)));
      i += tied.length;
    }
    first.push(W.top(parts, together, p.text.totalOf?.phrase));
  } else {
    first.push(W.topNoShare(sound(p, y).slice(0, 3).map((r) => W.topPart(nameIn(p, r.id, year), valueText(p, r.value), null))));
  }
  const later = p.family.id === 'electricity' ? worldLater(p.id, p.year) : null;
  if (later) first.push(later);
  const second = [W.coverage(y.rows.length, p.text.period ? p.text.period(year) : year), ...(ANSWER[p.id]?.caveats ?? []), ...(p.layer.neutral ? [CYBER_TEXT.attribution, ...cyberMethod(p)] : [])];
  return [first.join(' '), second.join(' ')];
}

/** The cyber view's method note: how many incidents the file has and how many no year can show. */
function cyberMethod(p: ViewPage): string[] {
  const c = cyberData();
  if (!c) return [];
  const u = undated(c);
  return [CYBER_TEXT.method(valueText(p, u.all), valueText(p, u.undated))];
}

/** The page's label for the indicator page link. */
export const indicatorLabel = (p: ViewPage) => INDICATOR_TEXT[p.id]?.label ?? p.text.title;

/** Places the view shows as not reported in a year (../data/not-reported.ts), hatched and left out of the ranking. */
export const unreportedIn = (p: ViewPage, year: number): NotReported[] => NOT_REPORTED.filter((n) => n.indicators.includes(p.id) && year >= n.from);

/** The map's word for them, the legend's and the tooltip's: "Partial since 2024, not ranked" or "Not reported since 2023", or the plain words when cases differ. */
export function unreportedText(p: ViewPage): { label: string; why: string } | null {
  const all = p.years.flatMap((y) => unreportedIn(p, y));
  if (!all.length) return null;
  const since = new Set(all.map((n) => n.from));
  const reasons = new Set(all.map((n) => n.reason));
  return {
    label: since.size === 1 && reasons.size === 1 ? NOT_REPORTED_TEXT.label(all[0].reason, all[0].from) : NOT_REPORTED_TEXT.plain,
    why: reasons.size === 1 ? NOT_REPORTED_TEXT.reasons[all[0].reason] ?? '' : '',
  };
}

/** The source credit, as the indicator page writes it ("Global Carbon Budget", "UNHCR; World Bank population"). */
export const creditOf = (p: ViewPage) => p.family.id === 'electricity' ? POWER_TEXT.credit : p.id === 'cyber' ? CYBER_TEXT.credit(cyberData()?.version ?? null) : SOURCE_NOTE[p.id] ?? [p.loaded.indicator.source].flat().map((s) => creditName(s)).join('; ');

export interface Parts { refugees: number; asylum: number; oip: number }

/** UNHCR's three groups behind a refugees figure (origin for "fled from", host for the hosted layers). */
export function partsOf(p: ViewPage, id: string, year: number): Parts | null {
  const d = unhcrData();
  const src = p.id === 'refout' ? d?.originParts : p.id === 'refin' || p.id === 'refinpc' ? d?.hostParts : null;
  if (!src) return null;
  const g = (s: Record<string, Record<number, number>>) => s[id]?.[year] ?? 0;
  const out = { refugees: g(src.refugees), asylum: g(src.asylum), oip: g(src.oip) };
  return out.refugees + out.asylum + out.oip > 0 ? out : null;
}

/** Below this, a figure's make-up gets no note of its own (the table and panel still split it). */
const NOTE_FROM = 100_000;

/**
 * A place's note on a view: the fixed notes (what the source leaves out), then, with `worked`, one worked out from the
 * latest year's groups when most of a large figure is asylum seekers or others in need of protection.
 */
/** A place's note for one year only: a grid operator's own figure beside Ember's on the electricity views. */
export const yearNote = (p: ViewPage, id: string, year: number): string | null => {
  if (p.family.id === 'electricity') return powerNote(id, year);
  // Food crises: the people analysed when the analysis covered part of the country, and a change of coverage from the year before.
  if (p.family.id === 'food-crises') {
    const a = analysisIn(id, year);
    const parts = [a ? analysisNote(a) : null, coverageNote(id, year, prevOf(p, year))].filter(Boolean);
    return parts.length ? parts.join(' ') : null;
  }
  return null;
};

export function placeNote(p: ViewPage, id: string, worked = true): string | null {
  const notes: string[] = [];
  const fixed = PLACE_NOTES[p.id]?.[id];
  if (fixed) notes.push(fixed);
  const x = worked ? partsOf(p, id, p.year) : null;
  if (x) {
    const total = x.refugees + x.asylum + x.oip;
    const share = (v: number) => formatValue(v / total, { kind: 'share' });
    if (total >= NOTE_FROM && x.asylum / total > 0.5) notes.push(PARTS_TEXT.mostlyAsylum(share(x.asylum), p.year));
    else if (total >= NOTE_FROM && x.oip / total > 0.5) notes.push(PARTS_TEXT.mostlyOip(share(x.oip), p.year));
  }
  return notes.length ? notes.join(' ') : null;
}
