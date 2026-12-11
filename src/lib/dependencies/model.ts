// The Dependencies tool's shared model: the compact grid the build writes (/dependencies/data.json), the settings
// the page keeps in its address, the bands, the sort and reliance on one supplier. The build
// (src/lib/dependencies.ts) and the browser script (src/scripts/dependencies.ts) both use it, so it imports
// nothing that needs Node.

export const RESOURCE_IDS = ['oil', 'gas', 'wheat', 'maize', 'rice', 'soy', 'potash', 'phosphate', 'arms', 'chips'] as const;
export type ResourceId = (typeof RESOURCE_IDS)[number];
/** Arms and chips show supplier concentration only: no share of use is measured. */
export const CONCENTRATION: ResourceId[] = ['arms', 'chips'];
/** Import reliance and supplier share that count as reliance on one supplier. */
export const SPOF = { reliance: 0.5, supplier: 0.5 };
/** Cases of reliance on one supplier shown before "Show all". */
export const SPOF_SHOWN = 8;
/** On a phone, the first four. */
export const SPOF_PHONE = 4;
/** Oil and gas: the share of a country's net imports (net exports, for an exporter) that the reported flows cover.
 *  From `full` up the supplier shares are shown as they are, labelled "of the flows covered"; from `partial` up they
 *  carry the coverage beside them; below that no main supplier is named. */
export const COVER = { full: 0.8, partial: 0.5 };
export type CoverBand = 'full' | 'partial' | 'thin';
export const coverBand = (share: number): CoverBand => (share >= COVER.full ? 'full' : share >= COVER.partial ? 'partial' : 'thin');
/** Import reliance written as "Imports all", as on the country pages: 100% and the shares above it up to 110%. */
export const ALL = 0.995;

/** 1–6 on the diverging scale (imports most → exports most), 'c' supplier concentration only, 0 no figure. */
export type Band = 1 | 2 | 3 | 4 | 5 | 6 | 'c' | 0;

export interface Cell {
  /** Net imports ÷ use; negative for a net exporter. */
  v?: number;
  /** Net exports ÷ output, for an exporter. */
  x?: number;
  /** Main supplier and its share of imports. */
  t?: [string, number];
  /** Arms: the share of imports from other or unknown suppliers, when larger than the named supplier's. */
  u?: number;
  /** Arms: the recorded imports in million TIV when every delivery is from other or unknown suppliers (no supplier named). */
  tv?: number;
  /** Year, or period for arms ("2020–2024"). */
  y?: string;
  /** The main supplier's year, when it comes from a trade source with another year ("2025"). */
  ty?: string;
  /** Oil and gas: the reported flows' coverage of net imports, in whole per cent (CoverBand); `m`: for the thin band, the
   *  routes known to be missing, by name. */
  k?: number;
  m?: string;
  /** 1 for an importer that gives UN Comtrade no imports of its own (src/lib/dependence.ts, `silent`): no supplier is named. */
  q?: 1;
  /** 1 when the main supplier's figure is the exporter's report (mirror data). */
  tm?: 1;
  /** Why there is no figure: p no data yet, n not reported, u not used, i no imports, e imports exceed recorded use,
   *  x exports exceed recorded supply. */
  why?: 'p' | 'n' | 'u' | 'i' | 'e' | 'x';
  /** 1 when the source flags a figure behind the cell as its estimate: the Estimate label. */
  est?: 1;
  /** 1 when the cell's year is EIA's latest, which EIA marks preliminary: the Preliminary label. */
  pre?: 1;
  /** 1 when the balance is more than OLD_YEARS (src/lib/dependence.ts) before its resource's latest year: shown with
   *  its year and "no recent data", out of the sort, the phone ranking and reliance on one supplier. */
  o?: 1;
  /** 1 when FAOSTAT lists trade but no production for the crop: production counts as 0 ("FAOSTAT lists no production"). */
  np?: 1;
  /** 1 when a potash balance uses USGS's production, FAOSTAT's estimate being far from it. */
  pu?: 1;
}

export interface ResourceMeta {
  id: ResourceId;
  label: string;
  noun: string;
  /** What the supplier shares are of, where narrower than the reliance (oil: "crude-oil imports"). */
  importsOf?: string;
  /** Short name of the share-of-use source and of the supplier source. */
  credit: string;
  flowCredit: string;
  /** The shares (of use, of output) may be downloaded; the supplier shares may be downloaded. */
  csv: boolean;
  csvTop: boolean;
  /** Arms: the delivery period every cell covers ("2021–2025"), written under the column heading. */
  period?: string;
  /** The line under a column heading where a column needs the year and what its shares are of (chips). */
  headSub?: string;
}

export interface Grid {
  resources: ResourceMeta[];
  /** Countries by name, each with its ten cells in RESOURCE_IDS order. */
  rows: { id: string; cells: Cell[] }[];
  places: Record<string, { n: string; c: string; h?: string }>;
  blocs: { id: string; name: string; members: string[] }[];
  /** The source line: credits, the years shown, the latest refresh; retrieved dates for the CSV. */
  credits: string;
  years: string;
  updated?: string;
  retrieved: string;
}

export type Show = 'country' | 'commodity';
export interface State {
  bloc: string;
  /** A resource id, or 'country'. */
  sort: string;
  dir: 'asc' | 'desc';
  find: string;
  /** Phone: one country's card, or one commodity ranked. */
  show: Show;
  c: string;
  /** All cases of reliance on one supplier, not just the first eight. */
  all: boolean;
}

export const DEFAULTS: State = { bloc: '', sort: 'oil', dir: 'desc', find: '', show: 'country', c: '', all: false };

export function bandOf(r: ResourceId, cell: Cell): Band {
  if (CONCENTRATION.includes(r)) return cell.t ? 'c' : 0;
  const v = cell.v;
  if (v === undefined) return 0;
  if (v >= 0.75) return 1;
  if (v >= 0.5) return 2;
  if (v >= 0.15) return 3;
  if (v >= -0.15) return 4;
  return (cell.x ?? 0) > 0.5 ? 6 : 5;
}

/** The figure a column sorts on: import reliance, or the main supplier's share for arms and chips. */
export function sortValue(r: ResourceId, cell: Cell): number | undefined {
  if (cell.o) return undefined;
  return CONCENTRATION.includes(r) ? cell.t?.[1] : cell.v;
}

/** The first resource with any figure, so the default sort never lands on an empty column. */
export function firstLive(grid: Grid): ResourceId {
  const i = RESOURCE_IDS.findIndex((r, i) => grid.rows.some((row) => sortValue(r, row.cells[i]) !== undefined));
  return RESOURCE_IDS[Math.max(0, i)];
}

export function parseState(q: URLSearchParams, grid: Grid): State {
  const bloc = q.get('bloc') ?? '';
  const sort = q.get('sort') ?? '';
  const c = q.get('c') ?? '';
  return {
    bloc: grid.blocs.some((b) => b.id === bloc) ? bloc : '',
    sort: sort === 'country' || (RESOURCE_IDS as readonly string[]).includes(sort) ? sort : firstLive(grid),
    dir: q.get('dir') === 'asc' ? 'asc' : q.get('dir') === 'desc' ? 'desc' : sort === 'country' ? 'asc' : 'desc',
    find: (q.get('find') ?? '').slice(0, 60),
    show: q.get('show') === 'commodity' ? 'commodity' : 'country',
    c: grid.places[c] ? c : '',
    all: q.get('all') === '1',
  };
}

/** The settings that differ from the defaults, as an address query. */
export function queryOf(s: State, grid: Grid): string {
  const q = new URLSearchParams();
  if (s.bloc) q.set('bloc', s.bloc);
  if (s.sort !== firstLive(grid)) q.set('sort', s.sort);
  if (s.dir !== (s.sort === 'country' ? 'asc' : 'desc')) q.set('dir', s.dir);
  if (s.find) q.set('find', s.find);
  if (s.show !== 'country') q.set('show', s.show);
  if (s.c) q.set('c', s.c);
  if (s.all) q.set('all', '1');
  return q.toString();
}

export const resIndex = (r: string) => (RESOURCE_IDS as readonly string[]).indexOf(r);

/** The rows in the chosen bloc, sorted; countries without the sorted figure go last, by name. */
export function rowsOf(s: State, grid: Grid) {
  const members = s.bloc ? new Set(grid.blocs.find((b) => b.id === s.bloc)?.members ?? []) : null;
  const rows = grid.rows.filter((r) => !members || members.has(r.id));
  if (s.sort === 'country') return s.dir === 'asc' ? rows : [...rows].reverse();
  const i = resIndex(s.sort);
  const r = RESOURCE_IDS[i];
  const sign = s.dir === 'asc' ? 1 : -1;
  return rows.map((row, at) => ({ row, at, v: sortValue(r, row.cells[i]) })).sort((a, b) => {
    if (a.v === undefined || b.v === undefined) return a.v === b.v ? a.at - b.at : a.v === undefined ? 1 : -1;
    return (a.v - b.v) * sign || a.at - b.at;
  }).map((x) => x.row);
}

export interface Spof { id: string; r: ResourceId; v: number; t: [string, number]; k?: number }

/** Reliance on one supplier among these rows: largest share from one supplier first. */
export function spofs(rows: Grid['rows']): Spof[] {
  const out: Spof[] = [];
  for (const row of rows) {
    RESOURCE_IDS.forEach((r, i) => {
      const c = row.cells[i];
      // Oil and gas: only where the flows cover enough of the net imports to say the supplier has half of them.
      if (CONCENTRATION.includes(r) || c.v === undefined || !c.t || c.o || (c.k !== undefined && coverBand(c.k / 100) !== 'full')) return;
      if (c.v >= SPOF.reliance && c.t[1] >= SPOF.supplier) out.push({ id: row.id, r, v: c.v, t: c.t, ...(c.k !== undefined ? { k: c.k } : {}) });
    });
  }
  return out.sort((a, b) => b.t[1] - a.t[1] || b.v - a.v);
}

/** The first country whose name starts with, then contains, the search. */
export function foundRow(grid: Grid, ids: string[], q: string): string | null {
  const t = q.trim().toLowerCase();
  if (!t) return null;
  const name = (id: string) => (grid.places[id]?.n ?? id).toLowerCase();
  return ids.find((id) => name(id).startsWith(t)) ?? ids.find((id) => name(id).includes(t)) ?? null;
}
