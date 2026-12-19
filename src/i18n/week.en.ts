// English words for This week (/this-week) and its archive (/this-week/{yyyy}-{ww}). Same rules as pages.en.ts:
// templates take figures already formatted and return plain sentences. Changes are directions, not verdicts ("up 5%
// on August"). IODA states no causes, so outages have none. Sanctions changes are counts of entries added and removed,
// never a judgement of the targets. Phase 5 of the IPC scale is "catastrophic hunger (IPC Phase 5)", never "famine".
// Dates read "21 Oct", times are UTC, and every count gives its period.
import { PHASE5_NOTE } from './hunger.en.ts';
import { list } from './pages.en.ts';
import { changeCell, changeWords, count as crossings, dayRange, ships, yearsText } from './chokepoints.en.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parts = (d: string) => ({ y: d.slice(0, 4), m: Number(d.slice(5, 7)) - 1, d: String(Number(d.slice(8, 10))) });

/** "21 Oct"; with `year`, "21 Oct 2026"; `long` gives "21 October 2026". */
export function day(d: string, o: { year?: boolean; long?: boolean } = {}) {
  const p = parts(d);
  return `${p.d} ${(o.long ? LONG : MONTHS)[p.m]}${o.year || o.long ? ` ${p.y}` : ''}`;
}

/** "15–21 Oct 2026", "28 Sep – 4 Oct 2026", "29 Dec 2025 – 4 Jan 2026"; `long` spells the months out; `year: false` drops the year. */
export function range(from: string, to: string, o: { long?: boolean; year?: boolean } = {}) {
  const [a, b] = [parts(from), parts(to)];
  const M = o.long ? LONG : MONTHS;
  const y = o.year === false ? '' : ` ${b.y}`;
  if (from === to) return `${b.d} ${M[b.m]}${y}`;
  if (a.y !== b.y) return o.year === false ? `${a.d} ${M[a.m]} – ${b.d} ${M[b.m]}` : `${a.d} ${M[a.m]} ${a.y} – ${b.d} ${M[b.m]}${y}`;
  if (a.m !== b.m) return `${a.d} ${M[a.m]} – ${b.d} ${M[b.m]}${y}`;
  return `${a.d}–${b.d} ${M[b.m]}${y}`;
}

/** "Sep 2026" or "September 2026" from YYYY-MM; "Aug–Sep 2026" for two months. */
export const month = (m: string, long = false) => `${(long ? LONG : MONTHS)[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
export const monthName = (m: string) => LONG[Number(m.slice(5, 7)) - 1];
export const months = (a: string, b: string) => (a.slice(0, 4) === b.slice(0, 4) ? `${MONTHS[Number(a.slice(5, 7)) - 1]}–${month(b)}` : `${month(a)} – ${month(b)}`);

const MINUS = '−';
/** A change as a signed percentage with one decimal: "+5.0%", "−3.1%", "0.0%". */
export const pct = (c: number) => {
  const v = Math.round(c * 1000) / 10;
  return `${v > 0 ? '+' : v < 0 ? MINUS : ''}${Math.abs(v).toFixed(1)}%`;
};
/** A change in whole percent for headlines: "5%". */
export const wholePct = (c: number) => `${Math.max(1, Math.round(Math.abs(c) * 100))}%`;
const n = (x: number) => new Intl.NumberFormat('en').format(x);
const s = (x: number, one: string, many: string) => `${n(x)} ${x === 1 ? one : many}`;

const HAZARD: Record<string, string> = { EQ: 'Earthquake', TC: 'Tropical cyclone', FL: 'Flood', DR: 'Drought', WF: 'Wildfire', VO: 'Volcanic eruption' };
const LEVEL: Record<string, string> = { red: 'Red', orange: 'Orange' };
const LISTS: Record<string, { name: string; sub: string; short: string }> = {
  US: { name: 'United States', sub: 'SDN list and Entity List', short: 'US' },
  EU: { name: 'European Union', sub: 'Consolidated financial sanctions list', short: 'EU' },
  UK: { name: 'United Kingdom', sub: 'UK Sanctions List', short: 'UK' },
};
/** Each list as a change row names it, with the source it comes from. */
const LIST_ROWS: Record<string, { name: string; source: string }> = {
  US: { name: 'US SDN list and Entity List', source: 'US Consolidated Screening List' },
  EU: { name: 'EU consolidated sanctions list', source: 'EU FSF' },
  UK: { name: 'UK Sanctions List', source: 'UK Sanctions List' },
};
/** Each list by its own name, inside a sentence of the week's summary facts: the two US lists apart (`sdn`, `entity`),
 *  `US` for both together. */
export const LIST_NAMES: Record<string, string> = {
  sdn: 'the US Specially Designated Nationals (SDN) sanctions list',
  entity: 'the US Entity List for export controls',
  US: 'the US SDN list and the US Entity List',
  EU: 'the EU’s consolidated financial sanctions list',
  UK: 'the UK Sanctions List',
};

/** Programme and regime names for the added-entries split, in each source's own wording. US: OFAC's programme titles
 *  (its Sanctions Programs list and tag page, read 19 Dec 2026), for the tag families `programmeKey` makes; EU: the
 *  programme titles OpenSanctions gives the EU Financial Sanctions File's codes, without the "EU Restrictive measures
 *  against / in view of" lead they share; UK: the regime's own name is the key. A key with no entry here shows as
 *  "US code XYZ" or "EU code XYZ", never bare (docs/open-questions.md). */
const PROGRAMMES: Record<string, Record<string, string>> = {
  US: {
    'ENTITY-LIST': 'Entity List (export controls)', IRAN: 'Iran Sanctions', RUSSIA: 'Russian Harmful Foreign Activities Sanctions', UKRAINE: 'Ukraine-/Russia-related Sanctions',
    NARCOTICS: 'Counter Narcotics Trafficking Sanctions', PAARSSR: 'Promoting Accountability for Assad and Regional Stabilization Sanctions (PAARSS)',
    CAATSA: 'Countering America’s Adversaries Through Sanctions Act-Related Sanctions', SDGT: 'Counter Terrorism Sanctions', DARFUR: 'Sudan and Darfur Sanctions',
    'SOUTH SUDAN': 'South Sudan-Related Sanctions', ELECTION: 'Foreign Interference in a United States Election Sanctions', HOSTAGES: 'Hostages and Wrongfully Detained U.S. Nationals Sanctions',
    ICC: 'International Criminal Court-Related Sanctions', GLOMAG: 'Global Magnitsky Sanctions', NPWMD: 'Non-Proliferation Sanctions', TCO: 'Transnational Criminal Organizations',
    MAGNIT: 'Magnitsky Sanctions', DPRK: 'North Korea Sanctions', VENEZUELA: 'Venezuela-Related Sanctions', CYBER: 'Cyber-Related Sanctions', BELARUS: 'Belarus Sanctions',
    BALKANS: 'Balkans-Related Sanctions', CUBA: 'Cuba Sanctions', BURMA: 'Burma-Related Sanctions', IRAQ: 'Iraq-Related Sanctions', DRCONGO: 'Democratic Republic of the Congo-Related Sanctions',
    NICARAGUA: 'Nicaragua-related Sanctions', LIBYA: 'Libya Sanctions', SOMALIA: 'Somalia Sanctions', LEBANON: 'Lebanon-Related Sanctions', YEMEN: 'Yemen-related Sanctions',
    CAR: 'Central African Republic Sanctions', MALI: 'Mali-Related Sanctions',
  },
  EU: {
    HAM: 'Supporters of Hamas and Palestinian Islamic Jihad', RUS: 'The situation in Russia', RUSDA: 'Russia’s destabilising activities', SDN: 'The situation in Sudan',
    SDNZ: 'Activities undermining the stability and the political transition of Sudan', TAQA: 'ISIL (Da’esh) and Al-Qaida', UNLI: 'New EU listings of designations by the United Nations',
    UKR: 'Sanctions related to Ukraine', IRN: 'Sanctions against Iran', SYR: 'Syria', BLR: 'The situation in Belarus and the involvement of Belarus in the Russian aggression against Ukraine',
    PRK: 'The Democratic People’s Republic of Korea (North Korea)', HR: 'Serious human rights violations and abuses', AFG: 'The Taliban', MMR: 'The situation in Myanmar/Burma',
    COD: 'The situation in the Democratic Republic of the Congo', IRQ: 'Iraq', VEN: 'The situation in Venezuela', LBY: 'The situation in Libya', TERR: 'Specific measures to combat terrorism',
    CHEM: 'The proliferation and use of chemical weapons', MDA: 'Actions destabilising the Republic of Moldova', TUN: 'The situation in Tunisia',
    CYB: 'Cyber-attacks threatening the Union or its Member States', SOM: 'The situation in Somalia', NIC: 'The situation in Nicaragua', HTI: 'The situation in Haiti',
    CAF: 'The situation in the Central African Republic', YEM: 'The situation in Yemen', SSD: 'The situation in South Sudan', GTM: 'The situation in Guatemala', GIN: 'The situation in Guinea',
    MLI: 'The situation in Mali',
  },
};
/** A programme's name, or "US code XYZ" / "EU code XYZ" for one not named above; a UK regime is its own name. */
const programmeName = (list: string, key: string) => PROGRAMMES[list]?.[key] ?? (list === 'UK' ? key : `${list} code ${key}`);
const TARGET_WORDS: Record<string, [string, string]> = { person: ['person', 'people'], entity: ['entity', 'entities'], vessel: ['ship', 'ships'], aircraft: ['aircraft', 'aircraft'] };
const TARGET_ORDER = ['person', 'entity', 'vessel', 'aircraft'];

/** The Pink Sheet series on the prices card, with the unit the Pink Sheet prices each in (US dollars). */
export const PRICE_TEXT: Record<string, { name: string; unit: string }> = {
  NGAS_EUR: { name: 'Natural gas, Europe', unit: '$/MMBtu' },
  WHEAT_US_HRW: { name: 'Wheat, US hard red winter', unit: '$/tonne' },
  MAIZE: { name: 'Maize', unit: '$/tonne' },
  RICE_05: { name: 'Rice, Thai 5%', unit: '$/tonne' },
  COPPER: { name: 'Copper', unit: '$/tonne' },
  GOLD: { name: 'Gold', unit: '$/troy oz' },
};

export const WEEK_TEXT = {
  section: 'This week',
  crumb: 'This week',
  title: (r: string) => `Last 7 days: ${r}`,
  /** The h1 before its dates, which do not wrap: "Last 7 days:", "Week 45:". */
  titleLead: 'Last 7 days:',
  /** What the counts cover, inside sentences: the live page's seven days, or an archived week. */
  span: { live: 'in the last 7 days', week: 'this week' },
  /** The live page's links to the archive: the last few closed weeks. */
  previousWeeks: 'Previous weeks:',
  weekLink: (x: number, r: string) => `Week ${x}, ${r}`,
  archiveLead: (week: number) => `Week ${week}:`,
  archiveTitle: (week: number, r: string) => `Week ${week}: ${r}`,
  lede: 'Disasters, conflict, prices, food crises, internet outages and sanctions, from the latest data each source has published.',
  archiveLede: 'Disasters, conflict, prices, internet outages and sanctions in one ISO week, Monday to Sunday (UTC), as the data stood when it closed.',
  description: (r: string) => `Disaster alerts, conflict events, commodity prices, food crises, internet outages and sanctions list changes for ${r}, with sources and dates.`,
  archiveDescription: (week: number, r: string) => `Week ${week} (${r}): disaster alerts, conflict events, commodity prices, internet outages and sanctions list changes as they stood at the week’s close.`,
  updatedDaily: 'Updated daily',
  lastUpdate: (d: string, t: string) => `Last update ${d}, ${t} UTC`,
  /** An archived week. */
  frozen: (d: string) => `Kept as it stood on ${d}`,
  frozenNote: 'This page keeps the figures as they stood when the week closed. Sources sometimes revise their data later; the maps show the latest.',
  shareText: (r: string) => `The last 7 days on geopolitics.tools: ${r}`,
  shareArchive: (week: number, r: string) => `Week ${week} on geopolitics.tools: ${r}`,
  ogKicker: 'This week',
  countsLabel: 'This week in numbers',
  cardsLabel: 'By source',
  /** The live page, above the counts and cards, which are not the summary's closed week. */
  cardsSpan: (r: string) => `The figures and cards below cover the last 7 days, ${r}.`,

  /** The list at the top: one row per change, and one line for the sources with nothing new. */
  changesTitle: 'What changed',
  noChanges: (span: string) => `No source reported a new event or release in ${span === 'this week' ? 'this week' : 'these 7 days'}.`,
  rowGo: 'Details',
  noNewLabel: 'No new data:',
  quietName: { datasets: 'Datasets', ai: 'Epoch AI notable models', space: 'CelesTrak satellite launches', shipping: 'IMF PortWatch chokepoints', disaster: 'GDACS disaster alerts', conflict: 'UCDP conflict', prices: 'World Bank prices', food: 'IPC food crises', outage: 'IODA outages', sanctions: 'Sanctions lists' } as Record<string, string>,
  quietDetail: {
    aiOld: (d: string) => `no new data since ${d}`,
    aiNone: (asOf: string, added: boolean) => `${added ? 'no model added to its list' : 'no model published'} in the period; newest in its list ${asOf}`,
    spaceOld: (d: string) => `no new data since ${d}`,
    spaceNone: (asOf: string, added: boolean) => `${added ? 'no payloads added to its catalogue' : 'no payloads launched'}; newest launch in it ${asOf}`,
    shippingOld: (d: string, days: string) => `latest counts ${days}, fetched ${d}`,
    shippingNone: (days: string) => `no chokepoint 10% or more below its usual level, ${days}`,
    disasterOld: (d: string) => `no new data since ${d}`,
    disasterNone: (active: number) => `no new orange or red alerts${active ? `; ${n(active)} still active` : ''}`,
    release: (d: string, m: string) => `latest release ${d}, covers ${m}`,
    foodOld: (d: string) => `no new analyses since ${d}`,
    foodNone: 'no new analyses',
    outageOld: (d: string) => `no new data since ${d}`,
    outageNone: 'no outages began',
    sanctionsOld: (d: string) => `lists unchanged since ${d}`,
    sanctionsNone: 'no entries added or removed',
    sanctionsNoBase: 'no earlier copy to compare',
  },
  /** The slower sources whose files changed in the period: the dataset as the site names it, and where it is used. */
  datasetName: { unhcr: 'UNHCR refugee data', faostat: 'FAOSTAT food and agriculture data', treasury: 'US Treasury holdings of US securities (TIC)', 'imf-weo': 'IMF World Economic Outlook', worldbank: 'World Bank indicators', owid: 'Our World in Data CO2 data' } as Record<string, string>,
  change: {
    /** "New data: IMF World Economic Outlook, data to 2031" (a month as "Sep 2026"). */
    dataset: (name: string, to?: string) => `New data: ${name}${to ? `, data to ${/^\d{4}-\d\d$/.test(to) ? month(to) : to}` : ''}`,
    datasetOverflow: (x: number) => `And ${s(x, 'more dataset', 'more datasets')} with new data`,
    datasetGo: 'See where it is used',
    /** At most this many dataset rows before "And N more datasets with new data". */
    datasetRows: 5,
    /** Added to Epoch's list in the period: "Added to Epoch’s list: Gemini 4 Carbon, Google DeepMind, United States; published 10 Nov". Without the period's first-day copy: "Notable AI model: …" (published in the period). */
    ai: (name: string, org: string, places: string[], published: string, added: boolean) =>
      added ? `Added to Epoch’s list: ${[name, org, places.length ? list(places) : ''].filter(Boolean).join(', ')}; published ${published}` : `Notable AI model: ${[name, org, places.length ? list(places) : ''].filter(Boolean).join(', ')}`,
    aiOverflow: (x: number, added: boolean) => `And ${s(x, added ? 'more model added to Epoch’s list' : 'more notable AI model', added ? 'more models added to Epoch’s list' : 'more notable AI models')}`,
    aiLinks: { map: 'AI map' },
    /** At most this many model rows before "And N more notable AI models". */
    aiRows: 5,
    /** Added to SATCAT in the period: "6 payloads from 1 launch added to SATCAT, launched 9 Dec, all owned by China" / "7 payloads from 4 launches added to SATCAT, launched 17–21 Oct: China 3, Russia 2, other 2".
     *  Without the period's first-day copy: "1 launch put 6 payloads in orbit, all owned by China" (launched in the period). */
    space: (payloads: number, launches: number, owners: { name: string; n: number }[], others: number, dates: string | null) => {
      const one = owners.length === 1 && !others;
      const who = one ? `, ${payloads === 1 ? 'owned by' : 'all owned by'} ${owners[0].name}` : `: ${[...owners.map((o) => `${o.name} ${n(o.n)}`), ...(others ? [`other ${n(others)}`] : [])].join(', ')}`;
      return dates === null
        ? `${s(launches, 'launch', 'launches')} put ${s(payloads, 'payload', 'payloads')} in orbit${who}`
        : `${s(payloads, 'payload', 'payloads')} from ${s(launches, 'launch', 'launches')} added to SATCAT, launched ${dates}${who}`;
    },
    spaceNote: 'SATCAT adds objects some days after launch, so the newest launches may be missing.',
    spaceNoCopy: 'No copy of SATCAT from the period’s first day was kept, so these are counted by launch date, which can miss objects SATCAT adds late.',
    aiNoCopy: 'No copy of Epoch’s list from the period’s first day was kept, so these are counted by publication date, which can miss models Epoch adds late.',
    spaceLinks: { map: 'Space map' },
    /** "Strait of Hormuz: 12 crossings a day on 30 Nov – 6 Dec, 74% below the 2023–25 median". */
    shipping: (name: string, row: { avg7: number; usual: number; change: number; total: number; days: number; years: [number, number] }, days: string) => {
      const few = row.avg7 < 1 && row.days === 7;
      const figure = few ? `${crossings(row.total)} ${row.total === 1 ? 'crossing' : 'crossings'}` : `${ships(row.avg7)} crossings a day`;
      return `${name}: ${figure} on ${days}, ${changeWords(row.change)} the ${yearsText(row.years)} median`;
    },
    shippingLinks: { page: 'Chokepoint page', map: 'Chokepoints map' },
    shippingRows: 5,
    shippingOverflow: (x: number) => `And ${s(x, 'more chokepoint', 'more chokepoints')} newly below their usual level`,
    /** The one summary row: "10 of 28 chokepoints below their usual level on 30 Nov – 6 Dec 2026; 2 disrupted: Kerch Strait and Bosporus Strait". At most three disrupted ones are named. */
    shippingSummary: (below: number, tracked: number, days: string, disrupted: string[], total: number) =>
      `${below} of ${tracked} chokepoints below their usual level on ${days}${total ? `; ${total} disrupted: ${disrupted.length < total ? `${disrupted.join(', ')} and ${n(total - disrupted.length)} more` : list(disrupted)}` : ''}`,
    /** "New" on a row: below or disrupted now, and not in the previous week's card (or less far below there). */
    new: 'New',
    shippingNamed: 3,
    rose: (level: string) => `earlier alert, rose to ${level}`,
    /** "Earthquake M6.2, Japan, depth 35 km": `where` is the country's name, or USGS's own place text at sea. */
    quake: (mag: number, where: string, depth?: number, gdacs?: string) => `Earthquake M${mag.toFixed(1)}, ${where}${depth === undefined ? '' : `, depth ${n(depth)} km`}${gdacs ? ` (GDACS: ${gdacs} alert)` : ''}`,
    quakeOverflow: (x: number) => `And ${s(x, 'more earthquake', 'more earthquakes')}`,
    quakeLinks: { usgs: 'USGS event page', gdacs: 'GDACS report', map: 'Disasters map' },
    /** At most this many earthquake rows before "And N more earthquakes". */
    quakeRows: 5,
    overflow: (x: number) => `And ${s(x, 'more alert', 'more alerts')}`,
    food: (items: string[], total: number) => `New ${total === 1 ? 'food-crisis analysis' : 'food-crisis analyses'}: ${items.length < total ? `${items.join(', ')} and ${n(total - items.length)} more` : list(items)}`,
    conflict: (m: string, total: string, top?: string) => `UCDP published ${m}: ${total} events recorded worldwide${top ? `, most in ${top}` : ''}`,
    outage: (places: string[], total: number) => `Internet ${total === 1 ? 'outage' : 'outages'} began in ${places.length < total ? `${places.join(', ')} and ${n(total - places.length)} more` : list(places)}`,
    sanctions: (name: string, added: number, removed: number) => `${name}: ${[added ? `${n(added)} added` : '', removed ? `${n(removed)} removed` : ''].filter(Boolean).join(', ')}`,
    prices: (m: string, move: { name: string; c: number } | null) => `Prices for ${m} published${move ? `; biggest move on the month: ${move.name}: ${move.c > 0 ? 'up' : 'down'} ${wholePct(move.c)}` : ''}`,
    listRow: (l: string) => LIST_ROWS[l] ?? { name: l, source: l },
    /** At most this many places named in one row. */
    places: 3,
    /** At most this many alert rows before "And N more alerts". */
    alertRows: 5,
  },

  counts: {
    disaster: (x: number) => (x === 1 ? 'new disaster alert, orange or red' : 'new disaster alerts, orange and red'),
    food: (x: number) => `${x === 1 ? 'country' : 'countries'} with people in catastrophic hunger (IPC Phase 5)`,
  },

  kind: { datasets: 'Dataset', ai: 'AI model', space: 'Satellite launches', shipping: 'Shipping', quake: 'Earthquake', disaster: 'Disaster', conflict: 'Conflict', prices: 'Prices', food: 'Food crisis', outage: 'Internet outage', sanctions: 'Sanctions' } as Record<string, string>,
  /** The card's title when it shows the no-new-data state. */
  quietTitle: { shipping: 'Shipping', disaster: 'Disaster alerts', conflict: 'Conflict', prices: 'Commodity prices', food: 'Food crises', outage: 'Internet outages', sanctions: 'Sanctions lists' } as Record<string, string>,
  noNewData: (d: string) => `No new data since ${d}`,
  quiet: {
    disaster: (d: string) => `GDACS has sent no new alert data since ${d}. The disasters map shows the alerts from then.`,
    // `d`: the day we fetched the release that first had month `m`.
    conflict: (d: string, m: string) => `UCDP’s latest monthly release covers ${m}, fetched ${d}.`,
    prices: (d: string, m: string) => `The World Bank has published no new monthly prices since ${d}. The latest month is ${m}.`,
    outage: (d: string) => `IODA has sent no new outage data since ${d}. The outages map shows the outages from then.`,
    food: (d: string, m: string) => `IPC has published no new analyses since ${d}. The count of ${m} above uses the analyses still in force.`,
    sanctions: (d: string) => `None of the three lists has changed since ${d}, so no entries were added or removed in this period.`,
  } as Record<string, (d: string, m: string) => string>,
  noBaseline: 'No earlier copy to compare yet',
  noBaselinePast: 'No earlier copy to compare',
  noBaselineText: (d: string) => `Entries added and removed are counted against the lists as they stood on ${d}, the first day of the period. There is no copy from that day yet; one is kept every day from now on.`,
  /** An archived week, frozen as it was: what was missing, in the past, with no promise. */
  noBaselineTextPast: (d: string) => `Entries added and removed are counted against the lists as they stood on ${d}, the first day of the week. When the week closed, no copy from that day was kept, so none were counted.`,

  source: {
    ai: 'Epoch AI, “Data on AI models” (CC BY 4.0)',
    space: 'Orbital data from CelesTrak',
    shipping: 'IMF PortWatch',
    disaster: 'GDACS',
    conflict: (preliminary: boolean) => (preliminary ? 'UCDP GED Candidate' : 'UCDP GED'),
    prices: 'World Bank Pink Sheet',
    outage: 'IODA, Georgia Tech',
    sanctions: 'US Consolidated Screening List; EU FSF; UK Sanctions List',
  },
  feedSource: { disaster: 'GDACS', quake: 'USGS', conflict: 'UCDP', prices: 'World Bank', outage: 'IODA', food: 'IPC' } as Record<string, string>,
  updated: (d: string, t?: string) => `Updated ${d}${t ? `, ${t} UTC` : ''}`,
  monthly: (m: string) => `${m}, monthly averages`,
  lastData: (d: string) => `no new data since ${d}`,
  since: (d: string, to: string) => `${d} – ${to}`,

  go: {
    ai: 'Open the AI map', space: 'Open the space map', shipping: 'Open the chokepoints map', disaster: 'Open the disasters map', conflict: 'Open the conflict map', food: 'Open the food crises map', outage: 'Open the outages map', sanctions: 'Open the sanctions map',
  } as Record<string, string>,

  // Disasters
  alertsHead: (total: number, red: number) => {
    if (!total) return 'No new orange or red alerts';
    if (red === total) return s(total, 'new red alert', 'new red alerts');
    if (!red) return s(total, 'new orange alert', 'new orange alerts');
    return `${n(total)} new orange and red alerts, ${red === 1 ? 'one of them red' : `${n(red)} of them red`}`;
  },
  level: (l: string) => LEVEL[l] ?? l,
  hazard: (k: string) => HAZARD[k] ?? k,
  /** Places shown in an alert before the rest fold away behind "+ 11 more". */
  placesShown: 3,
  morePlaces: (x: number) => `+ ${n(x)} more`,
  morePlacesLabel: (x: number) => `(${x === 1 ? 'country' : 'countries'})`,
  fewerPlaces: 'Show fewer',
  /** An alert that began before the period and lasted into it. */
  sinceDay: (d: string) => `since ${d}`,
  rose: (level: string, span: string) => `Rose to ${(LEVEL[level] ?? level).toLowerCase()} ${span}`,
  alertsMore: (x: number) => `And ${s(x, 'more alert', 'more alerts')} on the disasters map.`,
  alertsNone: (span: string) => `GDACS issued no new orange or red alerts ${span}.`,
  alertsRule: (span: string) => `Counted: alerts that began, or rose to orange or red, ${span}.`,
  alertsRuleNew: (span: string) => `Counted: alerts that began ${span}. Earlier alerts that rose to orange or red are counted once a copy of GDACS’s alerts from the period’s first day is kept (one is kept every day from now on).`,
  alertsRuleNewPast: (span: string) => `Counted: alerts that began ${span}. Earlier alerts that rose to orange or red were not counted: no copy of GDACS’s alerts from the week’s first day was kept.`,
  activeTitle: 'Still active',
  /** The closed disclosure over the alerts that began earlier: "5 orange alerts still active, began before this week". */
  activeSummary: (red: number, orange: number, span: string) => {
    const parts = [red ? `${n(red)} red` : '', orange ? `${n(orange)} orange` : ''].filter(Boolean);
    return `${parts.join(' and ')} ${red + orange === 1 ? 'alert' : 'alerts'} still active, began before ${span === 'this week' ? 'this week' : 'these 7 days'}`;
  },
  activeNote: (span: string) => `Began before ${span === 'this week' ? 'this week' : 'these 7 days'} and still active (GDACS lists them as current); not counted above.`,
  activeMore: (x: number) => `And ${s(x, 'more', 'more')} on the disasters map.`,
  // Notable AI models (Epoch AI), on the AI card
  aiHead: (total: number, added: boolean) => `${s(total, 'notable AI model', 'notable AI models')} ${added ? 'added to Epoch’s list' : 'published'}`,
  aiCols: { model: 'Model', org: 'Organisation', country: 'Country', date: 'Published' },
  aiMore: (x: number) => `And ${s(x, 'more', 'more')} on Epoch AI’s list.`,
  aiNote: (asOf: string, fetched: string, added: { since: string; dates: string } | null) => `${added
    ? `The models are those on Epoch AI’s list of notable models now that were not on it on ${added.since}, the period’s first day, whatever their publication date (${added.dates}), so a model Epoch adds late is counted when it appears.`
    : 'The models are those on Epoch AI’s list of notable models with a publication date in the period. No copy of the list from the period’s first day was kept, so a model published in the period but added by Epoch later is not counted yet.'} The newest publication date in the list when the site fetched it on ${fetched} was ${asOf}. The country is the one Epoch gives for the organisation; where Epoch names several, all are shown.`,
  // Satellite launches (CelesTrak SATCAT), on the space card
  spaceHead: (payloads: number, launches: number, added: boolean) => `${s(payloads, 'payload', 'payloads')} ${added ? 'added to SATCAT, from' : 'launched in'} ${s(launches, 'launch', 'launches')}`,
  spaceCols: { owner: 'Owner', payloads: 'Payloads' },
  spaceOther: 'Other',
  /** SATCAT's own code for an owner that is an international body or operator ("ESA"), or "TBD" until one is given. */
  spaceOwner: (code: string) => (code === 'TBD' ? 'Owner to be determined' : code),
  spaceNote: (asOf: string, fetched: string, added: { since: string; dates: string } | null) => `${added
    ? `Payloads are the satellites and spacecraft SATCAT lists now that it did not list on ${added.since}, the period’s first day, whatever their launch date (launched ${added.dates}), so objects SATCAT adds late are counted when they appear.`
    : 'Payloads are satellites and spacecraft with a launch date in the period. No copy of SATCAT from the period’s first day was kept, so ones SATCAT adds some days after launch are missed.'} Rocket bodies and debris are not counted. Each is counted by the owner CelesTrak’s SATCAT names; an international body or operator belongs to no country. SATCAT lists Russian objects under the owner code “CIS”, and we count them as Russia. SATCAT’s newest launch date when the site fetched it on ${fetched} was ${asOf}.`,
  // Shipping chokepoints (IMF PortWatch), on the shipping card
  shippingHead: (below: number, tracked: number) => `${below} of ${tracked} chokepoints with at least 10% fewer crossings than usual`,
  shippingCols: { name: 'Chokepoint', now: 'Crossings', usual: 'Usual', change: 'Against usual' },
  shippingCrossings: (avg: number, total: number, few: boolean) => (few ? `${crossings(total)} in 7 days` : `${ships(avg)} a day`),
  shippingUsual: (usual: number, few: boolean) => (few ? `${crossings(usual * 7)} in 7 days` : `${ships(usual)} a day`),
  shippingChange: (c: number) => changeCell(c),
  shippingDays: (from: string, to: string) => dayRange(from, to, { short: true, year: true }),
  shippingNote: (days: string, fetched: string) => `The 7 days ${days} are the last ones PortWatch had counts for when the site fetched them on ${fetched}: its counts end some days before each fetch, so these are not the week’s days. The usual level is the median for the same week in the three years before. A chokepoint is below it at 10% or more below, and disrupted at 30% or more. Counts are estimates from ship signals.`,
  shippingMore: (x: number) => `And ${s(x, 'more', 'more')} on the chokepoints map.`,
  // Earthquakes (USGS catalogue, magnitude 5.5 and up), on the disaster card
  quakesHead: (total: number, minMag: number) => `${s(total, 'earthquake', 'earthquakes')} of magnitude ${minMag} or more`,
  quakesLabel: (minMag: number) => `Earthquakes of magnitude ${minMag} or more`,
  quakeItem: (mag: number, where: string, depth?: number, gdacs?: string) => `M${mag.toFixed(1)}, ${where}${depth === undefined ? '' : `, depth ${n(depth)} km`}${gdacs ? ` (GDACS: ${gdacs} alert)` : ''}`,
  quakesMore: (x: number) => `And ${s(x, 'more', 'more')} on the disasters map.`,
  quakesRule: (span: string, minMag: number, fallback: boolean, fetched: string) => `Earthquakes of magnitude ${minMag} or more that happened ${span}${fallback ? ' (fewer than three reached magnitude 6, so the list starts at 5.5)' : ''}, from the USGS catalogue fetched ${fetched}. Magnitudes and depths are USGS’s, and USGS revises them.`,
  quakesSource: 'USGS Earthquake Hazards Program',
  alertsKey: 'Levels are GDACS’s own: red, the highest, is a solid triangle; orange is an outline.',

  // Conflict
  conflictHead: (top: string, ups: string[], prev: string, latest: string) =>
    ups.length ? `Most events in ${top}; ${list(ups)} up on ${prev}` : `Most events in ${top} in ${latest}`,
  conflictNone: (m: string) => `UCDP recorded no events in ${m}.`,
  conflictLabel: (a: string, b: string) => `Events of organised violence, ${a} and ${b}`,
  conflictKey: (b: string, a: string) => `Events in ${b}, change on ${a}`,
  conflictCaption: (total: string, m: string, preliminary: boolean) => `UCDP recorded ${total} events worldwide in ${m}.${preliminary ? ' The figures are preliminary.' : ''}`,
  // Prices
  pricesHead: (up: { name: string; c: number } | null, down: { name: string; c: number } | null, m: string) => {
    if (up && down) return `${up.name} up ${wholePct(up.c)} on the month, ${down.name[0].toLowerCase()}${down.name.slice(1)} down ${wholePct(down.c)}`;
    if (up) return `${up.name} up ${wholePct(up.c)} on the month`;
    if (down) return `${down.name} down ${wholePct(down.c)} on the month`;
    return `Commodity prices for ${m}`;
  },
  pricesCols: { name: 'Commodity', month: 'Month', year: 'Year' },
  pricesCaption: 'Change on the month before and on the same month a year earlier. Monthly averages in US dollars.',
  // Food crises: Phase 5 counts people; IPC's classification of areas is another thing and is never named here.
  inForce: (d: string) => `analyses in force on ${d}`,
  countries: (x: number) => s(x, 'country', 'countries'),
  foodHead: (x: number) => (x ? `${s(x, 'country', 'countries')} with people in catastrophic hunger (IPC Phase 5)` : 'No country with people in catastrophic hunger (IPC Phase 5)'),
  foodLabel: 'People in IPC Phase 5 (catastrophe), by country',
  foodCaption: (d: string) => `People in Phase 5 (catastrophe) in each country’s IPC or Cadre Harmonisé analysis in force on ${d}. ${PHASE5_NOTE}`,
  /** A bar from an analysis of part of the country. */
  /** `placeOf`: the place's possessive, at the start of a sentence ("Sudan’s", "The Democratic Republic of the Congo’s"). */
  foodPartial: (placeOf: string, analysed: string, population: string) => `${placeOf} analysis covered ${analysed} of the ${population} people IPC counts in the country.`,
  /** On the count: how many of the countries come from such analyses. */
  foodPartCount: (x: number, of: number) => (x === of ? (of === 1 ? 'its analysis covered part of the country' : 'each analysis covered part of its country') : `${x} of the analyses covered part of the country`),
  foodNone: (d: string) => `No IPC or Cadre Harmonisé analysis in force on ${d} counts people in Phase 5 (catastrophe). Countries without an analysis are not counted: that does not mean no one there is hungry.`,
  foodItem: (place: string, system: string, period: string) => `${place} (${system === 'CH' ? 'Cadre Harmonisé' : 'IPC'}, ${period})`,
  foodNew: (span: string, items: string[]) => `New analyses ${span}: ${list(items)}.`,
  foodNoneNew: (span: string) => `IPC published no new analyses ${span}.`,
  // Outages
  outagesHead: (x: number) => (x ? s(x, 'national-scale internet outage', 'national-scale internet outages') : 'No national-scale internet outages recorded'),
  outagesCols: { place: 'Country', began: 'Began', length: 'Length' },
  hours: (h: number) => (h < 1 ? 'under 1 h' : `${n(Math.round(h))} h`),
  outagesNone: (span: string) => `IODA recorded no country-level outages that began ${span}.`,
  outagesNote: 'IODA reports when an outage began and how long it lasted, not why.',
  // A card whose source's licence is not cleared (docs/gate-review.md): the events by name, each linking to the source.
  brief: {
    head: { disaster: 'Disaster alerts, on GDACS', outage: 'Internet outages, on IODA' } as Record<string, string>,
    disaster: (kind: string, places: string[]) => `${HAZARD[kind] ?? kind}${places.length ? `: ${places.length > 3 ? `${places.slice(0, 3).join(', ')} and ${n(places.length - 3)} more` : list(places)}` : ''}`,
    outage: (place: string) => `Internet outage in ${place}`,
    note: {
      disaster: 'Alert levels, maps and figures are on GDACS; each item links to its report.',
      outage: 'Times, lengths and figures are on IODA; each item links to the country’s page.',
    } as Record<string, string>,
    more: { disaster: 'GDACS lists more alerts.', outage: 'IODA lists more outages.' } as Record<string, string>,
    quiet: {
      disaster: (d: string) => `GDACS has sent no new alert data since ${d}.`,
      outage: (d: string) => `IODA has sent no new outage data since ${d}.`,
    } as Record<string, (d: string) => string>,
  },
  // Sanctions
  /** Names only the lists that changed, from each list's own counts; the others are "unchanged". */
  sanctionsHead: (lists: { name: string; added: number; removed: number }[]) => {
    const names = (f: (l: { added: number; removed: number }) => boolean) => list(lists.filter(f).map((l) => l.name));
    const added = lists.reduce((t, l) => t + l.added, 0);
    const removed = lists.reduce((t, l) => t + l.removed, 0);
    if (!added && !removed) return `No entries added to or removed from ${names(() => true)} sanctions lists`;
    const parts = [
      ...(added ? [`${s(added, 'entry', 'entries')} added to ${names((l) => l.added > 0)} lists`] : []),
      ...(removed ? [`${added ? n(removed) : s(removed, 'entry', 'entries')} removed from ${names((l) => l.removed > 0)} lists`] : []),
    ];
    const same = lists.filter((l) => !l.added && !l.removed);
    return `${parts.join(', ')}${same.length ? `; ${names((l) => !l.added && !l.removed)} lists unchanged` : ''}`;
  },
  sanctionsCols: { list: 'List', added: 'Added', removed: 'Removed' },
  list: (l: string) => LISTS[l] ?? { name: l, sub: '', short: l },
  sanctionsPlaces: (items: string[]) => (items.length === 1
    ? `The country named most often in the new entries, by address or nationality, is ${items[0]}.`
    : `The countries named most often in the new entries, by address or nationality, are ${list(items)}.`),
  /** The added entries split by programme (top three, then "other") and by type: "Russia-related: 113, Iran-related: 20, other: 12; 130 entities, 15 people". */
  sanctionsSplit: (list: string, programmes: { key: string; n: number }[], other: number, types: Partial<Record<string, number>>) => {
    const by = [...programmes.map((p) => `${programmeName(list, p.key)}: ${n(p.n)}`), ...(other ? [`other: ${n(other)}`] : [])].join(', ');
    const kinds = TARGET_ORDER.filter((t) => types[t]).map((t) => `${n(types[t]!)} ${TARGET_WORDS[t][types[t] === 1 ? 0 : 1]}`).join(', ');
    return [by ? `by programme, ${by}` : '', kinds ? `by type, ${kinds}` : ''].filter(Boolean).join('; ');
  },
  programme: programmeName,
  target: (t: string, x: number) => TARGET_WORDS[t]?.[x === 1 ? 0 : 1] ?? t,
  sanctionsSplitRow: (detail: string) => `Added: ${detail}.`,
  sanctionsSplitNote: (name: string, detail: string) => `${name}, entries added: ${detail}. Programmes are each source’s own grouping; the US Entity List has none. An entry under several programmes counts under the first one listed.`,
  sanctionsEntry: 'An entry can be a person, company, ship or aircraft; the figures count entries, not how strict the measures are.',
  sanctionsSince: (d: string) => `Compared with the lists as they stood on ${d}.`,

  // Latest feed
  feedTitle: 'Latest',
  /** The live page's feed reaches back further than its 7 days (FEED_DAYS), as the design's "Show older items" does. */
  feedSub: 'Newest first, from all sources on this page.',
  feedLiveSub: (days: number) => `Newest first, from all sources on this page. It reaches back ${days} days, so it includes updates from before the last 7.`,
  feedArchiveSub: 'Newest first, from the sources on this page, in this week.',
  feedFilter: 'Show',
  feedAll: 'All',
  feedKinds: { disaster: 'Disasters', quake: 'Earthquakes', shipping: 'Shipping', conflict: 'Conflict', outage: 'Outages', food: 'Food crises', sanctions: 'Sanctions', prices: 'Prices' } as Record<string, string>,
  feedMore: 'Show older items',
  feedEmpty: 'Nothing new from these sources in this period.',
  feedItem: {
    disaster: (level: string, kind: string, places: string[]) => `${LEVEL[level] ?? level} alert: ${(HAZARD[kind] ?? kind).toLowerCase()}${places.length ? `, ${places.length > 3 ? `${places.slice(0, 3).join(', ')} and ${n(places.length - 3)} more` : list(places)}` : ''}`,
    outage: (place: string, hours: string) => `Internet outage began in ${place}, lasting ${hours}`,
    quake: (mag: number, where: string, depth?: number) => `Earthquake M${mag.toFixed(1)}, ${where}${depth === undefined ? '' : `, depth ${n(depth)} km`}`,
    conflict: (m: string) => `Conflict events for ${m} published`,
    prices: (m: string) => `Commodity prices for ${m} published`,
    food: (system: string, place: string, period: string) => `New ${system === 'CH' ? 'Cadre Harmonisé' : 'IPC'} analysis: ${place}, ${period}`,
    /** With the analysis's kind (weeks frozen from 25 Nov 2026): "New IPC projection for Oct 2026 – Jan 2027: Sudan". */
    foodKind: (analysis: string, place: string) => `New ${analysis}: ${place}`,
  },

  // Week navigation
  navLabel: 'Earlier weeks',
  week: (x: number) => `Week ${x}`,
  pick: 'Go to a week',
  pickOption: (x: number, r: string) => `Week ${x} · ${r}`,
  pickLive: (r: string) => `Last 7 days · ${r}`,
  newer: 'Back to this week',

  // The week in brief (AI summary, approved by the editor; a later task fills it)
  /** With the summary's own week, which on the live page is the last closed one: "The week in brief: 2–8 November". */
  summaryTitle: (r: string) => `The week in brief: ${r}`,
  aiLabel: 'Drafted with AI from that week’s data and reviewed by the editor',
  aiShort: 'Drafted with AI, reviewed by the editor',
  summaryWeek: (x: number, r: string) => `Week ${x}, ${r}`,
  approved: (d: string) => `Approved ${d}`,
  howMade: 'How this summary is made',
};
