import { beforeAll, describe, expect, it } from 'vitest';
import { KINDS } from '../../pipeline/sources/imported.ts';
import { OTHER_RECIPIENT, OTHER_SUPPLIER, annualTiv, parseSipriTiv } from '../../src/adapters/sipri.ts';
import { INDICATORS, isUnderHalf, type Loaded } from '../../src/data/indicators.ts';
import { formatValue } from '../../src/lib/format.ts';
import { textAt } from '../../src/lib/indicator.ts';
import { ranking } from '../../src/lib/stats.ts';
import { fiveYearsUnder } from '../../src/data/view-measures.ts';
import { groupOf, periodEnds, supplierMix, totalsBy, windowAll, windowPairs, worldTotal } from '../../src/lib/arms.ts';

// The arms views: five-year totals from SIPRI's Import/Export values download.
process.env.GT_DATA = 'sample';
type Views = typeof import('../../src/lib/views.ts');
type Routes = typeof import('../../src/lib/routes.ts');
let V: Views;
let R: Routes;
beforeAll(async () => {
  V = await import('../../src/lib/views.ts');
  R = await import('../../src/lib/routes.ts');
});

const REGISTER = `"Transfers of major weapons: Deals with deliveries or orders made for year range '2020' to '2025'"
"Information generated: 9 March 2026"

Recipient,Supplier,Year of order,,Number ordered,,Weapon designation,Weapon description,Number delivered,,Year(s) of delivery,status,Comments,SIPRI TIV per unit,SIPRI TIV for total order,SIPRI TIV of delivered weapons
India,France,2016,,36,,Rafale,FGA aircraft,36,,2020; 2021; 2022,,,90,3240,300
India,Russia,2018,,5,,S-400,SAM system,3,,2021; 2022,,,200,1000,600
India,France,2019,,2,,X,ship,1,,2025,,,10,20,10
`;

// SIPRI's "Import/Export values" download for Germany and China, 2015–2025 (preamble trimmed): one block per recipient.
const VALUES = `Volume of transfers of major arms
Figures are in millions of SIPRI trend-indicator values (TIVs).
Source: SIPRI Arms Transfers Database (c) SIPRI.
Data generated: 8 Nov 2026 6:09:00 PM

Supplier,2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2015-2025,Percentage,Sum total years,Percentage of total
Israel,9,18,,2,2,19,69,25,22,7,1300,1472,50%,1472,50%
United States,29,5,3,2,7,65,114,197,153,203,283,1061,36%,1061,36%
Sweden,7,29,,,,,,18,18,18,19,109,3.7%,109,3.7%
France,26,,,,13,,23,10,,,7,78,2.6%,78,2.6%
United Kingdom,,,,10,10,,10,10,10,,10,60,2.0%,60,2.0%
Canada,28,,,,,14,3,1,,,,46,1.5%,46,1.5%
Italy,,,,,7,7,7,7,,13,,41,1.4%,41,1.4%
Netherlands,6,,32,,,,,,,,,38,1.3%,38,1.3%
Switzerland,14,3,,,,,,1,,,14,31,1.0%,31,1.0%
Belgium,,,,,,,10,,,,,10,0.3%,10,0.3%
Poland,,,6,,,,,,,,,6,0.2%,6,0.2%
Croatia,,,3,,,,,,,,,3,0.1%,3,0.1%
Austria,,,,,,,,1,,,,1,0.0%,1,0.0%
Total exports to Germany,119,55,43,14,38,105,235,269,203,240,1632,2953,100%,2953,

Volume of transfers of major arms
Source: SIPRI Arms Transfers Database (c) SIPRI.

Supplier,2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2015-2025,Percentage,Sum total years,Percentage of total
Russia,726,742,1222,1906,1322,547,467,499,327,30,25,7811,74%,7811,74%
France,176,173,130,133,144,123,43,56,93,23,56,1150,11%,1150,11%
Ukraine,100,92,107,143,84,84,132,72,7,12,84,917,8.7%,917,8.7%
Germany,20,9,15,21,21,21,43,19,1,6,42,216,2.0%,216,2.0%
Switzerland,65,65,33,33,,,,,,,,195,1.8%,195,1.8%
United Kingdom,70,60,40,20,,,,,,,,190,1.8%,190,1.8%
Uzbekistan,34,68,,,,,,,,,,102,1.0%,102,1.0%
Total exports to China,1190,1209,1546,2254,1571,775,685,646,428,71,207,10581,100%,10581,
`;

describe('arms transfers', () => {
  it('reads SIPRI’s Import/Export values download and matches SIPRI’s own shares', () => {
    const kind = KINDS.sipri;
    const t = kind.convert!(VALUES);
    expect(kind.check!(t)).toBeGreaterThan(0);
    const { years, pairs } = parseSipriTiv(t);
    expect(years).toEqual([2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025]);
    // Actual delivery years, as SIPRI reports them: Israel delivered 1300 to Germany in 2025.
    expect(pairs.find((p) => p.from === 'ISR' && p.to === 'DEU' && p.year === 2025)!.tiv).toBe(1300);
    const w = windowPairs(pairs, 2025);
    const share = (from: string, to: string) => w.find((p) => p.from === from && p.to === to)!.amount / totalsBy(w, 'to')[to];
    expect(Math.round(share('ISR', 'DEU') * 100)).toBe(55); // SIPRI: 55% of Germany's imports, 2021–2025
    expect(Math.round(share('RUS', 'CHN') * 100)).toBe(66); // SIPRI: 66% of China's
  });

  it('refuses the trade register and the world totals the page gives with no recipient chosen', () => {
    const kind = KINDS.sipri;
    expect(() => kind.check!(kind.convert!(REGISTER))).toThrow(/every recipient/);
    const world = VALUES.split('\n').slice(0, 6).join('\n').replace(/^Supplier,/m, 'Exports by,') + '\nUnited States,1,2,3,4,5,6,7,8,9,10,11,66,39%,66,39%\n';
    expect(() => kind.check!(kind.convert!(world))).toThrow(/every recipient/);
  });

  it('keeps deliveries from suppliers that are not a country in the recipient’s total, never as a country', () => {
    // Germany gets 55.6 from Israel and 40 from the US, plus 4.4 from an unknown supplier and a non-state actor: Israel's
    // share is 55.6 of 100, not of 95.6. Unknown recipients and non-state recipients still count for no one.
    const table = 'Supplier,Recipient,2024,2025,Total\nIsrael,Germany,55.6,,55.6\nUnited States,Germany,40,,40\nunknown supplier(s),Germany,2.4,,2.4\n'
      + 'Hezbollah (Lebanon)*,Germany,2,,2\nBosnia-Herzegovina,Ukraine,,5.5,5.5\nUnited States,unknown recipient(s),9,,9\nRussia,RSF (Sudan)*,3,,3\n';
    const { pairs } = parseSipriTiv(table);
    const de = pairs.filter((p) => p.to === 'DEU');
    expect(de.reduce((t, p) => t + p.tiv, 0)).toBeCloseTo(100);
    expect(de.filter((p) => p.from === OTHER_SUPPLIER).reduce((t, p) => t + p.tiv, 0)).toBeCloseTo(4.4);
    expect(pairs.some((p) => p.from === 'BIH' && p.to === 'UKR')).toBe(true);
    expect(pairs.every((p) => p.to !== OTHER_SUPPLIER)).toBe(true);
    expect(pairs).toHaveLength(5);
    // The country views never show it as a supplier: exports by place leave it out, the supplier mix groups it as other.
    const w = windowPairs(pairs, 2025);
    expect(totalsBy(w, 'from')[OTHER_SUPPLIER]).toBeUndefined();
    // The "other" group holds Israel (55.6) and the suppliers that are not a country (4.4).
    expect(supplierMix(w, 'DEU').find((g) => g.group === 'other')!.share).toBeCloseTo(0.6);
  });

  it('adds up five-year periods that fit inside the data', () => {
    expect(periodEnds([2020, 2021, 2022, 2023, 2024, 2025])).toEqual([2024, 2025]);
    expect(periodEnds([2024, 2025])).toEqual([]);
    const { pairs } = parseSipriTiv(KINDS.sipri.convert!(VALUES));
    const w = windowPairs(pairs, 2025);
    expect(totalsBy(w, 'to').CHN).toBe(2037); // 2021–2025, as SIPRI's "Total exports to China" row
    expect(totalsBy(w, 'from').FRA).toBe(311); // 40 to Germany, 271 to China
  });

  it('splits an importer’s suppliers into the United States, China, Russia, Europe and others', () => {
    expect(groupOf('FRA')).toBe('europe');
    expect(groupOf('RUS')).toBe('RUS');
    expect(groupOf('TUR')).toBe('other');
    const mix = supplierMix([{ from: 'RUS', to: 'IND', amount: 3 }, { from: 'FRA', to: 'IND', amount: 1 }, { from: 'USA', to: 'PAK', amount: 5 }], 'IND');
    expect(mix.map((g) => g.group)).toEqual(['RUS', 'europe']);
    expect(mix[0].share).toBeCloseTo(0.75);
  });

  it('has exporters at /arms and importers at /arms/importers, as five-year totals', () => {
    expect(R.route('view:arms:armsexp5')!.path).toBe('/arms');
    expect(R.route('view:arms:armsimp5')!.path).toBe('/arms/importers');
    const p = V.viewPage('armsimp5');
    if (!p) return;
    expect(p.text.period!(p.year)).toBe(`${p.year - 4}–${p.year}`);
    const exp = V.viewPage('armsexp5')!;
    expect(exp.byYear[exp.year].world).toBeCloseTo(p.byYear[p.year].world!);
  });

  // SIPRI's cell has three readings: blank (no deliveries identified), a printed 0 (under 0.5), a number.
  const TABLE = 'Supplier,Recipient,2023,2024,2025,Total\n'
    + 'Jordan,Pakistan,3,10,,13\nNorth Macedonia,Ukraine,90,,,90\nCroatia,Ukraine,,96,,96\nSaudi Arabia,Yemen,3,,,3\n'
    + 'France,Germany,5,0,,5\nUnited States,Jordan,,,,\nUnited States,Pakistan,100,200,300,600\nFrance,NATO**,10,20,30,60\n';
  const exports = () => {
    const a = parseSipriTiv(TABLE);
    const { values, underHalf } = annualTiv(a, 'from');
    return { a, values, underHalf, loaded: { indicator: { ...INDICATORS.armsexp, underHalfBy: underHalf }, values, years: [2023, 2024, 2025] } as unknown as Loaded };
  };

  it('keeps a blank cell, a printed 0 and a number apart', () => {
    const { a } = exports();
    expect(a.pairs.some((p) => p.from === 'FRA' && p.to === 'DEU' && p.year === 2024)).toBe(false);
    expect(a.under).toEqual([{ year: 2024, from: 'FRA', to: 'DEU', tiv: 0 }]);
    expect(a.pairs.find((p) => p.from === 'JOR')).toEqual({ year: 2023, from: 'JOR', to: 'PAK', tiv: 3 });
    expect(a.other).toEqual([
      { year: 2023, from: 'FRA', to: OTHER_RECIPIENT, tiv: 10 }, { year: 2024, from: 'FRA', to: OTHER_RECIPIENT, tiv: 20 }, { year: 2025, from: 'FRA', to: OTHER_RECIPIENT, tiv: 30 },
    ]);
    expect(a.exporters).toContain('JOR');
    expect(a.importers).not.toContain(OTHER_RECIPIENT);
  });

  it('gives every exporter a value for 2025, 0 where SIPRI is blank: Jordan, North Macedonia, Croatia and Saudi Arabia export nothing in 2025', () => {
    const { values } = exports();
    for (const id of ['JOR', 'MKD', 'HRV', 'SAU']) expect(values[id][2025]).toBe(0);
    expect(values.JOR[2024]).toBe(10);
    expect(values.HRV[2024]).toBe(96);
    expect(values.FRA[2024]).toBe(20); // a printed 0 to Germany adds nothing to the 20 to NATO
  });

  it('ranks everyone on 2025 with no older figure carried forward, the printed 0 above the blanks', () => {
    const { loaded } = exports();
    const rows = ranking(loaded, 2025, 2);
    expect(rows.every((r) => r.year === 2025)).toBe(true);
    expect(rows.map((r) => r.id).slice(0, 2)).toEqual(['USA', 'FRA']);
    for (const id of ['JOR', 'MKD', 'HRV', 'SAU']) expect(rows.find((r) => r.id === id)!.value).toBe(0);
    expect(formatValue(0, INDICATORS.armsexp.format)).toBe('No deliveries identified');
    expect(formatValue(81, INDICATORS.armsexp.format)).toBe('81 million TIV');
  });

  it('ranks a printed 0 above a blank cell, and says "Under 0.5 million TIV" for it, with its value still 0', () => {
    const a = parseSipriTiv('Supplier,Recipient,2024,2025,Total\nJordan,Pakistan,3,0,3\nCroatia,Ukraine,4,,4\nUnited States,Pakistan,5,5,10\n');
    const { values, underHalf } = annualTiv(a, 'from');
    expect(values.JOR[2025]).toBe(0);
    expect(underHalf.JOR[2025]).toBe(1);
    expect(underHalf.HRV).toBeUndefined();
    const ind = { ...INDICATORS.armsexp, underHalfBy: underHalf };
    const rows = ranking({ indicator: ind, values, years: [2024, 2025] } as unknown as Loaded, 2025);
    expect(rows.map((r) => [r.id, r.rank])).toEqual([['USA', 1], ['JOR', 2], ['HRV', 3]]);
    expect(textAt(ind, 'JOR', 2025, 0)).toBe('Under 0.5 million TIV');
    expect(textAt(ind, 'HRV', 2025, 0)).toBe('No deliveries identified');
    expect(isUnderHalf(ind, 'JOR', 2024)).toBe(false);
  });

  it('lets no made-up 0.25 reach a value, a ranking, a text, the Explorer or Compare', async () => {
    const a = parseSipriTiv('Supplier,Recipient,2023,2024,2025,Total\nJordan,Pakistan,3,0,0,3\nCroatia,Ukraine,4,0,,4\nUnited States,Pakistan,5,5,5,15\n');
    for (const side of ['from', 'to'] as const) {
      const { values } = annualTiv(a, side);
      expect(Object.values(values).flatMap((ys) => Object.values(ys)).some((v) => v === 0.25)).toBe(false);
    }
    const { values, underHalf } = annualTiv(a, 'from');
    const ind = { ...INDICATORS.armsexp, underHalfBy: underHalf };
    const rows = ranking({ indicator: ind, values, years: [2023, 2024, 2025] } as unknown as Loaded, 2025);
    expect(JSON.stringify(rows)).not.toContain('0.25');
    for (const r of rows) expect(textAt(ind, r.id, r.year, r.value)).not.toMatch(/0\.25|0\.3/);
    // The sample snapshot's arms figures, through the Explorer's data and Compare's figures.
    const E = await import('../../src/lib/explorer.ts');
    const C = await import('../../src/lib/compare.ts');
    for (const id of ['armsexp', 'armsimp']) expect(JSON.stringify(E.explorerData(id))).not.toMatch(/(^|[^\d.])0\.25([^\d]|$)/);
    expect(JSON.stringify(C.compareData('USA'))).not.toMatch(/(^|[^\d.])0\.25([^\d]|$)/);
  });

  it('counts every row of the file in the world total and in each exporter’s total, so shares match SIPRI', () => {
    // France 15,074 of the world's 154,163 (SIPRI's fact sheet: 9.8%); 74 of France's went to NATO, which is not a country.
    const table = 'Supplier,Recipient,2025,Total\nFrance,Germany,15000,15000\nFrance,NATO**,74,74\nUnited States,Germany,130000,130000\n'
      + 'unknown supplier(s),Libya,6089,6089\nUnited States,unknown recipient(s),3000,3000\n';
    const a = parseSipriTiv(table);
    const w = windowAll(a, 2025);
    expect(worldTotal(a, 2025)).toBe(154_163);
    const fra = totalsBy(w, 'from').FRA;
    expect(fra).toBe(15_074);
    expect(formatValue(fra / worldTotal(a, 2025), { kind: 'share' })).toBe('9.8%');
    // Rankings, partner lists and colours still see countries only.
    expect(totalsBy(w, 'to')[OTHER_RECIPIENT]).toBeUndefined();
    expect(windowPairs(a.pairs, 2025).some((p) => p.to === OTHER_RECIPIENT)).toBe(false);
    expect(totalsBy(w, 'from')[OTHER_SUPPLIER]).toBeUndefined();
  });

  it('says the period the figures use on the panel, the cards, the table and the caption: the US on 2020–2024', async () => {
    const L = await import('../../src/lib/map/layers.ts');
    const { countryPanelHtml } = await import('../../src/scripts/map/panel.ts');
    const { experimental_AstroContainer: AstroContainer } = await import('astro/container');
    const IndicatorView = (await import('../../src/templates/IndicatorView.astro')).default;
    const exp = V.viewPage('armsexp5')!;
    const earlier = exp.years.at(-2)!; // 2024: the period 2020–2024
    const latest = exp.years.at(-1)!;
    const f = L.layerFile('arms-armsexp5');
    const panel = countryPanelHtml(f, f.data.findIndex((d) => d.year === earlier), 'USA');
    const period = `${earlier - 4}–${earlier}`;
    const other = `${latest - 4}–${latest}`;
    // The heading, the partner list and the other-measures card all name 2020–2024, and none names 2021–2025.
    const kicker = panel.match(/<span class="gt-kicker">([^<]*)<\/span>/)![1];
    expect(kicker).toContain(period);
    expect(panel).toContain(`Main recipients, ${period}`);
    expect(panel).toMatch(new RegExp(`Arms imports[\\s\\S]*?${period}, `));
    // (The trend names every period it draws, so it is left out of this check.)
    expect(panel.replace(/<div class="gt-pblock"><div class="gt-pblock__head">[\s\S]*?<\/p><\/div>/, '')).not.toContain(other);
    // The card's figure is the US's imports in that period, not the default one.
    const imp = V.viewPage('armsimp5')!;
    const usImports = (end: number) => imp.byYear[end].rows.find((r) => r.id === 'USA')!.value;
    expect(usImports(earlier)).not.toBe(usImports(latest));
    expect(panel).toContain(V.valueText(imp, usImports(earlier)));
    // The table and its caption: one for each period, the earlier one with its own period in the caption and the heading.
    const html = await (await AstroContainer.create({ astroConfig: { site: 'https://geopolitics.tools' } as never })).renderToString(IndicatorView, { props: { id: 'armsexp5' } });
    const block = html.split('<div class="gt-mvyear"').find((b) => b.includes(`data-for-year="${earlier}"`) && b.includes('<caption'))!;
    expect(block).toContain(`${period}`);
    expect(block).toMatch(new RegExp(`<caption class="gt-caption">Every country and territory with a figure for ${period}, with ${earlier - 9}–${earlier - 5} for comparison`));
    expect(block).not.toContain(`for ${other}`);
    const lastBlock = html.split('<div class="gt-mvyear"').find((b) => b.includes(`data-for-year="${latest}"`) && b.includes('<caption'))!;
    expect(lastBlock).toContain(`figure for ${other}, with ${latest - 9}–${latest - 5} for comparison`);
  });

  it('says what the views do with parties that are not countries, not that they are left out', () => {
    const exp = V.viewPage('armsexp5')!;
    expect(exp.text.caveat).toContain('count in the totals and the world figure but are not shown as countries');
    expect(exp.text.caveat).not.toMatch(/left out/);
  });

  it('links the annual ranking to the five-year totals, row by row, and names who the median is of', async () => {
    const { experimental_AstroContainer: AstroContainer } = await import('astro/container');
    const IndicatorPage = (await import('../../src/templates/IndicatorPage.astro')).default;
    const c = await AstroContainer.create({ astroConfig: { site: 'https://geopolitics.tools' } as never });
    const html = await c.renderToString(IndicatorPage, { props: { id: 'armsexp' } });
    expect(html).toContain('Compare five-year totals');
    expect(html).toMatch(/<a href="\/arms">Compare five-year totals<\/a>/);
    expect(html).toMatch(/<a class="gt-caption" href="\/arms\?country=united-states"[^>]*>Five-year totals<\/a>/);
    expect(html).toContain('The median of countries SIPRI lists as suppliers and the five highest');
    expect(html).not.toContain('median of reporting countries');
    const imp = await c.renderToString(IndicatorPage, { props: { id: 'armsimp' } });
    expect(imp).toMatch(/<a href="\/arms\/importers">Compare five-year totals<\/a>/);
  });

  it('writes "million TIV" in the column headings and totals, not "TIV m" in the cells, and gives the TIV line on every arms page', async () => {
    const { experimental_AstroContainer: AstroContainer } = await import('astro/container');
    const c = await AstroContainer.create({ astroConfig: { site: 'https://geopolitics.tools' } as never });
    const { TIV_LINE } = await import('../../src/i18n/arms.en.ts');
    const E = await import('../../src/lib/explorer.ts');
    const R = await import('../../src/lib/explorer/render.ts');
    const IndicatorView = (await import('../../src/templates/IndicatorView.astro')).default;
    const IndicatorPage = (await import('../../src/templates/IndicatorPage.astro')).default;
    const exp = V.viewPage('armsexp5')!;
    const map = await c.renderToString(IndicatorView, { props: { id: 'armsexp5' } });
    expect(map).toContain(TIV_LINE);
    expect(map).toMatch(/Deliveries totalled [\d,]+ million TIV between \d{4} and \d{4}\./);
    expect(map).not.toMatch(/TIV m\b/);
    expect(map).not.toContain('major arms worth');
    expect(map).toMatch(/<button type="button">\d{4}–\d{4} deliveries<small class="gt-th__unit"> · million TIV<\/small>/);
    // A table cell is the number alone.
    const top = exp.byYear[exp.year].rows[0];
    expect(map).toContain(`data-v="${top.value}">${V.cellText(exp, top.value)}`);
    expect(V.cellText(exp, top.value)).not.toContain('TIV');
    const page = await c.renderToString(IndicatorPage, { props: { id: 'armsexp' } });
    expect(page).toContain(TIV_LINE);
    expect(page).toMatch(/Arms exports<small class="gt-th__unit"> · million TIV<\/small>/);
    expect(page).not.toMatch(/TIV m\b/);
    // The Explorer: the line under the table with its arms measures, the unit under the column, the cells bare.
    const meta = E.explorerMeta();
    const data = Object.fromEntries(['gdp', 'armsexp'].map((id) => [id, E.explorerData(id)]));
    const html = R.tableHtml({ view: 'table', m: ['gdp', 'armsexp'], sort: 'armsexp', dir: 'desc', bloc: '', year: null, find: '', c: [], index: null, log: null, x: '', y: '', size: '', pin: [] }, meta, data);
    expect(html).toContain(TIV_LINE);
    expect(html).toContain('million TIV');
    expect(html).not.toMatch(/TIV m\b/);
    expect(html).not.toMatch(/\d million TIV<\/td>/);
  });

  it('names SIPRI’s database with a link, the delivery period, the edition and the day the file was imported', async () => {
    const { experimental_AstroContainer: AstroContainer } = await import('astro/container');
    const c = await AstroContainer.create({ astroConfig: { site: 'https://geopolitics.tools' } as never });
    const IndicatorView = (await import('../../src/templates/IndicatorView.astro')).default;
    const IndicatorPage = (await import('../../src/templates/IndicatorPage.astro')).default;
    const lines = (h: string) => [...h.matchAll(/<p class="gt-source">([\s\S]*?)<\/p>/g)].map((m) => m[1]);
    const text = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const map = lines(await c.renderToString(IndicatorView, { props: { id: 'armsexp5' } }));
    const page = lines(await c.renderToString(IndicatorPage, { props: { id: 'armsexp' } }));
    expect(map.length).toBeGreaterThan(2);
    for (const l of [...map, ...page]) {
      expect(l).toContain('<a href="https://www.sipri.org/databases/armstransfers" rel="noopener">SIPRI Arms Transfers Database</a>');
      expect(text(l)).toContain('Source: Information from the Stockholm International Peace Research Institute (SIPRI), SIPRI Arms Transfers Database');
      expect(text(l)).toContain('March 2026 edition. Earlier years may be revised.');
      expect(text(l)).toMatch(/Imported \d{1,2} \w{3} \d{4}/);
      expect(text(l)).not.toContain('Updated');
    }
    // The map's first line follows the period control; the ranking's is for the year.
    expect(text(map[0])).toContain('2021–2025 deliveries');
    expect(text(page[0])).toMatch(/\d{4} deliveries/);
  });

  it('has a visible "Back to the world" button in the open country panel', async () => {
    const L = await import('../../src/lib/map/layers.ts');
    const { countryPanelHtml } = await import('../../src/scripts/map/panel.ts');
    const f = L.layerFile('arms-armsexp5');
    const html = countryPanelHtml(f, f.data.length - 1, 'USA');
    expect(html).toMatch(/<button class="gt-btn gt-btn--quiet" type="button" data-panel-close>Back to the world<\/button>/);
    expect(countryPanelHtml(f, f.data.length - 1, 'USA', true)).toContain('data-panel-close>Back to the world</button>');
  });

  it('keeps "No identified deliveries" apart from "not listed" in the legends, annual and five-year', async () => {
    const L = await import('../../src/lib/map/layers.ts');
    const { legendHtml } = await import('../../src/scripts/map/legend.ts');
    const { experimental_AstroContainer: AstroContainer } = await import('astro/container');
    const IndicatorPage = (await import('../../src/templates/IndicatorPage.astro')).default;
    const f = L.layerFile('arms-armsexp5');
    expect(f.missing.zero).toBe('No identified deliveries');
    expect(f.missing.none).not.toBe(f.missing.zero);
    // A country SIPRI lists as a supplier with nothing delivered in the period is on the map with a 0 in words.
    const imp = L.layerFile('arms-armsimp5');
    const entries = [f, imp].flatMap((x) => x.data.flatMap((d) => Object.values(d.v).map((e) => e[1])));
    expect(entries).toContain('No deliveries identified');
    expect(legendHtml(f, f.data.length - 1)).toContain('gt-sw--zero');
    const c = await AstroContainer.create({ astroConfig: { site: 'https://geopolitics.tools' } as never });
    const page = await c.renderToString(IndicatorPage, { props: { id: 'armsexp' } });
    expect(page).toContain('gt-sw gt-sw--zero');
    expect(page).toContain('No identified deliveries');
    // The annual legend is the year's, the five-year one the period's.
    expect(page).toMatch(/Arms exports, \d{4}/);
    expect(f.data.at(-1)!.legend).toMatch(/\d{4}–\d{4}/);
  });

  it('marks a five-year total of 0 as under 0.5 when any year in it was a printed 0', () => {
    // Jordan: printed 0 in 2022, blank otherwise → under 0.5 over 2021–2025. Croatia: blank throughout → none. Pakistan: a delivery too.
    const table = 'Supplier,Recipient,2020,2021,2022,2023,2024,2025,Total\nJordan,Pakistan,,,0,,,,0\nCroatia,Ukraine,,,,,,,\n'
      + 'United States,Pakistan,5,5,5,5,5,5,30\nFrance,Ukraine,,,0,,,3,3\n';
    const raw = { text: () => table } as never;
    const under = fiveYearsUnder('from')(raw);
    expect(under.JOR).toEqual({ 2024: 1, 2025: 1 }); // both periods that contain 2022
    expect(under.HRV).toBeUndefined();
    expect(under.FRA).toEqual({ 2024: 1 }); // 2021–2025 has a real delivery (3) beside the printed 0, so only the earlier period is "under"
    expect(under.USA).toBeUndefined();
    // On the page: the map's entry and the table cell say so, with the value still 0.
    const ind = { ...INDICATORS.armsexp, underHalfBy: under };
    expect(isUnderHalf(ind, 'JOR', 2025)).toBe(true);
  });

  it('reads "Under 0.5 million TIV" for such a period on the map and in the table, and "No deliveries identified" otherwise', () => {
    const exp = V.viewPage('armsexp5')!;
    const ind = exp.loaded.indicator;
    ind.underHalfBy = { ...ind.underHalfBy, JOR: { [exp.year]: 1 } };
    exp.loaded.values.JOR = { ...exp.loaded.values.JOR, [exp.year]: 0 };
    try {
      expect(V.valueText(exp, 0, 'JOR', exp.year)).toBe('Under 0.5 million TIV');
      expect(V.valueText(exp, 0, 'HRV', exp.year)).toBe('No deliveries identified');
      expect(V.cellText(exp, 0, 'JOR', exp.year)).toBe('Under 0.5 million TIV');
    } finally {
      delete ind.underHalfBy!.JOR;
    }
  });
});
