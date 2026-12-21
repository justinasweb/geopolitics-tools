// This week's summary (spec, D15; "The week in brief"): the facts a closed week's summary is drafted from, made from
// the same frozen week file the archive page's cards are built from (data/raw/weeks/<id>.json, pipeline/lib/weeks.ts),
// so the summary can say nothing the cards do not show. Every fact gives its source, a link and the day the source's
// data last changed. The words for hazards, prices and lists are the cards' own (src/i18n/week.en.ts).
//
// A source whose licence is withheld (src/data/licences.ts) gives no counts, levels or lengths, as on its card: only
// its events, by kind, country and date. The Telegram digest keeps its counts (weekCounts).
//
// The checker wants every figure's period in the same sentence, so figures that cover the week itself carry no period
// (the subject and the first fact say which week it is), and monthly figures (conflict, prices) carry their month. An
// alert that began before the week and rose in it says so, with the day GDACS began tracking it as its period, so its
// start date never reads as the week's news. Sanctions lists compared with the week's Monday carry no dates either;
// only a copy from another day gives "since" that day.
import { inSentence, list } from '../../i18n/pages.en.ts';
import { LIST_NAMES, PRICE_TEXT, WEEK_TEXT as W, day, month } from '../../i18n/week.en.ts';
import { place } from '../places.ts';
import { hasFigures, hasQuakes, type AlertItem, type Card, type QuakesPart, type AiCard, type DatasetsCard, type ShippingCard, type SpaceCard, type SanctionsCard, type WeekData } from '../week/model.ts';
import { addDays, weekNumber, weekRange } from '../week/period.ts';
import { wholePercent } from '../../adapters/portwatch.ts';
import type { Fact, FactsFile } from './facts.ts';
import { withheld } from '../../data/licences.ts';

/** Where each source's data can be checked. */
export const WEEK_LINKS: Record<string, string> = {
  disaster: 'https://www.gdacs.org/',
  shipping: 'https://portwatch.imf.org/',
  space: 'https://celestrak.org/satcat/search.php',
  ai: 'https://epoch.ai/data/ai-models',
  'data-unhcr': 'https://www.unhcr.org/refugee-statistics/', 'data-faostat': 'https://www.fao.org/faostat/', 'data-treasury': 'https://ticdata.treasury.gov/', 'data-imf-weo': 'https://www.imf.org/en/Publications/WEO',
  'data-worldbank': 'https://data.worldbank.org/', 'data-owid': 'https://ourworldindata.org/co2-and-greenhouse-gas-emissions',
  quakes: 'https://earthquake.usgs.gov/earthquakes/map/',
  conflict: 'https://ucdp.uu.se/downloads/',
  prices: 'https://www.worldbank.org/en/research/commodity-markets',
  outage: 'https://ioda.inetintel.cc.gatech.edu/',
  food: 'https://www.ipcinfo.org/',
  US: 'https://www.trade.gov/consolidated-screening-list',
  EU: 'https://webgate.ec.europa.eu/fsd/fsf',
  UK: 'https://www.gov.uk/government/publications/the-uk-sanctions-list',
};
/** The country a sanctions list is named after (the EU is an organisation, not a place). */
const LIST_PLACE: Record<string, string | undefined> = { US: 'USA', UK: 'GBR' };
/** Names the summary may use that the checker would otherwise read as a figure or a country ("Thai 5%", "US hard red
 *  winter"): the sources, the lists and the price series. */
const NAMES = ['GDACS', 'USGS', 'CelesTrak', 'SATCAT', 'Epoch AI', 'PortWatch', 'IMF PortWatch', 'UCDP', 'IODA', 'IPC', 'Cadre Harmonisé', 'IPC Phase 5', 'Phase 5', 'Pink Sheet', 'SDN', 'Entity List', 'UK Sanctions List', 'Consolidated Screening List', 'Rice, Thai 5%', 'Thai 5%', 'Thai rice with 5% broken grains', 'US hard red winter', 'million British thermal units', 'Specially Designated Nationals', 'consolidated financial sanctions list'];
/** At most this many alerts and outages are listed one by one; the counts cover them all. */
export const WEEK_ITEMS = 8;

const long = (d: string) => day(d.slice(0, 10), { long: true });
/** A place's name inside a sentence: "the Philippines", "Brazil". */
const nameOf = (id: string) => inSentence(place(id)?.name ?? id);
const known = (ids: string[]) => ids.filter((p) => place(p) && place(p)!.kind !== 'other');
const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;
/** A change as words: "up 4.5%", "down 2%", "unchanged". */
const change = (c: number) => (c > 0 ? `up ${c}%` : c < 0 ? `down ${Math.abs(c)}%` : 'unchanged');
/** A count in a statement: "no" for none, so the draft can say "no new alerts". */
const count = (n: number) => (n === 0 ? 'no' : String(n));
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
/** A month as the checker reads it: "October 2026". */
const monthLong = (m: string) => month(m, true);
/** "a drought", "an earthquake", "an orange alert". */
const a = (w: string) => `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w}`;

/** One alert as what happened in the week: issued in it, or raised in it and tracked since an earlier day. `level`
 *  leaves the level out (a withheld source). */
function alertStatement(x: AlertItem, places: string[], level: boolean): string {
  const what = W.hazard(x.type).toLowerCase();
  const where = places.length ? ` in ${list(places.map(nameOf))}` : '';
  const lv = W.level(x.level).toLowerCase();
  if (x.rose) return `GDACS raised its alert for ${a(what)}${where}${level ? ` to ${lv}` : ''} in the week; GDACS has tracked this ${what} since ${long(x.from)}.`;
  return `GDACS issued ${a(level ? `${lv} alert` : 'alert')} for ${a(what)}${where}, from ${long(x.from)}.`;
}

/** The facts a week's summary is drafted from. `id` is the ISO week ("2026-45"); `out` says which sources are withheld. */
export function weekFacts(id: string, w: WeekData, out: (source: string) => boolean = withheld): FactsFile {
  const { from, to } = weekRange(id);
  const n = weekNumber(id);
  const year = Number(id.slice(0, 4));
  const facts: Fact[] = [{
    id: 'week', statement: `This summary covers ISO week ${n} of ${year}, from ${long(from)} to ${long(to)}.`,
    value: n, unit: 'week', source: 'geopolitics.tools, This week', link: `https://geopolitics.tools/this-week/${id}`, date: w.made.slice(0, 10),
  }];
  for (const c of w.cards) {
    if (hasFigures(c) || c.kind === 'datasets') facts.push(...cardFacts(c, from, out));
    // Earthquakes stand apart from GDACS's alerts: a quiet GDACS card says nothing of alerts, and a withheld one still has them.
    if (c.kind === 'disaster' && hasQuakes(c) && c.quakes) facts.push(...quakeFacts(c.quakes));
  }
  return {
    id: `week:${id}`, kind: 'week', subject: `week ${n} of ${year} (${long(from)} to ${long(to)})`,
    countries: [], names: [...NAMES, ...w.cards.flatMap((c) => (c.kind === 'shipping' ? c.rows.map((r) => `the ${r.name}`).concat(c.rows.map((r) => r.name)) : c.kind === 'ai' ? c.items.map((m) => m.name) : []))],
    generated: `scripts/week.ts, from the frozen week ${id} (data/raw/weeks/${id}.json, made ${w.made})`, facts,
  };
}

/** Slower sources whose files changed in the week: the dataset, the day its file changed and the latest period it covers. A change
 *  can revise earlier figures as well as add new ones, so a statement says "new data", never what changed in it. */
function datasetFacts(c: DatasetsCard): Fact[] {
  return c.items.map((i) => ({
    id: `data-${i.id}`, source: W.datasetName[i.id] ?? i.id, link: WEEK_LINKS[`data-${i.id}`] ?? 'https://geopolitics.tools/sources', date: i.changed, period: i.to,
    statement: `${W.datasetName[i.id] ?? i.id} had new data in the week: its files changed on ${long(i.changed)}${i.to ? `, and its latest period is ${/^\d{4}-\d\d$/.test(i.to) ? monthLong(i.to) : i.to}${W.datasetNote[i.id] ? `, which ${W.datasetNote[i.id]}` : ''}` : ''}.`,
  }));
}

/** Notable AI models published in the week, from Epoch AI's list: the count and each model's organisation and country. */
function aiFacts(c: AiCard): Fact[] {
  const src = { source: 'Epoch AI, Data on AI models', link: WEEK_LINKS.ai, date: c.src.changed.slice(0, 10) };
  const added = c.basis === 'added' && !!c.since;
  const out: Fact[] = [{
    id: 'ai-models', value: c.total, unit: 'models', ...src,
    statement: added
      ? `Epoch AI added ${c.total} notable AI ${plural(c.total, 'model', 'models')} to its list in the week: models on the list at the end of the week and not on it on ${long(c.since!)}, published ${c.first === c.last ? `on ${long(c.first)}` : `between ${long(c.first)} and ${long(c.last)}`}.`
      : `Epoch AI’s list of notable AI models has ${c.total} ${plural(c.total, 'model', 'models')} with a publication date in the week. Epoch adds a model some time after it is published, so the list can gain more for the week later: its newest publication date is ${long(c.asOf)}.`,
  }];
  for (const [i, m] of c.items.slice(0, WEEK_ITEMS).entries()) {
    const places = known(m.places);
    out.push({ id: `ai-model-${i + 1}`, period: m.date, places, ...src, statement: `Epoch AI’s list of notable AI models has ${m.name}, published on ${long(m.date)}${m.org ? ` by ${m.org}` : ''}${places.length ? `, an organisation in ${list(places.map(nameOf))}` : ''}${added ? ', added to the list in the week' : ''}.` });
  }
  return out;
}

/** Satellites launched in the week, from CelesTrak's SATCAT: the payloads and launches, then the owners named on the card. */
function spaceFacts(c: SpaceCard): Fact[] {
  const src = { source: 'CelesTrak SATCAT', link: WEEK_LINKS.space, date: c.src.changed.slice(0, 10) };
  const added = c.basis === 'added' && !!c.since;
  const dates = c.first === c.last ? `on ${long(c.first)}` : `between ${long(c.first)} and ${long(c.last)}`;
  const lag = `SATCAT adds objects some days after launch, so the newest launches may be missing: its newest launch date is ${long(c.asOf)}.`;
  const out: Fact[] = [
    { id: 'space-payloads', statement: added
      ? `CelesTrak’s SATCAT added ${c.payloads} ${plural(c.payloads, 'payload', 'payloads')} in the week: objects it listed at the end of the week and did not list on ${long(c.since!)}, launched ${dates}.`
      : `CelesTrak’s SATCAT lists ${c.payloads} ${plural(c.payloads, 'payload', 'payloads')} launched in the week. ${lag}`,
    value: c.payloads, unit: 'payloads', ...src },
    { id: 'space-launches', statement: added ? `The payloads CelesTrak’s SATCAT added in the week came from ${c.launches} ${plural(c.launches, 'launch', 'launches')}.` : `The payloads launched in the week, listed in CelesTrak’s SATCAT, came from ${c.launches} ${plural(c.launches, 'launch', 'launches')}.`, value: c.launches, unit: 'launches', ...src },
  ];
  for (const [i, o] of c.owners.entries()) {
    const places = o.place && known([o.place]).length ? [o.place] : [];
    out.push({ id: `space-owner-${i + 1}`, statement: `${o.n} of the payloads ${added ? 'CelesTrak’s SATCAT added' : 'launched'} in the week ${plural(o.n, 'is', 'are')} owned by ${o.place ? nameOf(o.place) : W.spaceOwner(o.code)}, as CelesTrak’s SATCAT names the owner.`, value: o.n, unit: 'payloads', places, ...src });
  }
  return out;
}

/** Chokepoints below their usual level in the days PortWatch's counts cover (not the week's): each one's crossings, usual
 *  level and the change, a fact apiece so a draft can state them. The count says how many of how many. */
function shippingFacts(c: ShippingCard): Fact[] {
  const days = W.shippingDays(c.from, c.to);
  const src = { source: 'IMF PortWatch', link: WEEK_LINKS.shipping, date: c.src.changed.slice(0, 10) };
  const out: Fact[] = [
    {
      id: 'chokepoints-below', statement: `IMF PortWatch counted ${c.rows.length} ${plural(c.rows.length, 'chokepoint', 'chokepoints')} with fewer crossings than usual on ${days}, the last days its counts cover: they end some days before the site fetches them, so they are not the week's days.`,
      value: c.rows.length, unit: 'chokepoints', period: c.to, ...src,
    },
    { id: 'chokepoints-tracked', statement: `IMF PortWatch tracks ${c.tracked} chokepoints.`, value: c.tracked, unit: 'chokepoints', period: c.to, ...src },
    { id: 'chokepoints-threshold', statement: 'A chokepoint counts as below its usual level when its crossings are at least 10% lower.', value: 10, unit: '%', period: c.to, ...src },
  ];
  for (const [i, r] of c.rows.slice(0, WEEK_ITEMS).entries()) {
    const few = r.avg7 < 1 && r.days === 7;
    const the = `the ${r.name}`;
    out.push(
      { id: `chokepoint-${i + 1}`, statement: `${few ? `${r.total} crossings in all` : `${r2(r.avg7)} crossings a day`} at ${the} on ${days}.`, value: few ? r.total : r2(r.avg7), unit: few ? 'crossings in all' : 'crossings a day', period: c.to, ...src },
      { id: `chokepoint-${i + 1}-usual`, statement: `The usual level at ${the}, the median for the same week in the years before, is ${few ? `${r2(r.usual * 7)} crossings in all` : `${r2(r.usual)} crossings a day`}.`, value: few ? r2(r.usual * 7) : r2(r.usual), unit: few ? 'crossings in all' : 'crossings a day', period: c.to, ...src },
      { id: `chokepoint-${i + 1}-change`, statement: `Crossings at ${the} on ${days} were ${Math.abs(wholePercent(r.change))}% below the usual level.`, value: Math.abs(wholePercent(r.change)), unit: '% below the usual level', unitAliases: ['% below'], period: c.to, ...src },
    );
  }
  return out;
}

/** The week's earthquakes from the USGS catalogue: the count, then each one's magnitude and its depth. */
function quakeFacts(q: QuakesPart): Fact[] {
  const src = { source: 'USGS Earthquake Hazards Program', link: WEEK_LINKS.quakes, date: q.src.changed.slice(0, 10) };
  const out: Fact[] = [{
    id: 'quakes', statement: `USGS recorded ${q.total} ${plural(q.total, 'earthquake', 'earthquakes')} that reached its list's minimum magnitude in the week.`,
    value: q.total, unit: 'earthquakes', ...src,
  }, {
    id: 'quakes-threshold', statement: `USGS's list covers earthquakes of magnitude ${q.minMag} or more.`, value: q.minMag, unit: 'magnitude', ...src,
  }];
  for (const [i, x] of q.items.slice(0, WEEK_ITEMS).entries()) {
    const where = x.place ? nameOf(x.place) : x.name;
    const places = x.place && known([x.place]).length ? [x.place] : [];
    const day = x.time.slice(0, 10);
    out.push({ id: `quake-${i + 1}`, statement: `USGS recorded an earthquake of magnitude ${x.mag.toFixed(1)} in ${where} on ${long(day)}.`, value: x.mag, unit: 'magnitude', period: day, places, ...src });
    if (x.depth !== undefined) out.push({ id: `quake-${i + 1}-depth`, statement: `The earthquake in ${where} on ${long(day)} was at a depth of ${x.depth} km.`, value: x.depth, unit: 'km', period: day, places, ...src });
  }
  return out;
}

function cardFacts(c: Card, weekStart: string, isWithheld: (source: string) => boolean): Fact[] {
  const date = c.src.changed.slice(0, 10);
  switch (c.kind) {
    case 'shipping': return shippingFacts(c);
    case 'space': return spaceFacts(c);
    case 'ai': return aiFacts(c);
    case 'datasets': return datasetFacts(c);
    case 'disaster': {
      const src = { source: 'GDACS', link: WEEK_LINKS.disaster, date };
      if (isWithheld('gdacs')) {
        return c.alerts.slice(0, WEEK_ITEMS).map((x, i): Fact => {
          const places = known(x.places);
          return { id: `alert-${i + 1}`, period: x.from.slice(0, 10), places, ...src, statement: alertStatement(x, places, false) };
        });
      }
      const red = c.alerts.filter((a) => a.level === 'red').length;
      const out: Fact[] = [
        { id: 'alerts', statement: `GDACS issued ${count(c.alerts.length)} new orange or red disaster ${plural(c.alerts.length, 'alert', 'alerts')} in the week: alerts that began, or rose to orange or red, in the week.`, value: c.alerts.length, unit: 'alerts', ...src },
      ];
      if (c.alerts.length) out.push({ id: 'alerts-red', statement: `${red === 0 ? 'None' : red} of the week's new GDACS alerts ${plural(red, 'was', 'were')} red, the highest of GDACS's levels.`, value: red, unit: 'red alerts', unitAliases: ['red'], ...src });
      for (const [i, x] of c.alerts.slice(0, WEEK_ITEMS).entries()) {
        const places = known(x.places);
        out.push({ id: `alert-${i + 1}`, period: x.from.slice(0, 10), places, ...src, statement: alertStatement(x, places, true) });
      }
      return out;
    }
    case 'conflict': {
      const prelim = c.preliminary ? ' (preliminary: from the UCDP Candidate release)' : '';
      const src = { source: W.source.conflict(c.preliminary), link: WEEK_LINKS.conflict, date };
      const [m, p] = [monthLong(c.month), monthLong(c.prev)];
      const out: Fact[] = [
        { id: 'conflict-total', statement: `UCDP recorded ${c.total.b} events of organised violence worldwide in ${m}.${c.preliminary ? ' The figures are preliminary, from UCDP’s monthly Candidate release.' : ''}`, value: c.total.b, unit: 'events', period: c.month, ...src },
        { id: 'conflict-total-prev', statement: `UCDP recorded ${c.total.a} events of organised violence worldwide in ${p}.`, value: c.total.a, unit: 'events', period: c.prev, ...src },
      ];
      for (const r of c.rows) {
        const k = r.place.toLowerCase();
        out.push(
          { id: `conflict-${k}`, statement: `UCDP recorded ${r.b} events of organised violence in ${nameOf(r.place)} in ${m}${prelim}.`, value: r.b, unit: 'events', period: c.month, places: [r.place], ...src },
          { id: `conflict-${k}-prev`, statement: `UCDP recorded ${r.a} events of organised violence in ${nameOf(r.place)} in ${p}.`, value: r.a, unit: 'events', period: c.prev, places: [r.place], ...src },
        );
      }
      return out;
    }
    case 'prices': {
      const src = { source: 'World Bank Pink Sheet', link: WEEK_LINKS.prices, date };
      const m = monthLong(c.month);
      const prevMonth = addDays(`${c.month}-01`, -1).slice(0, 7);
      const yearAgo = `${Number(c.month.slice(0, 4)) - 1}${c.month.slice(4)}`;
      return c.rows.flatMap((r): Fact[] => {
        const t = PRICE_TEXT[r.code] ?? { name: r.code, unit: '' };
        const k = r.code.toLowerCase().replace(/_/g, '-');
        const out: Fact[] = [{ id: `price-${k}`, statement: `${t.name}: ${r2(r.value)} ${t.unit}, the monthly average for ${m}.`, value: r2(r.value), unit: t.unit, period: c.month, ...src }];
        if (r.month !== null) out.push({ id: `price-${k}-month`, statement: `${t.name} was ${change(r1(r.month * 100))} in ${m} on ${monthLong(prevMonth)}.`, value: r1(r.month * 100), unit: '%', period: c.month, ...src });
        if (r.year !== null) out.push({ id: `price-${k}-year`, statement: `${t.name} was ${change(r1(r.year * 100))} in ${m} on ${monthLong(yearAgo)}.`, value: r1(r.year * 100), unit: '%', period: c.month, ...src });
        return out;
      });
    }
    case 'outage': {
      const src = { source: 'IODA, Georgia Tech', link: WEEK_LINKS.outage, date };
      // One fact per country and start day (and, with lengths, per length): several outages that began together in a
      // country would otherwise be identical statements.
      const groups = new Map<string, { r: (typeof c.rows)[number]; n: number }>();
      for (const r of c.rows) {
        const key = `${r.place}|${r.start.slice(0, 10)}${isWithheld('ioda') ? '' : `|${r1(r.hours)}`}`;
        const g = groups.get(key);
        if (g) g.n++;
        else groups.set(key, { r, n: 1 });
      }
      const merged = [...groups.values()].slice(0, WEEK_ITEMS);
      if (isWithheld('ioda')) {
        return merged.map(({ r, n }, i): Fact => ({
          id: `outage-${i + 1}`,
          statement: n === 1 ? `IODA recorded an internet outage in ${nameOf(r.place)} that began on ${long(r.start)}.` : `IODA recorded ${count(n)} internet outages in ${nameOf(r.place)} that began on ${long(r.start)}.`,
          ...(n === 1 ? {} : { value: n, unit: 'outages' }), period: r.start.slice(0, 10), places: [r.place], ...src,
        }));
      }
      return [
        { id: 'outages', statement: `IODA recorded ${count(c.rows.length)} national-scale internet ${plural(c.rows.length, 'outage', 'outages')} that began in the week. IODA reports when an outage began and how long it lasted, not why.`, value: c.rows.length, unit: 'outages', ...src },
        ...merged.flatMap(({ r, n }, i): Fact[] => [
          {
            id: `outage-${i + 1}`,
            statement: n === 1 ? `An internet outage in ${nameOf(r.place)} began on ${long(r.start)} and lasted ${r1(r.hours)} hours.` : `Internet outages in ${nameOf(r.place)} began on ${long(r.start)} and each lasted ${r1(r.hours)} hours.`,
            value: r1(r.hours), unit: 'hours', period: r.start.slice(0, 10), places: [r.place], ...src,
          },
          ...(n === 1 ? [] : [{ id: `outage-${i + 1}-count`, statement: `${n} of the internet outages IODA recorded began in ${nameOf(r.place)} on ${long(r.start)}.`, value: n, unit: 'outages', period: r.start.slice(0, 10), places: [r.place], ...src }]),
        ]),
      ];
    }
    case 'food': {
      // Phase 5 counts people; famine is IPC's classification of an area and is never said here.
      const src = { source: 'IPC', link: WEEK_LINKS.food, date };
      const span = (x: { from: string; to: string }) => (x.from === x.to ? monthLong(x.from) : `${monthLong(x.from)} to ${monthLong(x.to)}`);
      const sys = (x: { system: string }) => (x.system === 'CH' ? 'Cadre Harmonisé' : 'IPC');
      const out: Fact[] = [{
        id: 'food-phase5', statement: `${c.phase5 === 0 ? 'No' : c.phase5} ${plural(c.phase5, 'country has', 'countries have')} people in catastrophic hunger (IPC Phase 5) in the IPC and Cadre Harmonisé analyses in force on ${long(c.day)}.`,
        value: c.phase5, unit: 'countries', period: c.day, ...src,
      }];
      for (const r of c.rows) {
        out.push({ id: `food-${r.place.toLowerCase()}`, statement: `The ${sys(r)} analysis of ${nameOf(r.place)} for ${span(r)} counts ${r.people} people in Phase 5 (catastrophe).`, value: r.people, unit: 'people', period: `${r.from}–${r.to}`, places: [r.place], ...src });
        // An analysis of part of the country: the people it covered, so a draft never reads the count as the country's.
        if (r.analysed) out.push({ id: `food-${r.place.toLowerCase()}-analysed`, statement: `The ${sys(r)} analysis of ${nameOf(r.place)} for ${span(r)} covered ${r.analysed} people, part of the country.`, value: r.analysed, unit: 'people', period: `${r.from}–${r.to}`, places: [r.place], ...src });
      }
      for (const [i, r] of (c.added ?? []).slice(0, WEEK_ITEMS).entries()) {
        out.push({ id: `food-new-${i + 1}`, statement: `A new ${sys(r)} analysis of ${nameOf(r.place)} was published in the week, for ${span(r)}.`, period: `${r.from}–${r.to}`, places: [r.place], ...src });
      }
      return out;
    }
    case 'sanctions':
      return sanctionsFacts(c, weekStart, date);
  }
}

/**
 * One fact per list, with its added and removed together ("2 entries were added to and none removed from …"), so a
 * draft never needs a sentence on what did not change. A fact holds one figure, so a list with both added and removed
 * entries gives one fact for each. The two US lists come apart, with the total the card shows; a week frozen before
 * they were counted apart gives the total only.
 */
function sanctionsFacts(c: SanctionsCard, weekStart: string, date: string): Fact[] {
  const since = c.since!;
  const when = since === weekStart ? '' : ` since ${long(since)}`;
  const out: Fact[] = [];
  /** "No entries were", "1 entry was", "12 entries were". */
  const entries = (x: number) => `${x === 0 ? 'No' : x} ${plural(x, 'entry was', 'entries were')}`;
  /** A list's facts; `total`: the count covers more than one list. */
  const push = (id: string, name: string, added: number, removed: number, src: Omit<Fact, 'id' | 'statement'>, total = false) => {
    const fact = (k: string, value: number, statement: string) => out.push({ id: `${id}-${k}`, statement: `${statement}${when}.`, value, unit: 'entries', ...src });
    if (added === 0 && removed === 0) return fact('none', 0, `No entries were added to or removed from ${name}`);
    if (removed === 0) return fact('added', added, total ? `${entries(added)} added in total to ${name}, and none removed` : `${entries(added)} added to and none removed from ${name}`);
    if (added === 0) return fact('removed', removed, total ? `${entries(removed)} removed in total from ${name}, and none added` : `${entries(removed)} removed from and none added to ${name}`);
    fact('added', added, total ? `${entries(added)} added in total to ${name}` : `${entries(added)} added to ${name}`);
    fact('removed', removed, total ? `${entries(removed)} removed in total from ${name}` : `${entries(removed)} removed from ${name}`);
  };
  for (const l of c.lists) {
    const t = W.list(l.list);
    const src = { source: t.sub ? `${t.name}: ${t.sub}` : t.name, link: WEEK_LINKS[l.list] ?? WEEK_LINKS.US, date, places: LIST_PLACE[l.list] ? [LIST_PLACE[l.list]!] : [] };
    const id = `sanctions-${l.list.toLowerCase()}`;
    if (l.list === 'US' && l.parts) {
      push(`${id}-sdn`, LIST_NAMES.sdn, l.parts.sdn.added, l.parts.sdn.removed, { ...src, source: 'United States: SDN list' });
      push(`${id}-entity`, LIST_NAMES.entity, l.parts.entity.added, l.parts.entity.removed, { ...src, source: 'United States: Entity List' });
      push(id, LIST_NAMES.US, l.added, l.removed, src, true);
    } else if (l.list === 'US') push(id, `${LIST_NAMES.sdn} and ${LIST_NAMES.entity}`, l.added, l.removed, src, true);
    else push(id, LIST_NAMES[l.list] ?? `the ${t.name} sanctions lists`, l.added, l.removed, src);
    // The added entries by programme and by type, where the week has them (frozen before 19 Dec 2026: none).
    if (l.added && l.programmes) {
      const name = LIST_NAMES[l.list] ?? `the ${t.name} sanctions lists`;
      const of = (x: number) => `${entries(x)} added to ${name}`;
      for (const [i, p] of l.programmes.entries()) out.push({ id: `${id}-programme-${i + 1}`, statement: `${of(p.n)} under the programme “${W.programme(l.list, p.key)}”${when}.`, value: p.n, unit: 'entries', ...src });
      for (const [k, x] of Object.entries(l.types ?? {})) out.push({ id: `${id}-type-${k}`, statement: `${of(x!)} that were ${W.target(k, x!)}${when}.`, value: x!, unit: 'entries', ...src });
    }
  }
  if (c.places.length) {
    const places = known(c.places.map((p) => p.place));
    out.push({ id: 'sanctions-places', statement: `${W.sanctionsPlaces(places.map(nameOf))} ${W.sanctionsEntry}`, places, source: W.source.sanctions, link: WEEK_LINKS.US, date });
  }
  return out;
}

/** The three counts the digest gives when a week has no summary: new alerts, outages and sanctions entries added
 *  (with the lists they were added to), each only when its card has figures. Words from src/i18n/week.en.ts. */
export function weekCounts(w: WeekData): { kind: 'disaster' | 'outage' | 'sanctions'; n: number; lists?: string }[] {
  const out: { kind: 'disaster' | 'outage' | 'sanctions'; n: number; lists?: string }[] = [];
  for (const c of w.cards) {
    if (!hasFigures(c)) continue;
    if (c.kind === 'disaster') out.push({ kind: 'disaster', n: c.alerts.length });
    if (c.kind === 'outage') out.push({ kind: 'outage', n: c.rows.length });
    // Only the lists entries were added to are named ("the US and UK sanctions lists").
    if (c.kind === 'sanctions') out.push({ kind: 'sanctions', n: c.lists.reduce((s, l) => s + l.added, 0), lists: list(c.lists.filter((l) => l.added > 0).map((l) => W.list(l.list).short)) });
  }
  const order = ['disaster', 'outage', 'sanctions'];
  return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}
