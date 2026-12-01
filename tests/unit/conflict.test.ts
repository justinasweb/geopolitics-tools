import { beforeAll, describe, expect, it } from 'vitest';
import { deathsByYear, latestYearPreliminary, parseGed, releasesOf, ucdpPlaces } from '../../src/adapters/ucdp.ts';
import { monthCode, monthNumber, readState, writeState } from '../../src/scripts/map/state.ts';

// The conflict view and the UCDP adapter, built from the sample files.
process.env.GT_DATA = 'sample';
type Conflict = typeof import('../../src/lib/conflict.ts');
type Layers = typeof import('../../src/lib/map/layers.ts');
type Routes = typeof import('../../src/lib/routes.ts');
let C: Conflict;
let L: Layers;
let R: Routes;
beforeAll(async () => {
  C = await import('../../src/lib/conflict.ts');
  L = await import('../../src/lib/map/layers.ts');
  R = await import('../../src/lib/routes.ts');
});

const ev = (id: number, date: string, extra = {}) => ({ id, type_of_violence: 1, conflict_name: 'X', country_id: 369, adm_1: 'Donetsk', latitude: 48, longitude: 37, date_start: `${date} 00:00:00.000`, best: 10, deaths_civilians: 2, ...extra });

describe('UCDP adapter', () => {
  it('maps Gleditsch–Ward numbers, moves Gaza to Palestine, and lets the yearly release win over Candidate months', () => {
    const e = parseGed([
      { name: 'gedevents_26.0.2.json', json: { Result: [ev(3, '2026-02-01', { best: 7 }), ev(4, '2025-12-03')] } },
      { name: 'gedevents_26.0.1.json', json: { Result: [ev(3, '2026-02-01', { best: 5 })] } },
      { name: 'gedevents_26.1.json', json: { Result: [ev(1, '2025-12-01'), ev(2, '2025-11-01', { country_id: 666, adm_1: 'Gaza Strip' })] } },
    ]);
    expect(e.map((x) => [x.id, x.place, x.candidate])).toEqual([[2, 'PSE', false], [1, 'UKR', false], [3, 'UKR', true]]);
    // The newer Candidate release's figure.
    expect(e.at(-1)!.deaths).toBe(7);
    expect(deathsByYear(e, ['PSE', 'UKR'])).toEqual({ PSE: { 2025: 10 }, UKR: { 2025: 10 } });
  });

  it('ranks only places with deaths, listing zeros after them unranked', async () => {
    const { rankingOf } = await import('../../src/lib/stats.ts').then((m) => ({ rankingOf: m.ranking }));
    const l = { indicator: { id: 'x', zeroUnranked: true }, values: { UKR: { 2025: 9 }, DEU: { 2025: 0 }, FRA: { 2025: 0 }, RUS: { 2025: 4 } }, years: [2025] } as never;
    expect(rankingOf(l, 2025).map((r: { id: string; rank: number }) => [r.id, r.rank])).toEqual([['UKR', 1], ['RUS', 2], ['DEU', 0], ['FRA', 0]]);
  });

  it('moves only Israel’s Gaza Strip and West Bank events to Palestine, not Mozambique’s Gaza province', () => {
    const e = parseGed([{ name: 'gedevents_26.1.json', json: { Result: [
      ev(1, '2024-03-01', { country_id: 666, adm_1: 'Gaza Strip', best: 5 }),
      ev(2, '2024-03-02', { country_id: 666, adm_1: 'West Bank', best: 2 }),
      ev(3, '2024-03-03', { country_id: 666, adm_1: 'Southern district', best: 1 }),
      ev(4, '2024-03-04', { country_id: 666, adm_1: null, best: 1 }),
      ev(5, '2024-03-05', { country_id: 541, adm_1: 'Gaza province', best: 1 }),
      // A later event, so 2024 is a full year.
      ev(6, '2025-01-01'),
    ] } }]);
    expect(e.map((x) => x.place)).toEqual(['PSE', 'PSE', 'ISR', 'ISR', 'MOZ', 'UKR']);
    // Israel and Palestine together are UCDP's figure for Israel.
    const y = deathsByYear(e, ['ISR', 'PSE', 'MOZ']);
    expect(y.ISR[2024] + y.PSE[2024]).toBe(9);
    expect(y.MOZ[2024]).toBe(1);
  });

  it('uses only the newest yearly release, and Candidate months after it', () => {
    // Two yearly releases side by side (an old file left next to the new one) list the same events.
    const e = parseGed([
      { name: 'gedevents_25.1.json', json: { Result: [ev(1, '2024-06-01', { best: 10 })] } },
      { name: 'gedevents_25.0.12.json', json: { Result: [ev(5, '2025-12-02', { best: 9 })] } },
      { name: 'gedevents_26.1.json', json: { Result: [ev(1, '2024-06-01', { best: 10 }), ev(2, '2025-12-01', { best: 4 })] } },
      { name: 'gedevents_26.0.1.json', json: { Result: [ev(3, '2026-01-05', { best: 2 })] } },
    ]);
    expect(e.map((x) => [x.id, x.candidate])).toEqual([[1, false], [2, false], [3, true]]);
    expect(Object.values(deathsByYear(e)).reduce((a, ys) => a + (ys[2024] ?? 0), 0)).toBe(10);
  });

  it('gives every place UCDP covers a figure for each full year, 0 where it recorded no event', () => {
    const e = parseGed([
      { name: 'gedevents_26.1.json', json: { Result: [ev(1, '2024-03-01'), ev(2, '2025-06-01', { best: 3 })] } },
      { name: 'gedevents_26.0.1.json', json: { Result: [ev(3, '2026-01-05', { best: 2 })] } },
    ]);
    // 2026 is not a full year; Germany had no events; Vatican City has no Gleditsch–Ward number, so no figure.
    expect(deathsByYear(e, ['DEU', 'UKR'])).toEqual({ DEU: { 2024: 0, 2025: 0 }, UKR: { 2024: 10, 2025: 3 } });
    const covered = ucdpPlaces();
    expect(covered).toContain('DEU');
    expect(covered).toContain('CRI');
    expect(covered).toContain('PSE');
    // Microstates are on Gleditsch–Ward's microstates list (Tuvalu 973, Kiribati 970); Vatican City is not.
    expect(covered).toContain('TUV');
    expect(covered).toContain('KIR');
    expect(covered).not.toContain('VAT');
    expect(deathsByYear(e).VAT).toBeUndefined();
    expect(deathsByYear(e).DEU).toEqual({ 2024: 0, 2025: 0 });
  });

  it('marks the latest full year preliminary only when its events come from a Candidate release', () => {
    const yearly = parseGed([
      { name: 'gedevents_26.1.json', json: { Result: [ev(1, '2025-12-01')] } },
      { name: 'gedevents_26.0.3.json', json: { Result: [ev(2, '2026-03-01')] } },
    ]);
    expect(latestYearPreliminary(yearly)).toBe(false);
    const candidate = parseGed([
      { name: 'gedevents_26.1.json', json: { Result: [ev(1, '2025-12-01')] } },
      { name: 'gedevents_26.0.12.json', json: { Result: [ev(2, '2026-03-01'), ev(3, '2026-12-01')] } },
    ]);
    expect(latestYearPreliminary(candidate)).toBe(true);
  });

  it('numbers months so they run on, and writes them as YYYY-MM in the URL', () => {
    expect(monthNumber('2026-03') - monthNumber('2025-12')).toBe(3);
    expect(monthCode(monthNumber('2026-03'))).toBe('2026-03');
    const ctx = { years: [monthNumber('2026-01'), monthNumber('2026-02'), monthNumber('2026-03')], latest: monthNumber('2026-03'), slugs: {}, blocs: {}, param: 'month' as const };
    expect(readState('?month=2026-02', ctx).year).toBe(monthNumber('2026-02'));
    expect(writeState(new URL('https://x/conflict'), { year: monthNumber('2026-01') }, ctx).search).toBe('?month=2026-01');
  });
});

describe('conflict view', () => {
  it('builds /conflict with every month to the latest, Candidate months preliminary', () => {
    const p = C.conflictPage()!;
    expect(R.live('view:conflict:events')?.path).toBe('/conflict');
    expect(C.monthCode(p.months[0].n)).toBe('2023-01');
    expect(C.monthCode(p.month)).toBe('2026-08');
    expect(p.months.length).toBe(44);
    expect(p.byMonth[p.month].preliminary).toBe(true);
    expect(p.byMonth[C.monthNumber('2025-12')].preliminary).toBe(false);
    expect(p.unplaced).toBe(0);
  });

  it('adds up deaths over 12 months by country and conflict', () => {
    const p = C.conflictPage()!;
    const m = p.byMonth[p.month];
    const window = p.months.filter((x) => x.n > p.month - 12);
    expect(m.deaths12).toBe(window.reduce((t, x) => t + x.deaths[1] + x.deaths[2] + x.deaths[3], 0));
    expect(m.rows[0].deaths).toBeGreaterThanOrEqual(m.rows[1].deaths);
    expect(m.conflicts.reduce((t, k) => t + k.deaths, 0)).toBe(m.deaths12);
  });

  it('names each window by its real months: one month once, 2–11 months from–to, 12 months as a range', async () => {
    const { periodLabel, periodPhrase, CONFLICT_TEXT: T } = await import('../../src/i18n/conflict.en.ts');
    const n = C.monthNumber;
    const p = C.conflictPage()!;
    const [jan, feb] = [p.byMonth[n('2023-01')], p.byMonth[n('2023-02')]];
    const oct = p.byMonth[n('2026-08')];
    expect([jan.months12, feb.months12, oct.months12]).toEqual([1, 2, 12]);
    expect(C.windowOf(jan)).toEqual({ label: 'Jan 2023', phrase: 'in January 2023', months: 1 });
    expect(C.windowOf(feb)).toEqual({ label: 'Jan–Feb 2023', phrase: 'from January to February 2023', months: 2 });
    expect(C.windowOf(oct)).toEqual({ label: 'Sep 2025–Aug 2026', phrase: 'from September 2025 to August 2026', months: 12 });
    expect(periodLabel(n('2023-01'), n('2023-12'))).toBe('Jan–Dec 2023');
    expect(periodPhrase(n('2022-11'), n('2023-02'))).toBe('from November 2022 to February 2023');
    // One month: said once, with no second count.
    expect(C.ledeFor(jan)).toMatch(/^UCDP recorded [\d,]+ deaths in organised violence in January 2023; the most in /);
    expect(C.ledeFor(jan)).not.toMatch(/months|, and /);
    expect(C.ledeFor(feb)).toMatch(/in February 2023, and [\d,]+ from January to February 2023; the most in /);
    expect(C.ledeFor(oct)).toMatch(/in August 2026, and [\d,]+ from September 2025 to August 2026;/);
    expect(T.key12(C.windowOf(feb).label)).toBe('Deaths, Jan–Feb 2023');
    expect(T.noneIn(C.windowOf(jan).phrase)).toBe('No deaths recorded in January 2023');
  });

  it('gives each month’s layer entry its own window, and draws the trend from the first full window', () => {
    const f = L.layerFile('conflict');
    const at = (m: string) => f.data[f.years.indexOf(C.monthNumber(m))];
    expect(at('2023-01').legend).toBe('Deaths in organised violence, Jan 2023');
    expect(at('2023-02').text).toEqual({ measure: 'from January to February 2023', shareLabel: 'Deaths, Jan–Feb 2023', none: 'No deaths recorded from January to February 2023' });
    expect(at('2023-02').missing).toBe('No deaths recorded from January to February 2023. Violence may have occurred without a recorded death.');
    expect(at('2023-02').legendLead).toBe('Shading: deaths over Jan–Feb 2023. Symbols: events within about 100 km, in Feb 2023.');
    expect(at('2026-08').period).toBe('Sep 2025–Aug 2026');
    expect(Object.values(at('2023-02').blocs).every((b) => /from January to February 2023\.$/.test(b))).toBe(true);
    expect(f.years[f.trendFrom!]).toBe(C.monthNumber('2023-12'));
    // Only the trend's title says "12 months": it draws full windows only.
    expect(JSON.stringify({ ...f, text: { ...f.text, trend: '' } })).not.toMatch(/12 months/);
  });

  it('gives a country’s main conflicts over the month picked, not the latest, before the ranking', async () => {
    const f = L.layerFile('conflict');
    const p = C.conflictPage()!;
    expect(f.more).toBeUndefined();
    // Shown before the ranking around the country.
    expect(f.moreFirst).toBe(true);
    const { countryPanelHtml } = await import('../../src/scripts/map/panel.ts');
    const html = countryPanelHtml(f, f.data.length - 1, p.byMonth[p.month].rows[0].id);
    expect(html.indexOf('Main conflicts')).toBeGreaterThan(0);
    expect(html.indexOf('Main conflicts')).toBeLessThan(html.indexOf('Ranking'));
    for (const code of ['2023-02', '2026-08']) {
      const m = p.byMonth[C.monthNumber(code)];
      const y = f.data[f.years.indexOf(m.n)];
      const r = m.rows[0];
      const block = y.more![r.id][0];
      expect(block.label).toBe(`Main conflicts, ${C.windowOf(m).label}`);
      expect(block.caption).toBe(`Deaths in the country ${C.windowOf(m).phrase}, by conflict.`);
      // The block's conflicts add up to the country's deaths over the window when it has five or fewer.
      const sum = block.rows.reduce((t, x) => t + Number(x.value.replace(/,/g, '')), 0);
      if (!block.more) expect(sum).toBe(r.deaths);
      else expect(sum).toBeLessThanOrEqual(r.deaths);
    }
  });

  it('says where a window includes preliminary months, and names both releases', async () => {
    const { CONFLICT_TEXT: T } = await import('../../src/i18n/conflict.en.ts');
    const p = C.conflictPage()!;
    const first = p.months.find((x) => x.preliminary)!;
    const before = p.byMonth[first.n - 1];
    expect(before.firstCandidate).toBeNull();
    expect(first.firstCandidate).toBe(first.n);
    expect(p.byMonth[p.month].firstCandidate).toBe(first.n);
    const f = L.layerFile('conflict');
    expect(f.data[f.years.indexOf(before.n)].legendNote).toBeUndefined();
    const { monthText } = await import('../../src/i18n/conflict.en.ts');
    expect(f.data.at(-1)!.legendNote).toBe(`Includes preliminary figures from ${monthText(first.n, true)}.`);
    expect(releasesOf(['gedevents_25.1.json', 'gedevents_25.0.12.json', 'gedevents_26.1.json', 'gedevents_26.0.2.json', 'gedevents_26.0.10.json', 'snapshot.json']))
      .toEqual({ yearly: '26.1', candidate: '26.0.10' });
    expect(releasesOf(['gedevents_26.1.json'])).toEqual({ yearly: '26.1', candidate: undefined });
    expect(T.sourceOf({ yearly: '26.1', candidate: '26.0.10' })).toBe('UCDP GED 26.1; UCDP Candidate 26.0.10 (preliminary)');
    expect(T.sourceOf({ yearly: '26.1' })).toBe('UCDP GED 26.1');
  });

  it('notes beside Israel and Palestine that UCDP records Gaza and West Bank events under Israel', async () => {
    const f = L.layerFile('conflict');
    const note = 'UCDP records events in Gaza and the West Bank under Israel; this site counts them under Palestine, by the event\'s location.';
    expect(f.notes.ISR).toBe(note);
    expect(f.notes.PSE).toBe(note);
    // Beside figures: UCDP's own notes only, not the general ones (Palestine's says what other sources call it), each one
    // full stop.
    const { ownNotes } = await import('../../src/lib/places.ts');
    expect(ownNotes('ucdp', 'PSE')).toEqual([note]);
    expect(ownNotes('ucdp', 'UKR').every((n) => !n.endsWith('..'))).toBe(true);
  });

  it('words the page as the review asked: both counts first, the civilian share in its own sentence, classes without shared edges', async () => {
    const { CONFLICT_TEXT: T } = await import('../../src/i18n/conflict.en.ts');
    expect(T.change('11,687', 'February 2023', '25,430', 'January', '54%', false)).toBe('11,687 in February 2023, against 25,430 in January (54% fewer)');
    expect(T.change('13,156', 'October 2026', '13,300', 'September', null, false)).toBe('13,156 in October 2026, against 13,300 in September (about the same)');
    expect(T.civilians('15%', 'from November 2025 to October 2026')).toBe('Of all deaths recorded from November 2025 to October 2026, 15% were identified as civilians.');
    expect(T.ticks).toEqual(['1–24', '25–999', '1,000–9,999', '10,000–49,999', '50,000+']);
    expect(T.caveat).toContain('Events are counted in the month they started; some event dates are approximate.');
    // The classes' lower edges are the DEATH_EDGES, each tick ending one below the next one's start.
    expect(C.DEATH_EDGES.map((e) => e.toLocaleString('en'))).toEqual(T.ticks.slice(1).map((t) => t.replace(/[–+].*$/, '')));
    const f = L.layerFile('conflict');
    expect(f.blocs.nato.heading).toBe('Today’s NATO members');
  });

  it('lists the places with events, for the country pages’ link to the map by month', async () => {
    const { CONFLICT_TEXT: T } = await import('../../src/i18n/conflict.en.ts');
    const p = C.conflictPage()!;
    expect(p.places.has('UKR')).toBe(true);
    expect(p.places.has('VAT')).toBe(false);
    expect(T.annualRow(2025)).toBe('Deaths in organised violence, 2025');
  });

  it('words This week’s conflict card as a worldwide count and the stale note as the release it shows', async () => {
    const { WEEK_TEXT: W } = await import('../../src/i18n/week.en.ts');
    expect(W.conflictCaption('2,389', 'October 2026', true)).toBe('UCDP recorded 2,389 events worldwide in October 2026. The figures are preliminary.');
    expect(W.conflictCaption('2,100', 'December 2025', false)).toBe('UCDP recorded 2,100 events worldwide in December 2025.');
    expect(W.quiet.conflict('23 November 2026', 'October 2026')).toBe('UCDP’s latest monthly release covers October 2026, fetched 23 November 2026.');
  });

  it('marks each month’s events in that month only, one shape per kind', () => {
    const f = L.layerFile('conflict');
    expect(f.axis).toBe('months');
    expect(f.overlays!.map((o) => o.kind === 'points' && o.symbol)).toEqual(['dot', 'triangle', 'diamond']);
    const items = f.overlays!.flatMap((o) => (o.kind === 'points' ? o.items : []));
    expect(items.every((x) => x.i !== undefined && x.i >= 0 && x.i < f.years.length)).toBe(true);
    expect(f.data.at(-1)!.status).toBe('preliminary');
  });
});
