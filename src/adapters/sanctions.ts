// Sanctions lists, in the formats the fetchers save, turned into one shape: one listing per
// designated person, company, ship or aircraft, placed by the country of its first address, else
// its nationality. Counts measure how many targets a list names, not how severe the measures are.
//   US  csl/consolidated.json      the Consolidated Screening List; the SDN list counts as sanctions,
//                                  and the Entity List is kept apart for the AI and chips view
//   EU  eu-sanctions/sanctions.csv the FSF export, one row per name and address: grouped by entity
//   UK  uk-sanctions/sanctions.csv the UK Sanctions List, one row per name and address: grouped by
//                                  designation; countries are names
// Ported from the prototype's src/adapters/sanctions.js.
import { csvRecords } from '../../pipeline/lib/csv.ts';
import { isoDate } from '../../pipeline/sources/eu-sanctions.ts';
import { type Raw, type Series, matcher, put } from './core.ts';

export type List = 'US' | 'EU' | 'UK';
export const LISTS: List[] = ['US', 'EU', 'UK'];
export type Target = 'person' | 'entity' | 'vessel' | 'aircraft';

/**
 * A programme (US), regime (UK) or EU programme code as one group key, so one family counts together: the US codes lose
 * their executive-order and version suffixes ("RUSSIA-EO14024" → "RUSSIA", "DPRK4" → "DPRK"); the UK's regulation title
 * gives the regime's name ("The Russia (Sanctions) (EU Exit) Regulations 2019" → "Russia"); the EU's code stands as it is.
 * The US Entity List has no programme: its entries group as "ENTITY-LIST". Words for the keys are in src/i18n/week.en.ts.
 */
export const ENTITY_LIST_KEY = 'ENTITY-LIST';
/** US tags that are one OFAC programme under another tag's name (OFAC's programmes list and tag page, 19 Dec 2026): they count together. */
const US_SAME: Record<string, string> = {
  IFSR: 'IRAN', IRGC: 'IRAN', 'HRIT-IR': 'IRAN', IFCA: 'IRAN', 'IRAN-HR': 'IRAN', 'IRAN-TRA': 'IRAN', 'IRAN-CON-ARMS': 'IRAN',
  PEESA: 'RUSSIA', SSIDES: 'UKRAINE', SDNTK: 'NARCOTICS', SDNT: 'NARCOTICS', 'ILLICIT-DRUGS': 'NARCOTICS',
  'HRIT-SY': 'PAARSSR', 'CAATSA - RUSSIA': 'CAATSA', 'CAATSA - IRAN': 'CAATSA', FTO: 'SDGT', SUDAN: 'DARFUR',
};
export function programmeKey(list: List, raw: string, entityList = false): string {
  const s = raw.trim();
  if (list === 'US') {
    if (entityList) return ENTITY_LIST_KEY;
    const family = s.split('-EO')[0].replace(/\d+$/, '').trim();
    return US_SAME[family] ?? family;
  }
  // The EU file's code for the ISIL and Al-Qaida regime is TAQA or EUAQ: one programme.
  if (list === 'EU') return s === 'EUAQ' ? 'TAQA' : s;
  return s.replace(/^The /, '').replace(/ \((?:\w+ )*Sanctions\).*$| Sanctions Regulations.*$| \(EU Exit\).*$| Regulations \d{4}$/, '').trim();
}

export interface Listing { list: List; place: string; programme: string; type: Target; year: number | null }

export const typeOf = (t: unknown): Target => {
  const s = String(t ?? '').toLowerCase();
  if (/individual|person|^p$/.test(s)) return 'person';
  if (/vessel|ship/.test(s)) return 'vessel';
  if (/aircraft/.test(s)) return 'aircraft';
  return 'entity';
};
const yearOf = (d: unknown) => {
  const m = /(\d{4})/.exec(isoDate(String(d ?? '')));
  return m ? Number(m[1]) : null;
};

/** A country given as an ISO alpha-2 code or a name, for one source. */
const country = (source: string) => {
  const iso2 = matcher(source, 'iso2');
  const name = matcher(source, 'name');
  return (v: unknown) => {
    const s = String(v ?? '').trim();
    if (!s) return null;
    return /^[A-Z]{2}$/i.test(s) ? iso2.match(s) : name.match(s);
  };
};

interface CslRecord { source?: string; type?: string; programs?: string[]; start_date?: string; addresses?: { country?: string | null }[]; nationalities?: string[]; citizenships?: string[] }

const SDN = /Specially Designated Nationals/i;
const ENTITY_LIST = /Entity List/i;

function cslListings(json: { results?: CslRecord[] }, which: RegExp): Listing[] {
  const at = country('csl');
  const out: Listing[] = [];
  for (const r of json.results ?? []) {
    if (!which.test(r.source ?? '')) continue;
    const place = at(r.addresses?.find((a) => a?.country)?.country) ?? at(r.nationalities?.[0]) ?? at(r.citizenships?.[0]);
    if (place) out.push({ list: 'US', place, programme: r.programs?.[0] ?? '', type: typeOf(r.type), year: yearOf(r.start_date) });
  }
  return out;
}

export const parseSdn = (json: { results?: CslRecord[] }) => cslListings(json, SDN);
/** The US Entity List (export controls, not sanctions), for the AI and chips view. */
export const parseEntityList = (json: { results?: CslRecord[] }) => cslListings(json, ENTITY_LIST);

/** Rows grouped by an id column, in file order. */
const groups = (rows: Record<string, string>[], id: string) => {
  const by = new Map<string, Record<string, string>[]>();
  for (const r of rows) if (r[id]) by.set(r[id], [...(by.get(r[id]) ?? []), r]);
  return [...by.values()];
};
const first = (rows: Record<string, string>[], col: string) => rows.map((r) => (r[col] ?? '').trim()).find(Boolean) ?? '';
const earliest = (rows: Record<string, string>[], col: string) => rows.map((r) => isoDate((r[col] ?? '').trim())).filter(Boolean).sort()[0] ?? '';

export function parseEu(text: string): Listing[] {
  const at = country('eu-sanctions');
  const out: Listing[] = [];
  for (const g of groups(csvRecords(text), 'Entity_LogicalId')) {
    const place = at(first(g, 'Address_CountryIso2Code')) ?? at(first(g, 'Citizenship_CountryIso2Code'));
    if (place) out.push({ list: 'EU', place, programme: first(g, 'Entity_Regulation_Programme'), type: typeOf(first(g, 'Entity_SubjectType_ClassificationCode')), year: yearOf(earliest(g, 'Entity_Regulation_PublicationDate')) });
  }
  return out;
}

export function parseUk(text: string): Listing[] {
  const at = country('uk-sanctions');
  // Several nationalities come in one cell; the first one counts.
  const firstOf = (v: string) => v.split(/[;|]|\s{2,}/)[0]?.trim() ?? '';
  const out: Listing[] = [];
  for (const g of groups(csvRecords(text), 'Unique ID')) {
    const place = at(first(g, 'Address Country')) ?? at(firstOf(first(g, 'Nationality(/ies)')));
    if (place) out.push({ list: 'UK', place, programme: first(g, 'Regime Name'), type: typeOf(first(g, 'Designation Type')), year: yearOf(earliest(g, 'Date Designated')) });
  }
  return out;
}

export interface PlaceListings { total: number; byList: Record<List, number>; byProgramme: Record<string, number>; byType: Partial<Record<Target, number>>; added: Record<List, Record<number, number>> }

export interface Sanctions {
  lists: Record<List, number>;
  byPlace: Record<string, PlaceListings>;
  /** Listings added each year, by list (of those still listed: the files hold current listings only). */
  added: Record<List, Record<number, number>>;
  /** Entity List entries by place, for the AI and chips view. */
  entityList: Record<string, number>;
}

export function aggregate(listings: Listing[], entityList: Listing[] = []): Sanctions {
  const out: Sanctions = { lists: { US: 0, EU: 0, UK: 0 }, byPlace: {}, added: { US: {}, EU: {}, UK: {} }, entityList: {} };
  for (const e of listings) {
    out.lists[e.list]++;
    const c = (out.byPlace[e.place] ??= { total: 0, byList: { US: 0, EU: 0, UK: 0 }, byProgramme: {}, byType: {}, added: { US: {}, EU: {}, UK: {} } });
    c.total++;
    c.byList[e.list]++;
    if (e.programme) c.byProgramme[`${e.list}|${e.programme}`] = (c.byProgramme[`${e.list}|${e.programme}`] ?? 0) + 1;
    c.byType[e.type] = (c.byType[e.type] ?? 0) + 1;
    if (e.year) {
      c.added[e.list][e.year] = (c.added[e.list][e.year] ?? 0) + 1;
      out.added[e.list][e.year] = (out.added[e.list][e.year] ?? 0) + 1;
    }
  }
  for (const e of entityList) out.entityList[e.place] = (out.entityList[e.place] ?? 0) + 1;
  return out;
}

export function sanctions(raw: Raw): Sanctions {
  const csl = raw.json<{ results?: CslRecord[] }>('csl', 'consolidated.json');
  return aggregate([...parseSdn(csl), ...parseEu(raw.text('eu-sanctions', 'sanctions.csv')), ...parseUk(raw.text('uk-sanctions', 'sanctions.csv'))], parseEntityList(csl));
}

/** Listings by place, as a one-year series at `year`. */
export const listingsAt = (s: Sanctions, year: number): Series => {
  const out: Series = {};
  for (const [id, c] of Object.entries(s.byPlace)) put(out, id, year, c.total);
  return out;
};

/**
 * Every entry on each list by the list's own id (CSL `id`, EU `Entity_LogicalId`, UK `Unique ID`), with the place it
 * is counted under (null when none): what This week compares between an earlier copy and a later one to count the
 * entries added and removed. US: the SDN list and the Entity List, the two US lists the site reads, with the one each
 * entry is on (`usPart`) so their counts can be given apart. A list whose file is not in the copy is left out.
 */
export type UsPart = 'sdn' | 'entity';
export type Entries = Partial<Record<List, Map<string, string | null>>> & {
  usPart?: Map<string, UsPart>;
  /** Each entry's programme group (`programmeKey`) and type, by list and id. */
  meta?: Partial<Record<List, Map<string, { programme: string; type: Target }>>>;
};

export function entries(raw: Raw): Entries {
  const out: Entries = {};
  if (raw.has('csl', 'consolidated.json')) {
    const at = country('csl');
    const m = new Map<string, string | null>();
    const part = new Map<string, UsPart>();
    const meta = new Map<string, { programme: string; type: Target }>();
    for (const r of raw.json<{ results?: (CslRecord & { id?: string; entity_number?: string | number })[] }>('csl', 'consolidated.json').results ?? []) {
      const sdn = SDN.test(r.source ?? '');
      if (!sdn && !ENTITY_LIST.test(r.source ?? '')) continue;
      const id = String(r.id ?? r.entity_number ?? '');
      if (!id) continue;
      m.set(id, at(r.addresses?.find((a) => a?.country)?.country) ?? at(r.nationalities?.[0]) ?? at(r.citizenships?.[0]));
      part.set(id, sdn ? 'sdn' : 'entity');
      meta.set(id, { programme: programmeKey('US', r.programs?.[0] ?? '', !sdn), type: typeOf(r.type) });
    }
    out.US = m;
    out.usPart = part;
    (out.meta ??= {}).US = meta;
  }
  if (raw.has('eu-sanctions', 'sanctions.csv')) {
    const at = country('eu-sanctions');
    const g = groups(csvRecords(raw.text('eu-sanctions', 'sanctions.csv')), 'Entity_LogicalId');
    out.EU = new Map(g.map((x) => [x[0].Entity_LogicalId, at(first(x, 'Address_CountryIso2Code')) ?? at(first(x, 'Citizenship_CountryIso2Code'))]));
    (out.meta ??= {}).EU = new Map(g.map((x) => [x[0].Entity_LogicalId, { programme: programmeKey('EU', first(x, 'Entity_Regulation_Programme')), type: typeOf(first(x, 'Entity_SubjectType_ClassificationCode')) }]));
  }
  if (raw.has('uk-sanctions', 'sanctions.csv')) {
    const at = country('uk-sanctions');
    const firstOf = (v: string) => v.split(/[;|]|\s{2,}/)[0]?.trim() ?? '';
    const g = groups(csvRecords(raw.text('uk-sanctions', 'sanctions.csv')), 'Unique ID');
    out.UK = new Map(g.map((x) => [x[0]['Unique ID'], at(first(x, 'Address Country')) ?? at(firstOf(first(x, 'Nationality(/ies)')))]));
    (out.meta ??= {}).UK = new Map(g.map((x) => [x[0]['Unique ID'], { programme: programmeKey('UK', first(x, 'Regime Name')), type: typeOf(first(x, 'Designation Type')) }]));
  }
  return out;
}

export interface ListChange { list: List; added: string[]; removed: string[]; places: (string | null)[]; /** The added entries' programme groups and types, one each, in `added`'s order (absent without the copy's fields). */ programmes?: string[]; types?: Target[]; parts?: Record<UsPart, { added: string[]; removed: string[] }> }

/** Entries in `after` and not `before` (added) and the other way round (removed), per list both copies have. The US
 *  list also gives them per US list (`parts`): an added entry by the list it is on now, a removed one by the list it
 *  was on. */
export function changes(before: Entries, after: Entries): ListChange[] {
  return LISTS.filter((l) => before[l] && after[l]).map((list) => {
    const [b, a] = [before[list]!, after[list]!];
    const added = [...a.keys()].filter((k) => !b.has(k));
    const removed = [...b.keys()].filter((k) => !a.has(k));
    const out: ListChange = { list, added, removed, places: added.map((k) => a.get(k) ?? null) };
    const meta = after.meta?.[list];
    if (meta && added.every((k) => meta.has(k))) { out.programmes = added.map((k) => meta.get(k)!.programme); out.types = added.map((k) => meta.get(k)!.type); }
    if (list === 'US' && before.usPart && after.usPart) {
      const of = (ids: string[], m: Map<string, UsPart>, p: UsPart) => ids.filter((k) => m.get(k) === p);
      out.parts = {
        sdn: { added: of(added, after.usPart, 'sdn'), removed: of(removed, before.usPart, 'sdn') },
        entity: { added: of(added, after.usPart, 'entity'), removed: of(removed, before.usPart, 'entity') },
      };
    }
    return out;
  });
}
