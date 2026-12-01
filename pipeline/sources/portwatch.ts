// IMF PortWatch chokepoints (Suez, Hormuz, Malacca, Panama…) from its ArcGIS services → portwatch/, daily, under the
// IMF's permission of 28 Nov 2026 for scheduled fetching (src/data/licences.ts):
//   chokepoints.json        the 28 chokepoints: position, average vessel counts, main industries
//   chokepoints_daily.json  ships by type and estimated cargo per chokepoint and day, four years and 40 days back
// The daily file is fetched in full (from the year four years and 40 days back) only when there is no good last copy or
// its last day is over FULL_AFTER_DAYS old; otherwise only the days from OVERLAP_DAYS before its last day are asked for
// and laid over it. Only the columns the site keeps are asked for. The answers go through the same checks as
// PortWatch's CSV downloads (portwatch-file.ts: columns, 28 chokepoints, dates, positions, the shrink check), which
// write the files in the ArcGIS query format ({ features: [{ attributes }] }, dates as YYYY-MM-DD) that
// src/adapters/portwatch.ts reads.
import { HttpError, NetworkError, isTransient } from '../lib/http.ts';
import { toCsv } from '../lib/csv.ts';
import { type Source, HOUR, DAY, CheckError, check } from '../lib/source.ts';
import { DAILY_COLUMNS, KEEP_SLACK_DAYS, KEEP_YEARS, POINT_COLUMNS, portwatchDaily, portwatchPoints } from './portwatch-file.ts';

const BASE = 'https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services';
const PAGE = 5000;
/**
 * Tries for each page. ArcGIS answers a query its server could not run with an "error" object, worded at random
 * ("Invalid URL", "Object reference not set to an instance of an object.", "Cannot perform query"), and the same query
 * often works on a later try: on 30 Nov and 1 Dec 2026 the daily layer refused most queries that way, whatever their
 * form, while the chokepoints layer answered every one; later on 1 Dec it gave 504s and HTML pages too. A page is asked
 * again after a growing pause on that answer, a server error (5xx), 429, a timeout, a dropped connection or an answer
 * that is not JSON; never on another 4xx. These pages are the only retry: http.get is called with one try.
 */
export const TRIES = 4;
export const PAUSE_MS = 5_000;
/** Days asked for again before the last copy's last day, for rows PortWatch revised or filled in late. */
export const OVERLAP_DAYS = 7;
/** A last copy whose last day is older than this is replaced by a full fetch. */
export const FULL_AFTER_DAYS = 30;
const DAY_MS = 86_400_000;

/** The daily layer's filter for the days from `from` (YYYY-MM-DD) on. */
export const since = (from: string) => `date >= DATE '${from}'`;

/** Names for the HTTP statuses a gateway in front of ArcGIS gives, for the error message. */
const STATUS: Record<number, string> = { 429: 'too many requests', 500: 'server error', 502: 'bad gateway', 503: 'service unavailable', 504: 'gateway timeout' };

type Attributes = Record<string, unknown>;
type Answer = { features?: { attributes: Attributes }[]; exceededTransferLimit?: boolean; error?: { message?: string } };

/** ArcGIS gives date fields as epoch milliseconds and date-only fields as text; both become YYYY-MM-DD. */
export const day = (v: unknown) => (v === null || v === undefined ? null : typeof v === 'number' ? new Date(v).toISOString().slice(0, 10) : String(v).slice(0, 10));

/** ArcGIS rows as the CSV PortWatch offers for download, so the download's checks read them. */
export function asCsv(rows: Attributes[], columns: string[]): string {
  const cell = (v: unknown) => (v === null || v === undefined ? '' : String(v));
  // ArcGIS answers with its own spelling of a field (vessel_count_RoRo); the CSV checks match columns without regard to case.
  const keys = columns.map((c) => Object.keys(rows[0] ?? {}).find((k) => k.toLowerCase() === c.toLowerCase()) ?? c);
  return toCsv([columns, ...rows.map((r) => keys.map((k, i) => (columns[i] === 'date' ? cell(day(r[k])) : cell(r[k]))))]);
}

/** Field names as DAILY_COLUMNS spells them, so rows from the last copy and from ArcGIS merge and read alike. */
const lower = (r: Attributes): Attributes => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase(), v]));
const key = (r: Attributes) => `${day(r.date)} ${r.portid}`;

/**
 * The last copy's rows and last day, when it passes the download's checks (columns, 28 chokepoints, dates) and its last
 * day is within FULL_AFTER_DAYS of now; otherwise null, with the reason logged.
 */
export function lastCopy(text: string | null, now: Date, log: (...a: unknown[]) => void): { rows: Attributes[]; dataTo: string } | null {
  if (!text) return null;
  try {
    const rows = (JSON.parse(text) as Answer).features!.map((f) => lower(f.attributes));
    const { dataTo } = portwatchDaily({ text: asCsv(rows, DAILY_COLUMNS) }, 'chokepoints_daily.json', {});
    if (Date.parse(now.toISOString().slice(0, 10)) - Date.parse(dataTo) > FULL_AFTER_DAYS * DAY_MS) {
      log(`PortWatch: the last copy ends on ${dataTo}, over ${FULL_AFTER_DAYS} days ago; fetching in full`);
      return null;
    }
    return { rows, dataTo };
  } catch (e) {
    log(`PortWatch: the last copy of chokepoints_daily.json fails its checks (${(e as Error).message}); fetching in full`);
    return null;
  }
}

const source: Source = {
  id: 'portwatch',
  name: 'IMF PortWatch chokepoints',
  every: 20 * HOUR,
  staleAfter: 10 * DAY,
  enabled: true,
  attribution: 'UN Global Platform; IMF PortWatch (portwatch.imf.org)',
  licence: 'IMF permission of 28 Nov 2026: non-commercial reuse, with credit, scheduled fetching included',
  async fetch(ctx) {
    const base = ctx.env.PORTWATCH_BASE ?? BASE;
    const pause = Number(ctx.env.PORTWATCH_PAUSE_MS ?? PAUSE_MS);
    /** One page, asked up to TRIES times (see TRIES). The last failure is thrown as a NetworkError when it was the server's
     *  or the network's trouble (ArcGIS's "error" object, 5xx, 429, a timeout), else as a CheckError (a 4xx, an answer that
     *  is not JSON), naming the query, the page and the tries. Rows that parse but fail portwatch-file.ts's checks
     *  are CheckErrors from there. */
    const ask = async (service: string, q: URLSearchParams): Promise<Answer> => {
      const what = `PortWatch ${service} (${q.get('where')}, from row ${q.get('resultOffset')})`;
      for (let i = 1; ; i++) {
        let why: string;
        let transient = true;
        let retry = true;
        try {
          const res = await ctx.http.get(`${base}/${service}/FeatureServer/0/query?${q}`, { timeout: 120_000, tries: 1, headers: { Accept: 'application/json' } });
          const text = await res.text();
          let page: Answer | null = null;
          try {
            page = JSON.parse(text) as Answer;
          } catch { /* told below */ }
          if (page && !page.error) {
            ctx.log(`${what}: ${page.features?.length ?? 0} rows, try ${i}`);
            return page;
          }
          // ArcGIS reports errors as HTTP 200 with an "error" object, the server's trouble as far as seen (see TRIES); a
          // gateway's own page is HTML.
          transient = !!page;
          why = page ? (page.error?.message ?? 'an error answer') : /^\s*</.test(text) ? 'an HTML page, not JSON' : 'not JSON';
        } catch (e) {
          if (e instanceof HttpError) {
            why = `HTTP ${e.status}${STATUS[e.status] ? ` ${STATUS[e.status]}` : ''}`;
            retry = transient = isTransient(e);
          } else {
            // A timeout or a dropped connection (NetworkError), or the body cut off while reading it.
            why = e instanceof NetworkError ? e.message.replace(/ \([^()]*\)$/, '') : (e as Error).message;
          }
        }
        if (!retry || i === TRIES) {
          const message = `${what}: ${why}, ${i} ${i === 1 ? 'try' : 'tries'}`;
          throw transient ? new NetworkError(message) : new CheckError(message);
        }
        ctx.log(`${what}: ${why}; asking again`);
        if (pause) await new Promise((s) => setTimeout(s, i * pause));
      }
    };
    const query = async (service: string, params: Record<string, string>) => {
      const out: Attributes[] = [];
      for (let offset = 0; ; ) {
        const q = new URLSearchParams({ f: 'json', returnGeometry: 'false', resultOffset: String(offset), resultRecordCount: String(PAGE), ...params });
        const page = await ask(service, q);
        const got = (page.features ?? []).map((f) => f.attributes);
        out.push(...got);
        offset += got.length;
        if (!page.exceededTransferLimit || !got.length) return out;
        check(offset < 200_000, `PortWatch ${service}: more pages than expected`);
      }
    };
    const previous = { 'chokepoints.json': await ctx.previous('chokepoints.json'), 'chokepoints_daily.json': await ctx.previous('chokepoints_daily.json') };

    const pointRows = await query('PortWatch_chokepoints_database', { where: '1=1', outFields: POINT_COLUMNS.join(','), orderByFields: 'portid' });
    const points = portwatchPoints({ text: asCsv(pointRows, POINT_COLUMNS) }, 'PortWatch_chokepoints_database', previous, ctx.allowShrink);
    const askDaily = (where: string) => query('Daily_Chokepoints_Data', { where, outFields: DAILY_COLUMNS.join(','), orderByFields: 'date,portid' });
    const last = lastCopy(previous['chokepoints_daily.json'], ctx.now, ctx.log);
    let dailyRows: Attributes[];
    if (last) {
      // The days from a week before the last copy's last day, laid over it: a new or revised row replaces the old one.
      const from = new Date(Date.parse(last.dataTo) - OVERLAP_DAYS * DAY_MS).toISOString().slice(0, 10);
      const rows = new Map(last.rows.map((r) => [key(r), r]));
      for (const r of await askDaily(since(from))) rows.set(key(r), lower(r));
      dailyRows = [...rows.values()];
    } else {
      // The server filters on the numeric year, from the one that holds the day four years and 40 days back.
      const from = new Date(ctx.now.getTime() - KEEP_SLACK_DAYS * DAY_MS).getUTCFullYear() - KEEP_YEARS;
      dailyRows = await askDaily(`year >= ${from}`);
    }
    // The download's checks keep the four years and 40 days from the last day and refuse a sharp drop against the last copy.
    const daily = portwatchDaily({ text: asCsv(dailyRows, DAILY_COLUMNS) }, 'Daily_Chokepoints_Data', previous, ctx.allowShrink);
    ctx.log(`${points.rows} chokepoints, ${daily.rows} daily rows to ${daily.dataTo}`);
    return { files: [...points.files, ...daily.files], rows: daily.rows, dataTo: daily.dataTo };
  },
};
export default source;
