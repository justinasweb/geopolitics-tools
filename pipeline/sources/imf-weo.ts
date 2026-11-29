// IMF World Economic Outlook → imf-weo/<indicator>.json and release.json, weekly, under the IMF's permission of
// 28 Nov 2026 for scheduled fetching (src/data/licences.ts). From the IMF's SDMX 3.0 API (api.imf.org, dataflow
// IMF.RES:WEO) as CSV, which carries what DataMapper's API does not: each series' last actual year
// (LATEST_ACTUAL_ANNUAL_DATA) and the release's publication date, so the site's Estimate and Projection tags and the
// credit's release ("October 2026") follow the IMF. (The API's SDMX-JSON leaves that attribute empty.) The answer is
// laid out as the IMF data portal's CSV and goes through the same checks as that download (imf-weo-file.ts), which
// writes the files in DataMapper's {"values": {indicator: {country: {year: value}}}} format. Growth, inflation and
// unemployment come from the World Bank.
import { getText } from '../lib/http.ts';
import { csvRows } from '../lib/csv.ts';
import { type Source, DAY, check } from '../lib/source.ts';
import { PORTAL_COLUMNS, WEO_FILE_INDICATORS, weoFiles } from './imf-weo-file.ts';

const BASE = 'https://api.imf.org/external/sdmx/3.0';
/** The answer's columns the site reads: one row per country, indicator and year. */
export const SDMX_COLUMNS = ['COUNTRY', 'INDICATOR', 'FREQUENCY', 'TIME_PERIOD', 'OBS_VALUE', 'PUBLICATION_DATE', 'LATEST_ACTUAL_ANNUAL_DATA'];

/** The API's long CSV (a row per year) as the data portal CSV's rows: SERIES_CODE, LATEST_ACTUAL_ANNUAL_DATA,
 *  PUBLICATION_DATE and a column per year. */
export function portalRows(text: string): string[][] {
  const rows = csvRows(text);
  const first = rows.next();
  const head = (first.done ? [] : first.value).map((c) => c.trim());
  const missing = SDMX_COLUMNS.filter((c) => !head.includes(c));
  check(!missing.length, `missing columns: ${missing.join(', ')}; the API format changed\nColumns in the answer: ${head.join(', ')}`);
  const at = Object.fromEntries(SDMX_COLUMNS.map((c) => [c, head.indexOf(c)]));
  const series = new Map<string, { last: string; published: string; years: Map<string, string> }>();
  const years = new Set<string>();
  for (const r of rows) {
    const year = (r[at.TIME_PERIOD] ?? '').trim();
    if (!/^\d{4}$/.test(year)) continue;
    const code = ['COUNTRY', 'INDICATOR', 'FREQUENCY'].map((c) => (r[at[c]] ?? '').trim()).join('.');
    const s = series.get(code) ?? { last: '', published: '', years: new Map() };
    s.last ||= (r[at.LATEST_ACTUAL_ANNUAL_DATA] ?? '').trim();
    s.published ||= (r[at.PUBLICATION_DATE] ?? '').trim();
    s.years.set(year, (r[at.OBS_VALUE] ?? '').trim());
    years.add(year);
    series.set(code, s);
  }
  const columns = [...years].sort();
  return [[...PORTAL_COLUMNS, ...columns], ...[...series].map(([code, s]) => [code, s.last, s.published, ...columns.map((y) => s.years.get(y) ?? '')])];
}

const source: Source = {
  id: 'imf-weo',
  name: 'IMF World Economic Outlook',
  every: 7 * DAY,
  staleAfter: 21 * DAY,
  enabled: true,
  attribution: 'International Monetary Fund, World Economic Outlook',
  licence: 'IMF permission of 28 Nov 2026: non-commercial reuse, with credit, scheduled fetching included',
  async fetch(ctx) {
    const base = ctx.env.IMF_SDMX_BASE ?? BASE;
    const all: string[][] = [];
    const years = new Set<string>();
    const parts: string[][][] = [];
    for (const code of WEO_FILE_INDICATORS) {
      const q = new URLSearchParams({ attributes: 'LATEST_ACTUAL_ANNUAL_DATA,PUBLICATION_DATE' });
      const text = await getText(ctx.http, `${base}/data/dataflow/IMF.RES/WEO/%2B/*.${code}.A?${q}`, { timeout: 120_000, headers: { Accept: 'application/vnd.sdmx.data+csv;version=2.0.0' } });
      const rows = portalRows(text);
      rows[0].slice(PORTAL_COLUMNS.length).forEach((y) => years.add(y));
      parts.push(rows);
      ctx.log(`${code}: ${rows.length - 1} series`);
    }
    // One table with every indicator's years, as the portal download has.
    const columns = [...years].sort();
    all.push([...PORTAL_COLUMNS, ...columns]);
    for (const rows of parts) {
      const at = rows[0].slice(PORTAL_COLUMNS.length);
      for (const r of rows.slice(1)) {
        const byYear = new Map(at.map((y, i) => [y, r[PORTAL_COLUMNS.length + i]]));
        all.push([...r.slice(0, PORTAL_COLUMNS.length), ...columns.map((y) => byYear.get(y) ?? '')]);
      }
    }
    const previous = Object.fromEntries(await Promise.all(WEO_FILE_INDICATORS.map(async (c) => [`${c}.json`, await ctx.previous(`${c}.json`)] as const)));
    const { files, rows } = weoFiles({ rows: all, sheet: 'api' }, 'IMF SDMX API', previous, ctx.allowShrink);
    const release = JSON.parse(files.find((f) => f.name === 'release.json')!.body as string) as { release: string; lastActual: number };
    ctx.log(`${release.release}: ${rows} values, actual figures to ${release.lastActual} for most countries`);
    return { files, rows, dataTo: columns.at(-1) };
  },
};
export default source;
