// The Dependencies tool's words (DependenciesPage and DependencyGrid designs). The page template and the browser
// script (src/scripts/dependencies.ts) both read these, so this file imports nothing that needs Node.
import { BASIS, RESOURCE_TEXT, ofUse, onSupply } from './pages.en.ts';
import { TIV_NOTE } from './arms.en.ts';

const OIL_OF = RESOURCE_TEXT.oil.importsOf!;

export const DEPS_TEXT = {
  title: 'Dependencies',
  crumb: 'Tools',
  lede: 'Import reliance and supplier concentration',
  definition: `Import reliance is net imports: imports minus exports, as a share of what the country uses; for potash and phosphate, of its supply (production plus net imports). Supplier concentration is the main supplier’s share of those imports; for oil, of its ${OIL_OF} shown.`,
  how: 'How this is measured',
  description: (n: number) => `${n} countries against ten commodities: net imports against use for oil, gas, grain and soybeans and against supply for fertiliser, and suppliers’ shares of imports for all ten (crude-oil imports for oil).`,
  loading: 'Loading the figures…',
  failed: 'The figures did not load. Check your connection and reload the page.',

  // Reliance on one supplier
  spofTitle: 'Reliance on one supplier',
  spofRule: 'Countries that import at least half of what they use, with at least half of those imports from one supplier (for oil, of crude-oil imports).',
  /** `share` null: imports all (99.5% up to the 10% above use that still gets a share). */
  /** `covered`: oil and gas, whose supplier shares are of the flows covered (at least 80% of the net imports). */
  spofItem: (share: string | null, noun: string, supplier: string, top: string, importsOf?: string, covered = false) => `Imports ${share ?? 'all'} of ${ofUse(noun)}${BASIS[noun] ? ` (${BASIS[noun].imports})` : ''}; ${supplier} supplies ${top} of ${covered ? `its ${importsOf ?? `${noun} imports`} in the flows covered` : importsOf ? `its ${importsOf}` : 'those imports'}.`,
  spofCount: (n: number, shown: number) => (n > shown ? `${n} found in this table; ${shown} with the largest share from one supplier shown.` : `${n} found in this table.`),
  spofNone: 'None in this table.',
  showAll: (n: number) => `Show all ${n}`,
  showFewer: 'Show fewer',

  // Controls
  bloc: 'Filter to a bloc',
  allCountries: 'All countries',
  sort: 'Sort by',
  commodity: 'Commodity',
  country: 'Country',
  find: 'Find a country',
  download: 'Download CSV',
  show: 'Show',
  byCountry: 'By country',
  byCommodity: 'By commodity',
  found: (name: string) => `${name} is highlighted.`,
  notFound: (q: string) => `No country matches "${q}".`,
  noRows: 'No country in this selection has these figures.',

  // Legend and grid
  legendTitle: 'Import reliance: net imports as a share of what the country uses',
  /** Cut-offs that do not overlap: each band includes its lower edge. The exporter bands are on exports' share of output. */
  bands: ['Imports 75% or more', 'Imports 50% to under 75%', 'Imports 15% to under 50%', 'Low net trade (−15% to under 15%)', 'Exports up to 50% of output', 'Exports over 50% of output'],
  concentration: 'Supplier concentration only',
  legendNote: `Under each value: the main supplier and its share (ISO code, e.g. RUS 48%). For oil and gas, reliance is EIA’s use minus output (gas storage changes are left out), and shares are of the flows covered, with the coverage beside them under 80% of the net imports and no supplier named under 50%. Arms and chips show supplier concentration only; arms shares are of five-year totals in SIPRI’s trend-indicator value, ${TIV_NOTE}.`,
  tableLabel: 'Import reliance by country and commodity',
  caption: (years: string, sortedBy: string, asc: boolean) => `Latest year each country reports (${years}). Sorted by ${sortedBy}${asc ? ', lowest first' : ''}.`,
  exports: 'Exports',
  /** A share of 99.5% or more, up to the 10% above use that still gets a share (Martinique's oil, 101%). */
  importsAll: 'Imports all',
  ofOutput: (share: string) => `${share} of output`,
  netExporter: 'net exporter',
  topSupplier: 'top supplier',
  /** Arms: SIPRI also records deliveries from suppliers that are not countries or are unknown. */
  largestNamed: 'largest named supplier',
  otherUnknown: (share: string) => `other or unknown suppliers ${share}`,
  allOtherUnknown: 'all from other or unknown suppliers',
  /** Where the supplier shares are of narrower imports than the reliance counts (RESOURCE_TEXT importsOf): the cell's
   *  short words after the share, the column's sub-label, the cell's tooltip and the line under the table. */
  scope: {
    oil: { short: 'of crude', head: 'suppliers: crude oil', note: `For oil, reliance is EIA’s net imports of all oil liquids (${BASIS.oil.short.imports}; exporters: ${BASIS.oil.short.exports}); suppliers are shares of crude-oil imports.` },
  } as Record<string, { short: string; head: string; note: string }>,
  /** Under the chips column heading: the year of the flows and what the shares are of. */
  chipsHead: (year: string) => `${year} · share of covered chip imports`,
  supplierOf: (name: string, share: string, importsOf: string) => `${name} supplies ${share} of its ${importsOf}`,
  /** A cell's tooltip: what the share is of. Net exporters in the low-net-trade band show net exports over use; the
   *  exporter bands and the country page show them over output, so the cell gives both. */
  netExports: (ofUse: string, ofOutput?: string, supply = false) => `Net exports: ${ofUse} of ${supply ? 'supply' : 'use'}${ofOutput ? `, ${ofOutput} of output` : ''}`,
  basis: (resource: string, exporter: boolean) => (BASIS[resource] ? BASIS[resource].short[exporter ? 'exports' : 'imports'] : ''),
  /** Oil and gas cells: the supplier named with the coverage beside it, or no supplier. */
  supplierPartial: (iso: string, share: string, k: number) => `${iso} ${share} of flows (${k}% covered)`,
  incomplete: (k: number) => `supplier data incomplete (${k}%)`,
  incompleteSilent: 'supplier data incomplete',
  noData: 'no data yet',
  noRow: 'not reported',
  noUse: 'not used',
  noImports: 'no imports',
  /** Net imports more than 10% above recorded use: the words in place of a share, on two lines. */
  exceeds: 'Imports exceed',
  exceedsSub: 'recorded use',
  exportsExceed: 'Exports exceed',
  exportsExceedSub: 'recorded supply',
  /** An old balance's value, in the past tense ("No recent data"). */
  exported: 'Exported',
  importedAll: 'Imported all',
  exceeded: 'Imports exceeded',
  exportsExceeded: 'Exports exceeded',
  notUsedIn: (y: string) => `not used in ${y}, no recent data`,
  netExporterIn: (y: number) => `A net exporter in ${y}`,
  year: (y: string) => `Year: ${y}`,
  /** Under an old balance's value. */
  oldData: (y: string) => `${y}, no recent data`,
  countryPage: (name: string) => `${name} country page`,
  rankLabel: (label: string) => `Countries ranked by ${label}`,

  // Download
  csvReliance: (label: string) => `${label} net imports (share of ${onSupply(label) ? 'supply' : 'use'}${label === 'Oil' ? '; EIA use minus output' : ''})`,
  csvExports: (label: string) => `${label} net exports (share of output${label === 'Oil' ? '; EIA output minus use' : ''})`,
  csvYear: (label: string) => `${label} year`,
  /** "estimate" (FAOSTAT's own) or "preliminary" (EIA's latest year), as the indicator CSVs' status column. */
  csvStatus: (label: string) => `${label} status`,
  csvTop: (label: string) => `${label} main supplier`,
  csvTopShare: (label: string, importsOf?: string) => `${label} main supplier share of ${importsOf ?? 'imports'}`,
  csvCover: (label: string) => `${label} flows covered (share of net imports; supplier named from 50%)`,
  csvTopOf: (label: string, credit: string) => `the main ${label} supplier (${credit})`,
  csvLeftOut: (parts: string) => `The download leaves out ${parts}: their sources do not allow them to be passed on.`,
};
