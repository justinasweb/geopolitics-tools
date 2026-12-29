import { describe, expect, it } from 'vitest';

// The homepage's tool row: the live tools only, always in the design's order (Atlas, Explorer, Dependencies,
// Supply chains, Bloc overlap, This week), each linked where the route registry says; a tool that is not live is
// left out, never shown as coming. Then the row and the worked questions the build makes from the sample files.
process.env.GT_DATA = 'sample';

describe('homepage tool row', () => {
  it('lists only live tools, in the fixed order', async () => {
    const { toolRow } = await import('../../src/lib/home.ts');
    // Given out of order, with Dependencies and Atlas not live.
    const live: Record<string, string> = { week: '/this-week', 'tool:blocs-overlap': '/blocs/overlap', 'tool:explorer': '/explorer', 'tool:supply-chains': '/supply-chains' };
    const row = toolRow((k) => (live[k] ? { path: live[k] } : undefined), () => 10);
    expect(row.map((t) => t.id)).toEqual(['explorer', 'supply-chains', 'blocs-overlap', 'this-week']);
    expect(row.map((t) => t.href)).toEqual(['/explorer', '/supply-chains', '/blocs/overlap', '/this-week']);
    expect(row.find((t) => t.id === 'supply-chains')?.desc).toBe('Supplier to buyer flows for 10 goods');
  });

  it('keeps all six in order when every tool is live, each with a name and a short line', async () => {
    const { toolRow, TRAIL } = await import('../../src/lib/home.ts');
    const row = toolRow((k) => ({ path: `/${k}` }), () => 0);
    expect(row.map((t) => t.id)).toEqual([...TRAIL]);
    expect(TRAIL).toEqual(['atlas', 'explorer', 'dependencies', 'supply-chains', 'blocs-overlap', 'this-week']);
    for (const t of row) {
      expect(t.name).not.toBe('');
      expect(t.desc.length).toBeLessThanOrEqual(46);
    }
  });

  it('is empty when no tool is live', async () => {
    const { toolRow } = await import('../../src/lib/home.ts');
    expect(toolRow(() => undefined)).toEqual([]);
  });

  it('links worked questions and prepared questions to live pages only, naming where each opens', async () => {
    const { questionCards, questions } = await import('../../src/lib/home.ts');
    const { routes } = await import('../../src/lib/routes.ts');
    const paths = new Set(routes().filter((r) => r.live).map((r) => r.path));
    const path = (href: string) => href.split(/[?#]/)[0];
    for (const c of questionCards()) {
      expect(paths.has(path(c.href))).toBe(true);
      expect(c.go).toMatch(/^Open /);
      expect(c.source).not.toBe('');
    }
    const qs = questions();
    expect(qs.length).toBeLessThanOrEqual(6);
    for (const q of qs) expect(paths.has(path(q.href))).toBe(true);
  });

  it('lists every country page in the Countries finder, only territories marked', async () => {
    const { countryOptions } = await import('../../src/lib/home.ts');
    const { routes } = await import('../../src/lib/routes.ts');
    const opts = countryOptions();
    expect(opts.length).toBe(routes().filter((r) => r.live && r.kind === 'country').length);
    expect(opts.find((o) => o.href === '/countries/china')?.note).toBeUndefined();
    expect(opts.filter((o) => o.note).every((o) => o.note === 'Territory')).toBe(true);
  });

  it("shows the This week strip with the first row of each kind (three at most) of the page's What changed rows, and says so with none, and hides it without /this-week", async () => {
    const { weekStrip } = await import('../../src/lib/home.ts');
    const live = (k: string) => (k === 'week' ? { path: '/this-week' } : undefined);
    const row = (kind: string, text: string, over: Record<string, unknown> = {}) => ({ kind, label: kind[0].toUpperCase() + kind.slice(1), text, source: 'GDACS', date: '21 Oct', datetime: '2026-10-21', anchor: `wk-${kind}`, tags: [], ...over });
    const changes = [
      row('disaster', 'Red alert: tropical cyclone, Philippines'), row('disaster', 'Earthquake M6.4, Japan, depth 35 km', { source: 'USGS' }), row('outage', 'Internet outage began in Iraq', { source: 'IODA, Georgia Tech' }),
      row('sanctions', 'UK Sanctions List: 3 added'), row('sanctions', 'US SDN list and Entity List: 2 added'), row('prices', 'Prices for September 2026 published'),
      row('datasets', 'New data: UNHCR refugee data, data to 2026', { anchor: undefined, href: '/refugees' }),
    ];
    const page = (c: unknown[]) => () => ({ rangeText: '27 October – 2 November 2026', changes: c }) as never;
    const s = weekStrip(page(changes), live)!;
    // The first row of each of the first three kinds, in the page's order (the second earthquake and the second sanctions row wait),
    // each linking to its card on the page; the count is of all the rows.
    expect(s).toMatchObject({ range: '27 October – 2 November 2026', href: '/this-week', total: 7 });
    expect(s.rows.map((r) => [r.kind, r.label, r.text, r.source, r.date, r.href])).toEqual([
      ['disaster', 'Disaster', 'Red alert: tropical cyclone, Philippines', 'GDACS', '21 Oct', '/this-week#wk-disaster'],
      ['outage', 'Outage', 'Internet outage began in Iraq', 'IODA, Georgia Tech', '21 Oct', '/this-week#wk-outage'],
      ['sanctions', 'Sanctions', 'UK Sanctions List: 3 added', 'GDACS', '21 Oct', '/this-week#wk-sanctions'],
    ]);
    // A row with no card links to the page it names.
    expect(weekStrip(page([changes[6]]), live)!.rows[0].href).toBe('/refugees');
    // Fewer than three kinds: the next rows of the list fill the rest, still in the page's order.
    expect(weekStrip(page(changes.slice(0, 2)), live)!.rows.map((r) => r.text)).toEqual(['Red alert: tropical cyclone, Philippines', 'Earthquake M6.4, Japan, depth 35 km']);
    expect(weekStrip(page([...changes.slice(0, 2), changes[3], changes[4]]), live)!.rows.map((r) => r.text)).toEqual(['Red alert: tropical cyclone, Philippines', 'Earthquake M6.4, Japan, depth 35 km', 'UK Sanctions List: 3 added']);
    // No rows: the strip stays, with its page link and no zero count.
    expect(weekStrip(page([]), live)).toEqual({ range: '27 October – 2 November 2026', href: '/this-week', rows: [], total: 0 });
    expect(weekStrip(page(changes), () => undefined)).toBeNull();
    expect(weekStrip(() => null, live)).toBeNull();
  });

  it('picks the first row of each kind, then fills in order', async () => {
    const { stripPicks } = await import('../../src/lib/home.ts');
    expect(stripPicks(['a', 'a', 'a', 'b', 'c', 'c', 'd'])).toEqual([0, 3, 4]);
    expect(stripPicks(['a', 'a', 'a', 'a'])).toEqual([0, 1, 2]);
    expect(stripPicks(['a', 'a', 'b', 'b', 'b'])).toEqual([0, 1, 2]);
    expect(stripPicks(['a', 'b'])).toEqual([0, 1]);
    expect(stripPicks([])).toEqual([]);
  });

  it('words the strip’s link by how many changes the page has', async () => {
    const { HOME_TEXT } = await import('../../src/i18n/home.en.ts');
    expect([9, 2, 1, 0].map(HOME_TEXT.weekMore)).toEqual(['See all 9 changes', 'See all 2 changes', 'See the change', 'See this week']);
  });

  it('words the This week tile as what the page is', async () => {
    const { TRAIL_TEXT } = await import('../../src/i18n/en.ts');
    expect(TRAIL_TEXT.tools['this-week'][1]).toBe('What changed in the last 7 days');
  });

  it('gives each country card the first sentence of its page summary, tagged when the USGS year is an estimate the sentence does not name', async () => {
    const { countryFact } = await import('../../src/lib/home.ts');
    const { countryModel } = await import('../../src/lib/country.ts');
    for (const id of ['USA', 'CHN', 'RUS']) {
      const m = countryModel(id);
      const f = countryFact(id);
      expect(f.fact).toBe(m?.summary[0] ?? null);
      const lead = m?.minerals.slice(0, 3).find((x) => x.measure === 'mine') ?? m?.minerals[0];
      // No tag when the sentence already ends "…, estimated)." in words.
      const says = Boolean(f.fact?.endsWith(', estimated).'));
      expect(f.estimated).toBe(Boolean(f.fact && lead?.estimated && !says));
      if (says) expect(f.estimated).toBe(false);
    }
    expect(countryFact('XXX')).toEqual({ fact: null, estimated: false });
  });

  it('shows the three largest economies by GDP as cards, the next six as links, with the rule, year and source', async () => {
    const { places } = await import('../../src/lib/home.ts');
    const { indicatorModel } = await import('../../src/lib/indicator.ts');
    const { countryHref } = await import('../../src/lib/routes.ts');
    const gdp = indicatorModel('gdp');
    const p = places();
    if (!gdp) return expect(p.gdp).toBeNull();
    const ranked = gdp.common.map((r) => countryHref(r.id)).filter(Boolean);
    expect(p.gdp!.cards.map((c) => c.href)).toEqual(ranked.slice(0, 3));
    expect(p.gdp!.links.map((l) => l.href)).toEqual(ranked.slice(3, 9));
    expect(p.gdp!.year).toBe(gdp.year);
    expect(p.gdp!.source).toBe('World Bank');
  });

  it('links Compare to the /countries section, only when a Compare page is live', async () => {
    const { places } = await import('../../src/lib/home.ts');
    const { routes } = await import('../../src/lib/routes.ts');
    const any = routes().some((r) => r.kind === 'compare' && r.live);
    expect(places().compareHref).toBe(any ? '/countries#compare' : null);
  });

  it('answers who exports the most oil with the three largest net exporters of /oil/trade, in its unit, source and year', async () => {
    const { questionCards } = await import('../../src/lib/home.ts');
    const { energyPage, amountShort, isPreliminary } = await import('../../src/lib/energy.ts');
    const { ENERGY_TEXT } = await import('../../src/i18n/energy.en.ts');
    const { place } = await import('../../src/lib/places.ts');
    const card = questionCards().find((c) => c.q === 'Which countries export the most oil, after their own use?');
    const p = energyPage('oil-trade');
    if (!card || !p) return;
    const top = p.byYear[p.year].rows.filter((x) => x.value > 0).slice(0, 3);
    expect(card.href).toBe('/oil/trade');
    expect(card.go).toBe('Open the oil trade map');
    expect(card.measure).toBe('Net oil exports: output minus use');
    expect(card.bars!.map((b) => b.name)).toEqual(top.map((x) => place(x.id)!.name));
    expect(card.bars!.map((b) => b.value)).toEqual(top.map((x) => amountShort('oil', 'trade', x.value)));
    expect(card.bars![0].value).toMatch(/m\u00a0b\/d$/);
    expect(card.bars![0].width).toBe(100);
    expect(card.source).toBe(ENERGY_TEXT.source);
    expect(card.parts).toEqual([String(p.year)]);
    expect(card.status).toBe(isPreliminary(p, p.year) ? 'preliminary' : undefined);
  });

  it('no longer has the Treasuries question', async () => {
    const { questionCards } = await import('../../src/lib/home.ts');
    expect(questionCards().map((c) => c.q)).not.toContain('Who holds US government debt?');
  });

  it('starts from the Chinese lending and conflict questions, not the chokepoints and refugee-host ones', async () => {
    const { questions } = await import('../../src/lib/home.ts');
    const qs = questions();
    const labels = qs.map((q) => q.label);
    expect(labels).not.toContain('Which chokepoints carry the most oil?');
    expect(labels).not.toContain('Who hosts the most refugees and others in need of protection?');
    expect(qs.find((q) => q.label === 'Who received the most Chinese loans and grants?')).toMatchObject({ href: '/chinese-lending', to: expect.stringMatching(/^Chinese loans and grants · 2000–20\d\d$/) });
    expect(qs.find((q) => q.label === 'Where do conflicts kill the most people?')).toMatchObject({ href: '/conflict', to: 'Conflict' });
  });

  it('has satellites, not the Nile, among the Try links', async () => {
    const { tryLinks } = await import('../../src/lib/search.ts');
    const t = tryLinks();
    expect(t.map((l) => l.label)).not.toContain('Nile');
    expect(t.find((l) => l.label === 'satellites')?.href).toBe('/space');
  });

  it('links the gas question to the Dependencies grid with the country found, so the reader lands on the table', async () => {
    const { gasCard } = await import('../../src/lib/home.ts');
    const card = gasCard('HUN');
    if (!card) return;
    expect(card.href).toMatch(/\?sort=gas&find=Hungary#grid$/);
  });

  it('says in the summary’s source when USGS’s mineral figures are estimates, as the minerals section does', async () => {
    const { countryModel } = await import('../../src/lib/country.ts');
    let seen = 0;
    for (const id of ['USA', 'CHN', 'RUS', 'AUS', 'COD', 'CHL', 'ZAF']) {
      const m = countryModel(id);
      const mined = m?.minerals.slice(0, 3).filter((x) => x.measure === 'mine') ?? [];
      if (!mined.length) continue;
      const line = m!.summary.find((x) => x.includes(' mines '))!;
      expect(line.endsWith(mined.some((x) => x.estimated) ? ', estimated).' : `, ${mined[0].year}).`), id).toBe(true);
      if (mined.some((x) => x.estimated)) seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });
});
