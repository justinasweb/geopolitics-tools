import { beforeAll, describe, expect, it } from 'vitest';
import { rawDir } from '../../src/adapters/core.ts';
import { LEFT_OUT, withUsGas, chipFlows, comtrade, completeYear, crudeFlows, fertiliserFlows, gasBcm, gasFlows, gasLeftOut, gasUnreported, parseComtrade, partners, withUsImports } from '../../src/adapters/comtrade.ts';
import { readFileSync } from 'node:fs';
import { gas, oil, oilPrices, parseOil, parseUsGas, parseUsCrude, usCrude } from '../../src/adapters/eia.ts';
import { type Raw } from '../../src/adapters/core.ts';
import { loadFlows } from '../../src/data/flows.ts';
import { ENERGY_TEXT } from '../../src/i18n/energy.en.ts';

// The oil and gas views and the Comtrade and EIA adapters, built from the sample files.
process.env.GT_DATA = 'sample';
type Energy = typeof import('../../src/lib/energy.ts');
type Layers = typeof import('../../src/lib/map/layers.ts');
type Routes = typeof import('../../src/lib/routes.ts');
type Deps = typeof import('../../src/lib/dependence.ts');
let E: Energy;
let L: Layers;
let R: Routes;
let D: Deps;
beforeAll(async () => {
  E = await import('../../src/lib/energy.ts');
  L = await import('../../src/lib/map/layers.ts');
  R = await import('../../src/lib/routes.ts');
  D = await import('../../src/lib/dependence.ts');
});

const FIXTURES = new URL('../fixtures/prototype/', import.meta.url).pathname;
const raw = rawDir(FIXTURES);

describe('US gas flows from EIA', () => {
  const rec = JSON.parse(readFileSync(new URL('../fixtures/eia/gas-us-trade-2025.json', import.meta.url), 'utf8'));
  const flows = parseUsGas({ response: { data: [...rec.impc.response.data, ...rec.expc.response.data] } });
  const get = (from: string, to: string, kind: 'pipe' | 'lng') => flows.find((f) => f.from === from && f.to === to && f.kind === kind);
  it('reads the recorded 2025 series by country, pipeline and LNG apart, in bcm', () => {
    // Pipeline exports to Canada 1,033,487 MMcf; LNG by vessel to Belgium 197,608 MMcf; 35.3147 bcf to the bcm.
    expect(get('USA', 'CAN', 'pipe')!.amount).toBeCloseTo((1_033_487 + 112) / 1000 / 35.3147, 6);  // pipeline plus compressed gas by truck
    expect(get('USA', 'CAN', 'pipe')!.amount).toBeCloseTo(29.27, 2);
    expect(get('USA', 'BEL', 'lng')!.amount).toBeCloseTo(5.60, 2);
    expect(get('CAN', 'USA', 'pipe')!.amount).toBeGreaterThan(80);
    expect(flows.every((f) => f.via === 'eia' && f.year === 2025 && (f.from === 'USA') !== (f.to === 'USA'))).toBe(true);
  });
  it('names Finland and Malta by their own codes, though EIA labels them DEU and NA, and keeps Germany apart', () => {
    expect(get('USA', 'FIN', 'lng')!.amount).toBeCloseTo(34_234 / 1000 / 35.3147, 2);
    expect(get('USA', 'MLT', 'lng')).toBeDefined();
    expect(get('USA', 'DEU', 'lng')!.amount).toBeCloseTo(355_838 / 1000 / 35.3147, 2);
  });
  it('replaces every Comtrade flow into or out of the United States in the years EIA has, and no other', () => {
    const comtrade = [
      { from: 'USA', to: 'CAN', amount: 22.8, year: 2025, kind: 'pipe' as const }, { from: 'CAN', to: 'USA', amount: 90, year: 2025, kind: 'pipe' as const },
      { from: 'USA', to: 'CAN', amount: 20, year: 2024, kind: 'pipe' as const }, { from: 'NOR', to: 'DEU', amount: 40, year: 2025, kind: 'pipe' as const },
    ];
    const out = withUsGas(comtrade, flows);
    const usCan = out.filter((f) => f.year === 2025 && f.from === 'USA' && f.to === 'CAN');
    expect(usCan.length).toBeGreaterThan(0);
    expect(usCan.every((f) => f.via === 'eia')).toBe(true);
    expect(out.find((f) => f.year === 2024)).toMatchObject({ from: 'USA', to: 'CAN', amount: 20 });
    expect(out.find((f) => f.from === 'NOR')).toMatchObject({ amount: 40 });
  });
});

describe('EIA world series', () => {
  const row = (id: string, activityName: string, value: string) => ({ period: '2024', productId: 5, productName: 'x', activityName, countryRegionId: id, unit: 'TBPD', value });
  it('keeps EIA’s own World row apart from the countries, and says "world" only with it', () => {
    const o = parseOil({ response: { data: [row('USA', 'Consumption', '20000'), row('WORL', 'Consumption', '104150'), row('WORL', 'Production', '--')] } });
    expect(o.consumption).toEqual({ USA: { 2024: 20000 } });
    expect(o.world).toEqual({ consumption: { 2024: 104150 } });
    expect(ENERGY_TEXT.lede.consumption('China', '16%', 'oil', 2024, null, false)).toBe('China used 16% of the oil used in the countries shown in 2024.');
    expect(ENERGY_TEXT.lede.consumption('China', '16%', 'oil', 2024, null, true)).toBe('China used 16% of the world’s oil in 2024.');
    expect(ENERGY_TEXT.top(['China 16%'], '42%', false)).toBe('China 16%; together, 42% of the countries shown.');
  });
});

describe('UN Comtrade adapter', () => {
  it('reads every file, by M49 code or by ISO3, and drops world and "not elsewhere specified" partners', () => {
    const rows = parseComtrade([{ data: [
      { period: 2024, reporterCode: 842, flowCode: 'M', partnerCode: 490, cmdCode: '8542', netWgt: 1, primaryValue: 9 },
      { period: 2024, reporterCode: 842, flowCode: 'M', partnerCode: 0, cmdCode: '8542', primaryValue: 99 },
      { period: '2024', reporterISO: 'DEU', flowCode: 'M', partnerISO: 'W00', cmdCode: 3104, netWgt: 5 },
      { period: '2024', reporterISO: 'DEU', flowCode: 'M', partnerISO: 'X1 ', cmdCode: 3104, netWgt: 5 },
      { period: '2024', reporterISO: 'DEU', flowCode: 'M', partnerISO: 'CAN', cmdCode: 3104, netWgt: 2e9 },
    ] }]);
    expect(rows).toEqual([
      { year: 2024, reporter: 'USA', partner: 'TWN', flow: 'M', cmd: '8542', kg: 1, usd: 9, asiaNes: true },
      { year: 2024, reporter: 'DEU', partner: 'CAN', flow: 'M', cmd: '3104', kg: 2e9, usd: null },
    ]);
    expect(fertiliserFlows(rows, 'potash')).toEqual([{ from: 'CAN', to: 'DEU', amount: 2, year: 2024 }]);
    expect(chipFlows(rows, 'chips')[0]).toMatchObject({ from: 'TWN', to: 'USA', amount: 9 });
  });

  it('drops a quantity that cannot be in kilograms: its price per kg far below the product’s that year', () => {
    // Pipeline gas at about $0.6 a kg, and one reporter whose "kg" are litres: 68 billion tonnes for $7.5 bn.
    const gas = (reporterISO: string, partnerISO: string, netWgt: number, primaryValue: number) => ({ period: 2025, reporterISO, flowCode: 'M', partnerISO, cmdCode: '271121', netWgt, primaryValue });
    const rows = parseComtrade([{ data: [
      gas('DEU', 'NOR', 30e9, 18e9), gas('ITA', 'DZA', 15e9, 9e9), gas('CHN', 'RUS', 23e9, 12e9), gas('GBR', 'NOR', 25e9, 16e9),
      gas('MEX', 'USA', 68_336_127_773_249, 7_479_659_362),
      // Too little for its value is fine: small shipments of bottled gas cost more per kg.
      gas('GUY', 'USA', 1000, 114_000),
    ] }]);
    const mex = rows.find((r) => r.reporter === 'MEX')!;
    expect(mex.kg).toBeNull();
    expect(mex.usd).toBe(7_479_659_362);
    expect(rows.find((r) => r.reporter === 'GUY')!.kg).toBe(1000);
    const flows = gasFlows(rows);
    expect(flows.some((f) => f.from === 'USA' && f.to === 'MEX')).toBe(false);
    expect(flows[0]).toMatchObject({ from: 'NOR', to: 'DEU' });
  });

  it('takes the importer’s own kg quantity when its net weight is blank, and still checks the price', () => {
    // Thailand's 2025 crude from the United States: no net weight, 6,675,000,000 kg as the first quantity (unit code 8).
    const crude = (reporterISO: string, partnerISO: string, extra: Record<string, unknown>, primaryValue = 4e9) => ({ period: 2025, reporterISO, flowCode: 'M', partnerISO, cmdCode: '2709', primaryValue, ...extra });
    const rows = parseComtrade([{ data: [
      crude('THA', 'USA', { netWgt: null, qty: 6_675_000_000, qtyUnitCode: 8, isQtyEstimated: false }, 3.9e9),
      crude('DEU', 'NOR', { netWgt: 0, qty: 0, qtyUnitCode: -1, altQty: 20e9, altQtyUnitCode: 8, isAltQtyEstimated: false }, 12e9),
      crude('ITA', 'LBY', { netWgt: null, qty: 9e9, qtyUnitCode: 8, isQtyEstimated: true }, 5.4e9),
      crude('FRA', 'NOR', { netWgt: null, qty: 7e9, qtyUnitCode: 12 }, 4e9),
      crude('KOR', 'SAU', { netWgt: 15e9 }, 9e9),
      // Dear per kg for crude: a quantity in tonnes under a kg code (Nigeria's phosphate), not a shipment.
      crude('JPN', 'SAU', { netWgt: null, qty: 1e6, qtyUnitCode: 8 }, 6e9),
    ] }]);
    const kg = (r: string) => rows.find((x) => x.reporter === r)!.kg;
    expect(kg('THA')).toBe(6_675_000_000);
    expect(kg('DEU')).toBe(20e9);
    expect(kg('ITA')).toBeNull();
    expect(kg('FRA')).toBeNull();
    expect(kg('KOR')).toBe(15e9);
    expect(kg('JPN')).toBeNull();
    const flow = crudeFlows(rows).find((f) => f.to === 'THA')!;
    expect(flow.amount).toBeCloseTo(6_675_000 * 7.33 / 365 / 1000, 0);
    expect(flow.mirror).toBeUndefined();
  });

  it('uses the exporter’s own report of a flow whose importer row was dropped, and marks it', () => {
    const row = (reporterISO: string, partnerISO: string, flowCode: string, netWgt: number, primaryValue: number) => ({ period: 2025, reporterISO, flowCode, partnerISO, cmdCode: '271121', netWgt, primaryValue });
    const rows = parseComtrade([{ data: [
      row('DEU', 'NOR', 'M', 30e9, 18e9), row('ITA', 'DZA', 'M', 15e9, 9e9), row('CHN', 'RUS', 'M', 23e9, 12e9), row('GBR', 'NOR', 'M', 25e9, 16e9),
      // Mexico's import "kg" are not kg; the United States reports the same flow as 52 Mt for $7.4 bn.
      row('MEX', 'USA', 'M', 68_336_127_773_249, 7_479_659_362), row('USA', 'MEX', 'X', 52e9, 7.4e9),
      // Morocco's import from Spain is dropped too, and Spain's own report fails the same check: no flow.
      row('MAR', 'ESP', 'M', 5.3e9, 2.3e8), row('ESP', 'MAR', 'X', 5.3e9, 2.3e8),
    ] }]);
    const flows = gasFlows(rows);
    const mx = flows.find((f) => f.from === 'USA' && f.to === 'MEX')!;
    expect(mx.amount).toBeCloseTo(52e9 / 0.75e9, 3);
    expect(mx.mirror).toBe(true);
    expect(flows.find((f) => f.from === 'NOR' && f.to === 'DEU')!.mirror).toBeUndefined();
    expect(flows.some((f) => f.from === 'ESP' && f.to === 'MAR')).toBe(false);
  });

  it('uses the exporter’s report of an oil or gas flow the importer has no row for, and marks it', () => {
    const row = (reporterISO: string, partnerISO: string, flowCode: string, cmdCode: string, netWgt: number | null, extra: Record<string, unknown> = {}) =>
      ({ period: 2025, reporterISO, flowCode, partnerISO, cmdCode, netWgt, primaryValue: 1e9, ...extra });
    const rows = parseComtrade([{ data: [
      // Germany reports no partner for its pipeline gas; Norway reports 32.7 Mt to Germany.
      row('NOR', 'DEU', 'X', '271121', 32.7e9), row('GBR', 'NOR', 'M', '271121', 22.6e9), row('NOR', 'GBR', 'X', '271121', 22.3e9),
      // Colombia names the United States with a volume but no weight, so no figure of its own: the exporter's report.
      row('COL', 'USA', 'M', '271111', null, { altQtyUnitCode: 12, altQty: 1.57e6 }), row('USA', 'COL', 'X', '271111', 363e6, { isNetWgtEstimated: true, altQtyUnitCode: 12, altQty: 1.63e6 }),
      // Saudi Arabia's crude to "Other Asia, not elsewhere specified" (490) is not Taiwan's.
      { period: 2025, reporterISO: 'SAU', flowCode: 'X', partnerCode: 490, cmdCode: '2709', netWgt: 258e9, primaryValue: 1e11 },
      row('SAU', 'CHN', 'X', '2709', 80e9), row('CHN', 'SAU', 'M', '2709', 81e9),
      // Fertilisers keep the importers' rows only.
      row('CAN', 'USA', 'X', '3104', 9e9),
    ] }]);
    const g = gasFlows(rows);
    const at = (from: string, to: string) => g.find((f) => f.from === from && f.to === to);
    expect(at('NOR', 'DEU')).toMatchObject({ kind: 'pipe', amount: 32.7e9 / 0.75e9, mirror: true });
    expect(at('NOR', 'GBR')!.amount).toBeCloseTo(22.6e9 / 0.75e9, 3);
    expect(at('NOR', 'GBR')!.mirror).toBeUndefined();
    expect(at('USA', 'COL')).toMatchObject({ kind: 'lng', mirror: true });
    expect(at('USA', 'COL')!.amount).toBeCloseTo((1.63e6 * 612) / 1e9, 3);
    const crude = crudeFlows(rows);
    expect(crude.map((f) => `${f.from}>${f.to}`)).toEqual(['SAU>CHN']);
    expect(crude[0].mirror).toBeUndefined();
    expect(fertiliserFlows(rows, 'potash')).toEqual([]);
  });

  it('leaves out the rows named in LEFT_OUT, and names them', () => {
    expect(LEFT_OUT.map((x) => `${x.year} ${x.partner}>${x.reporter} ${x.cmd}`)).toEqual(['2025 TZA>COL 271111']);
    const row = (period: number, reporterCode: number, partnerCode: number, netWgt: number) =>
      ({ period, reporterCode, flowCode: 'M', partnerCode, cmdCode: '271111', netWgt, primaryValue: netWgt * 0.65, altQtyUnitCode: 12, altQty: netWgt / 428 });
    // Colombia's 2025 LNG from Tanzania; the same row in 2024, and from the United States, stay.
    const rows = parseComtrade([{ data: [row(2025, 170, 834, 597_441_935), row(2024, 170, 834, 1e8), row(2025, 170, 842, 6e8)] }]);
    const flows = gasFlows(rows).map((f) => `${f.year} ${f.from}>${f.to}`);
    expect(flows).toEqual(expect.arrayContaining(['2025 USA>COL', '2024 TZA>COL']));
    expect(flows).not.toContain('2025 TZA>COL');
    const left = gasLeftOut(rows);
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ from: 'TZA', to: 'COL', year: 2025, kind: 'lng' });
    expect(left[0].amount).toBeCloseTo(0.81, 2);
    expect(ENERGY_TEXT.leftOut('Colombia', 2025, 'lng', 'Tanzania', '0.8\u00a0bcm')).toBe('Not shown: Colombia’s 2025 LNG imports recorded as from Tanzania (0.8\u00a0bcm), which Tanzania’s own reports do not show; the true origin is unclear.');
  });

  it('shows a year once its reporters cover 85% of the year before’s flows, else the year before', () => {
    const row = (period: number, reporterISO: string, partnerISO: string, flowCode: string, netWgt: number) =>
      ({ period, reporterISO, flowCode, partnerISO, cmdCode: '2709', netWgt, primaryValue: netWgt / 2 });
    const y2024 = [row(2024, 'CHN', 'RUS', 'M', 100e9), row(2024, 'IND', 'RUS', 'M', 80e9), row(2024, 'JPN', 'SAU', 'M', 20e9)];
    // Early in 2026: only Japan has reported 2025, 10% of 2024's flows.
    const early = parseComtrade([{ data: [...y2024, row(2025, 'JPN', 'SAU', 'M', 21e9)] }]);
    expect(completeYear(early, ['crude'], crudeFlows(early))).toEqual({ year: 2024, partial: true });
    // China and India in too: 2025 is shown.
    const later = parseComtrade([{ data: [...y2024, row(2025, 'JPN', 'SAU', 'M', 21e9), row(2025, 'CHN', 'RUS', 'M', 90e9), row(2025, 'IND', 'RUS', 'M', 70e9)] }]);
    expect(completeYear(later, ['crude'], crudeFlows(later))).toEqual({ year: 2025, partial: false });
    // A flow from the exporter's report counts once the exporter has reported the year.
    const mirror = parseComtrade([{ data: [row(2024, 'RUS', 'TUR', 'X', 100e9), row(2025, 'RUS', 'CHN', 'X', 1e9)] }]);
    expect(completeYear(mirror, ['crude'], crudeFlows(mirror))).toEqual({ year: 2025, partial: false });
  });

  it('reads gas by the reporter’s own volume when its weight is Comtrade’s estimate, and never the estimate alone', () => {
    const row = (reporterISO: string, partnerISO: string, flowCode: string, netWgt: number, primaryValue: number, extra: Record<string, unknown> = {}) =>
      ({ period: 2024, reporterISO, flowCode, partnerISO, cmdCode: '271121', netWgt, primaryValue, ...extra });
    const est = { isNetWgtEstimated: true };
    const rows = parseComtrade([{ data: [
      row('DEU', 'NOR', 'M', 30e9, 18e9), row('ITA', 'DZA', 'M', 15e9, 9e9), row('GBR', 'NOR', 'M', 25e9, 16e9),
      // The United States reports its imports from Canada in m³; the 12.3 Mt is Comtrade's estimate.
      row('USA', 'CAN', 'M', 12_283_889_834.93, 6_197_719_596, { ...est, qtyUnitCode: 8, altQtyUnitCode: 12, altQty: 86_143_576_033 }),
      // Mexico's "kg" are litres, as its second quantity's unit says: 66.3 bcm, its own report.
      row('MEX', 'USA', 'M', 66_256_610_000_000, 4_705_397_166, { qtyUnitCode: 8, qty: 66_256_610_000_000, altQtyUnitCode: 7, altQty: 66_256_610_000_000 }),
      // China gives no quantity: an estimated weight only. Russia does not report: no flow.
      row('CHN', 'RUS', 'M', 15.9e9, 8e9, { ...est, altQtyUnitCode: 8, altQty: 0 }),
      // France's weight is estimated too, and Belgium reports the flow: the exporter's report, marked.
      row('FRA', 'BEL', 'M', 28e9, 14e9, { ...est, altQtyUnitCode: 18, altQty: 0 }), row('BEL', 'FRA', 'X', 2.2e9, 1.2e9),
    ] }]);
    const flows = gasFlows(rows);
    const at = (from: string, to: string) => flows.find((f) => f.from === from && f.to === to);
    expect(at('CAN', 'USA')!.amount).toBeCloseTo(86.14, 2);
    expect(at('CAN', 'USA')!.mirror).toBeUndefined();
    expect(at('USA', 'MEX')!.amount).toBeCloseTo(66.26, 2);
    expect(at('USA', 'MEX')!.mirror).toBeUndefined();
    expect(at('RUS', 'CHN')).toBeUndefined();
    expect(at('BEL', 'FRA')).toMatchObject({ amount: 2.2e9 / 0.75e9, mirror: true });
  });

  it('lists the gas flows neither side reports a quantity for, only from files that carry the second quantity', () => {
    const row = (reporterISO: string, partnerISO: string, flowCode: string, netWgt: number, extra: Record<string, unknown> = {}) =>
      ({ period: 2025, reporterISO, flowCode, partnerISO, cmdCode: '271121', netWgt, primaryValue: 1e9, isNetWgtEstimated: true, ...extra });
    const rows = parseComtrade([{ data: [
      // China gives no quantity and Russia does not report.
      row('CHN', 'RUS', 'M', 13.8e9, { altQtyUnitCode: -1, altQty: 0 }),
      // France gives none, but Belgium reports the flow: shown as Belgium's report, not listed.
      row('FRA', 'BEL', 'M', 10e9, { altQtyUnitCode: 18, altQty: 0 }), row('BEL', 'FRA', 'X', 1.1e9, { isNetWgtEstimated: false }),
      // A file from before the second quantity was kept: not known, so not listed.
      row('CHN', 'TKM', 'M', 12.3e9),
    ] }]);
    expect(gasUnreported(rows).map((f) => `${f.from}>${f.to}`)).toEqual(['RUS>CHN']);
    expect(gasUnreported(rows)[0]).toMatchObject({ kind: 'pipe', amount: 13.8e9 / 0.75e9 });
  });

  it('reads an LNG volume as liquid or gas by its size against the estimated weight', () => {
    const row = (partnerISO: string, netWgt: number, altQty: number) =>
      ({ period: 2024, reporterISO: 'USA', flowCode: 'X', partnerISO, cmdCode: '271111', netWgt, primaryValue: 1e9, isNetWgtEstimated: true, altQtyUnitCode: 12, altQty });
    const rows = parseComtrade([{ data: [row('FRA', 6e9, 23.6e6), row('JPN', 6e9, 9e9), row('ESP', 6e9, 6e8)] }]);
    const r = (p: string) => rows.find((x) => x.partner === p)!;
    expect(gasBcm(r('FRA'), 'lng')).toBeCloseTo((23.6e6 * 612) / 1e9, 3);
    expect(gasBcm(r('JPN'), 'lng')).toBeCloseTo(9, 3);
    // 0.1 m³ a kg is neither: no figure.
    expect(gasBcm(r('ESP'), 'lng')).toBeNull();
  });

  it('turns crude into barrels a day and gas into cubic metres, pipeline and LNG apart', () => {
    const rows = comtrade(raw);
    const crude = crudeFlows(rows);
    const cn = crude.find((f) => f.from === 'RUS' && f.to === 'CHN')!;
    // 107 Mt a year at 7.33 barrels a tonne is about 2.15 million barrels a day.
    expect(cn.amount).toBeCloseTo((107_060_027_285 / 1000) * 7.33 / 365 / 1000, 3);
    const g = gasFlows(rows);
    expect(new Set(g.map((f) => f.kind))).toEqual(new Set(['pipe', 'lng']));
    expect(g.find((f) => f.from === 'RUS' && f.to === 'CHN' && f.kind === 'pipe')!.amount).toBeCloseTo(23_250_000_000 / 0.75e9, 3);
    const usa = partners(rows, 'USA')!;
    expect(usa.year).toBe(2024);
    expect(usa.exports[0].id).toBe('CAN');
  });
});

describe('EIA adapter', () => {
  it('reads oil, gas and prices; net oil trade uses all liquids, not crude', () => {
    const o = oil(raw);
    expect(o.liquids.USA[2024]).toBeGreaterThan(o.production.USA[2024]);
    expect(o.net.USA[2024]).toBeCloseTo(o.liquids.USA[2024] - o.consumption.USA[2024]);
    expect(o.reserves.VEN[2024]).toBeGreaterThan(200);
    expect(gas(raw).net.RUS[2024]).toBeGreaterThan(0);
    const p = oilPrices(raw);
    expect(p.brent.length).toBeGreaterThan(100);
    expect(p.brent[0].date < p.brent.at(-1)!.date).toBe(true);
    const bcf = parseOil({ response: { data: [{ period: '2024', productId: 57, activityName: 'Production', countryRegionId: 'XXX', unit: 'TBPD', value: '--' }] } });
    expect(bcf.production).toEqual({});
  });
});

describe('crude flows into the United States', () => {
  // EIA's US crude imports by country of origin, as the fetcher saves them (pipeline/sources/eia.ts).
  const row = (period: string, name: string, value: string) => ({ period, duoarea: `NUS-N${name.slice(0, 2)}`, 'area-name': name, units: 'MBBL/D', value });
  const file = (rows: ReturnType<typeof row>[]) => ({ response: { data: rows } });
  const withEia = (rows: ReturnType<typeof row>[]): Raw => ({
    ...raw,
    has: (s, f) => (s === 'eia' && f === 'crude_imports_us.json') || raw.has(s, f),
    json: <T,>(s: string, f: string) => (s === 'eia' && f === 'crude_imports_us.json' ? file(rows) : raw.json(s, f)) as T,
  });

  it('reads EIA\'s imports by country of origin, without its "NA" rows or empty values', () => {
    const f = parseUsCrude(file([row('2025', 'CAN', '3910'), row('2025', 'MEX', '383'), row('2025', 'NA', '3'), row('2025', 'SAU', '0')]));
    expect(f).toEqual([
      { from: 'CAN', to: 'USA', amount: 3910, year: 2025, via: 'eia' },
      { from: 'MEX', to: 'USA', amount: 383, year: 2025, via: 'eia' },
    ]);
    expect(usCrude(raw)).toEqual([]);
  });

  it('takes EIA\'s flows into the United States in the years EIA has, and UN Comtrade\'s for the rest', () => {
    const comtradeFlows = [
      { from: 'CAN', to: 'USA', amount: 4549, year: 2025 }, { from: 'MEX', to: 'USA', amount: 439, year: 2025 },
      { from: 'CAN', to: 'USA', amount: 4300, year: 2024 }, { from: 'RUS', to: 'CHN', amount: 2150, year: 2025 },
    ];
    const f = withUsImports(comtradeFlows, [{ from: 'CAN', to: 'USA', amount: 3910, year: 2025, via: 'eia' }]);
    expect(f.map((x) => `${x.year} ${x.from}>${x.to} ${x.amount}`)).toEqual(['2024 CAN>USA 4300', '2025 CAN>USA 3910', '2025 RUS>CHN 2150']);
  });

  it('gives the oil flows EIA\'s figure for the United States, in UN Comtrade\'s year', () => {
    const before = loadFlows(raw, 'oil');
    const y = before.period;
    const after = loadFlows(withEia([row(y, 'CAN', '3910'), row(y, 'MEX', '383'), row(String(Number(y) - 1), 'CAN', '3800')]), 'oil');
    expect(after.period).toBe(y);
    expect(after.pairs.filter((p) => p.to === 'USA')).toEqual([
      { from: 'CAN', to: 'USA', amount: 3910, via: 'eia' },
      { from: 'MEX', to: 'USA', amount: 383, via: 'eia' },
    ]);
    // Every other flow is unchanged.
    const rest = (ps: typeof after.pairs) => ps.filter((p) => p.to !== 'USA');
    expect(rest(after.pairs)).toEqual(rest(before.pairs));
  });

  it('says how crude flows become barrels, and when the US flows are EIA\'s', () => {
    const line = (us: boolean) => ENERGY_TEXT.caveats('oil', 'trade', 2025, [], false, us).join(' ');
    expect(line(false)).toContain('Converted from tonnes at the Energy Institute’s world average of 7.33 barrels a tonne. Heavier crude holds fewer barrels a tonne, so its flows read high, by about 8% for Canadian heavy blends and over 15% for extra-heavy crude such as Venezuela’s.');
    expect(line(false)).not.toContain('EIA’s crude oil imports');
    expect(line(true)).toContain('Flows into the United States are EIA’s crude oil imports by country of origin, in barrels a day.');
    expect(ENERGY_TEXT.sourceFlows('oil', true)).toBe('UN Comtrade, imports by partner (HS 2709); EIA, US crude oil imports by country of origin');
    expect(ENERGY_TEXT.flowTip('Canada', 'United States', '3.9 m b/d', 2025, undefined, true)).toBe('Canada → United States: 3.9 m b/d (2025, EIA)');
  });
});

describe('oil and gas views', () => {
  it('ranks countries and territories only, as the indicator tables do: no Antarctica, no former states', async () => {
    const { place } = await import('../../src/lib/places.ts');
    for (const p of E.energyPages()) for (const y of Object.values(p.byYear)) for (const r of y.rows) expect(['country', 'territory']).toContain(place(r.id)?.kind);
  });

  it('builds four measures per fuel at /oil, /oil/consumption, /oil/trade, /oil/reserves', () => {
    const pages = E.energyPages();
    expect(pages.map((p) => p.id).sort()).toEqual(['gas-consumption', 'gas-production', 'gas-reserves', 'gas-trade', 'oil-consumption', 'oil-production', 'oil-reserves', 'oil-trade']);
    expect(R.paths.energy('oil', 'production')).toBe('/oil');
    expect(R.paths.energy('gas', 'trade')).toBe('/gas/trade');
    expect(R.live('view:oil:production')!.aliases).toEqual(['/oil/production']);
    for (const p of pages) {
      expect(p.years.at(-1)).toBe(p.year);
      const rows = p.byYear[p.year].rows;
      expect(rows.map((r) => r.value)).toEqual([...rows.map((r) => r.value)].sort((a, b) => b - a));
    }
  });

  it('stops at the last well-reported year and lists who has not reported the next', () => {
    const p = E.energyPage('oil-production')!;
    // The sample's 2025 has 38 of 54 producers.
    expect(p.year).toBe(2024);
    expect(p.years).not.toContain(2025);
  });

  it('writes figures in plain units and colours net trade from exporter to importer', () => {
    expect(E.amount('oil', 'production', 13_200)).toBe('13.2 m b/d');
    expect(E.amount('oil', 'production', 450)).toBe('450k b/d');
    expect(E.amount('gas', 'consumption', 1035.4)).toBe('1,035 bcm');
    expect(E.amount('oil', 'reserves', 303.2)).toBe('303 bn barrels');
    const t = E.energyPage('oil-trade')!;
    const rows = t.byYear[t.year].rows;
    expect(E.classFor(t, rows[0].value, null)).toBeLessThanOrEqual(2);
    expect(E.classFor(t, 0, null)).toBe(4);
    expect(E.classFor(t, rows.at(-1)!.value, null)).toBeGreaterThanOrEqual(6);
    expect(E.lede(t)).toMatch(/largest net exporter of oil in 2024/);
    expect(E.balanceOf(E.energyPage('oil-reserves')!, 'SAU', 2024).reserveYears).toBeGreaterThan(30);
  });

  it('shows a place’s balance in the latest year with both output and use, so net trade comes with them', () => {
    const p = E.energyPage('oil-production')!;
    for (const id of p.byYear[p.year].rows.map((r) => r.id).slice(0, 10)) {
      const y = E.balanceYear(p, id, p.year);
      expect(y).toBeLessThanOrEqual(p.year);
      const b = E.balanceOf(p, id, y);
      if (b.consumption !== undefined) expect(b.production).toBeDefined();
    }
    for (const f of ['oil', 'gas']) {
      const file = L.layerFile(`energy-${f}-production`);
      for (const blocks of Object.values(file.more ?? {})) {
        const bal = blocks.find((b) => b.label.startsWith('Balance'));
        // The note on net trade goes with a net trade row only.
        if (bal?.caption) expect(bal.rows.some((r) => r.name === ENERGY_TEXT.netTrade)).toBe(true);
      }
    }
  });

  it('draws the largest flows on trade maps only; gas as pipeline and dashed LNG arcs', () => {
    for (const p of E.energyPages()) {
      const f = L.layerFile(`energy-${p.id}`);
      expect(f.data.map((d) => d.year)).toEqual(p.years);
      if (p.layer !== 'trade') expect(f.overlays).toBeUndefined();
    }
    const g = L.layerFile('energy-gas-trade');
    expect(g.overlays!.map((o) => o.kind === 'arcs' && Boolean(o.dashed))).toEqual([false, true]);
    expect(g.source).toMatch(/UN Comtrade/);
  });

  it('fills the oil and gas rows of the dependencies table, with partners from Comtrade', () => {
    const rows = D.dependencies('CHN');
    const o = rows.find((r) => r.resource === 'oil')!;
    expect(o.state).toBe('ok');
    expect(o.tag).toBe('most');
    expect(o.partners[0]).toBe('RUS');
    expect(D.dependencies('RUS').find((r) => r.resource === 'gas')!.tag).toBe('exp');
  });
});
