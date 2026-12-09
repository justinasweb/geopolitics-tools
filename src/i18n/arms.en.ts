// English words for the extras on the arms views (src/lib/arms.ts): each country's main partners and suppliers by
// group in the panel, the largest flows as arcs and in a table. Same rules as pages.en.ts.

/** What SIPRI's trend-indicator value is, beside every SIPRI share or TIV figure. */
export const TIV_NOTE = 'SIPRI’s measure of military capability delivered, not price or number of weapons';

/** The unit of every SIPRI figure: written out, and in column headings rather than in the cells (Format `headUnit`). */
export const TIV_UNIT = 'million TIV';

/** One line beside the first figure on every arms page, and under the Explorer's arms measures. */
export const TIV_LINE = 'TIV measures military capability delivered, not price. Covers actual deliveries of major conventional weapons; excludes orders, small arms, ammunition and services.';

export const ARMS_TEXT = {
  buyers: (period: string) => `Main recipients, ${period}`,
  suppliers: (period: string) => `Main suppliers, ${period}`,
  partnersCaption: (exports: boolean) => `Each partner’s share of the country’s ${exports ? 'exports' : 'imports'} over the period, in SIPRI’s trend-indicator value (TIV): ${TIV_NOTE}.`,
  /** Under the table: the totals add SIPRI’s rounded partner figures, which its own totals do not; the world total adds every row. */
  totalsNote: 'Totals add SIPRI’s rounded partner figures, so they can differ from SIPRI’s own totals by a few million TIV. The world total adds every row of SIPRI’s file, including deliveries to and from parties that are not countries, and can differ from SIPRI’s published world figure.',
  /** The annual ranking's link to the map of five-year totals, and each row's link to the country's panel on it. */
  compareFiveYear: 'Compare five-year totals',
  compareFiveYearWhy: 'Deliveries are lumpy from year to year; SIPRI compares five-year totals.',
  fiveYearRow: 'Five-year totals',
  fiveYearOf: (name: string) => `Five-year arms totals for ${name}, on the map`,
  morePartners: (n: number) => `and ${n} more`,
  ofTotal: (share: string) => `${share} of the total`,
  mix: (period: string) => `Suppliers by group, ${period}`,
  mixCaption: 'Share of the country’s imports. European countries are those of Europe other than Russia and Türkiye.',
  group: { USA: 'United States', CHN: 'China', RUS: 'Russia', europe: 'European countries', other: 'Others' } as Record<string, string>,
  then: (share: string, period: string) => `${share} in ${period}`,
  arcs: 'Largest flows, supplier to recipient',
  arcTip: (from: string, to: string, value: string, period: string) => `${from} → ${to}: ${value}, ${period}`,
  largest: 'Largest flows',
  largestCaption: (n: number, period: string) => `The ${n} largest flows of major arms from one country to another, ${period}, in millions of SIPRI’s trend-indicator value (TIV): ${TIV_NOTE}.`,
  tivLine: TIV_LINE,
  /** A legend entry for countries SIPRI lists with nothing delivered, apart from "not listed". */
  noDeliveriesLegend: 'No identified deliveries',
  /** Headings and source lines name what the period counts: the years of delivery. */
  deliveries: (period: string) => `${period} deliveries`,
  /** The annual ranking: one calendar year of deliveries, or a range of years. */
  deliveriesIn: (years: string) => `${years} deliveries`,
  edition: (edition: string) => `${edition} edition. Earlier years may be revised.`,
  /** The source line's date: SIPRI's file is downloaded by hand, not fetched. */
  imported: 'Imported',
  supplier: 'Supplier', recipient: 'Recipient', amount: 'Million TIV', share: 'Share of recipient’s imports',
};
