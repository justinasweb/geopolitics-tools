# Territory and code table

The table behind the territories policy (`06-territories-policy.md` in the project docs, decision D8): every place
the site can show, its names and codes, how each source's codes map to it, and the notes that go next to a source's
figures. It lives in `src/data/places/` as three CSV files, so it can be edited in a spreadsheet, and is read by
`src/lib/places.ts`.

## places.csv

One row per place: 249 ISO 3166-1 entries, Kosovo and 8 former states.

| Column | What |
|---|---|
| `id` | Internal id, never shown. The ISO 3166-1 alpha-3 code; for a former state its withdrawn ISO 3166-3 code (SUN, YUG, CSK, SCG, DDR, YMD); otherwise an X code of ours (XKX Kosovo, as the World Bank and EU use it; XWG West Germany; XSD Sudan before 2011) |
| `iso2`, `iso3`, `m49` | Codes. M49 is the ISO numeric code for current countries |
| `kind` | `country` (193 UN members, the Holy See, Palestine, Taiwan, Kosovo), `territory` (with its `parent`), `historical`, `other` (Antarctica). It sorts places; it says nothing about recognition |
| `name`, `short` | Display name, and a shorter one for tight spaces. ISO short names in their everyday form, as the policy sets out: "Russia", "Türkiye", "Taiwan", "Palestine" |
| `slug` | URL slug from the English name (`/countries/united-states`) |
| `iso_name` | The ISO 3166 short name, shown in source lines where it differs |
| `status` | Neutral status line for profile kickers ("Special administrative region of China") |
| `start`, `end`, `split_into` | Dates a place existed, and what a former state split into or joined |

Codes and ISO names come from ISO 3166-1 and 3166-3 (Debian iso-codes 4.16). Everyday names come from Unicode CLDR,
with "&" written out and the policy's decisions applied. Edit the CSV directly; nothing regenerates it.

## codes.csv

Source codes that are not plain ISO or M49 codes, or that map differently: OWID_KOS, the IMF's UVK and GADM's XKO for
Kosovo; UN Comtrade's "Other Asia, not elsewhere specified" (490) for Taiwan, and its country codes that include
territories; FAOSTAT's "China" (159), which adds the mainland, Hong Kong, Macao and Taiwan and is skipped; and name
variants for sources that use names (USGS, UK sanctions, the Treasury); and CelesTrak's owner codes (system `code`),
where CIS is the Soviet Union until 26 December 1991 and Russia after, and international owners (ESA, Intelsat) have
no place. A row with no `place` is an aggregate that is
skipped on purpose. `source` is a source id, or `*` for all sources. `start` and `end` limit a row to a period, so a
code can map to a former state before a split.

## notes.csv

The notes shown next to a figure when a source's unit differs from the map shape ("Unless noted otherwise, this
source's figures for China exclude Hong Kong, Macao and Taiwan"), and the short notes for disputed places. `checked` stays `no` until the fact is checked
against a cited source; only checked notes go into Methodology's facts.

A note on an area inside a place's map shape names it in `area`, and is shown as "Area: note": Crimea on Russia's
shape, the Moroccan-administered part of Western Sahara on Morocco's, Northern Cyprus and Somaliland on the shapes
that carry Cyprus's and Somalia's figures, Abkhazia and South Ossetia on Georgia's, Transnistria on Moldova's. The
map's tooltip and panel show a place's `*` notes; a country page shows the notes for the sources it uses. The Siachen
Glacier shape (`KAS`) maps to no place and has no note yet (open-questions.md).

A measure with `notesBeside` (src/data/indicators.ts) also shows its source's notes beside the figure: numbered in
its indicator ranking and in the country page's all-figures table. UCDP's notes on Israel and Palestine work this
way, and the conflict map shows them in place of the `*` notes. UCDP records events in Gaza and the West Bank under
Israel (Gleditsch–Ward 666); the adapter (src/adapters/ucdp.ts) counts Israel's events whose `adm_1` is "Gaza Strip" or
"West Bank" under Palestine, so Israel and Palestine together equal UCDP's figure for Israel (2025: 38 + 14,525 =
14,563). Only Israel's: Mozambique's Gaza province stays in Mozambique. Israel's events with no `adm_1` stay with Israel.
UCDP's measure gives every place with a UCDP code 0 in a full year without events; a place without one is "Not covered
by UCDP". The codes include Gleditsch–Ward's microstates list (Grenada 55 to Samoa 990; read 1 Dec 2026 from the
`gwstates` data of the `states` R package, since ksgleditsch.com's certificate had expired), so 196 places are covered:
177 states, 18 microstates and Palestine. Vatican City is on neither list. A 0 is not ranked (`zeroUnranked`): rankings
count the places with at least one death and list the zeros after them as "No deaths recorded".

## Matching in adapters

```ts
const m = new Matcher('worldbank', 'iso3');   // or 'iso2', 'm49', 'name', or 'code' for a source's own codes
const id = m.match(row.countryiso3code, row.date);   // null for aggregates and unknown codes
console.log(m.report());   // "worldbank: 2 unmatched iso3 code(s): WLD (26), EAS (26)"
```

A source's own rows are tried first, then the `*` rows, then the places table. Names are compared without case,
accents, punctuation, a leading "the", "&" or "St." for Saint. Every adapter prints its report in the build, so a new
code from a source shows up instead of silently dropping a country. All 160 USGS country names in the prototype's map
match without extra rows.

## Points to countries

`src/lib/geo.ts` places a point in a country for sources that give coordinates and no country (USGS earthquakes,
cable landing stations). It uses Natural Earth's 1:50m admin-0 shapes, v5.1.2 (`src/data/geo/ne_50m_admin0.json`,
public domain, properties trimmed and coordinates rounded to 0.001°), the default de facto map the policy names.
Natural Earth's own codes go through `codes.csv` (source `naturalearth`): Somaliland and Northern Cyprus have their
own shapes but their points go to Somalia and Cyprus, as sources report them, and the Siachen Glacier to no country.
`countryNear` also takes the nearest coast within 25 km, for stations a coarse coastline leaves at sea; an OSM
address on the station wins over both, which islands too small for the map (Matsu) need.
