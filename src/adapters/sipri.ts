// SIPRI Arms Transfers Database (sipri/tiv_2015-2025.csv, imported): TIV by supplier and recipient,
// one column per year of actual delivery, from SIPRI's Import/Export values download. SIPRI names countries in
// its own style. A supplier that is not a country (a non-state actor, marked *; a multinational body such as NATO or
// the UN; "unknown supplier(s)") stays in its recipient's totals as OTHER_SUPPLIER, so shares are of everything a
// country received, but is never shown as a country. A recipient that is not a country (NATO, the UN, a non-state
// actor, "unknown recipient(s)") is kept apart, in `other`, as OTHER_RECIPIENT: it counts in the world total and in
// its supplier's exports, never in a ranking or a partner list.
// A cell has three readings: blank, no deliveries identified (nothing is stored); a printed 0, deliveries under 0.5
// (kept in `under`); a number, that many. `exporters` and `importers` are the countries the file lists on each side:
// SIPRI gives each of them a value for every year, so a blank is a 0, not a missing figure.
// TIV measures military capability transferred, in millions; it is not a price.
import { csvRecords } from '../../pipeline/lib/csv.ts';
import { type Raw, matcher, num } from './core.ts';

export interface ArmsPair { year: number; from: string; to: string; tiv: number }

/** The supplier id of deliveries from anyone that is not a country; lists name it "Other or unknown suppliers". */
export const OTHER_SUPPLIER = 'other-or-unknown';
/** The recipient id of deliveries to anyone that is not a country (NATO, the UN, non-state actors, unknown). */
export const OTHER_RECIPIENT = 'other-or-unknown-recipient';
const notCountry = (name: string) => /\*$/.test(name.trim()) || /^unknown (supplier|recipient)\(s\)$/i.test(name.trim());

export interface ArmsData {
  years: number[];
  /** Deliveries to countries, in each year with a number above 0; `from` may be OTHER_SUPPLIER. */
  pairs: ArmsPair[];
  /** Deliveries to recipients that are not countries (`to` is OTHER_RECIPIENT). */
  other: ArmsPair[];
  /** Cells SIPRI printed as 0: deliveries under 0.5 million TIV (`tiv` is 0). */
  under: ArmsPair[];
  /** Countries that appear as a supplier, and as a recipient, anywhere in the file. */
  exporters: string[];
  importers: string[];
}

export function parseSipriTiv(text: string): ArmsData {
  const none: ArmsData = { years: [], pairs: [], other: [], under: [], exporters: [], importers: [] };
  const start = text.search(/^"?Supplier"?,/m);
  if (start < 0) return none;
  const rows = csvRecords(text.slice(start));
  const years = Object.keys(rows[0] ?? {}).filter((c) => /^\d{4}$/.test(c));
  const m = matcher('sipri', 'name');
  const out: ArmsData = { ...none, years: years.map(Number).sort((a, b) => a - b) };
  const exporters = new Set<string>();
  const importers = new Set<string>();
  for (const r of rows) {
    if (!r.Supplier || !r.Recipient) continue;
    const toCountry = notCountry(r.Recipient) ? null : m.match(r.Recipient);
    if (!toCountry && !notCountry(r.Recipient)) continue;
    const to = toCountry ?? OTHER_RECIPIENT;
    const from = notCountry(r.Supplier) ? OTHER_SUPPLIER : m.match(r.Supplier) ?? OTHER_SUPPLIER;
    if (from !== OTHER_SUPPLIER) exporters.add(from);
    if (to !== OTHER_RECIPIENT) importers.add(to);
    for (const y of years) {
      const v = num(r[y]);
      if (v === null) continue;
      if (v > 0) (to === OTHER_RECIPIENT ? out.other : out.pairs).push({ year: Number(y), from, to, tiv: v });
      else if (v === 0) out.under.push({ year: Number(y), from, to, tiv: 0 });
    }
  }
  return { ...out, exporters: [...exporters].sort(), importers: [...importers].sort() };
}

export const arms = (raw: Raw) => parseSipriTiv(raw.text('sipri', 'tiv_2015-2025.csv'));

/**
 * Each year's TIV by place, exported ('from') or imported ('to'): every country the file lists on that side has a value
 * for every year, 0 where SIPRI's cell is blank (no deliveries identified). `underHalf` flags (1) the country-years
 * where SIPRI printed 0 (deliveries under 0.5 million TIV) and no other delivery adds up to a figure: their value is
 * still 0, and rankings and texts read the flag. Deliveries to recipients that are not countries count in the
 * supplier's exports; deliveries from suppliers that are not countries count in the recipient's imports; neither side
 * shows them as a place.
 */
export function annualTiv(a: ArmsData, side: 'from' | 'to'): { values: Record<string, Record<number, number>>; underHalf: Record<string, Record<number, number>> } {
  const values: Record<string, Record<number, number>> = {};
  const underHalf: Record<string, Record<number, number>> = {};
  for (const id of side === 'from' ? a.exporters : a.importers) for (const y of a.years) (values[id] ??= {})[y] = 0;
  for (const p of [...a.pairs, ...a.other]) if (values[p[side]]) values[p[side]][p.year] += p.tiv;
  for (const p of a.under) if (values[p[side]]?.[p.year] === 0) (underHalf[p[side]] ??= {})[p.year] = 1;
  return { values, underHalf };
}
