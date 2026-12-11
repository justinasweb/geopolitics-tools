// English words and sentence templates for the generated pages: countries, indicators, Compare, Sources, the
// 404 page and share images. Templates take figures already formatted by src/lib/format.ts and return plain
// sentences; another language is another file with the same keys, written in that language from the same data,
// not translated from English output (spec, "Ready for more languages").
//
// Plain verbs only (mines, imports, exports, hosts, has), no adjectives that judge ("dominant", "vulnerable"),
// and a figure that is missing leaves its sentence out rather than being guessed.

import { TIV_NOTE } from './arms.en.ts';

/** "1st", "2nd", "23rd". */
export function ordinal(n: number): string {
  const r = new Intl.PluralRules('en', { type: 'ordinal' }).select(n);
  return `${n}${({ one: 'st', two: 'nd', few: 'rd', other: 'th' } as Record<string, string>)[r]}`;
}

/** A label inside a sentence: capitalised words lowercased, acronyms (GDP, CO2, AI) and proper names kept. */
// IPC's phases are names: "Phase 3" keeps its capital in running text.
const PROPER = new Set(['Chinese', 'UN', 'US', 'EU', 'UK', 'Phase']);
export const lc = (label: string) => label.replace(/\b[A-Z][a-z]+\b/g, (w) => (PROPER.has(w) ? w : w.toLowerCase()));

/** "a, b and c". */
/** Items in a sentence, without a serial comma: "Ethiopia, Sudan and Egypt". */
export const list = (items: string[]) => (items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
/** At most `max` names, then "and n more": "China, Myanmar, Laos and 3 more". */
export const listUpTo = (items: string[], max: number) => (items.length <= max ? list(items) : `${items.slice(0, max).join(', ')} and ${items.length - max} more`);

/** The possessive of a place name: "Germany's", "the United States'". */
export const possessive = (name: string) => (name.endsWith('s') ? `${name}’` : `${name}’s`);

/** Names that read with "the" inside a sentence. */
const WITH_THE = /^(Gaza Strip|United States|United Kingdom|Soviet Union|United Arab Emirates|Netherlands|Philippines|Bahamas|Gambia|Maldives|Marshall Islands|Solomon Islands|Comoros|Seychelles|Central African Republic|Dominican Republic|Czech Republic|Democratic Republic|Republic of|Vatican(?! City)|Cayman Islands|Falkland Islands|Faroe Islands|Cook Islands|British Virgin Islands|Northern Mariana Islands|Turks and Caicos Islands|Virgin Islands)/;
/** A place name inside a sentence; `start` capitalises "The" at the start of a sentence. */
export const inSentence = (name: string, start = false) => (WITH_THE.test(name) ? `${start ? 'The' : 'the'} ${name}` : name);

export const MINERAL_TEXT: Record<string, string> = {
  lithium: 'lithium', cobalt: 'cobalt', 'rare-earths': 'rare earths', gallium: 'gallium', graphite: 'natural graphite',
  nickel: 'nickel', palladium: 'palladium', tungsten: 'tungsten',
};
export const mineralName = (id: string, label: string) => MINERAL_TEXT[id] ?? label.toLowerCase();

/** Fertilisers' dependence is a share of supply (production plus net imports), not of FAOSTAT's farm use. */
const SUPPLY_NOUNS = new Set(['potash', 'phosphate']);
export const onSupply = (noun: string) => SUPPLY_NOUNS.has(noun.toLowerCase());
/** What a dependence share is of: "the wheat it uses", "its potash supply". */
export const ofUse = (noun: string, past = false) => (onSupply(noun) ? `its ${noun} supply` : `the ${noun} it ${past ? 'used' : 'uses'}`);

/** The ten resources of the dependencies table, as a noun inside "of the … it uses". */
/** `importsOf`: what the supplier shares are of, where it is narrower than what the reliance counts (oil: reliance is
 *  EIA's net imports of all oil liquids; suppliers are shares of crude-oil imports, UN Comtrade HS 2709 and EIA's US
 *  crude imports). Gas has none: both sides are natural gas (EIA dry gas; HS 271111 LNG and 271121 pipeline gas). */
export const RESOURCE_TEXT: Record<string, { label: string; noun: string; importsOf?: string }> = {
  oil: { label: 'Oil', noun: 'oil', importsOf: 'crude-oil imports' }, gas: { label: 'Natural gas', noun: 'gas' }, wheat: { label: 'Wheat', noun: 'wheat' },
  maize: { label: 'Maize', noun: 'maize' }, rice: { label: 'Rice', noun: 'rice' }, soy: { label: 'Soybeans', noun: 'soybeans' },
  potash: { label: 'Potash', noun: 'potash' }, phosphate: { label: 'Phosphate', noun: 'phosphate' },
  arms: { label: 'Arms', noun: 'major arms' }, chips: { label: 'Chips', noun: 'chips' },
};

/** What oil's dependence share is measured on: EIA's all-liquids output against EIA's all-oil use, not a customs figure.
 *  Written beside the share wherever it is shown; the other resources' shares are on their own source's figures. */
export const BASIS: Record<string, { imports: string; exports: string; short: { imports: string; exports: string } }> = {
  // `short`: where EIA is already named beside it (a source line, a tooltip), so the basis does not name it twice.
  oil: { imports: 'net: EIA use minus output', exports: 'net: EIA output minus use', short: { imports: 'net of its own output', exports: 'net of its own use' } },
  // Dry gas: storage changes are left out.
  gas: { imports: 'net: EIA use minus output', exports: 'net: EIA output minus use', short: { imports: 'net of its own output', exports: 'net of its own use' } },
};
const basisOf = (noun: string, side: 'imports' | 'exports') => (BASIS[noun] ? ` (${BASIS[noun][side]})` : '');
/** The basis inside a source line's brackets: "(net: EIA use minus output; EIA, 2025)". */
const withBasis = (noun: string, src: string) => (BASIS[noun] ? `${BASIS[noun].short.imports}; ${src}` : src);

export const DEP_TEXT = {
  heading: 'Dependencies at a glance',
  tags: { most: 'Imports most', some: 'Imports some', self: 'Low net trade', exp: 'Exporter' } as Record<string, string>,
  keyLabel: 'Dependence key',
  columns: ['Resource', 'Dependence', 'Position', 'Main partners'],
  caption: 'Dependence is net imports: imports minus exports, as a share of what the country uses; for potash and phosphate, of its supply (production plus net imports). Arms and chips show supplier concentration only: the main supplier’s share of imports (arms: five-year totals of deliveries in SIPRI’s trend-indicator value, ' + TIV_NOTE + ').',
  concentrationOnly: 'Supplier concentration only',
  concentrationTitle: 'Supplier concentration only; share of use not measured',
  /** `old`: the year of a balance marked "No recent data", written in the past tense with it, so it never reads as
   *  current ("Imported 41% of the wheat it used in 2013"). */
  imports: (share: string, noun: string, old?: number) => (old ? `Imported ${share} of ${ofUse(noun, true)} in ${old}` : `Imports ${share} of ${ofUse(noun)}`) + basisOf(noun, 'imports'),
  importsAll: (noun: string, old?: number) => (old ? `Imported all of ${ofUse(noun, true)} in ${old}` : `Imports all of ${ofUse(noun)}`) + basisOf(noun, 'imports'),
  exports: (share: string, old?: number, noun = '') => (old ? `Exported ${share} of what it produced in ${old}` : `Exports ${share} of what it produces`) + basisOf(noun, 'exports'),
  noUse: (noun: string, old?: number) => (old ? `Used no ${noun} in ${old}, by this source` : `Uses no ${noun}, by this source`),
  /** A crop FAOSTAT has trade for but no production row for: production counts as 0, beside the figure. */
  noProduction: 'FAOSTAT lists no production',
  /** Net imports more than 10% above recorded use, or exports more than 10% above production plus imports: no share. */
  exceedsUse: 'Imports exceed recorded use',
  exceedsSupply: 'Exports exceed recorded supply',
  exceeded: (exports: boolean, old: number) => `${exports ? 'Exports exceeded recorded supply' : 'Imports exceeded recorded use'} in ${old}`,
  exceedsNote: (source: string) => `Goods passing through, or changes in stocks, can cause this; ${source}’s figures do not show which`,
  /** A balance far older than the latest for its resource, and partners from a much later year. */
  noRecent: (year: number) => `No recent data: the latest balance is from ${year}`,
  partnersLater: (year: number, gap: number) => `Main partners are from ${year}, ${gap} years after the balance`,
  /** A potash row whose production is USGS's (usgsPotash in src/lib/dependence.ts). */
  usgsProduction: 'Production: USGS, as FAOSTAT’s figure is an estimate far from it',
  /** Crops whose exports exceed production plus imports. */
  exportsNote: (source: string) => `Exports can come from an earlier harvest or stocks; ${source}’s yearly figures do not separate them`,
  mainSupplier: (name: string, share: string, of = 'imports') => `Main supplier: ${name}, ${share} of ${of}`,
  /** Arms: the largest supplier that is a country, and, when larger, the share from other or unknown suppliers. */
  largestNamedSupplier: (name: string, share: string, of: string, unknown?: string) => `Largest named supplier: ${name}, ${share} of ${of}${unknown ? `; other or unknown suppliers, ${unknown}` : ''}`,
  noImports: (period: string) => `No major arms imports recorded, ${period}`,
  /** Arms imports recorded, every delivery from other or unknown suppliers: the total and no named supplier. */
  unknownOnly: (period: string, total: string) => `Major arms imports recorded, ${period}: ${total}, all from other or unknown suppliers`,
  noData: 'No data yet',
  noRow: 'Not reported by this source',
  /** A row's source and year: use and trade dated apart when the partners come from another source or year
   *  (imports, or exports when the partners are buyers). */
  /** `importsOf`: what the flows are of, where narrower than the balance (oil: "crude-oil imports", "crude-oil exports"). */
  dated: (source: string, year: string, flowSource?: string, flowYear?: string, buyers = false, of = 'use', importsOf?: string) =>
    (!flowSource || !flowYear || (flowSource === source && flowYear === year) ? `${source}, ${year}`
      : `${source}, ${of} ${year} · ${flowSource}, ${importsOf ? (buyers ? importsOf.replace(/imports$/, 'exports') : importsOf) : buyers ? 'exports' : 'imports'} ${flowYear}`),
  /** Deliveries from suppliers that are not a country (SIPRI: non-state actors, NATO, the UN, unknown), in a list. */
  otherSuppliers: 'Other or unknown suppliers',
  /** Flows whose amount is the exporter's report, the importer's quantity being unusable (mirror data). */
  asReported: (flows: string[], marked = false) =>
    (marked && flows.length > 3 ? `${DEP_TEXT.flowList(flows, false)} as reported by the exporter, marked in the table` : `${list(flows)} as reported by the exporter`),
  /** Flows by name, largest first: up to three, then the rest counted, as the tables mark them. */
  flowList: (flows: string[], marked = true) => {
    const more = flows.length - 3;
    return more > 0 ? `${flows.slice(0, 3).join(', ')} and ${more} smaller ${more === 1 ? 'flow' : 'flows'}${marked ? ', marked in the table' : ''}` : list(flows);
  },
  /** Beside a flow in a table whose amount is the exporter's report. */
  flowMark: 'exporter’s report',
  /** How trade flows are reported, naming the shown flows that are the exporter's report, as the source line does:
   *  "as importers report them, except United States → Mexico and Spain → Morocco, as the exporter reports them". */
  asImporters: (them: 'it' | 'them', flows: string[] = [], to = '') =>
    `as importers report ${them}${to}${flows.length ? `, except ${DEP_TEXT.flowList(flows)}, as the exporter reports ${flows.length === 1 ? 'it' : 'them'}` : ''}`,
  /** Oil and gas supplier (or buyer) lists against the net imports (net exports) the reported flows cover, by band
   *  (COVER in src/lib/dependencies/model.ts). `k`: the coverage in per cent. */
  cover: {
    flows: 'of the flows covered',
    /** What the coverage is of: gas, the net imports (EIA use minus output); oil, the crude imports, as its flows are crude. */
    what: (resource: string, buyers = false) => (resource === 'oil' ? `crude-oil ${buyers ? 'exports' : 'imports'}` : `net ${buyers ? 'exports' : 'imports'}`),
    /** "Australia supplies 28% of its gas imports in the flows covered, which are 63% of its net imports". */
    supplies: (name: string, share: string, resource: string, k: number | null, buyers = false) =>
      `${name} ${buyers ? 'buys' : 'supplies'} ${share} of its ${resource === 'oil' ? `crude-oil ${buyers ? 'exports' : 'imports'}` : `${resource} ${buyers ? 'exports' : 'imports'}`} in the flows covered${k === null ? '' : `, which are ${k}% of its ${DEP_TEXT.cover.what(resource, buyers)}`}`,
    /** The list's line on a country page, for the partial band. */
    partial: (k: number, resource: string, buyers = false) => `The reported flows cover ${k}% of its ${DEP_TEXT.cover.what(resource, buyers)}.`,
    thin: (k: number, resource: string, buyers = false) => `${buyers ? 'Buyer' : 'Supplier'} data incomplete: the reported flows cover ${k}% of its ${DEP_TEXT.cover.what(resource, buyers)}`,
    missing: (routes: string[]) => `known missing: ${list(routes)}`,
    /** An importer that gives UN Comtrade no imports of its own: every flow is a supplier's report. */
    silent: (country: string, resource: string) => `Supplier data incomplete: ${country} reports no ${resource === 'oil' ? 'crude-oil' : resource} imports to UN Comtrade; the flows shown are its suppliers’ own reports, and some suppliers report none.`,
  },
  /** The whole method of a UN Comtrade flow, in one sentence; `us`: oil, whose flows into the United States are EIA's. */
  method: (us: boolean | 'gas' = false, measure = 'quantity') =>
    `Importers’ reports to UN Comtrade; the exporter’s report where the importer gives no usable ${measure} (marked “exporter’s report”)${us === 'gas' ? '; flows into and out of the United States from EIA' : us ? '; flows into the United States from EIA' : ''}.`,
  /** The flows that are the exporter's report, by name, after the method line; empty when there are none. */
  exporterFlows: (flows: string[]) => (flows.length ? ` Exporter’s report: ${DEP_TEXT.flowList(flows)}.` : ''),
  flow: (from: string, to: string) => `${from} → ${to}`,
  /** After a year that is shown because UN Comtrade's latest one is not yet complete. */
  mostReported: 'the latest year most countries have reported',
  /** The grid's tooltip, when the main supplier's figure is the exporter's report. */
  supplierAsReported: 'main supplier as reported by the exporter',
  /** A row with figures but no partners: the trade source names none for it. */
  noPartners: 'No partner data from the source',
  /** The section's shared source line: each row carries its own year. */
  yearsByRow: 'year in each row',
  partners: 'Main partners',
  buyersTag: '(buyers)',
  link: 'Dependencies tool',
  /** The section's finding, from its two most telling rows. */
  find: (c: string, parts: string[]) => `${c} ${parts.join('; it ')}.`,
  /** The imports it names, under one verb: "imports all of the rice it uses and 95% of the gas it uses". */
  findImports: (parts: string[]) => `imports ${list(parts)}`,
  findImportPart: (share: string | null, noun: string) => `${share === null ? 'all' : share} of ${ofUse(noun)}`,
  findExport: (noun: string) => `exports ${noun}`,
  findSelf: (c: string, nouns: string) => `${c} produces about as much ${nouns} as it uses.`,
  findNone: 'None of this page’s sources reports these resources for this country yet.',
};

export const COUNTRY_TEXT = {
  countries: 'Countries',
  kindCountry: 'Country page',
  kindTerritory: 'Territory',
  /** The <title> (the H1 is the name alone). */
  title: (name: string) => `${name}: imports, resources and key figures`,
  /** Closes the meta description when it fits: "Country page with sources: key figures, dependencies and more." */
  descriptionTail: (kind: string, minerals: boolean) => `${kind} with sources: key figures, dependencies${minerals ? ', minerals' : ''} and more.`,
  updated: (d: string) => `Updated ${d}`,
  auto: 'Written automatically from the figures on this page.',
  facts: { population: 'Population', administered: 'Administered by', status: 'Status', memberOf: 'Member of', membersAsOf: (date: string) => `as of ${date}` },
  /** A grouping's name in the "Member of" line, where the bloc's own name reads as a list of members. */
  memberName: { 'unsc-p5': 'UN Security Council (permanent member)' } as Record<string, string>,
  /** The name for one place, where it takes part under another name (Taiwan in APEC, as Chinese Taipei) or its membership is
   *  the grouping's own listing, not the place's confirmed one (Saudi Arabia in BRICS). */
  memberNameOf: { 'apec:TWN': 'APEC (member economy, as Chinese Taipei)', 'brics:SAU': 'BRICS (listed by BRICS; Saudi Arabia has not confirmed it)' } as Record<string, string>,
  supplyChains: 'Its supply chains',
  compare: (other: string) => `Compare with ${other}`,
  allCountries: 'All countries',
  boundaries: 'Boundaries: Natural Earth 1:50m, which shows who controls an area in practice. Borders shown do not imply endorsement.',
  locator: (name: string) => `Locator map: ${name}`,
  /** The locator map and the line under it link to the Atlas with the place selected. */
  openAtlas: (name: string) => `Open ${name} in the Atlas`,
  openAtlasLink: 'Open in the Atlas',
  keyFigures: 'Key figures',
  rank: (r: string, of: number) => `${r} of ${of}`,
  onThisPage: 'On this page',
  jumpTo: 'Jump to',
  backToTop: 'Back to top',
  /** The minerals section: every mineral where its share of world production is at least `pct`%. */
  mineralsHeading: (pct: number) => `Where it accounts for at least ${pct}% of world production`,
  mineralsMenu: 'Minerals',
  mineralsBars: (c: string, year: number) => `${possessive(c)} share of world production, ${year}`,
  /** After a mineral counted as primary production, not mine production (gallium). */
  primary: ' (primary gallium)',
  /** Under the country page's mineral bars when one is primary gallium. */
  primaryNote: 'Primary gallium: low-purity gallium recovered during ore processing, not mined.',
  mineralsLink: 'Critical minerals map',
  moreHeading: 'More figures',
  moreMenu: 'More figures',
  moreFind: (c: string) => `Shown only where a source covers ${c}.`,
  depsMenu: 'Dependencies',
  allHeading: 'All figures',
  allMenu: 'All figures',
  allFind: (c: string, n: number) => (n === 1 ? `1 measure on this site has a recent figure for ${c}.` : `${n} measures on this site have a recent figure for ${c}.`),
  allColumns: { measure: 'Measure', value: 'Value', year: 'Year', rank: 'Rank', source: 'Source' },
  /** Notes beside single figures in the table (a grid operator's own figure beside Ember's). */
  allNotes: 'Notes', allNote: (n: number) => `Note ${n}`,
  allLabel: (c: string) => `All figures for ${c}`,
  coverage: 'Coverage notes',
  sourcesHeading: 'Sources for this page',
  pageUpdated: (d: string) => `Page last updated ${d}`,
  howWeMeasure: 'How we measure',
  citation: (name: string, kind: string, url: string, year: number, date: string) => `geopolitics.tools (${year}). ${name}: ${kind.toLowerCase()}. ${url}, updated ${date}.`,
  // Few sources
  fewHeading: 'Few sources cover this place',
  fewBody: (c: string, n: number, total: number) => `${n} of the ${total} sources this site uses ${n === 1 ? 'has' : 'have'} figures for ${c}. The page shows what they report; the others either do not cover it or have no figure for it.`,
  fewCovered: 'With figures',
  fewNot: 'Checked, no figure',
  fewSuggest: 'Know a source that covers it? Write to data@geopolitics.tools.',
};

/** Profile summary sentences, each with its source and year in brackets. */
export const SUMMARY = {
  mines: (c: string, parts: string[], src: string) => `${c} mines ${list(parts)} (${src}).`,
  produces: (c: string, parts: string[], src: string) => `${c} produces ${list(parts)} (${src}).`,
  minePart: (share: string, mineral: string, first: boolean) => (first ? `${share} of the world’s ${mineral}` : `${share} of its ${mineral}`),
  /** After the source and year when a figure is the source's estimate. */
  estimated: 'estimated',
  people: (c: string, pop: string, popSrc: string, gdp: string | null, gdpSrc: string) =>
    gdp ? `${c} has ${pop} people (${popSrc}) and an economy of ${gdp} a year (${gdpSrc}).` : `${c} has ${pop} people (${popSrc}).`,
  imports: (c: string, share: string, noun: string, src: string) => `${c} imports ${share} of ${ofUse(noun)} (${withBasis(noun, src)}).`,
  importsAll: (c: string, noun: string, src: string) => `${c} imports all of ${ofUse(noun)} (${withBasis(noun, src)}).`,
  /** Several imports in one sentence, each with its own source: "It imports all of the rice it uses (FAOSTAT, 2024) and
   *  95% of the gas it uses (EIA, 2024)." */
  importsMany: (c: string, parts: string[]) => `${c} imports ${list(parts)}.`,
  importPart: (share: string | null, noun: string, src: string) => `${share === null ? 'all' : share} of ${ofUse(noun)} (${withBasis(noun, src)})`,
  hosts: (n: string, src: string) => `It hosts ${n} refugees and others in need of protection (${src}).`,
  fled: (n: string, src: string) => `${n} people from it are refugees or others in need of protection abroad (${src}).`,
  none: (c: string) => `Few of this site’s sources report figures for ${c}.`,
};

export const BLOCK_TEXT = {
  refugees: 'Refugees',
  hosted: (year: number) => `refugees and others in need of protection hosted, ${year}`,
  fledFrom: (year: number) => `from it, abroad, ${year}`,
  lastReported: (value: string, year: number) => `Last reported: ${value} (${year})`,
  refugeesLink: 'Refugees map',
  disasters: 'Disasters',
  alerts: (parts: string[]) => (parts.length ? `orange and red GDACS alerts in the past year: ${list(parts)}` : 'orange and red GDACS alerts in the past year'),
  noAlerts: 'No orange or red GDACS alert named it in the past year.',
  kinds: { EQ: ['earthquake', 'earthquakes'], TC: ['tropical cyclone', 'tropical cyclones'], FL: ['flood', 'floods'], DR: ['drought', 'droughts'], WF: ['wildfire', 'wildfires'], VO: ['volcanic eruption', 'volcanic eruptions'] } as Record<string, [string, string]>,
  disastersLink: 'Disasters map',
  pastYear: (from: string, to: string) => `${from} – ${to}`,
  emissions: 'Emissions',
  co2pc: (year: number, rank: string, of: number) => `CO2 per person, ${year}, ${rank} of ${of}`,
  emissionsLink: 'Emissions map',
  sanctions: 'Sanctions',
  listings: (parts: string[]) => `entries on the US, EU and UK lists give it as an address or nationality${parts.length ? `: ${list(parts)}` : ''}`,
  listPart: (list: string, n: string) => `${list} ${n}`,
  noListings: 'No entry on the US, EU or UK lists gives it as an address or nationality.',
  sanctionsNote: 'Counts entries (people, companies, ships and aircraft), not how strict the measures are.',
  sanctionsLink: 'Sanctions map',
  lending: 'Chinese loans and grants',
  lent: (from: number, to: number) => `committed by Chinese state lenders, ${from}–${to}`,
  lendingLink: 'Chinese loans and grants map',
  arms: 'Arms',
  armsImp: (period: string) => `arms imports, ${period}, million TIV`,
  armsLink: 'Arms transfers map',
};

/** Dossier sections beyond the profile's. */
export const DOSSIER_TEXT = {
  money: 'Money and reserves',
  moneyMenu: 'Money',
  moneyFind: (c: string, gdp: string, year: number) => `${possessive(c)} economy produced ${gdp} in ${year}.`,
  gdpChart: (c: string) => `${possessive(c)} GDP, current US$`,
  growth: 'Growth', inflation: 'Inflation', unemployment: 'Unemployment', fdi: 'Foreign investment in', trade: 'Trade, share of GDP',
  reserves: 'Reserves', reservesSplit: (fx: string, gold: string) => `Foreign currency and other reserves ${fx}; gold ${gold}`,
  fx: 'Foreign currency and other', gold: 'Gold',
  treasuries: 'US Treasury securities held',
  treasuriesNote: (month: string, prev: string | null) => (prev ? `${month}; ${prev} a year earlier` : month),
  people: 'People', peopleMenu: 'People',
  peopleFind: (c: string, pop: string, year: number) => `${c} had ${pop} people in ${year}.`,
  peopleLink: 'Population map',
  popChart: (c: string) => `${possessive(c)} population`,
  popProjection: 'UN projection, medium variant',
  popRange: 'Range between the UN low- and high-fertility scenarios',
  pyramid: (c: string) => `${possessive(c)} population by age`,
  men: 'Men', women: 'Women',
  pyramidBar: (group: string, sex: string, millions: string) => `${group}, ${sex.toLowerCase()}: ${millions} million`,
  pyramidLabel: (c: string, year: number) => `${possessive(c)} population by age in ${year}, men on the left and women on the right, in millions`,
  pyramidCaption: (lastEstimate: number) => `Millions of people in each five-year age group, men left and women right. Years after ${lastEstimate} are UN projections (medium variant).`,
  aged65: 'Aged 65 and over',
  /** The 65-and-over share's caption: a year after the UN's last estimate year is its medium-variant projection. */
  aged65Caption: (year: number, lastEstimate: number, source: string) => `${year}${year > lastEstimate ? ', Projection, medium variant' : ''} · ${source}`,
  tech: 'Technology and space', techMenu: 'Technology',
  /** `asOf`: the day a still-running year was counted (src/lib/as-of.ts); a finished year is its end. */
  techFind: (c: string, n: string, year: number, asOf?: string | null) => `Satellites owned in ${c} numbered ${n} ${asOf ? `as of ${asOf}` : `at the end of ${year}`}.`,
  satellites: 'Satellites in orbit', launches: 'Orbital launches', compute: 'Share of AI computing power', models: 'Notable AI models',
  links: 'Sanctions, Chinese loans and grants, and trade', linksMenu: 'Sanctions, loans and grants',
  climate: 'Climate and hazards', climateMenu: 'Climate',
  climateFind: (c: string, co2: string, year: number) => `${c} emitted ${co2} of CO2 from fossil fuels and cement in ${year}.`,
  co2: 'CO2 emissions', co2pc: 'CO2 per person', co2cum: 'CO2 since 1750', waterstress: 'Water stress',
  co2Chart: (c: string) => `${possessive(c)} CO2 emissions, million tonnes`,
  projection: 'Projection',
};

export const COMPARE_TEXT = {
  title: (a: string, b: string) => `${a} and ${b} compared`,
  kicker: 'Compare',
  lede: (a: string, b: string) => `${a} and ${b} side by side on the same measures, each figure with its source and year.`,
  description: (a: string, b: string) => `${a} and ${b} side by side: economy, people, military spending, emissions, minerals and more, with sources.`,
  /** A row's source and year: one year when both figures share it, else each country's own ("United States: 2024; China: 2023 · World Bank"). */
  sourceYear: (credit: string, years: { name: string; year: number | string }[]) => (new Set(years.map((y) => y.year)).size === 1
    ? `${credit}, ${years[0].year}`
    : `${years.map((y) => `${y.name}: ${y.year}`).join('; ')} · ${credit}`),
  /** A line beside a row's source where its unit needs saying (SIPRI's TIV; military spending's dollars). */
  measureNote: {
    armsimp: `Trend-indicator value (TIV): ${TIV_NOTE}.`, armsexp: `Trend-indicator value (TIV): ${TIV_NOTE}.`,
    milusd: 'In US dollars of each year, not adjusted for inflation.',
  } as Record<string, string>,
  keyHeading: 'Key figures',
  measure: 'Measure',
  higher: 'Higher',
  higherNote: '“Higher” marks the larger value in each row. It is not a judgement.',
  source: 'Source and year',
  overTime: 'Over time',
  sameScale: 'Both on the same scale.',
  minerals: 'Share of world production',
  mineralsFind: (year: number) => `Share of world mine output and primary gallium production in ${year}, for minerals where either has at least 1%.`,
  /** The mineral pairs' "–": USGS names the largest producers only, so a country it does not list is not a zero. */
  notListed: 'Not listed by USGS',
  notListedNote: '– Not listed by USGS. USGS names the largest producers of each mineral, so a country it does not list has no published share, which is not the same as zero.',
  /** A producer USGS lists with its figure withheld: the value (short on screen, full for screen readers) and the note. */
  withheld: 'Withheld',
  withheldLong: 'Withheld by USGS',
  withheldNote: 'Withheld by USGS: USGS lists this country as a producer but withholds the figure to protect company data.',
  others: 'Other comparisons',
  change: 'Change',
  /** The first and second country's colour, named on their chips (tokens cmp-first and cmp-second). */
  /** Before the measures not compared. */
  notBoth: 'Not available for both.',
  /** "No data for Mali: satellites, launches (source: CelesTrak); for either: AI computing power (source: Epoch AI).
   *  Not drawn over time: military spending as a share of GDP (the latest year both have is 2013)." */
  notCompared: (groups: { name: string | null; items: string[]; sources: string[] }[], over: string[] = []) => [
    groups.length ? `${groups.map((g, i) => `${i ? 'for' : 'No data for'} ${g.name ?? 'either'}: ${g.items.join(', ')} (${g.sources.length > 1 ? 'sources' : 'source'}: ${g.sources.join(', ')})`).join('; ')}.` : '',
    over.length ? `Not drawn over time: ${over.join('; ')}.` : '',
  ].filter(Boolean).join(' '),
  /** A chart measure not drawn: one country has no yearly figures, or the latest year both have is old. */
  notDrawn: (noun: string, lacks: string | null, ended: number | null) =>
    `${noun} (${lacks ? `no yearly figures for ${lacks}` : `the latest year both have is ${ended}`})`,
  /** Each measure as it reads inside the "Not compared" line. */
  nouns: {
    gdp: 'GDP', population: 'population', gdppc: 'GDP per person', growth: 'economic growth', inflation: 'inflation',
    reserves: 'reserves', milpct: 'military spending as a share of GDP', milusd: 'military spending', armsexp: 'arms exports',
    armsimp: 'arms imports', co2: 'CO2 emissions', co2pc: 'CO2 per person', satellites: 'satellites', launches: 'launches',
    aicompute: 'AI computing power', lex: 'life expectancy', median: 'median age',
  } as Record<string, string>,
  // The page for any two countries (/compare?a=germany&b=france, D21).
  anyTitle: 'Compare two countries',
  anyLede: 'Pick any two countries or territories to see them side by side on the same measures, each figure with its source and year.',
  anyDescription: 'Any two countries side by side: economy, people, military spending, emissions, minerals and more, with sources.',
  pickAny: 'Pick any two countries',
  first: 'First country',
  second: 'Second country',
  compareWith: 'Compare with…',
  go: 'Compare',
  readyMade: 'Ready-made comparisons',
  loading: 'Loading the figures…',
  failed: 'The figures could not be loaded. Check your connection and try again.',
  unknown: (slug: string) => `There is no country page called “${slug}”. Pick a country from the list.`,
  same: 'Pick two different countries.',
  pickTwo: 'Pick two countries to compare them.',
  /** A grouping typed into a country box: "Compare works for two countries. See the European Union’s page for its
   *  members and shares", the page linked. `name` as it reads in a sentence ("the European Union", "NATO"). */
  blocNote: (name: string) => ({ before: 'Compare works for two countries. See ', link: `${possessive(name)} page`, after: ' for its members and shares.' }),
  /** Other words readers type for a grouping, beside its id, name and full name. */
  blocAliases: { 'unsc-p5': ['UN Security Council', 'UNSC', 'P5', 'Security Council'], 'opec-plus': ['OPEC plus'], eaeu: ['EEU', 'Eurasian Union'] } as Record<string, string[]>,
  shown: (a: string, b: string) => `Showing ${a} and ${b}.`,
};

export const INDICATOR_PAGE = {
  indexTitle: 'Indicators',
  indexLede: (n: number) => `${n} country measures from official and research sources, each with a ranked table, a map, its trend and how it is measured.`,
  indexDescription: 'Every country measure on geopolitics.tools by topic, with its source and latest year.',
  latest: 'Latest year',
  countries: 'Countries',
  measureCol: 'Measure',
  sourceCol: 'Source',
  noYear: 'One value per country',
  pending: 'Waiting for the source',
  notInSnapshot: 'Not in this data release',
  definition: 'Definition.',
  methodology: 'How we measure',
  ranked: 'Countries and territories with data, ranked',
  yearShown: 'Year shown',
  forAll: (y: number) => `${y} for all`,
  latestAvailable: 'Latest available',
  find: 'Find a country',
  rank: 'Rank', country: 'Country', year: 'Year',
  captionCommon: (y: number) => `Every row is ${y}, so countries are compared on the same year.`,
  captionLatest: (n: number, y: number) => `${n} rows use a year before ${y}; rankings in this view mix years.`,
  tableLabel: (label: string) => `Countries ranked by ${lc(label)}`,
  showAll: (n: number) => `Show all ${n}`,
  coverage: (n: number, of: number, y: number) => `${n} of ${of} have a figure for ${y} on this site.`,
  /** For a source that records events rather than collecting reports (UCDP), with the places above 0. */
  coverageEvents: (source: string, n: number, k: number, y: number) => `${source} covers ${n} countries and territories; ${k} had at least one recorded death in ${y}.`,
  coverageRest: 'The rest have no figure for that year yet; “Latest available” includes their most recent year, up to two years earlier.',
  coverageStatic: (n: number) => `${n} countries and territories have a figure.`,
  preliminary: (years: string) => `Some countries have already reported ${years}; it stays preliminary until most have.`,
  mapTitle: (unit: string, y: number) => `${unit}, ${y}`,
  notReported: (y: number) => `Not reported for ${y}`,
  mapLabel: (label: string, y: number) => `Map: ${lc(label)} by country, ${y}`,
  overTime: 'Over time',
  trendFind: (lo: string, hi: string, from: number, to: number, who = 'country’s value') => (lo === hi ? `The median ${who === 'country’s value' ? who : `among ${who}`} was ${lo} in every year from ${from} to ${to}.` : `The median ${who === 'country’s value' ? who : `among ${who}`} ranged from ${lo} to ${hi} between ${from} and ${to}.`),
  noteLabel: (n: number) => `Note ${n}`,
  /** After the coverage line, for a source that does not cover every place (INDICATOR_TEXT `uncovered`). */
  uncovered: (words: string, zero = '0 where none was recorded') => `Places with no figure are ${words.charAt(0).toLowerCase()}${words.slice(1)}; the others have one for every year, ${zero}.`,
  trendCaption: (y: number, who = 'reporting countries') => `The median of ${who} and the five highest in ${y}. Dashed: median.`,
  median: 'Median',
  caveats: 'Caveats',
  related: 'Related',
  relatedIndicator: 'Indicator',
  download: 'Download',
  downloadCsv: 'Download CSV, all years',
  downloadNote: (licence: string, credit: string) => `Licence: ${licence}. Credit: ${credit}. Columns: country, ISO3, year, value, status, source, retrieved.`,
  shownOnly: 'Shown on the site, not available for download: the source’s terms do not allow it, or have not yet been confirmed.',
  /** `asOf`: the day a still-running year was counted (src/lib/as-of.ts), said in place of the year ("As of 27 Nov 2026"). */
  answer: (top: string, verb: string, value: string, year: number, asOf?: string | null) => `${asOf ? `As of ${asOf}` : `In ${year}`}, ${top} ${verb}: ${value}.`,
  answerStatic: (top: string, verb: string, value: string) => `${top} ${verb}: ${value}.`,
  /** Several places share the top value: all are named, the verb in the plural ("was" → "were", "has" → "have"). */
  answerJoint: (names: string, verb: string, value: string, year?: number, asOf?: string | null) => `${asOf ? `As of ${asOf}, ` : year ? `In ${year}, ` : ''}${names} each ${verb.replace(/^was /, 'were ').replace(/^has /, 'have ').replace(/^owns /, 'own ')}: ${value}.`,
  shareText: (label: string) => `Countries by ${lc(label)}`,
  description: (label: string, year: number | undefined, source: string) => `Countries ranked by ${lc(label)}${year ? ` in ${year}` : ''}, with a map, the trend and how it is measured. Source: ${source}.`,
  projections: (after: number) => `Years after ${after} are projections.`,
  estimates: (n: number, after: number) => `For ${n} ${n === 1 ? 'country' : 'countries'}, actual figures end earlier; their years up to ${after} are estimates, tagged in the table and dashed in the chart.`,
};

/** Each indicator's answer verb ("had the largest economy") and caveats. Indicators without one use the default. */
/** `sentence`, when given, replaces the "{top} {verb}: {value}" form; it gets the place as named mid-sentence (`top`)
 *  and at a sentence's start (`start`). */
export const ANSWER: Record<string, { verb: string; /** The verb when the figure is counted on a day, not over a year ("owns", not "owned"). */ asOfVerb?: string; caveats?: string[]; sentence?: (top: string, value: string, start: string, year?: number) => string }> = {
  gdp: { verb: 'had the largest economy', caveats: ['GDP in current US$ moves with exchange rates as well as output.', 'Compare economies over time with economic growth, which removes price changes.'] },
  gdppc: { verb: 'had the highest GDP per person', caveats: ['GDP per person is an average; it says nothing about how income is shared.'] },
  growth: { verb: 'had the fastest economic growth' },
  inflation: { verb: 'had the highest inflation' },
  unemployment: { verb: 'had the highest unemployment rate', caveats: ['The ILO models many countries’ figures where surveys are missing.'] },
  reserves: { verb: 'held the largest reserves' },
  trade: { verb: 'had the largest trade relative to GDP', caveats: ['Small economies that re-export goods can trade more than their GDP.'] },
  fdi: { verb: 'received the most foreign direct investment', caveats: ['Net inflows can be negative when investors withdraw more than they put in.'] },
  remittances: { verb: 'received the most remittances relative to GDP' },
  population: { verb: 'had the largest population' },
  popun: { verb: 'had the largest population' },
  tfr: { verb: 'had the most births per woman' },
  median: { verb: 'had the highest median age' },
  lex: { verb: 'had the highest life expectancy' },
  refout: { verb: 'was the origin of the most refugees and others in need of international protection', caveats: ['Palestinian refugees under UNRWA’s mandate are not in UNHCR’s figures.'] },
  refin: {
    sentence: (top, value, _start, year) => `In ${year}, UNHCR counts ${value} people in these groups in ${top}, the most of any country.`,
    verb: 'hosted the most refugees and others in need of international protection', caveats: ['Counts refugees, asylum seekers and other people in need of international protection, as UNHCR reports them.'] },
  refinpc: { verb: 'hosted the most refugees and others in need of international protection for its population', caveats: ['Divides UNHCR’s count by World Bank population.'] },
  idps: { verb: 'had the most people displaced inside the country' },
  wheatprod: { verb: 'produced the most wheat' }, wheatimp: { verb: 'imported the most wheat' },
  maizeprod: { verb: 'produced the most maize' }, maizeimp: { verb: 'imported the most maize' },
  riceprod: { verb: 'produced the most rice', caveats: ['The paddy harvest is converted to milled rice at a fixed 67%.'] }, riceimp: { verb: 'imported the most rice' },
  soyprod: { verb: 'produced the most soybeans' }, soyimp: { verb: 'imported the most soybeans' },
  fertpotash: { verb: 'used the most potash fertiliser' }, fertphosphate: { verb: 'used the most phosphate fertiliser' },
  co2: { verb: 'emitted the most CO2 from fossil fuels and cement', caveats: ['Fossil fuels and cement only; land use and other greenhouse gases are not included.'] },
  co2pc: { verb: 'emitted the most CO2 from fossil fuels and cement per person' },
  co2cum: { verb: 'has emitted the most CO2 from fossil fuels and cement since 1750' },
  co2trade: { verb: 'had the largest net CO2 imports through trade, relative to emissions inside its borders', caveats: ['Consumption-based figures end earlier than the others and cover fewer countries.'] },
  waterstress: { verb: 'had the highest water stress', caveats: ['A country score averages basins that can differ a great deal.'] },
  waterdep: { verb: 'got the largest share of its water from abroad' },
  milpct: { verb: 'spent the largest share of its GDP on its military', caveats: ['Figures for countries at war, or with large off-budget spending, are SIPRI estimates and carry the most uncertainty.', 'A rising share can mean more spending or a smaller economy.'] },
  milusd: {
    // "Current US dollars" reads as today's dollars: each year's figure is in that year's dollars, not adjusted.
    sentence: (top, value, _start, year) => `In ${year}, among places with a ${year} figure, ${top} spent the most on its military: ${value}, in ${year} US dollars, not adjusted for inflation.`,
    verb: 'spent the most on its military', caveats: ['Each year’s figure is in that year’s US dollars, not adjusted for inflation, so years are not directly comparable.'] },
  armsimp: { verb: 'imported the most major arms', caveats: [`Trend-indicator value (TIV): ${TIV_NOTE}.`, 'Deliveries are lumpy; compare five-year totals, as SIPRI does.'] },
  armsexp: { verb: 'exported the most major arms', caveats: [`Trend-indicator value (TIV): ${TIV_NOTE}.`] },
  satellites: { verb: 'owned the most satellites in orbit', asOfVerb: 'owns the most satellites in orbit', caveats: ['Counts payloads in orbit by owner, working or not.'] },
  launches: { verb: 'made the most orbital launches', caveats: ['Launches count for the country of the launch site, except Baikonur, in Kazakhstan, which counts for Russia, which runs it; a launch from the sea counts for the state that runs the platform.'] },
  power: { verb: 'generated the most electricity', caveats: ['Generation inside the country, before trade in electricity and losses in the grid.'] },
  lowcarbon: { verb: 'had the highest low-carbon share of electricity', caveats: ['Low-carbon counts nuclear, hydro, wind, solar, bioenergy and other renewables. A small system can reach a high share with one large dam.'] },
  coalpower: { verb: 'had the highest share of electricity from coal' },
  windsolar: { verb: 'had the highest share of electricity from wind and solar' },
  aicompute: {
    verb: 'had the largest share of AI computing power', caveats: [
      'Counts only the AI supercomputers Epoch AI has documented in operation; many private systems are not included.',
      'Computing power is counted in H100-equivalents: how many of Nvidia’s H100 chips, a common chip for training AI, would do the same work.',
    ],
    sentence: (_top, value, start) => `${start} had ${value} of the computing power of AI supercomputers documented by Epoch AI, the largest share (many private systems are not included).`,
  },
  netuser: { verb: 'had the largest share of people using the internet', caveats: ['People who used the internet in the last three months, from national surveys and statistics that ITU gathers; how well countries measure it varies.'] },
  ictexp: { verb: 'exported the most ICT services', caveats: ['ICT services are telecom, computer and information services sold to buyers abroad, from balance-of-payments data. They don’t include goods such as phones or chips.'] },
  ictshare: { verb: 'had the largest share of ICT in its service exports', caveats: ['ICT services are telecom, computer and information services sold to buyers abroad, from balance-of-payments data. They don’t include goods such as phones or chips.'] },
  sanctions: {
    verb: 'had the most sanctions list entries', caveats: ['The counts are of entries, not of how strict the measures are.'],
    sentence: (top, value) => `${value} list entries give ${top} as an address or nationality, the most of any country (counts entries, not how strict the measures are).`,
  },
  chinaloans: { verb: 'was the country China committed the most loans and grants to', caveats: ['Commitments, not disbursements: what was agreed, not what was paid out.'] },
};
export const DEFAULT_VERB = 'had the highest value';

export const SOURCES_PAGE = {
  title: 'Sources',
  kicker: 'About the site',
  lede: (n: number) => `The ${n} sources behind every figure: what each feeds, its licence, how often we check it and when it last changed.`,
  description: 'Every data source used on geopolitics.tools, with licence, update schedule, last refresh and corrections.',
  downloadsLine: 'Downloads are on each page, where the source allows it.',
  columns: { source: 'Source', feeds: 'Feeds', licence: 'Licence', download: 'Download', every: 'We check', last: 'Last refresh', status: 'Status' },
  yes: 'Yes', shownOnly: 'Shown only', toConfirm: 'To confirm',
  status: { live: 'Live', delayed: 'Delayed', manual: 'Manual import', soon: 'Wave 2' } as Record<string, string>,
  statusWhy: {
    live: 'Fetched on schedule', delayed: 'Past its update window',
    manual: 'Imported by hand on release', soon: 'Not live yet',
  } as Record<string, string>,
  every: (hours: number) => (hours <= 1 ? 'Hourly' : hours < 24 ? `Every ${hours} hours` : hours === 24 ? 'Daily' : hours % 24 === 0 && hours / 24 === 7 ? 'Weekly' : `Every ${Math.round(hours / 24)} days`),
  onRelease: (release: string) => `On release (${release})`,
  byHand: (every: string) => `By hand, ${every}`,
  never: 'Not yet',
  tableLabel: 'Data sources',
  corrections: 'Corrections',
  correctionsLede: 'Every correction to a published figure, newest first. Correction notices on pages link here.',
  correctionsCols: ['Date', 'Page', 'What changed'],
  noCorrections: 'No corrections yet.',
  report: 'Report a correction: data@geopolitics.tools',
  measures: 'All sources',
  caption: 'Generated from the source registry on each build. Download: “Yes” means pages that use the source offer a CSV; “Shown only” means the figures are on the site but the licence does not allow a download, or has not yet been confirmed.',
  licencesHeading: 'Licences and credit',
  licencesBody: [
    'Free to access does not always mean free to republish. Each source has a record of what we may show, offer for download and derive, and the credit it needs; that credit travels with every chart and CSV.',
    'Where a source does not allow redistribution, or its terms have not yet been confirmed, its pages show the figures without a download and say so.',
  ],
  lateHeading: 'When a source is late or fails',
  lateBody: [
    'If a fetch fails its checks (format, completeness, units, unusually large changes) the last good version stays on the site. A source past its update window shows as Delayed here.',
    'A source is listed once a page on the site uses its data. One waiting for an access key, permission to reuse its data or its first import is not listed yet, and the views it feeds stay hidden.',
  ],
};

export const NOT_FOUND = {
  title: 'This page is not on the map',
  lede: 'There is no page at this address. It may have moved, or the link may be mistyped.',
  dym: 'Did you mean',
  home: 'Home page',
  countries: 'Countries',
  indicators: 'Indicators',
  description: 'There is no page at this address.',
};

export const OG_TEXT = {
  countryKicker: 'Country page',
  indicatorKicker: 'Indicator',
  compareKicker: 'Compare',
  pageKicker: 'geopolitics.tools',
  source: (s: string) => `Source: ${s}`,
  /** The source as it closes the card's alt text. */
  altSource: (s: string) => `source: ${s}`,
  /** The credit for a country card's mineral bars, beside the headline figure's. */
  mineralSource: (credit: string) => `${credit} (mineral shares)`,
  /** The fallback cards' line under the title, before the address: the site default and the pages with no figure. */
  siteTitle: 'Maps and figures on resources, technology, climate, security and power',
  siteLine: 'Every number with its source and date.',
  pageLine: {
    countries: 'Key figures for every country and territory',
    indicators: 'Every measure, with the countries ranked',
    about: 'What the site is and where its figures come from',
    methodology: 'How each measure is worked out',
    privacy: 'What is recorded when you visit',
    sources: 'Every data source, with its licence and last refresh',
  } as Record<string, string>,
  /** og:image:alt and twitter:image:alt when a page names no share card. */
  altFallback: (title: string) => `Share card: ${title}`,
};

export const SAMPLE_BANNER = 'Sample data build: every figure on this page is illustrative, from the prototype’s sample files, not real data.';
export const DRAFT_BANNER = 'Draft, waiting for the editor’s approval. This text was drafted with AI from the spec and the source records, and is not final.';

/** Short source names for brackets and key figures: "(World Bank, 2024)". */
export const SOURCE_SHORT: Record<string, string> = {
  worldbank: 'World Bank', 'imf-weo': 'IMF World Economic Outlook', portwatch: 'IMF PortWatch', owid: 'Global Carbon Budget', faostat: 'FAOSTAT', 'usgs-minerals': 'USGS',
  unhcr: 'UNHCR', sipri: 'SIPRI', wpp: 'UN WPP 2024', celestrak: 'Orbital data from CelesTrak', epoch: 'Epoch AI', csl: 'US CSL',
  'eu-sanctions': 'EU sanctions list', 'uk-sanctions': 'UK Sanctions List', aiddata: 'AidData, Global Chinese Development Finance Dataset 3.0', aqueduct: 'WRI Aqueduct',
  aquastat: 'FAO AQUASTAT', gdacs: 'GDACS', 'usgs-quakes': 'USGS', treasury: 'US Treasury TIC', 'treasury-history': 'US Treasury TIC',
  eia: 'EIA', comtrade: 'UN Comtrade', ember: 'Ember', ucdp: 'UCDP', ipc: 'IPC', pinksheet: 'World Bank Pink Sheet',
};

/** Shorter still, for meta descriptions, where the source line's full name would run past 170 characters. */
export const SOURCE_BRIEF: Record<string, string> = { aiddata: 'AidData', ipc: 'IPC' };

/** Where an indicator's figures come from, when the publisher is not the original source. */
/** WRI Aqueduct's credit after its name, as its terms ask: the access date, its site and its licence (links in
 *  src/lib/source-links.ts). */
/** PeeringDB's credit after its name: the day its files were fetched (link in src/lib/source-links.ts). */
export const PEERINGDB_CREDIT = (d: string) => `fetched on ${d}`;
/** IPC's terms (API terms of use, March 2023) ask for its licence, the date the data was last updated and a link to
 *  ipcinfo.org, and a link to cadreharmonise.org with Cadre Harmonisé data, which every food crises view has. */
export const IPC_CREDIT = (d: string) => `updated ${d}, ipcinfo.org, cadreharmonise.org (CC BY-NC-SA 3.0 IGO)`;
export const AQUEDUCT_CREDIT = (d: string) => `accessed on ${d}, aqueduct.wri.org (CC BY 4.0)`;

/** The credit SIPRI asks for, with the full name of the database. */
/** The database's name alone, for the share images, whose source line must fit one line beside the logo. */
export const ARMS_DATABASE = 'SIPRI Arms Transfers Database';
const ARMS_CREDIT = 'Information from the Stockholm International Peace Research Institute (SIPRI), SIPRI Arms Transfers Database';

export const SOURCE_NOTE: Record<string, string> = {
  armsexp: ARMS_CREDIT, armsimp: ARMS_CREDIT, armsexp5: ARMS_CREDIT, armsimp5: ARMS_CREDIT,
  milpct: 'World Bank, from SIPRI data', milusd: 'World Bank, from SIPRI data',
  unemployment: 'World Bank, from ILO modelled estimates', refinpc: 'UNHCR; World Bank population',
  gdppc: 'World Bank', sanctions: 'US CSL; EU sanctions list; UK Sanctions List',
  entitylist: 'US Consolidated Screening List (Entity List)',
  // Epoch's two datasets, each credited by its own name (linked in src/lib/source-links.ts).
  aicompute: 'Epoch AI, "Data on GPU clusters" (CC BY 4.0)', aimodels: 'Epoch AI, "Data on AI models" (CC BY 4.0)',
  outages: 'IODA (Georgia Tech)',
  // The view's credit adds the dataset version (src/lib/views.ts creditOf).
  cyber: 'EuRepoC Global Dataset of Cyber Incidents, CC BY-NC 4.0',
  // The original publisher as the World Bank's series metadata names it, then the World Bank and its licence.
  netuser: 'ITU World Telecommunication/ICT Indicators Database, via World Bank (IT.NET.USER.ZS), CC BY 4.0',
  ictexp: 'IMF Balance of Payments Statistics, via World Bank (BX.GSR.CCIS.CD), CC BY 4.0',
  ictshare: 'IMF Balance of Payments Statistics, via World Bank (BX.GSR.CCIS.ZS), CC BY 4.0',
  sanctionsus: 'US CSL (SDN list)', sanctionseu: 'EU sanctions list', sanctionsuk: 'UK Sanctions List',
};

export const COUNTRIES_INDEX = {
  title: 'Countries',
  lede: (n: number, t: number) => `${n} country and territory pages${t ? `, ${t} of them territories` : ''}, each built from the figures our sources publish for it.`,
  description: 'Every country and territory on geopolitics.tools: key figures with world rank, dependencies, minerals, sanctions and more, with sources.',
  compare: 'Compare',
  az: 'All countries and territories',
  find: 'Find a country',
  territory: 'Territory',
  fewSources: 'Few sources',
  jump: 'Jump to letter',
};

/** One- or two-sentence definitions for indicator pages, in the source's terms. */
export const DEFINITION: Record<string, string> = {
  gdp: 'Gross domestic product: the value of all goods and services produced in a year, in current US dollars at market exchange rates.',
  gdppc: 'GDP divided by population, in current US dollars.',
  growth: 'The yearly change in GDP at constant prices, so price rises are taken out.',
  inflation: 'The yearly change in consumer prices, as an average over the year.',
  debt: 'Gross debt of general government as a share of GDP.',
  deficit: 'General government net lending or borrowing as a share of GDP; a negative figure is a deficit.',
  currentaccount: 'Trade in goods and services plus income and transfers with the rest of the world, as a share of GDP.',
  unemployment: 'People without work who are looking for it, as a share of the labour force (ILO modelled estimates).',
  reserves: 'Foreign currency, gold, IMF reserve position and special drawing rights held by the central bank, in current US dollars.',
  trade: 'Exports plus imports of goods and services, as a share of GDP.',
  fdi: 'Net inflows of foreign direct investment: new investment by foreign owners minus what they withdraw, in current US dollars.',
  remittances: 'Money sent home by people working abroad, and compensation of workers, as a share of GDP.',
  population: 'Everyone living in the country, whatever their legal status or citizenship, at mid-year.',
  popun: 'Population at 1 July, from the UN World Population Prospects 2024, with the UN medium-variant projection after 2023.',
  tfr: 'The number of children a woman would have if she lived through her childbearing years at this year’s birth rates.',
  median: 'The age that divides the population into two halves of equal size.',
  lex: 'How long a newborn would live on average if this year’s death rates held throughout their life.',
  refout: 'Refugees, asylum seekers and other people in need of international protection who come from the country, by UNHCR’s count.',
  refin: 'Refugees, asylum seekers and other people in need of international protection living in the country, by UNHCR’s count.',
  refinpc: 'Refugees and others in need of international protection hosted, per 1,000 residents.',
  idps: 'People forced to leave their homes who remain inside their own country, as reported by UNHCR.',
  oilprod: 'Crude oil, including lease condensate, produced per day.',
  oiluse: 'Petroleum and other liquids consumed per day.',
  gasprod: 'Dry natural gas produced, in billion cubic metres.',
  gasuse: 'Dry natural gas consumed, in billion cubic metres.',
  power: 'Electricity generated in the year, in terawatt-hours.',
  lowcarbon: 'The share of electricity from nuclear, hydro, wind, solar, bioenergy and other renewables.',
  coalpower: 'The share of electricity generated from coal.',
  windsolar: 'The share of electricity generated from wind and solar.',
  wheatprod: 'Wheat harvested in the year, in million tonnes.',
  wheatimp: 'Wheat imported in the year, in million tonnes.',
  maizeprod: 'Maize harvested in the year, in million tonnes.',
  maizeimp: 'Maize imported in the year, in million tonnes.',
  riceprod: 'Rice harvested in the year: the paddy harvest converted to milled rice at a fixed 67%, in million tonnes of milled rice.',
  riceimp: 'Rice imported in the year, in million tonnes of milled rice (FAOSTAT item 30, rice in milled equivalent).',
  soyprod: 'Soybeans harvested in the year, in million tonnes.',
  soyimp: 'Soybeans imported in the year, in million tonnes.',
  fertpotash: 'Potash fertiliser used in agriculture, in million tonnes of potassium oxide (K2O).',
  fertphosphate: 'Phosphate fertiliser used in agriculture, in million tonnes of phosphorus pentoxide (P2O5).',
  co2: 'Carbon dioxide from fossil fuels and cement production inside the country, in million tonnes.',
  co2pc: 'CO2 from fossil fuels and cement divided by population, in tonnes per person.',
  co2cum: 'All CO2 from fossil fuels and cement emitted inside the country since 1750, in million tonnes.',
  co2trade: 'Emissions embodied in imports minus those embodied in exports, as a share of emissions inside the country. Negative means more is exported than imported.',
  waterstress: 'How much of the available surface and ground water is withdrawn each year, as a score from 0 (low) to 5 (extremely high).',
  waterdep: 'The share of a country’s renewable water that flows in from other countries.',
  milpct: 'Military expenditure as a share of GDP, using SIPRI’s definition: spending on armed forces, defence ministries, paramilitary forces and military space activities.',
  milusd: 'Military expenditure in US dollars of each year (2025 figures in 2025 US dollars), not adjusted for inflation, using SIPRI’s definition.',
  conflictdeaths: 'Deaths in state-based conflict, non-state conflict and one-sided violence against civilians, UCDP best estimate.',
  armsimp: `Deliveries of major conventional weapons received, in millions of SIPRI trend-indicator values (TIV): ${TIV_NOTE}.`,
  armsexp: `Deliveries of major conventional weapons supplied, in millions of SIPRI trend-indicator values (TIV): ${TIV_NOTE}.`,
  hunger: 'People in IPC Phase 3 (crisis) or worse in the latest analysis.',
  hungershare: 'The share of the analysed population in IPC Phase 3 (crisis) or worse.',
  satellites: 'Payloads in orbit at the end of the year, counted by owning country, whether working or not. The latest year counts what was in orbit on the date of the catalogue’s newest entry.',
  launches: 'Orbital launches in the year that put at least one satellite in orbit, counted for the country of the launch site. The year shown is the latest complete year.',
  aicompute: 'The country’s share of the computing power of AI supercomputers documented by Epoch AI in operation, in H100-equivalents (how many Nvidia H100 chips would do the same work).',
  netuser: 'Share of the population who used the internet in the last three months, from any place and on any device: computer, phone, games machine or TV.',
  ictexp: 'Exports of telecom, computer and information services, in current US dollars, as each country reports them in its balance of payments.',
  ictshare: 'ICT service exports as a share of all the country’s service exports, from its balance of payments.',
  sanctions: 'Entries on the US Specially Designated Nationals list (from the US Consolidated Screening List, without its Entity List), the EU financial sanctions list and the UK Sanctions List, each placed in the country of its first address, else its nationality. A target on two lists counts once for each.',
  chinaloans: 'Loans and grants committed by Chinese government and state-owned lenders, in constant 2021 US dollars.',
};

/** Related measures for an indicator page, besides those in its group. */
export const RELATED: Record<string, string[]> = {
  milpct: ['milusd', 'armsimp', 'armsexp'], milusd: ['milpct', 'armsexp'], gdp: ['gdppc', 'growth', 'population'],
  co2: ['co2pc', 'co2cum', 'co2trade'], co2pc: ['co2', 'co2cum'], refin: ['refinpc', 'refout', 'idps'], population: ['popun', 'tfr', 'median'],
};

export const LONGREAD_TEXT = {
  home: 'Home',
  changed: (d: string) => `Last changed ${d}`,
  read: (min: number) => `${min} minute read`,
  kept: 'This page is written in Markdown and kept in the site’s repository.',
};

/** What a source feeds beyond the indicator registry, for the Sources page. */
export const SOURCE_FEEDS: Record<string, string[]> = {
  gdacs: ['Disasters'], 'usgs-quakes': ['Earthquakes'], ioda: ['Internet outages'], portwatch: ['Ports and chokepoints'],
  celestrak: ['Space'], csl: ['Sanctions (Specially Designated Nationals list)', 'Export controls (Entity List)'], 'eu-sanctions': ['Sanctions'], 'uk-sanctions': ['Sanctions'], pinksheet: ['Commodity prices'],
  treasury: ['US Treasury holdings'], 'treasury-history': ['US Treasury holdings'], epoch: ['AI models'], cables: ['Submarine cables'],
  faostat: ['Dependencies at a glance', 'Food trade'], sipri: ['Arms transfers'], gem: ['Power plants and pipelines'], gdw: ['Dams'],
  aiddata: ['Chinese loans and grants'], 'usgs-minerals': ['Critical minerals'], comtrade: ['Oil, gas, fertiliser and chip trade'], peeringdb: ['Internet exchange points'],
  eia: ['Oil and gas'], ember: ['Electricity'], ucdp: ['Conflict'], ipc: ['Food crises'],
  fas: ['Nuclear weapons'], unoda: ['Nuclear treaties'], eurepoc: ['Cyber incidents'],
};
