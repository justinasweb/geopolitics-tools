// The facts a dossier summary (United States, China, Russia) is drafted from: the figures the dossier page already
// shows, each with its unit, year, source, link and the date the site last refreshed that source. Generated from
// the data snapshot (`npm run ai:facts`), and again at build time, so a summary whose figures changed since it was
// approved is hidden until it is redrafted (./texts.ts).
import { INDICATORS, statusAt } from '../../data/indicators.ts';
import { INDICATOR_TEXT } from '../../i18n/en.ts';
import { NUCLEAR_TEXT } from '../../i18n/nuclear.en.ts';
import { RESOURCE_TEXT, inSentence, mineralName, onSupply, possessive } from '../../i18n/pages.en.ts';
import { countryModel, DOSSIERS, type Figure } from '../country.ts';
import { depStatus, type DepRow } from '../dependence.ts';
import { dossierFor } from '../dossier.ts';
import { data, licenceOf, refreshed, sourceName } from '../data.ts';
import { place } from '../places.ts';
import type { Fact, FactsFile } from './facts.ts';
import { asOfDate } from '../as-of.ts';

/** Where each source's figures can be checked: its own data page, or its terms page when it has no other. */
const DATA_LINK: Record<string, (iso2: string, iso3: string) => string> = {
  worldbank: (iso2) => `https://data.worldbank.org/country/${iso2.toLowerCase()}`,
  owid: (_iso2, iso3) => `https://ourworldindata.org/co2/country/${iso3.toLowerCase()}`,
  unhcr: () => 'https://www.unhcr.org/refugee-statistics/download',
  eia: () => 'https://www.eia.gov/international/data/world',
  faostat: () => 'https://www.fao.org/faostat/en/#data',
  'usgs-minerals': () => 'https://www.usgs.gov/centers/national-minerals-information-center/mineral-commodity-summaries',
  celestrak: () => 'https://celestrak.org/satcat/search.php',
  epoch: () => 'https://epoch.ai/data',
  treasury: () => 'https://home.treasury.gov/data/treasury-international-capital-tic-system',
  fas: () => 'https://fas.org/initiative/status-world-nuclear-forces/',
  wpp: () => 'https://population.un.org/wpp/',
  comtrade: () => 'https://comtradeplus.un.org/',
  sipri: () => 'https://www.sipri.org/databases/armstransfers',
  aqueduct: () => 'https://www.wri.org/aqueduct',
  aiddata: () => 'https://www.aiddata.org/data/aiddatas-global-chinese-development-finance-dataset-version-3-0',
};

const linkOf = (source: string, id: string): string => {
  const p = place(id)!;
  return DATA_LINK[source]?.(p.iso2, p.iso3) ?? licenceOf(source)?.terms ?? 'https://geopolitics.tools/sources';
};
const dateOf = (source: string) => (refreshed(source) ?? data().snapshot.created).slice(0, 10);
const round = (v: number) => Number(v.toPrecision(6));
/** A measure's label inside a sentence: "population", but "GDP per person" and "CO2 emissions" keep their capitals. */
const inside = (label: string) => (/^[A-Z]{2}/.test(label) ? label : label[0].toLowerCase() + label.slice(1));

/** A registry figure as it is meant: a share as a percentage, everything else in its own unit. */
function figureFact(f: Figure, placeId: string, id = f.id): Fact[] {
  const ind = INDICATORS[f.id];
  const t = INDICATOR_TEXT[f.id];
  const share = ind.format.kind === 'share';
  const unit = share ? '%' : ind.format.kind === 'mt' ? 'million tonnes' : t.unit ?? '';
  const value = round(share ? f.value * 100 : f.value);
  const name = place(placeId)!.name;
  const of = inSentence(name);
  const theirs = possessive(inSentence(name, true));
  // The figure's tag on the page, which the sentence must carry too.
  const tag = statusAt(ind, placeId, f.year);
  // Partial (IPC) never reaches a dossier: none of the three countries has an IPC analysis.
  const status = tag === 'estimate' ? 'estimated' as const : tag === 'projection' ? 'projected' as const : tag === 'partial' ? undefined : tag;
  const out: Fact[] = [{
    // The indicator's note goes in only when it has no figures of its own (the checker wants one figure a fact).
    // A still-running year counted on one day (satellites) says so, without the date: a statement's only number is its value.
    id, statement: `${t.label} of ${of}${t.note && !/\d/.test(t.note) ? ` (${t.note.replace(/\.$/, '')})` : ''}${status ? ` (${status})` : ''}${f.under ? ' (SIPRI printed 0: deliveries under 0.5 million TIV)' : ''}${asOfDate(f.id, f.year) ? ' (counted to the date of the source’s newest entry, not to the end of the year)' : ''}.`, value, unit,
    ...(status ? { status } : {}), ...(share ? { share } : {}),
    unitAliases: unit === 'US$' ? ['$', 'dollars'] : unit === 'people' ? ['residents', 'inhabitants'] : undefined,
    period: String(f.year), places: [placeId], source: sourceName(f.source), link: linkOf(f.source, placeId), date: dateOf(f.source),
  }];
  if (f.of > 1 && f.rank > 0) {
    const src = { period: String(f.year), places: [placeId], source: sourceName(f.source), link: linkOf(f.source, placeId), date: dateOf(f.source) };
    out.push({ id: `${id}-rank`, statement: `${theirs} place on ${inside(t.label)}, largest first.`, value: f.rank, unit: 'rank', ...src });
    out.push({ id: `${id}-of`, statement: `Places ranked on ${inside(t.label)}.`, value: f.of, unit: 'places', unitAliases: ['countries'], ...src });
  }
  return out;
}

/**
 * The main supplier's share, and, when the flows behind it cover only part of the country's net imports (`partial`), that
 * coverage as a fact of its own: the supplier's statement then carries one number, its share, and the coverage is
 * `main-supplier-<resource>-coverage`, in %, with the same source, period and date.
 */
export function mainSupplierFacts(r: DepRow, c: { of: string; noun: string; id: string; base: Omit<Fact, 'id' | 'statement'> }): Fact[] {
  const main = r.main ?? r.top;
  if (!main || !place(main.id)) return [];
  const { of, noun, id, base } = c;
  const imports = RESOURCE_TEXT[r.resource].importsOf ?? `${noun} imports`;
  const out: Fact[] = [{
    id: `main-supplier-${r.resource}`, statement: `${place(main.id)!.name} is the ${r.resource === 'arms' ? 'largest named supplier' : 'main supplier'} of ${possessive(of)} ${imports}${r.coverage ? ', as a share of the flows covered' : ''}.`,
    value: round(main.share * 100), unit: '%', share: true, unitAliases: [`${noun} imports`, `imports of ${noun}`, ...(RESOURCE_TEXT[r.resource].importsOf ? [RESOURCE_TEXT[r.resource].importsOf!] : [])], ...base, places: [id, main.id],
  }];
  if (r.coverage?.band === 'partial') {
    const covered = Math.round((r.coverage.share ?? 0) * 100);
    out.push({ id: `main-supplier-${r.resource}-coverage`, statement: `The flows covered, behind the main supplier’s share of ${possessive(of)} ${imports}, are ${covered}% of its net imports.`, value: covered, unit: '%', share: true, unitAliases: [`${noun} imports`, 'net imports'], ...base });
  }
  return out;
}

/** The facts file of one dossier, or null when the snapshot has nothing for it. */
export function dossierFacts(id: string, buildYear = Number(data().snapshot.created.slice(0, 4))): FactsFile | null {
  return DOSSIERS.includes(id) ? countryFacts(id, buildYear) : null;
}

/** The same facts for any country with a page (the opening paragraphs take the dependency ones, ./intro-facts.ts). */
export function countryFacts(id: string, buildYear = Number(data().snapshot.created.slice(0, 4))): FactsFile | null {
  const m = countryModel(id);
  if (!m) return null;
  const name = m.place.name;
  /** "The United States’", "China’s": the place's possessive at the start of a sentence; `of` inside one. */
  const theirs = possessive(inSentence(name, true));
  const of = inSentence(name);
  const facts: Fact[] = [];
  const seen = new Set<string>();
  const addFig = (f: Figure) => { if (!seen.has(f.id)) { seen.add(f.id); facts.push(...figureFact(f, id)); } };
  m.figures.forEach(addFig);
  const d = dossierFor(id, buildYear);
  [...(d.money?.stats ?? []), ...(d.people?.stats ?? []), ...(d.tech?.stats ?? []), ...(d.climate?.stats ?? [])].forEach(addFig);
  const countries = new Set<string>([id]);
  for (const r of m.deps) {
    if (r.state !== 'ok') continue;
    const noun = RESOURCE_TEXT[r.resource].noun;
    const period = r.period ?? (r.year ? String(r.year) : undefined);
    const tag = depStatus(r);
    const status = tag === 'estimate' ? 'estimated' as const : tag;
    const base = { period, places: [id], source: sourceName(r.source), link: linkOf(r.source, id), date: dateOf(r.source) };
    // The tag is the balance's (its production or use figure): it goes with the import and export shares, not the supplier's share.
    const tagged = { ...base, ...(status ? { status } : {}) };
    // Oil's shares are EIA's output against EIA's use (all liquids), not a customs figure.
    const basis = noun === 'oil' ? ' (EIA: all-liquids output against all-oil use, not customs figures)'
      : noun === 'gas' ? ' (EIA: dry gas output against dry gas use, not customs figures; storage changes are left out)' : '';
    const st = status ? ` (${status})` : '';
    if (r.reliance !== undefined && r.reliance >= 0) facts.push({ id: `imports-${r.resource}`, statement: `${theirs} net imports of ${noun} as a share of ${onSupply(noun) ? `its ${noun} supply (production plus net imports)` : 'its use'}${basis}${st}.`, value: round(r.reliance * 100), unit: '%', share: true, unitAliases: [`${noun} use`, `${noun} it uses`, `of its ${noun}`, `${noun} imports`, ...(onSupply(noun) ? [`${noun} supply`] : [])], ...tagged });
    if (r.exportShare !== undefined && r.reliance !== undefined && r.reliance < 0) facts.push({ id: `exports-${r.resource}`, statement: `${theirs} net exports of ${noun} as a share of its production${basis}${st}.`, value: round(r.exportShare * 100), unit: '%', share: true, unitAliases: [`${noun} production`, `${noun} it produces`, `of its ${noun}`, `${noun} exports`], ...tagged });
    const main = r.main ?? r.top;
    if (main && place(main.id)) {
      countries.add(main.id);
      facts.push(...mainSupplierFacts(r, { of, noun, id, base }));
      // Arms: SIPRI records some imports from suppliers that are not countries or are unknown; said when they are the larger part.
      if (r.resource === 'arms' && r.unknown) facts.push({ id: 'unknown-supplier-arms', statement: `Other or unknown suppliers account for a larger share of ${possessive(of)} ${RESOURCE_TEXT.arms.importsOf ?? 'arms imports'} than ${place(main.id)!.name}, its largest named supplier.`, value: round(r.unknown * 100), unit: '%', share: true, ...base });
    }
  }
  for (const x of m.minerals) {
    const usgs = { source: sourceName('usgs-minerals'), link: linkOf('usgs-minerals', id), date: dateOf('usgs-minerals') };
    const what = `${x.measure === 'primary' ? 'primary production' : 'mine production'} of ${mineralName(x.id, x.label)}`;
    facts.push({ id: `mineral-${x.id}`, statement: `${theirs} share of world ${what}${x.capped ? ', above 99% (others produce too)' : ''}${x.estimated ? ' (estimated)' : ''}.`, value: x.capped ? 99 : round(x.share * 100), unit: '%', share: true, unitAliases: [mineralName(x.id, x.label)], period: String(x.year), places: [id], ...usgs, ...(x.estimated ? { status: 'estimated' as const } : {}) });
    facts.push({ id: `mineral-${x.id}-rank`, statement: `${theirs} place among producers of ${mineralName(x.id, x.label)}, largest first.`, value: x.rank, unit: 'rank', period: String(x.year), places: [id], ...usgs });
  }
  const b = m.blocks;
  if (b.refugees?.hosted) addFig(b.refugees.hosted);
  if (b.refugees?.from) addFig(b.refugees.from);
  if (b.nuclear) facts.push({ id: 'nuclear-warheads', statement: NUCLEAR_TEXT.dossierFact(theirs, b.nuclear.measure), value: b.nuclear.value, unit: 'warheads', period: String(b.nuclear.year), places: [id], source: sourceName('fas'), link: linkOf('fas', id), date: dateOf('fas') });
  if (b.lending) facts.push({ id: 'chinese-lending', statement: `Loans and grants committed by China to ${of}.`, value: round(b.lending.total), unit: 'US$', unitAliases: ['$', 'dollars'], period: `${b.lending.from}–${b.lending.to}`, places: [id, 'CHN'], source: sourceName('aiddata'), link: linkOf('aiddata', id), date: dateOf('aiddata') });
  if (d.money?.treasuries) {
    const t = d.money.treasuries;
    facts.push({ id: 'us-treasuries', statement: `US Treasury securities held in ${of}.`, value: round(t.value), unit: 'billion US$', unitAliases: ['billion dollars', '$ billion'], period: t.month, places: [id, 'USA'], source: sourceName('treasury'), link: linkOf('treasury', id), date: dateOf('treasury') });
  }
  if (d.tech?.models) facts.push({ id: 'ai-models', statement: `Notable AI models from organisations in ${of}.`, value: d.tech.models.value, unit: 'models', period: String(d.tech.models.year), places: [id], source: sourceName('epoch'), link: linkOf('epoch', id), date: dateOf('epoch') });
  if (!facts.length) return null;
  return {
    id: `dossier:${id}`, kind: 'dossier', subject: name, countries: [...countries],
    generated: `src/lib/ai/dossier-facts.ts from snapshot ${data().snapshot.id}`, sample: process.env.GT_DATA === 'sample' || undefined, facts,
  };
}
