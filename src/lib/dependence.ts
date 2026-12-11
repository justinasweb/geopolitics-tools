// "Dependencies at a glance": one row per resource, the same ten as the Dependencies tool. Dependence is net
// imports as a share of use (Methodology, "Import reliance"); for crops and fertilisers use is supply, production plus
// net imports, as FAOSTAT's trade covers every use and its fertiliser use only farms. Arms and chips show supplier
// concentration only.
// Rows whose source is not in the snapshot yet (oil and gas: EIA, partners from UN Comtrade; chips: UN Comtrade) say so.
import { food, type Balance, type Crop } from '../adapters/faostat.ts';
import { gas, oil, type Fuel, type Oil } from '../adapters/eia.ts';
import { FLOWS, loadFlows, topSupplier, type Flows } from '../data/flows.ts';
import { OTHER_SUPPLIER } from '../adapters/sipri.ts';
import { shared } from './data.ts';
import { place } from './places.ts';
import { DEP_TEXT, RESOURCE_TEXT, SOURCE_SHORT, inSentence, onSupply } from '../i18n/pages.en.ts';
import { ENERGY_TEXT } from '../i18n/energy.en.ts';
import { amount as energyAmount, gasLeftOutLines, gasMissing, overFull } from './energy.ts';
import { coverBand, type CoverBand } from './dependencies/model.ts';

export const RESOURCES = ['oil', 'gas', 'wheat', 'maize', 'rice', 'soy', 'potash', 'phosphate', 'arms', 'chips'] as const;
export type Resource = (typeof RESOURCES)[number];
export type DepTag = 'most' | 'some' | 'self' | 'exp';

/** Thresholds on import reliance, written out in Methodology. `excess`: net imports above use by more than this share
 *  give no figure (goods passing through or changes in stocks, which the data do not tell apart). Exports above production plus
 *  imports give none at any margin: the balance would put use, or supply, at zero. */
export const THRESHOLDS = { most: 0.5, self: 0.15, excess: 0.1 };
/** A balance more than this many years before the latest any place has for its resource is old: shown with its year
 *  and "No recent data", out of the tool's sort and rankings and a country page's lead imports (Martinique's oil, 2010). */
export const OLD_YEARS = 10;

export function tagFor(reliance: number): DepTag {
  if (reliance >= THRESHOLDS.most) return 'most';
  if (reliance >= THRESHOLDS.self) return 'some';
  if (reliance >= -THRESHOLDS.self) return 'self';
  return 'exp';
}

export interface DepRow {
  resource: Resource;
  /** No data yet (source waiting on a key), or the source has no row for this country. */
  state: 'ok' | 'pending' | 'none';
  /** Arms: the recorded imports (million TIV) of a place whose deliveries are all from other or unknown suppliers, so no
   *  supplier is named (SIPRI records Yemen's 2021–2025 imports that way). */
  unknownTotal?: number;
  source: string;
  year?: number;
  period?: string;
  /** Net imports ÷ use; negative for a net exporter. */
  reliance?: number;
  /** Net exports ÷ production, for exporters. */
  exportShare?: number;
  tag?: DepTag;
  /** Arms and chips: the main supplier and its share of imports. */
  main?: { id: string; share: number };
  /** Arms: the share of imports from suppliers that are not countries or are unknown, when it is larger than the main
   *  (largest named) supplier's: SIPRI records Libya's imports mostly from unknown suppliers. */
  unknown?: number;
  /** Food, fuel and fertiliser importers: the main supplier and its share of imports, from the trade flows. */
  top?: { id: string; share: number };
  /** Main suppliers, or buyers for an exporter. */
  partners: string[];
  buyers?: boolean;
  /** Use is zero, so no share. */
  noUse?: boolean;
  /** Net imports exceed use by more than THRESHOLDS.excess, or exports exceed production plus imports at all: no share, so
   *  out of rankings by share and lead imports. 'imports' has no tag; 'exports' is tagged an exporter, with buyers. */
  excess?: 'imports' | 'exports';
  /** Crops: FAOSTAT lists trade but no production for the place, so production counts as 0 ("FAOSTAT lists no production"). */
  noProduction?: true;
  /** The source flags a figure the row uses as its estimate or imputation (FAOSTAT flags E and I): the Estimate label. */
  estimated?: true;
  /** Oil and gas: the row's year is EIA's latest, which EIA marks preliminary: the Preliminary label. */
  preliminary?: true;
  /** Oil and gas: how much of the net imports (net exports, for buyers) the flows reported for the place cover, and what
   *  that makes of the supplier list: shown (full), shown with the coverage (partial), or not named (thin: `top` and
   *  `partners` are then empty, and `missing` names the routes known to be left out). */
  coverage?: { share: number | null; band: CoverBand; missing: string[]; silent?: true };
  /** The place this row is for (set by dependencies()). */
  place?: string;
  /** Where the partners and the main supplier come from, when it is a trade source with its own period; `mirror`:
   *  the flows shown whose amount is the exporter's report (mirror data), named ("United States → Mexico"). */
  partnersFrom?: { source: string; period: string; mirror?: string[]; over?: string[]; leftOut?: string[]; via?: string[] };
  /** The balance is more than OLD_YEARS before the latest year any place has for this resource. */
  old?: true;
  /** Potash: the balance year's production is USGS's, FAOSTAT's own estimate being far from it (usgsPotash in
   *  src/adapters/faostat.ts). */
  usgsProduction?: true;
}

/**
 * The imports a country page names first: the largest by share of use, then the largest fuel (oil, gas) the place
 * imports most of, when that is another row. Germany: rice (100%), then gas (95%).
 */
export function leadImports(deps: DepRow[]): DepRow[] {
  const most = deps.filter((d) => d.state === 'ok' && d.tag === 'most' && d.reliance !== undefined && !d.old).sort((a, b) => b.reliance! - a.reliance!);
  if (!most.length) return [];
  const fuel = most.find((d) => d.resource === 'oil' || d.resource === 'gas');
  return fuel && fuel !== most[0] ? [most[0], fuel] : [most[0]];
}

/** The notes an old row carries: no recent data, and partners from a much later year (UAE wheat: 2008, 2023). */
export function oldNotes(r: DepRow): string[] {
  const out: string[] = [];
  if (r.old && r.year !== undefined) out.push(DEP_TEXT.noRecent(r.year));
  const py = Number(r.partnersFrom?.period);
  if (r.year !== undefined && r.partners.length && py - r.year > OLD_YEARS) out.push(DEP_TEXT.partnersLater(py, py - r.year));
  return out;
}

/** A row's source and year as its line reads: "EIA, use 2024 · UN Comtrade, imports 2025"; null without figures. */
export function rowSource(r: DepRow): string | null {
  const short = (s: string) => SOURCE_SHORT[s] ?? s;
  if (r.year === undefined) return r.period ? DEP_TEXT.dated(short(r.source), r.period) : null;
  const f = r.partnersFrom;
  const line = DEP_TEXT.dated(short(r.source), String(r.year), f && short(f.source), f?.period, r.buyers, onSupply(r.resource) ? 'supply' : 'use', RESOURCE_TEXT[r.resource]?.importsOf);
  const reported = f?.mirror?.length ? `${line}, ${DEP_TEXT.asReported(f.mirror)}` : line;
  const out0 = f?.via?.length ? `${reported}; ${ENERGY_TEXT.usRow(f.via, r.resource === 'gas' ? 'gas' : 'oil')}` : reported;
  const out = r.usgsProduction ? `${out0}. ${DEP_TEXT.usgsProduction}` : out0;
  const notes = [...(f?.over ?? []), ...(f?.leftOut ?? [])];
  return notes.length ? `${out}. ${notes.join(' ')}` : out;
}

const foodData = shared(food);
const fuels = { oil: shared(oil), gas: shared(gas) };
const flowsOf = new Map<string, () => Flows | null>();
const flows = (key: string) => {
  if (!flowsOf.has(key)) flowsOf.set(key, shared((raw) => loadFlows(raw, key)));
  return flowsOf.get(key)!();
};

/** The latest year with production, imports and exports all reported for this place. `supply`: use is production
 *  plus imports minus exports, not the source's own use figure (fertilisers). */
function balanceRow(b: Balance, id: string, supply = false) {
  // A crop FAOSTAT has trade for but no production row (no wheat grown in Indonesia): production counts as 0, and the
  // row says so (`noProduction`). A year with no exports row counts as no exports, as the use figure does.
  const none = (y: number) => Boolean(b.noProduction?.[id]?.[y]);
  const crop = b.noProduction !== undefined;
  const ys = Object.keys(b.imports[id] ?? {}).map(Number).filter((y) => (b.production[id]?.[y] !== undefined || none(y)) && (crop || b.exports[id]?.[y] !== undefined)).sort((a, c) => c - a);
  const y = ys[0];
  if (y === undefined) return null;
  const p = none(y) ? 0 : b.production[id][y];
  const i = b.imports[id][y];
  const e = b.exports[id]?.[y] ?? 0;
  const est = (['production', 'imports', 'exports', ...(supply ? [] : ['use'] as const)] as const).some((k) => b.estimated[k][id]?.[y]);
  return { year: y, production: p, imports: i, exports: e, use: (supply ? undefined : b.use[id]?.[y]) ?? Math.max(0, p + i - e), est, noProduction: none(y) };
}

export function fromBalance(resource: Resource, b: Balance | undefined, id: string, flowKey?: string, supply = false): DepRow {
  const base = { resource, source: 'faostat', partners: [] as string[] };
  const r = b && balanceRow(b, id, supply);
  if (!r) return { ...base, state: 'none' };
  const net = r.imports - r.exports;
  const row: DepRow = { ...base, state: 'ok', year: r.year, ...(r.est ? { estimated: true as const } : {}), ...(r.noProduction ? { noProduction: true as const } : {}) };
  if (r.exports > r.production + r.imports) {
    // Morocco's phosphate: exports 1.7 times production plus imports (stock or re-exports the source does not split);
    // Ukraine's maize, 2024: 29.6 Mt shipped from 26.9 Mt grown and imported, from an earlier harvest. A net exporter
    // all the same, with no share of output.
    Object.assign(row, { excess: 'exports', tag: 'exp' });
  } else if (r.use <= 0) {
    if (net < 0 && r.production > 0) Object.assign(row, { reliance: -1, exportShare: Math.min(1, -net / r.production), tag: 'exp' });
    else return { ...row, noUse: true };
  } else if (net > r.use * (1 + THRESHOLDS.excess)) {
    // Net imports far above use: only where use is the source's own figure, as supply cannot be smaller than them.
    row.excess = 'imports';
  } else {
    row.reliance = net / r.use;
    row.tag = tagFor(row.reliance);
    if (row.reliance < 0 && r.production > 0) row.exportShare = Math.min(1, -net / r.production);
  }
  const f = flowKey ? flows(flowKey) : null;
  if (f) {
    const buyers = row.tag === 'exp';
    row.buyers = buyers;
    row.partnersFrom = { source: f.source, period: f.period };
    row.partners = f.pairs.filter((p) => (buyers ? p.from === id : p.to === id)).slice(0, 3).map((p) => (buyers ? p.to : p.from));
    const t = !buyers && ((row.reliance ?? 0) > 0 || row.excess === 'imports') ? topSupplier(f, id) : null;
    if (t) row.top = { id: t.from, share: t.share };
    // Oil and gas: the supplier list is only as good as the flows reported against the net imports (or net exports).
    if ((resource === 'oil' || resource === 'gas') && net !== 0 && (buyers || row.top)) {
      // Gas: the flows against the net imports (EIA use minus output). Oil: crude flows against the country's own crude
      // imports from all partners, by value (crudeCover), as the flows are crude only (EIA's crude imports by country
      // stop in 2018 to 2020).
      const total = f.pairs.filter((p) => (buyers ? p.from === id : p.to === id)).reduce((s, p) => s + p.amount, 0);
      const share = resource === 'oil' ? f.cover?.[buyers ? 'out' : 'in'][id] : total / Math.abs(net);
      const band = share === undefined ? null : coverBand(share);
      if (share !== undefined && band) {
        row.coverage = { share, band, missing: band === 'thin' && resource === 'gas' ? gasMissing(Number(f.period), id, buyers).slice(0, 3) : [] };
        if (band === 'thin') { delete row.top; row.partners = []; }
      } else if (!buyers && f.pairs.filter((p) => p.to === id).every((p) => p.mirror)) {
        // No measure of what the flows cover (oil: the country gives UN Comtrade no total), and no flow is its own report:
        // an importer that reports nothing, so every flow is a supplier's, and some suppliers report none (Türkiye, Mexico).
        row.coverage = { share: null, band: 'thin', missing: [], silent: true };
        delete row.top;
        row.partners = [];
      }
    }
    // The partners shown whose flow is the exporter's report: named in the row's source line.
    const shown = (p: { from: string; to: string }) => (buyers ? p.from === id && row.partners.includes(p.to) : p.to === id && (row.partners.includes(p.from) || row.top?.id === p.from));
    const mirror = f.pairs.filter((p) => p.mirror && shown(p)).map((p) => DEP_TEXT.flow(place(p.from)?.name ?? p.from, place(p.to)?.name ?? p.to));
    if (mirror.length) row.partnersFrom.mirror = mirror;
    // Oil flows into the United States are EIA's: named in the row's source line too.
    const via = f.pairs.filter((p) => p.via === 'eia' && shown(p)).map((p) => DEP_TEXT.flow(place(p.from)?.name ?? p.from, place(p.to)?.name ?? p.to));
    if (via.length) row.partnersFrom.via = via;
    // Oil and gas: a shown flow larger than its exporter's own output that year gets its note.
    if (resource === 'oil' || resource === 'gas') {
      const name = (x: string) => inSentence(place(x)?.name ?? x);
      const ranked = f.pairs.map((p, rank) => ({ p, rank })).filter(({ p }) => p.output !== undefined && shown(p));
      const full = ranked.filter(({ p, rank }) => overFull(resource, p.amount, p.output!, rank));
      const over = full.map(({ p }) => ENERGY_TEXT.overOutput(resource, name(p.from), name(p.to), Number(f.period), energyAmount(resource, 'production', p.output!), p.mirror === true));
      // The others are named together, with the note a table's tag stands for.
      const short = ranked.filter((x) => !full.includes(x));
      if (short.length) over.push(ENERGY_TEXT.overShort(short.map(({ p }) => DEP_TEXT.flow(place(p.from)?.name ?? p.from, place(p.to)?.name ?? p.to))));
      if (over.length) row.partnersFrom.over = over;
    }
    // Gas rows left out by name (Colombia's LNG recorded as from Tanzania) are named on the importer's row.
    if (resource === 'gas') {
      const left = gasLeftOutLines(Number(f.period), id);
      if (left.length) row.partnersFrom.leftOut = left;
    }
  }
  return row;
}

/** Oil and gas: EIA's output minus use in the latest year with both, as a share of use; partners from Comtrade. */
function fromFuel(resource: 'oil' | 'gas', f: Fuel | null, id: string): DepRow {
  const base = { resource, source: 'eia', partners: [] as string[] };
  if (!f) return { ...base, state: 'pending' };
  const ys = Object.keys(f.net[id] ?? {}).map(Number).sort((a, b) => b - a);
  const y = ys[0];
  if (y === undefined) return { ...base, state: 'none' };
  const use = f.consumption[id][y];
  const net = -f.net[id][y];
  // Oil's output is all liquids, the figure its net trade is worked out from.
  const production = ('liquids' in f ? (f as Oil).liquids : f.production)[id]?.[y] ?? 0;
  const one = (v: number) => ({ [id]: { [y]: v } });
  const balance: Balance = { production: one(production), imports: one(Math.max(0, net)), exports: one(Math.max(0, -net)), use: one(use), world: { production: {} }, estimated: { production: {}, imports: {}, exports: {}, use: {} } };
  const row = fromBalance(resource, balance, id, resource);
  return { ...row, source: 'eia' };
}

function concentration(resource: Resource, id: string): DepRow {
  const def = FLOWS[resource];
  const base = { resource, source: def.source, partners: [] as string[] };
  if (!def.load) return { ...base, state: 'pending' };
  const f = flows(resource);
  if (!f) return { ...base, state: 'pending' };
  const ins = f.pairs.filter((p) => p.to === id);
  const total = ins.reduce((s, p) => s + p.amount, 0);
  if (!total) return { ...base, state: 'none', period: f.period };
  // Deliveries from suppliers that are not a country count in the total, never as a supplier shown.
  const named = ins.filter((p) => p.from !== OTHER_SUPPLIER);
  if (!named.length) return { ...base, state: 'none', period: f.period, unknownTotal: total };
  const share = named[0].amount / total;
  const unknown = (total - named.reduce((s, p) => s + p.amount, 0)) / total;
  return { ...base, state: 'ok', period: f.period, main: { id: named[0].from, share }, ...(unknown > share ? { unknown } : {}), partners: named.slice(0, 3).map((p) => p.from) };
}

/** The tool and the country tables have something to show: the food or the fuel balances are in the snapshot. */
export const depsLive = () => Boolean(foodData() || fuels.oil());

/** The latest year any place has a balance for, per resource (oil, gas, crops, fertilisers). */
const latestYears = shared((): Partial<Record<Resource, number>> => {
  const top = (s: Record<string, Record<number, number>>) => Math.max(0, ...Object.values(s).flatMap((ys) => Object.keys(ys).map(Number)));
  const fd = foodData();
  const out: Partial<Record<Resource, number>> = {};
  for (const f of ['oil', 'gas'] as const) { const x = fuels[f](); if (x) out[f] = top(x.net); }
  if (fd) {
    for (const c of ['wheat', 'maize', 'rice', 'soy'] as const) out[c] = top(fd.crops[c].exports);
    for (const n of ['potash', 'phosphate'] as const) out[n] = top(fd.fertilisers[n].exports);
  }
  return out;
});

/** Marks a row whose balance year's production is USGS's (potash). */
function usgsMarked(r: DepRow, b: Balance, id: string): DepRow {
  return r.year !== undefined && b.usgs?.[id]?.[r.year] ? { ...r, usgsProduction: true } : r;
}

/** Marks a row whose balance is more than OLD_YEARS before its resource's latest year. */
function dated(r: DepRow): DepRow {
  const latest = latestYears()?.[r.resource];
  return r.state === 'ok' && r.year !== undefined && latest && r.year < latest - OLD_YEARS ? { ...r, old: true } : r;
}

/** Marks an oil or gas row whose year is EIA's latest, as the energy maps and indicator pages tag it. */
function preliminaryMarked(r: DepRow): DepRow {
  const latest = latestYears()?.[r.resource];
  return r.source === 'eia' && r.state === 'ok' && r.year !== undefined && latest && r.year >= latest ? { ...r, preliminary: true } : r;
}

/** A row's tag: Estimate (FAOSTAT's own estimates), else Preliminary (EIA's latest year). */
export const depStatus = (r: DepRow): 'estimate' | 'preliminary' | undefined => (r.estimated ? 'estimate' : r.preliminary ? 'preliminary' : undefined);

/** A row's source and year in a sentence's brackets, with its tag's word: "EIA, 2024, preliminary". */
export const depCite = (r: DepRow) => {
  const s = depStatus(r);
  return `${SOURCE_SHORT[r.source] ?? r.source}, ${r.year}${s ? `, ${s === 'estimate' ? 'estimated' : 'preliminary'}` : ''}`;
};

/** The ten rows for a place. */
export function dependencies(id: string): DepRow[] {
  return rows(id).map(dated).map(preliminaryMarked).map((r) => ({ ...r, place: id }));
}

function rows(id: string): DepRow[] {
  const fd = foodData();
  return RESOURCES.map((res): DepRow => {
    switch (res) {
      case 'oil': case 'gas':
        return fromFuel(res, fuels[res](), id);
      case 'wheat': case 'maize': case 'rice': case 'soy':
        return fd ? fromBalance(res, fd.crops[res as Crop], id, res) : { resource: res, state: 'pending', source: 'faostat', partners: [] };
      case 'potash': case 'phosphate':
        // The balance is FAOSTAT's, on supply (its trade covers every use, its use only farms); the partners come
        // from UN Comtrade's flows, when it has them.
        if (!fd) return { resource: res, state: 'pending', source: 'faostat', partners: [] };
        return usgsMarked(fromBalance(res, fd.fertilisers[res], id, res, true), fd.fertilisers[res], id);
      default:
        return concentration(res, id);
    }
  });
}

/** Sources behind the rows that have data. */
export const depSources = (rows: DepRow[]) => [...new Set(rows.filter((r) => r.state === 'ok').map((r) => r.source))];
