import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { arc, equalEarth, fromMap, mapLatOfY, toMap, WORLD_BOUNDS, X_MAX } from '../../src/lib/map/projection.ts';
import { parseMinerals } from '../../src/adapters/minerals.ts';
import { concentration, excludesNote, shareClass, shareLabel } from '../../src/lib/minerals.ts';
import { formatShare } from '../../src/lib/format.ts';
import { nearestYear, readState, writeState, type StateContext } from '../../src/scripts/map/state.ts';
import { countryPanelHtml, previousHtml, tooltipHtml } from '../../src/scripts/map/panel.ts';
import { placeBox } from '../../src/scripts/map/place-box.ts';
import type { LayerFile } from '../../src/lib/map/types.ts';
import { byYear } from '../../src/lib/map/by-year.ts';
import { MINERALS_VIEW, PRIMARY_VIEW } from '../../src/i18n/map.en.ts';
import { NUCLEAR_TEXT } from '../../src/i18n/nuclear.en.ts';

// The page engine reads the sample files here (the prototype's fixtures), never a live snapshot.
process.env.GT_DATA = 'sample';
const LIVE = new URL('../fixtures/live/', import.meta.url).pathname;

describe('projection', () => {
  it('puts Equal Earth on a Web Mercator map without stretching it', () => {
    expect(equalEarth(0, 0)).toEqual([0, 0]);
    expect(toMap(180, 0)[0]).toBeCloseTo(180, 9);
    // Equal Earth's width-to-height ratio is about 2.05:1; the map keeps it.
    const top = equalEarth(0, 90)[1];
    expect((2 * X_MAX) / (2 * top)).toBeCloseTo(2.05, 1);
    for (const [lon, lat] of [[10, 50], [-70, -33], [151, -34], [37.6, 55.8]]) {
      const [x, y] = equalEarth(lon, lat);
      const m = toMap(lon, lat);
      expect(mapLatOfY(y)).toBeCloseTo(m[1], 9);
      const back = fromMap(...m);
      expect(back[0]).toBeCloseTo(x, 9);
      expect(back[1]).toBeCloseTo(y, 9);
    }
  });

  it('frames the world from 58°S to 84°N, inside what Web Mercator can draw', () => {
    const [[w, s], [e, n]] = WORLD_BOUNDS;
    expect([w, e]).toEqual([-180, 180]);
    expect(s).toBeCloseTo(toMap(0, -58)[1], 9);
    expect(n).toBeCloseTo(toMap(0, 84)[1], 9);
    expect(Math.abs(s)).toBeLessThan(85.05);
    expect(n).toBeLessThan(85.05);
  });

  it('draws a flow as a curve from one place to the other, bent to one side', () => {
    const a = arc([-74, 40.7], [2.35, 48.9]);
    expect(a).toHaveLength(33);
    expect(a[0][0]).toBeCloseTo(toMap(-74, 40.7)[0], 6);
    expect(a.at(-1)![1]).toBeCloseTo(toMap(2.35, 48.9)[1], 6);
    // The reverse flow bends the other way, so the two never overlap.
    const b = arc([2.35, 48.9], [-74, 40.7]);
    expect(Math.sign(a[16][1] - (a[0][1] + a[32][1]) / 2)).not.toBe(Math.sign(b[16][1] - (b[0][1] + b[32][1]) / 2));
  });
});

describe('basemap', () => {
  type B = typeof import('../../src/lib/map/basemap.ts');
  let B: B;
  beforeAll(async () => { B = await import('../../src/lib/map/basemap.ts'); });

  it('gives each Natural Earth shape its place, following the territories policy', () => {
    const { countries } = B.basemap();
    const by = (code: string) => countries.features.find((f) => f.properties.code === code)?.properties.id;
    expect(by('AUS')).toBe('AUS');
    // Somaliland and Northern Cyprus shade with the figures sources report for Somalia and Cyprus.
    expect(by('SOL')).toBe('SOM');
    expect(by('CYN')).toBe('CYP');
    // The Siachen Glacier maps to no place and keeps its name for the tooltip.
    expect(countries.features.find((f) => f.properties.code === 'KAS')?.properties).toEqual({ id: null, code: 'KAS', name: 'Siachen Glacier' });
    // Western Sahara is its own shape; Antarctica is left out.
    expect(by('SAH')).toBe('ESH');
    expect(countries.features.some((f) => f.properties.code === 'ATA')).toBe(false);
    for (const f of countries.features) for (const poly of f.geometry.coordinates) for (const [lng, lat] of poly[0]) {
      expect(Math.abs(lng)).toBeLessThanOrEqual(180);
      expect(Math.abs(lat)).toBeLessThan(85.06);
    }
  });

  it('keeps the smallest places, simplified away otherwise, and marks those too small to see for a ring', () => {
    // Monaco and Tuvalu would vanish at the basemap's tolerance: they keep their outlines, so the Atlas can select them
    // (country pages link their locator to it).
    for (const id of ['MCO', 'TUV', 'NRU', 'SMR', 'DEU', 'JPN']) expect(B.onBasemap(id)).toBe(true);
    const tiny = (id: string) => B.basemap().countries.features.filter((f) => f.properties.id === id).every((f) => f.properties.tiny);
    for (const id of ['MCO', 'TUV', 'NRU', 'SMR']) expect(tiny(id)).toBe(true);
    // Tiny is the whole place: Australia's small territories share its id, and Australia is not tiny.
    for (const id of ['DEU', 'JPN', 'AUS']) expect(B.basemap().countries.features.some((f) => f.properties.id === id && f.properties.tiny)).toBe(false);
  });

  it('frames every place inside the world, the United States and the places across 180° with their main land', () => {
    const { countries } = B.basemap();
    const [[wx0, wy0], [wx1, wy1]] = WORLD_BOUNDS;
    const inside = (p: number[]) => p[0] >= wx0 && p[0] <= wx1 && p[1] >= wy0 && p[1] <= wy1;
    for (const id of new Set(countries.features.map((f) => f.properties.id as string))) {
      const box = placeBox(countries, id);
      expect(box, id).not.toBeNull();
      expect(box!.every(inside), id).toBe(true);
    }
    // The frame holds the place's main land: the lower 48 and Alaska; Russia west of 180°; Fiji's Viti Levu; the
    // North Island of New Zealand.
    const holds = (id: string, lon: number, lat: number) => {
      const [[x0, y0], [x1, y1]] = placeBox(countries, id)!;
      const [x, y] = toMap(lon, lat);
      return x >= x0 && x <= x1 && y >= y0 && y <= y1;
    };
    expect(holds('USA', -77, 39) && holds('USA', -122, 37) && holds('USA', -150, 61)).toBe(true);
    expect(holds('RUS', 37.6, 55.8) && holds('RUS', 135, 48.5)).toBe(true);
    expect(holds('FJI', 178.4, -18.1)).toBe(true);
    expect(holds('NZL', 174.8, -41.3)).toBe(true);
    expect(placeBox(countries, 'XXX')).toBeNull();
  });

  it('draws disputed land boundaries as lines, and no coastlines among them', () => {
    const { disputed } = B.basemap();
    const names = disputed.features.map((f) => f.properties.name);
    expect(names).toContain('Crimea');
    expect(names.length).toBeGreaterThan(15);
    // The Kurils are islands: their boundary is at sea, so there is no land line to dash.
    expect(names.some((n) => /kuril/i.test(n))).toBe(false);
  });

  it('anchors flows at the centre of each place’s largest shape', () => {
    const at = B.anchors();
    const [x, y] = at.AUS;
    const [ax, ay] = equalEarth(134, -25);
    expect(Math.hypot(x - ax, y - ay)).toBeLessThan(0.1);
  });
});

describe('blocs', () => {
  it('lists members by internal place id, all known', async () => {
    const { blocs, BLOC_ORDER } = await import('../../src/lib/blocs.ts');
    const b = blocs();
    expect([...b.keys()].sort()).toEqual([...BLOC_ORDER].sort());
    expect(b.get('unsc-p5')!.sort()).toEqual(['CHN', 'FRA', 'GBR', 'RUS', 'USA']);
    expect(b.get('g7')).toHaveLength(7);
    expect(b.get('nato')).toContain('SWE');
  });
});

describe('USGS minerals, real format (MCS 2026)', () => {
  const ms = parseMinerals(readFileSync(`${LIVE}usgs-minerals/MCS2026_Commodities_Data.csv`, 'utf8'));
  const li = ms.find((m) => m.id === 'lithium')!;

  it('reads both years, the world totals and the estimate flags', () => {
    expect(li.years).toEqual([2024, 2025]);
    expect(li.byYear[2025].estimated).toBe(true);
    expect(li.byYear[2025].world).toBe(290000);
    const au = li.byYear[2025].producers.find((p) => p.place === 'AUS')!;
    expect(au.value).toBe(92000);
    expect(au.estimated).toBe(true);
  });

  it('keeps the US as withheld, out of the shares, and measures concentration on the rest', () => {
    const us = li.byYear[2025].producers.find((p) => p.place === 'USA')!;
    expect(us.withheld).toBe(true);
    expect(us.share).toBeNull();
    expect(Math.round(li.byYear[2025].hhi)).toBe(2024);
    expect(concentration(li.byYear[2025].hhi)).toBe('high');
  });
  // Checked against the chapters of Mineral Commodity Summaries 2026 (phase 5a): the eight minerals, their leading
  // producers, world totals, what the tonnage counts, and the rows the shares must handle.
  const by = (id: string) => ms.find((m) => m.id === id)!;
  const p = (id: string, place: string, year = 2025) => by(id).byYear[year].producers.find((x) => x.place === place);

  it('reads all eight minerals, in the site order', () => {
    expect(ms.map((m) => m.id)).toEqual(['lithium', 'cobalt', 'rare-earths', 'gallium', 'graphite', 'nickel', 'palladium', 'tungsten']);
    for (const m of ms) expect(m.years).toEqual([2024, 2025]);
  });

  it('has the leading producers and world totals USGS publishes', () => {
    const top = Object.fromEntries(ms.map((m) => [m.id, [m.byYear[2025].producers[0].place, m.byYear[2025].producers[0].value, m.byYear[2025].world]]));
    expect(top).toEqual({
      lithium: ['AUS', 92000, 290000], cobalt: ['COD', 230000, 310000], 'rare-earths': ['CHN', 270000, 390000], gallium: ['CHN', 900000, 900000],
      graphite: ['CHN', 1400000, 1800000], nickel: ['IDN', 2600000, 3900000], palladium: ['RUS', 84000, 190000], tungsten: ['CHN', 67000, 85000],
    });
    expect(p('cobalt', 'COD', 2024)?.value).toBe(226000);
    expect(p('palladium', 'ZAF', 2024)?.value).toBe(82600);
    expect(by('rare-earths').byYear[2024].world).toBe(380000);
  });

  it('shares everything of USGS’s rounded world total, and keeps its "Other countries" row apart', () => {
    expect(by('cobalt').byYear[2025].other.value).toBe(9100);
    expect(by('cobalt').byYear[2025].shareBasis).toBe('world');
    // 230,000 of the rounded 310,000, not of the parts added up (314,600).
    expect(p('cobalt', 'COD')!.share).toBeCloseTo(230000 / 310000, 6);
    // Palladium 2025: Russia's 84,000 kg of the rounded 190,000 is 44%, not 43% (of the parts, 194,100).
    expect(p('palladium', 'RUS')!.share).toBeCloseTo(84000 / 190000, 6);
    expect(Math.round(p('palladium', 'RUS')!.share! * 100)).toBe(44);
    // Shares can pass 100% in total, because the world total is rounded; no single share is a country's all.
    // No "Other countries" row of USGS's for graphite: nothing is filled in for it.
    expect(by('graphite').byYear[2025].other.value).toBeNull();
    // Lithium's and gallium's are 0.
    expect(by('lithium').byYear[2025].other.value).toBe(0);
    expect(by('gallium').byYear[2025].other.value).toBe(0);
    expect(by('gallium').byYear[2025].other.note).toMatch(/production capacity/);
  });

  it('words the year-on-year change from USGS’s two world totals, with one rounding rule everywhere', async () => {
    const { MINERALS_VIEW } = await import('../../src/i18n/map.en.ts');
    expect(MINERALS_VIEW.changeSentence(true, formatShare(0.306), true, 2024, 'US')).toBe('Estimated output was 31% higher than in 2024, using revised 2024 figures; both years exclude US output.');
    expect(MINERALS_VIEW.changeSentence(false, formatShare(0.026), false, 2024, null)).toBe('Output was 2.6% lower than in 2024, using revised 2024 figures.');
    // The panel and the table both use the site's share formatter: whole from 10%, one decimal under.
    expect([0.026, 0.03, 0.306].map((x) => formatShare(x))).toEqual(['2.6%', '3%', '31%']);
  });

  it('works the concentration index on the listed producers only, and words its bands as adapted', async () => {
    const { MINERALS_VIEW } = await import('../../src/i18n/map.en.ts');
    for (const m of ms) for (const y of m.years) {
      const Y = m.byYear[y];
      expect(Y.hhi).toBe(Math.round(Y.producers.reduce((s, x) => s + (x.share ? (x.share * 100) ** 2 : 0), 0)));
    }
    expect(MINERALS_VIEW.concentration).toBe('How much output comes from a few countries');
    expect(MINERALS_VIEW.concNote('1,000')).toContain('bands adapted from the US merger guidelines');
    expect(MINERALS_VIEW.concNote('1,000')).not.toContain('2023');
    expect(MINERALS_VIEW.concLeftOut).toBe('Withheld figures and USGS’s “Other countries” group are not counted, so the index may slightly understate or overstate concentration.');
  });

  it('calls gallium primary, low-purity gallium recovered during ore processing, not mined', async () => {
    const { PRIMARY_GALLIUM, PRIMARY_VIEW } = await import('../../src/i18n/map.en.ts');
    expect(PRIMARY_GALLIUM).toBe('Low-purity gallium recovered during ore processing');
    expect(PRIMARY_VIEW.scope('gallium')).toContain(PRIMARY_GALLIUM.toLowerCase());
    expect(PRIMARY_VIEW.caveat).toContain('not mined');
    expect(by('gallium').measure).toBe('primary');
    const { HUB_TEXT } = await import('../../src/i18n/hubs.en.ts');
    expect(HUB_TEXT.mineralsSub(2025)).toBe('Share of world mine output and primary gallium production, 2025');
  });

  it('links each mineral to its USGS chapter and its edition’s data release', async () => {
    const { chapterUrl, dataReleaseUrl } = await import('../../src/lib/minerals.ts');
    expect(chapterUrl('lithium', 2026)).toBe('https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-lithium.pdf');
    expect(chapterUrl('palladium', 2026)).toBe('https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-platinum-group.pdf');
    expect(chapterUrl('rare-earths', 2026)).toBe('https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-rare-earths.pdf');
    expect(dataReleaseUrl(2026)).toBe('https://www.usgs.gov/data/mineral-commodity-summaries-2026-data-release');
  });

  it('matches every producer row of the latest year to a place (Zimbabwe’s lithium included), or lists it as no country', () => {
    const NOT_COUNTRIES: string[] = [];
    for (const m of ms) for (const x of m.byYear[m.year].producers) expect(x.place ?? (NOT_COUNTRIES.includes(x.label) ? 'listed' : null), `${m.id}: ${x.label}`).not.toBeNull();
    expect(p('lithium', 'ZWE')!.value).toBeGreaterThan(0);
  });

  it('words the country page’s minerals heading as a share of world production, not as supply', async () => {
    const { COUNTRY_TEXT } = await import('../../src/i18n/pages.en.ts');
    expect(COUNTRY_TEXT.mineralsHeading(10)).toBe('Where it accounts for at least 10% of world production');
    const { MINERALS_VIEW } = await import('../../src/i18n/map.en.ts');
    expect(MINERALS_VIEW.caveat).toBe('USGS reports where minerals are mined, not who refines or buys them.');
    expect(Object.keys(MINERALS_VIEW)).not.toContain('follow');
  });

  it('reads USGS’s "—" as 0, not a gap: tungsten’s Kazakhstan was 0 in 2024 and is a new producer in 2025; graphite is natural graphite only', async () => {
    const kaz = p('tungsten', 'KAZ')!;
    expect(kaz.value).toBe(2400);
    expect(kaz.prevValue).toBe(0);
    const { MINERALS_VIEW, MINERAL_SCOPE_NOTES } = await import('../../src/i18n/map.en.ts');
    expect(MINERALS_VIEW.newProducer).toBe('new producer');
    expect(MINERAL_SCOPE_NOTES.graphite).toBe('Natural graphite, mined. Synthetic graphite, made from petroleum coke, is not included.');
  });

  it('names the minerals page’s share column by the data year, and the set as selected minerals', async () => {
    const { MINERALS_VIEW, MINERAL_SET } = await import('../../src/i18n/map.en.ts');
    expect(MINERALS_VIEW.shareOfYear(2025)).toBe('2025 share');
    expect(MINERAL_SET).toBe('Eight selected minerals and mineral groups from the EU and US critical lists');
    const { HUB_TEXT } = await import('../../src/i18n/hubs.en.ts');
    expect(HUB_TEXT.mineralsExplorer).toBe('Compare other measures in Explorer');
    expect(HUB_TEXT.mineralsReliance).toBe('See import reliance for covered products');
  });

  it('keeps USGS’s 2024 estimate marks: gallium Japan and Russia, graphite Russia, nickel China (and not Indonesia’s unmarked nickel)', () => {
    expect(p('gallium', 'JPN', 2024)!.estimated).toBe(true);
    expect(p('gallium', 'RUS', 2024)!.estimated).toBe(true);
    expect(p('graphite', 'RUS', 2024)!.estimated).toBe(true);
    expect(p('nickel', 'CHN', 2024)!.estimated).toBe(true);
    expect(p('nickel', 'IDN', 2024)!.estimated).toBe(false);
    // The year's own flag is the world row's: 2024 is not an estimate for these, 2025 is.
    expect(by('nickel').byYear[2024].estimated).toBe(false);
    expect(by('nickel').byYear[2025].estimated).toBe(true);
  });

  it('says what the world total leaves out from USGS’s own note, for any mineral that has one', () => {
    expect(excludesNote(by('lithium').byYear[2025])).toBe('USGS excludes US output');
    expect(excludesNote(by('cobalt').byYear[2025])).toBeNull();
    expect(excludesNote({ ...by('cobalt').byYear[2025], worldNote: 'Excludes Canadian production.' })).toBe('USGS excludes Canadian output');
    expect(by('lithium').byYear[2025].producers.some((x) => x.withheld && x.place === 'USA')).toBe(true);
  });

  it('never shows a producer as all of the output while others produce: gallium China 2025 is ">99%"', () => {
    const chn = p('gallium', 'CHN')!;
    expect(chn.share! * 100).toBeGreaterThanOrEqual(99.5);
    expect(chn.capped).toBe(true);
    expect(shareLabel(chn)).toBe('>99%');
    expect(shareLabel({ share: 0.6, capped: false })).toBe('60%');
    // Every other producer keeps its figure; nobody else is capped, and "Other countries" is no producer.
    for (const m of ms) for (const y of m.years) for (const x of m.byYear[y].producers) if (x.capped) expect(x.share!).toBeGreaterThanOrEqual(0.995);
    expect(ms.every((m) => m.byYear[m.year].producers.every((x) => x.label !== 'Other countries'))).toBe(true);
  });

  it('leaves out countries USGS lists with zero production (—)', () => {
    expect(p('gallium', 'USA')).toBeUndefined();
    expect(p('tungsten', 'USA')).toBeUndefined();
    expect(p('tungsten', 'KAZ', 2024)).toBeUndefined();
    expect(p('tungsten', 'KAZ')?.value).toBe(2400);
    for (const id of ['CAN', 'GRL', 'ZAF', 'TZA']) expect(p('rare-earths', id)).toBeUndefined();
    for (const m of ms) for (const y of m.years) for (const x of m.byYear[y].producers) expect(x.withheld || x.small || (x.value ?? 0) > 0).toBe(true);
  });

  it('says what is measured and what the tonnage counts', () => {
    expect(ms.filter((m) => m.measure === 'primary').map((m) => m.id)).toEqual(['gallium']);
    expect(Object.fromEntries(ms.map((m) => [m.id, m.basis]))).toEqual({
      lithium: 'lithium content', cobalt: 'cobalt content', 'rare-earths': 'rare-earth oxide equivalent', gallium: 'gallium content',
      graphite: null, nickel: 'nickel content', palladium: 'palladium content', tungsten: 'tungsten content',
    });
    expect(by('nickel').revisions).toBe('Production in 2024 for Canada was revised significantly based on a Government report.');
    expect(by('gallium').revisions).toBeNull();
  });

  it('writes the table’s units with what they count, and keeps China’s rare-earth quota note with China', async () => {
    const { MINERALS_VIEW } = await import('../../src/i18n/map.en.ts');
    expect(MINERALS_VIEW.caption('Kilograms', 'palladium content', false, '', null)).toBe('Kilograms of palladium contained in mine production, as USGS reports it.');
    expect(MINERALS_VIEW.caption('Tonnes', 'rare-earth oxide equivalent', false, '', null)).toBe('Tonnes of mine production, in rare-earth oxide equivalent, as USGS reports it.');
    expect(MINERALS_VIEW.caption('Tonnes', null, false, '', null)).toBe('Tonnes of mine production, as USGS reports it.');
    expect(p('rare-earths', 'CHN', 2024)!.note).toBe('Production quota; does not include undocumented production.');
  });

  it('keeps the notes on single figures, without the estimate marker', () => {
    expect(p('rare-earths', 'CHN', 2024)?.note).toBe('Production quota; does not include undocumented production.');
    expect(p('rare-earths', 'MMR')?.note).toBe('Estimated based on reported import data for China. Source: Trade Data Monitor Inc.');
    expect(p('cobalt', 'COD')?.note).toBeNull();
    expect(li.byYear[2025].worldNote).toBe('Excludes U.S. production.');
  });
});

describe('share classes and words', () => {
  it('bins shares as the legend says', () => {
    expect([0.005, 0.01, 0.049, 0.05, 0.2, 0.25, 0.6].map(shareClass)).toEqual([1, 2, 2, 3, 4, 5, 5]);
    expect(formatShare(0.317)).toBe('32%');
    expect(formatShare(0.043)).toBe('4.3%');
    expect(formatShare(0.0004)).toBe('under 0.1%');
    // One rule for every share: whole from 10%, one decimal below (India's gas, 0.49498, is 49% everywhere).
    expect([0.49497831, 0.0995, 0.057, 0.004, -0.12].map((s) => formatShare(s))).toEqual(['49%', '10%', '5.7%', '0.4%', '−12%']);
    expect([0.997, 0.9996, 1, 1.04].map((s) => formatShare(s))).toEqual(['99.7%', '100%', '100%', '104%']);
    expect([999, 1000, 1800, 1801].map(concentration)).toEqual(['low', 'moderate', 'moderate', 'high']);
  });
});

describe('layer files', () => {
  let L: LayerFile;
  beforeAll(async () => {
    const { layerFile, mapLayers } = await import('../../src/lib/map/layers.ts');
    expect(mapLayers().map((l) => l.id)).toContain('minerals-lithium');
    L = layerFile('minerals-lithium');
  });

  it('holds every year, worded, with places in rank order and withheld places marked', () => {
    expect(L.years.length).toBe(L.data.length);
    expect(L.year).toBe(L.years.at(-1));
    const y = L.data.at(-1)!;
    expect(y.order[0]).toBe('AUS');
    expect(y.v.AUS[4]).toBe(1);
    expect(y.v.USA[0]).toBe(0);
    for (const id of y.order) expect(y.v[id][0]).toBeGreaterThanOrEqual(1);
    expect(y.blocs.brics).toMatch(/BRICS members mined/);
    expect(L.text.kicker).toContain('{year}');
    expect(L.slugs.AUS).toBe('australia');
  });

  it('builds the tooltip and the panel from the file alone, escaped', () => {
    const y = L.data.at(-1)!;
    const tip = tooltipHtml(L, y, 'AUS', '');
    expect(tip).toContain('Australia');
    expect(tip).toContain(y.v.AUS[1]);
    expect(tip).toContain(L.source);
    expect(tooltipHtml(L, y, 'USA', '')).toContain(L.text.withheld);
    expect(tooltipHtml(L, y, null, 'Siachen <Glacier>')).toContain('Siachen &lt;Glacier&gt;');
    const panel = countryPanelHtml(L, L.data.length - 1, 'AUS');
    expect(panel).toContain('data-show-row="AUS"');
    expect(panel).toContain(`<dt>Rank among producers listed</dt><dd>1 <small>of ${y.order.length}</small>`);
    // The trend over every year, the ranking with the place marked, and its other minerals.
    expect(panel).toContain('class="gt-spark"');
    expect(panel).toContain('<li data-selected="true">');
    expect(panel).toContain('href="/minerals/');
    expect(countryPanelHtml(L, 0, 'FRA')).not.toContain('data-show-row');
  });

  it('keeps a figure from the layer before (Atlas) with its own source, year and estimate tag', () => {
    const i = L.data.length - 1;
    const tagged = Object.keys(L.data[i].v).find((id) => L.data[i].v[id][3]) ?? 'AUS';
    const html = previousHtml(L, i, tagged, 'Lithium', '12% of world mine production, 2025', 'On the layer you had before');
    expect(html).toContain('<b>Lithium:</b> 12% of world mine production, 2025');
    // The credit's name links to USGS's page (src/lib/source-links.ts), the edition after it.
    expect(html).toContain('<p class="gt-source"><span><a href="https://www.usgs.gov/centers/national-minerals-information-center/mineral-commodity-summaries" rel="noopener">USGS Mineral Commodity Summaries</a> 2026</span></p>');
    if (L.data[i].v[tagged][3]) expect(html).toContain(L.tags[L.data[i].v[tagged][3] as keyof typeof L.tags]);
  });

  it('labels the year before with what it measures, and names whose page a link opens', () => {
    // A year whose figure is not an estimate (an estimate shows its tag in place of the year before).
    const i = L.data.findLastIndex((y, k) => k > 0 && y.v.AUS && !y.v.AUS[3] && L.data[k - 1].v.AUS);
    const panel = countryPanelHtml(L, i, 'AUS');
    const before = L.data[i - 1].year;
    expect(panel).toContain(`<dt>${L.text.shareLabel} in ${before}</dt>`);
    expect(panel).not.toContain(`<dt>${before}</dt>`);
    expect(panel).toContain('aria-label="Australia country page"');
  });
});

describe('view state in the URL', () => {
  const ctx: StateContext = { years: [2021, 2022, 2023, 2024, 2025], latest: 2025, slugs: { AUS: 'australia', CHL: 'chile' }, blocs: { brics: {}, g7: {} } };

  it('reads year, country and bloc, moving a year the source lacks to the nearest one', () => {
    expect(readState('?year=2023&country=chile&bloc=g7', ctx)).toEqual({ year: 2023, country: 'CHL', bloc: 'g7' });
    expect(readState('?year=2010', ctx)).toEqual({ year: 2021, askedYear: 2010 });
    expect(readState('?country=aus&bloc=nope', ctx)).toEqual({ country: 'AUS' });
    expect(nearestYear([2020, 2022], 2021)).toBe(2022);
  });

  it('writes only what differs from the plain view, keeping other parameters', () => {
    const u = new URL('https://geopolitics.tools/minerals/lithium?utm=x');
    expect(writeState(u, { year: 2025 }, ctx).search).toBe('?utm=x');
    expect(writeState(u, { year: 2023, country: 'AUS', bloc: 'brics' }, ctx).search).toBe('?utm=x&year=2023&country=australia&bloc=brics');
  });
});

describe('text that follows the year control', () => {
  it('writes each year’s text or paragraphs, leaving out years with none', () => {
    const json = byYear([2023, 2024, 2025], (y) => (y === 2023 ? null : y === 2024 ? 'Australia mines 37%' : ['One.', 'Two.']));
    expect(JSON.parse(json)).toEqual({ 2024: 'Australia mines 37%', 2025: ['One.', 'Two.'] });
    expect(byYear([2024], () => [])).toBe('{}');
  });
});

describe('per-year answers', () => {
  it('keeps the latest year in the present tense and says an earlier one in the past, with its year', async () => {
    expect(MINERALS_VIEW.lede('Australia', '32%', 'lithium', '72%')).toBe('Australia mines 32% of the world’s lithium; the top three countries mine 72%.');
    expect(MINERALS_VIEW.lede('Australia', '37%', 'lithium', '78%', 2024)).toBe('Australia mined 37% of the world’s lithium in 2024; the top three countries mined 78%.');
    expect(PRIMARY_VIEW.lede('China', '98%', 'gallium', undefined, 2024)).toBe('China produced 98% of the world’s primary gallium in 2024.');
    expect(MINERALS_VIEW.withheldSentence('the United States', 'lithium', false, 2024)).toMatch(/^the United States also mined lithium in 2024, but USGS withholds/);
    const { inSentence } = await import('../../src/i18n/pages.en.ts');
    expect(inSentence('Soviet Union', true)).toBe('The Soviet Union');
    expect(NUCLEAR_TEXT.lede('Russia', '5,580', 'the United States', '5,044', '87%', 2015, 'stockpile', true)).toBe('Russia had the most estimated warheads, 5,580, then the United States with 5,044; together they held 87% of the world’s estimated military stockpile in early 2015.');
  });
});
