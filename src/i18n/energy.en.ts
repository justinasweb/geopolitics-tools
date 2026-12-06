// English words for the oil and gas views (/oil, /oil/consumption, /oil/trade, /oil/reserves and the same for /gas):
// EIA production, use and reserves, net trade worked out from them, and UN Comtrade's flows. Same rules as
// pages.en.ts: templates take figures already formatted and return plain sentences, plain verbs, no adjectives that
// judge, and a sentence whose figure is missing is left out. Another language is another file with the same keys.
import { DEP_TEXT, list } from './pages.en.ts';
import { todaysMembers } from './members.en.ts';

/** "Malaysia’s", "the Netherlands’". */
const poss = (name: string) => (name.endsWith('s') ? `${name}’` : `${name}’s`);

export type EnergyLayer = 'production' | 'consumption' | 'trade' | 'reserves';
export type FuelId = 'oil' | 'gas';

export interface FuelText {
  /** The section's name and the start of a title ("Oil"). */
  pick: string;
  /** Inside a sentence ("oil", "natural gas"). */
  name: string;
  /** What each layer counts, after the title. */
  basis: Record<EnergyLayer, string>;
  /** The flows on the trade map. */
  flows: string;
  /** Inside a sentence about production, when it counts less than the whole fuel ("crude oil"). */
  produced: string;
}

const LAYER = {
  production: { pick: 'Production', title: (f: string) => `${f} production`, figure: 'Production', measure: 'of world production', worldLabel: 'World production', legend: (y: number) => `Share of world production, ${y}`,
    shown: { measure: 'of production in the countries shown', worldLabel: 'Production, countries shown', legend: (y: number) => `Share of production in the countries shown, ${y}` } },
  consumption: { pick: 'Consumption', title: (f: string) => `${f} consumption`, figure: 'Consumption', measure: 'of world consumption', worldLabel: 'World consumption', legend: (y: number) => `Share of world consumption, ${y}`,
    shown: { measure: 'of consumption in the countries shown', worldLabel: 'Consumption, countries shown', legend: (y: number) => `Share of consumption in the countries shown, ${y}` } },
  trade: { pick: 'Trade', title: (f: string) => `${f} exporters and importers`, figure: 'Net trade', measure: '', worldLabel: 'Net exports of the exporters listed', legend: (y: number, unit = '') => `Output minus use${unit ? `, ${unit}` : ''}, ${y}`,
    shown: { measure: '', worldLabel: 'Net exports of the exporters listed', legend: (y: number, unit = '') => `Output minus use${unit ? `, ${unit}` : ''}, ${y}` } },
  reserves: { pick: 'Reserves', title: (f: string) => `${f} reserves`, figure: 'Proved reserves', measure: 'of world proved reserves', worldLabel: 'World proved reserves', legend: (y: number) => `Share of world proved reserves, ${y}`,
    shown: { measure: 'of proved reserves in the countries shown', worldLabel: 'Proved reserves, countries shown', legend: (y: number) => `Share of proved reserves in the countries shown, ${y}` } },
};

/** The flow marks' words, without the year (a layer file carries the year apart: src/lib/map/types.ts). */
const MARKS = { flows: 'Largest flows', pipe: 'Pipeline gas', lng: 'LNG' };

export const ENERGY_TEXT = {
  hub: 'Resources',
  fuelLabel: 'Fuel',
  layerLabel: 'Measure',
  sub: 'by country',
  layer: LAYER,
  fuels: {
    oil: {
      pick: 'Oil', name: 'oil',
      basis: { production: 'crude oil', consumption: 'all oil products', trade: 'output minus use', reserves: 'crude oil' },
      flows: 'crude oil', produced: 'crude oil',
    },
    gas: {
      pick: 'Natural gas', name: 'natural gas',
      basis: { production: 'dry gas', consumption: '', trade: 'output minus use', reserves: '' },
      flows: 'natural gas', produced: 'natural gas',
    },
  } as Record<FuelId, FuelText>,
  description: (layer: EnergyLayer, name: string, year: number) => ({
    production: `Who produces ${name}: production by country, ${year}, with each country’s share of the world, on a map and in a table. Source: US EIA.`,
    consumption: `Who uses ${name}: consumption by country, ${year}, with each country’s share of the world, on a map and in a table. Source: US EIA.`,
    trade: `Who exports and imports ${name}: output minus use by country, ${year}, and the largest flows, on a map and in tables. Sources: US EIA, UN Comtrade.`,
    reserves: `Where the world’s proved ${name} reserves are: reserves by country, ${year}, and how many years of current output they hold. Source: US EIA.`,
  })[layer],
  lede: {
    production: (top: string, share: string, name: string, year: number, top3: string | null, own = true) => `${top} produced ${share} of ${own ? `the world’s ${name}` : `the ${name} produced in the countries shown`} in ${year}${top3 ? `; the top three countries produced ${top3}` : ''}.`,
    consumption: (top: string, share: string, name: string, year: number, top3: string | null, own = true) => `${top} used ${share} of ${own ? `the world’s ${name}` : `the ${name} used in the countries shown`} in ${year}${top3 ? `; the top three countries used ${top3}` : ''}.`,
    reserves: (top: string, share: string, name: string, year: number, top3: string | null, own = true) => `${top} held ${share} of ${own ? `the world’s proved ${name} reserves` : `the proved ${name} reserves of the countries shown`} in ${year}${top3 ? `; the top three countries held ${top3}` : ''}.`,
  },
  tradeLede: (top: string, exp: string, imp: string, impV: string, name: string, year: number) =>
    `${top} was the largest net exporter of ${name} in ${year}, producing ${exp} more than it used; ${imp} was the largest net importer, using ${impV} more than it produced.`,
  net: (v: string, exports: boolean) => `${v} net ${exports ? 'exports' : 'imports'}`,
  shareTicks: ['under 1%', '1–5%', '5–10%', '10–25%', '25%+'],
  ends: ['Net exporter', 'Net importer'] as [string, string],
  balanced: (v: string) => `±${v}`,
  tick: (lo: string, hi: string | null) => (hi === null ? `${lo}+` : `${lo}–${hi}`),
  none: 'No figure',
  notYet: 'Not yet reported',
  notYetLegend: 'Not yet reported',
  lastFigure: (year: number, value: string) => `${year}: ${value}`,
  notListed: (year: number) => `No figure for ${year}`,
  // The summary.
  total: {
    production: (v: string, name: string, y: number, ch: string | null, own = false) => `${own ? 'The world' : 'The countries that report'} produced ${v} of ${name} in ${y}${ch ? `, ${ch}` : ''}.`,
    consumption: (v: string, name: string, y: number, ch: string | null, own = false) => `${own ? 'The world' : 'The countries that report'} used ${v} of ${name} in ${y}${ch ? `, ${ch}` : ''}.`,
    trade: (v: string, name: string, y: number, ch: string | null) => `Net exporters produced ${v} of ${name} more than they used in ${y}${ch ? `, ${ch}` : ''}.`,
    reserves: (v: string, name: string, y: number, ch: string | null) => `The countries that report held ${v} of proved ${name} reserves in ${y}${ch ? `, ${ch}` : ''}.`,
  },
  changeIn: (pct: string, more: boolean, prev: number) => `${pct} ${more ? 'more' : 'less'} than in ${prev}`,
  change2: (pct: string, more: boolean, prev: number, value: string) => `${pct} ${more ? 'more' : 'less'} than in ${prev} (${value})`,
  sameAs: (prev: number) => `Same as ${prev}`,
  top: (parts: string[], together: string | null, own = true) => `${list(parts)}${together ? `; together, ${together} of ${own ? 'the world total' : 'the countries shown'}` : ''}.`,
  topPart: (name: string, value: string, share: string | null) => `${name} ${value}${share ? ` (${share})` : ''}`,
  exporters: (parts: string[]) => `The largest net exporters: ${list(parts)}.`,
  importers: (parts: string[]) => `The largest net importers: ${list(parts)}.`,
  coverage: (n: number, y: number) => `${n} countries and territories have a figure for ${y}.`,
  notYetSentence: (n: number, y: number) => `${n} more reported a figure for one of the two years before but not yet for ${y}; they are hatched on the map.`,
  /** `mirror`: the flows shown whose amount is the exporter's report, by name. */
  /** `partial`: the flows' year is shown because UN Comtrade's latest one is not complete yet. `us`: oil flows into the
   *  United States are EIA's. */
  caveats: (fuel: FuelId, layer: EnergyLayer, flowYear: number | null, mirror: string[] = [], partial = false, us: boolean | 'gas' = false): string[] => {
    const out: string[] = [];
    if (fuel === 'oil' && layer === 'production') out.push('Production is crude oil including lease condensate. Natural gas liquids and biofuels are left out here, but counted in net trade.');
    if (fuel === 'oil' && layer === 'consumption') out.push('Consumption covers all petroleum products, including those made from natural gas liquids.');
    if (fuel === 'oil' && layer === 'trade') out.push('Net trade is total oil output (crude, natural gas liquids and other liquids) minus oil use, as EIA estimates them; it is not a customs figure. Crude alone would show the United States as a large importer, though it is a net exporter of oil overall.');
    if (fuel === 'gas' && layer === 'trade') out.push('Net trade is dry gas production minus consumption, as EIA estimates them; changes in storage are left out.');
    if (layer === 'reserves') out.push('Proved reserves are what can be recovered with reasonable certainty at today’s prices and technology. They are revised often and some countries report the same figure for years; they are not all the oil or gas in the ground.');
    if (layer === 'trade' && flowYear) {
      out.push(fuel === 'oil'
        ? `Flows on the map are the largest crude oil flows in ${flowYear}${partial ? `, ${DEP_TEXT.mostReported}` : ''} (HS 2709). ${DEP_TEXT.method(us)}${DEP_TEXT.exporterFlows(mirror)}${us ? ` ${ENERGY_TEXT.usImports}` : ''} ${ENERGY_TEXT.crudeTonnes}`
        : `Flows on the map are the largest gas flows in ${flowYear}${partial ? `, ${DEP_TEXT.mostReported}` : ''}. ${DEP_TEXT.method(us)}${DEP_TEXT.exporterFlows(mirror)}${us ? ` ${ENERGY_TEXT.usGas}` : ''} ${ENERGY_TEXT.gasConversion(true)} ${ENERGY_TEXT.gasVolumes} ${ENERGY_TEXT.customsRoutes}`);
    }
    out.push('The latest year is preliminary: EIA revises it as countries report.');
    return out;
  },
  // The world panel.
  highest: 'Highest',
  netExporters: 'Largest net exporters',
  netImporters: 'Largest net importers',
  marks: MARKS,
  flowsLabel: (year: number) => `${MARKS.flows}, ${year}`,
  pipeLabel: (year: number) => `${MARKS.pipe}, ${year}`,
  lngLabel: (year: number) => `${MARKS.lng}, ${year}`,
  flowsCaption: (n: number, year: number, what: string, mirror: string[] = [], us: boolean | 'gas' = false) =>
    `The ${n} largest flows of ${what} in ${year}, exporter to importer. ${DEP_TEXT.method(us)}${DEP_TEXT.exporterFlows(mirror)}${us ? ` ${us === 'gas' ? ENERGY_TEXT.usGas : ENERGY_TEXT.usImports}` : ''}`,
  /** Oil flows into the United States: EIA's imports by country of origin, not UN Comtrade's tonnes (withUsImports). */
  usImports: 'Flows into the United States are EIA’s crude oil imports by country of origin, in barrels a day.',
  /** Gas: every flow into and out of the United States is EIA's, by country, pipeline and LNG apart (natural-gas/move). */
  usGas: 'Flows into and out of the United States are EIA’s natural gas imports and exports by country, pipeline and LNG apart, from billion cubic feet at 35.3147 to the billion cubic metres.',
  /** How gas flows become bcm: pipeline gas and LNG, with their HS codes (`lines`: the map's solid and dashed lines). */
  gasConversion: (lines = false) => `Pipeline gas (HS 271121${lines ? ', solid lines' : ''}) is converted at about 0.75 million tonnes per billion cubic metres, and liquefied natural gas (LNG), gas cooled into a liquid for shipping (HS 271111${lines ? ', dashed lines' : ''}), at about 1,360 cubic metres of gas per tonne (the Energy Institute’s factor); the real figure depends on the gas’s make-up.`,
  gasVolumes: 'Where a country reports gas only by volume (the United States and Canada in cubic metres, Mexico in litres), its own volume is used; a weight that UN Comtrade has estimated is never used.',
  /** Customs partner and physical entry differ for transit countries; no national physical-flow data is added. */
  customsRoutes: 'These are customs records of trade partners. Gas often enters through a neighbouring country’s pipelines, so the country it physically arrives from can differ (for example, much of Germany’s gas enters from the Netherlands and Belgium).',
  /** How the other crude flows become barrels, on the oil map, the oil supply chain and Methodology. */
  crudeTonnes: 'Converted from tonnes at the Energy Institute’s world average of 7.33 barrels a tonne. Heavier crude holds fewer barrels a tonne, so its flows read high, by about 8% for Canadian heavy blends and over 15% for extra-heavy crude such as Venezuela’s.',
  /** Beside a flow in a table whose amount is EIA's US crude imports. */
  usMark: 'EIA’s figure',
  /** Beside a crude flow whose amount is UN Comtrade's tonnes (the exporter's report too), not EIA's barrels. */
  convertedMark: 'converted from tonnes',
  /** After EIA's name in the oil supply chain's source line, and its credit there when some flows are EIA's. */
  usSource: (fuel: FuelId) => (fuel === 'gas' ? 'flows into and out of the United States' : 'flows into the United States'),
  withEia: (credit: string) => `${credit} and EIA`,
  /** In a dependency row's source line: its shown flows that are EIA's. */
  usRow: (flows: string[], fuel: FuelId = 'oil') => `${list(flows)} from EIA’s US ${fuel === 'gas' ? 'natural gas imports and exports' : 'crude oil imports'}`,
  /** Gas flows left out for want of a reported quantity, under the gas map and the gas supply chain; null when none. */
  notShown: (pipe: string[], lng: string[]) => {
    const parts = [...(pipe.length ? [`${list(pipe)} pipeline gas`] : []), ...(lng.length ? [`${list(lng)} LNG`] : [])];
    return parts.length ? `Not shown: ${parts.join('; ')}. UN Comtrade has records of these flows, but only with estimated weights, which this site does not use.` : null;
  },
  /** A flow larger than its exporter's own output that year (EIA) is marked with a short tag; the full sentence is only
   *  on the largest of them (OVER_FULL in src/lib/energy.ts). */
  overTag: { mark: '†', text: 'more than its own output' },
  /** The one note under a table with tags. */
  overShared: '†: the flow is larger than the exporter’s own output that year (EIA). Customs records the trade partner; where the oil or gas was produced is not shown in this data.',
  /** On a country page's source line: the tagged flows by name, with the same note. */
  overShort: (flows: string[]) => `Larger than the exporter’s own output that year (EIA): ${list(flows)}. Customs records the trade partner; where the oil or gas was produced is not shown in this data.`,
  /** On a flow larger than its exporter's own output that year (EIA). Customs records a partner, not where the fuel was
   *  produced: the importer's report names the exporter as the origin, the exporter's report (mirror) names the buyer. */
  overOutput: (fuel: FuelId, from: string, to: string, year: number, output: string, mirror = false) => {
    const what = fuel === 'oil' ? 'crude' : 'gas';
    const tail = `in ${year} (${output}, EIA). Where the ${fuel === 'oil' ? 'oil' : 'gas'} was produced is not shown in this data.`;
    return mirror
      ? `${poss(from)} customs records more ${what} going to ${to} than ${poss(from)} own ${what} output ${tail}`
      : `${poss(to)} customs records ${from} as the partner for more than ${poss(from)} own ${what} output ${tail}`;
  },
  /** A gas row left out by name (LEFT_OUT in src/adapters/comtrade.ts). */
  leftOut: (to: string, year: number, kind: 'pipe' | 'lng', from: string, amount: string) =>
    `Not shown: ${poss(to)} ${year} ${kind === 'lng' ? 'LNG' : 'pipeline gas'} imports recorded as from ${from} (${amount}), which ${poss(from)} own reports do not show; the true origin is unclear.`,
  flowTip: (from: string, to: string, v: string, year: number, kind?: string, eia = false) => `${from} → ${to}: ${v}${kind ? `, ${kind}` : ''} (${year}${eia ? ', EIA' : ''})`,
  kind: { pipe: 'pipeline', lng: 'LNG' },
  from: 'From',
  to: 'To',
  amount: 'Amount',
  route: 'Route',
  // The country panel.
  balanceBlock: (year: number) => `Balance, ${year}`,
  balanceCaption: 'EIA estimates; net trade is output minus use',
  production: 'Production',
  liquids: 'All oil output, with gas liquids',
  consumption: 'Consumption',
  netTrade: 'Net trade',
  reserves: 'Proved reserves',
  reserveYears: 'Years of current output',
  years: (n: string) => `${n} years`,
  suppliers: (year: number) => `Main suppliers, ${year}`,
  buyers: (year: number) => `Main buyers, ${year}`,
  partnersCaption: 'Importer-reported flows (UN Comtrade); share of the flows listed',
  ofListed: (share: string) => `${share} of those listed`,
  morePartners: (n: number) => `and ${n} more`,
  otherBlock: (fuel: string) => `${fuel}`,
  otherCaption: 'Latest year shown on each map',
  rankNote: (rank: number, of: number, year: number) => `${year}, ${rank} of ${of}`,
  rank: 'Rank',
  rankOf: 'of {of}',
  status: 'Status',
  trend: (label: string) => `${label}, {from}–{to}`,
  trendCaption: '{first} in {from}; {last} in {to}.',
  ranking: 'Ranking, {year}',
  /** Before the date on the source lines: when the site fetched the file, as the chokepoints and conflict pages say. */
  fetched: 'Fetched',
  share: 'Share of world',
  shareShown: 'Share of countries shown',
  // Bloc lines: today's members, for every year (./members.en.ts).
  bloc: {
    production: (b: string, share: string, name: string, y: number, own = true) => `${todaysMembers(b, { start: true })} produced ${share} of ${own ? `the world’s ${name}` : `the ${name} produced in the countries shown`} in ${y}.`,
    consumption: (b: string, share: string, name: string, y: number, own = true) => `${todaysMembers(b, { start: true })} used ${share} of ${own ? `the world’s ${name}` : `the ${name} used in the countries shown`} in ${y}.`,
    reserves: (b: string, share: string, name: string, y: number, own = true) => `${todaysMembers(b, { start: true })} held ${share} of ${own ? `the world’s proved ${name} reserves` : `the proved ${name} reserves of the countries shown`} in ${y}.`,
    trade: (b: string, v: string, exports: boolean, name: string, y: number) => `${todaysMembers(b, { start: true })} together were net ${exports ? 'exporters' : 'importers'} of ${v} of ${name} in ${y}.`,
  },
  blocNone: (b: string, y: number) => `None of ${todaysMembers(b)} has a figure for ${y}.`,
  // The tables.
  summary: 'Summary',
  all: 'Countries and territories with data',
  tableLabel: (title: string) => `${title}, every country`,
  caption: (layer: EnergyLayer, unit: string, y: number, prev: number | null) => ({
    production: `Production in ${unit}, for every country with a figure for ${y}${prev ? `, with ${prev} for comparison` : ''}.`,
    consumption: `Consumption in ${unit}, for every country with a figure for ${y}${prev ? `, with ${prev} for comparison` : ''}.`,
    trade: `Output, use and net trade in ${unit}, for every country with all three for ${y}${prev ? `, with ${prev}’s net trade for comparison` : ''}.`,
    reserves: `Proved reserves in ${unit}, for every country with a figure for ${y}, and how many years of ${y}’s production they hold.`,
  })[layer],
  /** The trade legend's unit. */
  tradeUnit: { oil: 'million barrels a day', gas: 'billion cubic metres' } as Record<FuelId, string>,
  units: { oil: 'thousand barrels a day (k b/d) or million barrels a day (m b/d)', oilReserves: 'billion barrels', gas: 'billion cubic metres a year (bcm)', gasReserves: 'trillion cubic metres (tcm)' },
  country: 'Country',
  change: 'Change',
  netCol: 'Net',
  output: 'Output',
  use: 'Use',
  totalRow: 'Total, reporting countries',
  related: 'Related',
  sameFuel: 'Same fuel, another measure',
  otherFuel: 'Same measure, the other fuel',
  countryPage: 'Country page',
  indicatorPage: 'Ranked table and trend',
  pricesTitle: 'Oil prices',
  pricesCaption: (from: string, to: string) => `Brent and WTI spot prices, US dollars a barrel, monthly averages, ${from} to ${to}.`,
  pricesLede: (brent: string, wti: string, month: string) => `In ${month} Brent averaged ${brent} a barrel and WTI ${wti}.`,
  brent: 'Brent',
  wti: 'WTI',
  month: 'Month',
  mapLabel: (title: string, year: number, top: string) => `World map: ${title.toLowerCase()} by country, ${year}. ${top}. The same figures are in the table below.`,
  source: 'U.S. Energy Information Administration (EIA), International Energy Data',
  sourcePrices: 'U.S. Energy Information Administration (EIA), spot prices',
  sourceFlows: (fuel: FuelId, us: boolean | 'gas' = false) => (fuel === 'oil' ? `UN Comtrade, imports by partner (HS 2709)${us ? '; EIA, US crude oil imports by country of origin' : ''}` : `UN Comtrade, imports by partner (HS 271111, 271121)${us ? '; EIA, US natural gas imports and exports by country' : ''}`),
};
