// The zip and Excel readers, and the fetchers that need them or answer in bulk: FAOSTAT, the
// Pink Sheet, UK sanctions, submarine cables, and the IMF sources. No network.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { toCsv, parseCsv } from '../../../pipeline/lib/csv.ts';
import type { FetchResult } from '../../../pipeline/lib/source.ts';
import { readXlsx } from '../../../pipeline/lib/xlsx.ts';
import { listFile, openEntry, unzip } from '../../../pipeline/lib/zip.ts';
import cables, { RETRY, trim } from '../../../pipeline/sources/cables.ts';
import faostat, { DOMAINS, fixEncoding, m49, pickYear } from '../../../pipeline/sources/faostat.ts';
import imfWeo from '../../../pipeline/sources/imf-weo.ts';
import pinksheet, { FILES, findLink, norm } from '../../../pipeline/sources/pinksheet.ts';
import portwatch from '../../../pipeline/sources/portwatch.ts';
import ukSanctions from '../../../pipeline/sources/uk-sanctions.ts';
import M49_ISO3 from '../../../pipeline/reference/m49-iso3.json';
import { PLACES } from '../../../src/lib/places.ts';
import { ctxFor, fakeHttp, makeXlsx, makeZip, type Route } from './helpers.ts';

const body = (r: FetchResult, name: string) => {
  const f = r.files.find((x) => x.name === name)!;
  return typeof f.body === 'string' ? f.body : new TextDecoder().decode(f.body);
};

describe('zip and xlsx', () => {
  it('unpacks in memory and streams one entry from disk', async () => {
    const zip = makeZip({ 'a.txt': 'hello', 'dir/b.csv': 'x,y\n'.repeat(1000) });
    expect(new TextDecoder().decode((await unzip(zip)).get('a.txt'))).toBe('hello');
    const path = join(mkdtempSync(join(tmpdir(), 'gt-zip-')), 'f.zip');
    writeFileSync(path, zip);
    const entries = await listFile(path);
    expect(entries.map((e) => [e.name, e.size])).toEqual([['a.txt', 5], ['dir/b.csv', 4000]]);
    let text = '';
    for await (const c of await openEntry(path, entries[1])) text += String(c);
    expect(text).toBe('x,y\n'.repeat(1000));
  });

  it('reads a sheet by name, with shared strings, gaps and numbers as Excel shows them', async () => {
    const wb = await readXlsx(makeXlsx('Monthly Prices', [['Title & more'], [], [null, 'A', null, 'C'], ['1960M01', 70.09999999999999, null, 3]]));
    expect(wb.sheets).toEqual(['Cover', 'Monthly Prices']);
    expect(wb.rows('Monthly Prices')).toEqual([['Title & more'], [], ['', 'A', '', 'C'], ['1960M01', '70.1', '', '3']]);
    expect(() => wb.rows('Annual')).toThrow('no sheet "Annual"; the workbook has Cover, Monthly Prices');
  });
});

describe('pinksheet', () => {
  const headers = Object.values(FILES).flatMap(([, cols]) => Object.values(cols).map(([, match]) => (match === 'Potassium chloride' ? 'Potassium chloride **' : match)));
  const workbook = (lastYear: number, lastMonth: number) => {
    const rows: (string | number | null)[][] = [['World Bank Commodity Price Data (The Pink Sheet)'], ['Monthly prices in nominal US dollars'], [], [null, 'Crude oil, Brent', ...headers], [null, '($/bbl)', ...headers.map(() => '($/unit)')]];
    for (let y = 1960; y <= lastYear; y++) for (let m = 1; m <= (y === lastYear ? lastMonth : 12); m++) rows.push([`${y}M${String(m).padStart(2, '0')}`, 80, ...headers.map((_, i) => (i === 0 && y < 2020 ? '\u2026' : i + 0.12345))]);
    return makeXlsx('Monthly Prices', rows);
  };
  const page = '<a href="https://thedocs.worldbank.org/en/doc/abc/related/CMO-Historical-Data-Monthly.xlsx">Monthly prices</a>';

  it('finds the workbook on the Commodity Markets page and writes the three sample-format files from 2010', async () => {
    expect(findLink(page)).toBe('https://thedocs.worldbank.org/en/doc/abc/related/CMO-Historical-Data-Monthly.xlsx');
    expect(norm('Potassium chloride **')).toBe('Potassium chloride');
    const r = await pinksheet.fetch(ctxFor(fakeHttp([[/commodity-markets/, () => page], [/CMO-Historical/, () => new Response(workbook(2026, 9))]])));
    expect(r.files.map((f) => f.name)).toEqual(['cmo_food_prices.json', 'cmo_metals_prices.json', 'cmo_gas_prices.json']);
    const food = JSON.parse(body(r, 'cmo_food_prices.json'));
    expect(food.columns.WHEAT_US_HRW).toBe('Wheat, US HRW');
    expect(food.data[0]).toEqual({ period: '2010M01', WHEAT_US_HRW: null, MAIZE: 1.123, RICE_05: 2.123, SOYBEANS: 3.123, POTASH: 4.123, DAP: 5.123, PHOSROCK: 6.123 });
    expect(food.data.at(-1).period).toBe('2026M09');
    expect(JSON.parse(body(r, 'cmo_gas_prices.json')).columns).toEqual({ NGAS_US: 'Natural gas, US (Henry Hub)', NGAS_EUR: 'Natural gas, Europe (TTF)', NGAS_JP: 'Liquefied natural gas, Japan' });
    expect(r.dataTo).toBe('2026-09');
  });

  it("refuses last year's workbook, a renamed column and a page without the link", async () => {
    await expect(pinksheet.fetch(ctxFor(fakeHttp([[/commodity-markets/, () => page], [/CMO-Historical/, () => new Response(workbook(2025, 12))]])))).rejects.toThrow(/2025-12, more than 3 months old/);
    const renamed = makeXlsx('Monthly Prices', [[null, 'Maize', 'Copper'], [null, '$', '$'], ...Array.from({ length: 200 }, (_, i) => [`${2010 + Math.floor(i / 12)}M${String((i % 12) + 1).padStart(2, '0')}`, 1, 2])]);
    await expect(pinksheet.fetch(ctxFor(fakeHttp([[/commodity-markets/, () => page], [/CMO-Historical/, () => new Response(renamed)]]), {}, new Date('2026-09-15T00:00:00Z')))).rejects.toThrow(/column "Wheat, US HRW" not found/);
    await expect(pinksheet.fetch(ctxFor(fakeHttp([[/commodity-markets/, () => '<html></html>']])))).rejects.toThrow(/no link/);
  });
});

describe('uk-sanctions', () => {
  it('finds the header under the report date, trims columns and dedupes alias rows', async () => {
    const header = ['Last Updated', 'Unique ID', 'Name 6', 'Name type', 'Regime Name', 'Designation Type', 'Date Designated', 'Address Country', 'UK Statement of Reasons'];
    const rows = Array.from({ length: 2100 }, (_, i) => [
      ['20/10/2026', `RUS${i}`, `Name ${i}`, 'Primary Name', 'Russia', 'Entity', '01/03/2022', 'Russia', 'long text'],
      ['20/10/2026', `RUS${i}`, `Name ${i}`, 'Primary Name', 'Russia', 'Entity', '01/03/2022', 'Russia', 'other long text'],
    ]).flat();
    rows[0][0] = rows[1][0] = '23/10/2026';
    const r = await ukSanctions.fetch(ctxFor(fakeHttp([[/sanctionslist/, () => toCsv([['Report Date: 24/10/2026'], header, ...rows])]])));
    const out = parseCsv(body(r, 'sanctions.csv'));
    expect(out[0]).toEqual(['Unique ID', 'Designation Type', 'Regime Name', 'Last Updated', 'Date Designated', 'Name type', 'Name 6', 'Address Country']);
    expect(out[1]).toEqual(['RUS0', 'Entity', 'Russia', '2026-10-23', '2022-03-01', 'Primary Name', 'Name 0', 'Russia']);
    expect(out.length - 1).toBe(2100);
    expect(r.dataTo).toBe('2026-10-23');
  });

  it('names the columns when the export changes', async () => {
    await expect(ukSanctions.fetch(ctxFor(fakeHttp([[/sanctionslist/, () => 'Unique ID,Name\n1,a\n']])))).rejects.toThrow(/Designation Type, Regime Name missing; the file has Unique ID, Name/);
  });
});

describe('cables', () => {
  beforeEach(() => {
    RETRY.waits = [0, 0];
  });

  const mapData = () => [
    ...Array.from({ length: 320 }, (_, i) => ({ type: 'way', id: i, tags: { communication: 'line', location: 'underwater' }, geometry: [{ lat: 1, lon: 2 }] })),
    ...Array.from({ length: 20 }, (_, i) => ({ type: 'node', id: 1000 + i, lat: 10, lon: 20, tags: { telecom: 'cable_landing_station' } })),
  ];

  it('asks the same server again when it is at capacity, before using the mirror', async () => {
    const calls: string[] = [];
    let n = 0;
    const logs: string[] = [];
    const ctx = { ...ctxFor(fakeHttp([[/overpass-api/, () => (++n === 1 ? new Response('The server is currently at capacity', { status: 502 }) : { elements: mapData() })]], calls)), log: (...a: unknown[]) => void logs.push(String(a[0])) };
    const r = await cables.fetch(ctx);
    expect(calls).toHaveLength(2);
    expect(calls.every((c) => c.includes('overpass-api'))).toBe(true);
    expect(logs.filter((l) => l.includes('waiting'))).toHaveLength(1);
    expect(r.rows).toBe(340);
  });

  it('waits for a Retry-After (capped at 120 s) and gives up on a server after two more tries', async () => {
    const waits: number[] = [];
    const real = globalThis.setTimeout;
    globalThis.setTimeout = ((fn: () => void, ms?: number) => (ms && ms > 5 ? (waits.push(ms), real(fn, 0)) : real(fn, ms))) as typeof setTimeout;
    RETRY.waits = [30_000, 90_000];
    try {
      const calls: string[] = [];
      const route: Route = [/overpass-api/, () => new Response('busy', { status: 429, headers: { 'Retry-After': '600' } })];
      const r = await cables.fetch(ctxFor(fakeHttp([route, [/kumi/, () => ({ elements: mapData() })]], calls)));
      expect(waits).toEqual([120_000, 120_000]);
      expect(calls.filter((c) => c.includes('overpass-api'))).toHaveLength(3);
      expect(calls.filter((c) => c.includes('kumi'))).toHaveLength(1);
      expect(r.rows).toBe(340);
    } finally {
      globalThis.setTimeout = real;
    }
  });

  it('keeps cable ways, relations and landing points with trimmed tags and rounded coordinates', async () => {
    const ways = Array.from({ length: 320 }, (_, i) => ({ type: 'way', id: i, tags: { communication: 'line', location: 'underwater', name: `Cable ${i}`, note: 'x' }, geometry: [{ lat: 1.23456, lon: 2.34567 }, null] }));
    const nodes = [
      { type: 'node', id: 9, lat: 51.5001, lon: -0.1234, tags: { telecom: 'cable_landing_station', name: 'Bude' } },
      ...Array.from({ length: 20 }, (_, i) => ({ type: 'way', id: 1000 + i, center: { lat: 10, lon: 20 }, tags: { telecom: 'cable_landing_station', building: 'service' } })),
    ];
    const calls: string[] = [];
    const r = await cables.fetch(ctxFor(fakeHttp([[/overpass-api/, () => new Response('busy', { status: 504 })], [/kumi/, () => ({ elements: [...ways, ...nodes] })]], calls)));
    expect(calls.some((c) => c.includes('kumi'))).toBe(true);
    const saved = JSON.parse(body(r, 'overpass.json'));
    expect(saved.elements[0]).toEqual({ type: 'way', id: 0, tags: { communication: 'line', location: 'underwater', name: 'Cable 0' }, line: [[2.346, 1.235], null] });
    expect(saved.elements[320]).toEqual({ type: 'node', id: 9, tags: { telecom: 'cable_landing_station', name: 'Bude' }, at: [-0.123, 51.5] });
    expect(saved.elements.at(-1)).toEqual(trim(nodes.at(-1) as never));
    expect(saved.elements.at(-1).at).toEqual([20, 10]);
    expect(r.rows).toBe(341);
  });

  it('refuses cables without a line or landing stations without a point', async () => {
    const ways = (geometry: unknown) => Array.from({ length: 320 }, (_, i) => ({ type: 'way', id: i, tags: { communication: 'line', name: `Cable ${i}` }, ...(geometry ? { geometry } : {}) }));
    const stations = (withPoint: boolean) => Array.from({ length: 25 }, (_, i) => ({ type: 'node', id: 1000 + i, ...(withPoint ? { lat: 10, lon: 20 } : {}), tags: { telecom: 'cable_landing_station' } }));
    await expect(cables.fetch(ctxFor(fakeHttp([[/overpass/, () => ({ elements: [...ways(null), ...stations(true)] })]])))).rejects.toThrow(/without a line/);
    await expect(cables.fetch(ctxFor(fakeHttp([[/overpass/, () => ({ elements: [...ways([{ lat: 1, lon: 2 }, { lat: 1, lon: 3 }]), ...stations(false)] })]])))).rejects.toThrow(/without a point/);
  });

  it('refuses an answer Overpass cut short', async () => {
    await expect(cables.fetch(ctxFor(fakeHttp([[/overpass-api/, () => ({ remark: 'runtime error: Query timed out', elements: [] })]])))).rejects.toThrow(/Query timed out/);
  });
});

describe('faostat', () => {
  const AREA = ['Area Code', 'Area Code (M49)', 'Area', 'Item Code', 'Item Code (CPC)', 'Item', 'Element Code', 'Element', 'Year Code', 'Year', 'Unit', 'Value', 'Flag', 'Note'];
  const PAIR = ['Reporter Country Code', 'Reporter Country Code (M49)', 'Reporter Countries', 'Partner Country Code', 'Partner Country Code (M49)', 'Partner Countries', 'Item Code', 'Item Code (CPC)', 'Item', 'Element Code', 'Element', 'Year Code', 'Year', 'Unit', 'Value', 'Flag'];
  // 70 countries by M49 code, plus FAO's "China" (159, no ISO3 code: mainland + Hong Kong, Macao, Taiwan), World (001) and a region (5100, no M49).
  const M49S = [...new Set(['156', '076', '840', '250', '276', '356', '384', ...Object.keys(M49_ISO3)])].slice(0, 70);
  const areas: [string, string][] = [...M49S.map((c, i): [string, string] => [`'${c}`, c === '384' ? 'C\u00f4te d\'Ivoire' : `Area ${i}`]), ["'159", 'China'], ["'001", 'World'], ['', 'Africa']];
  const items: [number, string][] = [[15, 'Wheat'], [27, 'Rice'], [56, 'Maize (corn)'], [236, 'Soya beans'], [44, 'Barley'], [3102, 'Nutrient nitrogen N (total)'], [3103, 'Nutrient phosphate P2O5 (total)'], [3104, 'Nutrient potash K2O (total)']];
  const areaFile = (elements: [number, string][]) => {
    const rows = [AREA];
    for (const [code, name] of areas) for (const [ic, item] of items) for (const [ec, el] of elements) for (let y = 2012; y <= 2024; y++)
      rows.push(['1', code, name, String(ic), '', item, String(ec), el, String(y), String(y), 't', '100', 'A', '']);
    return makeZip({ 'Data_E_All_Data_(Normalized).csv': toCsv(rows), 'Data_E_Flags.csv': 'Flag\n' });
  };
  const matrix = () => {
    const rows = [PAIR];
    for (const [r, rep] of M49S.entries()) for (const y of [2022, 2023, 2024]) {
      if (y === 2024 && r >= 20) continue; // 2024: only a few reporters so far
      for (const [p, par] of M49S.slice(0, 14).entries()) for (const [ic, item] of [[15, 'Wheat'], [44, 'Barley']] as const)
        rows.push(['1', `'${rep}`, `R${r}`, '1', `'${par}`, `P${p}`, String(ic), '', item, '5610', 'Import quantity', String(y), String(y), 't', String(p === 13 ? 500 : 100_000 - p), '']);
    }
    return makeZip({ 'Trade_DetailedTradeMatrix_E_All_Data_(Normalized).csv': toCsv(rows) });
  };

  it('writes API-format rows by ISO3 code since 2015, keeping World and dropping aggregates and FAO\'s "China"', async () => {
    const files: Record<string, Uint8Array<ArrayBuffer>> = {
      [DOMAINS.QCL.zip]: areaFile([[5510, 'Production'], [5312, 'Area harvested']]),
      [DOMAINS.TCL.zip]: areaFile([[5610, 'Import quantity'], [5622, 'Import value']]),
      [DOMAINS.RFN.zip]: areaFile([[5157, 'Agricultural Use'], [5510, 'Production']]),
      [DOMAINS.TM.zip]: matrix(),
    };
    const r = await faostat.fetch(ctxFor(fakeHttp([[/bulks-faostat/, (url) => new Response(files[decodeURIComponent(url.split('/').pop()!)])]])));
    expect(r.files.map((f) => f.name)).toEqual(['QCL_production.json', 'TCL_trade.json', 'RFN_fertilizers.json', 'TM_matrix.json']);
    const qcl = JSON.parse(body(r, 'QCL_production.json'));
    expect(qcl.retrieved).toBe('2026-10-24');
    // The prototype's sample keys, in order.
    expect(Object.keys(qcl.data[0])).toEqual(['Domain Code', 'Area Code (ISO3)', 'Area', 'Element Code', 'Element', 'Item Code', 'Item', 'Year Code', 'Year', 'Unit', 'Value', 'Flag']);
    expect(qcl.data[0]).toMatchObject({ 'Domain Code': 'QCL', 'Area Code (ISO3)': 'CHN', 'Element Code': 5510, 'Item Code': 15, Year: 2015, Value: 100 });
    expect(qcl.data.length).toBe((70 + 1) * 4 * 10);
    expect(qcl.data.find((x: { Area: string }) => x.Area === 'World')['Area Code (ISO3)']).toBe('');
    expect(qcl.data.some((x: { Area: string }) => x.Area === 'China' || x.Area === 'Africa')).toBe(false);
    expect(qcl.data.find((x: { 'Area Code (ISO3)': string }) => x['Area Code (ISO3)'] === 'CIV').Area).toBe('C\u00f4te d\'Ivoire');
    expect(JSON.parse(body(r, 'TCL_trade.json')).data.length).toBe(71 * 4 * 10);
    const rfn = JSON.parse(body(r, 'RFN_fertilizers.json'));
    expect(new Set(rfn.data.map((x: { 'Item Code': number }) => x['Item Code']))).toEqual(new Set([3102, 3103, 3104]));
    expect(rfn.data.length).toBe(71 * 3 * 2 * 10);

    const tm = JSON.parse(body(r, 'TM_matrix.json'));
    expect(tm.source).toMatch(/Detailed trade matrix, 2023/);
    expect(Object.keys(tm.data[0])).toEqual(['Domain Code', 'Reporter Country Code (ISO3)', 'Reporter Countries', 'Partner Country Code (ISO3)', 'Partner Countries', 'Element Code', 'Element', 'Item Code', 'Item', 'Year Code', 'Year', 'Unit', 'Value', 'Flag']);
    // Wheat only; per importer the 10 largest suppliers, not itself, none under 1,000 t.
    expect(new Set(tm.data.map((x: { Item: string }) => x.Item))).toEqual(new Set(['Wheat']));
    expect(tm.data.filter((x: { 'Reporter Country Code (ISO3)': string }) => x['Reporter Country Code (ISO3)'] === 'CHN')).toHaveLength(10);
    expect(tm.data.every((x: Record<string, unknown>) => x['Reporter Country Code (ISO3)'] !== x['Partner Country Code (ISO3)'] && (x.Value as number) >= 1000)).toBe(true);
    expect(r.dataTo).toBe('2024');
  });

  it('decodes UTF-8 kept lines read byte for byte, and leaves Latin-1 ones alone', () => {
    expect(fixEncoding(Buffer.from('"C\u00f4te"', 'utf8').toString('latin1'))).toBe('"C\u00f4te"');
    expect(fixEncoding(Buffer.from('"C\u00f4te"', 'latin1').toString('latin1'))).toBe('"C\u00f4te"');
    expect(m49("'4")).toBe('004');
  });

  it('picks the latest year with at least 80% of the year before\'s reporters', () => {
    const r = (n: number) => new Set(Array.from({ length: n }, (_, i) => String(i)));
    expect(pickYear(new Map([[2022, r(150)], [2023, r(140)], [2024, r(30)]]))).toBe(2023);
    expect(pickYear(new Map([[2023, r(150)], [2024, r(130)]]))).toBe(2024);
  });
});

describe('IMF sources (scheduled since the permission of 28 Nov 2026)', () => {
  it('are on: WEO weekly, PortWatch daily', () => {
    expect(imfWeo.enabled).toBe(true);
    expect(portwatch.enabled).toBe(true);
    expect(imfWeo.every).toBe(7 * 24);
    expect(portwatch.every).toBeLessThanOrEqual(24);
  });

  // Real ISO3 codes, so the codes.csv matcher keeps them; a country group and a fiscal-year country too.
  const codes = PLACES.filter((p) => p.iso3 && /^[A-Z]{3}$/.test(p.iso3)).map((p) => p.iso3!).slice(0, 120);
  const YEARS = Array.from({ length: 12 }, (_, i) => String(2020 + i));
  const sdmx = (indicator: string) => toCsv([
    ['STRUCTURE[;]', 'STRUCTURE_ID', 'ACTION', 'COUNTRY', 'INDICATOR', 'FREQUENCY', 'TIME_PERIOD', 'OBS_VALUE', 'PUBLICATION_DATE', 'LATEST_ACTUAL_ANNUAL_DATA'],
    ...[...codes, 'G001'].flatMap((c, i) => YEARS.map((y) => ['dataflow', 'IMF.RES:WEO(9.0.0)', 'R', c, indicator, 'A', y, String(i + 0.123456), '2026-10-13T02:00:00Z', i === 1 ? 'FY2024/25' : '2025'])),
  ]);

  it('imf-weo reads the SDMX CSV as the portal download: release, each row’s last actual year, no groups', async () => {
    const calls: string[] = [];
    const r = await imfWeo.fetch(ctxFor(fakeHttp([[/IMF\.RES\/WEO\/%2B\/\*\.(\w+)\.A/, (u) => sdmx(u.match(/\*\.(\w+)\.A/)![1])]], calls)));
    expect(calls).toHaveLength(3);
    expect(new URL(calls[0]).searchParams.get('attributes')).toBe('LATEST_ACTUAL_ANNUAL_DATA,PUBLICATION_DATE');
    expect(r.files.map((f) => f.name)).toEqual(['GGXWDG_NGDP.json', 'GGXCNL_NGDP.json', 'BCA_NGDPD.json', 'release.json']);
    const debt = JSON.parse(body(r, 'GGXWDG_NGDP.json')).values.GGXWDG_NGDP;
    expect(Object.keys(debt)).toHaveLength(codes.length);
    expect(debt.G001).toBeUndefined();
    expect(debt[codes[0]]).toEqual(Object.fromEntries(YEARS.map((y) => [y, 0.123456])));
    const release = JSON.parse(body(r, 'release.json'));
    expect(release).toMatchObject({ release: 'October 2026', lastActual: 2025 });
    expect(release.byCountry.BCA_NGDPD[codes[1]]).toBe(2024);
    expect(r.dataTo).toBe('2031');
  });

  it('imf-weo refuses an answer without the last actual year', async () => {
    const bare = (i: string) => sdmx(i).replace(/,LATEST_ACTUAL_ANNUAL_DATA/, ',OTHER');
    await expect(imfWeo.fetch(ctxFor(fakeHttp([[/WEO/, (u) => bare(u.match(/\*\.(\w+)\.A/)![1])]])))).rejects.toThrow(/missing columns: LATEST_ACTUAL_ANNUAL_DATA/);
  });

  const points = Array.from({ length: 28 }, (_, i) => ({ attributes: { portid: `chokepoint${i}`, portname: 'Suez Canal', fullname: 'Suez Canal', lat: 30, lon: 32, vessel_count_RoRo: 1.5 } }));

  it('portwatch saves the chokepoints and four years and 40 days of daily rows in the ArcGIS format, dates as days', async () => {
    const t0 = Date.UTC(2022, 0, 1);
    const days = Math.round((Date.UTC(2026, 9, 9) - t0) / 86_400_000) + 1;
    const all = days * 28;
    const daily = (i: number) => ({ attributes: { date: t0 + Math.floor(i / 28) * 86_400_000, portid: `chokepoint${i % 28}`, portname: 'Suez Canal', n_total: 50, capacity: 1000 } });
    const calls: string[] = [];
    const r = await portwatch.fetch(ctxFor(fakeHttp([
      [/chokepoints_database/, () => ({ features: points })],
      [/Daily_Chokepoints_Data/, (u) => {
        const off = Number(new URL(u).searchParams.get('resultOffset'));
        const n = Math.min(5000, all - off);
        return { features: Array.from({ length: n }, (_, i) => daily(off + i)), exceededTransferLimit: off + n < all };
      }],
    ], calls)));
    expect(new URL(calls.find((c) => c.includes('Daily'))!).searchParams.get('where')).toBe('year >= 2022');
    const saved = JSON.parse(body(r, 'chokepoints_daily.json')).features.map((f: { attributes: Record<string, unknown> }) => f.attributes);
    expect(saved[0]).toMatchObject({ date: '2022-08-30', portid: 'chokepoint0', portname: 'Suez Canal', n_total: 50, capacity: 1000 });
    expect(saved.at(-1).date).toBe('2026-10-09');
    const pts = JSON.parse(body(r, 'chokepoints.json')).features;
    expect(pts).toHaveLength(28);
    expect(pts[0].attributes).toMatchObject({ lat: 30, lon: 32, vessel_count_roro: 1.5 });
    expect(r.dataTo).toBe('2026-10-09');
  });

  it('portwatch refuses chokepoints without coordinates', async () => {
    const bad = points.map(({ attributes: a }) => ({ attributes: { portid: a.portid, portname: a.portname, latitude: 30 } }));
    await expect(portwatch.fetch(ctxFor(fakeHttp([[/chokepoints_database/, () => ({ features: bad })]])))).rejects.toThrow(/no position in degrees/);
  });
});
