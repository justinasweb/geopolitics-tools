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

describe('parseDams', () => {
  it('reads GDW\'s -99 and a zero year as missing, and shows them as Unknown', async () => {
    const { parseDams } = await import('../../src/adapters/water.ts');
    const { shownDam, capacityText } = await import('../../src/lib/dams.ts');
    const head = 'GRAND_ID,DAM_NAME,RIVER,MAIN_BASIN,COUNTRY,ISO3,YEAR,DAM_HGT_M,CAP_MCM,MAIN_USE,LONG_DD,LAT_DD,STATUS';
    const [a, b] = parseDams(`${head}\n1,Known,R,B,India,IND,1990,50,1200,Irrigation,77.1,30.1,\n2,Missing,R,B,India,IND,-99,-99,-99.000000000000000,Irrigation,77.2,30.2,\n`);
    expect([a.year, a.height, a.capacity]).toEqual([1990, 50, 1200]);
    expect([b.year, b.height, b.capacity]).toEqual([null, null, null]);
    expect(capacityText(shownDam(b))).toBe('Unknown');
    expect(parseDams(`${head}\n3,Zero,R,B,India,IND,0,5,10,Irrigation,77.2,30.2,\n`)[0].year).toBeNull();
  });
});

describe('parseGdacs', () => {
  it('shows no severity where GDACS gives none (a flood\'s "Magnitude 0")', async () => {
    const { parseGdacs } = await import('../../src/adapters/hazards.ts');
    const f = (type: string, sev: { severity: number; severitytext: string }) => ({ geometry: { coordinates: [1, 2] }, properties: { eventtype: type, eventid: 1, name: 'x', alertlevel: 'Orange', fromdate: '2026-10-01T00:00:00', iscurrent: 'false', severitydata: sev } });
    const [fl, tc] = parseGdacs({ features: [f('FL', { severity: 0, severitytext: 'Magnitude 0 ' }), f('TC', { severity: 130, severitytext: 'Tropical Storm (maximum wind speed of 130 km/h)' })] });
    expect(fl.severity).toBe('');
    expect(tc.severity).toBe('Tropical Storm (maximum wind speed of 130 km/h)');
  });
});
