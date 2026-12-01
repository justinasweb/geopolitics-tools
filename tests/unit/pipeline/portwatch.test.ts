// The PortWatch fetcher against a stub of its two ArcGIS layers: paging through the daily layer, asking again for a
// page the server refused (an "error" object, a gateway's 504 page) but not after a 4xx, and laying the last week over a
// good last copy.
import { describe, expect, it } from 'vitest';
import { NetworkError } from '../../../pipeline/lib/http.ts';
import { CheckError, type FetchResult } from '../../../pipeline/lib/source.ts';
import portwatch, { OVERLAP_DAYS, TRIES } from '../../../pipeline/sources/portwatch.ts';
import { ctxFor, fakeHttp, type Route } from './helpers.ts';

const NOW = new Date('2026-11-30T14:29:00Z');
const IDS = Array.from({ length: 28 }, (_, i) => `chokepoint${i + 1}`);
/** Days to 23 Nov 2026, the layer's last day on 30 Nov. */
const DAYS = Array.from({ length: 400 }, (_, i) => new Date(Date.UTC(2026, 10, 23) - i * 86_400_000).toISOString().slice(0, 10)).reverse();
type Row = { date: string; portid: string; portname: string; n_total: number; capacity: number };
const DAILY: Row[] = DAYS.flatMap((date) => IDS.map((portid, i) => ({ date, portid, portname: `Strait ${i + 1}`, n_total: 10 + i, capacity: 1000 })));
const POINTS = IDS.map((portid, i) => ({ portid, portname: `Strait ${i + 1}`, lat: i, lon: i, vessel_count_total: 10 }));
/** Rows the stub serves per page, below the 5,000 asked for, as a layer's own maximum would. */
const SERVED = 4000;

const errorAnswer = (message: string) => ({ error: { code: 400, message, details: [message] } });
const INVALID = () => errorAnswer('Invalid URL');
/** A gateway's own page in front of ArcGIS. */
const GATEWAY = () => new Response('<html><head><title>504 Gateway Time-out</title></head><body>504</body></html>', { status: 504, headers: { 'content-type': 'text/html' } });
const BAD_REQUEST = () => new Response('{"error":"bad request"}', { status: 400 });
const times = <T>(n: number, answer: T) => Array<T>(n).fill(answer);

/** The rows a daily query's filter picks: `year >= 2022` or `date >= DATE '2026-11-16'`. */
function picked(where: string, rows: Row[]) {
  const year = /^year >= (\d{4})$/.exec(where);
  const date = /^date >= DATE '(\d{4}-\d\d-\d\d)'$/.exec(where);
  if (year) return rows.filter((r) => Number(r.date.slice(0, 4)) >= Number(year[1]));
  if (date) return rows.filter((r) => r.date >= date[1]);
  throw new Error(`stub: unknown filter ${where}`);
}

/** The two layers over `server`'s daily rows; `refuse` lists the answers the daily page at that offset gets first, in turn. */
function routes(refuse: Record<number, (() => Response | string | object)[]> = {}, server: Row[] = DAILY): Route[] {
  return [
    [/PortWatch_chokepoints_database\/FeatureServer\/0\/query/, () => ({ features: POINTS.map((attributes) => ({ attributes })) })],
    [/Daily_Chokepoints_Data\/FeatureServer\/0\/query/, (url) => {
      const q = new URL(url).searchParams;
      const offset = Number(q.get('resultOffset'));
      const refused = refuse[offset]?.shift();
      if (refused) return refused();
      const all = picked(q.get('where')!, server);
      const rows = all.slice(offset, offset + Math.min(SERVED, Number(q.get('resultRecordCount'))));
      return { features: rows.map((attributes) => ({ attributes })), exceededTransferLimit: offset + rows.length < all.length };
    }],
  ];
}

const ctx = (r: Route[], calls: string[] = [], logs: string[] = [], previous: Record<string, string> = {}) => {
  const c = ctxFor(fakeHttp(r, calls), previous, NOW);
  c.env = { PORTWATCH_PAUSE_MS: '0' };
  c.log = (...a) => logs.push(a.join(' '));
  return c;
};
const dailyCalls = (calls: string[]) => calls.filter((u) => u.includes('Daily_Chokepoints_Data')).map((u) => new URL(u).searchParams);
const saved = (r: FetchResult, name: string) => JSON.parse(r.files.find((f) => f.name === name)!.body as string);
const savedDaily = (r: FetchResult) => (saved(r, 'chokepoints_daily.json').features as { attributes: Row }[]).map((f) => f.attributes);
/** A last copy of chokepoints_daily.json holding these rows. */
const lastCopy = (rows: Row[]) => ({ 'chokepoints_daily.json': JSON.stringify({ features: rows.map((attributes) => ({ attributes })) }) });
const upTo = (last: string) => DAILY.filter((r) => r.date <= last);
const row = (rows: Row[], date: string, portid: string) => rows.find((r) => r.date === date && r.portid === portid);

describe('portwatch', () => {
  it('pages through the daily layer by the rows each page returned, from the year four years and 40 days back', async () => {
    const calls: string[] = [];
    const r = await portwatch.fetch(ctx(routes(), calls));
    const pages = dailyCalls(calls);
    expect(pages.map((q) => q.get('resultOffset'))).toEqual(['0', '4000', '8000']);
    expect(pages.every((q) => q.get('where') === 'year >= 2022' && q.get('resultRecordCount') === '5000')).toBe(true);
    expect(r.rows).toBe(DAILY.length);
    expect(r.dataTo).toBe('2026-11-23');
    const rows = saved(r, 'chokepoints_daily.json').features;
    expect(rows).toHaveLength(DAILY.length);
    expect(new Set(rows.map((f: { attributes: { date: string; portid: string } }) => `${f.attributes.date} ${f.attributes.portid}`)).size).toBe(DAILY.length);
    expect(saved(r, 'chokepoints.json').features).toHaveLength(28);
  });

  it('asks again for a page the server refused, and keeps every row', async () => {
    const calls: string[] = [];
    const logs: string[] = [];
    const r = await portwatch.fetch(ctx(routes({ 4000: times(TRIES - 1, INVALID) }), calls, logs));
    expect(dailyCalls(calls).map((q) => q.get('resultOffset'))).toEqual(['0', ...Array(TRIES).fill('4000'), '8000']);
    expect(r.rows).toBe(DAILY.length);
    expect(logs.filter((l) => l.includes('from row 4000): Invalid URL; asking again'))).toHaveLength(TRIES - 1);
    expect(logs).toContain(`PortWatch Daily_Chokepoints_Data (year >= 2022, from row 4000): 4000 rows, try ${TRIES}`);
  });

  it('fails naming the query and the page when the server refuses it every time', async () => {
    const calls: string[] = [];
    const failed = portwatch.fetch(ctx(routes({ 8000: times(TRIES, INVALID) }), calls));
    await expect(failed).rejects.toThrow(`PortWatch Daily_Chokepoints_Data (year >= 2022, from row 8000): Invalid URL, ${TRIES} tries`);
    // The server's trouble, as a 5xx is, so the pull request check only warns (isTransient).
    await expect(failed).rejects.toBeInstanceOf(NetworkError);
    const list: Route = [/PortWatch_chokepoints_database\/FeatureServer\/0\/query/, () => errorAnswer('Cannot perform query')];
    await expect(portwatch.fetch(ctx([list, ...routes()]))).rejects.toThrow(new NetworkError(`PortWatch PortWatch_chokepoints_database (1=1, from row 0): Cannot perform query, ${TRIES} tries`));
    expect(dailyCalls(calls).filter((q) => q.get('resultOffset') === '8000')).toHaveLength(TRIES);
  });

  it('asks again after a gateway’s 504 page, and keeps every row', async () => {
    const calls: string[] = [];
    const logs: string[] = [];
    const r = await portwatch.fetch(ctx(routes({ 4000: times(2, GATEWAY) }), calls, logs));
    expect(dailyCalls(calls).map((q) => q.get('resultOffset'))).toEqual(['0', '4000', '4000', '4000', '8000']);
    expect(r.rows).toBe(DAILY.length);
    expect(logs.filter((l) => l.includes('from row 4000): HTTP 504 gateway timeout; asking again'))).toHaveLength(2);
  });

  it('says what the last failure was: a 504 every time, an HTML page, a 200 that is not JSON', async () => {
    const failed = portwatch.fetch(ctx(routes({ 0: times(TRIES, GATEWAY) })));
    await expect(failed).rejects.toThrow(`PortWatch Daily_Chokepoints_Data (year >= 2022, from row 0): HTTP 504 gateway timeout, ${TRIES} tries`);
    // Server trouble, so the pull request check only warns (isTransient).
    await expect(failed).rejects.toBeInstanceOf(NetworkError);
    const html = () => new Response('<!DOCTYPE html><html><body>Service Unavailable</body></html>', { status: 200 });
    const notJson = portwatch.fetch(ctx(routes({ 0: [INVALID, GATEWAY, () => '{"features": [', html] })));
    await expect(notJson).rejects.toThrow(`(year >= 2022, from row 0): an HTML page, not JSON, ${TRIES} tries`);
    await expect(notJson).rejects.toBeInstanceOf(CheckError);
    const r = await portwatch.fetch(ctx(routes({ 0: times(TRIES - 1, () => '{"features": [') })));
    expect(r.rows).toBe(DAILY.length);
  });

  it('fails for real on an answer that parses but fails the download’s checks', async () => {
    const twenty = DAILY.filter((x) => Number(x.portid.slice(10)) <= 20);
    const failed = portwatch.fetch(ctx(routes({}, twenty)));
    await expect(failed).rejects.toThrow(/20 chokepoints in the daily rows; PortWatch lists 28/);
    await expect(failed).rejects.toBeInstanceOf(CheckError);
    // A full fetch (the last copy ends over 30 days back) with far fewer rows than that copy: the shrink check.
    const shrunk = portwatch.fetch(ctx(routes({}, DAILY.filter((x) => x.date >= '2026-09-01')), [], [], lastCopy(upTo('2026-10-29'))));
    await expect(shrunk).rejects.toThrow(/chokepoints_daily\.json: 2352 values now against 10500 in the last good copy/);
    await expect(shrunk).rejects.toBeInstanceOf(CheckError);
  });

  it('gives up at once on a 400, which another try would not change', async () => {
    const calls: string[] = [];
    const logs: string[] = [];
    const failed = portwatch.fetch(ctx(routes({ 0: [BAD_REQUEST] }), calls, logs));
    await expect(failed).rejects.toThrow('PortWatch Daily_Chokepoints_Data (year >= 2022, from row 0): HTTP 400, 1 try');
    await expect(failed).rejects.toBeInstanceOf(CheckError);
    expect(dailyCalls(calls)).toHaveLength(1);
    expect(logs.some((l) => l.includes('asking again'))).toBe(false);
  });

  it('asks only for the week before a good last copy’s last day and lays it over the copy', async () => {
    const calls: string[] = [];
    // The copy ends on 16 Nov and holds one row from before the keep window, which the merge drops as a full fetch would.
    const old: Row = { ...DAILY[0], date: '2021-06-01' };
    const r = await portwatch.fetch(ctx(routes(), calls, [], lastCopy([old, ...upTo('2026-11-16')])));
    const pages = dailyCalls(calls);
    expect(OVERLAP_DAYS).toBe(7);
    expect(pages.map((q) => [q.get('where'), q.get('resultOffset')])).toEqual([["date >= DATE '2026-11-09'", '0']]);
    const rows = savedDaily(r);
    // 9 to 16 Nov came in both: once each in the result.
    expect(rows).toHaveLength(DAILY.length);
    expect(new Set(rows.map((x) => `${x.date} ${x.portid}`)).size).toBe(DAILY.length);
    expect(row(rows, '2021-06-01', 'chokepoint1')).toBeUndefined();
    expect(r.dataTo).toBe('2026-11-23');
  });

  it('takes a revised row over the last copy’s, inside the week asked for again', async () => {
    const revise = (rows: Row[], date: string, n_total: number) => rows.map((x) => (x.date === date && x.portid === 'chokepoint3' ? { ...x, n_total } : x));
    // PortWatch revised 12 Nov (inside the week) and 1 Nov (before it, so not asked for again).
    const server = revise(revise(DAILY, '2026-11-12', 999), '2026-11-01', 777);
    const r = await portwatch.fetch(ctx(routes({}, server), [], [], lastCopy(upTo('2026-11-16'))));
    const rows = savedDaily(r);
    expect(row(rows, '2026-11-12', 'chokepoint3')?.n_total).toBe(999);
    expect(row(rows, '2026-11-01', 'chokepoint3')?.n_total).toBe(12);
    expect(row(rows, '2026-11-12', 'chokepoint4')?.n_total).toBe(13);
  });

  it('fetches in full when the last copy fails its checks or ends over 30 days ago', async () => {
    const twenty = upTo('2026-11-16').filter((x) => Number(x.portid.slice(10)) <= 20);
    for (const [previous, why] of [[lastCopy(twenty), /fails its checks \(20 chokepoints/], [lastCopy(upTo('2026-10-29')), /ends on 2026-10-29, over 30 days ago/]] as const) {
      const calls: string[] = [];
      const logs: string[] = [];
      const r = await portwatch.fetch(ctx(routes(), calls, logs, previous));
      expect(dailyCalls(calls).map((q) => q.get('where'))).toEqual(['year >= 2022', 'year >= 2022', 'year >= 2022']);
      expect(logs.some((l) => why.test(l))).toBe(true);
      expect(r.rows).toBe(DAILY.length);
    }
    // 31 Oct is exactly 30 days before: the copy still serves.
    const calls: string[] = [];
    await portwatch.fetch(ctx(routes(), calls, [], lastCopy(upTo('2026-10-31'))));
    expect(dailyCalls(calls).map((q) => q.get('where'))).toEqual(["date >= DATE '2026-10-24'"]);
  });
});
