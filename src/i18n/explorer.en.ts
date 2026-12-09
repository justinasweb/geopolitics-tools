// The Explorer's words (ExplorerPage, ExplorerControls and ExplorerCharts designs). The page template and the
// browser script (src/scripts/explorer.ts) both read these, so this file imports nothing that needs Node.

export const EXPLORER_TEXT = {
  title: 'Explorer',
  crumb: 'Tools',
  /** Each view's <title>. */
  pageTitle: {
    table: (n: number) => `Compare countries on ${n} measures`,
    lines: () => 'Country measures over time',
    scatter: () => 'Country measures compared: scatter plot',
  },
  lede: (n: number) => `Any of our ${n} measures as a table, over time, or as a scatter.`,
  description: {
    table: (n: number) => `Any of ${n} country measures side by side in one sortable table, filtered to a bloc, with a CSV download. Every figure with its source and year.`,
    lines: (n: number) => `Any of ${n} country measures over time for up to eight countries, with projections marked and an index to 100.`,
    scatter: (n: number) => `Any two of ${n} country measures against each other, with bubble size, a year slider and the correlation.`,
  },
  views: { table: 'Table', lines: 'Over time', scatter: 'Scatter' } as Record<string, string>,
  viewsLabel: 'Explorer views',
  startFrom: 'Start from',
  linkLabel: 'Link to this view',
  copyLink: 'Copy link',
  settings: 'Settings',
  settingsTitle: 'Explorer settings',
  done: 'Done',
  loading: 'Loading the figures…',
  failed: 'The figures did not load. Check your connection and reload the page.',

  // Table
  measures: 'Measures',
  pickMeasures: 'Add or remove measures',
  searchMeasures: (n: number) => `Search ${n} measures`,
  chosen: (n: number, max: number) => `<b>${n} of ${max}</b> chosen`,
  remove: (label: string) => `Remove ${label}`,
  bloc: 'Show',
  allCountries: 'All countries',
  membersOf: (bloc: string) => `${bloc} members`,
  year: 'Year',
  latestEach: 'Common year of each measure',
  find: 'Find a country',
  download: 'Download CSV',
  country: 'Country',
  tableLabel: 'Measures by country',
  captionLatest: 'Each column shows its common year, the latest most countries have reported. A country missing it shows its latest of the two years before, marked with its year.',
  captionYear: (y: number) => `Every column shows ${y}. A country missing it shows its latest of the two years before, marked with its year.`,
  csvLeftOut: (labels: string) => `The download leaves out ${labels}: the source does not allow it to be passed on.`,
  csvNone: 'None of the chosen measures can be downloaded: their sources do not allow it.',
  /** An indexed series' column in the over-time download. */
  csvIndex: (year: number) => `index, ${year} = 100`,
  /** The CSV's status for a 0 the source printed as under its threshold (SIPRI: under 0.5 million TIV). */
  csvUnderHalf: 'under 0.5 million TIV',
  found: (name: string) => `${name} is highlighted.`,
  notFound: (q: string) => `No country matches "${q}".`,
  noRows: 'No country in this selection has any of these figures.',

  // Over time
  measure: 'Measure',
  countries: 'Countries',
  addCountry: 'Add a country',
  upTo: (n: number) => `Up to ${n} countries.`,
  indexTo: 'Index to 100 in',
  noIndex: 'No index',
  log: 'Log scale',
  logs: 'Log scales',
  logAuto: 'A log scale gives equal space to equal ratios, such as 1 to 10 and 10 to 100. It switches on by itself when the largest value is more than 30 times the smallest.',
  indexed: (y: number) => `Indexed: each country's ${y} value is 100.`,
  noCountries: 'Add a country to draw its line.',
  linesLabel: (label: string, a: number, b: number) => `${label}, ${a}–${b}`,
  noLine: (names: string) => `No figures for ${names}.`,

  // Scatter
  xAxis: 'X axis',
  yAxis: 'Y axis',
  size: 'Bubble size',
  none: 'None',
  highlight: 'Highlight a bloc',
  noBloc: 'No bloc',
  keyMembers: (bloc: string) => `${bloc} members (outlined)`,
  keyOthers: 'Other countries',
  keyArea: (label: string) => `Bubble area: ${label}`,
  keyPin: 'Kept label (click a bubble)',
  scatterLabel: (x: string, y: string, year: number) => `Scatter: ${x} against ${y}, ${year}`,
  logNote: 'log scale',
  correlation: 'Correlation',
  correlationLog: 'Correlation, on log scales',
  higher: (x: string, y: string) => `Countries with higher ${x} tend to have higher ${y}.`,
  lower: (x: string, y: string) => `Countries with higher ${x} tend to have lower ${y}.`,
  little: (x: string, y: string) => `There is little sign of a link between ${x} and ${y}.`,
  notCause: 'A link between two measures is not proof that one causes the other.',
  points: (n: number, year: number) => `${n} countries have both figures for ${year}.`,
  dropped: (n: number) => (n === 1 ? ' 1 with a zero or negative value is left off the log scale.' : ` ${n} with zero or negative values are left off the log scale.`),
  noPoints: (year: number) => `No country has both figures for ${year}. Pick another year or measure.`,
  pin: (name: string) => `Keep ${name}'s label`,
  unpin: (name: string) => `Remove ${name}'s label`,
} as const;

/** Starting points: a view and its settings. Shown on every view; a pressed one has a tick. */
export const PRESET_TEXT: Record<string, string> = {
  richer: 'Do richer countries emit more per person?',
  refugees: 'Who hosts refugees',
  military: 'Military spending vs GDP',
  emitters: 'The biggest emitters over time',
};
