// The tooltip and the selected-country panel, as HTML built from a layer file (src/lib/map/types.ts). Every word
// and figure is already in the file; this only arranges them in the MapTooltip and CountryPanel designs. Pure
// functions, so they are tested without a browser.
import type { LayerFile, LayerYear, PanelBlock } from '../../lib/map/types';
import { axisTexts, formatValue } from '../../lib/format';
import { CHART_TICK_PX, textWidth, ticks, wholeSteps } from '../../lib/chart';
import { esc, fill } from './text';
import { sourceLinksHtml } from '../../lib/source-links';

const INFO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>';
const CLOSE = '<svg class="gt-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>';

/** A place's name, as a year calls it when that differs (Russia's figures before 1992 are the Soviet Union's). */
const nameOf = (f: LayerFile, id: string, y?: LayerYear) => y?.names?.[id] ?? f.names[id] ?? id;
/** A year as the layer says it: the year, or a period's words. */
const when = (y: LayerYear) => y.label ?? y.year;
/** The layer's words for a year, with that year's own where it has them (LayerYear.text). */
export const textAt = (f: LayerFile, y?: LayerYear): LayerFile['text'] => (y?.text ? { ...f.text, ...y.text } : f.text);
/** The legend's words for unshaded places in a year. */
export const missingAt = (f: LayerFile, y?: LayerYear) => y?.missing ?? f.missing.none;
/** An entry's tags as HTML: one key of the file's `tags`, or several separated by spaces. */
const tagsHtml = (f: LayerFile, s: string) => s.split(' ').map((t) => f.tags[t] ?? '').join(' ');
/**
 * A tooltip's tags: those the layer says in words (`tagWords`: Period ended, the area an analysis covers) as plain text
 * on one line, after the figure's period when it has one ("Jun–Aug 2026 projection · Period ended"), since a tag's ink
 * does not show on the tooltip's dark ground; the others as tags.
 */
function tipTags(f: LayerFile, tags: string | 0 | undefined, period?: string): string[] {
  const keys = tags ? tags.split(' ') : [];
  const line = [period, ...keys.filter((k) => f.tagWords?.[k]).map((k) => f.tagWords![k])].filter(Boolean);
  const boxed = keys.filter((k) => !f.tagWords?.[k]).join(' ');
  return [...(line.length ? [`<span>${esc(line.join(' · '))}</span>`] : []), ...(boxed ? [tagsHtml(f, boxed)] : [])];
}

/** The tooltip for a place on a year: name, value with what it measures, detail and year, status, source, hint. */
export function tooltipHtml(f: LayerFile, y: LayerYear, id: string | null, fallbackName: string, touch = false): string {
  const name = id ? nameOf(f, id, y) : fallbackName;
  const e = id ? y.v[id] : undefined;
  const t = textAt(f, y);
  const parts = [`<span class="gt-tip__name">${esc(name)}</span>`];
  if (!e) parts.push(`<span class="gt-tip__val gt-tip__val--word">${esc(fill(t.none, { year: when(y) }))}</span>`);
  else if (e[0] === 0) parts.push(`<span class="gt-tip__val gt-tip__val--word">${esc(f.text.withheld)}</span>`, `<span>${esc(f.text.withheldWhy)}</span>`);
  // Not yet reported: the word, then the last figure and its year.
  else if (e[0] === -1) parts.push(`<span class="gt-tip__val gt-tip__val--word">${esc(e[1])}</span>`, `<span class="tnum">${esc(e[2])}</span>`);
  else {
    // The tooltip's own detail, tags and notes where the layer gives them (y.tip: food crises), else the panel's.
    const tip = id ? y.tip?.[id] : undefined;
    const detail = tip?.d ?? e[2];
    const tags = tip?.t ?? e[3];
    parts.push(`<span class="gt-tip__val">${esc(e[1])}<small>${esc(t.measure)}</small></span>`);
    // A detail that is just the year (a historical series) is not followed by the year again.
    if (detail) parts.push(`<span class="tnum">${esc(detail)}${detail === String(when(y)) ? '' : ` · ${when(y)}`}</span>`);
    parts.push(...tipTags(f, tags, id ? y.periods?.[id] : undefined));
  }
  // The place's note, then this year's own (y.notes); or the tooltip's own notes.
  const tipNote = id && e && e[0] > 0 ? y.tip?.[id]?.n : undefined;
  for (const n of id ? (tipNote !== undefined ? [tipNote] : [f.notes[id], y.notes?.[id]]) : []) if (n) parts.push(`<span class="gt-tip__note">${INFO}${esc(n)}</span>`);
  parts.push(`<span class="gt-tip__src">${esc(f.source)}</span>`);
  if (id) parts.push(`<span class="gt-tip__hint">${esc(touch ? f.text.tapHint : f.text.hint)}</span>`);
  return parts.join('');
}

/** A trend line for one place over the layer's years (CountryPanel design: a small line with three gridlines). */
export function sparkHtml(f: LayerFile, id: string, label: string): string {
  const vals = f.series?.[id];
  if (!vals || !f.format) return '';
  const pts = vals.map((v, i) => (v === null || i < (f.trendFrom ?? 0) ? null : { x: i, v, year: when(f.data[i]), period: f.data[i].period ?? when(f.data[i]) }));
  const have = pts.filter((p): p is { x: number; v: number; year: number | string; period: number | string } => p !== null);
  if (have.length < 3) return '';
  const fmt = (v: number) => (v === 0 ? '0' : formatValue(v, f.format!));
  // Gridlines on round steps (1, 2, 2.5 or 5 × 10ⁿ) from zero, three or four of them, as the other charts' axes.
  const t = ticks(Math.min(0, ...have.map((p) => p.v)), Math.max(...have.map((p) => p.v)), false, 3, !wholeSteps(f.format!));
  const lo = t.lo, hi = t.hi;
  // No viewBox: the SVG fills the panel and is H pixels tall, so its text stays 12px. The line is drawn in a
  // nested SVG stretched over the plot (0–1000 across); text and the end dot are placed in percent.
  const H = 96, T = 10, B = 76, PW = 1000;
  const grid = t.ticks;
  // Gridline labels are positions: never "under …" (axisTexts).
  const gridText = axisTexts(grid, f.format!);
  const L = Math.max(...grid.map((g) => textWidth(gridText[grid.indexOf(g)], CHART_TICK_PX) + 8));
  const share = (i: number) => i / Math.max(1, vals.length - 1);
  const pct = (i: number) => `${(share(i) * 100).toFixed(2)}%`;
  const Y = (v: number) => (hi === lo ? B : B - ((B - T) * (v - lo)) / (hi - lo));
  const lines = grid.map((g) => `<line x1="0" x2="100%" y1="${Y(g).toFixed(1)}" y2="${Y(g).toFixed(1)}" class="gt-spark__grid"/><text x="-6" y="${(Y(g) + 4).toFixed(1)}" text-anchor="end">${esc(gridText[grid.indexOf(g)])}</text>`).join('');
  // Gaps (years without a figure) break the line, as do figures that do not compare with the one before (f.breaks: food
  // crises, where the population analysed changed). A figure a break leaves joined to neither neighbour is a dot: a
  // stroke of no length.
  const breaks = f.breaks?.[id] ?? [];
  const joined = (i: number) => i > 0 && !!pts[i] && !!pts[i - 1] && !breaks.includes(i);
  let d = '';
  let dots = '';
  pts.forEach((p, i) => {
    if (!p) return;
    const at = `${(share(p.x) * PW).toFixed(1)},${Y(p.v).toFixed(1)}`;
    if (joined(i)) d += `L${at}`;
    else if (joined(i + 1) || !(breaks.includes(i) || breaks.includes(i + 1))) d += `M${at}`;
    else dots += `M${at}h0.01`;
  });
  const first = have[0], last = have.at(-1)!;
  const tag = (y: LayerYear) => (y.status ? 'e' : '');
  // The caption names each end's period where a figure adds up more than its step (LayerYear.period).
  const caption = fill(f.text.trendCaption ?? '{first} in {from}, {last} in {to}.', { first: fmt(first.v), from: first.period, last: fmt(last.v), to: last.period });
  return `<div class="gt-pblock"><div class="gt-pblock__head"><span class="gt-label">${esc(label)}</span></div>`
    + `<svg class="gt-spark" height="${H}" style="--l:${L}px" role="img" aria-label="${esc(`${label}: ${caption}`)}">${lines}`
    + `<svg width="100%" height="${H}" viewBox="0 0 ${PW} ${H}" preserveAspectRatio="none" overflow="visible" aria-hidden="true"><path d="${d}" class="gt-spark__line"/>${dots ? `<path d="${dots}" class="gt-spark__line gt-spark__line--dot"/>` : ''}</svg>`
    + `<circle cx="${pct(last.x)}" cy="${Y(last.v).toFixed(1)}" r="3" class="gt-spark__dot"/>`
    + `<text x="${pct(first.x)}" y="92" text-anchor="start">${first.year}${tag(f.data[first.x])}</text><text x="${pct(last.x)}" y="92" text-anchor="end">${last.year}${tag(f.data[last.x])}</text></svg>`
    + `<p class="gt-caption gt-pblock__cap">${esc(caption)}</p></div>`;
}

/** The ranking around a place: the top three, then the place with its neighbours, as bars with the place marked. */
export function rankingHtml(f: LayerFile, yearIndex: number, id: string, label: string): string {
  const y = f.data[yearIndex];
  const at = y.order.indexOf(id);
  if (at < 0 || y.order.length < 2) return '';
  const pick = new Set([0, 1, 2, at - 1, at, at + 1].filter((i) => i >= 0 && i < y.order.length));
  const idx = [...pick].sort((a, b) => a - b);
  const num = (pid: string) => Math.abs(f.series?.[pid]?.[yearIndex] ?? 0);
  const max = Math.max(...idx.map((i) => num(y.order[i])));
  const rows: string[] = [];
  idx.forEach((i, k) => {
    if (k > 0 && i - idx[k - 1] > 1) rows.push('<li class="gt-bars__gap" aria-hidden="true"><span>…</span></li>');
    const pid = y.order[i];
    const w = max ? (100 * num(pid)) / max : 0;
    rows.push(`<li${pid === id ? ' data-selected="true"' : ''}><span class="gt-bars__name"><span class="gt-bars__rank">${y.v[pid]?.[4] || i + 1}</span>${pid === id ? `<span class="gt-bars__sel">${esc(nameOf(f, pid, y))}</span>` : `<button type="button" data-select="${esc(pid)}">${esc(nameOf(f, pid, y))}</button>`}</span>`
      + `<span class="gt-bars__track"><span class="gt-bars__fill" style="width:${w.toFixed(1)}%"></span></span><span class="gt-bars__val">${esc(y.v[pid]?.[1] ?? '')}</span></li>`);
  });
  return `<div class="gt-pblock gt-pgroup"><span class="gt-label">${esc(label)}</span><ol class="gt-bars gt-bars--tight gt-bars--rank" aria-label="${esc(label)}">${rows.join('')}</ol></div>`;
}

/** A block of rows from the layer file (other measures, other minerals, a period's alerts). */
export function blockHtml(b: PanelBlock): string {
  const sw = (s: NonNullable<PanelBlock['rows'][number]['swatch']>) => (s.hatch
    ? `<i class="gt-sw gt-sw--hatch" style="--gt-hatch:${esc(s.color)}" aria-hidden="true"></i>`
    : `<i class="gt-sw" style="background:${esc(s.color)}" aria-hidden="true"></i>`);
  const rows = b.stack
    ? b.rows.map((r) => `<li><span class="gt-prow__t">${r.href ? `<a href="${esc(r.href)}">${esc(r.name)}</a>` : esc(r.name)}</span>`
      + `<span class="gt-prow__s">${r.swatch ? sw(r.swatch) : ''}${esc(r.value)}</span>${r.note ? `<small>${esc(r.note)}</small>` : ''}</li>`).join('')
    : b.rows.map((r) => `<li><span class="gt-prow__n">${r.href ? `<a href="${esc(r.href)}">${esc(r.name)}</a>` : esc(r.name)}${r.note ? `<small>${esc(r.note)}</small>` : ''}</span><span class="gt-prow__v">${esc(r.value)}</span></li>`).join('');
  return `<div class="gt-pblock"><div class="gt-pblock__head"><span class="gt-label">${esc(b.label)}</span>${b.caption ? `<span class="gt-caption">${esc(b.caption)}</span>` : ''}</div>`
    + `<ul class="gt-prows${b.stack ? ' gt-prows--stack' : ''}">${rows}</ul>${b.more ? `<p class="gt-caption gt-pblock__cap">${esc(b.more)}</p>` : ''}`
    + `${b.source ? `<p class="gt-source"><span>${sourceLinksHtml(b.source)}</span></p>` : ''}</div>`;
}

/** What a page adds to the panel (the Atlas): its own block where the place has no figure, a block after the facts,
 *  a first link (the map view's page), and whether the page has a table to point to. */
export interface PanelOptions {
  sheet?: boolean;
  empty?: string;
  after?: string;
  first?: { href: string; label: string };
  table?: boolean;
}

/**
 * Atlas: a place's figure on the layer shown before, kept under the new one. It carries that layer's own estimate
 * tag and source line, so the new layer's credit never reads as its source.
 */
export function previousHtml(f: LayerFile, yearIndex: number, id: string, title: string, line: string, label: string): string {
  const status = f.data[yearIndex]?.v[id]?.[3] || f.data[yearIndex]?.status;
  const tag = status ? ` ${f.tags[status]}` : '';
  return `<div class="gt-atprev"><span class="gt-label">${esc(label)}</span><p><b>${esc(title)}:</b> ${esc(line)}${tag}</p>`
    + `<p class="gt-source"><span>${sourceLinksHtml(f.source)}</span></p></div>`;
}

/** The panel for a selected place: its facts (figure, detail, rank, the year before), its trend, the ranking around it, more blocks, notes and links on. */
export function countryPanelHtml(f: LayerFile, yearIndex: number, id: string, options: boolean | PanelOptions = false): string {
  const o: PanelOptions = typeof options === 'boolean' ? { sheet: options } : options;
  const sheet = !!o.sheet;
  const y = f.data[yearIndex];
  // Periods count different alert levels, so a shorter one is no "before" to compare with.
  const prev = yearIndex >= (f.span ?? 1) && f.axis !== 'days' ? f.data[yearIndex - (f.span ?? 1)] : null;
  const e = y.v[id];
  const name = nameOf(f, id, y);
  const t = textAt(f, y);
  const body: string[] = [];
  if (!e && o.empty) body.push(o.empty);
  else if (!e) {
    body.push(`<div class="gt-pkf"><span class="gt-pkf__label">${esc(t.shareLabel)}</span><span class="gt-pkf__num gt-pkf__num--word">–</span><span class="gt-pkf__meta">${esc(fill(t.none, { year: when(y) }))}</span></div>`);
  } else if (e[0] === 0) {
    body.push(`<div class="gt-pkf"><span class="gt-pkf__label">${esc(t.shareLabel)}</span><span class="gt-pkf__num gt-pkf__num--word">${esc(f.text.withheld)}</span><span class="gt-pkf__meta">${esc(f.text.withheldWhy)}</span></div>`);
  } else {
    const facts: [string, string][] = [[t.shareLabel, `<dd>${esc(e[1])}</dd>`]];
    if (e[2] && f.text.detailLabel) facts.push([f.text.detailLabel, `<dd class="gt-panel__dsmall">${esc(e[2])}</dd>`]);
    if (e[4]) facts.push([f.text.rankLabel ?? '', `<dd>${e[4]} <small>${esc(fill(f.text.rankOf ?? 'of {of}', { of: y.order.length }))}</small></dd>`]);
    const p = prev?.v[id];
    if (e[3]) facts.push([f.text.statusLabel ?? '', `<dd class="gt-panel__tagdd">${f.tags[e[3]]}</dd>`]);
    // The year before, labelled with what it measures ("Share of world in 2024"), not the year alone.
    else if (prev && p) facts.push([fill(f.text.inYear ?? '{label}, {year}', { label: textAt(f, prev).shareLabel, year: when(prev) }), `<dd class="gt-panel__dsmall">${esc(p[0] === 0 ? f.text.withheld : p[1])}</dd>`]);
    body.push(`<dl class="gt-panel__facts">${facts.map(([dt, dd]) => `<div><dt>${esc(dt)}</dt>${dd}</div>`).join('')}</dl>`);
    if (e[2] && !f.text.detailLabel) body.push(`<p class="gt-ptrend">${esc(e[2])}</p>`);
  }
  if (o.after) body.push(o.after);
  if (f.axis !== 'days') body.push(sparkHtml(f, id, fill(f.text.trend ?? f.text.shareLabel, { from: when(f.data[0]), to: when(f.data.at(-1)!) })));
  if (f.moreFirst) for (const b of y.more?.[id] ?? []) body.push(blockHtml(b));
  if (e && e[0] > 0 && f.series && !f.unranked) body.push(rankingHtml(f, yearIndex, id, fill(f.text.ranking ?? '', { year: when(y) })));
  if (!f.moreFirst) for (const b of y.more?.[id] ?? []) body.push(blockHtml(b));
  for (const b of f.more?.[id] ?? []) body.push(blockHtml(b));
  for (const n of [f.notes[id], y.notes?.[id]]) if (n) body.push(`<div class="gt-notice gt-notice--inline" role="note">${INFO}<div class="gt-notice__body"><p>${esc(n)}</p></div></div>`);
  if (f.caveat) body.splice(o.after ? 2 : 1, 0, `<div class="gt-notice gt-notice--inline" role="note">${INFO}<div class="gt-notice__body"><p>${esc(f.caveat)}</p></div></div>`);
  body.push(`<p class="gt-source"><span>${sourceLinksHtml(f.source)}</span></p>`);
  // A visible way back to the world panel: the close icon alone is easy to miss, and on a phone with the map collapsed it is the only way back.
  const links: string[] = [`<button class="gt-btn gt-btn--quiet" type="button" data-panel-close>${esc(f.text.close)}</button>`];
  if (o.first) links.push(`<a class="gt-btn" href="${esc(o.first.href)}">${esc(o.first.label)}</a>`);
  if (f.hrefs[id]) {
    // The visible words stay short; the name says whose page it is.
    const named = f.text.countryPageOf;
    links.push(`<a class="gt-btn gt-btn--quiet" href="${esc(f.hrefs[id])}"${named ? ` aria-label="${esc(fill(named, { name }))}"` : ''}>${esc(f.text.countryPage)}</a>`);
  }
  if (e && o.table !== false) links.push(`<a class="gt-btn gt-btn--quiet" href="#table" data-show-row="${esc(id)}">${esc(f.text.inTable)}</a>`);
  return `${sheet ? `<button class="gt-sheet__grab" type="button" aria-label="${esc(f.text.close)}" data-sheet-grab></button>` : ''}`
    + `<div class="gt-panel__head"><div class="gt-panel__title"><span class="gt-kicker">${esc(fill(f.text.kicker, { year: when(y) }))}</span><h2 class="gt-h3" tabindex="-1">${esc(name)}</h2></div>`
    + `<button class="gt-iconbtn" type="button" aria-label="${esc(f.text.close)}" data-panel-close>${CLOSE}</button></div>`
    + `<div class="gt-panel__body">${body.filter(Boolean).join('')}</div>`
    + (links.length ? `<div class="gt-panel__foot gt-plinks">${links.join('')}</div>` : '');
}

/** The panel with no place selected (the Atlas): the layer and year, a hint, the largest places as bars, the source and links on. */
export function worldPanelHtml(f: LayerFile, yearIndex: number, o: { hint: string; top: string; first?: { href: string; label: string }; n?: number }): string {
  const y = f.data[yearIndex];
  const ids = y.order.slice(0, o.n ?? 10);
  const num = (pid: string) => Math.abs(f.series?.[pid]?.[yearIndex] ?? 0);
  const max = Math.max(0, ...ids.map(num));
  const rows = ids.map((pid, i) => `<li><span class="gt-bars__name">${f.unranked ? '' : `<span class="gt-bars__rank">${y.v[pid]?.[4] || i + 1}</span>`}<button type="button" data-select="${esc(pid)}">${esc(nameOf(f, pid, y))}</button></span>`
    + `<span class="gt-bars__track">${max ? `<span class="gt-bars__fill" style="width:${((100 * num(pid)) / max).toFixed(1)}%"></span>` : ''}</span><span class="gt-bars__val">${esc(y.v[pid]?.[1] ?? '')}</span></li>`).join('');
  const label = fill(f.unranked && f.text.bars ? f.text.bars : o.top, { year: when(y) });
  // Unordered classes (treaty status): how many places are in each, never a "largest" list.
  const cats = f.tally ?? (f.palette === 'cat' && f.categories ? f.categories.map((c) => ({ label: c.label, n: Object.values(y.v).filter((e) => e[0] === c.cls).length })) : null);
  if (cats) {
    return `<div class="gt-panel__head"><div class="gt-panel__title"><span class="gt-kicker">${esc(fill(f.text.kicker, { year: when(y) }))}</span><h2 class="gt-h3" tabindex="-1">${esc(f.text.world)}</h2></div></div>`
      + `<div class="gt-panel__body"><p class="gt-atpanel__tip">${esc(o.hint)}</p>`
      + `<div class="gt-pblock"><ul class="gt-prows">${cats.map((c) => `<li><span class="gt-prow__n">${esc(c.label)}</span><span class="gt-prow__v">${c.n}</span></li>`).join('')}</ul></div>`
      + `<p class="gt-source"><span>${sourceLinksHtml(f.source)}</span></p></div>`
      + (o.first ? `<div class="gt-panel__foot gt-plinks"><a class="gt-btn" href="${esc(o.first.href)}">${esc(o.first.label)}</a></div>` : '');
  }
  return `<div class="gt-panel__head"><div class="gt-panel__title"><span class="gt-kicker">${esc(fill(f.text.kicker, { year: when(y) }))}</span><h2 class="gt-h3" tabindex="-1">${esc(f.text.world)}</h2></div></div>`
    + `<div class="gt-panel__body"><p class="gt-atpanel__tip">${esc(o.hint)}</p>`
    + (rows ? `<div class="gt-pblock gt-pgroup"><span class="gt-label">${esc(label)}</span><ol class="gt-bars gt-bars--tight${f.unranked ? '' : ' gt-bars--rank'}" aria-label="${esc(label)}">${rows}</ol></div>` : '')
    + `<p class="gt-source"><span>${sourceLinksHtml(f.source)}</span></p></div>`
    + (o.first ? `<div class="gt-panel__foot gt-plinks"><a class="gt-btn" href="${esc(o.first.href)}">${esc(o.first.label)}</a></div>` : '');
}
