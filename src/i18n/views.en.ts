// English words for the map views drawn from the indicator registry (src/data/views.ts): emissions, refugees, space and AI.
// Same rules as pages.en.ts: templates take figures already formatted and return plain sentences, plain verbs, no
// adjectives that judge, and a sentence whose figure is missing is left out. Another language is another file with
// the same keys.
import { todaysMembers } from './members.en.ts';
import { list } from './pages.en.ts';
import { CYBER_TEXT } from './cyber.en.ts';
import { TIV_NOTE } from './arms.en.ts';
import { AQUEDUCT_BASELINE } from '../adapters/water.ts';

export interface LayerText {
  /** The layer's name in the picker ("Per person"). */
  pick: string;
  /** The page title and h1 ("CO2 emissions per person"). */
  title: string;
  /** Under the title, after it ("by country"). */
  sub: string;
  /** After a value in the tooltip ("11,903 Mt" + "of CO2"); may be empty. */
  measure: string;
  /** The panel's label for a country's figure. */
  figureLabel: string;
  /** The legend title. `asOf`: the day a still-running year was counted ("7 Nov 2026", src/lib/as-of.ts), else null. */
  legend: (year: number, asOf?: string | null) => string;
  /** The panel's key figure label, when the layer has a world figure. */
  worldLabel?: string;
  /** What the shares are of, where the total is not the world's ("the total for countries reporting"), the table's column
   *  for them and, where set, its total row, the tooltip's share ("19% of the total shown") and a line after the table's caption. */
  totalOf?: { phrase: string; column: string; row?: string; share?: (share: string) => string;
    /** The panel's share line, when it says what the total is too (the food crisis panel keeps "of the total"). */
    panelShare?: (share: string) => string; caveat?: string };
  /** The one-sentence answer under the title: `top` starts a sentence ("The United States"), `topIn` sits inside one.
   *  `past`: a year before the page's latest, said in the past tense. */
  lede: (p: { top: string; topIn: string; value: string; share?: string; top3?: string; world?: string; year: number; up?: number; down?: number; of?: number; past?: boolean; asOf?: string | null; release?: string | null; projected?: boolean }) => string;
  /** The first summary sentence, on the world figure. */
  total?: (value: string, year: number, change: string | null, asOf?: string | null, release?: string | null) => string;
  /** The change in the total from the year before, where "more"/"less" would say more than the source does (cyber: a count in one release). */
  changeIn?: (pct: string, more: boolean, prev: number | string, year: number) => string;
  /** A bloc's line in the panel, for layers that add up. */
  bloc?: (bloc: string, share: string, year: number, asOf?: string | null) => string;
  /** The diverging scale's two ends. */
  ends?: [string, string];
  /** Named class ticks, for layers with fixed bands. */
  ticks?: string[];
  /** What a single-year layer's figures cover, where the year alone would mislead ("2000–2021", "last 12 months"). */
  period?: (year: number) => string;
  /** The caveat in the panel. */
  caveat: string;
  /** The page's meta description. */
  description: (year: number) => string;
  /** A place with no figure, where "No data" would mislead (no documented incidents): the legend's word, and the
   *  panel's line with the year. */
  none?: string;
  noneIn?: (year: string) => string;
  /** The world panel's label over its bars, for layers that must not read as a ranking ("Highest" otherwise). */
  barsLabel?: string;
}

export interface FamilyText {
  section: string;
  pickerLabel: string;
  /** What the map and legend call a country with no figure, where "No data" would mislead (food crises: no analysis is not no hunger). */
  none?: string;
  layers: Record<string, LayerText>;
}

/** What a layer's shares are of where the total is a sum of the rows the site has, not a world figure: the table's column
 *  head, the summary's "of …", the tooltip's share and the total row all say it (a test requires one on every such layer). */
const totalOfRows = (what: string, row: string) => ({ phrase: what, column: `Share of ${what}`, row, share: (s: string) => `${s} of ${what}`, panelShare: (s: string) => `${s} of ${what}` });
const fossil = 'from fossil fuels and cement';
/** Aqueduct's top category, said in full wherever a count of countries in it is given. */
const highestStress = 'in WRI Aqueduct’s highest water-stress category (withdrawals above 80% of renewable supply)';
const totalCaveat = 'Periods and coverage differ between countries.';
const hungerCaveat = 'IPC and Cadre Harmonisé analyses cover the countries and areas that ask for them, often part of a country, for a few months; each country’s figure is its latest analysis starting in the year. A country with no analysis is shown as such: that does not mean no one there is hungry.';
/** Taiwan's importer row: Comtrade has no "Taiwan" reporter; its own import report is filed under code 490 (checked in the 2024 files). */
const TAIWAN_NOTE = 'The figure is the import report UN Comtrade files under “Other Asia, not elsewhere specified” (code 490), which the site reads as Taiwan’s own. It is not built from partners’ reports.';
const reexport = 'Hong Kong and Singapore re-export much of what they import, and importers’ and exporters’ reports of the same trade often differ.';
const comtradeBasis = 'as the importing countries report them to UN Comtrade, at their value in US dollars';
const chipsCaveat = `Imports of integrated circuits (HS 8542) ${comtradeBasis}. Chips cross borders several times as they are made, tested and packaged, so imports count some chips more than once. ${reexport} Taiwan has no country code in UN Comtrade: its imports are the report filed under “Other Asia, not elsewhere specified”.`;
const machinesCaveat = `HS 8486: machines and apparatus used mainly to make semiconductor wafers, devices, integrated circuits and flat-panel displays. Imports ${comtradeBasis}. ${reexport} Taiwan has no country code in UN Comtrade: its imports are the report filed under “Other Asia, not elsewhere specified”.`;
const power5 = ['Under 20%', '20–40%', '40–60%', '60–80%', '80% or more'];
const powerCaveat = 'Shares of the electricity generated inside each country, before trade in electricity. A small system can reach a high share with one large plant. Changes are in percentage points.';
const armsPeriod = (y: number) => `${y - 4}–${y}`;
const ictCaveat = 'ICT services are telecom, computer and information services sold to buyers abroad, from balance-of-payments data. They don’t include goods such as phones or chips.';
const armsCaveat = `Figures are in SIPRI’s trend-indicator value (TIV): ${TIV_NOTE}. It is not money. Deliveries are lumpy, so figures are five-year totals. Small arms and ammunition are not counted. Deliveries to or from parties that are not countries (NATO, the UN, armed groups) and from unknown suppliers count in the totals and the world figure but are not shown as countries.`;

/** The exchange points view: where networks meet to swap traffic, as PeeringDB lists them. */
export const EXCHANGE_TEXT = {
  caveat: 'An internet exchange point is a place where networks connect to swap traffic directly. The list is PeeringDB’s, kept up by the exchanges and networks themselves, so an exchange that is not listed is missing and a listing can be out of date. A listed exchange may no longer be active. Networks are those PeeringDB counts as connected; a network at several exchanges counts at each.',
  mark: 'Exchange point, sized by networks connected',
  tip: (name: string, city: string, n: number, value: string) => `${name}${city ? `, ${city}` : ''}: ${value} ${n === 1 ? 'network' : 'networks'} connected`,
  block: 'Exchange points by networks connected',
  blockCaption: 'As listed in PeeringDB. A listed exchange may no longer be active.',
  more: (n: number) => `and ${n} more`,
  largest: 'Exchange points with the most networks connected',
  largestCaption: (n: number, unplaced: number) => `The ${n} listed exchange points with the most connected networks. A network at several exchanges counts at each. Marks stand at each exchange’s first listed facility; ${unplaced} exchanges list no facility with a location and have no mark. A listed exchange may no longer be active.`,
  exchange: 'Exchange point', country: 'Country', networks: 'Networks',
};

export const VIEW_TEXT: Record<string, FamilyText> = {
  'food-crises': {
    section: 'Food crises',
    pickerLabel: 'Measure',
    none: 'No IPC analysis',
    layers: {
      hunger: {
        pick: 'People', title: 'People in food crisis', sub: 'IPC Phase 3 or worse, by country', measure: 'in Phase 3 or worse', figureLabel: 'People in Phase 3 or worse',
        legend: (y) => `People in food crisis or worse (IPC Phase 3+), latest analysis in ${y}`, worldLabel: 'Total, countries analysed',
        // Not a world total: each country's latest analysis in the year, for its own months and the people it covered.
        totalOf: { phrase: 'the total shown', column: 'Share of the total shown', row: 'Total across the analyses shown', share: (s) => `${s} of the total shown`, caveat: totalCaveat },
        lede: ({ top, value, share, top3, year, projected }) => `${top} ${projected ? 'was projected to have' : 'had'} the most people in food crisis or worse in its latest analysis of ${year}: ${value}, ${share} of the total shown${top3 ? `; the top three had ${top3}` : ''}.`,
        total: (v, y, ch) => `The latest analyses shown for ${y} count ${v} people in food crisis or worse${ch ? `, ${ch}` : ''}. ${totalCaveat}`,
        bloc: (b, s, y) => `${todaysMembers(b, { start: true })} had ${s} of them in ${y}.`,
        caveat: hungerCaveat,
        description: (y) => `People in food crisis or worse (IPC Phase 3+) by country, ${y}, from IPC and Cadre Harmonisé analyses, on a map and in a table. Source: IPC.`,
      },
      hungershare: {
        pick: 'Share', title: 'Share in food crisis', sub: 'of the people analysed, by country', measure: 'of the people analysed', figureLabel: 'Share in Phase 3 or worse',
        legend: (y) => `Share of the people analysed in IPC Phase 3 or worse, ${y}`, ticks: ['Under 5%', '5–10%', '10–20%', '20–30%', '30% or more'],
        lede: ({ up, of, year }) => `In the latest analyses, ${up} of the ${of} countries analysed in ${year} have 30% or more of the people analysed in food crisis or worse.`,
        caveat: `${hungerCaveat} The share is of the people analysed, which can be less than the whole population.`,
        description: (y) => `Share of people in food crisis or worse (IPC Phase 3+) by country, ${y}, on a map and in a table. Source: IPC.`,
      },
    },
  },
  electricity: {
    section: 'Electricity',
    pickerLabel: 'Source',
    layers: {
      lowcarbon: {
        pick: 'Low-carbon', title: 'Low-carbon electricity', sub: 'share of each country’s generation', measure: 'of its electricity', figureLabel: 'Low-carbon share',
        legend: (y) => `Share of electricity from nuclear and renewables, ${y}`, worldLabel: 'World, low-carbon share', ticks: power5,
        lede: ({ world, up, of, year }) => `${world ? `Low-carbon sources made ${world} of the world’s electricity in ${year}. ` : ''}${up} of ${of} countries generated 80% or more of their electricity from these sources.`,
        total: (v, y, ch) => `Nuclear and renewables made ${v} of the world’s electricity in ${y}${ch ? `, ${ch}` : ''}.`,
        caveat: `Low-carbon counts nuclear, hydro, wind, solar, bioenergy and other renewables. ${powerCaveat}`,
        description: (y) => `Share of electricity from nuclear and renewables by country, ${y}, with each country’s power mix since 2000. Source: Ember.`,
      },
      windsolar: {
        pick: 'Wind and solar', title: 'Electricity from wind and solar', sub: 'share of each country’s generation', measure: 'of its electricity', figureLabel: 'Wind and solar share',
        legend: (y) => `Share of electricity from wind and solar, ${y}`, worldLabel: 'World, wind and solar share', ticks: ['Under 5%', '5–10%', '10–20%', '20–30%', '30% or more'],
        lede: ({ world, up, of, year }) => `${world ? `Wind and solar made ${world} of the world’s electricity in ${year}. ` : ''}${up} of ${of} countries generated 30% or more of their electricity from these sources.`,
        total: (v, y, ch) => `Wind and solar made ${v} of the world’s electricity in ${y}${ch ? `, ${ch}` : ''}.`,
        caveat: powerCaveat,
        description: (y) => `Share of electricity from wind and solar by country, ${y}, on a map and in a table. Source: Ember.`,
      },
      coalpower: {
        pick: 'Coal', title: 'Electricity from coal', sub: 'share of each country’s generation', measure: 'of its electricity', figureLabel: 'Coal share',
        legend: (y) => `Share of electricity from coal, ${y}`, worldLabel: 'World, coal share', ticks: power5,
        lede: ({ world, up, of, year }) => `${world ? `Coal made ${world} of the world’s electricity in ${year}. ` : ''}${up} of ${of} countries generated 80% or more of their electricity from coal.`,
        total: (v, y, ch) => `Coal made ${v} of the world’s electricity in ${y}${ch ? `, ${ch}` : ''}.`,
        caveat: powerCaveat,
        description: (y) => `Share of electricity from coal by country, ${y}, on a map and in a table. Source: Ember.`,
      },
      gaspower: {
        pick: 'Gas', title: 'Electricity from gas', sub: 'share of each country’s generation', measure: 'of its electricity', figureLabel: 'Gas share',
        legend: (y) => `Share of electricity from natural gas, ${y}`, worldLabel: 'World, gas share', ticks: power5,
        lede: ({ world, up, of, year }) => `${world ? `Natural gas made ${world} of the world’s electricity in ${year}. ` : ''}${up} of ${of} countries generated 80% or more of their electricity from gas.`,
        total: (v, y, ch) => `Natural gas made ${v} of the world’s electricity in ${y}${ch ? `, ${ch}` : ''}.`,
        caveat: `Natural gas only; oil and other fossil fuels are counted apart. ${powerCaveat}`,
        description: (y) => `Share of electricity from natural gas by country, ${y}, on a map and in a table. Source: Ember.`,
      },
      nuclearpower: {
        pick: 'Nuclear', title: 'Electricity from nuclear', sub: 'share of each country’s generation', measure: 'of its electricity', figureLabel: 'Nuclear share',
        legend: (y) => `Share of electricity from nuclear power, ${y}`, worldLabel: 'World, nuclear share', ticks: ['Under 5%', '5–15%', '15–30%', '30–50%', '50% or more'],
        lede: ({ world, up, of, year }) => `${world ? `Nuclear power made ${world} of the world’s electricity in ${year}. ` : ''}${up} of ${of} countries generated half or more of their electricity from nuclear power.`,
        total: (v, y, ch) => `Nuclear power made ${v} of the world’s electricity in ${y}${ch ? `, ${ch}` : ''}.`,
        caveat: `Countries with no nuclear plant have a share of 0%. ${powerCaveat}`,
        description: (y) => `Share of electricity from nuclear power by country, ${y}, on a map and in a table. Source: Ember.`,
      },
    },
  },
  emissions: {
    section: 'Emissions',
    pickerLabel: 'Measure',
    layers: {
      co2: {
        pick: 'Total', title: 'CO2 emissions', sub: 'by country', measure: 'of CO2', figureLabel: 'CO2 emissions',
        legend: (y) => `CO2 emissions, million tonnes, ${y}`, worldLabel: 'World CO2 emissions',
        lede: ({ top, share, top3, year }) => `${top} emitted ${share} of the world’s CO2 ${fossil} in ${year}${top3 ? `; the top three countries emitted ${top3}` : ''}.`,
        total: (v, y, ch) => `The world emitted ${v} of CO2 ${fossil} in ${y}${ch ? `, ${ch}` : ''}.`,
        bloc: (b, s, y) => `${todaysMembers(b, { start: true })} emitted ${s} of the world’s CO2 ${fossil} in ${y}.`,
        caveat: 'CO2 from fossil fuels and cement inside each country’s borders. Land use, other greenhouse gases, and international flights and shipping (in the world total only) are not given to any country.',
        description: (y) => `CO2 emissions from fossil fuels and cement by country, 1990–${y}: each country’s total and share of the world, on a map. Source: Global Carbon Budget.`,
      },
      co2pc: {
        pick: 'Per person', title: 'CO2 emissions per person', sub: 'by country', measure: 'per person', figureLabel: 'CO2 per person',
        legend: (y) => `Tonnes of CO2 per person, ${y}`, worldLabel: 'World average',
        lede: ({ topIn, value, world, year }) => `In ${year}, ${topIn} emitted the most CO2 ${fossil} per person: ${value}${world ? `, against ${world} for the world as a whole` : ''}.`,
        total: (v, y, ch) => `The world as a whole emitted ${v} of CO2 ${fossil} per person in ${y}${ch ? `, ${ch}` : ''}.`,
        caveat: 'A country’s CO2 from fossil fuels and cement divided by its population: an average, not what any one person emits.',
        description: (y) => `CO2 emissions per person by country, 1990–${y}, on a map and in a table. Source: Global Carbon Budget.`,
      },
      co2cum: {
        pick: 'Since 1750', title: 'CO2 emitted since 1750', sub: 'by country', measure: 'since 1750', figureLabel: 'CO2 since 1750',
        legend: (y) => `CO2 emitted 1750–${y}, million tonnes`, worldLabel: 'World, since 1750',
        lede: ({ topIn, share, top3, year }) => `Between 1750 and ${year}, ${topIn} emitted ${share} of the world’s CO2 ${fossil}${top3 ? `; the top three countries ${top3}` : ''}.`,
        total: (v, y) => `From 1750 to ${y}, the world emitted ${v} of CO2 ${fossil}.`,
        bloc: (b, s, y) => `${todaysMembers(b, { start: true })} emitted ${s} of the world’s CO2 ${fossil} between 1750 and ${y}.`,
        caveat: 'Each country’s emissions inside its present borders, added up from 1750. Emissions of former states are given to the countries that now cover them.',
        description: (y) => `CO2 emitted since 1750 by country, up to ${y}: each country’s total and share of the world, on a map and in a table. Source: Global Carbon Budget.`,
      },
      co2trade: {
        pick: 'Net imports through trade', title: 'Net CO2 imports through trade', sub: 'by country', measure: 'as a share of emissions inside the country', figureLabel: 'Net CO2 imports through trade, % of emissions inside the country',
        legend: (y) => `Net CO2 imports through trade, as a share of emissions inside the country, ${y}`,
        ends: ['Consumes more than it emits', 'Emits more than it consumes'],
        lede: ({ up, down, year }) => `In ${year}, what ${up} countries consumed caused more CO2 than they emitted at home, because their imports carried more emissions than their exports; in ${down} countries it was the other way round.`,
        caveat: 'Emissions embodied in imports minus those embodied in exports, as a share of emissions inside the country. Negative means more is exported than imported. Consumption-based figures end earlier than the others and cover fewer countries.',
        description: (y) => `Net CO2 imports through trade by country, ${y}: emissions in imports minus those in exports, as a share of each country’s own. Source: Global Carbon Budget.`,
      },
    },
  },
  refugees: {
    section: 'Refugees',
    pickerLabel: 'Measure',
    layers: {
      refout: {
        pick: 'Fled from', title: 'Refugees by country of origin', sub: 'where people fled from', measure: 'from here', figureLabel: 'Refugees from the country',
        legend: (y) => `Refugees and others in need of protection, by origin, ${y}`, worldLabel: 'Total, all origins reported', totalOf: totalOfRows('the total UNHCR counted by origin', 'Total counted by origin'),
        lede: ({ top, value, share, top3, year }) => `${top} was the origin of ${value} refugees and others in need of international protection in ${year}, ${share} of all UNHCR counted${top3 ? `; the top three countries of origin ${top3}` : ''}.`,
        total: (v, y, ch) => `UNHCR counted ${v} refugees, asylum seekers and others in need of international protection in ${y}${ch ? `, ${ch}` : ''}.`,
        bloc: (b, s, y) => `${s} came from ${todaysMembers(b)} in ${y}.`,
        caveat: 'Refugees, asylum seekers and others in need of international protection, by country of origin, as UNHCR counts them. Palestinian refugees under UNRWA’s mandate are not included.',
        description: (y) => `Refugees by country of origin, 2015–${y}: how many people fled each country, on a map and in a table. Source: UNHCR.`,
      },
      refin: {
        pick: 'Hosted', title: 'Refugees and others in need of protection', sub: 'by host country', measure: 'hosted', figureLabel: 'Refugees hosted',
        legend: (y) => `Refugees and others in need of protection hosted, ${y}`, worldLabel: 'Total, all hosts reported', totalOf: totalOfRows('the total UNHCR counted by host country', 'Total counted by host country'),
        lede: ({ topIn, value, share, top3, year, past }) => `UNHCR ${past ? 'counted' : 'counts'} ${value} people in these groups in ${topIn} in ${year}, ${share} of all it counted in host countries${top3 ? `; the top three host countries ${top3}` : ''}.`,
        total: (v, y, ch) => `UNHCR counted ${v} refugees, asylum seekers and others in need of international protection in host countries in ${y}${ch ? `, ${ch}` : ''}.`,
        bloc: (b, s, y) => `${todaysMembers(b, { start: true })} hosted ${s} of them in ${y}.`,
        caveat: 'Refugees, asylum seekers and others in need of international protection living in each country, as UNHCR counts them. Palestinian refugees under UNRWA’s mandate are not included.',
        description: (y) => `Refugees and others in need of protection by host country, 2015–${y}, on a map and in a table. Source: UNHCR.`,
      },
      refinpc: {
        pick: 'Per 1,000 residents', title: 'Refugees hosted per 1,000 residents', sub: 'by host country', measure: 'per 1,000 residents', figureLabel: 'Refugees hosted per 1,000 residents',
        legend: (y) => `Refugees hosted per 1,000 residents, ${y}`,
        lede: ({ topIn, value, year }) => `In ${year}, ${topIn} hosted the most refugees and others in need of international protection for its population: ${value} per 1,000 residents.`,
        caveat: 'UNHCR’s count of refugees and others in need of protection divided by the World Bank’s population figure.',
        description: (y) => `Refugees hosted per 1,000 residents by country, 2015–${y}, on a map and in a table. Sources: UNHCR, World Bank.`,
      },
      idps: {
        pick: 'Displaced at home', title: 'People displaced inside their country', sub: 'by country', measure: 'displaced', figureLabel: 'Internally displaced',
        legend: (y) => `People displaced inside their country, ${y}`, worldLabel: 'Total, all countries reported', totalOf: totalOfRows('the total UNHCR counted', 'Total counted by UNHCR'),
        lede: ({ top, value, share, year }) => `${top} had ${value} people displaced inside the country in ${year}, ${share} of those UNHCR counted.`,
        total: (v, y, ch) => `UNHCR counted ${v} people displaced inside their own country in ${y}${ch ? `, ${ch}` : ''}.`,
        bloc: (b, s, y) => `${s} of them were in ${todaysMembers(b)} in ${y}.`,
        caveat: 'UNHCR counts the internally displaced people it protects or assists, so fewer countries report than for refugees, and its totals are lower than counts that cover every country.',
        description: (y) => `People displaced inside their own country, 2015–${y}, on a map and in a table. Source: UNHCR.`,
      },
    },
  },
  space: {
    section: 'Space',
    pickerLabel: 'Measure',
    layers: {
      satellites: {
        pick: 'Satellites', title: 'Satellites in orbit', sub: 'by owning country', measure: 'in orbit', figureLabel: 'Satellites in orbit',
        // The latest year counts what was in orbit on the date of the catalogue's newest entry: "as of {date}", not the year.
        legend: (y, asOf) => `Satellites in orbit, working or not, ${asOf ? `as of ${asOf}` : y}`, worldLabel: 'Total owned by a single country', totalOf: totalOfRows('satellites owned by a single country', 'Total owned by a single country'),
        lede: ({ top, value, share, top3, year, asOf }) => `${top} ${asOf ? 'owns' : 'owned'} ${value} of the satellites in orbit ${asOf ? `as of ${asOf}` : `in ${year}`}, ${share} of those owned by a single country${top3 ? `; the top three countries ${asOf ? 'own' : 'owned'} ${top3}` : ''}.`,
        total: (v, y, ch, asOf) => `Countries ${asOf ? `own ${v} satellites in orbit as of ${asOf}` : `owned ${v} satellites in orbit in ${y}`}${ch ? `, ${ch}` : ''}.`,
        bloc: (b, s, y) => `${todaysMembers(b, { start: true })} owned ${s} of them in ${y}.`,
        caveat: 'Satellites in orbit, working or not, by owning country, as CelesTrak’s catalogue records them. Satellites of international bodies and operators, such as ESA and Intelsat, are not given to any country. The latest year counts what was in orbit on the date of the catalogue’s newest entry.',
        description: (y) => `Satellites in orbit by owning country, up to ${y}: each country’s count and share, on a map and in a table. Source: CelesTrak.`,
      },
      launches: {
        pick: 'Launches', title: 'Orbital launches', sub: 'by country of the launch site', measure: 'launches', figureLabel: 'Orbital launches',
        legend: (y) => `Orbital launches, ${y}`, worldLabel: 'Total assigned to a country', totalOf: totalOfRows('launches assigned to a country', 'Total assigned to a country'),
        lede: ({ topIn, value, share, top3, year }) => `In ${year}, ${value} orbital launches went up from ${topIn}, ${share} of the launches assigned to a country${top3 ? `; the top three countries made ${top3}` : ''}.`,
        total: (v, y, ch) => `${v} orbital launches were assigned to a country in ${y}${ch ? `, ${ch}` : ''}.`,
        bloc: (b, s, y) => `${s} of them went up from ${todaysMembers(b)} in ${y}.`,
        caveat: 'Launches that put at least one satellite in orbit, counted for the country of the launch site, not the rocket’s maker or the customer. One exception: Baikonur is in Kazakhstan, but Russia leases and runs it under a lease to 2050, so its launches count for Russia. A launch from the sea counts for the state that runs the platform or submarine: the sites CelesTrak codes as the Yellow Sea and the South China Sea count for China, Jeju’s for South Korea and the Barents Sea submarine launches for Russia; Sea Launch’s Pacific platform, an international venture, counts for no country. Failed launches are not in the catalogue. A year still running is left out until it ends.',
        description: (y) => `Orbital launches by country of the launch site, up to ${y}, on a map and in a table, with the launch sites. Source: CelesTrak.`,
      },
    },
  },
  ai: {
    section: 'AI and chips',
    pickerLabel: 'Measure',
    layers: {
      aicompute: {
        pick: 'Computing power', title: 'AI computing power', sub: 'share by country', measure: 'of known AI computing power', figureLabel: 'Share of AI computing power',
        legend: (y) => `Share of known AI supercomputer power, end of ${y}`,
        lede: ({ topIn, value, year }) => `At the end of ${year}, ${topIn} had ${value} of the computing power of the AI supercomputers Epoch AI knows of.`,
        caveat: 'Each country’s share of the computing power of the AI supercomputers Epoch AI has found in operation, counted in H100 equivalents: how many of Nvidia’s H100 chips, a common chip for training AI, would do the same work. Many private systems are not included, so the shares are of documented systems only. A cluster in several countries counts for the first one Epoch lists.',
        description: (y) => `Share of AI computing power by country, end of ${y}: known AI supercomputers on a map and in a table. Source: Epoch AI.`,
      },
      aimodels: {
        pick: 'Notable models', title: 'Notable AI models', sub: 'by country of the developer', measure: 'notable models', figureLabel: 'Notable AI models',
        legend: (y) => `Notable AI models published, ${y}`,
        lede: ({ topIn, value, year }) => `In ${year}, labs in ${topIn} published the most notable AI models: ${value}.`,
        caveat: 'Models Epoch AI counts as notable, for their results, citations or size, by the country of the organisation that made them. A model made by labs in two countries counts once for each. The current year is left out until it ends.',
        description: (y) => `Notable AI models by country of the developer, up to ${y}, on a map and in a table. Source: Epoch AI.`,
      },
      entitylist: {
        pick: 'Export controls', title: 'US export controls on companies and bodies', sub: 'Entity List entries by country', measure: 'entries', figureLabel: 'Entity List entries',
        legend: (y, asOf) => `US Entity List entries by country, ${asOf ? `on ${asOf}` : y}`, worldLabel: 'Total with a country', totalOf: totalOfRows('entries with a country', 'Total with a country'),
        lede: ({ top, value, share, top3, year, asOf }) => `${top} had ${value} entries on the US Entity List ${asOf ? `on ${asOf}` : `in ${year}`}, ${share} of the entries with a country${top3 ? `; the top three countries had ${top3}` : ''}.`,
        total: (v, y, _ch, asOf) => `The US Entity List had ${v} entries with a country ${asOf ? `on ${asOf}` : `in ${y}`}.`,
        bloc: (b, s, y, asOf) => `${s} of the entries were in ${todaysMembers(b)} ${asOf ? `on ${asOf}` : `in ${y}`}.`,
        caveat: 'The Entity List names companies, research bodies and people that need a US licence to receive US goods and technology, including chips and chipmaking tools. It is an export control, not a sanction. Each record on the list counts once, for the country of its first address that names one; a record with addresses in several countries counts only for the first, and one with no country is left out. Records are not merged by name or address: an entity the list names in two records counts twice. Alternative names do not add entries.',
        description: (y) => `US Entity List entries by country, ${y}: who needs a licence to get US chips and technology, on a map and in a table. Source: US Consolidated Screening List.`,
      },
      chipimports: {
        pick: 'Chip imports', title: 'Chip imports', sub: 'integrated circuits, by importer', measure: 'of chip imports reported', figureLabel: 'Chip imports',
        legend: (y) => `Imports of integrated circuits, US dollars, ${y}`, worldLabel: 'Total, importers reporting', totalOf: totalOfRows('reported imports', 'Total reported by importers'),
        lede: ({ top, value, share, top3, year }) => `${top} reported ${value} of chip imports in ${year}, ${share} of the total reported${top3 ? `; the top three importers ${top3}` : ''}.`,
        total: (v, y, ch) => `Importers reported ${v} of chip imports in ${y}${ch ? `, ${ch}` : ''}.`,
        bloc: (b, s, y) => `${todaysMembers(b, { start: true })} reported ${s} of chip imports in ${y}.`,
        caveat: chipsCaveat,
        description: (y) => `Imports of integrated circuits by country, ${y}, with the largest flows from supplier to buyer, on a map and in a table. Source: UN Comtrade.`,
      },
      chipmachines: {
        pick: 'Chipmaking machines', title: 'Chipmaking machine imports', sub: 'by importer', measure: 'of machine imports reported', figureLabel: 'Chipmaking machine imports',
        legend: (y) => `Imports of chipmaking machines, US dollars, ${y}`, worldLabel: 'Total, importers reporting', totalOf: totalOfRows('reported imports', 'Total reported by importers'),
        lede: ({ top, value, share, top3, year }) => `${top} reported ${value} of chipmaking machine imports in ${year}, ${share} of the total reported${top3 ? `; the top three importers ${top3}` : ''}.`,
        total: (v, y, ch) => `Importers reported ${v} of chipmaking machine imports in ${y}${ch ? `, ${ch}` : ''}.`,
        bloc: (b, s, y) => `${todaysMembers(b, { start: true })} reported ${s} of them in ${y}.`,
        caveat: machinesCaveat,
        description: (y) => `Imports of chipmaking machines by country, ${y}, with the largest flows from supplier to buyer, on a map and in a table. Source: UN Comtrade.`,
      },
    },
  },
  water: {
    section: 'Water',
    pickerLabel: 'Measure',
    layers: {
      waterstress: {
        pick: `Baseline, ${AQUEDUCT_BASELINE}`, title: 'Water stress', sub: 'by country', measure: 'out of 5', figureLabel: 'Water stress score',
        legend: () => 'Water stress: share of available water withdrawn each year (low to extremely high)', ticks: ['Under 10%', '10–20%', '20–40%', '40–80%', 'Over 80%'],
        lede: ({ up, of }) => `${up} of ${of} countries are ${highestStress}, on its baseline for ${AQUEDUCT_BASELINE}.`,
        caveat: `WRI Aqueduct’s baseline water stress for ${AQUEDUCT_BASELINE}: the share of renewable surface and ground water withdrawn each year, as a score from 0 to 5 (low, under 10%, to extremely high, over 80%). A country’s score averages its river basins, which can differ a great deal. Dots are large dams.`,
        description: () => 'Water stress by country, with large dams: how much of the available water each country withdraws, on a map. Sources: WRI Aqueduct, Global Dam Watch.',
      },
      waterstress2050: {
        pick: 'In 2050', title: 'Water stress in 2050', sub: 'projected, by country', measure: 'out of 5', figureLabel: 'Water stress score, 2050',
        legend: () => 'Water stress projected for 2050: share of available water withdrawn each year', ticks: ['Under 10%', '10–20%', '20–40%', '40–80%', 'Over 80%'],
        lede: ({ up, of }) => `On current trends, ${up} of ${of} countries would be ${highestStress} in 2050.`,
        caveat: 'WRI Aqueduct’s projection for 2050 under its business-as-usual scenario, in which emissions and water demand keep growing on current trends. It is a projection, not a forecast.',
        description: () => 'Water stress by country projected for 2050, on a map and in a table. Source: WRI Aqueduct.',
      },
      waterdep: {
        pick: 'From abroad', title: 'Water from abroad', sub: 'share of renewable water', measure: 'from abroad', figureLabel: 'Water from abroad',
        legend: (y) => `Share of renewable water that flows in from other countries, ${y}`,
        lede: ({ topIn, value, year }) => `In ${year}, ${topIn} got the largest share of its renewable water from other countries: ${value}.`,
        caveat: 'FAO AQUASTAT’s dependency ratio: the share of a country’s renewable water that flows in from upstream countries. A high share means the country depends on its neighbours’ use of rivers it shares.',
        description: (y) => `Share of each country’s renewable water that comes from abroad, ${y}, on a map and in a table. Source: FAO AQUASTAT.`,
      },
    },
  },
  'chinese-lending': {
    section: 'Chinese loans and grants',
    pickerLabel: 'Sector',
    layers: {
      lendall: {
        pick: 'All sectors', title: 'Chinese loans and grants', sub: 'by recipient country', period: (y) => `2000–${y}`, measure: 'committed', figureLabel: 'Committed, 2000–2021',
        legend: (y) => `Chinese loans and grants, 2000–${y}, US$ (2021 prices)`, worldLabel: 'Total, countries covered', totalOf: totalOfRows('the total AidData covers', 'Total, countries covered'),
        lede: ({ topIn, value, share, top3, year }) => `China committed ${value} in loans and grants to ${topIn} between 2000 and ${year}, ${share} of the total${top3 ? `; ${top3} was committed to the top three countries` : ''}.`,
        total: (v, y) => `China committed ${v} in loans and grants to the countries AidData covers between 2000 and ${y}, in 2021 dollars.`,
        bloc: (b, s, y) => `${s} of it was committed to ${todaysMembers(b)}, 2000–${y}.`,
        caveat: 'Loans and grants China committed, in constant 2021 US dollars: what was agreed, not what was paid out or repaid. Counts only the records AidData recommends for totals, 2000–2021. Most of the money is loans at near-market rates rather than aid.',
        description: (y) => `Chinese loans and grants by country, 2000–${y}: commitments from China on a map and in a table, with the largest projects. Source: AidData.`,
      },
      lendenergy: {
        pick: 'Energy', title: 'Chinese loans and grants for energy', sub: 'by recipient country', period: (y) => `2000–${y}`, measure: 'committed', figureLabel: 'Energy, committed',
        legend: (y) => `Chinese loans and grants for energy, 2000–${y}, US$ (2021 prices)`, worldLabel: 'Total, countries covered', totalOf: totalOfRows('the total AidData covers', 'Total, countries covered'),
        lede: ({ topIn, value, share, top3, year }) => `China committed ${value} for energy to ${topIn} between 2000 and ${year}, ${share} of the total${top3 ? `; ${top3} was committed to the top three countries` : ''}.`,
        total: (v, y) => `China committed ${v} for energy to the countries AidData covers between 2000 and ${y}, in 2021 dollars.`,
        bloc: (b, s, y) => `${s} of it was committed to ${todaysMembers(b)}, 2000–${y}.`,
        caveat: 'Loans and grants China committed, in constant 2021 US dollars: what was agreed, not what was paid out or repaid. Counts only the records AidData recommends for totals, 2000–2021. Energy covers power plants, grids, oil and gas.',
        description: (y) => `Chinese loans and grants for energy by country, 2000–${y}: commitments from China on a map and in a table, with the largest projects. Source: AidData.`,
      },
      lendtransport: {
        pick: 'Transport', title: 'Chinese loans and grants for transport', sub: 'by recipient country', period: (y) => `2000–${y}`, measure: 'committed', figureLabel: 'Transport, committed',
        legend: (y) => `Chinese loans and grants for transport, 2000–${y}, US$ (2021 prices)`, worldLabel: 'Total, countries covered', totalOf: totalOfRows('the total AidData covers', 'Total, countries covered'),
        lede: ({ topIn, value, share, top3, year }) => `China committed ${value} for transport to ${topIn} between 2000 and ${year}, ${share} of the total${top3 ? `; ${top3} was committed to the top three countries` : ''}.`,
        total: (v, y) => `China committed ${v} for transport to the countries AidData covers between 2000 and ${y}, in 2021 dollars.`,
        bloc: (b, s, y) => `${s} of it was committed to ${todaysMembers(b)}, 2000–${y}.`,
        caveat: 'Loans and grants China committed, in constant 2021 US dollars: what was agreed, not what was paid out or repaid. Counts only the records AidData recommends for totals, 2000–2021. Transport covers roads, railways, ports and airports, and storage.',
        description: (y) => `Chinese loans and grants for transport by country, 2000–${y}: commitments from China on a map and in a table, with the largest projects. Source: AidData.`,
      },
      lendindustry: {
        pick: 'Industry and mining', title: 'Chinese loans and grants for industry and mining', sub: 'by recipient country', period: (y) => `2000–${y}`, measure: 'committed', figureLabel: 'Industry and mining, committed',
        legend: (y) => `Chinese loans and grants for industry and mining, 2000–${y}, US$ (2021 prices)`, worldLabel: 'Total, countries covered', totalOf: totalOfRows('the total AidData covers', 'Total, countries covered'),
        lede: ({ topIn, value, share, top3, year }) => `China committed ${value} for industry, mining and construction to ${topIn} between 2000 and ${year}, ${share} of the total${top3 ? `; ${top3} was committed to the top three countries` : ''}.`,
        total: (v, y) => `China committed ${v} for industry, mining and construction to the countries AidData covers between 2000 and ${y}, in 2021 dollars.`,
        bloc: (b, s, y) => `${s} of it was committed to ${todaysMembers(b)}, 2000–${y}.`,
        caveat: 'Loans and grants China committed, in constant 2021 US dollars: what was agreed, not what was paid out or repaid. Counts only the records AidData recommends for totals, 2000–2021. Industry and mining follows AidData’s sector for industry, mining and construction.',
        description: (y) => `Chinese loans and grants for industry and mining by country, 2000–${y}: commitments from China on a map and in a table, with the largest projects. Source: AidData.`,
      },
      lendbanking: {
        pick: 'Banking', title: 'Chinese loans and grants to banks', sub: 'by recipient country', period: (y) => `2000–${y}`, measure: 'committed', figureLabel: 'Banking, committed',
        legend: (y) => `Chinese loans and grants to banks, 2000–${y}, US$ (2021 prices)`, worldLabel: 'Total, countries covered', totalOf: totalOfRows('the total AidData covers', 'Total, countries covered'),
        lede: ({ topIn, value, share, top3, year }) => `China committed ${value} for banking and finance to ${topIn} between 2000 and ${year}, ${share} of the total${top3 ? `; ${top3} was committed to the top three countries` : ''}.`,
        total: (v, y) => `China committed ${v} for banking and finance to the countries AidData covers between 2000 and ${y}, in 2021 dollars.`,
        bloc: (b, s, y) => `${s} of it was committed to ${todaysMembers(b)}, 2000–${y}.`,
        caveat: 'Loans and grants China committed, in constant 2021 US dollars: what was agreed, not what was paid out or repaid. Counts only the records AidData recommends for totals, 2000–2021. Banking covers loans to central and commercial banks, including currency swaps and rescue lending.',
        description: (y) => `Chinese loans and grants to banks by country, 2000–${y}: commitments from China on a map and in a table, with the largest projects. Source: AidData.`,
      },
      lendother: {
        pick: 'Other sectors', title: 'Chinese loans and grants for other sectors', sub: 'by recipient country', period: (y) => `2000–${y}`, measure: 'committed', figureLabel: 'Other sectors, committed',
        legend: (y) => `Chinese loans and grants for other sectors, 2000–${y}, US$ (2021 prices)`, worldLabel: 'Total, countries covered', totalOf: totalOfRows('the total AidData covers', 'Total, countries covered'),
        lede: ({ topIn, value, share, top3, year }) => `China committed ${value} for other sectors to ${topIn} between 2000 and ${year}, ${share} of the total${top3 ? `; ${top3} was committed to the top three countries` : ''}.`,
        total: (v, y) => `China committed ${v} for other sectors to the countries AidData covers between 2000 and ${y}, in 2021 dollars.`,
        bloc: (b, s, y) => `${s} of it was committed to ${todaysMembers(b)}, 2000–${y}.`,
        caveat: 'Loans and grants China committed, in constant 2021 US dollars: what was agreed, not what was paid out or repaid. Counts only the records AidData recommends for totals, 2000–2021. Other sectors include government budgets, health, education, communications and debt relief.',
        description: (y) => `Chinese loans and grants for other sectors by country, 2000–${y}: commitments from China on a map and in a table, with the largest projects. Source: AidData.`,
      },
    },
  },
  arms: {
    section: 'Arms transfers',
    pickerLabel: 'Side',
    layers: {
      armsexp5: {
        pick: 'Exporters', title: 'Arms exports', sub: 'by supplier, five-year totals', period: armsPeriod, measure: 'exported', figureLabel: 'Major arms exported',
        legend: (y) => `Major arms exported, ${armsPeriod(y)}, SIPRI trend-indicator value (million TIV)`, worldLabel: 'Total, all suppliers',
        lede: ({ top, share, top3, year }) => `${top} supplied ${share} of the major arms delivered between ${year - 4} and ${year}${top3 ? `; the top three exporters supplied ${top3}` : ''}.`,
        total: (v, y) => `Deliveries totalled ${v} between ${y - 4} and ${y}. TIV is SIPRI’s trend-indicator value: ${TIV_NOTE}.`,
        bloc: (b, s, y) => `${todaysMembers(b, { start: true })} supplied ${s} of them, ${armsPeriod(y)}.`,
        caveat: armsCaveat,
        description: (y) => `Arms exports by country, ${armsPeriod(y)}: five-year totals of major weapons delivered, on a map and in a table, with the largest flows. Source: SIPRI.`,
      },
      armsimp5: {
        pick: 'Importers', title: 'Arms imports', sub: 'by recipient, five-year totals', period: armsPeriod, measure: 'imported', figureLabel: 'Major arms imported',
        legend: (y) => `Major arms imported, ${armsPeriod(y)}, SIPRI trend-indicator value (million TIV)`, worldLabel: 'Total, all recipients',
        lede: ({ top, share, top3, year }) => `${top} received ${share} of the major arms delivered between ${year - 4} and ${year}${top3 ? `; the top three importers received ${top3}` : ''}.`,
        total: (v, y) => `Deliveries totalled ${v} between ${y - 4} and ${y}. TIV is SIPRI’s trend-indicator value: ${TIV_NOTE}.`,
        bloc: (b, s, y) => `${todaysMembers(b, { start: true })} received ${s} of them, ${armsPeriod(y)}.`,
        caveat: armsCaveat,
        description: (y) => `Arms imports by country, ${armsPeriod(y)}: five-year totals of major weapons received, with each country’s main suppliers, on a map and in a table. Source: SIPRI.`,
      },
    },
  },
  internet: {
    section: 'Internet',
    pickerLabel: 'Measure',
    layers: {
      exchanges: {
        pick: 'Exchange points', period: () => 'current listings', title: 'Internet exchange points', sub: 'by country', measure: 'exchange points', figureLabel: 'Exchange points listed',
        legend: () => 'Internet exchange points listed in PeeringDB', worldLabel: 'Total listed with a country', totalOf: totalOfRows('PeeringDB listings with a country', 'Total listed with a country'),
        lede: ({ top, value, share }) => `${top} has ${value} internet exchange points listed in PeeringDB, the most of any country and ${share} of those listed.`,
        total: (v) => `PeeringDB lists ${v} internet exchange points with a country.`,
        bloc: (b, s) => `${s} of the listed exchange points are in ${todaysMembers(b)}.`,
        caveat: EXCHANGE_TEXT.caveat,
        description: () => 'Internet exchange points by country, on a map and in a table, with each country’s exchanges by networks connected. Source: PeeringDB.',
      },
      outages: {
        pick: 'Outages', period: () => 'last 12 months', title: 'Internet outages', sub: 'by country, last 12 months', measure: 'outages', figureLabel: 'Outages, last 12 months',
        legend: () => 'Internet outages detected in the last 12 months', worldLabel: 'Total detected', totalOf: totalOfRows('outages detected', 'Total detected'),
        lede: ({ top, value, share }) => `${top} had ${value} internet outages in the last 12 months, the most of any country and ${share} of those IODA detected.`,
        total: (v) => `IODA detected ${v} country-level internet outages in the last 12 months.`,
        bloc: (b, s) => `${s} of the outages were in ${todaysMembers(b)}.`,
        caveat: 'Outages that IODA, at Georgia Tech, detected from drops in internet traffic signals for a whole country. It reports when an outage happened, not why: power cuts, cable damage and shutdowns ordered by governments all count, and one long disruption can show as several outages.',
        description: () => 'Internet outages by country over the last 12 months, on a map and in a table, with each country’s most recent outages. Source: IODA (Georgia Tech).',
      },
      netuser: {
        pick: 'Users', title: 'People using the internet', sub: 'share of the population, by country', measure: 'of people used the internet', figureLabel: 'People using the internet',
        legend: (y) => `Share of people who used the internet, ${y}`, ticks: ['Under 20%', '20–40%', '40–60%', '60–80%', '80% or more'],
        lede: ({ up, of, year }) => `In ${year}, 80% or more of people used the internet in ${up} of the ${of} countries with a figure.`,
        caveat: 'People who used the internet in the last three months, from any place and on any device, as a share of the population. ITU gathers the figures from national surveys and statistics, and how well countries measure it varies. Changes are in percentage points.',
        description: (y) => `Share of people using the internet by country, ${y}, on a map and in a table. Source: ITU, via the World Bank.`,
      },
      ictexp: {
        pick: 'ICT exports', title: 'ICT service exports', sub: 'by exporting country', measure: 'of ICT services exported', figureLabel: 'ICT service exports',
        legend: (y) => `Exports of ICT services, US dollars, ${y}`, worldLabel: 'Total, countries reporting', totalOf: { phrase: 'the total for countries reporting', column: 'Share of total' },
        lede: ({ top, value, share, top3, year }) => `${top} exported ${value} of ICT services in ${year}, ${share} of the total for countries reporting${top3 ? `; the top three exporters made ${top3}` : ''}.`,
        total: (v, y) => `Countries reporting exported ${v} of ICT services in ${y}.`,
        bloc: (b, s, y) => `${todaysMembers(b, { start: true })} exported ${s} of them in ${y}.`,
        caveat: `${ictCaveat} The total is for the countries that report, which change from year to year.`,
        description: (y) => `ICT service exports by country, ${y}: telecom, computer and information services sold abroad, on a map and in a table. Source: World Bank.`,
      },
      // No ranking words: the counts are of documented incidents (CYBER_TEXT.caveat).
      cyber: {
        pick: 'Cyber incidents', title: 'Cyber incidents', sub: 'publicly known, by country affected', measure: 'incidents', figureLabel: 'Incidents affecting it',
        legend: (y) => `Publicly known cyber incidents affecting the country, started in ${y}`, worldLabel: 'Incidents that started in the year',
        ticks: ['1', '2–4', '5–14', '15–49', '50 or more'],
        lede: ({ world, of, year, release }) => `EuRepoC${release ? ` ${release}` : ''} records ${world} publicly known cyber incidents that started in ${year}, affecting organisations or people in ${of} countries and territories.`,
        total: (v, y, ch, _asOf, release) => `EuRepoC${release ? ` ${release}` : ''} records ${v} publicly known cyber incidents that started in ${y}${ch ? `, ${ch}` : ''}.`,
        // A count in one release, not a trend: later releases may add cases for the year, so it never says incidents fell.
        changeIn: (pct, more, prev, year) => `${pct} ${more ? 'more' : 'fewer'} incidents recorded than for ${prev} in this release; later releases may add ${year} cases`,
        caveat: CYBER_TEXT.caveat,
        description: (y) => `Publicly known cyber incidents by country affected, ${y}, with the states they were attributed to and who attributed them, on a map and in a table. Source: EuRepoC.`,
        none: 'No incidents recorded', noneIn: (y) => `No incidents recorded for ${y}`, barsLabel: 'Incidents recorded, by country',
      },
    },
  },
  sanctions: {
    section: 'Sanctions',
    pickerLabel: 'List',
    layers: {
      sanctions: {
        pick: 'All three lists', title: 'Sanctions list entries', sub: 'US, EU and UK lists', measure: 'entries', figureLabel: 'List entries',
        legend: (y, asOf) => `Sanctions list entries by country, ${asOf ? `as of ${asOf}` : y}`, worldLabel: 'Total with a country', totalOf: totalOfRows('entries with a country', 'Total with a country'),
        lede: ({ topIn, value, share, top3, asOf, year, past }) => `${asOf ? `As of ${asOf}` : `In ${year}`}, ${value} entries on the US, EU and UK sanctions lists ${past ? 'gave' : 'give'} ${topIn} as an address or nationality (counts entries, not how strict the measures are): ${share} of the entries with a country${top3 ? `, and ${top3} for the top three countries` : ''}.`,
        total: (v, y, _ch, asOf) => `The three lists had ${v} entries with a country ${asOf ? `as of ${asOf}` : `in ${y}`}.`,
        bloc: (b, s, y, asOf) => `${asOf ? `As of ${asOf}` : `In ${y}`}, ${s} of the entries give one of ${todaysMembers(b)} as an address or nationality.`,
        caveat: 'Entries on the US Specially Designated Nationals list, the EU financial sanctions list and the UK Sanctions List. A target on two lists counts once for each. Each entry is a person, company, ship or aircraft, placed by the country of its first address, else its nationality. The counts are of entries, not of how strict the measures are.',
        description: () => `Sanctions list entries by country, as the lists stand: the people, companies, ships and aircraft listed for each, on a map. Sources: US Treasury, EU, UK government.`,
      },
      sanctionsus: {
        pick: 'US', title: 'US sanctions list entries', sub: 'Specially Designated Nationals list', measure: 'entries', figureLabel: 'List entries',
        legend: (y, asOf) => `US sanctions list entries by country, ${asOf ? `as of ${asOf}` : y}`, worldLabel: 'Total with a country', totalOf: totalOfRows('entries with a country', 'Total with a country'),
        lede: ({ topIn, value, share, top3, asOf, year, past }) => `${asOf ? `As of ${asOf}` : `In ${year}`}, ${value} entries on the US Specially Designated Nationals list ${past ? 'gave' : 'give'} ${topIn} as an address or nationality (counts entries, not how strict the measures are): ${share} of the entries with a country${top3 ? `, and ${top3} for the top three countries` : ''}.`,
        total: (v, y, _ch, asOf) => `The US list had ${v} entries with a country ${asOf ? `as of ${asOf}` : `in ${y}`}.`,
        bloc: (b, s, y, asOf) => `${asOf ? `As of ${asOf}` : `In ${y}`}, ${s} of the entries give one of ${todaysMembers(b)} as an address or nationality.`,
        caveat: 'The US Treasury’s Specially Designated Nationals list, as published in the US Consolidated Screening List. Export controls such as the Entity List are not included. Each entry is a person, company, ship or aircraft, placed by the country of its first address, else its nationality. The counts are of entries, not of how strict the measures are.',
        description: () => `US sanctions list entries by country, as the lists stand: the people, companies, ships and aircraft listed for each, on a map. Source: US Consolidated Screening List.`,
      },
      sanctionseu: {
        pick: 'EU', title: 'EU sanctions list entries', sub: 'consolidated financial sanctions list', measure: 'entries', figureLabel: 'List entries',
        legend: (y, asOf) => `EU sanctions list entries by country, ${asOf ? `as of ${asOf}` : y}`, worldLabel: 'Total with a country', totalOf: totalOfRows('entries with a country', 'Total with a country'),
        lede: ({ topIn, value, share, top3, asOf, year, past }) => `${asOf ? `As of ${asOf}` : `In ${year}`}, ${value} entries on the EU financial sanctions list ${past ? 'gave' : 'give'} ${topIn} as an address or nationality (counts entries, not how strict the measures are): ${share} of the entries with a country${top3 ? `, and ${top3} for the top three countries` : ''}.`,
        total: (v, y, _ch, asOf) => `The EU list had ${v} entries with a country ${asOf ? `as of ${asOf}` : `in ${y}`}.`,
        bloc: (b, s, y, asOf) => `${asOf ? `As of ${asOf}` : `In ${y}`}, ${s} of the entries give one of ${todaysMembers(b)} as an address or nationality.`,
        caveat: 'The EU’s consolidated list of persons, groups and entities subject to financial sanctions. Each entry is a person, company, ship or aircraft, placed by the country of its first address, else its nationality. The counts are of entries, not of how strict the measures are.',
        description: () => `EU sanctions list entries by country, as the lists stand: the people, companies, ships and aircraft listed for each, on a map. Source: EU financial sanctions files.`,
      },
      sanctionsuk: {
        pick: 'UK', title: 'UK sanctions list entries', sub: 'UK Sanctions List', measure: 'entries', figureLabel: 'List entries',
        legend: (y, asOf) => `UK sanctions list entries by country, ${asOf ? `as of ${asOf}` : y}`, worldLabel: 'Total with a country', totalOf: totalOfRows('entries with a country', 'Total with a country'),
        lede: ({ topIn, value, share, top3, asOf, year, past }) => `${asOf ? `As of ${asOf}` : `In ${year}`}, ${value} entries on the UK Sanctions List ${past ? 'gave' : 'give'} ${topIn} as an address or nationality (counts entries, not how strict the measures are): ${share} of the entries with a country${top3 ? `, and ${top3} for the top three countries` : ''}.`,
        total: (v, y, _ch, asOf) => `The UK list had ${v} entries with a country ${asOf ? `as of ${asOf}` : `in ${y}`}.`,
        bloc: (b, s, y, asOf) => `${asOf ? `As of ${asOf}` : `In ${y}`}, ${s} of the entries give one of ${todaysMembers(b)} as an address or nationality.`,
        caveat: 'The UK government’s Sanctions List of designations under UK law. Each entry is a person, company, ship or aircraft, placed by the country of its first address, else its nationality. The counts are of entries, not of how strict the measures are.',
        description: () => `UK sanctions list entries by country, as the lists stand: the people, companies, ships and aircraft listed for each, on a map. Source: UK Sanctions List.`,
      },
    },
  },
};

/** UNHCR's three groups, in the refugees views' panel and table. */
export const PARTS_TEXT = {
  block: (year: number) => `Who is counted, ${year}`,
  caption: 'UNHCR adds three groups together',
  refugees: 'Refugees',
  asylum: 'Asylum seekers',
  asylumNote: 'claims not yet decided',
  oip: 'Others in need of international protection',
  oipShort: 'Others in need of protection',
  /** Notes worked out from the figures, for the latest year. */
  mostlyAsylum: (share: string, year: number) => `${share} of the ${year} figure are asylum seekers whose claims were not yet decided (UNHCR).`,
  mostlyOip: (share: string, year: number) => `${share} of the ${year} figure are counted as others in need of international protection rather than as refugees (UNHCR).`,
};

/** Notes on single places in the refugees views, by layer: what the figures leave out or why they change sharply. */
export const PLACE_NOTES: Record<string, Record<string, string>> = {
  refout: {
    UKR: 'UNHCR’s figures stop counting Ukrainians in Russia from 2024 (it counted them until 2023), so the total falls that year.',
    AFG: 'The fall in 2025 follows returns and deportations of Afghans from Iran and Pakistan. From 2025 UNHCR also counts about a million Afghans as others in need of international protection.',
    PSE: 'Palestinian refugees under the mandate of UNRWA, the UN agency for Palestine refugees, are not in UNHCR’s figures; UNRWA counts nearly 6 million.',
  },
  refin: {
    RUS: 'UNHCR’s figures stop counting Ukrainians in Russia from 2024; they made up most of the earlier total. From 2024 Russia is shown as not reported and left out of the ranking.',
    IRN: 'The fall in 2025 follows returns and deportations of Afghans.',
    PAK: 'The fall in 2025 follows returns and deportations of Afghans.',
    LBN: 'UNHCR’s registered count; Lebanon’s government estimates a much larger number of Syrians in the country.',
  },
};
PLACE_NOTES.refinpc = PLACE_NOTES.refin;

/** Places shown as not reported from a year on (src/data/not-reported.ts): the label, and each reason's sentence. */
export const NOT_REPORTED_TEXT = {
  since: (year: number) => `Not reported since ${year}`,
  plain: 'Not reported',
  /** The label for a case from the year `from` on: its reason's own words where it has them (UNHCR still reports Russia,
   *  for part of what it was), else "Not reported since" the year before. */
  label: (reason: string, from: number) => (NOT_REPORTED_TEXT.labels[reason] ?? NOT_REPORTED_TEXT.since)(NOT_REPORTED_TEXT.labels[reason] ? from : from - 1),
  labels: { 'ukrainians-in-russia': (from: number) => `Partial since ${from}, not ranked` } as Record<string, (year: number) => string>,
  reasons: {
    'ukrainians-in-russia': 'UNHCR’s figures stop counting Ukrainians in Russia from 2024, so its later figure is not shown.',
    'no-comtrade-report': 'Vietnam has filed no import report with UN Comtrade for 2024 or later, so it has no importer figure here. It still appears as a supplier in other countries’ reports.',
  } as Record<string, string>,
};
PLACE_NOTES.satellites = {
  RUS: 'Soviet satellites still in orbit count for Russia from 1992, as CelesTrak records them under one owner code.',
  USA: 'Most of the total is SpaceX’s Starlink constellation.',
};
PLACE_NOTES.ictexp = {
  IRL: 'Much of Ireland’s figure is services sold by multinational firms’ Irish subsidiaries, booked in Ireland.',
};
PLACE_NOTES.chipimports = { TWN: TAIWAN_NOTE };
PLACE_NOTES.chipmachines = { TWN: TAIWAN_NOTE };
PLACE_NOTES.launches = {
  NZL: 'Launches from Mahia are by Rocket Lab, a US company, and count for New Zealand because the site is there.',
  FRA: 'Launches from Kourou, in French Guiana, count for France; most are European Space Agency or Arianespace missions.',
  RUS: 'Launches from Baikonur, in Kazakhstan, count for Russia, which leases and runs the site.',
};

/** Words every registry map view shares. */
export const VIEWS_TEXT = {
  summary: 'Summary',
  /** The heading over every indicator table: its rows include territories, and only places with a figure. */
  table: 'Countries and territories with data',
  tableLabel: (title: string) => `${title}, every country and territory with data`,
  caption: (y: number | string, prev: number | string | null) => `Every country and territory with a figure for ${y}${prev ? `, with ${prev} for comparison` : ''}.`,
  country: 'Country',
  share: 'Share of world',
  change: 'Change',
  worldRow: 'World',
  totalRow: 'Total, reporting countries',
  related: 'Related',
  sameView: 'Same view, another measure',
  indicatorPage: 'Ranked table and trend',
  countryPage: 'Country page',
  highest: 'Highest',
  importers: 'Consume more than they emit',
  exporters: 'Emit more than they consume',
  coverage: (n: number, y: number | string) => `${n} countries and territories have a figure for ${typeof y === 'number' || /^\d/.test(y) ? y : `the ${y}`}.`,
  changeIn: (pct: string, more: boolean, prev: number | string) => `${pct} ${more ? 'more' : 'less'} than in ${prev}`,
  change2: (pct: string, more: boolean, prev: number | string, value: string) => `${pct} ${more ? 'more' : 'less'} than in ${prev} (${value})`,
  points: (n: string) => `${n} pts`,
  pointsLong: (n: string) => `${n} percentage points`,
  periodLabel: (years: number) => `${years}-year period`,
  sameAs: (prev: number | string) => `Same as ${prev}`,
  top: (parts: string[], together: string | null, of = 'the world total') => `${parts.some((x) => x.includes(', joint ')) ? parts.join('; ') : parts.join(', ').replace(/, ([^,]*)$/, ' and $1')}${together ? `; together, ${together} of ${of}` : ''}.`,
  topPart: (name: string, value: string, share: string | null) => `${name} ${value}${share ? ` (${share})` : ''}`,
  /** Places tied on a value: "New Zealand and Russia, joint third, 17 each (5.4% each)". */
  topJoint: (names: string[], rank: number, value: string, share: string | null) =>
    `${names.join(' and ')}, joint ${['first', 'second', 'third'][rank - 1] ?? rank}, ${value} each${share ? ` (${share} each)` : ''}`,
  topNoShare: (parts: string[]) => `The highest: ${parts.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`,
  divTop: (names: string[], values: string[]) => `The largest differences: ${names.map((n, i) => `${n} ${values[i]}`).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`,
  blocNone: (bloc: string, year: number) => `None of ${todaysMembers(bloc)} has a figure for ${year}.`,
  blocCount: (bloc: string, k: number, n: number, year: number) => `${k} of ${todaysMembers(bloc, { count: n })} have a figure for ${year}.`,
  /** After a sentence that names one of several places on the same top figure. */
  jointFirst: (names: string[]) => `Joint first: ${list(names)}.`,
  /** After a count at or above a band's edge: places shown at the edge's figure but below it. */
  unrounded: (rows: { name: string; exact: string }[], more: number, shown: string) =>
    `The count uses unrounded values: ${list([...rows.map((r) => `${r.name} (${r.exact})`), ...(more > 0 ? [`${more} more`] : [])])} ${rows.length + Math.max(more, 0) === 1 ? 'is' : 'are'} below it, though shown as ${shown}.`,
  notListed: (year: number) => `No figure for ${year}`,
  noData: 'No data',
  rank: (rank: number, of: number) => `${rank} of ${of}`,
  prevYear: (year: number, value: string) => `${year}: ${value}`,
  ofWorld: (share: string) => `${share} of world`,
  ofTotal: (share: string) => `${share} of the total`,
  notes: 'Notes',
};

/** The ICT service exports panel: the same exports as a share of the country's service exports. */
export const ICT_TEXT = {
  block: (year: number) => `Share of its service exports, ${year}`,
  caption: 'ICT services against every service the country sold abroad.',
  name: 'ICT services',
};

/** The internet outages panel: a country's latest outages. */
export const OUTAGE_TEXT = {
  recent: 'Latest outages',
  recentCaption: 'Start (UTC) and how long IODA saw the drop.',
  last30: (n: number) => `${n} in the last 30 days`,
  hours: (h: number) => (h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} days`),
  more: (n: number) => `and ${n} earlier`,
};
