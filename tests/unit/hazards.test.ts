import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseQuakes } from '../../src/adapters/hazards.ts';

process.env.GT_DATA = 'sample';
const fixture = JSON.parse(readFileSync('tests/fixtures/prototype/usgsquakes/earthquakes.json', 'utf8'));

describe('parseQuakes', () => {
  it('keeps USGS\'s own coordinates, magnitude and place text for every event id', () => {
    const out = parseQuakes(fixture);
    expect(out).toHaveLength(fixture.features.length);
    const by = new Map(out.map((h) => [h.id, h]));
    for (const f of fixture.features) {
      const h = by.get(f.id)!;
      expect([h.lon, h.lat, h.depth]).toEqual(f.geometry.coordinates);
      expect(h.mag).toBe(f.properties.mag);
      expect(h.name).toBe(f.properties.title);
    }
  });

  it('checks a few events by id', () => {
    const h = parseQuakes({ features: [
      { id: 'us7000st95', geometry: { coordinates: [120.125, -1.1735, 11] }, properties: { mag: 6.7, place: '40 km SE of Palu, Indonesia', time: 0, title: 'M 6.7 - 40 km SE of Palu, Indonesia' } },
      { id: 'us6000tl1s', geometry: { coordinates: [120.2681, 0.172, 65] }, properties: { mag: 5.8, place: '127 km NNE of Palu, Indonesia', time: 0, title: 'M 5.8 - 127 km NNE of Palu, Indonesia' } },
    ] });
    expect(h.map((x) => [x.id, x.lon, x.lat])).toEqual([['us7000st95', 120.125, -1.1735], ['us6000tl1s', 120.2681, 0.172]]);
    expect(h[0].name).toContain('40 km SE of Palu');
  });
});
