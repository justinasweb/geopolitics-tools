# Open questions

Decisions put off for later. Each says what the question is, what the site does now, and the options seen so far.
Launch QA lists what is still to check before launch; Wave 2 holds what waits until after it; Decided, at the end,
keeps one line per closed question.

## Launch QA

### Withheld sources: what is left (raised 9 Nov 2026)

**The question.** IODA is withheld until its licence is cleared (`WITHHELD` in `src/data/licences.ts`,
[gate-review.md](gate-review.md)): no page shows its figures, and This week names its outages with links to IODA. WRI
Aqueduct and AidData were cleared on 9 Nov 2026, CelesTrak on 11 Nov and GDACS on 16 Nov (CC BY 4.0); they are live.

- **Asking the publishers.** Georgia Tech (IODA), for its reuse terms in writing.
- **About's facts file.** It now trails the code by two licences (Aqueduct, AidData). The text does not mention them,
  so it stays approved; the next redraft of About picks them up.

### Map canvas: dark band on narrow maps (raised 28 Oct 2026)

**The question.** On a narrow desktop map (the Atlas at 1024px, where the map column is about 420px wide) the MapLibre
canvas draws a dark band at the top left, under the borders line. It is the canvas itself, not a page element, and it
was there before the Atlas bar changes. Wider maps do not show it.

**What the site does now.** Nothing yet; the borders line sits over most of it.

**Options.** Look at the engine's bounds and minimum zoom for narrow maps (the world fitted into a column narrower than
it is tall), and whether the area beyond Web Mercator's latitude limit is drawn in the sea colour.

### Atlas: short source names and the Map views link (raised 28 Oct 2026)

**The question.** The Atlas design lists short source names under each layer ("EIA; UN Comtrade"), and its bar links
to "Map views". The layer files carry the full source line ("U.S. Energy Information Administration (EIA),
International…").

**What the site does now.** The list shows each layer file's own source line, cut to one line with an ellipsis. The
bar links to Countries and Explorer only.

**To do before launch.** Link "Map views" to the topic hubs, now that they are live. For the source names: add a
short name to each layer file (the source registry's `SOURCE_SHORT` where one exists), or keep the cut source line.

### Nuclear treaties and sharing links (raised 2 Nov 2026)

**The question.** The session that built the nuclear views could not reach fas.org, ourworldindata.org or
treaties.unoda.org, so some data and links need a human check.

**What the site does now.**
- **Treaties** (`src/data/nuclear-treaties.csv`): compiled from memory, not from UNODA. NPT status is straightforward
  (everyone a party except India, Israel, Pakistan and South Sudan; North Korea apart), but the TPNW list (76 parties,
  17 signed only) and most dates are unchecked. `/nuclear/treaties` stays hidden until someone checks the file against
  treaties.unoda.org/t/npt and /t/tpnw, fills in the dates and sets `TREATIES_CHECKED` in src/lib/nuclear.ts.
- **North Korea and the NPT**: shown as its own class, "Announced NPT withdrawal", with a note that UNODA still lists
  its 1985 accession. The alternative is to follow UNODA and show it as a party, with the note.
- **Sharing links**: replaced on 9 Nov 2026 with the statements themselves (Kremlin, 16 Jun 2023 and 6 Dec 2024; the
  United States–Japan joint statement, 7 Feb 2025), see [gate-review.md](gate-review.md).
- **The United Kingdom (RAF Lakenheath): out, decided 9 Nov 2026.** FAS reported in 2025 that US weapons may have
  returned to RAF Lakenheath, but no government or NATO has stated it, so it is not added to the sharing file, not even
  as `reported`.
- **OWID's files**: the first live check showed OWID's "nuclear warhead inventories" export holds only the latest
  year, so the series now comes from its "nuclear warhead stockpiles" chart and the inventories file gives the split.
  Both are read by column name. What the stockpile figure counts (military stockpile, or retired warheads too) is to
  confirm against OWID's chart notes once the files are in; the page says "estimated warheads" until then.
- **The FAS table** (`fas-forces`) is optional now: import it only when OWID's split lags FAS's page.

### Correction form: rate limit binding (raised 3 Nov 2026)

**The question.** The Cloudflare docs could not be read from the build session; the binding is configured from
wrangler 4.152's own schema (`ratelimits`, 5 a minute), and `wrangler dev` loads it. If the first deploy rejects it
on this plan, remove the `ratelimits` entries: the Worker then falls back to a weaker per-isolate limit by itself.

**Also about the form.** Reports go only to Telegram, from production.
- **Previews cannot send.** They have no Telegram secrets, so the form shows its "cannot be sent from here" message there.
  To try it end to end on a Preview, the Telegram secrets would need adding to Previews (or a separate test chat).
- **Minimum fill time** is 3 seconds and measured by the page, so a determined script can fake it; the rate limit is
  the real brake. A signed server timestamp would be stronger but needs a new secret.

### Digest Post: two taps at the same instant (raised 6 Nov 2026)

**The question.** The Post button records each week in the SNAPSHOTS bucket before posting
(`worker/telegram.ts`), so a repeat tap or a Telegram retry answers "already posted". Two taps that reach the Worker
within the same few milliseconds could both find no record and both post. R2 has conditional writes
(`onlyIf` with `If-None-Match: *`) that would close this. They were left out because it was not confirmed that R2
honours the wildcard on a put: if it did not, every Post would be refused.

**Options.** Leave it as it is (the gap is milliseconds wide), or confirm `If-None-Match: *` on a Preview's bucket
and add it to the claim.

### Gas: Tanzania → Colombia and the flows no one reports (raised 10 Nov 2026)

**The question.** Colombia's 2025 LNG imports name Tanzania (M49 834) for 597,442 t (1,395,716 m³ of liquid,
US$391 m), shown as 0.81 bcm. Tanzania has no LNG export terminal and reports only small LNG exports (under 1,000 t a
year, to Burundi, Malawi and Tuvalu; none to Colombia, none at all for 2025). Colombia named Trinidad and Tobago and
the United States in 2023 and 2024, and Trinidad and Tobago reports 216,470 t to Colombia in 2025, which Colombia's
2025 figures do not name. Since 10 Nov 2026 the row is left out of every flow (`LEFT_OUT` in
`src/adapters/comtrade.ts`), and the gas supply chain, the gas map and Colombia's gas row say so ("Not shown:
Colombia's 2025 LNG imports recorded as from Tanzania (0.8 bcm)…"). If UN Comtrade corrects the partner, the row no
longer matches and nothing is left out; the entry can then go.

**Options.** Keep it left out, or ask UN Comtrade or Colombia's DANE about the partner code. Separately, Russia → Türkiye cannot be shown at all: Türkiye reports no gas imports to UN Comtrade for
2023–2025 and Russia no exports since 2022, so neither side's report is there to use.

### Wording review of 11 Nov: what was not done as asked (raised 11 Nov 2026)

**Crimea in each source.** Country pages now word Crimea the same on Russia and Ukraine (`src/data/places/notes.csv`).
Only UCDP is noted as placing Crimea: its event records put events in Crimea and Sevastopol in Ukraine. The World
Bank's country metadata and the UN WPP files say nothing on it that could be found, and the other sources (FAOSTAT,
EIA, Global Carbon Budget, UNHCR, SIPRI) were not checked. **Options:** find each source's own statement and add a
row per source, or leave it as the general "Figures follow each source".

**Helmand: "which the treaty calls a goodwill provision".** Not used: the facts file says only "as goodwill", and the
treaty's own wording was not checked. The approved summary is unchanged.

**NATO: "11 years with changes, including German reunification in 1990".** The 11 years are the years a country
joined (founding included); 1990 is not one of them. The lede reads "Membership changed in 11 years, including the
1949 founding; German reunification in 1990 also brought in the former East Germany."

**Compare and dependence shares.** Compare pages show no dependence share, so nothing was added there.

**Palestine beside its figures.** The note on which unit each source names (World Bank and IMF "West Bank and Gaza",
AidData "West Bank and Gaza Strip", EIA "Palestinian Territories") is a coverage note: on Palestine's country page and
in the map tooltip and panel, not beside each figure.

### Chips: Taiwan and Vietnam in 2025 (raised 10 Dec 2026)

UN Comtrade has no 2025 import report from Taiwan (reporter 490, "Other Asia, n.e.s.") yet, so its importer row
($77 bn chips, $17 bn machines in 2024) disappears when the chip views move to 2025. Vietnam has not reported since 2023;
its entry in `NOT_REPORTED` hides it from 2024. **Check** when the 2025 files complete; drop the Vietnam entry if it
reports, and consider a "not reported" entry for Taiwan if the maps move to 2025 without it.

### Exchange points on country pages (raised 11 Nov 2026)

Country pages have no exchange points figure. **Options:** a row in the country page's technology section (exchanges
listed, and the one with most networks), or leave it. The Technology hub intro was redrafted with exchange points on
11 Nov 2026 and waits for approval (`hub:technology`).

### Warheads: India's split and the total inventory line (raised 15 Nov 2026, closed 15 Nov 2026)

**Closed.** FAS's early-2026 table (page updated 9 Jun 2026) is imported as `fas-forces` and replaces OWID's split:
its rows add up to FAS's totals, 9,745 military stockpile and 12,187 total inventory, the figure under the key
figure. FAS gives India 178 reserve of 190; the adapter keeps FAS's reserve, and the split says "FAS's figures for
India do not assign 12 of its 190 warheads to a status." (FAS's Total row gives about 3,912 deployed strategic,
12 more than its rows; the site adds up the rows.)

### Costa Rica 2024: Ember against ICE's thermal generation (raised 15 Nov 2026)

Ember gives Costa Rica 0.01 TWh of other fossil out of 11.0 TWh in 2024, so the electricity views show 99.9%
low-carbon. Costa Rica's grid operator ICE (CENCE) reports 12,566.6 GWh generated, 1,331.0 GWh (10.59%) of it thermal
([Informe de generación renovable 2024](https://apps.grupoice.com/CenceWeb/documentos/3/3008/23/INFORME%20GENERACION%20RENOVABLE%202024.pdf)).
The site keeps Ember's figure and adds a 2024 note on the five electricity maps (panel, tooltip, table row) and beside
Costa Rica's electricity shares on its country page. ICE's figures are in `src/data/operator-reports.csv`; the note
drops by itself once Ember's own other-fossil share for Costa Rica 2024 is above 5% (`OPERATOR_NOTE_UNTIL`).
**Reported to Ember?** Not yet: owner to send.

### Food crises: what IPC's country endpoint does not say (raised 24 Nov 2026)

- **Famine markers.** The spec's food crises row lists "famine markers". The country endpoint gives people by phase,
  not IPC's area classifications, so nothing marks a famine. Marking one needs IPC's areas endpoint (area phase and
  geometry). Until then the views and This week count people in Phase 5 and never say "famine".
- **Analyses that cover part of a country.** Several latest analyses cover only some areas: Yemen's of March 2026
  ("YESOUTH", 10.5 of 35.3 million people), Pakistan's of March 2026 (Punjab), Sudan's update of February 2026 (8.3 of
  48 million). Decided 24 Nov 2026: every Phase 5 and Phase 3+ count from such an analysis says how many people it
  covered ("71,424 (of 8.3 m people analysed)"), and the maps, tables and country rows tag it "Part of country". The
  maps' year values can still jump between a national and a partial analysis: since 25 Nov, where two years'
  analyses covered different populations (people analysed more than 20% apart, `coverageChanged`), the table says
  "Coverage changed" in place of a change, the year's note gives both coverages, and trend lines break there with a
  mark. The review asked for one partial and the other not to count too; not done, because IPC's population for a
  country moves between analyses of the same people (Kenya 2025–26: 16.6 m analysed both years, of 52 m then of
  16.6 m; Nigeria's July 2026 analysis gives none), which flagged 218 m against 219 m. Two analyses of different areas
  but similar size still compare.
- **Palestine.** Decided 24 Nov 2026: no hand note. Since 25 Nov the fetcher also keeps IPC's list of analyses
  (`analyses.json`), whose titles say "Palestine (Gaza Strip) - …", so every Palestine food figure says "Gaza Strip
  only" from IPC's own data. IPC's population for the country equals the people analysed, so these analyses are not
  tagged Part of country.
- **The sidebar next to the food crises map.** Back as it was before 25 Nov 2026 (owner, 25 Nov: too much there),
  while the tooltip, tables and pages took the review's fixes. Left open: the sidebar still says "World" and "Total,
  countries analysed", and Cadre Harmonisé is no longer explained anywhere on the views (the sentence was in the
  sidebar's caveat).
- **New analyses on This week.** An analysis is "new" when the IPC copy kept on the period's first day did not have
  it, and is dated on the day IPC's data changed: IPC's API gives no publication date. The first copies are kept from
  the first data run after merge, so the first week names none.

### This week's shipping card (raised 22 Nov 2026; built 19 Dec 2026)

Built: the shipping card and its rows in "What changed" list the chokepoints at least 10% below their usual level (the chokepoint pages' own status, "disrupted" from 30%), for the 7 days PortWatch's counts last cover. Those counts end some days before each fetch (30 Nov – 6 Dec in the 11 Dec snapshot), so the card and rows name those days, not the week's. The card is kept in frozen weeks (a card of kind shipping: days, chokepoints compared, one row per chokepoint with its crossings, usual level and change); weeks frozen before 19 Dec 2026 have none. The summary facts have the count and, for the eight furthest below, the crossings, usual level and change. Methodology has a paragraph for Justinas to read.

Still open: a chokepoint that stays below usual for months shows on every week's card, because the card reports status, not a new event; a "newly below" rule would need last week's copy. The "chokepoints below normal" count for the homepage strip and the digest is not built. A chokepoint whose last data day differs from the latest is left out.

### Sanctions programme names on This week (raised 19 Dec 2026)

The added-entries split uses each source's programme groups: the US list's first programme with its executive-order and version suffix dropped, the UK's regime (from its regulation's title), the EU's programme code. `PROGRAMMES` in `src/i18n/week.en.ts` names them in the sources' own wording, checked on 19 Dec 2026: OFAC's programme titles (Sanctions Programs list and tag page) for the US tags, and the titles OpenSanctions gives the EU programmes (without the shared "EU Restrictive measures against / in view of" lead; HAM is "Supporters of Hamas and Palestinian Islamic Jihad"). Tags OFAC files under one programme count together (the Iran tags; Counter Narcotics Trafficking; PAARSS; CAATSA; Sudan and Darfur), and so do the EU's EUAQ and TAQA. A code with no name shows as "US code XYZ" or "EU code XYZ": today only US NS-PLC (a Palestinian Legislative Council list tag, not an OFAC programme). The bare US family RUSSIA is named by OFAC's title for EO 14024, "Russian Harmful Foreign Activities Sanctions"; the few entries under EO 14065 (which OFAC labels "Ukraine/Russia") count with it. FTO counts under Counter Terrorism, as OFAC's tag page links it. An entry with several programmes counts under the first one listed. Re-check the codes when a source adds a programme.

### EU sanctions list: the FSF download is down (raised 19 Dec 2026, corrected the same day)

Since 17 Dec 2026 the Commission's FSF public CSV (`webgate.ec.europa.eu/fsd/fsf/public/files/csvFullSanctionsList_1_1/content?token=…`) has answered the fetcher with HTTP 401, and a browser with a redirect to a login or "sorry" page. It is an outage on the Commission's side, not a policy change: OpenSanctions sees the same on the same token address (opensanctions/opensanctions#6652). The token address and the `EU_FSF_URL` override stay as they are. The fetcher fails with "EU FSF download unavailable (HTTP <code> / login or sorry page); last good copy kept, may be an outage on the Commission's side", and the EU counts on This week and the sanctions maps stay as of the last good copy.

Decision: if it still fails on 2 Jan 2027, escalate by emailing DG FISMA (the FSF's owner) for the status of the download and, if the address has changed, the new one.

### SIPRI reuse terms: ask for written permission? (raised 9 Dec 2026)

**The question.** Ask SIPRI for written permission for the arms pages, as with the IMF?

**What the site does now.** SIPRI's terms allow free non-commercial analytical use with credit, and ask for permission
to reproduce more than 10% of a dataset. The arms pages show more than the five-year totals the licence note once said:
each country's annual exports and imports (a ranking and a map for each year, the Explorer, Compare and country pages),
five-year totals for every country, each country's main partners and suppliers by group, and the 20 largest flows
between countries in each period. Downloads stay off (shown only), and the credit reads as SIPRI asks, with the full
name of the database. The `sipri` licence note in `src/data/licences.ts` lists all of this. Nothing shown was changed.

**Options.** Write to SIPRI with the list above and ask whether it is within their terms; or cut the arms pages back to
five-year totals (the annual ranking, the Explorer's and Compare's annual figures, partner lists and flows would go).

**Also open on the arms data (9 Dec 2026).**
- The world total is the sum of every row in the file (154,285 million TIV for 2021–2025); SIPRI's published figure is
  154,163. The site keeps the file's own sum and says so under the tables. It is not known which rows SIPRI leaves out.
- SIPRI's download has a "Total exports to {recipient}" row for each recipient; the import converter drops it, so
  national totals add the rounded partner figures and can differ from SIPRI's own by a few million TIV. Keeping those
  rows would mean changing the converter and importing the file again.
- A printed 0 (under 0.5 million TIV) is stored as 0 with a flag; charts plot it at 0.

## Launch review leftovers (raised 5 Nov 2026)

- **G7 and Russia (decided 5 Nov 2026).** Russia joins in 1998, as the G8, per the G7 Research Group
  ([What is the G7?](https://g7.utoronto.ca/what_is_g8.html)), in the facts and `bloc-history.csv`. For 2014 the
  facts follow the [Hague Declaration](https://obamawhitehouse.archives.gov/the-press-office/2014/03/24/hague-declaration)
  of 24 March 2014: the other members suspended their participation in the G8. The declaration speaks of "Russia's
  illegal attempt to annex Crimea", not an annexation, so Crimea is no longer named.
- **NATO and Greece (decided 5 Nov 2026).** The 1974 and 1980 notes were removed, from the facts and from the history
  page's events: no NATO page stating them could be opened.
- **OPEC and G20 (verified 5 Nov 2026).** OPEC's facts cite [Member countries](https://www.opec.org/member-countries.html),
  checked on 5 November 2026. That page still lists the United Arab Emirates, so the UAE's exit stays on the WAM link,
  and `members-2026` (11) relies on it. The G20 founding countries and 1999 note cite the
  [1999 communiqué](https://www.g20.utoronto.ca/1999/1999communique.htm). The EU and the 2008 and 2023 notes cite
  [What is the G20?](https://www.g20.utoronto.ca/g20whatisit.html), both from the G20 Research Group. So do the 2026
  member counts (g20.org's About page is a 404). The founding member count keeps its g20.org link.
- **SCO.** eng.sectsco.org did not load for anyone on 5 November 2026, so every SCO fact is unverified again, to be
  checked after launch against the "General information" page.
- **Dnipro.** Cabinet of Ministers Resolution No. 1488 of 30 December 2022 ends the agreement "done on 19 October
  1992 in Kyiv", according to search excerpts of [zakon.rada.gov.ua](https://zakon.rada.gov.ua/laws/show/1488-2022-%D0%BF).
  The page refused the connection. The agreement's title is about *border* water bodies (прикордонних водних об'єктів),
  and the fact now says so. Both facts are unverified, for the owner to review.
- **World Bank notes for Ukraine and Morocco (removed 5 Nov 2026).** The WDI country metadata has no SpecialNotes for
  either country, so neither note could be confirmed, and both were deleted. China's note follows its SpecialNotes.
- **Kashmir.** Natural Earth's `KAS` shape is the Siachen Glacier, not Kashmir, and India holds the glacier, so
  "each administers part" does not fit it. No note was added. Kashmir as a whole lies in India's, Pakistan's and
  China's shapes. To decide: a note on the KAS shape in its own words, or on those three countries.
- **Outside review wording (10 Nov 2026), for the owner to check.** Three AI texts were redrafted through `ai:paste`
  and wait for approval, so they are hidden until then: `history:brics` (Saudi Arabia "listed by BRICS as a member
  from 2024", not "joined"), `dossier:USA` (oil export share "preliminary") and `dossier:RUS` (potash export share
  "estimated"), and `hub:power` ("to which China committed loans and grants", not "which received loans and grants
  from China"), saved through `ai:paste` on 11 Nov. All nine history notes with texts were redrafted on 11 Nov to start with the first
  change, without the founding year, founders or today's count (the new prompt rule), and wait for approval; SCO and
  Quad have no text, their facts being unverified. About (approved) still says "sanctions and lending connect countries",
  and the holding page "Sanctions, lending and the blocs…": left, as they name no figure.
- - **Crimea's note** is on Russia's shape, which contains Crimea on this map, and not on Ukraine's.
- **Methodology** was written before the checker and fails it on 27 points ("1:50m", "top", "first", "Sonnet 5.5",
  "blame"…). It keeps no facts hash until it is redrafted (Actions → ai-draft) or its facts cover those words.
- **The territories policy** (project docs, not in the repository) has the wrong map column for Western Sahara:
  Morocco's Natural Earth shape covers the Moroccan-administered part (to 21.4°N), and only the strip east of the
  berm is "W. Sahara".

## Wave 2

### Upcoming bloc changes (raised 10 Nov 2026)

Real-world changes ahead, not corrections: each is an edit to `src/data/blocs.csv` (and `bloc-history.csv` for the
groupings with a history) on the day it happens, with `BLOCS_CHECKED` moved to that day. Nothing goes in
`src/data/corrections.csv`.

- **Moldova leaves the CIS on 8 Apr 2027.** Remove it from `cis` in `blocs.csv` that day.
- **The EAEU decides on suspending Armenia in Dec 2026.** Armenia stays a member until a decision takes effect; then
  decide how a suspended member is shown.
- **South Africa and the G20.** It is not attending G20 meetings during the 2026 US presidency, but is still a member:
  no change.
- **RCEP accession.** Hong Kong, Chile and others are in accession talks; none has joined: no change until one does.

### Critical mineral trade from UN Comtrade (raised 10 Nov 2026)

**Post-launch idea.** Critical mineral trade (lithium, cobalt, rare earths) from UN Comtrade, so readers can see who
supplies the EU, US and others. The site shows only mine production shares for minerals now (USGS); the flows would
come through the Comtrade adapter like the fertiliser and chip flows, by HS code, with the same 85% completeness rule.

### Multi-year supply chain flows (raised 28 Oct 2026)

**The question.** Should the supply chain pages let the reader pick earlier years, to see how a flow changed (who
bought Russia's wheat or gas before and after 2022)?

**What the site does now.** Each `/supply-chains/{flow}` page shows one period only: the latest year its source
reports (2023 for FAOSTAT's crops, 2025 for UNHCR on the current snapshot), labelled "2023, latest available", with no
year select. Flows with different latest years are labelled each with their own, and one Sankey never mixes years.
Arms show SIPRI's latest five-year total, as everywhere else on the site.

**Options.**
- Keep the latest year only (current).
- Add a year select fed by the years each source has in the snapshot, one year per diagram, with a note when a year
  covers fewer reporters. FAOSTAT's matrix and Comtrade's main flows are cut to each importer's main suppliers, so
  coverage can differ by year; that needs checking first.
- A small "change since" line in the panel (a country's top supplier then and now) instead of a full year switch.

### Supply chains: gas by pipeline and LNG (raised 28 Oct 2026)

**The question.** The SupplyChainPage design has a "Pipeline and LNG / Pipeline / LNG" switch on natural gas.

**What the site does now.** The gas page sums both routes, because the flows module (`src/data/flows.ts`) adds them
into one pair. Comtrade's gas rows keep the route (HS 271121 pipeline, 271111 LNG), so the switch can be added once
the gas flows are live on real data.

### Government bitcoin holdings on country profiles (raised 28 Oct 2026)

**The question.** The prototype showed estimated government bitcoin holdings on country profiles. Should the site
show them?

**What the site does now.** Nothing. The spec dropped them ("weakest source, unclear terms"): the figures came from
tracker sites that estimate holdings from on-chain analysis and news reports, with no official or research source and
no clear licence for reuse, so they fail the source rules.

**Wave 2 option.** Show only what governments themselves disclose (for example the US Strategic Bitcoin Reserve,
El Salvador's published holdings), with the date of each disclosure, for the few countries that publish. Needs a check
that each disclosure is regular and citable, and a note that other countries' holdings are unknown, not zero.

### Atlas overlays without a live view (raised 28 Oct 2026)

**The question.** The Atlas design lists eight overlays. Four have nothing live to draw them from: pipelines and
terminals (GEM is imported, `src/adapters/gem.ts`, but no map view draws it yet), submarine cables (dropped, see
Decided), chokepoints (live since 22 Nov 2026 from the hand import, D22: now an overlay) and internet outages as marks (the outages view shades countries;
it has no marks).

**What the site does now.** The Atlas lists trade flows, launch sites, disaster alerts, shipping chokepoints and the bloc outline.
The others appear on their own once a view draws them, since the Atlas reads overlays from the views' layer files.

**Options.**
- Add pipelines and LNG terminals to the gas and oil trade views (GEM, CC BY 4.0), which brings them to the Atlas.
- Give the outages view a mark per outage (it needs a location per outage; IODA reports by country and region).

### Explorer topic presets for the hubs (raised 29 Oct 2026)

Explorer has no presets for most topics (its four presets are on GDP, emissions, refugees and military spending), so
its tool entry on a hub has no links under it. Topic presets would give it some.

## Decided

- **Exchange points in the Atlas** (raised 11 Nov 2026). Decided 11 Nov 2026: not now. The exchange marks stay on
  `/internet/exchanges`; the Atlas overlays are unchanged.
- **Exchanges with no mark** (raised 11 Nov 2026). Decided 11 Nov 2026: no, unmarked exchanges stay unmarked. 417 of
  1,327 list no facility with coordinates (11 Nov 2026); they count for their country and the table caption says how
  many have no mark. They are not placed at their city.
- **Re-check bloc memberships before launch** (raised 2 Nov 2026). Closed 10 Nov 2026. The membership table
  (`src/data/blocs.csv`, `bloc-history.csv`) is kept by hand, and the weekly Wikidata cross-check planned for phase 5a
  is not built yet. It was last checked in full on **21 October 2026** (`BLOCS_CHECKED` in `src/lib/blocs.ts`), but it
  missed the United Arab Emirates leaving OPEC and OPEC+ on 1 May 2026 (announced on 28 April 2026,
  [WAM](https://www.wam.ae/en/article/bzxzuh7-uae-announces-decision-exit-opec-opec+)). That was fixed on **2 November
  2026**: the UAE was removed from OPEC (now 11 members) and OPEC+ (now 21), its OPEC history ends in 2026, and the
  change is in Sources → Corrections.

  **Re-checked 10 Nov 2026** for the G7, G20, SCO, Quad, APEC, AUKUS, CIS, EAEU, OPEC+, RCEP, UN Security Council
  permanent members and USMCA: no membership changes. `BLOCS_CHECKED` is 10 November 2026, the date every bloc page,
  alliance history, Bloc overlap, the bloc maps, their share images and the country pages' "Member of" line show.

  **Checked 5 Nov 2026 (launch review).** The member counts of ASEAN, NATO, the EU, the OECD, the CSTO and OPEC were
  confirmed. BRICS is decided (see Decided).

  **Known points, kept as they are.** The CSTO (Armenia's frozen participation), OPEC+ (its list of non-OPEC
  producers) and the G20 (the African Union is not a country, so not on the map).
- **Bloc shares count today's members: decided 2 Nov 2026.** A bloc's share or total on a map, a bloc page or a share
  image adds up its members as they are today, whatever year is shown, so OPEC's 2024 oil share leaves out the UAE,
  which was a member then. At launch every such sentence says so ("Today's OPEC members produced 30% of the world's
  oil in 2024."), built with one phrase (`todaysMembers` in `src/i18n/members.en.ts`); `tests/unit/bloc-lines.test.ts`
  fails on a bloc share line without it. Lines that state no share over a year keep plain wording: overlap between
  groupings, disaster alerts in the last days, treaty and sharing status, river disputes. Post-launch option: count
  each year's members for the 11 groupings with a history (`bloc-history.csv`), and keep "today's" for the other 8.
- **Members that are not countries, and predecessors: decided 3 Nov 2026.** Counts are of countries, and a grouping
  with other members names them in one template (`membersText` in `src/i18n/members.en.ts`): "19 countries, plus the
  European Union and, since 2023, the African Union" (G20) and "7 countries, with the European Union taking part as a
  non-enumerated member since 1977" (G7), on the bloc page, its title, panel, member table, history page, Bloc overlap
  and share images. A history that began under another name says so (`BEGAN_AS` in `src/i18n/blocs.en.ts`): the SCO
  (Shanghai Five, 1996), the EU (European Economic Community, 1958), the CSTO (Collective Security Treaty, 1992),
  BRICS (BRIC, 2009; South Africa joined in 2011) and the G7 (a summit of six countries in 1975; Canada joined in
  1976). Confirmed by the owner on 3 Nov 2026: the EU's G7 participation **since 1977**, and calling the 1975 summit
  "a summit of six countries" rather than a named "G6". `tests/unit/bloc-members.test.ts` holds the wording.
- **Bloc memberships on country pages.** Decided 10 Nov 2026: a "Member of" line in the country page's header lists
  the groupings the place belongs to (src/data/blocs.csv), in the blocs' order, each linked to its bloc page, dated
  "as of" the date the bloc pages use (`BLOCS_CHECKED`). It wraps as running text on a phone. Raised by an outside
  consistency review that could not find memberships on country pages.
- **Preliminary tags on dependence shares.** Decided 10 Nov 2026: an oil or gas dependence share whose year is EIA's
  preliminary latest year carries the Preliminary tag everywhere it appears: the country pages' dependencies table
  and summary sentence ("EIA, 2024, preliminary"), the Dependencies tool's cells, its CSV (a status column per
  resource, "estimate" or "preliminary") and the homepage gas question.

- **Compare any two countries, follow-ups.** Decided 9 Nov 2026: mineral pairs keep "–" for a country USGS does not
  list (not the same as zero), explained on the page as "Not listed by USGS"; a static pair picked on /compare is
  redirected in the browser (the page is noindex, the static pages carry their own canonical); /compare uses the
  default share image for launch. Still as built: a picked name stays in its box, and focusing it lists only that
  name until the text is cleared.
- **Country pages for every country, follow-ups.** Decided 9 Nov 2026: the homepage shows the three largest economies'
  country pages by GDP, then the next six, under "Largest economies by GDP, {year} · World Bank", and links to
  /countries#compare. CO2 stays in Mt everywhere, with two significant figures below 1 Mt ("0.011 Mt"); only the
  Climate section's sentence writes tonnes. (The US Treasuries question linked to the largest holder in TIC's latest
  month; it was replaced by the oil exporters card on 29 Dec 2026.)
- **Submarine cables.** Decided 5 Nov 2026: dropped (TeleGeography asked USD 25,000 a year; no open source of routes
  and landings fits); `/internet` keeps waiting and outages stay live.
- **Sources waiting on replies.** Decided 5 Nov 2026: no follow-ups; PortWatch is treated as no answer and its views
  stay hidden (chokepoints are imported by hand since 22 Nov, D22). IPC answered on 24 Nov 2026 and approved our API
  key; food crises are live (docs/maps.md). WEO is imported by hand (import kind `imf-weo`, docs/data-pipeline.md). PeeringDB agreed
  by email on 11 Nov 2026 that our use is within its AUP (`src/data/licences.ts`); exchange points are at
  `/internet/exchanges` (docs/maps.md).
- **Refugees hosted in Russia.** Decided 5 Nov 2026: from 2024 Russia is marked "Partial since 2024, not ranked" on the
  refugees-hosted maps and its country page (`src/data/not-reported.ts`).
- **This week: the page refreshes on deploys.** Decided 5 Nov 2026: the data run starts a production rebuild at most
  once a day when the snapshot changed (docs/data-pipeline.md).
- **Correction form privacy wording.** Decided 5 Nov 2026: the 90-day period is confirmed; the owner deletes older
  reports from the Telegram chat by hand.
- **`TELEGRAM_CHAT_ID`.** Decided 5 Nov 2026: confirmed as the owner's private chat with the bot.
- **BRICS.** Decided 5 Nov 2026: 11 members, Saudi Arabia among them, with South Africa a member from 2011.
- **AI drafting choices** (stale texts hidden, typed approval dates, hand-written texts unlabelled, dossier summaries
  replacing the template, checker strictness). Decided 5 Nov 2026: kept as built (docs/ai-drafting.md).
- **This week's other choices** (merging storms, "rose" without a day, live page and archive periods, still active,
  quiet cards, archive timing, prices, sanctions, outages, the unbuilt shipping and food cards). Decided 5 Nov 2026:
  kept as built.
- **Telegram's other choices** (Edit asks for Approve again, corrections not held to length, commits straight to
  `main`, the digest's counts and timing, a deploy after each archived week, monthly figures, link preview). Decided
  5 Nov 2026: kept as built ([telegram.md](telegram.md)).
- **Bloc overlap** (the bridge rule, the three listed partners, no Methodology section yet). Decided 5 Nov 2026: kept
  as built.
- **Source count.** Decided 5 Nov 2026: kept as built; the count follows the licence rows in `src/data/licences.ts`.
- **/nuclear page weight** (every year's panel in the HTML). Decided 5 Nov 2026: kept as built.
- **Internet use and ICT service exports** (no Estimate tag, the BPM6 wording, 2024 default, Ireland's note,
  "under $1 m", the menu opening at outages). Decided 5 Nov 2026: kept as built.
- **Cyber incidents** (incident count, the country page block under More figures, state-affiliated groups and own
  state apart, every attribution shown, arcs, no severity). Decided 5 Nov 2026: kept as built.
- **Homepage, hero option C** (Treasuries card to the China dossier, Hungary's two gas shares, search as a jump list,
  the profiles and rankings rules, the left-out summary line and chokepoints question). Decided 5 Nov 2026: kept as
  built.
- **Gas flows with only an estimated weight.** Decided 10 Nov 2026: left out, and the gas map and supply chain name
  those that would rank among the shown flows ("Not shown: Russia → China and Turkmenistan → China pipeline gas…").
  Exception lists name the three largest flows from the exporter's report and count the rest, marked in the table.
- **Topic hubs: lead card and intro labels.** Decided 29 Oct 2026: the lead card is the family's main view; approved
  hub intros carry no AI label.

## Oil: World series, release date and Thailand (6 Dec 2026)

- EIA's World row is fetched from the next data run. Until then the oil and gas production and consumption pages say "the countries shown". After the run, check that production's sum equals EIA's World (the outside review found it does for 2024 and 2025) and that consumption's differs by about 0.06 m b/d (104.09 against 104.15).
- The EIA release date: the stored files carry none, so the source lines say "Fetched {date}" only. Where the API gives one for the price series (25 Nov 2026) has not been found; it needs a look at the route metadata with a key.
- The Comtrade quantity fallback (kg in the first or second quantity when net weight is blank) also added Mexico's potash imports (USA, Canada, China, Germany, Spain) and Brazil → United States gas (0.0025 bcm).

## Gas and oil supplier coverage (6 Dec 2026)

- Oil coverage today is UN Comtrade's value (crudeCover, `crudeWorld`); 47 places (Türkiye, Mexico, Ukraine, the United States among them, and most exporters) have no figure, as they report no World total, so their shares show as before until the next data run brings EIA's crude imports and exports.
- US gas flows are EIA's (built 6 Dec 2026). EIA's crude imports and exports by country end in 2018 to 2020, so Türkiye, Mexico and the other places with no World total in UN Comtrade keep no oil coverage figure: another source is needed (or a rule for importers that report nothing).
- The Colombia / Tanzania LNG note has no link to the UN Comtrade query: no stable address was checked.

## Known source errors (6 Dec 2026)

Places whose figure is wrong at the source and not yet corrected: `src/data/known-errors.ts`. Their table rows keep the figure with a note; they are left out of the "highest" and top-three sentences.

- **Lesotho, electricity (Ember, 2024):** Ember has 0.056 TWh, all solar, hydropower 0, so "99.7% wind and solar". The Muela hydropower station (72 MW, run by the Lesotho Highlands Development Authority) is the country's main source. A World Bank project document (PAD3026, 2020) gives about 862 GWh a year for the system, and an ENEA study 500–530 GWh for Muela, but neither is a dated 2024 figure from the operator, so no operator report is entered (`operator-reports.csv`). Evidence added 23 Dec (Open Question Register, Devon Merancio): LHDA's "Electricity Sales from LHDA to LEC" ledger (printed 26 Jan 2026, [PDF page 8](https://www.lhda.org.ls/Uploads/documents/royalties/AllSales_26012026/ElectricityBilledtoLEC.pdf#page=8)) gives, for 2024, Muela generation 383,309 MWh, to LEC 383,194 MWh, exports 115 MWh. It covers January–September only: October–December 2024 are zero (Lesotho Highlands tunnel closed for maintenance from October 2024). It is plant-level, not a national total or an import share, so it is cited in the note (`known-errors.ts`) and stays "under check", with no `operator-reports.csv` row (that needs a national total, and its note compares other-fossil shares). To clear: a national 2024 figure (LEC or the regulator LEWA) or Ember's correction. No other place is above 90% wind and solar in 2023 or 2024.

## Food balance sheets for "use" (6 Dec 2026)

"Use" on the food pages is production plus imports minus exports, before changes in stocks. FAOSTAT's food balance sheets (published to 2024 on 23 Nov 2026) split use into food, feed and other uses and count stocks, so they would give a use figure that is a measured quantity, not a residual, and a food, feed and other split. Not switched: to check first how many of the places and years we show they cover, how they treat rice (milled equivalent, as item 30), and how the balance sheets' use differs from the residual for the largest countries (China, India, the United States), and whether they fit the supply chains and dependence shares, which are built on net trade.

## Should we add platinum? (6 Dec 2026)

The eight minerals are selected from the EU and US critical lists. Should we add platinum (USGS has its own table beside palladium's)?

## Homepage questions the opening sentence does not answer (29 Dec 2026)

Checked against each page's opening sentence and main figure as built. Not changed; for Justinas to decide.

- Hungary's gas share (`/dependencies?sort=gas&find=Hungary#grid`): the page opens "Import reliance and supplier concentration"; the answer is Hungary's row in the grid the link scrolls to.
- Do richer countries emit more CO2 per person? (`/explorer/scatter?x=gdppc&y=co2pc&size=population`): the page opens "Any of our 60 measures…"; the answer is the chart, with no finding stated.
- Which countries rely on one supplier for wheat? (`/dependencies?sort=wheat`): same opening as above; the first table lists the countries.
- Where does China's crude oil come from? (`/supply-chains/oil?country=CHN`): the opening sentence names the world's largest crude exporters, not China's suppliers; China's flows are in the focus panel and table.
- Which countries belong to both BRICS and the G20? (`/blocs/overlap?blocs=brics,g20&a=brics&b=g20`): the opening line is general; the answer is in the shared-members panel the query opens.

Answered: rare earths, oil exporters (`/oil/trade`), conflict deaths (`/conflict`), Chinese loans and grants (`/chinese-lending`). Lithium and arms, now beyond the first six on the list, are answered too (Australia 32%; the United States 42%).
