import { beforeAll, describe, expect, it } from 'vitest';

// The Related row and the block of sources, rendered as the pages render them (sample data: the arms test's setup).
process.env.GT_DATA = 'sample';
type Container = Awaited<ReturnType<typeof import('astro/container').experimental_AstroContainer.create>>;
let c: Container;
const render = async (path: string, props: Record<string, unknown>) => c.renderToString((await import(path)).default, { props });
beforeAll(async () => {
  const { experimental_AstroContainer: AstroContainer } = await import('astro/container');
  c = await AstroContainer.create({ astroConfig: { site: 'https://geopolitics.tools' } as never });
}, 120_000);

const links = [{ href: '/a', label: 'One' }, { href: '/b', label: 'Two' }, { href: '/c', label: 'Three' }];

describe('Related row', () => {
  it('is a nav named Related, with a link each', async () => {
    const html = await render('../../src/components/RelatedRow.astro', { links });
    expect(html).toContain('<nav class="gt-relrow" aria-label="Related">');
    expect([...html.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map((m) => m[2])).toEqual(['One', 'Two', 'Three']);
    expect(html).not.toContain('gt-relrow--');
  });

  it('is rendered once for each layout of a map page, never as a reordered copy', async () => {
    expect(await render('../../src/components/RelatedRow.astro', { links, layout: 'wide' })).toContain('gt-relrow gt-relrow--wide');
    expect(await render('../../src/components/RelatedRow.astro', { links, layout: 'narrow' })).toContain('gt-relrow gt-relrow--narrow');
  });

  it('marks the links after the first two as left out on a phone (an indicator page)', async () => {
    const html = await render('../../src/components/RelatedRow.astro', { links, phoneMax: 2 });
    expect(html.match(/<li class="gt-relrow__more">/g)).toHaveLength(1);
    expect(html).toMatch(/<li class="gt-relrow__more"><a href="\/c">Three<\/a>/);
  });

  it('renders nothing without links', async () => {
    expect((await render('../../src/components/RelatedRow.astro', { links: [] })).trim()).toBe('');
  });
});

describe('source lines', () => {
  it('keeps "Source: …" for one source', async () => {
    const html = await render('../../src/components/SourceLine.astro', { source: 'UCDP', parts: ['2025'], updated: '2026-11-10' });
    expect(html).toContain('<p class="gt-source">');
    expect(html).toContain('Source: <b>UCDP</b>');
    expect(html).not.toContain('gt-sources');
  });

  it('writes several sources as one block: the label Sources, then a line each, from what it covers', async () => {
    const html = await render('../../src/components/SourceLine.astro', { lines: [
      { covers: 'Membership', source: 'the groupings’ own member lists', parts: ['as of 10 Nov 2026'] },
      { covers: 'Population and GDP', source: 'World Bank Indicators', parts: ['2025'], status: 'estimate', citation: 'Cite me' },
    ] });
    expect(html).toContain('<div class="gt-sources">');
    expect(html).toContain('>Sources</p>');
    expect(html).toContain('<ul class="gt-sources__list" aria-label="Sources">');
    expect(html.match(/<li class="gt-source">/g)).toHaveLength(2);
    expect(html).not.toContain('<p class="gt-source">');
    expect(html).not.toContain('Source:');
    expect(html).toMatch(/Membership: <b>the groupings’ own member lists<\/b>[\s\S]*as of 10 Nov 2026/);
    expect(html).toMatch(/Population and GDP: <b>World Bank Indicators<\/b>[\s\S]*2025/);
    // The status tag and the citation button stay on their line.
    expect(html).toContain('gt-cite');
    expect(html).toMatch(/Estimate/);
  });
});

describe('a grouping page header', () => {
  it('has the block of two sources and one Related row for each layout, the narrow one after the figure', async () => {
    const html = await render('../../src/templates/BlocView.astro', { id: 'nato' });
    const head = html.slice(html.indexOf('<h1'), html.indexOf('class="gt-mvctl') > 0 ? html.indexOf('class="gt-mvctl') : undefined);
    expect(html).toContain('gt-sources');
    expect(html).toMatch(/Membership: <b>the groupings’ own member lists<\/b>[\s\S]*?as of /);
    expect(html).toMatch(/Population and GDP: <b>World Bank Indicators<\/b>/);
    expect(head.match(/gt-relrow--wide/g)).toHaveLength(1);
    const narrow = html.indexOf('gt-relrow--narrow');
    expect(html.match(/gt-relrow--narrow/g)).toHaveLength(1);
    expect(narrow).toBeGreaterThan(html.indexOf('gt-pkf__num'));
    expect(narrow).toBeLessThan(html.indexOf('gt-pblock'));
  });
});
