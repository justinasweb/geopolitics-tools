// U.S. Energy Information Administration, API v2 (free key) → eia/, each in the API's own { response: { data } }
// format, the format of the prototype's samples:
//   oil_international.json  crude oil including lease condensate (production), total petroleum and other
//                           liquids (production: crude plus NGLs, the figure net trade must use) and petroleum
//                           consumption; thousand barrels a day
//   gas_international.json  dry natural gas production and consumption (bcm)
//   oil_spot_prices.json    Brent and WTI spot prices, monthly, dollars a barrel
//   crude_imports_us.json   US crude oil imports by country of origin (petroleum/move/impcus), annual, thousand
//                           barrels a day; countries only (EIA's NUS-N… areas), named by ISO3 in area-name
// Countries only (EIA's regions and groups are left out); rows without a number ("--", "NA") are dropped.
import { getJson } from '../lib/http.ts';
import { type Source, DAY, check, guardShrink, json } from '../lib/source.ts';

const FROM = 2000;
const PAGE = 5000;

type Row = Record<string, string | number | null>;
interface Answer { response?: { total?: number | string; data?: Row[]; dateFormat?: string; frequency?: string }; request?: unknown; apiVersion?: string }

/** The series kept: product id, activity id and unit, as the API names them. */
// Proved reserves (activity 6) are no longer in the API: its activities are now production, consumption, imports
// and OECD stocks only, so the reserves pages wait for another source.
export const SERIES = {
  // (Crude imports and exports by country, activities 3 and 4, stop in 2018 to 2020: not used.)
  oil: [['57', '1', 'TBPD'], ['53', '1', 'TBPD'], ['5', '2', 'TBPD']],
  gas: [['26', '1', 'BCM'], ['26', '2', 'BCM']],
} as const;

/** US crude oil imports by country of origin: product EPC0 (crude oil), process IM0 (imports), in MBBL/D. */
export const US_IMPORTS = { product: 'EPC0', process: 'IM0', unit: 'MBBL/D' } as const;

/** US natural gas trade by country (natural-gas/move): imports by country (impc) and exports by country (expc), annual, in
 *  million cubic feet. Pipeline: imports IRP and INC (compressed, by truck), exports ENP and ENC; LNG: imports IML, exports
 *  EVE (by vessel) and ETR (by truck). Every country series has the same process in the parts the totals add up from:
 *  EEX = ENP + ENG + ENC, ENG = EVE + ETR. EIA labels two duoareas with another country's code (NUS-NFI Finland as DEU,
 *  NUS-NM6 Malta as NA): GAS_US_AREAS names them. */
export const GAS_US = {
  imports: { route: 'impc', processes: ['IRP', 'INC', 'IML'] },
  exports: { route: 'expc', processes: ['ENP', 'ENC', 'EVE', 'ETR'] },
  unit: 'MMCF',
} as const;
export const GAS_US_AREAS: Record<string, string> = { 'NUS-NFI': 'FIN', 'NUS-NM6': 'MLT' };

const hasNumber = (r: Row) => r.value !== null && r.value !== '' && Number.isFinite(Number(r.value));
const keep = (kind: keyof typeof SERIES) => (r: Row) => SERIES[kind].some(([p, a, u]) => String(r.productId) === p && String(r.activityId) === a && r.unit === u);

const source: Source = {
  id: 'eia',
  name: 'U.S. Energy Information Administration',
  every: 7 * DAY,
  staleAfter: 60 * DAY,
  enabled: process.env.EIA_API_KEY ? true : 'waits for an API key (EIA_API_KEY)',
  attribution: 'U.S. Energy Information Administration (EIA)',
  licence: 'Public domain (US government work)',
  async fetch(ctx) {
    const key = ctx.env.EIA_API_KEY;
    check(key, 'EIA_API_KEY is not set');
    const base = ctx.env.EIA_BASE ?? 'https://api.eia.gov/v2';
    const all = async (what: string, path: string, params: string) => {
      const rows: Row[] = [];
      let last: Answer;
      for (let offset = 0; ; offset += PAGE) {
        last = await getJson<Answer>(ctx.http, `${base}/${path}/data/?api_key=${key}&data[0]=value&${params}&sort[0][column]=period&sort[0][direction]=asc&offset=${offset}&length=${PAGE}`, { timeout: 120_000 });
        const data = last.response?.data;
        check(Array.isArray(data), `${what}: no response.data array; the format changed`);
        rows.push(...data);
        const total = Number(last.response?.total ?? 0);
        if (data.length < PAGE || rows.length >= total) break;
        check(offset < 40 * PAGE, `${what}: more than 40 pages`);
      }
      return { rows, last };
    };
    // One call per series: asking for several products, activities and units at once returns their cross product,
    // and the live API left some series out of such answers.
    const facets = ([p, a, u]: readonly string[], unit = true) =>
      `frequency=annual&start=${FROM}&facets[productId][]=${p}&facets[activityId][]=${a}${unit ? `&facets[unit][]=${u}` : ''}&facets[countryRegionTypeId][]=c`;

    const files = [];
    let rows = 0;
    let dataTo = '';
    for (const kind of ['oil', 'gas'] as const) {
      const name = `${kind}_international.json`;
      const got: Row[] = [];
      let last: Answer = {};
      for (const series of SERIES[kind]) {
        const [p, a, u] = series;
        const answer = await all(name, 'international', facets(series));
        const n = new Set(answer.rows.filter(hasNumber).map((r) => r.countryRegionId)).size;
        if (n < 80) {
          // Say which units the API has for it, so a renamed unit shows in the log.
          const any = await all(name, 'international', `${facets(series, false)}&facets[countryRegionId][]=SAU&facets[countryRegionId][]=USA`);
          const units = [...new Set(any.rows.map((r) => `${r.unit} (${r.unitName ?? ''})`))].join(', ') || 'none';
          // And the API's own list of activities, so a renumbered one shows too.
          const listed = await getJson<{ response?: { facets?: { id: string; name: string }[] } }>(ctx.http, `${base}/international/facet/activityId/?api_key=${key}`, { timeout: 60_000 }).catch(() => null);
          const activities = listed?.response?.facets?.map((x) => `${x.id} ${x.name}`).join('; ') ?? 'not listed';
          check(false, `${name}: product ${p}, activity ${a} (${u}) has only ${n} countries; for Saudi Arabia and the US the API has units ${units}; activities: ${activities}`);
        }
        got.push(...answer.rows);
        // EIA's own World row (countryRegionId WORL, a "world" type, so outside the countries-only request): the world
        // figure and shares use it. A series without one is not an error; the pages then say "the countries shown".
        const world = await all(name, 'international', `frequency=annual&start=${FROM}&facets[productId][]=${p}&facets[activityId][]=${a}&facets[unit][]=${u}&facets[countryRegionId][]=WORL`);
        ctx.log(`${name}: product ${p}, activity ${a}: ${world.rows.filter(hasNumber).length} World values`);
        got.push(...world.rows);
        last = answer.last;
      }
      const data = got.filter(keep(kind)).filter(hasNumber);
      check(data.every((r) => 'period' in r && 'countryRegionId' in r && 'activityName' in r), `${name}: rows lack period, countryRegionId or activityName; the format changed`);
      guardShrink(ctx, name, data.length, await ctx.previous(name), (prev) => (JSON.parse(prev) as Answer).response?.data?.length ?? 0, 0.8);
      const latest = data.reduce((m, r) => (String(r.period) > m ? String(r.period) : m), '');
      if (latest > dataTo) dataTo = latest;
      ctx.log(`${name}: ${data.length} values, ${new Set(data.map((r) => r.countryRegionId)).size} countries, to ${latest}`);
      files.push(json(name, { response: { total: data.length, dateFormat: last.response?.dateFormat, frequency: last.response?.frequency, data }, request: { command: '/v2/international/data/' }, apiVersion: last.apiVersion }));
      rows += data.length;
    }

    const prices = await all('spot prices', 'petroleum/pri/spt', 'frequency=monthly&start=2010-01&facets[series][]=RBRTE&facets[series][]=RWTC');
    const p = prices.rows.filter(hasNumber);
    for (const s of ['RBRTE', 'RWTC']) {
      const months = p.filter((r) => r.series === s).map((r) => String(r.period)).sort();
      check(months.length >= 100, `spot prices: only ${months.length} months for ${s}`);
      // A monthly series more than four months behind has stopped updating.
      const behind = (ctx.now.getUTCFullYear() * 12 + ctx.now.getUTCMonth()) - (Number(months.at(-1)!.slice(0, 4)) * 12 + Number(months.at(-1)!.slice(5, 7)) - 1);
      check(behind <= 4, `spot prices: ${s} ends in ${months.at(-1)}`);
    }
    ctx.log(`oil_spot_prices.json: ${p.length} months`);
    files.push(json('oil_spot_prices.json', { response: { total: p.length, dateFormat: prices.last.response?.dateFormat, frequency: 'monthly', data: p }, request: { command: '/v2/petroleum/pri/spt/data/' }, apiVersion: prices.last.apiVersion }));
    rows += p.length;
    const imp = await all('crude_imports_us.json', 'petroleum/move/impcus', `frequency=annual&start=${FROM}&facets[product][]=${US_IMPORTS.product}&facets[process][]=${US_IMPORTS.process}`);
    // The same series come in thousand barrels a year too, and EIA's world and regional totals (NUS-Z00, NUS-M…) beside
    // the countries.
    const us = imp.rows.filter((r) => r.units === US_IMPORTS.unit && /^NUS-N/.test(String(r.duoarea ?? '')) && hasNumber(r));
    const usLatest = us.reduce((m, r) => (String(r.period) > m ? String(r.period) : m), '');
    const usCountries = new Set(us.filter((r) => String(r.period) === usLatest).map((r) => r.duoarea)).size;
    check(usCountries >= 15, `crude_imports_us.json: only ${usCountries} countries in ${usLatest || 'any year'}; the format changed`);
    guardShrink(ctx, 'crude_imports_us.json', us.length, await ctx.previous('crude_imports_us.json'), (prev) => (JSON.parse(prev) as Answer).response?.data?.length ?? 0, 0.8);
    ctx.log(`crude_imports_us.json: ${us.length} values, ${usCountries} countries in ${usLatest}`);
    files.push(json('crude_imports_us.json', { response: { total: us.length, dateFormat: imp.last.response?.dateFormat, frequency: 'annual', data: us }, request: { command: '/v2/petroleum/move/impcus/data/' }, apiVersion: imp.last.apiVersion }));
    rows += us.length;
    // US natural gas imports and exports by country, pipeline and LNG: the flows into and out of the United States.
    const gasUs: Row[] = [];
    let gasLast: Answer = {};
    for (const side of ['imports', 'exports'] as const) {
      const { route, processes } = GAS_US[side];
      const got = await all('gas_us_trade.json', `natural-gas/move/${route}`, `frequency=annual&start=${FROM}${processes.map((x) => `&facets[process][]=${x}`).join('')}`);
      gasLast = got.last;
      const mm = got.rows.filter((r) => r.units === GAS_US.unit && hasNumber(r));
      const totals = mm.filter((r) => r.duoarea === 'NUS-Z00');
      const countries = mm.filter((r) => /^NUS-N/.test(String(r.duoarea ?? '')));
      const latest = countries.reduce((m, r) => (String(r.period) > m ? String(r.period) : m), '');
      const named = new Set(countries.filter((r) => String(r.period) === latest).map((r) => r.duoarea));
      check(named.size >= (side === 'exports' ? 20 : 3), `gas_us_trade.json: only ${named.size} ${side} countries in ${latest || 'any year'}; the format changed`);
      // A country's area name must not stand for two duoareas in one series year (EIA labels Finland DEU).
      const seen = new Map<string, string>();
      for (const r of countries) {
        const k = `${r.process}|${r.period}|${GAS_US_AREAS[String(r.duoarea)] ?? r['area-name']}`;
        check(!seen.has(k) || seen.get(k) === r.duoarea, `gas_us_trade.json: ${r.duoarea} and ${seen.get(k)} share the name ${r['area-name']} in ${r.period}; add it to GAS_US_AREAS`);
        seen.set(k, String(r.duoarea));
      }
      // The countries add up to EIA's own total for the latest year, per process (within 2%; suppressed values are blanks).
      for (const proc of processes) {
        const t = totals.find((r) => r.process === proc && String(r.period) === latest);
        const sum = countries.filter((r) => r.process === proc && String(r.period) === latest).reduce((a, r) => a + Number(r.value), 0);
        if (t && Number(t.value) > 1000) check(Math.abs(sum - Number(t.value)) / Number(t.value) < 0.02, `gas_us_trade.json: ${side} ${proc} ${latest}: countries add to ${sum} against EIA's total ${t.value}`);
      }
      ctx.log(`gas_us_trade.json: ${side}: ${countries.length} values, ${named.size} countries in ${latest}`);
      gasUs.push(...countries);
    }
    guardShrink(ctx, 'gas_us_trade.json', gasUs.length, await ctx.previous('gas_us_trade.json'), (prev) => (JSON.parse(prev) as Answer).response?.data?.length ?? 0, 0.8);
    files.push(json('gas_us_trade.json', { response: { total: gasUs.length, dateFormat: 'YYYY', frequency: 'annual', data: gasUs }, request: { command: '/v2/natural-gas/move/{impc,expc}/data/' }, apiVersion: gasLast.apiVersion }));
    rows += gasUs.length;
    return { files, rows, dataTo };
  },
};
export default source;
