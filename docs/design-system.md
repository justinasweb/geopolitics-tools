# Design system in code

The Atlas design system (Claude Design, batches 1–7) as Astro components. Phase 2 of the development plan.

## Where things are

| Path | What |
|---|---|
| `src/design/tokens.json` | The design tokens, exported from the design system. Edit here only |
| `scripts/tokens.ts` | Checks the tokens and writes `src/styles/tokens.css`: `node scripts/tokens.ts` |
| `src/styles/tokens.css` | Generated CSS variables (light on `:root`; dark values ready under `[data-theme="dark"]`, not switched on) |
| `src/styles/fonts.css` | Self-hosted Newsreader (with optical sizes) and Source Sans 3, Latin and Latin Extended, from the `@fontsource-variable` packages |
| `src/styles/atlas/*.css` | Component styles, one file per component family, ported from the design system's `bundle.css`. Each component imports its own file, so a page only loads the styles it uses |
| `src/components/` | The components (below) |
| `src/scripts/` | Their small browser scripts (plain TypeScript, no framework) |
| `src/layouts/Base.astro`, `Page.astro` | Document shell; site page with header, page container and footer |
| `src/data/nav.ts`, `src/i18n/en.ts` | Menu structure; all interface words (another language is another file) |
| `/dev/components` | Hidden page with every component in its states at desktop and in a 390px frame. noindex, not linked, disallowed in robots.txt |

## Checks

- **Tokens** (`tests/unit/tokens.test.ts`): names, every colour readable and its references resolving, the contrast pairs the
  design system promises in both themes (ink, muted text, accent and focus, links, control borders, buttons, status tags,
  tooltip, chart colours and bars), the sequential scale growing step by step, no text style under 12px, `tokens.css` up to
  date, and every `var(--…)` used in `src/` defined somewhere.
- **Sample tag**: the build fails if any page outside `/dev/` shows a Sample tag (`scripts/check-dist.mjs`).
- **Browser** (`tests/e2e/smoke.mjs`): `/dev/components` loads at 1440 and 390 px with no console errors, no sideways
  scroll and a noindex tag; screenshots are kept as CI artifacts.

## Components

Page frame: `Header`, `PhoneMenu`, `Footer`, `Lockup` + `LogoSprite`, `Breadcrumbs`, `PageToc`, `Icon`. Sources and status: `SourceLine`, `StatusTag` (also Sample), `Notice`. Data display:
`KeyFigure` (in a `.gt-kfrow`), `RankedBars`, `DataTable`, `ChartState`, buttons (`.gt-btn`, `.gt-btn--quiet`).
This week: `WeekChanges` (the "What changed" list and the "No new data" line), `CountRow` (not on the page now), `WeekCard` with `WeekCardBody` (alert list, paired bars, compact tables) and `RefBars`,
`LatestFeed`, `WeekSummary`, `WeekNav`, `WeekGlyph` (styles in `week.css`).
Filters: `SegmentedControl`, `Dropdown`, `CountrySearch`, `Chips`, `YearSlider`. Maps: `MapLegend`, `MapTooltip`,
`CountryPanel` + `PanelFacts`; the interactive map view's `MapControls` and `MapStage` (phase 4, see
[maps.md](maps.md)). Actions: `ShareRow`. Corrections: `CorrectionLink` and `CorrectionForm` (below).

Controls tell the page what changed with bubbling events: `gt-change` (segmented control, chips, year slider) and `gt-pick`
(country search). The header's search buttons and the `/` key send `gt-search`, which site search (phase 8) will answer; until then the homepage answers it by focusing its big search. The homepage's own parts (`gt-hero--c`, `gt-trail`, `gt-qcard`, `gt-topics`, `gt-qlist`, `gt-doss`, `gt-trust`) are in `src/styles/atlas/home.css`.

**Charts.** The SVG charts drawn on the server or in the page (`LineChart`, `Pyramid`, the map panel's trend line, the
supply-chain diagram) have no `viewBox` on their outer SVG: it is as wide as its column and a fixed height in pixels, so
chart text is always 12px (ticks) and 13px (labels), never scaled with the drawing. Text is placed in percent of the
width; lines, bands and bars sit in a nested SVG stretched over the plot (`preserveAspectRatio="none"`) with
`vector-effect: non-scaling-stroke`; the margins for value ticks and end labels are padding sized from the labels
(`src/lib/chart.ts`). `LineChart` picks year labels at least 48px apart and, under 440px of container, switches to a
sparser set and end labels cut to 12 characters. Explorer's charts are drawn at their measured width, so they are 1:1.

**Header.** Desktop: the top row has Countries, Indicators, This week and search; the topic row has the five hubs, a
divider and Tools (`NAV_TOP` and `NAV_TOOLS` in `src/data/nav.ts`). Every panel is a `.gt-mega`; Tools opens from its
button's right edge, and a hub panel that would run off the screen does the same. Tool pages pass `hub="tools"` to
`Page`, which marks Tools with `aria-current`. Under 1100px of container the search button says just "Search"; under
900px the topic row tightens so both rows stay on one line down to 760px. Links to pages that are not live are left
out, and Tools is left out when no tool is live. Phone (under 760px): the menu button opens `PhoneMenu` in a panel
under the bar, which never moves; the same button closes it. While it is open the rest of the page is `inert` and
does not scroll, Tab stays in the bar and the panel, Esc or a link closes it, and it closes if the header grows past
760px (`src/scripts/header.ts`).

**Correction form** (decision D10). The footer carries `CorrectionLink`, "Report a correction"; source lines do not.
Without JavaScript it is an email link to data@geopolitics.tools with the page in the subject. With it,
`src/scripts/correction.ts` opens `CorrectionForm`, a native modal `<dialog>` that the `Page` layout puts on every page
(centred on wide screens, a sheet from the bottom under 760px): what is wrong (required), the page (filled in from the
address, query string included, read-only) and an optional email. Focus moves to the first field and stays in the
dialog; Esc, Close or a click on the backdrop closes it and focus goes back to the link. The backdrop is the
`scrim-modal` token (ink at 55%, darker than the map sheets' `scrim`), so the dialog's surface stands 3.8:1 against the
dimmed page; `scripts/tokens.ts` checks it stays above 3:1. On dark paper no scrim can do that, so the dialog has a border there. Errors appear in words under
their field (with `aria-invalid`) or in an alert above the button; after sending, a confirmation points to
Corrections on the Sources page. The
form posts to the Worker (`worker/correction.ts`, see [deploy.md](deploy.md#correction-form)). Styles are in
`correction.css`: the design bundle's rules (its `.gt-corrsheet` preview rule is scoped to `.gt-corrbox`, the
/dev/components previews) plus the live dialog's placement, `.gt-input`, errors and the honeypot, which the bundle
did not have. Words: `src/i18n/correction.en.ts`.

## Not in this phase

Page-specific blocks from design batches 2–7 (homepage hero and sections, country page
blocks, Explorer, Dependencies, Supply chains, Bloc overlap, hubs, long-read pages, Atlas, share images) are built with
the pages that use them in phases 3–8, from the same `bundle.css`. The main menu lists every wave 1 view until phase 3's
route registry can hide views that are not live.
