// Places whose figure for an indicator is known to be wrong at the source, and not yet corrected (docs/open-questions.md,
// "Known source errors"). The figure stays in its table row, with the note; the place is left out of the "highest" and
// "lowest" sentences and the top-three lines. A place comes off the list when the source corrects it or an operator's
// own report (src/data/operator-reports.csv) can be cited with its date.
export interface KnownError {
  /** Registry indicator ids. */
  indicators: string[];
  /** Internal place id. */
  place: string;
  /** The note beside the figure. */
  note: string;
  /** When the error was last checked. */
  checked: string;
}

const ELECTRICITY = ['power', 'lowcarbon', 'windsolar', 'coalpower', 'gaspower', 'nuclearpower'];

export const KNOWN_SOURCE_ERRORS: KnownError[] = [
  // Ember's 2024 row for Lesotho: 0.056 TWh, all solar, hydropower explicitly 0 (so "100% wind and solar"), though the
  // Muela hydropower station (72 MW, operated by the Lesotho Highlands Development Authority) is the country's main
  // source. No dated operator figure for 2024 has been found to cite.
  { indicators: ELECTRICITY, place: 'LSO', note: 'Ember’s figure leaves out hydropower; under check', checked: '2026-12-06' },
];

export const knownError = (indicator: string, place: string): KnownError | undefined =>
  KNOWN_SOURCE_ERRORS.find((k) => k.place === place && k.indicators.includes(indicator));
