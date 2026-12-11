// The blocs views (/blocs, /blocs/{bloc}), worked out once per page from the membership table (./blocs.ts) and the
// indicator registry: each bloc's members, its combined share of the world on measures that add up (people, GDP,
// military spending, CO2, the four crops) and of each mineral's mine production, and the blocs it shares members
// with. /blocs maps how many of the groupings each country belongs to. The page template, the map layer files and
// the share images all read this.
import { BLOC_ORDER, blocs } from './blocs.ts';
import { indicator } from './data.ts';
import { defaultYear, ranking } from './stats.ts';
import { listed, mineralPages } from './minerals.ts';
import { formatShare } from './format.ts';
import { place } from './places.ts';
import { BLOCS_TEXT } from '../i18n/blocs.en.ts';
import { BLOC_TEXT } from '../i18n/map.en.ts';
import { MINERAL_TEXT, SOURCE_SHORT, SUMMARY, inSentence } from '../i18n/pages.en.ts';


/** Measures that add up across countries, so a bloc's members have a share of the world. */
export const SHARE_MEASURES = ['population', 'gdp', 'milusd', 'co2', 'wheatprod', 'maizeprod', 'riceprod', 'soyprod'];
/** Membership counts' class edges on /blocs: 1, 2–3, 4–5, 6–7, 8+. */
export const COUNT_EDGES = [2, 4, 6, 8];
export const countClass = (n: number) => 1 + COUNT_EDGES.filter((e) => n >= e).length;

export interface BlocShare {
  /** Registry measure id, or "mineral:{id}". */
  id: string;
  share: number;
  year: number;
  /** Members with a figure, of all members. */
  have: number;
  of: number;
  /** A mineral share built from figures USGS marks as estimated. */
  estimated?: boolean;
  /** A mineral's measure: mine production, or primary production (gallium), which is produced, not mined. */
  measure?: 'mine' | 'primary';
}

/** From this share, a mineral's members "produce nearly all" of it: USGS's world figures are rounded (gallium's 900,000 kg),
 *  so members' own figures can add to 100% or a little over, which no share of the world can be. */
export const NEARLY_ALL = 0.995;
export const nearlyAll = (s: BlocShare) => s.share >= NEARLY_ALL;

export interface BlocPage {
  id: string;
  members: string[];
  /** Members, most populous first. */
  byPopulation: string[];
  shares: BlocShare[];
  /** Minerals where the members mine at least 1% of the world, largest share first. */
  minerals: BlocShare[];
  /** Other blocs with members in common: [bloc, shared members], most shared first. */
  overlaps: { id: string; shared: string[] }[];
}

const nameOf = (id: string) => place(id)?.name ?? id;

/** A measure's latest usual year, every country's figure in that year only (a member with none is not counted, and the
 *  lede says how many have one), and the world sum of the same year. */
const measureCache = new Map<string, { year: number; by: Map<string, number>; world: number } | null>();
function measure(id: string) {
  if (measureCache.has(id)) return measureCache.get(id)!;
  const l = indicator(id);
  const year = l ? defaultYear(l) : undefined;
  let out = null;
  if (l && year !== undefined) {
    const rows = ranking(l, year);
    out = { year, by: new Map(rows.map((r) => [r.id, r.value])), world: rows.reduce((s, r) => s + r.value, 0) };
  }
  measureCache.set(id, out);
  return out;
}

/** The members' combined share of the world on a measure that adds up, or null without data. */
export function shareOn(id: string, members: string[]): BlocShare | null {
  const m = measure(id);
  if (!m || !m.world) return null;
  const have = members.filter((x) => m.by.has(x));
  if (!have.length) return null;
  return { id, share: have.reduce((s, x) => s + m.by.get(x)!, 0) / m.world, year: m.year, have: have.length, of: members.length };
}

/** A member's own share of the bloc's total on a measure (its weight inside the bloc). */
export function weightIn(id: string, place: string, members: string[]): number | null {
  const m = measure(id);
  const v = m?.by.get(place);
  if (!m || v === undefined) return null;
  const total = members.reduce((s, x) => s + (m.by.get(x) ?? 0), 0);
  return total ? v / total : null;
}
export const measureYear = (id: string) => measure(id)?.year ?? null;
export const valueOf = (id: string, place: string) => measure(id)?.by.get(place) ?? null;

function buildPage(id: string, members: string[], all: Map<string, string[]>): BlocPage {
  const pop = measure('population');
  const byPopulation = [...members].sort((a, b) => (pop?.by.get(b) ?? -1) - (pop?.by.get(a) ?? -1) || nameOf(a).localeCompare(nameOf(b)));
  const shares = SHARE_MEASURES.map((m) => shareOn(m, members)).filter((s): s is BlocShare => s !== null);
  const minerals = mineralPages().map((p): BlocShare | null => {
    const l = listed(p.latest).filter((x) => x.place && members.includes(x.place));
    if (!l.length) return null;
    return { id: `mineral:${p.id}`, share: l.reduce((s, x) => s + (x.share ?? 0), 0), year: p.latest.year, have: l.length, of: members.length, estimated: Boolean(p.latest.estimated || l.some((x) => x.estimated)), measure: p.mineral.measure };
  }).filter((s): s is BlocShare => s !== null && s.share >= 0.01).sort((a, b) => b.share - a.share);
  const overlaps = [...all].filter(([b]) => b !== id).map(([b, m]) => ({ id: b, shared: m.filter((x) => members.includes(x)) }))
    .filter((o) => o.shared.length).sort((a, b) => b.shared.length - a.shared.length || BLOC_ORDER.indexOf(a.id) - BLOC_ORDER.indexOf(b.id));
  return { id, members, byPopulation, shares, minerals, overlaps };
}

let cache: BlocPage[] | null = null;
/** Every bloc's page, in BLOC_ORDER. */
export function blocPages(): BlocPage[] {
  if (cache) return cache;
  const all = blocs();
  cache = [...all].map(([id, m]) => buildPage(id, m, all));
  return cache;
}
export const blocPage = (id: string) => blocPages().find((p) => p.id === id);

/** The blocs a place belongs to, in BLOC_ORDER. */
export function blocsOf(id: string): string[] {
  return [...blocs()].filter(([, m]) => m.includes(id)).map(([b]) => b);
}

/** Every place in at least one bloc, with its count, most first. */
export function membershipCounts(): { id: string; n: number }[] {
  const c = new Map<string, number>();
  for (const m of blocs().values()) for (const x of m) c.set(x, (c.get(x) ?? 0) + 1);
  return [...c].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n || nameOf(a.id).localeCompare(nameOf(b.id)));
}

/** The view's answer in one sentence (/blocs: who belongs to most; a grouping: its members and their weight): its page
 *  shows it under the title and its hub card as the headline. */
export function blocLede(id: string): string | null {
  if (id === 'all') {
    const counts = membershipCounts();
    const most = counts.filter((c) => c.n === counts[0]?.n);
    return BLOCS_TEXT.allLede(counts.length, most.map((c, i) => inSentence(place(c.id)?.name ?? c.id, i === 0)), counts[0]?.n ?? 0);
  }
  const p = blocPage(id);
  if (!p) return null;
  const pop = p.shares.find((s) => s.id === 'population');
  const gdp = p.shares.find((s) => s.id === 'gdp');
  // Members without a figure: the fewest either share covers, said beside the shares.
  const low = [pop, gdp].filter((s): s is BlocShare => !!s && s.have < s.of).sort((a, b) => a.have - b.have)[0];
  return BLOCS_TEXT.lede(id, BLOC_TEXT[id] ?? id, p.members.length, pop ? formatShare(pop.share) : null, gdp ? formatShare(gdp.share) : null, pop?.year ?? null,
    low ? BLOCS_TEXT.have(id, low.have, low.of) : undefined);
}

/**
 * The summary's mineral sentences: mined minerals, then those USGS counts as primary production (gallium), each with
 * its own verb, year and "estimated" where USGS estimates the figures, as the country pages write them: "Together
 * they mine 79% of the world’s tungsten (USGS, 2025, estimated). They produce 99% of the world’s primary gallium (…)."
 */
export function mineralSentences(ms: BlocShare[]): string[] {
  const T = BLOCS_TEXT;
  const name = (s: BlocShare) => `${s.measure === 'primary' ? 'primary ' : ''}${MINERAL_TEXT[s.id.slice(8)] ?? s.id.slice(8)}`;
  const usgs = (xs: BlocShare[]) => `${SOURCE_SHORT['usgs-minerals']}, ${xs[0].year}${xs.some((x) => x.estimated) ? `, ${SUMMARY.estimated}` : ''}`;
  const groups = [ms.filter((s) => s.measure !== 'primary'), ms.filter((s) => s.measure === 'primary')].filter((g) => g.length);
  return groups.map((g, i) => T.summaryMinerals(g.map((s) => T.mineralPart(formatShare(s.share), name(s), nearlyAll(s))), g[0].measure === 'primary', i === 0, usgs(g)));
}
