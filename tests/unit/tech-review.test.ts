import { beforeAll, describe, expect, it } from 'vitest';

// The technology review of 10 Dec 2026: what a share is of, what a launch counts for, partial years, ties, and the
// words beside the chip, export-control and cyber figures. Built from the sample snapshot.
process.env.GT_DATA = 'sample';
type Mods = {
  V: typeof import('../../src/lib/views.ts');
  S: typeof import('../../src/lib/space.ts');
  I: typeof import('../../src/lib/indicator.ts');
  St: typeof import('../../src/lib/stats.ts');
  C: typeof import('../../src/lib/country.ts');
  T: typeof import('../../src/i18n/views.en.ts');
  P: typeof import('../../src/i18n/pages.en.ts');
  D: typeof import('../../src/data/indicators.ts');
};
let m: Mods;
beforeAll(async () => {
  m = {
    V: await import('../../src/lib/views.ts'),
    S: await import('../../src/lib/space.ts'),
    I: await import('../../src/lib/indicator.ts'),
    St: await import('../../src/lib/stats.ts'),
    C: await import('../../src/lib/country.ts'),
    T: await import('../../src/i18n/views.en.ts'),
    P: await import('../../src/i18n/pages.en.ts'),
    D: await import('../../src/data/indicators.ts'),
  };
});

describe('what a share is of', () => {
  it('no table says "Share of world" when its total is a sum of the rows the site has', () => {
    for (const p of m.V.viewPages()) {
      const y = p.byYear[p.year];
      if (!p.layer.sums || y.worldOwn) continue;
      expect(p.text.totalOf, `${p.id} sums its rows, so its table head must say what the total is`).toBeDefined();
      expect(p.text.totalOf!.column).not.toMatch(/world/i);
      expect(p.text.totalOf!.phrase).not.toMatch(/world/i);
    }
  });

  it('heads the chip tables "Share of reported imports" and the summary says so', () => {
    for (const id of ['chipimports', 'chipmachines']) {
      const p = m.V.viewPage(id);
      if (!p) continue;
      expect(p.text.totalOf!.column).toBe('Share of reported imports');
      expect(m.V.summary(p)[0]).toMatch(/of reported imports\.$/);
      expect(m.V.summary(p)[0]).not.toMatch(/world total/);
    }
  });

  it('names the total for IXPs, satellites and launches', () => {
    expect(m.T.VIEW_TEXT.internet.layers.exchanges.totalOf!.column).toBe('Share of PeeringDB listings with a country');
    expect(m.T.VIEW_TEXT.space.layers.satellites.totalOf!.column).toBe('Share of satellites owned by a single country');
    expect(m.T.VIEW_TEXT.space.layers.launches.totalOf!.column).toBe('Share of launches assigned to a country');
  });
});

describe('launches', () => {
  it('keep the Baikonur rule in the caveat, not in the heading or the indicator name', () => {
    const t = m.T.VIEW_TEXT.space.layers.launches;
    expect(t.sub).toBe('by country of the launch site');
    expect(t.sub).not.toMatch(/Baikonur/);
    expect(t.caveat).toMatch(/Baikonur is in Kazakhstan[^.]*Russia leases and runs it/);
    expect(t.caveat).toMatch(/sea counts for the state that runs the platform/);
    expect(m.P.ANSWER.launches.caveats![0]).toContain('Baikonur');
  });

  it('keep Baikonur as its own row, "in Kazakhstan, counted for Russia", and a sea site as a sea launch', async () => {
    const { SPACE_TEXT: SP } = await import('../../src/i18n/space.en.ts');
    const { SITES } = await import('../../src/adapters/celestrak.ts');
    expect(SITES.TYMSC.in).toBe('KAZ');
    expect(SITES.TYMSC.state(2025)).toBe('RUS');
    expect(SITES.YSLA.sea).toBe(true);
    expect(SITES.YSLA.state(2025)).toBe('CHN');
    expect(SP.countsFor('Russia', 'Kazakhstan', false)).toBe('in Kazakhstan, counted for Russia');
    expect(SP.countsFor('China', null, true)).toBe('sea launch, counted for China');
    expect(SP.countsFor('France', null, false)).toBe('France');
  });

  it('name places tied inside the top three, as one part', () => {
    expect(m.T.VIEWS_TEXT.topJoint(['New Zealand', 'Russia'], 3, '17', '5.4%')).toBe('New Zealand and Russia, joint third, 17 each (5.4% each)');
    const s = m.T.VIEWS_TEXT.top(['The United States 175 (56%)', 'China 88 (28%)', m.T.VIEWS_TEXT.topJoint(['New Zealand', 'Russia'], 3, '17', '5.4%')], '95%', 'launches assigned to a country');
    expect(s).toBe('The United States 175 (56%); China 88 (28%); New Zealand and Russia, joint third, 17 each (5.4% each); together, 95% of launches assigned to a country.');
  });
});

describe('a year still running', () => {
  it('stops the launches indicator, its country rows and its map at the same, last complete year', () => {
    const p = m.V.viewPage('launches')!;
    const model = m.I.indicatorModel('launches')!;
    expect(model.year).toBe(p.year);
    const asOf = m.S.spaceAsOf()!;
    expect(model.year).toBeLessThan(Number(asOf.slice(0, 4)) + (asOf.slice(5) >= '12-31' ? 1 : 0));
    expect(model.loaded.indicator.completeYear).toBeDefined();
    expect(m.St.partialYears(model.loaded).every((y) => y > model.year)).toBe(true);
  });
});

describe('ranks', () => {
  it('on a country page are the ones in the indicator page table the figure is in', () => {
    for (const id of Object.keys(m.D.INDICATORS)) {
      const model = m.I.indicatorModel(id);
      if (!model || model.indicator.static) continue;
      for (const row of model.latest.slice(0, 60)) {
        const f = m.C.figure(id, row.id);
        if (!f) continue;
        const table = f.year === model.year ? model.common : model.latest;
        const there = table.find((r) => r.id === row.id)!;
        expect(f.rank, `${id} ${row.id}`).toBe(there.rank);
        expect(f.of, `${id} ${row.id}`).toBe(table.filter((r) => r.rank > 0).length);
      }
    }
  });
});

describe('headlines name every joint leader', () => {
  it('on an indicator page', async () => {
    const { INDICATORS } = m.D;
    const row = (id: string) => ({ id, value: 1, year: 2024, rank: 1 });
    const fake = { indicator: INDICATORS.netuser, common: [row('ARE'), row('BHR'), row('SAU')], preliminary: [] } as never;
    expect(m.I.answerFor(fake)).toBe('In 2024, the United Arab Emirates, Bahrain and Saudi Arabia each had the largest share of people using the internet: 100%.');
    const one = { indicator: INDICATORS.netuser, common: [row('ARE'), { ...row('BHR'), value: 0.9, rank: 2 }], preliminary: [] } as never;
    expect(m.I.answerFor(one)).toBe('In 2024, the United Arab Emirates had the largest share of people using the internet: 100%.');
  });

  it('keeps a plural verb for the verbs that change', () => {
    expect(m.P.INDICATOR_PAGE.answerJoint('A and B', 'was the origin of the most refugees', '5', 2024)).toBe('In 2024, A and B each were the origin of the most refugees: 5.');
    expect(m.P.INDICATOR_PAGE.answerJoint('A and B', 'has emitted the most', '5', 2024)).toBe('In 2024, A and B each have emitted the most: 5.');
  });
});

describe('a count at a band edge', () => {
  it('says it uses unrounded values when a place is shown at the edge but below it', () => {
    const p = { format: { kind: 'share' }, layer: { scale: 'seq' }, edges: [0.2, 0.4, 0.6, 0.8] } as never;
    const y = { rows: [{ id: 'BLZ', value: 0.80006, rank: 1, year: 2024 }, { id: 'BOL', value: 0.797, rank: 2, year: 2024 }] } as never;
    expect(m.V.nearMisses(p, y)).toBe(' The count uses unrounded values: Bolivia (79.7%) is below it, though shown as 80%.');
    const none = { rows: [{ id: 'BLZ', value: 0.80006, rank: 1, year: 2024 }, { id: 'BOL', value: 0.7, rank: 2, year: 2024 }] } as never;
    expect(m.V.nearMisses(p, none)).toBe('');
  });
});

describe('chips', () => {
  it('says where Taiwan\'s row comes from, drops the crossing-borders line from the machines page and names Vietnam', async () => {
    const chips = m.T.VIEW_TEXT.ai.layers.chipimports.caveat;
    const machines = m.T.VIEW_TEXT.ai.layers.chipmachines.caveat;
    expect(chips).toMatch(/Hong Kong and Singapore re-export much of what they import/);
    expect(chips).toContain('Other Asia, not elsewhere specified');
    expect(machines).toContain('HS 8486: machines and apparatus used mainly to make semiconductor wafers, devices, integrated circuits and flat-panel displays');
    expect(machines).not.toMatch(/cross borders/);
    expect(machines).toMatch(/Hong Kong and Singapore re-export/);
    expect(m.T.PLACE_NOTES.chipimports.TWN).toContain('code 490');
    expect(m.T.PLACE_NOTES.chipmachines.TWN).toContain('code 490');
    const { notReported } = await import('../../src/data/not-reported.ts');
    expect(notReported('chipimports', 'VNM', 2024)).toBeDefined();
    expect(notReported('chipmachines', 'VNM', 2023)).toBeUndefined();
    expect(m.T.NOT_REPORTED_TEXT.reasons['no-comtrade-report']).toContain('Vietnam');
  });

  it('states the HS code and the exporter-report fallback on the supply chain, in dollar value, and dates the Dependencies column', async () => {
    const { COVERAGE } = await import('../../src/i18n/supply-chains.en.ts');
    const line = COVERAGE.comtrade(['A → B'], false, 'chips');
    expect(line).toContain('HS 8542');
    expect(line).toContain('the exporter’s report where the importer gives no usable value');
    expect(line).not.toContain('quantity');
    expect(COVERAGE.comtrade([], false, 'oil')).toContain('no usable quantity');
    const { DEPS_TEXT } = await import('../../src/i18n/dependencies.en.ts');
    expect(DEPS_TEXT.chipsHead('2025')).toBe('2025 · share of covered chip imports');
  });
});

describe('export controls', () => {
  it('dates the figure by the fetch and states how entries are counted', async () => {
    const { asOfDate } = await import('../../src/lib/as-of.ts');
    const { refreshed } = await import('../../src/lib/data.ts');
    const { formatDate } = await import('../../src/lib/format.ts');
    const fetched = refreshed('csl');
    if (fetched) expect(asOfDate('entitylist', Number(fetched.slice(0, 4)))).toBe(formatDate(fetched.slice(0, 10)));
    expect(asOfDate('entitylist', 1999)).toBeNull();
    const t = m.T.VIEW_TEXT.ai.layers.entitylist;
    expect(t.lede({ top: 'Russia', topIn: 'Russia', value: '1,081', share: '32%', year: 2026, asOf: '9 Dec 2026' })).toContain('entries on the US Entity List on 9 Dec 2026');
    expect(t.caveat).toMatch(/first address that names one/);
    expect(t.caveat).toMatch(/Records are not merged by name or address/);
    const { SOURCE_FEEDS } = m.P;
    expect(SOURCE_FEEDS.csl).toContain('Export controls (Entity List)');
    expect(SOURCE_FEEDS.csl).not.toContain('Sanctions');
  });
});

describe('cyber incidents', () => {
  it('puts the release beside the headline count and never says incidents fell', () => {
    const t = m.T.VIEW_TEXT.internet.layers.cyber;
    expect(t.lede({ top: '', topIn: '', value: '', world: '700', of: 106, year: 2024, release: '1.3.2 (4 Mar 2025)' })).toMatch(/^EuRepoC 1\.3\.2 \(4 Mar 2025\) records 700 publicly known cyber incidents that started in 2024/);
    const down = t.changeIn!('3.2%', false, 2023, 2024);
    expect(down).toBe('3.2% fewer incidents recorded than for 2023 in this release; later releases may add 2024 cases');
    expect(down).not.toMatch(/fell|drop|decline|decreas/);
  });
});

describe('source lines', () => {
  it('credit each Epoch dataset by name, with the World Bank series and the fetch label', async () => {
    const { INDICATOR_CREDIT, LICENCES } = await import('../../src/data/licences.ts');
    const { sourcePieces } = await import('../../src/lib/source-links.ts');
    expect(INDICATOR_CREDIT.aicompute).toBe('Epoch AI, "Data on GPU clusters" (CC BY 4.0)');
    expect(m.P.SOURCE_NOTE.aicompute).toBe(INDICATOR_CREDIT.aicompute);
    expect(sourcePieces(m.P.SOURCE_NOTE.aicompute).find((p) => p.href?.includes('gpu-clusters'))).toBeDefined();
    expect(sourcePieces(m.P.SOURCE_NOTE.aimodels).find((p) => p.href?.includes('notable-ai-models'))).toBeDefined();
    const epoch = LICENCES.find((l) => l.source === 'epoch')!;
    expect(epoch.credit).toContain('Data on GPU clusters');
    expect(epoch.credit).toContain('Data on AI models');
    expect(m.P.SOURCE_NOTE.netuser).toContain('IT.NET.USER.ZS');
    expect(m.P.SOURCE_NOTE.ictexp).toContain('BX.GSR.CCIS.CD');
    expect(m.P.SOURCE_NOTE.ictshare).toContain('BX.GSR.CCIS.ZS');
    expect(m.T.EXCHANGE_TEXT.caveat).toContain('A listed exchange may no longer be active.');
  });

  it('says "as of" the catalogue date in the satellites headline', async () => {
    const { formatDate } = await import('../../src/lib/format.ts');
    const model = m.I.indicatorModel('satellites')!;
    const asOf = m.S.spaceAsOf()!;
    if (model.year === Number(asOf.slice(0, 4))) expect(m.I.answerFor(model)).toMatch(new RegExp(`^As of ${formatDate(asOf)}, `));
  });
});
