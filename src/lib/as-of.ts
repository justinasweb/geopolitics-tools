// A figure counted on one day rather than over a finished year: the latest year of CelesTrak's satellites in orbit
// counts what was in orbit on the date of the catalogue's newest entry (its latest launch date, `asOf` in
// src/adapters/celestrak.ts). Such a figure is "as of {date}", never "at the end of {year}". Other snapshot measures
// (Epoch AI's computing power, UNHCR's refugees hosted) end at a finished year, so they keep their year.
import { refreshed } from './data.ts';
import { formatDate } from './format.ts';
import { spaceAsOf } from './space.ts';

/** The sanctions measures' lists, with the source each is fetched from and the name the page gives it. A sanctions figure is
 *  the lists as they stood on their fetch days, not a count of designations made in a year. */
const SANCTION_LISTS: Record<string, { source: string; name: string }[]> = {
  sanctions: [{ source: 'csl', name: 'US' }, { source: 'eu-sanctions', name: 'EU' }, { source: 'uk-sanctions', name: 'UK' }],
  sanctionsus: [{ source: 'csl', name: 'US' }],
  sanctionseu: [{ source: 'eu-sanctions', name: 'EU' }],
  sanctionsuk: [{ source: 'uk-sanctions', name: 'UK' }],
};

/** The days the lists a sanctions measure adds up were fetched: "10 Dec 2026", or, where they differ, "10 Dec 2026 (US, UK)
 *  and 11 Dec 2026 (EU)". Null for other measures and where no fetch date is known. */
export function sanctionsDates(indId: string): string | null {
  const lists = SANCTION_LISTS[indId];
  if (!lists) return null;
  const byDay = new Map<string, string[]>();
  for (const l of lists) {
    const d = refreshed(l.source);
    if (d) byDay.set(d.slice(0, 10), [...(byDay.get(d.slice(0, 10)) ?? []), l.name]);
  }
  const days = [...byDay].sort((a, b) => a[0].localeCompare(b[0]));
  if (!days.length) return null;
  return days.length === 1 ? formatDate(days[0][0]) : days.map(([d, names]) => `${formatDate(d)} (${names.join(', ')})`).join(' and ');
}

/** The day a measure's figure for the year was counted ("7 Nov 2026"), when that year is still running (sanctions: the days
 *  its lists were fetched, whatever the year); else null. The Entity
 *  List is a list as it stands on the day the Consolidated Screening List was fetched, so its figure is dated by that fetch. */
export function asOfDate(indId: string, year: number): string | null {
  if (indId === 'entitylist') {
    const d = refreshed('csl');
    return d && Number(d.slice(0, 4)) === year ? formatDate(d.slice(0, 10)) : null;
  }
  if (indId in SANCTION_LISTS) return sanctionsDates(indId);
  if (indId !== 'satellites') return null;
  const d = spaceAsOf();
  return d && Number(d.slice(0, 4)) === year ? formatDate(d) : null;
}

/** The year as a figure's caption says it: "as of 7 Nov 2026" for a running year, else the year. */
export const yearOrAsOf = (indId: string, year: number) => {
  const d = asOfDate(indId, year);
  return d ? `as of ${d}` : String(year);
};
