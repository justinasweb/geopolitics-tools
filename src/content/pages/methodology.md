---
title: "Methodology"
lede: "How each measure is worked out, what the labels mean, and what the figures cannot tell you."
description: "How geopolitics.tools works out import reliance, supplier shares, five-year arms totals, common years and coverage, and the limits of the figures."
updated: "2026-12-30"
approved: true
author: "owner"
drafted: "2026-11-06"
approvedOn: "2026-11-06"
approvedVia: "cli"
---

## How to read our figures

Every figure names its source, the year it covers and the date we last refreshed it. Figures that are not final, reported actuals carry a tag with its own symbol and word: **Estimate**, **Projection**, **Preliminary** or **Not yet reported**. Colour is never the only sign.

Rankings compare countries on one common year by default, so a country is never ranked against another's older figure. "Latest available" uses each country's most recent year instead, up to two years earlier; the table then marks the older years and says how many there are.

A rank says where a country falls on one measure, largest first. It is not a judgement, and "Higher" on Compare pages only marks the larger number.

## Import reliance

Import reliance is the share of what a country uses that it buys from abroad, after taking off what it sells. For potash and phosphate it is the share of supply instead.

| Term | How it is worked out |
| --- | --- |
| Import reliance | (imports − exports) ÷ use, or ÷ supply for potash and phosphate |
| Use | oil and gas: consumption, as EIA reports it; crops: production + imports − exports |
| Supply | potash and phosphate: production + imports − exports, that is production plus net imports |

For oil, import reliance counts all oil liquids, crude oil plus natural gas liquids and other liquids, as EIA reports them, while the main supplier's share is of crude-oil imports only (UN Comtrade, HS 2709; EIA for the United States), so the two cover different goods; the Dependencies tool and country pages say "of crude-oil imports". Natural gas has no such gap: both count natural gas, pipeline and LNG.

FAOSTAT publishes fertiliser use, but only agricultural use: what farmers apply. Its trade figures cover every use, industry included, and goods passing through on their way elsewhere. Set against farm use alone, net imports came to more than all of a country's use in dozens of countries, the United States and France among them. Supply puts trade against figures of the same scope. FAOSTAT estimates most fertiliser trade figures itself; a row that uses one carries the **Estimate** label.

A negative value means the country sells more than it buys. We then show exports as a share of production instead ("Exports 60% of what it produces").

| Import reliance | Label |
| --- | --- |
| 50% or more | Imports most |
| 15% to under 50% | Imports some |
| −15% to under 15% | Low net trade |
| Below −15% | Exporter |

A country that uses none of a resource, by its source, gets no share and the table says so.

When net imports are more than 10% above recorded use, or exports are above production plus imports, we show no share: the row says "Imports exceed recorded use" or "Exports exceed recorded supply" and is left out of rankings and sorting by share and of a country page's lead imports. A row whose exports exceed supply is still labelled Exporter, with its buyers. Goods passing through, or changes in stocks, can cause this; the data do not show which. In FAOSTAT's figures, Morocco's phosphate exports in 2024 were 1.7 times its production plus imports. For crops, exports can also come from an earlier harvest: Ukraine shipped 29.6 million tonnes of maize in 2024 from 26.9 million tonnes grown and imported. Such a crop has no use figure for that year on the maps. A balance more than 10 years older than the latest any country has for that resource is shown with its year and "No recent data", and is left out of rankings and sorting and of a country page's lead imports. For potash, where FAOSTAT's production figure is its own estimate and the USGS Mineral Commodity Summaries give the same year's mine production, in potassium oxide (K2O), more than twice or less than half of it, we use USGS's production everywhere that figure appears (the balance, the potash maps, the world total and rankings) and say so: in 2024, FAOSTAT estimated China's output at 1.1 million tonnes and USGS at 6.3 million tonnes. A change from a year with FAOSTAT's figure to one with USGS's is not shown.

The Dependencies tool splits these further, to show where a country sits: imports 75% or more, 50% to under 75%, 15% to under 50%, low net trade (−15% to under 15%), and, for exporters, exports of up to 50% or over 50% of what it produces.

## Supplier concentration

For arms and chips the sources give trade but not use, so we cannot say how much of what a country uses comes from abroad. These rows show the main supplier and its share of the country's imports instead, and the dependence column says "Supplier concentration only".

For food, fuel and fertiliser, the Dependencies tool also shows the main supplier's share of a country's imports, from the trade flows (FAOSTAT for crops, UN Comtrade for oil, gas and fertilisers). Their year can differ from the year of the import share.

For oil and gas, a supplier share is only as good as the flows behind it, so we measure what the flows cover. For gas, coverage is the sum of the flows into the country over its net imports (EIA use minus output). For oil, whose flows are crude only, it is the value of the crude flows over the country's crude imports from all partners (EIA's crude imports where the snapshot has them, otherwise UN Comtrade's total for HS 2709), so flows with no usable quantity still count in the total. With 80% or more covered, shares are shown as shares of the flows covered; from 50% to under 80%, with the coverage beside them; under 50%, no main supplier is named and the page says the supplier data is incomplete, naming known missing routes. Buyer lists of exporters follow the same rule. Crops and fertilisers are not measured this way: FAOSTAT's matrix keeps each importer's main suppliers only.

We highlight a country and resource when net imports cover at least half of use (of supply, for fertilisers) and one supplier provides at least half of those imports (for oil and gas, of the flows covered, with at least 80% of the imports covered).

## Five-year arms totals

SIPRI measures arms deliveries in trend-indicator values (TIV): SIPRI's measure of military capability delivered, not price or number of weapons. Yearly figures jump with single large orders, and SIPRI advises using them to show trends over periods of time, so we show totals over five years.

SIPRI's terms allow reuse of under 10% of its dataset, so we publish these derived totals only and offer no download of the underlying records.

## Supply chains

Each supply chain page shows one flow for one period: the latest year its source reports (for arms, the latest five-year total). We never mix years in one diagram, and flows from different sources can have different latest years, so each page says which year it shows. For UN Comtrade's flows, a new year is used once the countries that have reported it cover at least 85% of the year before's flows; until then the page shows the year before, as "the latest year most countries have reported". For FAOSTAT's detailed trade matrix (the crops), a new year is used once at least 80% as many importers have reported it as reported the year before; until then the page shows the year before, as "the latest year most importers have reported". FAOSTAT's matrix runs to 2024, but 116 importers have reported wheat for it against 148 for 2023 (78%), so wheat shows 2023.

The flows are the main bilateral flows each source publishes, not all trade. FAOSTAT's detailed trade matrix is cut to each importer's main suppliers; UN Comtrade's flows are importers' reports, with the exporter's report where the importer gives no usable quantity (see below) and, for oil flows into the United States, EIA's imports by country of origin; UNHCR lists smaller origin and host pairs together. Totals on these pages are totals of the flows shown.

We use the importer's report because customs records of what comes in are usually the more complete side of a trade. When an importer's quantity cannot be used, we use the exporter's report of the same flow instead, and the page names those flows ("United States → France, as the exporter reports it"). That happens when the quantity cannot be in kilograms (its price per kilogram is under a tenth of the product's that year, such as litres entered as kilograms), or, for gas, when the weight is UN Comtrade's own estimate and the importer gives no volume of its own. Where a country reports gas by volume only, we use its cubic metres. For oil and gas we also use the exporter's report of a flow the importer does not report at all: Germany names no partner for its pipeline gas, so Norway → Germany is Norway's figure. Exports to UN Comtrade's "Other Asia, not elsewhere specified" are not taken for Taiwan there, as exporters such as Saudi Arabia use it for buyers they do not name. If neither side's figure can be used, the flow is left out.

Crude oil flows into the United States are EIA's US crude oil imports by country of origin, in barrels a day; the other crude flows are UN Comtrade's. Converted from tonnes at the Energy Institute’s world average of 7.33 barrels a tonne. Heavier crude holds fewer barrels a tonne, so its flows read high, by about 8% for Canadian heavy blends and over 15% for extra-heavy crude such as Venezuela’s.

**Concentration** is the Herfindahl–Hirschman index on suppliers' shares of the flows shown: the sum of the squared percentage shares, from near 0 (many small suppliers) to 10,000 (one supplier). With bands adapted from the US merger guidelines, 1,000 to 1,800 counts as moderately concentrated and above 1,800 as highly concentrated. For a country, it is worked out on its own suppliers. Refugees by origin and host country have no concentration: countries of origin are not suppliers. Those figures are people hosted at the end of each year, not people moving that year.

## Chokepoint traffic

Chokepoint figures are IMF PortWatch's daily counts of ships crossing each of its 28 chokepoints, worked out from the position signals ships send (AIS), and its estimated cargo in metric tonnes, from each ship's size: estimates from ship signals, not official statistics. Where ships switch their signals off or the signals are jammed or faked, fewer ships are counted than cross; the page says so where PortWatch warns of it. We fetch the figures from PortWatch daily; PortWatch's counts end some days before that, on a day every figure names.

A chokepoint's **usual** traffic is the same week in the three years before: for a week of 2026, we take the average ships a day over the same seven days in 2023, 2024 and 2025, and use the median of those three averages. Each page says it plainly, as "the median for that week in 2023–25". A year counts when at least five of the seven days have counts; with fewer than two such years there is no usual level and no status. Its status compares the last 7 days' average with it: 30% or more below, 10% to 29% below, near usual (from 9% below to 14% above), or 15% or more above, read from the change as shown in whole percent, so a status never contradicts the number beside it. The monthly table compares each month with the same days in the same three years. The shaded **usual range** on the chart uses the same years: for each day, the lowest to the highest count on that day in each of them; a day missing in any of them has no range.

## This week

**What changed.** The list at the top of This week has one row for each change a source reported in the period, with the source and its date: a new orange or red GDACS alert, new IPC or Cadre Harmonisé analyses, a new month of UCDP events, a national-scale internet outage that began, each sanctions list that gained or lost entries, a new month of World Bank prices and an earthquake from the list below. A source with nothing new is named in one line, "No new data", with the date of its latest release. A row is a count of what the sources reported, not a judgement of it.

**Earthquakes.** The earthquakes are those in the USGS catalogue, which the site reads every hour and which holds magnitude 5.5 and above. A week lists the earthquakes of magnitude 6 or more that happened in the period; when fewer than three reach 6, it lists those of 5.5 or more and says so. Each has the magnitude, depth and time USGS gives, the country that holds the epicentre (or USGS's own name for the place at sea), and a link to its USGS event page. USGS revises magnitudes and depths in the days after an earthquake, and a closed week keeps the values as they stood when it closed. When GDACS has an orange or red earthquake alert within an hour and 100 km of a listed earthquake, we take them to be one event: the row shows the earthquake with GDACS's level, such as "GDACS: orange alert", and the alert has no row of its own. GDACS judges by expected harm, not magnitude, so an alert for an earthquake below the list's magnitude keeps its own row. The Latest feed lists earthquakes of magnitude 6 or more.

**Shipping chokepoints.** The shipping card and rows use the chokepoint pages' own figures and status: a chokepoint is listed when its crossings in the last 7 days PortWatch has counts for are 10% or more below the usual level, the median of the same seven days in the three years before, and "disrupted" at 30% or more. PortWatch's counts end some days before the site fetches them, so the card names the seven days they cover, not the week's, and the same days appear in its rows. The list has one summary row, how many chokepoints are below their usual level and which are disrupted, and a row marked "New" for each chokepoint that is below or disrupted now and was not in the previous week's card, or was only below then. A frozen week keeps the days its counts covered when it closed. Where PortWatch warns that ship signals are jammed, faked or switched off, as it does for the Strait of Hormuz, the warning stands beside the figure.

**Sanctions entries.** A sanctions row counts entries added to and removed from a list between the lists as they stood on the period's first day and now. Each added entry is also counted by programme and by type, as the source gives them: the US list's programme (the first one an entry names, with its executive-order and version suffixes dropped, so every Russia-related code counts together, and tags OFAC files under one programme count together), the UK's regime and the EU's programme code, and by whether the entry is a person, an entity, a ship or an aircraft. The three programmes with the most added entries are named, and the rest are counted as "other". The US Entity List, an export control, has no programme and counts as the Entity List. Programme names are each source's own wording: OFAC's programme titles for the US tags, the titles of the EU programmes as OpenSanctions gives them, the UK's regime names. A code we have not named shows as "US code" or "EU code" with the code. An entry under several programmes counts under the first one listed. Entries are counted, not weighed: a count says nothing about how strict the measures are.

**Satellite launches.** The card and row count payloads, which are satellites and spacecraft, that CelesTrak's SATCAT lists at the end of the period and did not list on the period's first day; rocket bodies and debris are not counted. We keep a copy of SATCAT each day, and an object counts when it first appears, whatever its launch date, so an object SATCAT adds some days after its launch is counted in the week it appears. The row and card give the launch dates of what was added, and the number of launches (the objects' launch numbers). Where no copy from the period's first day was kept, they count payloads with a launch date in the period and say so, which can miss objects SATCAT adds late. Each payload is counted for the place of the owner SATCAT names (SATCAT lists Russian objects under the owner code "CIS", and we count them as Russia). An international body or operator (ESA, for example) belongs to no country and is named as SATCAT writes it, and "TBD" is SATCAT's code for an owner not yet given. The five owners with the most payloads are named and the rest counted together. A closed week keeps the count as it stood when the week closed.

**Notable AI models.** The models are those on Epoch AI's list of notable models now that were not on it on the period's first day, matched by model name and organisation, whatever their publication date: we keep a copy of the list each day, and a model Epoch adds some time after it is published is counted in the week it appears. Each has the organisation and the country Epoch gives for it; where Epoch names several countries, all are shown, and where it names none, none is. The row and card give the publication dates. Where no copy from the period's first day was kept, they count the models with a publication date in the period and say so, which can miss models Epoch adds late. A closed week keeps the list as it stood when the week closed. A model's place on the list is Epoch's judgement of its notability, not ours, and the list is not a ranking.

**New data.** The slower sources (UNHCR, FAOSTAT, US Treasury TIC, the IMF World Economic Outlook, World Bank indicators and Our World in Data's CO2 data) have one row each, "New data: the dataset, data to 2026", when the source's files changed during the period. The date is the day we first saw a copy different from the one before, not the day we fetched it, and "data to" is the latest period the data covers. A change can add a new period or revise earlier figures; the row says only that there is new data. The row links to the page that uses it, and these sources have no card.

## Critical minerals

The set is eight selected minerals and mineral groups from the EU and US critical lists, not every mineral on them.

Mineral figures are from the USGS Mineral Commodity Summaries data release, for mine production (primary production for gallium). A country's share is its output divided by USGS's world total for that year. USGS rounds the world total, so a year's shares can add up to a little more or less than 100%, and the page says so under the table. Where the release has no world total, a share is of all the rows added up, "Other countries" included, and the page says that. USGS's "Other countries" is a group, not a country: it is shown as the last row of the table and the bars, with its own figure, and is not on the map, not ranked and not counted in the concentration index. A row of 0 is not shown. The concentration index on a mineral's page is the Herfindahl–Hirschman index on the shares of the countries with a figure: withheld figures and "Other countries" are not counted, so it may slightly understate or overstate concentration. A share that rounds to 100% while anyone else produces is written ">99%".

## Rice

Rice is counted as milled rice throughout. Production is FAOSTAT's paddy harvest (item 27) converted to milled rice at a fixed 67%. Trade, in the country tables, the flows between countries and the rice supply chain, is FAOSTAT's item 30, "Rice, paddy (rice milled equivalent)", which is already in tonnes of milled rice, so no conversion is applied to it.

## Electricity

Electricity figures are from Ember's yearly data. Each source's share of a place's generation is Ember's own share (to 0.01 points), not worked out from its terawatt-hours, which Ember rounds to 0.01 and which hide small systems: a 0.004 TWh solar plant is 0 there, and 17% of Montserrat's electricity. Totals are the sum of the terawatt-hours. Ember leaves a source's row out of a year rather than giving 0. If the missing source's largest earlier share of that place's generation was under 0.5%, the year is kept with the source counted as 0, and the place's note says so. Otherwise the year's breakdown is incomplete and the year is left out; tables name that case "Fuel breakdown incomplete in Ember", and the other kind of gap, a place with no annual data after an earlier year, "No annual data in Ember after {year}".

## Technology and space

**Launch sites.** An orbital launch counts for the country of its launch site, not the rocket's maker or the customer, with one exception: Baikonur is in Kazakhstan, but Russia leases and runs it (the lease runs to 2050), so its launches count for Russia, and the launch sites table lists it as "in Kazakhstan, counted for Russia". A launch from the sea counts for the state that runs the platform or submarine: the sites CelesTrak codes as the Yellow Sea and the South China Sea count for China, Jeju's for South Korea, and the Barents Sea submarine launches for Russia. Sea Launch's Pacific platform, an international venture, counts for no country. A year still running is left out until it ends.

**Shares of what we have.** A share is of the total the page names, not of the world, wherever that total is a sum of the rows we have: "Share of reported imports" for chips and chipmaking machines, "Share of PeeringDB listings with a country", "Share of satellites owned by a single country", "Share of launches assigned to a country", "Share of entries with a country". A share is "of world" only where the total covers everything the source records: every row of SIPRI's file for arms, every incident in the EuRepoC release, and the source's own world figure for CO2. A count of places at or above a band's edge, such as 80% of people online, uses unrounded values, and the page names places that show the edge's figure but fall just below it.

**Entity List.** The US Entity List is an export control, not a sanction, and comes from the Consolidated Screening List. Each record on the list counts once, for the country of its first address that names one; a record with addresses in several countries counts only for the first, and a record with no country is left out. Records are not merged by name or address, so an entity the list names in two records counts twice, and alternative names add no entries. The figure is dated by the day we fetched the list.

**Cyber incidents.** Counts are of the publicly known incidents in one release of EuRepoC's Global Dataset of Cyber Incidents, named with its date beside the headline count. An incident counts in the year it started. A year's count can differ between releases as later releases add cases, so we say "fewer incidents recorded than for 2023 in this release", never that incidents fell.

**Chips.** Imports of integrated circuits (HS 8542) and of chipmaking machines (HS 8486, machines and apparatus used mainly to make semiconductor wafers, devices, integrated circuits and flat-panel displays) are as the importing countries report them to UN Comtrade, in US dollars. Hong Kong and Singapore re-export much of what they import, and importers' and exporters' reports of the same trade often differ. Comtrade has no Taiwan code: Taiwan's own trade figures appear in Comtrade under "Other Asia, not elsewhere specified" (code 490), and the row says so. A country that has filed no report for the year is marked "not reported", not shown as zero; Vietnam filed none for 2024.

## Common years, preliminary years and coverage

Sources publish in stages: a few countries report a year early, most report later. The common year on each indicator page is the latest year that at least 80% as many countries have reported as in the best of the five years before it. Later years that some countries have already reported are **preliminary**; the page lists them and never uses them as the default until coverage catches up.

Every ranking says how many countries and territories it covers, for example "142 of 217 have a figure for 2025 on this site". Pages for measures that fewer than 20 places report are published but not offered to search engines.

## Countries, territories and borders

We show data for the unit the source reports and never move figures from one place to another, with one exception: UCDP records events in Gaza and the West Bank under Israel; this site counts them under Palestine, by the event's location, so our Israel and Palestine figures together equal UCDP's for Israel. Where a source includes a territory in its parent's figures, or reports a disputed area separately, the country page says so in its coverage notes. Maps use Natural Earth's 1:50m boundaries, which follow the de facto line of control; boundaries shown do not imply endorsement.

## Summaries and sentences

The sentences at the top of country, Compare and indicator pages are written by templates from the figures on the page, not by AI. Each sentence names its source and year, and a sentence whose figure is missing is left out rather than guessed.

Some texts are drafted with AI and approved by the editor. The next section says how.

## AI drafting

These texts are drafted with AI: the summaries on the United States, China and Russia dossier pages, the opening paragraphs on the pages of other large economies, the notes on the membership history pages and the summaries on the disputed river pages, and the summary of each closed week on This week. The first drafts of About, Privacy, Methodology and the introductions to the five topic sections were made the same way. Dossier, country, history and river texts carry the label "Drafted with AI from cited sources and reviewed by the editor", which links here.

**Facts first.** Each text has a facts file kept with the site's code. Every fact in it has its value, unit and period, the name of its source, a link to it and a date. A dossier's facts are the figures its page already shows, and an opening paragraph's are the import, export, supplier and mineral figures on its page; a history's are the dated joins and departures of the grouping, each with a citation such as a treaty or an official announcement; a river's are its treaties, dam milestones and official statements, each dated and cited. A fact that has not yet been checked against its source is marked as unverified, and nothing is drafted from a file that has one.

**Drafting.** A script sends a text's facts file to Anthropic's Claude Sonnet 5.5 model (`claude-sonnet-5-5`) with a fixed prompt, kept with the code in `src/data/ai/prompt.md`. The prompt asks for plain, neutral text written only from its facts: no forecasts, no blame, no claims its facts do not support, no judging adjectives, and every figure with its unit and period, written with thousands separators (5,150). Countries keep the site's own names (Türkiye, not Turkey), and a country that joins a second time "rejoined". The text is about its subject: it never mentions its facts file, tables or itself, and never says what its facts leave out. A week's summary names the week by its dates once, in its first sentence. It goes through the sources in a fixed order (disasters and earthquakes, shipping chokepoints, conflict, prices, outages, satellites, AI models, sanctions, new data), keeps the largest items of each when there are more than a paragraph holds, gives the days PortWatch's counts cover rather than the week's, and says "new data" for a source's files changing, never what changed in them. It says when GDACS raised an earlier alert in the week, and since when GDACS has tracked it, so an alert's start date never reads as the week's news. It gives UCDP's monthly events as a worldwide count and compares a country with the month before by both counts, not a percentage. It gives each sanctions list's entries added and removed in one sentence, says "in total" for a count that covers more than one list, and ends with what an entry is: a person, company, ship or aircraft, counted as entries, not by how strict the measures are.

**Checking.** A second script, which is not AI, reads every number, date and country name in the draft and looks for it in its facts file. A figure passes only if it is a fact's value, written exactly or rounded the way it is written to at least two significant figures, with the fact's unit and period in the same sentence. Dates must be dates in its facts, and countries must be countries its facts name, under any of their usual names. A draft that talks about its facts file or itself, rather than its subject, fails too. A draft that fails is sent back once with the list of what failed; if the second draft fails too, it is dropped and nothing is published.

**Approval.** Nothing drafted is published until the editor has read and approved it. Each approved text is stored with the date of approval and a fingerprint of the facts it uses. When one of those facts changes, for example when a source publishes a new year, the text is no longer shown until it has been redrafted and approved again. Texts that are not approved show nothing at all.

**The editor's own words.** The editor can replace any draft with text written by hand. Such a text is marked as hand-written, is never overwritten by the drafting script and carries no AI label.

A country page shows one summary at the top. Where it has no approved text drafted with AI, that summary, like every sentence on Compare and indicator pages, is written by templates, not by AI.

## Known limits

- **Sources revise their history.** We keep each release, so a figure you cited can be traced, but it may differ from today's.
- **Trade is recorded by country of origin or of consignment, depending on the source.** A supplier can be a trading hub rather than the producer.
- **Some countries publish little or nothing.** Their pages say which sources cover them and which do not, rather than filling the gaps.
- **Estimates carry uncertainty.** Figures for countries at war, or with large off-budget spending, are the source's estimates and carry the most.
