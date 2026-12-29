import { beforeAll, describe, expect, it } from 'vitest';
import { RELATED_LINKS, blocRelated } from '../../src/data/related-links.ts';
import { RELATED_LABELS } from '../../src/i18n/related.en.ts';
import { RELATED_MAX, relatedFor, relatedForBloc, resolveRelated } from '../../src/lib/related.ts';
import { routes } from '../../src/lib/routes.ts';

const liveKeys = () => routes().filter((r) => r.live);

describe('related links', () => {
  // The first call loads the data snapshot and builds the route registry.
  beforeAll(() => { routes(); }, 120_000);

  it('every entry resolves to live pages, one to three of them, none to itself', () => {
    for (const key of Object.keys(RELATED_LINKS)) {
      const row = relatedFor(key);
      expect(row.length, key).toBeGreaterThan(0);
      expect(row.length, key).toBeLessThanOrEqual(RELATED_MAX);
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
      const row = relatedForBloc(bloc);
      expect(row, bloc).toHaveLength(3);
      expect(row[1].href).toBe('/blocs/overlap');
      expect(row[2].href).toBe(bloc.startsWith('opec') ? '/oil' : '/indicators/military-spending-usd');
    }
    expect(relatedForBloc('nato')[0].href).toBe('/blocs/nato/history');
    expect(relatedForBloc('aukus')[0].href).toBe('/blocs');
    expect(blocRelated('opec-plus')[0]).toBe('view:blocs:all');
  });

  it('labels are short and plain', () => {
    for (const [to, label] of Object.entries(RELATED_LABELS)) {
      expect(label.length, to).toBeLessThanOrEqual(45);
      expect(label, to).not.toMatch(/read more|click|here/i);
    }
  });

  it('fails on a page that is not live, a missing label, a row that is too long', () => {
    expect(() => resolveRelated('x', ['view:nope:nope'])).toThrow(/no label/);
    expect(() => resolveRelated('x', ['indicator:gdp', 'indicator:gdppc', 'indicator:growth', 'indicator:inflation'])).toThrow(/wants 1–3/);
    expect(() => resolveRelated('x', [])).toThrow();
    const gone = () => undefined;
    expect(() => resolveRelated('x', ['indicator:gdp'], { isLive: gone, strict: true })).toThrow(/not a live page/);
    expect(resolveRelated('x', ['indicator:gdp'], { isLive: gone, strict: false })).toEqual([]);
  });
});
