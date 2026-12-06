// Ember yearly electricity generation (ember/electricity_generation_yearly.json and, when fetched,
// electricity_generation_world.json, from pipeline/sources/ember.ts; the prototype's sample has the same name and
// format). Ember names countries by ISO3 code. Generation is in terawatt-hours; shares are worked out here from the
// nine series, as fractions, so they always add up.
//
// The nine series are folded into seven groups for the mix (spec: "power mix in seven groups"): gas and the
// small "other fossil" (mostly oil) together, bioenergy with other renewables. The gas layer maps gas alone.
//
// Ember leaves a series' row out rather than leaving its value blank. Before a series first appears, or after years
// it was 0, that means nothing was generated. A year without a series the place reported above zero in an earlier
// year is incomplete: its total would be the parts that are there and the missing part would read as 0%, so the
// whole year is left out (dropIncomplete).
import { type Raw, type Series, matcher, num, put } from './core.ts';

type Row = Record<string, string | number | boolean | null>;
interface File { data?: Row[] }

export const GROUPS = ['coal', 'gas', 'nuclear', 'hydro', 'wind', 'solar', 'other'] as const;
export type Group = (typeof GROUPS)[number];
export const GROUP_OF: Record<string, Group> = {
  Coal: 'coal', Gas: 'gas', 'Other fossil': 'gas', Nuclear: 'nuclear', Hydro: 'hydro', Wind: 'wind', Solar: 'solar', Bioenergy: 'other', 'Other renewables': 'other',
};
const LOW_CARBON = new Set(['Nuclear', 'Hydro', 'Wind', 'Solar', 'Bioenergy', 'Other renewables']);

/** One place's (or the world's) generation in a year, in TWh, rounded by Ember to 0.01 (a 0.004 TWh solar plant is 0). `pct`:
 *  Ember's own share of generation for each series as a fraction (share_of_generation_pct, to 0.01 points), which is
 *  exact where the TWh are not; absent from a mix the countries are added up into (the world, without Ember's row). */
export interface Mix { total: number; groups: Record<Group, number>; series: Record<string, number>; pct?: Record<string, number>; zeroed?: string[] }

export interface Power {
  /** By place and year. */
  mix: Record<string, Record<number, Mix>>;
  /** Ember's own World figure by year, when the snapshot has it. */
  world: Record<number, Mix>;
  /** The years Ember has a place in but this site leaves out because a series is missing (dropIncomplete), and the last
   *  year it has any figure for: the two kinds of gap ("Fuel breakdown incomplete", "No annual data after {year}"). */
  gaps: Record<string, { incomplete: number[]; last: number }>;
}

/** A series that was always tiny: when it is missing from a year, it counts as 0 if its largest earlier share of that
 *  place's generation was under this. The UK's "Other renewables" (0.01 TWh in 2018–19, then no row). */
export const TINY_SERIES = 0.005;

const empty = (): Mix => ({ total: 0, groups: Object.fromEntries(GROUPS.map((g) => [g, 0])) as Record<Group, number>, series: {} });

function add(into: Record<number, Mix>, r: Row) {
  const s = String(r.series);
  const g = GROUP_OF[s];
  const v = num(r.generation_twh);
  const y = Number(r.date);
  if (!g || v === null || !Number.isFinite(y)) return;
  const m = (into[y] ??= empty());
  m.total += v;
  m.groups[g] += v;
  m.series[s] = (m.series[s] ?? 0) + v;
  const p = num(r.share_of_generation_pct);
  if (p !== null) (m.pct ??= {})[s] = ((m.pct[s] ?? 0) + p / 100);
}

/** Years that lack a series reported above zero in an earlier year. A series whose largest earlier share of its year's
 *  generation was under TINY_SERIES counts as 0 there, and the year is kept (`zeroed` names it, for the note); any other
 *  missing series makes the year incomplete: it is removed, and returned. */
function dropIncomplete(years: Record<number, Mix>): number[] {
  const biggest = new Map<string, number>();
  const dropped: number[] = [];
  for (const y of Object.keys(years).map(Number).sort((a, b) => a - b)) {
    const m = years[y];
    const missing = [...biggest.keys()].filter((s) => !(s in m.series));
    const material = missing.filter((s) => biggest.get(s)! >= TINY_SERIES);
    for (const [s, v] of Object.entries(m.series)) if (v > 0 && m.total > 0) biggest.set(s, Math.max(biggest.get(s) ?? 0, v / m.total));
    if (material.length) { delete years[y]; dropped.push(y); }
    else if (missing.length) m.zeroed = missing;
  }
  return dropped;
}

export function parseEmber(countries: File, world?: File): Power {
  const m = matcher('ember', 'iso3');
  const mix: Power['mix'] = {};
  for (const r of countries.data ?? []) {
    if (r.is_aggregate_entity === true || r.is_aggregate_series === true) continue;
    const id = m.match(String(r.entity_code ?? r.entity ?? ''));
    if (id) add((mix[id] ??= {}), r);
  }
  const w: Power['world'] = {};
  for (const r of world?.data ?? []) if (r.is_aggregate_series !== true) add(w, r);
  const gaps: Power['gaps'] = {};
  for (const [id, years] of Object.entries(mix)) {
    const all = Object.keys(years).map(Number);
    const incomplete = dropIncomplete(years);
    gaps[id] = { incomplete, last: Math.max(...all, ...incomplete) };
  }
  dropIncomplete(w);
  return { mix, world: w, gaps };
}

export function ember(raw: Raw): Power {
  const f = 'electricity_generation_yearly.json';
  if (!raw.has('ember', f)) throw new Error('ember/ is not in the snapshot');
  const w = 'electricity_generation_world.json';
  return parseEmber(raw.json<File>('ember', f), raw.has('ember', w) ? raw.json<File>('ember', w) : undefined);
}

/** A share of generation (0–1) or the total, by place and year. Places that generated nothing are left out. */
export type Measure = 'total' | 'lowcarbon' | 'windsolar' | 'coal' | 'gas' | 'nuclear';
export function partOf(m: Mix, measure: Measure): number {
  if (measure === 'total') return m.total;
  // Ember's own shares where the row has them: summed over the series of a group they are exact to 0.01 points each.
  const s = (names: string[]) => names.reduce((a, n) => a + ((m.pct ? m.pct[n] : m.series[n]) ?? 0), 0);
  if (m.pct) return measure === 'lowcarbon' ? s([...LOW_CARBON]) : measure === 'windsolar' ? s(['Wind', 'Solar']) : measure === 'coal' ? s(['Coal']) : measure === 'gas' ? s(['Gas']) : s(['Nuclear']);
  const twh = measure === 'lowcarbon' ? s([...LOW_CARBON]) : measure === 'windsolar' ? s(['Wind', 'Solar']) : measure === 'coal' ? s(['Coal']) : measure === 'gas' ? s(['Gas']) : s(['Nuclear']);
  return twh / m.total;
}

export function powerSeries(p: Power, measure: Measure): Series {
  const out: Series = {};
  for (const [id, years] of Object.entries(p.mix)) for (const [y, m] of Object.entries(years)) if (m.total > 0) put(out, id, Number(y), partOf(m, measure));
  return out;
}

/** The share of each of the seven groups (fractions), from Ember's own shares where there are any, else from the TWh. */
export function groupShares(m: Mix): Record<Group, number> {
  const out = Object.fromEntries(GROUPS.map((g) => [g, 0])) as Record<Group, number>;
  if (m.pct) { for (const [s, v] of Object.entries(m.pct)) if (GROUP_OF[s]) out[GROUP_OF[s]] += v; }
  else if (m.total) for (const g of GROUPS) out[g] = m.groups[g] / m.total;
  return out;
}

/** Place-years where the share worked out from Ember's rounded TWh and Ember's own share differ by more than `points`
 *  (percentage points), for each measure: the small systems, where 0.004 TWh reads as 0. */
export function shareDiffs(p: Power, points = 1): { id: string; year: number; measure: Measure; ours: number; ember: number }[] {
  const out: { id: string; year: number; measure: Measure; ours: number; ember: number }[] = [];
  for (const [id, years] of Object.entries(p.mix)) {
    for (const [y, m] of Object.entries(years)) {
      if (!m.pct || !(m.total > 0)) continue;
      for (const measure of ['lowcarbon', 'windsolar', 'coal', 'gas', 'nuclear'] as const) {
        const ember = partOf(m, measure);
        const ours = partOf({ ...m, pct: undefined }, measure);
        if (Math.abs(ours - ember) * 100 > points) out.push({ id, year: Number(y), measure, ours, ember });
      }
    }
  }
  return out;
}
