// The topic hubs (/resources, /technology, /climate, /security, /power): TopicHub and TopicHubPage designs. Card
// headlines are the map views' own one-sentence answers and every figure comes from the layer files; these are the
// hubs' own interface words. The intros are AI drafts in src/content/hubs/, shown as drafts until approved.

/** A name inside a sentence: lower-cased, unless it starts with a proper adjective or an abbreviation (Chinese, CO2,
 *  US, AI), which keep their capitals. */
export const inLine = (s: string) => (/^(Chinese|European|American|British|Russian|[A-Z]{2,}|[A-Z]\d)/.test(s) || !/^[A-Z][a-z]/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

export const HUB_TEXT = {
  kicker: 'Topic',
  /** A card's name where the menu's short one would claim more than the figures measure (UNHCR's count includes
   *  asylum seekers and others in need of protection; "critical" names whose lists the minerals are on). */
  /** The minerals card's line: gallium is primary production, not mined. */
  mineralsExplorer: 'Compare other measures in Explorer',
  mineralsReliance: 'See import reliance for covered products',
  mineralsSub: (year: number) => `Share of world mine output and primary gallium production, ${year}`,
  cardKicker: { refugees: 'Refugees and others in need of protection', minerals: 'Critical minerals (EU and US lists)' } as Record<string, string>,
  /** The page title (SEO plan: "{Hub}: maps and data"). */
  title: (hub: string) => `${hub}: maps and data`,
  description: (hub: string, views: string[]) => `${hub}: ${views.join(', ')}. Maps and figures by country, each with its source and date.`,
  maps: 'Maps in this topic',
  mapsSub: (n: number) => `${n} map ${n === 1 ? 'view' : 'views'}. Each opens on its main layer; the links on each card go straight to a layer.`,
  layers: 'Main layers',
  /** "Open critical minerals", "Open AI and chips", "Open Chinese loans and grants". */
  open: (name: string) => `Open ${inLine(name)}`,
  estimated: (period: string) => `${period}, estimated`,
  thumb: (name: string) => `Map: ${name}`,
  tools: 'Tools for this topic',
  countries: 'Countries and rankings for this topic',
  countryPages: 'Country pages',
  /** The stated rule for which countries are listed: there is no traffic data to rank by. */
  countryRule: 'The United States, China and Russia, then the countries ranked first on most of this topic’s maps of world shares, volumes and counts.',
  firstOn: (maps: string) => `First on ${maps}`,
  /** A map named with the period its figures cover. */
  mapIn: (name: string, period: string) => `${name}, ${period}`,
  /** Maps that say their lead in their own words, not "First on …" (a five-year total is not a year's ranking). */
  leadWords: {
    'arms-armsimp5': (period: string) => `Largest recipient of major arms, ${period}`,
    'arms-armsexp5': (period: string) => `Largest supplier of major arms, ${period}`,
    // A list as it stands on the day it was fetched: the date, not the year.
    'ai-entitylist': (period: string, asOf?: string | null) => `Most entries on the US Entity List ${asOf ? `on ${asOf}` : `in ${period}`}`,
  } as Record<string, (period: string, asOf?: string | null) => string>,
  isLead: (text: string) => /^(Largest (recipient|supplier) of major arms|Most entries on the US Entity List)/.test(text),
  topThree: (n: number) => `In the top three on ${n} of this topic’s maps`,
  allCountries: 'All countries',
  rankings: 'Indicator rankings',
  top3: (names: string) => `Top 3: ${names}`,
  /** A ranking's name: its label, and for a share or a rate what it is of ("Net CO2 imports through trade, % of emissions inside the country"). */
  ranking: (label: string, rate?: string) => (rate ? `${label}, ${rate}` : label),
  /** A ranking's line starts with the year it ranks, so a one-year ranking reads apart from a card's total over years. */
  inYear: (year: number, top: string) => `${year} · ${top}`,
  /** Several places share the first figure, as the page shows it: they are named together, not in a made-up order. */
  tiedFirst: (value: string, names: string) => `Tied first at ${value}: ${names}`,
  allRankings: 'All rankings',
  sources: 'Sources for this topic:',
  howWeMeasure: 'How we measure',
  allSources: 'All sources',
  /** "Lithium, wheat production and 2 more" */
  more: (n: number) => `${n} more`,
};
