// The facts a country page's opening paragraph is drafted from: the import and export shares, main suppliers and
// shares of world mineral production the page already shows, made like a dossier's (./dossier-facts.ts) and again at
// build time, so a paragraph whose figures changed since it was approved is hidden until it is redrafted.
import { countryFacts } from './dossier-facts.ts';
import type { FactsFile } from './facts.ts';

/** The countries with an opening paragraph: the 20 largest by GDP (World Bank, 2025) when the drafting began, less the
 *  three with a dossier summary (the United States, China and Russia). */
export const INTRO_COUNTRIES = ['DEU', 'JPN', 'GBR', 'IND', 'FRA', 'ITA', 'CAN', 'BRA', 'ESP', 'KOR', 'MEX', 'AUS', 'TUR', 'IDN', 'NLD', 'SAU', 'CHE'];

/** What ties a country to others: its trade in what it uses and produces. Ranks and size figures are left out. */
const DEPENDENCY = /^(imports|exports|main-supplier|unknown-supplier)-|^mineral-(?!.*-rank$)/;

export function introFacts(id: string): FactsFile | null {
  if (!INTRO_COUNTRIES.includes(id)) return null;
  const all = countryFacts(id);
  if (!all) return null;
  const facts = all.facts.filter((f) => DEPENDENCY.test(f.id));
  return facts.length ? { ...all, id: `intro:${id}`, kind: 'intro', generated: all.generated.replace('dossier-facts', 'intro-facts'), facts } : null;
}
