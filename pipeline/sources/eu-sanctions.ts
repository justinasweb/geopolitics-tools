// EU consolidated financial sanctions list (FSF, CSV export) → eu-sanctions/sanctions.csv.
// The export repeats each entity once per name, address, birth date and document; it is trimmed
// to the columns the site counts (entity, type, programme, dates, countries) and duplicate rows
// are dropped. The token in the address is the public one the Commission publishes for this export (and lists on
// data.europa.eu, last changed 22 Oct 2024). From mid-December 2026 the Commission's server no longer serves it to a
// client without a session: it answers 401, or redirects to EU Login. That is a failure of its own kind, said as such,
// and the last good copy stays; EU_FSF_URL points the fetcher at a download that works (docs/data-pipeline.md).
import { getText } from '../lib/http.ts';
import { parseCsv, pickColumns, toCsv } from '../lib/csv.ts';
import { type Source, DAY, check, guardShrink, text } from '../lib/source.ts';

export const COLUMNS = [
  'fileGenerationDate', 'Entity_LogicalId', 'Entity_EU_ReferenceNumber', 'Entity_SubjectType_ClassificationCode',
  'Entity_Regulation_Programme', 'Entity_Regulation_PublicationDate', 'Entity_Regulation_EntryIntoForceDate',
  'NameAlias_WholeName', 'Address_CountryIso2Code', 'Citizenship_CountryIso2Code',
];

/** The export writes dates as 23/10/2026 (and has used 2026-10-23); both become 2026-10-23. */
export const isoDate = (d: string) => {
  const m = d.match(/^(\d\d)\/(\d\d)\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : d.slice(0, 10);
};

export const DEFAULT_URL = 'https://webgate.ec.europa.eu/fsd/fsf/public/files/csvFullSanctionsList_1_1/content?token=dG9rZW4tMjAxNw';
const NEEDS_LOGIN = 'the Commission’s FSF no longer serves its public download without an EU Login session; set EU_FSF_URL to a download that works';

const source: Source = {
  id: 'eu-sanctions',
  name: 'EU sanctions list',
  every: 1 * DAY,
  staleAfter: 10 * DAY,
  enabled: true,
  attribution: 'European Commission, Financial Sanctions Database (FSF)',
  licence: 'Reuse allowed with credit (Commission Decision 2011/833/EU)',
  async fetch(ctx) {
    const url = ctx.env.EU_FSF_URL ?? DEFAULT_URL;
    let body: string;
    try {
      body = await getText(ctx.http, url, { timeout: 180_000 });
    } catch (e) {
      // 401 and 403 mean the Commission refused the session-less request: say why, once, in the message.
      if (/HTTP 40[13]/.test((e as Error).message)) throw new Error(`${(e as Error).message}: ${NEEDS_LOGIN}`, { cause: e });
      throw e;
    }
    // A page where a CSV was asked for is EU Login (the download redirects there): not a change in the list's format.
    check(!body.trimStart().startsWith('<'), `the answer is a web page (EU Login), not the CSV: ${NEEDS_LOGIN}`);
    const all = parseCsv(body, ';');
    const picked = pickColumns(all, COLUMNS, 'EU sanctions CSV');
    // The generation date changes daily; it is kept out of the file, so an unchanged list saves no new copy.
    const generated = isoDate(picked[1]?.[0] ?? '');
    const seen = new Set<string>();
    const rows = [picked[0].slice(1)];
    for (const r of picked.slice(1)) {
      const k = r.slice(1).join('\u0001');
      if (!seen.has(k)) { seen.add(k); rows.push(r.slice(1)); }
    }
    const entities = new Set(rows.slice(1).map((r) => r[0])).size;
    ctx.log(`${all.length - 1} export rows → ${rows.length - 1} after trimming, ${entities} entities`);
    check(entities >= 2_000, `only ${entities} listed entities`);
    const prev = await ctx.previous('sanctions.csv');
    guardShrink(ctx, 'sanctions.csv', entities, prev, (p) => new Set(parseCsv(p).slice(1).map((r) => r[0])).size, 0.8);
    return { files: [text('sanctions.csv', toCsv(rows), 'text/csv')], rows: entities, dataTo: generated };
  },
};
export default source;
