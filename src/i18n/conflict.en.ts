// English words for the conflict view (src/lib/conflict.ts, src/templates/ConflictView.astro). Same rules as
// pages.en.ts: plain verbs, no adjectives that judge, figures passed in already formatted.
import type { Violence } from '../adapters/ucdp.ts';
import { todaysMembers } from './members.en.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** A month from its number (year × 12 + month − 1): "Mar 2026", or "March 2026" with `long`. */
export const monthText = (n: number, long = false) => `${(long ? LONG : MONTHS)[n % 12]} ${Math.floor(n / 12)}`;

/**
 * The months a figure adds up (from, to: month numbers), as a label: "Jan 2023", "Jan–Feb 2023", "Nov 2025–Oct 2026".
 * The window is 12 months, or fewer at the start of the data, so it is never called "12 months" unless it is.
 */
export const periodLabel = (from: number, to: number) => (from === to ? monthText(to)
  : Math.floor(from / 12) === Math.floor(to / 12) ? `${MONTHS[from % 12]}–${monthText(to)}` : `${monthText(from)}–${monthText(to)}`);
/** The same months in a sentence: "in January 2023", "from January to February 2023", "from November 2025 to October 2026". */
export const periodPhrase = (from: number, to: number) => (from === to ? `in ${monthText(to, true)}`
  : `from ${Math.floor(from / 12) === Math.floor(to / 12) ? LONG[from % 12] : monthText(from, true)} to ${monthText(to, true)}`);

export const CONFLICT_TEXT = {
  section: 'Conflict',
  title: 'Conflict deaths',
  sub: 'organised violence by month',
  monthLabel: 'Month',
  preliminary: 'Preliminary',
  kind: { 1: 'State-based conflict', 2: 'Non-state conflict', 3: 'One-sided violence' } as Record<Violence, string>,
  kindShort: { 1: 'State-based', 2: 'Non-state', 3: 'One-sided' } as Record<Violence, string>,
  kindNote: {
    1: 'At least one side is a government.',
    2: 'Armed groups fighting each other, no government involved.',
    3: 'A government or an armed group killing civilians.',
  } as Record<Violence, string>,
  mark: (k: Violence) => `${CONFLICT_TEXT.kindShort[k]} (size: deaths in the month)`,
  legend: (period: string) => `Deaths in organised violence, ${period}`,
  /** Classes that share no edge: 25 is UCDP's threshold for an armed conflict, 1,000 for a war. */
  ticks: ['1–24', '25–999', '1,000–9,999', '10,000–49,999', '50,000+'],
  /** The legend's first line: what the shading adds up and what the marks show. */
  legendKey: (period: string, month: string) => `Shading: deaths over ${period}. Symbols: events within about 100 km, in ${month}.`,
  /** Beside the unshaded key. */
  noDeathNote: 'Violence may have occurred without a recorded death.',
  deaths: (v: string) => `${v} deaths`,
  deathsOne: (n: number, v: string) => (n === 1 ? '1 death' : `${v} deaths`),
  /**
   * A month from UCDP's Candidate release says it is preliminary in the sentence itself, as its tag does. `window` is the
   * months the second count adds up, in a sentence (periodPhrase); left out when it is the month itself, so a one-month
   * window is said once.
   */
  lede: (p: { month: string; deaths: string; deaths12: string; window?: string; top?: string; topDeaths?: string; preliminary?: boolean }) =>
    `${p.preliminary ? `UCDP’s preliminary count: ${p.deaths} deaths in organised violence in ${p.month}` : `UCDP recorded ${p.deaths} deaths in organised violence in ${p.month}`}${p.window ? `, and ${p.deaths12} ${p.window}` : ''}`
    + `${p.top ? `; the most in ${p.top} (${p.topDeaths})` : ''}.`,
  monthKey: (month: string) => `Deaths in ${month}`,
  /** The window's figure in the panel, the tooltip and the share image (periodLabel, periodPhrase). */
  key12: (period: string) => `Deaths, ${period}`,
  measure: (phrase: string) => phrase,
  /** The month against the one before, both counts first: "11,687 in February 2023, against 25,430 in January (54% fewer)". */
  change: (v: string, month: string, prev: string, prevMonth: string, pct: string | null, more: boolean) =>
    `${v} in ${month}, against ${prev} in ${prevMonth}${pct === null ? ' (about the same)' : ` (${pct} ${more ? 'more' : 'fewer'})`}`,
  byKind: (parts: string[]) => `By kind: ${parts.join(', ')}.`,
  kindPart: (kind: string, v: string) => `${kind.toLowerCase()} ${v}`,
  most: (period: string) => `Most deaths, ${period}`,
  deadliest: (period: string) => `Deadliest conflicts, ${period}`,
  civilians: (share: string, phrase: string) => `Of all deaths recorded ${phrase}, ${share} were identified as civilians.`,
  countries: (n: number, phrase: string) => `${n} countries had at least one death in organised violence ${phrase}.`,
  summary: 'Summary',
  all: 'Every country with deaths',
  /** Above the tables, which stay on the latest month, when the map shows another (headings carry their months). */
  tablesShow: (period: string, month: string) => `These tables show ${period}; the map shows ${month}.`,
  headed: (heading: string, period: string) => `${heading}, ${period}`,
  tableLabel: 'Deaths in organised violence by country',
  caption: (phrase: string, prev: string) => `Deaths ${phrase}, UCDP best estimates, with civilian deaths, events and the deaths for ${prev}.`,
  country: 'Country',
  civCol: 'Civilians',
  civShare: 'Civilian share',
  eventsCol: 'Events',
  changeCol: 'Change',
  conflicts: 'Deadliest conflicts',
  conflictsCaption: (phrase: string) => `Conflicts by deaths ${phrase}, as UCDP names them, with the countries where the deaths were recorded.`,
  conflict: 'Conflict',
  where: 'Where',
  kindCol: 'Kind',
  byMonth: 'Deaths by month',
  byMonthCaption: 'Deaths in organised violence each month, by kind, UCDP best estimates. Preliminary months come from UCDP’s monthly Candidate release and may be revised.',
  monthCol: 'Month',
  totalCol: 'Total',
  related: 'Related',
  /** A country page's row for the measure, which counts calendar years, and its link to the map by month. */
  annualRow: (year: number | string) => `Deaths in organised violence, ${year}`,
  byMonthLink: 'By month on the conflict map',
  countryPage: 'Country page',
  indicator: 'Deaths by country and year',
  refugees: 'Refugees and displaced people',
  blocLine: (bloc: string, v: string, phrase: string) => `${todaysMembers(bloc, { start: true })}: ${v} deaths ${phrase}.`,
  blocNone: (bloc: string, phrase: string) => `No deaths recorded in ${todaysMembers(bloc)} ${phrase}.`,
  noneIn: (phrase: string) => `No deaths recorded ${phrase}`,
  movedMonth: 'That month is not in the data; showing the nearest one.',
  /** The panel's trend: one point per month, each the window to that month; only full 12-month windows are drawn. */
  trend: 'Deaths over the 12 months to each month',
  trendCaption: '{first} for {from}, {last} for {to}.',
  andMore: (n: number) => `and ${n} more`,
  panelMain: (period: string) => `Main conflicts, ${period}`,
  panelMainCaption: (phrase: string) => `Deaths in the country ${phrase}, by conflict.`,
  tip: (conflict: string, deaths: string, events: number) => `${conflict}: ${deaths} in ${events === 1 ? '1 event' : `${events} events`}`,
  caveat: 'UCDP counts deaths in events where organised armed violence killed at least one person: fighting involving a government, fighting between armed groups, and attacks on civilians. Figures are UCDP’s best estimates; it also gives low and high ones. Deaths are counted in the country where the event took place. Events are counted in the month they started; some event dates are approximate. Each mark adds up the events within about 100 km in the month.',
  /** Under the conflicts table, where a name in it has one of UCDP's XXX actor codes ("XXX475"), kept as UCDP gives it. */
  xxxNote: 'UCDP uses XXX codes where it could not reliably identify an actor.',
  candidateNote: (from: string) => `Months from ${from} come from UCDP’s monthly Candidate release, which is checked less fully and may be revised; they are marked Preliminary.`,
  description: (month: string) => `Deaths in organised violence by country and month, to ${month}: state-based and non-state conflict and one-sided violence, on a map. Source: UCDP.`,
  source: 'UCDP Georeferenced Event Dataset',
  /** The source by release: "UCDP GED 26.1; UCDP Candidate 26.0.10 (preliminary)". */
  sourceOf: (r: { yearly?: string; candidate?: string } | null) => (r?.yearly || r?.candidate
    ? [r.yearly && `UCDP GED ${r.yearly}`, r.candidate && `UCDP Candidate ${r.candidate} (preliminary)`].filter(Boolean).join('; ')
    : 'UCDP Georeferenced Event Dataset'),
  fetched: 'Fetched',
  /** Where a window adds Candidate months to final ones: beside the legend and the tables' period, and on the slider. */
  includesPrelim: (month: string) => `Includes preliminary figures from ${month}.`,
  prelimFrom: (month: string) => `Preliminary from ${month}`,
};
