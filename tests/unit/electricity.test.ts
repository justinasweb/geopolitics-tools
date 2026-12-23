import { beforeAll, describe, expect, it } from 'vitest';
import { groupShares, parseEmber, partOf, shareDiffs } from '../../src/adapters/ember.ts';

// The electricity views and the Ember adapter, built from the sample file.
process.env.GT_DATA = 'sample';
type Views = typeof import('../../src/lib/views.ts');
type Layers = typeof import('../../src/lib/map/layers.ts');
type Routes = typeof import('../../src/lib/routes.ts');
let V: Views;
let L: Layers;
let R: Routes;
beforeAll(async () => {
  V = await import('../../src/lib/views.ts');
  L = await import('../../src/lib/map/layers.ts');
  R = await import('../../src/lib/routes.ts');
});

const row = (series: string, twh: number, extra = {}) => ({ entity: 'France', entity_code: 'FRA', is_aggregate_entity: false, date: '2024', series, is_aggregate_series: false, generation_twh: twh, ...extra });

describe('Ember adapter: precision on small systems', () => {
  // Montserrat 2024: Ember rounds 0.004 TWh of solar to 0, and gives its own share, 17.35%.
  const msr = (series: string, twh: number, pct: number) => row(series, twh, { entity: 'Montserrat', entity_code: 'MSR', share_of_generation_pct: pct });
  const file = { data: [msr('Other fossil', 0.01, 86.76), msr('Solar', 0, 17.35), msr('Wind', 0, 0)] };
  it('takes Ember’s own shares where the rows have them, not shares of rounded TWh', () => {
    const m = parseEmber(file).mix.MSR[2024];
    expect(partOf(m, 'lowcarbon')).toBeCloseTo(0.1735, 6);
    expect(partOf(m, 'windsolar')).toBeCloseTo(0.1735, 6);
    expect(groupShares(m).solar).toBeCloseTo(0.1735, 6);
    expect(m.total).toBeCloseTo(0.01, 6);
  });
  it('falls back to the TWh for rows without shares', () => {
    const m = parseEmber({ data: [row('Coal', 3), row('Solar', 1)] }).mix.FRA[2024];
    expect(partOf(m, 'lowcarbon')).toBeCloseTo(0.25, 6);
  });
  it('lists the place-years where the two differ by more than a point', () => {
    const d = shareDiffs(parseEmber(file), 1);
    const low = d.filter((x) => x.measure === 'lowcarbon');
    expect(low).toHaveLength(1);
    expect(low[0]).toMatchObject({ id: 'MSR', year: 2024, ours: 0 });
    expect(low[0].ember).toBeCloseTo(0.1735, 6);
    expect(shareDiffs(parseEmber({ data: [row('Coal', 3, { share_of_generation_pct: 75 }), row('Solar', 1, { share_of_generation_pct: 25 })] }), 1)).toEqual([]);
  });
});

describe('Ember adapter: a series that was always tiny', () => {
  const uk = (date: string, series: string, twh: number) => row(series, twh, { entity: 'United Kingdom', entity_code: 'GBR', date });
  it('keeps a year whose missing series was under 0.5% before, counted as 0, and says so', () => {
    const data = [uk('2019', 'Gas', 100), uk('2019', 'Other renewables', 0.01), uk('2020', 'Gas', 100)];
    const p = parseEmber({ data });
    expect(p.mix.GBR[2020].zeroed).toEqual(['Other renewables']);
    expect(p.mix.GBR[2019].zeroed).toBeUndefined();
    expect(p.gaps.GBR).toEqual({ incomplete: [], last: 2020 });
  });
  it('still drops a year missing a series that was at least 0.5% before, and records the gap', () => {
    const data = [uk('2019', 'Gas', 100), uk('2019', 'Bioenergy', 2.6), uk('2020', 'Gas', 100), uk('2021', 'Gas', 100), uk('2021', 'Bioenergy', 2.6)];
    const p = parseEmber({ data });
    expect(Object.keys(p.mix.GBR).map(Number)).toEqual([2019, 2021]);
    expect(p.gaps.GBR).toEqual({ incomplete: [2020], last: 2021 });
  });
});

describe('Ember adapter', () => {
  it('adds the nine series into seven groups and works out shares itself', () => {
    const p = parseEmber({ data: [row('Nuclear', 60), row('Gas', 10), row('Other fossil', 5), row('Wind', 15), row('Solar', 10), row('Fossil', 15, { is_aggregate_series: true })] });
    const m = p.mix.FRA[2024];
    expect(m.total).toBe(100);
    expect(m.groups.gas).toBe(15);
    expect(partOf(m, 'lowcarbon')).toBeCloseTo(0.85);
    expect(partOf(m, 'gas')).toBeCloseTo(0.1);
    expect(partOf(m, 'windsolar')).toBeCloseTo(0.25);
    expect(p.world).toEqual({});
  });
});

describe('Ember adapter: a part that goes missing', () => {
  const at = (date: string) => (series: string, twh: number) => row(series, twh, { date });
  const y22 = at('2022'), y23 = at('2023'), y24 = at('2024');

  it('leaves out a year that lacks a part the country reported above zero before', () => {
    // Gas is there in 2022 and 2024, not in 2023: 2023's total and shares would look complete but leave it out.
    const p = parseEmber({ data: [y22('Coal', 40), y22('Gas', 30), y22('Hydro', 30), y23('Coal', 40), y23('Hydro', 30), y24('Coal', 40), y24('Gas', 30), y24('Hydro', 30)] });
    expect(Object.keys(p.mix.FRA).map(Number)).toEqual([2022, 2024]);
    expect(p.mix.FRA[2023]).toBeUndefined();
  });

  it('keeps years before a part starts, and gaps after years it was zero', () => {
    // Wind starts in 2023; nuclear is reported as 0 in 2022 and then not at all: neither was generating.
    const p = parseEmber({ data: [y22('Coal', 50), y22('Nuclear', 0), y23('Coal', 50), y23('Wind', 5), y24('Coal', 50), y24('Wind', 10)] });
    expect(Object.keys(p.mix.FRA).map(Number)).toEqual([2022, 2023, 2024]);
    expect(p.mix.FRA[2023].total).toBe(55);
  });

  it('treats the world file the same way', () => {
    const w = (date: string, series: string, twh: number) => ({ ...row(series, twh, { date }), entity: 'World', entity_code: 'OWID_WRL' });
    const p = parseEmber({ data: [] }, { data: [w('2022', 'Coal', 10), w('2022', 'Gas', 5), w('2023', 'Coal', 10)] });
    expect(Object.keys(p.world)).toEqual(['2022']);
  });
});

describe('electricity views', () => {
  it('builds five layers, low-carbon at /electricity and gas at /electricity/gas', () => {
    const pages = V.familyPages('electricity');
    expect(pages.map((p) => R.live(`view:electricity:${p.id}`)?.path)).toEqual(['/electricity', '/electricity/wind-solar', '/electricity/coal', '/electricity/gas', '/electricity/nuclear']);
    expect(R.paths.energy('gas', 'production')).toBe('/gas');
  });

  it('gives the world share from the world mix and changes in percentage points', () => {
    const p = V.viewPage('lowcarbon')!;
    const y = p.byYear[p.year];
    expect(y.world).toBeGreaterThan(0);
    expect(y.world).toBeLessThan(1);
    expect(V.changeText(p, 0.012)).toBe('+1.2 pts');
    expect(V.lede(p)).toMatch(/of the world’s electricity in \d{4}\. \d+ of \d+ countries generated 80% or more of their electricity from these sources/);
  });

  it('puts each country’s power mix in its panel', () => {
    const f = L.layerFile('electricity-coalpower');
    const block = f.more!.CHN.at(-1)!;
    expect(block.label).toBe(`Power mix, ${f.year}`);
    expect(block.rows.at(-1)!.name).toBe('Total generated');
    expect(block.rows[0].name).toBe('Coal');
  });
});

describe('a grid operator’s figure beside Ember’s', () => {
  const mix = (otherFossil: number, total = 11) => ({ total, groups: { coal: 0, gas: otherFossil, nuclear: 0, hydro: 8, wind: 1.24, solar: 0.09, other: 1.66 }, series: { 'Other fossil': otherFossil } });
  it('notes Costa Rica 2024 from the checked-in report, and drops the note once Ember shows the plants', async () => {
    const { noteFrom, operatorReports, OPERATOR_NOTE_UNTIL } = await import('../../src/lib/electricity.ts');
    const r = operatorReports().find((x) => x.place === 'CRI' && x.year === 2024)!;
    expect(r).toMatchObject({ operator: 'ICE', total: 12566.6, plantsGwh: 1331, url: expect.stringMatching(/^https:\/\/apps\.grupoice\.com\//) });
    const r23 = operatorReports().find((x) => x.place === 'CRI' && x.year === 2023)!;
    expect(r23).toMatchObject({ total: 11939.8, plantsGwh: 608, url: expect.stringContaining('2023-V2.pdf') });
    expect(noteFrom(r23, mix(0.01), 'Costa Rica')).toContain('reports 5.1% of 2023 generation from thermal (oil) plants');
    expect(noteFrom(r, mix(0.01), 'Costa Rica')).toBe('Costa Rica’s grid operator, ICE, reports 10.6% of 2024 generation from thermal (oil) plants; Ember’s figures show almost none.');
    // Between 1% and the threshold the note gives Ember's share; above it there is no note.
    expect(noteFrom(r, mix(0.33), 'Costa Rica')).toMatch(/Ember’s figures show 3%\.$/);
    expect(noteFrom(r, mix(11 * (OPERATOR_NOTE_UNTIL + 0.001)), 'Costa Rica')).toBeNull();
    expect(noteFrom(r, null, 'Costa Rica')).toBeNull();
  });
});

describe('the mix table’s labels', () => {
  it('writes "Gas and other fossil" and "Bioenergy and other renewables", and splits other fossil over a quarter', async () => {
    const { POWER_TEXT } = await import('../../src/i18n/electricity.en.ts');
    const { groupsOf } = await import('../../src/lib/electricity.ts');
    expect(POWER_TEXT.group.gas).toBe('Gas and other fossil');
    expect(POWER_TEXT.group.other).toBe('Bioenergy and other renewables');
    expect(POWER_TEXT.mixCaption).toContain('Gas and other fossil: natural gas, plus oil, manufactured gases and waste.');
    const sa = parseEmber({ data: [
      { entity: 'Saudi Arabia', entity_code: 'SAU', date: '2024', series: 'Gas', generation_twh: 190, share_of_generation_pct: 55 },
      { entity: 'Saudi Arabia', entity_code: 'SAU', date: '2024', series: 'Other fossil', generation_twh: 150, share_of_generation_pct: 43 },
      { entity: 'Saudi Arabia', entity_code: 'SAU', date: '2024', series: 'Solar', generation_twh: 7, share_of_generation_pct: 2 },
    ] }).mix.SAU[2024];
    expect(groupsOf(sa).map((g) => g.label ?? POWER_TEXT.group[g.group])).toEqual(['Natural gas', 'Other fossil (oil, manufactured gases, waste)', 'Solar']);
    const de = parseEmber({ data: [row('Gas', 80, { share_of_generation_pct: 80 }), row('Other fossil', 2, { share_of_generation_pct: 2 }), row('Solar', 18, { share_of_generation_pct: 18 })] }).mix.FRA[2024];
    expect(groupsOf(de).map((g) => g.label ?? POWER_TEXT.group[g.group])).toEqual(['Gas and other fossil', 'Solar']);
  });
});

describe('the world beyond the common year, and the source line', () => {
  it('writes Ember’s World row for a later year as its own line, and the credit with its licence', async () => {
    const { POWER_TEXT } = await import('../../src/i18n/electricity.en.ts');
    expect(POWER_TEXT.worldLater(2025, '42.5%', 'low-carbon', 95)).toBe('World, 2025 (Ember, preliminary, from 95 countries’ data): 42.5% low-carbon.');
    expect(POWER_TEXT.credit).toBe('Ember, Yearly Electricity Data');
    expect(POWER_TEXT.licence.text).toBe('CC BY 4.0');
    expect(POWER_TEXT.calculated).toBe('Shares and source groups calculated by this site; the world figure is Ember’s World total.');
    const { sourcePieces } = await import('../../src/lib/source-links.ts');
    expect(sourcePieces(POWER_TEXT.credit).find((x) => x.href)?.href).toMatch(/^https:\/\/ember-energy\.org\//);
  });
});

describe('known source errors', () => {
  it('lists Lesotho on the electricity measures, with the note beside its figures', async () => {
    const { knownError, KNOWN_SOURCE_ERRORS } = await import('../../src/data/known-errors.ts');
    expect(knownError('windsolar', 'LSO')?.note).toBe(
      'Ember’s figure leaves out hydropower: LHDA reports 383 GWh from the Muela station alone in January–September 2024 (sales ledger, January 2026); under check',
    );
    expect(knownError('lowcarbon', 'LSO')).toBeDefined();
    expect(knownError('windsolar', 'DEU')).toBeUndefined();
    expect(knownError('gdp', 'LSO')).toBeUndefined();
    expect(KNOWN_SOURCE_ERRORS.every((k) => /^\d{4}-\d{2}-\d{2}$/.test(k.checked))).toBe(true);
  });
});
