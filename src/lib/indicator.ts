// What an indicator page shows, worked out once per measure: the common year, both rankings (that year for all,
// and latest available up to two years back), coverage, the median and five highest over time, and whether the
// page is indexed.
import { INDICATORS, isUnderHalf, statusAt, type Indicator, type Loaded, type ValueStatus } from '../data/indicators.ts';
import { indicator, licenceOf } from './data.ts';
import { SHOWN_ONLY_INDICATORS } from '../data/licences.ts';
import { bare, formatValue } from './format.ts';
import { asOfDate } from './as-of.ts';
import { place } from './places.ts';
import { ANSWER, DEFAULT_VERB, INDICATOR_PAGE, inSentence, list } from '../i18n/pages.en.ts';
import { tagged } from '../i18n/en.ts';
import { areaAt, coverageChangedAt, foodTags, ofAnalysedAt, periodAt } from './hunger.ts';
import type { Status } from './tags.ts';
import { counts, defaultYear, median, preliminaryYears, ranked, ranking, type Row } from './stats.ts';

/** Fewer reporting places than this in the common year, and the page is built but not indexed. */
export const INDEX_MIN_PLACES = 20;
/** How far "latest available" reaches back. */
export const FALLBACK_YEARS = 2;
/** How many years the trend shows. */
export const TREND_YEARS = 15;

export interface IndicatorModel {
  indicator: Indicator;
  loaded: Loaded;
  source: string;
  sources: string[];
  year: number;
  common: Row[];
  latest: Row[];
  /** Places with a value somewhere: the denominator of the coverage note. */
  reporting: number;
  possible: number;
  preliminary: number[];
  trend: { years: number[]; median: (number | null)[]; top: { id: string; values: (number | null)[] }[] };
  indexed: boolean;
}

const cache = new Map<string, IndicatorModel | null>();

export function indicatorModel(id: string): IndicatorModel | null {
  if (cache.has(id)) return cache.get(id)!;
  const l = indicator(id);
  let out: IndicatorModel | null = null;
  const year = l ? defaultYear(l) : undefined;
  if (l && year !== undefined) {
    const common = ranking(l, year);
    const latest = ranking(l, year, FALLBACK_YEARS);
    const actualYears = [...counts(l).keys()].sort((a, b) => a - b).filter((y) => y <= year);
    const years = l.indicator.static ? [] : actualYears.slice(-TREND_YEARS);
    const top = common.slice(0, 5).map((r) => ({ id: r.id, values: years.map((y) => l.values[r.id]?.[y] ?? null) }));
    const src = INDICATORS[id].source;
    const sources = Array.isArray(src) ? src : [src];
    out = {
      indicator: INDICATORS[id], loaded: l, source: sources[0], sources, year, common, latest,
      reporting: common.length, possible: Object.keys(l.values).filter(ranked).length, preliminary: preliminaryYears(l),
      trend: { years, median: years.map((y) => median(l, y)), top },
      indexed: common.length >= INDEX_MIN_PLACES,
    };
  }
  cache.set(id, out);
  return out;
}

/** A figure as written: its format's words for a 0 SIPRI printed as under 0.5 million TIV, else formatValue. */
export const textAt = (ind: Indicator, id: string, year: number, value: number, cell = false): string =>
  value === 0 && ind.format.kind === 'number' && ind.format.words && isUnderHalf(ind, id, year) ? ind.format.words.under : formatValue(value, cell ? bare(ind.format) : ind.format);

/** A figure's tags where it is shown beside its value: the registry's one (statusAt), or for the food crisis measures
 *  their own from the analysis behind them (./hunger.ts: Part of country, Period ended). */
export function tagsAt(ind: Indicator, id: string, year: number): Status[] {
  if (ind.source === 'ipc') return foodTags(id, year);
  const s = statusAt(ind, id, year);
  return s ? [s] : [];
}

/** The area a figure's analysis covers, said beside it ("Gaza Strip only"): the food crisis measures only. */
export const areaFor = (ind: Indicator, id: string, year: number): string | null => (ind.source === 'ipc' ? areaAt(id, year) : null);

/** Everything said beside a figure (FigureLabels): its tags, the area its analysis covers, from an analysis of part of a
 *  country the people it covered, and the analysis's period. */
export const labelsAt = (ind: Indicator, id: string, year: number) => ({
  tags: tagsAt(ind, id, year), area: areaFor(ind, id, year),
  of: ind.source === 'ipc' ? ofAnalysedAt(id, year) : null, period: ind.source === 'ipc' ? periodAt(id, year) : null,
});

/** Where a line of the measure over `years` does not join (../linechart.ts `breaks`): the food crisis measures, between
 *  two years whose analyses covered different populations. */
export const breaksFor = (ind: Indicator, id: string, years: number[], values: (number | null)[]): number[] =>
  ind.source !== 'ipc' ? [] : years.flatMap((yr, i) => (i > 0 && values[i] != null && values[i - 1] != null && coverageChangedAt(id, yr, years[i - 1]) ? [i] : []));

/** A figure's tag, as the CSV gives it: an estimate or projection (statusAt), else preliminary in the source's preliminary years. */
export const tagOf = (m: IndicatorModel, id: string, year: number): ValueStatus | 'preliminary' | undefined =>
  statusAt(m.indicator, id, year) ?? (m.preliminary.includes(year) ? 'preliminary' : undefined);

/**
 * The page's answer: the place ranked first, with the indicator's verb ("In 2024, Ukraine spent the largest…").
 * With `withTag`, a tagged figure says so in words (the share image); the page shows the tag beside the sentence.
 */
export function answerFor(m: IndicatorModel, withTag = false): string {
  const top = m.common[0];
  if (!top) return '';
  const name = place(top.id)?.name ?? top.id;
  // A figure counted on a day (satellites in the catalogue's running year, the Entity List) says so: "As of 27 Nov 2026".
  const asOf = asOfDate(m.indicator.id, top.year);
  const verb = (asOf ? ANSWER[m.indicator.id]?.asOfVerb : undefined) ?? ANSWER[m.indicator.id]?.verb ?? DEFAULT_VERB;
  const value = tagged(formatValue(top.value, m.indicator.format), withTag ? tagOf(m, top.id, top.year) : undefined);
  // Joint leaders are all named (never an arbitrary first of them): the ones the ranking puts first with the same value.
  const joint = m.common.filter((r) => r.rank === top.rank && r.value === top.value);
  if (joint.length > 1) {
    const names = list(joint.map((r, i) => inSentence(place(r.id)?.name ?? r.id, i === 0 && m.indicator.static)));
    return INDICATOR_PAGE.answerJoint(names, verb, value, m.indicator.static ? undefined : top.year, asOf);
  }
  const sentence = ANSWER[m.indicator.id]?.sentence;
  if (sentence) return sentence(inSentence(name), value, inSentence(name, true), m.indicator.static ? undefined : top.year);
  return m.indicator.static ? INDICATOR_PAGE.answerStatic(inSentence(name, true), verb, value) : INDICATOR_PAGE.answer(inSentence(name), verb, value, top.year, asOf);
}

/** Whether the indicator page offers a CSV: every source behind it allows downloads (licence table) and the measure is
 *  not shown only (SHOWN_ONLY_INDICATORS: the military spending series, under SIPRI's terms). */
export const csvAllowed = (m: IndicatorModel) => !SHOWN_ONLY_INDICATORS.includes(m.indicator.id) && m.sources.every((s) => licenceOf(s)?.downloads === 'yes');
