// The unit tests run before CI pulls the data snapshot, so this one runs on the sample files, which lack some sources:
// the mapping is checked as written, and a row only where its target pages exist.
process.env.GT_DATA = 'sample';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RELATED_LINKS, blocRelated } from '../../src/data/related-links.ts';
import { RELATED_LABELS } from '../../src/i18n/related.en.ts';
import { RELATED_MAX, relatedFor, relatedForBloc, resolveRelated, skippedRelated } from '../../src/lib/related.ts';
import { routes } from '../../src/lib/routes.ts';

const liveKeys = () => routes().filter((r) => r.live);

describe('related links', () => {
  // The first call loads the data snapshot and builds the route registry.
  beforeAll(() => { routes(); }, 120_000);

  it('every entry has one to three links, and none links to its own page', () => {
    for (const key of Object.keys(RELATED_LINKS)) {
      expect(RELATED_LINKS[key].length, key).toBeGreaterThanOrEqual(1);
      expect(RELATED_LINKS[key].length, key).toBeLessThanOrEqual(RELATED_MAX);
      const row = relatedFor(key);
      expect(row.length, key).toBeLessThanOrEqual(RELATED_MAX);
      expect(RELATED_LINKS[key], key).not.toContain(key);
      expect(row.map((l) => l.href), key).not.toContain(routes().find((r) => r.key === key)?.path);
    }
  });

  it('the pages of the brief and every live indicator page have a row', () => {
    for (const key of ['view:conflict:events', 'view:blocs:all', 'view:oil:trade']) expect(RELATED_LINKS[key], key).toBeTruthy();
    for (const r of liveKeys().filter((x) => x.kind === 'indicator')) expect(RELATED_LINKS[r.key], r.key).toBeTruthy();
  });

  it('every grouping page has a row: history if it has one, overlap, then spending (oil for OPEC and OPEC+)', () => {
    for (const r of liveKeys().filter((x) => x.key.startsWith('view:blocs:') && x.key !== 'view:blocs:all')) {
      const bloc = r.key.slice('view:blocs:'.length);
      const targets = blocRelated(bloc);
      expect(targets, bloc).toHaveLength(3);
      expect(targets[1]).toBe('tool:blocs-overlap');
      expect(targets[2], bloc).toBe(bloc === 'opec' || bloc === 'opec-plus' ? 'view:oil:production' : 'indicator:milusd');
      // The overlap page does not depend on a source, so it is in the resolved row.
      expect(relatedForBloc(bloc).map((l) => l.href), bloc).toContain('/blocs/overlap');
    }
    expect(blocRelated('nato')[0]).toBe('view:alliance-history:nato');
    expect(blocRelated('aukus')[0]).toBe('view:blocs:all');
    expect(blocRelated('opec-plus')[0]).toBe('view:blocs:all');
  });

  it('every target has a label (the low-carbon share too)', () => {
    for (const [page, targets] of Object.entries(RELATED_LINKS)) {
      // A grouping's history page is labelled with the grouping's name (RELATED_TEXT.history).
      for (const to of targets.filter((t) => !t.startsWith('view:alliance-history:'))) expect(RELATED_LABELS[to], `${page} → ${to}`).toBeTruthy();
    }
    expect(RELATED_LABELS['indicator:lowcarbon']).toBe('Low-carbon share of electricity');
    for (const page of ['indicator:power', 'indicator:coalpower', 'indicator:windsolar', 'indicator:co2pc']) {
      expect(relatedFor(page).map((l) => l.href), page).toContain('/indicators/low-carbon-electricity-share');
    }
    expect(relatedFor('indicator:lowcarbon').map((l) => l.href)).toEqual(['/electricity', '/indicators/wind-and-solar-electricity-share', '/indicators/co2-emissions-per-person']);
  });

  it('fails a build on real data for a live indicator page with no entry, and not a sample build', () => {
    const live = liveKeys().find((r) => r.kind === 'indicator')!;
    expect(live, 'the sample files have an indicator page').toBeTruthy();
    expect(() => relatedFor(live.key, { strict: true, links: {} })).toThrow(/has no entry in RELATED_LINKS/);
    expect(relatedFor(live.key, { strict: false, links: {} })).toEqual([]);
    // A page that is not an indicator page may have no row, on real data too.
    expect(relatedFor('view:oil:production', { strict: true, links: {} })).toEqual([]);
  });

  it('labels are short and plain', () => {
    // The share of people analysed says whom the share is of, so it runs long.
    const LONG_LABELS = ['view:food-crises:hungershare'];
    expect(RELATED_LABELS['tool:supply-chains:soy']).toBe('Soybean supply chain');
    expect(RELATED_LABELS['view:blocs:all']).toBe('Groupings per country, on a map');
    expect(RELATED_LABELS['view:food-crises:hungershare']).toBe('Share of people analysed in food crisis, on a map');
    for (const [to, label] of Object.entries(RELATED_LABELS)) {
      if (!LONG_LABELS.includes(to)) expect(label.length, to).toBeLessThanOrEqual(45);
      expect(label, to).not.toMatch(/read more|click|here/i);
    }
  });

  it('fails on a page that is not live, a missing label, a row that is too long', () => {
    expect(() => resolveRelated('x', ['view:nope:nope'])).toThrow(/no label/);
    expect(() => resolveRelated('x', ['indicator:gdp', 'indicator:gdppc', 'indicator:growth', 'indicator:inflation'])).toThrow(/wants 1–3/);
    expect(() => resolveRelated('x', [])).toThrow();
    const gone = () => undefined;
    expect(() => resolveRelated('x', ['indicator:gdp'], { isLive: gone, strict: true })).toThrow(/not a live page/);
    // A sample-data build drops the link and warns about it once.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(resolveRelated('page:a', ['indicator:gdp'], { isLive: gone, strict: false })).toEqual([]);
    expect(resolveRelated('page:a', ['indicator:gdp'], { isLive: gone, strict: false })).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('page:a to indicator:gdp');
    expect(skippedRelated()).toContain('page:a → indicator:gdp');
    warn.mockRestore();
  });
});
