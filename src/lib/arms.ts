// Arms transfers (SIPRI, ../adapters/sipri.ts) as five-year totals, the way SIPRI compares them: deliveries are lumpy,
// so every figure on the arms views is the sum over the five years ending in a year. Only these derived totals are
// shown, never the yearly rows, as SIPRI's terms ask.
import { OTHER_RECIPIENT, OTHER_SUPPLIER, arms, type ArmsData, type ArmsPair } from '../adapters/sipri.ts';
import { sumPairs, type Pair } from '../data/flows.ts';
import { ARMS_TEXT } from '../i18n/arms.en.ts';
import { shared } from './data.ts';

export const SPAN = 5;

/** "2021–2025" for the period ending in 2025. */
export const armsPeriod = (end: number) => `${end - SPAN + 1}–${end}`;

/** The years that end a full five-year period inside the data. */
export function periodEnds(years: number[]): number[] {
  if (!years.length) return [];
  const first = Math.min(...years) + SPAN - 1;
  return years.filter((y) => y >= first).sort((a, b) => a - b);
}

/** Supplier → recipient totals over the period ending in a year, largest first. */
export function windowPairs(pairs: ArmsPair[], end: number): Pair[] {
  return sumPairs(pairs.filter((p) => p.year > end - SPAN && p.year <= end), (p) => p.tiv);
}

/** Supplier → recipient totals over the period, with the deliveries to recipients that are not countries (NATO, the UN,
 *  non-state actors, unknown): every row of SIPRI's file, so a country's exports and the world total are complete. */
export const windowAll = (a: ArmsData, end: number): Pair[] => windowPairs([...a.pairs, ...a.other], end);

/** Each place's exports (side 'from') or imports ('to') over the period. Deliveries from suppliers that are not a
 *  country count in the recipient's imports, never as a place's exports, and deliveries to recipients that are not a
 *  country count in the supplier's exports, never as a place's imports. */
export function totalsBy(pairs: Pair[], side: 'from' | 'to'): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of pairs) if (p[side] !== OTHER_SUPPLIER && p[side] !== OTHER_RECIPIENT) out[p[side]] = (out[p[side]] ?? 0) + p.amount;
  return out;
}

/** Everything SIPRI lists as delivered in the period, to anyone from anyone: the world total shares are taken of. */
export const worldTotal = (a: ArmsData, end: number) => windowAll(a, end).reduce((t, p) => t + p.amount, 0);

// European countries for the supplier groups: Europe other than Russia (a group of its own) and Türkiye.
const EUROPE = new Set([
  'ALB', 'AND', 'AUT', 'BEL', 'BGR', 'BIH', 'BLR', 'CHE', 'CYP', 'CZE', 'DEU', 'DNK', 'ESP', 'EST', 'FIN', 'FRA', 'GBR', 'GRC',
  'HRV', 'HUN', 'IRL', 'ISL', 'ITA', 'LIE', 'LTU', 'LUX', 'LVA', 'MCO', 'MDA', 'MKD', 'MLT', 'MNE', 'NLD', 'NOR', 'POL', 'PRT',
  'ROU', 'SMR', 'SRB', 'SVK', 'SVN', 'SWE', 'UKR', 'XKX',
]);
export const SUPPLIER_GROUPS = ['USA', 'CHN', 'RUS', 'europe', 'other'] as const;
export type SupplierGroup = (typeof SUPPLIER_GROUPS)[number];
export const groupOf = (id: string): SupplierGroup => (id === 'USA' || id === 'CHN' || id === 'RUS' ? id : EUROPE.has(id) ? 'europe' : 'other');

/** An importer's suppliers by group over the period: amount and share of its imports, in the fixed order. */
export function supplierMix(pairs: Pair[], id: string): { group: SupplierGroup; amount: number; share: number }[] {
  const by: Partial<Record<SupplierGroup, number>> = {};
  let total = 0;
  for (const p of pairs) {
    if (p.to !== id) continue;
    const g = groupOf(p.from);
    by[g] = (by[g] ?? 0) + p.amount;
    total += p.amount;
  }
  if (!total) return [];
  return SUPPLIER_GROUPS.filter((g) => by[g]).map((g) => ({ group: g, amount: by[g]!, share: by[g]! / total }));
}

const armsData = shared(arms);

/** SIPRI publishes each March, with deliveries to the end of the year before: "March 2026" for data to 2025. */
export function armsEdition(): string | null {
  const y = armsData()?.years.at(-1);
  return y ? `March ${y + 1}` : null;
}

/** A source line's parts for arms: the delivery period or years, and the edition, which can be revised. */
export const armsParts = (period: string, annual = false): string[] => [annual ? ARMS_TEXT.deliveriesIn(period) : ARMS_TEXT.deliveries(period), ...(armsEdition() ? [ARMS_TEXT.edition(armsEdition()!)] : [])];

/** The five-year periods the data covers, each with its supplier → recipient totals between countries (`pairs`) and
 *  with the deliveries to recipients that are not countries (`all`). */
export function armsPeriods(): { end: number; pairs: Pair[]; all: Pair[] }[] {
  const a = armsData();
  if (!a) return [];
  return periodEnds(a.years).map((end) => ({ end, pairs: windowPairs(a.pairs, end), all: windowAll(a, end) }));
}

/** The world total of the period ending in `end`, null when the data has none. */
export const armsWorld = (end: number): number | null => {
  const a = armsData();
  return a && periodEnds(a.years).includes(end) ? worldTotal(a, end) : null;
};
