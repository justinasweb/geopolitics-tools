// The shape of a map layer file (/map/<layer>.json), written at build time by ./layers.ts and read by the map
// engine in the browser (src/scripts/map/). A layer is data, not code: the same file serves its map view page and
// the Atlas (spec, "Atlas" under Views), so a layer is defined once.
//
// Everything a reader sees is already formatted and worded in the page's language at build time; the engine only
// places it. Coordinates are map coordinates (Equal Earth drawn through Web Mercator, ./projection.ts).

import type { Format } from '../../data/indicators.ts';

export type Status = 'estimate' | 'projection' | 'preliminary' | 'partial' | 'ended';

/**
 * One place's entry for a year: [class, value, detail, status, rank].
 * Class: 1–5 on a sequential scale, 1–7 on a diverging one; 0 withheld by the source; -1 not yet reported; -2 the
 * layer's `hatch` class (a named class drawn as a pattern).
 * Value is the figure the map shades by ("32%"), detail the absolute figure ("92,000 t"); rank is among places listed.
 */
export type Entry = [cls: number, value: string, detail: string, status: Status | 0, rank: number];

export interface LayerYear {
  /** The year, or for a layer over periods (axis "days") the period's length in days. */
  year: number;
  /** What the panel, tooltip and kicker say instead of the year ("Last 30 days"). */
  label?: string;
  /** The year's own tag on the slider: the source marks it estimated or preliminary. */
  status?: Status;
  legend: string;
  /** By internal place id. A place left out has no figure for the year ("No production listed"). */
  v: Record<string, Entry>;
  /** Places with a figure, in rank order: what N and P step through. */
  order: string[];
  /** Panel line for each bloc this year ("BRICS members mined 35%…"). */
  blocs: Record<string, string>;
  /** Names that differ in this year, by place id: a former state shown on its successor's shape (Russia's figures
   *  before 1992 are the Soviet Union's). The figures stay with the shape; only the name changes. */
  names?: Record<string, string>;
  /** Blocks for a selected place that change with the year (a period's alerts). */
  more?: Record<string, PanelBlock[]>;
  /** Words for this year in place of the layer's, where they name a period that changes with the step (conflict: the
   *  months a figure adds up, shorter at the start of the data): what the figure measures, its label, the words for a
   *  place without one. */
  text?: Partial<Pick<LayerFile['text'], 'measure' | 'shareLabel' | 'none'>>;
  /** The legend's words for unshaded places this year, in place of the layer's `missing.none`. */
  missing?: string;
  /** A line under the legend's title for this year (conflict: "Includes preliminary figures from January 2026."). */
  legendNote?: string;
  /** A line above the legend's title for this year: what the shading and the marks show (conflict). */
  legendLead?: string;
  /** The period a figure adds up, where longer than the step (conflict: "Nov 2025–Oct 2026"): the trend's caption
   *  names it for its first and last points. */
  period?: string;
  /** Notes for this year only, by place id, after the layer's own notes (a grid operator's figure beside Ember's). */
  notes?: Record<string, string>;
  /** What each figure comes from, by place id, under its value in the tooltip (food crises: "Oct 2026 – Jan 2027
   *  projection"). */
  periods?: Record<string, string>;
  /** The tooltip's own words for a place's figure where they differ from the panel's (food crises): its detail, its
   *  tags (keys of the file's `tags`, separated by spaces: Part of country, Period ended, "area-…") and its notes, in
   *  place of the layer's and the year's. */
  tip?: Record<string, { d?: string; t?: string; n?: string }>;
}

/** A short block in a selected place's panel: a label, optional caption, rows of name and value, a source line. */
export interface PanelBlock {
  label: string;
  caption?: string;
  rows: { name: string; value: string; href?: string; note?: string;
    /** A key for the value, as the map draws it: a colour (CSS), drawn solid or, with `hatch`, as the hatch pattern. */
    swatch?: { color: string; hatch?: boolean } }[];
  /** Each row as one full-width item (name, then value with its swatch, then the note), for rows whose names are
   *  sentences (an arrangement and who it is with) rather than short labels beside figures. */
  stack?: boolean;
  /** A line under the rows ("and 12 more"). */
  more?: string;
  source?: string;
}

/** `m`, as on a point: the years (by bit of their index) the arc shows in; 0 or none for every year. */
export interface Arc { p: [number, number][]; w: number; tip: string; m?: number }
export interface Line { p: [number, number][][]; tip: string }
/** A point; `m` is a bit mask of the year indices it shows in (bit i for data[i]), 0 or none for all; `i` the one index it shows in, for layers with more steps than a mask can hold (conflict months). */
export interface Point { at: [number, number]; r?: number; tip: string; m?: number; i?: number;
  /** The mark's own shape, in place of the overlay's (a chokepoint's status diamond, src/scripts/map/legend.ts). */
  s?: 'cp-disrupted' | 'cp-below' | 'cp-normal' | 'cp-above' | 'cp-unknown';
  /** Its page: a click on the mark opens it. */
  href?: string }
/**
 * Marks drawn over the shading. `label` names the marks without a year; `year` is set when every mark is from one
 * year whatever the slider shows (a crop's largest flows, from the trade matrix's year). Marks with `m` or `i` belong
 * to their step of the layer instead.
 */
export type Overlay = { id: string; label: string; year?: number } & (
  | { kind: 'arcs'; dashed?: boolean; items: Arc[] }
  | { kind: 'lines'; dashed?: boolean; items: Line[] }
  | { kind: 'points'; symbol: 'dot' | 'hollow' | 'triangle' | 'diamond' | 'square'; items: Point[] });

export interface LayerFile {
  id: string;
  /** Each step is a total over this many years (arms: five): the figure "before" is the step that many back, not the one next to it. */
  span?: number;
  /** The layer's own name, as its view's title and kicker say it ("Lithium", "Wheat production"): the Atlas lists it. */
  name: string;
  scale: 'seq' | 'div';
  /** What the slider steps through: years (the default), periods in days (?days= in the URL), or months, numbered
   *  year × 12 + month − 1 so they run on without gaps (?month=2026-03 in the URL). */
  axis?: 'days' | 'months';
  years: number[];
  /** The year shown when the URL names none: the latest. */
  year: number;
  ticks: string[];
  /** Named classes in place of a scale (a bloc's members; joined, member, left): each a sequential class and its word. */
  /** Draw the named classes in the categorical colours (--cat-1…8) instead of the sequential ones: for classes with no
   *  order, so no shade reads as more or better (treaty status). */
  palette?: 'cat';
  /** A named class drawn as a dense hatch of another class's colour over a light tint of it (class -2 in the entries):
   *  the same kind of place, less certain (a host only FAS reports), so it reads as related, not as no data. */
  hatch?: { cls: number; label: string };
  /** What the world panel counts, where that is not one count per map class (a place in two arrangements counts in both). */
  tally?: { label: string; n: number }[];
  categories?: { cls: number; label: string }[];
  /** Diverging scales: what each end means. */
  ends?: [string, string];
  /** Figures that must not read as a ranking (documented cyber incidents): no rank, no ranking around the place, and
   *  the world panel's bars without numbers. */
  unranked?: boolean;
  /** A caveat every place's panel shows next to its figure, with or without one (documented incidents are not how
   *  often a country is targeted). */
  caveat?: string;
  /** Legend words for the shapes without a class. */
  /** `partial`: the legend's words for the lines over a figure from an analysis of part of a place (IPC). */
  missing: { none: string; withheld?: string; notyet?: string; partial?: string; /** Places the source covers with nothing delivered, shaded as the lowest band (SIPRI: "No identified deliveries"), apart from `none`. */ zero?: string };
  source: string;
  /** Words with {placeholders}, filled in by the engine. */
  text: {
    kicker: string;        // "Lithium · {year}"
    measure: string;       // "of world mine production"
    shareLabel: string;    // "Share of world mine production"
    none: string;          // "No production listed for {year}"
    withheld: string;      // "Withheld by source"
    withheldWhy: string;   // one sentence
    prev: string;          // "{year}: {detail} ({value})"
    rank: string;          // "{rank} of {of} listed"
    world: string; close: string; countryPage: string; inTable: string; hint: string; tapHint: string;
    /** The country page link's name with the place ({name}); a figure from another year ({label}, {year}). */
    countryPageOf?: string; inYear?: string;
    note: string; disputed: string; selected: string; cleared: string; members: string; removeBloc: string;
    movedYear: string; keys: string;
    /** The selected place's panel: fact labels, the trend's title ({from}, {to}) and caption ({first}, {from}, {last}, {to}), the ranking's title ({year}). */
    detailLabel?: string; rankLabel?: string; rankOf?: string; statusLabel?: string;
    trend?: string; trendCaption?: string; ranking?: string;
    /** The world panel's label over its bars ({year}), for an `unranked` layer, in place of the page's "Largest". */
    bars?: string;
  };
  /** Status tags as HTML (their glyph and word), and labels for the areas IPC analyses cover ("area-gaza-strip"). */
  tags: Record<Status, string> & Record<string, string>;
  /** Tags the tooltip says in plain words, by key (food crises: "Period ended", the area an analysis covers). */
  tagWords?: Record<string, string>;
  names: Record<string, string>;
  /** Country pages that exist. */
  hrefs: Record<string, string>;
  /** URL slugs of places, for ?country= */
  slugs: Record<string, string>;
  /** One-line notes for disputed places (territories policy, section 4). */
  notes: Record<string, string>;
  /** `heading`: the phone panel's heading while the bloc is outlined ("Today’s NATO members"). */
  blocs: Record<string, { name: string; members: string[]; heading?: string }>;
  data: LayerYear[];
  /**
   * Each place's figure as a number, one per entry of `data` (null where it has none): the panel's trend line and
   * its bars. Formatted in the browser with `format`.
   */
  /** Where a place's trend line in the panel does not join, by place: indexes into `data` whose figure does not compare
   *  with the one before (food crises: an analysis of another population, as the tables' "Coverage changed"). */
  breaks?: Record<string, number[]>;
  series?: Record<string, (number | null)[]>;
  /** The first index of `data` the panel's trend draws (conflict: the first full 12-month window). */
  trendFrom?: number;
  format?: Format;
  /** Blocks for a selected place that stay the same in every year (its other measures, its other minerals). */
  more?: Record<string, PanelBlock[]>;
  /** Show the year's blocks (LayerYear.more) before the ranking around the place, not after it (conflict: a country's
   *  main conflicts, which the desktop panel then shows without scrolling). */
  moreFirst?: boolean;
  overlays?: Overlay[];
  /** Where the map starts and its reset button returns, in map coordinates; the whole world when left out. */
  bounds?: [[number, number], [number, number]];
}
