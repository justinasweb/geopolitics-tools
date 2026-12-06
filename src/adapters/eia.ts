// U.S. Energy Information Administration (eia/oil_international.json, gas_international.json, oil_spot_prices.json,
// from pipeline/sources/eia.ts; the prototype's samples have the same names and format). EIA names countries by
// ISO3 code. Units as EIA reports them: oil in thousand barrels a day (reserves in billion barrels), gas in billion
// cubic metres a year (reserves in trillion cubic metres); rows in cubic feet are converted.
//
// crude_imports_us.json is EIA's US crude oil imports by country of origin, in thousand barrels a day: the flows into the
// United States on the oil map and supply chain, in place of UN Comtrade's tonnes turned into barrels (usCrude).
//
// Oil's net trade uses total petroleum and other liquids (crude plus natural gas liquids and other liquids), not
// crude alone: the United States buys crude but is a net exporter of petroleum overall.
import type { Flow } from './comtrade.ts';
import { type Raw, type Series, matcher, num, put } from './core.ts';

type Row = Record<string, string | number | null>;
interface File { response?: { data?: Row[] } }

export interface Fuel {
  production: Series;
  consumption: Series;
  reserves: Series;
  /** Output minus use: total liquids minus consumption for oil, dry gas production minus consumption for gas. */
  net: Series;
  /** EIA's own World series by year, where the file has it (the fetch asks for it from 10 Dec 2026); not its sum. */
  world?: Partial<Record<'production' | 'consumption' | 'reserves', Record<number, number>>>;
}
/** `crudeImports`, `crudeExports`: EIA's crude oil (with lease condensate) imports and exports by country, thousand barrels
 *  a day; empty in a snapshot fetched before 6 Dec 2026. */
export interface Oil extends Fuel { liquids: Series; crudeImports: Series; crudeExports: Series }
export interface Prices { brent: { date: string; value: number }[]; wti: { date: string; value: number }[] }

const BCF_TO_BCM = 0.0283168;
const metric = (v: number, unit: unknown) => (/^(BCF|TCF)$/i.test(String(unit)) ? v * BCF_TO_BCM : v);

function series(file: File, pick: (r: Row) => keyof Oil | null): Record<string, Series> {
  const m = matcher('eia', 'iso3');
  const out: Record<string, Series> = {};
  for (const r of file.response?.data ?? []) {
    const k = pick(r);
    const v = num(r.value);
    if (!k || v === null) continue;
    const id = m.match(String(r.countryRegionId ?? ''));
    if (!id) continue;
    put((out[k] ??= {}), id, Number(r.period), metric(v, r.unit));
  }
  return out;
}

/** EIA's World row (countryRegionId WORL) per series, the same units as the countries. */
function worldRows(file: File, pick: (r: Row) => keyof Oil | null): Record<string, Record<number, number>> {
  const out: Record<string, Record<number, number>> = {};
  for (const r of file.response?.data ?? []) {
    if (String(r.countryRegionId) !== 'WORL') continue;
    const k = pick(r);
    const v = num(r.value);
    if (k && v !== null) (out[k] ??= {})[Number(r.period)] = metric(v, r.unit);
  }
  return out;
}

function minus(a: Series, b: Series): Series {
  const out: Series = {};
  for (const [id, ys] of Object.entries(a)) for (const [y, v] of Object.entries(ys)) {
    const w = b[id]?.[Number(y)];
    if (w !== undefined) put(out, id, Number(y), v - w);
  }
  return out;
}

const ACT: Record<string, 'production' | 'consumption' | 'reserves'> = { Production: 'production', Consumption: 'consumption', Reserves: 'reserves' };

export function parseOil(file: File): Oil {
  const pick = (r: Row) => {
    // Crude trade: product 57 only (the all-liquids and consumption series have no such rows).
    if (String(r.productId) === '57' && /^(imports|exports)$/i.test(String(r.activityName))) return /^imports/i.test(String(r.activityName)) ? 'crudeImports' : 'crudeExports';
    const a = ACT[String(r.activityName)];
    if (!a) return null;
    // Production comes twice: crude including lease condensate, and all liquids (product 53).
    if (a === 'production' && (String(r.productId) === '53' || /^total petroleum/i.test(String(r.productName)))) return 'liquids';
    return a;
  };
  const s = series(file, pick);
  const o = { production: s.production ?? {}, liquids: s.liquids ?? {}, consumption: s.consumption ?? {}, reserves: s.reserves ?? {}, crudeImports: s.crudeImports ?? {}, crudeExports: s.crudeExports ?? {} };
  return { ...o, net: minus(o.liquids, o.consumption), world: worldRows(file, pick) };
}

export function parseGas(file: File): Fuel {
  const pick = (r: Row) => (/natural gas/i.test(String(r.productName)) ? ACT[String(r.activityName)] ?? null : null);
  const s = series(file, pick);
  const g = { production: s.production ?? {}, consumption: s.consumption ?? {}, reserves: s.reserves ?? {} };
  return { ...g, net: minus(g.production, g.consumption), world: worldRows(file, pick) };
}

export function parsePrices(file: File): Prices {
  const out: Prices = { brent: [], wti: [] };
  const key: Record<string, keyof Prices> = { RBRTE: 'brent', RWTC: 'wti' };
  for (const r of file.response?.data ?? []) {
    const k = key[String(r.series)];
    const v = num(r.value);
    if (k && v !== null) out[k].push({ date: String(r.period), value: v });
  }
  for (const k of Object.keys(out) as (keyof Prices)[]) out[k].sort((a, b) => a.date.localeCompare(b.date));
  return out;
}

export const oil = (raw: Raw) => parseOil(raw.json<File>('eia', 'oil_international.json'));
export const gas = (raw: Raw) => parseGas(raw.json<File>('eia', 'gas_international.json'));
export const oilPrices = (raw: Raw) => parsePrices(raw.json<File>('eia', 'oil_spot_prices.json'));

/** US crude oil imports by country of origin as flows into the United States (thousand barrels a day), largest first.
 *  Rows named by EIA's own "NA" (South Sudan) or another unmatched name drop out. */
export function parseUsCrude(file: File): Flow[] {
  const m = matcher('eia', 'iso3');
  const out: Flow[] = [];
  for (const r of file.response?.data ?? []) {
    const v = num(r.value);
    const name = String(r['area-name'] ?? '');
    if (v === null || !(v > 0) || !/^[A-Z]{3}$/.test(name)) continue;
    const id = m.match(name);
    if (id && id !== 'USA') out.push({ from: id, to: 'USA', amount: v, year: Number(r.period), via: 'eia' });
  }
  return out.sort((a, b) => b.amount - a.amount);
}

/** Empty when the snapshot was fetched before the file was added (10 Nov 2026): the flows stay UN Comtrade's. */
export const usCrude = (raw: Raw) => (raw.has('eia', 'crude_imports_us.json') ? parseUsCrude(raw.json<File>('eia', 'crude_imports_us.json')) : []);
