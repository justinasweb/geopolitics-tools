import { describe, expect, it } from 'vitest';
import type { Raw } from '../../src/adapters/core.ts';
import { entries, changes, programmeKey } from '../../src/adapters/sanctions.ts';
import { computeWeek, hasFigures, alertCount, phase5Count, phase5Partial, type WeekInput } from '../../src/lib/week/model.ts';
import { addDays, rollingWeek, isWeekId, isoWeek, lastClosedWeek, prevWeek, weekId, weekRange } from '../../src/lib/week/period.ts';
import * as changesModule from '../../src/lib/week-changes.ts';
import { day, months, pct, range, WEEK_TEXT } from '../../src/i18n/week.en.ts';

// This week: the live page's last 7 days and the closed ISO weeks of the archive, the cards worked out
// from raw files in the sources' own formats, new and still-active alerts, the no-new-data rule, sanctions entries
// added and removed, every range on a page naming the same days, and the words.
process.env.GT_DATA = 'sample';

/** A snapshot's raw files in memory: { 'gdacs/events.json': … }. */
function memRaw(files: Record<string, unknown>): Raw {
  const text = (s: string, f: string) => {
    const v = files[`${s}/${f}`];
    if (v === undefined) throw new Error(`${s}/${f} is not in the snapshot at memory`);
    return typeof v === 'string' ? v : JSON.stringify(v);
  };
  return {
    has: (s, f) => `${s}/${f}` in files,
    list: (s) => Object.keys(files).filter((k) => k.startsWith(`${s}/`)).map((k) => k.slice(s.length + 1)).sort(),
    text,
    json: <T>(s: string, f: string) => JSON.parse(text(s, f)) as T,
  };
}

const gdacs = (id: number, level: string, type: string, iso3: string, from: string, to: string, name = `${type} ${id}`, current = false) => ({
  geometry: { coordinates: [120, 15] },
  properties: { eventtype: type, eventid: id, name, alertlevel: level, iso3, fromdate: from, todate: to, iscurrent: String(current), affectedcountries: [{ iso3 }] },
});
const ged = (id: number, date: string, gw: number) => ({ id, date_start: date, latitude: 1, longitude: 1, type_of_violence: 1, country_id: gw, adm_1: '', best: 1 });
const pink = (cols: Record<string, string>, rows: Record<string, unknown>[]) => ({ columns: cols, data: rows });
const csl = (ids: [string, string][]) => ({ results: ids.map(([id, c]) => ({ id, source: 'Specially Designated Nationals (SDN) - Treasury Department', type: 'Entity', addresses: [{ country: c }] })) });

const files = {
  'gdacs/events.json': {
    features: [
      gdacs(1, 'Red', 'TC', 'PHL', '2026-10-21T04:10:00', '2026-10-23T00:00:00'), // began in the week
      gdacs(2, 'Orange', 'FL', 'NGA', '2026-10-10T00:00:00', '2026-10-23T00:00:00'), // orange before the week: still active
      gdacs(5, 'Orange', 'FL', 'IND', '2026-10-15T00:00:00', '2026-10-22T00:00:00'), // green on Monday: rose in the week
      // One storm as two GDACS events, the second from the day the first ended: merged, still active.
      gdacs(6, 'Red', 'TC', 'IND', '2026-10-14T00:00:00', '2026-10-20T00:00:00', 'MONTHA-26'),
      gdacs(7, 'Red', 'TC', 'BGD', '2026-10-20T00:00:00', '2026-10-22T00:00:00', 'MONTHA-26'),
      gdacs(3, 'Orange', 'EQ', 'PER', '2026-09-01T00:00:00', '2026-09-02T00:00:00'), // ended before the period
      // A drought GDACS last updated weeks ago but lists as current: still active.
      gdacs(20, 'Orange', 'DR', 'SOM', '2025-12-21T00:00:00', '2026-10-01T00:00:00', 'Drought in Somalia', true),
      gdacs(21, 'Orange', 'DR', 'ETH', '2026-04-21T00:00:00', '2026-09-30T00:00:00', 'Drought in Ethiopia', false), // over
      gdacs(4, 'Green', 'TC', 'VNM', '2026-10-20T00:00:00', '2026-10-21T00:00:00'), // not counted
    ],
  },
  'ioda/outage_events.json': { data: [{ location: 'country/CU', start: Date.UTC(2026, 9, 20, 22, 45) / 1000, duration: 9 * 3600, score: 1 }, { location: 'country/IQ', start: Date.UTC(2026, 8, 1) / 1000, duration: 3600, score: 1 }] },
  'ucdp/gedevents_26.0.9.json': { Result: [ged(1, '2026-08-03', 369), ged(2, '2026-08-04', 369), ged(3, '2026-09-01', 369), ged(4, '2026-09-02', 625), ged(5, '2026-09-03', 625), ged(6, '2026-08-05', 625)] },
  'pinksheet/cmo_food_prices.json': pink({ MAIZE: 'Maize' }, [{ period: '2025M09', MAIZE: 200 }, { period: '2026M08', MAIZE: 190 }, { period: '2026M09', MAIZE: 199.5 }]),
  'pinksheet/cmo_metals_prices.json': pink({ GOLD: 'Gold ($/troy oz)' }, [{ period: '2026M08', GOLD: 4000 }, { period: '2026M09', GOLD: 3800 }]),
  'pinksheet/cmo_gas_prices.json': pink({ NGAS_EUR: 'Natural gas, Europe' }, [{ period: '2026M09', NGAS_EUR: 11 }]),
  'csl/consolidated.json': csl([['a', 'RU'], ['b', 'RU'], ['c', 'IR']]),
};
/** The last 7 days to Thursday 22 October 2026: 16–22 October. */
const period = rollingWeek('2026-10-22');
const fresh = { fetched: '2026-10-22T06:00:00Z', changed: '2026-10-21T06:00:00Z' };
const input = (over: Partial<WeekInput> = {}): WeekInput => ({
  raw: memRaw(files), period, made: '2026-10-22T06:00:00Z',
  sources: { gdacs: fresh, ioda: fresh, ucdp: fresh, pinksheet: fresh, csl: fresh },
  baseline: {
    date: '2026-10-16',
    raw: memRaw({
      'csl/consolidated.json': csl([['a', 'RU'], ['z', 'CN']]),
      'gdacs/events.json': { features: [
        gdacs(2, 'Orange', 'FL', 'NGA', '2026-10-10T00:00:00', '2026-10-18T00:00:00'),
        gdacs(5, 'Green', 'FL', 'IND', '2026-10-15T00:00:00', '2026-10-18T00:00:00'),
        gdacs(6, 'Red', 'TC', 'IND', '2026-10-14T00:00:00', '2026-10-18T00:00:00', 'MONTHA-26'),
        gdacs(20, 'Orange', 'DR', 'SOM', '2025-12-21T00:00:00', '2026-10-01T00:00:00', 'Drought in Somalia', true),
      ] },
    }),
  },
  ...over,
});

/** IPC analyses in the API's format: one in force on 22 Oct with people in Phase 5, one over, one new this week. */
const ipcAn = (id: string, country: string, from: string, to: string, p5: number, title = 'Acute Food Insecurity Analysis') => ({
  id, title, country, condition: 'A', ipc_period: 'P', year: 2026, from, to, estimated_population: 1000, population: 1000,
  phases: [700, 100, 100, 100 - p5, p5].map((population, i) => ({ phase: i + 1, population, percentage: population / 1000 })),
});
const ipcNow = [{ ...ipcAn('1', 'SD', 'Oct 2026', 'Jan 2027', 60), population: 5000 }, ipcAn('2', 'SS', 'Apr 2026', 'Jul 2026', 30), ipcAn('3', 'HT', 'Sep 2026', 'Feb 2027', 0)];
const withIpc = (over: Partial<WeekInput> = {}) => {
  const base = input();
  return input({
    raw: memRaw({ ...files, 'ipc/country.json': ipcNow }), sources: { ...base.sources, ipc: fresh },
    baseline: { date: base.baseline!.date, raw: memRaw({ 'ipc/country.json': ipcNow.slice(0, 2) }) }, ...over,
  });
};

describe('weeks and periods', () => {
  it('numbers ISO weeks, including the ones that straddle a new year', () => {
    expect(isoWeek('2026-11-02')).toEqual({ year: 2026, week: 45 });
    expect(weekId('2026-01-01')).toBe('2026-01');
    expect(weekId('2027-01-01')).toBe('2026-53');
    expect(weekId('2024-12-30')).toBe('2025-01');
    expect(weekRange('2026-45')).toEqual({ from: '2026-11-02', to: '2026-11-08' });
    expect(weekRange('2025-01')).toEqual({ from: '2024-12-30', to: '2025-01-05' });
    expect(prevWeek('2026-01')).toBe('2025-52');
    expect(isWeekId('2026-45')).toBe(true);
    expect(isWeekId('2025-53')).toBe(false);
    expect(isWeekId('2026-5')).toBe(false);
  });

  it('closes a week on the Monday after it; the live page covers the last 7 days to the data day', () => {
    expect(lastClosedWeek('2026-11-02T00:23:00Z')).toBe('2026-44');
    expect(lastClosedWeek('2026-11-08')).toBe('2026-44');
    expect(lastClosedWeek('2026-11-09')).toBe('2026-45');
    expect(rollingWeek('2026-10-22')).toEqual({ from: '2026-10-16', to: '2026-10-22' });
    expect(rollingWeek('2026-11-02T00:23:00Z')).toEqual({ from: '2026-10-27', to: '2026-11-02' });
    expect(rollingWeek('2026-01-02')).toEqual({ from: '2025-12-27', to: '2026-01-02' });
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('This week cards', () => {
  const w = computeWeek(input());
  const card = <K extends string>(k: K) => w.cards.find((c) => c.kind === k) as Extract<(typeof w.cards)[number], { kind: K }>;

  it('has a card per source in the snapshot, in the design order, and none for hidden ones', () => {
    expect(w.cards.map((c) => c.kind)).toEqual(['disaster', 'conflict', 'prices', 'outage', 'sanctions']);
    const without = computeWeek(input({ sources: { gdacs: fresh } }));
    expect(without.cards.map((c) => c.kind)).toEqual(['disaster']);
  });

  it('counts the countries with people in IPC Phase 5 in the analyses in force on the last day, and names new analyses', () => {
    const fw = computeWeek(withIpc());
    const f = fw.cards.find((c) => c.kind === 'food')!;
    expect(fw.cards.map((c) => c.kind)).toEqual(['disaster', 'conflict', 'prices', 'food', 'outage', 'sanctions']);
    expect(f).toMatchObject({ day: '2026-10-22', phase5: 1, partial: 1, rows: [{ place: 'SDN', people: 60, from: '2026-10', to: '2027-01', analysed: 1000, population: 5000 }], added: [{ place: 'HTI', system: 'IPC' }] });
    expect(phase5Count(fw)).toBe(1);
    expect(phase5Partial(fw)).toBe(1);
    expect(fw.feed.filter((x) => x.kind === 'food')).toEqual([{ kind: 'food', date: '2026-10-21', place: 'HTI', system: 'IPC', from: '2026-09', to: '2027-02', period: 'projection' }]);
    // Without a copy from the period's first day, no analysis is called new.
    expect(computeWeek(withIpc({ baseline: null })).cards.find((c) => c.kind === 'food')).toMatchObject({ added: null });
  });

  it('says on the food card whose analysis covered part of the country, with the analysis’s own figures', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const words = JSON.stringify(weekPageFor(computeWeek(withIpc()), null).cards);
    expect(words).toContain('Sudan’s analysis covered 1,000 of the 5,000 people IPC counts in the country.');
  });

  it('names a new analysis once, for its latest period, though IPC gives it for each', () => {
    const current = { ...ipcAn('3', 'HT', 'Jul 2026', 'Aug 2026', 0), ipc_period: 'C' };
    const fw = computeWeek(withIpc({ raw: memRaw({ ...files, 'ipc/country.json': [...ipcNow, current] }) }));
    expect(fw.cards.find((c) => c.kind === 'food')).toMatchObject({ added: [{ place: 'HTI', from: '2026-09', period: 'projection' }] });
    expect(fw.feed.filter((x) => x.kind === 'food')).toHaveLength(1);
  });

  it('keeps the Phase 5 count on a quiet food card, without its figures', () => {
    const old = { fetched: '2026-10-22T06:00:00Z', changed: '2026-10-01T06:00:00Z' };
    const fw = computeWeek(withIpc({ sources: { ...input().sources, ipc: old } }));
    expect(fw.cards.find((c) => c.kind === 'food')).toMatchObject({ quiet: true, phase5: 1, rows: [] });
    expect(phase5Count(fw)).toBe(1);
    expect(fw.feed.some((x) => x.kind === 'food')).toBe(false);
  });

  it('builds no shipping card with PortWatch in the snapshot: the card is not built yet', () => {
    const withPortwatch = computeWeek(input({ sources: { gdacs: fresh, ioda: fresh, ucdp: fresh, pinksheet: fresh, csl: fresh, portwatch: fresh } }));
    expect(withPortwatch.cards.map((c) => c.kind)).not.toContain('shipping');
    expect(withPortwatch.feed.map((f) => f.kind as string)).not.toContain('shipping');
  });

  it('counts alerts that began, or rose to orange or red, in the week, and lists the earlier ones still active apart', () => {
    const d = card('disaster');
    expect(d.alerts.map((a) => [a.id, a.level, a.places, a.rose ?? false])).toEqual([['TC1', 'red', ['PHL'], false], ['FL5', 'orange', ['IND'], true]]);
    expect(alertCount(w)).toBe(2);
    expect(d.active.map((a) => [a.id, a.from])).toEqual([['TC6', '2026-10-14'], ['FL2', '2026-10-10'], ['DR20', '2025-12-21']]);
    expect(d.compared).toBe(true);
  });

  it('merges one named storm GDACS keeps as two events, but never generic names of other kinds', () => {
    const tc = card('disaster').active.find((a) => a.type === 'TC')!;
    expect(tc).toMatchObject({ id: 'TC6', level: 'red', from: '2026-10-14', places: ['IND', 'BGD'], merged: ['TC6', 'TC7'] });
    const floods = computeWeek(input({ raw: memRaw({ ...files, 'gdacs/events.json': { features: [
      gdacs(8, 'Orange', 'FL', 'IND', '2026-10-20T00:00:00', '2026-10-21T00:00:00', 'Flood in India'),
      gdacs(9, 'Orange', 'FL', 'IND', '2026-10-21T00:00:00', '2026-10-22T00:00:00', 'Flood in India'),
    ] } }) })).cards.find((c) => c.kind === 'disaster');
    expect(alertCount({ ...w, cards: [floods!] })).toBe(2);
  });

  it('without a GDACS copy from Monday, counts only alerts that began in the week', () => {
    const d = computeWeek(input({ baseline: null })).cards.find((c) => c.kind === 'disaster')!;
    expect(d).toMatchObject({ compared: false });
    expect((d as { alerts: { id: string }[] }).alerts.map((a) => a.id)).toEqual(['TC1']);
  });

  it('compares the latest conflict month with the one before', () => {
    const c = card('conflict');
    expect([c.prev, c.month, c.preliminary]).toEqual(['2026-08', '2026-09', true]);
    expect(c.rows).toEqual([{ place: 'SDN', a: 1, b: 2 }, { place: 'UKR', a: 2, b: 1 }]);
  });

  it('gives each price its month and year change, and leaves out a change it cannot work out', () => {
    const p = card('prices');
    expect(p.month).toBe('2026-09');
    const by = Object.fromEntries(p.rows.map((r) => [r.code, r]));
    expect(by.MAIZE.month).toBeCloseTo(0.05);
    expect(by.MAIZE.year).toBeCloseTo(-0.0025);
    expect(by.GOLD.month).toBeCloseTo(-0.05);
    expect(by.NGAS_EUR).toMatchObject({ month: null, year: null });
  });

  it('lists outages that began in the period, with no cause', () => {
    expect(card('outage').rows).toEqual([{ place: 'CUB', start: '2026-10-20T22:45:00.000Z', hours: 9 }]);
  });

  it('counts sanctions entries added and removed against the earlier copy, and where the added ones are', () => {
    expect(card('sanctions')).toMatchObject({ since: '2026-10-16', lists: [{ list: 'US', added: 2, removed: 1, parts: { sdn: { added: 2, removed: 1 }, entity: { added: 0, removed: 0 } } }], places: [{ place: 'IRN', n: 1 }, { place: 'RUS', n: 1 }] });
    const none = computeWeek(input({ baseline: null })).cards.find((c) => c.kind === 'sanctions')!;
    expect(none).toMatchObject({ since: null, lists: [] });
    expect(hasFigures(none)).toBe(false);
  });

  it('shows no new data, and no figures, for a source that has not changed since the period began', () => {
    const old = { fetched: '2026-10-22T06:00:00Z', changed: '2026-10-02T06:00:00Z' };
    const q = computeWeek(input({ sources: { gdacs: fresh, ioda: fresh, ucdp: old, pinksheet: old, csl: old } }));
    for (const k of ['conflict', 'prices', 'sanctions']) {
      const c = q.cards.find((x) => x.kind === k)!;
      expect(c.quiet, k).toBe(true);
      expect(hasFigures(c)).toBe(false);
    }
    expect(q.cards.find((x) => x.kind === 'prices')).toMatchObject({ rows: [] });
    expect(q.cards.find((x) => x.kind === 'conflict')).toMatchObject({ rows: [], month: '2026-09' });
  });

  it('mixes alerts, outages and releases in the feed, newest first; an archived week keeps its own days', () => {
    expect(w.feed.map((f) => [f.kind, f.date])).toEqual([
      ['disaster', '2026-10-21'], ['conflict', '2026-10-21'], ['prices', '2026-10-21'], ['outage', '2026-10-20'], ['disaster', '2026-10-15'],
      ['disaster', '2026-10-14'], ['disaster', '2026-10-10'],
    ]);
    expect(w.feed[0]).toMatchObject({ time: '04:10' });
    const week = computeWeek(input({ week: '2026-43', period: weekRange('2026-43'), feedFrom: weekRange('2026-43').from }));
    expect(week.week).toBe('2026-43');
    expect(week.feed.every((f) => f.date >= '2026-10-19')).toBe(true);
  });
});

describe('sanctions entries', () => {
  it('reads every list by its own id, US from the SDN list and the Entity List only', () => {
    const e = entries(memRaw({
      'csl/consolidated.json': { results: [{ id: 'x', source: 'Entity List (EL) - Bureau of Industry and Security', addresses: [{ country: 'CN' }] }, { id: 'y', source: 'Denied Persons List (DPL) - Bureau of Industry and Security' }] },
      'uk-sanctions/sanctions.csv': 'Unique ID,Designation Type,Regime Name,Date Designated,Address Country,Nationality(/ies)\nUK1,Entity,Russia,2023-01-01,Russia,\nUK1,Entity,Russia,2023-01-01,Russia,\nUK2,Individual,Iran,2023-01-01,,Iran\n',
    }));
    expect([...e.US!]).toEqual([['x', 'CHN']]);
    expect([...e.UK!]).toEqual([['UK1', 'RUS'], ['UK2', 'IRN']]);
    expect(e.EU).toBeUndefined();
    expect(changes({ UK: new Map([['UK1', 'RUS']]) }, e)).toEqual([{ list: 'UK', added: ['UK2'], removed: [], places: ['IRN'], programmes: ['Iran'], types: ['person'] }]);
  });

  it('keeps the SDN list and the Entity List apart within the US count: added by the list now, removed by the list then', () => {
    const sdn = 'Specially Designated Nationals (SDN) - Treasury Department';
    const el = 'Entity List (EL) - Bureau of Industry and Security';
    const before = entries(memRaw({ 'csl/consolidated.json': { results: [{ id: 'a', source: sdn }, { id: 'b', source: el }, { id: 'c', source: el }] } }));
    const after = entries(memRaw({ 'csl/consolidated.json': { results: [{ id: 'a', source: sdn }, { id: 'd', source: sdn }, { id: 'e', source: el }] } }));
    expect(changes(before, after)).toEqual([{ list: 'US', added: ['d', 'e'], removed: ['b', 'c'], places: [null, null], programmes: ['', 'ENTITY-LIST'], types: ['entity', 'entity'], parts: { sdn: { added: ['d'], removed: [] }, entity: { added: ['e'], removed: ['b', 'c'] } } }]);
  });
});

describe('This week words', () => {
  it('writes dates, ranges and changes as the designs do', () => {
    expect(day('2026-10-21')).toBe('21 Oct');
    expect(day('2026-10-21', { long: true })).toBe('21 October 2026');
    expect(range('2026-10-15', '2026-10-21')).toBe('15–21 Oct 2026');
    expect(range('2026-09-28', '2026-10-04')).toBe('28 Sep – 4 Oct 2026');
    expect(range('2025-12-29', '2026-01-04')).toBe('29 Dec 2025 – 4 Jan 2026');
    expect(range('2026-10-15', '2026-10-21', { long: true })).toBe('15–21 October 2026');
    expect(range('2026-10-15', '2026-10-21', { year: false })).toBe('15–21 Oct');
    expect(months('2026-08', '2026-09')).toBe('Aug–Sep 2026');
    expect(pct(0.05)).toBe('+5.0%');
    expect(pct(-0.031)).toBe('−3.1%');
  });

  it('states findings as directions and counts, never as verdicts', () => {
    const W = WEEK_TEXT;
    expect(W.alertsHead(7, 1)).toBe('7 new orange and red alerts, one of them red');
    expect(W.alertsHead(0, 0)).toBe('No new orange or red alerts');
    expect(W.alertsHead(2, 2)).toBe('2 new red alerts');
    expect(W.conflictHead('Ukraine', ['Sudan', 'Syria'], 'August', 'September 2026')).toBe('Most events in Ukraine; Sudan and Syria up on August');
    expect(W.pricesHead({ name: 'Gold', c: 0.05 }, { name: 'Natural gas, Europe', c: -0.03 }, 'September 2026')).toBe('Gold up 5% on the month, natural gas, Europe down 3%');
    const lists = (...counts: [number, number][]) => ['US', 'EU', 'UK'].map((name, i) => ({ name, added: counts[i][0], removed: counts[i][1] }));
    expect(W.sanctionsHead(lists([79, 0], [0, 0], [0, 0]))).toBe('79 entries added to US lists; EU and UK lists unchanged');
    expect(W.sanctionsHead(lists([61, 7], [3, 0], [0, 0]))).toBe('64 entries added to US and EU lists, 7 removed from US lists; UK lists unchanged');
    expect(W.sanctionsHead(lists([0, 1], [0, 0], [0, 0]))).toBe('1 entry removed from US lists; EU and UK lists unchanged');
    expect(W.sanctionsHead(lists([2, 0], [1, 0], [4, 0]))).toBe('7 entries added to US, EU and UK lists');
    expect(W.sanctionsHead(lists([0, 0], [0, 0], [0, 0]))).toBe('No entries added to or removed from US, EU and UK sanctions lists');
    expect(W.outagesHead(1)).toBe('1 national-scale internet outage');
    const all = JSON.stringify(Object.values(W).map(String)).toLowerCase();
    expect(all).not.toMatch(/famine|dominant|vulnerable|cause:/);
  });
});

describe('This week pages name one range everywhere', () => {
  /** A week's files with one alert, one outage and the lists, dated inside the given week. */
  const weekFiles = (d: string) => ({
    'gdacs/events.json': { features: [
      gdacs(11, 'Red', 'TC', 'PHL', `${d}T04:00:00`, `${d}T08:00:00`),
      // Fourteen countries: three shown, the rest behind "+ 11 more".
      { ...gdacs(12, 'Orange', 'DR', 'ETH', `${d}T00:00:00`, `${d}T00:00:00`), properties: { ...gdacs(12, 'Orange', 'DR', 'ETH', `${d}T00:00:00`, `${d}T00:00:00`).properties,
        affectedcountries: ['ETH', 'KEN', 'SOM', 'SDN', 'SSD', 'UGA', 'TZA', 'RWA', 'BDI', 'ERI', 'DJI', 'YEM', 'OMN', 'SAU'].map((iso3) => ({ iso3 })) } },
    ] },
    'ioda/outage_events.json': { data: [{ location: 'country/CU', start: Date.parse(`${d}T10:00:00Z`) / 1000, duration: 3600, score: 1 }] },
    'csl/consolidated.json': csl([['a', 'RU']]),
  });
  const pageFor = async (made: string, week?: string) => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const p = week ? weekRange(week) : rollingWeek(made);
    const src = { fetched: `${made}T06:00:00Z`, changed: `${made}T06:00:00Z` };
    const w = computeWeek({
      raw: memRaw(weekFiles(made)), period: p, made: `${made}T06:00:00Z`, week, feedFrom: week ? p.from : undefined,
      sources: { gdacs: src, ioda: src, csl: src },
      baseline: { date: p.from, raw: memRaw({ 'csl/consolidated.json': csl([]) }) },
    });
    return weekPageFor(w, week ?? null);
  };
  it('an archived week without the earlier copies says so in the past, promising nothing; the live page says what comes', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const made = '2026-10-31';
    const page = (week?: string) => {
      const p = week ? weekRange(week) : rollingWeek(made);
      const src = { fetched: `${made}T06:00:00Z`, changed: `${made}T06:00:00Z` };
      return weekPageFor(computeWeek({ raw: memRaw(weekFiles(made)), period: p, made: `${made}T06:00:00Z`, week, feedFrom: week ? p.from : undefined, sources: { gdacs: src, ioda: src, csl: src }, baseline: null }), week ?? null);
    };
    const words = (m: ReturnType<typeof page>) => JSON.stringify(m.cards);
    expect(words(page('2026-44'))).not.toMatch(/from now on|compare yet/);
    expect(words(page('2026-44'))).toMatch(/no copy of GDACS’s alerts from the week’s first day was kept/);
    expect(words(page())).toMatch(/one is kept every day from now on/);
  });

  const check = (m: Awaited<ReturnType<typeof pageFor>>, long: string, short: string, id?: string) => {
    expect(m.title).toBe(id ? `Week ${Number(id.slice(5))}: ${long}` : `Last 7 days: ${long}`);
    expect(m.rangeText).toBe(long);
    expect(m.counts.map((c) => c.source)).toEqual([`GDACS · ${short}`]);
    for (const c of m.cards) expect(c.period, c.kind).toBe(short);
    // The live page links to the last four closed weeks by name (the sample build has week 42); an archived week does not.
    expect(m.nav.recent).toEqual(id ? [] : [{ href: '/this-week/2026-42', label: 'Week 42, 12–18 Oct' }]);
  };

  it('across two months: the last 7 days, and the closed ISO week Monday to Sunday', { timeout: 30_000 }, async () => {
    check(await pageFor('2026-11-02'), '27 October – 2 November 2026', '27 Oct – 2 Nov 2026');
    check(await pageFor('2026-10-31'), '25–31 October 2026', '25–31 Oct 2026');
    check(await pageFor('2026-10-31', '2026-44'), '26 October – 1 November 2026', '26 Oct – 1 Nov 2026', '2026-44');
  });

  it('ISO week 1 across a new year', async () => {
    check(await pageFor('2026-01-02'), '27 December 2025 – 2 January 2026', '27 Dec 2025 – 2 Jan 2026');
    check(await pageFor('2026-01-02', '2026-01'), '29 December 2025 – 4 January 2026', '29 Dec 2025 – 4 Jan 2026', '2026-01');
  });

  it('lists what changed, one row per change in the reader’s order, each linking to its card, and drops cards with no change', async () => {
    const m = await pageFor('2026-10-31');
    // GDACS and IODA are in the sample build's snapshot; the Pink Sheet and UCDP are not given here, and the baseline copy has no entries.
    expect(m.changes.map((r) => r.kind)).toEqual(['disaster', 'disaster', 'outage', 'sanctions']);
    expect(m.changes[0]).toMatchObject({ text: 'Red alert: tropical cyclone, Philippines', source: 'GDACS', anchor: 'wk-disaster', label: 'Disaster' });
    expect(m.changes.find((r) => r.kind === 'sanctions')!.text).toBe('US SDN list and Entity List: 1 added');
    // IODA is withheld: its outage is named, with no count.
    expect(m.changes.find((r) => r.kind === 'outage')!.text).toBe('Internet outage began in Cuba');
    for (const r of m.changes) expect(m.cards.map((c) => c.id), r.text).toContain(r.anchor);
    expect(JSON.stringify(m.changes)).not.toMatch(/\b0 (added|removed)\b/);
  });

  it('names a source with nothing new in one line, and draws no card for it', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const made = '2026-10-31';
    const p = rollingWeek(made);
    const old = { fetched: `${made}T06:00:00Z`, changed: '2026-10-02T06:00:00Z' };
    const m = weekPageFor(computeWeek({ raw: memRaw(weekFiles(made)), period: p, made: `${made}T06:00:00Z`, sources: { gdacs: old, ioda: old, csl: old }, baseline: null }), null);
    expect(m.changes).toEqual([]);
    expect(m.cards).toEqual([]);
    expect(m.quiet.map((q) => q.name)).toEqual(['GDACS disaster alerts', 'IODA outages', 'Sanctions lists']);
    expect(m.quiet[0]).toMatchObject({ detail: 'no new data since 2 Oct', href: expect.stringMatching(/^(\/|https:)/) });
    expect(WEEK_TEXT.noChanges('in the last 7 days')).toBe('No source reported a new event or release in these 7 days.');
    expect(WEEK_TEXT.noChanges('this week')).toBe('No source reported a new event or release in this week.');
  });

  it('leaves a sanctions list that did not move out of the table (the headline names it as unchanged)', async () => {
    const m = await pageFor('2026-10-31');
    const c = m.cards.find((x) => x.kind === 'sanctions')!;
    const body = c.body as { rows: { head: string }[] };
    expect(body.rows.map((r) => r.head)).toEqual(['United States']);
  });

  it('keeps the alerts that began earlier behind a closed disclosure with their counts in its summary', () => {
    expect(WEEK_TEXT.activeSummary(0, 5, 'in the last 7 days')).toBe('5 orange alerts still active, began before these 7 days');
    expect(WEEK_TEXT.activeSummary(2, 1, 'this week')).toBe('2 red and 1 orange alerts still active, began before this week');
    expect(WEEK_TEXT.activeSummary(1, 0, 'this week')).toBe('1 red alert still active, began before this week');
  });

  it('skips a row when an old week lacks the field, never showing 0', () => {
    const { summarize } = changesModule;
    const src = { fetched: '2026-11-08T00:00:00Z', changed: '2026-11-08T00:00:00Z' };
    const old = { kind: 'food', src, quiet: false, day: '2026-11-08', phase5: 1, rows: [], added: null } as never;
    expect(summarize(old)).toEqual({ rows: [], quiet: null });
    const noTotal = { kind: 'conflict', src, quiet: false, month: '2026-10', prev: '2026-09', preliminary: false, rows: [] } as never;
    expect(summarize(noTotal)).toEqual({ rows: [], quiet: null });
  });

  it('folds a long country list after three: "+ 11 more"', async () => {
    const m = await pageFor('2026-10-31');
    const body = m.cards.find((c) => c.kind === 'disaster')!.body as { rows: { what: string; places: string[]; more: { text: string; places: string } | null }[] };
    const dr = body.rows.find((r) => r.what === 'Drought')!;
    expect(dr.places).toEqual(['Ethiopia', 'Kenya', 'Somalia']);
    expect(dr.more?.text).toBe('+ 11 more');
    expect(dr.more?.places.split(', ')).toHaveLength(11);
    expect(m.feed.find((f) => f.text.startsWith('Orange alert: drought'))?.text).toBe('Orange alert: drought, Ethiopia, Kenya, Somalia and 11 more');
  });
});

describe('This week earthquakes (USGS)', () => {
  const quake = (id: string, mag: number, at: string, lon: number, lat: number, depth: number, place: string) => ({
    type: 'Feature', id, geometry: { type: 'Point', coordinates: [lon, lat, depth] },
    properties: { mag, place, time: Date.parse(at), title: `M ${mag} - ${place}`, alert: null, tsunami: 0 },
  });
  const catalogue = (list: ReturnType<typeof quake>[]) => ({ type: 'FeatureCollection', features: list });
  const usgsFresh = { fetched: '2026-10-22T06:00:00Z', changed: '2026-10-22T05:00:00Z' };
  const withQuakes = (list: ReturnType<typeof quake>[], over: Partial<WeekInput> = {}) => {
    const base = input();
    return computeWeek(input({ raw: memRaw({ ...files, 'usgs-quakes/earthquakes.json': catalogue(list) }), sources: { ...base.sources, 'usgs-quakes': usgsFresh }, ...over }));
  };
  const big = [
    quake('us1', 6.4, '2026-10-20T03:15:00Z', 140, 36, 35.4, '10 km E of Somewhere, Japan'),
    quake('us2', 7.1, '2026-10-18T22:01:00Z', -75, -25, 18, 'South Pacific Ocean'),
    quake('us3', 6.0, '2026-10-21T11:00:00Z', 140, 36, 10, 'Near the coast, Japan'),
    quake('old', 6.8, '2026-10-01T00:00:00Z', 140, 36, 10, 'Before the week, Japan'),
    quake('small', 5.7, '2026-10-19T00:00:00Z', 140, 36, 10, 'Small one, Japan'),
  ];
  const disaster = (w: ReturnType<typeof computeWeek>) => w.cards.find((c) => c.kind === 'disaster') as Extract<(typeof w.cards)[number], { kind: 'disaster' }>;

  it('keeps the period’s earthquakes of magnitude 6 or more, largest first, with time, depth and place', () => {
    const q = disaster(withQuakes(big)).quakes!;
    expect(q).toMatchObject({ minMag: 6, total: 3 });
    expect(q.items.map((x) => [x.id, x.mag, x.time, x.depth])).toEqual([['us2', 7.1, '2026-10-18T22:01Z', 18], ['us1', 6.4, '2026-10-20T03:15Z', 35], ['us3', 6, '2026-10-21T11:00Z', 10]]);
    expect(q.items[1].place).toBe('JPN');
    expect(q.items[0].place).toBeNull();
    expect(q.items[0].name).toBe('South Pacific Ocean');
  });

  it('falls back to magnitude 5.5 when fewer than three reach 6', () => {
    const q = disaster(withQuakes(big.slice(0, 2).concat(big[4]))).quakes!;
    expect(q).toMatchObject({ minMag: 5.5, total: 3 });
    expect(disaster(withQuakes([big[0], big[3]])).quakes).toMatchObject({ minMag: 5.5, total: 1 });
  });

  it('has no earthquakes part when none happened in the period, the catalogue is absent or has not changed', () => {
    expect(disaster(withQuakes([big[3]])).quakes).toBeUndefined();
    expect(disaster(computeWeek(input())).quakes).toBeUndefined();
    const old = { fetched: '2026-10-22T06:00:00Z', changed: '2026-10-02T06:00:00Z' };
    const base = input();
    const w = computeWeek(input({ raw: memRaw({ ...files, 'usgs-quakes/earthquakes.json': catalogue(big) }), sources: { ...base.sources, 'usgs-quakes': old } }));
    expect(disaster(w).quakes).toBeUndefined();
  });

  it('adds rows to What changed, each with the USGS event page, and the disaster card names them', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const m = weekPageFor(withQuakes(big), null);
    const rows = m.changes.filter((r) => r.text.startsWith('Earthquake'));
    expect(rows.map((r) => r.text)).toEqual(['Earthquake M7.1, South Pacific Ocean, depth 18 km', 'Earthquake M6.4, Japan, depth 35 km', 'Earthquake M6.0, Japan, depth 10 km']);
    expect(rows[0]).toMatchObject({ source: 'USGS Earthquake Hazards Program', date: '18 Oct', datetime: '2026-10-18', anchor: 'wk-disaster' });
    expect(rows[1].links![0]).toEqual({ text: 'USGS event page', href: 'https://earthquake.usgs.gov/earthquakes/eventpage/us1' });
    const card = m.cards.find((c) => c.kind === 'disaster')!;
    expect(card.headline).toMatch(/3 earthquakes of magnitude 6 or more$/);
    expect(JSON.stringify(card.body)).toContain('M6.4, Japan, depth 35 km');
  });

  it('draws the card for earthquakes alone when GDACS has nothing new, and names the 5.5 fallback in its note', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const old = { fetched: '2026-10-22T06:00:00Z', changed: '2026-10-02T06:00:00Z' };
    const base = input();
    const w = computeWeek(input({ raw: memRaw({ ...files, 'usgs-quakes/earthquakes.json': catalogue([big[4]]) }), sources: { ...base.sources, gdacs: old, 'usgs-quakes': usgsFresh } }));
    const m = weekPageFor(w, null);
    expect(m.changes.map((r) => r.text)).toContain('Earthquake M5.7, Japan, depth 10 km');
    expect(m.quiet.map((x) => x.name)).not.toContain('GDACS disaster alerts');
    expect(m.cards.find((c) => c.kind === 'disaster')!.headline).toBe('1 earthquake of magnitude 5.5 or more');
    expect(JSON.stringify(m.cards)).toMatch(/fewer than three reached magnitude 6/);
  });

  it('gives the summary a count and each earthquake’s magnitude and depth; a week frozen without them gives none', async () => {
    const { weekFacts } = await import('../../src/lib/ai/week-facts.ts');
    const w = withQuakes(big);
    const f = weekFacts('2026-43', { ...w, week: '2026-43' }, () => false).facts.filter((x) => x.id.startsWith('quake'));
    expect(f.map((x) => [x.id, x.value, x.unit])).toEqual([
      ['quakes', 3, 'earthquakes'], ['quakes-threshold', 6, 'magnitude'], ['quake-1', 7.1, 'magnitude'], ['quake-1-depth', 18, 'km'], ['quake-2', 6.4, 'magnitude'], ['quake-2-depth', 35, 'km'], ['quake-3', 6, 'magnitude'], ['quake-3-depth', 10, 'km'],
    ]);
    const frozen = { ...w, cards: w.cards.map((c) => (c.kind === 'disaster' ? { ...c, quakes: undefined } : c)) };
    expect(weekFacts('2026-43', frozen, () => false).facts.filter((x) => x.id.startsWith('quake'))).toEqual([]);
    expect(JSON.stringify(f)).not.toMatch(/\b0 earthquakes/);
  });

  it('shows one row for a quake and its GDACS earthquake alert (within an hour and 100 km), with the level, and no separate GDACS row', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const gd = (id: number, level: string, at: string) => gdacs(id, level, 'EQ', 'PHL', at, at);
    const raw = memRaw({
      ...files,
      'gdacs/events.json': { features: [...files['gdacs/events.json'].features, gd(30, 'Orange', '2026-10-20T03:40:00'), gd(31, 'Red', '2026-10-19T10:00:00')] },
      // us1 sits where GDACS puts its alerts (120, 15), 25 minutes before alert 30; us2 is the same place a day from alert 31.
      'usgs-quakes/earthquakes.json': catalogue([quake('us1', 6.4, '2026-10-20T03:15:00Z', 120, 15, 35, 'Luzon, Philippines'), quake('us2', 6.2, '2026-10-18T10:00:00Z', 120, 15, 20, 'Luzon, Philippines'), quake('us3', 6.1, '2026-10-17T10:00:00Z', 60, 15, 20, 'Arabian Sea')]),
    });
    const base = input();
    const w = computeWeek(input({ raw, baseline: null, sources: { ...base.sources, 'usgs-quakes': usgsFresh } }));
    expect(disaster(w).quakes!.items.map((q) => [q.id, q.gdacs])).toEqual([['us1', { id: 'EQ30', level: 'orange' }], ['us2', undefined], ['us3', undefined]]);
    const m = weekPageFor(w, null);
    const texts = m.changes.map((r) => r.text);
    expect(texts).toContain('Earthquake M6.4, Philippines, depth 35 km (GDACS: orange alert)');
    expect(texts).toContain('Earthquake M6.2, Philippines, depth 20 km');
    // The matched alert has no row of its own; the unmatched red one (a day from its quake) keeps its.
    expect(texts.filter((t) => /alert: earthquake/.test(t))).toEqual(['Red alert: earthquake, Philippines']);
    const row = m.changes.find((r) => r.text.includes('GDACS: orange'))!;
    expect(row.source).toBe('USGS Earthquake Hazards Program; GDACS');
    expect(row.links!.map((l) => l.text)).toEqual(['USGS event page', 'GDACS report', 'Disasters map']);
    expect(row.links![1].href).toBe('https://www.gdacs.org/report.aspx?eventtype=EQ&eventid=30');
  });

  it('puts earthquakes of magnitude 6 or more in the Latest feed, with their USGS page, and none from a week without the catalogue', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const m = weekPageFor(withQuakes(big), null);
    const f = m.feed.filter((x) => x.kind === 'quake');
    // The feed reaches back 30 days on the live page: the 1 October one is in it, the 5.7 is not.
    expect(f.map((x) => x.text)).toEqual(['Earthquake M6.0, Japan, depth 10 km', 'Earthquake M6.4, Japan, depth 35 km', 'Earthquake M7.1, South Pacific Ocean, depth 18 km', 'Earthquake M6.8, Japan, depth 10 km']);
    expect(f[0]).toMatchObject({ label: 'Earthquake', source: 'USGS', href: 'https://earthquake.usgs.gov/earthquakes/eventpage/us3', time: '11:00 UTC' });
    expect(m.feedKinds).toContain('quake');
    expect(weekPageFor(computeWeek(input()), null).feed.some((x) => x.kind === 'quake')).toBe(false);
  });

  it('keeps the GDACS alert of a quake past the five rows: only quakes that have a row absorb their alert', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const gd = (id: number, at: string) => gdacs(id, 'Orange', 'EQ', 'PHL', at, at);
    // Six quakes at (120, 15), 6.9 down to 6.4; the GDACS alert 40 matches the smallest, the sixth, which gets no row of its own.
    const six = Array.from({ length: 6 }, (_, i) => quake(`s${i}`, 6.9 - i / 10, `2026-10-${17 + i}T04:00:00Z`, 120, 15, 20, 'Luzon, Philippines'));
    const raw = memRaw({
      ...files,
      'gdacs/events.json': { features: [...files['gdacs/events.json'].features, gd(40, '2026-10-22T04:20:00')] },
      'usgs-quakes/earthquakes.json': catalogue(six),
    });
    const base = input();
    const m = weekPageFor(computeWeek(input({ raw, baseline: null, sources: { ...base.sources, 'usgs-quakes': usgsFresh } })), null, null);
    const texts = m.changes.map((r) => r.text);
    expect(texts.filter((t) => t.startsWith('Earthquake M')).length).toBe(5);
    expect(texts).toContain('And 1 more earthquake');
    expect(texts).toContain('Orange alert: earthquake, Philippines');
  });

  it('lists an earthquake once in the Latest feed when GDACS has an alert for it', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const raw = memRaw({
      ...files,
      'gdacs/events.json': { features: [...files['gdacs/events.json'].features, gdacs(41, 'Orange', 'EQ', 'PHL', '2026-10-20T03:40:00', '2026-10-20T03:40:00')] },
      'usgs-quakes/earthquakes.json': catalogue([quake('us1', 6.4, '2026-10-20T03:15:00Z', 120, 15, 35, 'Luzon, Philippines')]),
    });
    const base = input();
    const m = weekPageFor(computeWeek(input({ raw, sources: { ...base.sources, 'usgs-quakes': usgsFresh } })), null, null);
    const eq = m.feed.filter((f) => /arthquake/.test(f.text));
    expect(eq.map((f) => f.text)).toEqual(['Earthquake M6.4, Philippines, depth 35 km']);
  });

  it('keeps a quiet GDACS card’s facts and digest counts to GDACS, with the earthquakes’ facts apart', async () => {
    const { weekFacts, weekCounts } = await import('../../src/lib/ai/week-facts.ts');
    const { weekIndexed } = await import('../../src/lib/week.ts');
    const old = { fetched: '2026-10-22T06:00:00Z', changed: '2026-10-02T06:00:00Z' };
    const base = input();
    const w = computeWeek(input({ raw: memRaw({ ...files, 'usgs-quakes/earthquakes.json': catalogue(big) }), sources: { ...base.sources, gdacs: old, 'usgs-quakes': usgsFresh } }));
    expect(disaster(w)).toMatchObject({ quiet: true });
    expect(disaster(w).quakes).toBeDefined();
    const ids = weekFacts('2026-43', { ...w, week: '2026-43' }, () => false).facts.map((f) => f.id);
    expect(ids).not.toContain('alerts');
    expect(ids).toContain('quakes');
    expect(weekCounts({ ...w, week: '2026-43' }).some((c) => c.kind === 'disaster')).toBe(false);
    expect(weekIndexed({ ...w, cards: [disaster(w)] })).toBe(true);
  });

  it('keeps ten in the file and says how many more the map has', () => {
    const many = Array.from({ length: 14 }, (_, i) => quake(`m${i}`, 6 + i / 100, `2026-10-${17 + (i % 5)}T0${i % 9}:00:00Z`, 140, 36, 10, 'Somewhere, Japan'));
    expect(disaster(withQuakes(many)).quakes).toMatchObject({ total: 14, items: expect.any(Array) });
    expect(disaster(withQuakes(many)).quakes!.items).toHaveLength(10);
  });
});

describe('This week shipping card (IMF PortWatch)', () => {
  const DAY_MS = 864e5;
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  /** Daily rows for one chokepoint, `n(date)` ships a day. */
  const rows = (id: string, name: string, from: string, to: string, n: (d: string) => number) => {
    const out: { attributes: Record<string, unknown> }[] = [];
    for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += DAY_MS) out.push({ attributes: { date: iso(t), portid: id, portname: name, n_total: n(iso(t)), n_tanker: n(iso(t)), n_container: 0, n_dry_bulk: 0, n_general_cargo: 0, n_roro: 0 } });
    return out;
  };
  const LAST = '2026-10-15'; // PortWatch's counts end a week before the fetch of 22 October
  const meta = { features: [['c1', 'Strait of Hormuz'], ['c2', 'Suez Canal'], ['c3', 'Kerch Strait']].map(([portid, portname], i) => ({ attributes: { portid, portname, lat: 10 + i, lon: 20 + i } })) };
  const pw = (over: Record<string, (d: string) => number> = {}) => ({
    'portwatch/chokepoints.json': meta,
    'portwatch/chokepoints_daily.json': { features: [
      ...rows('c1', 'Strait of Hormuz', '2022-10-01', LAST, over.c1 ?? ((d) => (d >= '2026-10-09' ? 20 : 100))),
      ...rows('c2', 'Suez Canal', '2022-10-01', LAST, over.c2 ?? (() => 50)),
      ...rows('c3', 'Kerch Strait', '2022-10-01', LAST, over.c3 ?? ((d) => (d >= '2026-10-09' ? (d === '2026-10-10' ? 2 : 0) : 10))),
    ] },
  });
  const withPw = (raw = pw(), over: Partial<WeekInput> = {}) => {
    const base = input();
    return computeWeek(input({ raw: memRaw({ ...files, ...raw }), sources: { ...base.sources, portwatch: { fetched: '2026-10-22T05:00:00Z', changed: '2026-10-21T05:00:00Z' } }, ...over }));
  };
  const ship = (w: ReturnType<typeof computeWeek>) => w.cards.find((c) => c.kind === 'shipping') as Extract<(typeof w.cards)[number], { kind: 'shipping' }>;

  it('lists the chokepoints at least 10% below their usual level, furthest first, for the days PortWatch’s counts cover', () => {
    const c = ship(withPw());
    expect(c).toMatchObject({ from: '2026-10-09', to: LAST, tracked: 3, quiet: false });
    expect(c.rows.map((r) => [r.slug, r.status, Math.round(r.change * 100), r.total])).toEqual([['kerch-strait', 'disrupted', -97, 2], ['strait-of-hormuz', 'disrupted', -80, 140]]);
  });

  it('gives one summary row (N of M below usual on PortWatch’s days, the disrupted ones named) and no row per chokepoint when there is no previous frozen week with a shipping card', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    for (const previous of [null, computeWeek(input())] as const) {
      const m = weekPageFor(withPw(), null, previous);
      const rows = m.changes.filter((r) => r.kind === 'shipping');
      expect(rows.map((r) => r.text)).toEqual(['2 of 3 chokepoints below their usual level on 9–15 Oct 2026; 2 disrupted: Kerch Strait and Strait of Hormuz. PortWatch warns that jammed, faked or switched-off ship signals affect this count.']);
      expect(rows[0]).toMatchObject({ source: 'IMF PortWatch', datetime: LAST, anchor: 'wk-shipping' });
      expect(rows[0].fresh).toBeUndefined();
      expect(rows[0].detail).toBe('No shipping card from the previous week to compare with, so no chokepoint is marked new.');
    }
  });

  it('names at most three disrupted chokepoints, then "and N more"', () => {
    expect(WEEK_TEXT.change.shippingSummary(10, 28, '9–15 Oct 2026', ['A', 'B', 'C'], 5)).toBe('10 of 28 chokepoints below their usual level on 9–15 Oct 2026; 5 disrupted: A, B, C and 2 more');
    expect(WEEK_TEXT.change.shippingSummary(4, 28, '9–15 Oct 2026', [], 0)).toBe('4 of 28 chokepoints below their usual level on 9–15 Oct 2026');
  });

  it('adds a "New" row for each chokepoint newly below or disrupted since the previous frozen week’s card, and none for those already there', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    // Last week: Suez below (−20%), Hormuz below (−20%); this week Hormuz is disrupted (−80%), Kerch is new, Suez recovered.
    const lastWeek = withPw(pw({ c1: () => 80, c2: () => 40, c3: () => 10 }), { period: weekRange('2026-42') });
    const before = ship(lastWeek);
    const prevCard = { ...before, rows: [{ ...ship(withPw()).rows[1], status: 'below' as const, change: -0.2 }, { ...ship(withPw()).rows[1], slug: 'suez-canal', name: 'Suez Canal', status: 'below' as const, change: -0.2 }] };
    const previous = { ...lastWeek, cards: [prevCard] };
    const m = weekPageFor(withPw(), null, previous as never);
    const rows = m.changes.filter((r) => r.kind === 'shipping');
    expect(rows.map((r) => [!!r.fresh, r.text.split(':')[0]])).toEqual([[false, '2 of 3 chokepoints below their usual level on 9–15 Oct 2026; 2 disrupted'], [true, 'Kerch Strait'], [true, 'Strait of Hormuz']]);
    expect(rows[2].text).toMatch(/^Strait of Hormuz: 20 crossings a day on 9–15 Oct 2026, 80% below the 2023–25 median\. PortWatch warns/);
    expect(rows[1].text).toMatch(/^Kerch Strait: 2 crossings on 9–15 Oct 2026, 97% below/);
    expect(rows[1].anchor).toBe('wk-shipping');
    // With a previous week's card to compare with, the summary needs no note about a missing one.
    expect(rows[0].detail).toBeUndefined();
    // A previous card with no figures (PortWatch had not changed) is not a baseline: only the summary.
    const quietPrev = { ...lastWeek, cards: [{ ...prevCard, quiet: true, rows: [] }] };
    expect(weekPageFor(withPw(), null, quietPrev as never).changes.filter((r) => r.kind === 'shipping')).toHaveLength(1);
  });

  it('names those days, not the week’s, in the card and the facts', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const m = weekPageFor(withPw(), null, null);
    const card = m.cards.find((c) => c.kind === 'shipping')!;
    expect(card.headline).toBe('2 of 3 chokepoints with at least 10% fewer crossings than usual');
    expect(card.period).toBe('9–15 Oct 2026');
    expect(JSON.stringify(card.body)).toContain('not the week’s days');
    const { weekFacts } = await import('../../src/lib/ai/week-facts.ts');
    const f = weekFacts('2026-43', { ...withPw(), week: '2026-43' }, () => false);
    expect(f.facts.find((x) => x.id === 'chokepoints-below')).toMatchObject({ value: 2, unit: 'chokepoints', period: LAST });
    expect(f.facts.find((x) => x.id === 'chokepoint-2-change')).toMatchObject({ value: 80, unit: '% below the usual level' });
    expect(f.names).toContain('the Strait of Hormuz');
  });

  it('draws no card and names the source in the No new data line when none is below usual or PortWatch has not changed', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const none = weekPageFor(withPw(pw({ c1: () => 100, c2: () => 50, c3: () => 10 })), null);
    expect(none.cards.map((c) => c.kind)).not.toContain('shipping');
    expect(none.quiet.find((q) => q.name === 'IMF PortWatch chokepoints')!.detail).toBe('no chokepoint 10% or more below its usual level, 9–15 Oct 2026');
    const base = input();
    const old = weekPageFor(computeWeek(input({ raw: memRaw({ ...files, ...pw() }), sources: { ...base.sources, portwatch: { fetched: '2026-10-22T05:00:00Z', changed: '2026-10-02T05:00:00Z' } } })), null);
    expect(old.changes.some((r) => r.kind === 'shipping')).toBe(false);
    expect(old.quiet.find((q) => q.name === 'IMF PortWatch chokepoints')!.detail).toBe('latest counts 9–15 Oct 2026, fetched 22 Oct');
  });

  it('has no card without PortWatch in the snapshot or when its fetch is over 45 days old; a week frozen without it gives no row or fact', async () => {
    expect(ship(computeWeek(input()))).toBeUndefined();
    expect(ship(withPw(pw(), { made: '2026-12-10T06:00:00Z' }))).toBeUndefined();
    const { summarize } = changesModule;
    const { weekFacts } = await import('../../src/lib/ai/week-facts.ts');
    const w = computeWeek(input());
    expect(w.cards.map((c) => summarize(c).rows.filter((r) => r.kind === 'shipping'))).toEqual(w.cards.map(() => []));
    expect(weekFacts('2026-43', { ...w, week: '2026-43' }, () => false).facts.some((x) => x.id.startsWith('chokepoint'))).toBe(false);
  });
});

describe('This week sanctions detail: programme and type of the added entries', () => {
  const sdn = 'Specially Designated Nationals (SDN) - Treasury Department';
  const el = 'Entity List (EL) - Bureau of Industry and Security';
  const rec = (id: string, source: string, type: string | undefined, programs: string[], country = 'RU') => ({ id, source, ...(type ? { type } : {}), programs, addresses: [{ country }] });
  const before = { results: [rec('old', sdn, 'Entity', ['RUSSIA-EO14024'])] };
  const after = { results: [
    rec('old', sdn, 'Entity', ['RUSSIA-EO14024']),
    rec('r1', sdn, 'Individual', ['RUSSIA-EO14024']), rec('r2', sdn, 'Entity', ['RUSSIA-EO14024']), rec('r3', sdn, 'Entity', ['RUSSIA-EO14024']),
    rec('u1', sdn, 'Vessel', ['UKRAINE-EO13662']), rec('i1', sdn, 'Aircraft', ['IRAN-EO13846'], 'IR'), rec('t1', sdn, 'Individual', ['SDGT'], 'AF'), rec('t2', sdn, 'Individual', ['DPRK4'], 'KP'),
    rec('e1', el, undefined, [], 'CN'),
  ] };
  const week = () => {
    const base = input();
    return computeWeek(input({ raw: memRaw({ ...files, 'csl/consolidated.json': after }), baseline: { date: base.baseline!.date, raw: memRaw({ 'csl/consolidated.json': before }) } }));
  };
  /** A list as a week frozen before the split was kept has it. */
  type SanctionsList = Extract<ReturnType<typeof computeWeek>['cards'][number], { kind: 'sanctions' }>['lists'][number];
  const withoutSplit = (l: SanctionsList): SanctionsList => {
    const out = { ...l };
    delete out.programmes;
    delete out.otherProgrammes;
    delete out.types;
    return out;
  };
  const us = () => (week().cards.find((c) => c.kind === 'sanctions') as Extract<ReturnType<typeof computeWeek>['cards'][number], { kind: 'sanctions' }>).lists.find((l) => l.list === 'US')!;

  it('groups a programme family together: executive-order and version suffixes dropped, the UK regime named, the EU code as it is', () => {
    expect(['RUSSIA-EO14024', 'IRAN-EO13846', 'DPRK4', 'CYBER2', 'ILLICIT-DRUGS-EO14059', 'IRAN-HR', 'SDGT'].map((p) => programmeKey('US', p))).toEqual(['RUSSIA', 'IRAN', 'DPRK', 'CYBER', 'NARCOTICS', 'IRAN', 'SDGT']);
    expect(programmeKey('US', '', true)).toBe('ENTITY-LIST');
    expect(['The Russia (Sanctions) (EU Exit) Regulations 2019', 'The Iran (Sanctions) (Nuclear) (EU Exit) Regulations 2019', 'The Iran (Sanctions) Regulations 2023', 'The Global Human Rights Sanctions Regulations 2020', 'The Counter-Terrorism (International Sanctions) (EU Exit) Regulations 2019', 'Isil (Da\'esh) and Al-Qaeda (United Nations Sanctions) (EU Exit) Regulations 2019'].map((p) => programmeKey('UK', p)))
      .toEqual(['Russia', 'Iran', 'Iran', 'Global Human Rights', 'Counter-Terrorism', 'Isil (Da\'esh) and Al-Qaeda']);
    expect(programmeKey('EU', 'RUSDA')).toBe('RUSDA');
    // Tags that are one OFAC programme count together, and so do the EU's two codes for the ISIL and Al-Qaida regime.
    expect(['IFSR', 'IRGC', 'HRIT-IR', 'IRAN-TRA', 'IFCA', 'IRAN-CON-ARMS-EO'].map((p) => programmeKey('US', p))).toEqual(Array(6).fill('IRAN'));
    expect(['SDNTK', 'SDNT', 'ILLICIT-DRUGS-EO14059'].map((p) => programmeKey('US', p))).toEqual(Array(3).fill('NARCOTICS'));
    expect(['CAATSA - RUSSIA', 'CAATSA - IRAN'].map((p) => programmeKey('US', p))).toEqual(['CAATSA', 'CAATSA']);
    expect(programmeKey('EU', 'EUAQ')).toBe('TAQA');
  });

  it('keeps the top three programmes of the added entries with the rest counted together, and the types', () => {
    expect(us()).toMatchObject({
      added: 8, programmes: [{ key: 'RUSSIA', n: 3 }, { key: 'DPRK', n: 1 }, { key: 'ENTITY-LIST', n: 1 }], otherProgrammes: 3,
      types: { person: 3, entity: 3, vessel: 1, aircraft: 1 },
    });
  });

  it('writes the split on the row, with US labels, and keeps the entries-not-strictness caveat on the card', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const m = weekPageFor(week(), null, null);
    const row = m.changes.find((r) => r.kind === 'sanctions')!;
    expect(row.text).toBe('US SDN list and Entity List: 8 added');
    expect(row.detail).toBe('Added: by programme, Russian Harmful Foreign Activities Sanctions: 3, North Korea Sanctions: 1, Entity List (export controls): 1, other: 3; by type, 3 people, 3 entities, 1 ship, 1 aircraft.');
    const card = m.cards.find((c) => c.kind === 'sanctions')!;
    expect(JSON.stringify(card.body)).toMatch(/counts? entries, not how strict the measures are|figures count entries, not how strict/);
    expect(JSON.stringify(card.body)).toContain('United States, entries added: by programme, Russian Harmful Foreign Activities Sanctions: 3');
  });

  it('names programmes in each source’s own wording, and shows a code it has no name for as "US code XYZ" or "EU code XYZ"', () => {
    const P = WEEK_TEXT.programme;
    expect(P('EU', 'HAM')).toBe('Supporters of Hamas and Palestinian Islamic Jihad');
    expect(P('US', 'SDGT')).toBe('Counter Terrorism Sanctions');
    expect(P('UK', 'Russia')).toBe('Russia');
    expect(P('US', 'NS-PLC')).toBe('US code NS-PLC');
    expect(P('EU', 'XYZ')).toBe('EU code XYZ');
    expect(WEEK_TEXT.sanctionsSplitNote('United States', 'by type, 1 person')).toMatch(/An entry under several programmes counts under the first one listed\.$/);
  });

  it('gives the summary a fact for each programme and type; a week frozen without them, none, never a 0', async () => {
    const { weekFacts } = await import('../../src/lib/ai/week-facts.ts');
    const w = { ...week(), week: '2026-43' };
    const f = weekFacts('2026-43', w, () => false).facts.filter((x) => /sanctions-us-(programme|type)/.test(x.id));
    expect(f.map((x) => [x.id, x.value])).toEqual([['sanctions-us-programme-1', 3], ['sanctions-us-programme-2', 1], ['sanctions-us-programme-3', 1], ['sanctions-us-type-person', 3], ['sanctions-us-type-entity', 3], ['sanctions-us-type-vessel', 1], ['sanctions-us-type-aircraft', 1]]);
    expect(f[0].statement).toContain('under the programme “Russian Harmful Foreign Activities Sanctions”');
    const frozen = { ...w, cards: w.cards.map((c) => (c.kind === 'sanctions' ? { ...c, lists: c.lists.map(withoutSplit) } : c)) };
    expect(weekFacts('2026-43', frozen, () => false).facts.some((x) => /programme|type-/.test(x.id))).toBe(false);
  });

  it('leaves the split off a row when the week lacks it, and a list with nothing added has none', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const w = week();
    const frozen = { ...w, cards: w.cards.map((c) => (c.kind === 'sanctions' ? { ...c, lists: c.lists.map(withoutSplit) } : c)) };
    expect(weekPageFor(frozen, null, null).changes.find((r) => r.kind === 'sanctions')!.detail).toBeUndefined();
  });
});

describe('This week satellite launches (CelesTrak SATCAT)', () => {
  const head = 'OBJECT_NAME,OBJECT_ID,NORAD_CAT_ID,OBJECT_TYPE,OPS_STATUS_CODE,OWNER,LAUNCH_DATE,LAUNCH_SITE,DECAY_DATE,PERIOD,INCLINATION,APOGEE,PERIGEE,ORBIT_CENTER,ORBIT_TYPE';
  const obj = (name: string, id: string, type: string, owner: string, date: string) => `${name},${id},1,${type},+,${owner},${date},AFETR,,95,50,500,500,EA,LEO`;
  const csv = (rows: string[]) => [head, ...rows].join('\n');
  const rows = [
    obj('A1', '2026-201A', 'PAY', 'PRC', '2026-10-17'), obj('A2', '2026-201B', 'PAY', 'PRC', '2026-10-17'), obj('A3', '2026-201C', 'PAY', 'PRC', '2026-10-17'), obj('A4', '2026-201D', 'R/B', 'PRC', '2026-10-17'),
    obj('B1', '2026-202A', 'PAY', 'CIS', '2026-10-19'), obj('B2', '2026-202B', 'PAY', 'CIS', '2026-10-19'),
    obj('C1', '2026-203A', 'PAY', 'ESA', '2026-10-21'), obj('D1', '2026-204A', 'PAY', 'TBD', '2026-10-21'),
    obj('OLD', '2026-150A', 'PAY', 'PRC', '2026-10-01'), // before the period
  ];
  /** `before`: the copy kept on the period's first day (none: the date rule). */
  const withSat = (r = rows, changed = '2026-10-22T05:00:00Z', before?: string[]) => {
    const base = input();
    return computeWeek(input({
      raw: memRaw({ ...files, 'celestrak/satcat.csv': csv(r) }), sources: { ...base.sources, celestrak: { fetched: '2026-10-22T05:00:00Z', changed } },
      ...(before ? { baseline: { date: base.baseline!.date, raw: memRaw({ 'csl/consolidated.json': csl([]), 'celestrak/satcat.csv': csv(before) }) } } : {}),
    }));
  };
  const space = (w: ReturnType<typeof computeWeek>) => w.cards.find((c) => c.kind === 'space') as Extract<(typeof w.cards)[number], { kind: 'space' }>;

  it('counts payloads (not rocket bodies) launched in the period, by owner place, with the launches and SATCAT’s newest date', () => {
    const c = space(withSat());
    expect(c).toMatchObject({ payloads: 7, launches: 4, asOf: '2026-10-21', basis: 'launched', first: '2026-10-17', last: '2026-10-21', others: 0, quiet: false });
    expect(c.since).toBeUndefined();
    expect(c.owners.map((o) => [o.place, o.code, o.n])).toEqual([['CHN', 'PRC', 3], ['RUS', 'CIS', 2], [null, 'ESA', 1], [null, 'TBD', 1]]);
  });

  it('words one launch of one owner as "1 launch put 6 payloads in orbit, all owned by China"', () => {
    const W = WEEK_TEXT.change;
    expect(W.space(6, 1, [{ name: 'China', n: 6 }], 0, null)).toBe('1 launch put 6 payloads in orbit, all owned by China');
    expect(W.space(1, 1, [{ name: 'China', n: 1 }], 0, null)).toBe('1 launch put 1 payload in orbit, owned by China');
    expect(W.space(9, 3, [{ name: 'China', n: 5 }, { name: 'Russia', n: 2 }], 2, null)).toBe('3 launches put 9 payloads in orbit: China 5, Russia 2, other 2');
    expect(W.space(4, 2, [{ name: 'China', n: 4 }], 0, null)).toBe('2 launches put 4 payloads in orbit, all owned by China');
    // Added to SATCAT in the period (with the first-day copy): the launch dates are the added objects' own.
    expect(W.space(6, 1, [{ name: 'China', n: 6 }], 0, '9 Dec')).toBe('6 payloads from 1 launch added to SATCAT, launched 9 Dec, all owned by China');
    expect(W.space(7, 4, [{ name: 'China', n: 3 }, { name: 'Russia', n: 2 }], 2, '28 Sep – 21 Oct')).toBe('7 payloads from 4 launches added to SATCAT, launched 28 Sep – 21 Oct: China 3, Russia 2, other 2');
  });

  it('names the top five owners and counts the rest together', () => {
    const many = ['PRC', 'CIS', 'ESA', 'TBD', 'JPN', 'IND', 'ISRO'].map((o, i) => obj(`X${i}`, `2026-3${i}0A`, 'PAY', o, '2026-10-20'));
    const c = space(withSat(many));
    expect(c.owners).toHaveLength(5);
    expect(c.owners.reduce((t, o) => t + o.n, 0) + c.others).toBe(7);
  });

  it('gives one row and a card with SATCAT’s lag named, and the facts', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const w = withSat();
    const m = weekPageFor(w, null, null);
    const r = m.changes.find((x) => x.kind === 'space')!;
    expect(r.text).toBe('4 launches put 7 payloads in orbit: China 3, Russia 2, ESA 1, Owner to be determined 1');
    expect(r).toMatchObject({ source: 'Orbital data from CelesTrak', datetime: '2026-10-21', anchor: 'wk-space' });
    // No copy from the period's first day: counted by launch date, and the row says so.
    expect(r.detail).toBe('No copy of SATCAT from the period’s first day was kept, so these are counted by launch date, which can miss objects SATCAT adds late. SATCAT adds objects some days after launch, so the newest launches may be missing.');
    const card = m.cards.find((x) => x.kind === 'space')!;
    expect(card.headline).toBe('7 payloads launched in 4 launches');
    expect(JSON.stringify(card.body)).toContain('No copy of SATCAT from the period’s first day was kept');
    expect(JSON.stringify(card.body)).toContain('SATCAT lists Russian objects under the owner code “CIS”, and we count them as Russia.');
    const { weekFacts } = await import('../../src/lib/ai/week-facts.ts');
    const f = weekFacts('2026-43', { ...w, week: '2026-43' }, () => false).facts.filter((x) => x.id.startsWith('space'));
    expect(f[0].statement).toMatch(/^CelesTrak’s SATCAT lists 7 payloads launched in the week/);
    expect(f.map((x) => [x.id, x.value])).toEqual([['space-payloads', 7], ['space-launches', 4], ['space-owner-1', 3], ['space-owner-2', 2], ['space-owner-3', 1], ['space-owner-4', 1]]);
    expect(f[2].places).toEqual(['CHN']);
  });

  it('counts payloads added to SATCAT since the period’s first day, whatever their launch date, matched by OBJECT_ID', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    // The copy from the first day had A1–A4 (launched 17 Oct, one already listed) and OLD; since then SATCAT added the rest,
    // and a late addition (LATE) from a launch of 28 September, outside the week.
    const before = [rows[0], rows[3], rows[8]];
    const now = [...rows, obj('LATE', '2026-140A', 'PAY', 'PRC', '2026-09-28')];
    const c = space(withSat(now, undefined, before));
    expect(c).toMatchObject({ basis: 'added', since: '2026-10-16', first: '2026-09-28', last: '2026-10-21', quiet: false });
    // New ids: A2, A3, B1, B2, C1, D1 and LATE; A1, A4 and OLD were already there.
    expect(c.payloads).toBe(7);
    expect(c.owners.map((o) => [o.place, o.n])).toEqual([['CHN', 3], ['RUS', 2], [null, 1], [null, 1]]);
    const m = weekPageFor(withSat(now, undefined, before), null, null);
    const r = m.changes.find((x) => x.kind === 'space')!;
    expect(r.text).toBe('7 payloads from 5 launches added to SATCAT, launched 28 Sep – 21 Oct: China 3, Russia 2, ESA 1, Owner to be determined 1');
    expect(r.detail).toBe('SATCAT adds objects some days after launch, so the newest launches may be missing.');
    const card = m.cards.find((x) => x.kind === 'space')!;
    expect(card.headline).toBe('7 payloads added to SATCAT, from 5 launches');
    expect(JSON.stringify(card.body)).toContain('that it did not list on 16 Oct 2026, the period’s first day, whatever their launch date (launched 28 Sep – 21 Oct 2026)');
    // Nothing new since the first day: no card, named in the No new data line.
    const same = weekPageFor(withSat(rows, undefined, rows), null, null);
    expect(same.cards.map((x) => x.kind)).not.toContain('space');
    expect(same.quiet.find((q) => q.name === 'CelesTrak satellite launches')!.detail).toBe('no payloads added to its catalogue; newest launch in it 21 Oct');
  });

  it('draws no card when nothing launched or SATCAT has not changed; a week frozen without it gives no row or fact', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const none = weekPageFor(withSat([rows[8]]), null, null);
    expect(none.cards.map((c) => c.kind)).not.toContain('space');
    expect(none.quiet.find((q) => q.name === 'CelesTrak satellite launches')!.detail).toBe('no payloads launched; newest launch in it 1 Oct');
    const old = weekPageFor(withSat(rows, '2026-10-02T05:00:00Z'), null, null);
    expect(old.changes.some((r) => r.kind === 'space')).toBe(false);
    expect(old.quiet.find((q) => q.name === 'CelesTrak satellite launches')!.detail).toBe('no new data since 2 Oct');
    const { weekFacts } = await import('../../src/lib/ai/week-facts.ts');
    const w = computeWeek(input());
    expect(space(w)).toBeUndefined();
    expect(weekFacts('2026-43', { ...w, week: '2026-43' }, () => false).facts.some((x) => x.id.startsWith('space'))).toBe(false);
  });
});

describe('This week notable AI models (Epoch AI)', () => {
  const csv = (rows: string[][]) => ['Model,Organization,Publication date,Country (of organization),Domain', ...rows.map((r) => r.map((c) => (/[,;]/.test(c) ? `"${c}"` : c)).join(','))].join('\n');
  const models = [
    ['Gemini X', 'Google DeepMind', '2026-10-21', 'United States of America', 'Language'],
    ['Qwen Y', 'Alibaba', '2026-10-20', 'China', 'Language'],
    ['Joint Z', 'Lab A, Lab B', '2026-10-18', 'United States of America; United Kingdom', 'Vision'],
    ['No Country', 'Ricursive Intelligence', '2026-10-17', '', 'Language'],
    ['Old One', 'Someone', '2026-09-01', 'France', 'Language'],
  ];
  /** `before`: the copy kept on the period's first day (none: the date rule). */
  const withAi = (list = models, changed = '2026-10-22T05:00:00Z', before?: string[][]) => {
    const base = input();
    return computeWeek(input({
      raw: memRaw({ ...files, 'epoch/notable_ai_models.csv': csv(list) }), sources: { ...base.sources, epoch: { fetched: '2026-10-22T05:00:00Z', changed } },
      ...(before ? { baseline: { date: base.baseline!.date, raw: memRaw({ 'csl/consolidated.json': csl([]), 'epoch/notable_ai_models.csv': csv(before) }) } } : {}),
    }));
  };
  const ai = (w: ReturnType<typeof computeWeek>) => w.cards.find((c) => c.kind === 'ai') as Extract<(typeof w.cards)[number], { kind: 'ai' }>;

  it('keeps the models published in the period, newest first, with organisation and countries, and the newest date in the list', () => {
    const c = ai(withAi());
    expect(c).toMatchObject({ total: 4, asOf: '2026-10-21', basis: 'published', first: '2026-10-17', last: '2026-10-21', quiet: false });
    expect(c.items.map((m) => [m.name, m.org, m.places, m.date])).toEqual([
      ['Gemini X', 'Google DeepMind', ['USA'], '2026-10-21'], ['Qwen Y', 'Alibaba', ['CHN'], '2026-10-20'], ['Joint Z', 'Lab A, Lab B', ['USA', 'GBR'], '2026-10-18'], ['No Country', 'Ricursive Intelligence', [], '2026-10-17'],
    ]);
  });

  it('gives a row for each model (organisation and country, no country when Epoch gives none) with the AI page, and says what more there is', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const m = weekPageFor(withAi(), null, null);
    expect(m.changes.filter((r) => r.kind === 'ai').map((r) => r.text)).toEqual([
      'Notable AI model: Gemini X, Google DeepMind, United States', 'Notable AI model: Qwen Y, Alibaba, China',
      'Notable AI model: Joint Z, Lab A, Lab B, United States and United Kingdom', 'Notable AI model: No Country, Ricursive Intelligence',
    ]);
    expect(m.changes.find((r) => r.kind === 'ai')).toMatchObject({ source: 'Epoch AI, “Data on AI models” (CC BY 4.0)', date: '21 Oct', anchor: 'wk-ai' });
    expect(m.cards.find((c) => c.kind === 'ai')!.headline).toBe('4 notable AI models published');
    expect(JSON.stringify(m.cards.find((c) => c.kind === 'ai')!.body)).toContain('No copy of the list from the period’s first day was kept');
    expect(m.changes.find((r) => r.kind === 'ai')!.detail).toBe('No copy of Epoch’s list from the period’s first day was kept, so these are counted by publication date, which can miss models Epoch adds late.');
    const many = Array.from({ length: 12 }, (_, i) => [`M${i}`, 'Org', `2026-10-${17 + (i % 5)}`, 'China', 'Language']);
    const big = weekPageFor(withAi(many), null, null);
    expect(ai(withAi(many)).items).toHaveLength(10);
    expect(big.changes.filter((r) => r.kind === 'ai')).toHaveLength(6);
    expect(big.changes.filter((r) => r.kind === 'ai').at(-1)!.text).toBe('And 7 more notable AI models');
  });

  it('counts the models added to Epoch’s list since the period’s first day (by name and organisation), whatever their publication date', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    // On the first day's copy: Qwen Y, Old One and a same-named model from another organisation; since then Epoch added Gemini X, Joint Z, No Country and a late one published in September.
    const before = [models[1], models[4], ['Gemini X', 'Another Lab', '2026-10-01', 'China', 'Language']];
    const now = [...models, ['Late One', 'Somewhere', '2026-09-20', 'France', 'Language'], ['Gemini X', 'Another Lab', '2026-10-01', 'China', 'Language']];
    const c = ai(withAi(now, undefined, before));
    expect(c).toMatchObject({ basis: 'added', since: '2026-10-16', first: '2026-09-20', last: '2026-10-21', total: 4 });
    expect(c.items.map((m) => m.name)).toEqual(['Gemini X', 'Joint Z', 'No Country', 'Late One']);
    const m = weekPageFor(withAi(now, undefined, before), null, null);
    expect(m.changes.filter((r) => r.kind === 'ai').map((r) => r.text)).toEqual([
      'Added to Epoch’s list: Gemini X, Google DeepMind, United States; published 21 Oct',
      'Added to Epoch’s list: Joint Z, Lab A, Lab B, United States and United Kingdom; published 18 Oct',
      'Added to Epoch’s list: No Country, Ricursive Intelligence; published 17 Oct',
      'Added to Epoch’s list: Late One, Somewhere, France; published 20 Sep',
    ]);
    const card = m.cards.find((x) => x.kind === 'ai')!;
    expect(card.headline).toBe('4 notable AI models added to Epoch’s list');
    expect(JSON.stringify(card.body)).toContain('now that were not on it on 16 Oct 2026, the period’s first day, whatever their publication date (20 Sep – 21 Oct 2026)');
    const { weekFacts } = await import('../../src/lib/ai/week-facts.ts');
    const f = weekFacts('2026-43', { ...withAi(now, undefined, before), week: '2026-43' }, () => false).facts;
    expect(f.find((x) => x.id === 'ai-models')!.statement).toMatch(/^Epoch AI added 4 notable AI models to its list in the week: models on the list at the end of the week and not on it on 16 October 2026, published between 20 September 2026 and 21 October 2026\.$/);
    // Nothing added since the first day: no card, and the No new data line says so.
    const same = weekPageFor(withAi(models, undefined, models), null, null);
    expect(same.cards.map((x) => x.kind)).not.toContain('ai');
    expect(same.quiet.find((q) => q.name === 'Epoch AI notable models')!.detail).toBe('no model added to its list in the period; newest in its list 21 Oct');
  });

  it('gives the summary facts; draws nothing when none were published or Epoch has not changed; a week frozen without the card gives no row or fact', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const { weekFacts } = await import('../../src/lib/ai/week-facts.ts');
    const w = withAi();
    const f = weekFacts('2026-43', { ...w, week: '2026-43' }, () => false).facts.filter((x) => x.id.startsWith('ai-'));
    expect(f.map((x) => x.id)).toEqual(['ai-models', 'ai-model-1', 'ai-model-2', 'ai-model-3', 'ai-model-4']);
    expect(f[0]).toMatchObject({ value: 4, unit: 'models' });
    expect(f[1].places).toEqual(['USA']);
    expect(f[1].statement).toBe('Epoch AI’s list of notable AI models has Gemini X, published on 21 October 2026 by Google DeepMind, an organisation in the United States.');
    const none = weekPageFor(withAi([models[4]]), null, null);
    expect(none.cards.map((c) => c.kind)).not.toContain('ai');
    expect(none.quiet.find((q) => q.name === 'Epoch AI notable models')!.detail).toBe('no model published in the period; newest in its list 1 Sep');
    const old = weekPageFor(withAi(models, '2026-10-02T05:00:00Z'), null, null);
    expect(old.changes.some((r) => r.kind === 'ai')).toBe(false);
    expect(old.quiet.find((q) => q.name === 'Epoch AI notable models')!.detail).toBe('no new data since 2 Oct');
    const plain = computeWeek(input());
    expect(ai(plain)).toBeUndefined();
    expect(weekFacts('2026-43', { ...plain, week: '2026-43' }, () => false).facts.some((x) => x.id.startsWith('ai-'))).toBe(false);
  });
});

describe('This week new data (the slower sources)', () => {
  const day = (changed: string, to?: string) => ({ fetched: '2026-10-22T05:00:00Z', changed: `${changed}T05:00:00Z`, ...(to ? { dataTo: to } : {}) });
  const withData = (extra: Record<string, ReturnType<typeof day>>) => computeWeek(input({ sources: { ...input().sources, ...extra } }));

  it('has an item for each slower source whose files changed in the period, with the day they changed and the period they cover; no card', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const w = withData({ unhcr: day('2026-10-20', '2026'), 'imf-weo': day('2026-10-18', '2031'), treasury: day('2026-10-19', '2026-08'), faostat: day('2026-10-02', '2024'), owid: day('2026-10-22', '2025') });
    const c = w.cards.find((x) => x.kind === 'datasets') as Extract<(typeof w.cards)[number], { kind: 'datasets' }>;
    // FAOSTAT changed on 2 October, before the period (16–22 October): not new in it.
    expect(c.items).toEqual([{ id: 'owid', changed: '2026-10-22', to: '2025' }, { id: 'unhcr', changed: '2026-10-20', to: '2026' }, { id: 'treasury', changed: '2026-10-19', to: '2026-08' }, { id: 'imf-weo', changed: '2026-10-18', to: '2031' }]);
    const m = weekPageFor(w, null, null);
    expect(m.cards.map((x) => x.kind)).not.toContain('datasets');
    const rows = m.changes.filter((r) => r.kind === 'datasets');
    expect(rows.map((r) => r.text)).toEqual([
      'New data: Our World in Data CO2 data, data to 2025', 'New data: UNHCR refugee data, data to 2026',
      'New data: US Treasury holdings of US securities (TIC), data to Aug 2026', 'New data: IMF World Economic Outlook, data to 2031 (includes projections)',
    ]);
    // The day the source's files changed, not the day the site fetched them (22 Oct).
    expect(rows.map((r) => r.date)).toEqual(['22 Oct', '20 Oct', '19 Oct', '18 Oct']);
    expect(rows[1]).toMatchObject({ source: 'UNHCR', anchor: undefined, go: 'See where it is used' });
    expect(rows[1].href).toMatch(/^\//);
  });

  it('has none when no slower source changed in the period, or when the week predates the field; a week frozen without it gives no row or fact', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const { weekFacts } = await import('../../src/lib/ai/week-facts.ts');
    const none = withData({ unhcr: day('2026-10-01', '2026') });
    expect(none.cards.map((x) => x.kind)).not.toContain('datasets');
    expect(weekPageFor(none, null, null).changes.some((r) => r.kind === 'datasets')).toBe(false);
    const w = withData({ unhcr: day('2026-10-20', '2026') });
    const f = weekFacts('2026-43', { ...w, week: '2026-43' }, () => false).facts.filter((x) => x.id.startsWith('data-'));
    expect(f).toHaveLength(1);
    expect(f[0].statement).toBe('UNHCR refugee data had new data in the week: its files changed on 20 October 2026, and its latest period is 2026.');
    const frozen = { ...w, cards: w.cards.filter((x) => x.kind !== 'datasets') };
    expect(weekFacts('2026-43', { ...frozen, week: '2026-43' }, () => false).facts.some((x) => x.id.startsWith('data-'))).toBe(false);
    expect(hasFigures(w.cards.find((x) => x.kind === 'datasets')!)).toBe(false);
  });

  it('keeps at most five rows and says how many datasets more', async () => {
    const { weekPageFor } = await import('../../src/lib/week.ts');
    const w = withData(Object.fromEntries(['unhcr', 'faostat', 'treasury', 'imf-weo', 'worldbank', 'owid'].map((id, i) => [id, day(`2026-10-${17 + i}`, '2025')])));
    const rows = weekPageFor(w, null, null).changes.filter((r) => r.kind === 'datasets');
    expect(rows).toHaveLength(6);
    expect(rows.at(-1)!.text).toBe('And 1 more dataset with new data');
  });
});
