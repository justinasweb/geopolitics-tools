// The map layers: every shaded layer the site's maps can show, defined once as data (./types.ts) and written to
// /map/<id>.json at build time. A map view page loads its layer file; the Atlas (src/lib/atlas.ts) lists the same
// registry. Each layer says which view it belongs to, so the Atlas panel can link to "See full page".
import { MAP_TEXT, BLOC_TEXT, PANEL_TEXT as PT } from '../../i18n/map.en.ts';
import { STATUS_TEXT } from '../../i18n/en.ts';
import { areaKey, areaTagHtml, tagHtml } from '../tags.ts';
import { BLOCS_CHECKED, blocs } from '../blocs.ts';
import { blocPage, blocPages, blocsOf, countClass as blocCountClass, measureYear, membershipCounts, weightIn } from '../blocview.ts';
import { BLOCS_TEXT, HISTORY_TEXT, MEASURE_TEXT, MEMBER_NOTES } from '../../i18n/blocs.en.ts';
import { UNCONFIRMED, todaysMembers } from '../../i18n/members.en.ts';
import { HISTORY_BLOCS, STATUS_CLASS, historyPage, spanText, statusIn } from '../history.ts';
import { PLACES, NOTES, ownNotes } from '../places.ts';
import { countryHref, live } from '../routes.ts';
import { amount, excludesNote, listed, mineralPages, shareClass, shareLabel, withheld, nameOf, type MineralPage } from '../minerals.ts';
import { list, inSentence } from '../../i18n/pages.en.ts';
import { EXCHANGE_TEXT, ICT_TEXT, OUTAGE_TEXT, PARTS_TEXT as PX, VIEW_TEXT, VIEWS_TEXT } from '../../i18n/views.en.ts';
import { classFor, creditOf, familyPages, legendOf, partsOf, yearNote, placeNote, shareOf, unreportedIn, unreportedText, valueText, viewPages, yearText, type ViewPage } from '../views.ts';
import { creditName, data, indicator, shared } from '../data.ts';
import { loadFlows } from '../../data/flows.ts';
import { countClass, daysText, disasterPages, type DisasterPage } from '../disasters.ts';
import { DISASTERS_TEXT, KIND_TEXT } from '../../i18n/disasters.en.ts';
import { formatDate, formatPartialDate, formatValue, formatShare } from '../format.ts';
import { TOP_FLOWS, balanceOf, estimated as foodEstimated, classFor as foodClass, foodPages, mt, netText, placeNotes, shareOf as foodShare, sourceOf, valueText as foodValue, type FoodPage } from '../food.ts';
import { FOOD_TEXT } from '../../i18n/food.en.ts';
import { TOP_FLOWS as ENERGY_TOP, amount as energyAmount, balanceOf as energyBalance, balanceYear, classFor as energyClass, energyPages, isPreliminary, layerText, pageUs, shareHead, shareOf as energyShare, viaEia, valueText as energyValue, type EnergyPage } from '../energy.ts';
import { ENERGY_TEXT } from '../../i18n/energy.en.ts';
import { arcXY, toMap } from './projection.ts';
import { asOfDate } from '../as-of.ts';
import { sitesIn, spaceAsOf, workingBy } from '../space.ts';
import { SPACE_TEXT } from '../../i18n/space.en.ts';
import { CHIP_LAYERS, chipFlowsFor, clustersAt } from '../ai.ts';
import { AI_TEXT } from '../../i18n/ai.en.ts';
import { LISTS, sanctions } from '../../adapters/sanctions.ts';
import { SANCTIONS_TEXT } from '../../i18n/sanctions.en.ts';
import { type Outage, outages } from '../../adapters/digital.ts';
import { exchangeList, exchangesIn } from '../exchanges.ts';
import { capacityText, largeDams } from '../dams.ts';
import { lendingOf } from '../lending.ts';
import { DAMS_TEXT, LENDING_TEXT, RIVERS_TEXT } from '../../i18n/water.en.ts';
import { riverIds, riverPage } from '../rivers.ts';
import { viewPage } from '../views.ts';
import { anchors, boxOf } from './basemap.ts';
import { armsPeriod, armsPeriods, supplierMix, SPAN } from '../arms.ts';
import { ARMS_TEXT, TIV_UNIT } from '../../i18n/arms.en.ts';
import { type Tally, affecting, attributedTo, basesOf, cyberData, ownState, pairs as cyberPairs, placeOf } from '../cyber.ts';
import { CYBER_TEXT } from '../../i18n/cyber.en.ts';
import { groupsOf, mixOf } from '../electricity.ts';
import { cells, conflictPage, deathClass, VIOLENCE, windowOf } from '../conflict.ts';
import { CONFLICT_TEXT, monthText } from '../../i18n/conflict.en.ts';
import { analysisIn, areaAt, coverageChangedAt, foodTags, monthSpan, panelNote, periodAt } from '../hunger.ts';
import { isPartial } from '../../adapters/ipc.ts';
import { HUNGER_TEXT } from '../../i18n/hunger.en.ts';
import { POWER_TEXT } from '../../i18n/electricity.en.ts';
import { FORMER, nameIn, NUCLEAR_PAGES, SHARING_CHECKED, SHARING_CLASSES, TREATIES_CHECKED, sharingCounts, TREATY_CLASSES, armedStates, nuclearLive, providerName, sharingClass, sharingNote, sharingRows, treaties, treatyClass, unassignedNote, warheadClass, warheads, warheadsModel, type NuclearPage } from '../nuclear.ts';
import { NUCLEAR_TEXT } from '../../i18n/nuclear.en.ts';
import type { Pair } from '../../data/flows.ts';
import type { Hazard } from '../../adapters/hazards.ts';
import type { Arc, Entry, LayerFile, LayerYear, Overlay, PanelBlock, Point } from './types.ts';
import { OTHER_SUPPLIER } from '../../adapters/sipri.ts';
import { DEP_TEXT } from '../../i18n/pages.en.ts';
import { commonYears, liveChokepoints, ranked } from '../chokepoints.ts';
import { CHOKEPOINTS_TEXT, changeWords, ships } from '../../i18n/chokepoints.en.ts';

export interface LayerDef {
  id: string;
  /** The route key of the map view the layer belongs to. */
  view: string;
  /** The map view family it belongs to: the menu's view id (src/data/nav.ts), so the Atlas groups and orders its
   *  layers as the menu does and takes the topic from the hub that lists the family. */
  family: string;
  /** Its figures rank countries by size: a share of a world total, a volume or a count (not a share of a country's
   *  own total, a per-person figure, a score or a membership). A topic hub counts first places on these only. */
  ranks: boolean;
  /** The snapshot source whose refresh date the layer's figures carry (src/lib/data.ts `refreshed`); none for the
   *  hand-checked membership lists, which carry their own date. */
  source?: string;
  /** Other sources the view reads (the Sources page lists a source only while a built page reads it). */
  reads?: string[];
  /** Marks only, no shaded countries (the chokepoints): the Atlas offers its marks as an overlay, not as a layer. */
  marksOnly?: boolean;
  build: () => LayerFile;
}

/** Fills {name} placeholders. The engine has its own copy (src/scripts/map/text.ts); this one is for tests. */
export const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

/** The parts of a layer file every layer shares: names, links, notes, blocs and the interface words. */
function common(): Pick<LayerFile, 'tags' | 'names' | 'hrefs' | 'slugs' | 'notes' | 'blocs'> & { words: Partial<LayerFile['text']> } {
  const names: Record<string, string> = {};
  const slugs: Record<string, string> = {};
  const hrefs: Record<string, string> = {};
  for (const p of PLACES) {
    names[p.id] = p.name;
    slugs[p.id] = p.slug;
    const h = countryHref(p.id);
    if (h) hrefs[p.id] = h;
  }
  const notes: Record<string, string> = {};
  for (const n of NOTES) if (n.source === '*') notes[n.place] = n.note;
  const bl: LayerFile['blocs'] = {};
  for (const [id, members] of blocs()) bl[id] = { name: BLOC_TEXT[id] ?? id, members, heading: todaysMembers(BLOC_TEXT[id] ?? id, { start: true }) };
  return {
    tags: { estimate: tagHtml('estimate'), projection: tagHtml('projection'), preliminary: tagHtml('preliminary'), partial: tagHtml('partial'), ended: tagHtml('ended') },
    names, hrefs, slugs, notes, blocs: bl,
    words: {
      world: MAP_TEXT.world, close: MAP_TEXT.close, countryPage: MAP_TEXT.countryPage, inTable: MAP_TEXT.inTable,
      countryPageOf: MAP_TEXT.countryPageOf, inYear: MAP_TEXT.inYear,
      hint: MAP_TEXT.clickHint, tapHint: MAP_TEXT.tapHint, note: MAP_TEXT.note, disputed: MAP_TEXT.disputed,
      selected: MAP_TEXT.selected('{name}'), cleared: MAP_TEXT.cleared, members: MAP_TEXT.members(0).replace('0', '{n}'),
      removeBloc: MAP_TEXT.removeBloc('{bloc}'), movedYear: MAP_TEXT.movedYear(0, 1).replace('0', '{want}').replace('1', '{got}'),
      keys: MAP_TEXT.keys, rank: MAP_TEXT.rank(0, 1).replace('0', '{rank}').replace('1', '{of}'),
    },
  };
}

/** A mineral's share of world mine production, by country and year (USGS). */
function mineralLayer(p: MineralPage): LayerFile {
  const c = common();
  const MV = p.text;
  const memberships = blocs();
  const data: LayerYear[] = p.years.map((year) => {
    const y = p.byYear[year];
    const v: Record<string, Entry> = {};
    const l = listed(y);
    l.forEach((x, i) => {
      if (!x.place) return;
      // A place listed twice (two source rows mapping to one id) keeps its first, larger row.
      v[x.place] ??= [shareClass(x.share!), shareLabel(x), `${amount(x.value!)} ${p.unit}`, x.estimated ? 'estimate' : 0, i + 1];
    });
    for (const x of withheld(y)) if (x.place) v[x.place] ??= [0, MV.withheld, '', 0, 0];
    const bl: Record<string, string> = {};
    for (const [id, members] of memberships) {
      const inBloc = l.filter((x) => x.place && members.includes(x.place));
      const share = inBloc.reduce((s, x) => s + (x.share ?? 0), 0);
      const name = BLOC_TEXT[id] ?? id;
      const w = withheld(y).filter((x) => x.place && members.includes(x.place));
      bl[id] = [inBloc.length ? MV.bloc(name, formatShare(share), p.name, year, Boolean(y.estimated || inBloc.some((x) => x.estimated))) : MV.blocNone(name, p.name, year),
        w.length ? MV.blocWithheld(list(w.map((x, i) => inSentence(nameOf(x), i === 0)))) : ''].filter(Boolean).join(' ');
    }
    return { year, status: y.estimated ? 'estimate' : undefined, legend: MV.legendTitle(year), ...(excludesNote(y) ? { legendNote: excludesNote(y)! } : {}), v, order: l.map((x) => x.place!).filter(Boolean), blocs: bl };
  });
  return {
    id: `minerals-${p.id}`, name: p.title, scale: 'seq', years: p.years, year: p.years.at(-1)!, ticks: MV.ticks,
    missing: { none: MV.notListedLegend, withheld: data.some((d) => Object.values(d.v).some((e) => e[0] === 0)) ? MV.withheldBy : undefined },
    source: p.source,
    text: {
      ...(c.words as LayerFile['text']),
      kicker: `${p.title} · {year}`, measure: MV.measure, shareLabel: MV.shareLabel, none: MV.notListed(0).replace('0', '{year}'),
      withheld: MV.withheldBy, withheldWhy: MV.withheldWhy(p.name), prev: MV.prevYear(0, '{detail}', '{value}').replace('0', '{year}'),
      detailLabel: PT.production(p.measure), rankLabel: PT.rankListed, rankOf: PT.rankOf, statusLabel: PT.status,
      trend: PT.shareTrend(p.measure), trendCaption: PT.trendCaption, ranking: PT.producers,
    },
    tags: c.tags, names: c.names, hrefs: c.hrefs, slugs: c.slugs, notes: withSourceNotes(c.notes, p), blocs: c.blocs, data,
    series: seriesOf(p.years.map((year) => Object.fromEntries(listed(p.byYear[year]).filter((x) => x.place).reverse().map((x) => [x.place!, x.share!])))),
    format: { kind: 'share' }, more: otherMinerals(p),
  };
}

/** Per place, one number per year (null where it has none), from each year's figures by place. */
function seriesOf(byYear: Record<string, number>[]): Record<string, (number | null)[]> {
  const out: Record<string, (number | null)[]> = {};
  byYear.forEach((y, i) => {
    for (const [id, v] of Object.entries(y)) (out[id] ??= Array(byYear.length).fill(null))[i] = v;
  });
  return out;
}

/** For each producer of this mineral: its share of the other minerals, in the latest year USGS lists. */
function otherMinerals(p: MineralPage): Record<string, PanelBlock[]> {
  const out: Record<string, PanelBlock[]> = {};
  const others = mineralPages().filter((m) => m.id !== p.id);
  const ids = new Set(p.years.flatMap((y) => listed(p.byYear[y]).map((x) => x.place).filter((x): x is string => !!x)));
  for (const id of ids) {
    const rows = others.flatMap((m) => {
      const l = listed(m.latest);
      const i = l.findIndex((x) => x.place === id);
      return i < 0 ? [] : [{ share: l[i].share!, row: { name: m.title, value: shareLabel(l[i]), href: live(`view:minerals:${m.id}`)?.path, note: `${PT.rankNote(i + 1, l.length)}, ${m.latest.year}` } }];
    }).sort((a, b) => b.share - a.share).map((x) => x.row);
    if (rows.length) out[id] = [{ label: PT.otherMinerals, caption: PT.otherMineralsCaption, rows }];
  }
  return out;
}

/**
 * The place notes plus USGS's own notes on a place's figure. A note USGS gives in every year the place is listed reads
 * as it is; one it gives in some years only says which ("2024: Production quota; …"), so it still shows when China is
 * selected or hovered, though the layer's notes are not per year.
 */
function withSourceNotes(notes: Record<string, string>, p: MineralPage): Record<string, string> {
  const out = { ...notes };
  const byPlace = new Map<string, Map<number, string | null>>();
  for (const year of p.years) for (const x of p.byYear[year].producers) if (x.place) (byPlace.get(x.place) ?? byPlace.set(x.place, new Map()).get(x.place)!).set(year, x.note);
  for (const [place, years] of byPlace) {
    const distinct = [...new Set([...years.values()].filter((n): n is string => !!n))];
    const said = distinct.map((n) => {
      const ys = [...years].filter(([, v]) => v === n).map(([y]) => y);
      return ys.length === years.size ? n : `${ys.join(', ')}: ${n}`;
    }).join(' ');
    if (said) out[place] = out[place] ? `${out[place]} ${said}` : said;
  }
  return out;
}

/** A registry measure by country and year (emissions, refugees): its classes are fixed across years (../views.ts). */
function indicatorLayer(p: ViewPage): LayerFile {
  const c = common();
  const unreported = unreportedText(p);
  const W = VIEWS_TEXT;
  const memberships = blocs();
  // Food crises: the labels for the areas analyses cover ("Gaza Strip only"), keyed for the tooltip's tags.
  const areaTags: Record<string, string> = {};
  // …and the tooltip's words for them, which it says in plain text (tagWords).
  const areaWords: Record<string, string> = {};
  // The tooltip's place notes on these views: the layer's, without the general note on what other sources count for
  // Palestine ("West Bank and Gaza"), which the "Gaza Strip only" tag would contradict.
  const tipPlaceNote = (id: string) => [id === 'PSE' ? null : c.notes[id], placeNote(p, id)].filter(Boolean).join(' ');
  const data: LayerYear[] = p.years.map((year) => {
    const y = p.byYear[year];
    const v: Record<string, Entry> = {};
    const tip: NonNullable<LayerYear['tip']> = {};
    y.rows.forEach((r, i) => {
      const share = p.layer.sums ? shareOf(r.value, y.world) : null;
      // No rank on a neutral layer (documented cyber incidents): the panel shows no "3 of 120".
      // Partial (IPC analyses of some areas) is the one per-place status these views tag in the panel.
      const partial = p.family.id === 'food-crises' && foodTags(r.id, year).includes('partial') ? 'partial' : 0;
      v[r.id] = [classFor(p, r.value), valueText(p, r.value, r.id, year), share ? (y.worldOwn ? W.ofWorld(share) : p.text.totalOf?.panelShare?.(share) ?? W.ofTotal(share)) : '', partial, p.layer.neutral ? 0 : r.rank || i + 1];
      // Food crises: the tooltip says more than the panel: the share "of the total shown", every tag (Part of country,
      // Period ended, the area the analysis covers) and its own notes (../hunger.ts).
      if (p.family.id === 'food-crises') {
        const area = areaAt(r.id, year);
        if (area) areaTags[areaKey(area)] = areaTagHtml(area);
        if (area) areaWords[areaKey(area)] = area;
        const note = [tipPlaceNote(r.id), yearNote(p, r.id, year)].filter(Boolean).join(' ');
        tip[r.id] = { d: share && !y.worldOwn ? p.text.totalOf?.share?.(share) : undefined, t: [...foodTags(r.id, year), ...(area ? [areaKey(area)] : [])].join(' ') || undefined, n: note };
      }
    });
    // Not reported (src/data/not-reported.ts): hatched like "withheld by source", with the layer's own words for it.
    for (const n of unreportedIn(p, year)) v[n.place] ??= [0, unreported!.label, '', 0, 0];
    const bl: Record<string, string> = {};
    for (const [id, members] of memberships) {
      const name = BLOC_TEXT[id] ?? id;
      const inBloc = y.rows.filter((r) => members.includes(r.id));
      const share = p.layer.sums && p.text.bloc ? shareOf(inBloc.reduce((s, r) => s + r.value, 0), y.world) : null;
      bl[id] = !inBloc.length ? W.blocNone(name, year) : share ? p.text.bloc!(name, share, year, asOfDate(p.loaded.indicator.id, year)) : W.blocCount(name, inBloc.length, members.length, year);
    }
    // Refugees: the three groups UNHCR adds together, for each country, this year.
    const more: Record<string, PanelBlock[]> = {};
    for (const r of y.rows) {
      const x = partsOf(p, r.id, year);
      if (!x) continue;
      const f = (v: number) => formatValue(v, { kind: 'count' });
      more[r.id] = [{
        label: PX.block(year), caption: PX.caption,
        rows: [{ name: PX.refugees, value: f(x.refugees) }, { name: PX.asylum, value: f(x.asylum), note: PX.asylumNote }, { name: PX.oipShort, value: f(x.oip) }],
      }];
    }
    if (p.family.id === 'arms') {
      const blocks = armsBlocks(p.id === 'armsexp5', year, y.rows.map((r) => r.id));
      for (const id of new Set([...Object.keys(blocks), ...y.rows.map((r) => r.id)])) {
        const other = otherMeasuresIn(p, year, id);
        if (blocks[id] || other) more[id] = [...(blocks[id] ?? []), ...(other ? [other] : [])];
      }
    }
    if (p.id === 'ictexp') Object.assign(more, ictShares(year, y.rows.map((r) => r.id)));
    if (p.id === 'cyber') Object.assign(more, cyberBlocks(year));
    // The panel's notes for the year; on the food crises views as on main, with the area an analysis covers ("Gaza Strip
    // only", from IPC's list of analyses). The tooltip's are in `tip`.
    const notes = Object.fromEntries(y.rows.flatMap((r) => {
      const n = p.family.id === 'food-crises' ? [panelNote(r.id, year), areaAt(r.id, year)].filter(Boolean).join(' ') : yearNote(p, r.id, year);
      return n ? [[r.id, n]] : [];
    }));
    // Food crises: the analysis behind each figure, its period and whether it is an assessment or a projection.
    const periods = p.family.id === 'food-crises' ? Object.fromEntries(y.rows.flatMap((r) => { const t = periodAt(r.id, year); return t ? [[r.id, t]] : []; })) : {};
    return { year, ...(p.text.period ? { label: p.text.period(year) } : {}), legend: legendOf(p, year), v, order: y.rows.map((r) => r.id), blocs: bl, ...(Object.keys(more).length ? { more } : {}), ...(Object.keys(notes).length ? { notes } : {}), ...(Object.keys(periods).length ? { periods } : {}), ...(Object.keys(tip).length ? { tip } : {}) };
  });
  const notes = { ...c.notes };
  // Food crises: the general note on what other sources count for Palestine ("West Bank and Gaza") would contradict
  // "Gaza Strip only" beside its figures, in the panel as in the tooltip.
  if (p.family.id === 'food-crises') delete notes.PSE;
  for (const id of new Set(p.years.flatMap((yr) => p.byYear[yr].rows.map((r) => r.id)))) {
    const n = placeNote(p, id);
    if (n) notes[id] = notes[id] ? `${notes[id]} ${n}` : n;
  }
  return {
    id: `${p.family.id}-${p.id}`, ...(p.layer.span ? { span: p.layer.span } : {}), name: p.text.title, scale: p.layer.scale, years: p.years, year: p.year, ticks: p.ticks, ends: p.text.ends,
    missing: { none: p.text.none ?? VIEW_TEXT[p.family.id].none ?? W.noData, ...(unreported ? { withheld: unreported.label } : {}), ...(p.family.id === 'food-crises' ? { partial: HUNGER_TEXT.partialLegend } : {}), ...(p.family.id === 'arms' ? { zero: ARMS_TEXT.noDeliveriesLegend } : {}) }, source: creditOf(p), ...(p.layer.neutral ? { unranked: true, caveat: p.text.caveat } : {}),
    text: {
      ...(c.words as LayerFile['text']),
      kicker: `${p.text.title} · {year}`, measure: p.text.measure, shareLabel: p.text.figureLabel, none: p.text.noneIn?.('{year}') ?? W.notListed(0).replace('0', '{year}'),
      withheld: unreported?.label ?? MAP_TEXT.withheldBy, withheldWhy: unreported?.why ?? '', prev: W.prevYear(0, '{value}').replace('0', '{year}'),
      rank: W.rank(0, 1).replace('0', '{rank}').replace('1', '{of}'),
      detailLabel: p.layer.sums ? PT.share : undefined, rankLabel: PT.rank, rankOf: PT.rankOf, statusLabel: PT.status,
      trend: p.layer.span ? PT.periodTrend(p.text.figureLabel, p.layer.span) : PT.figureTrend(p.text.figureLabel), trendCaption: PT.trendCaption, ranking: PT.ranking,
      ...(p.text.barsLabel ? { bars: `${p.text.barsLabel}, {year}` } : {}),
    },
    tags: { ...c.tags, ...areaTags }, names: c.names, hrefs: c.hrefs, slugs: c.slugs, notes, blocs: c.blocs, data,
    ...(p.family.id === 'food-crises' ? { breaks: foodBreaks(p) } : {}),
    ...(p.family.id === 'food-crises' ? { tagWords: { ended: STATUS_TEXT.ended, ...areaWords } } : {}),
    series: seriesOf(p.years.map((year) => Object.fromEntries(p.byYear[year].rows.map((r) => [r.id, r.value])))),
    format: p.format, more: p.family.id === 'space' ? withSpace(viewMore(p)) : p.family.id === 'sanctions' ? withSanctions(viewMore(p), p.id) : p.id === 'outages' ? withOutages(viewMore(p)) : p.id === 'exchanges' ? withExchanges(viewMore(p)) : p.family.id === 'chinese-lending' ? withLending(viewMore(p), p.id) : p.family.id === 'electricity' ? withMix(viewMore(p), p) : p.family.id === 'food-crises' ? withPhases(viewMore(p), p) : CHIP_LAYERS[p.id] ? withSuppliers(viewMore(p), p) : viewMore(p),
    ...(p.id === 'launches' ? { overlays: [launchSites(p)] } : p.id === 'exchanges' ? { overlays: [exchangeMarks()] } : p.id === 'aicompute' ? { overlays: [aiClusters(p)] } : p.id === 'waterstress' ? { overlays: [damMarks()] } : p.family.id === 'arms' ? { overlays: [armsArcs(p)] } : p.id === 'cyber' ? { overlays: [cyberArcs(p)] } : CHIP_LAYERS[p.id] ? { overlays: [chipArcs(p)] } : {}),
  };
}

/** Space: each country's working satellites now, by orbit and constellation, after its other blocks. */
function withSpace(more: Record<string, PanelBlock[]>): Record<string, PanelBlock[]> {
  const S = SPACE_TEXT;
  const date = formatDate(spaceAsOf() ?? '');
  const f = (v: number) => formatValue(v, { kind: 'count' });
  const out = { ...more };
  for (const [id, w] of workingBy()) {
    const cs = Object.entries(w.constellations).sort((a, b) => b[1] - a[1]);
    out[id] = [...(out[id] ?? []), {
      label: `${S.working}: ${f(w.active)}`, caption: S.workingCaption(date),
      rows: [
        ...(['leo', 'meo', 'geo'] as const).filter((k) => w.orbits[k]).map((k) => ({ name: S.orbit[k], value: f(w.orbits[k]) })),
        ...cs.map(([c, n]) => ({ name: S.names[c] ?? c, value: f(n), note: S.constellation })),
      ],
    }];
  }
  return out;
}

/** Arms: for each place, its main partners over the period and, for importers, its suppliers by group (now and, when
 * the data reaches back far enough, in the period before). */
/** Food crises: where each place's trend line in the panel does not join, as indexes into the layer's years: a figure
 *  from an analysis of another population than the year before's, by the tables' rule (coverageChangedAt). */
function foodBreaks(p: ViewPage): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  p.years.forEach((year, i) => {
    if (i === 0) return;
    for (const r of p.byYear[year].rows) if (coverageChangedAt(r.id, year, p.years[i - 1])) (out[r.id] ??= []).push(i);
  });
  return out;
}

/** Food crises: each country's analysis behind its figure in the view's year (the one the map, table and ranked row use),
 *  people by phase, after its other blocks. */
function withPhases(more: Record<string, PanelBlock[]>, p: ViewPage): Record<string, PanelBlock[]> {
  const H = HUNGER_TEXT;
  const out = { ...more };
  for (const { id } of p.byYear[p.year].rows) {
    const a = analysisIn(id, p.year);
    if (!a) continue;
    const f = (v: number) => formatValue(v, { kind: 'count' });
    out[id] = [...(out[id] ?? []), {
      label: H.latest, caption: H.latestCaption(a.system, a.period, monthSpan(a.from, a.to), f(a.analysed), isPartial(a) ? f(a.population!) : null),
      rows: ([5, 4, 3, 2, 1] as const).map((k) => ({ name: H.phase[k], value: f(a.phases[k - 1]), note: a.analysed ? formatValue(a.phases[k - 1] / a.analysed, { kind: 'share' }) : undefined })),
    }];
  }
  return out;
}

/** Electricity: each country's power mix in the default year, in seven groups, largest first, after its other blocks.
 *  One year only: a mix for every year and country would make the layer file several megabytes. */
function withMix(more: Record<string, PanelBlock[]>, p: ViewPage): Record<string, PanelBlock[]> {
  const P = POWER_TEXT;
  const twh = (v: number) => P.twhValue(formatValue(v, { kind: 'number', digits: v < 10 ? 1 : 0 }));
  const out = { ...more };
  for (const { id } of p.byYear[p.year].rows) {
    const m = mixOf(id, p.year);
    if (!m?.total) continue;
    out[id] = [...(out[id] ?? []), {
      label: P.mix(p.year), caption: P.mixCaption,
      rows: [
        ...groupsOf(m).map((g) => ({ name: g.label ?? P.group[g.group], value: formatValue(g.share, { kind: 'share' }), note: twh(g.twh) })),
        { name: P.total, value: twh(m.total) },
      ],
    }];
  }
  return out;
}

function armsBlocks(exports: boolean, end: number, ids: string[]): Record<string, PanelBlock[]> {
  const A = ARMS_TEXT;
  const periods = armsPeriods();
  const now = periods.find((x) => x.end === end)?.pairs;
  if (!now) return {};
  const before = periods.find((x) => x.end === end - SPAN)?.pairs;
  const f = (v: number) => formatValue(v, { kind: 'number', unit: TIV_UNIT });
  const pct = (v: number) => shareOf(v, 1) ?? '';
  const out: Record<string, PanelBlock[]> = {};
  for (const id of ids) {
    const mine = now.filter((x) => (exports ? x.from : x.to) === id);
    const total = mine.reduce((t, x) => t + x.amount, 0);
    const blocks: PanelBlock[] = [];
    if (mine.length) {
      blocks.push({
        label: exports ? A.buyers(armsPeriod(end)) : A.suppliers(armsPeriod(end)), caption: A.partnersCaption(exports),
        rows: mine.slice(0, 5).map((x) => ({ name: nameOf2(exports ? x.to : x.from), value: f(x.amount), note: A.ofTotal(shareOf(x.amount, total) ?? '') })),
        more: mine.length > 5 ? A.morePartners(mine.length - 5) : undefined,
      });
    }
    const mix = exports ? [] : supplierMix(now, id);
    if (mix.length) {
      const was = before ? supplierMix(before, id) : [];
      blocks.push({
        label: A.mix(armsPeriod(end)), caption: A.mixCaption,
        rows: mix.map((g) => {
          const w = was.find((x) => x.group === g.group);
          return { name: A.group[g.group], value: pct(g.share), note: before ? A.then(pct(w?.share ?? 0), armsPeriod(end - SPAN)) : undefined };
        }),
      });
    }
    if (blocks.length) out[id] = blocks;
  }
  return out;
}

/** A cyber breakdown row's name: who the incidents were attributed to; a state in its own country says so. */
function cyberWho(t: Tally, place: string): string {
  const w = t.who;
  if ('state' in w) {
    const n = inSentence(nameOf2(w.state));
    return CYBER_TEXT.toState(w.state === place ? CYBER_TEXT.ownState(n) : n);
  }
  return 'affiliated' in w ? CYBER_TEXT.toAffiliated(inSentence(nameOf2(w.affiliated))) : 'group' in w ? CYBER_TEXT.toGroup(w.group) : 'other' in w ? CYBER_TEXT.other : CYBER_TEXT.none;
}

/** Who attributed a row's incidents ("by …", "claimed by the actor itself"). */
const cyberNote = (t: Tally) => CYBER_TEXT.by(basesOf(t.by)) || undefined;

const CYBER_ROWS = 6;
/** Cyber incidents: for each country in the year, the incidents affecting it by who they were attributed to (every
 *  attribution, "Not attributed" its own row), then the incidents attributed to it and to groups EuRepoC links to it,
 *  by the country affected. */
function cyberBlocks(year: number): Record<string, PanelBlock[]> {
  const c = cyberData();
  if (!c) return {};
  const f = (v: number) => formatValue(v, { kind: 'count' });
  const out: Record<string, PanelBlock[]> = {};
  const inYear = c.incidents.filter((i) => i.year === year);
  const affected = new Set(inYear.flatMap((i) => i.receivers));
  const attributed = new Set(inYear.flatMap((i) => i.attributions.flatMap((a) => a.states)));
  const block = (label: string, caption: string, rows: Tally[], name: (t: Tally) => string): PanelBlock => ({
    label, caption,
    rows: rows.slice(0, CYBER_ROWS).map((t) => ({ name: name(t), value: f(t.n), note: cyberNote(t) })),
    more: rows.length > CYBER_ROWS ? CYBER_TEXT.more(rows.length - CYBER_ROWS) : undefined,
  });
  for (const id of new Set([...affected, ...attributed])) {
    const blocks: PanelBlock[] = [];
    const own = inSentence(nameOf2(id));
    const rows = affected.has(id) ? affecting(c, id, year) : [];
    if (rows.length) blocks.push(block(CYBER_TEXT.affecting(year), CYBER_TEXT.affectingCaption, rows, (t) => cyberWho(t, id)));
    // The rows' `who` is the country affected; the state's own country is marked as such.
    const to = (t: Tally) => (placeOf(t.who) === id ? CYBER_TEXT.ownState(nameOf2(id)) : nameOf2(placeOf(t.who) ?? ''));
    const direct = attributed.has(id) ? attributedTo(c, id, year) : [];
    if (direct.length) blocks.push(block(CYBER_TEXT.attributedTo(own, year), CYBER_TEXT.attributedCaption, direct, to));
    const linked = attributed.has(id) ? attributedTo(c, id, year, true) : [];
    if (linked.length) blocks.push(block(CYBER_TEXT.affiliatedTo(own, year), CYBER_TEXT.affiliatedCaption, linked, to));
    if (blocks.length) out[id] = blocks;
  }
  return out;
}

/** Cyber incidents: each year's 12 largest state → affected country pairs as arcs, in their year. Attributions to a
 *  state itself only: not to state-affiliated groups, and not in the state's own country. */
function cyberArcs(p: ViewPage): Overlay {
  const c = cyberData();
  const at = anchors();
  const items: Arc[] = !c ? [] : p.years.flatMap((year, i) => cyberPairs(c, year).filter((q) => !ownState(q) && at[q.from] && at[q.to]).slice(0, 12).map((q) => ({
    p: arcXY(at[q.from], at[q.to]), w: q.n, m: 2 ** i,
    tip: CYBER_TEXT.arcTip(inSentence(nameOf2(q.from)), nameOf2(q.to), formatValue(q.n, { kind: 'count' }), year, CYBER_TEXT.by(basesOf(q.by))),
  })));
  return { id: 'cyber', kind: 'arcs', label: CYBER_TEXT.arcs, items };
}

/** Arms: the largest flows of each period as arcs, shown with the period they belong to. */
function armsArcs(p: ViewPage): Overlay {
  const at = anchors();
  const items: Arc[] = armsPeriods().filter((x) => p.years.includes(x.end)).flatMap((x) => {
    const bit = 2 ** p.years.indexOf(x.end);
    return x.pairs.filter((q: Pair) => at[q.from] && at[q.to]).slice(0, 15).map((q) => ({
      p: arcXY(at[q.from], at[q.to]), w: q.amount, m: bit,
      tip: ARMS_TEXT.arcTip(nameOf2(q.from), nameOf2(q.to), formatValue(q.amount, { kind: 'number', unit: TIV_UNIT }), armsPeriod(x.end)),
    }));
  });
  return { id: 'arms', kind: 'arcs', label: ARMS_TEXT.arcs, items };
}

const chipFlowsOf = (p: ViewPage) => chipFlowsFor(p.id);

/** Chips: each year's 20 largest flows, supplier to buyer, shown in their year. */
function chipArcs(p: ViewPage): Overlay {
  const at = anchors();
  const all = chipFlowsOf(p);
  const items: Arc[] = p.years.flatMap((year, i) => all.filter((f) => f.year === year && at[f.from] && at[f.to]).slice(0, 20).map((f) => ({
    p: arcXY(at[f.from], at[f.to]), w: f.amount, m: 2 ** i,
    tip: AI_TEXT.arcTip(nameOf2(f.from), nameOf2(f.to), formatValue(f.amount, { kind: 'money' }), year),
  })));
  return { id: p.id, kind: 'arcs', label: AI_TEXT.arcs, items };
}

/** Chips: a buyer's main suppliers in the latest year, after its other blocks. */
function withSuppliers(more: Record<string, PanelBlock[]>, p: ViewPage): Record<string, PanelBlock[]> {
  const all = chipFlowsOf(p).filter((f) => f.year === p.year);
  const out = { ...more };
  for (const id of new Set(all.map((f) => f.to))) {
    const mine = all.filter((f) => f.to === id);
    const total = mine.reduce((t, f) => t + f.amount, 0);
    out[id] = [...(out[id] ?? []), {
      label: AI_TEXT.suppliers(p.year), caption: AI_TEXT.suppliersCaption,
      rows: mine.slice(0, 5).map((f) => ({ name: nameOf2(f.from), value: formatValue(f.amount, { kind: 'money' }), note: shareOf(f.amount, total) ?? undefined })),
      more: mine.length > 5 ? AI_TEXT.moreSuppliers(mine.length - 5) : undefined,
    }];
  }
  return out;
}

/** Water stress: the largest dams, those holding at least 1 km³, sized by reservoir. */
function damMarks(): Overlay {
  const D = DAMS_TEXT;
  const items: Point[] = largeDams(1000).map((d) => ({
    at: toMap(d.lon!, d.lat!), r: Math.min(12, 2 + Math.sqrt((d.capacity ?? 0) / 1000) * 0.9),
    tip: D.tip(d.name, d.river, d.place ? nameOf2(d.place) : '', d.year ? String(d.year) : '', capacityText(d)),
  }));
  return { id: 'dams', kind: 'points', label: D.mark, symbol: 'triangle', items };
}

/** Chinese lending: each country's commitments by sector and kind of flow, and its largest projects (of the layer's sector). */
function withLending(more: Record<string, PanelBlock[]>, layer: string): Record<string, PanelBlock[]> {
  const T = LENDING_TEXT;
  const l = lendingOf();
  if (!l) return more;
  const group = layer === 'lendall' ? null : layer.slice(4);
  const f = (v: number) => formatValue(v, { kind: 'money' });
  const out = { ...more };
  for (const [id, by] of Object.entries(l.bySector)) {
    const projects = (l.top[id] ?? []).filter((x) => !group || x.group === group).slice(0, 5);
    out[id] = [
      { label: T.bySector, caption: T.bySectorCaption, rows: Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ name: T.sector[k] ?? k, value: f(v) })) },
      { label: T.byClass, caption: T.byClassCaption, rows: Object.entries(l.byClass[id] ?? {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ name: T.flow[k] ?? k, value: f(v) })) },
      ...(projects.length ? [{ label: T.projects, caption: T.projectsCaption, rows: projects.map((x) => ({ name: x.title, value: f(x.amount), note: String(x.year) })) }] : []),
      ...(out[id] ?? []),
    ];
  }
  return out;
}

/** ICT service exports: the same exports as a share of each country's service exports, in the year shown. */
function ictShares(year: number, ids: string[]): Record<string, PanelBlock[]> {
  const s = indicator('ictshare')?.values ?? {};
  const out: Record<string, PanelBlock[]> = {};
  for (const id of ids) {
    const v = s[id]?.[year];
    if (v !== undefined) out[id] = [{ label: ICT_TEXT.block(year), caption: ICT_TEXT.caption, rows: [{ name: ICT_TEXT.name, value: formatValue(v, { kind: 'share' }) }] }];
  }
  return out;
}

const outageData = shared(outages);
/** Outages: each country's latest outages, newest first. */
function withOutages(more: Record<string, PanelBlock[]>): Record<string, PanelBlock[]> {
  const O = OUTAGE_TEXT;
  const all = outageData() ?? [];
  const latest = all[0]?.start ?? '';
  const cut = new Date(Date.parse(latest) - 30 * 86_400_000).toISOString();
  const by = new Map<string, Outage[]>();
  for (const o of all) by.set(o.place, [...(by.get(o.place) ?? []), o]);
  const out = { ...more };
  for (const [id, os] of by) {
    out[id] = [{
      label: O.recent, caption: `${O.recentCaption} ${O.last30(os.filter((o) => o.start >= cut).length)}.`,
      rows: os.slice(0, 5).map((o) => ({ name: `${formatDate(o.start.slice(0, 10))}, ${o.start.slice(11, 16)}`, value: O.hours(o.hours) })),
      more: os.length > 5 ? O.more(os.length - 5) : undefined,
    }, ...(out[id] ?? [])];
  }
  return out;
}

const sanctionsData = shared(sanctions);
/** Sanctions: each country's listings by list, by kind of target, and the main programmes (of the layer's list). */
function withSanctions(more: Record<string, PanelBlock[]>, layer: string): Record<string, PanelBlock[]> {
  const S = SANCTIONS_TEXT;
  const d = sanctionsData();
  if (!d) return more;
  const only = ({ sanctionsus: 'US', sanctionseu: 'EU', sanctionsuk: 'UK' } as Record<string, string>)[layer];
  const f = (v: number) => formatValue(v, { kind: 'count' });
  const out = { ...more };
  for (const [id, c] of Object.entries(d.byPlace)) {
    const progs = Object.entries(c.byProgramme).filter(([k]) => !only || k.startsWith(`${only}|`)).sort((a, b) => b[1] - a[1]);
    out[id] = [
      { label: S.byList, caption: S.byListCaption, rows: LISTS.map((l) => ({ name: S.list[l], value: f(c.byList[l]) })) },
      ...(only ? [] : [{ label: S.byType, rows: (['person', 'entity', 'vessel', 'aircraft'] as const).filter((t) => c.byType[t]).map((t) => ({ name: S.type[t], value: f(c.byType[t]!) })) }]),
      ...(progs.length ? [{
        label: S.programmes, caption: S.programmesCaption,
        rows: progs.slice(0, 5).map(([k, n]) => ({ name: only ? k.split('|')[1] : `${S.list[k.split('|')[0]]}: ${k.split('|')[1]}`, value: f(n) })),
        more: progs.length > 5 ? S.morePrograms(progs.length - 5) : undefined,
      }] : []),
      ...(out[id] ?? []),
    ];
  }
  return out;
}

/** AI computing power: a mark for each known supercomputer with a location, sized by its power. */
function aiClusters(p: ViewPage): Overlay {
  const items: Point[] = clustersAt(p.year).filter((c) => c.lat !== null && c.lon !== null).map((c) => ({
    at: toMap(c.lon!, c.lat!), r: Math.min(14, 2.5 + Math.sqrt(c.h100e / 1000)),
    tip: AI_TEXT.tip(c.name, c.owner, formatValue(c.h100e, { kind: 'count' }), c.start.slice(0, 4)),
  }));
  return { id: 'clusters', kind: 'points', label: AI_TEXT.mark, symbol: 'hollow', items };
}

/** Launches: a mark for each site in each year it launched, sized by its launches that year. */
function launchSites(p: ViewPage): Overlay {
  const S = SPACE_TEXT;
  const items: Point[] = p.years.flatMap((year, i) => sitesIn(year).map((x) => ({
    at: toMap(x.lon, x.lat), r: Math.min(14, 3 + Math.sqrt(x.n) * 1.4), m: 2 ** i,
    tip: S.siteTip(x.name, formatValue(x.n, { kind: 'count' }), year),
  })));
  return { id: 'sites', kind: 'points', label: S.sitesMark, symbol: 'hollow', items };
}

/** Exchange points: a mark at each exchange's first listed facility with a location, sized by networks connected. */
function exchangeMarks(): Overlay {
  const X = EXCHANGE_TEXT;
  const items: Point[] = exchangeList().filter((x) => x.at).map((x) => ({
    at: toMap(x.at!.lon, x.at!.lat), r: Math.min(14, 2 + Math.sqrt(x.networks) / 3),
    tip: X.tip(x.name, x.city, x.networks, formatValue(x.networks, { kind: 'count' })),
  }));
  return { id: 'exchanges', kind: 'points', label: X.mark, symbol: 'hollow', items };
}

/** Exchange points: a country's exchanges by networks connected, before its other blocks. */
function withExchanges(more: Record<string, PanelBlock[]>): Record<string, PanelBlock[]> {
  const X = EXCHANGE_TEXT;
  const out = { ...more };
  for (const id of new Set(exchangeList().map((x) => x.place))) {
    const xs = exchangesIn(id);
    out[id] = [{
      label: X.block, caption: X.blockCaption,
      rows: xs.slice(0, 5).map((x) => ({ name: x.name, value: formatValue(x.networks, { kind: 'count' }), note: x.city || undefined })),
      more: xs.length > 5 ? X.more(xs.length - 5) : undefined,
    }, ...(out[id] ?? [])];
  }
  return out;
}

/** A place's figures on the family's other layers for the same period, named by it ("2021–2025"), for views of period totals. */
function otherMeasuresIn(p: ViewPage, year: number, id: string): PanelBlock | null {
  const rows = familyPages(p.family.id).filter((o) => o.id !== p.id && o.byYear[year]).flatMap((o) => {
    const y = o.byYear[year];
    const i = y.rows.findIndex((r) => r.id === id);
    return i < 0 ? [] : [{ name: o.text.title, value: valueText(o, y.rows[i].value), href: live(`view:${o.family.id}:${o.id}`)?.path, note: `${yearText(o, year)}, ${VIEWS_TEXT.rank(i + 1, y.rows.length).toLowerCase()}` }];
  });
  return rows.length ? { label: PT.otherMeasures, caption: PT.otherMeasuresCaption, rows } : null;
}

/** For each place on a registry view: its figures on the family's other layers, and for refugees its main partners. */
function viewMore(p: ViewPage): Record<string, PanelBlock[]> {
  const out: Record<string, PanelBlock[]> = {};
  // A view of period totals (arms) shows its other measures per period, beside the period's own blocks (otherMeasuresIn).
  const others = p.layer.span ? [] : familyPages(p.family.id).filter((o) => o.id !== p.id);
  const fl = refugeeFlows();
  const ids = new Set(p.years.flatMap((y) => p.byYear[y].rows.map((r) => r.id)));
  for (const id of ids) {
    const blocks: PanelBlock[] = [];
    const rows = others.flatMap((o) => {
      const y = o.byYear[o.year];
      const i = y.rows.findIndex((r) => r.id === id);
      return i < 0 ? [] : [{ name: o.text.title, value: valueText(o, y.rows[i].value), href: live(`view:${o.family.id}:${o.id}`)?.path, note: `${o.year}, ${VIEWS_TEXT.rank(i + 1, y.rows.length).toLowerCase()}` }];
    });
    if (rows.length) blocks.push({ label: PT.otherMeasures, caption: PT.otherMeasuresCaption, rows });
    if (fl && (p.id === 'refout' || p.id === 'refin' || p.id === 'refinpc')) {
      const out_ = p.id === 'refout';
      const pairs = fl.pairs.filter((x) => (out_ ? x.from : x.to) === id && x.amount > 0).sort((a, b) => b.amount - a.amount);
      const total = pairs.reduce((t, x) => t + x.amount, 0);
      if (pairs.length) {
        blocks.push({
          label: out_ ? PT.fledTo(fl.period) : PT.cameFrom(fl.period), caption: PT.partnersCaption,
          rows: pairs.slice(0, 5).map((x) => ({ name: nameOf2(out_ ? x.to : x.from), value: formatValue(x.amount, fl.format), note: PT.ofTotal(shareOf(x.amount, total) ?? '') })),
          more: pairs.length > 5 ? PT.morePartners(pairs.length - 5) : undefined,
        });
      }
    }
    if (blocks.length) out[id] = blocks;
  }
  return out;
}
const refugeeFlows = shared((raw) => loadFlows(raw, 'refugees'));

/** Alerts by country over the last 30, 90 and 365 days (GDACS), with the alerts (or, for earthquakes, USGS quakes) as marks. */
function disasterLayer(p: DisasterPage): LayerFile {
  const c = common();
  const D = DISASTERS_TEXT;
  const memberships = blocs();
  const data: LayerYear[] = p.periods.map((per) => {
    const v: Record<string, Entry> = {};
    per.rows.forEach((r, i) => {
      v[r.id] = [countClass(r.n), D.alerts(r.n), D.levelParts(r.red, r.orange, null), 0, i + 1];
    });
    const bl: Record<string, string> = {};
    for (const [id, members] of memberships) {
      const n = per.alerts.filter((h) => h.places.some((x) => members.includes(x))).length;
      bl[id] = D.blocLine(BLOC_TEXT[id] ?? id, n, per.rows.filter((r) => members.includes(r.id)).length, per.days);
    }
    // A selected country's own alerts in the period, by kind and newest first; on the earthquakes page its largest quakes.
    const more: Record<string, PanelBlock[]> = {};
    for (const r of per.rows) {
      const mine = per.alerts.filter((h) => h.places.includes(r.id));
      const blocks: PanelBlock[] = [];
      if (!p.kind) {
        const k = new Map<string, number>();
        for (const h of mine) k.set(h.kind, (k.get(h.kind) ?? 0) + 1);
        blocks.push({ label: D.kindsBlock, rows: [...k].sort((a, b) => b[1] - a[1]).map(([kind, n]) => ({ name: KIND_TEXT[kind].pick, value: String(n), href: live(`view:disasters:${kind}`)?.path })) });
      }
      blocks.push({
        label: D.alertsBlock, caption: D.alertsCaption(per.days),
        rows: mine.slice(0, 6).map((h) => ({ name: h.name, value: D.level(h.alert), note: daysText(h, formatDate) })),
        more: mine.length > 6 ? D.andMore(mine.length - 6) : undefined,
      });
      more[r.id] = blocks;
    }
    if (p.kind === 'EQ') {
      const byPlace = new Map<string, Hazard[]>();
      for (const q of per.quakes) if (q.place) byPlace.set(q.place, [...(byPlace.get(q.place) ?? []), q]);
      for (const [id, qs] of byPlace) {
        (more[id] ??= []).push({
          label: D.quakesBlock, caption: D.quakesCaption(per.days),
          rows: qs.slice(0, 5).map((q) => ({ name: q.name.replace(/^M [\d.]+ - /, ''), value: `M ${q.mag!.toFixed(1)}`, note: formatDate(q.from) })),
          more: qs.length > 5 ? D.andMore(qs.length - 5) : undefined,
        });
      }
    }
    return { year: per.days, label: D.last(per.days), legend: D.legend(per.days), v, order: per.rows.map((r) => r.id), blocs: bl, more };
  });
  // A mark shows in the periods whose list has it: bit i for period i.
  const mask = (h: Hazard, pick: (i: number) => Hazard[]) => p.periods.reduce((m, _, i) => (pick(i).includes(h) ? m | (1 << i) : m), 0);
  const where = (h: Hazard) => (h.places.length ? list(h.places.map((x, i) => inSentence(nameOf2(x), i === 0))) : D.atSea);
  const overlays: Overlay[] = [];
  if (p.kind === 'EQ') {
    const all = p.periods.at(-1)!.quakes;
    overlays.push({
      id: 'quakes', kind: 'points', label: D.marks.quake, symbol: 'hollow',
      items: all.map((q): Point => ({
        at: toMap(q.lon, q.lat), r: Math.max(3, ((q.mag ?? 5.5) - 5) * 4 + 1), m: mask(q, (i) => p.periods[i].quakes),
        tip: D.tipQuake(q.name, formatDate(q.from), q.depth != null ? D.km(Math.round(q.depth)) : '', q.pager ? `PAGER: ${D.level(q.pager).toLowerCase()}` : ''),
      })),
    });
  } else {
    const seen = new Set<Hazard>();
    for (const per of p.periods) for (const h of [...per.alerts, ...per.green]) seen.add(h);
    const symbols = { red: 'triangle', orange: 'diamond', green: 'dot' } as const;
    for (const level of ['green', 'orange', 'red'] as const) {
      const items = [...seen].filter((h) => h.alert === level).map((h): Point => ({
        at: toMap(h.lon, h.lat), r: 3.5, m: mask(h, (i) => (level === 'green' ? p.periods[i].green : p.periods[i].alerts)),
        tip: D.tipAlert(h.name, D.levelAlert(level), daysText(h, formatDate), where(h), h.severity),
      }));
      if (items.length) overlays.push({ id: `alerts-${level}`, kind: 'points', label: D.marks[level], symbol: symbols[level], items });
    }
  }
  const title = KIND_TEXT[p.id].title;
  return {
    id: `disasters-${p.id}`, name: title, scale: 'seq', axis: 'days', years: p.periods.map((x) => x.days), year: p.days, ticks: D.ticks,
    missing: { none: D.none }, source: p.kind === 'EQ' ? 'GDACS; USGS' : 'GDACS',
    text: {
      ...(c.words as LayerFile['text']),
      kicker: `${title} · {year}`, measure: '', shareLabel: D.figureLabel, none: D.noneIn,
      withheld: MAP_TEXT.withheldBy, withheldWhy: '', prev: '{year}: {value}', rank: VIEWS_TEXT.rank(0, 1).replace('0', '{rank}').replace('1', '{of}'),
      movedYear: D.movedDays,
      detailLabel: D.byLevel, rankLabel: PT.rank, rankOf: PT.rankOf, ranking: D.rankingIn,
    },
    tags: c.tags, names: c.names, hrefs: c.hrefs, slugs: c.slugs, notes: c.notes, blocs: c.blocs, data,
    series: seriesOf(p.periods.map((x) => Object.fromEntries(x.rows.map((r) => [r.id, r.n])))), format: { kind: 'count' },
    // Red marks last, so they sit on top.
    overlays,
  };
}
/** Conflict (UCDP): countries shaded by deaths over the 12 months to each month (fewer at the start of the data, and
 *  each month's words name its own window), that month's events as marks (one shape per kind of violence, added up
 *  within cells of a degree), the slider stepping through months. */
function conflictLayer(): LayerFile {
  const c = common();
  const C = CONFLICT_TEXT;
  const p = conflictPage()!;
  const memberships = blocs();
  const count = (v: number) => formatValue(v, { kind: 'count' });
  // Each country's deaths by conflict in each month, for the panel's main conflicts over each month's window.
  const byMonth = new Map<number, Map<string, Map<string, number>>>();
  for (const m of p.months) {
    const at = new Map<string, Map<string, number>>();
    for (const e of m.events) {
      if (!e.place || !e.deaths) continue;
      const by = at.get(e.place) ?? new Map<string, number>();
      by.set(e.conflict, (by.get(e.conflict) ?? 0) + e.deaths);
      at.set(e.place, by);
    }
    byMonth.set(m.n, at);
  }
  const data: LayerYear[] = p.months.map((m) => {
    const label = monthText(m.n);
    const w = windowOf(m);
    const v: Record<string, Entry> = {};
    m.rows.forEach((r, i) => {
      v[r.id] = [deathClass(r.deaths), C.deathsOne(r.deaths, count(r.deaths)), r.deaths ? formatValue(r.civilians / r.deaths, { kind: 'share' }) : '', m.preliminary ? 'preliminary' : 0, i + 1];
    });
    const bl: Record<string, string> = {};
    for (const [id, members] of memberships) {
      const n = m.rows.filter((r) => members.includes(r.id)).reduce((t, r) => t + r.deaths, 0);
      bl[id] = n ? C.blocLine(BLOC_TEXT[id] ?? id, count(n), w.phrase) : C.blocNone(BLOC_TEXT[id] ?? id, w.phrase);
    }
    // A selected country's main conflicts over this month's window.
    const more: Record<string, PanelBlock[]> = {};
    for (const r of m.rows) {
      const by = new Map<string, number>();
      for (let k = m.from; k <= m.n; k++) for (const [name, d] of byMonth.get(k)?.get(r.id) ?? []) by.set(name, (by.get(name) ?? 0) + d);
      const top = [...by].sort((a, b) => b[1] - a[1]);
      if (!top.length) continue;
      more[r.id] = [{
        label: C.panelMain(w.label), caption: C.panelMainCaption(w.phrase),
        rows: top.slice(0, 5).map(([name, d]) => ({ name, value: count(d) })),
        more: top.length > 5 ? C.andMore(top.length - 5) : undefined,
      }];
    }
    return {
      year: m.n, label, ...(m.preliminary ? { status: 'preliminary' as const } : {}), legend: C.legend(w.label), v, order: m.rows.map((r) => r.id), blocs: bl,
      text: { measure: C.measure(w.phrase), shareLabel: C.key12(w.label), none: C.noneIn(w.phrase) }, missing: `${C.noneIn(w.phrase)}. ${C.noDeathNote}`, period: w.label,
      legendLead: C.legendKey(w.label, label),
      ...(m.firstCandidate !== null ? { legendNote: C.includesPrelim(monthText(m.firstCandidate, true)) } : {}),
      ...(Object.keys(more).length ? { more } : {}),
    };
  });
  const latest = p.byMonth[p.month];
  const symbols = { 1: 'dot', 2: 'triangle', 3: 'diamond' } as const;
  const overlays: Overlay[] = VIOLENCE.map((k) => ({
    id: `conflict-${k}`, kind: 'points' as const, label: C.mark(k), symbol: symbols[k],
    // Rounded and without the month in the tip (the kicker says it): live data has tens of thousands of events.
    items: p.months.flatMap((m, i) => cells(m.events, k).filter((x) => x.deaths > 0).map((x): Point => ({
      at: toMap(x.lon, x.lat).map((v) => Math.round(v * 1000) / 1000) as [number, number], r: Math.round(Math.min(18, 2.5 + Math.sqrt(x.deaths) * 0.6) * 10) / 10, i,
      tip: C.tip(x.conflict, C.deathsOne(x.deaths, count(x.deaths)), x.events),
    }))),
  }));
  return {
    id: 'conflict', name: C.title, scale: 'seq', axis: 'months', years: p.months.map((m) => m.n), year: p.month, ticks: C.ticks,
    missing: { none: VIEWS_TEXT.noData }, source: 'UCDP',
    text: {
      ...(c.words as LayerFile['text']),
      // Each month's own (LayerYear.text) name its window; these are the latest month's. The month before is named by
      // its window alone ("Deaths, Oct 2025–Sep 2026").
      kicker: `${C.title} · {year}`, measure: C.measure(windowOf(latest).phrase), shareLabel: C.key12(windowOf(latest).label), none: C.noneIn(windowOf(latest).phrase), inYear: '{label}',
      withheld: MAP_TEXT.withheldBy, withheldWhy: '', prev: '{year}: {value}', rank: VIEWS_TEXT.rank(0, 1).replace('0', '{rank}').replace('1', '{of}'),
      movedYear: C.movedMonth,
      detailLabel: C.civShare, rankLabel: PT.rank, rankOf: PT.rankOf, statusLabel: PT.status,
      trend: C.trend, trendCaption: C.trendCaption, ranking: PT.ranking,
    },
    // UCDP's own notes after the general ones (Crimea; Gaza and the West Bank counted under Palestine). Palestine's general
    // note says what other sources call it, which this map does not use, so UCDP's stands alone there.
    tags: c.tags, names: c.names, hrefs: c.hrefs, slugs: c.slugs, blocs: c.blocs, data,
    notes: { ...c.notes, ...Object.fromEntries([...new Set(NOTES.filter((n) => n.source === 'ucdp').map((n) => n.place))]
      .map((id) => [id, [id === 'PSE' ? '' : c.notes[id], ...ownNotes('ucdp', id)].filter(Boolean).join(' ')])) },
    series: seriesOf(p.months.map((m) => Object.fromEntries(m.rows.map((r) => [r.id, r.deaths])))), format: { kind: 'count' },
    // The trend draws full 12-month windows only: the shorter ones at the start of the data would read as a rise.
    trendFrom: Math.max(0, p.months.findIndex((m) => m.months12 === 12)),
    // A country's main conflicts before the ranking around it, in view in the desktop panel without scrolling.
    moreFirst: true,
    overlays,
  };
}

/** A commodity's production, use or net trade by country and year (FAOSTAT); on a crop's trade map, its largest flows. */
function foodLayer(p: FoodPage): LayerFile {
  const c = common();
  const F = FOOD_TEXT;
  const L = F.layer[p.layer];
  const T = p.text;
  const trade = p.layer === 'trade';
  const memberships = blocs();
  const data: LayerYear[] = p.years.map((year) => {
    const y = p.byYear[year];
    const v: Record<string, Entry> = {};
    y.rows.forEach((r, i) => {
      const est = foodEstimated(p, r.id, year) ? 'estimate' : 0;
      v[r.id] = trade ? [foodClass(p, r.value, y.world), netText(r.value), '', est, i + 1] : [foodClass(p, r.value, y.world), foodShare(r.value, y.world) ?? '', mt(r.value), est, i + 1];
    });
    for (const n of y.notYet) v[n.id] = [-1, F.notYet, F.lastFigure(n.year, foodValue(p, n.value)), 0, 0];
    const bl: Record<string, string> = {};
    for (const [id, members] of memberships) {
      const name = BLOC_TEXT[id] ?? id;
      const inBloc = y.rows.filter((r) => members.includes(r.id));
      const sum = inBloc.reduce((t, r) => t + r.value, 0);
      bl[id] = !inBloc.length ? F.blocNone(name, year)
        : trade ? F.bloc.trade(name, mt(Math.abs(sum)), sum >= 0, T.name, year)
        : F.bloc[p.layer as 'production' | 'use'](name, foodShare(sum, y.world) ?? '', T.name, year);
    }
    return { year, legend: L.legend(year), v, order: y.rows.map((r) => r.id), blocs: bl };
  });
  const overlays: Overlay[] = [];
  if (p.flows.length && p.flowYear) {
    const at = anchors();
    const items = p.flows.filter((f) => at[f.from] && at[f.to]).slice(0, TOP_FLOWS)
      .map((f) => ({ p: arcXY(at[f.from], at[f.to]), w: f.amount, tip: F.flowTip(nameOf2(f.from), nameOf2(f.to), mt(f.amount), p.flowYear!) }));
    overlays.push({ id: 'flows', kind: 'arcs', label: F.flowsMark, year: p.flowYear, items });
  }
  return {
    id: `food-${p.id}`, name: L.title(T.pick), scale: trade ? 'div' : 'seq', years: p.years, year: p.year, ticks: p.ticks, ends: trade ? F.ends : undefined,
    missing: { none: F.none, notyet: data.some((d) => Object.values(d.v).some((e) => e[0] === -1)) ? F.notYetLegend : undefined }, source: p.flows.length && !p.crop ? `${sourceOf(p)}; ${F.sourceFertFlows}` : sourceOf(p),
    text: {
      ...(c.words as LayerFile['text']),
      kicker: `${L.title(T.pick)} · {year}`, measure: L.measure, shareLabel: trade ? L.figure : F.share, none: F.notListed(0).replace('0', '{year}'),
      withheld: MAP_TEXT.withheldBy, withheldWhy: '', prev: '{year}: {value}', rank: VIEWS_TEXT.rank(0, 1).replace('0', '{rank}').replace('1', '{of}'),
      detailLabel: trade ? undefined : L.figure, rankLabel: F.rank, rankOf: F.rankOf, statusLabel: F.status,
      trend: F.trend(L.figure), trendCaption: F.trendCaption, ranking: F.ranking,
    },
    tags: c.tags, names: c.names, hrefs: c.hrefs, slugs: c.slugs, notes: withFoodNotes(c.notes, p), blocs: c.blocs, data,
    series: seriesOf(p.years.map((year) => Object.fromEntries(p.byYear[year].rows.map((r) => [r.id, r.value])))),
    format: { kind: 'mt' }, more: foodMore(p),
    ...(overlays.length ? { overlays } : {}),
  };
}

/** Oil or gas production, consumption, net trade or reserves by country and year (EIA); on a trade map, Comtrade's largest flows. */
function energyLayer(p: EnergyPage): LayerFile {
  const c = common();
  const E = ENERGY_TEXT;
  const L = E.layer[p.layer];
  const T = p.text;
  const trade = p.layer === 'trade';
  const a = (v: number) => energyAmount(p.fuel, p.layer, v);
  const memberships = blocs();
  const data: LayerYear[] = p.years.map((year) => {
    const y = p.byYear[year];
    const v: Record<string, Entry> = {};
    // EIA's latest year is preliminary: the slider, the panel and a figure kept in the Atlas say so.
    const pre = isPreliminary(p, year) ? 'preliminary' as const : 0;
    y.rows.forEach((r, i) => {
      v[r.id] = trade ? [energyClass(p, r.value, y.world), energyValue(p, r.value), '', pre, i + 1] : [energyClass(p, r.value, y.world), energyShare(r.value, y.world) ?? '', a(r.value), pre, i + 1];
    });
    for (const n of y.notYet) v[n.id] = [-1, E.notYet, E.lastFigure(n.year, energyValue(p, n.value)), 0, 0];
    const bl: Record<string, string> = {};
    for (const [id, members] of memberships) {
      const name = BLOC_TEXT[id] ?? id;
      const inBloc = y.rows.filter((r) => members.includes(r.id));
      const sum = inBloc.reduce((t, r) => t + r.value, 0);
      bl[id] = !inBloc.length ? E.blocNone(name, year)
        : trade ? E.bloc.trade(name, a(Math.abs(sum)), sum >= 0, T.name, year)
        : E.bloc[p.layer as 'production' | 'consumption' | 'reserves'](name, energyShare(sum, y.world) ?? '', T.name, year, y.worldOwn);
    }
    return { year, ...(pre ? { status: pre } : {}), legend: trade ? E.layer.trade.legend(year, E.tradeUnit[p.fuel]) : layerText(p, year).legend(year), v, order: y.rows.map((r) => r.id), blocs: bl };
  });
  const overlays: Overlay[] = [];
  if (p.flows.length && p.flowYear) {
    const at = anchors();
    const kinds = p.fuel === 'gas' ? (['pipe', 'lng'] as const) : ([undefined] as const);
    for (const kind of kinds) {
      const items = p.flows.filter((f) => f.kind === kind && at[f.from] && at[f.to]).slice(0, ENERGY_TOP)
        .map((f) => ({ p: arcXY(at[f.from], at[f.to]), w: f.amount, tip: E.flowTip(nameOf2(f.from), nameOf2(f.to), energyAmount(p.fuel, 'production', f.amount), p.flowYear!, kind && E.kind[kind], viaEia(f)) }));
      if (!items.length) continue;
      overlays.push({ id: `flows-${kind ?? 'all'}`, kind: 'arcs', label: E.marks[kind ?? 'flows'], year: p.flowYear, ...(kind === 'lng' ? { dashed: true } : {}), items });
    }
  }
  const unit = p.layer === 'reserves' ? (p.fuel === 'oil' ? 'bn barrels' : 'tcm') : p.fuel === 'oil' ? 'kb/d' : 'bcm';
  return {
    id: `energy-${p.id}`, name: L.title(T.pick), scale: trade ? 'div' : 'seq', years: p.years, year: p.year, ticks: p.ticks, ends: trade ? E.ends : undefined,
    missing: { none: E.none, notyet: data.some((d) => Object.values(d.v).some((e) => e[0] === -1)) ? E.notYetLegend : undefined },
    source: overlays.length ? `${E.source}; ${E.sourceFlows(p.fuel, pageUs(p))}` : E.source,
    text: {
      ...(c.words as LayerFile['text']),
      kicker: `${L.title(T.pick)} · {year}`, measure: layerText(p).measure, shareLabel: trade ? L.figure : shareHead(p), none: E.notListed(0).replace('0', '{year}'),
      withheld: MAP_TEXT.withheldBy, withheldWhy: '', prev: '{year}: {value}', rank: VIEWS_TEXT.rank(0, 1).replace('0', '{rank}').replace('1', '{of}'),
      detailLabel: trade ? undefined : L.figure, rankLabel: E.rank, rankOf: E.rankOf, statusLabel: E.status,
      trend: E.trend(L.figure), trendCaption: E.trendCaption, ranking: E.ranking,
    },
    tags: c.tags, names: c.names, hrefs: c.hrefs, slugs: c.slugs, notes: c.notes, blocs: c.blocs, data,
    series: seriesOf(p.years.map((year) => Object.fromEntries(p.byYear[year].rows.map((r) => [r.id, r.value])))),
    format: { kind: 'number', unit, digits: p.layer === 'reserves' || p.fuel === 'gas' ? 1 : 0 }, more: energyMore(p),
    ...(overlays.length ? { overlays } : {}),
  };
}

/** For each place on an oil or gas view: its figures in the default year, its main partners (trade maps), and the other fuel. */
function energyMore(p: EnergyPage): Record<string, PanelBlock[]> {
  const E = ENERGY_TEXT;
  const out: Record<string, PanelBlock[]> = {};
  const others = energyPages().filter((o) => o.fuel !== p.fuel && o.layer === p.layer);
  const ids = new Set(p.years.flatMap((y) => p.byYear[y].rows.map((r) => r.id)));
  for (const id of ids) {
    const blocks: PanelBlock[] = [];
    const by = balanceYear(p, id, p.year);
    const b = energyBalance(p, id, by);
    const rows: { name: string; value: string }[] = [];
    if (b.production !== undefined) rows.push({ name: E.production, value: energyAmount(p.fuel, 'production', b.production) });
    if (b.liquids !== undefined) rows.push({ name: E.liquids, value: energyAmount(p.fuel, 'production', b.liquids) });
    if (b.consumption !== undefined) rows.push({ name: E.consumption, value: energyAmount(p.fuel, 'consumption', b.consumption) });
    if (b.net !== undefined) rows.push({ name: E.netTrade, value: E.net(energyAmount(p.fuel, 'trade', Math.abs(b.net)), b.net >= 0) });
    if (b.reserves !== undefined) rows.push({ name: E.reserves, value: energyAmount(p.fuel, 'reserves', b.reserves) });
    if (b.reserveYears !== undefined) rows.push({ name: E.reserveYears, value: E.years(String(Math.round(b.reserveYears))) });
    // The note explains net trade, so it goes with a net trade row only.
    if (rows.length) blocks.push({ label: E.balanceBlock(by), caption: b.net !== undefined ? E.balanceCaption : undefined, rows });
    if (p.flowYear) {
      for (const [dir, label] of [['to', E.suppliers(p.flowYear)], ['from', E.buyers(p.flowYear)]] as const) {
        const mine = p.flows.filter((f) => f[dir] === id);
        const total = mine.reduce((t, f) => t + f.amount, 0);
        if (!mine.length) continue;
        blocks.push({
          label, caption: E.partnersCaption,
          rows: mine.slice(0, 5).map((f) => ({ name: `${nameOf2(dir === 'to' ? f.from : f.to)}${f.kind ? ` (${E.kind[f.kind]})` : ''}`, value: energyAmount(p.fuel, 'production', f.amount), note: E.ofListed(formatShare(f.amount / total)) })),
          more: mine.length > 5 ? E.morePartners(mine.length - 5) : undefined,
        });
      }
    }
    const other = others.flatMap((o) => {
      const y = o.byYear[o.year];
      const i = y.rows.findIndex((r) => r.id === id);
      return i < 0 ? [] : [{ name: E.layer[o.layer].figure, value: energyValue(o, y.rows[i].value), href: live(`view:${o.fuel}:${o.layer}`)?.path, note: E.rankNote(i + 1, y.rows.length, o.year) }];
    });
    if (other.length) blocks.push({ label: E.otherBlock(others[0].text.pick), caption: E.otherCaption, rows: other });
    if (blocks.length) out[id] = blocks;
  }
  return out;
}

function withFoodNotes(notes: Record<string, string>, p: FoodPage): Record<string, string> {
  const out = { ...notes };
  for (const [place, n] of Object.entries(placeNotes(p))) out[place] = out[place] ? `${out[place]} ${n}` : n;
  return out;
}

/** For each place on a food view: its balance in the latest year, its main partners (crops), and the same measure for the other commodities. */
function foodMore(p: FoodPage): Record<string, PanelBlock[]> {
  const F = FOOD_TEXT;
  const out: Record<string, PanelBlock[]> = {};
  const others = foodPages().filter((o) => o.layer === p.layer && o.commodity !== p.commodity);
  const ids = new Set(p.years.flatMap((y) => p.byYear[y].rows.map((r) => r.id)));
  const flows = foodPages().find((o) => o.commodity === p.commodity && o.layer === 'trade');
  for (const id of ids) {
    const blocks: PanelBlock[] = [];
    const b = balanceOf(p, id, p.year);
    const rows = ([['production', F.production], ['imports', F.imports], ['exports', F.exports], ['use', F.use]] as const)
      .filter(([k]) => b[k] !== undefined).map(([k, name]) => ({ name, value: mt(b[k]!) }));
    if (b.production !== undefined && b.use) rows.push({ name: F.selfSufficiency, value: formatValue(b.production / b.use, { kind: 'share' }) });
    if (rows.length) blocks.push({ label: F.balanceBlock(p.year), caption: p.crop ? F.balanceCaption : F.balanceCaptionFert, rows });
    if (flows?.flowYear) {
      for (const [dir, label] of [['to', F.suppliers(flows.flowYear)], ['from', F.buyers(flows.flowYear)]] as const) {
        const mine = flows.flows.filter((f) => f[dir] === id);
        const total = mine.reduce((t, f) => t + f.amount, 0);
        if (!mine.length) continue;
        blocks.push({
          label, caption: p.crop ? F.partnersCaption : F.partnersCaptionFert,
          rows: mine.slice(0, 5).map((f) => ({ name: nameOf2(dir === 'to' ? f.from : f.to), value: mt(f.amount), note: F.ofListed(formatShare(f.amount / total)) })),
          more: mine.length > 5 ? F.morePartners(mine.length - 5) : undefined,
        });
      }
    }
    const other = others.flatMap((o) => {
      const y = o.byYear[o.year];
      const i = y.rows.findIndex((r) => r.id === id);
      return i < 0 ? [] : [{ name: o.text.pick, value: foodValue(o, y.rows[i].value), href: live(`view:food:${o.id}`)?.path, note: F.rankNote(i + 1, y.rows.length, o.year) }];
    });
    if (other.length) blocks.push({ label: F.otherBlock(F.layer[p.layer].figure), caption: F.otherCaption, rows: other });
    if (blocks.length) out[id] = blocks;
  }
  return out;
}

/** A member's class on a grouping's map: one shade, named in the legend. */
const MEMBER_CLASS = 4;

/** A grouping's members (/blocs/{bloc}), or how many groupings each country belongs to (/blocs). Memberships do not change by year. */
function blocLayer(id: string): LayerFile {
  const c = common();
  const B = BLOCS_TEXT;
  const all = blocs();
  const year = Number(BLOCS_CHECKED.slice(0, 4));
  const label = B.checked(formatDate(BLOCS_CHECKED));
  const name = id === 'all' ? B.allTitle : BLOC_TEXT[id] ?? id;
  const v: Record<string, Entry> = {};
  const bl: Record<string, string> = {};
  const more: Record<string, PanelBlock[]> = {};
  const groupsOf = (pl: string, except?: string) => blocsOf(pl).filter((b) => b !== except)
    .map((b) => ({ name: BLOC_TEXT[b] ?? b, value: B.sub(b, all.get(b)!.length), href: live(`view:blocs:${b}`)?.path }));
  let order: string[];
  let series: Record<string, (number | null)[]> | undefined;
  if (id === 'all') {
    const counts = membershipCounts();
    counts.forEach((r, i) => { v[r.id] = [blocCountClass(r.n), B.memberOf(r.n), '', 0, i + 1]; });
    order = counts.map((r) => r.id);
    series = Object.fromEntries(counts.map((r) => [r.id, [r.n]]));
    // Stacked: each grouping's member count is a sentence ("19 countries, plus the European Union…"), too long beside it.
    for (const r of counts) more[r.id] = [{ label: B.itsBlocs, rows: groupsOf(r.id), stack: true }];
    for (const [b, m] of all) bl[b] = B.allBlocLine(b, BLOC_TEXT[b] ?? b, m.length);
  } else {
    const p = blocPage(id)!;
    order = p.byPopulation;
    for (const m of p.members) {
      const w = weightIn('population', m, p.members);
      v[m] = [MEMBER_CLASS, B.member, w !== null ? formatShare(w) : '', 0, 0];
      const rows = (['population', 'gdp', 'milusd', 'co2'] as const).map((k) => [k, weightIn(k, m, p.members)] as const)
        .filter(([, x]) => x !== null).map(([k, x]) => ({ name: MEASURE_TEXT[k], value: formatShare(x!), note: String(measureYear(k)) }));
      more[m] = [...(rows.length ? [{ label: B.weightLabel, caption: B.weightCaption, rows }] : [])];
    }
    for (const pl of PLACES) {
      const g = groupsOf(pl.id, id);
      if (g.length) (more[pl.id] ??= []).push({ label: p.members.includes(pl.id) ? B.otherBlocs : B.itsBlocs, rows: g, stack: true });
    }
    for (const [b, m] of all) {
      if (b === id) continue;
      const shared = m.filter((x) => p.members.includes(x));
      bl[b] = B.overlapLine(b, BLOC_TEXT[b] ?? b, shared.length, m.length, name);
    }
  }
  const notes = { ...c.notes };
  if (id !== 'all') for (const [pl, n] of Object.entries(MEMBER_NOTES[id] ?? {})) notes[pl] = notes[pl] ? `${notes[pl]} ${n}` : n;
  else for (const ns of Object.values(MEMBER_NOTES)) for (const [pl, n] of Object.entries(ns)) notes[pl] = notes[pl] ? `${notes[pl]} ${n}` : n;
  return {
    id: `blocs-${id}`, name, scale: 'seq', years: [year], year, ticks: id === 'all' ? B.countTicks : [],
    ...(id === 'all' ? {} : { categories: [{ cls: MEMBER_CLASS, label: B.member }] }),
    missing: { none: id === 'all' ? B.none : B.notMember }, source: B.source,
    text: {
      ...(c.words as LayerFile['text']),
      kicker: `${name} · {year}`, measure: '', shareLabel: id === 'all' ? B.groupings : B.membership, none: id === 'all' ? B.none : B.notMember,
      withheld: MAP_TEXT.withheldBy, withheldWhy: '', prev: '{year}: {value}', rank: VIEWS_TEXT.rank(0, 1).replace('0', '{rank}').replace('1', '{of}'),
      detailLabel: id === 'all' ? undefined : B.weightPopLabel, rankLabel: PT.rank, rankOf: PT.rankOf, ranking: B.ranking,
    },
    tags: c.tags, names: c.names, hrefs: c.hrefs, slugs: c.slugs, notes, blocs: c.blocs,
    data: [{ year, label, legend: id === 'all' ? B.countLegend : B.legendMember, v, order, blocs: bl }],
    ...(series ? { series, format: { kind: 'count' } as const } : {}), more,
  };
}

/** A grouping's members year by year since its founding: joined that year, member, left that year, former member. */
function historyLayer(id: string): LayerFile {
  const c = common();
  const H = HISTORY_TEXT;
  const p = historyPage(id)!;
  const name = BLOC_TEXT[id] ?? id;
  const today = blocs();
  const data: LayerYear[] = p.years.map((year) => {
    const v: Record<string, Entry> = {};
    for (const pl of p.ever) {
      const st = statusIn(p.spans, pl, year);
      // A member the grouping lists that has not confirmed it is "listed", not "joined" (Saudi Arabia, BRICS).
      const listed = st === 'joined' && UNCONFIRMED[id]?.some((m) => m.id === pl);
      if (st) v[pl] = [STATUS_CLASS[st], listed ? H.listedThatYear(name) : H.status[st], H.since(spanText(p.spans, pl)), 0, 0];
    }
    const members = p.byYear[year].members;
    const bl: Record<string, string> = {};
    for (const [b, m] of today) bl[b] = H.blocLine(BLOC_TEXT[b] ?? b, m.filter((x) => members.includes(x)).length, m.length, name, year);
    return { year, legend: H.legend(year), v, order: members, blocs: bl };
  });
  const more: Record<string, PanelBlock[]> = {};
  for (const pl of p.ever) {
    more[pl] = [{ label: H.spans, rows: p.spans.filter((s) => s.place === pl).map((s) => ({ name: UNCONFIRMED[id]?.some((m) => m.id === pl) ? H.listedFromRow(BLOC_TEXT[id] ?? id, s.from) : `${H.joined} ${s.from}`, value: s.to === null ? H.status.member : `${H.left} ${s.to}` })) }];
  }
  return {
    id: `history-${id}`, name, scale: 'seq', years: p.years, year: p.years.at(-1)!, ticks: [],
    categories: (['joined', 'member', 'left', 'former'] as const).map((s) => ({ cls: STATUS_CLASS[s], label: H.status[s] })),
    missing: { none: H.notMember }, source: H.source,
    text: {
      ...(c.words as LayerFile['text']),
      kicker: `${name} · {year}`, measure: '', shareLabel: H.membership, none: H.notMember,
      withheld: MAP_TEXT.withheldBy, withheldWhy: '', prev: '{year}: {value}', rank: VIEWS_TEXT.rank(0, 1).replace('0', '{rank}').replace('1', '{of}'),
      detailLabel: H.spans, statusLabel: PT.status,
    },
    tags: c.tags, names: c.names, hrefs: c.hrefs, slugs: c.slugs, notes: c.notes, blocs: c.blocs, data, more,
  };
}

/** A disputed river: its countries shaded by water stress, as on /water, with the river's large dams as marks. */
function riverLayer(id: string): LayerFile {
  const c = common();
  const R = RIVERS_TEXT;
  const p = riverPage(id)!;
  const ws = viewPage('waterstress')!;
  const name = R.name[id] ?? id;
  const v: Record<string, Entry> = {};
  const more: Record<string, PanelBlock[]> = {};
  const order = [...p.countries].filter((x) => x.stress !== null).sort((a, b) => b.stress! - a.stress!).map((x) => x.id);
  for (const x of p.countries) {
    if (x.stress !== null) v[x.id] = [classFor(ws, x.stress), valueText(ws, x.stress), '', 0, order.indexOf(x.id) + 1];
    const later = viewPage('waterstress2050');
    const dep = viewPage('waterdep');
    const dams = p.dams.filter((d) => d.place === x.id);
    more[x.id] = [
      {
        label: R.onRiver(name),
        rows: [
          ...(later && x.stress2050 !== null ? [{ name: R.stress2050(later.year), value: valueText(later, x.stress2050) }] : []),
          ...(dep && x.fromAbroad !== null ? [{ name: R.fromAbroad(dep.year), value: valueText(dep, x.fromAbroad) }] : []),
          { name: R.damsCol, value: String(dams.length) },
        ],
      },
      ...(dams.length ? [{
        label: R.damsHere, caption: R.damsHereCaption,
        rows: dams.slice(0, 5).map((d) => ({ name: d.name, value: d.capacity ? DAMS_TEXT.km3(d.capacity) : DAMS_TEXT.unknown, note: [d.river, d.year, d.destroyed && DAMS_TEXT.destroyed(d.destroyed)].filter(Boolean).join(', ') })),
        more: dams.length > 5 ? PT.morePartners(dams.length - 5) : undefined,
      }] : []),
    ];
  }
  const items: Point[] = p.dams.filter((d) => d.lon !== null && d.lat !== null).map((d) => ({
    at: toMap(d.lon!, d.lat!), r: Math.min(12, 3 + Math.sqrt((d.capacity ?? 0) / 1000) * 0.9),
    tip: DAMS_TEXT.tip(d.name, d.river, d.place ? nameOf2(d.place) : '', d.year ? String(d.year) : '', capacityText(d)),
  }));
  // The map starts on the dispute: its dams and its countries, but not the whole of a country as wide as China or Russia.
  const pts = items.map((x) => x.at);
  for (const c of p.river.countries) {
    const b = boxOf(c);
    if (b && b[1][0] - b[0][0] < 40) pts.push(...b);
  }
  // More room to the south-west, where the legend sits over the map.
  const pad = 3;
  const bounds: [[number, number], [number, number]] | undefined = pts.length ? [
    [Math.min(...pts.map((x) => x[0])) - pad * 3, Math.min(...pts.map((x) => x[1])) - pad * 3],
    [Math.max(...pts.map((x) => x[0])) + pad, Math.max(...pts.map((x) => x[1])) + pad],
  ] : undefined;
  const bl: Record<string, string> = {};
  for (const [b, members] of blocs()) bl[b] = R.blocLine(BLOC_TEXT[b] ?? b, members.filter((m) => p.river.countries.includes(m)).length, members.length);
  return {
    id: `rivers-${id}`, name, scale: 'seq', years: [ws.year], year: ws.year, ticks: ws.ticks,
    missing: { none: R.notInDispute }, source: ['aqueduct', 'aquastat', 'gdw'].map(creditName).join('; '),
    text: {
      ...(c.words as LayerFile['text']),
      kicker: `${name} · ${ws.text.figureLabel}`, measure: ws.text.measure, shareLabel: ws.text.figureLabel, none: R.notInDispute,
      withheld: MAP_TEXT.withheldBy, withheldWhy: '', prev: '{year}: {value}', rank: VIEWS_TEXT.rank(0, 1).replace('0', '{rank}').replace('1', '{of}'),
      rankLabel: PT.rank, rankOf: PT.rankOf,
    },
    tags: c.tags, names: c.names, hrefs: c.hrefs, slugs: c.slugs, notes: c.notes, blocs: c.blocs,
    data: [{ year: ws.year, legend: R.legend, v, order, blocs: bl }], more,
    overlays: [{ id: 'dams', kind: 'points', label: DAMS_TEXT.mark, symbol: 'triangle', items }], bounds,
  };
}


/** A nuclear page's class colours: categorical, one per named class, so no class reads as more or better. */
const TREATY_CLS = Object.fromEntries(TREATY_CLASSES.map((c, i) => [c, i + 1]));
const SHARING_CLS = Object.fromEntries(SHARING_CLASSES.filter((c) => c !== 'reported').map((c, i) => [c, i + 1]));

/** The FAS warhead estimates since 1945 (/nuclear), the NPT and TPNW together (/nuclear/treaties), or hosted weapons and
 *  guarantees (/nuclear/sharing). Treaties and sharing have one step, the facts as kept; a host only FAS reports is
 *  class -1, drawn dotted, so colour is never the only cue. */
function nuclearLayer(id: NuclearPage): LayerFile {
  const c = common();
  const N = NUCLEAR_TEXT;
  const memberships = blocs();
  const name = N.title[id];
  const words = (o: Partial<LayerFile['text']>): LayerFile['text'] => ({
    ...(c.words as LayerFile['text']),
    measure: '', withheld: MAP_TEXT.withheldBy, withheldWhy: '', prev: '{year}: {value}', rank: VIEWS_TEXT.rank(0, 1).replace('0', '{rank}').replace('1', '{of}'),
    kicker: `${name} · {year}`, shareLabel: '', none: '', ...o,
  });
  const base = { tags: c.tags, names: c.names, hrefs: c.hrefs, slugs: c.slugs, blocs: c.blocs };
  if (id === 'warheads') {
    const m = warheadsModel()!;
    const f = m.forces;
    const data: LayerYear[] = m.years.map((year) => {
      const y = m.byYear[year];
      const v: Record<string, Entry> = {};
      // Only FAS's current page says "as of early {year}"; the historical series gives its year.
      y.rows.forEach((r, i) => { v[r.id] = [warheadClass(r.value), warheads(r.value), year === m.current ? N.estimate(year) : String(year), 'estimate', i + 1]; });
      const names = Object.fromEntries(y.rows.filter((r) => FORMER[r.id] && year <= FORMER[r.id].until).map((r) => [r.id, nameIn(r.id, year)]));
      const bl: Record<string, string> = {};
      for (const [b, members] of memberships) {
        const inBloc = y.rows.filter((r) => members.includes(r.id));
        bl[b] = N.blocLine(BLOC_TEXT[b] ?? b, inBloc.length, warheads(inBloc.reduce((t, r) => t + r.value, 0)), year, m.measure);
      }
      return { year, status: 'estimate', legend: N.legend(year, m.measure), v, order: y.rows.map((r) => r.id), blocs: bl, ...(Object.keys(names).length ? { names } : {}) };
    });
    const notes = { ...c.notes };
    for (const [id, f] of Object.entries(FORMER)) {
      if (m.states.includes(id) && m.years[0] <= f.until) notes[id] = [notes[id], N.formerNote(nameIn(id, f.until), nameIn(id, f.until + 1), f.until + 1)].filter(Boolean).join(' ');
    }
    const more: Record<string, PanelBlock[]> = {};
    if (f) {
      for (const x of Object.values(f.rows)) {
        more[x.place] = [{
          label: N.split(f.year), caption: [N.splitCaption, unassignedNote(f, x.place)].filter(Boolean).join(' '), source: f.asOf.length > 4 ? N.splitSource(formatPartialDate(f.asOf)) : N.splitSourceOwid(f.year),
          rows: [
            { name: N.deployed, value: warheads(x.deployed), note: x.deployedNonstrategic ? `${N.deployedStrategic} ${warheads(x.deployedStrategic)}, ${N.deployedNonstrategic.toLowerCase()} ${warheads(x.deployedNonstrategic)}` : undefined },
            { name: N.reserve, value: warheads(x.reserve) },
            { name: N.stockpile, value: warheads(x.stockpile) },
            { name: N.retired, value: warheads(x.retired) },
            { name: N.inventory, value: warheads(x.inventory) },
          ],
        }];
      }
    }
    return {
      ...base, id: 'nuclear-warheads', name, scale: 'seq', years: m.years, year: m.year, ticks: N.ticks,
      missing: { none: N.none }, source: N.sourceOwid,
      text: words({ kicker: `${name} · {year}`, measure: N.measure, shareLabel: N.figureLabel, none: N.noneIn, detailLabel: undefined, rankLabel: PT.rank, rankOf: PT.rankOf, statusLabel: PT.status, trend: PT.figureTrend(N.figureLabel), trendCaption: PT.trendCaption, ranking: PT.ranking }),
      notes, data, more,
      series: seriesOf(m.years.map((year) => Object.fromEntries(m.byYear[year].rows.map((r) => [r.id, r.value])))), format: { kind: 'count' },
    };
  }
  const year = Number(SHARING_CHECKED.slice(0, 4));
  const v: Record<string, Entry> = {};
  const more: Record<string, PanelBlock[]> = {};
  const notes = { ...c.notes };
  let order: string[];
  const bl: Record<string, string> = {};
  if (id === 'treaties') {
    for (const [pl, t] of treaties()) {
      const k = treatyClass(pl);
      if (k) v[pl] = [TREATY_CLS[k], N.treatyClass[k], '', 0, 0];
      more[pl] = [{
        label: N.treatyLegend,
        rows: (['npt', 'tpnw'] as const).filter((x) => t[x]).map((x) => ({ name: N[x], value: N.status[t[x]!.status], note: t[x]!.date ? N.since(formatPartialDate(t[x]!.date)) : undefined })),
        source: N.treatySource,
      }];
      if (N.treatyNotes[pl]) notes[pl] = notes[pl] ? `${notes[pl]} ${N.treatyNotes[pl]}` : N.treatyNotes[pl];
    }
    order = Object.keys(v).sort((a, b) => (c.names[a] ?? a).localeCompare(c.names[b] ?? b));
    for (const [b, members] of memberships) bl[b] = N.treatyBloc(BLOC_TEXT[b] ?? b, members.filter((x) => treatyClass(x) === 'both').length, members.length);
  } else {
    const armed = armedStates();
    const rows = sharingRows();
    for (const pl of new Set([...armed, ...rows.map((r) => r.place)])) {
      const k = sharingClass(pl);
      if (!k) continue;
      // "Reported by FAS" is said once, in the headline; the arrangement rows say whether it is confirmed.
      v[pl] = k === 'reported' ? [-2, N.sharingClass.reported, '', 0, 0] : [SHARING_CLS[k], N.sharingClass[k], '', 0, 0];
      const mine = rows.filter((r) => r.place === pl);
      if (mine.length) {
        more[pl] = [{
          label: N.arrangements, stack: true,
          rows: mine.map((r) => {
            const colour = `var(--cat-${SHARING_CLS[r.kind === 'host' ? 'host' : 'umbrella']})`;
            return {
              name: `${N.kind[r.kind]} ${providerName(r.provider)}`, value: r.status === 'stated' ? N.stated : N.notConfirmed,
              swatch: { color: colour, hatch: r.status === 'reported' }, note: [formatPartialDate(r.date), sharingNote(r)].filter(Boolean).join(' · '),
            };
          }),
        }];
      }
    }
    order = Object.keys(v).sort((a, b) => (c.names[a] ?? a).localeCompare(c.names[b] ?? b));
    for (const [b, members] of memberships) bl[b] = N.sharingBloc(BLOC_TEXT[b] ?? b, members.filter((x) => { const k = sharingClass(x); return k && k !== 'armed'; }).length, members.length);
  }
  const treaty = id === 'treaties';
  const label = treaty ? (TREATIES_CHECKED ? N.checked(formatDate(TREATIES_CHECKED)) : N.unchecked) : N.sharingFacts(formatDate(SHARING_CHECKED));
  return {
    ...base, id: `nuclear-${id}`, name, scale: 'seq', palette: 'cat', years: [year], year, ticks: [],
    categories: treaty ? TREATY_CLASSES.map((k) => ({ cls: TREATY_CLS[k], label: N.treatyClass[k] }))
      : SHARING_CLASSES.filter((k) => k !== 'reported').map((k) => ({ cls: SHARING_CLS[k], label: N.sharingClass[k] })),
    missing: { none: treaty ? N.treatyNone : N.sharingNone },
    ...(treaty ? {} : { hatch: { cls: SHARING_CLS.host, label: N.sharingClass.reported } }),
    tally: treaty ? TREATY_CLASSES.map((k) => ({ label: N.treatyClass[k], n: Object.values(v).filter((e) => e[0] === TREATY_CLS[k]).length }))
      : SHARING_CLASSES.map((k) => ({ label: N.sharingClass[k], n: sharingCounts()[k] })),
    source: treaty ? N.treatySource : N.sharingSources,
    text: words({ kicker: `${name} · {year}`, shareLabel: treaty ? N.treatyLegend : N.sharingLegend, none: treaty ? N.treatyNone : N.sharingNone, statusLabel: PT.status }),
    notes, data: [{ year, label, legend: treaty ? N.treatyLegend : N.sharingLegend, v, order, blocs: bl }], more,
  };
}

/** The chokepoints as status diamonds over an unshaded map, each linked to its page (IMF PortWatch, last 7 days). */
function chokepointLayer(): LayerFile {
  const c = common();
  const X = CHOKEPOINTS_TEXT;
  const list = ranked(liveChokepoints());
  const last = list.map((x) => x.lastDate).filter((d): d is string => !!d).sort().at(-1)!;
  const year = Number(last.slice(0, 4));
  const label = X.week(last);
  const legend = X.legend(label, commonYears(list) ?? '');
  const items: Point[] = list.map((x) => ({
    at: toMap(x.lon, x.lat), s: `cp-${x.status}`, href: live(`view:chokepoints:${x.slug}`)?.path,
    tip: x.change === null || !x.lastDate ? `${x.name}: ${X.status.unknown}` : X.tip(x.name, `${changeWords(x.change)} usual`, ships(x.avg7!), X.week(x.lastDate)),
  }));
  return {
    id: 'chokepoints', name: X.title, scale: 'seq', years: [year], year, ticks: [],
    missing: { none: X.noShading }, source: creditName('portwatch'),
    text: {
      ...(c.words as LayerFile['text']),
      kicker: `${X.title} · {year}`, measure: X.sub, shareLabel: legend, none: X.noShading,
      withheld: MAP_TEXT.withheldBy, withheldWhy: '', prev: '{year}: {value}', rank: VIEWS_TEXT.rank(0, 1).replace('0', '{rank}').replace('1', '{of}'),
    },
    tags: c.tags, names: c.names, hrefs: c.hrefs, slugs: c.slugs, notes: c.notes, blocs: c.blocs,
    data: [{ year, label, legend, v: {}, order: [], blocs: {} }],
    overlays: [{ id: 'chokepoints', kind: 'points', label: X.mark, symbol: 'diamond', items }],
  };
}

const placeNames = new Map(PLACES.map((x) => [x.id, x.name]));
const nameOf2 = (id: string) => placeNames.get(id) ?? (id === OTHER_SUPPLIER ? DEP_TEXT.otherSuppliers : id);

let defs: LayerDef[] | null = null;
export function mapLayers(): LayerDef[] {
  defs ??= [
    ...mineralPages().map((p) => ({ id: `minerals-${p.id}`, view: `view:minerals:${p.id}`, family: 'minerals', ranks: true, source: 'usgs-minerals', build: () => mineralLayer(p) })),
    ...viewPages().map((p) => ({ id: `${p.family.id}-${p.id}`, view: `view:${p.family.id}:${p.id}`, family: p.family.id, ranks: p.layer.ranks ?? p.layer.sums, source: [p.loaded.indicator.source].flat()[0], build: () => indicatorLayer(p) })),
    ...disasterPages().map((p) => ({ id: `disasters-${p.id}`, view: `view:disasters:${p.id}`, family: 'disasters', ranks: true, source: 'gdacs', ...(p.kind === 'EQ' ? { reads: ['usgs-quakes'] } : {}), build: () => disasterLayer(p) })),
    ...foodPages().map((p) => ({ id: `food-${p.id}`, view: `view:food:${p.id}`, family: 'food', ranks: p.layer !== 'trade', source: 'faostat', build: () => foodLayer(p) })),
    ...energyPages().map((p) => ({ id: `energy-${p.id}`, view: `view:${p.fuel}:${p.layer}`, family: p.fuel, ranks: p.layer !== 'trade', source: 'eia', build: () => energyLayer(p) })),
    ...(conflictPage() ? [{ id: 'conflict', view: 'view:conflict:events', family: 'conflict', ranks: true, source: 'ucdp', build: () => conflictLayer() }] : []),
    ...(liveChokepoints().length ? [{ id: 'chokepoints', view: 'view:chokepoints:all', family: 'chokepoints', ranks: false, source: 'portwatch', marksOnly: true, build: () => chokepointLayer() }] : []),
    ...riverIds().map((id) => ({ id: `rivers-${id}`, view: `view:rivers:${id}`, family: 'rivers', ranks: false, source: 'gdw', reads: ['aqueduct', 'aquastat'], build: () => riverLayer(id) })),
    ...NUCLEAR_PAGES.filter((id) => nuclearLive(id, data().sample)).map((id) => ({ id: `nuclear-${id}`, view: `view:nuclear:${id}`, family: 'nuclear', ranks: id === 'warheads', ...(id === 'warheads' ? { source: 'fas' } : id === 'treaties' ? { reads: ['unoda'] } : {}), build: () => nuclearLayer(id) })),
    ...HISTORY_BLOCS.map((id) => ({ id: `history-${id}`, view: `view:alliance-history:${id}`, family: 'alliance-history', ranks: false, build: () => historyLayer(id) })),
    ...['all', ...blocPages().map((b) => b.id)].map((id) => ({ id: `blocs-${id}`, view: `view:blocs:${id}`, family: 'blocs', ranks: id === 'all', build: () => blocLayer(id) })),
  ];
  return defs;
}

const built = new Map<string, LayerFile>();
export function layerFile(id: string, overlays?: Overlay[]): LayerFile {
  if (!built.has(id)) {
    const d = mapLayers().find((x) => x.id === id);
    if (!d) throw new Error(`no map layer "${id}"`);
    built.set(id, d.build());
  }
  const f = built.get(id)!;
  return overlays ? { ...f, overlays } : f;
}

/** Where a layer file is served. */
export const layerPath = (id: string) => `/map/${id}.json`;
