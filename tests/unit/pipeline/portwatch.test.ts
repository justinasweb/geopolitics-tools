// The PortWatch fetcher against a stub of its two ArcGIS layers: paging through the daily layer, and asking again
// for a page the server refused with an "error" object.
import { describe, expect, it } from 'vitest';
import type { FetchResult } from '../../../pipeline/lib/source.ts';
import portwatch, { TRIES } from '../../../pipeline/sources/portwatch.ts';
import { ctxFor, fakeHttp, type Route } from './helpers.ts';

const NOW = new Date('2026-11-30T14:29:00Z');
const IDS = Array.from({ length: 28 }, (_, i) => `chokepoint${i + 1}`);
/** Days to 23 Nov 2026, the layer's last day on 30 Nov. */
const DAYS = Array.from({ length: 400 }, (_, i) => new Date(Date.UTC(2026, 10, 23) - i * 86_400_000).toISOString().slice(0, 10)).reverse();
const DAILY = DAYS.flatMap((date) => IDS.map((portid, i) => ({ date, portid, portname: `Strait ${i + 1}`, n_total: 10 + i, capacity: 1000 })));
const POINTS = IDS.map((portid, i) => ({ portid, portname: `Strait ${i + 1}`, lat: i, lon: i, vessel_count_total: 10 }));
/** Rows the stub serves per page, below the 5,000 asked for, as a layer's own maximum would. */
const SERVED = 4000;

const errorAnswer = (message: string) => ({ error: { code: 400, message, details: [message] } });

/** The two layers; `refuse` answers an error object to the daily page at that offset, that many times. */
function routes(refuse: Record<number, number> = {}): Route[] {
  return [
    [/PortWatch_chokepoints_database\/FeatureServer\/0\/query/, () => ({ features: POINTS.map((attributes) => ({ attributes })) })],
    [/Daily_Chokepoints_Data\/FeatureServer\/0\/query/, (url) => {
      const q = new URL(url).searchParams;
      const offset = Number(q.get('resultOffset'));
      if (refuse[offset]) {
        refuse[offset]--;
        return errorAnswer('Invalid URL');
      }
      const rows = DAILY.slice(offset, offset + Math.min(SERVED, Number(q.get('resultRecordCount'))));
      return { features: rows.map((attributes) => ({ attributes })), exceededTransferLimit: offset + rows.length < DAILY.length };
    }],
  ];
}

const ctx = (r: Route[], calls: string[] = [], logs: string[] = []) => {
  const c = ctxFor(fakeHttp(r, calls), {}, NOW);
  c.env = { PORTWATCH_PAUSE_MS: '0' };
  c.log = (...a) => logs.push(a.join(' '));
  return c;
};
const dailyCalls = (calls: string[]) => calls.filter((u) => u.includes('Daily_Chokepoints_Data')).map((u) => new URL(u).searchParams);
const saved = (r: FetchResult, name: string) => JSON.parse(r.files.find((f) => f.name === name)!.body as string);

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
    const r = await portwatch.fetch(ctx(routes({ 4000: TRIES - 1 }), calls, logs));
    expect(dailyCalls(calls).map((q) => q.get('resultOffset'))).toEqual(['0', ...Array(TRIES).fill('4000'), '8000']);
    expect(r.rows).toBe(DAILY.length);
    expect(logs.filter((l) => l.includes('"Invalid URL", asking again'))).toHaveLength(TRIES - 1);
  });

  it('fails naming the query and the page when the server refuses it every time', async () => {
    const calls: string[] = [];
    await expect(portwatch.fetch(ctx(routes({ 8000: TRIES }), calls)))
      .rejects.toThrow(`PortWatch Daily_Chokepoints_Data (year >= 2022, from row 8000): Invalid URL (${TRIES} tries)`);
    expect(dailyCalls(calls).filter((q) => q.get('resultOffset') === '8000')).toHaveLength(TRIES);
  });
});
