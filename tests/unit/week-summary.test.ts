import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkDraft, problemLines, strayNumbers } from '../../src/lib/ai/check.ts';
import { lengthProblems, NoKeyError, wordCount, type DraftClient } from '../../src/lib/ai/draft.ts';
import { duplicateFacts, factsHash, validateFacts } from '../../src/lib/ai/facts.ts';
import { approveText, editText, readText, saveDraft, skipText, stateOf, textHash } from '../../src/lib/ai/store.ts';
import { isTextId } from '../../src/lib/ai/texts.ts';
import { weekCounts, weekFacts } from '../../src/lib/ai/week-facts.ts';
import { place } from '../../src/lib/places.ts';
import { parseCallback } from '../../src/lib/review.ts';
import type { WeekData } from '../../src/lib/week/model.ts';
import { reviewMessage } from '../../scripts/review.ts';
import { checkPage, DIGEST_AGENT, digest, digestPost, factsProblems, productionDeployed, summary, weekUrl } from '../../scripts/week.ts';
import type { Bot } from '../../scripts/telegram.ts';

// This week's summary (src/lib/ai/week-facts.ts, scripts/week.ts) and the review steps behind the Telegram buttons
// (src/lib/ai/store.ts, scripts/review.ts). The model and Telegram are stubbed.

const src = (changed: string) => ({ fetched: '2026-11-08T23:10:00Z', changed });
const WEEK: WeekData = {
  v: 1, week: '2026-45', period: { from: '2026-11-02', to: '2026-11-08' }, made: '2026-11-09T00:23:00.000Z', feed: [],
  cards: [
    { kind: 'disaster', src: src('2026-11-08T22:00:00Z'), quiet: false, compared: true, active: [], alerts: [
      { id: '1', level: 'red', type: 'TC', places: ['PHL', 'VNM'], name: 'X', from: '2026-11-03' },
      { id: '2', level: 'orange', type: 'EQ', places: ['JPN'], name: 'Y', from: '2026-11-05' },
    ] },
    { kind: 'conflict', src: src('2026-11-04T09:00:00Z'), quiet: false, month: '2026-10', prev: '2026-09', preliminary: true, rows: [{ place: 'UKR', a: 50, b: 60 }], total: { a: 150, b: 170 } },
    { kind: 'prices', src: src('2026-11-04T09:00:00Z'), quiet: false, month: '2026-10', rows: [{ code: 'WHEAT_US_HRW', value: 249.4, month: 0.021, year: -0.05 }, { code: 'RICE_05', value: 383.2, month: 0, year: null }] },
    { kind: 'outage', src: src('2026-11-08T20:00:00Z'), quiet: false, rows: [{ place: 'IRQ', start: '2026-11-04T06:00:00Z', hours: 3.5 }] },
    { kind: 'sanctions', src: src('2026-11-07T10:00:00Z'), quiet: false, since: '2026-11-02', lists: [{ list: 'US', added: 12, removed: 1 }, { list: 'EU', added: 0, removed: 0 }, { list: 'UK', added: 3, removed: 0 }], places: [{ place: 'RUS', n: 6 }] },
  ],
};

const SUMMARY = 'GDACS issued 2 new orange or red disaster alerts this week, 1 of them red: a tropical cyclone in the Philippines and Viet Nam from 3 November 2026, and an earthquake in Japan from 5 November 2026. '
  + 'UCDP recorded 170 events worldwide in October 2026, against 150 in September 2026. The figures are preliminary. Ukraine: 60 events in October 2026, against 50 in September 2026. '
  + 'In the Pink Sheet, wheat (US hard red winter) averaged $249.40 a tonne in October 2026, up 2.1% on the month. '
  + 'IODA recorded 1 national-scale internet outage, in Iraq, from 4 November 2026, lasting 3.5 hours. '
  + '12 entries were added to the United States sanctions lists and 3 to the United Kingdom list.';

/** Every source licensed: the facts with GDACS's and IODA's counts, levels and lengths. */
const LICENSED = () => false;
/** The summary drafted while GDACS and IODA are withheld (src/data/licences.ts): their events by kind, place and date. */
const PUBLIC = 'GDACS listed a tropical cyclone alert in the Philippines and Viet Nam from 3 November 2026, and an earthquake alert in Japan from 5 November 2026. '
  + 'UCDP recorded 170 events worldwide in October 2026, against 150 in September 2026. The figures are preliminary. Ukraine: 60 events in October 2026, against 50 in September 2026. '
  + 'In the Pink Sheet, wheat (US hard red winter) averaged $249.40 a tonne in October 2026, up 2.1% on the month. '
  + 'IODA recorded an internet outage in Iraq that began on 4 November 2026. '
  + '12 entries were added to the United States sanctions lists and 3 to the United Kingdom list.';

describe('the week’s facts', () => {
  const f = weekFacts('2026-45', WEEK, LICENSED);

  it('come from the frozen week, each with a source, a link and the day the source last changed', () => {
    expect(f).toMatchObject({ id: 'week:2026-45', kind: 'week', subject: 'week 45 of 2026 (2 November 2026 to 8 November 2026)' });
    expect(validateFacts(f, (p) => Boolean(place(p)))).toEqual([]);
    const byId = Object.fromEntries(f.facts.map((x) => [x.id, x]));
    expect(byId.alerts).toMatchObject({ value: 2, unit: 'alerts', source: 'GDACS', date: '2026-11-08' });
    expect(byId['alert-1'].places).toEqual(['PHL', 'VNM']);
    expect(byId['conflict-total']).toMatchObject({ value: 170, period: '2026-10', source: 'UCDP GED Candidate' });
    expect(byId['conflict-total'].statement).toContain('preliminary');
    // A country against the month before: both counts as facts, no percentage (the summary says "Ukraine: 60 events in October 2026, against 50 in September 2026").
    expect(byId['conflict-ukr-prev']).toMatchObject({ value: 50, unit: 'events', period: '2026-09' });
    expect(byId['conflict-ukr-change']).toBeUndefined();
    expect(byId['conflict-total'].statement).toBe('UCDP recorded 170 events of organised violence worldwide in October 2026. The figures are preliminary, from UCDP’s monthly Candidate release.');
    expect(byId['price-wheat-us-hrw']).toMatchObject({ value: 249.4, unit: '$/tonne', period: '2026-10' });
    expect(byId['price-rice-05-month'].statement).toBe('Rice, Thai 5% was unchanged in October 2026 on September 2026.');
    expect(byId['price-rice-05-year']).toBeUndefined();
    expect(byId['outage-1']).toMatchObject({ value: 3.5, unit: 'hours', places: ['IRQ'] });
    expect(byId['sanctions-us-added']).toMatchObject({ value: 12, places: ['USA'] });
    expect(byId['sanctions-eu-none'].statement).toBe('No entries were added to or removed from the EU’s consolidated financial sanctions list.');
    expect(byId['sanctions-eu-added']).toBeUndefined();
  });

  it('pass the repository checks: a fall is "down 5%" for a value of -5, and a list with no changes is one fact', () => {
    // Week 2026-45 failed ci: "down 8.6%" read as a stray figure, and "no entries added" and "no entries removed" from
    // the UK list as one fact said twice.
    const uk = weekFacts('2026-45', { ...WEEK, cards: WEEK.cards.map((c) => (c.kind === 'sanctions' ? { ...c, lists: [{ list: 'UK', added: 0, removed: 0 }] } : c)) });
    expect(uk.facts.find((x) => x.id === 'price-wheat-us-hrw-year')!.statement).toContain('down 5%');
    for (const x of uk.facts) expect(strayNumbers(x, uk.names), x.id).toEqual([]);
    expect(duplicateFacts(uk)).toEqual([]);
    expect(uk.facts.filter((x) => x.id.startsWith('sanctions-uk')).map((x) => x.id)).toEqual(['sanctions-uk-none']);
  });

  it('leave out quiet cards, so last month’s figures never read as this week’s', () => {
    const quiet = weekFacts('2026-45', { ...WEEK, cards: WEEK.cards.map((c) => ({ ...c, quiet: true }) as typeof c) });
    expect(quiet.facts.map((x) => x.id)).toEqual(['week']);
  });

  it('let a neutral summary through the checker, and catch a figure that is not in them', () => {
    const r = checkDraft(SUMMARY, f);
    expect(problemLines(r)).toEqual([]);
    expect(lengthProblems(SUMMARY, 'week')).toEqual([]);
    expect(checkDraft(SUMMARY.replace('170 events', '175 events'), f).ok).toBe(false);
    expect(checkDraft(`${SUMMARY} Prices will rise.`, f).ok).toBe(false);
  });

  it('hold a summary to 100–150 words when it is drafted', () => {
    expect(wordCount('One two, three — four.')).toBe(4);
    expect(lengthProblems('Too short.', 'week')[0]).toMatch(/2 words; it must have 100 to 150/);
    expect(lengthProblems('Too short.', 'river')).toEqual([]);
  });

  it('give several same-day outages in one country a fact of their own, withheld or not', () => {
    const rows = [
      { place: 'DEU', start: '2026-11-04T06:00:00Z', hours: 2 }, { place: 'DEU', start: '2026-11-04T09:00:00Z', hours: 2 },
      { place: 'DEU', start: '2026-11-04T10:00:00Z', hours: 2 }, { place: 'DEU', start: '2026-11-05T10:00:00Z', hours: 2 },
      { place: 'DEU', start: '2026-11-05T11:00:00Z', hours: 4 }, { place: 'IRQ', start: '2026-11-04T06:00:00Z', hours: 2 },
    ];
    const week = { ...WEEK, cards: WEEK.cards.map((c) => (c.kind === 'outage' ? { ...c, rows } : c)) };
    for (const withheld of [true, false]) {
      const f = weekFacts('2026-45', week, (s) => withheld && s === 'ioda');
      expect(duplicateFacts(f), String(withheld)).toEqual([]);
      for (const x of f.facts) expect(strayNumbers(x, f.names), x.id).toEqual([]);
      expect(factsProblems(f), String(withheld)).toEqual([]);
    }
    const w = weekFacts('2026-45', week, (s) => s === 'ioda').facts.filter((x) => x.id.startsWith('outage'));
    expect(w.map((x) => [x.places, x.period, x.value])).toEqual([[['DEU'], '2026-11-04', 3], [['DEU'], '2026-11-05', 2], [['IRQ'], '2026-11-04', undefined]]);
    const n = weekFacts('2026-45', week, () => false).facts;
    expect(n.find((x) => x.id === 'outage-1-count')).toMatchObject({ value: 3, places: ['DEU'] });
    expect(n.filter((x) => /outage-\d+$/.test(x.id)).map((x) => x.value)).toEqual([2, 2, 4, 2]);
  });

  it('finds what the repo tests would fail on in a facts file', () => {
    const f = weekFacts('2026-45', WEEK, LICENSED);
    const bad = { ...f, facts: [...f.facts, { ...f.facts.find((x) => x.places?.length)!, id: 'copy' }, { ...f.facts[2], id: 'stray', statement: `${f.facts[2].statement} 28 of them.` }] };
    const found = factsProblems(bad).join('\n');
    expect(found).toMatch(/copy/);
    expect(found).toMatch(/stray: "28"/);
  });

  it('give the chokepoint count, tracked total and threshold facts of their own', () => {
    const week = { ...WEEK, cards: [{ kind: 'shipping', src: src('2026-11-08T20:00:00Z'), quiet: false, from: '2026-10-26', to: '2026-11-01', tracked: 28, rows: [] } as unknown as WeekData['cards'][number], ...WEEK.cards] };
    const f = weekFacts('2026-45', week, LICENSED);
    const ids = f.facts.map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['chokepoints-below', 'chokepoints-tracked', 'chokepoints-threshold']));
    expect(f.facts.find((x) => x.id === 'chokepoints-tracked')).toMatchObject({ value: 28 });
    expect(f.facts.find((x) => x.id === 'chokepoints-threshold')).toMatchObject({ value: 10, unit: '%' });
    expect(factsProblems(f)).toEqual([]);
  });

  it('give a withheld source’s events by kind, place and date only: no counts, levels or lengths', () => {
    const w = weekFacts('2026-45', WEEK, (s) => s === 'gdacs' || s === 'ioda');
    const ids = w.facts.map((x) => x.id);
    expect(ids).not.toContain('alerts');
    expect(ids).not.toContain('alerts-red');
    expect(ids).not.toContain('outages');
    const byId = Object.fromEntries(w.facts.map((x) => [x.id, x]));
    expect(byId['alert-1']).toMatchObject({ places: ['PHL', 'VNM'], period: '2026-11-03', source: 'GDACS' });
    expect(byId['alert-1'].value).toBeUndefined();
    expect(byId['alert-1'].statement).not.toMatch(/red|orange/i);
    expect(byId['outage-1']).toMatchObject({ places: ['IRQ'], period: '2026-11-04' });
    expect(byId['outage-1'].value).toBeUndefined();
    expect(problemLines(checkDraft(PUBLIC, w))).toEqual([]);
    expect(checkDraft(PUBLIC.replace('began on 4 November 2026', 'began on 4 November 2026 and lasted 3.5 hours'), w).ok).toBe(false);
  });

  it('say an alert GDACS raised in the week was raised, with the day GDACS began tracking it, level only when licensed', () => {
    const rose: WeekData = { ...WEEK, cards: WEEK.cards.map((c) => (c.kind === 'disaster' ? { ...c, alerts: [
      { id: '3', level: 'orange', type: 'DR', places: ['BRA', 'COL'], name: 'Z', from: '2022-09-21', rose: true },
      { id: '4', level: 'red', type: 'EQ', places: ['JPN'], name: 'Y', from: '2026-11-05' },
    ] } : c)) };
    const out = Object.fromEntries(weekFacts('2026-45', rose, (s) => s === 'gdacs').facts.map((x) => [x.id, x]));
    expect(out['alert-1'].statement).toBe('GDACS raised its alert for a drought in Brazil and Colombia in the week; GDACS has tracked this drought since 21 September 2022.');
    expect(out['alert-1'].period).toBe('2022-09-21');
    expect(out['alert-2'].statement).toBe('GDACS issued an alert for an earthquake in Japan, from 5 November 2026.');
    for (const x of [out['alert-1'], out['alert-2']]) expect(x.statement).not.toMatch(/red|orange/i);
    const on = Object.fromEntries(weekFacts('2026-45', rose, LICENSED).facts.map((x) => [x.id, x]));
    expect(on['alert-1'].statement).toBe('GDACS raised its alert for a drought in Brazil and Colombia to orange in the week; GDACS has tracked this drought since 21 September 2022.');
    expect(on['alert-2'].statement).toBe('GDACS issued a red alert for an earthquake in Japan, from 5 November 2026.');
    const draft = 'In the week of 2–8 November 2026, GDACS raised its alert for a drought in Brazil and Colombia that it has tracked since 21 September 2022.';
    expect(problemLines(checkDraft(draft, weekFacts('2026-45', rose, (s) => s === 'gdacs')))).toEqual([]);
  });

  it('give each US list its own count, with the total the card shows, and each list’s added and removed in one fact', () => {
    const us: WeekData = { ...WEEK, cards: WEEK.cards.map((c) => (c.kind === 'sanctions' ? { ...c, lists: [
      { list: 'US', added: 2, removed: 0, parts: { sdn: { added: 1, removed: 0 }, entity: { added: 1, removed: 0 } } },
      { list: 'EU', added: 0, removed: 0 }, { list: 'UK', added: 20, removed: 0 },
    ] } : c)) };
    const f2 = weekFacts('2026-45', us, LICENSED);
    const s = (id: string) => f2.facts.find((x) => x.id === id)?.statement;
    expect(s('sanctions-us-sdn-added')).toBe('1 entry was added to and none removed from the US Specially Designated Nationals (SDN) sanctions list.');
    expect(s('sanctions-us-entity-added')).toBe('1 entry was added to and none removed from the US Entity List for export controls.');
    expect(s('sanctions-us-added')).toBe('2 entries were added in total to the US SDN list and the US Entity List, and none removed.');
    expect(s('sanctions-uk-added')).toBe('20 entries were added to and none removed from the UK Sanctions List.');
    expect(f2.facts.some((x) => x.id.endsWith('-removed'))).toBe(false);
    for (const x of f2.facts) expect(strayNumbers(x, f2.names), x.id).toEqual([]);
    expect(duplicateFacts(f2)).toEqual([]);
    // Both added and removed: a fact holds one figure, so one each.
    expect(f.facts.filter((x) => x.id.startsWith('sanctions-us')).map((x) => x.statement)).toEqual([
      '12 entries were added in total to the US Specially Designated Nationals (SDN) sanctions list and the US Entity List for export controls.',
      '1 entry was removed in total from the US Specially Designated Nationals (SDN) sanctions list and the US Entity List for export controls.',
    ]);
  });

  it('give no dates for lists compared with the week’s Monday, and "since" the day of a copy from another day', () => {
    for (const x of f.facts.filter((y) => y.id.startsWith('sanctions'))) expect(x.statement).not.toMatch(/between|since|November/);
    const later = weekFacts('2026-45', { ...WEEK, cards: WEEK.cards.map((c) => (c.kind === 'sanctions' ? { ...c, since: '2026-11-03' } : c)) }, LICENSED);
    expect(later.facts.find((x) => x.id === 'sanctions-uk-added')!.statement).toBe('3 entries were added to and none removed from the UK Sanctions List since 3 November 2026.');
  });

  it('word the places and the caveat as the card does', () => {
    expect(f.facts.find((x) => x.id === 'sanctions-places')!.statement).toBe('The country named most often in the new entries, by address or nationality, is Russia. An entry can be a person, company, ship or aircraft; the figures count entries, not how strict the measures are.');
  });

  it('still pass week 46’s corrected and approved summary against its frozen facts', () => {
    const read = (p: string) => JSON.parse(readFileSync(new URL(`../../src/data/ai/${p}`, import.meta.url), 'utf8'));
    expect(problemLines(checkDraft(read('texts/weeks/2026-46.json').text, read('facts/weeks/2026-46.json')))).toEqual([]);
  });

  it('give the digest its three counts', () => {
    expect(weekCounts(WEEK)).toEqual([{ kind: 'disaster', n: 2 }, { kind: 'outage', n: 1 }, { kind: 'sanctions', n: 15, lists: 'US and UK' }]);
  });
});

describe('the review steps', () => {
  const f = weekFacts('2026-45', WEEK, LICENSED);
  const root = () => mkdtempSync(join(tmpdir(), 'gt-review-'));

  it('know week ids', () => {
    expect(isTextId('week:2026-45')).toBe(true);
    expect(isTextId('week:2026-60')).toBe(false);
  });

  it('Skip records that the text is not published, for that version only; Approve later still can', () => {
    const r = root();
    const t = saveDraft('week:2026-45', { text: SUMMARY, model: 'm', facts: f, on: '2026-11-09' }, r);
    expect(() => skipText('week:2026-45', { on: '2026-11-09', textHash: 'abcdef012345' }, r)).toThrow(/changed since/);
    skipText('week:2026-45', { on: '2026-11-09', textHash: textHash(t.text) }, r);
    const s = readText('week:2026-45', r)!;
    expect(s).toMatchObject({ skipped: '2026-11-09', approved: false });
    expect(stateOf(s, f)).toBe('skipped');
    approveText('week:2026-45', f, { on: '2026-11-10', via: 'telegram', textHash: textHash(t.text) }, r);
    const a = readText('week:2026-45', r)!;
    expect(a).toMatchObject({ approved: true, approvedVia: 'telegram' });
    expect(a.skipped).toBeUndefined();
    expect(stateOf(a, f)).toBe('approved');
  });

  it('Edit takes a correction only if it passes the check, and makes it a draft to approve again', () => {
    const r = root();
    const t = saveDraft('week:2026-45', { text: SUMMARY, model: 'm', facts: f, on: '2026-11-09' }, r);
    const h = textHash(t.text);
    expect(() => editText('week:2026-45', SUMMARY.replace('170 events', '171 events'), f, { on: '2026-11-09', textHash: h }, r)).toThrow(/does not pass the check[\s\S]*171/);
    expect(readText('week:2026-45', r)!.text).toBe(SUMMARY);
    const fixed = SUMMARY.replace(' The figures are preliminary.', ' The figures are preliminary, from the Candidate release.');
    const e = editText('week:2026-45', `${fixed}\r\n`, f, { on: '2026-11-09', textHash: h }, r);
    expect(e).toMatchObject({ text: fixed, edited: '2026-11-09', approved: false, factsHash: factsHash(f, e.usedFacts, checkDraft(fixed, f).shown) });
    expect(e.usedFacts!.length).toBeGreaterThan(0);
    expect(() => approveText('week:2026-45', f, { on: '2026-11-09', via: 'telegram', textHash: h }, r)).toThrow(/changed since/);
    expect(approveText('week:2026-45', f, { on: '2026-11-09', via: 'telegram', textHash: textHash(fixed) }, r).approved).toBe(true);
  });

  it('send the exact text with buttons that name its version', () => {
    const t = { id: 'week:2026-45', text: 'A <b> & text', author: 'ai' as const, approved: false, drafted: '2026-11-09', model: 'claude-sonnet-5-5' };
    const m = reviewMessage(t, f);
    expect(m.text).toContain('A &lt;b&gt; &amp; text');
    expect(m.text).toContain('This week’s summary, week 45 of 2026');
    const buttons = m.extra.reply_markup.inline_keyboard[0].map((b) => parseCallback(b.callback_data));
    expect(buttons).toEqual(['a', 'e', 's'].map((action) => ({ action, id: 'week:2026-45', hash: textHash(t.text) })));
  });
});

describe('the summary and digest runs', () => {
  const sent: { text: string; extra?: Record<string, unknown> }[] = [];
  const b: Bot = { configured: true, send: async (text, extra) => { sent.push({ text, extra }); return true; } };
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); sent.length = 0; });

  /** A repository with the prompt and a data folder holding the frozen week, as the week workflow has it. */
  function repo(): string {
    const r = mkdtempSync(join(tmpdir(), 'gt-week-'));
    mkdirSync(join(r, 'src/data/ai'), { recursive: true });
    cpSync(join(process.cwd(), 'src/data/ai/prompt.md'), join(r, 'src/data/ai/prompt.md'));
    mkdirSync(join(r, 'data/weeks'), { recursive: true });
    writeFileSync(join(r, 'data/weeks/2026-45.json'), JSON.stringify(WEEK));
    vi.stubEnv('GT_DATA_DIR', join(r, 'data'));
    vi.spyOn(process, 'cwd').mockReturnValue(r);
    return r;
  }
  const model = (...replies: string[]): DraftClient => { let i = 0; return { complete: async () => ({ text: replies[Math.min(i++, replies.length - 1)], model: 'claude-sonnet-5-5' }) }; };

  it('drafts and saves a passing summary once, and leaves sending it to the workflow', async () => {
    const r = repo();
    expect(await summary('2026-45', () => model(PUBLIC), b, '2026-11-09')).toEqual({ outcome: 'drafted' });
    expect(readText('week:2026-45', r)).toMatchObject({ text: PUBLIC, approved: false, drafted: '2026-11-09' });
    // No Approve button yet: the draft is not on main until the workflow has pushed it.
    expect(sent).toHaveLength(0);
    expect(await summary('2026-45', () => model(PUBLIC), b)).toEqual({ outcome: 'exists', detail: 'draft' });
  });

  it('sends the draft for review only after week.yml has pushed it', () => {
    const yml = readFileSync(new URL('../../.github/workflows/week.yml', import.meta.url), 'utf8');
    const push = yml.indexOf('git push origin HEAD:main');
    expect(push).toBeGreaterThan(0);
    expect(yml.indexOf('npm run ai:review -- send "$TEXT_ID"')).toBeGreaterThan(push);
    expect(yml).toMatch(/for attempt in 1 2 3 4 5/);
  });

  it('drops a draft that fails twice and tells the owner the week shows the cards only', async () => {
    const r = repo();
    const bad = SUMMARY.replace('170 events', '999 events');
    expect((await summary('2026-45', () => model(bad), b)).outcome).toBe('dropped');
    expect(readText('week:2026-45', r)).toBeNull();
    expect(sent[0].text).toMatch(/failed the number and fact check twice/);
  });

  it('runs with cards only without an API key, and does nothing for a week not archived', async () => {
    repo();
    expect((await summary('2026-45', () => { throw new NoKeyError(); }, b)).outcome).toBe('no key');
    expect((await summary('2026-44', () => model(SUMMARY), b)).outcome).toBe('not frozen');
  });

  it('builds the digest from the approved summary, or the counts, with the archive link', () => {
    const withSummary = digestPost('2026-45', WEEK, SUMMARY);
    expect(withSummary).toContain('Week 45 on geopolitics.tools: 2–8 November 2026');
    expect(withSummary).toContain(SUMMARY);
    expect(withSummary).toContain('Summary drafted with AI from the week’s data and reviewed by the editor.');
    expect(withSummary).toContain('https://geopolitics.tools/this-week/2026-45');
    // No summary: the page's "What changed" rows as bullets, in the page's order, each source in brackets, six at most.
    const post = digestPost('2026-45', WEEK, null);
    expect(post.split('\n').filter((l) => l.startsWith('• '))).toEqual([
      '• Red alert: tropical cyclone, Philippines and Vietnam (GDACS)',
      '• Orange alert: earthquake, Japan (GDACS)',
      '• UCDP published October 2026: 170 events recorded worldwide, most in Ukraine (UCDP GED Candidate)',
      // IODA is withheld: its outage by name, with no count.
      '• Internet outage began in Iraq (IODA, Georgia Tech)',
      '• US SDN list and Entity List: 12 added, 1 removed (US Consolidated Screening List)',
      '• UK Sanctions List: 3 added (UK Sanctions List)',
    ]);
    expect(post).toContain('What changed:\n• Red alert');
    expect(post).toContain('\nAnd 1 more change\n');
    expect(post).not.toMatch(/national-scale|new orange or red disaster alerts|No new data/);
    expect(post).toContain('https://geopolitics.tools/this-week/2026-45');
    expect(post).not.toContain('drafted with AI');
    // Without rows, the sources with nothing new, once; with nothing at all, the page's one line.
    const quiet = digestPost('2026-45', { ...WEEK, cards: WEEK.cards.map((c) => ({ ...c, quiet: true, ...(c.kind === 'disaster' ? { alerts: [] } : {}) })) as WeekData['cards'] }, null);
    expect(quiet).not.toContain('•');
    expect(quiet).toMatch(/\nNo new data: GDACS disaster alerts \(no new data since 8 Nov\), UCDP conflict \(latest release 4 Nov, covers October 2026\), IODA outages \(no new data since 8 Nov\)/);
    expect(digestPost('2026-45', { ...WEEK, cards: [] }, null)).toContain('\nNo source reported a new event or release in this week.\n');
    expect(digestPost('2026-45', { ...WEEK, cards: [] }, null)).not.toContain('What changed:');
    expect(weekUrl('2026-45')).toBe('https://geopolitics.tools/this-week/2026-45');
  });

  it('takes the withheld check and the credit names from its caller, so the digest never loads a data snapshot', async () => {
    const { changesOf } = await import('../../src/lib/week-changes.ts');
    // Whatever the caller says is withheld is given by name, with no level (GDACS here, IODA in the digest's pure check).
    const row = (isWithheld: (s: string) => boolean) => changesOf(WEEK, null, { isWithheld, credit: (id) => id, links: false }).rows.filter((r) => r.kind === 'disaster').map((r) => r.text);
    expect(row(() => false)[0]).toBe('Red alert: tropical cyclone, Philippines and Vietnam');
    expect(row((s) => s === 'gdacs')[0]).toBe('Tropical cyclone: Philippines and Vietnam');
    expect(changesOf(WEEK, null, { isWithheld: (s) => s === 'ioda', credit: (id) => id, links: false }).rows.find((r) => r.kind === 'outage')!.text).toBe('Internet outage began in Iraq');
    // The digest's own env is pure: IODA withheld, dataset sources by their short names, no snapshot read.
    const src = { fetched: '2026-11-08T23:10:00Z', changed: '2026-11-05T10:00:00Z' };
    const withData = { ...WEEK, cards: [...WEEK.cards, { kind: 'datasets', src, quiet: false, items: [{ id: 'unhcr', changed: '2026-11-05', to: '2026' }, { id: 'imf-weo', changed: '2026-11-04', to: '2031' }] }] as WeekData['cards'] };
    const post = digestPost('2026-45', { ...withData, cards: withData.cards.filter((c) => c.kind === 'datasets') }, null);
    expect(post).toContain('• New data: UNHCR refugee data, data to 2026 (UNHCR)');
    expect(post).toContain('• New data: IMF World Economic Outlook, data to 2031 (includes projections) (IMF World Economic Outlook)');
  });

  it('sends the digest to the owner with Post, never while on the holding page or before the page is live', async () => {
    repo();
    expect(await digest('2026-45', b, { holding: true })).toBe('holding');
    expect(sent).toEqual([]);
    expect(await digest('2026-45', b, { holding: false, check: async () => ({ status: 404 }) })).toBe('not live');
    sent.length = 0;
    expect(await digest('2026-45', b, { holding: false, check: async () => ({ status: 200 }) })).toBe('sent');
    expect(sent).toHaveLength(2);
    const post = sent[1];
    expect(post.text).toContain('• Red alert: tropical cyclone, Philippines and Vietnam (GDACS)');
    expect((post.extra!.reply_markup as { inline_keyboard: { callback_data: string }[][] }).inline_keyboard[0].map((x) => x.callback_data)).toEqual(['p|2026-45', 'x|2026-45']);
  });

  it('checks the page with a GET and its own User-Agent, and tells a Cloudflare 403 apart from the page', async () => {
    const calls: RequestInit[] = [];
    const answer = (status: number, headers: Record<string, string> = {}, body = '') => (async (_u: unknown, init?: RequestInit) => { calls.push(init!); return new Response(body, { status, headers }); }) as typeof fetch;
    expect(await checkPage('https://geopolitics.tools/this-week/2026-47', answer(200))).toEqual({ status: 200 });
    expect(calls[0]).toMatchObject({ method: 'GET', headers: { 'User-Agent': DIGEST_AGENT } });
    // GitHub Actions on 23 Nov: Cloudflare's managed challenge, a 403 with cf-mitigated; or the challenge page alone.
    expect(await checkPage('u', answer(403, { 'cf-mitigated': 'challenge' }))).toEqual({ status: 403, blocked: true });
    expect(await checkPage('u', answer(403, {}, '<title>Just a moment...</title><script src="/cdn-cgi/challenge-platform/h/b/orchestrate/chl_page/v1"></script>'))).toEqual({ status: 403, blocked: true });
    // A 403 from the site itself is not a Cloudflare block.
    expect(await checkPage('u', answer(403, {}, 'Forbidden'))).toEqual({ status: 403, blocked: false });
    expect(await checkPage('u', answer(404))).toEqual({ status: 404 });
    expect(await checkPage('u', (async () => { throw new Error('offline'); }) as typeof fetch)).toEqual({ status: 0 });
  });

  it('on a Cloudflare 403 falls back to the production deploy: sends when it succeeded, refuses when it failed', async () => {
    repo();
    const blocked = async () => ({ status: 403, blocked: true });
    let asked = 0;
    const deploy = (state: 'ok' | 'failed' | 'unknown') => async () => { asked++; return { state, detail: 'https://github.com/x/y/actions/runs/1' }; };
    sent.length = 0;
    expect(await digest('2026-45', b, { holding: false, check: blocked, deployed: deploy('ok') })).toBe('sent');
    // The owner is told the page was not checked, then gets the intro and the post.
    expect(sent).toHaveLength(3);
    expect(sent[0].text).toMatch(/could not be checked \(Cloudflare blocked the check, 403\), but the production deploy with this week succeeded/);
    sent.length = 0;
    expect(await digest('2026-45', b, { holding: false, check: blocked, deployed: deploy('failed') })).toBe('deploy failed');
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toMatch(/^No digest yet: .* the production deploy with this week failed/);
    // A deploy it cannot find: the digest goes to the owner with a warning to open the link first.
    sent.length = 0;
    expect(await digest('2026-45', b, { holding: false, check: blocked, deployed: deploy('unknown') })).toBe('sent');
    expect(sent[0].text).toMatch(/Open the link before you tap Post/);
    // A real 404 refuses without asking about the deploy.
    asked = 0;
    expect(await digest('2026-45', b, { holding: false, check: async () => ({ status: 404 }), deployed: deploy('ok') })).toBe('not live');
    expect(asked).toBe(0);
  });

  it('finds the production deploy that includes the commit adding the week', async () => {
    const sha = 'a'.repeat(40), later = 'b'.repeat(40), other = 'c'.repeat(40);
    const runs = [
      { id: 3, head_sha: other, event: 'pull_request', html_url: 'run3' },
      { id: 2, head_sha: later, event: 'workflow_dispatch', html_url: 'run2' },
      { id: 1, head_sha: sha, event: 'push', html_url: 'run1' },
    ];
    const api = (jobs: Record<number, string>) => async (path: string) => {
      if (path.startsWith('repos/o/r/commits?')) return path.includes(encodeURIComponent('src/data/ai/facts/weeks/2026-47.json')) ? [{ sha }] : [];
      if (path.startsWith('repos/o/r/actions/workflows/ci.yml/runs')) return { workflow_runs: runs };
      if (path.startsWith('repos/o/r/compare/')) return { status: path.endsWith(later) ? 'ahead' : 'diverged' };
      const id = Number(path.match(/runs\/(\d+)\/jobs/)![1]);
      return { jobs: [{ name: 'check', conclusion: 'success' }, { name: 'production', conclusion: jobs[id] ?? null }] };
    };
    // A run after the commit whose production job was skipped because an earlier job failed is a failed deploy.
    const skipApi = async (path: string) => (path.includes('/jobs') ? { jobs: [{ name: 'test', conclusion: 'failure' }, { name: 'production', conclusion: 'skipped' }] } : api({})(path));
    expect(await productionDeployed('2026-47', skipApi, 'o/r')).toEqual({ state: 'failed', detail: 'run2' });
    // Skipped with nothing failed (a run that was never meant to deploy) says nothing.
    const quiet = async (path: string) => (path.includes('/jobs') ? { jobs: [{ name: 'test', conclusion: 'success' }, { name: 'production', conclusion: 'skipped' }] } : api({})(path));
    expect((await productionDeployed('2026-47', quiet, 'o/r')).state).toBe('unknown');
    // The dispatched deploy after the week's commit succeeded.
    expect(await productionDeployed('2026-47', api({ 2: 'success', 1: 'failure' }), 'o/r')).toEqual({ state: 'ok', detail: 'run2' });
    // Every deploy that includes it failed.
    expect(await productionDeployed('2026-47', api({ 2: 'failure', 1: 'failure' }), 'o/r')).toEqual({ state: 'failed', detail: 'run2' });
    // Still running, or no commit adds the week: unknown.
    expect((await productionDeployed('2026-47', api({}), 'o/r')).state).toBe('unknown');
    expect((await productionDeployed('2026-48', api({ 2: 'success' }), 'o/r')).state).toBe('unknown');
    expect((await productionDeployed('2026-47', api({}), undefined)).state).toBe('unknown');
  });
});

describe('the summary’s period', () => {
  it('is in its heading and label, and drafts name the week instead of writing "this week"', async () => {
    const { WEEK_TEXT: W, range } = await import('../../src/i18n/week.en.ts');
    const { readFileSync } = await import('node:fs');
    expect(W.summaryTitle(range('2026-11-02', '2026-11-08', { long: true, year: false }))).toBe('The week in brief: 2–8 November');
    expect(W.aiLabel).toMatch(/^Drafted with AI from that week’s data/);
    expect(W.cardsSpan('3–9 November 2026')).toBe('The figures and cards below cover the last 7 days, 3–9 November 2026.');
    const prompt = readFileSync(new URL('../../src/data/ai/prompt.md', import.meta.url), 'utf8');
    expect(prompt).toContain('("in the week of 2–8 November")');
    expect(prompt).toMatch(/never\s+write "this week"/);
  });

  it('tells the draft how to use each source of the week’s facts, with its neutral-wording and source rules kept', async () => {
    const { readFileSync } = await import('node:fs');
    const week = readFileSync(new URL('../../src/data/ai/prompt.md', import.meta.url), 'utf8').split('## Task: week')[1].split('## Redraft')[0];
    for (const word of ['USGS', 'IMF PortWatch', 'CelesTrak', 'Epoch AI', 'programme', 'new data']) expect(week, word).toContain(word);
    expect(week).toMatch(/never\s+the\s+week's/);
    expect(week).toMatch(/not how strict the measures are/);
    expect(week).toMatch(/judging words/);
    expect(week).toMatch(/100 to 150 words/);
  });
});
