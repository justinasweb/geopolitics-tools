import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { Alerter } from '../../../pipeline/lib/alert.ts';
import { createHttp, getJson } from '../../../pipeline/lib/http.ts';
import { run, loadState, type Snapshot } from '../../../pipeline/lib/runner.ts';
import { HOUR, DAY, CheckError, fullDue, type Source, type FetchResult } from '../../../pipeline/lib/source.ts';
import type { Stores } from '../../../pipeline/lib/store.ts';
import { tempStores } from './helpers.ts';

const http = createHttp((async () => new Response('')) as unknown as typeof fetch, 0);

function fakeSource(id: string, behave: () => FetchResult | Promise<FetchResult>, extra: Partial<Source> = {}): Source {
  return { id, name: `Source ${id}`, every: HOUR, staleAfter: 3 * DAY, enabled: true, attribution: 'A', licence: 'L', fetch: async () => behave(), ...extra };
}

function recorder(): Alerter & { sent: string[] } {
  const sent: string[] = [];
  return { configured: true, sent, send: async (t) => { sent.push(t); return true; } };
}

const read = async (stores: Stores, bucket: 'raw' | 'snapshots', key: string) => {
  const b = await stores[bucket].get(key);
  return b ? new TextDecoder().decode(b) : null;
};

const hour = (h: number) => new Date(Date.UTC(2026, 9, 24, h));

describe('runner', () => {
  it('saves gzipped files, records state and publishes a snapshot and a status', async () => {
    const stores = tempStores();
    const a = fakeSource('a', () => ({ files: [{ name: 'x.json', body: '{"v":1}' }], rows: 1, dataTo: '2025' }));
    const r = await run({ sources: [a], stores, http, alerter: recorder(), now: hour(10), log: () => {} });
    expect(r.changed).toBe(true);
    expect(r.snapshot).toBe('2026-10-24T1000Z');
    const raw = await stores.raw.get('a/2026-10-24T1000Z/x.json.gz');
    expect(new TextDecoder().decode(gunzipSync(raw!))).toBe('{"v":1}');
    const snap = JSON.parse((await read(stores, 'snapshots', 'latest.json'))!) as Snapshot;
    expect(snap.sources.a.files['x.json'].key).toBe('a/2026-10-24T1000Z/x.json.gz');
    expect(snap.sources.a.dataTo).toBe('2025');
    expect(await read(stores, 'snapshots', 'snapshots/2026-10-24T1000Z.json')).not.toBeNull();
    const status = JSON.parse((await read(stores, 'snapshots', 'status.json'))!);
    expect(status.sources.a).toMatchObject({ ok: true, stale: false, failuresInRow: 0, rows: 1 });
  });

  it('saves no new copy and no new snapshot when the data did not change', async () => {
    const stores = tempStores();
    const a = fakeSource('a', () => ({ files: [{ name: 'x.json', body: 'same' }], rows: 1 }));
    await run({ sources: [a], stores, http, alerter: recorder(), now: hour(10), log: () => {} });
    const r = await run({ sources: [a], stores, http, alerter: recorder(), now: hour(11), log: () => {} });
    expect(r.reports[0].outcome).toBe('unchanged');
    expect(r.changed).toBe(false);
    expect(r.snapshot).toBe('2026-10-24T1000Z');
    expect(await stores.raw.get('a/2026-10-24T1100Z/x.json.gz')).toBeNull();
    const st = (await loadState(stores)).sources.a;
    expect(st.lastSuccess).toBe(hour(11).toISOString());
    expect(st.lastChange).toBe(hour(10).toISOString());
  });

  it('keeps lastChange when a new copy differs only in its stamps', async () => {
    const stores = tempStores();
    let body = '{"retrieved":"1","v":1}';
    const a = { ...fakeSource('a', () => ({ files: [{ name: 'x.json', body }], rows: 1 })), stable: (b: string) => b.replace(/"retrieved":"\d+",/, '') };
    const at = async (h: number) => {
      await run({ sources: [a], stores, http, alerter: recorder(), now: hour(h), log: () => {} });
      return (await loadState(stores)).sources.a.lastChange;
    };
    expect(await at(10)).toBe(hour(10).toISOString());
    body = '{"retrieved":"2","v":1}';
    expect(await at(11)).toBe(hour(10).toISOString());
    body = '{"retrieved":"3","v":2}';
    expect(await at(12)).toBe(hour(12).toISOString());
  });

  it('keeps the last good file when a fetch fails, gives it to the fetcher, and alerts on the second failure', async () => {
    const stores = tempStores();
    let fail = false;
    let seen: string | null = null;
    const a = fakeSource('a', () => ({ files: [{ name: 'x.json', body: 'good' }], rows: 1 }), {
      fetch: async (ctx) => {
        seen = await ctx.previous('x.json');
        if (fail) throw new CheckError('only 3 values');
        return { files: [{ name: 'x.json', body: 'good' }], rows: 1 };
      },
    });
    const alerts = recorder();
    await run({ sources: [a], stores, http, alerter: alerts, now: hour(10), log: () => {} });
    fail = true;
    const r1 = await run({ sources: [a], stores, http, alerter: alerts, now: hour(11), log: () => {} });
    expect(seen).toBe('good');
    expect(r1.reports[0].outcome).toBe('failed');
    expect(alerts.sent).toHaveLength(0);
    const r2 = await run({ sources: [a], stores, http, alerter: alerts, now: hour(12), log: () => {} });
    expect(r2.alerts).toBe(1);
    expect(alerts.sent[0]).toMatch(/Source a failed 2 times in a row\. only 3 values/);
    expect(alerts.sent[0]).toMatch(/last good data fetched 2026-10-24 10:00 UTC/);
    const snap = JSON.parse((await read(stores, 'snapshots', 'latest.json'))!) as Snapshot;
    expect(snap.sources.a.files['x.json'].key).toBe('a/2026-10-24T1000Z/x.json.gz');
    const status = JSON.parse((await read(stores, 'snapshots', 'status.json'))!);
    expect(status.sources.a).toMatchObject({ ok: false, failuresInRow: 2, lastError: 'only 3 values' });

    fail = false;
    await run({ sources: [a], stores, http, alerter: alerts, now: hour(14), log: () => {} });
    expect(alerts.sent.at(-1)).toMatch(/working again/);
  });

  it('sends a fetcher’s notice once, again only when it changes, and never counts it as an alert', async () => {
    const stores = tempStores();
    let notice: string | undefined = 'version 2 is out';
    const a = fakeSource('a', () => ({ files: [{ name: 'x.json', body: 'v1' }], rows: 1, ...(notice ? { notice } : {}) }));
    const alerts = recorder();
    const r1 = await run({ sources: [a], stores, http, alerter: alerts, now: hour(10), log: () => {} });
    await run({ sources: [a], stores, http, alerter: alerts, now: hour(11), log: () => {} });
    expect(alerts.sent).toEqual(['ℹ️ geopolitics.tools data: Source a. version 2 is out']);
    expect(r1.alerts).toBe(0);
    notice = 'version 3 is out';
    await run({ sources: [a], stores, http, alerter: alerts, now: hour(12), log: () => {} });
    expect(alerts.sent).toHaveLength(2);
    notice = undefined;
    await run({ sources: [a], stores, http, alerter: alerts, now: hour(13), log: () => {} });
    expect((await loadState(stores)).sources.a.notice).toBeUndefined();
  });

  it('skips sources that are not due or switched off, unless named with --only', async () => {
    const stores = tempStores();
    let calls = 0;
    const daily = fakeSource('d', () => { calls++; return { files: [{ name: 'f', body: String(calls) }], rows: 1 }; }, { every: DAY });
    const off = fakeSource('off', () => { calls += 100; return { files: [{ name: 'f', body: 'x' }], rows: 1 }; }, { enabled: 'waits for an API key' });
    await run({ sources: [daily, off], stores, http, alerter: recorder(), now: hour(1), log: () => {} });
    const r = await run({ sources: [daily, off], stores, http, alerter: recorder(), now: hour(5), log: () => {} });
    expect(r.reports.map((x) => x.outcome)).toEqual(['not due', 'off']);
    expect(calls).toBe(1);
    await run({ sources: [daily, off], stores, http, alerter: recorder(), now: hour(6), only: ['off'], log: () => {} });
    expect(calls).toBe(101);
  });

  it('isolates failures: one broken source does not stop the others', async () => {
    const stores = tempStores();
    const bad = fakeSource('bad', () => { throw new Error('boom'); });
    const good = fakeSource('good', () => ({ files: [{ name: 'f', body: 'ok' }], rows: 1 }));
    const r = await run({ sources: [bad, good], stores, http, alerter: recorder(), now: hour(1), log: () => {} });
    expect(r.reports.map((x) => x.outcome)).toEqual(['failed', 'changed']);
    expect(r.reports[0].transient).toBe(false);
  });

  it('records an HTML error page as a failure that may pass on its own, and a changed JSON format as a real one', async () => {
    const stores = tempStores();
    const alerts = recorder();
    const page = createHttp((async () => new Response('<html>server is currently at capacity</html>')) as unknown as typeof fetch, 0);
    const html = fakeSource('html', () => ({ files: [], rows: 0 }), { fetch: async (ctx) => { await getJson(ctx.http, 'https://x.test/a'); return { files: [], rows: 0 }; } });
    const format = fakeSource('format', async () => { throw new CheckError('no "rows" field in the answer'); });
    const r = await run({ sources: [html, format], stores, http: page, alerter: alerts, now: hour(1), log: () => {} });
    expect(r.reports.map((x) => [x.outcome, x.transient])).toEqual([['failed', true], ['failed', false]]);
    expect(r.reports[0].detail).toMatch(/not JSON from x\.test\/a/);
  });
});

it('saves an unchanged file again before its retention rule would delete the last good copy', async () => {
  const stores = tempStores();
  const a = fakeSource('a', () => ({ files: [{ name: 'f', body: 'same' }], rows: 1 }), { keepDays: 14 });
  await run({ sources: [a], stores, http, alerter: recorder(), now: new Date('2026-10-01T00:00Z'), log: () => {} });
  const r1 = await run({ sources: [a], stores, http, alerter: recorder(), now: new Date('2026-10-05T00:00Z'), log: () => {} });
  expect(r1.reports[0].outcome).toBe('unchanged');
  const r2 = await run({ sources: [a], stores, http, alerter: recorder(), now: new Date('2026-10-09T00:00Z'), log: () => {} });
  // The data is the same; the copy moves, so the run publishes a snapshot that points to it.
  expect(r2.reports[0].outcome).toBe('unchanged');
  expect(r2.changed).toBe(true);
  expect(await stores.raw.get('a/2026-10-09T0000Z/f.gz')).not.toBeNull();
});

it('publishes latest.json on the next run when a run saved its state but could not publish', async () => {
  const stores = tempStores();
  const put = stores.snapshots.put.bind(stores.snapshots);
  let failLatest = true;
  stores.snapshots.put = async (key, body, type) => {
    if (key === 'latest.json' && failLatest) throw new Error('R2 500');
    return put(key, body, type);
  };
  const a = fakeSource('a', () => ({ files: [{ name: 'x.json', body: '{"v":2}' }], rows: 1 }));
  await expect(run({ sources: [a], stores, http, alerter: recorder(), now: hour(10), log: () => {} })).rejects.toThrow('R2 500');
  failLatest = false;
  // The state is written after latest.json, so the failed run saved none, and the next run publishes the data.
  expect(await stores.raw.get('state/status.json')).toBeNull();
  const r = await run({ sources: [a], stores, http, alerter: recorder(), now: hour(11), log: () => {} });
  const snap = JSON.parse((await read(stores, 'snapshots', 'latest.json'))!) as Snapshot;
  expect(Object.keys(snap.sources.a.files)).toEqual(['x.json']);
  expect(r.snapshot).toBe(snap.id);
  const status = JSON.parse((await read(stores, 'snapshots', 'status.json'))!);
  expect(status.snapshot).toBe(snap.id);
});

it('publishes again when latest.json points at an older snapshot than the state', async () => {
  const stores = tempStores();
  let body = 'one';
  const a = fakeSource('a', () => ({ files: [{ name: 'f', body }], rows: 1 }));
  await run({ sources: [a], stores, http, alerter: recorder(), now: hour(1), log: () => {} });
  const old = await stores.snapshots.get('latest.json');
  body = 'two';
  await run({ sources: [a], stores, http, alerter: recorder(), now: hour(2), log: () => {} });
  // latest.json still points at the first snapshot, as after a write that failed.
  await stores.snapshots.put('latest.json', old!, 'application/json');
  const r = await run({ sources: [a], stores, http, alerter: recorder(), now: hour(3), log: () => {} });
  expect(r.changed).toBe(true);
  const snap = JSON.parse((await read(stores, 'snapshots', 'latest.json'))!) as Snapshot;
  expect(snap.sources.a.files.f.key).toBe('a/2026-10-24T0200Z/f.gz');
});

it('keeps a failing source’s last good copy out of its retention rule, so a build can still read it', async () => {
  const stores = tempStores();
  // The lifecycle rule: a copy under the source's prefix is gone 14 days after its run.
  let today = new Date('2026-10-01T00:00Z');
  const get = stores.raw.get.bind(stores.raw);
  stores.raw.get = async (key) => {
    const m = /^a\/(\d{4}-\d{2}-\d{2})T(\d{2})(\d{2})Z\//.exec(key);
    if (m && today.getTime() - Date.parse(`${m[1]}T${m[2]}:${m[3]}Z`) > 14 * DAY * 3_600_000) return null;
    return get(key);
  };
  let works = true;
  const a = fakeSource('a', () => { if (!works) throw new Error('down'); return { files: [{ name: 'f', body: 'good' }], rows: 1 }; }, { keepDays: 14 });
  await run({ sources: [a], stores, http, alerter: recorder(), now: today, log: () => {} });
  works = false;
  for (let d = 1; d <= 30; d++) {
    today = new Date(Date.UTC(2026, 9, 1 + d));
    await run({ sources: [a], stores, http, alerter: recorder(), now: today, log: () => {} });
  }
  const snap = JSON.parse((await read(stores, 'snapshots', 'latest.json'))!) as Snapshot;
  const rec = snap.sources.a.files.f;
  expect(new TextDecoder().decode(gunzipSync((await stores.raw.get(rec.key))!))).toBe('good');
  const st = (await loadState(stores)).sources.a;
  expect(st.files.f.key).toBe(rec.key);
  // Saving the copy again is not a change of data.
  expect(st.lastChange).toBe('2026-10-01T00:00:00.000Z');
  expect(st.failures).toBe(30);
});

it('remembers when a full fetch last succeeded, so the first run of each UTC day can do one', async () => {
  const stores = tempStores();
  const seen: boolean[] = [];
  let fail = false;
  const src = fakeSource('s', () => ({ files: [], rows: 0 }), {
    fetch: async (ctx) => {
      const full = fullDue(ctx);
      seen.push(full);
      if (fail) throw new Error('down');
      return { files: [{ name: 'x.json', body: String(seen.length) }], rows: 1, full };
    },
  });
  const at = async (iso: string) => run({ sources: [src], stores, http, alerter: recorder(), now: new Date(iso), force: true, log: () => {} });
  await at('2026-10-24T03:23:00Z');
  await at('2026-10-24T04:23:00Z');
  fail = true;
  await at('2026-10-25T02:23:00Z');
  fail = false;
  await at('2026-10-25T03:23:00Z');
  await at('2026-10-25T04:23:00Z');
  expect(seen).toEqual([true, false, true, true, false]);
});
