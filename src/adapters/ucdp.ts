// UCDP Georeferenced Event Dataset (ucdp/gedevents_<version>.json, from pipeline/sources/ucdp.ts; the prototype's
// samples have the same names and format). A version like 26.1 is the yearly release; one like 26.0.8 a monthly
// Candidate release, newer but open to revision, whose months are marked preliminary. Only the newest yearly release
// is used (each one covers every year before its own, so two side by side would count events twice), with the
// Candidate months after it; where two Candidate releases list the same event, the newer one wins.
//
// type_of_violence: 1 state-based (at least one side is a government), 2 non-state (neither is), 3 one-sided (an
// armed group or a government against civilians). UCDP numbers countries by Gleditsch–Ward code (codes.csv, source
// ucdp); events in Gaza and the West Bank carry Israel's number (666) and are moved to Palestine by their adm_1 ("Gaza
// Strip", "West Bank"). Only Israel's: Mozambique has a Gaza province, whose events stay in Mozambique.
import { type Raw, type Series, matcher, num } from './core.ts';
import { CODES } from '../lib/places.ts';

type Row = Record<string, string | number | null>;
interface File { Result?: Row[] }

export type Violence = 1 | 2 | 3;
export interface ConflictEvent {
  id: number;
  /** YYYY-MM-DD, the day it started. */
  date: string;
  month: string;
  type: Violence;
  conflict: string;
  conflictId: number;
  lat: number;
  lon: number;
  /** Internal place id, or null when the country is not matched. */
  place: string | null;
  adm1: string;
  /** UCDP's best estimate of deaths, and its low and high estimates. */
  deaths: number;
  low: number;
  high: number;
  civilians: number;
  /** From a Candidate release: preliminary. */
  candidate: boolean;
}

const ISRAEL = '666';
const PALESTINE = /^(gaza strip|west bank)\b/i;
const versionOf = (name: string) => /^gedevents_(\d+)\.(\d+)(?:\.(\d+))?\.json$/.exec(name);
/** Sorts releases oldest first: 25.1 < 25.0.12 < 26.1 < 26.0.1. Yearly releases cover the years before their own. */
const order = (name: string) => {
  const m = versionOf(name)!;
  return Number(m[1]) * 1000 + (m[3] === undefined ? 0 : 1 + Number(m[3]));
};

export function parseGed(files: { name: string; json: File }[]): ConflictEvent[] {
  const m = matcher('ucdp', 'code');
  const yearly: ConflictEvent[] = [];
  const candidate = new Map<number, ConflictEvent>();
  const isCandidateFile = (name: string) => versionOf(name)?.[3] !== undefined;
  const newestYearly = files.filter((f) => !isCandidateFile(f.name)).sort((a, b) => order(a.name) - order(b.name)).at(-1);
  for (const f of [...files].sort((a, b) => order(a.name) - order(b.name))) {
    const isCandidate = isCandidateFile(f.name);
    if (!isCandidate && f !== newestYearly) continue;
    for (const r of f.json.Result ?? []) {
      const date = String(r.date_start ?? '').slice(0, 10);
      const lat = num(r.latitude);
      const lon = num(r.longitude);
      const type = Number(r.type_of_violence);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || lat === null || lon === null || ![1, 2, 3].includes(type)) continue;
      const adm1 = String(r.adm_1 ?? '');
      const e: ConflictEvent = {
        id: Number(r.id), date, month: date.slice(0, 7), type: type as Violence,
        conflict: String(r.conflict_name ?? ''), conflictId: Number(r.conflict_new_id) || 0, lat, lon,
        place: String(r.country_id) === ISRAEL && PALESTINE.test(adm1) ? 'PSE' : m.match(String(r.country_id ?? '')), adm1,
        deaths: num(r.best) ?? 0, low: num(r.low) ?? 0, high: num(r.high) ?? 0, civilians: num(r.deaths_civilians) ?? 0, candidate: isCandidate,
      };
      if (isCandidate) candidate.set(e.id, e);
      else yearly.push(e);
    }
  }
  // A month the yearly release covers is taken from it alone.
  const covered = yearly.reduce((mx, e) => (e.month > mx ? e.month : mx), '');
  const out = [...yearly, ...[...candidate.values()].filter((e) => e.month > covered)];
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id));
}

/** The releases the events come from, by file name: the newest yearly one ("26.1") and the newest Candidate one after it
 *  ("26.0.10"), whose months follow the yearly release's (parseGed). */
export function releasesOf(names: string[]): { yearly?: string; candidate?: string } {
  const sorted = names.filter((n) => versionOf(n)).sort((a, b) => order(a) - order(b));
  const version = (n?: string) => (n ? n.replace(/^gedevents_|\.json$/g, '') : undefined);
  const yearly = sorted.filter((n) => versionOf(n)![3] === undefined).at(-1);
  const candidate = sorted.filter((n) => versionOf(n)![3] !== undefined && (!yearly || order(n) > order(yearly))).at(-1);
  return { yearly: version(yearly), candidate: version(candidate) };
}

export const gedReleases = (raw: Raw) => releasesOf(raw.list('ucdp'));

/** Each snapshot's events, parsed once: the GED runs to tens of megabytes, and the view and the measure both read it. */
const parsed = new WeakMap<Raw, ConflictEvent[]>();
export function ged(raw: Raw): ConflictEvent[] {
  const done = parsed.get(raw);
  if (done) return done;
  const names = raw.list('ucdp').filter((n) => versionOf(n));
  if (!names.length) throw new Error('ucdp/ is not in the snapshot');
  const out = parseGed(names.map((name) => ({ name, json: raw.json<File>('ucdp', name) })));
  parsed.set(raw, out);
  return out;
}

/**
 * The places UCDP covers: every place with a Gleditsch–Ward number (codes.csv, source ucdp), and Palestine, whose
 * events UCDP records under Israel and this site counts under Palestine. UCDP's country-year file lists each of them
 * every year, with 0 where it recorded no event; a place outside the list has no figure, "Not covered by UCDP".
 */
export const ucdpPlaces = (): string[] => [...new Set([...CODES.filter((r) => r.source === 'ucdp' && r.system === 'code' && r.place).map((r) => r.place), 'PSE'])].sort();

/** The last full calendar year in the events (December included): a year in progress never reads as a fall. */
const lastFullYear = (all: ConflictEvent[]) => {
  const last = all.at(-1)!.month;
  return last.endsWith('-12') ? Number(last.slice(0, 4)) : Number(last.slice(0, 4)) - 1;
};

/**
 * Deaths by country and calendar year, for the registry measure: full years only, from the first year in the data.
 * Every place UCDP covers (`covered`) has a figure for each of those years, 0 where UCDP recorded no event, as in
 * UCDP's own country-year file: zero is a figure, not a gap.
 */
export function deathsByYear(all: ConflictEvent[], covered: string[] = ucdpPlaces()): Series {
  const out: Series = {};
  if (!all.length) return out;
  const first = Number(all[0].date.slice(0, 4));
  const lastFull = lastFullYear(all);
  for (const id of covered) for (let y = first; y <= lastFull; y++) (out[id] ??= {})[y] = 0;
  for (const e of all) {
    const y = Number(e.date.slice(0, 4));
    if (!e.place || y > lastFull) continue;
    (out[e.place] ??= {})[y] = (out[e.place][y] ?? 0) + e.deaths;
  }
  return out;
}

/** Whether the measure's latest full year comes from a Candidate release (preliminary) rather than the yearly GED. */
export function latestYearPreliminary(all: ConflictEvent[]): boolean {
  if (!all.length) return false;
  const y = String(lastFullYear(all));
  return all.some((e) => e.candidate && e.date.startsWith(y));
}
