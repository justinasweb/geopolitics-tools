// The "Related" row under the opening answer and source line (RelatedRow): up to three links per page, the
// matching full map page first, then the closest related measure or topic. Entries are route keys (src/lib/routes.ts);
// their words are in src/i18n/related.en.ts. src/lib/related.ts fails the build on a key that is not a live page.
import { HISTORY_BLOCS } from '../lib/history.ts';

/** The page's own key → the keys of the pages it links to, in order. */
export const RELATED_LINKS: Record<string, string[]> = {
  'view:conflict:events': ['indicator:conflictdeaths', 'view:food-crises:hunger', 'view:refugees:refout'],
  'view:blocs:all': ['tool:blocs-overlap', 'view:alliance-history:nato', 'indicator:milusd'],
  'view:oil:trade': ['view:oil:production', 'tool:supply-chains:oil', 'view:chokepoints:all'],

  // Economy
  'indicator:gdp': ['indicator:gdppc', 'indicator:growth', 'indicator:trade'],
  'indicator:gdppc': ['indicator:gdp', 'indicator:population', 'indicator:growth'],
  'indicator:growth': ['indicator:gdp', 'indicator:inflation', 'indicator:unemployment'],
  'indicator:inflation': ['indicator:growth', 'indicator:unemployment'],
  'indicator:debt': ['indicator:deficit', 'indicator:gdp', 'indicator:currentaccount'],
  'indicator:deficit': ['indicator:debt', 'indicator:currentaccount'],
  'indicator:currentaccount': ['indicator:trade', 'indicator:reserves', 'indicator:debt'],
  'indicator:unemployment': ['indicator:growth', 'indicator:inflation'],
  'indicator:reserves': ['indicator:currentaccount', 'indicator:debt'],
  'indicator:trade': ['indicator:fdi', 'indicator:currentaccount', 'tool:dependencies'],
  'indicator:fdi': ['indicator:trade', 'indicator:gdp'],
  'indicator:remittances': ['indicator:gdppc', 'indicator:fdi'],

  // People
  'indicator:population': ['indicator:popun', 'indicator:tfr', 'indicator:median'],
  'indicator:popun': ['indicator:population', 'indicator:tfr', 'indicator:median'],
  'indicator:tfr': ['indicator:median', 'indicator:lex', 'indicator:population'],
  'indicator:median': ['indicator:tfr', 'indicator:lex'],
  'indicator:lex': ['indicator:gdppc', 'indicator:tfr', 'indicator:median'],
  'indicator:refout': ['view:refugees:refout', 'indicator:refin', 'indicator:idps'],
  'indicator:refin': ['view:refugees:refin', 'indicator:refinpc', 'indicator:refout'],
  'indicator:refinpc': ['view:refugees:refinpc', 'indicator:refin'],
  'indicator:idps': ['view:refugees:idps', 'indicator:conflictdeaths', 'indicator:refout'],

  // Energy
  'indicator:oilprod': ['view:oil:production', 'indicator:oiluse', 'tool:supply-chains:oil'],
  'indicator:oiluse': ['view:oil:consumption', 'indicator:oilprod', 'view:oil:trade'],
  'indicator:gasprod': ['view:gas:production', 'indicator:gasuse', 'tool:supply-chains:gas'],
  'indicator:gasuse': ['view:gas:consumption', 'indicator:gasprod', 'view:gas:trade'],
  'indicator:power': ['view:electricity:lowcarbon', 'indicator:lowcarbon', 'indicator:coalpower'],
  'indicator:lowcarbon': ['view:electricity:lowcarbon', 'indicator:windsolar', 'indicator:co2pc'],
  'indicator:coalpower': ['view:electricity:coalpower', 'indicator:lowcarbon', 'indicator:co2'],
  'indicator:windsolar': ['view:electricity:windsolar', 'indicator:lowcarbon'],

  // Food
  'indicator:wheatprod': ['view:food:wheat-production', 'indicator:wheatimp', 'tool:supply-chains:wheat'],
  'indicator:wheatimp': ['view:food:wheat-trade', 'indicator:wheatprod', 'tool:supply-chains:wheat'],
  'indicator:maizeprod': ['view:food:maize-production', 'indicator:maizeimp', 'tool:supply-chains:maize'],
  'indicator:maizeimp': ['view:food:maize-trade', 'indicator:maizeprod', 'tool:supply-chains:maize'],
  'indicator:riceprod': ['view:food:rice-production', 'indicator:riceimp', 'tool:supply-chains:rice'],
  'indicator:riceimp': ['view:food:rice-trade', 'indicator:riceprod', 'tool:supply-chains:rice'],
  'indicator:soyprod': ['view:food:soy-production', 'indicator:soyimp', 'tool:supply-chains:soy'],
  'indicator:soyimp': ['view:food:soy-trade', 'indicator:soyprod', 'tool:supply-chains:soy'],
  'indicator:fertpotash': ['view:food:potash-use', 'tool:supply-chains:potash', 'indicator:fertphosphate'],
  'indicator:fertphosphate': ['view:food:phosphate-use', 'tool:supply-chains:phosphate', 'indicator:fertpotash'],

  // Climate
  'indicator:co2': ['view:emissions:co2', 'indicator:co2pc', 'indicator:co2cum'],
  'indicator:co2pc': ['view:emissions:co2pc', 'indicator:co2', 'indicator:lowcarbon'],
  'indicator:co2cum': ['view:emissions:co2cum', 'indicator:co2', 'indicator:co2pc'],
  'indicator:co2trade': ['view:emissions:co2trade', 'indicator:co2', 'indicator:trade'],
  'indicator:waterstress': ['view:water:waterstress', 'view:water:waterstress2050', 'indicator:waterdep'],
  'indicator:waterdep': ['view:water:waterdep', 'indicator:waterstress'],

  // Security
  'indicator:milpct': ['indicator:milusd', 'view:arms:armsexp5'],
  'indicator:milusd': ['indicator:milpct', 'indicator:armsexp', 'view:arms:armsexp5'],
  'indicator:conflictdeaths': ['view:conflict:events', 'indicator:idps', 'indicator:hunger'],
  'indicator:armsimp': ['view:arms:armsimp5', 'indicator:armsexp', 'indicator:milusd'],
  'indicator:armsexp': ['view:arms:armsexp5', 'indicator:armsimp', 'indicator:milusd'],
  'indicator:hunger': ['view:food-crises:hunger', 'indicator:hungershare', 'indicator:conflictdeaths'],
  'indicator:hungershare': ['view:food-crises:hungershare', 'indicator:hunger', 'indicator:conflictdeaths'],

  // Technology and influence
  'indicator:satellites': ['view:space:satellites', 'indicator:launches'],
  'indicator:launches': ['view:space:launches', 'indicator:satellites'],
  'indicator:aicompute': ['view:ai:aicompute', 'view:ai:chipimports', 'view:ai:entitylist'],
  'indicator:netuser': ['view:internet:netuser', 'indicator:ictexp', 'view:internet:exchanges'],
  'indicator:ictexp': ['view:internet:ictexp', 'indicator:ictshare', 'indicator:netuser'],
  'indicator:ictshare': ['indicator:ictexp', 'indicator:netuser', 'view:internet:ictexp'],
  'indicator:sanctions': ['view:sanctions:sanctions', 'view:sanctions:sanctionsus'],
  'indicator:chinaloans': ['view:chinese-lending:lendall', 'view:chinese-lending:lendtransport'],
};

/**
 * A grouping's own page: its membership history if it has one (otherwise the page of every grouping), then the overlap
 * tool, then military spending, or oil production for OPEC and OPEC+. History pages have no row.
 */
export function blocRelated(bloc: string): string[] {
  return [
    HISTORY_BLOCS.includes(bloc) ? `view:alliance-history:${bloc}` : 'view:blocs:all',
    'tool:blocs-overlap',
    bloc === 'opec' || bloc === 'opec-plus' ? 'view:oil:production' : 'indicator:milusd',
  ];
}
