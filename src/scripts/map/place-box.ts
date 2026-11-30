// A place's frame with its neighbours, for the Atlas arriving with ?country= (engine.ts `frame`, `focus`). Pure, so
// the unit tests run it on the real basemap.
import type { FeatureCollection } from 'geojson';
import { WORLD_BOUNDS } from '../../lib/map/projection';

type Box = [[number, number], [number, number]];

/** The narrowest frame `focus` gives a place, in map units (about 30° of longitude): a small country with the
 *  countries round it, an island state with its nearest neighbours. */
export const FOCUS_SPAN = 30;
/** How near (map units) a shape must be to the largest to join its frame. */
const REACH = 4;

/** A place's frame with its neighbours: its largest shape and the shapes near it (Japan's main islands, not
 *  far territories), widened to at least FOCUS_SPAN so a small country shows the countries round it. The frame is
 *  kept inside the map's world (WORLD_BOUNDS): moved back in where it would run past an edge, cut to the world
 *  where it is larger (the United States with mainland Alaska, three times over, ran past 90° and MapLibre threw).
 *  Null for a place with no shapes. */
export function placeBox(countries: FeatureCollection, id: string, world: Box = WORLD_BOUNDS): Box | null {
  const polys = countries.features.filter((f) => f.properties?.id === id).flatMap((f) => (f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []));
  const boxes = polys.map((p) => { const xs = p[0].map((q) => q[0]), ys = p[0].map((q) => q[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; })
    .sort((a, b) => (b[1] - b[0]) * (b[3] - b[2]) - (a[1] - a[0]) * (a[3] - a[2]));
  if (!boxes.length) return null;
  let [x0, x1, y0, y1] = boxes[0];
  const [l0, l1, t0, t1] = boxes[0];
  for (const [a0, a1, b0, b1] of boxes.slice(1)) {
    if (a1 < l0 - REACH || a0 > l1 + REACH || b1 < t0 - REACH || b0 > t1 + REACH) continue;
    x0 = Math.min(x0, a0); x1 = Math.max(x1, a1); y0 = Math.min(y0, b0); y1 = Math.max(y1, b1);
  }
  const [[wx0, wy0], [wx1, wy1]] = world;
  const w = Math.min(Math.max((x1 - x0) * 3, FOCUS_SPAN), wx1 - wx0), h = Math.min(Math.max((y1 - y0) * 3, FOCUS_SPAN * 0.6), wy1 - wy0);
  // The centre, moved so the frame stays inside the world.
  const cx = Math.max(wx0 + w / 2, Math.min(wx1 - w / 2, (x0 + x1) / 2)), cy = Math.max(wy0 + h / 2, Math.min(wy1 - h / 2, (y0 + y1) / 2));
  const box: Box = [[cx - w / 2, cy - h / 2], [cx + w / 2, cy + h / 2]];
  return box.flat().every(Number.isFinite) ? box : null;
}
